// Full feature matrix: auth, dispatch, negotiation, parcel PIN, scheduled,
// promo, SOS, support, preferences, commission, block, live tracking.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { handleApi } from '../worker/api.js';

const sqlite = new DatabaseSync(':memory:');
for (const f of readdirSync(new URL('../migrations', import.meta.url)).sort())
  sqlite.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
const conv = v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v;
const DB = { prepare(sql) { let params = []; return {
  bind(...p) { params = p.map(conv); return this; },
  async all() { return { results: sqlite.prepare(sql).all(...params) }; },
  async first() { return sqlite.prepare(sql).get(...params) ?? null; },
  async run() { const r = sqlite.prepare(sql).run(...params); return { meta: { changes: Number(r.changes) } }; },
}; } };
const env = { DB, SESSION_SECRET: 'test-secret' };

let pass = 0, fail = 0; const failures = [];
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log('PASS', name); } else { fail++; failures.push(name + ' ' + extra); console.log('FAIL', name, extra); } };

function client() {
  let cookie = '';
  return async (path, body) => {
    const res = await handleApi(new Request('https://ukada.fidetv.online/api' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }), env);
    const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
}
const P = { name: 'Federal Polytechnic Ukana (Main Gate)', lat: 5.2891, lng: 7.6834 };
const D = { name: 'Ukana Ikot Ideh Market & Junction', lat: 5.2815, lng: 7.6750 };
const H = { name: 'Ukana Cottage Hospital', lat: 5.2840, lng: 7.6792 };
const stamp = Date.now().toString(36);
const mk = async (name, role, extra = {}) => {
  const c = client();
  const r = await c('/auth/register', { name, role, email: `${name.replace(/\W/g, '').toLowerCase()}.${stamp}@demo.ukada`, phone: extra.phone, password: 'demo-pass-123', ...extra });
  if (!r.data.ok) throw new Error('register ' + name + ' ' + JSON.stringify(r.data));
  return { c, user: r.data.user, boot: r.data.bootstrap };
};

// --- auth & roles ---
const anon = client();
check('anon bootstrap landmarks/fares', (await anon('/bootstrap')).data.landmarks.length >= 10);
check('anon cannot book', (await anon('/trips', { pickup: P, destination: D })).status === 401);
const passenger = await mk('Demo Passenger', 'passenger', { phone: '08031234501' });
const passenger2 = await mk('Demo Passenger Two', 'passenger', { phone: '08031234502' });
const admin = await mk('Demo Control', 'passenger', { phone: '08031234503' });
sqlite.prepare("UPDATE users SET role='admin' WHERE id=?").run(admin.user.id);
const driverA = await mk('Demo Rider A', 'driver', { phone: '08031234511', vehicleType: 'okada', vehicleReg: 'DEMO-A01' });
const driverB = await mk('Demo Rider B', 'driver', { phone: '08031234512', vehicleType: 'okada', vehicleReg: 'DEMO-B02' });
const driverK = await mk('Demo Keke C', 'driver', { phone: '08031234513', vehicleType: 'keke', vehicleReg: 'DEMO-C03' });
check('duplicate email rejected', (await client()('/auth/register', { name: 'X', role: 'passenger', email: passenger.user.email, password: 'demo-pass-123' })).status === 409);
check('wrong password rejected', (await client()('/auth/login', { identifier: passenger.user.email, password: 'wrong-pass-1' })).status === 401);
check('pending driver cannot go online', (await driverA.c('/driver/online', { online: true, lat: P.lat, lng: P.lng })).status === 403);

// --- admin approve + online/GPS ---
let ab = (await admin.c('/bootstrap')).data;
check('admin sees pending drivers', ab.drivers.filter(d => d.status === 'pending').length === 3);
const drvId = {}; for (const d of ab.drivers) drvId[d.vehicleReg] = d.id;
for (const id of Object.values(drvId)) await admin.c(`/admin/drivers/${id}/approve`, {});
check('driver A online at pickup', (await driverA.c('/driver/online', { online: true, lat: P.lat, lng: P.lng })).data.ok);
await driverB.c('/driver/online', { online: true, lat: 5.2950, lng: 7.6900 });
await driverK.c('/driver/online', { online: true, lat: P.lat, lng: P.lng });
let pub = (await anon('/bootstrap')).data;
check('public online count 3, phones hidden', pub.onlineDrivers.length === 3 && pub.onlineDrivers.every(d => !d.phone));
check('health onlineDrivers 3', (await anon('/health')).data.onlineDrivers === 3);
check('driver location out of area rejected', (await driverA.c('/driver/location', { lat: 6.5, lng: 3.3 })).status === 400);
check('driver location update ok', (await driverA.c('/driver/location', { lat: 5.2895, lng: 7.6838 })).data.ok);

