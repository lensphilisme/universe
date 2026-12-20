/* deep-local-88 flight batch (local only, headless maths).
 * Proven faults fixed, only universe-guidance.js /
 * universe-vehicles.js / universe-walkthrough.js touched:
 * 1. coast-dry + fuel>0 never recovered: Moon guidance fell
 *    through every phase to null and the generic pursuit
 *    autopilot burned instead of departure/transfer guidance.
 * 2. _phasingSince was not reset on transfer-missed,
 *    arrival-missed, rephase->phasing or initial phasing entry,
 *    so stale timers fired align/period-adjust searches at once.
 * 3. Capsule below dry floor threw (Draco inventory wet mass
 *    <=2,562 kg) or priced an impossibly light dry ship;
 *    plan/walkthrough must never throw on finite input.
 * 4. Walkthrough lift/reserve warnings were Moon-only: Falcon 9
 *    Earth orbit at 37,987 kg flown Reserve 30 read clean, and
 *    Heavy Moon Reserve 32 borderline warned nowhere in summary.
 * Owner presets preserved exact: capsule 12,519 kg, kit
 * 24,938 + 2,562 onboard = 27,500 total, lunar shield,
 * Reserve 30, flown 37,987 kg, summary warn=false. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';

const require = createRequire(import.meta.url);
const P = globalThis.UniversePhysics;
const Vehicles = require('../universe-vehicles.js');
globalThis.UniverseVehicles = Vehicles;

/* Walkthrough document stub (polish34 pattern), set before load. */
const state = {
  lcVehicle: 'falcon-heavy', lcSpacecraft: 'crew-dragon', lcFollowCore: 'dragon',
  lcGuidance: 'autopilot', lcThrottle: '100', lcPitch: '0',
  lcMissionDestination: 'moon', lcDragonFuel: '24938', lcPayload: '12519',
  lcTargetAlt: '200', lcTargetInc: '28.6084', lcHeatShield: 'lunar',
  lcLunarOrbit: '0', lcReserve: '30', lcLandDown: '', lcWind: '5',
};
const destOptions = ['earth', 'moon', 'mars', 'manual', 'jupiter']
  .map((v) => ({ value: v, textContent: v === 'earth' ? 'Earth orbit'
    : v === 'manual' ? 'Manual' : v[0].toUpperCase() + v.slice(1) + ' orbit' }));
globalThis.document = {
  readyState: 'loading',
  addEventListener() {},
  getElementById(id) {
    return { value: state[id] ?? '', options: id === 'lcMissionDestination' ? destOptions : undefined };
  },
};
const WT = require('../universe-walkthrough.js');
const set = (patch) => Object.assign(state, patch);
const card = (id) => WT.INFO[id][1]();

/* ---- guidance harness (deep-local-76 fixture pattern) ---- */
const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
const RE = P.bodies.earth[0], RM = P.bodies.moon[0], AU = P.AU;
const moonDist = 384400000, rate = Math.sqrt(muE / moonDist ** 3);
const moonAt = (t) => { const a = 0.7 + rate * t;
  return { id: 'moon', p: [moonDist * Math.cos(a), moonDist * Math.sin(a), 0],
    v: [-moonDist * rate * Math.sin(a), moonDist * rate * Math.cos(a), 0], mu: muM, radius: RM }; };
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: RE };
const earthMoon = (t) => [earth, moonAt(t)];
const moonTarget = (t) => ({ p: moonAt(t).p, v: moonAt(t).v });
function ship(p, v, prop) {
  const s = P.start(p, v);
  s.propulsion = Object.assign({ dryKg: 10487, fuelKg: 5000, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0 }, prop);
  return s;
}
function run(s, steps, dt, ptsFn = earthMoon, targetFn = moonTarget) {
  for (let i = 0; i < steps; i++)
    P.step(s, dt, targetFn(s.elapsed), ptsFn(s.elapsed), P.G0, 30000);
  return s.propulsion;
}
const r0 = RE + 200000, vc = Math.sqrt(muE / r0);
const ellipseV = (apoRadius) => Math.sqrt(muE * (2 / r0 - 1 / ((r0 + apoRadius) / 2)));

