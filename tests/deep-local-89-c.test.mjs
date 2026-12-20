/* deep-local-89 tranche C (local only): eye-tap async-load queue,
 * Lunx O(1) eviction counters + census queued-bytes/chunking,
 * surface tile build gate, texture-upload settle/cancel, worker
 * replay truncation, fluid/scenery respawn+admission, bounded
 * fetches. Headless only: none of this proves device fps. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const flush = () => new Promise((r) => setImmediate(r));

/* ---- 1. Eye-tap cabin coalescing (shipped bindCabinView) ---- */
function cabinHarness() {
  const start = app.indexOf('function bindCabinView');
  const end = app.indexOf('/*@/world*/', start);
  assert.ok(start > 0 && end > start, 'bindCabinView found');
  const els = new Map();
  const mkEl = (id) => ({ id, children: [], value: '', textContent: '', disabled: false,
    append(...c) { this.children.push(...c); }, setAttribute() {} });
  let resolveLoad, rejectLoad, loads = 0;
  const flight = { cabinView: false, cabinMode: null, chase: false, eyeStop: 'dragon', state: {} };
  const ctx = vm.createContext({
    console,
    document: {
      getElementById: (id) => els.get(id) || null,
      createElement: () => mkEl(''),
    },
    destinationReturnModel: null,
    S: { flight: { simOrbit: null } },
    syncDestinationEyeStop: (f) => { f.eyeStop = f.cabinView ? (f.cabinMode || 'cabin') : f.chase ? 'dragon' : 'observer'; },
    prepareCleanDragon: () => { loads++; return new Promise((res, rej) => { resolveLoad = res; rejectLoad = rej; }); },
  });
  vm.runInContext(app.slice(start, end), ctx);
  const container = mkEl('ctl');
  const button = ctx.bindCabinView(container, 'physicalDragonCabin', () => flight);
  els.set('physicalDragonCabin', button);
  return { button, flight, loads: () => loads,
    resolve: (v) => resolveLoad(v), reject: (e) => rejectLoad(e) };
}

test('eye taps during cabin load coalesce to the latest stop, one shared load', async () => {
  const h = cabinHarness();
  h.button._selectCabin('cabin');
  assert.equal(h.button.disabled, true, 'load in flight');
  /* Rapid taps cabin -> screens -> window-fwd while loading: the
   * old path clicked the disabled button (no-op) and the late
   * resolve reverted eyeStop to cabin. */
  h.button._selectCabin('screens');
  h.button._selectCabin('window-fwd');
  assert.equal(h.loads(), 1, 'coalesced onto one load');
  h.resolve({ cabinCamera: {} });
  await flush();
  assert.equal(h.flight.cabinView, true);
  assert.equal(h.flight.cabinMode, 'window-fwd', 'latest tap wins, no skipped stop');
  assert.equal(h.flight.eyeStop, 'window-fwd', 'chosen view stays');
  assert.equal(h.button.disabled, false);
});

test('eye cycling away during cabin load still wins over the late resolve', async () => {
  const h = cabinHarness();
  h.button._selectCabin('cabin');
  h.button._selectCabin('screens');
  /* Eye handler observer/dragon path: seq bump + desire cleared. */
  h.flight._cabinSelectSeq = (h.flight._cabinSelectSeq || 0) + 1;
  h.flight._cabinDesiredMode = null;
  h.flight.eyeStop = 'observer';
  h.resolve({ cabinCamera: {} });
  await flush();
  assert.equal(h.flight.cabinView, false, 'cabin not resurrected');
  assert.equal(h.flight.eyeStop, 'observer');
});

test('tap queued during a failed cabin load retries once with the queued stop', async () => {
  const h = cabinHarness();
  h.button._selectCabin('cabin');
  h.button._selectCabin('screens');
  h.reject(new Error('parse failed'));
  await flush(); await flush();
  assert.equal(h.loads(), 2, 'queued stop retried, not dead on Retry');
  h.resolve({ cabinCamera: {} });
  await flush();
  assert.equal(h.flight.cabinMode, 'screens');
});

