import { useMemo, useState } from 'react';
import { ArrowUpDown, Bike, Car, LocateFixed, Package, Plus, Trash2 } from 'lucide-react';
import type { Bootstrap } from '../lib/api';
import type { Draft } from '../lib/draft';
import { estimateFare, naira, proposeBounds, routeKm, surchargeFor, validateDraft, type Place } from '../lib/logic.mjs';
import { Btn, Field } from './ui';

export function PlaceSelect({ label, value, places, onChange }: { label: string; value: Place; places: Place[]; onChange: (p: Place) => void }) {
  const known = places.some((p) => p.name === value.name);
  return (
    <Field label={label}>
      <select aria-label={label} value={known ? value.name : '__custom'} onChange={(e) => {
        const p = places.find((x) => x.name === e.target.value); if (p) onChange(p);
      }}>
        {!known && <option value="__custom">{value.name} (map pin)</option>}
        {places.map((p) => <option key={p.id || p.name} value={p.name}>{p.name}{p.area ? ` — ${p.area}` : ''}</option>)}
      </select>
    </Field>
  );
}

export default function BookingForm({ boot, draft, setDraft, onBook, busy, compact, adminMode }: {
  boot: Bootstrap; draft: Draft; setDraft: (d: Draft) => void;
  onBook: () => void; busy: boolean; compact?: boolean; adminMode?: boolean;
}) {
  const [more, setMore] = useState(false);
  const places: Place[] = useMemo(() => {
    const extra = [...boot.savedPlaces.map((s) => ({ id: s.id, name: `${s.label}: ${s.name}`, lat: s.lat, lng: s.lng })),
      ...boot.recentDestinations.map((r) => ({ name: r.name, lat: r.lat, lng: r.lng }))];
    const seen = new Set<string>();
    return [...boot.landmarks, ...extra].filter((p) => !seen.has(p.name) && seen.add(p.name));
  }, [boot]);
  const rule = boot.fareRules.find((f) => f.vehicleType === draft.vehicleType);
  const km = routeKm([draft.pickup, ...draft.stops, draft.destination]);
  const surcharge = surchargeFor(draft);
  const estimate = estimateFare(rule, km, surcharge);
  const bounds = proposeBounds(rule, estimate);
  const error = validateDraft(draft);
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const proposed = draft.proposedFare || estimate;

  const useGps = () => {
    if (!navigator.geolocation) return alert('GPS is not available on this device. Choose a landmark instead.');
    navigator.geolocation.getCurrentPosition(
      (pos) => set({ pickup: { name: 'My current location', lat: pos.coords.latitude, lng: pos.coords.longitude } }),
      () => alert('Could not get your location. Choose a landmark pickup instead.'),
      { timeout: 10000 });
  };

  return (
    <form className="booking" onSubmit={(e) => { e.preventDefault(); if (!error) onBook(); }}>
      <div className="seg" role="tablist" aria-label="Trip type">
        <button type="button" role="tab" aria-selected={draft.tripType === 'ride'} className={draft.tripType === 'ride' ? 'on' : ''} onClick={() => set({ tripType: 'ride' })}><Bike size={18} /> Ride</button>
        <button type="button" role="tab" aria-selected={draft.tripType === 'parcel'} className={draft.tripType === 'parcel' ? 'on' : ''} onClick={() => set({ tripType: 'parcel' })}><Package size={18} /> Send parcel</button>
      </div>

      <PlaceSelect label="Pickup" value={draft.pickup} places={places} onChange={(pickup) => set({ pickup })} />
      <div className="row-between">
        <button type="button" className="link-btn" onClick={useGps}><LocateFixed size={16} /> Use my GPS location</button>
        <button type="button" className="link-btn" aria-label="Swap pickup and destination" onClick={() => set({ pickup: draft.destination, destination: draft.pickup })}>
          <ArrowUpDown size={16} /> Swap
        </button>
      </div>
      {draft.stops.map((s, i) => (
        <div className="stop-row" key={i}>
          <PlaceSelect label={`Stop ${i + 1} (+₦50)`} value={s} places={places}
            onChange={(p) => set({ stops: draft.stops.map((x, j) => (j === i ? p : x)) })} />
          <button type="button" className="icon-btn" aria-label={`Remove stop ${i + 1}`}
            onClick={() => set({ stops: draft.stops.filter((_, j) => j !== i) })}><Trash2 size={18} /></button>
        </div>
      ))}
      <PlaceSelect label="Destination" value={draft.destination} places={places} onChange={(destination) => set({ destination })} />
      {draft.stops.length < 4 && (
        <button type="button" className="link-btn" onClick={() => set({ stops: [...draft.stops, places[0] || draft.pickup] })}>
          <Plus size={16} /> Add a stop
        </button>
      )}

      <div className="vehicle-rows" role="radiogroup" aria-label="Vehicle">
        {(['okada', 'keke'] as const).map((v) => {
          const r = boot.fareRules.find((f) => f.vehicleType === v);
          const fare = estimateFare(r, km, surchargeFor({ ...draft, vehicleType: v }));
          return (
            <button key={v} type="button" role="radio" aria-checked={draft.vehicleType === v}
              className={`vehicle-row ${draft.vehicleType === v ? 'on' : ''}`} onClick={() => set({ vehicleType: v })}>
              {v === 'okada' ? <Bike size={26} /> : <Car size={26} />}
              <span className="vehicle-meta"><strong>{v === 'okada' ? 'Okada' : 'Keke'}</strong>
                <small>{v === 'okada' ? '1 passenger · from ₦250' : 'Up to 3 passengers · from ₦400'}</small></span>
              <span className="fare">{naira(fare)}</span>
            </button>
          );
        })}
      </div>
      <p className="muted">{km.toFixed(1)} km · about {Math.max(3, Math.round(km * 4))} mins{surcharge ? ` · includes ${naira(surcharge)} extras` : ''}. Pay cash or transfer to the driver.</p>

      <div className="seg" role="tablist" aria-label="Fare mode">
        <button type="button" role="tab" aria-selected={draft.fareMode === 'fixed'} className={draft.fareMode === 'fixed' ? 'on' : ''} onClick={() => set({ fareMode: 'fixed' })}>Fixed fare {naira(estimate)}</button>
        <button type="button" role="tab" aria-selected={draft.fareMode === 'propose'} className={draft.fareMode === 'propose' ? 'on' : ''} onClick={() => set({ fareMode: 'propose', proposedFare: estimate })}>Propose fare</button>
      </div>
      {draft.fareMode === 'propose' && (
        <Field label={`Your offer (${naira(bounds.min)} – ${naira(bounds.max)})`} hint="Drivers accept or counter. You choose the offer you like.">
          <input type="number" step={50} min={bounds.min} max={bounds.max} value={proposed}
            onChange={(e) => set({ proposedFare: +e.target.value })} aria-label="Proposed fare in naira" />
        </Field>
      )}

      {draft.tripType === 'parcel' && (
        <div className="grid2">
          <Field label="Recipient name"><input value={draft.recipientName} onChange={(e) => set({ recipientName: e.target.value })} required /></Field>
          <Field label="Recipient phone"><input value={draft.recipientPhone} onChange={(e) => set({ recipientPhone: e.target.value })} inputMode="tel" required /></Field>
          <Field label="Parcel size">
            <select value={draft.parcelSize} onChange={(e) => set({ parcelSize: e.target.value as Draft['parcelSize'] })}>
              <option value="small">Small (documents, food)</option><option value="medium">Medium (+₦100)</option><option value="large">Large (+₦200)</option>
            </select>
          </Field>
          <Field label="What is it?"><input value={draft.parcelDescription} onChange={(e) => set({ parcelDescription: e.target.value })} placeholder="e.g. Folder of documents" /></Field>
        </div>
      )}

      {adminMode && (
        <div className="grid2">
          <Field label="Caller name"><input value={draft.passengerName} onChange={(e) => set({ passengerName: e.target.value })} required /></Field>
          <Field label="Caller phone"><input value={draft.passengerPhone} onChange={(e) => set({ passengerPhone: e.target.value })} inputMode="tel" required /></Field>
          <Field label="Channel">
            <select value={draft.bookingChannel} onChange={(e) => set({ bookingChannel: e.target.value as Draft['bookingChannel'] })}>
              <option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option>
            </select>
          </Field>
        </div>
      )}

      {!compact && (
        <>
          <button type="button" className="link-btn" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'Hide options' : 'More options: schedule, luggage, female driver'}
          </button>
          {more && (
            <div className="options">
              <Field label="Schedule for later (optional)">
                <input type="datetime-local" value={draft.scheduledAt} onChange={(e) => set({ scheduledAt: e.target.value })} />
              </Field>
              <label className="check"><input type="checkbox" checked={draft.luggage} onChange={(e) => set({ luggage: e.target.checked })} /> Luggage / load (+₦100)</label>
              {draft.vehicleType === 'keke' && (
                <Field label="Extra passengers (+₦100 each)">
                  <select value={draft.extraPassengers} onChange={(e) => set({ extraPassengers: +e.target.value })}>
                    <option value={0}>None</option><option value={1}>1 extra</option><option value={2}>2 extra</option>
                  </select>
                </Field>
              )}
              <label className="check"><input type="checkbox" checked={draft.femaleDriverPreferred} onChange={(e) => set({ femaleDriverPreferred: e.target.checked })} /> Female driver preferred</label>
              <Field label="Callback phone (if no driver is online)">
                <input value={draft.callbackPhone} onChange={(e) => set({ callbackPhone: e.target.value })} inputMode="tel" placeholder="0803…" />
              </Field>
            </div>
          )}
        </>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      <Btn type="submit" disabled={busy || !!error} className="btn btn-primary btn-big">
        {busy ? 'Booking…' : draft.tripType === 'parcel' ? `Send parcel · ${naira(draft.fareMode === 'propose' ? proposed : estimate)}`
          : draft.scheduledAt ? `Schedule ride · ${naira(draft.fareMode === 'propose' ? proposed : estimate)}`
          : `Book ${draft.vehicleType} · ${naira(draft.fareMode === 'propose' ? proposed : estimate)}`}
      </Btn>
    </form>
  );
}
