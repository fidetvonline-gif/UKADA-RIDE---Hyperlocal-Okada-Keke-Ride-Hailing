import React, { useState } from 'react';
import { useUkada } from '../../context/UkadaContext';
import { DriverOnboardingModal } from '../home/DriverOnboardingModal';
import { ASSET_RIDERS_JOBS_TEAM, ASSET_OKADA, ASSET_KEKE } from '../../data/mockData';
import { resolveImageUrl } from '../../utils/assetResolver';
import { UkadaLogo } from '../common/UkadaLogo';
import {
  Briefcase,
  Coins,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  Phone,
  Bike,
  Users,
  Clock,
  MapPin,
  HelpCircle,
  FileCheck,
  ChevronRight,
  Headphones,
  Award,
  DollarSign,
  TrendingUp,
} from 'lucide-react';

export const DriverJobDetails: React.FC = () => {
  const { setActiveView } = useUkada();
  const [showDriverModal, setShowDriverModal] = useState<boolean>(false);
  const [calcVehicle, setCalcVehicle] = useState<'okada' | 'keke'>('okada');
  const [tripsPerDay, setTripsPerDay] = useState<number>(14);
  const [workingDays, setWorkingDays] = useState<number>(6);

  // Realistic Nigerian fares calculation
  // Okada avg trip: ₦350. Keke avg trip: ₦600 (3 pax @ ₦200 each). Driver retains 90%
  const avgTripGross = calcVehicle === 'okada' ? 350 : 600;
  const driverRate = 0.90;
  const platformRate = 0.10;

  const dailyGross = tripsPerDay * avgTripGross;
  const dailyEarnings = Math.round(dailyGross * driverRate);
  const dailyFee = Math.round(dailyGross * platformRate);

  const weeklyEarnings = dailyEarnings * workingDays;
  const monthlyEarnings = weeklyEarnings * 4;

  const jobRoles = [
    {
      id: 'okada',
      title: 'Okada Express Rider',
      vehicle: 'Bajaj Boxer 150cc / TVS Star HLX',
      weeklyPay: '₦75,000 – ₦120,000',
      badge: 'High Demand',
      icon: '',
      description: 'Single-passenger rapid transit bypassing heavy traffic along university corridors and market routes.',
      perks: [
        'Keep 90% of every ride fare collected',
        'Passenger helmet and safety vest (ask at onboarding)',
        'Flexible working hours across Ukana and Ikot Ekpene',
        'Fuel partner subsidy on commercial transit corridors',
      ],
      payoutFrequency: 'Daily Instant Bank Transfer / Cash In-Hand',
    },
    {
      id: 'keke',
      title: 'Keke Route Pilot',
      vehicle: 'Commercial Yellow Tricycle 200cc',
      weeklyPay: '₦95,000 – ₦160,000',
      badge: 'Highest Volume',
      icon: '',
      description: 'Carry up to 3 passengers per trip on high-frequency market commutes, family runs, and shopping trips.',
      perks: [
        'Maximum passenger volume on morning & market days',
        'Triple ticket revenue per trip (3 passengers)',
        'Akwa Ibom transit union compliance badge included',
        'Zero predatory vehicle lease contracts',
      ],
      payoutFrequency: 'Daily Instant Bank Transfer / Cash In-Hand',
    },
    {
      id: 'courier',
      title: 'City Express Parcel Courier',
      vehicle: 'Motorbike Parcel Dispatch Box',
      weeklyPay: '₦60,000 – ₦100,000',
      badge: 'Scheduled Delivery',
      icon: '📦',
      description: 'Deliver retail packages, urgent pharmacy goods, and university documents between commercial centers.',
      perks: [
        'Daytime inter-junction courier bookings when available',
        'Lower wear-and-tear with scheduled parcel pickups',
        'Pre-paid corporate client trips',
        'Dedicated dispatch center routing support',
      ],
      payoutFrequency: 'Daily Instant Bank Transfer',
    },
    {
      id: 'partner',
      title: 'Fleet Vehicle Partner',
      vehicle: 'Motorbike / Keke Fleet Asset Owner',
      weeklyPay: '₦35,000 – ₦55,000 / unit',
      badge: 'Passive Income',
      icon: '💼',
      description: 'Place your motorcycle or tricycle under verified UKADA management and earn passive weekly remittance.',
      perks: [
        'Place your vehicle under verified UKADA management',
        'Live GPS fleet tracking in your owner portal',
        'Driver verification during onboarding',
        'Weekly bank remittance for completed trips',
      ],
      payoutFrequency: 'Weekly Direct Remittance',
    },
  ];

  return (
    <div className="flex flex-col bg-canvas text-ink min-h-screen">
      {/* Top Breadcrumb & Navigation Bar */}
      <div className="bg-canvas border-b border-subtle px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-secondary">
            <button
              onClick={() => setActiveView('home')}
              className="hover:text-late-text transition-colors"
            >
              Home
            </button>
            <ChevronRight className="w-4 h-4 text-secondary" />
            <span className="text-secondary">Careers</span>
            <ChevronRight className="w-4 h-4 text-secondary" />
            <span className="text-late-text font-semibold">Apply for Driver's Job Today</span>
          </div>

          <button
            onClick={() => setActiveView('home')}
            className="text-secondary hover:text-brand transition-colors flex items-center gap-1 font-medium"
          >
            &larr; Back to Platform
          </button>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-10">
        {/* ================================================================= */}
        {/* HERO BANNER: RESTORED IMAGE & VALUE PROPOSITION                   */}
        {/* ================================================================= */}
        <div className="relative rounded-md bg-canvas border border-subtle overflow-hidden shadow-none">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            {/* Left Column: Restored Nigerian Riders Team Image */}
            <div className="lg:col-span-6 relative h-80 lg:h-full min-h-[360px]">
              <img
                src={resolveImageUrl(ASSET_RIDERS_JOBS_TEAM)}
                alt="UKADA Commercial Drivers Team in Ukana"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0    lg:from-transparent   " />
              <div className="absolute top-4 left-4 bg-brand text-brand-text text-sm font-black  px-3 py-1 rounded-md shadow-none flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                <span>Akwa Ibom Official Fleet</span>
              </div>
            </div>

            {/* Right Column: Hero Details */}
            <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-secondary">
                  Ukana &middot; Ikot Ekpene &middot; Essien Udim
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <h1 className="text-3xl sm:text-4xl font-extrabold text-ink leading-tight">
                  Drive &amp; Earn with UKADA
                </h1>
                <p className="text-sm text-ink leading-relaxed">
                  Join our verified team of Okada riders and Keke pilots. Earn high daily income, retain 90% of your fares, get paid instantly to your bank account, and work on your own schedule.
                </p>
              </div>

              {/* High Impact Numbers */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3 bg-surface/70 border border-subtle rounded-md">
                  <span className="text-sm text-secondary font-semibold">Your Share</span>
                  <p className="text-xl font-bold font-mono tabular-nums text-late-text mt-0.5">90%</p>
                  <p className="text-sm text-secondary">Keep 90% of fares</p>
                </div>
                <div className="p-3 bg-surface/70 border border-subtle rounded-md">
                  <span className="text-sm text-secondary font-semibold">Platform Fee</span>
                  <p className="text-xl font-bold font-mono tabular-nums text-present-text mt-0.5">10%</p>
                  <p className="text-sm text-secondary">Fair fixed policy</p>
                </div>
                <div className="p-3 bg-surface/70 border border-subtle rounded-md">
                  <span className="text-sm text-secondary font-semibold">Payouts</span>
                  <p className="text-xl font-bold font-mono tabular-nums text-ink mt-0.5">Daily</p>
                  <p className="text-sm text-secondary">Instant bank transfer</p>
                </div>
              </div>

              {/* Primary Call to Action */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowDriverModal(true)}
                  className="px-6 py-3.5 bg-brand hover:bg-brand text-brand-text font-extrabold text-sm rounded-md shadow-none  active:scale-[0.98] transition-all flex items-center gap-2"
                >
                  <Briefcase className="w-4 h-4" />
                  <span>Register to Become a Driver</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setActiveView('passenger')}
                  className="px-4 py-3 bg-surface hover:bg-surface text-ink font-semibold text-sm rounded-md border border-subtle transition-colors"
                >
                  Need a Ride Instead?
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* WHY DRIVE WITH UKADA: CORE ADVANTAGES                             */}
        {/* ================================================================= */}
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-bold text-ink">Why Riders Choose UKADA</h2>
            <p className="text-sm sm:text-sm text-secondary">
              Built specifically for everyday Nigerian transport workers. We protect your daily hustle with transparent rules.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-md bg-canvas border border-subtle flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full bg-late-bg border border-late flex items-center justify-center text-late-text font-bold">
                <DollarSign className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink">Driver earnings</h3>
              <p className="text-sm text-secondary leading-relaxed">
                Unlike apps that take 25% or 30%, UKADA charges a low 10% commission. You keep ₦900 out of every ₦1,000 cash earned on your trips.
              </p>
            </div>

            <div className="p-6 rounded-md bg-canvas border border-subtle flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full bg-brand-soft border border-brand flex items-center justify-center text-brand font-bold">
                <Phone className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink">Smartphone &amp; Basic Phone Friendly</h3>
              <p className="text-sm text-secondary leading-relaxed">
                No expensive smartphone? No problem. We dispatch rides to basic push-button phone operators via our Assisted Voice Dispatch desk.
              </p>
            </div>

            <div className="p-6 rounded-md bg-canvas border border-subtle flex flex-col gap-3">
              <div className="w-10 h-10 rounded-full bg-present-bg border border-present flex items-center justify-center text-present-text font-bold">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink">Safety Gear &amp; Official Decals</h3>
              <p className="text-sm text-secondary leading-relaxed">
                Safety gear and identification are confirmed during driver onboarding.
              </p>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* LIVE INCOME CALCULATOR (MOVED TO THIS DEDICATED PAGE)             */}
        {/* ================================================================= */}
        <div className="p-6 sm:p-8 rounded-md    border border-subtle shadow-none flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-late-text" />
                <h3 className="text-xl font-bold text-ink">Live Driver Income Calculator</h3>
              </div>
              <p className="text-sm text-secondary mt-1">
                Estimate how much you will take home daily, weekly, and monthly based on real local trip fares in Ukana.
              </p>
            </div>

            {/* Vehicle Mode Toggle */}
            <div className="flex items-center gap-2 bg-canvas p-1.5 rounded-md border border-subtle">
              <button
                type="button"
                onClick={() => setCalcVehicle('okada')}
                className={`px-4 py-2 rounded-md text-sm font-bold transition-all flex items-center gap-1.5 ${
                  calcVehicle === 'okada'
                    ? 'bg-brand text-brand-text shadow font-extrabold'
                    : 'text-secondary hover:text-brand'
                }`}
              >
                <span></span>
                <span>Okada (₦350 avg)</span>
              </button>
              <button
                type="button"
                onClick={() => setCalcVehicle('keke')}
                className={`px-4 py-2 rounded-md text-sm font-bold transition-all flex items-center gap-1.5 ${
                  calcVehicle === 'keke'
                    ? 'bg-present text-brand-text shadow font-extrabold'
                    : 'text-secondary hover:text-brand'
                }`}
              >
                <span></span>
                <span>Keke (₦600 avg)</span>
              </button>
            </div>
          </div>

          {/* Slider Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-surface/80 p-5 rounded-md border border-subtle">
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-sm">
                <span className="text-ink font-semibold">Estimated Trips Per Day</span>
                <span className="font-mono tabular-nums text-late-text font-bold text-sm">{tripsPerDay} trips</span>
              </div>
              <input
                type="range"
                min="5"
                max="30"
                value={tripsPerDay}
                onChange={(e) => setTripsPerDay(Number(e.target.value))}
                className="w-full accent-brand cursor-pointer h-2 bg-surface rounded-md"
              />
              <div className="flex justify-between text-sm text-secondary font-mono tabular-nums">
                <span>5 (Part-time)</span>
                <span>15 (Standard)</span>
                <span>30 (Full hustle)</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-sm">
                <span className="text-ink font-semibold">Working Days Per Week</span>
                <span className="font-mono tabular-nums text-present-text font-bold text-sm">{workingDays} days</span>
              </div>
              <input
                type="range"
                min="4"
                max="7"
                value={workingDays}
                onChange={(e) => setWorkingDays(Number(e.target.value))}
                className="w-full accent-present cursor-pointer h-2 bg-surface rounded-md"
              />
              <div className="flex justify-between text-sm text-secondary font-mono tabular-nums">
                <span>4 Days</span>
                <span>5 Days</span>
                <span>6 Days</span>
                <span>7 Days</span>
              </div>
            </div>
          </div>

          {/* Income Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col justify-between">
              <span className="text-sm text-secondary font-semibold">Daily Take-Home (Net)</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-late-text tabular-nums mt-1">
                ₦{dailyEarnings.toLocaleString()}
              </p>
              <div className="text-sm text-secondary mt-1 flex justify-between">
                <span>Gross: ₦{dailyGross.toLocaleString()}</span>
                <span className="text-secondary">Fee (10%): ₦{dailyFee.toLocaleString()}</span>
              </div>
            </div>

            <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col justify-between">
              <span className="text-sm text-secondary font-semibold">Weekly Take-Home ({workingDays} days)</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-present-text tabular-nums mt-1">
                ₦{weeklyEarnings.toLocaleString()}
              </p>
              <div className="text-sm text-secondary mt-1">
                Direct to your bank account weekly
              </div>
            </div>

            <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col justify-between">
              <span className="text-sm text-secondary font-semibold">Monthly Projected</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-ink tabular-nums mt-1">
                ₦{monthlyEarnings.toLocaleString()}
              </p>
              <div className="text-sm text-present-text font-semibold mt-1">
                Top 15% earner bracket in Akwa Ibom
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* AVAILABLE TRANSPORTATION ROLES (MOVED HERE FROM HOMEPAGE)         */}
        {/* ================================================================= */}
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-bold text-ink">Available Transportation Roles</h2>
            <p className="text-sm sm:text-sm text-secondary">
              Select the category that matches your vehicle and preferred daily schedule.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {jobRoles.map((role) => (
              <div
                key={role.id}
                className="p-6 rounded-md bg-canvas border border-subtle hover:border-subtle transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl">{role.icon}</span>
                      <div>
                        <h4 className="font-bold text-base text-ink">{role.title}</h4>
                        <p className="text-sm text-secondary">{role.vehicle}</p>
                      </div>
                    </div>
                    <span className="text-sm font-bold font-mono tabular-nums px-2 py-0.5 rounded bg-late-bg text-late-text border border-late">
                      {role.badge}
                    </span>
                  </div>

                  <p className="text-sm text-ink mt-3 leading-relaxed">
                    {role.description}
                  </p>

                  <div className="mt-3 p-3 bg-surface/70 rounded-md border border-subtle">
                    <span className="text-sm text-secondary">Expected Weekly Take-Home:</span>
                    <p className="text-base font-bold font-mono tabular-nums text-present-text mt-0.5">
                      {role.weeklyPay}
                    </p>
                  </div>

                  <ul className="mt-4 space-y-2">
                    {role.perks.map((perk, i) => (
                      <li key={i} className="text-sm text-ink flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-present-text shrink-0" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-subtle flex items-center justify-between text-sm">
                  <span className="text-secondary text-sm">{role.payoutFrequency}</span>
                  <button
                    type="button"
                    onClick={() => setShowDriverModal(true)}
                    className="font-bold text-late-text hover:text-late-text flex items-center gap-1 transition-colors"
                  >
                    <span>Apply for this Role</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ================================================================= */}
        {/* WHAT YOU NEED TO APPLY (REQUIREMENTS & NIN)                       */}
        {/* ================================================================= */}
        <div className="p-6 sm:p-8 rounded-md bg-canvas border border-subtle flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h3 className="text-xl font-bold text-ink">What You Need to Apply</h3>
            <p className="text-sm text-secondary">
              Simple documentation for community safety and driver legitimacy.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col gap-2">
              <FileCheck className="w-5 h-5 text-late-text" />
              <h5 className="font-bold text-sm text-ink">1. National ID (NIN)</h5>
              <p className="text-sm text-secondary">
                Valid 11-digit National Identity Number verified through our secure portal.
              </p>
            </div>

            <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col gap-2">
              <Phone className="w-5 h-5 text-present-text" />
              <h5 className="font-bold text-sm text-ink">2. Phone &amp; Email</h5>
              <p className="text-sm text-secondary">
                Active Nigerian phone number for SMS trip alerts and an email address for receipt summaries.
              </p>
            </div>

            <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col gap-2">
              <Bike className="w-5 h-5 text-brand" />
              <h5 className="font-bold text-sm text-ink">3. Vehicle Plate / Reg</h5>
              <p className="text-sm text-secondary">
                Registered motorcycle or tricycle with plate number (or match with a vehicle owner).
              </p>
            </div>

            <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col gap-2">
              <Users className="w-5 h-5 text-brand" />
              <h5 className="font-bold text-sm text-ink">4. Facial Liveness</h5>
              <p className="text-sm text-secondary">
                Clear selfie photo or quick video check for rider verification and passenger security.
              </p>
            </div>
          </div>

          {/* Bottom Big CTA */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-subtle">
            <div>
              <p className="text-sm font-bold text-ink">Ready to start earning daily?</p>
              <p className="text-sm text-secondary">Takes less than 3 minutes to submit your onboarding profile.</p>
            </div>

            <button
              type="button"
              onClick={() => setShowDriverModal(true)}
              className="px-8 py-3.5 bg-brand hover:bg-brand text-brand-text font-extrabold text-sm rounded-md shadow-none  active:scale-[0.98] transition-all flex items-center gap-2"
            >
              <Briefcase className="w-4 h-4" />
              <span>Register to Become a Driver</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* CONTACT US & OPERATIONAL HUB INFO                                */}
        {/* ================================================================= */}
        <div className="p-6 rounded-md bg-surface/60 border border-subtle flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-surface border border-subtle flex items-center justify-center text-late-text shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-ink">Prefer to Onboard In Person?</h4>
              <p className="text-sm text-secondary mt-0.5">
                Visit our physical operations desk at Federal Polytechnic Ukana Junction or call our fleet coordinator.
              </p>
              <p className="text-sm font-mono tabular-nums text-ink mt-1">
                Hotline: +234 802 345 6789 &middot; Email: careers@ukada-ride.ng
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDriverModal(true)}
            className="px-5 py-2.5 bg-surface hover:bg-surface text-ink font-semibold text-sm rounded-md border border-subtle whitespace-nowrap transition-colors"
          >
            Start Online Registration
          </button>
        </div>
      </div>

      {/* Driver Registration & Onboarding Form Modal */}
      <DriverOnboardingModal
        isOpen={showDriverModal}
        onClose={() => setShowDriverModal(false)}
      />
    </div>
  );
};
