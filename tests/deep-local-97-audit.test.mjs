/* deep-local-97 tranche C audit gaps (local only, headless;
 * owner device verdict governs). Every case was executed
 * against deep-local-96 first and reproduced:
 *  1. Flight core (universe-physics.js): coast/step dt=Infinity
 *     hung forever (n=Infinity substeps of h=NaN), dt=1e12 near
 *     Earth asked for ~6e11 substeps; phaseErrorStepCapS with
 *     mu=Infinity returned cap 0 (same hang via ceil(dt/0));
 *     gravity('constructor') returned NaN (inherited Object),
 *     not null; one poisoned catalogue point (mu/position
 *     Infinity) NaN'd the whole gravity field via Inf*0; a NaN
 *     density won atmosphericFlow (rho<1e-18 is false for NaN);
 *     beta 0/NaN made drag Infinity/NaN; advancePoints layer
 *     '__proto__' crashed on Object.prototype; entry/controlled
 *     dt=Infinity wrote NaN into the live state.
 *  2. Sim core (universe-sim.js): bodyOf('constructor') NaN'd
 *     every derived quantity; NaN altitude read as sea level
 *     (density 1.225, surface gravity); createFixedStepper
 *     dt=Infinity stepped with alpha NaN, maxSteps=Infinity
 *     defeated the spiral cap (advance(1e7) never returned),
 *     advance(Infinity) banked droppedTime=Infinity;
 *     propagate duration=Infinity / dt=1e-9 hung, dt<0 silently
 *     collapsed to one giant step, samples=Infinity retained
 *     every step; aerobrakingPass dt<0 integrated backwards and
 *     reported apoapsis GROWTH, dt=1e-9 hung, periapsis NaN
 *     returned an all-NaN pass at sea-level density;
 *     orbitalDecayEstimate altitude=Infinity returned NaN
 *     dressed as an estimate.
 *  3. Separation/observer: getBodyWrapper('__proto__') returned
 *     Object.prototype itself, ('constructor') the Object
 *     constructor; bind('__proto__',x) replaced the wrapper
 *     prototype, bind('adopt',x) overwrote the method;
 *     UniverseObserver.body('constructor') returned a solid
 *     NaN-radius record; Infinity direction/range gave NaN
 *     radius/acceleration and won flightReference; a '__proto__'
 *     catalogue key in syncPhysics would set P.bodies' prototype.
 *  4. Observation transit (dead start(), still loaded): pace NaN
 *     froze it forever, pace/dt Infinity hung frame()'s entry
 *     budget loop, cfg.id 'constructor' built a NaN transit.
 *     Dragon-return lab advanceDebris kept the dt=Infinity hang
 *     guidance fixed in deep-local-91 (latent: step() bounds dt).
 * Finite legit behaviour is pinned bit-identical where golden
 * values exist. Owner preset exact: capsule 12,519 kg, kit
 * 24,938 + onboard 2,562 = 27,500 total, lunar shield, flown
 * 37,987 kg, Reserve 30 summary clean. Stamp not bumped. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';
import '../universe-observer.js';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const P = globalThis.UniversePhysics;
const Obs = globalThis.UniverseObserver;
const Sim = require('../universe-sim.js');
const SW = require('../universe-simulation-world.js');
const Vehicles = require('../universe-vehicles.js');
const W = require('../universe-walkthrough.js');

const RE = P.bodies.earth[0], muE = P.bodies.earth[1];
const earthPt = () => ({ id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: muE, radius: RE });
const plainPt = () => ({ p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: RE });

test('97 owner preset exact and clean', () => {
  const plan = Vehicles.plan(1683, 12519, 'moon', 'lunar', 'crew-dragon'); /* integrate231: 219 upper-stage TLI preset */
  assert.equal(plan.capsuleKg, 12519);
  assert.equal(plan.kitKg, 1683);
  assert.equal(plan.onboardKg, 2562);
  assert.equal(plan.fuelKg, 4245);
  assert.equal(plan.flownMassKg, 14732);
  const s = W.summaryText({ dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 4245, onboard: 2562, kit: 1683,
    dv: 3787, req: 3132, reqKg: 17355, flown: 14732,
    vehicle: 'falcon-heavy', reserveT: 18, targetAltKm: 200 });
  assert.equal(s.warn, false, s.line);
});

