import React, { useState } from 'react';
import { useUkada } from '../../context/UkadaContext';
import { DriverMode, VehicleType } from '../../types';
import { UkadaLogo } from '../common/UkadaLogo';
import {
  CheckCircle2,
  X,
  Smartphone,
  Phone,
  Bike,
  ShieldCheck,
  Mail,
  MessageSquare,
  Building,
  Camera,
  ArrowRight,
  ExternalLink,
  Clock,
  Sparkles,
} from 'lucide-react';

interface DriverOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DriverOnboardingModal: React.FC<DriverOnboardingModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { submitDriverApplication, setActiveView } = useUkada();

  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('+234 ');
  const [nin, setNin] = useState<string>('');
  const [driverMode, setDriverMode] = useState<DriverMode>('app');
  const [vehicleType, setVehicleType] = useState<VehicleType>('okada');
  const [vehicleReg, setVehicleReg] = useState<string>('AKW-');
  const [vehicleModel, setVehicleModel] = useState<string>('Bajaj Boxer 150cc');
  const [vehicleColor, setVehicleColor] = useState<string>('Black / Red');
  const [serviceZone, setServiceZone] = useState<string>('Ukana Central Zone');
  const [guarantorName, setGuarantorName] = useState<string>('');
  const [guarantorPhone, setGuarantorPhone] = useState<string>('+234 ');

  // Facial Liveness Selfie simulation state
  const [isCapturingLiveness, setIsCapturingLiveness] = useState<boolean>(false);
  const [livenessCaptured, setLivenessCaptured] = useState<boolean>(false);

  // Submission & notification simulation state
  const [submittedApp, setSubmittedApp] = useState<{
    id: string;
    fullName: string;
    email: string;
    phone: string;
    nin: string;
    vehicleType: VehicleType;
    driverMode: DriverMode;
    vehicleReg: string;
    vehicleModel: string;
    serviceZone: string;
    timestamp: string;
  } | null>(null);

  const [activeNotificationTab, setActiveNotificationTab] = useState<'sms' | 'applicant_email' | 'company_email'>('sms');

  if (!isOpen) return null;

  const handleCaptureLiveness = () => {
    setIsCapturingLiveness(true);
    setTimeout(() => {
      setIsCapturingLiveness(false);
      setLivenessCaptured(true);
    }, 1200);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !phone.trim() || !nin.trim()) return;

    const appId = `UKD-APP-${Math.floor(1000 + Math.random() * 9000)}`;

    submitDriverApplication({
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      nin: nin.trim(),
      vehicleType,
      driverMode,
      vehicleReg: vehicleReg.trim() || 'AKW-PENDING',
      vehicleModel: vehicleModel.trim(),
      serviceZone,
      livenessVerified: livenessCaptured,
    });

    setSubmittedApp({
      id: appId,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      nin: nin.trim(),
      vehicleType,
      driverMode,
      vehicleReg: vehicleReg.trim() || 'AKW-PENDING',
      vehicleModel: vehicleModel.trim(),
      serviceZone,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
  };

  const handleGoToAdminVerification = () => {
    onClose();
    setActiveView('admin');
  };

  const handleResetAndClose = () => {
    setSubmittedApp(null);
    setFullName('');
    setEmail('');
    setPhone('+234 ');
    setNin('');
    setLivenessCaptured(false);
    onClose();
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-canvas border border-subtle rounded-md max-w-2xl w-full p-6 shadow-none flex flex-col gap-5 relative max-h-[92vh] overflow-y-auto my-auto">
        <button
          onClick={handleResetAndClose}
          className="absolute top-5 right-5 text-secondary hover:text-brand p-1 rounded-md"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="border-b border-subtle pb-3 flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <UkadaLogo size="sm" subtitle="DRIVER RECRUITMENT &amp; ONBOARDING" />
          </div>
          <p className="text-sm text-secondary">
            {submittedApp
              ? 'Application submitted! Review instant multi-channel notification transmissions below.'
              : 'Official driver onboarding portal for Ukana, Ikot Ekpene, and Essien Udim commercial transit.'}
          </p>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* SUBMITTED SUCCESS VIEW WITH 3 INTERACTIVE NOTIFICATIONS       */}
        {/* ------------------------------------------------------------- */}
        {submittedApp ? (
          <div className="flex flex-col gap-5 py-2">
            {/* Top Success Banner */}
            <div className="p-4 rounded-md bg-present-bg border border-present flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-present-bg border border-present flex items-center justify-center text-present-text shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">Application Received Successfully!</h4>
                  <p className="text-sm text-ink">
                    Application ID: <span className="font-mono tabular-nums text-present-text font-bold">{submittedApp.id}</span> &middot; Status:{' '}
                    <span className="text-late-text font-semibold">Pending Admin Review</span>
                  </p>
                </div>
              </div>

              <span className="text-sm font-mono tabular-nums px-2.5 py-1 rounded-md bg-present-bg text-present-text border border-present shrink-0 font-bold">
                SMS &amp; Email Dispatched
              </span>
            </div>

            {/* Notification Tabs Selector */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-ink">
                  Multi-Channel Notification Deliveries (Instant Simulation):
                </span>
                <span className="text-sm text-secondary">Live preview of automated alerts</span>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-canvas p-1.5 rounded-md border border-subtle text-sm">
                <button
                  type="button"
                  onClick={() => setActiveNotificationTab('sms')}
                  className={`py-2 px-2 rounded-md font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activeNotificationTab === 'sms'
                      ? 'bg-brand text-brand-text shadow'
                      : 'text-secondary hover:text-brand'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span className="truncate">1. Driver SMS</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNotificationTab('applicant_email')}
                  className={`py-2 px-2 rounded-md font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activeNotificationTab === 'applicant_email'
                      ? 'bg-brand text-brand-text shadow'
                      : 'text-secondary hover:text-brand'
                  }`}
                >
                  <Mail className="w-4 h-4" />
                  <span className="truncate">2. Applicant Email</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveNotificationTab('company_email')}
                  className={`py-2 px-2 rounded-md font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activeNotificationTab === 'company_email'
                      ? 'bg-brand text-brand-text shadow'
                      : 'text-secondary hover:text-brand'
                  }`}
                >
                  <Building className="w-4 h-4" />
                  <span className="truncate">3. Company Alert</span>
                </button>
              </div>
            </div>

            {/* TAB 1: DRIVER SMS MESSAGE VIEW */}
            {activeNotificationTab === 'sms' && (
              <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-subtle pb-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-present " />
                    <span className="font-bold text-ink">SMS Notification (Delivered)</span>
                  </div>
                  <span className="text-secondary font-mono tabular-nums text-sm">
                    To: {submittedApp.phone} &middot; {submittedApp.timestamp}
                  </span>
                </div>

                {/* SMS Bubble */}
                <div className="max-w-md bg-late-bg border border-late rounded-md p-4 text-sm text-ink leading-relaxed shadow-sm">
                  <div className="flex items-center gap-1.5 font-bold text-late-text mb-1">
                    <span>UKADA-FLEET ALERT</span>
                  </div>
                  <p>
                    Hello <strong>{submittedApp.fullName}</strong>, your driver onboarding application (Ref:{' '}
                    <span className="font-mono tabular-nums text-late-text font-bold">{submittedApp.id}</span>) has been received
                    successfully. Our verification team is validating your NIN ({submittedApp.nin}) and vehicle
                    credentials. An onboarding officer will contact you within 24 hours. Welcome to UKADA!
                  </p>
                </div>
                <p className="text-sm text-secondary italic">
                  * Applicant received this direct SMS notification on their mobile phone immediately upon form submission.
                </p>
              </div>
            )}

            {/* TAB 2: APPLICANT CONFIRMATION EMAIL VIEW */}
            {activeNotificationTab === 'applicant_email' && (
              <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-subtle pb-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-brand" />
                    <span className="font-bold text-ink">Welcome Email (Sent to Applicant)</span>
                  </div>
                  <span className="text-secondary font-mono tabular-nums text-sm">To: {submittedApp.email}</span>
                </div>

                <div className="bg-canvas border border-subtle rounded-md p-4 text-sm flex flex-col gap-3 text-ink">
                  <div className="border-b border-subtle pb-2 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-ink text-sm">
                        Welcome to UKADA Fleet Family – Application Received
                      </p>
                      <p className="text-sm text-secondary mt-0.5">
                        From: UKADA Fleet Operations &lt;careers@ukada-ride.ng&gt;
                      </p>
                    </div>
                    <span className="text-sm font-mono tabular-nums text-secondary">{submittedApp.timestamp}</span>
                  </div>

                  <p>Dear {submittedApp.fullName},</p>
                  <p>
                    Thank you for applying to drive with UKADA. We have received your onboarding registration for{' '}
                    <strong className="text-late-text ">{submittedApp.vehicleType}</strong> (
                    {submittedApp.vehicleModel}).
                  </p>

                  <div className="p-3 bg-canvas rounded-md border border-subtle font-mono tabular-nums text-sm space-y-1">
                    <p>&bull; Application Ref: {submittedApp.id}</p>
                    <p>&bull; Submitted NIN: {submittedApp.nin}</p>
                    <p>&bull; Vehicle Plate: {submittedApp.vehicleReg}</p>
                    <p>&bull; Operating Mode: {submittedApp.driverMode === 'app' ? 'Smartphone (App)' : 'Basic Phone'}</p>
                    <p>&bull; Driver share and platform fee are confirmed at onboarding</p>
                  </div>

                  <p>
                    Our administrative team is cross-checking your credentials against the NIMC verification database.
                    Once approved, your driver profile will go live on the fleet map and you will receive your official
                    safety decal package.
                  </p>
                  <p className="text-secondary">Warm regards,<br />UKADA Fleet Management Team, Akwa Ibom</p>
                </div>
              </div>
            )}

            {/* TAB 3: COMPANY INTERNAL ALERT EMAIL VIEW */}
            {activeNotificationTab === 'company_email' && (
              <div className="p-4 rounded-md bg-canvas border border-subtle flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-subtle pb-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-brand " />
                    <span className="font-bold text-ink">Operations Alert (Sent to UKADA Company)</span>
                  </div>
                  <span className="text-secondary font-mono tabular-nums text-sm">
                    To: operations@ukada-ride.ng, superadmin@ukada-ride.ng
                  </span>
                </div>

                <div className="bg-canvas border border-subtle rounded-md p-4 text-sm flex flex-col gap-3 text-ink">
                  <div className="border-b border-subtle pb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-brand-soft text-brand font-mono tabular-nums font-bold text-sm">
                        ACTION REQUIRED
                      </span>
                      <p className="font-bold text-ink text-sm">
                        New Driver Registration: {submittedApp.fullName} ({submittedApp.vehicleType.toUpperCase()})
                      </p>
                    </div>
                  </div>

                  <p>
                    A new driver application has been filed on the UKADA platform. Details are summarized below:
                  </p>

                  <div className="grid grid-cols-2 gap-2 p-3 bg-canvas rounded-md border border-subtle text-sm">
                    <div><span className="text-secondary">Applicant:</span> {submittedApp.fullName}</div>
                    <div><span className="text-secondary">Phone:</span> {submittedApp.phone}</div>
                    <div><span className="text-secondary">Email:</span> {submittedApp.email}</div>
                    <div><span className="text-secondary">NIN:</span> <span className="font-mono tabular-nums text-late-text">{submittedApp.nin}</span></div>
                    <div><span className="text-secondary">Vehicle:</span> {submittedApp.vehicleModel} ({submittedApp.vehicleReg})</div>
                    <div><span className="text-secondary">Corridor:</span> {submittedApp.serviceZone}</div>
                  </div>

                  <p className="text-late-text font-semibold">
                    &rarr; The application is now pending under the Admin Dashboard &gt; "Driver Verification" tab for
                    document review, NIMC check, and final approval/rejection.
                  </p>
                </div>
              </div>
            )}

            {/* Bottom Admin & Navigation Actions */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-subtle">
              <button
                type="button"
                onClick={handleGoToAdminVerification}
                className="w-full sm:w-auto px-5 py-3 bg-brand hover:bg-brand text-ink font-bold text-sm rounded-md shadow-none transition-all flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Go to Admin Dashboard to Verify Driver</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full sm:w-auto px-4 py-3 bg-surface hover:bg-surface text-ink text-sm font-semibold rounded-md"
              >
                Close &amp; Return
              </button>
            </div>
          </div>
        ) : (
          /* ------------------------------------------------------------- */
          /* INITIAL APPLICATION FORM VIEW                                 */
          /* ------------------------------------------------------------- */
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-sm">
            {/* Personal Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-ink font-semibold">Full Legal Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Edidiong Bassey Akpan"
                  className="bg-canvas border border-subtle rounded-md p-3 text-ink focus:outline-none focus:border-late"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-ink font-semibold">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. edidiong.bassey@gmail.com"
                  className="bg-canvas border border-subtle rounded-md p-3 text-ink focus:outline-none focus:border-late"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-ink font-semibold">Phone Number (Nigeria) *</label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 802 345 6789"
                  className="bg-canvas border border-subtle rounded-md p-3 text-ink font-mono tabular-nums focus:outline-none focus:border-late"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-ink font-semibold">National Identity Number (NIN) *</label>
                <input
                  type="text"
                  required
                  maxLength={11}
                  value={nin}
                  onChange={(e) => setNin(e.target.value.replace(/\D/g, ''))}
                  placeholder="11-digit NIN (e.g. 48291048291)"
                  className="bg-canvas border border-subtle rounded-md p-3 text-ink font-mono tabular-nums focus:outline-none focus:border-late"
                />
                <span className="text-sm text-secondary">
                  {nin.length}/11 digits entered &middot; Verified via secure NIMC link
                </span>
              </div>
            </div>

            {/* Operating Mode Selector */}
            <div className="flex flex-col gap-1.5 pt-1">
              <label className="text-ink font-semibold">Driver Operating Mode</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div
                  onClick={() => setDriverMode('app')}
                  className={`p-3 rounded-md border cursor-pointer flex items-center gap-2.5 transition-all ${
                    driverMode === 'app'
                      ? 'bg-late-bg border-late text-ink ring-1 ring-late'
                      : 'bg-canvas border-subtle text-secondary hover:border-subtle'
                  }`}
                >
                  <Smartphone className="w-4 h-4 text-late-text shrink-0" />
                  <div>
                    <p className="font-bold text-sm">Smartphone (App Driver)</p>
                    <p className="text-sm text-secondary">Live GPS telemetry &amp; in-app voice</p>
                  </div>
                </div>

                <div
                  onClick={() => setDriverMode('phone_only')}
                  className={`p-3 rounded-md border cursor-pointer flex items-center gap-2.5 transition-all ${
                    driverMode === 'phone_only'
                      ? 'bg-brand-soft border-brand text-ink ring-1 ring-brand'
                      : 'bg-canvas border-subtle text-secondary hover:border-subtle'
                  }`}
                >
                  <Phone className="w-4 h-4 text-brand shrink-0" />
                  <div>
                    <p className="font-bold text-sm">Basic Feature Phone</p>
                    <p className="text-sm text-secondary">Assisted voice call dispatch desk</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Vehicle Category & Registration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-ink font-semibold">Vehicle Category</label>
                <select
                  value={vehicleType}
                  onChange={(e: any) => {
                    const vt = e.target.value as VehicleType;
                    setVehicleType(vt);
                    setVehicleModel(vt === 'okada' ? 'Bajaj Boxer 150cc' : 'TVS King Deluxe 200cc');
                  }}
                  className="bg-canvas border border-subtle rounded-md p-3 text-ink focus:outline-none focus:border-late"
                >
                  <option value="okada">Okada (Motorcycle 150cc)</option>
                  <option value="keke">Keke (Commercial Tricycle 200cc)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-ink font-semibold">Vehicle Plate / Registration Number</label>
                <input
                  type="text"
                  required
                  value={vehicleReg}
                  onChange={(e) => setVehicleReg(e.target.value.toUpperCase())}
                  placeholder="e.g. AKW-782-UK"
                  className="bg-canvas border border-subtle rounded-md p-3 text-ink font-mono tabular-nums focus:outline-none focus:border-late"
                />
              </div>
            </div>

            {/* Make / Model & Corridor */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-ink font-semibold">Vehicle Make &amp; Model</label>
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  className="bg-canvas border border-subtle rounded-md p-3 text-ink"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-ink font-semibold">Primary Service Corridor</label>
                <select
                  value={serviceZone}
                  onChange={(e) => setServiceZone(e.target.value)}
                  className="bg-canvas border border-subtle rounded-md p-3 text-ink"
                >
                  <option value="Ukana Central Zone">Ukana Central (Poly Campus &amp; Market)</option>
                  <option value="Ikot Ekpene Urban Zone">Ikot Ekpene Urban (Plaza &amp; Motor Park)</option>
                  <option value="Essien Udim Corridor">Essien Udim (LGA Secretariat &amp; Obo Annang)</option>
                </select>
              </div>
            </div>

            {/* Biometric Liveness Selfie Simulation */}
            <div className="p-3 bg-canvas rounded-md border border-subtle flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-late-text" />
                  <span className="font-semibold text-ink">Facial Liveness &amp; Selfie Check</span>
                </div>
                {livenessCaptured && (
                  <span className="text-sm font-bold text-present-text flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Biometrics Captured
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-sm text-secondary">
                  Required for passenger safety and instant verification in the Admin Dashboard.
                </p>
                <button
                  type="button"
                  onClick={handleCaptureLiveness}
                  disabled={isCapturingLiveness}
                  className={`px-3 py-1.5 rounded-md text-sm font-semibold shrink-0 transition-colors ${
                    livenessCaptured
                      ? 'bg-present-bg text-present-text border border-present'
                      : 'bg-surface hover:bg-surface text-ink border border-subtle'
                  }`}
                >
                  {isCapturingLiveness
                    ? 'Scanning...'
                    : livenessCaptured
                    ? 'Retake Selfie'
                    : 'Capture Selfie'}
                </button>
              </div>
            </div>

            {/* Commission Policy Reminder */}
            <div className="p-3 bg-surface/70 rounded-md border border-subtle text-sm text-secondary flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-present-text shrink-0" />
              <span>
                By submitting, you agree to UKADA's 90% Driver Share policy. Automated SMS and Email confirmation will
                be dispatched immediately.
              </span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="mt-1 w-full py-3.5 bg-brand hover:bg-brand text-brand-text font-extrabold text-sm rounded-md shadow-none  transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Submit Driver Application</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
