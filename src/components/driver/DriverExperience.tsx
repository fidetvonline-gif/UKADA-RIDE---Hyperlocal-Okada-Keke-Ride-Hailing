import React, { useState, useEffect } from 'react';
import { useUkada } from '../../context/UkadaContext';
import { InteractiveMap } from '../InteractiveMap';
import { resolveImageUrl } from '../../utils/assetResolver';
import {
  Power,
  Navigation,
  Phone,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  DollarSign,
  User,
  Shield,
  MapPin,
  ChevronRight,
  TrendingUp,
  RotateCcw,
  Bike,
} from 'lucide-react';

export const DriverExperience: React.FC = () => {
  const {
    drivers,
    activeDriverId,
    setActiveDriverId,
    currentDriver,
    toggleDriverOnline,
    trips,
    incomingTripForDriver,
    acceptRide,
    rejectRide,
    markArrivedAtPickup,
    startTrip,
    completeTrip,
    landmarks,
    simulateIncomingRequest,
    startInAppCall,
    activeCall,
    answerCall,
    declineCall,
  } = useUkada();

  const [activeDriverTab, setActiveDriverTab] = useState<'duty' | 'earnings' | 'profile'>('duty');
  const [requestCountdown, setRequestCountdown] = useState<number>(15);
  const [cashCollectedInput, setCashCollectedInput] = useState<number | null>(null);

  // Find any active trip assigned to this driver
  const assignedTrip = trips.find(
    (t) =>
      t.driverId === currentDriver?.id &&
      ['accepted', 'arrived', 'in_progress'].includes(t.status)
  );

  // Incoming request countdown timer (FR-04)
  useEffect(() => {
    if (!incomingTripForDriver) {
      setRequestCountdown(15);
      return;
    }

    setRequestCountdown(15);
    const interval = setInterval(() => {
      setRequestCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          rejectRide(incomingTripForDriver.id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [incomingTripForDriver?.id, rejectRide]);

// Driver trips for earnings calculation
  const driverTrips = trips.filter(
    (t) => t.driverId === currentDriver?.id && t.status === 'completed'
  );

  // Helper for date filtering
  const isToday = (date?: string) => {
    if (!date) return false;
    return new Date(date).toDateString() === new Date().toDateString();
  };
  const isThisWeek = (date?: string) => {
    if (!date) return false;
    const d = new Date(date);
    const now = new Date();
    const first = now.getDate() - now.getDay();
    const sunday = new Date(now.setDate(first));
    return d >= sunday;
  };
  const isThisMonth = (date?: string) => {
    if (!date) return false;
    const d = new Date(date);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  };

  const dailyEarnings = driverTrips.filter(t => isToday(t.completedAt)).reduce((acc, t) => acc + (t.finalFare || t.estimatedFare), 0);
  const weeklyEarnings = driverTrips.filter(t => isThisWeek(t.completedAt)).reduce((acc, t) => acc + (t.finalFare || t.estimatedFare), 0);
  const monthlyEarnings = driverTrips.filter(t => isThisMonth(t.completedAt)).reduce((acc, t) => acc + (t.finalFare || t.estimatedFare), 0);
  
  const totalGrossCash = driverTrips.reduce((acc, t) => acc + (t.finalFare || t.estimatedFare), 0);
  const platformCommission = Math.round(totalGrossCash * 0.1); 
  const netEarnings = totalGrossCash - platformCommission;

  if (!currentDriver) {
    return <div className="p-8 text-center text-secondary">Loading driver details...</div>;
  }

  return (
    <div className="flex flex-col min-h-screen bg-canvas text-ink">
      {/* Driver App Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-surface/95 backdrop-blur-md border-b border-subtle">
        <div className="flex items-center gap-3">
          <img
            src={resolveImageUrl(currentDriver.photoUrl)}
            alt={currentDriver.fullName}
            className="w-10 h-10 rounded-full object-cover border border-late shrink-0"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-ink">{currentDriver.fullName}</h2>
              <span className="text-sm font-mono tabular-nums px-1.5 py-0.2 bg-late-bg text-late-text rounded border border-late">
                {currentDriver.driverCode}
              </span>
            </div>
            <p className="text-sm text-secondary">
              {currentDriver.vehicleModel} &middot; {currentDriver.vehicleReg}
            </p>
          </div>
        </div>

        {/* Online / Offline Duty Switch */}
        <div className="flex items-center gap-2">
          {/* Quick Driver Switcher for testing multiple accounts */}
          <select
            value={activeDriverId}
            onChange={(e) => setActiveDriverId(e.target.value)}
            className="text-sm bg-surface border border-subtle text-ink rounded-md px-2 py-1.5 font-medium"
          >
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.driverCode} - {d.fullName} ({d.driverMode === 'phone_only' ? 'Phone-only' : 'App'})
              </option>
            ))}
          </select>

          <button
            onClick={() => toggleDriverOnline(currentDriver.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-bold transition-all shadow-none ${
              currentDriver.availability === 'online'
                ? 'bg-present text-brand-text hover:bg-present'
                : 'bg-surface text-secondary hover:text-brand border border-subtle'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{currentDriver.availability === 'online' ? 'ONLINE' : 'OFFLINE'}</span>
          </button>
        </div>
      </header>

      {/* Driver Workspace */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-3 sm:p-5 flex flex-col gap-4">
        {/* Incoming In-App Voice Call Banner (Tested directly in browser) */}
        {activeCall && activeCall.status === 'outgoing_ringing' && activeCall.receiverRole === 'driver' && (
          <div className="   text-brand-text p-4 rounded-md flex flex-col sm:flex-row items-center justify-between gap-3 shadow-none border border-present ">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-canvas text-present-text flex items-center justify-center shrink-0 shadow-none">
                <Phone className="w-5 h-5 animate-bounce" />
              </div>
              <div>
                <span className="text-sm font-black  tracking-wider text-ink block">
                  Incoming In-App Call (Direct VoIP)
                </span>
                <h4 className="text-sm font-bold text-brand-text">
                  Passenger: {activeCall.callerName} ({activeCall.callerPhone})
                </h4>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={answerCall}
                className="px-4 py-2 bg-canvas hover:bg-canvas text-present-text font-bold text-sm rounded-md shadow-none transition-transform active:scale-95 flex items-center gap-1.5"
              >
                <Phone className="w-4 h-4 fill-current" />
                <span>Answer Call</span>
              </button>
              <button
                onClick={declineCall}
                className="px-3 py-2 bg-absent hover:bg-absent text-ink font-bold text-sm rounded-md transition-colors"
              >
                Decline
              </button>
            </div>
          </div>
        )}
        {/* Driver Tabs */}
        <div className="flex items-center gap-1 p-1 bg-canvas rounded-md border border-subtle">
          <button
            onClick={() => setActiveDriverTab('duty')}
            className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 ${
              activeDriverTab === 'duty'
                ? 'bg-brand text-brand-text shadow-sm'
                : 'text-secondary hover:text-ink'
            }`}
          >
            <Navigation className="w-4 h-4" />
            <span>Duty Console</span>
          </button>

          <button
            onClick={() => setActiveDriverTab('earnings')}
            className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 ${
              activeDriverTab === 'earnings'
                ? 'bg-brand text-brand-text shadow-sm'
                : 'text-secondary hover:text-ink'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Earnings Ledger</span>
          </button>

          <button
            onClick={() => setActiveDriverTab('profile')}
            className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 ${
              activeDriverTab === 'profile'
                ? 'bg-brand text-brand-text shadow-sm'
                : 'text-secondary hover:text-ink'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Driver Dossier</span>
          </button>
        </div>

        {/* TAB 1: ON-DUTY CONSOLE */}
        {activeDriverTab === 'duty' && (
          <div className="flex flex-col gap-4">
            {/* Phone-Only Driver Notice (If driver is basic feature-phone only) */}
            {currentDriver.driverMode === 'phone_only' && (
              <div className="bg-brand-soft border border-brand p-4 rounded-md flex items-start gap-3">
                <Phone className="w-5 h-5 text-brand shrink-0 mt-0.5" />
                <div className="text-sm">
                  <h4 className="font-bold text-ink">Registered Phone-Only Driver Mode</h4>
                  <p className="text-ink mt-0.5">
                    This driver account operates with a basic mobile phone. Ride dispatches are assigned manually by the UKADA control room via standard GSM phone calls. Trip statuses and fares are recorded on the control dashboard.
                  </p>
                </div>
              </div>
            )}

            {/* INCOMING RIDE REQUEST MODAL / BANNER (FR-04) */}
            {incomingTripForDriver && currentDriver.availability === 'online' && !assignedTrip && (
              <div className="    border border-late rounded-md p-5 shadow-none ">
                <div className="flex items-center justify-between mb-3 border-b border-late pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-md bg-brand " />
                    <span className="text-sm font-bold  tracking-wider text-late-text">
                      Incoming Ride Request!
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-sm font-mono tabular-nums font-bold text-ink bg-canvas px-2.5 py-1 rounded-md border border-subtle">
                    <Clock className="w-4 h-4 text-late-text" />
                    <span>{requestCountdown}s</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                  <div className="bg-surface/80 p-3 rounded-md border border-subtle">
                    <span className="text-sm text-secondary  font-semibold">Pickup Point</span>
                    <p className="text-sm font-bold text-ink mt-0.5">{incomingTripForDriver.pickupName}</p>
                  </div>

                  <div className="bg-surface/80 p-3 rounded-md border border-subtle">
                    <span className="text-sm text-secondary  font-semibold">Destination</span>
                    <p className="text-sm font-bold text-ink mt-0.5">{incomingTripForDriver.destinationName}</p>
                  </div>

                  <div className="bg-surface/80 p-3 rounded-md border border-subtle flex flex-col justify-between">
                    <span className="text-sm text-secondary  font-semibold">Fare (Cash)</span>
                    <p className="text-base font-mono tabular-nums font-bold text-late-text tabular-nums">
                      ₦{incomingTripForDriver.estimatedFare}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => acceptRide(incomingTripForDriver.id)}
                    className="flex-1 py-3 bg-present hover:bg-present text-brand-text font-bold text-sm rounded-md shadow-none transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>ACCEPT RIDE (₦{incomingTripForDriver.estimatedFare})</span>
                  </button>

                  <button
                    onClick={() => rejectRide(incomingTripForDriver.id)}
                    className="px-5 py-3 bg-surface hover:bg-surface text-absent-text font-semibold text-sm rounded-md border border-subtle transition-colors"
                  >
                    <XCircle className="w-4 h-4 inline mr-1" />
                    Decline
                  </button>
                </div>
              </div>
            )}

            {/* ACTIVE ASSIGNED TRIP WORKFLOW (FR-06) */}
            {assignedTrip && (
              <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-subtle pb-3">
                  <div>
                    <span className="text-sm font-bold text-late-text  tracking-wider">
                      Active Ride: {assignedTrip.status.toUpperCase()}
                    </span>
                    <h3 className="text-sm font-semibold text-ink mt-0.5">
                      Passenger: {assignedTrip.passengerName}
                    </h3>
                  </div>

                  <button
                    onClick={() =>
                      startInAppCall({
                        targetPassenger: { name: assignedTrip.passengerName, phone: assignedTrip.passengerPhone },
                        tripId: assignedTrip.id,
                        callerRole: 'driver',
                      })
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-present hover:bg-present text-brand-text font-bold text-sm rounded-md transition-colors shadow-sm"
                    aria-label="Direct in-app voice call to passenger" title="Direct in-app voice call to passenger"
                  >
                    <Phone className="w-4 h-4 fill-current" />
                    <span>Call Passenger (In-App)</span>
                  </button>
                </div>

                {/* Route overview */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-canvas p-3.5 rounded-md border border-subtle text-sm">
                  <div>
                    <span className="text-sm text-present-text font-semibold ">Pickup</span>
                    <p className="font-semibold text-ink mt-0.5">{assignedTrip.pickupName}</p>
                  </div>
                  <div>
                    <span className="text-sm text-absent-text font-semibold ">Destination</span>
                    <p className="font-semibold text-ink mt-0.5">{assignedTrip.destinationName}</p>
                  </div>
                </div>

                {/* Lifecycle Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                  {assignedTrip.status === 'accepted' && (
                    <button
                      onClick={() => markArrivedAtPickup(assignedTrip.id)}
                      className="w-full py-3 bg-brand hover:bg-brand text-ink font-bold text-sm rounded-md shadow-none transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      <MapPin className="w-4 h-4" />
                      <span>Arrived at Pickup Location</span>
                    </button>
                  )}

                  {assignedTrip.status === 'arrived' && (
                    <button
                      onClick={() => startTrip(assignedTrip.id)}
                      className="w-full py-3 bg-brand hover:bg-brand text-brand-text font-bold text-sm rounded-md shadow-none transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      <Navigation className="w-4 h-4" />
                      <span>Start Trip with Passenger</span>
                    </button>
                  )}

                  {assignedTrip.status === 'in_progress' && (
                    <div className="w-full flex flex-col gap-2">
                      <button
                        onClick={() => completeTrip(assignedTrip.id, cashCollectedInput || assignedTrip.finalFare)}
                        className="w-full py-3 bg-present hover:bg-present text-brand-text font-bold text-sm rounded-md shadow-none transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        <span>Complete Trip &amp; Collect ₦{assignedTrip.finalFare || assignedTrip.estimatedFare} Cash</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Offline or Waiting State */}
            {!assignedTrip && !incomingTripForDriver && (
              <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-ink">
                    {currentDriver.availability === 'online'
                      ? 'You are Online & Ready for Requests'
                      : 'You are Currently Offline'}
                  </h3>
                  <p className="text-sm text-secondary mt-0.5">
                    {currentDriver.availability === 'online'
                      ? 'GPS active in Ukana Central. Stay parked or patrol near Poly Gate or Ideh Market for immediate dispatches.'
                      : 'Switch online above when ready to receive Okada/Keke ride orders.'}
                  </p>
                </div>

                {currentDriver.availability === 'online' && (
                  <button
                    onClick={() => simulateIncomingRequest(currentDriver.vehicleType)}
                    className="px-4 py-2 bg-brand hover:bg-brand text-brand-text font-bold text-sm rounded-md shadow-none transition-colors shrink-0"
                  >
                    Simulate Incoming Request
                  </button>
                )}
              </div>
            )}

            {/* Live Navigation & Fleet Map */}
            <InteractiveMap
              drivers={drivers}
              activeTrip={assignedTrip}
              landmarks={landmarks}
              className="h-80 w-full"
            />
          </div>
        )}

        {/* TAB 2: DRIVER EARNINGS LEDGER */}
        {activeDriverTab === 'earnings' && (
          <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-subtle pb-4">
              <div>
                <h3 className="text-base font-bold text-ink flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-late-text" />
                  Driver Earnings &amp; Financial Ledger
                </h3>
                <p className="text-sm text-secondary mt-0.5">
                  Real-time aggregation of completed fares, 90% take-home share, and daily bank remittances.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-mono tabular-nums px-3 py-1 bg-present-bg text-present-text border border-present rounded-md font-bold">
                  90% Driver Retained &middot; 10% Fee
                </span>
              </div>
            </div>

            {/* Income Aggregation Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-canvas p-4 rounded-md border border-subtle flex flex-col justify-between">
                <span className="text-sm text-secondary font-semibold  tracking-wider">Today's Income</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-late-text mt-1 tabular-nums">
                  ₦{dailyEarnings.toLocaleString()}
                </p>
                <div className="text-sm text-secondary mt-1 font-mono tabular-nums">
                  {driverTrips.filter(t => isToday(t.completedAt)).length} rides completed today
                </div>
              </div>

              <div className="bg-canvas p-4 rounded-md border border-subtle flex flex-col justify-between">
                <span className="text-sm text-secondary font-semibold  tracking-wider">Weekly Income</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-present-text mt-1 tabular-nums">
                  ₦{weeklyEarnings.toLocaleString()}
                </p>
                <div className="text-sm text-secondary mt-1 font-mono tabular-nums">
                  {driverTrips.filter(t => isThisWeek(t.completedAt)).length} rides completed this week
                </div>
              </div>

              <div className="bg-canvas p-4 rounded-md border border-subtle flex flex-col justify-between">
                <span className="text-sm text-secondary font-semibold  tracking-wider">Monthly Income</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-ink mt-1 tabular-nums">
                  ₦{monthlyEarnings.toLocaleString()}
                </p>
                <div className="text-sm text-secondary mt-1 font-mono tabular-nums">
                  {driverTrips.filter(t => isThisMonth(t.completedAt)).length} rides completed this month
                </div>
              </div>
            </div>

            {/* Overall Revenue Breakdown Banner */}
            <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 text-sm">
                <div>
                  <span className="text-secondary">Total Fares Handled:</span>
                  <p className="font-bold font-mono tabular-nums text-ink text-base">₦{totalGrossCash.toLocaleString()}</p>
                </div>
                <div className="hidden sm:block text-secondary">&bull;</div>
                <div>
                  <span className="text-secondary">Platform Service Fee (10%):</span>
                  <p className="font-bold font-mono tabular-nums text-absent-text text-base">-₦{platformCommission.toLocaleString()}</p>
                </div>
                <div className="hidden sm:block text-secondary">&bull;</div>
                <div>
                  <span className="text-present-text font-semibold">Net Driver Remittance (90%):</span>
                  <p className="font-bold font-mono tabular-nums text-present-text text-base">₦{netEarnings.toLocaleString()}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => alert('Instant Bank Transfer requested! ₦' + (dailyEarnings || 2500) + ' will be remitted to your verified Nigerian bank account within 10 minutes.')}
                className="px-4 py-2.5 bg-brand hover:bg-brand text-brand-text font-bold text-sm rounded-md shadow-none transition-transform active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                Request Instant Bank Remittance
              </button>
            </div>

            {/* Official Automated Payout History Ledger */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-t border-subtle pt-4">
                <h4 className="text-sm font-bold text-ink  tracking-wide">
                  Official Bank Payout History (Remittance Ledger)
                </h4>
                <span className="text-sm text-secondary font-mono tabular-nums">Automated Daily Settlements</span>
              </div>

              <div className="flex flex-col gap-2">
                {[
                  {
                    ref: 'UKD-PAY-9812',
                    date: 'Yesterday, 8:45 PM',
                    bank: 'OPay Bank &middot; 802****981',
                    gross: '₦5,500',
                    net: '₦4,950',
                    status: 'Settled to Account',
                  },
                  {
                    ref: 'UKD-PAY-9418',
                    date: '2 days ago, 9:15 PM',
                    bank: 'First Bank &middot; 309****214',
                    gross: '₦7,200',
                    net: '₦6,480',
                    status: 'Settled to Account',
                  },
                  {
                    ref: 'UKD-PAY-9105',
                    date: '3 days ago, 8:30 PM',
                    bank: 'OPay Bank &middot; 802****981',
                    gross: '₦6,000',
                    net: '₦5,400',
                    status: 'Settled to Account',
                  },
                ].map((payout) => (
                  <div
                    key={payout.ref}
                    className="p-3 bg-canvas rounded-md border border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-present-bg border border-present flex items-center justify-center text-present-text font-mono tabular-nums font-bold text-sm">
                        ₦
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums font-bold text-ink">{payout.ref}</span>
                          <span className="text-sm font-bold px-1.5 py-0.2 bg-present-bg text-present-text rounded border border-present">
                            {payout.status}
                          </span>
                        </div>
                        <p className="text-sm text-secondary mt-0.5">
                          {payout.bank} &middot; {payout.date}
                        </p>
                      </div>
                    </div>

                    <div className="text-right flex items-center sm:flex-col justify-between sm:justify-center">
                      <span className="font-mono tabular-nums font-bold text-present-text text-sm">{payout.net}</span>
                      <span className="text-sm text-secondary font-mono tabular-nums">Gross {payout.gross} (less 10%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Individual Completed Rides Breakdown */}
            <div className="flex flex-col gap-3">
              <h4 className="text-sm font-bold text-ink  tracking-wide border-t border-subtle pt-4">
                Completed Ride Activity ({driverTrips.length} Rides)
              </h4>
              {driverTrips.length === 0 ? (
                <div className="py-6 text-center text-sm text-secondary bg-canvas rounded-md border border-subtle">
                  No completed rides recorded yet today. Complete your next trip to see it listed here!
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {driverTrips.map((trip, idx) => {
                    const fare = trip.finalFare || trip.estimatedFare;
                    const net = Math.round(fare * 0.9);
                    return (
                      <div
                        key={`${trip.id}-${idx}`}
                        className="p-3 bg-canvas rounded-md border border-subtle flex items-center justify-between text-sm"
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-ink">{trip.pickupName} &rarr; {trip.destinationName}</span>
                            <span className="text-sm font-mono tabular-nums px-1.5 py-0.2 bg-canvas text-secondary rounded">
                              {trip.vehicleType.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-sm text-secondary mt-0.5 font-mono tabular-nums">
                            {trip.completedAt ? new Date(trip.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'} &middot; Passenger: {trip.passengerName}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="font-mono tabular-nums font-bold text-present-text">₦{net}</span>
                          <p className="text-sm text-secondary font-mono tabular-nums">Gross ₦{fare}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: DRIVER DOSSIER */}
        {activeDriverTab === 'profile' && (
          <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-5">
            <div className="border-b border-subtle pb-3">
              <h3 className="text-base font-bold text-ink">Driver Identification &amp; Credentials</h3>
              <p className="text-sm text-secondary">Verified by UKADA Control Administration</p>
            </div>

            <div className="flex items-center gap-4">
              <img
                src={resolveImageUrl(currentDriver.photoUrl)}
                alt={currentDriver.fullName}
                className="w-20 h-20 rounded-md object-cover border border-late shadow-none"
              />
              <div>
                <h4 className="text-base font-bold text-ink">{currentDriver.fullName}</h4>
                <p className="text-sm font-mono tabular-nums text-late-text mt-0.5">{currentDriver.driverCode}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="px-2 py-0.5 rounded text-sm font-bold bg-present-bg text-present-text border border-present ">
                    {currentDriver.status}
                  </span>
                  <span className="px-2 py-0.5 rounded text-sm font-bold bg-surface text-ink ">
                    {currentDriver.driverMode === 'app' ? 'App GPS Enabled' : 'Phone-Only Basic'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 bg-canvas rounded-md border border-subtle">
                <span className="text-secondary">Registered Vehicle</span>
                <p className="font-semibold text-ink mt-0.5">{currentDriver.vehicleModel} ({currentDriver.vehicleColor})</p>
              </div>

              <div className="p-3 bg-canvas rounded-md border border-subtle">
                <span className="text-secondary">License Plate</span>
                <p className="font-semibold font-mono tabular-nums text-late-text mt-0.5">{currentDriver.vehicleReg}</p>
              </div>

              <div className="p-3 bg-canvas rounded-md border border-subtle">
                <span className="text-secondary">Authorized Service Zones</span>
                <p className="font-semibold text-ink mt-0.5">{currentDriver.serviceZones.join(', ')}</p>
              </div>

              <div className="p-3 bg-canvas rounded-md border border-subtle">
                <span className="text-secondary">Approval Admin</span>
                <p className="font-semibold text-ink mt-0.5">{currentDriver.approvedBy}</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
