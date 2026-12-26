/* deep-local-98 audit gaps beyond sim-observation/render-cycle
 * (local only, headless; owner device verdict governs). Every
 * case was executed against the prior tree first and reproduced:
 *  1. Flight bridge/worker: timeoutMs/checkpointLagCap/
 *     replaySliceSteps NaN/Infinity/huge defeated their caps
 *     (immediate fallback, unbounded history, replay timer spin
 *     or one-block replay); command(null) queued {} and the next
 *     command threw, controls() accumulated after done, command
 *     queue and undrained snapshots were unbounded; null worker
 *     messages threw inside onmessage / the worker catch itself.
 *  2. Cues: booster phase 'constructor' read as a risk phase
 *     (inherited), negative seconds-to-window fired staging,
 *     a null core threw every frame, thermalRemaining 1e308
 *     printed Infinity%, angular-rate squares overflowed and
 *     suppressed a real tumble cue.
 *  3. Trajectory map: planeDeg 1e308 echoed, priced negative
 *     plane-change dv and printed a 309-digit label every
 *     250 ms; parking alt 1e308 priced speed 0; negative
 *     speed/dv priced negative/fuel-short; norm360(Infinity)
 *     was NaN; screenAngleDeg(null) threw.
 *  4. Anticipate: finite-huge budget bounds drained 5,000 jobs
 *     in one pump, queue/cache/ledger sources unbounded, NaN
 *     clocks never yielded (slicer) / never expired (heavy
 *     window), non-staged runStaged recursed per step.
 *  5. Runtime: withDeadline(Infinity) fired in ~1 ms
 *     (setTimeout overflow), census priced Infinity residency,
 *     deviceProfile(null) threw and huge screens priced
 *     Infinity pixels/dpr, texture-queue limit 1e9 started
 *     every decode, scheduler attempts/entries unbounded,
 *     NaN promotion priority fell through every hold.
 *  6. Separation/scale/walkthrough/vehicles: Simulation
 *     factory built NaN camera/scene and unbounded spheres,
 *     frame conversions poisoned by explicit Infinity unit,
 *     wrapper registry unbounded; scale NaN offsets / throws;
 *     walkthrough INFO/RADIO/DROPDOWN inherited lookups;
 *     vehicle catalog mutable. Finite legit behaviour pinned
 *     bit-identical where goldens exist. Owner preset exact:
 *     capsule 12,519, kit 24,938 + onboard 2,562 = 27,500,
 *     lunar shield, flown 37,987, Reserve 30 clean.
 * Stamp not bumped; worlds not regenerated. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';
import '../universe-scale.js';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const Bridge = require('../universe-flight-bridge.js');
const Cues = require('../universe-cues.js');
const Traj = require('../universe-trajectory-map.js');
const Ant = require('../universe-anticipate.js');
const Run = require('../universe-runtime.js');
const SW = require('../universe-simulation-world.js');
const Vehicles = require('../universe-vehicles.js');
const W = require('../universe-walkthrough.js');
const Scale = globalThis.UniverseScale;

test('98 owner preset exact and clean', () => {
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
  assert.ok(Object.isFrozen(Vehicles.catalog));
  assert.ok(Object.isFrozen(Vehicles.catalog['crew-dragon']));
  assert.ok(Object.isFrozen(Vehicles.ids));
});

/* ---------- 1. flight bridge ---------- */
function fakeSolver() {
  let t = 0;
  return { createMission: () => ({ done: false,
    snapshot: () => ({ t: 0, events: [] }), command() {},
    step() { return { t: ++t, events: [] }; } }) };
}
test('98 bridge: bounds sanitised, commands guarded/capped', () => {
  const api = Bridge.create({}, { factory: () => { throw Error('no worker'); },
    solver: fakeSolver(), timeoutMs: Infinity,
    checkpointLagCap: NaN, replaySliceSteps: NaN });
  assert.equal(api.report().checkpointLagCap, 8);
  api.command(null); api.controls(undefined); api.command('x');
  api.command({ throttle: 1 }); api.command({ throttle: 1 });
  api.controls({ pitch: 2 });
  assert.equal(api.advance(2), 2);
  assert.equal(api.drain(null), 2);
  assert.equal(api.advance(1), 1);
  let n = 0; assert.equal(api.drain(() => n++), 1); assert.equal(n, 1);
  api.dispose();
  const api2 = Bridge.create({}, { factory: () => { throw Error('no'); },
    solver: fakeSolver(), checkpointLagCap: 1e12, replaySliceSteps: 1e12 });
  assert.equal(api2.report().checkpointLagCap, 1024);
  api2.dispose();
});
test('98 bridge: undrained snapshots backpressure, never drop', () => {
  const api = Bridge.create({}, { factory: () => { throw Error('no'); },
    solver: fakeSolver() });
  let accepted = 0;
  for (let i = 0; i < 200 && api.advance(120) === 120; i++) accepted++;
  assert.ok(accepted > 0 && accepted < 200);
  assert.ok(api.report().queuedSnapshots >= 8192);
  assert.ok(api.report().queuedSnapshots < 8192 + 120);
  const drained = api.drain(() => {});
  assert.equal(drained, api.report().steps);
  assert.equal(api.advance(1), 1);
  api.dispose();
});
test('98 bridge/worker: null messages and delta guards in source', () => {
  const bridge = read('universe-flight-bridge.js');
  assert.match(bridge, /deep-local-98: null message threw/);
  assert.match(bridge, /delta\.del\.slice\(0,1024\)/);
  const worker = read('universe-flight-worker.js');
  assert.match(worker, /Flight worker bad message/);
  assert.match(worker, /m\.commands\.slice\(0,1024\)/);
});

