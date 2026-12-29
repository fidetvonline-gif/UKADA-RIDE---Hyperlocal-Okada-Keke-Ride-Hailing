import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleApi, fareFor, haversineKm } from '../worker/api.js';

function makeEnv() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0002_features.sql', import.meta.url), 'utf8'));
  const DB = { prepare(sql) { let params = []; const stmt = sqlite.prepare(sql); return {
    bind(...p) { params = p.map(v => v === undefined ? null : v); return this; },
    async first() { return stmt.get(...params) || null; },
    async all() { return { results: stmt.all(...params) }; },
    async run() { return stmt.run(...params); },
  }; } };
  return { DB, SESSION_SECRET: 'test-secret', SUPER_ADMIN_SETUP_TOKEN: 'setup-token', SUPER_ADMIN_EMAIL: 'fidetvonline@gmail.com' };
}
async function call(env, path, body, cookie) {
  const res = await handleApi(new Request(`https://ukada.test/api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  return { status: res.status, data: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] };
}

test('fare and distance', () => {
  assert.equal(fareFor({ baseFare: 250, perKmRate: 120, minFare: 300 }, 0.5), 300);
  assert.equal(fareFor({ baseFare: 400, perKmRate: 160, minFare: 450 }, 5), 1200);
  assert.ok(haversineKm(5.2891, 7.6834, 5.1832, 7.7142) > 11);
});

test('full lifecycle: super, driver verification, booking, match, complete, wallet, audit, isolation', async () => {
  const env = makeEnv();
  const sup = await call(env, '/super/setup', { name: 'Fidelis Emmanuel Sibe', email: 'fidetvonline@gmail.com', password: 'super-password-1', token: 'setup-token' });
  assert.equal(sup.status, 200);
  assert.equal((await call(env, '/super/setup', { name: 'X', email: 'fidetvonline@gmail.com', password: 'super-password-1', token: 'setup-token' })).status, 409);

  const drv = await call(env, '/auth/register', { name: 'Driver One', email: 'driver@test.ng', phone: '08030000001', password: 'driver-pass-1', role: 'driver', vehicleType: 'okada', vehicleReg: 'AKW-001-UK', vehicleModel: 'Bajaj Boxer' });
  assert.equal(drv.status, 200);
  let boot = await call(env, '/bootstrap', undefined, sup.cookie);
  assert.equal(boot.data.driverApplications.length, 1);
  const appId = boot.data.driverApplications[0].id;
  assert.equal((await call(env, `/driver-applications/${appId}/approve`, {}, sup.cookie)).status, 200);

  const pax = await call(env, '/auth/register', { name: 'Passenger One', email: 'pax@test.ng', phone: '08030000002', password: 'pax-pass-123', role: 'passenger' });
  assert.equal(pax.status, 200);
  // isolation: passenger cannot approve / see applications
  assert.equal((await call(env, `/driver-applications/${appId}/approve`, {}, pax.cookie)).status, 403);
  boot = await call(env, '/bootstrap', undefined, pax.cookie);
  assert.equal(boot.data.driverApplications.length, 0);

  assert.equal((await call(env, '/driver/availability', { availability: 'online', lat: 5.289, lng: 7.683, helmetConfirmed: true }, drv.cookie)).status, 200);
  const trip = await call(env, '/trips', { vehicleType: 'okada', pickupName: 'Federal Polytechnic Ukana (Main Gate)', pickupLat: 5.2891, pickupLng: 7.6834, destinationName: 'Ukana Market', destinationLat: 5.2815, destinationLng: 7.675 }, pax.cookie);
  assert.equal(trip.status, 200); assert.ok(trip.data.trip.estimatedFare >= 300);
  assert.equal(trip.data.nearestDriver.fullName, 'Driver One');
  const id = trip.data.trip.id;
  assert.equal((await call(env, `/trips/${id}/accept`, {}, drv.cookie)).status, 200);
  assert.equal((await call(env, `/trips/${id}/arrived`, {}, drv.cookie)).status, 200);
  assert.equal((await call(env, `/trips/${id}/start`, { pin: '0000' }, drv.cookie)).status, 403);
  assert.equal((await call(env, `/trips/${id}/start`, { pin: trip.data.trip.ridePin }, drv.cookie)).status, 200);
  assert.equal((await call(env, `/trips/${id}/messages`, { body: 'I am at the gate' }, drv.cookie)).status, 200);
  const msgs = await call(env, `/trips/${id}/messages`, undefined, pax.cookie);
  assert.equal(msgs.data.items[0].body, 'I am at the gate');
  assert.equal((await call(env, `/trips/${id}/complete`, {}, drv.cookie)).status, 200);
  assert.equal((await call(env, `/trips/${id}/rate`, { rating: 5, feedback: 'Good' }, pax.cookie)).status, 200);
  boot = await call(env, '/bootstrap', undefined, drv.cookie);
  assert.equal(boot.data.wallet.length, 1); assert.ok(boot.data.wallet[0].amount >= 300);
  boot = await call(env, '/bootstrap', undefined, sup.cookie);
  assert.ok(boot.data.auditLogs.some(a => a.action === 'trip.complete'));
  const insights = await call(env, '/admin/insights', undefined, sup.cookie);
  assert.equal(insights.data.insights.completionRate, 100);
  // pricing admin + password reset
  assert.equal((await call(env, '/admin/fare-rules', { vehicleType: 'okada', baseFare: 300, perKmRate: 120, minFare: 350, cancelFee: 150 }, sup.cookie)).status, 200);
  const users = boot.data.users; const paxRow = users.find(u => u.email === 'pax@test.ng');
  const reset = await call(env, `/admin/users/${paxRow.id}/reset-password`, {}, sup.cookie);
  assert.ok(reset.data.temporaryPassword);
  assert.equal((await call(env, '/auth/login', { identifier: 'pax@test.ng', password: reset.data.temporaryPassword })).status, 200);
});

test('competitor features: bargaining, share, saved/scheduled/multi-stop, parcel, safety/payout, fallback', async () => {
  const env = makeEnv();
  const sup = await call(env, '/super/setup', { name: 'Fidelis Emmanuel Sibe', email: 'fidetvonline@gmail.com', password: 'super-password-1', token: 'setup-token' });
  // female keke driver + male okada driver
  const mkDriver = async (name, email, phone, vehicleType, gender) => {
    const r = await call(env, '/auth/register', { name, email, phone, password: 'driver-pass-1', role: 'driver', vehicleType, vehicleReg: 'AKW-100-UK', vehicleModel: 'TVS', gender, licenceExpiry: '2027-01-01' });
    const boot = await call(env, '/bootstrap', undefined, sup.cookie);
    const app = boot.data.driverApplications.find(a => a.email === email);
    await call(env, `/driver-applications/${app.id}/approve`, {}, sup.cookie);
    await call(env, '/driver/availability', { availability: 'online', lat: 5.289, lng: 7.683, helmetConfirmed: true }, r.cookie);
    return r;
  };
  const female = await mkDriver('Female Driver', 'female@test.ng', '08030000011', 'keke', 'female');
  const male = await mkDriver('Male Driver', 'male@test.ng', '08030000012', 'okada', 'male');
  const pax = await call(env, '/auth/register', { name: 'Passenger Two', email: 'pax2@test.ng', phone: '08030000013', password: 'pax-pass-123', role: 'passenger' });

  // saved places, trusted contacts, auto-share
  assert.equal((await call(env, '/saved-places', { label: 'Hostel', name: 'Poly Gate', lat: 5.2891, lng: 7.6834 }, pax.cookie)).status, 200);
  assert.equal((await call(env, '/trusted-contacts', { name: 'Sister', phone: '08030000099' }, pax.cookie)).status, 200);
  assert.equal((await call(env, '/trusted-contacts', { autoShareNight: true }, pax.cookie)).status, 200);
  let boot = await call(env, '/bootstrap', undefined, pax.cookie);
  assert.equal(boot.data.savedPlaces[0].label, 'Hostel'); assert.equal(boot.data.trustedContacts.length, 1); assert.equal(boot.data.user.autoShareNight, true);

  // propose fare + counter + choose, female preference, luggage/extra, multi-stop
  const route = { vehicleType: 'keke', pickupName: 'Poly Gate', pickupLat: 5.2891, pickupLng: 5.2891 && 7.6834, destinationName: 'Ikot Ekpene Plaza', destinationLat: 5.1832, destinationLng: 7.7142,
    stops: [{ name: 'Ukana Market', lat: 5.2815, lng: 7.675 }], femaleDriverPreferred: true, luggage: true, extraPassengers: 1 };
  const quote = await call(env, '/trips', { ...route, fareMode: 'propose', proposedFare: 10 }, pax.cookie);
  assert.equal(quote.status, 400); // below bounds
  const estTrip = await call(env, '/trips', { ...route, scheduledAt: new Date(Date.now() + 3600e3).toISOString() }, pax.cookie);
  assert.equal(estTrip.data.trip.status, 'requested'); assert.ok(estTrip.data.trip.surcharge >= 250); assert.equal(estTrip.data.trip.stops.length, 1);
  await call(env, `/trips/${estTrip.data.trip.id}/cancel`, { reason: 'test scheduled cancel' }, pax.cookie);
  const proposed = estTrip.data.trip.estimatedFare;
  const trip = await call(env, '/trips', { ...route, fareMode: 'propose', proposedFare: proposed }, pax.cookie);
  assert.equal(trip.status, 200); assert.equal(trip.data.trip.fareMode, 'propose'); assert.ok(trip.data.trip.ridePin); assert.ok(trip.data.trip.shareToken);
  const tid = trip.data.trip.id;
  // male okada driver cannot offer (vehicle + female preference); female counters
  assert.equal((await call(env, `/trips/${tid}/offers`, { amount: proposed }, male.cookie)).status, 403);
  assert.equal((await call(env, `/trips/${tid}/offers`, { amount: proposed + 100 }, female.cookie)).status, 200);
  boot = await call(env, '/bootstrap', undefined, pax.cookie);
  const offer = boot.data.fareOffers.find(o => o.tripId === tid);
  assert.equal(offer.amount, proposed + 100); assert.ok(offer.etaMins >= 1); assert.equal(offer.driverName, 'Female Driver');
  assert.equal((await call(env, `/trips/${tid}/offers/${offer.id}/choose`, {}, pax.cookie)).status, 200);
  boot = await call(env, '/bootstrap', undefined, pax.cookie);
  const chosen = boot.data.trips.find(t => t.id === tid);
  assert.equal(chosen.status, 'accepted'); assert.equal(chosen.finalFare, proposed + 100);
  // share link public, no PIN leaked
  const share = await call(env, `/share/${trip.data.trip.shareToken}`);
  assert.equal(share.status, 200); assert.equal(share.data.trip.driver.vehicleReg, 'AKW-100-UK'); assert.equal(share.data.trip.ridePin, undefined);
  // PIN start
  await call(env, `/trips/${tid}/arrived`, {}, female.cookie);
  assert.equal((await call(env, `/trips/${tid}/start`, { pin: '9999' === trip.data.trip.ridePin ? '1111' : '9999' }, female.cookie)).status, 403);
  assert.equal((await call(env, `/trips/${tid}/start`, { pin: trip.data.trip.ridePin }, female.cookie)).status, 200);
  // safety sample while in progress
  assert.equal((await call(env, '/driver/location', { lat: 5.28, lng: 7.68, speedKmh: 72, tripId: tid }, female.cookie)).status, 200);
  assert.equal((await call(env, `/trips/${tid}/complete`, {}, female.cookie)).status, 200);
  boot = await call(env, '/bootstrap', undefined, female.cookie);
  assert.ok(boot.data.walletBalance >= proposed); assert.equal(boot.data.safetyEvents.length, 1);
  const drvRow = boot.data.drivers.find(d => d.fullName === 'Female Driver');
  assert.equal(drvRow.safetyScore, 40); assert.equal(drvRow.gender, 'female');
  // payout request + admin approve debits wallet
  const payout = await call(env, '/driver/payout-requests', { amount: 500, method: 'bank_transfer', destination: 'Test Bank 0123' }, female.cookie);
  assert.equal(payout.status, 200);
  assert.equal((await call(env, `/admin/payout-requests/${payout.data.id}/approve`, {}, sup.cookie)).status, 200);
  boot = await call(env, '/bootstrap', undefined, female.cookie);
  assert.equal(boot.data.payoutRequests[0].status, 'approved');

  // parcel with recipient PIN
  const parcel = await call(env, '/trips', { tripType: 'parcel', vehicleType: 'okada', pickupName: 'Poly Gate', pickupLat: 5.2891, pickupLng: 7.6834, destinationName: 'Ukana Market', destinationLat: 5.2815, destinationLng: 7.675, recipientName: 'Receiver', recipientPhone: '08030000077', parcelSize: 'medium', parcelDescription: 'Documents' }, pax.cookie);
  assert.equal(parcel.status, 200); assert.ok(parcel.data.trip.recipientPin); assert.ok(parcel.data.trip.surcharge >= 100);
  const pid = parcel.data.trip.id;
  await call(env, `/trips/${pid}/accept`, {}, male.cookie);
  await call(env, `/trips/${pid}/arrived`, {}, male.cookie);
  await call(env, `/trips/${pid}/start`, { pin: parcel.data.trip.ridePin }, male.cookie);
  assert.equal((await call(env, `/trips/${pid}/complete`, {}, male.cookie)).status, 400);
  assert.equal((await call(env, `/trips/${pid}/deliver`, { recipientPin: '0000' === parcel.data.trip.recipientPin ? '1111' : '0000' }, male.cookie)).status, 403);
  assert.equal((await call(env, `/trips/${pid}/deliver`, { recipientPin: parcel.data.trip.recipientPin }, male.cookie)).status, 200);
  boot = await call(env, '/bootstrap', undefined, pax.cookie);
  assert.equal(boot.data.trips.find(t => t.id === pid).status, 'completed');
  assert.ok(boot.data.recentDestinations.length >= 1);

  // no-driver fallback: take okada driver offline, book okada
  await call(env, '/driver/availability', { availability: 'offline' }, male.cookie);
  const stranded = await call(env, '/trips', { vehicleType: 'okada', pickupName: 'Poly Gate', pickupLat: 5.2891, pickupLng: 7.6834, destinationName: 'Ukana Market', destinationLat: 5.2815, destinationLng: 7.675, callbackPhone: '08030000013' }, pax.cookie);
  assert.ok(stranded.data.fallback?.callbackRequestId);
  boot = await call(env, '/bootstrap', undefined, sup.cookie);
  assert.ok(boot.data.callbackRequests.some(c => c.status === 'queued'));
  assert.ok(boot.data.auditLogs.some(a => a.action === 'fare_offer.chosen'));
  assert.ok(boot.data.auditLogs.some(a => a.action === 'trip.pin_failed'));
  // admin phone booking
  const phoneBooking = await call(env, '/trips', { vehicleType: 'keke', pickupName: 'Poly Gate', pickupLat: 5.2891, pickupLng: 7.6834, destinationName: 'Ukana Market', destinationLat: 5.2815, destinationLng: 7.675, passengerName: 'Caller', passengerPhone: '08030000055', bookingChannel: 'whatsapp' }, sup.cookie);
  assert.equal(phoneBooking.status, 200); assert.equal(phoneBooking.data.trip.bookingChannel, 'whatsapp');
});
