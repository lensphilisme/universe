/* deep-local-91 next-flaws audit (local only, headless != fixed):
 *  1. lunx-model isCold/coldIn: per-frame full-subtree traverse +
 *     Object.values allocs once any cold payload existed ->
 *     version-memoised early-exit walk, identical booleans.
 *  2. Cabin screens: 5 Hz canvas redraw + texture upload in
 *     exterior views -> 2 s exterior / 200 ms cabin-family;
 *     unchanged telemetry re-arms its throttle.
 *  3. Negative searches re-ran full traverses every frame:
 *     launch-cam cabin anchors, cabin-hero directCamera
 *     (also unbounded aspect cache, NaN aspect).
 *  4. Audio start() partial failure left a half-built context
 *     that reported success and threw per frame in update().
 *  5. Flight bridge: NaN submit consumed queued commands in a
 *     0-step job; identical commands accumulated unbounded.
 *  6. NaN/Infinity owner-state guards: trajectory map, Draco
 *     inventory/pulse/steer/abort, return-preview formatting.
 * Owner preset pinned exact: capsule 12,519 + kit 24,938 +
 * onboard 2,562 = 27,500 total, lunar shield, flown 37,987. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const Draco = require('../universe-draco.js');
const Traj = require('../universe-trajectory-map.js');
const Bridge = require('../universe-flight-bridge.js');
const LaunchCam = require('../universe-launch-cam.js');
const ReturnPreview = require('../universe-return-preview.js');
import '../universe-audio.js';
import '../universe-cabin-hero.js';
const Audio = globalThis.UniverseAudio;
const CabinHero = globalThis.UniverseCabinHero;

/* ---------- 1. geometry residency isCold/coldIn memo ---------- */
function residencyHarness() {
  const window = {};
  vm.runInContext(read('lunx-model.js'), vm.createContext({ window, console }));
  let geoReads = 0;
  const geometry = (assembly, key) => ({
    attributes: { position: { array: new Float32Array([1, 2, 3]) } },
    index: null, userData: { v60StreamSource: { assembly, key } },
    boundingBox: {}, boundingSphere: { radius: 2 }, dispose() {},
  });
  const node = (geo, children = [], material = null) => {
    const n = { children, material,
      traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); } };
    Object.defineProperty(n, 'geometry', { get() { geoReads++; return geo; } });
    return n;
  };
  const visibleGeo = geometry('site', 'visible');
  const culledGeo = geometry('site', 'dressing');
  const upperGeo = geometry('upper', 'stage2');
  const visibleRoot = node(null, [node(visibleGeo), node(geometry('site', 'v2'))]);
  const culledRoot = node(null, [node(culledGeo)]);
  const upperRoot = node(null, [node(upperGeo), node(geometry('upper', 'capsule'))]);
  const scope = node(null, [visibleRoot, culledRoot, upperRoot]);
  const calls = [];
  const m = window.LunxModel.createGeometryResidency(
    scope, new Set([visibleGeo, culledGeo, upperGeo]),
    async (id, targets) => {
      calls.push(id);
      for (const g of targets.values())
        g.attributes = { position: { array: new Float32Array([1, 2, 3]) } };
      return { cachedBytes: 10 };
    }, () => true);
  return { m, calls, visibleRoot, culledRoot, upperRoot, upperGeo,
    reads: () => geoReads, resetReads: () => { geoReads = 0; } };
}
const tick = () => new Promise(r => setTimeout(r, 20));