test('eye handler records dragon intent before the disabled click; chase resolve keeps queued cabin stop', () => {
  const eye = app.slice(app.indexOf("lcBind('lcCamEye'"), app.indexOf("lcBind('lcCamEye'") + 4000);
  assert.match(eye, /f\.capsuleChaseWanted=true;if\(!f\.chase&&chaseBtn&&!chaseBtn\.disabled\)chaseBtn\.click\(\)/);
  assert.match(eye, /cabinBtn\._selectCabin\(nxt\)/, 'direct select, not disabled click');
  assert.match(app, /if\(!f\._cabinDesiredMode&&typeof syncDestinationEyeStop==="function"\)syncDestinationEyeStop\(f\); \/\* deep-local-89 chase resolve/);
});

/* ---- 2. Lunx O(1) counters + queued bytes ---- */
function loadModel() {
  const timers = [];
  const window = { UniverseFlightRecorder: { event() {} } };
  vm.runInContext(read('lunx-model.js'), vm.createContext({
    window, console, setTimeout: (fn) => { timers.push(fn); return timers.length; },
  }));
  return { LunxModel: window.LunxModel, drain: () => { while (timers.length) timers.shift()(); } };
}
const node = (geometry, material, children = []) => ({
  geometry, material, children, isMesh: !!geometry,
  traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
});

test('cold-resource dispose queue: O(1) queued-bytes counter tracks enqueue/cancel/drain', () => {
  const { LunxModel, drain } = loadModel();
  const geos = Array.from({ length: 4 }, () => ({
    attributes: { position: { array: new Float32Array(300) } }, index: null,
    dispose() {},
  })); /* 1200 B each */
  const coldNodes = geos.map((g) => node(g, null));
  const scope = { children: coldNodes }; /* deep-local-98 */
  const mgr = LunxModel.createColdResourceManager(scope,
    { geometries: new Set(geos), textures: new Set(), materials: new Set() },
    { disposeBudget: 1 });
  let r = mgr.update(coldNodes);
  assert.equal(r.disposeQueued, 3);
  assert.equal(r.disposeQueuedBytes, 3600, 'queued bytes without walking the queue');
  r = mgr.update(coldNodes.slice(0, 1)); /* rest used-again: cancel */
  drain();
  r = mgr.report();
  assert.equal(r.disposeQueued, 0);
  assert.equal(r.disposeQueuedBytes, 0, 'cancellations decrement the counter');
});

test('geometry residency: evict queued bytes, cold-by-assembly and wantedCold are maintained counters', () => {
  const { LunxModel, drain } = loadModel();
  const mkGeo = (key) => ({
    attributes: { position: { array: new Float32Array(250) } }, index: null,
    userData: { v60StreamSource: { assembly: 'site', key } },
    boundingBox: {}, boundingSphere: { radius: 2 }, dispose() {},
  }); /* 1000 B each */
  const geos = Array.from({ length: 5 }, (_, i) => mkGeo('g' + i));
  const nodes = geos.map((g) => node(g, null));
  const scope = node(null, null, nodes);
  const m = LunxModel.createGeometryResidency(scope, new Set(geos),
    async () => ({ cachedBytes: 0 }), () => true, new Set(), { evictBudget: 2 });
  m.scan(nodes, true, new Map());
  let r = m.report();
  assert.equal(r.evictQueued, 3);
  assert.equal(r.evictQueuedBytes, 3000);
  assert.deepEqual({ ...r.coldByAssembly }, { site: 2 });
  assert.equal(r.wantedCold, 2, 'cold payload still under the eviction root');
  drain();
  r = m.report();
  assert.equal(r.evictQueuedBytes, 0);
  assert.deepEqual({ ...r.coldByAssembly }, { site: 5 });
  /* report() must not rescan cold entries: source check. */
  const model = read('lunx-model.js');
  assert.ok(!model.includes('[...cold.entries()].filter'), 'wantedCold cached, not filtered per report');
  assert.match(model, /function coldByAssembly\(\)\{return Object\.fromEntries\(coldCounts\);\}/);
});

