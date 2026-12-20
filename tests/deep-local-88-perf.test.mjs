/* deep-local-88 perf/hang audit regressions:
 *  1. Governor recovery vsync tolerance: locked-60Hz 16.667 ms
 *     frames recover a step; 17.6 ms frames do not, and step-down
 *     is unchanged. No quality cut.
 *  2. Flight-recorder seal is a single stringify, byte-identical
 *     to the old parse/delete/re-stringify seal; old sealed logs
 *     still verify on load.
 *  3. Earth-tile admission excludes recently-failed tiles from
 *     requests and refills refused admission slots; stats.nodes
 *     reports the retained node census.
 *  4. Ephemeris fetches are bounded (15 s, abort + race): one
 *     hung file does not stall the remaining caches and start()
 *     settles with an honest report. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const Recorder = require('../universe-flight-recorder.js');
const ContinuousEarth = require('../universe-continuous-earth.js');
const EarthTiles = require('../universe-earth-tiles.js');

/* ---------------- 1. governor vsync recovery ---------------- */

function driveGovernor(ms, frames) {
  const g = R.createGovernor({ mobile: false, weak: true }, null);
  assert.equal(g.get().step, 2, 'weak start');
  let now = 0;
  for (let i = 0; i < frames; i++) { now += ms; g.frame(ms, now, 'pad'); }
  return g;
}

test('88 governor: 16.667ms vsync frames recover, 17.6ms do not, step-down unchanged', () => {
  assert.equal(driveGovernor(16.667, 660).get().step, 1,
    'locked 60Hz vsync banks recovery (was: never, ema<1000/60 strict)');
  assert.equal(driveGovernor(1000 / 60, 660).get().step, 1,
    'exact 1000/60 frames recover');
  assert.ok(driveGovernor(17.6, 660).get().step > 2,
    '17.6ms frames do not recover and still step down (struggling gate untouched)');
  assert.equal(driveGovernor(17, 660).get().step, 2,
    '17ms neutral band still holds (tolerance is vsync-sized, not a target cut)');
  assert.ok(driveGovernor(20, 300).get().step > 2,
    'sustained 20ms still steps down');
});

/* ---------------- 2. recorder single-stringify seal ---------------- */

function checksumOf(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
}

/* The pre-88 seal, verbatim algorithm, as the byte oracle. */
function oldSeal(body) {
  const obj = JSON.parse(body);
  delete obj.checksum;
  const clean = JSON.stringify(obj);
  obj.checksum = checksumOf(clean);
  return JSON.stringify(obj);
}

function assertSealedBytes(raw, msg) {
  const parsed = JSON.parse(raw);
  assert.equal(Object.keys(parsed).at(-1), 'checksum', msg + ': checksum is last key');
  const body = {};
  for (const k of Object.keys(parsed)) if (k !== 'checksum') body[k] = parsed[k];
  assert.equal(raw, oldSeal(JSON.stringify(body)),
    msg + ': byte-identical to the old seal');
  assert.equal(parsed.checksum, checksumOf(JSON.stringify(body)),
    msg + ': checksum verifies by strip-and-rehash (load path)');
  return parsed;
}

function makeStorage(seed) {
  const map = new Map(seed ? [[Recorder.STORAGE_KEY, seed]] : []);
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
  };
}

function makeRecorder(storage, opts = {}) {
  return Recorder.createFlightRecorder({
    storage,
    now: () => 1000,
    wallNow: () => 1700000000000,
    setTimeout: () => null,
    clearTimeout: () => {},
    setInterval: () => null,
    clearInterval: () => {},
    ...opts,
  });
}

function countStringifyDuring(fn) {
  const orig = JSON.stringify;
  let calls = 0;
  JSON.stringify = function (...args) { calls++; return orig.apply(this, args); };
  try { fn(); } finally { JSON.stringify = orig; }
  return calls;
}

