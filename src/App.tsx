import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Map from './components/Map';
import { FALLBACK_FARES, FALLBACK_LANDMARKS, estimateFare, haversineKm, naira, statusLabel, type Place } from './lib/logic.mjs';

type Vehicle = 'okada' | 'keke';
interface User { id: string; name: string; email: string; phone: string; role: string }
interface Driver { id: string; userId?: string; fullName: string; phone: string; driverCode: string; vehicleType: Vehicle; vehicleReg: string; vehicleColor: string; vehicleModel: string; status: string; availability: string; rating: number; totalTrips: number; currentLat: number; currentLng: number; maxRadiusKm?: number; minFare?: number; licenceExpiry?: string; vehiclePapersExpiry?: string }
interface Trip { id: string; passengerName: string; passengerPhone: string; vehicleType: Vehicle; pickupName: string; pickupLat: number; pickupLng: number; destinationName: string; destinationLat: number; destinationLng: number; distanceKm: number; durationMins: number; fare: number; status: string; driver: Driver | null; ridePin: string; shareToken: string; paymentMethod: string; paymentStatus: string; note?: string; sosAt?: string | null; passengerRating: number | null; declinedDriverIds: string[]; createdAt: string; fareMode?: string; tripType?: string; scheduledAt?: string | null; recipientPin?: string }
interface Boot { settings?: any; savedPlaces?: any[]; trustedContacts?: any[]; notifications?: any[]; tickets?: any[]; offers?: any[]; analytics?: any; promos?: any[]; user: User | null; landmarks: Place[]; fareRules: any[]; onlineDrivers: Driver[]; drivers: Driver[]; myDriver: Driver | null; trips: Trip[]; earnings: number; alerts?: any[] }

const EMPTY: Boot = { user: null, landmarks: FALLBACK_LANDMARKS, fareRules: FALLBACK_FARES, onlineDrivers: [], drivers: [], myDriver: null, trips: [], earnings: 0 };
const ACTIVE = ['searching', 'accepted', 'arrived', 'in_progress'];