test('1 coast-dry + fuel recovers Moon departure, burns departure guidance', () => {
  const s = ship([r0, 0, 0], [0, vc, 0], { destinationId: 'moon',
    guidancePhase: 'coast-dry', _corrDv: 50, _alignDir: [0, 0, 1] });
  const pr = run(s, 20, 5);
  assert.equal(pr.guidancePhase, 'departure');
  assert.ok(pr.usedDeltaVMps > 5, 'departure burn flown, dv ' + pr.usedDeltaVMps);
  assert.equal(pr._corrDv, 0, 'stale correction latch cleared');
  assert.equal(pr._alignDir, null, 'stale align latch cleared');
});

test('1 coast-dry + fuel at transfer energy recovers transfer, no pursuit burn', () => {
  const s = ship([r0, 0, 0], [0, ellipseV(4e8), 0],
    { destinationId: 'moon', guidancePhase: 'coast-dry' });
  const pr = run(s, 5, 5);
  assert.equal(pr.guidancePhase, 'transfer');
  assert.equal(pr.usedDeltaVMps, 0, 'transfer coast, no generic pursuit burn');
  assert.equal(pr.fuelKg, 5000);
});

test('1 coast-dry + fuel near Moon recovers arrival/capture', () => {
  const m = moonAt(0), rM = 2.8e6;
  const vM = Math.sqrt(muM * (2 / rM - 1 / 1.4e7));
  const s = ship([m.p[0] + rM, m.p[1], 0], [m.v[0], m.v[1] + vM, 0],
    { destinationId: 'moon', guidancePhase: 'coast-dry' });
  const pr = run(s, 5, 5);
  assert.equal(pr.guidancePhase, 'lunar-orbit');
});

test('1 coast-dry still dry stays coast-dry, zero burn', () => {
  const s = ship([r0, 0, 0], [0, vc, 0],
    { destinationId: 'moon', guidancePhase: 'departure', fuelKg: 0 });
  const pr = run(s, 5, 5);
  assert.equal(pr.guidancePhase, 'coast-dry');
  assert.equal(pr.usedDeltaVMps, 0);
});

test('1 coast-dry + fuel Mars in parking orbit re-plans departure, not cruise', () => {
  const earthH = { id: 'earth', p: [AU, 0, 0], v: [0, 29780, 0], mu: muE, radius: RE };
  const mars = { id: 'mars', p: [0, 0, 1.52 * AU], v: [-24000, 0, 0],
    mu: P.bodies.mars[1], radius: P.bodies.mars[0] };
  const sun = { id: 'sun', p: [0, 0, 0], v: [0, 0, 0],
    mu: P.bodies.sun[1], radius: P.bodies.sun[0] };
  const stale = { escapeAt: -86400, arrivalAt: 200 * 86400, leadDays: 20,
    vinfDepVec: [3000, 0, 0], vinfDepMps: 3000, vinfArrVec: [-2000, 0, 0],
    vinfArrMps: 2000, tofDays: 200, totalDvMps: 6000 };
  const s = ship([AU + r0, 0, 0], [0, 29780 + vc, 0],
    { destinationId: 'mars', guidancePhase: 'coast-dry', fuelKg: 20000, _marsPlan: stale });
  const pr = run(s, 1, 5, () => [sun, earthH, moonAt(0), mars],
    () => ({ p: mars.p, v: mars.v }));
  assert.ok(pr.guidancePhase === 'mars-wait' || pr.guidancePhase === 'mars-departure',
    'recovered to ' + pr.guidancePhase);
  assert.ok(pr._marsPlan.escapeAt > 0, 'stale plan replaced');
  assert.ok(!pr._marsCorrBurning, 'no cruise correction in parking orbit');
});

