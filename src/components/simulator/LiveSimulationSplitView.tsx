import React from 'react';
import { useUkada } from '../../context/UkadaContext';
import { PassengerExperience } from '../passenger/PassengerExperience';
import { DriverExperience } from '../driver/DriverExperience';
import { UkadaLogo } from '../common/UkadaLogo';
import { Play, RotateCcw, Smartphone, ShieldCheck, ArrowRight, CheckCircle2, Phone } from 'lucide-react';

export const LiveSimulationSplitView: React.FC = () => {
  const {
    simulateIncomingRequest,
    fastForwardTrip,
    resetAllData,
    activeTrip,
    trips,
    drivers,
    setActiveView,
    startInAppCall,
  } = useUkada();

  const handleQuickOkadaDemo = () => {
    simulateIncomingRequest('okada');
  };

  const handleQuickKekeDemo = () => {
    simulateIncomingRequest('keke');
  };

  return (
    <div className="flex flex-col min-h-screen bg-canvas text-ink">
      {/* Simulation Command Banner */}
      <div className="bg-canvas border-b border-subtle px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <UkadaLogo size="sm"  />
            <span className="hidden sm:inline-block text-sm font-mono tabular-nums px-2 py-0.5 rounded bg-late-bg text-late-text border border-late">
              Live system — actions use your signed-in account
            </span>
          </div>

          {/* Quick Simulation Trigger Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleQuickOkadaDemo}
              className="px-3 py-1.5 bg-brand hover:bg-brand text-brand-text font-bold text-sm rounded-md shadow-sm transition-colors flex items-center gap-1.5"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Request Okada Ride</span>
            </button>

            <button
              onClick={handleQuickKekeDemo}
              className="px-3 py-1.5 bg-present hover:bg-present text-brand-text font-bold text-sm rounded-md shadow-sm transition-colors flex items-center gap-1.5"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Request Keke Ride</span>
            </button>

            <button
              onClick={() => startInAppCall({ callerRole: 'passenger' })}
              className="px-3 py-1.5 bg-present hover:bg-present text-brand-text font-bold text-sm rounded-md shadow-sm transition-colors flex items-center gap-1.5"
              aria-label="Test in-app call directly between passenger and driver" title="Test in-app call directly between passenger and driver"
            >
              <Phone className="w-4 h-4 fill-current" />
              <span>Test In-App Call</span>
            </button>

            {activeTrip && (
              <button
                onClick={() => fastForwardTrip(activeTrip.id)}
                className="px-3 py-1.5 bg-brand hover:bg-brand text-ink font-bold text-sm rounded-md shadow-sm transition-colors flex items-center gap-1.5"
              >
                <ArrowRight className="w-4 h-4" />
                <span>Next Lifecycle Step</span>
              </button>
            )}

            <button
              onClick={resetAllData}
              className="px-2.5 py-1.5 bg-surface hover:bg-surface text-secondary hover:text-brand text-sm rounded-md transition-colors flex items-center gap-1"
              aria-label="Reset test data" title="Reset test data"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Split Screens Canvas */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Screen: Passenger Experience */}
        <div className="flex flex-col bg-canvas border border-subtle rounded-md overflow-hidden shadow-none">
          <div className="bg-surface/80 px-4 py-2 border-b border-subtle flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-late-text" />
              <span className="font-bold text-ink  tracking-wider text-sm">
                Passenger Experience (Mobile View)
              </span>
            </div>
            <span className="text-sm text-secondary font-mono tabular-nums">Client Device</span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[820px]">
            <PassengerExperience />
          </div>
        </div>

        {/* Right Screen: Driver Experience */}
        <div className="flex flex-col bg-canvas border border-subtle rounded-md overflow-hidden shadow-none">
          <div className="bg-surface/80 px-4 py-2 border-b border-subtle flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-present-text" />
              <span className="font-bold text-ink  tracking-wider text-sm">
                Driver Experience (Android App View)
              </span>
            </div>
            <span className="text-sm text-secondary font-mono tabular-nums">Driver Device</span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[820px]">
            <DriverExperience />
          </div>
        </div>
      </div>
    </div>
  );
};
