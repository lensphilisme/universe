/* Polish24 — frame-loop waste audit.
   Exact-equivalence pins for the waste removed: ephemeris exact-epoch
   memo + full-row arc cache, position-only get(), moon id map,
   numDiamKm cache, ttSec pass-down, destination report()->mobile,
   atmosphere-shell walk gate, rawHeight single sample, dirYP temp.
   Every value below must be bit-identical to the pre-polish24 code
   for the same inputs; the microbenchmark sinks in polish24.md are
   the before/after proof at bundle scale. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const app = readFileSync(new URL('app.js', root), 'utf8');
const ephSrc = readFileSync(new URL('universe-ephemeris.js', root), 'utf8');
const terrainSrc = readFileSync(new URL('universe-terrain.js', root), 'utf8');

function extract(src, name) {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' defined');
  let d = 0; const j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); }
  }
  throw Error(name + ' brace');
}
function extractVar(src, name) {
  const i = src.indexOf('var ' + name + '=');
  assert.ok(i >= 0, name + ' defined');
  let d = 0;
  for (let k = i; k < src.length; k++) {
    const c = src[k];
    if ('{[('.includes(c)) d++;
    else if ('}])'.includes(c)) d--;
    else if (c === ';' && d === 0) return src.slice(i, k + 1);
  }
  throw Error(name);
}

/* --- ephemeris module against the real bundled caches --- */
async function loadEphemeris() {
  const ctx = { console, performance, Date, Math, Number, String, Array, Object, JSON, setTimeout, clearTimeout, MessageChannel };
  ctx.window = ctx;
  ctx.fetch = async url => {
    try {
      const t = readFileSync(new URL(url, root), 'utf8');
      return { ok: true, json: async () => JSON.parse(t), text: async () => t };
    } catch (e) { return { ok: false, status: 404, json: async () => { throw e; } }; }
  };
  vm.createContext(ctx);
  vm.runInContext(ephSrc, ctx);
  await ctx.UniverseEphemeris.start();
  return ctx.UniverseEphemeris;
}
const MS = Date.UTC(2026, 11, 16, 12);

test('ephemeris get() position equals getState() position, repeat is identical', async () => {
  const eph = await loadEphemeris();
  for (const key of ['spice-earth', 'spice-mars', 'spice-jupiter', 'spice-saturn', 'spice-moon', 'io', 'titan', 'nereid', 'voyager1']) {
    for (const ms of [MS, MS + 16.7, MS + 3600000, MS - 86400000 * 30]) {
      const p = eph.get(key, ms), st = eph.getState(key, ms);
      assert.ok(p && st, key + ' cached at ' + ms);
      assert.deepEqual(p, st.p, key + ' pos-only == full state position');
      assert.deepEqual(eph.get(key, ms), p, key + ' exact-epoch repeat identical');
      assert.ok(st.v.every(Number.isFinite), key + ' velocity finite');
    }
  }
});

test('ephemeris advancing clock still advances (memo is exact-epoch only)', async () => {
  const eph = await loadEphemeris();
  const a = eph.get('io', MS), b = eph.get('io', MS + 60000);
  assert.notDeepEqual(a, b, 'Io moved in 60 s');
  assert.deepEqual(eph.get('io', MS), a, 'returning to the epoch reproduces it');
  const c = eph.get('spice-jupiter', MS), d2 = eph.get('spice-jupiter', MS + 3600000);
  assert.notDeepEqual(c, d2, 'centre-corrected Jupiter moved in 1 h');
});

test('ephemeris pin/release cannot serve a stale memo', async () => {
  const eph = await loadEphemeris();
  const before = eph.get('titan', MS);
  eph.pin();
  assert.deepEqual(eph.get('titan', MS), before, 'pinned snapshot same values');
  eph.release();
  assert.deepEqual(eph.get('titan', MS), before, 'released same values');
  assert.equal(eph.get('io', Date.UTC(1990, 0, 1)), null, 'outside window stays null');
  assert.equal(eph.get('io', Date.UTC(1990, 0, 1)), null, 'null is not memoised into a hit');
});

/* --- app.js helpers extracted from production --- */
function loadAppPieces() {
  const ctx = { console, performance, Date, Math, Number, String, Array, Object, JSON };
  ctx.window = ctx;
  ctx.THREE = { Vector3: class { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z} set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } } };
  vm.createContext(ctx);
  let code = 'var D2R=Math.PI/180,J2000=Date.UTC(2000,0,1,12);\n';
  code += 'var _sinD=function(x){return Math.sin((x%360)*D2R)},_cosD=function(x){return Math.cos((x%360)*D2R)};\n';
  for (const v of ['SPIN_POLE', 'MOON_POLE', 'SURF_SPIN', '_LEAP_D', '_DT_D', '_DT_V']) code += extractVar(app, v) + '\n';
  code += 'var _poleTmp=[0,0],_pmTmp=[0,0],_ttCacheD=null,_ttCacheV=0,_ut1CacheD=null,_ut1CacheV=0;\n';
  code += 'var _earthFrameCache=[0,0,0,0,0,0,0,0,0],_earthFrameCacheD=null,_earthFrameTmp=[0,0,0,0,0,0,0,0,0];\n';
  code += app.match(/var EPS_A=[^;]+, CEPS=Math\.cos\(EPS_A\), SEPS=Math\.sin\(EPS_A\);/)[0] + '\n';
  for (const f of ['taiMinusUtcSec', 'ttMinusClockSec', 'ut1MinusClockSec', 'deltaTSec',
    'polarMotionArcsec', 'gmstDeg', 'earthFrameEq', 'poleAtDeg', 'primeMeridianDeg',
    'numDiamKm', 'dirYP', 'dirYPTemp', 'moonRecById'])
    code += extract(app, f) + '\n';
  code += 'var moonRecs=[{id:"moon",mn:{n:"Moon"}},{id:"io",mn:{n:"Io"}},{id:"titan",mn:{n:"Titan"}}];\n';
  code += 'var _moonRecById=null,_moonRecByIdN=-1,_dirYPTmp=null;\n';
  vm.runInContext(code, ctx);
  return ctx;
}

