import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('anti-AI UI: no glass, gradients or heavy shadows', () => {
  assert.ok(!/backdrop-filter/.test(css));
  assert.ok(!/gradient/.test(css));
  assert.ok(!/box-shadow/.test(css));
});
test('core loop and full feature screens present', () => {
  for (const s of ['Request UKADA', 'Go online', 'I have arrived', 'Start trip', 'Complete trip', 'UKADA Control', 'SOS'])
    assert.ok(app.includes(s), s);
  for (const feature of ['Parcel delivery', 'Schedule for later', 'Propose my fare', 'Trusted contacts', 'Support'])
    assert.ok(app.includes(feature), feature);
});
test('old cluttered views scrapped', () => {
  assert.ok(!existsSync(new URL('../src/views', import.meta.url)));
});

test('launch hardening: GPS, safety, no em dash in visible source', () => {
  const worker = readFileSync(new URL('../worker/api.js', import.meta.url), 'utf8');
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(app.includes('watchPosition'));
  assert.ok(app.includes('Use my current location'));
  assert.ok(app.includes('Safety first'));
  assert.ok(worker.includes('You already have an active trip'));
  assert.ok(worker.includes('Choose an approved online driver'));
  assert.ok(!app.includes('—') && !worker.includes('—') && !index.includes('—'));
});
