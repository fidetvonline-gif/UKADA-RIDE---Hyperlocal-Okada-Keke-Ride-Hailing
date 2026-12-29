import React, { useMemo, useState } from 'react';
import { useUkada } from '../../context/UkadaContext';
import { compressImage } from '../../lib/api';
import { Bike, Car, MapPin, Package, Phone, Shield, Share2, Star, Wallet, Clock, Users, CalendarClock } from 'lucide-react';

const kmBetween = (a: any, b: any) => {
  const t = (x: number) => x * Math.PI / 180;
  const h = Math.sin(t(b.lat - a.lat) / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(t(b.lng - a.lng) / 2) ** 2;
  return Math.max(0.3, 2 * 6371 * Math.asin(Math.sqrt(h)));
};
const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const inputCls = 'w-full min-h-11 border border-subtle rounded-md px-3 py-2 bg-surface text-ink text-sm';
const btnCls = 'min-h-11 px-4 py-2 bg-brand text-brand-text font-bold text-sm rounded-md disabled:opacity-50';
const ghostCls = 'min-h-11 px-3 py-2 border border-subtle rounded-md text-sm font-semibold bg-surface text-ink';

export const FeaturePanel: React.FC<{ mode: 'passenger' | 'driver' | 'admin' }> = ({ mode }) => {
  const c = useUkada();
  const { user, landmarks, fareRules, drivers, trips, activeTrip, currentDriver, fareOffers, savedPlaces,
    trustedContacts, recentDestinations, payoutRequests, callbackRequests, safetyEvents, walletBalance,
    whatsappBookingNumber, apiAct, bookWithOptions, setAuthOpen } = c;
  const [pickupId, setPickupId] = useState(landmarks[0]?.id || '');
  const [destId, setDestId] = useState(landmarks[2]?.id || landmarks[1]?.id || '');
  const [vehicle, setVehicle] = useState<'okada' | 'keke'>('okada');
  const [fareMode, setFareMode] = useState<'fixed' | 'propose'>('fixed');
  const [proposed, setProposed] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [stopId, setStopId] = useState('');
  const [stops, setStops] = useState<any[]>([]);
  const [femalePref, setFemalePref] = useState(false);
  const [luggage, setLuggage] = useState(false);
  const [extraPax, setExtraPax] = useState(0);
  const [parcel, setParcel] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [parcelSize, setParcelSize] = useState('small');
  const [parcelDesc, setParcelDesc] = useState('');
  const [callbackPhone, setCallbackPhone] = useState('');
  const [notice, setNotice] = useState('');
  const [counter, setCounter] = useState<Record<string, string>>({});
  const [pinInput, setPinInput] = useState('');
  const [recipientPinInput, setRecipientPinInput] = useState('');
  const [proofPhoto, setProofPhoto] = useState<string | null>(null);
  const [placeLabel, setPlaceLabel] = useState('Home');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [gender, setGender] = useState('');
  const [licenceExpiry, setLicenceExpiry] = useState('');
  const [insuranceExpiry, setInsuranceExpiry] = useState('');
  const [papersExpiry, setPapersExpiry] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutDest, setPayoutDest] = useState('');
  const [callerName, setCallerName] = useState('');
  const [callerPhone, setCallerPhone] = useState('');
  const [channel, setChannel] = useState<'phone' | 'whatsapp'>('phone');

  const savedPickup = pickupId.startsWith('saved:') ? savedPlaces.find((x: any) => `saved:${x.id}` === pickupId) : null;
  const pickup = savedPickup ? { id: pickupId, name: savedPickup.name, lat: savedPickup.lat, lng: savedPickup.lng } : (landmarks.find(l => l.id === pickupId) || landmarks[0]);
  const dest = landmarks.find(l => l.id === destId) || landmarks[1];
  const estimateFor = (v: 'okada' | 'keke') => {
    const rule = fareRules.find(f => f.vehicleType === v);
    if (!rule || !pickup || !dest) return v === 'okada' ? 300 : 450;
    const points = [pickup, ...stops, dest];
    let km = 0; for (let i = 1; i < points.length; i++) km += kmBetween(points[i - 1], points[i]);
    const surcharge = (luggage ? 100 : 0) + (v === 'keke' ? extraPax * 100 : 0) + stops.length * 50
      + (parcel ? ({ small: 0, medium: 100, large: 200 } as any)[parcelSize] : 0);
    return Math.max(rule.minFare, Math.round((rule.baseFare + rule.perKmRate * km) / 50) * 50) + surcharge;
  };
  const estimate = estimateFor(vehicle);
  const bounds = { min: Math.max(vehicle === 'okada' ? 300 : 450, Math.ceil(estimate * 0.7 / 50) * 50), max: Math.floor(estimate * 1.5 / 50) * 50 };
  const etaFor = (v: string) => {
    const online = drivers.filter(d => d.availability === 'online' && d.vehicleType === v && (!femalePref || (d as any).gender === 'female'));
    if (!online.length || !pickup) return null;
    return Math.max(1, Math.round(Math.min(...online.map(d => kmBetween(pickup, { lat: d.currentLat, lng: d.currentLng }))) / 25 * 60));
  };
  const whatsappText = encodeURIComponent(`UKADA booking: ${pickup?.name || ''} to ${dest?.name || ''}, ${vehicle}, fare about ${naira(estimate)}. Name: ${user?.name || callerName}. Phone: ${user?.phone || callerPhone}.`);
  const whatsappLink = whatsappBookingNumber
    ? `https://wa.me/${whatsappBookingNumber.replace(/\D/g, '')}?text=${whatsappText}`
    : `https://wa.me/?text=${whatsappText}`;
  const shareLink = activeTrip?.shareToken ? `${window.location.origin}/?share=${activeTrip.shareToken}` : '';

  const book = async (adminBooking = false) => {
    if (!user) { setAuthOpen(true); return; }
    const d = await bookWithOptions({
      vehicleType: vehicle, pickupName: pickup.name, pickupLat: pickup.lat, pickupLng: pickup.lng,
      destinationName: dest.name, destinationLat: dest.lat, destinationLng: dest.lng,
      fareMode, proposedFare: fareMode === 'propose' ? +proposed || estimate : undefined,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
      stops, femaleDriverPreferred: femalePref, luggage, extraPassengers: extraPax,
      tripType: parcel ? 'parcel' : 'ride', recipientName, recipientPhone, parcelSize, parcelDescription: parcelDesc,
      callbackPhone: callbackPhone || user.phone,
      ...(adminBooking ? { passengerName: callerName, passengerPhone: callerPhone, bookingChannel: channel } : {}),
    });
    if (d?.notice) setNotice(d.notice);
    else if (d?.trip) setNotice(d.trip.scheduledAt ? `Scheduled for ${new Date(d.trip.scheduledAt).toLocaleString()}.` : 'Request sent. Watch for driver offers / acceptance.');
  };

  const bookingForm = (adminBooking = false) => (
    <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-3">
      <h3 className="font-bold text-ink flex items-center gap-2"><MapPin className="w-5 h-5 text-brand" /> {adminBooking ? 'Phone / WhatsApp booking for caller' : 'Book with options'}</h3>
      {adminBooking && (
        <div className="grid sm:grid-cols-3 gap-2">
          <input aria-label="Caller name" className={inputCls} placeholder="Caller name" value={callerName} onChange={e => setCallerName(e.target.value)} />
          <input aria-label="Caller phone" className={inputCls} placeholder="Caller phone" value={callerPhone} onChange={e => setCallerPhone(e.target.value)} />
          <select aria-label="Booking channel" className={inputCls} value={channel} onChange={e => setChannel(e.target.value as any)}>
            <option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option>
          </select>
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-2">
        <label className="text-sm font-semibold text-secondary">Pickup
          <select aria-label="Pickup" className={inputCls} value={pickupId} onChange={e => setPickupId(e.target.value)}>
            {landmarks.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            {savedPlaces.map((p: any) => <option key={p.id} value={`saved:${p.id}`}>{p.label}: {p.name}</option>)}
          </select></label>
        <label className="text-sm font-semibold text-secondary">Where to?
          <select aria-label="Destination" className={inputCls} value={destId} onChange={e => setDestId(e.target.value)}>
            {landmarks.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select></label>
      </div>
      {recentDestinations.length > 0 && !adminBooking && (
        <div className="flex flex-wrap gap-2 text-sm"><span className="text-secondary font-semibold">Recent:</span>
          {recentDestinations.map((r: any) => <button key={r.name} className={ghostCls} onClick={() => { const l = landmarks.find(x => x.name === r.name); if (l) setDestId(l.id); }}>{r.name}</button>)}
        </div>
      )}
      {/* Vehicle rows: ETA / seats / price */}
      <div className="flex flex-col divide-y divide-subtle border border-subtle rounded-md" role="radiogroup" aria-label="Vehicle">
        {(['okada', 'keke'] as const).map(v => (
          <button key={v} role="radio" aria-checked={vehicle === v} onClick={() => setVehicle(v)}
            className={`min-h-11 flex items-center gap-3 px-3 py-2 text-left ${vehicle === v ? 'bg-brand-soft' : 'bg-surface'}`}>
            {v === 'okada' ? <Bike className="w-6 h-6 text-brand" /> : <Car className="w-6 h-6 text-brand" />}
            <span className="flex-1"><span className="font-bold text-ink capitalize">{v}</span>
              <span className="block text-sm text-secondary">{v === 'okada' ? '1 seat' : '3 seats'} · {etaFor(v) ? `driver about ${etaFor(v)} min away` : 'no driver online now — queue + callback'}</span></span>
            <span className="font-bold tabular-nums text-ink">{naira(estimateFor(v))}</span>
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-2">
        <div className="flex gap-2" role="radiogroup" aria-label="Fare choice">
          <button aria-pressed={fareMode === 'fixed'} className={fareMode === 'fixed' ? btnCls : ghostCls} onClick={() => setFareMode('fixed')}>Fixed {naira(estimate)}</button>
          <button aria-pressed={fareMode === 'propose'} className={fareMode === 'propose' ? btnCls : ghostCls} onClick={() => setFareMode('propose')}>Propose fare</button>
        </div>
        {fareMode === 'propose' && (
          <input aria-label="Proposed fare" type="number" className={inputCls} placeholder={`${naira(bounds.min)} – ${naira(bounds.max)}`}
            value={proposed} onChange={e => setProposed(e.target.value)} />
        )}
        <label className="text-sm font-semibold text-secondary flex items-center gap-2"><CalendarClock className="w-4 h-4" /> Schedule later (optional)
          <input aria-label="Schedule later" type="datetime-local" className={inputCls} value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} /></label>
        <div className="flex gap-2">
          <select aria-label="Add stop" className={inputCls} value={stopId} onChange={e => setStopId(e.target.value)}>
            <option value="">Add a stop (+₦50 each)</option>
            {landmarks.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <button className={ghostCls} onClick={() => { const l = landmarks.find(x => x.id === stopId); if (l && stops.length < 4) setStops([...stops, { name: l.name, lat: l.lat, lng: l.lng }]); }}>Add</button>
        </div>
      </div>
      {stops.length > 0 && <p className="text-sm text-secondary">Stops: {stops.map(s => s.name).join(' → ')} <button className="text-brand font-bold" onClick={() => setStops([])}>Clear</button></p>}
      <div className="flex flex-wrap gap-4 text-sm font-semibold text-ink">
        <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={femalePref} onChange={e => setFemalePref(e.target.checked)} /> Female driver preferred</label>
        <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={luggage} onChange={e => setLuggage(e.target.checked)} /> Luggage (+₦100)</label>
        <label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={parcel} onChange={e => setParcel(e.target.checked)} /> <Package className="w-4 h-4" /> Parcel / send</label>
        {vehicle === 'keke' && !parcel && (
          <label className="flex items-center gap-2">Extra passengers (+₦100 each)
            <select aria-label="Extra passengers" className={inputCls} value={extraPax} onChange={e => setExtraPax(+e.target.value)}>
              <option value={0}>0</option><option value={1}>1</option><option value={2}>2</option>
            </select></label>
        )}
      </div>
      {parcel && (
        <div className="grid sm:grid-cols-2 gap-2">
          <input aria-label="Recipient name" className={inputCls} placeholder="Recipient name" value={recipientName} onChange={e => setRecipientName(e.target.value)} />
          <input aria-label="Recipient phone" className={inputCls} placeholder="Recipient phone" value={recipientPhone} onChange={e => setRecipientPhone(e.target.value)} />
          <select aria-label="Parcel size" className={inputCls} value={parcelSize} onChange={e => setParcelSize(e.target.value)}>
            <option value="small">Small (no surcharge)</option><option value="medium">Medium (+₦100)</option><option value="large">Large (+₦200)</option>
          </select>
          <input aria-label="Parcel description" className={inputCls} placeholder="What is inside?" value={parcelDesc} onChange={e => setParcelDesc(e.target.value)} />
          <p className="text-sm text-secondary sm:col-span-2">Recipient gets a 4-digit handoff PIN from you. Driver must enter it to complete delivery.</p>
        </div>
      )}
      <input aria-label="Callback phone" className={inputCls} placeholder="Callback phone if no driver (optional)" value={callbackPhone} onChange={e => setCallbackPhone(e.target.value)} />
      {notice && <p className="text-sm bg-brand-soft border border-brand rounded-md px-3 py-2" role="status">{notice}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={btnCls} onClick={() => book(adminBooking)}>{parcel ? 'Send parcel' : scheduledAt ? 'Schedule ride' : fareMode === 'propose' ? 'Send fare proposal' : 'Book now'} · {naira(fareMode === 'propose' && proposed ? +proposed : estimate)}</button>
        <a className={ghostCls + ' inline-flex items-center'} href={whatsappLink} target="_blank" rel="noreferrer">Book on WhatsApp</a>
      </div>
    </div>
  );

  if (mode === 'passenger') {
    const myOffers = fareOffers.filter((o: any) => o.status === 'pending');
    return (
      <section className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-4" aria-label="More ride options">
        {bookingForm(false)}
        {activeTrip && (
          <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
            <h3 className="font-bold text-ink flex items-center gap-2"><Shield className="w-5 h-5 text-brand" /> Your trip safety</h3>
            {activeTrip.assignedDriver && (
              <p className="text-lg text-ink">{activeTrip.assignedDriver.fullName} · plate <strong className="text-2xl tabular-nums">{activeTrip.assignedDriver.vehicleReg}</strong> · {activeTrip.assignedDriver.vehicleModel} {activeTrip.assignedDriver.vehicleColor}</p>
            )}
            {activeTrip.ridePin && <p className="text-ink">Ride PIN — tell driver only when you are at the vehicle: <strong className="text-3xl tabular-nums tracking-widest">{activeTrip.ridePin}</strong></p>}
            {activeTrip.recipientPin && <p className="text-ink">Recipient handoff PIN: <strong className="text-2xl tabular-nums tracking-widest">{activeTrip.recipientPin}</strong></p>}
            {shareLink && (
              <div className="flex flex-wrap gap-2">
                <a className={ghostCls + ' inline-flex items-center gap-2'} target="_blank" rel="noreferrer"
                  href={`https://wa.me/?text=${encodeURIComponent(`Follow my UKADA trip live: ${shareLink}`)}`}><Share2 className="w-4 h-4" /> Share trip on WhatsApp</a>
                <button className={ghostCls} onClick={() => navigator.clipboard?.writeText(shareLink)}>Copy live trip link</button>
              </div>
            )}
            {user?.autoShareNight && <p className="text-sm text-secondary">Auto-share at night is on for trusted contacts (8pm–6am).</p>}
          </div>
        )}
        {myOffers.length > 0 && (
          <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
            <h3 className="font-bold text-ink">Driver offers — choose one</h3>
            {myOffers.map((o: any) => (
              <div key={o.id} className="flex flex-wrap items-center gap-3 border border-subtle rounded-md px-3 py-2">
                <span className="flex-1 text-ink"><strong>{o.driverName}</strong> · plate {o.vehicleReg} · <Star className="w-4 h-4 inline" /> {o.driverRating || 'new'} · {o.etaMins ? `${o.etaMins} min away` : 'ETA unknown'}</span>
                <strong className="tabular-nums text-lg">{naira(o.amount)}</strong>
                <button className={btnCls} onClick={() => apiAct(`/trips/${o.tripId}/offers/${o.id}/choose`, {})}>Choose driver</button>
              </div>
            ))}
          </div>
        )}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
            <h3 className="font-bold text-ink">Saved places</h3>
            {savedPlaces.map((p: any) => (
              <p key={p.id} className="flex justify-between text-sm text-ink"><span><strong>{p.label}:</strong> {p.name}</span>
                <button className="text-brand font-bold" onClick={() => apiAct('/saved-places', { deleteId: p.id })}>Remove</button></p>
            ))}
            <div className="flex gap-2">
              <select aria-label="Place label" className={inputCls} value={placeLabel} onChange={e => setPlaceLabel(e.target.value)}>
                <option>Home</option><option>Hostel</option><option>Work</option><option>Custom</option>
              </select>
              <button className={ghostCls} onClick={() => user ? apiAct('/saved-places', { label: placeLabel, name: pickup.name, lat: pickup.lat, lng: pickup.lng }) : setAuthOpen(true)}>Save pickup place</button>
            </div>
          </div>
          <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
            <h3 className="font-bold text-ink flex items-center gap-2"><Users className="w-5 h-5 text-brand" /> Trusted contacts</h3>
            {trustedContacts.map((t: any) => (
              <p key={t.id} className="flex justify-between text-sm text-ink"><span>{t.name} · {t.phone}</span>
                <button className="text-brand font-bold" onClick={() => apiAct('/trusted-contacts', { deleteId: t.id })}>Remove</button></p>
            ))}
            <div className="flex flex-wrap gap-2">
              <input aria-label="Contact name" className={inputCls} placeholder="Name" value={contactName} onChange={e => setContactName(e.target.value)} />
              <input aria-label="Contact phone" className={inputCls} placeholder="Phone" value={contactPhone} onChange={e => setContactPhone(e.target.value)} />
              <button className={ghostCls} onClick={() => user ? apiAct('/trusted-contacts', { name: contactName, phone: contactPhone }) : setAuthOpen(true)}>Add contact</button>
              <label className="flex items-center gap-2 text-sm font-semibold min-h-11">
                <input type="checkbox" checked={!!user?.autoShareNight} onChange={e => apiAct('/trusted-contacts', { autoShareNight: e.target.checked })} />
                Auto-share trips at night</label>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (mode === 'driver') {
    const proposeTrips = trips.filter(t => t.fareMode === 'propose' && t.status === 'searching' && currentDriver && t.vehicleType === currentDriver.vehicleType);
    const assigned = trips.find(t => t.driverId === currentDriver?.id && ['accepted', 'arrived', 'in_progress'].includes(t.status));
    return (
      <section className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-4" aria-label="Driver tools">
        {proposeTrips.map(t => (
          <div key={t.id} className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
            <h3 className="font-bold text-ink">Fare proposal: {t.pickupName} → {t.destinationName}</h3>
            <p className="text-ink">Passenger proposes <strong className="text-xl tabular-nums">{naira(t.proposedFare || 0)}</strong> (estimate {naira(t.estimatedFare)}){t.femaleDriverPreferred ? ' · female driver requested' : ''}{t.tripType === 'parcel' ? ' · parcel' : ''}</p>
            <div className="flex flex-wrap gap-2">
              <button className={btnCls} onClick={() => apiAct(`/trips/${t.id}/offers`, { action: 'accept_proposed' })}>Accept {naira(t.proposedFare || 0)}</button>
              <input aria-label="Counter fare" type="number" className={inputCls + ' max-w-40'} placeholder="Counter ₦" value={counter[t.id] || ''} onChange={e => setCounter({ ...counter, [t.id]: e.target.value })} />
              <button className={ghostCls} onClick={() => apiAct(`/trips/${t.id}/offers`, { amount: +counter[t.id] })}>Send counter</button>
            </div>
          </div>
        ))}
        {assigned && (
          <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-3">
            <h3 className="font-bold text-ink">Trip PIN & delivery</h3>
            {assigned.status === 'arrived' && (
              <div className="flex flex-wrap gap-2">
                <input aria-label="Ride PIN" inputMode="numeric" maxLength={4} className={inputCls + ' max-w-40 text-xl tracking-widest'} placeholder="Ride PIN" value={pinInput} onChange={e => setPinInput(e.target.value)} />
                <button className={btnCls} onClick={() => c.startTrip(assigned.id, pinInput)}>Start with PIN</button>
              </div>
            )}
            {assigned.tripType === 'parcel' && assigned.status === 'in_progress' && (
              <div className="flex flex-wrap gap-2 items-center">
                <input aria-label="Recipient PIN" inputMode="numeric" maxLength={4} className={inputCls + ' max-w-40 text-xl tracking-widest'} placeholder="Recipient PIN" value={recipientPinInput} onChange={e => setRecipientPinInput(e.target.value)} />
                <label className={ghostCls + ' inline-flex items-center cursor-pointer'}>Proof photo
                  <input type="file" accept="image/*" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (f) setProofPhoto(await compressImage(f)); }} /></label>
                {proofPhoto && <span className="text-sm text-secondary">Photo ready</span>}
                <button className={btnCls} onClick={() => apiAct(`/trips/${assigned.id}/deliver`, { recipientPin: recipientPinInput, photo: proofPhoto })}>Deliver parcel</button>
              </div>
            )}
          </div>
        )}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
            <h3 className="font-bold text-ink flex items-center gap-2"><Shield className="w-5 h-5 text-brand" /> Safety & documents</h3>
            <p className="text-sm text-ink">Safety score: <strong>{currentDriver?.safetyScore ?? 'not enough GPS samples yet'}</strong>{currentDriver?.safetySamples ? ` from ${currentDriver.safetySamples} sample(s)` : ''}. Possible/review only — not proof.</p>
            <p className="text-sm text-secondary">Helmet: {currentDriver?.helmetConfirmedAt ? `confirmed ${new Date(currentDriver.helmetConfirmedAt).toLocaleString()}` : 'confirm checklist when going online'}.</p>
            {currentDriver?.documentStates && <p className="text-sm text-ink">Licence: {currentDriver.documentStates.licence} · Insurance: {currentDriver.documentStates.insurance} · Vehicle papers: {currentDriver.documentStates.vehiclePapers}</p>}
            {safetyEvents.slice(0, 3).map((e: any) => <p key={e.id} className="text-sm text-secondary">{new Date(e.createdAt).toLocaleString()} · {Math.round(e.speedKmh)} km/h · {e.note}</p>)}
            <div className="grid gap-2">
              <select aria-label="Gender (optional, self-declared)" className={inputCls} value={gender} onChange={e => setGender(e.target.value)}>
                <option value="">Gender (optional, self-declared)</option><option value="female">Female</option><option value="male">Male</option>
              </select>
              <label className="text-sm font-semibold text-secondary">Licence expiry<input aria-label="Licence expiry" type="date" className={inputCls} value={licenceExpiry} onChange={e => setLicenceExpiry(e.target.value)} /></label>
              <label className="text-sm font-semibold text-secondary">Insurance expiry<input aria-label="Insurance expiry" type="date" className={inputCls} value={insuranceExpiry} onChange={e => setInsuranceExpiry(e.target.value)} /></label>
              <label className="text-sm font-semibold text-secondary">Vehicle papers expiry<input aria-label="Vehicle papers expiry" type="date" className={inputCls} value={papersExpiry} onChange={e => setPapersExpiry(e.target.value)} /></label>
              <button className={ghostCls} onClick={() => apiAct('/driver/profile', { gender, licenceExpiry, insuranceExpiry, vehiclePapersExpiry: papersExpiry })}>Save profile & documents</button>
            </div>
          </div>
          <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
            <h3 className="font-bold text-ink flex items-center gap-2"><Wallet className="w-5 h-5 text-brand" /> Payout</h3>
            <p className="text-ink">Wallet balance: <strong className="tabular-nums">{naira(walletBalance)}</strong></p>
            <input aria-label="Payout amount" type="number" className={inputCls} placeholder="Amount ₦" value={payoutAmount} onChange={e => setPayoutAmount(e.target.value)} />
            <input aria-label="Payout destination" className={inputCls} placeholder="Bank / account details" value={payoutDest} onChange={e => setPayoutDest(e.target.value)} />
            <button className={btnCls} onClick={() => apiAct('/driver/payout-requests', { amount: +payoutAmount, destination: payoutDest })}>Request payout</button>
            {payoutRequests.map((p: any) => <p key={p.id} className="text-sm text-ink">{naira(p.amount)} · {p.status} · {new Date(p.createdAt).toLocaleDateString()}</p>)}
          </div>
        </div>
      </section>
    );
  }

  // Admin
  const expiring = drivers.filter((d: any) => d.documentStates && Object.values(d.documentStates).some((x: any) => x === 'expired' || x === 'expiring_soon'));
  return (
    <section className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-4" aria-label="Control tools">
      {bookingForm(true)}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
          <h3 className="font-bold text-ink flex items-center gap-2"><Phone className="w-5 h-5 text-brand" /> Callback / no-driver queue</h3>
          {callbackRequests.length === 0 && <p className="text-sm text-secondary">Queue is empty.</p>}
          {callbackRequests.map((r: any) => (
            <div key={r.id} className="border border-subtle rounded-md px-3 py-2 text-sm text-ink flex flex-wrap gap-2 items-center">
              <span className="flex-1"><strong>{r.name}</strong> {r.phone} · {r.pickupName} → {r.destinationName} · {r.channel} · {r.status}</span>
              {['called', 'booked', 'closed'].map(st => (
                <button key={st} className={ghostCls} onClick={() => apiAct(`/admin/callback-requests/${r.id}/status`, { status: st })}>{st}</button>
              ))}
            </div>
          ))}
        </div>
        <div className="bg-surface border border-subtle rounded-md p-4 flex flex-col gap-2">
          <h3 className="font-bold text-ink flex items-center gap-2"><Wallet className="w-5 h-5 text-brand" /> Payout requests</h3>
          {payoutRequests.length === 0 && <p className="text-sm text-secondary">No payout requests.</p>}
          {payoutRequests.map((p: any) => (
            <div key={p.id} className="border border-subtle rounded-md px-3 py-2 text-sm text-ink flex flex-wrap gap-2 items-center">
              <span className="flex-1"><strong>{p.driverName}</strong> {p.driverCode} · {naira(p.amount)} · {p.destination} · {p.status}</span>
              {p.status === 'pending' && <>
                <button className={btnCls} onClick={() => apiAct(`/admin/payout-requests/${p.id}/approve`, {})}>Approve</button>
                <button className={ghostCls} onClick={() => apiAct(`/admin/payout-requests/${p.id}/reject`, {})}>Reject</button></>}
              {p.status === 'approved' && <button className={ghostCls} onClick={() => apiAct(`/admin/payout-requests/${p.id}/paid`, {})}>Mark paid</button>}
            </div>
          ))}
          <h3 className="font-bold text-ink mt-2 flex items-center gap-2"><Clock className="w-5 h-5 text-brand" /> Document expiry & safety review</h3>
          {expiring.length === 0 && <p className="text-sm text-secondary">No expired / expiring-soon documents recorded.</p>}
          {expiring.map((d: any) => <p key={d.id} className="text-sm text-ink">{d.fullName} ({d.driverCode}): licence {d.documentStates.licence}, insurance {d.documentStates.insurance}, papers {d.documentStates.vehiclePapers}</p>)}
          {safetyEvents.filter((e: any) => e.speedKmh > 60).slice(0, 5).map((e: any) => (
            <p key={e.id} className="text-sm text-secondary">Possible high speed {Math.round(e.speedKmh)} km/h · {new Date(e.createdAt).toLocaleString()} · possible/review, not proof.</p>
          ))}
        </div>
      </div>
    </section>
  );
};
