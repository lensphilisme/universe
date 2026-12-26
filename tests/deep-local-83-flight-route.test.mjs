/* deep-local-83 flight-route audit batch (local only, headless maths).
 * Findings fixed:
 * 1. Walkthrough judged the proven Moon round trip (owner exact setup:
 *    Falcon Heavy, capsule 12,519 kg, kit 24,938 + 2,562 onboard =
 *    27,500 total, lunar shield, Reserve 30) as "capture total short":
 *    tank Δv is 3,787 m/s but the summary threshold was the 3,870 m/s
 *    flown-effective figure (includes trunk jettison). Threshold is
 *    now 3,780 tank Δv; 27,000 total + lunar (3,748) still reads short.
 * 2. Walkthrough chute teaching copy said 160/55 m/s; solver gates
 *    are 180/80 m/s (deep-local-45/54).
 * 3. Deploy pressed while ascending (skip-out apex) was silently
 *    dropped in BOTH return paths, then impact. It now queues.
 * 4. Trunk jettison set entry mass to 9,500+fuel unconditionally:
 *    it added mass to a lighter ship and would vanish ~6 t from
 *    Orion/ESM. Crew-Dragon-only, never increases mass. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';
import '../universe-draco.js';
import Vehicles from '../universe-vehicles.js';
import Ret from '../universe-dragon-return.js';
import WT from '../universe-walkthrough.js';

const P = globalThis.UniversePhysics;
const R = 6371000;

function summaryFor(kitKg, shieldId) {
  const plan = Vehicles.plan(kitKg, 12519, 'moon', shieldId, 'crew-dragon');
  return { plan, sum: WT.summaryText({
    dest: 'moon', spacecraft: 'crew-dragon', vehicle: 'falcon-heavy',
    shield: { id: shieldId }, fuel: plan.fuelKg, onboard: plan.onboardKg,
    kit: plan.declaredKg, dv: plan.dvMps, req: plan.requiredDvMps,
    reqKg: plan.requiredFuelKg, flown: plan.flownMassKg, reserveT: 30,
    targetAltKm: 200 }) };
}

test('Dragon-alone round-trip setup judged capture-short (moon229 pricing)', () => {
  const { plan, sum } = summaryFor(24938, 'lunar');
  assert.equal(plan.fuelKg, 27500);
  assert.equal(plan.flownMassKg, 37987);
  // Independent rocket equation: dry 12,519-2,562+530 = 10,487 kg.
  const dv = 300 * 9.80665 * Math.log((10487 + 27500) / 10487);
  assert.ok(Math.abs(plan.dvMps - dv) < 0.5, `${plan.dvMps} vs ${dv}`);
  assert.match(sum.line, /capture total short/);
  assert.match(sum.line, /fuel 27,500 kg total \(24,938 kit/);
  assert.equal(sum.warn, true);
});

test('27,000 total + lunar shield still reads short (captures, no return)', () => {
  const { sum } = summaryFor(27000 - 2562, 'lunar');
  assert.match(sum.line, /capture total short/);
  assert.equal(sum.warn, true);
});

test('Dragon-alone one-way setup still capture-short; kit/total both stated', () => {
  const { plan, sum } = summaryFor(24438, 'leo');
  assert.equal(plan.fuelKg, 27000);
  assert.match(sum.line, /capture total short/);
  assert.match(sum.line, /fuel 27,000 kg total \(24,438 kit/);
});

test('chute teaching copy matches solver gates 180/80', () => {
  const wt = readFileSync(new URL('../universe-walkthrough.js', import.meta.url), 'utf8');
  assert.match(wt, /drogues at ≤5,486 m and ≤180 m\/s, mains at ≤1,829 m and ≤80 m\/s/);
  assert.ok(!wt.includes('≤160 m/s') && !wt.includes('≤55 m/s'));
  assert.equal(Ret.VEHICLE.drogueMaxSpeedMps, 180);
  assert.equal(Ret.VEHICLE.mainMaxSpeedMps, 80);
});

test('guidance: Deploy while ascending queues, never silently refused', () => {
  const s = { p: [0, 0, R + 3000], v: [0, 0, 50], elapsed: 0,
    propulsion: { spacecraft: 'crew-dragon', dryKg: 10487, fuelKg: 100 },
    air: { id: 'earth', h: 3000, speed: 60, q: 2000,
      relative: [0, 0, 50], up: [0, 0, 1] } };
  P.beginEarthReturn(s, 1, 'leo');
  assert.equal(P.commandDragonReturn(s, 'drogue'), true);
  assert.equal(s.returnVehicle.drogueRequested, true);
  assert.equal(s.returnVehicle.mainRequested, true);
});

test('return solver: Deploy while ascending queues and deploys descending', () => {
  const sol = Ret.create({ position: [R + 4000, 0, 0],
    velocity: [30, 545, 0], dragonMassKg: 12519 }); // radial +30 ascending, ~80 m/s air-relative (Earth rotation)
  sol.controls({ chuteMode: 'hold', deploy: true }); // ascending + hold: only the queued command can fire the drogue
  let snap = sol.snapshot(), mainCommanded = false;
  for (let i = 0; i < 4000 && !snap.done; i++) {
    snap = sol.step(0.5);
    if (!mainCommanded && snap.chuteStatus === 'drogue' &&
        snap.altitude <= 1829 && snap.speedRel <= 80) {
      sol.controls({ deploy: true }); mainCommanded = true;
    }
  }
  assert.ok(snap.events.some((e) => e.type === 'drogue'), 'drogue deployed');
  assert.ok(snap.events.some((e) => e.type === 'main'), 'main deployed');
  assert.notEqual(snap.failure, 'parachute-failure');
  assert.ok(snap.contact && snap.contact.speedMps < 15,
    `contact ${snap.contact && snap.contact.speedMps} m/s`);
});

test('trunk jettison: crew-only, never adds or vanishes mass', () => {
  const crew = { propulsion: { spacecraft: 'crew-dragon', dryKg: 10487, fuelKg: 100 } };
  P.beginEarthReturn(crew, 1, 'lunar');
  crew.returnVehicle.massKg = 10487 + 100;
  assert.equal(P.jettisonTrunk(crew), true);
  assert.equal(crew.returnVehicle.massKg, 10030 + 100 /* deep-local-130 lunar shield */);

  const light = { propulsion: { spacecraft: 'crew-dragon', dryKg: 8000, fuelKg: 500 } };
  P.beginEarthReturn(light, 1, 'leo');
  light.returnVehicle.massKg = 8500;
  P.jettisonTrunk(light);
  assert.ok(light.returnVehicle.massKg <= 8500, 'jettison never adds mass');

  /* deep-local-90: the service module itself separates
   * before entry (real ESM jettison); entering at full
   * stack mass impacted under parachutes in the Mars
   * return proof. Capsule dry = stack dry - 6,185 kg
   * module, remaining fuel mass stays aboard. */
  const orion = { propulsion: { spacecraft: 'orion-esm', dryKg: 15483, fuelKg: 500 } };
  P.beginEarthReturn(orion, 1, 'leo');
  orion.returnVehicle.massKg = 15983;
  assert.equal(P.jettisonTrunk(orion), true);
  assert.equal(orion.returnVehicle.massKg, 9500 + 500,
    'ESM separates, capsule (9,500 kg floor) + fuel enters');
  /* Skip-out re-entry resets massKg to full stack in the
   * entry transition; jettison must re-enforce capsule
   * mass instead of no-opping (deep-local-90 proof). */
  orion.returnVehicle.massKg = 15983;
  assert.equal(P.jettisonTrunk(orion), true);
  assert.equal(orion.returnVehicle.massKg, 9500 + 500);
});
