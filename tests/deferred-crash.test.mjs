import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import Falcon from '../universe-falcon.js';
import Bridge from '../universe-flight-bridge.js';
import '../universe-physics.js';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const R = require('../universe-runtime.js');
const P = globalThis.UniversePhysics;
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

/* Deferred-crash completion (owner: fix completely all deferred,
 * full trust, no quality/resolution/texture cut). Crash items
 * 1,2,4,11,12,13,14,15 from anticipate-4 proof4.md. Every fix
 * spreads identical work over frames — outcomes unchanged. */

/* ---- Item 1: guidance prediction CPU time-sliced/cached ---- */

test('item 1: time slicer yields after budget, always progresses, exact cache hits identical', () => {
  let now = 0;
  const slicer = A.createTimeSlicer({ budgetMs: 8, now: () => now });
  slicer.begin();
  assert.equal(slicer.shouldYield(0), false, 'at least one substep always runs');
  now = 5; assert.equal(slicer.shouldYield(3), false);
  now = 9; assert.equal(slicer.shouldYield(4), true, 'yields past wall-clock budget');
  assert.equal(slicer.report().yields, 1);
  const cache = A.createExactCache({ cap: 2 });
  let computes = 0;
  const v1 = cache.get('moon|1000', () => { computes++; return [1, 2, 3]; });
  const v2 = cache.get('moon|1000', () => { computes++; return [9]; });
  assert.equal(computes, 1, 'second probe served from exact cache');
  assert.deepEqual(v2, v1, 'identical ephemeris value, guidance input unchanged');
  assert.match(app, /createTimeSlicer\(\{budgetMs:\(state\.propulsion\?\.guidancePhase==='departure'&&UniverseSpeed\.get\(\)>=100\)\?32:8/); /* deep-local-22/47: departure slice 32ms at warp, 8ms otherwise; not frozen at creation */
  assert.match(app, /_guidanceSlicer=null;\} \/\* deep-local-47 slicer budget not frozen at 8ms \*\//);
  assert.match(app, /slicer\.shouldYield\(n\)/);
  assert.match(app, /physicalBodyCache.*createExactCache/);
});

function departureChain(fuelKg, sliced) {
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const moonDist = 384400000, rate = Math.sqrt(muE / moonDist ** 3);
  const moonAt = (t) => {
    const a = 0.7 + rate * t;
    return { id: 'moon', p: [moonDist * Math.cos(a), moonDist * Math.sin(a), 0],
      v: [-moonDist * rate * Math.sin(a), moonDist * rate * Math.cos(a), 0],
      mu: muM, radius: P.bodies.moon[0] };
  };
  const r0 = 6571000, vc = Math.sqrt(muE / r0);
  const s = P.start([r0, 0, 0], [0, vc, 0]);
  s.propulsion = { dryKg: 9500, fuelKg, ispS: 300, thrustN: 1600, usedDeltaVMps: 0 };
  let t = 0, frames = 0;
  let fakeNow = 0;
  const slicer = A.createTimeSlicer({ budgetMs: 8, now: () => fakeNow });
  while (t < 100 * 86400) {
    frames++;
    slicer.begin();
    let n = 0;
    /* One frame: identical ds sequence, wall-clock sliced. */
    while (t < 100 * 86400) {
      const moon = moonAt(t);
      const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: P.bodies.earth[0] };
      const dt = P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10 : P.norm(s.p) < 3e7 ? 5 : 60;
      P.step(s, dt, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
      t += dt; n++; fakeNow += 3;
      if (s.propulsion.guidancePhase === 'lunar-orbit') break;
      if (sliced && slicer.shouldYield(n)) break;
      if (!sliced && n >= 480) break;
    }
    if (s.propulsion.guidancePhase === 'lunar-orbit') break;
  }
  return { s, t, frames, yields: slicer.report().yields };
}

test('item 1: sliced guidance captures the Moon identically to unsliced (27,000 kg proven setting)', () => {
  const plain = departureChain(27000, false);
  const sliced = departureChain(27000, true);
  assert.equal(plain.s.propulsion.guidancePhase, 'lunar-orbit');
  assert.equal(sliced.s.propulsion.guidancePhase, 'lunar-orbit', 'Moon capture unchanged under slicing');
  assert.ok(sliced.yields > 100, `candidate searches spread over frames (${sliced.yields} yields)`);
  assert.ok(sliced.frames > plain.frames, 'more, smaller frames — never one stacked frame');
  assert.deepEqual(sliced.s.p, plain.s.p, 'bit-identical trajectory');
  assert.deepEqual(sliced.s.v, plain.s.v);
  assert.equal(sliced.s.propulsion.fuelKg, plain.s.propulsion.fuelKg, 'identical fuel outcome');
  assert.equal(sliced.t, plain.t, 'identical capture epoch');
});

/* ---- Item 2: budgeted dispose queue for handoff release ---- */

test('item 2: budget queue bounds per-pump work, dedupes, cancels wanted-again jobs, records', () => {
  const events = [];
  const scheduled = [];
  const q = A.createBudgetQueue({ label: 'test', maxItems: 3, maxMs: 1000,
    schedule: (fn) => scheduled.push(fn),
    record: (type, data) => events.push([type, data]) });
  const ran = [];
  q.enqueueBatch(Array.from({ length: 10 }, (_, i) => ({
    key: 'k' + i, run: () => ran.push(i),
    stillWanted: i === 4 ? () => true : null,
  })));
  assert.equal(q.enqueue('k0', () => ran.push(99)), false, 'dedupe by key');
  q.pump();
  assert.deepEqual(ran, [0, 1, 2], 'at most maxItems per pump');
  while (scheduled.length) scheduled.shift()();
  assert.deepEqual(ran, [0, 1, 2, 3, 5, 6, 7, 8, 9], 'wanted-again job cancelled, rest drained over frames');
  assert.equal(q.report().cancelled, 1);
  assert.ok(q.report().maxPumpItems <= 3);
  assert.ok(events.some(([t, d]) => t === 'budget-queue' && d.action === 'enqueue'));
  assert.ok(events.some(([t, d]) => t === 'budget-queue' && d.action === 'drained'));
});

function loadModel() {
  const window = {};
  vm.runInContext(read('lunx-model.js'), vm.createContext({ window, console, setTimeout }));
  return window.LunxModel;
}
const node = (geometry, material, children = []) => ({
  geometry, material, children, isMesh: !!geometry,
  traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
});

test('item 2: cold manager dispose budgeted per pump, used-again cancels, recorder-shaped report', () => {
  const { createColdResourceManager } = loadModel();
  const geos = Array.from({ length: 10 }, () => ({ disposals: 0, dispose() { this.disposals++; } }));
  const coldNodes = geos.map((g) => node(g, null));
  let scopeNodes = [...coldNodes];
  const scope = { get children() { return scopeNodes; } }; /* deep-local-98 */
  const mgr = createColdResourceManager(scope,
    { geometries: new Set(geos), textures: new Set(), materials: new Set() },
    { disposeBudget: 3 });
  let r = mgr.update(coldNodes);
  assert.equal(r.geometries, 3, 'first pump bounded');
  assert.equal(r.disposeQueued, 7, 'remainder queued, not disposed in handoff frame');
  /* One queued geometry becomes visible again before its turn. */
  scopeNodes = [...coldNodes];
  r = mgr.update(coldNodes.slice(0, 9)); /* geo 9 now used (outside cold roots) */
  assert.ok(geos[9].disposals === 0, 'used-again resource never disposed');
  while (mgr.report().disposeQueued) mgr.pumpDispose();
  assert.equal(geos.filter((g) => g.disposals === 1).length, 9);
  assert.equal(geos[9].disposals, 0);
  assert.ok(mgr.report().disposeCancelled >= 1);
});

test('item 2: geometry eviction budgeted, restoreAll cancels pending evictions', async () => {
  const { createGeometryResidency } = loadModel();
  const mk = (key) => ({
    attributes: { position: { array: new Float32Array([1, 2, 3]) } }, index: null,
    userData: { v60StreamSource: { assembly: 'site', key } },
    boundingBox: {}, boundingSphere: { radius: 2 }, dispose() {},
  });
  const geos = Array.from({ length: 8 }, (_, i) => mk('g' + i));
  const nodes = geos.map((g) => node(g, null));
  const scope = node(null, null, nodes);
  const m = createGeometryResidency(scope, new Set(geos),
    async () => ({ cachedBytes: 0 }), () => true, new Set(), { evictBudget: 2 });
  m.scan(nodes, true, new Map());
  let r = m.report();
  assert.equal(r.evicted, 2, 'eviction bounded per pump');
  assert.equal(r.evictQueued, 6);
  await m.restoreAll();
  r = m.report();
  assert.equal(r.evictQueued, 0, 'return-to-pad cancels pending evictions');
  assert.ok(geos.slice(2).every((g) => g.attributes.position), 'cancelled payload intact');
  assert.match(read('lunx-model.js'), /disposeBudget:productionConstrained\?48:Infinity/);
  assert.match(read('lunx-model.js'), /evictBudget:productionConstrained\?48:Infinity/);
  assert.match(app, /pumpDisposeQueues/);
});

/* ---- Item 4: destination first frame staged, relief chunked ---- */

test('item 4: chunked build yields between chunks and covers every vertex exactly once', async () => {
  const seen = [];
  let yields = 0;
  const out = await A.runChunked(720 * 360, 16384,
    (start, end) => { for (let i = start; i < end; i++) seen.push(i); },
    async () => { yields++; });
  assert.equal(seen.length, 720 * 360);
  assert.equal(seen[0], 0); assert.equal(seen.at(-1), 720 * 360 - 1);
  assert.ok(yields >= 15, `relief build spread over ${yields + 1} chunks`);
  assert.equal(out.chunks, yields + 1);
  assert.match(app, /function prebuildDestinationAtPadIdle\(\)/);
  assert.match(app, /destination-prebuild/);
  assert.match(app, /destinationActivationBudget/, 'non-target body copies budgeted on first frames');
  assert.match(app, /destStageFrames>=\(destBudget\.atmosphereFrame\|\|1\)/, 'atmosphere staged after target frame (budget frame 3 unprebuilt)');
  assert.match(app, /runChunked|runChunks\(p\.count/, 'relief DEM chunked');
});

/* ---- Item 11: landing fluid prewarm, governor shrink deferred ---- */

test('item 11: landing domain prewarms in descent; governor shrink waits for phase boundary', () => {
  const window = {};
  vm.runInNewContext(read('lunx-launch.js'), { window });
  const { fluidGridDecision, landingPrewarmDecision } = window.Lunx;
  assert.equal(landingPrewarmDecision({ t: 100, sep: true, snap: { booster: { phase: 'boostback', altitude: 60000 } } }), true);
  assert.equal(landingPrewarmDecision({ t: 200, sep: true, snap: { booster: { phase: 'descent', altitude: 20000 } } }), true);
  assert.equal(landingPrewarmDecision({ t: 50, sep: false, snap: { booster: { phase: 'ascent', altitude: 10000 } } }), false, 'no landing domain during ascent');
  assert.equal(fluidGridDecision({ requestedKey: '16:180', currentKey: '24:180', airborne: true, phase: 'descent', lastPhase: 'descent' }).apply, false,
    'shrink deferred mid-phase — domains not recreated in that frame');
  assert.equal(fluidGridDecision({ requestedKey: '16:180', currentKey: '24:180', airborne: true, phase: 'landingburn', lastPhase: 'descent' }).apply, true,
    'shrink applies at phase boundary');
  assert.equal(fluidGridDecision({ requestedKey: '16:180', currentKey: '24:180', airborne: false, phase: 'pad', lastPhase: 'pad' }).apply, true);
  const fluid = read('lunx-launch.js');
  assert.match(fluid, /landingPrewarmDecision\(st\)/);
  assert.match(fluid, /fluid-prewarm/);
  assert.match(app, /fxLandMesh.*effectWarmup\.enqueue/s, 'landing volume shader joins warmup during descent');
});

/* ---- Item 12: plume materials shared/precompiled both sides ---- */

test('item 12: warmup precompiles BOTH sides only for side-flip materials, dedupes shared programs', () => {
  const compiled = [];
  const renderer = { compile(o) { compiled.push(o.material.side); },
    getContext: () => ({ getExtension: () => null }) };
  const jetMat = () => ({ type: 'ShaderMaterial', isShaderMaterial: true, side: 0,
    transparent: true, vertexShader: 'v'.repeat(10), fragmentShader: 'f'.repeat(20),
    clone() { return { ...this, clone: this.clone }; } });
  const jet = (mat) => ({ isMesh: true, material: mat, geometry: { attributes: { position: {}, aParcel: {} } },
    children: [], clone() { return { ...this, material: this.material }; } });
  const jets = Array.from({ length: 9 }, () => jet(jetMat()));
  jets.forEach((j) => { j.material.userData = { sideFlip: true }; });
  const w = R.createShaderWarmup(renderer, {}, {}, jets, () => true);
  assert.equal(w.report().queued, 2, '9 identical side-flip jets = 1 front + 1 back program, not 18');
  w.pump(); w.pump();
  assert.deepEqual(compiled.sort(), [0, 2], 'FrontSide AND BackSide precompiled in warmup');
  const late = jet({ ...jetMat(), fragmentShader: 'x'.repeat(99), userData: { sideFlip: true } });
  assert.equal(w.enqueue([late]), 2, 'late-attached plume material enqueues both sides');
  assert.equal(w.enqueue([late]), 0, 'already-queued program deduped');
  assert.equal(w.enqueue([late], { force: true }), 0, 'force never duplicates a pending compile');
  w.pump(); w.pump();
  assert.ok(w.enqueue([late], { force: true }) >= 1, 'context-restore force re-queue after drain');
  const flame = read('universe-flame.js');
  assert.match(flame, /Shared ring material/, 'octaweb ring shares one material');
  assert.match(app, /heavyPlumeShared\)UniverseHeavy\.sharePlumeAssets/, 'Heavy sharing once, no per-frame retry');
  assert.match(app, /glbLoaded\|\|L\.flame\?\.\userData\?\.\glbFailed/, 'no retry while centre GLB pending');
});

/* ---- Item 13: flight worker checkpoint/trim/delta/bounded replay ---- */

function fakeWorkerFactory(workers) {
  return () => {
    const w = { terminate() {}, postMessage(m) { queueMicrotask(() => ctx.self.onmessage({ data: m })); } };
    const ctx = vm.createContext({ self: null, queueMicrotask, console });
    ctx.self = ctx;
    ctx.postMessage = (m) => queueMicrotask(() => w.onmessage && w.onmessage({ data: m }));
    ctx.importScripts = (...files) => files.forEach((f) => vm.runInContext(read(f), ctx));
    vm.runInContext(read('universe-flight-worker.js'), ctx);
    workers.push(w);
    return w;
  };
}
const flush = () => new Promise((r) => setImmediate(r));

test('item 13: delta snapshots reconstruct exactly; history trims behind checkpoint', async () => {
  const workers = [];
  const ref = Falcon.createMission({});
  const m = Bridge.create({}, { solver: Falcon, factory: fakeWorkerFactory(workers) });
  try {
    assert.equal(workers.length, 2, 'primary + checkpoint replica, no duplicate local mission');
    for (let j = 0; j < 4; j++) {
      assert.equal(m.advance(24), 24);
      await flush(); await flush();
      const got = []; m.drain((s) => got.push(s));
      assert.equal(got.length, 24);
      for (const snap of got) {
        const expected = ref.step(.1);
        assert.equal(snap.t, expected.t);
        assert.deepEqual(Array.from(snap.position), expected.position, 'delta reconstruction identical');
      }
    }
    const r = m.report();
    assert.equal(r.historyJobs, 0, 'acknowledged history trimmed by checkpoint');
    assert.ok(r.checkpointSteps >= 96, `checkpoint advanced ${r.checkpointSteps} steps`);
    assert.ok(r.deltaFields < r.fullFields, `delta fields ${r.deltaFields} < full ${r.fullFields}`);
  } finally { m.dispose(); }
});

test('item 13: checkpoint-lag backpressure bounds retained history', async () => {
  const workers = [];
  /* Checkpoint worker that never acks: lag cap must stop submission. */
  let first = true;
  const factory = () => {
    if (first) { first = false; return fakeWorkerFactory(workers)(); }
    const w = { terminate() {}, postMessage() {} };
    workers.push(w);
    return w;
  };
  const m = Bridge.create({}, { solver: Falcon, factory, checkpointLagCap: 2 });
  try {
    for (let j = 0; j < 2; j++) { assert.equal(m.advance(5), 5); await flush(); m.drain(() => {}); }
    assert.equal(m.report().historyJobs, 2);
    assert.equal(m.advance(5), 0, 'submission backpressures at checkpoint-lag cap');
  } finally { m.dispose(); }
});

test('item 13: both workers dead -> sliced bounded replay, busy meanwhile, exact state', async () => {
  const workers = [];
  const ref = Falcon.createMission({});
  const m = Bridge.create({}, { solver: Falcon, factory: fakeWorkerFactory(workers), replaySliceSteps: 10 });
  try {
    m.advance(30); await flush(); await flush(); m.drain(() => {});
    for (let i = 0; i < 30; i++) ref.step(.1);
    m.advance(20);
    workers[1].onerror(); /* checkpoint dies first */
    workers[0].onerror(); /* then primary: sliced replay path */
    assert.equal(m.report().recovering, true, 'replay is sliced, not one synchronous block');
    assert.equal(m.busy, true);
    assert.equal(m.advance(5), 0, 'no submission during recovery');
    for (let i = 0; i < 200 && m.report().recovering; i++) await new Promise((r) => setTimeout(r, 5));
    assert.equal(m.report().recovering, false);
    const got = []; m.drain((s) => got.push(s));
    assert.equal(got.length, 20, 'pending batch delivered after replay');
    for (let i = 0; i < 20; i++) ref.step(.1);
    assert.deepEqual(Array.from(m.snapshot().position), ref.snapshot().position, 'exact state after bounded replay');
    assert.equal(m.report().backend, 'main-thread-replay');
  } finally { m.dispose(); }
});

/* ---- Item 14: context restore staged re-upload budgeted ---- */

test('item 14: context restore stages re-upload — quarter texture budget, decode hold, warmup re-queue', () => {
  assert.match(app, /context-restore-staged/);
  assert.match(app, /__contextRestoreUntil=performance\.now\(\)\+4000/);
  assert.match(app, /restoring\?4:1/, 'texture upload byte budget quartered during restore');
  assert.match(app, /criticalWindow\|\|restoring/, 'oversize upload held during restore');
  assert.match(app, /effectWarmup\.enqueue\(L\.effectWarmupObjects,\{force:true\}\)/, 'programs re-queue one-per-pump');
  assert.match(app, /destinationActivation=\{id:null,frames:0\}/, 'destination re-activates staged');
  const runtime = read('universe-runtime.js');
  assert.match(runtime, /__contextRestoreUntil.*priority>BASE_TEX_PRIORITY\.approach/s,
    'planet/idle/hires decodes hold during restore window');
  assert.match(read('universe-scene-lod.js'), /restoreCooldownUntil = nowMs \+ 2000/,
    'managed detail re-reveal already budgeted (kept)');
});

/* ---- Item 15: surface teleport staged, gate separation, hires budget ---- */

test('item 15: surface teleport staged; gate capsule/warmup/prebuild separated; hires byte-budgeted', () => {
  assert.match(app, /anticipateStaged\('surface-teleport'/);
  for (const step of ['surface-attach', 'surface-terrain', 'surface-chrome', 'surface-finish'])
    assert.match(app, new RegExp(step), step);
  assert.match(app, /anticipateStaged\('gate-to-pad'/);
  for (const step of ['capsule-preload', 'effect-warmup', 'destination-prebuild'])
    assert.match(app, new RegExp(step), step);
  assert.match(app, /observatoryHiresPending\.push/, 'hires identity retained for budgeted restore');
  assert.match(app, /function restoreObservatoryHires\(\)/);
  assert.match(app, /queueTextureUpload\(e\.tex,function\(\)\{/, 'hires reassigns through byte-budget pump (deep-local-89 settle/cancel)');
  assert.match(app, /releaseSharedTexture\(hiresTex,'globe:'\+key,true\)/, 'observatory eviction dispose budgeted (polish32: at zero refs)');
  assert.match(app, /queueDisposeBatch\(\[\.\.\.geos\]\)/, 'surface group eviction dispose budgeted');
  /* Staged runner itself: one step per tick, abort on supersede. */
  const scheduled = [];
  const order = [];
  A.runStaged([
    { name: 'a', run: () => order.push('a') },
    { name: 'b', run: () => order.push('b') },
    { name: 'c', run: () => order.push('c') },
  ], { staged: true, schedule: (fn) => scheduled.push(fn) });
  assert.deepEqual(order, ['a'], 'only first step in teleport frame');
  while (scheduled.length) scheduled.shift()();
  assert.deepEqual(order, ['a', 'b', 'c']);
  const order2 = [];
  let alive = true;
  const sched2 = [];
  A.runStaged([
    { name: 'a', run: () => { order2.push('a'); alive = false; } },
    { name: 'b', run: () => order2.push('b') },
  ], { staged: true, schedule: (fn) => sched2.push(fn), shouldContinue: () => alive });
  while (sched2.length) sched2.shift()();
  assert.deepEqual(order2, ['a'], 'superseded activation never completes');
});

/* ---- Priority: owner anticipate-4 log 2026-12-16 05:57Z ----
 * Survived staged handoff 1-4 + orbitHandoff, died
 * gate:streaming destination first frame fps 0.5->0.4,
 * programs 206->240, tiles 52. Ascent fps 1.6-4 warp 10000,
 * programs 169->198, wantedCold 922->1343 before handoff.
 * Capsule preload pad-ready 30.5 s, pressure 31.8 s, queue
 * job 23.7 s. Stage steps 3/4 fired same rendered frame. */

test('priority: destination activation program budget — prebuilt compiles ~zero, unprebuilt 1 body/frame', () => {
  /* Polish8: prebuilt proves target/Earth/Sun only; new non-target copies stay 1/frame, detail/atmo frame 1. */
  const pb = A.destinationActivationBudget({ mobile: true, prebuilt: true });
  assert.equal(pb.newBodiesPerFrame, 1); assert.equal(pb.detailFrame, 1); assert.equal(pb.atmosphereFrame, 1);
  const b = A.destinationActivationBudget({ mobile: true, prebuilt: false });
  assert.equal(b.newBodiesPerFrame, 1);
  assert.ok(b.maxNewProgramsPerFrame <= 2);
  assert.equal(b.detailFrame, 2); assert.equal(b.atmosphereFrame, 3);
  assert.match(app, /destination-precompile/, 'recorder destination-precompile events');
  assert.match(app, /destinationPrecompile:/, 'snapshot carries destinationPrecompile');
  assert.match(app, /destination-activation-frame/, 'per-frame program count at activation recorded');
  assert.match(app, /objectsCompiled/, 'compile-all-objects budgeted chunks');
  assert.ok(app.indexOf("name:'destination-detail'") < app.indexOf("name:'destination-compile'"),
    'detail/cloud built before compile so their programs precompile');
});

test('priority: capsule preload gated — warmup unknown defers, pressure defers, calm+idle+warm allows', () => {
  const base = { mobile: true, phase: 'launch:On the pad', airborne: false, warp: 1, fps: 20,
    residency: { textureMiBEstimate: 458 }, programs: 20, queue: { running: 0, queued: 22 } };
  /* 30.5 s signature: warmup did not exist yet. */
  let d = A.heavyLoadDecision({ ...base, warmup: null }, 'capsule');
  assert.equal(d.allow, false, 'unknown warmup must not read as complete');
  assert.match(d.reason, /warmup-unknown/);
  /* 31.8 s signature: queue running + warmup incomplete + fps collapse. */
  d = A.heavyLoadDecision({ ...base, fps: 1.6, queue: { running: 1, queued: 22 }, warmup: { complete: false } }, 'capsule');
  assert.equal(d.allow, false);
  /* Proven window: calm/watch, queue idle, warmup complete. */
  d = A.heavyLoadDecision({ ...base, warmup: { complete: true } }, 'capsule');
  assert.equal(d.allow, true);
  assert.match(app, /duplicate capsule preload removed entirely/, 'takeover-9: no preload to gate');
  assert.ok(app.indexOf("name:'effect-warmup'") < app.indexOf("name:'capsule-preload'"),
    'gate order: warmup exists before capsule decision');
});

test('priority: wantedCold retired from separation; site restore suppressed under pressure', () => {
  const ascent = { mobile: true, phase: 'launch:pad', airborne: true, warp: 10000, fps: 1.6,
    residency: { textureMiBEstimate: 458 }, programs: 169, restore: { wantedCold: 922 },
    queue: { running: 0, queued: 19 }, warmup: { complete: true }, earthTiles: { resident: 63 } };
  const before = A.assess(ascent);
  assert.ok(before.reasons.some((r) => r.startsWith('wantedCold-922')), 'pre-separation wantedCold scores');
  const after = A.assess({ ...ascent, separated: true });
  assert.ok(!after.reasons.some((r) => r.startsWith('wantedCold')), 'separated: wantedCold retired, no restore pressure');
  const model = read('lunx-model.js');
  assert.match(model, /moment==='separation'.*retireAssemblies\(\['site','pad'\]\)/s);
  assert.match(model, /Suppress restore\+compile bursts under pressure/);
  assert.match(app, /state\.separated=/, 'separated fed to watchdog');
});

test('priority: stage steps separated by rendered frames, not wall clock', () => {
  assert.match(app, /function anticipateNextFrame\(fn\)/);
  assert.match(app, /renderedFrames>f/, 'next step waits for a newly rendered frame');
  assert.match(app, /anticipateNextFrame\(run\)/, 'handoff stages frame-gated');
  assert.match(app, /schedule:function\(fn\)\{anticipateNextFrame\(fn\);\}/, 'staged activations frame-gated');
});
