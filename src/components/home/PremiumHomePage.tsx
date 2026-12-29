import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useUkada } from '../../context/UkadaContext';
import { VehicleType, LocationLandmark } from '../../types';
const Vehicle3DCanvas = React.lazy(() => import('../3d/Vehicle3DCanvas').then((m) => ({ default: m.Vehicle3DCanvas })));
import { InteractiveMap } from '../InteractiveMap';
import { MapLibreFleetMap } from '../map/MapLibreFleetMap';
import { DriverOnboardingModal } from './DriverOnboardingModal';
import { RealMobilityAndJobsSection } from './RealMobilityAndJobsSection';
import { UkadaLogo } from '../common/UkadaLogo';
import {
  Navigation,
  Smartphone,
  Shield,
  PhoneCall,
  Phone,
  CheckCircle2,
  ArrowRight,
  Clock,
  MapPin,
  Bike,
  Car,
  Sparkles,
  Users,
  Compass,
  DollarSign,
  AlertTriangle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Award,
  Layers,
  HeartHandshake,
} from 'lucide-react';

export const PremiumHomePage: React.FC = () => {
  const {
    setActiveView,
    drivers,
    trips,
    fareRules,
    landmarks,
    requestRide,
    activeTrip,
  } = useUkada();

  const [heroVehicle, setHeroVehicle] = useState<VehicleType>('okada');
  const [showDriverModal, setShowDriverModal] = useState<boolean>(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [mapEngine, setMapEngine] = useState<'vector' | 'satellite'>('vector');

  // Quick Booking Form State
  const [pickupId, setPickupId] = useState<string>('poly-gate');
  const [destId, setDestId] = useState<string>('ukana-market');
  const [bookingVehicle, setBookingVehicle] = useState<VehicleType>('okada');
  const [quickBookingSuccess, setQuickBookingSuccess] = useState<boolean>(false);

  const heroSectionRef = useRef<HTMLDivElement>(null);
  const metricsSectionRef = useRef<HTMLDivElement>(null);

  // GSAP Entrance Animations
  useEffect(() => {
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.gsap-hero-text', {
        opacity: 0,
        y: 28,
        duration: 0.85,
        stagger: 0.15,
        ease: 'power3.out',
      });

      gsap.from('.gsap-vehicle-stage', {
        opacity: 0,
        scale: 0.96,
        y: 24,
        duration: 1.0,
        ease: 'power3.out',
        delay: 0.2,
      });

      gsap.from('.gsap-metric-card', {
        opacity: 0,
        y: 20,
        duration: 0.7,
        stagger: 0.1,
        ease: 'power2.out',
        delay: 0.4,
      });
    }, heroSectionRef);

    return () => ctx.revert();
  }, []);

  const okadaRule = fareRules.find((r) => r.vehicleType === 'okada') || fareRules[0];
  const kekeRule = fareRules.find((r) => r.vehicleType === 'keke') || fareRules[1];

  const handleQuickBook = (e: React.FormEvent) => {
    e.preventDefault();
    requestRide(pickupId, destId, bookingVehicle);
    setQuickBookingSuccess(true);
    setTimeout(() => {
      setQuickBookingSuccess(false);
      setActiveView('passenger');
    }, 1200);
  };

  const faqs = [
    {
      q: 'Do I need any third-party app to call my driver?',
      a: 'UKADA includes in-app voice calling after booking, subject to network quality. You can also use the driver phone number shown for your trip.',
    },
    {
      q: 'Is the live GPS map completely free to use?',
      a: 'The map runs in your browser. Driver positions appear when drivers are online and sharing location; data charges from your network provider may apply.',
    },
    {
      q: 'How does payment work?',
      a: 'Pay the driver in cash or by bank transfer on arrival. The fare estimate is shown before booking; confirm the final fare with the driver.',
    },
    {
      q: 'Can riders with basic feature phones (non-smartphones) use UKADA?',
      a: 'Drivers with smartphones can receive trips in the app. Phone-only drivers can be assigned by the dispatch desk.',
    },
    {
      q: 'Are safety helmets provided for Okada motorbike trips?',
      a: 'Ask your rider for a passenger helmet before the trip starts. Do not ride if you are not comfortable with the safety gear provided.',
    },
  ];

  return (
    <div className="flex flex-col bg-canvas text-ink min-h-screen">
      {/* ================================================================= */}
      {/* 1. HERO SECTION WITH 360° TURNING REAL VEHICLE STUDIO             */}
      {/* ================================================================= */}
      <section
        ref={heroSectionRef}
        className="relative pt-6 pb-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Hero Copy & Value Proposition (5 Cols) */}
          <div className="lg:col-span-5 flex flex-col gap-6 z-10">
            <div className="flex flex-col gap-3">
              <h1 className="gsap-hero-text text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-ink leading-tight">
                Okada and Keke rides,{' '}
                <span className="     text-ink">
                  priced upfront.
                </span>
              </h1>

              <p className="gsap-hero-text text-sm sm:text-base text-secondary leading-relaxed max-w-xl">
                Book Okada or Keke in Ukana and Ikot Ekpene. See the fare before you confirm and pay the driver in cash or by transfer.
              </p>
            </div>

            {/* Primary Action Buttons */}
            <div className="gsap-hero-text flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => setActiveView('passenger')}
                className="px-6 py-3.5 bg-brand hover:bg-brand text-brand-text font-bold text-sm rounded-md shadow-none  active:scale-[0.98] transition-all flex items-center gap-2"
              >
                <span>Book a Ride Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setActiveView('driver-job')}
                className="px-5 py-3.5 bg-canvas hover:bg-surface text-ink font-semibold text-sm rounded-md border border-subtle hover:border-subtle active:scale-[0.98] transition-all flex items-center gap-2"
              >
                <Users className="w-4 h-4 text-late-text" />
                <span>Become a Driver</span>
              </button>
            </div>

            {/* Quick Feature Proof Pills */}
            <div className="gsap-hero-text flex flex-wrap items-center gap-3 text-sm text-secondary pt-2 border-t border-subtle">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-present-text shrink-0" />
                <span>Cash to Driver</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-present-text shrink-0" />
                <span>Direct In-App Calling</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-present-text shrink-0" />
                <span>Live map when drivers are online</span>
              </div>
            </div>
          </div>

          {/* Right Column: Real Vehicle Interactive Turntable Showcase (7 Cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4 gsap-vehicle-stage">
            <React.Suspense fallback={<div className="min-h-64 rounded-md border border-subtle bg-surface p-4 text-secondary" role="status">Loading vehicle view…</div>}>
              <Vehicle3DCanvas vehicleType={heroVehicle} onVehicleChange={(type) => setHeroVehicle(type)} />
            </React.Suspense>

            {/* Vehicle Mode Quick Comparison Bar */}
            <div className="grid grid-cols-2 gap-3 text-sm bg-surface/60 p-3 rounded-md border border-subtle">
              <button
                type="button"
                aria-pressed={heroVehicle === 'okada'}
                onClick={() => setHeroVehicle('okada')}
                className={`p-2.5 rounded-md border text-left transition-colors flex items-center gap-3 ${
                  heroVehicle === 'okada'
                    ? 'bg-brand-soft border-brand ring-1 ring-brand'
                    : 'bg-surface/40 border-subtle hover:border-subtle'
                }`}
              >
                <Bike className="w-5 h-5 text-brand" aria-hidden="true" />
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-ink">
                    <span>Okada 150cc</span>
                    <span className="text-sm text-ink font-mono tabular-nums">From ₦{okadaRule.baseFare}</span>
                  </div>
                  <p className="text-sm text-secondary">Single passenger &middot; Fast traffic bypass</p>
                </div>
              </button>

              <button
                type="button"
                aria-pressed={heroVehicle === 'keke'}
                onClick={() => setHeroVehicle('keke')}
                className={`p-2.5 rounded-md border text-left transition-colors flex items-center gap-3 ${
                  heroVehicle === 'keke'
                    ? 'bg-brand-soft border-brand ring-1 ring-brand'
                    : 'bg-surface/40 border-subtle hover:border-subtle'
                }`}
              >
                <Car className="w-5 h-5 text-brand" aria-hidden="true" />
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-ink">
                    <span>Keke Deluxe 200cc</span>
                    <span className="text-sm text-ink font-mono tabular-nums">From ₦{kekeRule.baseFare}</span>
                  </div>
                  <p className="text-sm text-secondary">Up to 3 passengers &middot; Weather canopy</p>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Hero Bottom Metric Strip */}
        <div
          ref={metricsSectionRef}
          className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-10 pt-8 border-t border-subtle"
        >
          <div className="gsap-metric-card p-4 rounded-md bg-surface/50 border border-subtle">
            <span className="text-sm text-secondary  font-semibold">Minimum Fare</span>
            <p className="text-xl font-bold font-mono tabular-nums text-late-text tabular-nums mt-1">
              ₦{okadaRule.minFare}
            </p>
            <p className="text-sm text-secondary mt-0.5">Shown before booking</p>
          </div>

          <div className="gsap-metric-card p-4 rounded-md bg-surface/50 border border-subtle">
            <span className="text-sm text-secondary  font-semibold">Pickup</span>
            <p className="text-xl font-bold font-mono tabular-nums text-ink tabular-nums mt-1">
              By availability
            </p>
            <p className="text-sm text-secondary mt-0.5">Depends on nearby drivers</p>
          </div>

          <div className="gsap-metric-card p-4 rounded-md bg-surface/50 border border-subtle">
            <span className="text-sm text-secondary  font-semibold">Drivers listed</span>
            <p className="text-xl font-bold font-mono tabular-nums text-present-text tabular-nums mt-1">
              {drivers.length} riders
            </p>
            <p className="text-sm text-secondary mt-0.5">Demo data until launch</p>
          </div>

          <div className="gsap-metric-card p-4 rounded-md bg-surface/50 border border-subtle">
            <span className="text-sm text-secondary  font-semibold">Driver share</span>
            <p className="text-xl font-bold font-mono tabular-nums text-ink tabular-nums mt-1">
              See driver terms
            </p>
            <p className="text-sm text-secondary mt-0.5">Confirmed at onboarding</p>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. REAL MOBILITY & RECRUITMENT REPUTATION SHOWCASE               */}
      {/* ================================================================= */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <RealMobilityAndJobsSection
          onApplyDriver={() => setActiveView('driver-job')}
          onBookRide={() => setActiveView('passenger')}
        />
      </section>

      {/* ================================================================= */}
      {/* 3. HOW IT WORKS: 4-STEP VISUAL PRODUCT GUIDE                       */}
      {/* ================================================================= */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="   border border-subtle rounded-md p-6 sm:p-10 shadow-none">
          <div className="flex flex-col max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">
              How to Book Your Okada or Keke
            </h2>
            <p className="text-sm sm:text-sm text-secondary mt-2">
              Fast, transparent, and built for local Nigerian communities. No complicated digital sign-ups or payment cards required.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Step 1 */}
            <div className="p-5 rounded-md bg-surface/80 border border-subtle flex flex-col gap-3 relative">
              <div className="w-10 h-10 rounded-full bg-late-bg border border-late flex items-center justify-center text-late-text font-extrabold text-base">
                1
              </div>
              <h3 className="text-sm font-bold text-ink">Choose Your Pickup Landmark</h3>
              <p className="text-sm text-secondary leading-relaxed">
                Select your pickup spot from verified local hotspots like Ideh Market, Central Junction, or Commercial Plaza, or type custom locations.
              </p>
              <div className="mt-auto pt-2 text-sm font-mono tabular-nums text-secondary">
                &bull; Pre-mapped City Corridors
              </div>
            </div>

            {/* Step 2 */}
            <div className="p-5 rounded-md bg-surface/80 border border-subtle flex flex-col gap-3 relative">
              <div className="w-10 h-10 rounded-full bg-late-bg border border-late flex items-center justify-center text-late-text font-extrabold text-base">
                2
              </div>
              <h3 className="text-sm font-bold text-ink">Select Okada or Keke</h3>
              <p className="text-sm text-secondary leading-relaxed">
                Choose between a fast 150cc Okada bike or a 3-passenger covered Keke. View instant upfront fixed fare calculations with zero surge pricing.
              </p>
              <div className="mt-auto pt-2 text-sm font-mono tabular-nums text-secondary">
                &bull; Fixed Fare Guarantee
              </div>
            </div>

            {/* Step 3 */}
            <div className="p-5 rounded-md bg-surface/80 border border-subtle flex flex-col gap-3 relative">
              <div className="w-10 h-10 rounded-full bg-present-bg border border-present flex items-center justify-center text-present-text font-extrabold text-base">
                3
              </div>
              <h3 className="text-sm font-bold text-ink">Call Driver Directly (In-App)</h3>
              <p className="text-sm text-secondary leading-relaxed">
                Once matched, click "Call Driver" right in the app. Coordinate your exact gate or corner with high-definition voice—no external app needed.
              </p>
              <div className="mt-auto pt-2 text-sm font-mono tabular-nums text-present-text">
                &bull; Zero 3rd-Party App
              </div>
            </div>

            {/* Step 4 */}
            <div className="p-5 rounded-md bg-surface/80 border border-subtle flex flex-col gap-3 relative">
              <div className="w-10 h-10 rounded-full bg-brand-soft border border-brand flex items-center justify-center text-brand font-extrabold text-base">
                4
              </div>
              <h3 className="text-sm font-bold text-ink">Ride &amp; Pay Cash on Drop-off</h3>
              <p className="text-sm text-secondary leading-relaxed">
                Meet your rider at the pickup point and pay cash or transfer on arrival.
              </p>
              <div className="mt-auto pt-2 text-sm font-mono tabular-nums text-secondary">
                &bull; 100% Cash to Driver
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 4. LIVE FLEET GPS MAP: 100% FREE TELEMETRY                        */}
      {/* ================================================================= */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        {/* Banner Explaining Free Access */}
        <div className="mb-6 p-4 rounded-md bg-present-bg border border-present flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-present-bg border border-present flex items-center justify-center text-present-text shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-ink">100% Free Live GPS Telemetry</h4>
                <span className="text-sm font-mono tabular-nums px-2 py-0.5 rounded bg-present-bg text-present-text font-bold border border-present">
                  Ukana · Ikot Ekpene
                </span>
              </div>
              <p className="text-sm text-ink mt-0.5">
                This map is completely free and open for all commuters, workers, and residents. All telemetry and road coordinates run smoothly and natively inside the application with instant live updates.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              onClick={() => setMapEngine('vector')}
              className={`px-3 py-1.5 rounded-md text-sm font-semibold transition-all ${
                mapEngine === 'vector'
                  ? 'bg-present text-brand-text font-bold shadow'
                  : 'bg-canvas text-secondary hover:text-brand border border-subtle'
              }`}
            >
              Native Vector Map (Free)
            </button>
            <button
              onClick={() => setMapEngine('satellite')}
              className={`px-3 py-1.5 rounded-md text-sm font-semibold transition-all ${
                mapEngine === 'satellite'
                  ? 'bg-present text-brand-text font-bold shadow'
                  : 'bg-canvas text-secondary hover:text-brand border border-subtle'
              }`}
            >
              Dark Telemetry Tiles
            </button>
          </div>
        </div>

        {/* Map Header */}
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-present " />
              <h2 className="text-xl font-bold text-ink">
                Live Fleet Telemetry &amp; Service Zones
              </h2>
            </div>
            <p className="text-sm text-secondary mt-1 max-w-2xl">
              Track live moving Okada motorbikes and Keke tricycles around Federal Polytechnic Ukana and Ikot Ekpene. Completely open with zero third-party subscriptions.
            </p>
          </div>

          <button
            onClick={() => setActiveView('passenger')}
            className="px-4 py-2 bg-canvas hover:bg-surface border border-subtle rounded-md text-sm font-semibold text-late-text hover:text-late-text transition-colors flex items-center gap-1.5"
          >
            <span>Open Booking Console</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Render Map Engine */}
        {mapEngine === 'vector' ? (
          <InteractiveMap
            drivers={drivers}
            landmarks={landmarks}
            activeTrip={activeTrip}
            className="h-[490px] w-full"
          />
        ) : (
          <MapLibreFleetMap
            drivers={drivers}
            landmarks={landmarks}
            activeTrip={activeTrip}
            className="h-[490px] w-full"
          />
        )}
      </section>

      {/* ================================================================= */}
      {/* 5. INCLUSIVE DUAL-DISPATCH ARCHITECTURE                            */}
      {/* ================================================================= */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="bg-canvas border border-subtle rounded-md p-6 sm:p-10 shadow-none flex flex-col gap-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-ink">
              Built for Both Smartphone &amp; Push-Button Phone Drivers
            </h2>
            <p className="text-sm sm:text-sm text-secondary mt-2 leading-relaxed">
              Smartphone drivers can be matched in the app; phone-only drivers can be assigned by the dispatch desk.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Stream A: Automated Smartphone Matching */}
            <div className="p-6 rounded-md bg-canvas border border-subtle flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full bg-late-bg border border-late flex items-center justify-center text-late-text">
                <Smartphone className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink">1. App-Enabled Automated Dispatch</h3>
              <p className="text-sm text-secondary leading-relaxed">
                Smartphone-equipped Okada and Keke riders broadcast real-time GPS coordinates. Rides are matched automatically within 3 km using proximity ranking and a 15-second acceptance timer.
              </p>
              <div className="mt-2 text-sm font-mono tabular-nums text-present-text flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>Instant route polyline &amp; live GPS telemetry</span>
              </div>
            </div>

            {/* Stream B: Administrator-Assisted Voice Dispatch */}
            <div className="p-6 rounded-md bg-canvas border border-subtle flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full bg-brand-soft border border-brand flex items-center justify-center text-brand">
                <PhoneCall className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink">2. Assisted Voice Dispatch for Basic Phones</h3>
              <p className="text-sm text-secondary leading-relaxed">
                When automated matching times out or in rural pockets, requests enter the UKADA Control manual queue. Administrators call registered basic-phone drivers on cellular networks to confirm availability and dispatch the ride.
              </p>
              <div className="mt-2 text-sm font-mono tabular-nums text-brand flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>Dispatch desk fallback</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 6. DETAILED PRODUCT FAQ ACCORDION                                 */}
      {/* ================================================================= */}
      <section className="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="flex flex-col items-start gap-2 mb-8">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">
            Everything You Need to Know About UKADA
          </h2>
          <p className="text-sm sm:text-sm text-secondary">
            Clear answers on in-app calling, payment options, safety standards, and maps.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaqIndex === index;
            return (
              <div
                key={index}
                className="rounded-md bg-canvas border border-subtle overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 hover:bg-surface transition-colors"
                >
                  <span className="text-sm font-bold text-ink">{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-late-text shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-secondary shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-sm text-ink leading-relaxed border-t border-subtle">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ================================================================= */}
      {/* 7. DRIVER PARTNERSHIP CTA BANNER                                   */}
      {/* ================================================================= */}
      <section className="py-12 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="p-8 sm:p-12 rounded-md     border border-late flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-none">
          <div className="max-w-xl flex flex-col gap-3">
            <UkadaLogo size="md" subtitle="FLEET RECRUITMENT PROGRAM" />
            <h3 className="text-xl sm:text-2xl font-bold text-ink">
              Own an Okada or Keke in Ukana or Ikot Ekpene?
            </h3>
            <p className="text-sm sm:text-sm text-ink mt-2 leading-relaxed">
              Apply to drive with UKADA. Trip volume varies by area and time; earnings depend on completed trips.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setShowDriverModal(true)}
              className="px-6 py-3.5 bg-brand hover:bg-brand text-brand-text font-bold text-sm rounded-md shadow-none  transition-all"
            >
              Register as Driver
            </button>

            <button
              onClick={() => setActiveView('driver')}
              className="px-5 py-3.5 bg-surface hover:bg-surface text-ink font-semibold text-sm rounded-md border border-subtle transition-colors"
            >
              Open Driver App
            </button>
          </div>
        </div>
      </section>

      {/* DRIVER ONBOARDING MODAL */}
      <DriverOnboardingModal
        isOpen={showDriverModal}
        onClose={() => setShowDriverModal(false)}
      />
    </div>
  );
};
