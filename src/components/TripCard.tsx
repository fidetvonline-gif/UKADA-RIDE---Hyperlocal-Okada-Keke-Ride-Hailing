import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Phone, Share2, ShieldAlert, Star } from 'lucide-react';
import { api, fmtDate, type Bootstrap, type Trip } from '../lib/api';
import { naira } from '../lib/logic.mjs';
import { Avatar, Badge, Btn } from './ui';

export interface Ctx {
  boot: Bootstrap;
  act: (path: string, body: unknown, okMsg?: string) => Promise<any>;
  toast: (msg: string) => void;
  go: (view: string) => void;
}

export function ChatBox({ trip, ctx }: { trip: Trip; ctx: Ctx }) {
  const [items, setItems] = useState<any[]>([]);
  const [text, setText] = useState('');
  const load = () => api(`/trips/${trip.id}/messages`).then((d) => setItems(d.items)).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 6000); return () => clearInterval(t); }, [trip.id]);
  const send = async () => {
    if (!text.trim()) return;
    await api(`/trips/${trip.id}/messages`, { body: text.trim() }); setText(''); load();
  };
  const call = async (kind: string) => {
    await api(`/trips/${trip.id}/call-signals`, { kind, payload: { at: new Date().toISOString() } });
    ctx.toast(kind === 'ring' ? 'Ringing sent. If there is no answer, use chat or the phone number shown.' : 'Call ended.');
  };
  return (
    <div className="chat">
      <div className="chat-log" aria-live="polite">
        {items.length === 0 && <p className="muted">No messages yet. Say where exactly you are standing.</p>}
        {items.map((m) => (
          <div key={m.id} className={`bubble ${m.sender_id === ctx.boot.user?.id ? 'mine' : ''}`}>
            <small>{m.sender_role}</small>{m.body}
          </div>
        ))}
      </div>
      <div className="row">
        <input aria-label="Message" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Message…" />
        <Btn onClick={send}><MessageCircle size={18} /> Send</Btn>
        <Btn variant="soft" onClick={() => call('ring')} aria-label="Ring in app"><Phone size={18} /> Ring</Btn>
      </div>
    </div>
  );
}

export default function TripCard({ trip, ctx, children }: { trip: Trip; ctx: Ctx; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const d = trip.assignedDriver;
  const shareUrl = trip.shareToken ? `${location.origin}/?share=${trip.shareToken}` : '';
  const share = async () => {
    const text = `Follow my UKADA trip: ${trip.pickupName} to ${trip.destinationName}. ${shareUrl}`;
    if (navigator.share) { try { await navigator.share({ title: 'UKADA trip', text, url: shareUrl }); return; } catch { /* fall through */ } }
    await navigator.clipboard?.writeText(shareUrl).catch(() => {});
    ctx.toast('Trip link copied. Send it to someone you trust.');
  };
  const sos = async () => {
    const msg = prompt('SOS / safety report — what is happening? Control will see this immediately.');
    if (!msg) return;
    await ctx.act('/complaints', { tripId: trip.id, category: 'sos', message: msg, phone: ctx.boot.user?.phone }, 'SOS sent to UKADA Control.');
  };
  return (
    <article className="trip">
      <div className="row-between">
        <strong>{trip.tripType === 'parcel' ? 'Parcel' : trip.vehicleType === 'okada' ? 'Okada' : 'Keke'} · {naira(trip.finalFare)}</strong>
        <Badge status={trip.status} />
      </div>
      <p className="route">{trip.pickupName} → {trip.stops?.map((s) => s.name + ' → ').join('')}{trip.destinationName}</p>
      <p className="muted">{trip.distanceKm} km · {trip.durationMins} mins · {fmtDate(trip.scheduledAt || trip.createdAt)}
        {trip.fareMode === 'propose' ? ` · proposed ${naira(trip.proposedFare || trip.finalFare)}` : ''} · {trip.paymentStatus === 'paid_cash' ? 'Paid cash' : 'Pay driver cash/transfer'}</p>
      {d && (
        <div className="driver-card">
          <Avatar name={d.fullName} src={d.photoUrl} size={52} />
          <div>
            <strong>{d.fullName}</strong> <span className="muted">{d.driverCode} · ★ {d.rating || 'new'} · {d.totalTrips} trips</span>
            <div className="plate">{d.vehicleReg}</div>
            <small>{d.vehicleModel} {d.vehicleColor} · <a href={`tel:${d.phone}`}>{d.phone}</a></small>
          </div>
        </div>
      )}
      {!d && ['searching', 'manual_dispatch', 'requested'].includes(trip.status) && (
        <p className="notice">No driver assigned yet. Control can also dispatch manually — keep this page open, it updates itself.</p>
      )}
      {trip.ridePin && ['accepted', 'arrived'].includes(trip.status) && trip.tripType === 'ride' && (
        <div className="pin-box">Ride PIN — tell only your driver: <strong>{trip.ridePin}</strong></div>
      )}
      {trip.tripType === 'parcel' && trip.recipientPin && trip.status !== 'completed' && (
        <div className="pin-box">Recipient PIN — give to {trip.recipientName}: <strong>{trip.recipientPin}</strong></div>
      )}
      {children}
      <div className="row wrap">
        {shareUrl && <Btn variant="soft" onClick={share}><Share2 size={16} /> Share trip</Btn>}
        {shareUrl && <a className="btn btn-ghost" target="_blank" rel="noreferrer"
          href={`https://wa.me/?text=${encodeURIComponent(`Follow my UKADA trip: ${shareUrl}`)}`}>WhatsApp</a>}
        <Btn variant="danger" onClick={sos}><ShieldAlert size={16} /> SOS</Btn>
        <Btn variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Hide chat' : 'Chat / ring'}</Btn>
      </div>
      {open && <ChatBox trip={trip} ctx={ctx} />}
      {trip.status === 'completed' && !trip.passengerRating && ctx.boot.user?.role === 'passenger' && (
        <div className="rate">
          <span>Rate this trip:</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className="icon-btn" aria-label={`${n} stars`} onClick={() => setRating(n)}>
              <Star size={22} fill={n <= rating ? '#D97706' : 'none'} color="#D97706" />
            </button>
          ))}
          <input aria-label="Feedback" value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Feedback (optional)" />
          <Btn onClick={() => ctx.act(`/trips/${trip.id}/rate`, { rating, feedback }, 'Thanks for rating.')}>Submit</Btn>
        </div>
      )}
      {trip.passengerRating ? <p className="muted">You rated {trip.passengerRating}★{trip.passengerFeedback ? ` — ${trip.passengerFeedback}` : ''}</p> : null}
    </article>
  );
}
