import React, { useState, useEffect, useRef } from 'react';
import { useUkada } from '../../context/UkadaContext';
import { callAudioEngine } from '../../utils/callAudioEngine';
import { resolveImageUrl } from '../../utils/assetResolver';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Minimize2,
  Maximize2,
  Grid,
  ShieldCheck,
  Radio,
  Sparkles,
  MessageSquare,
  AlertCircle,
  X,
  User,
} from 'lucide-react';

export const InAppCallModal: React.FC = () => {
  const {
    activeCall,
    endCall,
    answerCall,
    declineCall,
    toggleCallMute,
    toggleCallSpeaker,
    toggleCallMinimized,
    sendCallQuickVoiceMessage,
  } = useUkada();

  const [showKeypad, setShowKeypad] = useState(false);
  const [typedDigits, setTypedDigits] = useState('');
  const [audioBars, setAudioBars] = useState<number[]>([15, 25, 45, 60, 35, 20, 50, 75, 40, 20]);
  const visualizerTimerRef = useRef<number | null>(null);

  // Audio waveform animation loop
  useEffect(() => {
    if (activeCall?.status === 'connected') {
      visualizerTimerRef.current = window.setInterval(() => {
        const realFreq = callAudioEngine.getAudioFrequencyData();
        if (realFreq && realFreq.length > 0) {
          const sample = Array.from(realFreq.slice(0, 10)).map((v) => Math.max(8, (v / 255) * 100));
          setAudioBars(sample);
        } else {
          // Dynamic simulated oscillation if microphone hardware is muted/restricted
          if (activeCall.isDriverSpeaking) {
            setAudioBars([
              Math.floor(25 + Math.random() * 65),
              Math.floor(35 + Math.random() * 60),
              Math.floor(50 + Math.random() * 50),
              Math.floor(65 + Math.random() * 35),
              Math.floor(80 + Math.random() * 20),
              Math.floor(70 + Math.random() * 30),
              Math.floor(55 + Math.random() * 45),
              Math.floor(40 + Math.random() * 50),
              Math.floor(30 + Math.random() * 55),
              Math.floor(20 + Math.random() * 40),
            ]);
          } else if (!activeCall.isMuted) {
            setAudioBars([
              Math.floor(10 + Math.random() * 30),
              Math.floor(15 + Math.random() * 35),
              Math.floor(20 + Math.random() * 40),
              Math.floor(25 + Math.random() * 45),
              Math.floor(30 + Math.random() * 50),
              Math.floor(25 + Math.random() * 45),
              Math.floor(20 + Math.random() * 40),
              Math.floor(15 + Math.random() * 35),
              Math.floor(12 + Math.random() * 28),
              Math.floor(10 + Math.random() * 20),
            ]);
          } else {
            setAudioBars([6, 6, 6, 6, 6, 6, 6, 6, 6, 6]);
          }
        }
      }, 90);
    } else {
      if (visualizerTimerRef.current) {
        clearInterval(visualizerTimerRef.current);
        visualizerTimerRef.current = null;
      }
    }

    return () => {
      if (visualizerTimerRef.current) {
        clearInterval(visualizerTimerRef.current);
      }
    };
  }, [activeCall?.status, activeCall?.isDriverSpeaking, activeCall?.isMuted]);

  if (!activeCall) return null;

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleKeypadPress = (key: string) => {
    callAudioEngine.playDTMFTone(key);
    setTypedDigits((prev) => (prev + key).slice(-14));
  };

  const quickPhrases = [
    'Where are you currently?',
    'I am waiting at the gate',
    'Please bring safety helmet',
    'How long will it take?',
    'I have cash ready for fare',
  ];

  // 1. MINIMIZED PICTURE-IN-PICTURE FLOATING CALL BAR
  if (activeCall.isMinimized) {
    return (
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 bg-surface/95 backdrop-blur-md border border-late shadow-none p-2.5 sm:p-3 rounded-md animate-in slide-in-from-bottom-3 max-w-sm">
        <div className="relative">
          <img
            src={resolveImageUrl(activeCall.receiverPhoto)}
            alt={activeCall.receiverName}
            className="w-10 h-10 rounded-full object-cover border border-present"
          />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-present border border-subtle rounded-md " />
        </div>

        <div className="flex flex-col min-w-0 pr-2">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-ink truncate max-w-[120px]">
              {activeCall.receiverName}
            </span>
            <span className="text-sm font-mono tabular-nums text-present-text font-semibold">
              {activeCall.status === 'connected' ? formatDuration(activeCall.durationSeconds) : 'Calling...'}
            </span>
          </div>
          <p className="text-sm text-late-text font-medium">Direct In-App Call</p>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={toggleCallMute}
            className={`p-2 rounded-md text-sm transition-colors ${
              activeCall.isMuted
                ? 'bg-absent-bg text-absent-text border border-absent'
                : 'bg-surface text-ink hover:text-brand'
            }`}
            title={activeCall.isMuted ? 'Unmute' : 'Mute'}
          >
            {activeCall.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            onClick={toggleCallMinimized}
            className="p-2 rounded-md bg-surface text-ink hover:text-brand transition-colors"
            aria-label="Expand Full Call Screen" title="Expand Full Call Screen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            onClick={endCall}
            className="p-2 rounded-md bg-absent hover:bg-absent text-ink transition-colors"
            aria-label="End Call" title="End Call"
          >
            <PhoneOff className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // 2. FULL IN-APP CALL SCREEN MODAL
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="relative bg-canvas border border-subtle w-full max-w-md rounded-md p-6 sm:p-7 shadow-none flex flex-col items-center justify-between min-h-[580px] overflow-hidden">
        {/* Top Header Bar */}
        <div className="w-full flex items-center justify-between pb-2 border-b border-subtle">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-present " />
            <div className="text-left">
              <span className="text-sm font-bold text-late-text  tracking-wider flex items-center gap-1">
                <Radio className="w-4 h-4 text-present-text" />
                UKADA Direct In-App VoIP
              </span>
              <p className="text-sm text-secondary">No airtime or 3rd-party apps required</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleCallMinimized}
              className="p-1.5 rounded-md text-secondary hover:text-brand hover:bg-canvas transition-colors"
              aria-label="Minimize to floating bar" title="Minimize to floating bar"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Calling / Connected Profile Area */}
        <div className="flex flex-col items-center text-center my-auto py-4 w-full">
          {/* Animated Avatar Radar */}
          <div className="relative my-3">
            {activeCall.status === 'outgoing_ringing' && (
              <>
                <div className="absolute inset-0 rounded-md bg-late-bg " />
                <div className="absolute -inset-4 rounded-md border border-late " />
              </>
            )}

            {activeCall.status === 'connected' && (
              <div
                className={`absolute -inset-3 rounded-md transition-all duration-300 ${
                  activeCall.isDriverSpeaking
                    ? 'border border-late shadow-[0_0_25px_rgba(245,158,11,0.4)] '
                    : 'border border-present'
                }`}
              />
            )}

            <img
              src={resolveImageUrl(activeCall.receiverPhoto)}
              alt={activeCall.receiverName}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-md object-cover border border-subtle shadow-none relative z-10"
            />

            <div className="absolute bottom-0 right-1 z-20 w-7 h-7 rounded-full bg-present border border-subtle flex items-center justify-center text-brand-text shadow-none">
              <Phone className="w-4 h-4" />
            </div>
          </div>

          {/* Receiver Info */}
          <h2 className="text-xl sm:text-2xl font-bold text-ink tracking-tight mt-2">
            {activeCall.receiverName}
          </h2>

          <div className="flex items-center gap-2 mt-1">
            {activeCall.receiverCode && (
              <span className="font-mono tabular-nums text-sm px-2 py-0.5 rounded bg-surface text-late-text font-semibold border border-subtle">
                {activeCall.receiverCode}
              </span>
            )}
            {activeCall.vehiclePlate && (
              <span className="font-mono tabular-nums text-sm px-2 py-0.5 rounded bg-canvas text-ink font-semibold border border-subtle">
                {activeCall.vehiclePlate}
              </span>
            )}
          </div>

          {activeCall.vehicleInfo && (
            <p className="text-sm text-secondary mt-1">{activeCall.vehicleInfo}</p>
          )}

          {/* Live Status Call Pill */}
          <div className="mt-3">
            {activeCall.status === 'outgoing_ringing' && (
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-late-bg border border-late rounded-md text-sm text-late-text ">
                <span className="w-2 h-2 rounded-full bg-brand" />
                <span>Ringing Driver Handset...</span>
              </div>
            )}

            {activeCall.status === 'connected' && (
              <div className="flex flex-col items-center gap-1.5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-present-bg border border-present rounded-md text-sm text-present-text">
                  <span className="w-2 h-2 rounded-full bg-present " />
                  <span className="font-mono tabular-nums font-bold tabular-nums">
                    {formatDuration(activeCall.durationSeconds)}
                  </span>
                  <span>&middot; HD In-App Audio</span>
                </div>

                {activeCall.isDriverSpeaking && (
                  <span className="text-sm font-semibold text-late-text  flex items-center gap-1">
                    <Sparkles className="w-4 h-4" />
                    Driver speaking...
                  </span>
                )}
              </div>
            )}

            {activeCall.status === 'ended' && (
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-absent-bg border border-absent rounded-md text-sm text-absent-text">
                <span>Call Ended</span>
              </div>
            )}
          </div>

          {/* Live Audio Frequency Visualizer (Connected state) */}
          {activeCall.status === 'connected' && (
            <div className="w-full max-w-xs mt-4 p-3 bg-surface/60 rounded-md border border-subtle flex flex-col items-center gap-2">
              <div className="flex items-center justify-between w-full text-sm text-secondary px-1">
                <span>Live Audio Stream</span>
                <span>{activeCall.isMuted ? 'Mic Muted' : 'Encrypted VoIP'}</span>
              </div>

              <div className="flex items-end justify-center gap-1.5 h-10 w-full px-4">
                {audioBars.map((height, idx) => (
                  <div
                    key={idx}
                    className={`w-1.5 rounded-md transition-all duration-75 ${
                      activeCall.isDriverSpeaking
                        ? 'bg-brand'
                        : activeCall.isMuted
                        ? 'bg-surface'
                        : 'bg-present'
                    }`}
                    style={{ height: `${Math.max(6, height)}%` }}
                  />
                ))}
              </div>

              {/* Driver Voice Transcript Bubble */}
              {activeCall.lastSpeechText && (
                <div className="mt-1 w-full p-2.5 bg-surface/80 rounded-md border border-subtle text-left flex items-start gap-2">
                  <MessageSquare className="w-4 h-4 text-late-text shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-late-text block">
                      Driver Samuel:
                    </span>
                    <p className="text-sm text-ink italic leading-snug">
                      &ldquo;{activeCall.lastSpeechText}&rdquo;
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Interactive Quick Conversation Buttons */}
          {activeCall.status === 'connected' && (
            <div className="w-full mt-3 flex flex-wrap justify-center gap-1.5 max-w-sm">
              {quickPhrases.map((phrase, i) => (
                <button
                  key={i}
                  onClick={() => sendCallQuickVoiceMessage(phrase)}
                  className="px-2.5 py-1 bg-canvas hover:bg-surface text-sm text-ink hover:text-brand rounded-md border border-subtle transition-colors"
                >
                  💬 {phrase}
                </button>
              ))}
            </div>
          )}

          {/* DTMF Keypad View (if opened) */}
          {showKeypad && (
            <div className="mt-3 p-3 bg-canvas border border-subtle rounded-md w-full max-w-xs animate-in zoom-in-95">
              <div className="flex items-center justify-between pb-2 border-b border-subtle mb-2">
                <span className="text-sm font-mono tabular-nums text-late-text">
                  {typedDigits || 'Press dialpad keys'}
                </span>
                <button
                  onClick={() => setShowKeypad(false)}
                  className="text-sm text-secondary hover:text-brand"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
                  <button
                    key={k}
                    onClick={() => handleKeypadPress(k)}
                    className="py-2 rounded-md bg-canvas hover:bg-surface border border-subtle text-sm font-mono tabular-nums font-bold text-ink active:bg-brand active:text-brand-text transition-colors"
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Call Action Controls (Bottom Bar) */}
        <div className="w-full pt-4 border-t border-subtle flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-4 sm:gap-6 w-full">
            {/* Mute Button */}
            <button
              onClick={toggleCallMute}
              disabled={activeCall.status !== 'connected'}
              className={`flex flex-col items-center gap-1 p-3 rounded-md transition-colors ${
                activeCall.isMuted
                  ? 'bg-absent-bg text-absent-text border border-absent'
                  : 'bg-canvas text-ink hover:bg-surface'
              } ${activeCall.status !== 'connected' ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              {activeCall.isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              <span className="text-sm font-medium">{activeCall.isMuted ? 'Unmute' : 'Mute'}</span>
            </button>

            {/* Speaker Button */}
            <button
              onClick={toggleCallSpeaker}
              disabled={activeCall.status !== 'connected'}
              className={`flex flex-col items-center gap-1 p-3 rounded-md transition-colors ${
                activeCall.isSpeakerOn
                  ? 'bg-present-bg text-present-text border border-present'
                  : 'bg-canvas text-ink hover:bg-surface'
              } ${activeCall.status !== 'connected' ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              {activeCall.isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              <span className="text-sm font-medium">Speaker</span>
            </button>

            {/* Keypad Toggle Button */}
            <button
              onClick={() => setShowKeypad(!showKeypad)}
              disabled={activeCall.status !== 'connected'}
              className={`flex flex-col items-center gap-1 p-3 rounded-md bg-canvas text-ink hover:bg-surface transition-colors ${
                showKeypad ? 'border border-late text-late-text' : ''
              } ${activeCall.status !== 'connected' ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              <Grid className="w-5 h-5" />
              <span className="text-sm font-medium">Keypad</span>
            </button>

            {/* End Call Button */}
            <button
              onClick={endCall}
              className="flex flex-col items-center gap-1 p-3 rounded-md bg-absent hover:bg-absent text-ink shadow-none  active:scale-95 transition-all"
            >
              <PhoneOff className="w-5 h-5" />
              <span className="text-sm font-bold">End Call</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-sm text-secondary font-medium">
            <ShieldCheck className="w-4 h-4 text-present-text" />
            <span>Encrypted In-App Audio &middot; High Definition &middot; Direct Link</span>
          </div>
        </div>
      </div>
    </div>
  );
};