/* ---------- 2. cues ---------- */
test('98 cues: inherited phase, negative ETA, null core, overflow', () => {
  const eng = Cues.createCueEngine({});
  const snap = (t) => ({ t, booster: { phase: 'constructor', q: 2000,
    altitude: 50000, attitude: { angularVelocityDegS: [100, 0, 0],
      alphaDeg: 0 } } });
  eng.update(snap(0), null); eng.update(snap(1), null);
  assert.equal(eng.cues['booster-attitude'].state, 'idle');
  assert.equal(eng.act('constructor').ok, false);
  assert.equal(eng.dismiss('__proto__'), false);

  const eng2 = Cues.createCueEngine({});
  eng2.update({ t: 0, phase: 'ascent-s1',
    cues: { staging: { secondsToWindow: -500 } } }, null);
  assert.equal(eng2.cues.staging.state, 'idle');
  eng2.update({ t: 1, phase: 'ascent-s1',
    cues: { staging: { secondsToWindow: 2 } } }, null);
  assert.equal(eng2.cues.staging.state, 'active');

  const eng3 = Cues.createCueEngine({});
  assert.doesNotThrow(() => eng3.update({ t: 0, vehicle: 'falcon-heavy',
    phase: 'ascent-s1', cores: [null, { id: 'side', phase: 'attached' }],
    cues: { sideSep: { secondsToWindow: 1 } } }, null));
  assert.equal(eng3.cues['side-sep'].state, 'active');

  const eng4 = Cues.createCueEngine({});
  eng4.update({ t: 0, booster: { phase: 'descent',
      thermal: { thermalRemaining: 1e308 } },
    cues: { boosterHeat: { windowOpen: true, secondsToWindow: 10 } } }, null);
  assert.match(eng4.cues['booster-heat'].detail, /100%/);

  const eng5 = Cues.createCueEngine({});
  const spin = (t) => ({ t, booster: { phase: 'descent', q: 2000,
    altitude: 50000, attitude: { angularVelocityDegS: [1e200, 0, 0],
      alphaDeg: 0 } } });
  eng5.update(spin(0), null); eng5.update(spin(1), null);
  assert.equal(eng5.cues['booster-attitude'].state, 'active');
});