/* ---------- 1. flight core ---------- */
test('97 coast/step: non-finite dt is a no-op, huge dt is budgeted', () => {
  for (const dt of [Infinity, NaN, -5]) {
    const s = P.start([RE + 200000, 0, 0], [0, 7660, 0]);
    P.coast(s, dt, [earthPt()]);
    assert.equal(s.elapsed, 0);
    assert.deepEqual(s.p, [RE + 200000, 0, 0]);
    P.step(s, dt, { p: [RE + 200000, 0, 0], v: [0, 7660, 0] },
      [earthPt()], 9.80665, 1000);
    assert.equal(s.elapsed, 0);
    P.controlled(s, dt, [earthPt()]);
    assert.equal(s.elapsed, 0);
  }
  /* dt=1e12 previously never returned; now advances the
   * budgeted span and elapsed reports exactly that. */
  const s = P.start([RE + 200000, 0, 0], [0, 7660, 100]);
  P.coast(s, 1e12, [plainPt()]);
  assert.ok(s.elapsed > 0 && s.elapsed < 1e6, `elapsed ${s.elapsed}`);
  assert.ok(s.p.every(Number.isFinite) && s.v.every(Number.isFinite));
  const s2 = P.start([RE + 200000, 0, 0], [0, 7660, 0]);
  P.step(s2, 1e12, { p: [RE + 200000, 0, 0], v: [0, 7660, 0] },
    [plainPt()], 9.80665, 1000);
  assert.ok(s2.elapsed > 0 && s2.elapsed < 1e6, `elapsed ${s2.elapsed}`);
  assert.ok(s2.p.every(Number.isFinite));
});

test('97 coast golden unchanged (deep-local-75 plain point)', () => {
  const s = P.start([6771000, 0, 0], [0, 7660, 100]);
  P.coast(s, 60, [plainPt(),
    { p: [356400e3, 0, 0], v: [0, 1022, 0], mu: P.bodies.moon[1],
      radius: 1737400 },
    { p: [1e9, 0, 0], mu: 1e12, radius: 1000 }]);
  assert.deepEqual({ p: s.p, v: s.v, elapsed: s.elapsed,
    distance: s.distance },
    { p: [6755356.3899285495, 459246.26491225534, 5995.38204840782],
      v: [-521.2543444845371, 7642.302246273042, 99.76895882587601],
      elapsed: 59.99999999999997, distance: 459640.46886269946 });
});

test('97 physics: prototype bodies, poisoned points, NaN flow', () => {
  assert.equal(P.gravity('constructor', 0), null);
  assert.equal(P.gravity('__proto__', 0), null);
  assert.equal(P.density('constructor', 0), 0);
  assert.ok(Math.abs(P.gravity('earth', 0) - 9.82025) < 1e-4);
  assert.equal(P.phaseErrorStepCapS(Infinity, RE + 200000), Infinity);
  assert.equal(P.phaseErrorStepCapS(NaN, RE), Infinity);
  assert.ok(P.phaseErrorStepCapS(muE, RE + 200000) > 0);
  /* One poisoned point must not NaN the whole field. */
  const f = P.field([RE + 200000, 0, 0], [plainPt(),
    { p: [Infinity, 0, 0], mu: muE, radius: RE },
    { p: [0, 0, 0], mu: Infinity, radius: RE },
    { p: [NaN, 0, 0], mu: muE, radius: RE }]);
  assert.ok(f.every(Number.isFinite), JSON.stringify(f));
  assert.ok(f[0] < 0, 'Earth still gravitates');
  /* NaN density never wins the flow; beta poison defaults. */
  const flow = P.atmosphericFlow([NaN, 0, 0], [0, 7660, 0], [earthPt()]);
  assert.equal(flow, null);
  const ok = P.atmosphericFlow([RE + 5000, 0, 0], [0, 100, 0],
    [earthPt()], 0);
  assert.ok(ok && Number.isFinite(ok.drag) && ok.drag > 0);
  const ok2 = P.atmosphericFlow([RE + 5000, 0, 0], [0, 100, 0],
    [earthPt()], NaN);
  assert.equal(ok2.drag, ok.drag);
  /* Advance-pool layer keys are Map keys now. */
  assert.deepEqual(
    P.advancePoints([{ p: [0, 0, 0], v: [1, 0, 0] }], 10, '__proto__')
      .map((x) => x.p), [[10, 0, 0]]);
  assert.deepEqual(
    P.advanceTarget({ p: [0, 0, 0], v: [0, 2, 0] }, 10, 'constructor').p,
    [0, 20, 0]);
  /* Guidance catalogues: prototype ids refuse, never NaN. */
  assert.equal(P.heatShield('constructor').id, 'leo');
  assert.equal(P.heatShield('lunar').ablativeKg, 850);
  assert.equal(P.landingProfile('constructor'), null);
  assert.equal(P.landingProfile('moon').wetKg, 20000);
  const ls = P.start([RE + 200000, 0, 0], [0, 7660, 0]);
  assert.equal(P.beginPoweredLanding(ls, 'constructor'), false);
  assert.equal(ls.lander, undefined);
  assert.equal(P.previewDragonXLanding('constructor',
    [RE + 200000, 0, 0], [0, 7660, 0], [0, 0, 0]), null);
  /* entry() non-finite dt leaves the state untouched. */
  const e = { h: 50000, v: 7000, angle: 0.17, elapsed: 0 };
  P.entry('earth', e, Infinity);
  assert.deepEqual([e.h, e.v, e.elapsed], [50000, 7000, 0]);
  P.entry('earth', e, 1);
  assert.ok(e.elapsed === 1 && e.h < 50000);
});

