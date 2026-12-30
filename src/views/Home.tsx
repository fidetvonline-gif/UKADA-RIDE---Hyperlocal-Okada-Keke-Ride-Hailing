import { useState } from 'react';
import { Bike, Car, MapPin, Package, ShieldCheck } from 'lucide-react';
import BookingForm from '../components/BookingForm';
import Map from '../components/Map';
import type { Ctx } from '../components/TripCard';
import { Btn, Section } from '../components/ui';
import type { Draft } from '../lib/draft';

export default function Home({ ctx, draft, setDraft, book, busy }: {
  ctx: Ctx; draft: Draft; setDraft: (d: Draft) => void; book: () => void; busy: boolean;
}) {
  const { boot } = ctx;
  const [pickMode, setPickMode] = useState<'pickup' | 'destination'>('destination');
  const online = boot.drivers.filter((d) => d.availability === 'online');
  const onPick = (lat: number, lng: number) => {
    const place = { name: pickMode === 'pickup' ? 'Pickup pin on map' : 'Destination pin on map', lat, lng };
    setDraft({ ...draft, [pickMode]: place });
    ctx.toast(`${pickMode === 'pickup' ? 'Pickup' : 'Destination'} pin set. Choose a landmark if you prefer a named place.`);
  };
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>Okada and keke rides in Ukana, priced upfront.</h1>
          <p>Book from Federal Polytechnic Ukana, Ikot Ideh Market, Ikot Ekpene and around Essien Udim.
            See the fare before you ride, know your driver and plate, pay cash or transfer.</p>
          <ul className="hero-points">
            <li><Bike size={18} /> Okada from ₦250 · 1 passenger</li>
            <li><Car size={18} /> Keke from ₦400 · up to 3 passengers</li>
            <li><Package size={18} /> Send parcels with recipient PIN</li>
            <li><ShieldCheck size={18} /> Ride PIN, share trip, SOS to Control</li>
          </ul>
          <p className="muted">{online.length > 0
            ? `${online.length} driver${online.length === 1 ? '' : 's'} online now.`
            : 'No driver is online this minute — book anyway and Control gets a callback request, or schedule for later.'}</p>
          <div className="row wrap">
            <Btn variant="soft" onClick={() => ctx.go('drive')}>Become a driver</Btn>
            {boot.whatsappBookingNumber && (
              <a className="btn btn-ghost" target="_blank" rel="noreferrer"
                href={`https://wa.me/${boot.whatsappBookingNumber.replace(/\D/g, '')}?text=${encodeURIComponent('UKADA booking: I need a ride')}`}>Book on WhatsApp</a>
            )}
          </div>
          <img className="hero-img" src="/assets/images/okada-pickup.jpg" alt="Okada rider picking up a passenger in Akwa Ibom" loading="lazy" />
        </div>
        <div className="hero-book card">
          <h2>Book now</h2>
          <BookingForm boot={boot} draft={draft} setDraft={setDraft} onBook={book} busy={busy} />
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2><MapPin size={20} /> Your route on the map</h2>
          <div className="seg small" role="tablist" aria-label="Map tap sets">
            <button type="button" className={pickMode === 'pickup' ? 'on' : ''} onClick={() => setPickMode('pickup')}>Tap sets pickup</button>
            <button type="button" className={pickMode === 'destination' ? 'on' : ''} onClick={() => setPickMode('destination')}>Tap sets destination</button>
          </div>
        </div>
        <Map height={380} onPick={onPick} pickMode={pickMode} points={[
          { ...draft.pickup, kind: 'pickup' }, ...draft.stops.map((s) => ({ ...s, kind: 'stop' as const })),
          { ...draft.destination, kind: 'destination' },
          ...online.map((d) => ({ name: `${d.fullName} (${d.vehicleReg})`, lat: d.currentLat, lng: d.currentLng, kind: 'driver' as const })),
        ]} />
        <p className="muted">Green P = pickup · Red D = destination · Blue R = online driver. Map © OpenStreetMap contributors.</p>
      </section>

      <div className="grid3">
        <Section title="1. Choose places">
          <p>Pick landmarks you know — Poly gate, market, hospital, motor park — or use GPS / tap the map.</p>
        </Section>
        <Section title="2. Agree the fare">
          <p>Take the fixed fare, or propose your own and choose from driver offers. No surprise price at arrival.</p>
        </Section>
        <Section title="3. Ride with PIN">
          <p>Check the plate, give the driver your 4-digit ride PIN, share the trip live, pay cash or transfer.</p>
        </Section>
      </div>

      <div className="grid2">
        <figure className="photo-card">
          <img src="/assets/images/keke-boarding.jpg" alt="Passengers boarding a keke" loading="lazy" />
          <figcaption>Keke for market runs, family trips and loads — luggage and extra passengers priced openly.</figcaption>
        </figure>
        <figure className="photo-card">
          <img src="/assets/images/riders-team.jpg" alt="UKADA riders" loading="lazy" />
          <figcaption>Local riders, verified by Control. <button type="button" className="link-btn" onClick={() => ctx.go('drive')}>Join as a driver</button></figcaption>
        </figure>
      </div>

      <Section title="Popular places">
        <div className="chip-row">
          {boot.landmarks.map((l) => (
            <button key={l.id} type="button" className="chip"
              onClick={() => { setDraft({ ...draft, destination: l }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              {l.name}
            </button>
          ))}
        </div>
      </Section>
    </>
  );
}