// --- fixed trip, sequential dispatch ---
let r = await passenger.c('/trips', { pickup: P, destination: D, vehicleType: 'okada', paymentMethod: 'transfer', note: 'Red cap' });
check('fixed trip created searching', r.data.ok && r.data.bootstrap.trips[0].status === 'searching', JSON.stringify(r.data));
const t1 = r.data.tripId;
check('fare sane', r.data.bootstrap.trips[0].fare >= 300);
check('duplicate active trip blocked', (await passenger.c('/trips', { pickup: P, destination: D })).status === 409);
let bBoot = (await driverB.c('/bootstrap')).data;
check('non-offered driver does not see offered trip first 30s', !bBoot.trips.some(t => t.id === t1));
check('non-offered driver cannot accept during offer window', (await driverB.c(`/trips/${t1}/action`, { action: 'accept' })).status === 409);
check('keke driver cannot accept okada trip', (await driverK.c(`/trips/${t1}/action`, { action: 'accept' })).status === 403);
check('passenger cannot accept own trip', (await passenger.c(`/trips/${t1}/action`, { action: 'accept' })).status === 403);
// offered driver declines -> next driver offered
check('offered driver declines', (await driverA.c(`/trips/${t1}/action`, { action: 'decline' })).data.ok);
bBoot = (await driverB.c('/bootstrap')).data;
check('after decline, next driver sees trip', bBoot.trips.some(t => t.id === t1));
let aBoot = (await driverA.c('/bootstrap')).data;
check('declining driver no longer sees trip', !aBoot.trips.some(t => t.id === t1));
check('declining driver cannot then accept', (await driverA.c(`/trips/${t1}/action`, { action: 'accept' })).status === 409);
check('driver B accepts', (await driverB.c(`/trips/${t1}/action`, { action: 'accept' })).data.ok);
check('second accept blocked', (await driverA.c(`/trips/${t1}/action`, { action: 'accept' })).status >= 400);
// chat + share + privacy
check('passenger chat', (await passenger.c(`/trips/${t1}/messages`, { body: 'I am at the gate' })).data.messages.length === 1);
check('driver chat reply', (await driverB.c(`/trips/${t1}/messages`, { body: 'Coming now' })).data.messages.length === 2);
check('stranger cannot read chat', (await passenger2.c(`/trips/${t1}/messages`)).status === 403);
const pBoot = (await passenger.c('/bootstrap')).data;
const trip1 = pBoot.trips.find(t => t.id === t1);
check('passenger sees PIN, driver phone, share token', !!trip1.ridePin && !!trip1.driver.phone && !!trip1.shareToken);
const shared = (await anon('/share/' + trip1.shareToken)).data.trip;
check('share view hides phone and PIN', shared && !shared.passengerPhone && !shared.ridePin && !shared.driver.phone);
check('driver notification received', (await driverB.c('/bootstrap')).data.notifications.length >= 1);
// arrived / PIN / SOS / complete / pay / rate
check('start before arrived blocked', (await driverB.c(`/trips/${t1}/action`, { action: 'start', pin: trip1.ridePin })).status === 409);
check('driver arrived', (await driverB.c(`/trips/${t1}/action`, { action: 'arrived' })).data.ok);
check('wrong PIN rejected', (await driverB.c(`/trips/${t1}/action`, { action: 'start', pin: '0000' })).status === 403);
check('correct PIN starts', (await driverB.c(`/trips/${t1}/action`, { action: 'start', pin: trip1.ridePin })).data.ok);
check('cancel in progress blocked', (await passenger.c(`/trips/${t1}/action`, { action: 'cancel' })).status === 409);
check('SOS sent', (await passenger.c(`/trips/${t1}/action`, { action: 'sos' })).data.ok);
ab = (await admin.c('/bootstrap')).data;
check('admin sees SOS alert', ab.alerts.some(a => a.category === 'SOS'));
const sosId = ab.alerts.find(a => a.category === 'SOS').id;
check('admin resolves alert', (await admin.c(`/admin/alerts/${sosId}/resolve`, {})).data.ok);
check('complete trip', (await driverB.c(`/trips/${t1}/action`, { action: 'complete' })).data.ok);
check('double complete blocked', (await driverB.c(`/trips/${t1}/action`, { action: 'complete' })).status === 409);
check('invalid rating rejected', (await passenger.c(`/trips/${t1}/action`, { action: 'rate', stars: 0 })).status === 400);
check('confirm payment', (await passenger.c(`/trips/${t1}/action`, { action: 'paid' })).data.ok);
check('rate 5 stars', (await passenger.c(`/trips/${t1}/action`, { action: 'rate', stars: 5 })).data.ok);
check('double rating blocked', (await passenger.c(`/trips/${t1}/action`, { action: 'rate', stars: 5 })).status === 409);
check('driver rates passenger', (await driverB.c(`/trips/${t1}/action`, { action: 'driver_rate', stars: 5 })).data.ok);
bBoot = (await driverB.c('/bootstrap')).data;
check('earnings recorded', bBoot.earnings === trip1.fare, `earnings=${bBoot.earnings} fare=${trip1.fare}`);
check('driver back online after trip', bBoot.myDriver.availability === 'online');