test('2 phasing timer resets on every phasing/rephase entry', () => {
  // initial entry (phase re-derived) with stale timer
  let s = ship([r0, 0, 0], [0, ellipseV(1.2e8), 0],
    { destinationId: 'moon', guidancePhase: null, _phasingSince: -999999 });
  s.elapsed = 31337;
  assert.equal(run(s, 1, 5).guidancePhase, 'phasing');
  assert.equal(s.propulsion._phasingSince, 31337);
  // departure -> phasing
  s = ship([r0, 0, 0], [0, ellipseV(1.2e8), 0],
    { destinationId: 'moon', guidancePhase: 'departure', _phasingSince: -999999 });
  s.elapsed = 999;
  run(s, 1, 5);
  assert.equal(s.propulsion.guidancePhase, 'phasing');
  assert.equal(s.propulsion._phasingSince, 999);
  // transfer missed -> phasing
  s = ship([1.5e8, 0, 0], [-500, 900, 0],
    { destinationId: 'moon', guidancePhase: 'transfer', _transferAt: 0, _phasingSince: -999999 });
  s.elapsed = 4 * 86400;
  run(s, 1, 5);
  assert.equal(s.propulsion.guidancePhase, 'phasing');
  assert.equal(s.propulsion._phasingSince, 4 * 86400);
  // arrival missed -> rephase
  const m = moonAt(0);
  s = ship([m.p[0] + 1.3e8, m.p[1], 0], [m.v[0] + 500, m.v[1], 0],
    { destinationId: 'moon', guidancePhase: 'arrival', _phasingSince: -999999 });
  s.elapsed = 7777;
  run(s, 1, 5);
  assert.equal(s.propulsion.guidancePhase, 'rephase');
  assert.equal(s.propulsion._phasingSince, 7777);
  // rephase -> phasing at apoapsis, apo radius inside 290 Mm gate
  const a = (2.8e8 + r0) / 2, vApo = Math.sqrt(muE * (2 / 2.8e8 - 1 / a));
  s = ship([2.8e8, 0, 0], [0, vApo, 0],
    { destinationId: 'moon', guidancePhase: 'rephase', _phasingSince: -999999 });
  s.elapsed = 4242;
  run(s, 1, 5);
  assert.equal(s.propulsion.guidancePhase, 'phasing');
  assert.equal(s.propulsion._phasingSince, 4242);
  // staying in phasing does NOT reset the timer every step
  s = ship([r0, 0, 0], [0, ellipseV(1.2e8), 0],
    { destinationId: 'moon', guidancePhase: 'phasing', _phasingSince: 1000,
      _alignChecked: true, _forcedAlignChecked: true, _phaseChecked: true });
  s.elapsed = 2000;
  run(s, 3, 5);
  assert.equal(s.propulsion._phasingSince, 1000);
});

