import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';
import '../universe-draco.js';
import '../universe-physics.js';
import V from '../universe-vehicles.js';

const plan = V.plan(24938, 12519, 'moon', 'lunar', 'crew-dragon');
const target = { periapsisRadius: 6571000, apoapsisRadius: 6571000 };

test('Heavy lunar preset has the impulse budget but cannot inject in one orbit', () => {
  assert.equal(plan.fuelKg, 27500);
  assert.equal(plan.dryKg, 10487);
  assert.equal(plan.flownMassKg, 37987);
  assert.equal(plan.thrustN, 1600);
  const mission = Falcon.runMission({
    vehicle: 'falcon-heavy', dragonMassKg: plan.flownMassKg,
    dragonFuelKg: plan.fuelKg, dragonOnboardKg: plan.onboardKg,
    dragonKitKg: plan.declaredKg, stage1ReserveKg: 30000,
    targetAltitudeM: 200000, targetInclinationDeg: 28.6084, guidance: 'autopilot'
  });
  const b = V.lunarDeparture(plan, mission.orbit);
  assert.ok(Math.abs(b.periodS - mission.orbit.period) < 0.01);
  assert.ok(Math.abs(b.needMps - 3131.4) < 1);
  assert.ok(Math.abs(b.firstOrbitMps - 231.73) < 1);
  assert.ok(Math.abs(b.fullThrustS / 3600 - 12.71) < 0.01);
  assert.ok(b.fuelCoversImpulse && b.firstOrbitExcluded);
});

test('estimate respects fuel limits and distance and leaves the plan untouched', () => {
  const tiny = Object.freeze({...plan, fuelKg: 1});
  const b = V.lunarDeparture(tiny, target);
  assert.ok(b.firstOrbitExcluded && !b.fuelCoversImpulse);
  assert.ok(Math.abs(b.firstOrbitMps - 300 * 9.80665 * Math.log(10488 / 10487)) < 1e-8);
  assert.ok(V.lunarDeparture(plan, target, 360000000).needMps < V.lunarDeparture(plan, target).needMps);
  assert.equal(V.lunarDeparture(plan, {...target, periapsisRadius: 6100000}), null);
  assert.equal(V.lunarDeparture(plan, target, NaN), null);
  assert.equal(V.lunarDeparture(null, target), null);
});
