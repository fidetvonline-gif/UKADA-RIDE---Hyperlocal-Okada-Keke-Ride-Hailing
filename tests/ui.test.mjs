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
test('core loop screens present, phase 2 clutter gone', () => {
  for (const s of ['Request UKADA', 'Go online', 'I have arrived', 'Start trip', 'Complete trip', 'UKADA Control', 'SOS'])
    assert.ok(app.includes(s), s);
  for (const gone of ['parcel', 'bargain', 'scheduled ride', 'wallet'])
    assert.ok(!app.toLowerCase().includes(gone), gone);
});
test('old cluttered views scrapped', () => {
  assert.ok(!existsSync(new URL('../src/views', import.meta.url)));
});
