import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleApi, fareFor, haversineKm } from '../worker/api.js';

function makeEnv() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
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

  assert.equal((await call(env, '/driver/availability', { availability: 'online', lat: 5.289, lng: 7.683 }, drv.cookie)).status, 200);
  const trip = await call(env, '/trips', { vehicleType: 'okada', pickupName: 'Federal Polytechnic Ukana (Main Gate)', pickupLat: 5.2891, pickupLng: 7.6834, destinationName: 'Ukana Market', destinationLat: 5.2815, destinationLng: 7.675 }, pax.cookie);
  assert.equal(trip.status, 200); assert.ok(trip.data.trip.estimatedFare >= 300);
  assert.equal(trip.data.nearestDriver.fullName, 'Driver One');
  const id = trip.data.trip.id;
  assert.equal((await call(env, `/trips/${id}/accept`, {}, drv.cookie)).status, 200);
  assert.equal((await call(env, `/trips/${id}/arrived`, {}, drv.cookie)).status, 200);
  assert.equal((await call(env, `/trips/${id}/start`, {}, drv.cookie)).status, 200);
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