test('88 recorder: flush seals with one stringify, byte-identical, incl. stale-checksum and trim paths', () => {
  const storage = makeStorage();
  const rec = makeRecorder(storage);
  rec.start('simulation', { userAgent: 'test' });
  rec.event('gate', { ok: true }, true);
  assert.equal(countStringifyDuring(() => rec.flush()), 1,
    'one payload stringify per flush (was stringify+parse+stringify+stringify)');
  assertSealedBytes(storage.map.get(Recorder.STORAGE_KEY), 'first flush');

  /* Second flush: payload carries the stale checksum. */
  rec.event('gate', { ok: false }, true);
  assert.equal(countStringifyDuring(() => rec.flush()), 1,
    'stale-checksum flush is still one stringify');
  assertSealedBytes(storage.map.get(Recorder.STORAGE_KEY), 'stale-checksum flush');

  /* Trim path: over the byte cap, oldest events drop, newest kept,
   * sealed bytes still identical to the old seal and within cap. */
  const capped = makeStorage();
  const rec2 = makeRecorder(capped, { maxBytes: 4000 });
  rec2.start('simulation', {});
  const events = rec2._payload().current.events;
  for (let i = 0; i < 80; i++)
    events.push({ t: i, wall: 1700000000000 + i, type: 'probe', data: { s: 'y'.repeat(90) } });
  rec2.flush();
  const raw = capped.map.get(Recorder.STORAGE_KEY);
  assert.ok(raw.length <= 4000, 'trimmed record within cap: ' + raw.length);
  const parsed = assertSealedBytes(raw, 'trimmed flush');
  assert.ok(parsed.current.events.length >= 20, 'newest 20 events kept');
  assert.equal(parsed.current.events.at(-1).t, 79, 'newest event retained');
  rec2.flush();
  assertSealedBytes(capped.map.get(Recorder.STORAGE_KEY), 'trimmed stale-checksum flush');
});

