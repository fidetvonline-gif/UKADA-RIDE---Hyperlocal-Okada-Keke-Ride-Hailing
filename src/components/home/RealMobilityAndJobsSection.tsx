import React, { useState } from 'react';
import {
  ASSET_OKADA_PICKUP,
  ASSET_KEKE_BOARDING,
  ASSET_RIDE_BOOKED_APP,
  ASSET_RIDERS_JOBS_TEAM,
} from '../../data/mockData';
import { resolveImageUrl } from '../../utils/assetResolver';
import {
  Briefcase,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Award,
  Users,
  Coins,
} from 'lucide-react';

interface RealMobilityAndJobsSectionProps {
  onApplyDriver: () => void;
  onBookRide: () => void;
}

export const RealMobilityAndJobsSection: React.FC<RealMobilityAndJobsSectionProps> = ({
  onApplyDriver,
  onBookRide,
}) => {
  // Mobility showcase active tab
  const [activeMobilityTab, setActiveMobilityTab] = useState<'okada' | 'keke' | 'calling'>('okada');

  return (
    <div className="w-full flex flex-col gap-14">
      {/* ================================================================= */}
      {/* 1. NATURAL NIGERIAN STREET MOBILITY SHOWCASE                      */}
      {/* ================================================================= */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">
              Everyday Urban &amp; Commercial Road Mobility
            </h2>
            <p className="text-sm sm:text-sm text-secondary mt-1 max-w-xl">
              Authentic commercial transport connecting busy avenues, market stalls, and residential streets.
            </p>
          </div>

          {/* Quick Filter Tabs */}
          <div className="flex items-center gap-1.5 bg-canvas p-1.5 rounded-md border border-subtle">
            <button
              type="button"
              onClick={() => setActiveMobilityTab('okada')}
              className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${
                activeMobilityTab === 'okada'
                  ? 'bg-brand text-brand-text shadow font-extrabold'
                  : 'text-secondary hover:text-brand'
              }`}
            >
               Street Okada
            </button>
            <button
              type="button"
              onClick={() => setActiveMobilityTab('keke')}
              className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${
                activeMobilityTab === 'keke'
                  ? 'bg-present text-brand-text shadow font-extrabold'
                  : 'text-secondary hover:text-brand'
              }`}
            >
               Commercial Keke
            </button>
            <button
              type="button"
              onClick={() => setActiveMobilityTab('calling')}
              className={`px-3 py-1.5 rounded-md text-sm font-bold transition-all ${
                activeMobilityTab === 'calling'
                  ? 'bg-brand text-brand-text shadow font-extrabold'
                  : 'text-secondary hover:text-brand'
              }`}
            >
              📱 Direct In-App Call
            </button>
          </div>
        </div>

        {/* 3 Visual Mobility Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Natural Street Pickup */}
          <div
            className={`group rounded-md bg-canvas border overflow-hidden shadow-none transition-all flex flex-col ${
              activeMobilityTab === 'okada'
                ? 'border-late ring-1 ring-late scale-[1.01]'
                : 'border-subtle hover:border-subtle'
            }`}
          >
            <div className="relative h-60 w-full overflow-hidden bg-canvas">
              <img
                src={resolveImageUrl(ASSET_OKADA_PICKUP)}
                alt="Everyday natural Nigerian commercial street pickup with Okada rider in safety helmet"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute top-3 left-3 bg-surface/85 backdrop-blur-md px-2.5 py-1 rounded-md border border-subtle text-sm font-bold text-late-text">
                 Street &amp; Junction Express
              </div>
              <div className="absolute bottom-3 right-3 bg-present text-brand-text text-sm font-extrabold px-2 py-0.5 rounded shadow">
                Standard Helmet
              </div>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-ink mb-1">
                  Fast Street &amp; Office Pickups
                </h3>
                <p className="text-sm text-secondary leading-relaxed">
                  Riders around commercial streets and bus stops. Ask for a passenger helmet before riding.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-subtle flex items-center justify-between text-sm">
                <span className="font-mono tabular-nums text-late-text font-bold">From ₦150 Base Fare</span>
                <button
                  type="button"
                  onClick={onBookRide}
                  className="text-sm font-bold text-ink hover:text-late-text flex items-center gap-1 transition-colors"
                >
                  <span>Book Ride</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Commercial Keke Cabin */}
          <div
            className={`group rounded-md bg-canvas border overflow-hidden shadow-none transition-all flex flex-col ${
              activeMobilityTab === 'keke'
                ? 'border-present ring-1 ring-present scale-[1.01]'
                : 'border-subtle hover:border-subtle'
            }`}
          >
            <div className="relative h-60 w-full overflow-hidden bg-canvas">
              <img
                src={resolveImageUrl(ASSET_KEKE_BOARDING)}
                alt="Nigerian commercial yellow tricycle Keke picking up passengers with market goods"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute top-3 left-3 bg-surface/85 backdrop-blur-md px-2.5 py-1 rounded-md border border-subtle text-sm font-bold text-present-text">
                 All-Weather Cabin
              </div>
              <div className="absolute bottom-3 right-3 bg-surface/90 text-present-text text-sm font-bold px-2 py-0.5 rounded border border-present">
                3 Seats &middot; Rainproof
              </div>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-ink mb-1">
                  Covered Market &amp; Group Travel
                </h3>
                <p className="text-sm text-secondary leading-relaxed">
                  Spacious commercial yellow tricycles with heavy-duty rain canopies and baggage space for shopping, market commutes, and family travel.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-subtle flex items-center justify-between text-sm">
                <span className="font-mono tabular-nums text-present-text font-bold">From ₦250 Base Fare</span>
                <button
                  type="button"
                  onClick={onBookRide}
                  className="text-sm font-bold text-ink hover:text-present-text flex items-center gap-1 transition-colors"
                >
                  <span>Book Keke</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Card 3: Direct In-App Calling */}
          <div
            className={`group rounded-md bg-canvas border overflow-hidden shadow-none transition-all flex flex-col ${
              activeMobilityTab === 'calling'
                ? 'border-brand ring-1 ring-brand scale-[1.01]'
                : 'border-subtle hover:border-subtle'
            }`}
          >
            <div className="relative h-60 w-full overflow-hidden bg-canvas">
              <img
                src={resolveImageUrl(ASSET_RIDE_BOOKED_APP)}
                alt="Smartphone booking interface showing direct Call Driver button connecting passenger"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute top-3 left-3 bg-surface/85 backdrop-blur-md px-2.5 py-1 rounded-md border border-subtle text-sm font-bold text-brand">
                📱 Direct In-App VoIP Call
              </div>
              <div className="absolute bottom-3 right-3 bg-present text-brand-text text-sm font-extrabold px-2 py-0.5 rounded shadow">
                Zero Airtime Needed
              </div>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-ink mb-1">
                  Direct In-App Driver Audio
                </h3>
                <p className="text-sm text-secondary leading-relaxed">
                  Call your driver directly inside this app as soon as your ride is matched. Talk with HD voice to coordinate your exact gate or shop corner without airtime or WhatsApp.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-subtle flex items-center justify-between text-sm">
                <span className="font-mono tabular-nums text-brand font-bold">Free In-App VoIP</span>
                <span className="text-secondary">100% Private</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 2. APPLY FOR DRIVER'S JOB TODAY SECTION (WITH RESTORED PICTURE)   */}
      {/* ================================================================= */}
      <div className="relative rounded-md     border border-subtle overflow-hidden shadow-none">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
          {/* Left Column: Image Restored */}
          <div className="lg:col-span-5 relative h-72 lg:h-full min-h-[300px]">
            <img
              src={resolveImageUrl(ASSET_RIDERS_JOBS_TEAM)}
              alt="UKADA verified commercial drivers team in Ukana Akwa Ibom"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0    lg:from-transparent   " />
            <div className="absolute top-4 left-4 bg-brand text-brand-text text-sm font-black  px-3 py-1 rounded-md shadow-none flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              <span>Official Fleet Team</span>
            </div>
          </div>

          {/* Right Column: Information & Clear CTA to Dedicated Job Page */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-secondary">Akwa Ibom &middot; Commercial Corridors</span>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="text-2xl sm:text-3xl font-extrabold text-ink leading-tight">
                Apply for Driver's Job Today
              </h3>
              <p className="text-sm text-ink leading-relaxed">
                Take control of your daily earnings with Nigeria's fairest mobility platform. Learn all about driver rates, transparent commissions, daily instant payouts, and vehicle onboarding requirements.
              </p>
            </div>

            {/* Quick Benefits Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3 bg-surface/70 border border-subtle rounded-md">
                <span className="text-sm font-semibold text-secondary">Driver Take-Home</span>
                <p className="text-base font-bold text-late-text font-mono tabular-nums mt-0.5">90% of Fare</p>
                <p className="text-sm text-secondary">Only 10% platform fee</p>
              </div>

              <div className="p-3 bg-surface/70 border border-subtle rounded-md">
                <span className="text-sm font-semibold text-secondary">Payout Speed</span>
                <p className="text-base font-bold text-present-text font-mono tabular-nums mt-0.5">Daily Instant</p>
                <p className="text-sm text-secondary">Direct to your bank</p>
              </div>

              <div className="col-span-2 sm:col-span-1 p-3 bg-surface/70 border border-subtle rounded-md">
                <span className="text-sm font-semibold text-secondary">Device Accepted</span>
                <p className="text-base font-bold text-brand font-mono tabular-nums mt-0.5">App or Basic</p>
                <p className="text-sm text-secondary">Feature phone supported</p>
              </div>
            </div>

            {/* Prominent Action Button */}
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onApplyDriver}
                className="px-6 py-3.5 bg-brand hover:bg-brand text-brand-text font-extrabold text-sm rounded-md shadow-none  active:scale-[0.98] transition-all flex items-center gap-2"
              >
                <span>View Job Details &amp; Apply Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-sm text-secondary">
                Takes ~3 minutes &middot; NIN document required
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
