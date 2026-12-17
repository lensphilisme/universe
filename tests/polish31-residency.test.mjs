/* Polish31 asset/residency waste audit pins: flat ephemeris storage
 * (identical doubles), shared global DEM + Float32 heights, mode-gated
 * observatory catalogues, shared relief topology, honest census
 * attribute dedupe, one hires-manifest fetch, cold-byte budget. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');

function loadEphemeris(routes) {
  const calls = [];
  const window = {};
  const sandbox = { window, console, setTimeout, MessageChannel,
    fetch: async path => { calls.push(String(path));
      const r = routes[String(path)];
      return r === undefined ? { ok: false, json: async () => ({}) }
        : { ok: true, json: async () => r }; } };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-ephemeris.js'), sandbox);
  return { E: window.UniverseEphemeris, calls };
}
const ROWS = [[2440587.5, 100, 200, 300, 1, 2, 3], [2440588.5, 86500, 173000, 259500, 1, 2, 3]];

test('ephemeris rows flatten to identical doubles; bad rows rejected', async () => {
  const { E } = loadEphemeris({
    'assets/data/spice/manifest.json': { bodies: { 'spice-earth': { file: 'spice-earth.json' } } },
    'assets/data/spice/spice-earth.json': { rows: ROWS },
    'assets/data/ephemeris/manifest.json': { io: { file: 'io.json' }, bad: { file: 'bad.json' } },
    'assets/data/ephemeris/io.json': { rows: ROWS },
    'assets/data/ephemeris/bad.json': { rows: [[1, 2, 3], [4, 5, 6]] },
    'assets/data/ephemeris/voyager-manifest.json': {},
  });
  assert.equal(E.flattenRows([[1,2,3]]), null);
  assert.equal(E.flattenRows([[0,0,0,0,0,0,NaN],[1,0,0,0,0,0,0]]), null);
  const flat = E.flattenRows(ROWS);
  assert.ok(ArrayBuffer.isView(flat) && flat.BYTES_PER_ELEMENT === 8);
  assert.deepEqual([...flat], ROWS.flat(), 'bit-identical doubles, flat layout');
  await E.start();
  assert.equal(E.report().legacyBodies, 1, 'malformed legacy body skipped, good one kept');
  assert.equal(E.residentBytes(), 2 * 2 * 7 * 8, 'two bodies x two rows x 7 doubles');
  const st = E.getState('io', 0);
  assert.ok(st && st.p.every(Number.isFinite) && st.v.every(Number.isFinite),
    'interpolation reads the flat layout');
});

test('global DEM: one shared fetch, Float32 heights, retry after failure', async () => {
  const window = {};
  let calls = 0, fail = true;
  const sandbox = { window, console,
    fetch: async () => { calls++;
      if (fail) return { ok: false, status: 500, json: async () => ({}) };
      return { ok: true, json: async () => ({ width: 2, height: 2, heights: [0, 100, -50, 21134] }) }; } };
  vm.createContext(sandbox);
  vm.runInContext(read('universe-terrain.js'), sandbox);
  const T = window.UniverseTerrain;
  await assert.rejects(T.loadGlobal('mars'));
  fail = false;
  const [a, b] = await Promise.all([T.loadGlobal('mars'), T.loadGlobal('mars')]);
  assert.equal(a, b, 'same shared object');
  assert.equal(calls, 2, 'one failed fetch + one shared retry, not per caller');
  assert.ok(ArrayBuffer.isView(a.heights) && a.heights.BYTES_PER_ELEMENT === 4);
  assert.deepEqual([...a.heights], [0, 100, -50, 21134], 'integer metres exact in Float32');
  assert.equal(await T.loadGlobal('venus'), null, 'no global DEM on file, no fetch');
  assert.equal(calls, 2);
});

test('dragon return accepts packed Float32 DEM heights', () => {
  const src = read('universe-dragon-return.js');
  assert.match(src, /ArrayBuffer\.isView\(dem\.heights\)/);
});

test('mode residency: observatory catalogues gated, Phobos behind entry', () => {
  assert.match(app, /observatoryBootLoad\(function\(\)\{return fetch\('assets\/shape\/asteroids\.json'\)/);
  assert.match(app, /observatoryBootLoad\(function\(\)\{return fetch\('assets\/data\/deepsky\.json'\)/);
  assert.match(app, /entryBootLoad\(function\(\)\{return fetch\('assets\/shape\/phobos\.json'\)/);
  assert.match(app, /bootLoad\(function\(\)\{return fetch\('assets\/data\/stars\.json'\)/,
    'star sky stays eager: both modes draw it');
  const choose = app.match(/function choose\(kind\)\{([\s\S]*?)\n \}/)[1];
  assert.match(choose, /__releaseBootQueues\?\.\(kind\)/, 'choice releases the queues');
  assert.match(app, /if\(kind==='observation'\|\|kind==='qa'\)\{observatoryBootReleased=true/,
    'Simulation never releases observatory catalogues');
  const saved = statSync(new URL('../assets/shape/asteroids.json', import.meta.url)).size
    + statSync(new URL('../assets/data/deepsky.json', import.meta.url)).size;
  assert.ok(saved > 400000, `Simulation cold bytes saved by the gate: ${saved}`);
});

test('earth-global fetched once (terrain module), callers share it', () => {
  const terrain = read('universe-terrain.js');
  assert.match(terrain, /loadGlobal/);
  assert.doesNotMatch(app, /fetch\('assets\/terrain\/earth-global\.json'\)/,
    'app.js no longer fetches its own earth-global copy');
  assert.match(app, /UniverseTerrain\.loadGlobal\(id\)/);
  assert.match(read('universe-continuous-earth.js'), /\.loadGlobal\('earth'\)/);
});

test('relief topology shared; census counts shared arrays once', () => {
  assert.match(app, /__reliefTopology=\{seg:_rseg,uv:g\.attributes\.uv,index:g\.index\}/);
  assert.match(app, /g\.setAttribute\('uv',window\.__reliefTopology\.uv\);g\.setIndex\(window\.__reliefTopology\.index\)/);
  assert.match(app, /duplicateGeometryMiBEstimate/);
  assert.match(app, /seenAttrArrays\.has\(a\.array\)/);
  assert.match(app, /imgKey=\(_img&&_img\.src\)/, 'same-file texture duplicates counted by URL');
  const uvBytes = 721 * 361 * 2 * 4, indexBytes = 720 * 360 * 6 * 4;
  assert.ok((uvBytes + indexBytes) / 1048576 > 7.9,
    'shared topology is worth >7.9 MiB per extra relief body');
});

test('one hires-manifest fetch per session in app.js', () => {
  assert.equal((app.match(/hires\/manifest\.json/g) || []).length, 1);
  assert.match(app, /function loadHiresManifest\(\)/);
});

test('cold entry budget: unique shell bytes stay under 4.51 MiB', () => {
  const html = read('index.html');
  const refs = [...new Set([...html.matchAll(/(?:src|href)="([^"?#]+)(?:\?[^"]*)?"/g)]
    .map(m => m[1]).filter(r => !r.startsWith('http') && !r.startsWith('data:')))];
  const bytes = refs.reduce((n, r) => n + statSync(new URL('../' + r, import.meta.url)).size, 0)
    + statSync(new URL('../index.html', import.meta.url)).size;
  assert.ok(bytes < 4.51 * 1048576, /* deep-local batches100-114: +0.01 MiB ranked crash/flame/Heavy fixes */ `entry shell ${bytes} B`); /* polish36: +0.02 MiB entry watchdog; polish38: +0.01 MiB real RA/Dec catalogue data etc; polish39: +0.01 MiB camera view-persistence state machine (handoff mapping, per-kind drag state, destination eye cycle — polish39.md); polish40: +0.02 MiB UI/touch/accessibility audit fixes (44px floor, modal inert, focus/aria wiring — polish40.md); takeover-5: +0.02 MiB HUD panels, departure-latch/clock, entry auto-arm/debris, SECO visibility; guard still catches silent growth; takeover-8: +0.02 MiB flight-route fixes (camera/SECO, duplicate release, exit sequencing, departure progress, entry appearance, terminal clock, interactive chutes, destination chooser) */
});