/* ---- Census chunking + queued bytes (shipped census segment) ---- */
test('census walks in bounded chunks, returns last complete flagged partial, then publishes totals', () => {
  const seg = app.slice(app.indexOf('var _frCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  let clock = 1000;
  const leaves = Array.from({ length: 20000 }, () => ({ children: [] }));
  const ctx = vm.createContext({
    console,
    /* Each performance.now() read advances 10 ms, so the 6 ms
     * chunk budget trips at the first 512-node check. */
    performance: { now: () => (clock += 10) },
    lcSurf: () => ({ lunxRoot: { children: leaves }, importedPad: null }),
    destinationReturnModel: null,
    scene: { children: [], environment: null },
    surfCache: {},
    window: { __textureUploadQueue: () => ({ queuedBytes: 12345 }) },
  });
  vm.runInContext(seg, ctx);
  let c = ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, true, 'first call is a bounded chunk, not a 20k-node burst');
  assert.ok(c.censusChunkNodes <= 1024, 'chunk bounded: ' + c.censusChunkNodes);
  let calls = 1;
  while (c.censusPartial && calls < 200) { c = ctx.flightRecorderCensus(); calls++; }
  assert.ok(!c.censusPartial, 'census completes over chunks');
  assert.equal(c.censusNodesByScope.flight, 20001, 'totals identical to the unchunked walk');
  assert.ok(c.censusChunks > 1);
  assert.equal(c.censusQueuedTextureUploadBytes, 12345, 'queued upload bytes in census');
  assert.equal(typeof c.censusQueuedEvictionBytes, 'number');
});

/* ---- 3. Surface tile build gate + bounded prune ---- */
test('surface tile shell: builds hold under heavy holder, parent stays visible; prune budgeted', () => {
  const terrain = read('universe-terrain.js');
  assert.match(terrain, /buildGateHeld=true;stats\.buildHeld='heavy:'\+holder/);
  assert.match(terrain, /function build\(n\)\{if\(buildGateHeld/);
  assert.match(terrain, /pruneBudget=mobile\?8:32/);
  /* Behaviour: mount a shell on a fake DEM, hold the gate, update. */
  class Attr { constructor(a, s) { this.array = a; this.itemSize = s; this.count = a.length / s; } }
  class Geo { constructor() { this.attributes = {}; } setAttribute(n, a) { this.attributes[n] = a; }
    setIndex(i) { this.index = i; } computeVertexNormals() {} computeBoundingSphere() {} dispose() {} }
  class Mesh { constructor(g, m) { this.geometry = g; this.material = m; this.visible = true; }
    removeFromParent() {} }
  class Group { constructor() { this.children = []; } add(o) { this.children.push(o); } }
  const T = { Float32BufferAttribute: Attr, Uint16BufferAttribute: Attr, BufferGeometry: Geo,
    Mesh, Group, DoubleSide: 2,
    MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); this.color = { set() {} }; } } };
  let clock = 0;
  const window = { UniverseRuntime: { constrained: true }, __heavyHolder: () => 'capsule-parse',
    __evictionPending: () => 0 };
  const ctx = vm.createContext({ console, window, performance: { now: () => clock },
    screen: { width: 390, height: 844 }, innerHeight: 844, setTimeout, clearTimeout });
  ctx.window = window;
  vm.runInContext(terrain, ctx);
  const dem = { heights: new Float32Array(25).fill(10), n: 5, span: 120000,
    latitude: 0, longitude: 0, offset: 0 };
  const cfg = { id: 'moon', realDem: dem, ground: { low: [.5, .5, .5], mid: [.6, .6, .6], high: [.7, .7, .7] } };
  const shell = window.UniverseTerrain.mountTiles(T, cfg, new Group());
  assert.equal(shell.stats.resident, 4, 'roots built at mount');
  clock = 1000;
  shell.update({ position: { x: 0, y: 0, z: 0 } }); /* band 3: would refine */
  assert.equal(shell.stats.buildHeld, 'heavy:capsule-parse');
  assert.equal(shell.stats.builtThisUpdate, 0, 'no builds stack on the heavy holder');
  assert.equal(shell.stats.resident, 4);
  assert.ok(shell.roots.every((r) => r.mesh.visible), 'parent tiles stay visible: no hole');
  window.__heavyHolder = () => null;
  clock = 2000;
  shell.update({ position: { x: 0, y: 0, z: 0 } });
  assert.equal(shell.stats.buildHeld, null);
  assert.ok(shell.stats.builtThisUpdate > 0, 'builds resume when the gate clears');
});

