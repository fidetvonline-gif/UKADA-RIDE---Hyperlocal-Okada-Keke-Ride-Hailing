import test from 'node:test';
import assert from 'node:assert/strict';
import { fareFor, haversineKm } from '../worker/api.js';

test('okada fare: base + per-km, rounded to 50, minimum applies', () => {
  const okada = { base_fare: 250, per_km_rate: 120, min_fare: 300 };
  assert.equal(fareFor(okada, 0.3), 300);
  assert.equal(fareFor(okada, 2), 500);
  assert.equal(fareFor(okada, 10), 1450);
});
test('keke fare', () => {
  const keke = { base_fare: 400, per_km_rate: 160, min_fare: 450 };
  assert.equal(fareFor(keke, 1), 550);
});
test('Poly Gate to Ukana Market distance is short', () => {
  const km = haversineKm(5.2891, 7.6834, 5.2815, 7.675);
  assert.ok(km > 0.8 && km < 1.6, `km=${km}`);
});