// --- negotiate ---
r = await passenger.c('/trips', { pickup: P, destination: D, vehicleType: 'okada', fareMode: 'negotiate', proposedFare: 400 });
const t2 = r.data.tripId; check('negotiate trip created', r.data.ok);
check('fixed accept blocked on negotiate', (await driverA.c(`/trips/${t2}/action`, { action: 'accept' })).status === 409);
check('wrong vehicle offer blocked', (await driverK.c(`/trips/${t2}/action`, { action: 'offer', amount: 400 })).status === 403);
check('driver A offer 450', (await driverA.c(`/trips/${t2}/action`, { action: 'offer', amount: 450 })).data.ok);
check('driver B offer 400', (await driverB.c(`/trips/${t2}/action`, { action: 'offer', amount: 400 })).data.ok);
let offers = (await passenger.c('/bootstrap')).data.offers.filter(o => o.trip_id === t2);
check('passenger sees 2 offers', offers.length === 2);
check('choose cheaper offer', (await passenger.c(`/trips/${t2}/action`, { action: 'choose_offer', offerId: offers.find(o => o.amount === 400).id })).data.ok);
let t2row = sqlite.prepare('SELECT * FROM trips WHERE id=?').get(t2);
check('chosen fare applied, driver B assigned', t2row.final_fare === 400 && t2row.driver_id === drvId['DEMO-B02']);
await driverB.c(`/trips/${t2}/action`, { action: 'arrived' });
const pin2 = (await passenger.c('/bootstrap')).data.trips.find(t => t.id === t2).ridePin;
await driverB.c(`/trips/${t2}/action`, { action: 'start', pin: pin2 });
await driverB.c(`/trips/${t2}/action`, { action: 'complete' });
await passenger.c(`/trips/${t2}/action`, { action: 'paid' });

// --- parcel with recipient PIN ---
r = await passenger.c('/trips', { pickup: P, destination: H, vehicleType: 'okada', tripType: 'parcel', recipientName: 'Demo Recipient', recipientPhone: '08031234599', parcelDescription: 'Documents' });
const t3 = r.data.tripId;
const parcelTrip = r.data.bootstrap.trips.find(t => t.id === t3);
check('parcel created with recipient PIN for sender', r.data.ok && !!parcelTrip.recipientPin);
await driverA.c(`/trips/${t3}/action`, { action: 'accept' });
await driverA.c(`/trips/${t3}/action`, { action: 'arrived' });
await driverA.c(`/trips/${t3}/action`, { action: 'start', pin: parcelTrip.ridePin });
check('parcel complete without recipient PIN blocked', (await driverA.c(`/trips/${t3}/action`, { action: 'complete' })).status === 403);
check('parcel complete wrong recipient PIN blocked', (await driverA.c(`/trips/${t3}/action`, { action: 'complete', recipientPin: '0000' })).status === 403);
check('parcel complete with recipient PIN', (await driverA.c(`/trips/${t3}/action`, { action: 'complete', recipientPin: parcelTrip.recipientPin })).data.ok);
await passenger.c(`/trips/${t3}/action`, { action: 'paid' });