async function api(path: string, body?: unknown): Promise<any> {
  const res = await fetch(`/api${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

export default function App() {
  const [boot, setBoot] = useState<Boot>(EMPTY);
  const [pickupId, setPickupId] = useState('poly-gate');
  const [destId, setDestId] = useState('ukana-market');
  const [vehicle, setVehicle] = useState<Vehicle>('okada');
  const [pay, setPay] = useState<'cash' | 'transfer'>('cash');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [pinInput, setPinInput] = useState('');
  const [chat, setChat] = useState<any[]>([]);
  const [chatText, setChatText] = useState('');
  const shareTrip = new URLSearchParams(location.search).get('share');
  const [shared, setShared] = useState<Trip | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [customPickup, setCustomPickup] = useState<Place | null>(null);
  const [note, setNote] = useState('');
  const [opts, setOpts] = useState<any>({ tripType: 'ride', fareMode: 'fixed', stopId: '', luggage: false, extraPassengers: 0, scheduledAt: '', promoCode: '', proposedFare: '', recipientName: '', recipientPhone: '', parcelDescription: '', riderName: '', riderPhone: '' });
  const [searchQ, setSearchQ] = useState(''); const [searchResults, setSearchResults] = useState<Place[]>([]);
  const [offerAmount, setOfferAmount] = useState('');
  const [recipientPin, setRecipientPin] = useState('');

  const refresh = useCallback(async () => {
    try { const b = await api('/bootstrap'); setBoot({ ...EMPTY, ...b, landmarks: b.landmarks?.length ? b.landmarks : FALLBACK_LANDMARKS, fareRules: b.fareRules?.length ? b.fareRules : FALLBACK_FARES }); }
    catch { /* keep fallback landmarks so booking form still renders */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const active = boot.trips.some(t => ACTIVE.includes(t.status));
    const id = setInterval(refresh, active ? 4000 : 20000);
    return () => clearInterval(id);
  }, [boot.trips, refresh]);
  useEffect(() => {
    if (!shareTrip) return;
    const load = () => api(`/share/${shareTrip}`).then(d => setShared(d.trip)).catch(e => setError(e.message));
    load(); const id = setInterval(load, 5000); return () => clearInterval(id);
  }, [shareTrip]);

  const landmarks = boot.landmarks;
  const pickup = pickupId === 'my-location' && customPickup ? customPickup : landmarks.find(l => l.id === pickupId) || landmarks[0];
  const destination = landmarks.find(l => l.id === destId) || landmarks[1] || landmarks[0];
  const km = pickup && destination ? Math.max(0.3, haversineKm(pickup.lat, pickup.lng, destination.lat, destination.lng) * 1.25) : 0;
  const surcharge = (opts.luggage ? 100 : 0) + (vehicle === 'keke' ? (opts.extraPassengers || 0) * 100 : 0) + (opts.stopId ? 50 : 0) + (opts.tripType === 'parcel' ? 100 : 0);
  const fareOf = (v: Vehicle) => estimateFare(boot.fareRules.find((f: any) => f.vehicleType === v), km, v === vehicle ? surcharge : 0);
  const onlineOf = (v: Vehicle) => boot.onlineDrivers.filter(d => d.vehicleType === v);
  const user = boot.user;
  const activeTrip = boot.trips.find(t => ACTIVE.includes(t.status));
  const lastTrip = boot.trips.find(t => t.status === 'completed' || t.status === 'no_driver_found');
  const requests = user?.role === 'driver' && boot.myDriver
    ? boot.trips.filter(t => t.status === 'searching' && !t.declinedDriverIds?.includes(boot.myDriver!.id)) : [];
  const myActive = user?.role === 'driver' ? boot.trips.find(t => ACTIVE.includes(t.status) && t.driver?.id === boot.myDriver?.id) : undefined;
  const shownTrip = user?.role === 'passenger' ? activeTrip : myActive;

  useEffect(() => {
    if (!shownTrip || !['accepted', 'arrived', 'in_progress'].includes(shownTrip.status)) { setChat([]); return; }
    api(`/trips/${shownTrip.id}/messages`).then(d => setChat(d.messages)).catch(() => {});
  }, [shownTrip?.id, shownTrip?.status, boot.trips]);

  useEffect(() => {
    if (user?.role !== 'driver' || !boot.myDriver || boot.myDriver.availability === 'offline' || !navigator.geolocation) return;
    let last = 0;
    const id = navigator.geolocation.watchPosition(pos => {
      if (Date.now() - last < 10000) return; last = Date.now();
      api('/driver/location', { lat: pos.coords.latitude, lng: pos.coords.longitude }).catch(() => {});
    }, () => {}, { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [user?.role, boot.myDriver?.id, boot.myDriver?.availability]);

  const act = async (fn: () => Promise<any>, okMsg?: string) => {
    setBusy(true); setError('');
    try { const d = await fn(); if (d?.bootstrap) setBoot({ ...EMPTY, ...d.bootstrap }); else await refresh(); setMsg(okMsg || d?.message || ''); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  const requestRide = () => {
    if (!user) { setShowAuth(true); setMsg('Sign in or create a free account to confirm your ride.'); return; }
    if (user.role !== 'passenger') { setError('Driver accounts cannot book rides. Sign in with a passenger account.'); return; }
    act(() => api('/trips', { pickup, destination, vehicleType: vehicle, paymentMethod: pay, note, ...opts, scheduledAt: opts.scheduledAt ? new Date(opts.scheduledAt).toISOString() : '', stops: opts.stopId ? [landmarks.find(l => l.id === opts.stopId)].filter(Boolean) : [] }), opts.scheduledAt ? 'Ride scheduled.' : 'Finding your driver.');
  };

  const submitAuth = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries(f.entries());
    act(async () => { const d = await api(authMode === 'login' ? '/auth/login' : '/auth/register', body); setShowAuth(false); return d; },
      authMode === 'login' ? 'Welcome back.' : 'Account created.');
  };

  const goOnline = (online: boolean) => {
    const send = (lat?: number, lng?: number) => act(() => api('/driver/online', { online, lat, lng }), online ? 'You are online. Requests will appear here.' : 'You are offline.');
    if (online && navigator.geolocation) navigator.geolocation.getCurrentPosition(p => send(p.coords.latitude, p.coords.longitude), () => send(), { timeout: 4000 });
    else send();
  };

  const points = useMemo(() => {
    const t = shownTrip;
    const pts: any[] = t
      ? [{ name: t.pickupName, lat: t.pickupLat, lng: t.pickupLng, kind: 'pickup' }, { name: t.destinationName, lat: t.destinationLat, lng: t.destinationLng, kind: 'destination' }]
      : pickup && destination ? [{ ...pickup, kind: 'pickup' }, { ...destination, kind: 'destination' }] : [];
    if (t?.driver) pts.push({ name: t.driver.fullName, lat: t.driver.currentLat, lng: t.driver.currentLng, kind: 'driver' });
    return pts;
  }, [shownTrip, pickup, destination]);

  return (
    <div className="page">
      <header className="top">
        <a className="brand" href="/">UKADA <span>RIDE</span></a>
        <nav>
          <a href="#book">Book</a><a href="#drive">Drive</a><a href="https://fidetv.online/apps">Our Apps</a>
          {user ? <><span className="who">{user.name} · {user.role}</span>
            <button className="btn small" onClick={() => act(() => api('/auth/logout', {}), 'Signed out.')}>Sign out</button></>
            : <button className="btn small primary" onClick={() => setShowAuth(!showAuth)}>Sign in</button>}
        </nav>
      </header>

      {boot.settings?.announcement && <p className="notice">{boot.settings.announcement}</p>}
      {msg && <p className="notice" role="status">{msg}</p>}
      {error && <p className="notice bad" role="alert">{error}</p>}

      {shared && (
        <section className="panel">
          <h2>Shared trip</h2>
          <p>{shared.pickupName} → {shared.destinationName}</p>
          <p>Status: <strong>{statusLabel(shared.status)}</strong>{shared.driver ? ` · Driver ${shared.driver.fullName}, ${shared.driver.vehicleReg}` : ''} · Fare {naira(shared.fare)}</p>
          {shared.driver && ['accepted', 'arrived', 'in_progress'].includes(shared.status) && <p className="muted">Driver location updates live on the map below.</p>}
        </section>
      )}

      {showAuth && !user && (
        <section className="panel narrow">
          <h2>{authMode === 'login' ? 'Sign in' : 'Create account'}</h2>
          <form ref={formRef} onSubmit={submitAuth} className="form">
            {authMode === 'register' && <>
              <label>Full name<input name="name" required autoComplete="name" /></label>
              <label>I am a
                <select name="role" defaultValue="passenger"><option value="passenger">Passenger</option><option value="driver">Driver (okada/keke)</option></select></label>
              <label>Email<input name="email" type="email" autoComplete="email" /></label>
              <label>Phone<input name="phone" type="tel" autoComplete="tel" placeholder="0803…" /></label>
              <label>Vehicle (drivers)
                <select name="vehicleType" defaultValue="okada"><option value="okada">Okada</option><option value="keke">Keke</option></select></label>
              <label>Plate number (drivers)<input name="vehicleReg" placeholder="AKW-123-XY" /></label>
              <label>Vehicle colour (drivers)<input name="vehicleColor" placeholder="Blue" /></label>
              <label>Vehicle model (drivers)<input name="vehicleModel" placeholder="Bajaj Boxer" /></label>
            </>}
            {authMode === 'login' && <label>Email or phone<input name="identifier" required autoComplete="username" /></label>}
            <label>Password<input name="password" type="password" required minLength={8} autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} /></label>
            <button className="btn primary big" disabled={busy}>{authMode === 'login' ? 'Sign in' : 'Create account'}</button>
          </form>
          <button className="link" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>
            {authMode === 'login' ? 'New here? Create a free account' : 'Already have an account? Sign in'}
          </button>
          {authMode === 'register' && <p className="muted">Drivers: UKADA Control approves your account before you can go online.</p>}
        </section>
      )}

      <main id="book" className="layout">
        <section className="panel booking">
          <h1>Book okada or keke in Ukana</h1>
          <p className="muted">Upfront fare. Verified local driver. Ride PIN before you move. Pay cash or transfer.</p>
          <label>Pickup
            <select value={pickupId} onChange={e => setPickupId(e.target.value)}>
              {customPickup && <option value="my-location">My current location</option>}
              {landmarks.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></label>
          <button type="button" className="link" onClick={() => {
            if (!navigator.geolocation) { setError('Location is not available on this phone. Choose a landmark.'); return; }
            navigator.geolocation.getCurrentPosition(pos => {
              setCustomPickup({ id: 'my-location', name: 'My current location', area: 'GPS', lat: pos.coords.latitude, lng: pos.coords.longitude, type: 'gps' } as Place);
              setPickupId('my-location'); setMsg('Pickup set to your current location.');
            }, () => setError('Location permission was not given. Choose a landmark instead.'), { enableHighAccuracy: true, timeout: 10000 });
          }}>Use my current location</button>
          <label>Where to?
            <select value={destId} onChange={e => setDestId(e.target.value)}>
              {landmarks.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></label>
          <div className="vehicles" role="radiogroup" aria-label="Vehicle">
            {(['okada', 'keke'] as Vehicle[]).map(v => (
              <button key={v} type="button" role="radio" aria-checked={vehicle === v}
                className={vehicle === v ? 'vehicle selected' : 'vehicle'} onClick={() => setVehicle(v)}>
                <strong>{v === 'okada' ? 'Okada' : 'Keke'}</strong>
                <span>{v === 'okada' ? '1 passenger' : 'Up to 3 passengers'}</span>
                <span className="fare">{naira(fareOf(v))}</span>
                <span className="muted">{onlineOf(v).length ? `${onlineOf(v).length} driver${onlineOf(v).length > 1 ? 's' : ''} online` : 'No driver online yet'}</span>
              </button>
            ))}
          </div>
          <p className="muted">{km.toFixed(1)} km · about {Math.max(3, Math.round(km / 22 * 60))} min · fare confirmed before you book</p>
          <details><summary><strong>More options</strong></summary>
            <label>Search another place<input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="School, market, street" /></label>
            <button type="button" className="btn small" onClick={async () => { const d = await api(`/places/search?q=${encodeURIComponent(searchQ)}`); setSearchResults(d.places || []); if (!d.places?.length) setMsg(d.message || 'No place found. Choose a landmark.'); }}>Search place</button>
            {searchResults.map((x: any) => <p key={x.id}><button type="button" className="link" onClick={() => { setCustomPickup(x); setPickupId('my-location'); }}>{x.name}</button></p>)}
            <label>Trip type<select value={opts.tripType} onChange={e => setOpts({ ...opts, tripType: e.target.value })}><option value="ride">Ride</option><option value="parcel">Parcel delivery</option></select></label>
            {opts.tripType === 'parcel' && <><label>Recipient name<input value={opts.recipientName} onChange={e => setOpts({ ...opts, recipientName: e.target.value })} /></label>
              <label>Recipient phone<input value={opts.recipientPhone} onChange={e => setOpts({ ...opts, recipientPhone: e.target.value })} /></label>
              <label>Parcel description<input value={opts.parcelDescription} onChange={e => setOpts({ ...opts, parcelDescription: e.target.value })} /></label></>}
            <label>Book for someone else, name<input value={opts.riderName} onChange={e => setOpts({ ...opts, riderName: e.target.value })} /></label>
            <label>Rider phone<input value={opts.riderPhone} onChange={e => setOpts({ ...opts, riderPhone: e.target.value })} /></label>
            <label>Schedule for later<input type="datetime-local" value={opts.scheduledAt} onChange={e => setOpts({ ...opts, scheduledAt: e.target.value })} /></label>
            <label>Add one stop<select value={opts.stopId} onChange={e => setOpts({ ...opts, stopId: e.target.value })}><option value="">No stop</option>{landmarks.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
            <label><input type="checkbox" checked={opts.luggage} onChange={e => setOpts({ ...opts, luggage: e.target.checked })} style={{ width: 'auto', display: 'inline' }} /> Luggage (+₦100)</label>
            {vehicle === 'keke' && <label>Extra passengers<select value={opts.extraPassengers} onChange={e => setOpts({ ...opts, extraPassengers: +e.target.value })}><option value={0}>None</option><option value={1}>1 extra (+₦100)</option><option value={2}>2 extra (+₦200)</option></select></label>}
            <label>Fare<select value={opts.fareMode} onChange={e => setOpts({ ...opts, fareMode: e.target.value })}><option value="fixed">Fixed fare</option><option value="negotiate">Propose my fare</option></select></label>
            {opts.fareMode === 'negotiate' && <label>Your proposed fare<input inputMode="numeric" value={opts.proposedFare} onChange={e => setOpts({ ...opts, proposedFare: e.target.value })} placeholder={String(fareOf(vehicle))} /></label>}
            <label>Promo code<input value={opts.promoCode} onChange={e => setOpts({ ...opts, promoCode: e.target.value })} /></label>
          </details>
          <label>Note for driver (optional)<input value={note} onChange={e => setNote(e.target.value)} maxLength={160} placeholder="Example: I am wearing a red cap" /></label>
          <label>Pay with
            <select value={pay} onChange={e => setPay(e.target.value as any)}>
              <option value="cash">Cash to driver</option><option value="transfer">Bank transfer to driver</option>
            </select></label>
          {!activeTrip && <button className="btn primary big" disabled={busy || pickupId === destId} onClick={requestRide}>
            {pickupId === destId ? 'Choose a different destination' : `Request UKADA · ${naira(fareOf(vehicle))}`}</button>}
          {onlineOf(vehicle).length === 0 && <p className="muted">No {vehicle} driver is online right now. You can still request. UKADA Control will dispatch, or try again shortly.</p>}
        </section>
        <section className="mapside"><Map points={points} height={420} /></section>
      </main>

      {shownTrip && (
        <section className="panel trip">
          <h2>{statusLabel(shownTrip.status)}</h2>
          <p>{shownTrip.pickupName} → {shownTrip.destinationName} · {naira(shownTrip.fare)} · pay {shownTrip.paymentMethod}</p>
          {(boot.offers || []).filter((o: any) => o.trip_id === shownTrip.id && o.status === 'pending').map((o: any) => (
            <p key={o.id}><strong>{o.full_name}</strong> · {o.vehicle_reg} · Rating {o.rating || 'new'} · Offer {naira(o.amount)}
              <button className="btn primary small" disabled={busy} onClick={() => act(() => api(`/trips/${shownTrip.id}/action`, { action: 'choose_offer', offerId: o.id }))}>Choose driver</button></p>))}
          {shownTrip.status === 'searching' && <p>Finding your driver. If no driver accepts in 90 seconds the request expires and you can retry. No charge.</p>}
          {shownTrip.driver && ['accepted', 'arrived', 'in_progress'].includes(shownTrip.status) && <p className="muted">Tracking: driver pin on the map updates as they move{(shownTrip.driver as any).lastLocationUpdate ? ` · last GPS update ${new Date((shownTrip.driver as any).lastLocationUpdate).toLocaleTimeString()}` : ''}.</p>}
          {shownTrip.driver && <p>Driver: <strong>{shownTrip.driver.fullName}</strong> · {shownTrip.driver.vehicleColor} {shownTrip.driver.vehicleModel} · Plate <strong>{shownTrip.driver.vehicleReg}</strong> · Rating {shownTrip.driver.rating || 'new'} · {shownTrip.driver.driverCode}</p>}
          {user?.role === 'passenger' && shownTrip.tripType === 'parcel' && shownTrip.recipientPin &&
            <p className="pin">Recipient PIN: <strong>{shownTrip.recipientPin}</strong><span>Send this to the recipient. The driver needs it to complete delivery.</span></p>}
          {user?.role === 'passenger' && shownTrip.ridePin && ['accepted', 'arrived'].includes(shownTrip.status) &&
            <p className="pin">Your ride PIN: <strong>{shownTrip.ridePin}</strong><span>Give it to the driver only when you are at the pickup point.</span></p>}
          {user?.role === 'passenger' && (
            <div className="row">
              {shownTrip.driver?.phone && <a className="btn" href={`tel:${shownTrip.driver.phone}`}>Call driver</a>}
              {shownTrip.shareToken && <button className="btn" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/?share=${shownTrip.shareToken}`); setMsg('Trip link copied. Send it to family.'); }}>Share trip</button>}
              <button className="btn danger" disabled={busy} onClick={() => act(() => api(`/trips/${shownTrip.id}/action`, { action: 'sos' }))}>SOS</button>
              {shownTrip.status !== 'in_progress' && <button className="btn" disabled={busy} onClick={() => act(() => api(`/trips/${shownTrip.id}/action`, { action: 'cancel' }))}>Cancel trip</button>}
            </div>
          )}
          {user?.role === 'driver' && myActive && (
            <div className="row">
              <a className="btn" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${myActive.status === 'in_progress' ? `${myActive.destinationLat},${myActive.destinationLng}` : `${myActive.pickupLat},${myActive.pickupLng}`}`}>Navigate</a>
              {myActive.passengerPhone && <a className="btn" href={`tel:${myActive.passengerPhone}`}>Call passenger</a>}
              {myActive.status === 'accepted' && <button className="btn primary big" disabled={busy} onClick={() => act(() => api(`/trips/${myActive.id}/action`, { action: 'arrived' }))}>I have arrived</button>}
              {myActive.status === 'arrived' && <>
                <input aria-label="Passenger ride PIN" inputMode="numeric" maxLength={4} placeholder="Passenger PIN" value={pinInput} onChange={e => setPinInput(e.target.value)} />
                <button className="btn primary big" disabled={busy || pinInput.length !== 4} onClick={() => act(() => api(`/trips/${myActive.id}/action`, { action: 'start', pin: pinInput }))}>Start trip</button></>}
              {myActive.status === 'in_progress' && myActive.tripType === 'parcel' && <>
                <input aria-label="Recipient PIN" inputMode="numeric" maxLength={4} placeholder="Recipient PIN" value={recipientPin} onChange={e => setRecipientPin(e.target.value)} />
                <button className="btn primary big" disabled={busy || recipientPin.length !== 4} onClick={() => act(() => api(`/trips/${myActive.id}/action`, { action: 'complete', recipientPin }))}>Complete delivery · collect {naira(myActive.fare)}</button></>}
              {myActive.status === 'in_progress' && myActive.tripType !== 'parcel' && <button className="btn primary big" disabled={busy} onClick={() => act(() => api(`/trips/${myActive.id}/action`, { action: 'complete' }))}>Complete trip · collect {naira(myActive.fare)}</button>}
            </div>
          )}
          {['accepted', 'arrived', 'in_progress'].includes(shownTrip.status) && (
            <div className="chat">
              {chat.map(m => <p key={m.id} className={m.senderRole === user?.role ? 'mine' : ''}><strong>{m.senderRole}:</strong> {m.body}</p>)}
              <div className="row">
                {['I am at the gate', 'Please wait', 'I am coming'].map(q =>
                  <button key={q} className="btn small" onClick={() => act(() => api(`/trips/${shownTrip.id}/messages`, { body: q }))}>{q}</button>)}
              </div>
              <form className="row" onSubmit={e => { e.preventDefault(); act(() => api(`/trips/${shownTrip.id}/messages`, { body: chatText })); setChatText(''); }}>
                <input value={chatText} onChange={e => setChatText(e.target.value)} placeholder="Message…" aria-label="Message" />
                <button className="btn" disabled={!chatText.trim()}>Send</button>
              </form>
            </div>
          )}
        </section>
      )}

      {user?.role === 'passenger' && lastTrip?.status === 'no_driver_found' && !activeTrip && (
        <section className="panel"><h2>No driver found</h2>
          <p>No driver accepted {lastTrip.pickupName} → {lastTrip.destinationName}. Nothing was charged. Try again, switch vehicle, or call UKADA Control on <a href="tel:+2348124323608">0812 432 3608</a>.</p></section>
      )}
      {user?.role === 'passenger' && lastTrip?.status === 'completed' && !activeTrip && (
        <section className="panel"><h2>Trip completed</h2>
          <p>{lastTrip.pickupName} → {lastTrip.destinationName} · {naira(lastTrip.fare)} · {lastTrip.paymentStatus === 'paid_cash' ? 'Paid' : 'Payment not confirmed'}</p>
          <div className="row">
            {lastTrip.paymentStatus !== 'paid_cash' && <button className="btn primary" disabled={busy} onClick={() => act(() => api(`/trips/${lastTrip.id}/action`, { action: 'paid' }))}>I have paid</button>}
            {!lastTrip.passengerRating && [1, 2, 3, 4, 5].map(s =>
              <button key={s} className="btn" aria-label={`Rate ${s} stars`} disabled={busy} onClick={() => act(() => api(`/trips/${lastTrip.id}/action`, { action: 'rate', stars: s }))}>{s}★</button>)}
            {lastTrip.passengerRating && <span>Your rating: {lastTrip.passengerRating}★</span>}
          </div></section>
      )}

      {user?.role === 'passenger' && boot.trips.some(t => t.status === 'requested') && (
        <section className="panel"><h2>Scheduled rides</h2>
          {boot.trips.filter(t => t.status === 'requested').map(t => (
            <p key={t.id}>{t.pickupName} → {t.destinationName} · {t.scheduledAt ? new Date(t.scheduledAt).toLocaleString() : ''} · {naira(t.fare)}
              <button className="btn small" disabled={busy} onClick={() => act(() => api(`/trips/${t.id}/action`, { action: 'cancel' }))}>Cancel scheduled ride</button></p>))}
        </section>
      )}
      {user && (
        <section className="panel">
          <h2>Your UKADA</h2>
          {!!boot.notifications?.length && <><h3>Notifications</h3>{boot.notifications.slice(0,5).map((n: any) => <p key={n.id}><strong>{n.title}</strong> · {n.body}</p>)}
            <button className="btn small" onClick={() => act(() => api('/notifications/read', {}))}>Mark read</button></>}
          <h3>Saved places</h3>
          {(boot.savedPlaces || []).map((x: any) => <p key={x.id}>{x.label}: {x.name}
            <button className="btn small" onClick={() => { setCustomPickup({ id: 'my-location', name: x.name, area: x.label, lat: x.lat, lng: x.lng, type: 'saved' } as Place); setPickupId('my-location'); setMsg(`Pickup set to ${x.label}.`); }}>Use as pickup</button></p>)}
          <form className="row" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => api('/saved-places', { label: f.get('label'), name: pickup.name, lat: pickup.lat, lng: pickup.lng })); }}>
            <input name="label" placeholder="Home, Hostel, Work" required /><button className="btn small">Save current pickup</button></form>
          <h3>Trusted contacts</h3>
          {(boot.trustedContacts || []).map((x: any) => <p key={x.id}>{x.name} · {x.phone}</p>)}
          <form className="row" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => api('/trusted-contacts', { name: f.get('name'), phone: f.get('phone') })); }}>
            <input name="name" placeholder="Contact name" required /><input name="phone" placeholder="Phone" required /><button className="btn small">Add contact</button></form>
          <h3>Support</h3>
          {(boot.tickets || []).slice(0,5).map((x: any) => <p key={x.id}>{x.category}: {x.message} · {x.status}</p>)}
          <form className="row" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => api('/support', { category: f.get('category'), message: f.get('message') })); }}>
            <input name="category" placeholder="Fare, safety, lost item" required /><input name="message" placeholder="Tell Control what happened" required /><button className="btn small">Send ticket</button></form>
        </section>
      )}
      <section className="panel">
        <h2>Safety first</h2>
        <p>Check the plate and driver code before you enter. Share your trip link with family. Give the ride PIN only at pickup. In danger, press SOS, call UKADA Control on <a href="tel:+2348124323608">0812 432 3608</a>, or call 112.</p>
      </section>
      <section id="drive" className="panel">
        <h2>Drive with UKADA</h2>
        {!user && <p>Okada and keke riders around Ukana, Essien Udim and Ikot Ekpene: create a driver account above. UKADA Control approves you, then you go online and receive requests here. Cash/transfer fares, no commission at launch.</p>}
        {user?.role === 'driver' && boot.myDriver && (
          <>
            <p>{boot.myDriver.fullName} · {boot.myDriver.vehicleType} · {boot.myDriver.vehicleReg} · {boot.myDriver.driverCode} · Status: <strong>{boot.myDriver.status}</strong> · Earnings recorded: <strong>{naira(boot.earnings)}</strong></p>
            {boot.myDriver.status !== 'approved'
              ? <p>Your account is waiting for UKADA Control approval. You will be able to go online once approved.</p>
              : <button className="btn primary big" disabled={busy} onClick={() => goOnline(boot.myDriver!.availability === 'offline')}>
                  {boot.myDriver.availability === 'offline' ? 'Go online' : `You are ${boot.myDriver.availability}. Tap to go offline`}</button>}
            {requests.map(t => (
              <div key={t.id} className="request">
                <p><strong>New request:</strong> {t.pickupName} → {t.destinationName}</p>
                <p>{t.distanceKm} km · {naira(t.fare)} · pay {t.paymentMethod} · passenger {t.passengerName}</p>{t.note && <p>Note: {t.note}</p>}
                {t.fareMode === 'negotiate' && <div className="row"><input aria-label="Your fare offer" inputMode="numeric" placeholder={`Offer, passenger proposed ${naira(t.fare)}`} value={offerAmount} onChange={e => setOfferAmount(e.target.value)} />
                  <button className="btn primary" disabled={busy} onClick={() => act(() => api(`/trips/${t.id}/action`, { action: 'offer', amount: offerAmount || t.fare }))}>Send offer</button></div>}
                <div className="row">
                  {t.fareMode !== 'negotiate' && <button className="btn primary" disabled={busy} onClick={() => act(() => api(`/trips/${t.id}/action`, { action: 'accept' }))}>Accept</button>}
                  <button className="btn" disabled={busy} onClick={() => act(() => api(`/trips/${t.id}/action`, { action: 'decline' }))}>Decline</button>
                </div>
              </div>
            ))}
            <details><summary><strong>Driver preferences and documents</strong></summary>
              <form className="form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => api('/driver/preferences', { maxRadiusKm: f.get('maxRadiusKm'), minFare: f.get('minFare'), licenceExpiry: f.get('licenceExpiry'), vehiclePapersExpiry: f.get('vehiclePapersExpiry') })); }}>
                <label>Maximum pickup distance, km<input name="maxRadiusKm" type="number" min="1" max="20" defaultValue={boot.myDriver.maxRadiusKm || 8} /></label>
                <label>Minimum fare<input name="minFare" type="number" min="0" step="50" defaultValue={boot.myDriver.minFare || 0} /></label>
                <label>Licence expiry<input name="licenceExpiry" type="date" defaultValue={boot.myDriver.licenceExpiry || ''} /></label>
                <label>Vehicle papers expiry<input name="vehiclePapersExpiry" type="date" defaultValue={boot.myDriver.vehiclePapersExpiry || ''} /></label>
                <button className="btn small">Save preferences</button></form></details>
            {boot.myDriver.availability !== 'offline' && !requests.length && !myActive && <p className="muted">Online. New requests appear here automatically.</p>}
          </>
        )}
        {user && user.role !== 'driver' && <p className="muted">You are signed in as {user.role}. Driver tools appear on a driver account.</p>}
      </section>

      {(user?.role === 'admin' || user?.role === 'super_admin') && (
        <section className="panel">
          <h2>UKADA Control</h2>
          <p>{boot.onlineDrivers.length} drivers online · {boot.trips.filter(t => t.status === 'searching').length} searching · {boot.trips.filter(t => ACTIVE.includes(t.status)).length} active trips</p>
          {!!boot.alerts?.length && <><h3>Safety alerts</h3>{boot.alerts.map((a: any) => <p key={a.id} className="notice bad"><strong>{a.category}</strong> · {a.reporterName} · {a.reporterPhone} · {new Date(a.createdAt).toLocaleString()}<br />{a.message}<br /><button className="btn small" disabled={busy} onClick={() => act(() => api(`/admin/alerts/${a.id}/resolve`, {}))}>Mark handled</button></p>)}</>}
          {boot.analytics?.last7Days && <p>Last 7 days: {boot.analytics.last7Days.total || 0} requests · {boot.analytics.last7Days.completed || 0} completed · {boot.analytics.last7Days.cancelled || 0} cancelled · {boot.analytics.last7Days.noDriver || 0} no driver · {naira(boot.analytics.last7Days.revenue || 0)} completed fares</p>}
          <details><summary><strong>Control settings, fares and promos</strong></summary>
            <form className="form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => api('/admin/settings', { announcement: f.get('announcement'), commissionRate: f.get('commissionRate') })); }}>
              <label>Announcement<input name="announcement" defaultValue={boot.settings?.announcement || ''} /></label>
              <label>Commission percent<input name="commissionRate" type="number" min="0" max="30" defaultValue={boot.settings?.commission_rate || 0} /></label>
              <button className="btn small">Save settings</button></form>
            <form className="row" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => api('/admin/promos', { code: f.get('code'), amount: f.get('amount'), maxUses: f.get('maxUses') })); }}>
              <input name="code" placeholder="Promo code" required /><input name="amount" type="number" placeholder="Amount" required /><input name="maxUses" type="number" placeholder="Max uses" /><button className="btn small">Save promo</button></form>
            {(boot.promos || []).map((x: any) => <p key={x.code}>{x.code}: {naira(x.amount)} · used {x.used}/{x.max_uses}</p>)}
          </details>
          <h3>Drivers</h3>
          {boot.drivers.map(d => (
            <div key={d.id} className="request">
              <p><strong>{d.fullName}</strong> · {d.vehicleType} {d.vehicleReg} · {d.status} · {d.availability} · {d.phone}</p>
              <div className="row">
                {d.status !== 'approved' && <button className="btn primary small" disabled={busy} onClick={() => act(() => api(`/admin/drivers/${d.id}/approve`, {}), 'Driver approved.')}>Approve</button>}
                {d.status === 'pending' && <button className="btn small" disabled={busy} onClick={() => act(() => api(`/admin/drivers/${d.id}/reject`, {}), 'Driver rejected.')}>Reject</button>}
                {d.status === 'approved' && <button className="btn small" disabled={busy} onClick={() => act(() => api(`/admin/drivers/${d.id}/suspend`, {}), 'Driver suspended.')}>Suspend</button>}
              </div>
            </div>
          ))}
          <h3>Recent trips</h3>
          {boot.trips.slice(0, 20).map(t => (
            <div key={t.id} className="request">
              <p>{statusLabel(t.status)} · {t.pickupName} → {t.destinationName} · {naira(t.fare)} · {t.passengerName}{t.driver ? ` · ${t.driver.fullName}` : ''}{(t as any).sosAt ? ' · SOS SENT' : ''}</p>
              {['searching', 'no_driver_found'].includes(t.status) && boot.onlineDrivers.filter(d => d.vehicleType === t.vehicleType).map(d =>
                <button key={d.id} className="btn small" disabled={busy} onClick={() => act(() => api('/admin/assign', { tripId: t.id, driverId: d.id }), 'Driver assigned.')}>Assign {d.fullName}</button>)}
            </div>
          ))}
        </section>
      )}

      {user && boot.trips.length > 0 && (
        <section className="panel">
          <h2>Your trips</h2>
          {boot.trips.slice(0, 10).map(t => <p key={t.id} className="history">{statusLabel(t.status)} · {t.pickupName} → {t.destinationName} · {naira(t.fare)}</p>)}
        </section>
      )}

      <footer>
        <p>UKADA RIDE · Ukana, Essien Udim, Ikot Ekpene · Control: <a href="tel:+2348124323608">0812 432 3608</a></p>
        <p><a href="https://fidetv.online/apps">Our Apps</a> · © {new Date().getFullYear()} FideTV Media Studio</p>
      </footer>
    </div>
  );
}