test('3 capsule dry floor enforced and warned, owner preset exact', () => {
  const owner = Vehicles.plan(24938, 12519, 'moon', 'lunar', 'crew-dragon');
  assert.equal(owner.flownMassKg, 37987);
  assert.equal(owner.fuelKg, 27500);
  assert.equal(owner.dryKg, 10487);
  assert.equal(owner.belowDryFloor, false);
  assert.equal(owner.capsuleWarning, null);
  const dv = 300 * 9.80665 * Math.log((10487 + 27500) / 10487);
  assert.ok(Math.abs(owner.dvMps - dv) < 0.5);
  for (const capsule of [0, 1, 2562, 2563, 5000, 12061]) {
    const plan = Vehicles.plan(24938, capsule, 'moon', 'lunar', 'crew-dragon');
    assert.equal(plan.belowDryFloor, true, 'capsule ' + capsule);
    assert.equal(plan.dryFloorEnforced, true);
    assert.ok(plan.capsuleWarning.includes('below'), plan.capsuleWarning);
    assert.equal(plan.capsuleKg, 12062, 'floor capsule 9500+2562');
    assert.equal(plan.dryKg, 10030, 'dry at floor 9500+530, never below');
    assert.ok(plan.dryKg >= plan.dryFloorKg);
  }
  // at/above floor untouched
  assert.equal(Vehicles.plan(0, 12062, 'earth', 'leo', 'crew-dragon').belowDryFloor, false);
  // other spacecraft: capsule below dry floor enforced to floor
  const orion = Vehicles.plan(0, 100, 'mars', 'leo', 'orion-esm');
  assert.equal(orion.belowDryFloor, true);
  assert.equal(orion.dryKg, 15483);
  assert.ok(orion.capsuleWarning);
  // walkthrough surfaces it: summary warn + payload card
  set({ lcPayload: '100', lcMissionDestination: 'earth', lcVehicle: 'falcon-heavy',
    lcDragonFuel: '0', lcHeatShield: 'leo', lcReserve: '30' });
  const p = WT.fuelPlan();
  assert.equal(p.belowDryFloor, true);
  assert.equal(p.capsule, 12062);
  const sum = WT.summaryText(p);
  assert.equal(sum.warn, true);
  assert.match(sum.line, /below the 12062 kg floor/);
  assert.match(card('lcPayload'), /below this spacecraft/);
  set({ lcPayload: '12519' });
});

test('3 plan never throws on finite input, outputs finite', () => {
  const vals = [-1e308, -5, 0, 1, 2562, 12519, 1e6, 1e308];
  for (const declared of vals) for (const capsule of vals)
    for (const craft of ['crew-dragon', 'dragon-sm', 'orion-esm', 'bogus'])
      for (const dest of ['earth', 'moon', 'mars', 'manual', 'jupiter'])
        for (const shield of ['leo', 'lunar', 'bogus']) {
          const plan = Vehicles.plan(declared, capsule, dest, shield, craft);
          for (const k of ['declaredKg', 'fuelKg', 'dryKg', 'flownMassKg',
            'kitKg', 'dvMps', 'requiredDvMps', 'requiredFuelKg'])
            assert.ok(Number.isFinite(plan[k]),
              `${k}=${plan[k]} declared=${declared} capsule=${capsule} ${craft} ${dest} ${shield}`);
          assert.ok(plan.dryKg >= plan.dryFloorKg, 'dry floor holds');
        }
});

test('3 walkthrough never throws on finite field values, no NaN/Infinity cards', () => {
  const extremes = ['-100000', '-1', '0', '1', '12519', '1e6', '1e308'];
  const fields = ['lcDragonFuel', 'lcPayload', 'lcTargetAlt', 'lcTargetInc',
    'lcReserve', 'lcThrottle', 'lcPitch', 'lcWind'];
  for (const dest of ['earth', 'moon', 'mars', 'manual', 'jupiter'])
    for (const craft of ['crew-dragon', 'dragon-sm', 'orion-esm'])
      for (const v of extremes) {
        set({ lcMissionDestination: dest, lcSpacecraft: craft, lcVehicle: 'falcon9' });
        for (const f of fields) set({ [f]: v });
        const p = WT.fuelPlan();
        const sum = WT.summaryText(p);
        assert.equal(typeof sum.line, 'string');
        assert.ok(!/NaN|Infinity|undefined/.test(sum.line), sum.line);
        for (const id of WT.infoIds) {
          const text = card(id);
          assert.ok(!/NaN|Infinity|undefined/.test(text),
            `${id} dest=${dest} craft=${craft} v=${v}: ${text.slice(0, 160)}`);
        }
      }
  set({ lcVehicle: 'falcon-heavy', lcSpacecraft: 'crew-dragon',
    lcMissionDestination: 'moon', lcDragonFuel: '24938', lcPayload: '12519',
    lcTargetAlt: '200', lcTargetInc: '28.6084', lcHeatShield: 'lunar',
    lcReserve: '30', lcThrottle: '100', lcPitch: '0', lcWind: '5' });
});

