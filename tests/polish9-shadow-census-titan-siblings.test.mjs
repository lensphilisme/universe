/* Polish9 — shadow-depth precompile, observatory/surface census,
 * Titan registration, sibling-moon vanishing. Top finds: depth
 * programs compiled at the handoff self-shadow frame (compile()
 * never builds them); census excluded observatory+surface
 * residency; Titan's mosaic was anti-Saturn-centred so Xanadu
 * rendered ~180 deg from its true longitude and its ground stayed
 * speckle; sibling moons required a cached ephemeris vector and
 * froze at first entry, vanishing outside the cache window. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const A = require('../universe-anticipate.js');
const Realism = require('../universe-realism.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

test('shadow depth key/material mirror three getDepthMaterial', () => {
  const THREE = { VSMShadowMap: 3, FrontSide: 0, BackSide: 1, DoubleSide: 2,
    MeshDepthMaterial: class { constructor() { this.type = 'MeshDepthMaterial'; this.depthPacking = 0; } } };
  const o = { isMesh: true, castShadow: true,
    geometry: { attributes: { position: {}, normal: {}, uv: {} } } };
  const base = { type: 'MeshStandardMaterial', side: 0, map: {}, visible: true };
  const k = (m, obj = o, type = 2) => R.shadowDepthKey(obj, m, type, THREE);
  /* Finish kinds are distinct MAIN programs but one depth program:
   * three does not copy onBeforeCompile/customProgramCacheKey. */
  assert.equal(k({ ...base, customProgramCacheKey: () => 'v60-finish-6-tank' }),
    k({ ...base, customProgramCacheKey: () => 'v60-finish-6-ceramic' }));
  assert.notEqual(k({ ...base, alphaTest: 0.5 }), k(base), 'alphaTest variant');
  assert.notEqual(k({ ...base, map: null }), k(base), 'map variant');
  assert.notEqual(k(base, { ...o, isInstancedMesh: true }), k(base), 'instancing variant');
  assert.notEqual(k({ ...base, side: 2 }), k(base), 'side variant (flipped)');
  assert.equal(k({ ...base, shadowSide: 2 }), k({ ...base, side: 2, shadowSide: 2 }),
    'shadowSide overrides the flip');
  const d = R.shadowDepthMaterial(THREE, o, { ...base, alphaTest: 0.25 }, 2);
  assert.equal(d.type, 'MeshDepthMaterial');
  assert.equal(d.side, 1, 'FrontSide caster renders depth as BackSide (PCF)');
  assert.equal(d.map, base.map); assert.equal(d.alphaTest, 0.25);
  assert.equal(R.shadowDepthMaterial(THREE, o, base, THREE.VSMShadowMap).side, 0,
    'VSM keeps the material side');
  assert.equal(R.shadowDepthMaterial(THREE, o, { ...base, alphaToCoverage: true }, 2).alphaTest,
    0.5, 'alphaToCoverage forces alphaTest 0.5 in the depth material');
  const custom = { type: 'MeshDepthMaterial' };
  assert.equal(R.shadowDepthMaterial(THREE, { ...o, customDepthMaterial: custom }, base, 2),
    custom, 'customDepthMaterial passes through');
  assert.match(k({ ...base }, { ...o, customDepthMaterial: custom }), /^custom\|/);
});

test('capsule depth proxies compile staged at pad idle under a render target', () => {
  /* Polish10: collection generalised to UniverseRuntime.shadowDepthProxies
   * (castersOnly default) shared by capsule/Dragon X/lander/pad vehicle;
   * same invariants, corrected form. */
  const fn = app.slice(app.indexOf('function compileVehicleForDestination'),
    app.indexOf('function ensureCapsuleChase'));
  assert.match(fn, /shadowDepthProxies\(THREE,group,renderer\.shadowMap\?\.type,destinationDepthKeys\)/,
    'depth variants collected via the shared collector, deduped by exact depth state');
  assert.match(fn, /kind\+'-depth-compile-chunk-'/, 'staged depth steps');
  assert.match(fn, /new THREE\.WebGLRenderTarget\(4,4\)/,
    'compiled under an RT like the shadow pass (linear, no tone mapping)');
  assert.match(fn, /renderer\.setRenderTarget\(oldRT\)/, 'render target restored');
  const depthSeg = fn.slice(fn.indexOf("-depth-compile-chunk-"));
  assert.ok(!depthSeg.includes('compileAsync'),
    'sync compile so RT/lighting state is captured, not deferred');
  assert.match(app, /var destinationDepthProxies=\[\],destinationDepthKeys=new Set\(\)/,
    'proxies retained so disposing cannot release the programs');
  assert.match(fn, /depthCompiled:depthCompiled/, 'recorder proves depth compile ran');
});