test('88 recorder: old sealed logs verify on load; corrupt discarded; legacy unsealed kept', () => {
  const session = {
    mode: 'simulation', startedWall: 1700000000000, cleanExit: false,
    events: [{ t: 0, wall: 1700000000000, type: 'session' }],
    lastState: { phase: 'pad' },
  };
  const payloadObj = { version: 1, previousUnclean: null, current: session };
  const oldRaw = oldSeal(JSON.stringify(payloadObj));

  const storage = makeStorage(oldRaw);
  const rec = makeRecorder(storage);
  assert.equal(rec.previousUnclean()?.mode, 'simulation',
    'old-format sealed log verifies and is preserved as evidence');
  assert.equal(rec.report().corruptSnapshotsDiscarded, 0);
  rec.flush();
  assertSealedBytes(storage.map.get(Recorder.STORAGE_KEY), 're-sealed old log');
  const recReloaded = makeRecorder(storage);
  assert.equal(recReloaded.previousUnclean()?.mode, 'simulation',
    'new-sealed log verifies on the next load');

  const tampered = oldRaw.replace(/"checksum":"[0-9a-f]{7}/, '"checksum":"0000000');
  assert.notEqual(tampered, oldRaw);
  const recCorrupt = makeRecorder(makeStorage(tampered));
  assert.equal(recCorrupt.previousUnclean(), null, 'tampered checksum still discarded');
  assert.equal(recCorrupt.report().corruptSnapshotsDiscarded, 1);

  const recLegacy = makeRecorder(makeStorage(JSON.stringify(payloadObj)));
  assert.equal(recLegacy.previousUnclean()?.mode, 'simulation',
    'legacy unsealed valid record kept as evidence');
});

/* ---------------- 3. earth-tile admission ---------------- */

test('88 tiles: recently-failed excluded from requests, admission refills, stats.nodes census', async () => {
  const savedRuntime = globalThis.UniverseRuntime;
  const savedAnticipate = globalThis.UniverseAnticipate;
  const savedSpeed = globalThis.UniverseSpeed;
  /* Production app.js always defines UniverseSpeed before tiles mount;
   * deep-local-98 warpBudget treats missing/invalid warp as the
   * conservative tier (concurrency 1), so the harness must declare
   * the real-time warp it is modelling. */
  globalThis.UniverseSpeed = { get: () => 1 };
  assert.equal(EarthTiles.warpBudget(undefined).concurrency, 1,
    'invalid warp stays conservative, not unlimited');
  assert.equal(EarthTiles.warpBudget(1).concurrency, Infinity);
  const urls = [];
  globalThis.UniverseRuntime = {
    constrained: true,
    quality: () => ({ tileConcurrency: 4, anisotropy: 4 }),
    terrainFetch: async (url) => { urls.push(String(url)); throw Error('net down'); },
    decodePixels: async () => { throw Error('no decode'); },
  };
  /* Admission cap 2: the two nearest children win, fail, and must
   * not hold the slots against their loadable siblings. */
  globalThis.UniverseAnticipate = {
    tileAdmissionDecision: () => ({ admit: 2, reason: 'admit' }),
  };
  class Material { constructor(o) { Object.assign(this, o); } dispose() {} }
  class Geometry {
    constructor() { this.attributes = {}; }
    setAttribute(k, v) { this.attributes[k] = v; }
    setIndex(i) { this.index = i; }
    computeVertexNormals() {}
    computeBoundingSphere() {}
    dispose() {}
  }
  class Attr { constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; } }
  class Mesh {
    constructor(geometry, material) {
      this.geometry = geometry; this.material = material;
      this.position = { set() {}, copy() {} }; this.visible = true;
    }
    removeFromParent() {}
  }
  class Group {
    constructor() { this.position = { set() {}, copy() {} }; }
    add() {}
    removeFromParent() {}
  }
  const T = {
    MeshStandardMaterial: Material, BufferGeometry: Geometry,
    Float32BufferAttribute: Attr, Uint16BufferAttribute: Attr,
    Mesh, Group, FrontSide: 0, SRGBColorSpace: 'srgb',
  };
  const settle = async () => {
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  };
  let tiles = null;
  try {
    tiles = EarthTiles.mount(T, ContinuousEarth, { add() {} }, { x: 0, y: 0, z: 0 }, {}, null);
    assert.equal(tiles.stats.nodes, 18, '16 z2 roots + 2 polar caps in stats');
    assert.equal(tiles.stats.resident, 18);
    const camera = {
      position: { clone: () => ({ sub: () => ({ x: 0, y: 10000, z: 0 }) }) },
      userData: { renderViewportHeight: 800 },
    };
    await new Promise((r) => setTimeout(r, 380)); /* update throttle vs process epoch */
    tiles.update(camera);
    await settle();
    const dem1 = urls.filter((u) => u.includes('elevation-tiles-prod'));
    assert.equal(dem1.length, 2, 'admission cap starts the two nearest children');
    assert.equal(tiles.stats.requestsQueued, 2);
    assert.equal(tiles.stats.failures, 2, 'both loads failed into cooldown');
    assert.equal(tiles.stats.loading, 0);
    assert.ok(tiles.stats.nodes > 18,
      'children retained in node census: ' + tiles.stats.nodes);

    await new Promise((r) => setTimeout(r, 380)); /* past the 350 ms update throttle */
    urls.length = 0;
    tiles.update(camera);
    await settle();
    const dem2 = urls.filter((u) => u.includes('elevation-tiles-prod'));
    assert.equal(dem2.length, 2,
      'admission refills from loadable siblings (was 0: failed tiles held both slots)');
    assert.ok(dem2.every((u) => !dem1.includes(u)),
      'recently-failed tiles are not re-requested inside cooldown: ' + dem2);
    assert.equal(tiles.stats.requestsQueued, 2);
    assert.equal(tiles.stats.failures, 4);
  } finally {
    if (tiles) {
      assert.equal(tiles.dispose(), true);
      assert.equal(tiles.stats.nodes, 0, 'dispose zeroes the node census');
    }
    globalThis.UniverseRuntime = savedRuntime;
    if (savedAnticipate === undefined) delete globalThis.UniverseAnticipate;
    else globalThis.UniverseAnticipate = savedAnticipate;
    if (savedSpeed === undefined) delete globalThis.UniverseSpeed;
    else globalThis.UniverseSpeed = savedSpeed;
  }
});

/* ---------------- 4. ephemeris bounded fetches ---------------- */

const EPH_SOURCE = readFileSync(new URL('../universe-ephemeris.js', import.meta.url), 'utf8');
const ROWS = [[2440587.5, 100, 200, 300, 0, 0, 0], [2440588.5, 100, 200, 300, 0, 0, 0]];

