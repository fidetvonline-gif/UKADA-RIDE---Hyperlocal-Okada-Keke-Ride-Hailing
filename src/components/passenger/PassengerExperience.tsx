import React, { useState, useEffect, useRef } from 'react';
import { useUkada } from '../../context/UkadaContext';
import { VehicleType, LocationLandmark, TripBooking } from '../../types';
import { InteractiveMap } from '../InteractiveMap';
import { UkadaLogo } from '../common/UkadaLogo';
import { ASSET_OKADA, ASSET_KEKE } from '../../data/mockData';
import { resolveImageUrl } from '../../utils/assetResolver';
import {
  MapPin,
  Navigation,
  Phone,
  MessageSquare,
  Shield,
  Star,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  History,
  User,
  HelpCircle,
  X,
  CreditCard,
  Banknote,
  Search,
  Share2,
  RotateCcw,
  Compass,
  Tag,
  ChevronRight,
  Sparkles,
  ThumbsUp,
  Check,
  Copy,
  FileText,
  Send,
  Wallet,
  Percent,
  ShieldCheck,
  AlertCircle,
  ArrowUpDown,
  SlidersHorizontal,
  Gift,
  Zap,
  Luggage,
  Bike,
} from 'lucide-react';

// Popular quick destination shortcuts in Ukana corridor
const POPULAR_SHORTCUTS = [
  { id: 'poly-gate', label: 'Poly Main Gate', area: 'Ukana Central' },
  { id: 'ukana-market', label: 'Ukana Market', area: 'Ukana Central' },
  { id: 'ukana-hospital', label: 'Cottage Hospital', area: 'Ukana Central' },
  { id: 'essien-udim-lga', label: 'Secretariat', area: 'Essien Udim' },
  { id: 'ikot-ekpene-plaza', label: 'Ikot Ekpene Plaza', area: 'Ikot Ekpene' },
  { id: 'obo-annang', label: 'Obo Annang Market', area: 'Essien Udim' },
];

// Predefined quick driver chat messages (authentic Nigerian ride-hailing interactions)
const QUICK_CHAT_MESSAGES = [
  "I am waiting by the gate/junction",
  "Please bring an extra clean helmet",
  "I have ₦1,000 note, hope you have change?",
  "I'm wearing a black shirt / holding a backpack",
  "Where are you currently?",
];

// Driver compliments for post-ride feedback
const DRIVER_COMPLIMENTS = [
  'Provided Clean Helmet',
  'Smooth & Safe Ride',
  'Polite & Respectful',
  'Punctual Arrival',
  'Knew Short Routes',
  'Clean Motorcycle/Keke',
  'Fair & Honest',
];

