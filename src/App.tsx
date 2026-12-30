import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bike, CircleUserRound, Gauge, Home as HomeIcon, LayoutDashboard } from 'lucide-react';
import Map from './components/Map';
import type { Ctx } from './components/TripCard';
import { Badge, Btn, Section } from './components/ui';
import { api, emptyBootstrap, type Bootstrap } from './lib/api';
import { newDraft, type Draft } from './lib/draft';
import { FALLBACK_FARES, FALLBACK_LANDMARKS, statusLabel, validateDraft } from './lib/logic.mjs';
import Admin from './views/Admin';
import Auth, { Account } from './views/Auth';
import Driver from './views/Driver';
import Home from './views/Home';
import Passenger from './views/Passenger';

type View = 'home' | 'ride' | 'drive' | 'control' | 'account';
const VIEWS: View[] = ['home', 'ride', 'drive', 'control', 'account'];

// FideTV family of apps — keep in sync with https://fidetv.online/apps
const OUR_APPS: { name: string; href: string; current?: boolean }[] = [
  { name: 'FideTV', href: 'https://fidetv.online' },
  { name: 'Attendix', href: 'https://attendixv2.fidetv.online' },
  { name: 'UKADA', href: 'https://ukada.fidetv.online', current: true },
  { name: 'SpicyCircle', href: 'https://spicycircle.fidetv.online' },
  { name: 'WhatsApp Manager', href: 'https://whatsapp.fidetv.online' },
  { name: 'Style Hub', href: 'https://fashionstore.fidetv.online' },
  { name: 'Portfolio', href: 'https://fidelissibe.fidetv.online' },
];

export default function App() {
  const [boot, setBoot] = useState<Bootstrap>(emptyBootstrap);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [view, setView] = useState<View>(() => {
    const h = location.hash.replace('#', '') as View;
    return VIEWS.includes(h) ? h : 'home';
  });
  const [draft, setDraft] = useState<Draft>(() => newDraft(FALLBACK_LANDMARKS[0], FALLBACK_LANDMARKS[1]));
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimer = useRef<any>(null);
  const shareToken = new URLSearchParams(location.search).get('share');

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 6000);
  }, []);
  const go = useCallback((v: string) => {
    setView(v as View); location.hash = v; window.scrollTo({ top: 0 });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api<Bootstrap>('/bootstrap');
      setBoot({ ...emptyBootstrap, ...data });
      setLoadError('');
    } catch (e: any) {
      setLoadError(e.message || 'Could not reach UKADA. Check your connection.');
      setBoot((b) => ({ ...b, landmarks: b.landmarks.length ? b.landmarks : FALLBACK_LANDMARKS, fareRules: b.fareRules.length ? b.fareRules : FALLBACK_FARES }));
    } finally { setLoaded(true); }
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 7000); return () => clearInterval(t); }, [refresh]);
  useEffect(() => {
    const onHash = () => { const h = location.hash.replace('#', '') as View; if (VIEWS.includes(h)) setView(h); };
    addEventListener('hashchange', onHash); return () => removeEventListener('hashchange', onHash);
  }, []);

  const act = useCallback(async (path: string, body: unknown, okMsg?: string) => {
    try {
      const data: any = await api(path, body);
      if (data.bootstrap) setBoot({ ...emptyBootstrap, ...data.bootstrap }); else refresh();
      if (okMsg) toast(okMsg);
      return data;
    } catch (e: any) { toast(e.message); throw e; }
  }, [refresh, toast]);

  const ctx: Ctx = useMemo(() => ({ boot, act, toast, go }), [boot, act, toast, go]);
  const user = boot.user;
  const isAdmin = user && ['admin', 'super_admin'].includes(user.role);

  const book = useCallback(async () => {
    const error = validateDraft(draft);
    if (error) return toast(error);
    if (!user) { toast('Sign in or create a free account to finish booking. Your places are kept.'); go('account'); return; }
    if (user.role === 'driver') { toast('Driver accounts cannot book rides. Sign in as a passenger.'); return; }
    setBusy(true);
    try {
      const data = await act('/trips', {
        vehicleType: draft.vehicleType, tripType: draft.tripType, fareMode: draft.fareMode,
        proposedFare: draft.fareMode === 'propose' ? draft.proposedFare : undefined,
        pickupName: draft.pickup.name, pickupLat: draft.pickup.lat, pickupLng: draft.pickup.lng,
        destinationName: draft.destination.name, destinationLat: draft.destination.lat, destinationLng: draft.destination.lng,
        stops: draft.stops, scheduledAt: draft.scheduledAt ? new Date(draft.scheduledAt).toISOString() : undefined,
        femaleDriverPreferred: draft.femaleDriverPreferred, luggage: draft.luggage, extraPassengers: draft.extraPassengers,
        recipientName: draft.recipientName, recipientPhone: draft.recipientPhone, parcelSize: draft.parcelSize,
        parcelDescription: draft.parcelDescription, callbackPhone: draft.callbackPhone || user.phone,
        passengerName: draft.passengerName, passengerPhone: draft.passengerPhone, bookingChannel: draft.bookingChannel,
      });
      toast(data.notice || (draft.scheduledAt ? 'Ride scheduled. It opens for drivers at the time.' : 'Request sent. Watch for your driver here.'));
      go(isAdmin ? 'control' : 'ride');
    } catch { /* toast already shown */ } finally { setBusy(false); }
  }, [draft, user, act, toast, go, isAdmin]);

  if (shareToken) return <SharePage token={shareToken} />;

  const nav: { id: View; label: string; icon: any; show: boolean }[] = [
    { id: 'home', label: 'Home', icon: HomeIcon, show: true },
    { id: 'ride', label: 'Ride', icon: Bike, show: !user || user.role === 'passenger' },
    { id: 'drive', label: 'Drive', icon: Gauge, show: !user || user.role === 'driver' },
    { id: 'control', label: 'Control', icon: LayoutDashboard, show: !!isAdmin },
    { id: 'account', label: user ? user.name.split(' ')[0] : 'Sign in', icon: CircleUserRound, show: true },
  ];

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="logo" onClick={() => go('home')} aria-label="UKADA home">
          <span className="logo-mark">U</span><span>UKADA<strong> RIDE</strong></span>
        </button>
        <nav className="topnav" aria-label="Main">
          {nav.filter((n) => n.show).map((n) => (
            <button key={n.id} type="button" aria-current={view === n.id} className={view === n.id ? 'on' : ''} onClick={() => go(n.id)}>{n.label}</button>
          ))}
          <a className="topnav-apps" href="https://fidetv.online/apps">Our Apps</a>
        </nav>
        <Btn onClick={() => go(user?.role === 'driver' ? 'drive' : isAdmin ? 'control' : 'ride')}>
          {user?.role === 'driver' ? 'Driver app' : isAdmin ? 'Control' : 'Book a ride'}
        </Btn>
      </header>

      {loadError && <div className="banner" role="alert">{loadError} <button type="button" className="link-btn" onClick={refresh}>Retry</button></div>}
      {!loaded && <div className="banner">Loading UKADA…</div>}

      <main className="main">
        {view === 'home' && <Home ctx={ctx} draft={draft} setDraft={setDraft} book={book} busy={busy} />}
        {view === 'ride' && (user?.role === 'passenger'
          ? <Passenger ctx={ctx} draft={draft} setDraft={setDraft} book={book} busy={busy} />
          : <Gate ctx={ctx} title="Passenger app" body="Sign in as a passenger to book, see driver offers, PIN and trip history." setBoot={setBoot} />)}
        {view === 'drive' && (user?.role === 'driver'
          ? <Driver ctx={ctx} />
          : <Gate ctx={ctx} title="Driver app" body="Apply as a driver, get approved by Control, then go online and accept trips here." setBoot={setBoot} />)}
        {view === 'control' && (isAdmin
          ? <Admin ctx={ctx} draft={draft} setDraft={setDraft} book={book} busy={busy} />
          : <Gate ctx={ctx} title="UKADA Control" body="Dispatch is for UKADA admin and Super Admin accounts only." setBoot={setBoot} />)}
        {view === 'account' && (user ? <Account ctx={ctx} refresh={refresh} /> : <Auth ctx={ctx} setBoot={setBoot} />)}
      </main>

      <footer className="footer">
        <strong>UKADA RIDE</strong> · Okada &amp; keke in Ukana, Essien Udim and Ikot Ekpene, Akwa Ibom.
        <span> Fares from ₦250. Pay cash or transfer. In an emergency call 112.</span>
        <nav>
          <button type="button" className="link-btn" onClick={() => go('ride')}>Book</button>
          <button type="button" className="link-btn" onClick={() => go('drive')}>Drive</button>
          <button type="button" className="link-btn" onClick={() => go('account')}>Account</button>
          <a className="link-btn" href="https://fidetv.online/apps">Our Apps</a>
        </nav>
        <nav className="our-apps" aria-label="Our Apps">
          <span className="our-apps-label">More from FideTV:</span>
          {OUR_APPS.map((a) => (
            <a key={a.href} href={a.href} aria-current={a.current ? 'page' : undefined} className={a.current ? 'on' : undefined}>{a.name}</a>
          ))}
        </nav>
      </footer>

      <nav className="bottomnav" aria-label="Mobile">
        {nav.filter((n) => n.show).map((n) => (
          <button key={n.id} type="button" aria-current={view === n.id} className={view === n.id ? 'on' : ''} onClick={() => go(n.id)}>
            <n.icon size={22} /><span>{n.label}</span>
          </button>
        ))}
      </nav>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
  );
}