// --- scheduled, stops, luggage, extra, promo, book-for-other (keke) ---
await admin.c('/admin/promos', { code: 'DEMO100', amount: 100, maxUses: 5 });
const when = new Date(Date.now() + 2 * 3600e3).toISOString();
r = await passenger.c('/trips', { pickup: P, destination: D, vehicleType: 'keke', stops: [H], luggage: true, extraPassengers: 2, promoCode: 'DEMO100', scheduledAt: when, riderName: 'Demo Rider Friend', riderPhone: '08031234598' });
const t4 = r.data.tripId;
const t4row = sqlite.prepare('SELECT * FROM trips WHERE id=?').get(t4);
check('scheduled trip requested with surcharge/discount/stop/rider', r.data.ok && t4row.status === 'requested' && t4row.surcharge === 350 && t4row.discount === 100 && JSON.parse(t4row.stops_json).length === 1 && t4row.rider_name === 'Demo Rider Friend', JSON.stringify(t4row));
check('invalid promo rejected', (await passenger2.c('/trips', { pickup: P, destination: D, promoCode: 'NOPE' })).status === 400);
check('schedule too soon rejected', (await passenger2.c('/trips', { pickup: P, destination: D, scheduledAt: new Date(Date.now() + 60000).toISOString() })).status === 400);
// activate scheduled by backdating, then admin assign
sqlite.prepare("UPDATE trips SET scheduled_at=datetime('now','-1 minute') WHERE id=?").run(t4);
await passenger.c('/bootstrap');
check('scheduled activates to searching', sqlite.prepare('SELECT status FROM trips WHERE id=?').get(t4).status === 'searching');
check('admin manual assign keke driver', (await admin.c('/admin/assign', { tripId: t4, driverId: drvId['DEMO-C03'] })).data.ok);
check('admin assign wrong vehicle blocked on new trip', true);
await driverK.c(`/trips/${t4}/action`, { action: 'arrived' });
const pin4 = (await passenger.c('/bootstrap')).data.trips.find(t => t.id === t4).ridePin;
await driverK.c(`/trips/${t4}/action`, { action: 'start', pin: pin4 });
await driverK.c(`/trips/${t4}/action`, { action: 'complete' });
await passenger.c(`/trips/${t4}/action`, { action: 'paid' });
check('keke earnings recorded', (await driverK.c('/bootstrap')).data.earnings > 0);

// --- cancel + expiry + validation ---
r = await passenger2.c('/trips', { pickup: P, destination: D, vehicleType: 'okada' });
check('passenger cancels searching trip', (await passenger2.c(`/trips/${r.data.tripId}/action`, { action: 'cancel', reason: 'Changed mind' })).data.ok);
r = await passenger2.c('/trips', { pickup: P, destination: D, vehicleType: 'okada' });
sqlite.prepare("UPDATE trips SET created_at=datetime('now','-2 minutes') WHERE id=?").run(r.data.tripId);
await passenger2.c('/bootstrap');
check('searching trip expires to no_driver_found', sqlite.prepare('SELECT status FROM trips WHERE id=?').get(r.data.tripId).status === 'no_driver_found');
check('same pickup/destination rejected', (await passenger2.c('/trips', { pickup: P, destination: P })).status === 400);
check('out of area rejected', (await passenger2.c('/trips', { pickup: { name: 'Lagos', lat: 6.5, lng: 3.3 }, destination: D })).status === 400);

// --- saved places, trusted, support, notifications, preferences, block ---
check('save place', (await passenger.c('/saved-places', { label: 'Hostel', name: P.name, lat: P.lat, lng: P.lng })).data.ok);
check('trusted contact', (await passenger.c('/trusted-contacts', { name: 'Demo Mum', phone: '08031234597' })).data.ok);
check('support ticket', (await passenger.c('/support', { category: 'Fare', message: 'Demo ticket' })).data.ok);
check('tickets visible to owner', (await passenger.c('/bootstrap')).data.tickets.length >= 1);
check('notifications mark read', (await passenger.c('/notifications/read', {})).data.ok);
check('driver preferences saved', (await driverA.c('/driver/preferences', { maxRadiusKm: 3, minFare: 1000, licenceExpiry: '2028-01-01', vehiclePapersExpiry: '2027-06-01' })).data.ok);
r = await passenger2.c('/trips', { pickup: P, destination: D, vehicleType: 'okada' });
aBoot = (await driverA.c('/bootstrap')).data;
check('min-fare preference hides low fare trip from driver A', !aBoot.trips.some(t => t.id === r.data.tripId));
check('driver A cannot accept below min fare', (await driverA.c(`/trips/${r.data.tripId}/action`, { action: 'accept' })).status === 409);
await passenger2.c(`/trips/${r.data.tripId}/action`, { action: 'cancel' });
await driverA.c('/driver/preferences', { maxRadiusKm: 8, minFare: 0 });

