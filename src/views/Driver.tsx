import { useEffect, useRef, useState } from 'react';
import Map from '../components/Map';
import TripCard, { type Ctx } from '../components/TripCard';
import { Btn, Empty, Field, Section } from '../components/ui';
import { api, compressImage, fmtDate } from '../lib/api';
import { ACTIVE_STATUSES, naira } from '../lib/logic.mjs';

export default function Driver({ ctx }: { ctx: Ctx }) {
  const { boot } = ctx;
  const me = boot.drivers.find((d) => d.userId === boot.user?.id);
  const [helmet, setHelmet] = useState(false);
  const [pin, setPin] = useState('');
  const [recipientPin, setRecipientPin] = useState('');
  const [counter, setCounter] = useState<Record<string, number>>({});
  const [payout, setPayout] = useState({ amount: '', destination: '' });
  const [profile, setProfile] = useState<any>({});
  const watchRef = useRef<number | null>(null);

  const myTrips = me ? boot.trips.filter((t) => t.driverId === me.id) : [];
  const active = myTrips.filter((t) => ACTIVE_STATUSES.includes(t.status));
  const open = me ? boot.trips.filter((t) => !t.driverId && ['searching', 'manual_dispatch'].includes(t.status) && t.vehicleType === me.vehicleType) : [];
  const history = myTrips.filter((t) => !ACTIVE_STATUSES.includes(t.status));

  // Live location while online.
  useEffect(() => {
    if (!me || me.availability === 'offline' || !navigator.geolocation) return;
    watchRef.current = navigator.geolocation.watchPosition((pos) => {
      api('/driver/location', { lat: pos.coords.latitude, lng: pos.coords.longitude,
        speedKmh: pos.coords.speed != null ? pos.coords.speed * 3.6 : undefined, tripId: active[0]?.id }).catch(() => {});
    }, () => {}, { enableHighAccuracy: true, maximumAge: 15000 });
    return () => { if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.availability]);

  if (!me) {
    return (
      <div className="narrow stack">
        <Section title="Driver approval pending">
          <Empty title="Control has not approved you yet"
            body="Your application is with UKADA Control. Once approved, this page shows the online switch, ride requests and earnings. Bring licence, vehicle papers and two helmets for inspection." />
          <p className="muted">Applied as {boot.user?.name}. If this takes long, contact Control with your phone number {boot.user?.phone || ''}.</p>
        </Section>
      </div>
    );
  }

  const goOnline = async () => {
    const pos = await new Promise<GeolocationPosition | null>((res) =>
      navigator.geolocation ? navigator.geolocation.getCurrentPosition(res, () => res(null), { timeout: 8000 }) : res(null));
    await ctx.act('/driver/availability', {
      availability: me.availability === 'online' ? 'offline' : 'online',
      helmetConfirmed: helmet, lat: pos?.coords.latitude, lng: pos?.coords.longitude,
    }, me.availability === 'online' ? 'You are offline.' : 'You are online. Requests will appear here.');
  };
  const deliver = async (tripId: string, file?: File) => {
    const photo = file ? await compressImage(file) : undefined;
    await ctx.act(`/trips/${tripId}/deliver`, { recipientPin, photo }, 'Parcel delivered. Earning added to wallet.');
  };

  return (
    <div className="layout-2col">
      <div className="stack">
        <Section title={`${me.fullName} · ${me.driverCode}`}>
          <p className="muted">{me.vehicleType === 'okada' ? 'Okada' : 'Keke'} · <strong>{me.vehicleReg}</strong> · {me.vehicleModel} · ★ {me.rating || 'new'} · {me.totalTrips} trips</p>
          <p>Status: <strong>{me.status}</strong> · Availability: <strong>{me.availability}</strong>
            {me.safetyScore != null ? ` · Safety score ${me.safetyScore}/100 (${me.safetySamples} samples, review only)` : ''}</p>
          {me.availability !== 'online' && (
            <label className="check"><input type="checkbox" checked={helmet} onChange={(e) => setHelmet(e.target.checked)} />
              Helmet checklist: my helmet on, passenger helmet ready, straps checked</label>
          )}
          <Btn className="btn btn-primary btn-big" disabled={me.availability !== 'online' && !helmet && !me.helmetConfirmedAt}
            title={me.availability !== 'online' && !helmet ? 'Confirm the helmet checklist first' : undefined} onClick={goOnline}>
            {me.availability === 'online' ? 'Go offline' : me.availability === 'busy' ? 'On trip — go offline after' : 'Go online'}
          </Btn>
          {me.availability !== 'online' && !helmet && <p className="muted">Tick the helmet checklist to enable Go online.</p>}
        </Section>

        <Section title="Earnings & wallet">
          <p className="big-number">{naira(boot.walletBalance)}</p>
          {boot.wallet.length === 0 && <Empty title="No earnings yet" body="Completed cash trips appear here." />}
          {boot.wallet.slice(0, 10).map((w) => (
            <div className="row-between list-row" key={w.id}><span>{w.kind.replace(/_/g, ' ')} · {fmtDate(w.createdAt)}</span><strong>{naira(w.amount)}</strong></div>
          ))}
          <form className="row wrap" onSubmit={(e) => { e.preventDefault();
            ctx.act('/driver/payout-requests', { amount: +payout.amount, destination: payout.destination, method: 'bank_transfer' }, 'Payout requested. Control will review.'); }}>
            <input aria-label="Payout amount" type="number" min={1} placeholder="Amount ₦" required value={payout.amount} onChange={(e) => setPayout({ ...payout, amount: e.target.value })} />
            <input aria-label="Bank account" placeholder="Bank + account number" required value={payout.destination} onChange={(e) => setPayout({ ...payout, destination: e.target.value })} />
            <Btn type="submit" variant="soft" disabled={boot.walletBalance <= 0}>Request payout</Btn>
          </form>
          {boot.payoutRequests.map((p) => (
            <div className="row-between list-row" key={p.id}><span>Payout {naira(p.amount)} → {p.destination}</span><strong>{p.status}</strong></div>
          ))}
        </Section>

        <Section title="Documents & profile">
          <ul className="doc-list">
            <li>Licence: {me.licenceExpiry || 'not recorded'} ({me.documentStates?.licence || 'not_recorded'})</li>
            <li>Insurance: {me.insuranceExpiry || 'not recorded'} ({me.documentStates?.insurance || 'not_recorded'})</li>
            <li>Vehicle papers: {me.vehiclePapersExpiry || 'not recorded'} ({me.documentStates?.vehiclePapers || 'not_recorded'})</li>
          </ul>
          <form className="form" onSubmit={(e) => { e.preventDefault(); ctx.act('/driver/profile', profile, 'Profile updated.'); }}>
            <div className="grid2">
              <Field label="Gender (optional)"><select value={profile.gender ?? me.gender ?? ''} onChange={(e) => setProfile({ ...profile, gender: e.target.value })}>
                <option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option></select></Field>
              <Field label="Licence expiry"><input type="date" defaultValue={me.licenceExpiry} onChange={(e) => setProfile({ ...profile, licenceExpiry: e.target.value })} /></Field>
              <Field label="Insurance expiry"><input type="date" defaultValue={me.insuranceExpiry} onChange={(e) => setProfile({ ...profile, insuranceExpiry: e.target.value })} /></Field>
              <Field label="Papers expiry"><input type="date" defaultValue={me.vehiclePapersExpiry} onChange={(e) => setProfile({ ...profile, vehiclePapersExpiry: e.target.value })} /></Field>
            </div>
            <Btn type="submit" variant="soft">Save documents</Btn>
          </form>
          {boot.safetyEvents.length > 0 && <p className="muted">Recent speed samples: {boot.safetyEvents.slice(0, 5).map((s) => `${Math.round(s.speedKmh)} km/h`).join(', ')}. Above 60 is flagged for review, not proof.</p>}
        </Section>
      </div>

      <div className="stack">
        <Map height={280} points={[
          { name: me.fullName, lat: me.currentLat, lng: me.currentLng, kind: 'driver' },
          ...(active[0] ? [{ name: active[0].pickupName, lat: active[0].pickupLat, lng: active[0].pickupLng, kind: 'pickup' as const },
            { name: active[0].destinationName, lat: active[0].destinationLat, lng: active[0].destinationLng, kind: 'destination' as const }] : []),
        ]} />
        <Section title="Your active trip">
          {active.length === 0 && <Empty title="No active trip" body={me.availability === 'online' ? 'Stay online — new requests appear below.' : 'Go online to receive requests.'} />}
          {active.map((t) => (
            <TripCard key={t.id} trip={t} ctx={ctx}>
              <p className="muted">Passenger: {t.passengerName} · <a href={`tel:${t.passengerPhone}`}>{t.passengerPhone}</a>
                {t.tripType === 'parcel' ? ` · Recipient: ${t.recipientName} ${t.recipientPhone || ''} · ${t.parcelDescription || ''}` : ''}</p>
              <div className="row wrap">
                {t.status === 'accepted' && <Btn onClick={() => ctx.act(`/trips/${t.id}/arrived`, {}, 'Passenger notified you arrived.')}>I have arrived</Btn>}
                {['accepted', 'arrived'].includes(t.status) && t.tripType === 'ride' && (
                  <span className="row"><input aria-label="Ride PIN" inputMode="numeric" maxLength={4} placeholder="Ride PIN" value={pin} onChange={(e) => setPin(e.target.value)} />
                    <Btn onClick={() => ctx.act(`/trips/${t.id}/start`, { pin }, 'Trip started. Ride safe.')}>Start with PIN</Btn></span>
                )}
                {t.status === 'in_progress' && t.tripType === 'ride' && (
                  <Btn onClick={() => ctx.act(`/trips/${t.id}/complete`, {}, 'Trip completed. Collect cash/transfer.')}>Complete trip</Btn>)}
                {t.tripType === 'parcel' && ['accepted', 'arrived', 'in_progress'].includes(t.status) && (
                  <span className="row wrap"><input aria-label="Recipient PIN" inputMode="numeric" maxLength={4} placeholder="Recipient PIN" value={recipientPin} onChange={(e) => setRecipientPin(e.target.value)} />
                    <label className="btn btn-ghost">Proof photo<input type="file" accept="image/*" hidden onChange={(e) => deliver(t.id, e.target.files?.[0])} /></label>
                    <Btn onClick={() => deliver(t.id)}>Deliver parcel</Btn></span>
                )}
                <Btn variant="danger" onClick={() => { const r = prompt('Cancel reason?'); if (r !== null) ctx.act(`/trips/${t.id}/cancel`, { reason: r || 'Cancelled by driver' }, 'Trip cancelled.'); }}>Cancel</Btn>
              </div>
            </TripCard>
          ))}
        </Section>
        <Section title="Open requests">
          {me.availability === 'offline' && <Empty title="You are offline" body="Go online to see and accept requests." />}
          {me.availability !== 'offline' && open.length === 0 && <Empty title="No open requests now" body="New passenger requests for your vehicle appear here automatically." />}
          {open.map((t) => (
            <TripCard key={t.id} trip={t} ctx={ctx}>
              <p className="muted">{t.passengerName} · {t.fareMode === 'propose' ? `proposes ${naira(t.proposedFare || t.finalFare)} (estimate ${naira(t.estimatedFare)})` : `fixed ${naira(t.finalFare)}`}
                {t.femaleDriverPreferred ? ' · female driver requested' : ''}{t.scheduledAt ? ` · scheduled ${fmtDate(t.scheduledAt)}` : ''}</p>
              {t.fareMode === 'propose' ? (
                <div className="row wrap">
                  <Btn onClick={() => ctx.act(`/trips/${t.id}/offers`, { action: 'accept_proposed' }, 'Offer sent. Passenger chooses.')}>Accept {naira(t.proposedFare || t.finalFare)}</Btn>
                  <input aria-label="Counter fare" type="number" step={50} placeholder="Counter ₦" value={counter[t.id] || ''}
                    onChange={(e) => setCounter({ ...counter, [t.id]: +e.target.value })} />
                  <Btn variant="soft" disabled={!counter[t.id]} onClick={() => ctx.act(`/trips/${t.id}/offers`, { amount: counter[t.id] }, 'Counter sent.')}>Counter</Btn>
                  <Btn variant="ghost" onClick={() => ctx.act(`/trips/${t.id}/decline`, {}, 'Declined.')}>Decline</Btn>
                </div>
              ) : (
                <div className="row wrap">
                  <Btn onClick={() => ctx.act(`/trips/${t.id}/accept`, {}, 'Trip accepted. Go to pickup.')}>Accept trip</Btn>
                  <Btn variant="ghost" onClick={() => ctx.act(`/trips/${t.id}/decline`, {}, 'Declined.')}>Decline</Btn>
                </div>
              )}
            </TripCard>
          ))}
        </Section>
        <Section title="History">
          {history.length === 0 && <Empty title="No completed trips yet" />}
          {history.map((t) => <TripCard key={t.id} trip={t} ctx={ctx} />)}
        </Section>
      </div>
    </div>
  );
}
