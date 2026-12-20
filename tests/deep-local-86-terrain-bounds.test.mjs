/* deep-local-86 (local only): terrain FIFO / worker pending bounds.
 * Worker decode queue (FIFO, pending cap, in-flight cap, stale
 * abort, dispatch-time timeout, fresh-worker retry + cooldown,
 * serialised main-thread fallback), terrain cache-write FIFO
 * (dedupe, bounded streamed copy, write deadline, FIFO eviction,
 * cache-open deadline), worker message hardening, DEM/manifest
 * fetch deadlines + retry, regional tile timeout/retry, patch
 * grid validation. No fake terrain, no quality cut: shed/aborted
 * work fails honestly and is re-requested. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };
const PIXELS = 256 * 256 * 4;

function fakeTimers() {
  let now = 0, id = 0; const timers = new Map();
  return {
    setTimeout(fn, ms) { const t = { id: ++id, at: now + ms, fn, unref() {} }; timers.set(t.id, t); return t; },
    clearTimeout(t) { if (t) timers.delete(t.id); },
    advance(ms) {
      now += ms;
      for (;;) {
        const due = [...timers.values()].filter(t => t.at <= now).sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        timers.delete(due.id); due.fn();
      }
    },
    now: () => now,
  };
}
const fakeDate = timers => class extends Date { static now() { return 1700000000000 + timers.now(); } };

function loadRuntime({ mobile = true, caches, fetchImpl, bitmapImpl } = {}) {
  const timers = fakeTimers(), workers = [];
  let mainDecodes = 0, mainConcurrent = 0, mainMaxConcurrent = 0;
  class FakeWorker {
    constructor(url) { this.url = url; this.messages = []; this.terminated = false; workers.push(this); }
    postMessage(m) { if (FakeWorker.postThrows) { FakeWorker.postThrows = false; throw Error('clone failed'); } this.messages.push(m); }
    terminate() { this.terminated = true; }
    reply(id, byte = 7) { this.onmessage({ data: { id, pixels: new Uint8ClampedArray(PIXELS).fill(byte).buffer } }); }
    replyRaw(data) { this.onmessage({ data }); }
  }
  FakeWorker.postThrows = false;
  const window = {
    navigator: { userAgent: mobile ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' : 'Mozilla/5.0 (X11; Linux x86_64)', platform: '', maxTouchPoints: 0, hardwareConcurrency: 8, deviceMemory: 8 },
    screen: mobile ? { width: 390, height: 844 } : { width: 1920, height: 1080 },
    devicePixelRatio: mobile ? 2 : 1,
    location: { href: 'https://example.test/' },
    UniverseBuild: { versionedUrl: p => p },
  };
  const sandbox = {
    window, console, Worker: FakeWorker, OffscreenCanvas: class {},
    caches, fetch: fetchImpl, Blob, Response, URL, AbortController, DOMException,
    setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, Date: fakeDate(timers),
    performance: { now: () => timers.now() },
    createImageBitmap: bitmapImpl || (async () => {
      mainDecodes++; mainConcurrent++; mainMaxConcurrent = Math.max(mainMaxConcurrent, mainConcurrent);
      await Promise.resolve(); mainConcurrent--;
      return { close() {} };
    }),
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(PIXELS).fill(9) }) }) }) },
  };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-runtime.js'), sandbox);
  return { R: window.UniverseRuntime, workers, timers, FakeWorker,
    main: () => ({ mainDecodes, mainMaxConcurrent }) };
}
const blob = n => ({ n });

test('86 worker: FIFO dispatch, in-flight cap, order preserved', async () => {
  const { R, workers } = loadRuntime({ mobile: true });
  assert.equal(R.report().terrainWorker.maxInFlight, 2);
  assert.equal(R.report().terrainWorker.maxPending, 12);
  const order = [];
  const jobs = [1, 2, 3, 4, 5].map(n => R.decodePixels(blob(n)).then(p => { order.push(n); return p[0]; }));
  await flush();
  assert.equal(workers.length, 1);
  assert.deepEqual(workers[0].messages.map(m => m.blob.n), [1, 2], 'only in-flight cap dispatched');
  assert.equal(R.report().terrainWorker.queued, 3);
  workers[0].reply(workers[0].messages[0].id, 1);
  await flush();
  assert.deepEqual(workers[0].messages.map(m => m.blob.n), [1, 2, 3], 'FIFO: oldest queued dispatched next');
  const replied = new Set([workers[0].messages[0].id]);
  while (R.report().terrainWorker.pending > 0) {
    for (const m of workers[0].messages) if (!replied.has(m.id)) { replied.add(m.id); workers[0].reply(m.id, m.blob.n); }
    await flush();
  }
  assert.deepEqual(await Promise.all(jobs), [1, 2, 3, 4, 5]);
  assert.deepEqual(order, [1, 2, 3, 4, 5]);
  assert.equal(R.report().terrainWorker.pending, 0);
});

test('86 worker: pending cap sheds with TERRAIN_QUEUE_FULL, no main-thread burst', async () => {
  const { R, workers, main } = loadRuntime({ mobile: true });
  const jobs = Array.from({ length: 12 }, (_, i) => R.decodePixels(blob(i)));
  jobs.forEach(p => p.catch(() => {}));
  await flush();
  assert.equal(R.report().terrainWorker.pending, 12);
  await assert.rejects(R.decodePixels(blob(99)), e => e.code === 'TERRAIN_QUEUE_FULL');
  assert.equal(main().mainDecodes, 0, 'queue-full must not unbound onto the main thread');
  assert.equal(R.report().cache.workerQueueFull, 1);
  for (const m of [...workers[0].messages]) workers[0].reply(m.id);
  await flush();
  /* Drain the rest as they dispatch. */
  for (let i = 0; i < 12; i++) { for (const m of workers[0].messages.splice(0)) workers[0].reply(m.id); await flush(); }
  await Promise.all(jobs);
  assert.equal(R.report().terrainWorker.pending, 0);
});

