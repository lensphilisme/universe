/* Polish7 — registered atlas ground path + Earth/Moon base=hires source.
 * The 11 landable bodies with no local photograph now colour their
 * preset ground (and DEM tile shell) from the real registered atlas at
 * the DEM site's true longitude, instead of height-ramp vertex colour
 * with per-vertex hash speckle. Venus ground samples the Magellan-based
 * surface map, never its cloud-deck globe. Earth/Moon base maps are
 * downscales of their own hires source. No quality cut: same tiers,
 * same dimensions everywhere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const R = require('../universe-realism.js');
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js');
const meta = JSON.parse(read('assets/tex/registered-atlas.json'));
const ELEVEN = ['mercury', 'venus', 'europa', 'mimas', 'enceladus', 'tethys',
  'dione', 'rhea', 'ceres', 'triton', 'pluto', 'titan']; /* polish9: Titan registered */

function jpegSize(b) {
  let i = 2;
  while (i < b.length - 1) {
    if (b[i] !== 0xFF) { i++; continue; }
    const marker = b[i + 1];
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC)
      return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('no SOF marker');
}
const sha = (f) => createHash('sha256')
  .update(readFileSync(new URL('../' + f, import.meta.url))).digest('hex');

test('registered metadata covers exactly the 12 bodies with no local photograph', () => {
  const m = app.match(/var REAL_TERRAIN=\{([^}]+)\}/);
  const landable = [...m[1].matchAll(/(\w+):true/g)].map((x) => x[1]);
  assert.equal(landable.length, 15);
  /* Earth/Moon/Mars have a registered local photograph. Titan's DISR
   * crop is reference-only, but polish9 verified + rolled its globe
   * mosaic, so the other 12 must all be registered here. */
  assert.deepEqual(Object.keys(meta.bodies).sort(),
    landable.filter((id) => !['earth', 'moon', 'mars'].includes(id)).sort());
  assert.deepEqual(Object.keys(meta.bodies).sort(), [...ELEVEN].sort());
  assert.equal(meta.registration,
    'IAU east-positive planetocentric equirectangular -180..180, north first');
});

test('every entry is measured, anchored to a named feature, and on disk', () => {
  for (const id of ELEVEN) {
    const e = meta.bodies[id];
    assert.equal(e.registeredMeasured, true, id);
    assert.ok(e.source && e.coverage, id + ' source/coverage disclosed');
    assert.ok(existsSync(new URL('../' + e.atlasFile, import.meta.url)), id + ' atlas file');
    if (e.hiresFile)
      assert.ok(existsSync(new URL('../' + e.hiresFile, import.meta.url)), id + ' hires file');
    /* nativeGridM is the file grid at the widest tier, not a claim of
     * native instrument resolution: circumference / atlas width. */
    const grid = 2 * Math.PI * R.BODIES[id].radiusKm * 1000 / e.atlasWidth;
    assert.ok(Math.abs(e.nativeGridM - grid) / grid < 0.02,
      `${id} nativeGridM ${e.nativeGridM} vs computed ${grid.toFixed(0)}`);
    /* Anchor: the named feature's measured image column must be where
     * east-positive centre-0 registration puts its true longitude.
     * Tolerance covers feature extent (Pluto's bright lobe is west of
     * the 180 meridian; Ceres' faculae sit inside Occator). A mirrored
     * or 0..360 map would miss by ~0.5 in u and fail. */
    const u = ((e.anchor.lonEast + 180) % 360) / 360;
    const du = Math.min(Math.abs(e.anchor.imageU - u), 1 - Math.abs(e.anchor.imageU - u));
    assert.ok(du < 0.06, `${id} anchor ${e.anchor.feature} u=${e.anchor.imageU} vs ${u.toFixed(3)}`);
  }
  /* Only Venus has a ground-only atlas, and it is the surface map,
   * never the atmosphere globe texture. */
  const groundOnly = ELEVEN.filter((id) => meta.bodies[id].groundAtlasFile);
  assert.deepEqual(groundOnly, ['venus']);
  assert.equal(meta.bodies.venus.groundAtlasFile, 'assets/tex/venus_surface_2k.jpg');
  assert.match(app, /venus:BASE\+'venus_atmosphere_2k\.jpg'/, 'globe stays the cloud deck');
});