function Gate({ ctx, title, body, setBoot }: { ctx: Ctx; title: string; body: string; setBoot: (b: Bootstrap) => void }) {
  return (
    <div className="narrow stack">
      <Section title={title}><p>{body}</p></Section>
      <Auth ctx={ctx} setBoot={setBoot} />
    </div>
  );
}

function SharePage({ token }: { token: string }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const load = () => api(`/share/${encodeURIComponent(token)}`).then(setData).catch((e) => setError(e.message));
    load(); const t = setInterval(load, 7000); return () => clearInterval(t);
  }, [token]);
  const t = data?.trip;
  return (
    <div className="app"><main className="main narrow">
      <h1>UKADA live trip</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!t && !error && <p>Loading trip…</p>}
      {t && (
        <Section title={`${t.pickupName} → ${t.destinationName}`}>
          <p><Badge status={t.status} /> {statusLabel(t.status)}{t.etaMins ? ` · driver about ${t.etaMins} mins from pickup` : ''}</p>
          {t.driver ? <p>Driver: <strong>{t.driver.fullName}</strong> {t.driver.driverCode} · Plate <strong>{t.driver.vehicleReg}</strong> · {t.driver.vehicleModel} {t.driver.vehicleColor}</p>
            : <p>No driver assigned yet.</p>}
          <Map height={340} points={[
            ...(t.driver?.currentLat != null ? [{ name: t.driver.fullName, lat: t.driver.currentLat, lng: t.driver.currentLng, kind: 'driver' as const }] : []),
          ]} />
          <p className="muted">This page updates itself. In an emergency call 112.</p>
          <a className="btn btn-primary" href="/">Book your own UKADA ride</a>
        </Section>
      )}
    </main></div>
  );
}