test('4 lift/reserve warning every destination, owner preset clean', () => {
  const base = { spacecraft: 'crew-dragon', shield: { id: 'lunar' }, fuel: 27500,
    onboard: 2562, kit: 24938, dv: 3787, req: 3132, reqKg: 17355,
    flown: 37987, targetAltKm: 200 };
  // Falcon 9 Earth orbit, flown 37,987, Reserve 30: was clean
  let s = WT.summaryText({ ...base, dest: 'earth', vehicle: 'falcon9', reserveT: 30, req: 0 });
  assert.equal(s.warn, true);
  assert.match(s.line, /Falcon 9 cannot lift 37,987 kg/);
  // every destination, Falcon 9 heavy mass
  for (const dest of ['earth', 'manual', 'moon', 'mars', 'jupiter']) {
    s = WT.summaryText({ ...base, dest, vehicle: 'falcon9', reserveT: 30 });
    assert.equal(s.warn, true, dest);
    assert.match(s.line, /Falcon 9 cannot lift/, dest);
  }
  // Heavy Moon Reserve 32 borderline warns; 29/30/31 stay clean
  s = WT.summaryText({ ...base, dest: 'moon', vehicle: 'falcon-heavy', reserveT: 32 });
  assert.equal(s.warn, true);
  assert.match(s.line, /Reserve 32 t\/core is borderline/);
  for (const reserveT of [29, 30, 31]) {
    s = WT.summaryText({ ...base, dest: 'moon', vehicle: 'falcon-heavy', reserveT });
    assert.equal(s.warn, false, 'reserve ' + reserveT + ': ' + s.line);
  }
  // reserve extremes warn for Earth/manual too, not only Moon
  for (const dest of ['earth', 'manual']) {
    s = WT.summaryText({ ...base, dest, vehicle: 'falcon-heavy', reserveT: 33, req: 0 });
    assert.equal(s.warn, true, dest + ' reserve33');
    assert.match(s.line, /misses stable parking orbit/);
    s = WT.summaryText({ ...base, dest, vehicle: 'falcon-heavy', reserveT: 28, req: 0 });
    assert.equal(s.warn, true, dest + ' reserve28');
    assert.match(s.line, /side cores crash/);
    s = WT.summaryText({ ...base, dest, vehicle: 'falcon-heavy', reserveT: 32, req: 0 });
    assert.equal(s.warn, true, dest + ' reserve32');
    assert.match(s.line, /borderline/);
  }
  // Heavy beyond proven flown mass warns on Earth too
  s = WT.summaryText({ ...base, dest: 'earth', vehicle: 'falcon-heavy',
    reserveT: 30, req: 0, flown: 42030 });
  assert.equal(s.warn, true);
  assert.match(s.line, /beyond the heaviest proven recoverable/);
  // owner preset through the real fuelPlan path stays exact and clean
  const p = WT.fuelPlan();
  assert.equal(p.flown, 37987);
  assert.equal(p.fuel, 27500);
  assert.equal(p.kit, 24938);
  assert.equal(p.capsule, 12519);
  s = WT.summaryText(p);
  assert.equal(s.warn, false, s.line);
  assert.match(s.line, /thin margin/);
  // reserve card: F9 lift + Heavy 32 warning mark
  set({ lcVehicle: 'falcon9', lcMissionDestination: 'earth', lcReserve: '30' });
  assert.match(card('lcReserve'), /⚠ Falcon 9 cannot lift 37,987 kg/);
  set({ lcVehicle: 'falcon-heavy', lcMissionDestination: 'moon', lcReserve: '32' });
  assert.match(card('lcReserve'), /⚠ At 37,987 kg flown, 32 t\/core/);
  set({ lcReserve: '30' });
});