test('86 worker: stale abort removes queued job, abandons in-flight honestly', async () => {
  const { R, workers } = loadRuntime({ mobile: true });
  const a = R.decodePixels(blob('a')), b = R.decodePixels(blob('b'));
  const ctl = new AbortController();
  const stale = R.decodePixels(blob('stale'), ctl.signal);
  await flush();
  assert.deepEqual(workers[0].messages.map(m => m.blob.n), ['a', 'b']);
  ctl.abort();
  await assert.rejects(stale, e => e.name === 'AbortError');
  assert.equal(R.report().terrainWorker.queued, 0);
  workers[0].reply(workers[0].messages[0].id); await flush();
  assert.equal(workers[0].messages.length, 2, 'aborted queued job never dispatched');
  /* In-flight abort: caller rejects promptly, slot held until reply. */
  const ctl2 = new AbortController();
  const c = R.decodePixels(blob('c'), ctl2.signal);
  await flush();
  assert.equal(workers[0].messages.length, 3);
  ctl2.abort();
  await assert.rejects(c, e => e.name === 'AbortError');
  assert.equal(R.report().terrainWorker.inFlight, 2, 'abandoned decode still occupies its slot');
  workers[0].reply(workers[0].messages[2].id, 3); await flush();
  assert.equal(R.report().terrainWorker.inFlight, 1, 'result discarded, slot freed on reply');
  workers[0].reply(workers[0].messages[1].id);
  await Promise.all([a, b]);
  assert.equal(R.report().cache.workerAbandoned, 2);
  assert.equal(R.report().terrainWorker.pending, 0);
});

test('86 worker: timeout starts at dispatch, queued job retries on fresh worker', async () => {
  const { R, workers, timers, main } = loadRuntime({ mobile: true });
  const j1 = R.decodePixels(blob(1)), j2 = R.decodePixels(blob(2)), j3 = R.decodePixels(blob(3));
  await flush();
  timers.advance(9000); /* j3 queued 9 s: enqueue-time timer would kill it at 10 s */
  workers[0].reply(workers[0].messages[0].id, 1); await flush();
  assert.deepEqual(workers[0].messages.map(m => m.blob.n), [1, 2, 3], 'j3 dispatched at 9 s');
  workers[0].reply(workers[0].messages[1].id, 2); await flush();
  timers.advance(9000); /* t=18 s; j3 deadline is dispatch+10 s = 19 s */
  workers[0].reply(workers[0].messages[2].id, 3);
  assert.equal((await j3)[0], 3, 'queued wait did not consume the decode deadline');
  assert.equal(main().mainDecodes, 0);
  await Promise.all([j1, j2]);

  /* Wedged worker: in-flight fall back serialised, queued survives. */
  const s = loadRuntime({ mobile: true });
  const a = s.R.decodePixels(blob('a')), b = s.R.decodePixels(blob('b')), c = s.R.decodePixels(blob('c'));
  await flush();
  s.timers.advance(10000);
  await flush();
  assert.equal(s.workers[0].terminated, true);
  assert.equal(s.workers.length, 2, 'queued job retried on a fresh worker, not rejected with the wedged ones');
  assert.deepEqual(s.workers[1].messages.map(m => m.blob.n), ['c']);
  s.workers[1].reply(s.workers[1].messages[0].id, 5);
  assert.equal((await c)[0], 5);
  assert.deepEqual([(await a)[0], (await b)[0]], [9, 9], 'in-flight jobs took the main-thread fallback');
  assert.equal(s.main().mainMaxConcurrent, 1, 'fallback decodes serialised, not a burst');
  assert.equal(s.R.report().cache.workerTimeouts, 1);
});