/* ---------- 3. trajectory map ---------- */
test('98 trajectory goldens bit-identical', () => {
  assert.deepEqual(Traj.geometry({ planeDeg: 51.9, orbitSpeedMps: 7660,
    moonNowRel: [384400e3, 0, 0], moonArrivalRel: [0, 0, -384400e3] }),
    { mode: undefined, planeDeg: 51.9, arrivalDeg: 90, moonNowDeg: 0,
      missFrac: 0.6170358751407488, intercept: false, verdict: 'MISS',
      dvMps: 6703.827235928963, moonDistKm: 384400 });
  const live = Traj.liveGeometry({ planeDeg: 1, parkingAltKm: 200,
    dvAvailableMps: 3787, moonNowRel: [384400e3, 0, 0],
    moonArrivalRel: [0, 0, -384400e3], shipRel: [6571e3, 0, 0],
    phase: 'transfer' });
  assert.equal(live.dvMps, 135.93303375905427);
  assert.equal(live.shipMoonKm, 377829);
  assert.equal(live.intercept, true);
});
test('98 trajectory: huge/negative inputs clamped, no NaN/throw', () => {
  const g = Traj.geometry({ planeDeg: 1e308, orbitSpeedMps: 7660,
    moonNowRel: [384400e3, 0, 0], moonArrivalRel: [0, 0, -384400e3] });
  assert.equal(g.planeDeg, 180);
  assert.ok(g.dvMps > 0 && Number.isFinite(g.dvMps));
  assert.ok(Traj.parkingSpeedMps(1e308) > 0);
  assert.equal(Traj.parkingSpeedMps(200), Traj.parkingSpeedMps(200));
  const live = Traj.liveGeometry({ planeDeg: 51.9, parkingAltKm: 1e308,
    orbitSpeedMps: -7660, dvAvailableMps: -5,
    moonNowRel: [384400e3, 0, 0], phase: 'x'.repeat(500) });
  assert.equal(live.parkingAltKm, 1e7);
  assert.equal(live.dvAvailableMps, 0);
  assert.ok(live.dvMps > 0);
  assert.equal(live.phase.length, 64);
  assert.equal(Traj.norm360(Infinity), 0);
  assert.ok(Traj.screenAngleDeg(null) === 0);
  assert.equal(Traj.planeChangeDvMps(51.9, -7660), 0);
});

/* ---------- 4. anticipate ---------- */
test('98 anticipate: bounds, NaN clocks, ledger/cache/chunk', async () => {
  const q = Ant.createBudgetQueue({ maxItems: 1e9, maxMs: 1e12 });
  for (let i = 0; i < 5000; i++) q.enqueue(i, () => {});
  const rep = q.pump();
  assert.ok(rep.maxItems <= 4096 && rep.ran <= 4096, JSON.stringify(rep));

  const slicer = Ant.createTimeSlicer({ budgetMs: 8, now: () => NaN });
  slicer.begin();
  assert.equal(slicer.shouldYield(1), true);

  let now = 0;
  const hw = Ant.createHeavyWindow({ now: () => now, ttlMs: 1000 });
  assert.equal(hw.acquire('a'), true);
  now = NaN;
  assert.ok(Number.isFinite(hw.report().heldMs));

  const led = Ant.createProgramLedger();
  assert.equal(led.sample('x'.repeat(100000), ['a']).source.length, 64);
  assert.equal(led.sample('render', new Array(20000).fill('k')).total, 8192);

  const cache = Ant.createExactCache({ cap: 1e12 });
  assert.ok(cache.report().cap <= 65536);
  assert.equal(cache.get('k', null), null);
  assert.equal(cache.get('k2', () => 42), 42);

  assert.deepEqual(await Ant.runChunked(10, 5, null), { total: 0, chunks: 0 });
  let chunks = 0;
  assert.deepEqual(await Ant.runChunked(10, 5, () => chunks++),
    { total: 10, chunks: 2 });
  assert.equal(chunks, 2);

  assert.deepEqual(Ant.destinationPrebuildIds('__proto__', [], null), []);
  assert.deepEqual(Ant.destinationPrebuildIds('moon', [], ['earth', 'sun', 'moon']),
    ['earth', 'sun', 'moon']);
  const sig = Ant.signals({ warp: 1e308, programs: 1e308,
    textureMiB: 1e308, phase: 'x'.repeat(500) });
  assert.ok(sig.warp <= 2592000 && sig.programs <= 1000000);
  assert.ok(sig.textureMiB <= 1000000 && sig.phase.length <= 128);
});
test('98 anticipate: long non-staged staged run does not overflow', async () => {
  let ran = 0;
  const steps = Array.from({ length: 2000 }, (_, i) =>
    ({ name: 's' + i, run: () => { ran++; } }));
  const h = Ant.runStaged(steps, { staged: false, label: 'long' });
  for (let i = 0; i < 50 && !h.done; i++)
    await new Promise((r) => setTimeout(r, 20));
  assert.equal(ran, 2000);
  assert.equal(h.done, true);
});

