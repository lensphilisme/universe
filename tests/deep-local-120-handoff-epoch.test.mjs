import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
await import('../universe-physics.js');
await import('../universe-guidance.js');
const P = globalThis.UniversePhysics;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('154 stamp', () => {
  assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-180'));
});

test('154 one clock: epoch-skew helper deleted, state epoch is ignition', () => {
  assert.equal(P.handoffEpoch, undefined);
  const app = read('app.js');
  assert.doesNotMatch(app, /buildHandoff|launchHandoff|missionElapsedOffset/);
  assert.match(app, /epochMs:ignition/);
  assert.match(app, /fs\.elapsed=snap\.t/);
  assert.match(app, /const epoch=opts\.flightState\?stateEpoch\+opts\.flightState\.elapsed\*1000/);
  assert.match(app, /epoch:stateEpoch,state:initial/);
  assert.match(app, /S\.clock\.simMs=epoch;/);
  assert.match(app, /lcMinimumDepartureDv\(liveState\.p,liveState\.v,requested,liveState\.epochMs\+liveState\.elapsed\*1000\)/);
  const sim = read('simulation-app.js');
  assert.match(sim, /flight-state-epoch/);
  assert.doesNotMatch(sim, /handoff-epoch/);
});