test('86 worker: two failures open cooldown, recovery after it', async () => {
  const { R, workers, timers, main } = loadRuntime({ mobile: true });
  const a = R.decodePixels(blob('a')); await flush();
  workers[0].onerror(); await flush();
  assert.equal((await a)[0], 9, 'first failure: main fallback');
  const b = R.decodePixels(blob('b')); await flush();
  assert.equal(workers.length, 2, 'one fresh-worker retry');
  workers[1].onerror(); await flush();
  assert.equal((await b)[0], 9);
  const c = R.decodePixels(blob('c')); await flush();
  assert.equal(workers.length, 2, 'cooldown: no respawn storm');
  assert.equal((await c)[0], 9, 'cooldown jobs take serialised fallback');
  timers.advance(30001);
  const d = R.decodePixels(blob('d')); await flush();
  assert.equal(workers.length, 3, 'worker retried after cooldown');
  workers[2].reply(workers[2].messages[0].id, 4);
  assert.equal((await d)[0], 4);
  assert.ok(main().mainDecodes >= 3);
});

test('86 worker: bad pixels and postMessage failure reject only that job', async () => {
  const { R, workers, FakeWorker } = loadRuntime({ mobile: true });
  const a = R.decodePixels(blob('a')); await flush();
  workers[0].replyRaw({ id: workers[0].messages[0].id, pixels: new ArrayBuffer(16) });
  assert.equal((await a)[0], 9, 'short pixel buffer falls back, never resolves as NaN terrain');
  assert.equal(R.report().terrainWorker.pending, 0);
  FakeWorker.postThrows = true;
  const b = R.decodePixels(blob('b')); await flush();
  assert.equal((await b)[0], 9, 'clone failure falls back');
  assert.equal(R.report().terrainWorker.pending, 0, 'no pending leak from postMessage throw');
  const c = R.decodePixels(blob('c')); await flush();
  workers[0].reply(workers[0].messages.at(-1).id, 6);
  assert.equal((await c)[0], 6, 'worker still usable afterwards');
});

/* --- terrain cache-write FIFO --- */
const TILE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/2/1/1.png';
function cacheResponse(chunks, { contentLength = null } = {}) {
  let cancelled = false;
  const body = { getReader: () => { let i = 0; return {
    read: async () => i < chunks.length ? { done: false, value: chunks[i++] } : { done: true },
    cancel: async () => { cancelled = true; } }; } };
  const resp = { ok: true, headers: { get: k => k === 'content-length' ? contentLength : 'image/png' },
    body, clone() { return resp; }, blob: async () => new Blob(chunks) };
  return { resp, cancelled: () => cancelled };
}
function fakeCache({ keys = [], putImpl, matchImpl, openImpl } = {}) {
  const puts = [], deleted = [];
  const cache = {
    match: matchImpl || (async () => null),
    keys: async () => keys.map(url => ({ url })),
    delete: async k => { deleted.push(k.url || k); return true; },
    put: putImpl || (async k => { puts.push(k); }),
  };
  return { caches: { open: openImpl || (async () => cache) }, cache, puts, deleted };
}

