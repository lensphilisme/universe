/* deep-local-101 tranche B — FLIGHT audit/fix (local only,
 * headless; owner device verdict governs, live is deep-local-46
 * only). Stamp stays deep-local-101, worlds not regenerated.
 * Reproduced before fixing, by module:
 *  - physics: step dt=0 with propulsion divided by dt and NaN'd
 *    p/v/fuel in one paused frame; invalid limit/cruise/Isp/
 *    thrust/beta NaN'd state; density/gravity NaN; atmosphere
 *    beta 0 Infinity drag, signed speed negative heat; fieldInto
 *    null point threw, negative mu repulsive; advancePoints
 *    tau Infinity NaN'd bodies; orbitVelocity NaN vector.
 *  - guidance: return aero dt/mass NaN poisoned reef/beta, auto
 *    canopy could deploy underground; vent-hold with no
 *    propulsion claimed success, late vent silent dead button;
 *    returnThermal NaN heat made shield immortal, negative dt
 *    healed damage; TEI/Mars pricing NaN into panel; Kepler
 *    null threw; dragonXInterlock NaN air read calm and could
 *    unlock engine ports in entry; returnPhaseFor(number) threw.
 *  - draco: inherited mode 'constructor' threw; exported
 *    ports/sets mutable (poisoned aft set rated 72,600 N);
 *    sync onboard above tank hid kit fuel; pulse dry NaN
 *    debited fuel for NaN dv; steer negative maxRate wrong way.
 *  - vehicles: requiredDv is departure-only but 'sufficient'
 *    read as priced capture for Mars/Jupiter; poisoned shield
 *    record priced NaN ship.
 *  - walkthrough: summaryText mutated input (frozen plan
 *    threw), bare 'lunar' shield priced LEO, unknown
 *    destination with req 0 read clean, present-but-invalid
 *    fields (negative fuel, Reserve 100, inc 999) read clean;
 *    INFO/DESTINATIONS mutable.
 *  - cues: DROGUE/MAIN mutable, unknown canopy priced as
 *    drogue, chute window open underground, landing-burn cue
 *    after landed, heat cue negative ETA / unknown remaining
 *    printed 0%, act() with no handler claimed ok.
 *  - return-preview: formatPreview(null) threw, outcome
 *    'constructor' printed Object source, negative/huge
 *    duration walls, zero position read returnable, string
 *    periapsis coerced clean.
 *  - trajectory-map: zero Moon vector read INTERCEPT, captured
 *    phase with no Moon state claimed lunar orbit, string/bool
 *    dv coerced numeric ('' read FUEL SHORT).
 *  - sim: BODIES mutable, zero-axis quaternion non-unit,
 *    negative mu repulsive, negative takeoff hang time,
 *    orbital helpers NaN on negative mu/r/a, gamma(NaN) NaN,
 *    negative mass negative relativistic energy, rigid-body
 *    dt Infinity integrated Infinity, aero negative rho
 *    anti-drag.
 *  - dragon-return: create(initial,null)/controls(null) threw,
 *    onboard NaN in snapshot, deploy queued after done/failure
 *    (fake success), late vent silent, 150 m chute-failure
 *    latch fired with drogues out decelerating through the
 *    main gate (preview disagreed with flown guidance),
 *    density/heatIndicator NaN.
 * Finite goldens bit-identical; owner preset exact clean. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
globalThis.window = globalThis;
require('../universe-physics.js');
const Draco = require('../universe-draco.js');
require('../universe-guidance.js');
const P = globalThis.UniversePhysics;
const Vehicles = require('../universe-vehicles.js');
const Walk = require('../universe-walkthrough.js');
const Cues = require('../universe-cues.js');
const Preview = require('../universe-return-preview.js');
const Traj = require('../universe-trajectory-map.js');
const Sim = require('../universe-sim.js');
const DR = require('../universe-dragon-return.js');

const finiteState = (s) => [...s.p, ...s.v].every(Number.isFinite);

test('101 owner preset exact and clean, stamp deep-local-101', () => {
  const plan = Vehicles.plan(24938, 12519, 'moon', 'lunar', 'crew-dragon');
  assert.equal(plan.capsuleKg, 12519);
  assert.equal(plan.kitKg, 24938);
  assert.equal(plan.onboardKg, 2562);
  assert.equal(plan.fuelKg, 27500);
  assert.equal(plan.flownMassKg, 37987);
  assert.equal(plan.shieldAblativeKg, 850);
  assert.ok(Math.abs(plan.dvMps - 3786.664126838191) < 1e-9, plan.dvMps);
  const base = { spacecraft: 'crew-dragon', shield: { id: 'lunar' },
    fuel: 27500, onboard: 2562, kit: 24938, dv: 3787, req: 3132,
    reqKg: 17355, flown: 37987, targetAltKm: 200 };
  for (const reserveT of [29, 30, 31]) {
    const s = Walk.summaryText({ ...base, dest: 'moon',
      vehicle: 'falcon-heavy', reserveT });
    assert.equal(s.warn, false, 'reserve ' + reserveT + ': ' + s.line);
  }
  const s32 = Walk.summaryText({ ...base, dest: 'moon',
    vehicle: 'falcon-heavy', reserveT: 32 });
  assert.equal(s32.warn, true);
  assert.match(s32.line, /Reserve 32 t\/core is borderline/);
  // Earth gate: Falcon 9, capsule 12,519, Reserve 15, target 200
  const earth = Walk.summaryText({ dest: 'earth',
    spacecraft: 'crew-dragon', shield: { id: 'leo' }, fuel: 2562,
    onboard: 2562, kit: 0, dv: 700, req: 0, flown: 12519,
    vehicle: 'falcon9', reserveT: 15, targetAltKm: 200 });
  assert.equal(earth.warn, false, earth.line);
  assert.match(read('universe-build.js'),
    /STAMP = '2026-12-23-deep-local-187'/);
  assert.match(read('tools/shell.html'), /2026-12-23-deep-local-187/);
});

test('101 physics: dt=0 and invalid propulsion/limit/beta never NaN state', () => {
  const tgt = { p: [6771000, 0, 0], v: [0, 7660, 0] };
  const s = P.start([6771000, 0, 0], [0, 7660, 0]);
  s.propulsion = { fuelKg: 100, dryKg: 10000, thrustN: 1600, ispS: 300 };
  P.step(s, 0, tgt, [], null, null);
  assert.deepEqual(s.p, [6771000, 0, 0]);
  assert.equal(s.propulsion.fuelKg, 100);
  const s2 = P.start([6771000, 0, 0], [0, 7660, 0]);
  s2.propulsion = { fuelKg: -5, dryKg: NaN, thrustN: -1600, ispS: 0 };
  P.step(s2, 1, tgt, [], NaN, NaN);
  assert.ok(finiteState(s2), JSON.stringify(s2));
  const c = P.start([6771000, 0, 0], [0, 7660, 0]);
  P.controlled(c, 1, [], [NaN, 0, 0], NaN);
  assert.ok(finiteState(c), JSON.stringify(c));
  const c2 = P.start([6771000, 0, 0], [0, 7660, 0]);
  P.controlled(c2, 1, [], [0, 0, 0], -50);
  assert.ok(finiteState(c2));
});

test('101 physics: density/gravity/atmosphere/field/orbitVelocity guards', () => {
  assert.equal(P.density('earth', NaN), 0);
  assert.equal(P.gravity('earth', NaN), null);
  const atm = P.atmosphere('earth', 100000, -7800, 0);
  assert.ok(Number.isFinite(atm.drag) && atm.heat >= 0, JSON.stringify(atm));
  const atm0 = P.atmosphere('earth', 100000, 7800, 0);
  assert.ok(Number.isFinite(atm0.drag));
  const out = [9, 9, 9];
  P.fieldInto([6771000, 0, 0],
    [null, { p: [0, 0, 0], mu: 3.986004418e14, radius: 6371000 },
     { p: [0, 0, 0], mu: -1 }], out);
  assert.ok(out[0] < -8 && out[0] > -9, 'real body still gravitates: ' + out);
  assert.deepEqual(P.orbitVelocity(NaN, -1, null), [0, 0, 0]);
  const ent = P.entry('earth', { h: NaN, v: NaN, angle: NaN,
    elapsed: NaN }, 1);
  assert.ok(Number.isFinite(ent.h) && Number.isFinite(ent.v) &&
    Number.isFinite(ent.elapsed), JSON.stringify(ent));
  const pts = [{ p: [6771000, 0, 0], v: [0, 7660, 0] }];
  assert.equal(P.advancePoints(pts, Infinity), pts);
});

test('101 guidance: thermal/vent/phase/pricing honesty', () => {
  const st = { shieldRemaining: 1, damage: 0, heatLoadJm2: 0 };
  P.returnThermal(st, NaN, 7000, 1, -5, 0);
  assert.equal(st.shieldRemaining, 1);
  assert.equal(st.damage, 0);
  assert.equal(P.commandDragonReturn({ phase: 'return-coast' }, 'vent-hold'),
    false, 'no propulsion: vent-hold must not claim success');
  assert.equal(P.returnPhaseFor(42), 'return-deorbit');
  assert.equal(P.teiCapturePrice({ errorKm: NaN, relSpeedMps: 100,
    fuelKg: 1000 }), null);
  assert.equal(P.marsCaptureDv(2500), 661.6403541157106);
  assert.equal(P.marsCaptureDv(NaN), null);
  assert.equal(P.marsCaptureDv(Infinity), null);
  assert.equal(P.marsTransferPrice(NaN, 1), null);
  assert.equal(Object.isFrozen(P.MARS_CAPTURE), true);
  assert.equal(P.planMarsTransfer(null, null, null), null);
});

test('101 guidance: Kepler/Lambert fail explicitly, golden unchanged', () => {
  const bad = P.keplerPropagate(null, null, NaN, 100);
  assert.equal(bad.keplerFailed, true);
  assert.ok([...bad.p, ...bad.v].every(Number.isFinite));
  assert.equal(P.lambertTransfer(null, null, 0, NaN), null);
  const muEM = P.bodies.earth[1] + P.bodies.moon[1];
  assert.deepEqual(
    P.keplerPropagate([356400e3, 0, 0],
      [0, Math.sqrt(muEM * (2 / 356400e3 - 1 / 381550e3)), 0],
      muEM, 5 * 86400),
    { p: [103677504.83721843, 358362195.44905543, 0],
      v: [-990.0082232871978, 354.3514063764946, 0] });
});

test('101 draco: inherited mode, frozen sets, sync clamp, pulse/steer', () => {
  assert.deepEqual(Draco.wrench('constructor'),
    { force: [0, 0, 0], torque: [0, 0, 0], rated: 0 });
  assert.equal(Object.isFrozen(Draco.sets), true);
  assert.equal(Object.isFrozen(Draco.sets.aft), true);
  assert.equal(Object.isFrozen(Draco.ports), true);
  const prop = { spacecraft: 'crew-dragon', fuelKg: 20000,
    dryKg: 10487, onboardKg: 99999 };
  Draco.sync(prop);
  assert.equal(prop.onboardKg, 2562);
  assert.equal(prop.kitKg, 17438);
  const dry = { spacecraft: 'crew-dragon', fuelKg: 100,
    dryKg: NaN, onboardKg: 100 };
  assert.equal(Draco.pulse(dry, 'aft', 0.1), null);
  assert.equal(dry.fuelKg, 100, 'no debit for invalid dry mass');
  assert.equal(Draco.steer(null, null, 1), undefined);
  const inv = Draco.inventory(12519, 24938, -850);
  assert.equal(inv.dryKg, 12519 - 2562, 'negative shield extra ignored');
  assert.ok(Number.isFinite(Draco.inventory(1e308, 1e308).flownMassKg));
});

test('101 vehicles: departure-only pricing is explicit', () => {
  const jup = Vehicles.plan(24938, 12519, 'jupiter', 'lunar', 'crew-dragon');
  assert.ok(Math.abs(jup.requiredDvMps - 3226.0973537557807) < 1e-9);
  assert.equal(jup.departureOnly, true);
  assert.equal(jup.captureIncluded, false);
  assert.equal(jup.sufficientForDeparture, true);
  assert.equal(jup.destination, 'jupiter');
  const moon = Vehicles.plan(24938, 12519, 'moon', 'lunar', 'crew-dragon');
  assert.equal(moon.departureOnly, true);
  assert.equal(moon.captureIncluded, true); /* deep-local-148 mission stack */
});