test('census covers observatory+surface, flight subtotal preserved', () => {
  const seg = app.slice(app.indexOf('var _frCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  const tex = (w) => ({ isTexture: true, image: { width: w, height: w / 2 },
    generateMipmaps: false, source: {} });
  const shared = tex(2048), obsOnly = tex(1024), tileTex = tex(512);
  const node = (map) => ({ children: [],
    geometry: { attributes: { position: { array: new Float32Array(3) } } },
    material: { map } });
  const flightNode = node(shared);
  const ctx = vm.createContext({
    console, performance: { now: () => 1000 },
    lcSurf: () => ({ lunxRoot: { children: [flightNode] }, importedPad: null }),
    destinationScene: { children: [], environment: null },
    destinationReturnModel: null,
    scene: { children: [node(shared), node(obsOnly)], environment: null },
    surfScene: { children: [flightNode], environment: null },
    surfCache: { enceladus: { children: [node(tileTex)] } },
  });
  vm.runInContext(seg, ctx);
  const c = ctx.flightRecorderCensus();
  const mib = (w) => Math.round(w * (w / 2) * 4 / 104857.6) / 10;
  assert.equal(c.censusFlightTextureMiBEstimate, mib(2048), 'flight scope subtotal');
  assert.equal(c.censusObservatoryTextureMiBEstimate, mib(1024),
    'observatory increment only (shared globe atlas counted once, flight first)');
  assert.equal(c.censusSurfaceTextureMiBEstimate, mib(512),
    'cached surface group tile residency counted');
  assert.ok(Math.abs(c.textureMiBEstimate -
    (mib(2048) + mib(1024) + mib(512))) < 0.11, 'total is the honest sum');
  assert.match(c.censusScope, /observatory\+surface\+cached-surfaces/);
  assert.equal(c.censusTruncated, false);
  assert.ok(c.censusNodesByScope.observatory > 0 && c.censusNodesByScope.surface > 0);
  /* Anticipation thresholds stay calibrated on the flight scope. */
  const calm = A.assess({ mobile: true, phase: 'pad', fps: 30, programs: 10,
    residency: { textureMiBEstimate: 900, censusFlightTextureMiBEstimate: 100 } });
  assert.ok(!calm.reasons.some((r) => r.startsWith('texture-residency')),
    'widened total alone does not rescore anticipation');
  const hot = A.assess({ mobile: true, phase: 'pad', fps: 30, programs: 10,
    residency: { textureMiBEstimate: 900, censusFlightTextureMiBEstimate: 458 } });
  assert.ok(hot.reasons.some((r) => r.startsWith('texture-residency-458')));
});