test('86 cache: duplicate key writes dedupe, pending frees', async () => {
  let releasePut; const gate = new Promise(r => { releasePut = r; });
  const { caches, puts } = fakeCache({ putImpl: async k => { puts.push(k); await gate; } });
  const { resp } = cacheResponse([new Uint8Array([1, 2, 3])]);
  const { R } = loadRuntime({ caches, fetchImpl: async () => resp });
  await Promise.all([R.terrainFetch(TILE), R.terrainFetch(TILE)]);
  await flush();
  assert.equal(puts.length, 1, 'one write for two concurrent fetches of one tile');
  assert.equal(R.report().cache.pendingCacheWrites, 1);
  assert.equal(R.report().cache.pendingWriteKeys, 1);
  releasePut(); await flush();
  assert.equal(R.report().cache.pendingCacheWrites, 0);
  assert.equal(R.report().cache.pendingWriteKeys, 0);
});

test('86 cache: oversize streamed copy cancelled at cap, never put', async () => {
  const { caches, puts } = fakeCache();
  const mib = new Uint8Array(1024 * 1024);
  const { resp, cancelled } = cacheResponse([mib, mib, mib]); /* no content-length */
  const { R } = loadRuntime({ caches, fetchImpl: async () => resp });
  const out = await R.terrainFetch(TILE);
  assert.equal(out, resp, 'caller response untouched');
  await flush();
  assert.equal(cancelled(), true, 'copy stream cancelled past the 2 MiB cap');
  assert.equal(puts.length, 0);
  assert.equal(R.report().cache.pendingCacheWrites, 0);
});

test('86 cache: write deadline frees the FIFO for the next write', async () => {
  const puts = [];
  const { caches } = fakeCache({ putImpl: async k => { puts.push(k); if (puts.length === 1) await new Promise(() => {}); } });
  const { resp } = cacheResponse([new Uint8Array([1])]);
  const { R, timers } = loadRuntime({ caches, fetchImpl: async () => resp });
  await R.terrainFetch(TILE);
  await R.terrainFetch(TILE.replace('/1.png', '/2.png'));
  await flush();
  assert.equal(puts.length, 1, 'second write queued FIFO behind the first');
  timers.advance(15000); await flush();
  assert.equal(puts.length, 2, 'stalled write deadline let the next write proceed');
  assert.equal(R.report().cache.cacheWriteTimeouts, 1);
  await flush();
  assert.equal(R.report().cache.pendingCacheWrites, 0);
});

test('86 cache: open deadline falls through to network; abort is prompt', async () => {
  const { resp } = cacheResponse([new Uint8Array([1])]);
  let fetches = 0;
  const { caches } = fakeCache({ openImpl: () => new Promise(() => {}) });
  const { R, timers } = loadRuntime({ caches, fetchImpl: async () => { fetches++; return resp; } });
  const pending = R.terrainFetch(TILE);
  await flush(); assert.equal(fetches, 0, 'waiting on cache open');
  timers.advance(5000);
  assert.equal(await pending, resp, 'same real tile from network after cache deadline');
  assert.equal(fetches, 1);

  const ctl = new AbortController();
  const aborted = R.terrainFetch(TILE, { signal: ctl.signal });
  await flush(); ctl.abort();
  await assert.rejects(aborted, e => e.name === 'AbortError');
});

test('86 cache: FIFO eviction only as needed, resident key evicts nobody', async () => {
  const existing = Array.from({ length: 48 }, (_, i) => 'https://example.test/old/' + i + '.png');
  const { caches, deleted, puts } = fakeCache({ keys: existing });
  const { resp } = cacheResponse([new Uint8Array([1])]);
  const { R } = loadRuntime({ mobile: true, caches, fetchImpl: async () => resp });
  await R.terrainFetch(TILE); await flush();
  assert.deepEqual(deleted, [existing[0]], 'oldest entry evicted, exactly one');
  assert.equal(puts.length, 1);

  const resident = [...existing.slice(1), TILE];
  const s2 = fakeCache({ keys: resident });
  const r2 = loadRuntime({ mobile: true, caches: s2.caches, fetchImpl: async () => resp });
  await r2.R.terrainFetch(TILE); await flush();
  assert.equal(s2.deleted.length, 0, 're-writing a resident key at cap evicts nobody');
  assert.equal(s2.puts.length, 1);
});

