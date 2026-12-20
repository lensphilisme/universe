/* deep-local-98: universe-retarget.js retired with the dead
 * flight/voyage stack. Its sole consumer was retargetFlight, gated
 * on flight.active, which only the unreachable startFlight set
 * (flight mode refused in Observation, launch-only stub in
 * Simulation). The former budget/Hohmann/execute unit tests tested
 * that deleted module; they are replaced by the stronger current
 * contract: module absent, no script tag in either world, no
 * retargetFlight name, and live Observation teleport/fly intact.
 * The live Sim plane-change maths assertion is preserved. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import Sim from '../universe-sim.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('retarget module deleted, not restored', () => {
  assert.equal(existsSync(new URL('../universe-retarget.js', import.meta.url)), false);
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false);
  for (const page of ['tools/shell.html', 'simulation.html', 'observation.html']) {
    const html = read(page);
    assert.ok(!html.includes('src="universe-retarget.js'), page);
    assert.ok(!html.includes('src="universe-transit.js'), page);
    assert.ok(html.includes('deep-local-98 dead stack retired'), page);
  }
});

test('retargetFlight name deleted in both bundles; no planner wiring', () => {
  for (const bundle of ['app.js', 'simulation-app.js', 'observation-app.js']) {
    const src = read(bundle);
    assert.ok(!src.includes('var retargetFlight='), bundle);
    assert.ok(!src.includes('UniverseRetarget'), bundle);
    assert.ok(!src.includes('planRetarget'), bundle);
    assert.ok(!src.includes('executeRetarget'), bundle);
    assert.ok(!src.includes('createShipBudget'), bundle);
  }
});

test('live Observation teleport/fly connected travel preserved', () => {
  const app = read('app.js');
  assert.match(app, /function startObserverTransit\(from,to,opts\)/);
  assert.match(app, /function observationTeleport\(to,opts\)/);
  assert.match(app, /function observationLand\(id\)/);
  assert.match(app, /destState\.travel='fly'/);
  assert.match(app, /destState\.travel='teleport'/);
});

test('plane change formula: 10 deg at 30 km/s', () => {
  const dv = Sim.planeChangeDeltaV(30000, 10 * Math.PI / 180);
  // 2 * 30000 * sin(5 deg) = 5229 m/s.
  assert.ok(Math.abs(dv - 5229) < 5, `plane change ${dv}`);
});