test('91 isCold: memoised per root, semantics + invalidation exact', async () => {
  const h = residencyHarness();
  h.m.scan([h.culledRoot, h.upperRoot], true, new Map([['site', 10]]));
  await tick();
  assert.equal(h.m.report().coldGeometries, 2, 'dressing + stage2 evicted');
  assert.deepEqual(h.calls, [], 'wanted-only payload not restored at priority 10');

  h.resetReads();
  assert.equal(h.m.isCold(h.visibleRoot, true), false,
    'visible assembly not gated by culled-only payload');
  const firstWalk = h.reads();
  assert.ok(firstWalk > 0, 'first call walks');
  for (let i = 0; i < 120; i++) assert.equal(h.m.isCold(h.visibleRoot, true), false);
  assert.equal(h.reads(), firstWalk,
    '120 per-frame calls add zero subtree walks (was: full traverse each)');

  assert.equal(h.m.isCold(h.culledRoot), true);
  h.resetReads();
  for (let i = 0; i < 120; i++) assert.equal(h.m.isCold(h.culledRoot), true);
  assert.equal(h.reads(), 0, 'cold root memoised too');

  /* coldIn exclusion identity is part of the memo key. */
  assert.equal(h.m.coldIn(h.upperRoot, new Set([h.upperGeo]), null, false), false,
    'retired stage2 excluded: capsule not gated');
  assert.equal(h.m.coldIn(h.upperRoot, new Set(), null, false), true,
    'different exclusion set recomputes, never serves the excluded answer');
  assert.equal(h.m.coldIn(h.upperRoot, new Set([h.upperGeo]), null, false), false);

  /* A scan (wanted-set change) invalidates: pad scan restores. */
  h.m.scan([], false, null);
  await tick();
  assert.equal(h.m.report().coldGeometries, 0, 'restored');
  assert.equal(h.m.isCold(h.culledRoot), false, 'memo invalidated by restore');
  assert.equal(h.m.isCold(h.upperRoot), false);
});

test('91 cabin screens: exterior cadence gated, cabin stays 5 Hz', () => {
  const model = read('lunx-model.js');
  assert.match(model, /includes\(_camMode\)\?200:2000/,
    'launch path mirrors destination batch194 gate');
  const hero = read('universe-cabin-hero.js');
  assert.match(hero, /if\(key===bank\.key\)\{bank\.last=now;return bank\.report;\}/,
    'unchanged telemetry re-arms throttle instead of rebuilding pages+JSON');
  const walk = read('universe-walkthrough.js');
  assert.match(walk, /if \(key === dotsKey\) return;/,
    'eye dots not rebuilt on every body-class mutation');
});

/* ---------- 3. negative-search throttles ---------- */
test('91 launch-cam: missing cabin anchors searched at most every 500 ms', () => {
  LaunchCam.reset();
  /* deep-local-97: bounded iterative walk, no THREE traverse;
     count searches via children accesses (4 accesses per search). */
  let searches = 0;
  const root = { name: 'root',
    get children() { searches++; return []; } };
  const L = { lunxRoot: root };
  for (let i = 0; i < 120; i++) assert.equal(LaunchCam.cabinAnchors({}, L), null);
  assert.equal(searches, 4, 'one search, not one per frame');
  LaunchCam.reset();
  assert.equal(LaunchCam.cabinAnchors({}, L), null);
  assert.equal(searches, 8, 'reset re-arms the search');
  LaunchCam.reset();
  /* NaN drag/zoom cannot poison the view state. */
  LaunchCam.set('chase');
  const before = LaunchCam.debug();
  assert.equal(LaunchCam.drag(NaN, 0), false);
  assert.equal(LaunchCam.zoomWheel(NaN), false);
  const after = LaunchCam.debug();
  assert.equal(after.yaw, before.yaw);
  assert.equal(after.dist, before.dist);
  LaunchCam.reset();
});

