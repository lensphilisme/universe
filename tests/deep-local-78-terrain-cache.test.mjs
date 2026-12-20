/* deep-local-78 terrain cache TTL: site/global DEM caches and the
 * surface-group cache expire idle entries (Earth pinned, pending
 * and active/terrain-pending never evicted), expiry re-fetches the
 * same surveyed data, and eviction drops the cfg DEM pin so heights
 * are actually released. No quality cut, no substitute terrain. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const T0 = 1_000_000_000_000;

function loadTerrain(routes) {
  const calls = [];
  const window = {};
  const sandbox = { window, console,
    fetch: async path => { calls.push(String(path));
      const r = routes[String(path)];
      if (r === undefined) return { ok: false, status: 404, json: async () => ({}) };
      const v = typeof r === 'function' ? r() : r;
      return { ok: true, json: async () => structuredClone(v) }; } };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-terrain.js'), sandbox);
  return { T: window.UniverseTerrain, calls };
}
const site = (extra = {}) => ({ n: 2, span: 680, latitude: 1, longitude: 2,
  heights: [0, 10, 20, 30], source: 'survey', ...extra });
const globalDem = () => ({ width: 2, height: 2, heights: [0, 100, -50, 21134] });

test('site DEM: hit touches, idle past TTL expires, reload re-fetches same survey', async () => {
  const { T, calls } = loadTerrain({ 'assets/terrain/mars.json': site() });
  const ttl = T.TERRAIN_CACHE_TTL_MS;
  assert.ok(ttl > 0);
  const a = await T.load('mars', null, null, T0);
  assert.deepEqual([...a.heights], [0, 10, 20, 30]);
  const b = await T.load('mars', null, null, T0 + ttl - 1);
  assert.equal(b, a, 'fresh hit serves the shared object');
  assert.equal(calls.length, 1, 'hit does not re-fetch');
  /* Idle measured from the touch, not the first load. */
  assert.equal(T.pruneTerrainCache(T0 + 2 * ttl - 2).site.length, 0, 'not yet idle a full TTL');
  const pruned = T.pruneTerrainCache(T0 + 2 * ttl);
  assert.equal(pruned.site.join(), 'mars');
  assert.equal(pruned.bytesReleased, 16, '4 Float32 heights released');
  const c = await T.load('mars', null, null, T0 + 2 * ttl + 1);
  assert.notEqual(c, a, 'expired entry re-fetched');
  assert.deepEqual([...c.heights], [0, 10, 20, 30], 'same surveyed heights, no substitute');
  assert.equal(calls.length, 2);
  const stats = T.terrainCacheStats();
  assert.equal(stats.site.evicted, 1);
  assert.equal(stats.site.bytesReleased, 16);
  assert.equal(stats.site.ids.join(), 'mars');
});

test('expired entry is not served stale on access', async () => {
  const { T, calls } = loadTerrain({ 'assets/terrain/venus.json': site() });
  const ttl = T.TERRAIN_CACHE_TTL_MS;
  await T.load('venus', null, null, T0);
  await T.load('venus', null, null, T0 + ttl + 1);
  assert.equal(calls.length, 2, 'access past TTL re-fetches instead of serving stale');
});

test('Earth site/region/global DEMs are pinned (launch residency)', async () => {
  const { T, calls } = loadTerrain({
    'assets/terrain/earth.json': site(),
    'assets/terrain/earth-region.json': site(),
    'assets/terrain/earth-global.json': globalDem(),
    'assets/terrain/moon-global.json': globalDem(),
  });
  const ttl = T.TERRAIN_CACHE_TTL_MS;
  await T.load('earth', null, null, T0);
  await T.load('earth-region', null, null, T0);
  await T.loadGlobal('earth', T0);
  await T.loadGlobal('moon', T0);
  const pruned = T.pruneTerrainCache(T0 + 10 * ttl);
  assert.equal(pruned.site.length, 0, 'earth site+region pinned');
  assert.equal(pruned.global.join(), 'moon', 'only the idle non-Earth global expires');
  await T.load('earth', null, null, T0 + 10 * ttl);
  await T.loadGlobal('earth', T0 + 10 * ttl);
  assert.equal(calls.length, 4, 'pinned entries never re-fetch');
});

