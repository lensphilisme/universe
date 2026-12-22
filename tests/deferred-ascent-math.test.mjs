import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Falcon from '../universe-falcon.js';
import Sim from '../universe-sim.js';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const integration = readFileSync(
  new URL('../universe-integration.js', import.meta.url), 'utf8');

/* Deferred ascent math M3/M8/M9/M11 (anticipate-4 audit):
 * US76 booster air, predicted-element SECO, one honest delta-v
 * model, LC-39A latitude/azimuth. Numbers below are measured
 * from the recalibrated solver, not aspirational pins. */

test('M3: booster air is US76, identical to the capsule table', () => {
  for (const h of [0, 10000, 30000, 50000, 100000]) {
    assert.ok(Math.abs(Sim.airDensity('earth', h) - P.density('earth', h)) <
      1e-12 * Math.max(1, P.density('earth', h)), `density at ${h} m`);
  }
  assert.equal(Sim.airDensity('earth', 30000), 0.01841);
  assert.equal(Sim.airDensity('earth', 50000), 0.001027);
});

test('M3/M8: Heavy Moon proven setting lands all cores, SECO on target', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 36500, stage1ReserveKg: 30000 });
  assert.equal(r.finalState.seco.success, true);
  assert.ok(r.orbit.periapsisAltitude > 150000 &&
    r.orbit.apoapsisAltitude < 250000,
    `${Math.round(r.orbit.periapsisAltitude / 1000)}x` +
    `${Math.round(r.orbit.apoapsisAltitude / 1000)} km`);
  assert.ok(Math.abs(r.finalState.orbit.inclinationDeg - 28.6084) < 0.1,
    `inclination ${r.finalState.orbit.inclinationDeg}`);
  for (const core of r.cores) {
    assert.equal(core.phase, 'landed', core.id);
    assert.ok(core.missDistanceM <= 12,
      `${core.id} miss ${core.missDistanceM.toFixed(1)} m`);
  }
});

test('M3: Falcon 9 RTLS threshold is 40 t; below it fails honestly', () => {
  const good = Falcon.runMission({ stage1ReserveKg: 40000 });
  assert.equal(good.boosterState.phase, 'landed');
  assert.ok(good.boosterState.missDistanceM <= 12);
  const bad = Falcon.runMission({ stage1ReserveKg: 35000 });
  assert.equal(bad.boosterState.phase, 'crashed');
  assert.ok(bad.finalState.warnings.some((w) =>
    w.includes('Boostback propellant exhausted')));
});

test('M3: centre core lands at the 18 t thermal recovery minimum', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 36500, stage1ReserveKg: 36000,
    script: [{ t: 160, cmd: { stage1ReserveKg: 18000 } }] });
  assert.equal(r.cores[1].phase, 'landed');
  assert.ok(r.cores[1].missDistanceM <= 12,
    `centre miss ${r.cores[1].missDistanceM.toFixed(1)} m`);
});

test('M8: propellant exhaustion is SECO failure, never success', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 36500, stage1ReserveKg: 36000 });
  assert.equal(r.finalState.seco.success, false);
  assert.match(r.finalState.seco.failureReason, /propellant exhausted/);
  const types = r.events.map((e) => e.type);
  assert.ok(types.includes('seco-failed'));
  assert.ok(!r.events.some((e) => e.type === 'seco' && e.success));
});

test('M8: S2 steering loss reduced below the ~245 m/s audit baseline', () => {
  const r = Falcon.runMission({});
  const loss = r.finalState.guidanceMetrics.s2SteeringLossMps;
  assert.ok(loss > 0 && loss < 245, `steering loss ${Math.round(loss)} m/s`);
  assert.equal(r.finalState.seco.success, true);
});

test('M9: displayed required delta-v includes losses, tracks flown', () => {
  const m = Falcon.createMission({});
  const pad = m.snapshot().deltaV;
  assert.ok(pad.requiredMps > 8500 && pad.requiredMps < 9800,
    `pad required ${Math.round(pad.requiredMps)} m/s (not loss-free 7,565)`);
  const r = Falcon.runMission({});
  const flown = r.finalState.guidanceMetrics.ascentThrustDvMps;
  assert.ok(Math.abs(pad.requiredMps - flown) < 450,
    `displayed ${Math.round(pad.requiredMps)} vs flown ${Math.round(flown)}`);
  assert.ok(pad.budgetMps > pad.requiredMps && pad.affordable);
});

test('M9: integration uses the solver delta-v, no Heavy duplicate', () => {
  assert.match(integration, /snap\.deltaV/);
  assert.match(integration, /One honest delta-v model/);
});

test('M11: LC-39A rotation credit and azimuth/inclination geometry', () => {
  const east = Falcon.createMission({}).snapshot().target;
  assert.ok(Math.abs(east.rotationCreditMps - 408) < 2,
    `rotation credit ${east.rotationCreditMps.toFixed(1)} m/s`);
  assert.ok(Math.abs(east.flownInclinationDeg - 28.6084) < 0.01);
  assert.ok(Math.abs(east.launchAzimuthDeg - 90) < 0.01);
  const iss = Falcon.createMission({ targetInclinationDeg: 51.6 })
    .snapshot().target;
  assert.ok(Math.abs(iss.flownInclinationDeg - 51.6) < 0.01);
  assert.ok(Math.abs(iss.launchAzimuthDeg - 45.0) < 0.5,
    `ISS azimuth ${iss.launchAzimuthDeg.toFixed(1)}`);
  /* Below-latitude target: flown inclination clamps to latitude
   * and the remainder is charged as plane change. */
  const eq = Falcon.createMission({ targetInclinationDeg: 0 }).snapshot();
  assert.ok(Math.abs(eq.target.flownInclinationDeg - 28.6084) < 0.01);
  assert.ok(eq.deltaV.requiredMps > eastAltitudeRequired() + 3000,
    'equatorial target from 28.6 deg latitude is expensive, honestly');
  function eastAltitudeRequired() {
    return Falcon.createMission({}).snapshot().deltaV.requiredMps;
  }
});

test('M11: one-state map is the ECI basis, panel setting is 30 t/core', () => {
  assert.match(app, /const a=b\.cosLat\*v\[0\]\+b\.sinLat\*v\[2\]/); /*154 exact rigid basis*/
  assert.match(app, /178x204 km/);
  assert.match(app, /Reserve ~30 t\/core/);
});