test('101 walkthrough: frozen input, invalid fields warn, frozen tables', () => {
  const frozen = Object.freeze({ dest: 'moon',
    spacecraft: 'crew-dragon', shield: 'lunar', fuel: 27500,
    onboard: 2562, kit: 24938, dv: 3787, req: 3132, flown: 37987,
    vehicle: 'falcon-heavy', reserveT: 30, targetAltKm: 200 });
  assert.equal(Walk.summaryText(frozen).warn, false,
    Walk.summaryText(frozen).line);
  const jup = Walk.summaryText({ dest: 'jupiter', fuel: 27500,
    dv: 9000, req: 0, flown: 37987, vehicle: 'falcon-heavy',
    reserveT: 30 });
  assert.equal(jup.warn, true);
  assert.match(jup.line, /capture at Jupiter is not proven or priced/);
  const neg = Walk.summaryText({ dest: 'earth', fuel: -5, dv: 100,
    req: 0, flown: 12519, vehicle: 'falcon9', reserveT: 15,
    targetAltKm: 200 });
  assert.equal(neg.warn, true);
  assert.match(neg.line, /fuel below zero/);
  const inc = Walk.summaryText({ dest: 'earth', fuel: 2562, dv: 700,
    req: 0, flown: 12519, vehicle: 'falcon9', reserveT: 15,
    targetAltKm: 200, targetIncDeg: 999 });
  assert.equal(inc.warn, true, inc.line);
  assert.equal(Object.isFrozen(Walk.DESTINATIONS), true);
  assert.equal(Object.isFrozen(Walk.INFO), true);
  assert.match(Walk.INFO.lcHeatShield[1](), /shield/i);
});