/* ---------- 2. sim core ---------- */
test('97 sim: prototype body throws, NaN altitude stays NaN', () => {
  assert.throws(() => Sim.gravityAtAltitude('constructor', 0),
    /unknown body/);
  assert.throws(() => Sim.airDensity('__proto__', 0), /unknown body/);
  assert.ok(Number.isNaN(Sim.airDensity('earth', NaN)),
    'was sea-level 1.225');
  assert.ok(Number.isNaN(Sim.gravityAtAltitude('earth', NaN)),
    'was surface gravity');
  assert.ok(Number.isNaN(Sim.airPressureRatio('earth', NaN)));
  assert.equal(Sim.airDensity('earth', 30000), 0.01841);
  assert.equal(Sim.airDensity('earth'), 1.225);
  assert.ok(Math.abs(Sim.surfaceGravity('mars') - 3.71) < 0.02);
});

test('97 fixed stepper: Infinity dt/maxSteps/frame bounded', () => {
  assert.throws(() => Sim.createFixedStepper({ dt: Infinity }),
    /finite/);
  assert.throws(() => Sim.createFixedStepper({ dt: NaN }), /finite/);
  let n = 0;
  const s = Sim.createFixedStepper({ dt: 1 / 60, maxSteps: Infinity,
    onStep: () => n++ });
  const r = s.advance(1e7);
  assert.equal(r.steps, 240);
  assert.equal(n, 240);
  assert.ok(Number.isFinite(r.dropped));
  const s2 = Sim.createFixedStepper({ dt: 1 / 60, onStep: () => {} });
  assert.deepEqual(s2.advance(Infinity),
    { steps: 0, alpha: 0, dropped: 0 });
  assert.equal(s2.droppedTime, 0);
  assert.equal(s2.advance(1 / 30).steps, 2, 'legit frames unchanged');
});

test('97 propagate/predict: hangs and silent collapse fixed', () => {
  const st = { position: [6771000, 0, 0], velocity: [0, 7660, 100] };
  assert.throws(() => Sim.propagate(st, muE, Infinity, 5), RangeError);
  assert.throws(() => Sim.propagate(st, NaN, 100, 5), RangeError);
  assert.throws(() => Sim.propagate(
    { position: [NaN, 0, 0], velocity: [0, 1, 0] }, muE, 100, 5),
    RangeError);
  const tiny = Sim.propagate(st, muE, 86400, 1e-9);
  assert.equal(tiny.steps, 1000000);
  assert.ok(Math.abs(tiny.dt - 0.0864) < 1e-12);
  assert.ok(tiny.position.every(Number.isFinite));
  const neg = Sim.propagate(st, muE, 1000, -5);
  assert.equal(neg.steps, 1000, 'was 1 giant step');
  assert.equal(neg.dt, 1);
  const pts = Sim.predictTrajectory(st, muE, 600, Infinity);
  assert.ok(pts.length > 1 && pts.length <= 100001);
  /* Golden finite result bit-identical (deep-local-85). */
  assert.deepEqual(Sim.propagate(st, muE, 1000, 2,
    { body: 'earth', j2: true }),
    { position: [2860157.024926719, 6117126.146713764, 79803.86880512763],
      velocity: [-6971.349850180163, 3224.030524621275, 41.94079121973555],
      time: 1000, steps: 500, dt: 2 });
});

test('97 aerobraking/decay: invalid throws, dt bounded, golden same', () => {
  const base = { body: 'earth', periapsisAltitude: 110000,
    apoapsisAltitude: 400000, cd: 2, area: 10, mass: 9500 };
  assert.throws(() => Sim.aerobrakingPass(
    { ...base, periapsisAltitude: NaN }), RangeError);
  assert.throws(() => Sim.aerobrakingPass({ ...base, mass: 0 }),
    RangeError);
  const golden = { periapsisVelocity: 7927.724844833859,
    densityAtPeriapsis: 1.1158892418156918e-07,
    deltaVPerPass: 3.435685264924116, deltaEnergy: -27237.16743376851,
    semiMajorAxisBefore: 6626000, semiMajorAxisAfter: 6620005.348610946,
    apoapsisAltitudeAfter: 388010.69722189195 };
  assert.deepEqual(Sim.aerobrakingPass(base), golden);
  assert.deepEqual(Sim.aerobrakingPass({ ...base, dt: -1 }), golden,
    'was backwards integration, apoapsis grew');
  const tiny = Sim.aerobrakingPass({ ...base, dt: 1e-9 });
  assert.ok(Math.abs(tiny.deltaVPerPass - golden.deltaVPerPass) < 1e-3);
  assert.throws(() => Sim.orbitalDecayEstimate(
    { body: 'earth', altitude: Infinity, cd: 2, area: 10, mass: 9500 }),
    RangeError);
  const decay = Sim.orbitalDecayEstimate(
    { body: 'earth', altitude: 300000, cd: 2, area: 10, mass: 9500 });
  assert.ok(decay.decayRate < 0 && decay.lifetimeSeconds > 0);
});