test('91 directCamera: null pose throttled, aspect cache bounded, NaN aspect safe', () => {
  /* deep-local-98: directCamera walks via bounded helpers;
   * walkStats98.walks counts solves instead of cabin.traverse. */
  const walks = () => CabinHero.walkStats98.walks;
  class V3 { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
    clone(){return new V3(this.x,this.y,this.z);}
    copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
    add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}
    sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
    multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this;}
    min(v){this.x=Math.min(this.x,v.x);this.y=Math.min(this.y,v.y);this.z=Math.min(this.z,v.z);return this;}
    max(v){this.x=Math.max(this.x,v.x);this.y=Math.max(this.y,v.y);this.z=Math.max(this.z,v.z);return this;}
    applyMatrix4(){return this;} }
  class Box3 { constructor(){this.min=new V3(Infinity,Infinity,Infinity);this.max=new V3(-Infinity,-Infinity,-Infinity);}
    makeEmpty(){this.min=new V3(Infinity,Infinity,Infinity);this.max=new V3(-Infinity,-Infinity,-Infinity);return this;}
    isEmpty(){return this.max.x<this.min.x;}
    copy(b){this.min.copy(b.min);this.max.copy(b.max);return this;}
    union(b){this.min.min(b.min);this.max.max(b.max);return this;}
    expandByPoint(p){this.min.min(p);this.max.max(p);return this;}
    applyMatrix4(){return this;}
    getCenter(v){return v.copy(this.min).add(this.max).multiplyScalar(.5);}
    getSize(v){return v.copy(this.max).sub(this.min);} }
  const cabin = { name: 'Falcon9Crew_DragonCabin_Interior_V4', userData: {}, children: [],
    matrix: { elements: [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1] },
    matrixWorld: { elements: [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
      copy(m) { this.elements = m.elements.slice(); return this; },
      multiplyMatrices(a) { this.elements = a.elements.slice(); return this; },
      invert() { return this; }, clone() { return this; } },
    matrixAutoUpdate: false, matrixWorldAutoUpdate: true, parent: null };
  const upper = { children: [cabin], parent: null,
    matrix: cabin.matrix, matrixWorld: cabin.matrixWorld,
    matrixAutoUpdate: false, matrixWorldAutoUpdate: true };
  cabin.parent = upper;
  const T = { Vector3: V3, Box3 };
  const w0 = walks();
  assert.equal(CabinHero.directCamera(T, upper, 'screens', 16 / 9), null);
  const perSolve = walks() - w0;
  assert.ok(perSolve > 0, 'first call solves (walks)');
  for (let i = 0; i < 119; i++)
    assert.equal(CabinHero.directCamera(T, upper, 'screens', 16 / 9), null);
  /* Each call still does the bounded find98 lookup (1 walk); the
   * solve walks (update+traverse) must not repeat. */
  assert.equal(walks() - w0, perSolve + 119, 'null pose not re-solved per frame');
  assert.equal(CabinHero.directCamera(T, upper, 'screens', NaN), null);
  assert.equal(walks() - w0, perSolve + 120, 'NaN aspect keys as 16/9, no NaN solve');
  /* Bounded: 24 distinct aspects evict the oldest entries. */
  for (let i = 0; i < 24; i++)
    CabinHero.directCamera(T, upper, 'screens', 0.5 + i * 0.07);
  const afterFill = walks();
  CabinHero.directCamera(T, upper, 'screens', 0.5);
  assert.equal(walks(), afterFill + perSolve, 'oldest aspect was evicted (cap 16)');
});