function ephRoutes() {
  return {
    'assets/data/spice/manifest.json': { bodies: {
      'spice-moon': { file: 'spice-moon.json' },
      'spice-earth': { file: 'spice-earth.json' },
    } },
    'assets/data/spice/spice-moon.json': { rows: ROWS },
    'assets/data/spice/spice-earth.json': { rows: ROWS },
    'assets/data/ephemeris/manifest.json': {
      io: { file: 'io.json' }, europa: { file: 'europa.json' },
    },
    'assets/data/ephemeris/io.json': { rows: ROWS },
    'assets/data/ephemeris/europa.json': { rows: ROWS },
    'assets/data/ephemeris/voyager-manifest.json': {
      voyager1: { file: 'voyager1.json' }, voyager2: { file: 'voyager2.json' },
    },
    'assets/data/ephemeris/voyager1.json': { center: 10, rows: ROWS },
    'assets/data/ephemeris/voyager2.json': { center: 10, rows: ROWS },
  };
}

function loadEphemeris(hangPath) {
  const routes = ephRoutes();
  const calls = [], delays = [], issues = [];
  const timers = new Map();
  let nextTimer = 1;
  const fetchMock = (path, init) => {
    calls.push({ path: String(path), init });
    if (String(path) === hangPath) return new Promise(() => {}); /* ignores abort too */
    const route = routes[String(path)];
    if (route === undefined) return Promise.resolve({ ok: false, json: async () => ({}) });
    return Promise.resolve({ ok: true, json: async () => route });
  };
  const window = {
    UniverseLoadIssue: (label, fallback) => issues.push([label, fallback]),
  };
  const sandbox = {
    window, fetch: fetchMock, console: { warn() {} },
    setTimeout: (fn, ms) => { delays.push(ms); const id = nextTimer++; timers.set(id, fn); return id; },
    clearTimeout: (id) => timers.delete(id),
    MessageChannel, AbortController,
  };
  vm.createContext(sandbox);
  vm.runInContext(EPH_SOURCE, sandbox, { filename: 'universe-ephemeris.js' });
  return { E: window.UniverseEphemeris, calls, delays, issues, timers };
}

/* Drive start() firing only the module's own fake timers: a hung
 * fetch settles only when its bounded timeout fires. */
async function driveStart({ E, timers }) {
  let report = null;
  const p = E.start().then((r) => { report = r; });
  for (let i = 0; i < 200 && !report; i++) {
    await new Promise((r) => setImmediate(r));
    const pending = [...timers.values()];
    timers.clear();
    for (const fn of pending) fn();
  }
  assert.ok(report, 'start() settled instead of hanging forever');
  await p;
  return report;
}

test('88 ephemeris: hung SPICE body times out, legacy+Voyager still load, start settles honestly', async () => {
  const env = loadEphemeris('assets/data/spice/spice-moon.json');
  const report = await driveStart(env);
  assert.deepEqual({ ...report }, {
    started: true, settled: true, legacyBodies: 2, voyagerBodies: 2,
    spiceBodies: 0, source: 'calculated / available cache', pinned: false,
  }, 'SPICE atomic-or-absent, later caches unblocked, settled honest');
  assert.ok(env.delays.length > 0 && env.delays.every((ms) => ms === 15000),
    'every fetch bounded at 15s: ' + env.delays);
  const hung = env.calls.find((c) => c.path === 'assets/data/spice/spice-moon.json');
  assert.equal(hung.init.signal.aborted, true, 'timeout aborts the real request');
  assert.ok(env.issues.some(([l]) => l === 'SPICE cache'),
    'SPICE timeout reported through the existing load-issue path');
});

test('88 ephemeris: hung legacy body skipped, rest of cache + Voyager load', async () => {
  const env = loadEphemeris('assets/data/ephemeris/io.json');
  const report = await driveStart(env);
  assert.equal(report.settled, true);
  assert.equal(report.spiceBodies, 2);
  assert.equal(report.legacyBodies, 1, 'surviving legacy body still loads');
  assert.equal(report.voyagerBodies, 2);
  assert.ok(env.issues.some(([l]) => l === 'Ephemeris cache'),
    'legacy timeout reported as before');
});

test('88 ephemeris: hung Voyager manifest settles silently with honest counts', async () => {
  const env = loadEphemeris('assets/data/ephemeris/voyager-manifest.json');
  const report = await driveStart(env);
  assert.equal(report.settled, true);
  assert.equal(report.spiceBodies, 2);
  assert.equal(report.legacyBodies, 2);
  assert.equal(report.voyagerBodies, 0);
  assert.ok(!env.issues.some(([l]) => /voyager/i.test(l)), 'Voyager failure stays silent');
});