/* ---------- 5. runtime ---------- */
test('98 runtime: census/device/tier finite, goldens exact', () => {
  assert.equal(Run.renderTargetBytes({ width: 100, height: 50, samples: 4,
    texture: { type: 1016, generateMipmaps: true } }), 293333.3333333333);
  assert.equal(Run.drawingBufferBytes(100, 50, 4), 180000);
  assert.equal(Run.renderTargetBytes({ width: Infinity, height: 100 }), 0);
  assert.ok(Number.isFinite(Run.drawingBufferBytes(100, 100, Infinity)));
  assert.ok(Number.isFinite(Run.transmissionTargetBytes(100, 100, Infinity)));
  assert.equal(Run.cpuImageBytes({ image: { width: Infinity, height: 10,
    src: 'x' } }), 0);
  const dev = Run.deviceProfile(null);
  assert.equal(dev.mobile, false);
  const huge = Run.deviceProfile({ navigator: { userAgent: 'x' },
    screen: { width: 1e308, height: 1e308 }, devicePixelRatio: Infinity },
    Infinity, '');
  assert.ok(Number.isFinite(huge.pixels) && Number.isFinite(huge.dpr));
  assert.equal(Run.governorStorageKey(null, 'simulation'),
    'universe-quality-v1-desktop.simulation');
  assert.equal(Run.promotionAllowed(NaN), false);
  const tier = Run.selectTextureTier({ file: 'a.jpg', width: 8192,
    tiers: [{ file: 'a.jpg', width: 8192, height: Infinity }] },
    { limit: 4096 });
  assert.ok(Number.isFinite(tier.height));
});
test('98 runtime: texture queue limit capped, scheduler bounded', async () => {
  const q = Run.createTextureQueue(1e9, () => true);
  assert.ok(q.report().limit <= 64);
  let active = 0, peak = 0;
  const jobs = Array.from({ length: 80 }, () => q.request(async () => {
    active++; peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 1)); active--; return 1;
  }, 10));
  await Promise.all(jobs);
  assert.ok(peak <= 64, 'peak ' + peak);

  const sched = Run.createBaseTextureScheduler({
    load: async () => 1, queue: (fn) => fn(),
    maxAttempts: 1e12, retryDelayMs: NaN });
  assert.equal(sched.register('earth', { tier: 'deferred' }), 'deferred');
  assert.equal(sched.state('earth'), 'deferred');
  assert.doesNotThrow(() => sched.tick({ entered: true,
    bands: { constructor: 99 } }));
});
test('98 runtime: deadline overflow guarded in source', () => {
  assert.match(read('universe-runtime.js'),
    /Number\.isFinite\(ms\)&&ms>0/);
});