test('poleAtDeg/primeMeridianDeg ttSec pass-down is identical', () => {
  const ctx = loadAppPieces();
  const d = (MS - Date.UTC(2000, 0, 1, 12)) / 86400000;
  for (const id of ['mercury', 'earth', 'mars', 'jupiter', 'moon', 'io', 'titan', 'triton', 'nereid']) {
    assert.deepEqual([...ctx.poleAtDeg(id, d, [0, 0], ctx.ttMinusClockSec(d))],
      [...ctx.poleAtDeg(id, d, [0, 0])], id + ' pole');
    assert.equal(ctx.primeMeridianDeg(id, d, ctx.ttMinusClockSec(d)),
      ctx.primeMeridianDeg(id, d), id + ' prime meridian');
  }
});

test('numDiamKm cache returns the parsed catalogue value', () => {
  const ctx = loadAppPieces();
  const el = { diam: '139,820 km' };
  assert.equal(ctx.numDiamKm(el), 139820);
  assert.equal(ctx.numDiamKm(el), 139820, 'cached call identical');
  assert.equal(ctx.numDiamKm({ diam: '2,322 × 1,704 × 1,026 km (triaxial)' }), 232217041026, 'existing parse quirk pinned, not changed');
  assert.equal(ctx.numDiamKm({}), 0);
});

test('dirYPTemp equals dirYP and reuses one vector', () => {
  const ctx = loadAppPieces();
  for (const [yaw, pitch] of [[0, 0], [1.2, 0.4], [-2.9, -1.1], [6.28, 1.57]]) {
    const a = ctx.dirYP(yaw, pitch), b = ctx.dirYPTemp(yaw, pitch);
    assert.deepEqual([b.x, b.y, b.z], [a.x, a.y, a.z]);
    assert.equal(ctx.dirYPTemp(yaw, pitch), b, 'same temp object');
  }
});

test('moonRecById resolves the same records as the old find', () => {
  const ctx = loadAppPieces();
  assert.equal(ctx.moonRecById('io').mn.n, 'Io');
  assert.equal(ctx.moonRecById('moon').mn.n, 'Moon');
  assert.equal(ctx.moonRecById('nope'), undefined);
});

/* --- terrain rawHeight: single sample, identical values --- */
test('rawHeight values unchanged with region + detail survey', () => {
  const ctx = { console, Math, Number };
  ctx.window = ctx; vm.createContext(ctx);
  let code = '';
  for (const f of ['sampleGrid', 'sample', 'rawHeight']) code += extract(terrainSrc, f) + '\n';
  code += terrainSrc.split('\n').find(l => l.startsWith('const smooth=')) + '\n';
  vm.runInContext(code, ctx);
  const grid = (n, span, fn, extra) => Object.assign(
    { n, span, offset: 3.5, heights: Array.from({ length: n * n }, (_, i) => fn(i % n, (i / n) | 0)) }, extra);
  const dem = grid(9, 680, (x, y) => x * 2 - y * 3 + Math.sin(x * y));
  dem.detailSurvey = grid(5, 200, (x, y) => x + y * 0.5);
  const region = grid(7, 4000, (x, y) => 100 + x - y);
  const reference = (cfg, x, z) => {
    const d = cfg.realDem, inner = d.span / 2, dist = Math.max(Math.abs(x), Math.abs(z)) - inner;
    const smooth = eval(terrainSrc.split('\n').find(l => l.startsWith('const smooth=')).slice('const smooth='.length).replace(/;$/,''));
    const q = cfg.regionDem ? smooth(dist / 240) : 0;
    const coarse = cfg.regionDem ? ctx.sample(cfg.regionDem, x, z) : ctx.sample(d, x, z);
    return ctx.sample(d, x, z) * (1 - q) + coarse * q + d.offset - (x * x + z * z) / (2 * 6378137) * q;
  };
  for (const cfg of [{ realDem: dem }, { realDem: dem, regionDem: region }])
    for (const [x, z] of [[0, 0], [10, -20], [339, 339], [500, 0], [-1200, 800], [50, 50]])
      assert.equal(ctx.rawHeight(cfg, x, z), reference(cfg, x, z), `rawHeight ${x},${z}`);
});

/* --- source pins: the waste stays removed --- */
test('destination frame reads .mobile, never report()', () => {
  const i = app.indexOf('function renderDestinationFrame(){');
  const body = app.slice(i, i + 4000);
  assert.doesNotMatch(body, /UniverseRuntime\?\.report/);
  assert.match(body, /destMobile=!!window\.UniverseRuntime\?\.mobile/);
  assert.match(app, /function _destBodyIds\(targetId\)/);
});

test('frame-loop hoists and gates are in place', () => {
  assert.match(app, /var sim=simTrueScaleActive\(\),ttSec=ttMinusClockSec\(d\);/);
  assert.match(app, /_atmoShellKey/);
  assert.match(app, /LAUNCH_TELEMETRY_KEYS=\{/);
  assert.match(app, /_clockPhysical!==physical/);
  assert.match(ephSrc, /interpMemo/);
  assert.match(ephSrc, /fullArcMemo/);
  assert.match(terrainSrc, /const innerH=sample\(d,x,z\);/);
});