test('pending fetch is never evicted, however old', async () => {
  let resolveFetch;
  const window = {};
  const sandbox = { window, console,
    fetch: () => new Promise(res => { resolveFetch = () =>
      res({ ok: true, json: async () => site() }); }) };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-terrain.js'), sandbox);
  const T = window.UniverseTerrain;
  const pending = T.load('titan', null, null, T0);
  assert.equal(T.pruneTerrainCache(T0 + 100 * T.TERRAIN_CACHE_TTL_MS).site.length, 0,
    'unsettled entry survives expiry sweep');
  resolveFetch();
  const dem = await pending;
  assert.deepEqual([...dem.heights], [0, 10, 20, 30], 'waiter still receives the DEM');
});

test('failed loads are not cached (site null, global rejects), retry works', async () => {
  let fail = true;
  const { T, calls } = loadTerrain({
    'assets/terrain/mars.json': () => { if (fail) throw new Error('down'); return site(); },
  });
  /* Route function throwing inside fetch fake -> rejected fetch. */
  assert.equal(await T.load('mars', null, null, T0), null);
  fail = false;
  const dem = await T.load('mars', null, null, T0 + 1);
  assert.ok(dem && dem.heights.length === 4, 'retry after failure loads');
  assert.equal(calls.length, 2);
});

test('moon expiry also releases the lunar detail survey promise', async () => {
  const detail = { id: 'moon', latitude: 1, longitude: 2, span: 680, n: 341,
    nativeSpacingM: 2, nativeMPerPixel: 0.5, albedoSpanM: 680,
    albedo: 'moon-apollo11-orthophoto-50cm.jpg',
    sourceUrl: 'x', albedoSourceUrl: 'y',
    heights: new Array(341 * 341).fill(7) };
  const { T, calls } = loadTerrain({
    'assets/terrain/moon.json': site(),
    'assets/terrain/moon-site-hd.json': detail,
  });
  const ttl = T.TERRAIN_CACHE_TTL_MS;
  const a = await T.load('moon', null, null, T0);
  assert.ok(a.detailSurvey, 'detail survey attached');
  assert.equal(calls.filter(c => c.includes('moon-site-hd')).length, 1);
  T.pruneTerrainCache(T0 + ttl + 1);
  const b = await T.load('moon', null, null, T0 + ttl + 2);
  assert.ok(b.detailSurvey, 'detail survey re-attached after expiry');
  assert.equal(calls.filter(c => c.includes('moon-site-hd')).length, 2,
    'detail survey re-fetched, not pinned for the session');
});

/* --- surface-group idle TTL (shipped prune block from app.js) --- */
const app = read('app.js');
const blockStart = app.indexOf('/* Surface-group cache cap');
const blockEnd = app.indexOf('function activateSurface(cfg){');
assert.ok(blockStart > 0 && blockEnd > blockStart, 'surf prune block found');
/* deep-local-98: extracted block calls bounded *98 helpers; include segment. */
const helper98 = app.slice(app.indexOf('/* deep-local-98: bounded mutation'), app.indexOf('/* deep-local-89 tranche C'));
const block = helper98 + app.slice(blockStart, blockEnd);

function surfHarness() {
  const disposed = [];
  const tex = name => ({ name, dispose: () => disposed.push('tex:' + name) });
  const sandbox = { console, surfCache: {}, dotTex: tex('dotTex'),
    skyMap: tex('skyMap'), skyInstances: new Set() };
  sandbox.addGroup = (id, opts = {}) => {
    const cfg = { id, realDem: { heights: new Float32Array(4) }, regionDem: null };
    const ground = { userData: {}, parent: null, children: [],
      geometry: { dispose: () => disposed.push('geo:' + id) },
      material: { map: tex(id), dispose: () => disposed.push('mat:' + id) } };
    const grp = { userData: { terrainPending: !!opts.pending, surfaceConfig: cfg },
      children: [ground], removed: false,
      removeFromParent() { this.removed = true; },
      traverse(fn) { fn(this); for (const c of this.children) { c.parent = this; fn(c); } } };
    ground.parent = grp;
    sandbox.surfCache[id] = grp;
    return { grp, cfg };
  };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-state.js'), sandbox);
  sandbox.S = sandbox.UniverseState.create();
  vm.runInContext(block, sandbox);
  return { sandbox, disposed };
}