/* ---------- 3. separation / observer ---------- */
test('97 simulation-world: wrapper registry and bind slots', () => {
  const proto = SW.getBodyWrapper('__proto__');
  assert.notEqual(proto, Object.prototype);
  assert.equal(typeof proto.adopt, 'function');
  assert.equal(typeof SW.getBodyWrapper('constructor').adopt, 'function');
  assert.equal(SW.getBodyWrapper('__proto__'), proto, 'identity stable');
  const w = SW.getBodyWrapper('moon');
  const before = Object.getPrototypeOf(w);
  w.bind('__proto__', { polluted: 1 });
  assert.equal(Object.getPrototypeOf(w), before);
  w.bind('adopt', { nope: true });
  assert.equal(typeof w.adopt, 'function');
  const dest = { mesh: null };
  w.bind('destination', dest);
  assert.equal(w.destination, dest, 'legit bind unchanged');
  w.bind('destination', null);
  assert.equal(w.destination, dest, 'null bind never erases');
  /* Separation: Simulation world code never loads in Observation. */
  assert.equal((read('observation.html')
    .match(/universe-simulation-world/g) || []).length, 0);
  assert.equal((read('simulation.html')
    .match(/src="universe-transit/g) || []).length, 0,
    'deep-local-98: transit script deleted (name only in retirement comment)');
  assert.ok(read('simulation.html').includes('deep-local-98 dead stack retired'));
});

test('97 observer: prototype/invalid bodies and Infinity ranges', () => {
  const saved = globalThis.UniverseRealism;
  const bodies = { earth: { radiusKm: 6371, muKm3S2: 398600.4418,
      kind: 'planet' },
    moon: { radiusKm: 1737.4, muKm3S2: 4902.8, kind: 'moon' },
    bad: { radiusKm: Infinity, muKm3S2: 1, kind: 'planet' } };
  Object.defineProperty(bodies, '__proto__',
    { value: { radiusKm: 1000, muKm3S2: 1, kind: 'planet' },
      enumerable: true });
  globalThis.UniverseRealism = { BODIES: bodies };
  try {
    assert.equal(Obs.body('constructor'), null);
    assert.equal(Obs.body('bad'), null);
    assert.equal(Obs.body('earth').meanRadiusM, 6371000);
    assert.equal(Obs.radialRadius('earth', [Infinity, 0, 0]), null);
    assert.ok(Obs.radialRadius('earth', [1, 0, 0]) > 0);
    assert.equal(Obs.relative('earth', [Infinity, 0, 0], [0, 0, 0]), null);
    assert.equal(Obs.geographic([Infinity, 0, 0]), null);
    const ref = Obs.flightReference([RE + 200000, 0, 0], [0, 7660, 0], [
      { id: 'moon', center: [Infinity, 0, 0], velocity: [0, 0, 0] },
      { id: 'earth', center: [0, 0, 0], velocity: [0, 0, 0] }]);
    assert.equal(ref.id, 'earth');
    assert.ok(Math.abs(ref.altitudeM - 200000) < 1);
    const protoBefore = Object.getPrototypeOf(P.bodies);
    const earthBefore = P.bodies.earth.slice();
    Obs.syncPhysics();
    assert.equal(Object.getPrototypeOf(P.bodies), protoBefore);
    assert.equal(Object.prototype.hasOwnProperty.call(P.bodies,
      '__proto__'), false);
    P.bodies.earth = earthBefore;
  } finally {
    globalThis.UniverseRealism = saved;
  }
});

/* ---------- 4. transit / dragon-return source pins ---------- */
test('97 transit deleted (98), dragon-return debris guards present', () => {
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false,
    'deep-local-98: dead transit module deleted, guards moot');
  assert.ok(!read('app.js').includes('UniverseTransit'));
  const dragon = read('universe-dragon-return.js');
  assert.match(dragon,
    /if\(!debris\|\|!Number\.isFinite\(dt\)\|\|dt<=0\)return;/);
  assert.match(dragon, /let remaining=Math\.min\(dt,86400\);/);
});
