import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
await import('../universe-physics.js');
await import('../universe-guidance.js');
const P = globalThis.UniversePhysics;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('120 stamp', () => {
  assert.ok(read('universe-build.js').includes('2026-12-20-deep-local-150'));
});

test('120 handoffEpoch: state epoch wins, skew reported, warp staging cannot skew', () => {
  const ignition = Date.UTC(2026, 11, 20, 12, 0, 0);
  // Clock raced 2 days ahead during staged handoff at high warp.
  const h = P.handoffEpoch({ clockMs: ignition + 670000 + 2 * 86400000,
    launchEpochMs: ignition, snapT: 670 });
  assert.equal(h.epochMs, ignition + 670000);
  assert.equal(h.skewS, 172800);
  // No skew at warp 1.
  const h1 = P.handoffEpoch({ clockMs: ignition + 670000, launchEpochMs: ignition, snapT: 670 });
  assert.equal(h1.skewS, 0);
  assert.equal(h1.epochMs, ignition + 670000);
  // Missing launch epoch derives ignition from clock-snap (old fallback, skew 0).
  const h2 = P.handoffEpoch({ clockMs: ignition + 670000, launchEpochMs: null, snapT: 670 });
  assert.equal(h2.epochMs, ignition + 670000);
  assert.equal(h2.skewS, 0);
  // Invalid inputs never NaN.
  assert.equal(P.handoffEpoch({}), null);
  assert.equal(P.handoffEpoch({ clockMs: NaN, launchEpochMs: NaN, snapT: NaN }), null);
  const h3 = P.handoffEpoch({ clockMs: ignition, launchEpochMs: ignition, snapT: -5 });
  assert.equal(h3.epochMs, ignition);
});

test('120 wiring: buildHandoff + transfer epoch + clock set to state epoch', () => {
  const app = read('app.js');
  assert.match(app, /P\.handoffEpoch\(\{clockMs:S\.clock\.simMs,launchEpochMs:st\.launchEpoch,snapT:snap\.t\}\)/);
  assert.match(app, /epochMs:epoch,skewS:/);
  assert.match(app, /opts\.launchHandoff\.epochMs\)\)\?opts\.launchHandoff\.epochMs:S\.clock\.simMs/);
  assert.match(app, /S\.clock\.simMs=epoch;/);
  assert.match(app, /lcMinimumDepartureDv\(handoff\.p,handoff\.v,requested,handoff\.epochMs/);
  const sim = read('simulation-app.js');
  assert.match(sim, /handoff-epoch/);
});