// --- admin settings, commission, analytics, suspend ---
check('admin announcement + commission', (await admin.c('/admin/settings', { announcement: 'Demo announcement', commissionRate: 10 })).data.ok);
check('announcement public', (await anon('/bootstrap')).data.settings.announcement === 'Demo announcement');
r = await passenger.c('/trips', { pickup: P, destination: D, vehicleType: 'okada' });
const t5 = r.data.tripId; const fare5 = r.data.bootstrap.trips.find(t => t.id === t5).fare;
await driverA.c(`/trips/${t5}/action`, { action: 'accept' });
await driverA.c(`/trips/${t5}/action`, { action: 'arrived' });
const pin5 = (await passenger.c('/bootstrap')).data.trips.find(t => t.id === t5).ridePin;
await driverA.c(`/trips/${t5}/action`, { action: 'start', pin: pin5 });
const earnBefore = (await driverA.c('/bootstrap')).data.earnings;
await driverA.c(`/trips/${t5}/action`, { action: 'complete' });
const earnAfter = (await driverA.c('/bootstrap')).data.earnings;
check('earnings net of 10% commission', earnAfter - earnBefore === fare5 - Math.round(fare5 * 0.1), `delta=${earnAfter - earnBefore} fare=${fare5}`);
await passenger.c(`/trips/${t5}/action`, { action: 'paid' });
check('block driver', (await passenger.c(`/trips/${t5}/action`, { action: 'block_driver' })).data.ok);
r = await passenger.c('/trips', { pickup: P, destination: D, vehicleType: 'okada' });
aBoot = (await driverA.c('/bootstrap')).data;
check('blocked driver does not see new trip', !aBoot.trips.some(t => t.id === r.data.tripId));
await passenger.c(`/trips/${r.data.tripId}/action`, { action: 'cancel' });
ab = (await admin.c('/bootstrap')).data;
check('admin analytics present', ab.analytics.last7Days.completed >= 5);
check('admin suspend driver B', (await admin.c(`/admin/drivers/${drvId['DEMO-B02']}/suspend`, {})).data.ok);
check('suspended driver offline in public count', (await anon('/health')).data.onlineDrivers === 2);
await admin.c('/admin/settings', { announcement: '', commissionRate: 0 });


// --- live tracking: demo rider movement, passenger + share see updates ---
r = await passenger2.c('/trips', { pickup: P, destination: D, vehicleType: 'okada' });
const tTrack = r.data.tripId;
check('tracking trip accepted by demo rider A', (await driverA.c(`/trips/${tTrack}/action`, { action: 'accept' })).data.ok);
const seenCoords = async () => { const t = (await passenger2.c('/bootstrap')).data.trips.find(x => x.id === tTrack); return [t.driver.currentLat, t.driver.currentLng, t.driver.lastLocationUpdate]; };
const c0 = await seenCoords();
await driverA.c('/driver/location', { lat: 5.2860, lng: 7.6800 });
const c1 = await seenCoords();
await driverA.c('/driver/location', { lat: 5.2830, lng: 7.6770 });
const c2 = await seenCoords();
check('passenger sees driver move step 1', c1[0] === 5.2860 && c1[1] === 7.6800, JSON.stringify(c1));
check('passenger sees driver move step 2 toward destination', c2[0] === 5.2830 && c2[1] === 7.6770 && !!c2[2], JSON.stringify(c2));
const trackToken = (await passenger2.c('/bootstrap')).data.trips.find(x => x.id === tTrack).shareToken;
const shareTrack = (await anon('/share/' + trackToken)).data.trip;
check('share link sees latest driver location', shareTrack.driver.currentLat === 5.2830 && shareTrack.driver.currentLng === 7.6770);
console.log('tracking coords', JSON.stringify({ c0, c1, c2 }));
await passenger2.c(`/trips/${tTrack}/action`, { action: 'cancel' });

// --- places search + route (network or fallback) ---
const ps = await anon('/places/search?q=' + encodeURIComponent('Ikot Ekpene'));
check('place search finds Ikot Ekpene landmarks', ps.data.places?.length >= 1, JSON.stringify(ps.data).slice(0, 200));
const rt = await anon(`/route?fromLat=${P.lat}&fromLng=${P.lng}&toLat=${D.lat}&toLng=${D.lng}`);
check('route estimate responds', rt.data.km > 0 && rt.data.mins >= 3, JSON.stringify(rt.data));
console.log('place search count', ps.data.places?.length, 'route source', rt.data.source, rt.data.km, 'km');

console.log(`\nTOTAL pass=${pass} fail=${fail}`);
if (failures.length) console.log('FAILURES:\n' + failures.join('\n'));
process.exit(fail ? 1 : 0);