/* ---- Texture-upload settle/cancel (shipped queue segment) ---- */
test('texture upload queue: throwing assignment settles awaiter, cancel by tag, queued bytes', async () => {
  const start = app.indexOf('var pendingTextureUploads=[];');
  const end = app.indexOf('function queuePlanetTexture');
  assert.ok(start > 0 && end > start);
  const window = { UniverseRuntime: null };
  const ctx = vm.createContext({ console, window, performance: { now: () => 0 } });
  vm.runInContext(app.slice(start, end), ctx);
  const tex = (w) => ({ image: { width: w, height: w }, generateMipmaps: false });
  const settled = [];
  ctx.queueTextureUpload(tex(100), () => { throw new Error('assign boom'); },
    { tag: 'globe:mars', onSettle: (ok) => settled.push(ok) });
  ctx.queueTextureUpload(tex(100), () => settled.push('second'), { tag: 'globe:venus' });
  ctx.queueTextureUpload(tex(100), () => settled.push('cancelled-ran'),
    { tag: 'globe:mars', onCancel: () => settled.push('cancelled') });
  assert.equal(window.__textureUploadQueue().queuedBytes, 3 * 100 * 100 * 4);
  assert.equal(ctx.cancelTextureUploads('globe:mars'), 2, 'both mars jobs cancelled');
  assert.deepEqual(settled, ['cancelled', false], 'onCancel + onSettle(false) ran, onLoad never did');
  assert.equal(window.__textureUploadQueue().queuedBytes, 100 * 100 * 4);
  /* A throwing job queued after the cancel still settles + drains. */
  ctx.queueTextureUpload(tex(100), () => { throw new Error('boom2'); },
    { onError: () => settled.push('error-settled') });
  assert.doesNotThrow(() => ctx.pumpTextureUploads(), 'pump isolates throwing assignments');
  assert.deepEqual(settled, ['cancelled', false, 'second', 'error-settled'],
    'later jobs drain, awaiters settle');
  assert.equal(window.__textureUploadQueue().queued, 0);
  assert.equal(window.__textureUploadQueue().queuedBytes, 0);
  assert.equal(window.__textureUploadQueue().errors, 1);
});