export const PassengerExperience: React.FC = () => {
  const {
    passengerProfile,
    setPassengerProfile,
    landmarks,
    fareRules,
    requestRide,
    activeTrip,
    cancelTrip,
    rateTrip,
    submitComplaint,
    trips,
    drivers,
    fastForwardTrip,
    startInAppCall,
    activeCall,
  } = useUkada();

  // Navigation tab state
  const [activeTab, setActiveTab] = useState<'book' | 'history' | 'safety' | 'wallet' | 'support'>('book');

  // Booking Form State
  const [pickupId, setPickupId] = useState<string>('poly-gate');
  const [destinationId, setDestinationId] = useState<string>('ukana-market');
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType>('okada');
  const [customPickupText, setCustomPickupText] = useState<string>('');
  const [customDestText, setCustomDestText] = useState<string>('');
  const [isDeliveryMode, setIsDeliveryMode] = useState<boolean>(false);
  const [deliveryNote, setDeliveryNote] = useState<string>('');

  // Payment & Promo Code State
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'wallet' | 'transfer'>('cash');
  const [needCashChange, setNeedCashChange] = useState<boolean>(false);
  const [promoCodeInput, setPromoCodeInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount: number; label: string } | null>(null);
  const [promoError, setPromoError] = useState<string>('');
  const [walletBalance, setWalletBalance] = useState<number>(4500); // Simulated UKADA Wallet in Naira
  const [showWalletModal, setShowWalletModal] = useState<boolean>(false);
  const [topUpAmount, setTopUpAmount] = useState<number>(2000);
  const [topUpSuccess, setTopUpSuccess] = useState<boolean>(false);

  // Modals & UI States
  const [showCallModal, setShowCallModal] = useState<boolean>(false);
  const [showSosModal, setShowSosModal] = useState<boolean>(false);
  const [showComplaintModal, setShowComplaintModal] = useState<boolean>(false);
  const [showFareBreakdown, setShowFareBreakdown] = useState<boolean>(false);
  const [showShareToast, setShowShareToast] = useState<string | null>(null);

  // Chat Drawer & Messages with Driver
  const [showChatDrawer, setShowChatDrawer] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'passenger' | 'driver'; text: string; time: string }>>([
    {
      sender: 'driver',
      text: "Hello! I have accepted your ride request. Heading your way now.",
      time: 'Just now',
    },
  ]);
  const [customChatInput, setCustomChatInput] = useState<string>('');

  // Completed Trip Rating & Receipt State
  const [completedTripToReview, setCompletedTripToReview] = useState<TripBooking | null>(null);
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [selectedCompliments, setSelectedCompliments] = useState<string[]>(['Provided Clean Helmet', 'Smooth & Safe Ride']);
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [tipAmount, setTipAmount] = useState<number>(0);
  const [ratingSubmitted, setRatingSubmitted] = useState<boolean>(false);
  const [showReceiptModal, setShowReceiptModal] = useState<TripBooking | null>(null);

  // Track active trip lifecycle for seamless completion transition
  const previousTripRef = useRef<TripBooking | undefined>(activeTrip);
  const trackedTripIdRef = useRef<string | null>(null);

  // Complaint Form State
  const [complaintCategory, setComplaintCategory] = useState<'overcharging' | 'safety' | 'driver_behavior' | 'route_issue' | 'other'>('driver_behavior');
  const [complaintText, setComplaintText] = useState<string>('');
  const [complaintSubmitted, setComplaintSubmitted] = useState<boolean>(false);

  // Profile Form State
  const [nameInput, setNameInput] = useState<string>(passengerProfile.name);
  const [phoneInput, setPhoneInput] = useState<string>(passengerProfile.phone);
  const [profileSaved, setProfileSaved] = useState<boolean>(false);

  // History filtering
  const [historyFilter, setHistoryFilter] = useState<'all' | 'okada' | 'keke'>('all');

  // Watch for trip state transitions
  useEffect(() => {
    if (activeTrip) {
      trackedTripIdRef.current = activeTrip.id;
    } else if (trackedTripIdRef.current && !activeTrip) {
      // An active trip just finished or was completed!
      const justCompleted = trips.find((t) => t.id === trackedTripIdRef.current && t.status === 'completed');
      if (justCompleted && !completedTripToReview) {
        setCompletedTripToReview(justCompleted);
        setRatingSubmitted(false);
      }
      trackedTripIdRef.current = null;
    }
    previousTripRef.current = activeTrip;
  }, [activeTrip, trips, completedTripToReview]);

  // Lookup current pickup & destination
  const pickupLandmark = landmarks.find((l) => l.id === pickupId) || landmarks[0] || {
    id: 'poly-gate',
    name: 'Federal Poly Ukana (Main Gate)',
    area: 'Ukana Central',
    lat: 5.2891,
    lng: 7.6834,
    type: 'campus',
  };

  const destLandmark = landmarks.find((l) => l.id === destinationId) || landmarks[1] || {
    id: 'ukana-market',
    name: 'Ukana Ikot Ideh Market & Junction',
    area: 'Ukana Central',
    lat: 5.2815,
    lng: 7.6750,
    type: 'market',
  };

  // Distance calculation (approx in km)
  const calculateApproxDist = (pLat: number, pLng: number, dLat: number, dLng: number) => {
    const R = 6371;
    const dLatRad = ((dLat - pLat) * Math.PI) / 180;
    const dLngRad = ((dLng - pLng) * Math.PI) / 180;
    const a =
      Math.sin(dLatRad / 2) * Math.sin(dLatRad / 2) +
      Math.cos((pLat * Math.PI) / 180) *
        Math.cos((dLat * Math.PI) / 180) *
        Math.sin(dLngRad / 2) *
        Math.sin(dLngRad / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.max(0.9, Number((R * c).toFixed(1)));
  };

  const currentDistanceKm = calculateApproxDist(
    pickupLandmark.lat,
    pickupLandmark.lng,
    destLandmark.lat,
    destLandmark.lng
  );

  const okadaRule = fareRules.find((r) => r.vehicleType === 'okada') || fareRules[0] || {
    vehicleType: 'okada',
    baseFare: 150,
    perKmRate: 80,
    minFare: 200,
    cancelFee: 50,
  };

  const kekeRule = fareRules.find((r) => r.vehicleType === 'keke') || fareRules[1] || {
    vehicleType: 'keke',
    baseFare: 250,
    perKmRate: 110,
    minFare: 300,
    cancelFee: 100,
  };

  const rawOkadaFare = Math.max(
    okadaRule.minFare,
    Math.ceil((okadaRule.baseFare + currentDistanceKm * okadaRule.perKmRate) / 50) * 50
  );

  const rawKekeFare = Math.max(
    kekeRule.minFare,
    Math.ceil((kekeRule.baseFare + currentDistanceKm * kekeRule.perKmRate) / 50) * 50
  );

  const discountAmount = appliedPromo ? appliedPromo.discount : 0;
  const okadaEstimate = Math.max(okadaRule.minFare, rawOkadaFare - discountAmount);
  const kekeEstimate = Math.max(kekeRule.minFare, rawKekeFare - discountAmount);
  const activeFareEstimate = selectedVehicle === 'okada' ? okadaEstimate : kekeEstimate;

  // Swap pickup & destination
  const handleSwapLocations = () => {
    const tempP = pickupId;
    const tempCustomP = customPickupText;
    setPickupId(destinationId);
    setCustomPickupText(customDestText);
    setDestinationId(tempP);
    setCustomDestText(tempCustomP);
  };

  // Promo Code Validation
  const handleApplyPromo = () => {
    setPromoError('');
    const clean = promoCodeInput.trim().toUpperCase();
    if (clean === 'UKANA2026' || clean === 'UKANA') {
      setAppliedPromo({ code: clean, discount: 100, label: '₦100 UKADA Launch Discount' });
    } else if (clean === 'CAMPUS' || clean === 'POLY') {
      setAppliedPromo({ code: clean, discount: 150, label: '₦150 Federal Poly Student Discount' });
    } else if (clean === 'FIRSTFREE') {
      setAppliedPromo({ code: clean, discount: 200, label: '₦200 First-Time Commuter Discount' });
    } else {
      setPromoError('Invalid promo code. Try UKANA2026 or CAMPUS');
    }
  };

  // Book ride handler
  const handleConfirmBooking = () => {
    let finalPickupNote = customPickupText.trim();
    let finalDestNote = customDestText.trim();
    if (isDeliveryMode && deliveryNote.trim()) {
      finalDestNote = `[PARCEL DELIVERY: ${deliveryNote.trim()}] ${finalDestNote}`.trim();
    }
    if (needCashChange && paymentMethod === 'cash') {
      finalPickupNote = `[CHANGE NEEDED: ₦1,000/₦5,000 note] ${finalPickupNote}`.trim();
    }

    const trip = requestRide(
      pickupId,
      destinationId,
      selectedVehicle,
      finalPickupNote || undefined,
      finalDestNote || undefined
    );

    trackedTripIdRef.current = trip.id;
    setActiveTab('book');

    // Reset fresh chat messages for this trip
    setChatMessages([
      {
        sender: 'driver',
        text: `Hello ${passengerProfile.name.split(' ')[0]}! UKADA dispatched. I am heading to ${trip.pickupName.split('(')[0].trim()}.`,
        time: 'Just now',
      },
    ]);

    return trip;
  };

  // Send quick chat message
  const handleSendChatMessage = (textToSend: string) => {
    if (!textToSend.trim()) return;
    const newMsg = {
      sender: 'passenger' as const,
      text: textToSend.trim(),
      time: 'Just now',
    };
    setChatMessages((prev) => [...prev, newMsg]);
    setCustomChatInput('');

    // Simulate authentic driver response after 1.5 seconds
    setTimeout(() => {
      let reply = "Copy that! I am on the way.";
      const lower = textToSend.toLowerCase();
      if (lower.includes('gate') || lower.includes('junction') || lower.includes('waiting')) {
        reply = "Noted! Arriving right at the spot in ~2 minutes. Look out for the vehicle.";
      } else if (lower.includes('helmet')) {
        reply = "Yes, I have a sanitized passenger helmet right here in the carrier.";
      } else if (lower.includes('change') || lower.includes('1,000') || lower.includes('5,000')) {
        reply = "No problem at all! I have cash change ready.";
      } else if (lower.includes('where')) {
        reply = "Just passing the junction now, turning into your street!";
      } else if (lower.includes('black') || lower.includes('shirt') || lower.includes('bag')) {
        reply = "Got it! I see you ahead.";
      }

      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'driver' as const,
          text: reply,
          time: 'Just now',
        },
      ]);
    }, 1200);
  };

  // Rate trip completion
  const handleRateSubmit = () => {
    if (completedTripToReview) {
      const fullFeedback = [
        selectedCompliments.join(', '),
        feedbackInput.trim() ? `Note: ${feedbackInput.trim()}` : '',
        tipAmount > 0 ? `Tipped: ₦${tipAmount}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      rateTrip(completedTripToReview.id, ratingInput, fullFeedback);
      setRatingSubmitted(true);
      setTimeout(() => {
        setCompletedTripToReview(null);
        setRatingSubmitted(false);
      }, 1800);
    }
  };

  // Share trip tracking
  const handleShareTrip = (tripId: string) => {
    const text = `I am riding with UKADA in Ukana! Trip #${tripId}. Track my ride live at: https://ukada.app/track/${tripId}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setShowShareToast('Tracking link copied to clipboard! Share on WhatsApp or SMS.');
      setTimeout(() => setShowShareToast(null), 3500);
    }
  };

  // Re-book past route
  const handleRebookRoute = (t: TripBooking) => {
    const matchedP = landmarks.find((l) => l.name === t.pickupName);
    const matchedD = landmarks.find((l) => l.name === t.destinationName);
    if (matchedP) setPickupId(matchedP.id);
    if (matchedD) setDestinationId(matchedD.id);
    setSelectedVehicle(t.vehicleType);
    setActiveTab('book');
  };

  // Top up wallet simulation
  const handleFundWallet = () => {
    setWalletBalance((prev) => prev + topUpAmount);
    setTopUpSuccess(true);
    setTimeout(() => {
      setTopUpSuccess(false);
      setShowWalletModal(false);
    }, 1500);
  };

  // Complaint submit
  const handleComplaintSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintText.trim()) return;
    submitComplaint(complaintCategory, complaintText, activeTrip?.id, 'passenger');
    setComplaintSubmitted(true);
    setTimeout(() => {
      setShowComplaintModal(false);
      setComplaintSubmitted(false);
      setComplaintText('');
    }, 1500);
  };

  const passengerTrips = trips.filter((t) => t.passengerId === passengerProfile.id);
  const filteredTrips = passengerTrips.filter((t) => {
    if (historyFilter === 'all') return true;
    return t.vehicleType === historyFilter;
  });

  // Calculate 4-digit safety PIN for passenger verification
  const boardingSafetyPin = activeTrip
    ? String(Math.abs(activeTrip.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 1024))).slice(-4).padStart(4, '7')
    : '4829';

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-slate-100">
      {/* Toast Notification */}
      {showShareToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 animate-bounce">
          <CheckCircle2 className="w-4 h-4" />
          <span>{showShareToast}</span>
        </div>
      )}

      {/* TOP HEADER & PASSENGER MOBILITY BAR */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-2.5 bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
        <div className="flex items-center gap-3">
          <UkadaLogo size="sm" subtitle="PASSENGER TRANSIT" />
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-semibold text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Ukana &amp; Ikot Ekpene Corridor
          </span>
        </div>

        {/* Quick Tools: Wallet + SOS Emergency Hotline */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* UKADA In-App Wallet Balance */}
          <button
            onClick={() => setShowWalletModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-300 bg-amber-950/40 border border-amber-800/80 rounded-lg hover:bg-amber-900/50 transition-colors shadow-sm"
            title="UKADA Passenger Cashless Wallet"
          >
            <Wallet className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono tabular-nums font-bold">₦{walletBalance.toLocaleString()}</span>
          </button>

          {/* SOS Emergency Hotline Trigger */}
          <button
            onClick={() => setShowSosModal(true)}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-rose-300 bg-rose-950/60 border border-rose-800/80 rounded-lg hover:bg-rose-900/70 transition-colors shadow-sm"
            title="Emergency Police & Control Room SOS Desk"
          >
            <Shield className="w-3.5 h-3.5 text-rose-400" />
            <span>SOS</span>
          </button>

          {/* Profile Avatar */}
          <button
            onClick={() => setActiveTab('wallet')}
            className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-amber-400 hover:border-amber-500 transition-colors"
            title={passengerProfile.name}
          >
            {passengerProfile.name.slice(0, 2).toUpperCase()}
          </button>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-5 flex flex-col gap-4">
        {/* PASSENGER NAVIGATION TABS */}
        <div className="flex items-center gap-1 p-1 bg-slate-900/90 rounded-2xl border border-slate-800 shadow-md">
          <button
            onClick={() => setActiveTab('book')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'book'
                ? 'bg-amber-500 text-slate-950 shadow-md scale-[1.01]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{activeTrip ? 'Active Ride' : 'Book a Ride'}</span>
            {activeTrip && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping ml-0.5" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'history'
                ? 'bg-amber-500 text-slate-950 shadow-md scale-[1.01]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>My Trips ({passengerTrips.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('safety')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'safety'
                ? 'bg-amber-500 text-slate-950 shadow-md scale-[1.01]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Safety &amp; Rules</span>
            <span className="sm:hidden">Safety</span>
          </button>

          <button
            onClick={() => setActiveTab('wallet')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'wallet'
                ? 'bg-amber-500 text-slate-950 shadow-md scale-[1.01]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Wallet &amp; Profile</span>
            <span className="sm:hidden">Wallet</span>
          </button>

          <button
            onClick={() => setActiveTab('support')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'support'
                ? 'bg-amber-500 text-slate-950 shadow-md scale-[1.01]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Help &amp; Complaints</span>
            <span className="sm:hidden">Support</span>
          </button>
        </div>

        {/* TAB 1: BOOKING & ACTIVE TRIP EXPERIENCE */}
        {activeTab === 'book' && (
          <div className="flex flex-col gap-4">
            {/* LIVE TRIP IN PROGRESS / ASSIGNED CARD */}
            {activeTrip && (
              <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col gap-4 relative overflow-hidden">
                <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-500 via-emerald-400 to-amber-500 animate-pulse" />

                {/* Status Bar */}
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    {activeTrip.status === 'searching' && (
                      <div className="w-3 h-3 rounded-full bg-amber-400 animate-ping" />
                    )}
                    {activeTrip.status === 'accepted' && (
                      <div className="w-3 h-3 rounded-full bg-blue-400 animate-pulse" />
                    )}
                    {activeTrip.status === 'arrived' && (
                      <div className="w-3 h-3 rounded-full bg-emerald-400" />
                    )}
                    {activeTrip.status === 'in_progress' && (
                      <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                    )}

                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                        {activeTrip.status === 'searching' && '1/4 Searching Nearby Riders...'}
                        {activeTrip.status === 'manual_dispatch' && 'Control Room Assisted Dispatch'}
                        {activeTrip.status === 'accepted' && '2/4 Driver En Route to You'}
                        {activeTrip.status === 'arrived' && '3/4 Driver Has Arrived at Pickup!'}
                        {activeTrip.status === 'in_progress' && '4/4 On Trip • En Route to Destination'}
                        {activeTrip.status === 'completed' && 'Trip Completed'}
                      </span>
                      <p className="text-[11px] text-slate-400">
                        {activeTrip.status === 'searching' && 'Matching verified riders within 3 km in Ukana'}
                        {activeTrip.status === 'accepted' && 'Your rider is on the way. Check plate before boarding'}
                        {activeTrip.status === 'arrived' && 'Meet your rider outside. Show the 4-digit Safety PIN'}
                        {activeTrip.status === 'in_progress' && 'Enjoy your ride. Safety helmet must remain strapped'}
                      </p>
                    </div>
                  </div>

                  {/* Trip ID badge */}
                  <span className="text-[11px] font-mono text-slate-400 bg-slate-950 px-2 py-1 rounded-md border border-slate-800 tabular-nums">
                    {activeTrip.id}
                  </span>
                </div>

                {/* SEARCHING RADAR VIEW */}
                {activeTrip.status === 'searching' && (
                  <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-950/70 p-4 rounded-xl border border-slate-800/80">
                    <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
                      <div className="absolute inset-0 rounded-full bg-amber-500/20 animate-ping" />
                      <div className="w-12 h-12 rounded-full border-2 border-amber-400 border-t-transparent animate-spin flex items-center justify-center">
                        <Search className="w-5 h-5 text-amber-400" />
                      </div>
                    </div>

                    <div className="flex-1 text-center sm:text-left">
                      <h4 className="text-sm font-bold text-white">
                        Searching for nearest {activeTrip.vehicleType === 'okada' ? 'Okada Motorcycle' : 'Keke Tricycle'}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1">
                        Broadcasting to verified riders in Ukana &amp; Federal Poly corridor. If driver does not accept within 15s, our local control room will auto-assign via call.
                      </p>
                    </div>

                    {/* Quick Simulation & Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => fastForwardTrip(activeTrip.id)}
                        className="px-3.5 py-2 text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-all shadow-md flex items-center gap-1.5"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Simulate Match</span>
                      </button>

                      <button
                        onClick={() => cancelTrip(activeTrip.id, 'Passenger cancelled during search')}
                        className="px-3 py-2 text-xs font-semibold text-rose-300 bg-rose-950/50 border border-rose-800/70 rounded-xl hover:bg-rose-900"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* ASSIGNED DRIVER CARD & BOARDING PIN (Stages: Accepted, Arrived, In Progress) */}
                {activeTrip.assignedDriver && ['accepted', 'arrived', 'in_progress'].includes(activeTrip.status) && (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-950/80 p-4 rounded-xl border border-slate-800">
                      {/* Driver Info */}
                      <div className="flex items-center gap-3.5">
                        <div className="relative">
                          <img
                            src={resolveImageUrl(activeTrip.assignedDriver.photoUrl)}
                            alt={activeTrip.assignedDriver.fullName}
                            className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-500 shadow-md shrink-0"
                          />
                          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center">
                            <Check className="w-3 h-3 text-slate-950 font-bold" />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-bold text-white">
                              {activeTrip.assignedDriver.fullName}
                            </h4>
                            <span className="px-1.5 py-0.5 text-[10px] font-mono bg-amber-500/20 text-amber-300 rounded border border-amber-500/30">
                              {activeTrip.assignedDriver.driverCode}
                            </span>
                          </div>

                          <p className="text-xs text-slate-400 mt-0.5">
                            {activeTrip.assignedDriver.vehicleModel} &middot; {activeTrip.assignedDriver.vehicleColor}
                          </p>

                          <div className="flex items-center gap-2 text-xs mt-1.5">
                            {/* License Plate Badge */}
                            <span className="font-mono bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-extrabold text-xs shadow-sm">
                              {activeTrip.assignedDriver.vehicleReg}
                            </span>
                            <span className="flex items-center gap-0.5 text-amber-400 font-bold">
                              <Star className="w-3.5 h-3.5 fill-current" />
                              <span>{activeTrip.assignedDriver.rating}</span>
                            </span>
                            <span className="text-slate-400 text-[11px]">
                              ({activeTrip.assignedDriver.totalTrips} rides)
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Safety Boarding PIN */}
                      <div className="bg-slate-900/90 border border-amber-500/40 rounded-xl p-3 flex flex-col items-center justify-center text-center sm:min-w-[140px]">
                        <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                          <Shield className="w-3 h-3 text-amber-400" />
                          <span>Boarding PIN</span>
                        </span>
                        <div className="font-mono text-xl font-extrabold text-amber-400 tracking-widest mt-0.5">
                          {boardingSafetyPin}
                        </div>
                        <span className="text-[9px] text-slate-400 mt-0.5">Give PIN to driver</span>
                      </div>
                    </div>

                    {/* Driver Communication & Action Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Direct In-App VoIP Call Button */}
                      <button
                        onClick={() =>
                          startInAppCall({
                            targetDriver: activeTrip.assignedDriver,
                            tripId: activeTrip.id,
                            callerRole: 'passenger',
                          })
                        }
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all shadow-md shadow-emerald-500/20"
                        title="Direct in-app voice call (No phone credit / airtime needed)"
                      >
                        <Phone className="w-3.5 h-3.5 fill-current" />
                        <span>Direct In-App Call</span>
                      </button>

                      {/* Quick Chat Drawer Toggle */}
                      <button
                        onClick={() => setShowChatDrawer(!showChatDrawer)}
                        className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-xl border transition-colors ${
                          showChatDrawer
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Chat with Rider</span>
                      </button>

                      {/* Share Trip Link */}
                      <button
                        onClick={() => handleShareTrip(activeTrip.id)}
                        className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-300 bg-slate-800/80 border border-slate-700 rounded-xl hover:bg-slate-700 transition-colors"
                        title="Share live location with friends or family on WhatsApp"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Share Trip</span>
                      </button>

                      {/* Simulator Fast-Forward Control */}
                      <button
                        onClick={() => fastForwardTrip(activeTrip.id)}
                        className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-amber-300 bg-amber-950/40 border border-amber-800/80 rounded-xl hover:bg-amber-900/60 transition-colors ml-auto"
                        title="Test next stage of ride progression"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          {activeTrip.status === 'accepted' && 'Simulate Arrived'}
                          {activeTrip.status === 'arrived' && 'Simulate Trip Start'}
                          {activeTrip.status === 'in_progress' && 'Simulate Complete'}
                        </span>
                      </button>
                    </div>

                    {/* Quick In-App Chat Drawer */}
                    {showChatDrawer && (
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-3">
                        <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                          <span className="text-xs font-bold text-white flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
                            <span>Quick Chat with {activeTrip.assignedDriver.fullName.split(' ')[0]}</span>
                          </span>
                          <button
                            onClick={() => setShowChatDrawer(false)}
                            className="text-slate-400 hover:text-white"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Chat History */}
                        <div className="max-h-40 overflow-y-auto flex flex-col gap-2 p-1 text-xs">
                          {chatMessages.map((msg, idx) => (
                            <div
                              key={idx}
                              className={`flex flex-col max-w-[85%] ${
                                msg.sender === 'passenger' ? 'self-end items-end' : 'self-start items-start'
                              }`}
                            >
                              <div
                                className={`px-3 py-2 rounded-xl text-xs ${
                                  msg.sender === 'passenger'
                                    ? 'bg-amber-500 text-slate-950 font-medium'
                                    : 'bg-slate-800 text-slate-200 border border-slate-700'
                                }`}
                              >
                                {msg.text}
                              </div>
                              <span className="text-[9px] text-slate-500 mt-0.5">{msg.time}</span>
                            </div>
                          ))}
                        </div>

                        {/* Quick Canned Chips */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {QUICK_CHAT_MESSAGES.map((canned, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleSendChatMessage(canned)}
                              className="text-[11px] px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg border border-slate-700/80 transition-colors text-left"
                            >
                              {canned}
                            </button>
                          ))}
                        </div>

                        {/* Custom message form */}
                        <div className="flex items-center gap-2 mt-1">
                          <input
                            type="text"
                            value={customChatInput}
                            onChange={(e) => setCustomChatInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSendChatMessage(customChatInput);
                            }}
                            placeholder="Type a message to driver..."
                            className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                          />
                          <button
                            onClick={() => handleSendChatMessage(customChatInput)}
                            className="p-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-bold transition-colors"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TRIP ROUTE SUMMARY & SAFETY BOARDING CHECKLIST */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                  <div className="flex items-start gap-2.5">
                    <div className="w-3 h-3 rounded-full bg-emerald-400 mt-1 shrink-0 ring-4 ring-emerald-500/20" />
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Pickup Point</span>
                      <p className="font-bold text-slate-100">{activeTrip.pickupName}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="w-3 h-3 rounded-full bg-rose-400 mt-1 shrink-0 ring-4 ring-rose-500/20" />
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Destination</span>
                      <p className="font-bold text-slate-100">{activeTrip.destinationName}</p>
                    </div>
                  </div>
                </div>

                {/* Fare & Cash Payment Notice */}
                <div className="flex items-center justify-between text-xs bg-amber-500/10 border border-amber-500/20 px-3.5 py-2.5 rounded-xl text-amber-300">
                  <div className="flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-amber-400" />
                    <span>
                      {paymentMethod === 'cash' ? 'Pay Cash to Rider at Destination' : 'UKADA Cashless Payment'}
                    </span>
                  </div>
                  <span className="font-bold text-base text-white font-mono tabular-nums">
                    ₦{activeTrip.finalFare || activeTrip.estimatedFare}
                  </span>
                </div>
              </div>
            )}

            {/* LIVE INTERACTIVE MAP WITH VEHICLE RADAR & FLEET */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
              <InteractiveMap
                drivers={drivers}
                activeTrip={activeTrip}
                landmarks={landmarks}
                selectedLandmark={pickupLandmark}
                onSelectLandmark={(lm) => {
                  if (!activeTrip) {
                    setDestinationId(lm.id);
                  }
                }}
                className="h-72 sm:h-96 w-full"
              />

              {/* Map floating hint */}
              <div className="absolute bottom-3 left-3 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/80 text-[11px] text-slate-300 flex items-center gap-2 shadow-lg">
                <Compass className="w-3.5 h-3.5 text-amber-400" />
                <span>Tap any landmark on the map to set destination</span>
              </div>
            </div>

            {/* BOOKING PLANNING SUITE (Rendered when no active trip) */}
            {!activeTrip && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-2xl flex flex-col gap-5">
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      <Navigation className="w-4 h-4 text-amber-400" />
                      <span>Where would you like to go?</span>
                    </h2>
                    <span className="text-xs text-amber-400 font-mono">Ukana Transit Hub</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Transparent local rates, vetted helmet-certified riders, and direct in-app voice calling.
                  </p>
                </div>

                {/* Popular Destinations Quick Chips */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Quick Landmark Shortcuts:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_SHORTCUTS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setDestinationId(s.id)}
                        className={`text-xs px-2.5 py-1 rounded-lg border transition-all flex items-center gap-1 ${
                          destinationId === s.id
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500 font-bold'
                            : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                        }`}
                      >
                        <MapPin className="w-3 h-3 text-amber-400" />
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Route Inputs (Pickup & Destination) with Swap Button */}
                <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800 flex flex-col gap-3 relative">
                  {/* Pickup Selection */}
                  <div className="flex items-start gap-3">
                    <div className="w-3 h-3 rounded-full bg-emerald-400 mt-3 shrink-0 ring-4 ring-emerald-500/20" />
                    <div className="flex-1 flex flex-col gap-1">
                      <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                        Pickup Location in Ukana
                      </label>
                      <select
                        value={pickupId}
                        onChange={(e) => setPickupId(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 transition-colors font-medium"
                      >
                        {landmarks.map((landmark) => (
                          <option key={`p-${landmark.id}`} value={landmark.id}>
                            {landmark.name} ({landmark.area})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={customPickupText}
                        onChange={(e) => setCustomPickupText(e.target.value)}
                        placeholder="Specific pickup landmark or gate (e.g. Near Faculty of Science)..."
                        className="bg-slate-900/60 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* Swap Button Divider */}
                  <div className="relative flex items-center justify-center my-0.5">
                    <div className="border-t border-slate-800 flex-1" />
                    <button
                      type="button"
                      onClick={handleSwapLocations}
                      className="mx-3 p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 transition-transform active:scale-90"
                      title="Swap pickup and destination"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                    <div className="border-t border-slate-800 flex-1" />
                  </div>

                  {/* Destination Selection */}
                  <div className="flex items-start gap-3">
                    <div className="w-3 h-3 rounded-full bg-rose-400 mt-3 shrink-0 ring-4 ring-rose-500/20" />
                    <div className="flex-1 flex flex-col gap-1">
                      <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                        Drop-Off Destination
                      </label>
                      <select
                        value={destinationId}
                        onChange={(e) => setDestinationId(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 transition-colors font-medium"
                      >
                        {landmarks.map((landmark) => (
                          <option key={`d-${landmark.id}`} value={landmark.id}>
                            {landmark.name} ({landmark.area})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={customDestText}
                        onChange={(e) => setCustomDestText(e.target.value)}
                        placeholder="Specific drop-off instructions or house landmark..."
                        className="bg-slate-900/60 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* Route Quick Metrics */}
                  <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-slate-800/80">
                    <span className="flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-amber-400" />
                      <span>Distance: <strong className="text-white font-mono">{currentDistanceKm} km</strong></span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Est. Transit: <strong className="text-white font-mono">{Math.round(currentDistanceKm * 2.5)} mins</strong></span>
                    </span>
                  </div>
                </div>

                {/* VEHICLE TIER SELECTOR */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-300">Choose Vehicle Class</label>
                    <button
                      type="button"
                      onClick={() => setShowFareBreakdown(!showFareBreakdown)}
                      className="text-[11px] text-amber-400 hover:underline flex items-center gap-1"
                    >
                      <Percent className="w-3 h-3" />
                      <span>Fare Calculation Rules</span>
                    </button>
                  </div>

                  {/* Detailed Fare breakdown breakdown accordion */}
                  {showFareBreakdown && (
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs flex flex-col gap-1.5 text-slate-300">
                      <div className="flex justify-between">
                        <span>Okada Base Fare:</span>
                        <span className="font-mono text-white">₦{okadaRule.baseFare}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Okada Per Km Rate:</span>
                        <span className="font-mono text-white">₦{okadaRule.perKmRate}/km</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Keke Base Fare (Up to 3 passengers):</span>
                        <span className="font-mono text-white">₦{kekeRule.baseFare}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Keke Per Km Rate:</span>
                        <span className="font-mono text-white">₦{kekeRule.perKmRate}/km</span>
                      </div>
                      <div className="text-[10px] text-emerald-400 mt-1">
                        * Zero surge gouging. Regulated community fare structure for Essien Udim and Ikot Ekpene.
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Okada Card */}
                    <div
                      onClick={() => setSelectedVehicle('okada')}
                      className={`relative flex items-center gap-3.5 p-4 rounded-2xl border cursor-pointer transition-all ${
                        selectedVehicle === 'okada'
                          ? 'bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/50 shadow-lg shadow-amber-500/10'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="relative">
                        <img
                          src={resolveImageUrl(ASSET_OKADA)}
                          alt="UKADA Okada Rider"
                          className="w-16 h-14 rounded-xl object-cover shrink-0 border border-slate-700 shadow-md"
                        />
                        <span className="absolute -top-1 -right-1 bg-amber-400 text-slate-950 text-[9px] font-extrabold px-1 rounded">
                          FAST
                        </span>
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-extrabold text-white">UKADA OKADA</h4>
                          <span className="font-mono text-base font-bold text-amber-400 tabular-nums">
                            ₦{okadaEstimate}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5">Motorcycle &middot; Solo rider</p>
                        <div className="flex items-center gap-2 text-[10px] text-emerald-400 font-semibold mt-1">
                          <span>Clean Helmet Included</span>
                          <span>&middot;</span>
                          <span>~3 mins ETA</span>
                        </div>
                      </div>
                    </div>

                    {/* Keke Card */}
                    <div
                      onClick={() => setSelectedVehicle('keke')}
                      className={`relative flex items-center gap-3.5 p-4 rounded-2xl border cursor-pointer transition-all ${
                        selectedVehicle === 'keke'
                          ? 'bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/50 shadow-lg shadow-emerald-500/10'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="relative">
                        <img
                          src={resolveImageUrl(ASSET_KEKE)}
                          alt="UKADA Keke Tricycle"
                          className="w-16 h-14 rounded-xl object-cover shrink-0 border border-slate-700 shadow-md"
                        />
                        <span className="absolute -top-1 -right-1 bg-emerald-400 text-slate-950 text-[9px] font-extrabold px-1 rounded">
                          RAIN-PROOF
                        </span>
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-extrabold text-white">UKADA KEKE</h4>
                          <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                            ₦{kekeEstimate}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5">Tricycle &middot; Up to 3 passengers</p>
                        <div className="flex items-center gap-2 text-[10px] text-emerald-400 font-semibold mt-1">
                          <span>Covered Roof &amp; Luggage</span>
                          <span>&middot;</span>
                          <span>~5 mins ETA</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PARCEL & ERRAND DELIVERY TOGGLE */}
                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800/80 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isDeliveryMode}
                        onChange={(e) => setIsDeliveryMode(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-amber-500"
                      />
                      <span className="flex items-center gap-1.5">
                        <Luggage className="w-3.5 h-3.5 text-amber-400" />
                        <span>UKADA Parcel Delivery (Send an item or package)</span>
                      </span>
                    </label>
                    <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-400">Door-to-door</span>
                  </div>

                  {isDeliveryMode && (
                    <input
                      type="text"
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder="Describe parcel & recipient phone number (e.g., Documents for student, call +234...)"
                      className="bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                    />
                  )}
                </div>

                {/* PAYMENT METHOD & PROMO CODE */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Payment Method Selector */}
                  <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800 flex flex-col gap-2">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                      Payment Method
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('cash')}
                        className={`py-2 px-1 text-xs font-bold rounded-lg border flex flex-col items-center gap-1 transition-colors ${
                          paymentMethod === 'cash'
                            ? 'bg-amber-500/20 text-amber-400 border-amber-500'
                            : 'bg-slate-900 text-slate-400 border-slate-800'
                        }`}
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>Cash</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('wallet')}
                        className={`py-2 px-1 text-xs font-bold rounded-lg border flex flex-col items-center gap-1 transition-colors ${
                          paymentMethod === 'wallet'
                            ? 'bg-amber-500/20 text-amber-400 border-amber-500'
                            : 'bg-slate-900 text-slate-400 border-slate-800'
                        }`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Wallet</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('transfer')}
                        className={`py-2 px-1 text-xs font-bold rounded-lg border flex flex-col items-center gap-1 transition-colors ${
                          paymentMethod === 'transfer'
                            ? 'bg-amber-500/20 text-amber-400 border-amber-500'
                            : 'bg-slate-900 text-slate-400 border-slate-800'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Transfer</span>
                      </button>
                    </div>

                    {paymentMethod === 'cash' && (
                      <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={needCashChange}
                          onChange={(e) => setNeedCashChange(e.target.checked)}
                          className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-amber-500"
                        />
                        <span>I have ₦1,000 / ₦5,000 note (Need rider to bring change)</span>
                      </label>
                    )}

                    {paymentMethod === 'wallet' && (
                      <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1">
                        <span>Balance: ₦{walletBalance.toLocaleString()}</span>
                        <button
                          type="button"
                          onClick={() => setShowWalletModal(true)}
                          className="text-amber-400 underline"
                        >
                          Top Up
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Promo Code Input */}
                  <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800 flex flex-col gap-2">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                      Discount Code (e.g. UKANA2026)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={promoCodeInput}
                        onChange={(e) => setPromoCodeInput(e.target.value)}
                        placeholder="UKANA2026 or CAMPUS"
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white uppercase focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold text-xs rounded-xl border border-slate-700"
                      >
                        Apply
                      </button>
                    </div>

                    {appliedPromo && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{appliedPromo.label} applied!</span>
                      </div>
                    )}
                    {promoError && (
                      <div className="text-xs text-rose-400 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>{promoError}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* DIRECT CALL BANNER FEATURE */}
                <div className="p-3.5 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl flex items-start gap-3 text-xs text-emerald-300">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0 text-emerald-400 mt-0.5">
                    <Phone className="w-4 h-4 fill-current" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 font-bold text-white">
                      <span>Direct In-App Voice Calling Included</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded-full border border-emerald-500/40">
                        Zero Phone Airtime
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Communicate crystal-clear directly inside UKADA with your rider. No airtime deductions, no external WhatsApp or phone dialers required.
                    </p>
                  </div>
                </div>

                {/* BOOKING ACTION BUTTONS */}
                <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    Est. Fare: <strong className="text-white text-sm font-mono">₦{activeFareEstimate}</strong> &middot;{' '}
                    <span>{paymentMethod === 'cash' ? 'Cash to Rider' : 'Cashless Wallet'}</span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
                    {/* Book & Direct Call Button */}
                    <button
                      type="button"
                      onClick={() => {
                        const trip = handleConfirmBooking();
                        startInAppCall({ tripId: trip.id, callerRole: 'passenger' });
                      }}
                      className="w-full sm:w-auto px-4 py-3 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                      title="Request ride and immediately launch in-app voice call to nearest driver"
                    >
                      <Phone className="w-3.5 h-3.5 fill-current" />
                      <span>Book &amp; Call Rider</span>
                    </button>

                    {/* Standard Confirm Button */}
                    <button
                      type="button"
                      onClick={handleConfirmBooking}
                      className="w-full sm:w-auto px-6 py-3 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2"
                    >
                      <span>
                        Request {selectedVehicle === 'okada' ? 'Okada' : 'Keke'} (₦{activeFareEstimate})
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RIDE HISTORY & E-RECEIPTS */}
        {activeTab === 'history' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-amber-400" />
                  <span>My Trips &amp; Digital Receipts</span>
                </h3>
                <p className="text-xs text-slate-400">Past Okada and Keke rides in Akwa Ibom State</p>
              </div>

              {/* Vehicle Filter Tabs */}
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  onClick={() => setHistoryFilter('all')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                    historyFilter === 'all' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  All ({passengerTrips.length})
                </button>
                <button
                  onClick={() => setHistoryFilter('okada')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                    historyFilter === 'okada' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  Okada
                </button>
                <button
                  onClick={() => setHistoryFilter('keke')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                    historyFilter === 'keke' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  Keke
                </button>
              </div>
            </div>

            {filteredTrips.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-full bg-slate-800/80 flex items-center justify-center text-amber-400">
                  <Navigation className="w-6 h-6" />
                </div>
                <span>No trips recorded under this filter. Request your first ride!</span>
                <button
                  onClick={() => setActiveTab('book')}
                  className="mt-2 px-4 py-2 bg-amber-500 text-slate-950 font-bold text-xs rounded-xl"
                >
                  Book a Ride Now
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredTrips.map((trip, idx) => (
                  <div
                    key={`${trip.id}-${idx}`}
                    className="bg-slate-950 border border-slate-800/80 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:border-slate-700 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-lg shrink-0 border border-slate-700">
                        {trip.vehicleType === 'okada' ? '🏍' : '🛺'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white uppercase">
                            {trip.vehicleType} &middot; {trip.pickupName.split('(')[0]} &rarr; {trip.destinationName.split('(')[0]}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {new Date(trip.createdAt).toLocaleDateString()} at{' '}
                          {new Date(trip.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{' '}
                          &middot; {trip.distanceKm} km
                        </p>
                        {trip.assignedDriver && (
                          <p className="text-[11px] text-amber-400 mt-1 flex items-center gap-1.5">
                            <span>Driver: {trip.assignedDriver.fullName} ({trip.assignedDriver.vehicleReg})</span>
                            {trip.passengerRating && (
                              <span className="text-amber-300 font-bold">★ {trip.passengerRating}</span>
                            )}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2">
                      <span className="font-mono font-bold text-sm text-white tabular-nums">
                        ₦{trip.finalFare || trip.estimatedFare}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setShowReceiptModal(trip)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3 text-amber-400" />
                          <span>Receipt</span>
                        </button>

                        <button
                          onClick={() => handleRebookRoute(trip)}
                          className="px-2.5 py-1 text-[11px] font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg flex items-center gap-1"
                          title="Quickly fill booking form with this route"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Re-Book</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SAFETY & RULES */}
        {activeTab === 'safety' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-5">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span>UKADA Passenger Safety Constitution</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Regulated community safety standards across Essien Udim and Akwa Ibom State.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Mandatory Sanitized Helmets</span>
                </div>
                <p className="text-xs text-slate-300">
                  Every UKADA Okada rider is required by transit union regulation to provide a clean, sanitized helmet for you. Refuse to ride if helmet is not provided.
                </p>
              </div>

              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>4-Digit Security Boarding PIN</span>
                </div>
                <p className="text-xs text-slate-300">
                  Verify your driver before mounting. Never board a motorcycle or keke whose license plate does not match the app plate badge.
                </p>
              </div>

              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Strict Single Passenger Policy on Okada</span>
                </div>
                <p className="text-xs text-slate-300">
                  Okadas carry strictly 1 passenger. No double passenger overloading allowed under Akwa Ibom transport regulations.
                </p>
              </div>

              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>24/7 Monitored GPS Corridor</span>
                </div>
                <p className="text-xs text-slate-300">
                  All active rides are tracked live by the UKADA Central Dispatch control desk at Ukana Cottage Hospital Junction.
                </p>
              </div>
            </div>

            {/* Emergency Hotline Banner */}
            <div className="p-4 bg-rose-950/40 border border-rose-800/80 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>24/7 Security &amp; Medical SOS Desk</span>
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  Direct connection with Essien Udim Police Division and Ukana Cottage Hospital Ambulance.
                </p>
              </div>

              <button
                onClick={() => setShowSosModal(true)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-md transition-colors"
              >
                Open Emergency SOS
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: WALLET & PASSENGER PROFILE */}
        {activeTab === 'wallet' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Wallet Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-bold text-white">UKADA Cashless Wallet</h3>
                </div>
                <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  Active
                </span>
              </div>

              <div className="p-4 bg-gradient-to-br from-amber-950/60 to-slate-950 rounded-xl border border-amber-500/30 flex flex-col gap-2">
                <span className="text-xs text-slate-400">Available Commuter Balance</span>
                <div className="font-mono text-3xl font-extrabold text-amber-400">
                  ₦{walletBalance.toLocaleString()}
                </div>
                <p className="text-[11px] text-slate-400">
                  Use for zero-cash instant settlement with any Okada or Keke rider in Ukana.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowWalletModal(true)}
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-colors flex items-center justify-center gap-1.5"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Fund Wallet (Card / USSD)</span>
                </button>
              </div>
            </div>

            {/* Passenger Profile */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
              <div className="border-b border-slate-800 pb-3">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <User className="w-4 h-4 text-amber-400" />
                  <span>Passenger Account</span>
                </h3>
                <p className="text-xs text-slate-400">Verified profile for dispatch and rider communication</p>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-300">Full Name</label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-300">Phone Number (Nigeria)</label>
                  <input
                    type="text"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                  />
                </div>

                <button
                  onClick={() => {
                    setPassengerProfile({ id: passengerProfile.id, name: nameInput, phone: phoneInput });
                    setProfileSaved(true);
                    setTimeout(() => setProfileSaved(false), 2000);
                  }}
                  className="mt-2 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-2"
                >
                  {profileSaved ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>Profile Updated!</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: SUPPORT & COMPLAINTS */}
        {activeTab === 'support' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-5">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-amber-400" />
                <span>Passenger Support &amp; Incident Resolution</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Report overcharging, lost items, driver conduct, or route issues directly to the control room.
              </p>
            </div>

            <form onSubmit={handleComplaintSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-300">Category of Issue</label>
                <select
                  value={complaintCategory}
                  onChange={(e: any) => setComplaintCategory(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="overcharging">Fare Discrepancy / Overcharging</option>
                  <option value="driver_behavior">Driver Conduct or Speeding</option>
                  <option value="safety">Vehicle Safety / No Helmet Provided</option>
                  <option value="route_issue">Refusal to reach designated landmark</option>
                  <option value="other">Item Left Behind / General Assistance</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-300">Description of Issue</label>
                <textarea
                  value={complaintText}
                  onChange={(e) => setComplaintText(e.target.value)}
                  placeholder="Provide specific details such as trip time, driver code, or landmark..."
                  rows={4}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              {complaintSubmitted ? (
                <div className="p-3 bg-emerald-950/60 border border-emerald-800 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Ticket submitted successfully! UKADA Control Room has received your report.</span>
                </div>
              ) : (
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-colors w-full sm:w-auto self-start"
                >
                  Submit Ticket to Control Room
                </button>
              )}
            </form>

            {/* Direct Contact info for Ukana Dispatch Center */}
            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800/80 flex flex-col gap-2 text-xs text-slate-300">
              <span className="font-semibold text-white">UKADA Control Center Hotline</span>
              <p className="text-[11px] text-slate-400">
                Ukana Cottage Hospital Junction Station, Essien Udim, Akwa Ibom State.
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-1 font-mono text-amber-400">
                <span>Direct Hotline: +234 803 000 8523</span>
                <span>WhatsApp: +234 814 000 8524</span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* COMPLETED TRIP RATING & CELEBRATION MODAL */}
      {completedTripToReview && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-amber-500/40 rounded-3xl max-w-md w-full p-6 shadow-2xl flex flex-col items-center text-center gap-4 relative animate-in fade-in zoom-in-95 duration-200">
            {/* Celebration Icon */}
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>

            <div>
              <h3 className="text-lg font-extrabold text-white">You Have Arrived Safely!</h3>
              <p className="text-xs text-slate-400 mt-1">
                {completedTripToReview.pickupName.split('(')[0]} &rarr; {completedTripToReview.destinationName.split('(')[0]}
              </p>
            </div>

            {/* Fare Summary */}
            <div className="w-full bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex items-center justify-between">
              <div className="text-left text-xs">
                <span className="text-slate-400">Total Fare</span>
                <div className="font-mono text-xl font-extrabold text-amber-400">
                  ₦{completedTripToReview.finalFare || completedTripToReview.estimatedFare}
                </div>
              </div>
              <span className="px-2.5 py-1 text-[11px] font-bold bg-emerald-500/20 text-emerald-300 rounded-lg border border-emerald-500/30">
                Paid in Cash
              </span>
            </div>

            {/* Driver Profile */}
            {completedTripToReview.assignedDriver && (
              <div className="flex items-center gap-3 w-full bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-left">
                <img
                  src={resolveImageUrl(completedTripToReview.assignedDriver.photoUrl)}
                  alt={completedTripToReview.assignedDriver.fullName}
                  className="w-12 h-12 rounded-xl object-cover border border-amber-500"
                />
                <div>
                  <h4 className="text-xs font-bold text-white">
                    {completedTripToReview.assignedDriver.fullName}
                  </h4>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {completedTripToReview.assignedDriver.vehicleReg} &middot; {completedTripToReview.assignedDriver.driverCode}
                  </p>
                </div>
              </div>
            )}

            {/* Interactive 5-Star Rating */}
            <div className="flex flex-col items-center gap-1.5 w-full">
              <span className="text-xs font-bold text-slate-300">Rate your rider</span>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingInput(star)}
                    className="p-1 transition-transform hover:scale-125"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= ratingInput ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-amber-300 font-semibold">
                {ratingInput === 5 && 'Outstanding ride!'}
                {ratingInput === 4 && 'Very good service'}
                {ratingInput === 3 && 'Average ride'}
                {ratingInput <= 2 && 'Needs improvement'}
              </span>
            </div>

            {/* Driver Compliments Chips */}
            <div className="flex flex-col gap-1.5 w-full text-left">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                Commend your rider:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DRIVER_COMPLIMENTS.map((c) => {
                  const isSelected = selectedCompliments.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          setSelectedCompliments(selectedCompliments.filter((item) => item !== c));
                        } else {
                          setSelectedCompliments([...selectedCompliments, c]);
                        }
                      }}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950 border-amber-500 font-bold'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tip Option */}
            <div className="flex items-center justify-between w-full bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 text-xs">
              <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-amber-400" />
                <span>Tip Rider</span>
              </span>
              <div className="flex items-center gap-1.5">
                {[0, 100, 200, 500].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTipAmount(amt)}
                    className={`px-2 py-1 text-xs rounded-lg font-mono font-bold border transition-colors ${
                      tipAmount === amt
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    {amt === 0 ? 'No tip' : `₦${amt}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Submit Action */}
            <div className="flex flex-col gap-2 w-full pt-2">
              <button
                type="button"
                onClick={handleRateSubmit}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2"
              >
                {ratingSubmitted ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-slate-950" />
                    <span>Thank You! Rating Recorded</span>
                  </>
                ) : (
                  <span>Submit Rating &amp; Finish</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setCompletedTripToReview(null)}
                className="w-full py-2 text-xs text-slate-400 hover:text-white"
              >
                Skip for now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DIGITAL RECEIPT MODAL */}
      {showReceiptModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl flex flex-col gap-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <UkadaLogo size="sm" subtitle="OFFICIAL RECEIPT" />
              <button onClick={() => setShowReceiptModal(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2 bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div className="flex justify-between text-slate-400">
                <span>Trip Reference:</span>
                <span className="font-mono text-white">{showReceiptModal.id}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Vehicle Class:</span>
                <span className="uppercase text-white font-bold">{showReceiptModal.vehicleType}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Date:</span>
                <span className="text-white">{new Date(showReceiptModal.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Distance:</span>
                <span className="text-white font-mono">{showReceiptModal.distanceKm} km</span>
              </div>
              <div className="border-t border-slate-800 pt-2 flex justify-between font-bold text-white text-sm">
                <span>Total Paid (Cash):</span>
                <span className="font-mono text-amber-400">
                  ₦{showReceiptModal.finalFare || showReceiptModal.estimatedFare}
                </span>
              </div>
            </div>

            {showReceiptModal.assignedDriver && (
              <div className="text-[11px] text-slate-400 bg-slate-950 p-3 rounded-xl border border-slate-800 flex justify-between items-center">
                <span>Rider: {showReceiptModal.assignedDriver.fullName}</span>
                <span className="font-mono bg-slate-800 px-1.5 py-0.5 rounded text-white">
                  {showReceiptModal.assignedDriver.vehicleReg}
                </span>
              </div>
            )}

            <button
              onClick={() => {
                const text = `UKADA RECEIPT: Trip ${showReceiptModal.id} | ${showReceiptModal.pickupName} -> ${showReceiptModal.destinationName} | Total: ₦${showReceiptModal.finalFare || showReceiptModal.estimatedFare}`;
                if (navigator.clipboard) {
                  navigator.clipboard.writeText(text);
                  setShowShareToast('Receipt copied to clipboard!');
                  setTimeout(() => setShowShareToast(null), 2500);
                }
              }}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Receipt Summary</span>
            </button>
          </div>
        </div>
      )}

      {/* WALLET TOP UP MODAL */}
      {showWalletModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-5 shadow-2xl flex flex-col gap-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                <span>Fund UKADA Wallet</span>
              </h3>
              <button onClick={() => setShowWalletModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-300">Select Top-Up Amount</label>
              <div className="grid grid-cols-3 gap-2">
                {[1000, 2000, 5000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTopUpAmount(amt)}
                    className={`py-2 text-xs font-mono font-bold rounded-xl border transition-colors ${
                      topUpAmount === amt
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    ₦{amt.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex flex-col gap-1.5 text-slate-400 text-[11px]">
              <span>Payment Channels:</span>
              <div className="flex items-center gap-2 text-white font-medium">
                <span>&bull; Nigerian Debit Card (Paystack/Flutterwave)</span>
              </div>
              <div className="flex items-center gap-2 text-white font-medium">
                <span>&bull; Bank USSD (*894# / *737#)</span>
              </div>
            </div>

            <button
              onClick={handleFundWallet}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-colors"
            >
              {topUpSuccess ? 'Wallet Funded Successfully!' : `Proceed to Fund ₦${topUpAmount.toLocaleString()}`}
            </button>
          </div>
        </div>
      )}

      {/* SOS EMERGENCY MODAL */}
      {showSosModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-900 rounded-3xl max-w-sm w-full p-5 shadow-2xl flex flex-col gap-4 text-center">
            <div className="w-14 h-14 rounded-full bg-rose-950/80 border-2 border-rose-500 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-rose-400" />
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Emergency Hotline (Ukana &amp; Essien Udim)</h3>
              <p className="text-xs text-slate-300 mt-1">
                Direct dispatch contacts for local security commands, ambulance, and 24/7 UKADA safety dispatchers.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 text-left text-xs">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <span className="font-semibold text-white">Essien Udim Police Division</span>
                <p className="text-rose-400 font-mono mt-0.5">+234 803 123 0099</p>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <span className="font-semibold text-white">UKADA 24/7 Control Room Emergency Desk</span>
                <p className="text-amber-400 font-mono mt-0.5">+234 814 999 4400</p>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                <span className="font-semibold text-white">Ukana Cottage Hospital Ambulance Desk</span>
                <p className="text-emerald-400 font-mono mt-0.5">+234 802 888 1122</p>
              </div>
            </div>

            <button
              onClick={() => setShowSosModal(false)}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