test('101 cues: frozen thresholds, unknown/underground canopy closed', () => {
  assert.deepEqual({ ...Cues.DROGUE }, { altM: 5486.4, maxSpeedMps: 180 });
  assert.deepEqual({ ...Cues.MAIN }, { altM: 1828.8, maxSpeedMps: 80 });
  assert.equal(Object.isFrozen(Cues.DROGUE), true);
  assert.equal(Object.isFrozen(Cues.MAIN), true);
  assert.equal(Cues.chuteWindowOpen(1000, 10, true, 'constructor'), false);
  assert.equal(Cues.secondsToChuteWindow(1000, 10, 'constructor'), null);
  assert.equal(Cues.chuteWindowOpen(-100, 10, true, 'main'), false);
  assert.equal(Cues.chuteWindowOpen(1000, -10, true, 'main'), false);
  const engine = Cues.createCueEngine({});
  assert.deepEqual(engine.act('nope'), { ok: false, reason: 'unknown-cue' });
});

test('101 return-preview: null/inherited/duration/assess honesty', () => {
  assert.match(Preview.formatPreview(null), /Preview unavailable/);
  const fmt = Preview.formatPreview({ outcome: 'constructor',
    durationS: -30, ventedKg: Infinity, entryMassKg: NaN });
  assert.ok(!/function Object/.test(fmt), fmt);
  assert.ok(!/-30s|Infinity|NaN/.test(fmt), fmt);
  const huge = Preview.formatPreview({ outcome: 'splashdown',
    durationS: 1e308 });
  assert.ok(huge.length < 300, huge);
  const zero = Preview.assessReturnStart({ position: [0, 0, 0],
    velocity: [0, 7000, 0] });
  assert.equal(zero.canStart, false);
  const str = Preview.assessReturnStart({ position: [6771000, 0, 0],
    velocity: [0, 7660, 0], periapsisKm: '40' });
  assert.equal(str.canStart, true, 'warn-and-allow preserved');
  assert.ok(str.warnings.some((w) => /sub-orbital/.test(w)),
    JSON.stringify(str.warnings));
});