test('surf group idle past TTL expires under cap; cfg DEM pin dropped', () => {
  const { sandbox, disposed } = surfHarness();
  const moon = sandbox.addGroup('moon');
  sandbox.addGroup('earth');
  sandbox.surfCacheOrder = ['earth', 'moon'];
  sandbox.surfCacheAccess = { earth: T0, moon: T0 };
  const ttl = sandbox.SURF_CACHE_TTL_MS;
  assert.equal(sandbox.pruneSurfCache(null, T0 + ttl - 1), 0, 'fresh group kept');
  assert.equal(sandbox.pruneSurfCache(null, T0 + ttl + 1), 1, 'idle group expires under cap');
  assert.ok(!sandbox.surfCache.moon && sandbox.surfCache.earth, 'Earth exempt');
  assert.equal(moon.cfg.realDem, null, 'DEM pin dropped so heights release');
  assert.ok(disposed.includes('geo:moon'), 'group resources disposed');
  assert.ok(!('moon' in sandbox.surfCacheAccess), 'access record removed');
});

test('active surface never expires; idle clock starts at exit', () => {
  const { sandbox } = surfHarness();
  sandbox.addGroup('moon');
  sandbox.surfCacheOrder = ['moon'];
  sandbox.surfCacheAccess = { moon: T0 };
  sandbox.S.view.currentSurf = { id: 'moon' };
  sandbox.S.view.surfaceActive = true;
  const ttl = sandbox.SURF_CACHE_TTL_MS;
  assert.equal(sandbox.pruneSurfCache(null, T0 + 10 * ttl), 0, 'standing on it: kept');
  sandbox.S.view.surfaceActive = false;
  assert.equal(sandbox.pruneSurfCache(null, T0 + 10 * ttl + ttl - 1), 0,
    'access renewed while active, so not yet idle a full TTL after exit');
  assert.equal(sandbox.pruneSurfCache(null, T0 + 11 * ttl + 1), 1,
    'stale currentSurf group expires after a full idle TTL');
});

test('terrain-pending and unrecorded groups are not TTL-expired', () => {
  const { sandbox } = surfHarness();
  sandbox.addGroup('moon', { pending: true });
  sandbox.addGroup('mars');
  sandbox.surfCacheOrder = ['moon', 'mars'];
  sandbox.surfCacheAccess = { moon: T0 }; /* mars: no record */
  assert.equal(sandbox.pruneSurfCache(null, T0 + 100 * sandbox.SURF_CACHE_TTL_MS), 0);
  assert.ok(sandbox.surfCache.moon && sandbox.surfCache.mars);
});

test('sweep throttles and skips pad/ascent, runs after handoff', () => {
  const { sandbox } = surfHarness();
  sandbox.addGroup('moon');
  sandbox.surfCacheOrder = ['moon'];
  sandbox.surfCacheAccess = { moon: T0 };
  const ttl = sandbox.SURF_CACHE_TTL_MS;
  sandbox.S.flight.launchActive = true; /* no launchState: pad/ascent */
  assert.equal(sandbox.terrainCacheSweep(T0 + ttl + 1), 0, 'no sweep during ascent');
  assert.ok(sandbox.surfCache.moon);
  sandbox.launchState = { handedOff: true };
  assert.equal(sandbox.terrainCacheSweep(T0 + ttl + 1), 1, 'cruise sweep expires idle group');
  sandbox.addGroup('mars');
  sandbox.surfCacheAccess.mars = T0;
  assert.equal(sandbox.terrainCacheSweep(T0 + ttl + 2), 0, '30 s throttle');
  assert.ok(sandbox.surfCache.mars, 'throttled sweep does not evict');
});

test('app wiring: no duplicate global DEM cache, access recorded, sweep hooked', () => {
  assert.ok(!app.includes('globalDemCache'), 'app-level DEM promise cache removed');
  assert.match(app, /UniverseTerrain\.loadGlobal\(id\)/);
  assert.match(app, /surfCacheAccess\[cfg\.id\]=Date\.now\(\)/, 'activation records access');
  assert.match(app, /uiTick>0\.25\)\{uiTick=0;terrainCacheSweep\(\)/, 'periodic sweep in animate');
  assert.match(app, /terrainCache:window\.UniverseTerrain\?\.terrainCacheStats/, 'residency reported');
});
