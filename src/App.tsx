import React, { useState } from 'react';
import { UkadaProvider, useUkada } from './context/UkadaContext';
import { PremiumHomePage } from './components/home/PremiumHomePage';
import { PassengerExperience } from './components/passenger/PassengerExperience';
import { DriverExperience } from './components/driver/DriverExperience';
import { AdminControlDashboard } from './components/admin/AdminControlDashboard';
import { LiveSimulationSplitView } from './components/simulator/LiveSimulationSplitView';
import { DriverJobDetails } from './components/driver/DriverJobDetails';
import { InAppCallModal } from './components/calling/InAppCallModal';
import { UkadaLogo } from './components/common/UkadaLogo';
import { AuthModal } from './components/common/AuthModal';
import { FeaturePanel } from './components/common/FeaturePanel';
import { useEffect } from 'react';
import {
  Navigation,
  Smartphone,
  Shield,
  Layers,
  Radio,
  Home,
  ArrowRight,
  Menu,
  X,
} from 'lucide-react';

const NAV_LINKS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'passenger', label: 'Passenger', icon: Navigation },
  { id: 'driver', label: 'Driver', icon: Smartphone },
  { id: 'admin', label: 'Control', icon: Shield },
  { id: 'simulator', label: 'Sim', icon: Layers },
] as const;

const MainShell: React.FC = () => {
  const { activeView, setActiveView, user, setAuthOpen, error } = useUkada();
  const [sharedTrip, setSharedTrip] = useState<any>(null);
  const [shareError, setShareError] = useState('');
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('share');
    if (!token) return;
    fetch(`/api/share/${encodeURIComponent(token)}`).then(r => r.json()).then(d => {
      if (d.trip) setSharedTrip(d.trip); else setShareError(d.error || 'Trip link not valid.');
    }).catch(() => setShareError('Could not load this trip link.'));
  }, []);

  const handleNavClick = (view: typeof NAV_LINKS[number]['id']) => {
    if (activeView === view) return;
    setActiveView(view);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col font-sans pb-16 md:pb-0">
      {/* Top Bar */}
      <nav className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md border-b border-subtle px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <UkadaLogo
            size="md"
            
            onClick={() => handleNavClick('home')}
            className="shrink-0"
          />

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center gap-6 text-sm font-semibold text-secondary">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                onClick={() => handleNavClick(link.id)}
                aria-current={activeView === link.id ? 'page' : undefined}
                className={`hover:text-brand transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeView === link.id ? 'text-brand font-bold' : ''
                }`}
              >
                <link.icon className="w-4 h-4" />
                <span>{link.label === 'Sim' ? 'Simulator' : link.label}</span>
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 shrink-0">
            <button onClick={() => setAuthOpen(true)} className="px-3 py-1.5 text-sm font-semibold text-ink border border-subtle rounded-md bg-surface flex items-center gap-2">
              {user?.avatar ? <img src={user.avatar} alt="" className="w-6 h-6 rounded-full object-cover" /> : null}
              {user ? user.name.split(' ')[0] : 'Sign in'}
            </button>
            {activeView === 'home' ? (
              <button
                onClick={() => handleNavClick('passenger')}
                className="px-3.5 py-1.5 text-sm font-bold text-brand-text bg-brand hover:bg-brand rounded-md shadow-sm transition-colors whitespace-nowrap flex items-center gap-1.5"
              >
                <span>Book a Ride</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => handleNavClick('home')}
                className="px-3 py-1.5 text-sm font-semibold text-ink bg-surface hover:bg-surface border border-subtle rounded-md shadow-sm transition-colors whitespace-nowrap"
              >
                &larr; Back
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Dynamic Viewport Content */}
      <div className="flex-1">
        {(sharedTrip || shareError) && (
          <section className="max-w-3xl mx-auto px-4 py-6" aria-label="Shared trip">
            <div className="bg-surface border border-subtle rounded-md p-5 flex flex-col gap-2">
              <h2 className="text-xl font-bold text-ink">UKADA live trip</h2>
              {shareError && <p className="text-absent-text" role="alert">{shareError}</p>}
              {sharedTrip && <>
                <p className="text-ink">Status: <strong>{sharedTrip.status.replace('_', ' ')}</strong>{sharedTrip.etaMins ? ` · driver about ${sharedTrip.etaMins} min from pickup` : ''}</p>
                <p className="text-ink">{sharedTrip.pickupName} → {sharedTrip.destinationName}</p>
                {sharedTrip.driver
                  ? <p className="text-lg text-ink">{sharedTrip.driver.fullName} · plate <strong className="text-3xl tabular-nums">{sharedTrip.driver.vehicleReg}</strong> · {sharedTrip.driver.vehicleModel} {sharedTrip.driver.vehicleColor}</p>
                  : <p className="text-secondary">Driver not assigned yet.</p>}
              </>}
            </div>
          </section>
        )}
        {activeView === 'home' && <PremiumHomePage />}
        {activeView === 'passenger' && <><PassengerExperience /><FeaturePanel mode="passenger" /></>}
        {activeView === 'driver' && <><DriverExperience /><FeaturePanel mode="driver" /></>}
        {activeView === 'admin' && <><AdminControlDashboard /><FeaturePanel mode="admin" /></>}
        {activeView === 'simulator' && <LiveSimulationSplitView />}
        {activeView === 'driver-job' && <DriverJobDetails />}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-canvas border-t border-subtle flex justify-around p-2">
        {NAV_LINKS.map((link) => (
          <button
            key={link.id}
            onClick={() => handleNavClick(link.id)}
            aria-current={activeView === link.id ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 p-2 rounded-md transition-colors ${
              activeView === link.id ? 'text-brand' : 'text-secondary'
            }`}
          >
            <link.icon className="w-5 h-5" />
            <span className="text-sm font-medium">{link.label}</span>
          </button>
        ))}
      </div>

      {/* Global In-App Voice Calling Overlay & Floating PiP Bar */}
      <InAppCallModal />
      <AuthModal />
      {error && <div className="fixed bottom-20 md:bottom-4 left-1/2 -translate-x-1/2 z-[70] bg-absent-bg text-absent-text text-sm px-4 py-2 rounded-md border border-subtle" role="alert">{error}</div>}

      {/* Quiet Footer (Hidden on mobile to make space for bottom nav) */}
      <footer className="hidden md:block bg-canvas border-t border-subtle py-6 px-6 text-sm text-secondary">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <UkadaLogo
            size="sm"
            
            onClick={() => setActiveView('home')}
          />
          <span className="flex gap-4"><button onClick={() => handleNavClick('passenger')} className="hover:text-brand">Help</button><button onClick={() => setActiveView('driver-job')} className="hover:text-brand">Drive</button><span>UKADA Ride &copy; 2026</span></span>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <UkadaProvider>
      <MainShell />
    </UkadaProvider>
  );
}