test('101 trajectory-map: no Moon state is a miss, no type coercion', () => {
  const moonNowRel = [384400e3, 20000e3, 0];
  const a = 247 * Math.PI / 180;
  const moonArrivalRel = [384400e3 * Math.cos(a), 0,
    -384400e3 * Math.sin(a)];
  const v = Traj.parkingSpeedMps(200);
  const hit = Traj.geometry({ mode: 'hold', planeDeg: 1.0,
    moonNowRel, moonArrivalRel, orbitSpeedMps: v });
  assert.equal(hit.verdict, 'INTERCEPT');
  assert.notEqual(hit.moonStateValid, false);
  const zero = Traj.geometry({ mode: 'hold', planeDeg: 0,
    moonNowRel: [0, 0, 0], moonArrivalRel: [0, 0, 0],
    orbitSpeedMps: v });
  assert.equal(zero.intercept, false);
  assert.equal(zero.verdict, 'MISS');
  assert.equal(zero.moonStateValid, false);
  const coerced = Traj.geometry({ mode: 'hold', planeDeg: 1.0,
    moonNowRel, moonArrivalRel, orbitSpeedMps: v,
    dvAvailableMps: '' });
  assert.notEqual(coerced.verdict, 'FUEL SHORT',
    "'' must read unknown, not 0: " + JSON.stringify(coerced));
  const live = Traj.liveGeometry({ planeDeg: 0,
    moonNowRel: [0, 0, 0], moonArrivalRel: [0, 0, 0],
    dvAvailableMps: '' });
  assert.equal(live.verdict, 'MISS — no Moon state');
  assert.equal(live.fuelPriced, false);
  assert.equal(live.dvAvailableMps, null);
  Traj.draw(null, 390, 250, hit);
  Traj.drawLive(null, 390, 250, null);
});