/* --- worker script --- */
test('86 worker script: malformed message replies, canvas reused, bitmaps closed', async () => {
  const posted = []; let canvases = 0, closed = 0;
  const self = { postMessage: (m, t) => posted.push({ m, t }) };
  const sandbox = { self, console,
    createImageBitmap: async b => { if (!b) throw Error('bad blob'); return { close() { closed++; } }; },
    OffscreenCanvas: class { constructor() { canvases++; } getContext() { return { drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(PIXELS) }) }; } } };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-terrain-worker.js'), sandbox);
  await self.onmessage({ data: { id: 1 } }); /* no blob: error reply, no throw */
  await self.onmessage({ data: null }); /* ignored, no throw */
  await self.onmessage({ data: { id: 2, blob: {} } });
  await self.onmessage({ data: { id: 3, blob: {} } });
  assert.equal(posted[0].m.error, 'Terrain worker bad request');
  assert.equal(posted[1].m.pixels.byteLength, PIXELS);
  assert.equal(posted[2].m.pixels.byteLength, PIXELS);
  assert.equal(canvases, 1, 'canvas reused across decodes');
  assert.equal(closed, 2);
});

/* --- terrain DEM deadlines / retry --- */
function loadTerrain(fetchImpl, timers) {
  const window = {};
  const sandbox = { window, console, fetch: fetchImpl, AbortController, DOMException,
    setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, Date: fakeDate(timers),
    screen: { width: 1000, height: 1000 }, location: { search: '' }, URLSearchParams };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-terrain.js'), sandbox);
  return window.UniverseTerrain;
}
const site = () => ({ n: 2, span: 680, latitude: 1, longitude: 2, heights: [0, 10, 20, 30] });
const okJson = v => ({ ok: true, json: async () => structuredClone(v) });

test('86 terrain: hung global DEM times out and retry succeeds', async () => {
  const timers = fakeTimers(); let calls = 0;
  const T = loadTerrain((url, init) => {
    calls++;
    if (calls === 1) return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(Error('Aborted'), { name: 'AbortError' }))));
    return Promise.resolve(okJson({ width: 2, height: 2, heights: [0, 1, 2, 3] }));
  }, timers);
  const pending = T.loadGlobal('moon');
  const rejection = assert.rejects(pending, e => e.name === 'AbortError');
  await flush(); timers.advance(60000);
  await rejection;
  const dem = await T.loadGlobal('moon');
  assert.deepEqual([...dem.heights], [0, 1, 2, 3], 'retry after timeout loads the same surveyed grid');
  assert.equal(calls, 2);
});

test('86 terrain: lunar detail failure retries after cooldown and attaches', async () => {
  const timers = fakeTimers(); let detailCalls = 0;
  const detail = { id: 'moon', latitude: 1, longitude: 2, span: 680, n: 341,
    nativeSpacingM: 2, nativeMPerPixel: 0.5, albedoSpanM: 680,
    albedo: 'moon-apollo11-orthophoto-50cm.jpg', sourceUrl: 'x', albedoSourceUrl: 'y',
    heights: new Array(341 * 341).fill(7) };
  const T = loadTerrain(async url => {
    if (String(url).includes('moon-site-hd')) { detailCalls++; if (detailCalls === 1) throw Error('down'); return okJson(detail); }
    return okJson(site());
  }, timers);
  const dem = await T.load('moon');
  assert.ok(dem && !dem.detailSurvey, 'parent DEM served without detail on first failure');
  await T.load('moon'); await flush();
  assert.equal(detailCalls, 1, 'cooldown: no retry storm on cache hits');
  timers.advance(61000);
  await T.load('moon'); await flush();
  assert.equal(detailCalls, 2, 'detail retried after cooldown');
  assert.ok(dem.detailSurvey && dem.detailSurvey.n === 341, 'survey attached to the shared DEM');
});

test('86 terrain: site imagery failure is not cached forever', async () => {
  const timers = fakeTimers(); let calls = 0;
  const T = loadTerrain(async () => {
    calls++;
    if (calls === 1) throw Error('down');
    return okJson({ span: 680, mobile: 'm.jpg', full: 'f.jpg', source: 'survey' });
  }, timers);
  const group = { userData: {} };
  const THREE = { TextureLoader: class { load(path, ok) { ok({ image: { width: 1024 }, colorSpace: null, anisotropy: 1 }); } }, SRGBColorSpace: 'srgb' };
  assert.equal(await T.siteImagery(THREE, group), null);
  const state = await T.siteImagery(THREE, group);
  assert.ok(state && state.span === 680, 'second apply retries and lands the HD imagery');
  assert.equal(calls, 2);
});