test('DEM site longitudes are true east-positive angles (Venus/Mimas/Tethys corrected)', () => {
  const site = (id) => JSON.parse(read(`assets/terrain/${id}.json`));
  /* Herschel 111.8W, Odysseus 128.9W: west-positive catalogue values
   * had been used as east angles. Maxwell Montes 65.2N 3.3E, not 180. */
  assert.equal(site('mimas').longitude, -111);
  assert.equal(site('tethys').longitude, -129);
  assert.equal(site('venus').longitude, 3.3);
  assert.match(app, /venus:\{lat:65,lon:3\.3/);
  assert.match(app, /mimas:\{lat:-1\.4,lon:-111/);
  assert.match(app, /tethys:\{lat:32,lon:-129/);
  /* Feature sites stand on their anchor feature (within crop rounding),
   * so the atlas sampled at the DEM centre is that feature's imagery. */
  for (const id of ['venus', 'europa', 'mimas', 'enceladus', 'tethys', 'ceres', 'triton', 'pluto']) {
    const d = site(id), a = meta.bodies[id].anchor;
    const dlon = Math.abs(((d.longitude - a.lonEast + 540) % 360) - 180);
    assert.ok(dlon <= 2, `${id} DEM lon ${d.longitude} vs anchor ${a.lonEast}`);
    const q = R.surfaceGeo(id, d.latitude, d.longitude, 0, 0);
    /* u is unwrapped near the antimeridian (Ceres 238.8E -> 1.163);
     * RepeatWrapping samples the fractional part, which must land on
     * the anchor column. */
    const fu = ((q.u % 1) + 1) % 1;
    const du = Math.min(Math.abs(fu - a.imageU), 1 - Math.abs(fu - a.imageU));
    assert.ok(du < 0.06 && q.v > 0 && q.v < 1, id + ' site UV on anchor feature');
  }
});

test('sync path reads the registered metadata and replaces hash speckle', () => {
  const seg = app.slice(app.indexOf('function syncRegisteredSurfaceAtlas'),
    app.indexOf('function applySharedGroundAtlas'));
  assert.match(seg, /fetchBounded89\('assets\/tex\/registered-atlas\.json'\)/);
  assert.ok(!seg.includes('hires/manifest.json'),
    'hires manifest is not the registration authority (Venus clouds / no Ceres-Pluto tier)');
  assert.match(seg, /mesh\.material\.vertexColors=false/,
    'atlas replaces vertex-colour hash speckle as the final state');
  assert.match(seg, /entry\.groundAtlasFile/, 'Venus ground-only atlas handled');
  assert.match(seg, /ownedGroundAtlas:true/);
  assert.match(seg, /presetAtlasSource===atlas&&mesh\.material\.map===u\.presetAtlasTexture/,
    'reapply after custom-landing restore, not stranded on speckle');
  assert.match(app, /window\.UniverseBaseTextures\?\.trigger\(cfg\.id\);/,
    'surface entry triggers the body base map');
  assert.match(app, /_regTex\|\|skyRealObj\(S\.view\.currentSurf\.id\)\?\.material\?\.map/, /* deep-local-65 */
    'tile shell samples the registered ground atlas');
  assert.match(read('universe-terrain.js'), /!map\.userData\?\.ownedGroundAtlas/,
    'owned ground atlas disposes with its surface group');
});

test('sync runtime: Europa shares the globe atlas, Venus loads the surface map', async () => {
  const seg = app.slice(app.indexOf('var registeredSurfaceAtlasManifest'),
    app.indexOf('function applySharedGroundAtlas'));
  const mkTex = (w) => ({ image: { width: w, height: w / 2 }, userData: {},
    dispose() { this.disposed = (this.disposed || 0) + 1; } });
  const globeTex = mkTex(1440), venusGlobeTex = mkTex(4096), surfaceTex = mkTex(2048);
  const mkMesh = () => ({ geometry: { attributes: { position: {
      count: 4, getX: (i) => (i % 2 ? 340 : -340), getZ: (i) => (i < 2 ? -340 : 340) } },
      setAttribute(k, v) { this.attributes[k] = v; } },
    material: { map: null, vertexColors: true, color: { set() {} }, needsUpdate: false } });
  const europaMesh = mkMesh(), venusMesh = mkMesh();
  const loaded = [];
  const ctx = vm.createContext({
    console, performance: { now: () => 1000 },
    fetch: async () => ({ ok: true, json: async () => meta }),
    fetchBounded89: async () => ({ ok: true, json: async () => meta }), /* deep-local-89 bounded fetch */
    THREE: { RepeatWrapping: 1, ClampToEdgeWrapping: 2, SRGBColorSpace: 'srgb',
      BufferAttribute: class { constructor(a, n) { this.array = a; this.count = a.length / n; }
        setXY(i, x, y) { this.array[i * 2] = x; this.array[i * 2 + 1] = y; } } },
    UniverseRealism: R, governorAnisotropy: () => 8, reportLoadIssue: () => {},
    window: { UniverseBaseTextures: { trigger: () => true } },
    skyRealObj: (id) => ({ material: { map: id === 'venus' ? venusGlobeTex : globeTex } }),
    queuePlanetTexture: (url, ok) => { loaded.push(url); ok(surfaceTex); },
    surfCache: {
      europa: { userData: { demApplied: true, groundMesh: europaMesh } },
      venus: { userData: { demApplied: true, groundMesh: venusMesh } },
    },
  });
  vm.runInContext(seg, ctx);
  const europa = { id: 'europa', realDem: { latitude: -25.2, longitude: 88.6 } };
  const venus = { id: 'venus', realDem: { latitude: 65, longitude: 3.3 } };
  ctx.syncRegisteredSurfaceAtlas(europa); /* metadata fetch starts */
  await new Promise((r) => setImmediate(r));
  ctx.syncRegisteredSurfaceAtlas(europa);
  assert.equal(europaMesh.material.map, globeTex, 'ground shares the globe texture object');
  assert.equal(europaMesh.material.vertexColors, false, 'hash speckle off');
  const eu = ctx.surfCache.europa.userData;
  assert.equal(eu.imageryStatus.registered, true);
  assert.equal(eu.registeredAtlasTexture, globeTex);
  /* UV at the Pwyll site centre is the anchor column. */
  const uv = europaMesh.geometry.attributes.uv.array;
  assert.ok(Math.abs((uv[0] + uv[6]) / 2 - 0.746) < 0.01, 'site UV at Pwyll');
  /* Custom-landing restore strands a snapshot: reapply must fire and
   * must not dispose the live shared texture. */
  europaMesh.material.map = null; europaMesh.material.vertexColors = true;
  ctx.syncRegisteredSurfaceAtlas(europa);
  assert.equal(europaMesh.material.map, globeTex);
  assert.equal(globeTex.disposed, undefined);
  /* Venus: first sync starts the surface-map load, second applies it;
   * the cloud-deck globe texture is never sampled as ground. */
  ctx.syncRegisteredSurfaceAtlas(venus);
  assert.deepEqual(loaded, ['assets/tex/venus_surface_2k.jpg']);
  ctx.syncRegisteredSurfaceAtlas(venus);
  assert.equal(venusMesh.material.map, surfaceTex);
  assert.notEqual(venusMesh.material.map, venusGlobeTex);
  assert.equal(surfaceTex.userData.ownedGroundAtlas, true);
  assert.equal(venusMesh.material.vertexColors, false);
});

test('Earth/Moon base maps are downscales of their hires source (asset pins)', () => {
  /* Measured with PIL (node has no JPEG decoder): old Earth base vs
   * hires downscale corr 0.734, new 0.9991; old Moon 0.954, new 0.997.
   * Dimensions unchanged at 2048x1024 — no tier or quality cut. */
  assert.deepEqual(jpegSize(readFileSync(new URL('../assets/tex/earth_daymap_2k.jpg', import.meta.url))), [2048, 1024]);
  assert.deepEqual(jpegSize(readFileSync(new URL('../assets/tex/moon_lroc_2k.jpg', import.meta.url))), [2048, 1024]);
  assert.equal(sha('assets/tex/earth_daymap_2k.jpg'),
    'c457362dd5236e01682c6ee90565caf108c4cc4331b8211cc42462a8582f4028');
  assert.equal(sha('assets/tex/moon_lroc_2k.jpg'),
    'c3ba2d8a25f2e7656b7218f0b1d7683e4da7ae2aff63b3ba2498c079d1f9e097');
  const readme = read('assets/tex/README-real-textures.md');
  assert.match(readme, /downscales of their own hires source/);
  assert.match(app, /base maps are now 2048px downscales/);
});

test('Ceres atlas rolled to the -180..180 frame (asset pin)', () => {
  /* Occator faculae measured at u=0.673 before the roll (0..360 east
   * frame, globe lon 62E) and u=0.173 after (lon -117.8, crater centre
   * 238.8E = -121.2). Same 2048px map, longitude frame only. */
  assert.deepEqual(jpegSize(readFileSync(new URL('../assets/tex/ceres_2k.jpg', import.meta.url))), [2048, 1024]);
  assert.equal(sha('assets/tex/ceres_2k.jpg'),
    '87cef356acfeec6f6d5b52dd3f9019bd1532c298c5f139750af05bae7351cba5');
  assert.match(read('assets/tex/README-real-textures.md'), /rolled 180° in longitude, JPEG quality 95/);
});