test('101 sim: domain errors throw, BODIES frozen, goldens hold', () => {
  assert.equal(Object.isFrozen(Sim.BODIES), true);
  assert.equal(Object.isFrozen(Sim.BODIES.earth), true);
  assert.deepEqual(Sim.quatFromAxisAngle([0, 0, 0], 1.2), [0, 0, 0, 1]);
  assert.throws(() => Sim.quatFromAxisAngle([1, 0, 0], NaN), RangeError);
  assert.throws(() => Sim.gravityAccel([6771000, 0, 0], -1), RangeError);
  assert.throws(() => Sim.ballisticJump('earth', -10), RangeError);
  assert.throws(() => Sim.circularVelocity(-1, 6771000), RangeError);
  assert.throws(() => Sim.orbitalPeriod(3.986e14, -6771000), RangeError);
  assert.throws(() => Sim.orbitalElements([0, 0, 0], [0, 0, 0],
    3.986e14, 6371000), RangeError);
  assert.throws(() => Sim.gamma(NaN));
  assert.throws(() => Sim.relativisticKineticEnergy(-1, 1000), RangeError);
  assert.throws(() => Sim.inertiaSphere(-1, 1), RangeError);
  assert.throws(() => Sim.aeroForces({ density: -1,
    velocityBody: [100, 0, 0] }), RangeError);
  const body = Sim.createRigidBody({ dryMass: 1000 });
  const before = [...body.position];
  Sim.stepRigidBody(body, Infinity, {});
  assert.deepEqual(body.position, before);
  assert.ok(Sim.circularVelocity(3.986004418e14, 6771000) > 7600);
  assert.ok(Sim.visViva(3.986004418e14, 6771000, -10000000) > 0,
    'hyperbolic a<0 still priced');
});

test('101 dragon-return: null opts/controls, density/heat, snapshot', () => {
  assert.equal(DR.density(NaN), 0);
  assert.equal(DR.heatIndicator(NaN, NaN), 0);
  const dr = DR.create({ position: [6771000, 0, 0],
    velocity: [0, 7660, 0] }, null);
  const snap = dr.controls(null);
  assert.ok(Number.isFinite(snap.massKg), JSON.stringify(snap.massKg));
  assert.ok(Number.isFinite(snap.propulsion.onboardKg));
  assert.ok(snap.propulsion.onboardKg <= 2562);
  assert.throws(() => DR.create({ position: 'x', velocity: [0, 0, 0] }),
    /Invalid orbital state/);
  const dr2 = DR.create({ position: [6771000, 0, 0],
    velocity: [0, 7660, 0] },
    { propulsion: { fuelKg: 20000, onboardKg: NaN } });
  const snap2 = dr2.snapshot();
  assert.ok(Number.isFinite(snap2.propulsion.onboardKg),
    JSON.stringify(snap2.propulsion));
  assert.ok(snap2.propulsion.onboardKg <= 2562);
});

test('101 coordinator: pad live-map dv prices the flown plan', () => {
  const app = read('app.js');
  assert.ok(app.includes(
    "dvAvailableMps=lcFuelPlan(lcNumInput('lcDragonFuel',0),"
    + "lcNumInput('lcPayload',12519),lcVal('lcMissionDestination'),"
    + "lcVal('lcHeatShield')).dvMps"),
    'pad map must include onboard tank + shield dry via lcFuelPlan');
  assert.ok(!app.includes(
    "300*9.80665*Math.log((dryKg+fuelKg)/dryKg)"),
    'kit-only capsule-as-dry pricing must not return');
});