/* ---- Worker replay truncation ---- */
test('flight bridge: command-free batches coalesce; truncated log never replays as truth', async () => {
  const Bridge = (await import('../universe-flight-bridge.js')).default;
  const solver = { createMission: () => {
    let t = 0; const cmds = [];
    return { command(c) { cmds.push(c); }, step(dt) { t += dt; return { t, events: [], cmds: cmds.length }; },
      snapshot() { return { t, events: [] }; }, get done() { return false; } };
  } };
  const workers = [];
  const factory = () => {
    const w = { terminate() {}, postMessage(m) {
      if (m.type === 'init') return;
      if (m.type === 'checkpoint') { queueMicrotask(() => w.onmessage({ data: { checkpoint: m.id, steps: m.count } })); return; }
      queueMicrotask(() => w.onmessage({ data: { id: m.id,
        snapshots: Array.from({ length: m.count }, (_, i) => ({ t: i, events: [] })) } }));
    } };
    workers.push(w); return w;
  };
  const m = Bridge.create({}, { solver, factory });
  try {
    for (let i = 0; i < 50; i++) { assert.ok(m.advance(10) > 0); await flush(); m.drain(() => {}); }
    assert.equal(m.report().replayLogJobs, 1, '50 command-free batches coalesce to one log entry');
    assert.equal(m.report().replayDroppedJobs, 0);
  } finally { m.dispose(); }
  /* Command batches past the cap: drop is counted and double
   * failure refuses fabricated replay. */
  const m2 = Bridge.create({}, { solver, factory });
  try {
    for (let i = 0; i < 2005; i++) {
      m2.command({ throttleOverride: i / 10000 });
      m2.advance(1); await flush(); m2.drain(() => {});
    }
    const r = m2.report();
    assert.ok(r.replayDroppedJobs > 0, 'truncation counted, not silent');
    const primary = workers[workers.length - 2], checkpoint = workers[workers.length - 1];
    checkpoint.onerror(); /* checkpoint dies first */
    primary.onerror(); /* then primary: no replica, truncated log */
    await flush();
    assert.equal(m2.report().replayTruncated, true);
    assert.equal(m2.report().backend, 'replay-truncated');
    assert.equal(m2.advance(10), 0, 'no fabricated continuation from a partial log');
  } finally { m2.dispose(); }
});

/* ---- Fluid + scenery respawn/admission (source-pinned behaviour) ---- */
test('fluid worker respawns bounded with local carry; GPU loss falls back to CPU', () => {
  const launch = read('lunx-launch.js');
  assert.match(launch, /cpuWorkerFailures<=\s*3/);
  assert.match(launch, /5000\*this\.cpuWorkerFailures/, 'backoff respawn');
  assert.match(launch, /this\.initCPU\(true\);/, 'local solver carries the volume meanwhile');
  assert.match(launch, /d\.lost\.then\(\(\)=>\{if\(this\.dead\)return;[\s\S]{0,300}this\.release\(\);this\.initCPU\(\);/,
    'device loss falls back instead of a dead volume');
  assert.match(launch, /clearTimeout\(this\.cpuRespawnTimer\)/, 'respawn timer cleared on release/dispose');
});

test('scenery LOD: admission gate defers simplification; worker respawn bounded', () => {
  const scenery = read('universe-scenery-lod.js');
  assert.match(scenery, /admissionHeld='heavy:'\+holder/);
  assert.match(scenery, /admissionHeld='eviction-drain'/);
  assert.match(scenery, /workerFailures>=3\)unavailable=true;else respawnAt=performance\.now\(\)\+5000/);
  assert.ok(!/unavailable=true;\};/.test(scenery.replace(/workerFailures>=3\)unavailable=true/g, '')),
    'no permanent-unavailable path left');
});

/* ---- Bounded fetches audit ---- */
test('every remaining fetch() in shipped source carries a deadline', () => {
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false,
    'deep-local-98: transit module deleted, no fetch to bound');
  const files = ['app.js', 'universe-integration.js',
    'universe-continuous-earth.js', 'lunx-assets.js'];
  for (const f of files) {
    const src = read(f);
    assert.match(src, /function fetchBounded89/, f + ' has the bounded helper');
    for (const line of src.split('\n')) {
      if (!/\bfetch\(/.test(line) || line.includes('fetchBounded89')) continue;
      /* Allowed: the helper itself, signal-carrying fetches with
       * their own armed timer (weather 1.8 s, assetResponse 60 s,
       * GPU-release AbortSignal.timeout). */
      assert.match(line, /signal/, f + ' unbounded fetch: ' + line.trim().slice(0, 120));
    }
  }
  assert.ok(!app.includes("fetch('assets/data/stars.json')"), 'boot chain bounded');
  assert.ok(!app.includes("fetch('https://celestrak.org"), 'TLE refresh bounded');
});