/* --- regional tiles --- */
test('86 regional: hung tile times out, slot frees, retry after cooldown lands', async () => {
  const timers = fakeTimers();
  const tileset = JSON.parse(read('assets/terrain-tiles/earth-lc39a/tileset.json'));
  const requested = []; let hang = true;
  const group = { userData: { groundMesh: { visible: true } }, add() {} };
  const window = {
    UniverseTerrain: { siteImagery: async () => null, prepare() {}, setMap() {} },
    LunxAssets: { load: async blob => ({ scene: { name: blob, visible: true, updateMatrixWorld() {}, traverse(cb) { cb(this); } } }) },
    UniverseRuntime: { quality: () => ({ tileConcurrency: 4 }),
      terrainFetch: (url, init) => { requested.push(url);
        if (hang) return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(Error('Aborted'), { name: 'AbortError' }))));
        return Promise.resolve({ ok: true, blob: async () => url }); } },
  };
  const sandbox = { window, console, UniverseTerrain: window.UniverseTerrain,
    LunxAssets: window.LunxAssets, UniverseRuntime: window.UniverseRuntime,
    fetch: async () => okJson(tileset), AbortController, AbortSignal,
    setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, Date: fakeDate(timers) };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-regional-tiles.js'), sandbox);
  const THREE = { Group: class { constructor() { this.position = { y: 0 }; this.children = []; } add(o) { this.children.push(o); } } };
  await window.UniverseRegionalTiles.attach(THREE, { id: 'earth', realDem: { offset: 0 } }, group);
  await flush();
  const state = group.userData.regionalTiles;
  assert.equal(state.loading, 1);
  timers.advance(15000); await flush();
  assert.equal(state.loading, 0, 'deadline freed the concurrency slot');
  assert.equal(state.root.failed, true);
  state.update({ position: { x: 0, y: 5000, z: 0 } }); await flush();
  assert.equal(requested.length, 1, 'cooldown: no immediate retry storm');
  hang = false; timers.advance(61000);
  state.update({ position: { x: 0, y: 5000, z: 0 } }); await flush();
  assert.equal(requested.length, 2, 'retried after cooldown');
  assert.ok(state.root.object, 'root tile landed on retry');
  assert.equal(state.loading, 0);
});

/* --- earth tiles core --- */
test('86 earth-tiles: patch grid validated, decode carries abort signal', async () => {
  const T = (await import('../universe-earth-tiles.js')).default;
  await assert.rejects(T.localPatch(28.6, -80.6, 680, 100000), /Invalid terrain patch grid/);
  await assert.rejects(T.localPatch(NaN, -80.6, 680, 65), /Invalid terrain patch grid/);
  await assert.rejects(T.localImagery(28.6, -80.6, -5, 128), /Invalid terrain patch grid/);
  let decodeSignal = null;
  globalThis.UniverseRuntime = {
    terrainFetch: async () => ({ ok: true, blob: async () => ({}) }),
    decodePixels: async (blob, signal) => { decodeSignal = signal;
      const px = new Uint8ClampedArray(PIXELS); for (let i = 0; i < px.length; i += 4) px[i] = 128; return px; },
  };
  try {
    const patch = await T.localPatch(28.6084, -80.6043, 680, 2);
    assert.equal(patch.heights.length, 4);
    assert.ok(decodeSignal && typeof decodeSignal.aborted === 'boolean', 'abort signal forwarded to bounded decode');
  } finally { delete globalThis.UniverseRuntime; }
});

test('86 source pins: flight decode abort + dispose accounting, FIFO build queue', () => {
  const flight = read('universe-earth-tiles-flight.js');
  assert.ok(flight.includes('decodePixels(await r.blob(),signal)'), 'DEM decode cancellable');
  assert.ok(flight.includes('stats.loading=Math.max(0,stats.loading-1)'), 'dispose cannot drive loading negative');
  assert.ok(flight.includes('buildQueue.shift()'), 'build queue remains FIFO');
  const runtime = read('universe-runtime.js');
  assert.ok(runtime.includes('maxWorkerPending=mobile?12:24'));
  assert.ok(runtime.includes("e.code='TERRAIN_QUEUE_FULL'"));
});
