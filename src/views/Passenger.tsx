import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import BookingForm from '../components/BookingForm';
import Map from '../components/Map';
import TripCard, { type Ctx } from '../components/TripCard';
import { Btn, Empty, Field, Section } from '../components/ui';
import type { Draft } from '../lib/draft';
import { ACTIVE_STATUSES, naira } from '../lib/logic.mjs';

export default function Passenger({ ctx, draft, setDraft, book, busy }: {
  ctx: Ctx; draft: Draft; setDraft: (d: Draft) => void; book: () => void; busy: boolean;
}) {
  const { boot } = ctx;
  const active = boot.trips.filter((t) => ACTIVE_STATUSES.includes(t.status));
  const history = boot.trips.filter((t) => !ACTIVE_STATUSES.includes(t.status));
  const [place, setPlace] = useState({ label: 'Home', name: '' });
  const [contact, setContact] = useState({ name: '', phone: '' });
  const [callback, setCallback] = useState({ name: boot.user?.name || '', phone: boot.user?.phone || '' });
  const offersFor = (tripId: string) => boot.fareOffers.filter((o) => o.tripId === tripId && o.status === 'pending');

  return (
    <div className="layout-2col">
      <div className="stack">
        <Section title="Book a ride or send a parcel">
          <BookingForm boot={boot} draft={draft} setDraft={setDraft} onBook={book} busy={busy} />
        </Section>
        <Section title="Saved places">
          {boot.savedPlaces.length === 0 && <Empty title="No saved places yet" body="Save Home, Hostel or Work for one-tap booking." />}
          {boot.savedPlaces.map((s) => (
            <div className="row-between list-row" key={s.id}>
              <button type="button" className="link-btn" onClick={() => setDraft({ ...draft, destination: { name: s.name, lat: s.lat, lng: s.lng } })}>
                {s.label}: {s.name}
              </button>
              <button type="button" className="icon-btn" aria-label={`Delete ${s.label}`}
                onClick={() => ctx.act('/saved-places', { deleteId: s.id }, 'Saved place deleted.')}><Trash2 size={18} /></button>
            </div>
          ))}
          <form className="row wrap" onSubmit={(e) => { e.preventDefault();
            ctx.act('/saved-places', { label: place.label, name: place.name || draft.destination.name, lat: draft.destination.lat, lng: draft.destination.lng }, 'Place saved.'); }}>
            <select aria-label="Label" value={place.label} onChange={(e) => setPlace({ ...place, label: e.target.value })}>
              <option>Home</option><option>Hostel</option><option>Work</option><option>School</option><option>Other</option>
            </select>
            <input aria-label="Place name" placeholder={draft.destination.name} value={place.name} onChange={(e) => setPlace({ ...place, name: e.target.value })} />
            <Btn type="submit" variant="soft">Save destination</Btn>
          </form>
        </Section>
        <Section title="Trusted contacts">
          <p className="muted">People you share live trips with. Auto-share at night only stores your choice — you still tap Share/WhatsApp on the trip.</p>
          {boot.trustedContacts.map((c) => (
            <div className="row-between list-row" key={c.id}><span>{c.name} · {c.phone}</span>
              <button type="button" className="icon-btn" aria-label={`Delete ${c.name}`}
                onClick={() => ctx.act('/trusted-contacts', { deleteId: c.id }, 'Contact deleted.')}><Trash2 size={18} /></button>
            </div>
          ))}
          <form className="row wrap" onSubmit={(e) => { e.preventDefault(); ctx.act('/trusted-contacts', contact, 'Trusted contact saved.'); setContact({ name: '', phone: '' }); }}>
            <input aria-label="Contact name" placeholder="Name" required value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
            <input aria-label="Contact phone" placeholder="Phone" required value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
            <Btn type="submit" variant="soft">Add contact</Btn>
          </form>
          <label className="check"><input type="checkbox" checked={!!boot.user?.autoShareNight}
            onChange={(e) => ctx.act('/trusted-contacts', { autoShareNight: e.target.checked }, 'Night auto-share preference saved.')} />
            Remind me to share trips at night (8pm–6am)</label>
        </Section>
        <Section title="No driver online? Request a callback">
          <form className="row wrap" onSubmit={(e) => { e.preventDefault();
            ctx.act('/callback-requests', { ...callback, pickupName: draft.pickup.name, destinationName: draft.destination.name, vehicleType: draft.vehicleType }, 'Callback requested. Control will call you.'); }}>
            <input aria-label="Your name" placeholder="Your name" required value={callback.name} onChange={(e) => setCallback({ ...callback, name: e.target.value })} />
            <input aria-label="Your phone" placeholder="Phone" required value={callback.phone} onChange={(e) => setCallback({ ...callback, phone: e.target.value })} />
            <Btn type="submit" variant="soft">Request callback</Btn>
          </form>
          {boot.whatsappBookingNumber && (
            <a className="btn btn-ghost" target="_blank" rel="noreferrer"
              href={`https://wa.me/${boot.whatsappBookingNumber.replace(/\D/g, '')}?text=${encodeURIComponent(`UKADA booking: ${draft.pickup.name} to ${draft.destination.name}, ${draft.vehicleType}`)}`}>
              Book on WhatsApp</a>
          )}
        </Section>
      </div>

      <div className="stack">
        <Map height={300} points={[
          { ...draft.pickup, kind: 'pickup' }, ...draft.stops.map((s) => ({ ...s, kind: 'stop' as const })),
          { ...draft.destination, kind: 'destination' },
          ...(active[0]?.assignedDriver ? [{ name: active[0].assignedDriver.fullName, lat: active[0].assignedDriver.currentLat, lng: active[0].assignedDriver.currentLng, kind: 'driver' as const }] : []),
        ]} />
        <Section title="Your active trip">
          {active.length === 0 && <Empty title="No active trip" body="Book on the left. When a driver accepts, their plate, PIN and live status appear here." />}
          {active.map((t) => (
            <TripCard key={t.id} trip={t} ctx={ctx}>
              {offersFor(t.id).length > 0 && (
                <div className="offers"><strong>Driver offers — choose one</strong>
                  {offersFor(t.id).map((o) => (
                    <div className="row-between list-row" key={o.id}>
                      <span>{o.driverName} · ★ {o.driverRating || 'new'} · {o.vehicleReg}{o.etaMins ? ` · ~${o.etaMins} mins away` : ''}</span>
                      <Btn onClick={() => ctx.act(`/trips/${t.id}/offers/${o.id}/choose`, {}, 'Driver chosen. They are coming.')}>{naira(o.amount)}</Btn>
                    </div>
                  ))}
                </div>
              )}
              {t.fareMode === 'propose' && !t.driverId && offersFor(t.id).length === 0 && (
                <p className="notice">Waiting for drivers to accept {naira(t.proposedFare || t.finalFare)} or counter. Offers appear here.</p>
              )}
              <div className="row wrap">
                {t.paymentStatus !== 'paid_cash' && t.status === 'completed' && (
                  <Btn variant="soft" onClick={() => ctx.act(`/trips/${t.id}/pay`, {}, 'Marked paid. Thank you.')}>I paid the driver</Btn>)}
                <Btn variant="danger" onClick={() => { const r = prompt('Cancel reason?'); if (r !== null) ctx.act(`/trips/${t.id}/cancel`, { reason: r || 'Cancelled by passenger' }, 'Trip cancelled.'); }}>Cancel trip</Btn>
              </div>
            </TripCard>
          ))}
        </Section>
        <Section title="Trip history">
          {history.length === 0 && <Empty title="No past trips yet" />}
          {history.map((t) => <TripCard key={t.id} trip={t} ctx={ctx} />)}
        </Section>
      </div>
    </div>
  );
}