/* ---------- 6. separation / scale / walkthrough ---------- */
test('98 simulation-world factory + frame contract', () => {
  function Scene() { this.userData = {}; }
  function Color(c) { this.c = c; }
  function Fog(c, d) { this.c = c; this.d = d; }
  function Cam(f, a, n, fa) { this.fov = f; this.aspect = a;
    this.near = n; this.far = fa; this.userData = {}; }
  function Sphere(r, w, h) { this.r = r; this.w = w; this.h = h; }
  function Mesh(g, m) { this.geometry = g; this.material = m;
    this.userData = {}; }
  const THREE = { Scene, Color, FogExp2: Fog, PerspectiveCamera: Cam,
    SphereGeometry: Sphere, Mesh, Vector3: function () {} };
  const cam = SW.createCamera(THREE, 74, 16 / 9, 0.3, 12000);
  assert.deepEqual([cam.fov, cam.aspect, cam.near, cam.far],
    [74, 16 / 9, 0.3, 12000]);
  const bad = SW.createCamera(THREE, NaN, 0, -1, Infinity);
  assert.ok([bad.fov, bad.aspect, bad.near, bad.far].every(Number.isFinite));
  const body = SW.createBody(THREE, { radius: Infinity, widthSeg: 1e9,
    heightSeg: -5, id: 'x' });
  assert.equal(body.geometry.r, 1);
  assert.ok(body.geometry.w <= 512 && body.geometry.h >= 3);
  const scene = SW.createScene(THREE, { background: NaN, fogDensity: Infinity });
  assert.ok(Number.isFinite(scene.background.c));
  assert.ok(Number.isFinite(scene.fog.d));
  assert.equal(SW.getEarthWrapper, undefined, '156 Earth no wrapper');
  assert.equal(SW.getBodyWrapper('__proto__').id, '__proto__');

  /* 155 one floating-origin metre frame replaces frame contract. */
  assert.equal(SW.createFrameContract, undefined);
  assert.deepEqual(SW.metreFrame.describe(), { units: 'm', rootScale: 1,
    starRadiusM: 5e11, farFloorM: 5.5e11, root: 'worldRoot',
    origin: 'floating-observer', cameraRelative: 'root-offset' });
});
test('98 scale goldens + poison', () => {
  assert.deepEqual(Scale.circularOffset(10, Math.PI / 2, 0),
    [6.123233995736766e-16, 0, 10]);
  assert.equal(Scale.markerOffset(384400, 1, 6371), 2.855775024840286);
  assert.deepEqual(Scale.projectKm([Scale.AU_KM, 0, 0]), [20, 0, 0]);
  assert.equal(Scale.distance([0, 0, 0], [3, 4, 0]), 5);
  assert.deepEqual(Scale.circularOffset(Infinity, NaN), [0, 0, 0]);
  assert.equal(Scale.distance(null, [0, 0, 0]), 0);
  assert.deepEqual(Scale.projectKm(null), []);
  assert.equal(Scale.markerOffset(NaN, 1), 0);
  assert.equal(Scale.markerOffset(Infinity, 1), 0);
  assert.equal(Scale.markerOffset(1000, NaN), 0);
});
test('98 walkthrough inherited lookups guarded in source', () => {
  const src = read('universe-walkthrough.js');
  assert.match(src, /hasOwnProperty\.call\(INFO, id\)/);
  assert.match(src, /hasOwnProperty\.call\(RADIO_SHORT, ctl\.id\)/);
  assert.match(src, /hasOwnProperty\.call\(DROPDOWN_LABEL, ctl\.id\)/);
  assert.ok(W.destinationFor('x'.repeat(500)).name.length < 100);
  assert.equal(W.destinationFor('moon').name, 'Moon orbit');
});