test('Titan mosaic rolled to centre-0 and registered; DISR no longer blocks ground', () => {
  const meta = JSON.parse(read('assets/tex/registered-atlas.json'));
  const e = meta.bodies.titan;
  assert.ok(e && e.registeredMeasured, 'Titan registered');
  assert.equal(e.anchor.lonEast, -100, 'Xanadu 100W');
  assert.ok(Math.abs(e.anchor.imageU - 0.232) < 0.001,
    'measured bright centroid after the roll');
  const bytes = readFileSync(new URL('../assets/tex/titan_2k.jpg', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    'd18b63f5db3d8f9d6887c47c1c3191c14a4120433570d5d8139e844cfebf36f7',
    'rolled asset pin (2048x1024, q95; anchors in README)');
  const readme = read('assets/tex/README-real-textures.md');
  assert.match(readme, /Kraken Mare dark minimum u=0\.137 \(311°W\)/);
  assert.match(readme, /Ontario Lacus u=0\.493 \(182°W\)/);
  const seg = app.slice(app.indexOf('function syncRegisteredSurfaceAtlas'),
    app.indexOf('function applySharedGroundAtlas'));
  assert.ok(!/surfaceAlbedo\|\|u\.referenceImagery/.test(seg),
    'reference-only DISR does not strand Titan on speckle');
  assert.match(seg, /u\.surfaceAlbedo\|\|!mesh/, 'real local photograph still wins');
});

test('sibling moons: no ephemeris gate, re-ranked with hysteresis', () => {
  const seg = app.slice(app.indexOf('function surfSkyRefreshExtras'),
    app.indexOf('function surfSkyCompute'));
  const names = ['Mimas', 'Enceladus', 'Tethys', 'Dione', 'Rhea', 'Titan', 'Iapetus'];
  const offsets = {}; /* parent-relative km, mutated per scenario */
  const borrowed = [], returned = [];
  const sky = { bodies: [], extraBuilt: false, extraMs: null };
  const ctx = vm.createContext({
    console,
    window: { UniverseRealism: Realism }, /* no UniverseEphemeris at all */
    surfCache: { enceladus: { userData: { sky } } },
    MOONS: names.map((n) => ({ n, p: 'saturn' })),
    moonRecs: names.map((n) => ({ mn: { n, p: 'saturn' } })),
    moonOffsetKm: (rec) => offsets[rec.mn.n.toLowerCase()],
    surfBodyDist: () => null,
    skyRealObj: (t) => ({ target: t }),
    skyBorrowObj: (o) => { borrowed.push(o.target); },
    skyReturnObj: (o) => { returned.push(o.target); },
    skyMeshGeoR: () => 1,
  });
  vm.runInContext(seg, ctx);
  const setOff = (d) => { for (const n of names) offsets[n.toLowerCase()] = [d[n.toLowerCase()] ?? 3e6, 0, 0]; };
  /* Enceladus at origin; Tethys close, Dione next, Titan far. */
  offsets.enceladus = [0, 0, 0];
  setOff({ enceladus: 0, tethys: 60000, dione: 140000, rhea: 290000, titan: 984000, mimas: 40000, iapetus: 3300000 });
  offsets.enceladus = [0, 0, 0];
  ctx.surfSkyRefreshExtras({ id: 'enceladus' }, 0);
  let extras = sky.bodies.filter((b) => b.extra).map((b) => b.target).sort();
  assert.deepEqual(extras, ['mimas', 'tethys'],
    'top-2 discs appear with no cached ephemeris (mean-orbit fallback)');
  /* Time passes: Mimas recedes, Dione approaches but only slightly
   * larger than Mimas' disc — hysteresis keeps the incumbent. */
  setOff({ enceladus: 0, tethys: 60000, dione: 100000, mimas: 42000, rhea: 290000, titan: 984000, iapetus: 3300000 });
  offsets.enceladus = [0, 0, 0];
  ctx.surfSkyRefreshExtras({ id: 'enceladus' }, 3600000);
  extras = sky.bodies.filter((b) => b.extra).map((b) => b.target).sort();
  assert.deepEqual(extras, ['mimas', 'tethys'], 'near-equal challenger does not swap');
  /* Dione much closer now: challenger >25% larger, swap fires and
   * the dropped globe is returned to the observatory. */
  setOff({ enceladus: 0, tethys: 60000, dione: 70000, mimas: 200000, rhea: 290000, titan: 984000, iapetus: 3300000 });
  offsets.enceladus = [0, 0, 0];
  ctx.surfSkyRefreshExtras({ id: 'enceladus' }, 7200000);
  extras = sky.bodies.filter((b) => b.extra).map((b) => b.target).sort();
  assert.deepEqual(extras, ['dione', 'tethys'], 'selection re-ranks, not frozen at entry');
  assert.ok(returned.includes('mimas'), 'dropped sibling returned');
  assert.match(app, /Math\.abs\(ms-sky\.extraMs\)>=3600000/,
    'compute re-ranks hourly in sim time');
  assert.ok(!/UniverseEphemeris\.get\(key,ms\)\)cands\.push/.test(app),
    'ephemeris gate deleted');
});