/* ---------- 4. audio atomic start ---------- */
function fakeCtx(overrides = {}) {
  const param = v => ({ value: v, setTargetAtTime(x) { this.value = x; },
    setValueAtTime(x) { this.value = x; },
    exponentialRampToValueAtTime(x) { this.value = x; } });
  const node = extra => Object.assign({ connect() {}, disconnect() {} }, extra);
  return Object.assign({
    state: 'suspended', currentTime: 0, sampleRate: 48000,
    destination: {}, closed: false,
    createGain: () => node({ gain: param(1) }),
    createBiquadFilter: () => node({ type: '', frequency: param(0), Q: param(1) }),
    createDynamicsCompressor: () => node({ threshold: param(0), ratio: param(1),
      attack: param(0), release: param(0) }),
    createBuffer: (ch, len, rate) => ({ length: len, sampleRate: rate,
      getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => node({ buffer: null, loop: false,
      playbackRate: param(1), start() {}, stop() {} }),
    createOscillator: () => node({ type: '', frequency: param(0),
      onended: null, start() {}, stop() {} }),
    resume() { this.state = 'running'; return Promise.resolve(); },
    suspend() { this.state = 'suspended'; return Promise.resolve(); },
    close() { this.closed = true; this.state = 'closed'; return Promise.resolve(); },
  }, overrides);
}

test('91 audio: partial start failure is atomic and retryable', () => {
  const bad = fakeCtx({ createBuffer() { throw new Error('allocation failed'); } });
  const good = fakeCtx();
  let calls = 0;
  const eng = Audio.createEngine({
    audioContextFactory: () => (++calls === 1 ? bad : good) });
  assert.equal(eng.start(), false, 'failed build reports failure');
  assert.equal(eng.isStarted(), false, 'no half-built context retained');
  assert.equal(bad.closed, true, 'half-built context closed');
  assert.equal(eng.bufferBytes(), 0);
  assert.equal(eng.start(), true, 'next gesture retries cleanly');
  assert.equal(eng.isStarted(), true);
  const p = Audio.engineParams({ body: 'earth', listener: 'ground', warp: 1,
    listenerAltM: 0, sources: [{ thrustN: 7605000, altM: 0, distanceM: 300 }] });
  assert.doesNotThrow(() => eng.update(p), 'update never throws on missing nodes');
  eng.release();
});

/* ---------- 5. flight bridge ---------- */
test('91 bridge: NaN submit keeps commands, identical commands dedupe', () => {
  const applied = [];
  let done = false;
  const mission = {
    get done() { return done; },
    snapshot: () => ({ t: 0, events: [], done }),
    step: () => { done = true; return { t: 0.1, events: [], done }; },
    command: (c) => applied.push(c),
  };
  const bridge = Bridge.create({}, {
    factory: () => { throw new Error('no worker'); },
    solver: { createMission: () => mission },
  });
  bridge.command({ stage: true });
  bridge.command({ stage: true });
  bridge.command({ stage: true });
  assert.equal(bridge.advance(NaN), 0, 'NaN advance is a no-op');
  assert.deepEqual(applied, [], 'queued command not consumed by NaN job');
  assert.equal(bridge.advance(1), 1);
  assert.deepEqual(applied, [{ stage: true }], 'command applied exactly once');
  bridge.command({ stage: true });
  bridge.dispose();
});

/* ---------- 6. NaN/Infinity guards, owner preset exact ---------- */
test('91 draco: owner preset exact, non-finite inputs cannot poison state', () => {
  assert.deepEqual(Draco.inventory(12519, 24938, 530),
    { onboardKg: 2562, kitKg: 24938, dryKg: 10487, fuelKg: 27500, flownMassKg: 37987 },
    'Heavy Moon round-trip preset unchanged');
  const nan = Draco.inventory(12519, NaN, NaN);
  assert.ok(Number.isFinite(nan.fuelKg) && Number.isFinite(nan.dryKg));
  assert.deepEqual(Draco.abortStep(6, Infinity, 2562),
    { mode: 'off', power: 0, thrustN: 0, spent: 0 },
    'infinite dt debits nothing');
  const p = { spacecraft: 'crew-dragon', dryKg: 10487, fuelKg: 27500,
    onboardKg: 2562, kitKg: 24938, massKg: 37987 };
  assert.equal(Draco.pulse(p, 'aft', Infinity), null);
  assert.equal(p.fuelKg, 27500, 'fuel untouched');
  const rv = { bankRad: 0.3, bankCommandRad: 0.9, rollRate: 0, kitAttached: true };
  Draco.steer(p, rv, Infinity, 0.1);
  assert.equal(rv.bankRad, 0.3, 'bank not written to Infinity');
  const w = Draco.wrench('aft', NaN);
  assert.deepEqual(w.force, [0, 0, 0]);
  assert.equal(w.rated, 0);
});

test('91 trajectory map: NaN state degrades to MISS, never throws/blanks', () => {
  const g = Traj.geometry({ planeDeg: NaN, moonNowRel: null,
    moonArrivalRel: undefined, orbitSpeedMps: NaN });
  assert.equal(g.verdict, 'MISS');
  assert.equal(g.intercept, false);
  assert.ok(Number.isFinite(g.missFrac) && Number.isFinite(g.dvMps));
  const live = Traj.liveGeometry({ planeDeg: NaN, moonNowRel: [384400000, 0, 0],
    moonArrivalRel: [0, 0, 384400000], shipRel: [NaN, NaN, NaN],
    phase: 'pad', dvAvailableMps: NaN, parkingAltKm: NaN });
  assert.equal(live.intercept, false);
  assert.ok(Number.isFinite(live.ship.frac), 'ship frac finite');
  assert.ok(Number.isFinite(live.dvMps));
  assert.ok(Traj.parkingSpeedMps(NaN) > 7000, 'parking speed falls back, not NaN');
  assert.ok(Number.isFinite(Traj.schematicFrac(NaN, NaN)));
  /* Proven geometry unchanged. */
  const ok = Traj.liveGeometry({ planeDeg: 1.0, moonNowRel: [384400000, 0, 0],
    moonArrivalRel: [0, 0, 384400000], phase: 'pad',
    dvAvailableMps: 3600, parkingAltKm: 200 });
  assert.equal(ok.verdict, 'INTERCEPT');
});

test('91 return preview: NaN fields format as ?, never NaN/throw', () => {
  const text = ReturnPreview.formatPreview(
    { outcome: 'impact', durationS: NaN, peakHeatKwM2: NaN,
      heatLoadMJm2: undefined, shieldRemaining: NaN }, 'test');
  assert.ok(!text.includes('NaN'), text);
  assert.ok(text.includes('?'), text);
});
