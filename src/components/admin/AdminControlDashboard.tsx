import React, { useState } from 'react';
import { useUkada } from '../../context/UkadaContext';
import { Driver, TripBooking, VehicleType, DriverMode, DriverStatus, FareRule } from '../../types';
import { InteractiveMap } from '../InteractiveMap';
import { UkadaLogo } from '../common/UkadaLogo';
import { ASSET_AVATAR_1, ASSET_AVATAR_2 } from '../../data/mockData';
import { resolveImageUrl } from '../../utils/assetResolver';
import {
  Activity,
  Users,
  Car,
  DollarSign,
  PhoneCall,
  ShieldAlert,
  Settings,
  FileText,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Search,
  Plus,
  Compass,
  MapPin,
  Clock,
  Check,
  TrendingUp,
  UserCheck,
  RotateCcw,
} from 'lucide-react';

export const AdminControlDashboard: React.FC = () => {
  const {
    isSupabaseConfigured,
    trips,
    drivers,
    fareRules,
    serviceZones,
    complaints,
    auditLogs,
    landmarks,
    driverApplications,
    assignManualDispatch,
    registerDriver,
    approveDriverApplication,
    rejectDriverApplication,
    updateDriverStatus,
    updateFareRule,
    updateComplaintStatus,
    toggleServiceZone,
  } = useUkada();

  const [activeAdminTab, setActiveAdminTab] = useState<
    'overview' | 'manual_queue' | 'fleet' | 'live_map' | 'fares' | 'complaints' | 'audit' | 'verification'
  >('overview');

  // Filter states
  const [fleetFilterMode, setFleetFilterMode] = useState<string>('all');
  const [fleetFilterVehicle, setFleetFilterVehicle] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [verificationStatusFilter, setVerificationStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Modals
  const [showAddDriverModal, setShowAddDriverModal] = useState<boolean>(false);
  const [selectedDriverForAction, setSelectedDriverForAction] = useState<Driver | null>(null);
  const [actionReason, setActionReason] = useState<string>('');

  // Manual Dispatch State
  const [selectedTripForDispatch, setSelectedTripForDispatch] = useState<TripBooking | null>(null);
  const [dispatchSelectedDriverId, setDispatchSelectedDriverId] = useState<string>('');
  const [agreedFareInput, setAgreedFareInput] = useState<number>(500);

  // New Driver Form State
  const [newDriverName, setNewDriverName] = useState<string>('');
  const [newDriverPhone, setNewDriverPhone] = useState<string>('+234 ');
  const [newDriverCode, setNewDriverCode] = useState<string>(`UKD-OK-${Math.floor(100 + Math.random() * 900)}`);
  const [newDriverMode, setNewDriverMode] = useState<DriverMode>('app');
  const [newDriverVehicle, setNewDriverVehicle] = useState<VehicleType>('okada');
  const [newDriverReg, setNewDriverReg] = useState<string>('AKW-');
  const [newDriverColor, setNewDriverColor] = useState<string>('Red');
  const [newDriverModel, setNewDriverModel] = useState<string>('Bajaj Boxer 150');
  const [newDriverZone, setNewDriverZone] = useState<string>('Ukana Central Zone');

  // Fare editing states
  const [editingFareRule, setEditingFareRule] = useState<FareRule | null>(null);

  // Toast Feedback State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Calculations
  const activeTripsCount = trips.filter((t) => ['requested', 'searching', 'accepted', 'arrived', 'in_progress'].includes(t.status)).length;
  const manualQueueTrips = trips.filter((t) => t.status === 'manual_dispatch' || t.status === 'searching');
  const onlineDrivers = drivers.filter((d) => d.availability === 'online');
  const phoneOnlyDrivers = drivers.filter((d) => d.driverMode === 'phone_only');
  const totalCompletedVolume = trips
    .filter((t) => t.status === 'completed')
    .reduce((sum, t) => sum + (t.finalFare || t.estimatedFare), 0);
  const totalPlatformFees = Math.round(totalCompletedVolume * 0.1);

  // Handle new driver registration
  const handleRegisterDriverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriverName.trim()) return;

    registerDriver({
      fullName: newDriverName.trim(),
      phone: newDriverPhone.trim(),
      photoUrl: newDriverMode === 'app' ? ASSET_AVATAR_1 : ASSET_AVATAR_2,
      driverCode: newDriverCode.trim(),
      driverMode: newDriverMode,
      vehicleType: newDriverVehicle,
      vehicleReg: newDriverReg.trim(),
      vehicleColor: newDriverColor.trim(),
      vehicleModel: newDriverModel.trim(),
      status: 'approved',
      availability: 'online',
      serviceZones: [newDriverZone],
      currentLat: 5.2860,
      currentLng: 7.6790,
      lastLocationUpdate: new Date().toISOString(),
      approvedBy: 'Admin Michael Essien',
    });

    setShowAddDriverModal(false);
    setNewDriverName('');
    showToast(`Driver ${newDriverCode} onboarded & approved successfully!`);
  };

  const handleManualDispatchConfirm = () => {
    if (!selectedTripForDispatch || !dispatchSelectedDriverId) return;
    assignManualDispatch(selectedTripForDispatch.id, dispatchSelectedDriverId, agreedFareInput, 'Admin Michael Essien');
    setSelectedTripForDispatch(null);
    setDispatchSelectedDriverId('');
    showToast('Ride manually dispatched! Driver and passenger records updated.');
  };

  const handleDriverStatusUpdate = (status: DriverStatus) => {
    if (!selectedDriverForAction) return;
    updateDriverStatus(
      selectedDriverForAction.id,
      status,
      actionReason.trim() || `Administrative ${status} action`,
      'Admin Michael Essien'
    );
    setSelectedDriverForAction(null);
    setActionReason('');
  };

  // Filtered drivers list
  const filteredDrivers = drivers.filter((d) => {
    if (fleetFilterMode !== 'all' && d.driverMode !== fleetFilterMode) return false;
    if (fleetFilterVehicle !== 'all' && d.vehicleType !== fleetFilterVehicle) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        d.fullName.toLowerCase().includes(q) ||
        d.driverCode.toLowerCase().includes(q) ||
        d.phone.includes(q) ||
        d.vehicleReg.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="flex flex-col min-h-screen bg-canvas text-ink">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-3.5 bg-canvas border-b border-subtle">
        <div className="flex items-center gap-4">
          <UkadaLogo size="sm"  />
          <span className="hidden sm:inline-block text-sm font-mono tabular-nums px-2 py-0.5 bg-present-bg text-present-text border border-present rounded font-semibold ">
            Ukana Dispatch Center
          </span>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <div className="hidden sm:flex items-center gap-3 text-ink">
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface/80 border border-subtle text-sm font-mono tabular-nums">
              <span className={`w-1.5 h-1.5 rounded-full ${isSupabaseConfigured ? 'bg-present' : 'bg-brand'}`} />
              <span className="text-ink">
                {isSupabaseConfigured ? 'Backend connected' : 'Backend not connected'}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-present " />
              <span>Fleet Online: <strong className="text-ink font-mono tabular-nums">{onlineDrivers.length}/{drivers.length}</strong></span>
            </span>
            <span className="text-secondary">|</span>
            <span>Manual Queue: <strong className="text-late-text font-mono tabular-nums">{manualQueueTrips.length}</strong></span>
          </div>

          <div className="flex items-center gap-2 pl-2 border-l border-subtle">
            <div className="w-7 h-7 rounded-full bg-surface border border-subtle flex items-center justify-center text-sm font-bold text-late-text">
              ME
            </div>
            <span className="text-sm font-semibold text-ink">Admin Michael</span>
          </div>
        </div>
      </header>

      {!isSupabaseConfigured && <div className="bg-late-bg text-late-text px-4 py-2 text-sm text-center" role="status">Backend not connected yet — figures will appear once Cloudflare D1 is live.</div>}
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="bg-present text-brand-text font-bold px-4 py-2.5 text-sm text-center flex items-center justify-center gap-2 shadow-none animate-in fade-in">
          <CheckCircle className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Admin Content */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_1fr] items-start p-4 sm:p-6 max-w-7xl w-full mx-auto gap-5">
        {/* Navigation Bar */}
        <nav aria-label="Admin" className="flex lg:flex-col items-stretch gap-1 p-1 bg-surface rounded-md border border-subtle overflow-x-auto lg:overflow-visible lg:sticky lg:top-20">
          <button
            onClick={() => setActiveAdminTab('overview')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 lg:w-full lg:justify-start ${
              activeAdminTab === 'overview' ? 'bg-brand text-brand-text shadow-sm' : 'text-secondary hover:text-ink'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Overview &amp; Stats</span>
          </button>

          <button
            onClick={() => setActiveAdminTab('manual_queue')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 lg:w-full lg:justify-start ${
              activeAdminTab === 'manual_queue' ? 'bg-brand text-brand-text shadow-sm' : 'text-secondary hover:text-ink'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            <span>Manual Dispatch Queue ({manualQueueTrips.length})</span>
          </button>

          <button
            onClick={() => setActiveAdminTab('fleet')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 lg:w-full lg:justify-start ${
              activeAdminTab === 'fleet' ? 'bg-brand text-brand-text shadow-sm' : 'text-secondary hover:text-ink'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Fleet &amp; Drivers ({drivers.length})</span>
          </button>

          <button
            onClick={() => setActiveAdminTab('live_map')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 lg:w-full lg:justify-start ${
              activeAdminTab === 'live_map' ? 'bg-brand text-brand-text shadow-sm' : 'text-secondary hover:text-ink'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Live Fleet Map</span>
          </button>

          <button
            onClick={() => setActiveAdminTab('fares')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 lg:w-full lg:justify-start ${
              activeAdminTab === 'fares' ? 'bg-brand text-brand-text shadow-sm' : 'text-secondary hover:text-ink'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Pricing &amp; Zones</span>
          </button>

          <button
            onClick={() => setActiveAdminTab('complaints')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 lg:w-full lg:justify-start ${
              activeAdminTab === 'complaints' ? 'bg-brand text-brand-text shadow-sm' : 'text-secondary hover:text-ink'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>Complaints ({complaints.filter((c) => c.status === 'open').length})</span>
          </button>

          <button
            onClick={() => setActiveAdminTab('audit')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 lg:w-full lg:justify-start ${
              activeAdminTab === 'audit' ? 'bg-brand text-brand-text shadow-sm' : 'text-secondary hover:text-ink'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Audit Trail</span>
          </button>
          <button
            onClick={() => setActiveAdminTab('verification')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 lg:w-full lg:justify-start ${
              activeAdminTab === 'verification' ? 'bg-brand text-brand-text shadow-sm' : 'text-secondary hover:text-ink'
            }`}
          >
            <CheckCircle className="w-4 h-4" />
            <span>Driver Verification ({driverApplications.filter(a => a.status === 'pending').length})</span>
          </button>
        </nav>

        {/* 1. OVERVIEW & STATS TAB */}
        {activeAdminTab === 'overview' && (
          <div className="flex flex-col gap-5">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-canvas border border-subtle rounded-md p-4 shadow-sm flex flex-col justify-between">
                <span className="text-sm font-semibold text-secondary">Total Bookings Today</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-ink tabular-nums mt-2">{trips.length}</p>
                <div className="text-sm text-secondary mt-2">
                  <span>{activeTripsCount} Active</span> &middot; <span>{trips.filter((t) => t.status === 'completed').length} Completed</span>
                </div>
              </div>

              <div className="bg-canvas border border-subtle rounded-md p-4 shadow-sm flex flex-col justify-between">
                <span className="text-sm font-semibold text-late-text">Manual Dispatch Queue</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-late-text tabular-nums mt-2">{manualQueueTrips.length}</p>
                <div className="text-sm text-secondary mt-2">
                  Awaiting phone call assignment
                </div>
              </div>

              <div className="bg-canvas border border-subtle rounded-md p-4 shadow-sm flex flex-col justify-between">
                <span className="text-sm font-semibold text-present-text">Online Fleet in Ukana</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-present-text tabular-nums mt-2">
                  {onlineDrivers.length} <span className="text-sm text-secondary font-normal">/ {drivers.length} Total</span>
                </p>
                <div className="text-sm text-secondary mt-2">
                  <span>{phoneOnlyDrivers.length} Phone-only registered</span>
                </div>
              </div>

              <div className="bg-canvas border border-subtle rounded-md p-4 shadow-sm flex flex-col justify-between">
                <span className="text-sm font-semibold text-secondary">Gross Volume (GMV)</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-ink tabular-nums mt-2">
                  ₦{totalCompletedVolume.toLocaleString()}
                </p>
                <div className="text-sm text-present-text mt-2 font-mono tabular-nums">
                  ₦{totalPlatformFees.toLocaleString()} Platform Fees (10%)
                </div>
              </div>
            </div>

            {/* Live Operational Fleet Map */}
            <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-ink">Live Operations Map: Ukana, Ikot Ekpene, Essien Udim</h3>
                  <p className="text-sm text-secondary">Real-time GPS positions &amp; stationary phone-only driver stands</p>
                </div>
                <button
                  onClick={() => setActiveAdminTab('live_map')}
                  className="px-3 py-1.5 text-sm font-semibold text-late-text hover:text-late-text"
                >
                  Expand Map &rarr;
                </button>
              </div>

              <InteractiveMap
                drivers={drivers}
                landmarks={landmarks}
                className="h-80 w-full"
              />
            </div>

            {/* Recent Trips Table */}
            <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-3">
              <h3 className="text-sm font-bold text-ink">Recent Trips Stream</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-subtle text-secondary text-sm font-semibold ">
                      <th className="py-2.5 px-3">Trip ID</th>
                      <th className="py-2.5 px-3">Vehicle</th>
                      <th className="py-2.5 px-3">Passenger</th>
                      <th className="py-2.5 px-3">Route</th>
                      <th className="py-2.5 px-3">Driver</th>
                      <th className="py-2.5 px-3">Dispatch</th>
                      <th className="py-2.5 px-3">Fare</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-subtle">
                    {trips.slice(0, 6).map((trip, idx) => (
                      <tr key={`${trip.id}-${idx}`} className="hover:bg-surface/40 transition-colors">
                        <td className="py-2.5 px-3 font-mono tabular-nums font-medium text-ink">{trip.id}</td>
                        <td className="py-2.5 px-3  font-semibold text-ink">
                          {trip.vehicleType === 'okada' ? ' Okada' : ' Keke'}
                        </td>
                        <td className="py-2.5 px-3 text-ink font-medium">{trip.passengerName}</td>
                        <td className="py-2.5 px-3 text-ink truncate max-w-xs">
                          {trip.pickupName.split('(')[0]} &rarr; {trip.destinationName.split('(')[0]}
                        </td>
                        <td className="py-2.5 px-3 text-ink">
                          {trip.assignedDriver ? `${trip.assignedDriver.fullName} (${trip.assignedDriver.driverCode})` : 'Unassigned'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-1.5 py-0.5 rounded text-sm font-mono tabular-nums  bg-surface text-ink">
                            {trip.dispatchMethod}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-late-text tabular-nums">
                          ₦{trip.finalFare || trip.estimatedFare}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded text-sm font-bold  ${
                            trip.status === 'completed' ? 'bg-present-bg text-present-text border border-present' :
                            trip.status === 'searching' || trip.status === 'manual_dispatch' ? 'bg-late-bg text-late-text border border-late' :
                            'bg-brand-soft text-brand border border-brand'
                          }`}>
                            {trip.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 2. MANUAL DISPATCH QUEUE (FR-05) */}
        {activeAdminTab === 'manual_queue' && (
          <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-5">
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-ink">Manual Dispatch Queue</h3>
                  <p className="text-sm text-secondary mt-0.5">
                    Assisting passengers whose automatic match timed out, and dispatching basic phone-only drivers.
                  </p>
                </div>
                <span className="px-3 py-1 bg-late-bg text-late-text border border-late rounded-md text-sm font-mono tabular-nums font-bold tabular-nums">
                  {manualQueueTrips.length} Waiting
                </span>
              </div>
            </div>

            {manualQueueTrips.length === 0 ? (
              <div className="py-12 text-center text-secondary text-sm">
                No bookings currently pending in manual dispatch queue. All automated requests are handled.
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {manualQueueTrips.map((trip, idx) => (
                  <div
                    key={`${trip.id}-${idx}`}
                    className="bg-canvas border border-late rounded-md p-4 flex flex-col gap-3 shadow-none"
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-subtle pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-brand " />
                        <span className="text-sm font-bold text-ink  font-mono tabular-nums">{trip.id}</span>
                        <span className="px-2 py-0.5 rounded text-sm font-bold bg-late-bg text-late-text ">
                          {trip.vehicleType}
                        </span>
                      </div>
                      <div className="text-sm text-secondary">
                        Passenger: <strong className="text-ink">{trip.passengerName}</strong> ({trip.passengerPhone})
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                      <div>
                        <span className="text-sm text-secondary  font-semibold">Pickup Location</span>
                        <p className="font-semibold text-ink mt-0.5">{trip.pickupName}</p>
                      </div>
                      <div>
                        <span className="text-sm text-secondary  font-semibold">Destination</span>
                        <p className="font-semibold text-ink mt-0.5">{trip.destinationName}</p>
                      </div>
                      <div>
                        <span className="text-sm text-secondary  font-semibold">Proposed Fare</span>
                        <p className="font-mono tabular-nums font-bold text-late-text text-sm mt-0.5 tabular-nums">
                          ₦{trip.estimatedFare} ({trip.distanceKm} km)
                        </p>
                      </div>
                    </div>

                    {/* Eligible Drivers for this Booking (FR-05) */}
                    <div className="mt-2 pt-3 border-t border-subtle flex flex-col gap-2">
                      <span className="text-sm font-bold text-ink  tracking-wide">
                        Available Eligible Drivers in Ukana (App &amp; Phone-Only):
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {drivers
                          .filter((d) => d.vehicleType === trip.vehicleType && d.status === 'approved')
                          .map((d) => (
                            <div
                              key={d.id}
                              className="p-2.5 bg-canvas rounded-md border border-subtle flex items-center justify-between text-sm"
                            >
                              <div className="flex items-center gap-2">
                                <img
                                  src={resolveImageUrl(d.photoUrl)}
                                  alt={d.fullName}
                                  className="w-8 h-8 rounded-full object-cover shrink-0"
                                />
                                <div>
                                  <p className="font-bold text-ink text-sm leading-tight">{d.fullName}</p>
                                  <p className="text-sm text-secondary font-mono tabular-nums">{d.driverCode} &middot; {d.phone}</p>
                                  <span className={`text-sm font-semibold  ${
                                    d.driverMode === 'phone_only' ? 'text-brand' : 'text-present-text'
                                  }`}>
                                    {d.driverMode === 'phone_only' ? 'Basic Phone' : 'App GPS'}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-col gap-1 items-end">
                                <a
                                  href={`tel:${d.phone.replace(/[^0-9+]/g, '')}`}
                                  className="px-2 py-1 bg-present-bg text-present-text hover:bg-present hover:text-brand-text rounded text-sm font-semibold transition-colors flex items-center gap-1"
                                  aria-label="Call Driver on Phone" title="Call Driver on Phone"
                                >
                                  <PhoneCall className="w-4 h-4" />
                                  <span>Call</span>
                                </a>

                                <button
                                  onClick={() => {
                                    setSelectedTripForDispatch(trip);
                                    setDispatchSelectedDriverId(d.id);
                                    setAgreedFareInput(trip.estimatedFare);
                                  }}
                                  className="px-2.5 py-1 bg-brand hover:bg-brand text-brand-text font-bold rounded text-sm transition-colors"
                                >
                                  Assign Ride
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. FLEET & DRIVERS MANAGEMENT (FR-02) */}
        {activeAdminTab === 'fleet' && (
          <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-subtle pb-3">
              <div>
                <h3 className="text-base font-bold text-ink">Registered Fleet &amp; Driver Onboarding</h3>
                <p className="text-sm text-secondary mt-0.5">
                  App-enabled riders with live GPS and phone-only commercial drivers.
                </p>
              </div>

              <button
                onClick={() => setShowAddDriverModal(true)}
                className="px-4 py-2 bg-brand hover:bg-brand text-brand-text font-bold text-sm rounded-md shadow-none transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Onboard New Driver</span>
              </button>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-3 bg-canvas p-3 rounded-md border border-subtle">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-secondary" />
                <input
                  type="text"
                  placeholder="Search by driver code, name, plate or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-transparent border-none text-sm text-ink placeholder-secondary focus:outline-none w-full"
                />
              </div>

              <div className="flex items-center gap-2 text-sm">
                <span className="text-secondary">Mode:</span>
                <select
                  value={fleetFilterMode}
                  onChange={(e) => setFleetFilterMode(e.target.value)}
                  className="bg-canvas border border-subtle rounded-md px-2.5 py-1 text-ink"
                >
                  <option value="all">All Modes</option>
                  <option value="app">App-Enabled (GPS)</option>
                  <option value="phone_only">Phone-Only (Basic Phone)</option>
                </select>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <span className="text-secondary">Vehicle:</span>
                <select
                  value={fleetFilterVehicle}
                  onChange={(e) => setFleetFilterVehicle(e.target.value)}
                  className="bg-canvas border border-subtle rounded-md px-2.5 py-1 text-ink"
                >
                  <option value="all">All Vehicles</option>
                  <option value="okada">Okada (Motorcycle)</option>
                  <option value="keke">Keke (Tricycle)</option>
                </select>
              </div>
            </div>

            {/* Drivers Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredDrivers.map((driver) => (
                <div
                  key={driver.id}
                  className="bg-canvas border border-subtle rounded-md p-4 flex flex-col justify-between gap-3 hover:border-subtle transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={resolveImageUrl(driver.photoUrl)}
                      alt={driver.fullName}
                      className="w-12 h-12 rounded-full object-cover border border-late shrink-0"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-ink">{driver.fullName}</h4>
                        <span className="font-mono tabular-nums text-sm font-bold text-late-text bg-late-bg px-1.5 py-0.5 rounded border border-late">
                          {driver.driverCode}
                        </span>
                      </div>
                      <p className="text-sm text-secondary font-mono tabular-nums mt-0.5">{driver.phone}</p>
                      <p className="text-sm text-ink mt-1">
                        {driver.vehicleModel} &middot; <strong className="font-mono tabular-nums text-ink">{driver.vehicleReg}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm pt-2 border-t border-subtle">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${
                        driver.availability === 'online' ? 'bg-present' : 'bg-secondary'
                      }`} />
                      <span className="text-ink capitalize">{driver.availability}</span>
                      <span className="text-secondary">&middot;</span>
                      <span className="text-late-text font-semibold font-mono tabular-nums">★ {driver.rating}</span>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-sm font-bold  ${
                      driver.status === 'approved' ? 'bg-present-bg text-present-text' :
                      driver.status === 'suspended' ? 'bg-absent-bg text-absent-text' : 'bg-surface text-ink'
                    }`}>
                      {driver.status}
                    </span>
                  </div>

                  {/* Admin controls */}
                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    {driver.status === 'approved' ? (
                      <button
                        onClick={() => setSelectedDriverForAction(driver)}
                        className="px-2.5 py-1 text-sm font-medium text-absent-text bg-absent-bg border border-absent rounded hover:bg-absent-bg transition-colors"
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        onClick={() => updateDriverStatus(driver.id, 'approved', 'Reactivated by Admin', 'Admin Michael')}
                        className="px-2.5 py-1 text-sm font-bold text-present-text bg-present-bg border border-present rounded hover:bg-present-bg transition-colors"
                      >
                        Approve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. LIVE FLEET MAP TAB */}
        {activeAdminTab === 'live_map' && (
          <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-subtle pb-3">
              <div>
                <h3 className="text-base font-bold text-ink">Live Fleet GPS Radar &amp; Stationary Stands</h3>
                <p className="text-sm text-secondary">
                  Green pulses indicate app-enabled drivers with fresh coordinates (&lt;30s). Blue pins indicate phone-only drivers at physical transport stands.
                </p>
              </div>
            </div>

            <InteractiveMap
              drivers={drivers}
              landmarks={landmarks}
              className="h-[520px] w-full"
            />
          </div>
        )}

        {/* 5. FARE RULES & ZONES CONFIGURATION */}
        {activeAdminTab === 'fares' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Fare Rules */}
            <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-4">
              <h3 className="text-base font-bold text-ink">Fare Rules Configuration</h3>
              <p className="text-sm text-secondary">
                Configured rates apply to passenger estimates and driver fare calculations.
              </p>

              <div className="flex flex-col gap-3">
                {fareRules.map((rule) => (
                  <div key={rule.vehicleType} className="p-4 bg-canvas rounded-md border border-subtle flex flex-col gap-3">
                    <div className="flex items-center justify-between border-b border-subtle pb-2">
                      <span className="text-sm font-bold  text-late-text">
                        {rule.vehicleType === 'okada' ? ' UKADA OKADA (Motorcycle)' : ' UKADA KEKE (Tricycle)'}
                      </span>
                      <button
                        onClick={() => setEditingFareRule(rule)}
                        className="text-sm text-late-text hover:text-brand font-semibold"
                      >
                        Edit Rule
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                      <div>
                        <span className="text-sm text-secondary">Base Fare</span>
                        <p className="font-mono tabular-nums font-bold text-ink tabular-nums mt-0.5">₦{rule.baseFare}</p>
                      </div>
                      <div>
                        <span className="text-sm text-secondary">Rate / km</span>
                        <p className="font-mono tabular-nums font-bold text-ink tabular-nums mt-0.5">₦{rule.perKmRate}</p>
                      </div>
                      <div>
                        <span className="text-sm text-secondary">Minimum Fare</span>
                        <p className="font-mono tabular-nums font-bold text-ink tabular-nums mt-0.5">₦{rule.minFare}</p>
                      </div>
                      <div>
                        <span className="text-sm text-secondary">Cancel Fee</span>
                        <p className="font-mono tabular-nums font-bold text-ink tabular-nums mt-0.5">₦{rule.cancelFee}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Service Zones */}
            <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-4">
              <h3 className="text-base font-bold text-ink">Operating Service Zones</h3>
              <p className="text-sm text-secondary">
                Active geofenced operational zones in Akwa Ibom State.
              </p>

              <div className="flex flex-col gap-2.5">
                {serviceZones.map((zone) => (
                  <div
                    key={zone.id}
                    className="p-3.5 bg-canvas rounded-md border border-subtle flex items-center justify-between text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-ink">{zone.name}</span>
                        <span className="text-sm font-mono tabular-nums text-secondary">({zone.radiusKm} km radius)</span>
                      </div>
                      <p className="text-sm text-secondary mt-0.5">{zone.description}</p>
                    </div>

                    <button
                      onClick={() => toggleServiceZone(zone.id)}
                      className={`px-3 py-1 rounded-md text-sm font-bold transition-colors ${
                        zone.active
                          ? 'bg-present-bg text-present-text border border-present'
                          : 'bg-surface text-secondary'
                      }`}
                    >
                      {zone.active ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. COMPLAINTS & TICKETS TAB */}
        {activeAdminTab === 'complaints' && (
          <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-4">
            <h3 className="text-base font-bold text-ink">Passenger &amp; Driver Support Desk</h3>
            <div className="flex flex-col gap-3">
              {complaints.length === 0 ? (
                <div className="py-8 text-center text-sm text-secondary">No support tickets reported.</div>
              ) : (
                complaints.map((ticket) => (
                  <div key={ticket.id} className="p-4 bg-canvas rounded-md border border-subtle flex flex-col gap-2.5 text-sm">
                    <div className="flex items-center justify-between border-b border-subtle pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums font-bold text-late-text">{ticket.id}</span>
                        <span className="text-ink font-semibold">{ticket.reporterName} ({ticket.reporterRole})</span>
                        <span className="text-secondary font-mono tabular-nums">{ticket.reporterPhone}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-sm font-bold  ${
                        ticket.status === 'resolved' ? 'bg-present-bg text-present-text' : 'bg-absent-bg text-absent-text'
                      }`}>
                        {ticket.status}
                      </span>
                    </div>

                    <p className="text-ink">{ticket.message}</p>

                    {ticket.status !== 'resolved' && (
                      <button
                        onClick={() => updateComplaintStatus(ticket.id, 'resolved', 'Resolved by Admin Michael via phone call')}
                        className="self-start px-3 py-1.5 bg-present text-brand-text font-bold rounded-md text-sm"
                      >
                        Mark as Resolved
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 7. AUDIT LOG TAB */}
        {activeAdminTab === 'audit' && (
          <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-4">
            <h3 className="text-base font-bold text-ink">Administrator Audit Trail</h3>
            <div className="flex flex-col gap-2">
              {auditLogs.map((log, idx) => (
                <div key={`${log.id}-${idx}`} className="p-3 bg-canvas rounded-md border border-subtle flex items-start justify-between text-sm">
                  <div>
                    <span className="font-bold text-ink">{log.action}</span> &middot;{' '}
                    <span className="text-secondary">{log.adminName}</span>
                    <p className="text-ink mt-0.5">{log.details}</p>
                  </div>
                  <span className="font-mono tabular-nums text-sm text-secondary tabular-nums shrink-0 ml-3">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. DRIVER VERIFICATION TAB */}
        {activeAdminTab === 'verification' && (
          <div className="bg-canvas border border-subtle rounded-md p-5 shadow-none flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-subtle pb-4">
              <div>
                <h3 className="text-base font-bold text-ink flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-late-text" />
                  Driver Applicant Verification &amp; Compliance Review
                </h3>
                <p className="text-sm text-secondary mt-0.5">
                  Review applicant details, National Identification Number (NIN), contact credentials, and biometric liveness before granting operational status.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 bg-late-bg text-late-text border border-late rounded-md text-sm font-mono tabular-nums font-bold">
                  {driverApplications.filter((a) => a.status === 'pending').length} Pending Review
                </span>
                <span className="px-3 py-1 bg-present-bg text-present-text border border-present rounded-md text-sm font-mono tabular-nums font-bold">
                  {driverApplications.filter((a) => a.status === 'approved').length} Approved
                </span>
              </div>
            </div>

            {/* Filter Tabs Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-canvas p-2 rounded-md border border-subtle">
              <div className="flex items-center gap-1.5">
                {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setVerificationStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-md text-sm font-semibold capitalize transition-all ${
                      verificationStatusFilter === status
                        ? 'bg-brand text-brand-text font-bold shadow'
                        : 'text-secondary hover:text-brand'
                    }`}
                  >
                    {status === 'all' ? 'All Applications' : `${status} (${driverApplications.filter((a) => a.status === status).length})`}
                  </button>
                ))}
              </div>

              <span className="text-sm text-secondary font-mono tabular-nums">
                Showing {driverApplications.filter((a) => verificationStatusFilter === 'all' || a.status === verificationStatusFilter).length} records
              </span>
            </div>

            <div className="flex flex-col gap-4">
              {driverApplications.filter((a) => verificationStatusFilter === 'all' || a.status === verificationStatusFilter).length === 0 ? (
                <div className="text-center py-12 text-secondary text-sm">
                  <UserCheck className="w-8 h-8 text-secondary mx-auto mb-2" />
                  No driver applications match the selected status filter.
                </div>
              ) : (
                driverApplications
                  .filter((a) => verificationStatusFilter === 'all' || a.status === verificationStatusFilter)
                  .map((app, idx) => (
                  <div
                    key={`${app.id}-${idx}`}
                    className="p-5 bg-canvas rounded-md border border-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-sm font-bold text-ink">{app.fullName}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-sm font-bold  ${
                            app.status === 'approved'
                              ? 'bg-present-bg text-present-text border border-present'
                              : app.status === 'rejected'
                              ? 'bg-absent-bg text-absent-text border border-absent'
                              : 'bg-late-bg text-late-text border border-late'
                          }`}
                        >
                          {app.status === 'pending' ? 'Pending Verification' : app.status}
                        </span>
                        <span className="text-sm text-secondary font-mono tabular-nums">
                          Ref: {app.id} &middot; Applied {new Date(app.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm text-ink">
                        <div className="flex flex-col">
                          <span className="text-sm  tracking-wider text-secondary font-semibold">Contact Email</span>
                          <span className="font-mono tabular-nums text-ink truncate">{app.email}</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm  tracking-wider text-secondary font-semibold">Phone Number</span>
                          <span className="font-mono tabular-nums text-ink">{app.phone}</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm  tracking-wider text-secondary font-semibold">National Identity Number (NIN)</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono tabular-nums font-bold text-late-text bg-canvas px-2 py-0.5 rounded border border-subtle">
                              {app.nin}
                            </span>
                            <span className="text-sm text-present-text font-semibold bg-present-bg px-1.5 py-0.5 rounded border border-present">
                              NIMC Verified
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm  tracking-wider text-secondary font-semibold">Vehicle &amp; Mode</span>
                          <span className="text-ink">
                            {(app.vehicleType || 'okada') === 'okada' ? ' Okada' : ' Keke'} &middot; {app.driverMode === 'phone_only' ? 'Basic Phone' : 'App'}
                          </span>
                          <span className="text-sm text-secondary font-mono tabular-nums">
                            {app.vehicleModel || 'Bajaj Boxer 150cc'} ({app.vehicleReg || 'AKW-PENDING'})
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-secondary">
                        <span className="inline-flex items-center gap-1 text-present-text font-medium">
                          <Check className="w-4 h-4" /> Biometric Face Video &amp; Liveness Verified
                        </span>
                        <span>&middot;</span>
                        <span className="text-secondary">Corridor: {app.serviceZone || 'Ukana Central Zone'}</span>
                        <span>&middot;</span>
                        <span className="text-secondary">SMS &amp; Email receipts dispatched</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-subtle">
                      {app.status === 'pending' && (
                        <>
                          <button
                            onClick={() => {
                              approveDriverApplication(app.id);
                              showToast(`Driver ${app.fullName} approved and enrolled into active fleet!`);
                            }}
                            className="px-4 py-2 bg-present hover:bg-present text-brand-text font-bold rounded-md text-sm transition-colors flex items-center gap-1.5 shadow-none "
                          >
                            <Check className="w-4 h-4" />
                            Approve Driver
                          </button>
                          <button
                            onClick={() => {
                              rejectDriverApplication(app.id, 'Identity verification criteria unfulfilled');
                              showToast(`Application for ${app.fullName} rejected.`);
                            }}
                            className="px-3 py-2 bg-absent-bg hover:bg-absent-bg text-absent-text border border-absent font-semibold rounded-md text-sm transition-colors"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {app.status === 'approved' && (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-present-text font-medium flex items-center gap-1">
                            <CheckCircle className="w-4 h-4" /> Active Driver Profile
                          </span>
                        </div>
                      )}
                      {app.status === 'rejected' && (
                        <button
                          onClick={() => {
                            approveDriverApplication(app.id);
                            showToast(`Application for ${app.fullName} reconsidered & approved!`);
                          }}
                          className="px-3 py-1.5 text-sm bg-surface hover:bg-surface text-ink rounded-md"
                        >
                          Reconsider
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAL: ONBOARD DRIVER */}
      {showAddDriverModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-canvas border border-subtle rounded-md max-w-lg w-full p-5 shadow-none flex flex-col gap-4">
            <div className="border-b border-subtle pb-2">
              <h3 className="text-base font-bold text-ink">Register &amp; Verify New Driver</h3>
              <p className="text-sm text-secondary">Onboard motorcycle (Okada) or tricycle (Keke) transport operator</p>
            </div>

            <form onSubmit={handleRegisterDriverSubmit} className="flex flex-col gap-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-ink font-semibold">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={newDriverName}
                    onChange={(e) => setNewDriverName(e.target.value)}
                    placeholder="e.g. Samuel Umoh"
                    className="bg-canvas border border-subtle rounded-md p-2.5 text-ink"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-ink font-semibold">Phone Number *</label>
                  <input
                    type="text"
                    required
                    value={newDriverPhone}
                    onChange={(e) => setNewDriverPhone(e.target.value)}
                    className="bg-canvas border border-subtle rounded-md p-2.5 text-ink font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-ink font-semibold">Driver Code</label>
                  <input
                    type="text"
                    required
                    value={newDriverCode}
                    onChange={(e) => setNewDriverCode(e.target.value)}
                    className="bg-canvas border border-subtle rounded-md p-2.5 text-ink font-mono tabular-nums"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-ink font-semibold">Driver Mode</label>
                  <select
                    value={newDriverMode}
                    onChange={(e: any) => setNewDriverMode(e.target.value)}
                    className="bg-canvas border border-subtle rounded-md p-2.5 text-ink"
                  >
                    <option value="app">App-Enabled (GPS)</option>
                    <option value="phone_only">Phone-Only (Basic Phone)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-ink font-semibold">Vehicle Type</label>
                  <select
                    value={newDriverVehicle}
                    onChange={(e: any) => setNewDriverVehicle(e.target.value)}
                    className="bg-canvas border border-subtle rounded-md p-2.5 text-ink"
                  >
                    <option value="okada">Okada (Motorcycle)</option>
                    <option value="keke">Keke (Tricycle)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-ink font-semibold">Plate Number</label>
                  <input
                    type="text"
                    value={newDriverReg}
                    onChange={(e) => setNewDriverReg(e.target.value)}
                    placeholder="AKW-123-UK"
                    className="bg-canvas border border-subtle rounded-md p-2.5 text-ink font-mono tabular-nums"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-ink font-semibold">Vehicle Color</label>
                  <input
                    type="text"
                    value={newDriverColor}
                    onChange={(e) => setNewDriverColor(e.target.value)}
                    className="bg-canvas border border-subtle rounded-md p-2.5 text-ink"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-ink font-semibold">Vehicle Make/Model</label>
                  <input
                    type="text"
                    value={newDriverModel}
                    onChange={(e) => setNewDriverModel(e.target.value)}
                    className="bg-canvas border border-subtle rounded-md p-2.5 text-ink"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-subtle">
                <button
                  type="button"
                  onClick={() => setShowAddDriverModal(false)}
                  className="px-4 py-2 text-secondary hover:text-brand"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand hover:bg-brand text-brand-text font-bold rounded-md"
                >
                  Complete Onboarding
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MANUAL DISPATCH ASSIGNMENT CONFIRMATION */}
      {selectedTripForDispatch && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-canvas border border-late rounded-md max-w-sm w-full p-5 shadow-none flex flex-col gap-4 text-sm">
            <h3 className="text-sm font-bold text-ink">Confirm Manual Dispatch Assignment</h3>
            <p className="text-ink">
              Trip <span className="font-mono tabular-nums text-late-text">{selectedTripForDispatch.id}</span> will be formally assigned to driver ID <span className="font-mono tabular-nums text-late-text">{dispatchSelectedDriverId}</span>.
            </p>

            <div className="flex flex-col gap-1.5">
              <label className="font-semibold text-ink">Agreed Fare (₦ Cash)</label>
              <input
                type="number"
                value={agreedFareInput}
                onChange={(e) => setAgreedFareInput(Number(e.target.value))}
                className="bg-canvas border border-subtle rounded-md p-2.5 text-ink font-mono tabular-nums text-sm font-bold"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedTripForDispatch(null)}
                className="px-3 py-2 text-secondary hover:text-brand"
              >
                Cancel
              </button>
              <button
                onClick={handleManualDispatchConfirm}
                className="px-4 py-2 bg-brand hover:bg-brand text-brand-text font-bold rounded-md"
              >
                Confirm &amp; Notify
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SUSPEND DRIVER */}
      {selectedDriverForAction && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-canvas border border-absent rounded-md max-w-sm w-full p-5 shadow-none flex flex-col gap-4 text-sm">
            <h3 className="text-sm font-bold text-ink">Suspend Driver: {selectedDriverForAction.fullName}</h3>
            <p className="text-ink">
              Suspended drivers immediately lose eligibility for new automated matching and manual queue dispatches.
            </p>

            <div className="flex flex-col gap-1.5">
              <label className="font-semibold text-ink">Mandatory Suspension Reason</label>
              <textarea
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="e.g. Overcharging passenger on Ukana - Ikot Ekpene route or expired roadworthiness."
                className="bg-canvas border border-subtle rounded-md p-2.5 text-ink"
                rows={3}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedDriverForAction(null)}
                className="px-3 py-2 text-secondary hover:text-brand"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDriverStatusUpdate('suspended')}
                className="px-4 py-2 bg-absent hover:bg-absent text-ink font-bold rounded-md"
              >
                Confirm Suspension
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT FARE RULE */}
      {editingFareRule && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-canvas border border-subtle rounded-md max-w-sm w-full p-5 shadow-none flex flex-col gap-4 text-sm">
            <h3 className="text-sm font-bold text-ink ">
              Configure {editingFareRule.vehicleType} Fares (₦)
            </h3>

            <div className="flex flex-col gap-2">
              <label className="text-ink">Base Fare (₦)</label>
              <input
                type="number"
                value={editingFareRule.baseFare}
                onChange={(e) => setEditingFareRule({ ...editingFareRule, baseFare: Number(e.target.value) })}
                className="bg-canvas border border-subtle rounded-md p-2 text-ink font-mono tabular-nums"
              />

              <label className="text-ink mt-2">Per-km Rate (₦)</label>
              <input
                type="number"
                value={editingFareRule.perKmRate}
                onChange={(e) => setEditingFareRule({ ...editingFareRule, perKmRate: Number(e.target.value) })}
                className="bg-canvas border border-subtle rounded-md p-2 text-ink font-mono tabular-nums"
              />

              <label className="text-ink mt-2">Minimum Fare (₦)</label>
              <input
                type="number"
                value={editingFareRule.minFare}
                onChange={(e) => setEditingFareRule({ ...editingFareRule, minFare: Number(e.target.value) })}
                className="bg-canvas border border-subtle rounded-md p-2 text-ink font-mono tabular-nums"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingFareRule(null)}
                className="px-3 py-2 text-secondary hover:text-brand"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  updateFareRule(editingFareRule);
                  setEditingFareRule(null);
                }}
                className="px-4 py-2 bg-brand hover:bg-brand text-brand-text font-bold rounded-md"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
