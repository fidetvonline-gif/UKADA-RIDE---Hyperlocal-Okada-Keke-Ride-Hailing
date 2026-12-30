import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FALLBACK_FARES, FALLBACK_LANDMARKS, estimateFare, proposeBounds, routeGeoJSON, routeKm, statusLabel, surchargeFor, validateDraft } from '../src/lib/logic.mjs';

test('ui fare logic matches worker rules', () => {
  const okada = FALLBACK_FARES[0], keke = FALLBACK_FARES[1];
  assert.equal(estimateFare(okada, 0.5), 300);
  assert.equal(estimateFare(keke, 5), 1200);
  const km = routeKm([FALLBACK_LANDMARKS[0], FALLBACK_LANDMARKS[1]]);
  assert.ok(km > 1 && km < 2);
  assert.equal(surchargeFor({ tripType: "parcel", parcelSize: "large", vehicleType: "keke", extraPassengers: 2, luggage: true, stops: [{}] }), 550);
  const b = proposeBounds(okada, 1000);
  assert.equal(b.min, 700); assert.equal(b.max, 1500);
});

test('route geojson is a valid FeatureCollection in lng,lat order', () => {
  const gj = routeGeoJSON([
    { ...FALLBACK_LANDMARKS[0], kind: 'pickup' },
    { name: 'driver', lat: 5.29, lng: 7.69, kind: 'driver' },
    { ...FALLBACK_LANDMARKS[1], kind: 'destination' },
  ]);
  assert.equal(gj.type, 'FeatureCollection');
  assert.equal(gj.features.length, 1);
  assert.deepEqual(gj.features[0].properties, { kind: 'route' });
  assert.equal(gj.features[0].geometry.type, 'LineString');
  assert.deepEqual(gj.features[0].geometry.coordinates, [
    [FALLBACK_LANDMARKS[0].lng, FALLBACK_LANDMARKS[0].lat],
    [FALLBACK_LANDMARKS[1].lng, FALLBACK_LANDMARKS[1].lat],
  ]);
  assert.deepEqual(routeGeoJSON([{ ...FALLBACK_LANDMARKS[0], kind: 'pickup' }]).features, []);
  const mapSrc = readFileSync(new URL('../src/components/Map.tsx', import.meta.url), 'utf8');
  assert.match(mapSrc, /route-casing/);
  assert.match(mapSrc, /'line-width': 5/);
});

test('ui draft validation', () => {
  const base = { pickup: FALLBACK_LANDMARKS[0], destination: FALLBACK_LANDMARKS[1], tripType: 'ride' };
  assert.equal(validateDraft(base), '');
  assert.match(validateDraft({ ...base, destination: FALLBACK_LANDMARKS[0] }), /same place/);
  assert.match(validateDraft({ ...base, tripType: 'parcel' }), /Recipient/);
  assert.equal(statusLabel('searching'), 'Finding driver');
});

test('no 3d, demo data or dead animation deps in new ui', () => {
  const files = [];
  const walk = (dir) => readdirSync(dir).forEach((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|css|mjs)$/.test(f)) files.push(p);
  });
  walk(new URL('../src', import.meta.url).pathname);
  const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const banned of ['three', 'gsap', 'mockData', 'Vehicle3D', 'LiveSimulation', 'demo seed']) {
    assert.ok(!all.toLowerCase().includes(banned.toLowerCase()), `found banned: ${banned}`);
  }
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  for (const dep of ['three', 'gsap', 'motion']) assert.ok(!(dep in pkg.dependencies), dep);
});

test('our apps switcher links all 6 FideTV apps', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /https:\/\/fidetv\.online\/apps/);
  for (const href of [
    'https://fidetv.online',
    'https://attendixv2.fidetv.online',
    'https://ukada.fidetv.online',
    'https://spicycircle.fidetv.online',
    'https://whatsapp.fidetv.online',
    'https://fidelissibe.fidetv.online',
  ]) assert.ok(app.includes(`href: '${href}'`), href);
  for (const name of ['FideTV', 'Attendix', 'UKADA', 'SpicyCircle', 'WhatsApp Manager', 'Portfolio']) {
    assert.ok(app.includes(`name: '${name}'`), name);
  }
  assert.ok(!app.includes('Style Hub'), 'Style Hub removed from Our Apps');
  assert.ok(!app.includes('fashionstore.fidetv.online'), 'Style Hub link removed from Our Apps');
});
