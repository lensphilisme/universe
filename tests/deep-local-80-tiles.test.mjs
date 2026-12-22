/* deep-local-80 tiles vs destination relief audit + unification.
 *
 * AUDIT (Simulation, Earth; all co-resident unless noted):
 *  1. Continuous tiles (universe-earth-tiles.js mount, surf slot):
 *     16 z2 roots + 2 polar caps, refining to z11 mobile / z13
 *     desktop, cap 112 / 224 resident. Each tile 33x33 vertices +
 *     128 skirt = 1,217 verts. Terrarium DEM + EOX imagery per
 *     refined tile; roots/polar caps displace from the shared
 *     earth-global DEM, pad-faded to -100 m inside 12-92 km so the
 *     surveyed regional tiles/backdrop own the near field.
 *  2. Continuous fallback globe (720x360, ~260k verts): built ONLY
 *     when tiles fail to mount (`if(!state.tiles)`) — not a
 *     duplicate in the normal path.
 *  3. Destination relief (app.js prepareDestinationRelief): a
 *     separate displaced sphere, 360x180 mobile (65,341 verts) /
 *     720x360 desktop (260,281 verts), max(0,h) from the SAME
 *     shared earth-global DEM object (UniverseTerrain.loadGlobal,
 *     deep-local-78 cache), same atlas texture object (syncAtlas),
 *     UV/index topology shared across Earth/Moon/Mars relief.
 *     Prebuilt at pad idle for Earth, displayed only inside the
 *     destinationNear band (alt < 2,500 km, exit 3,200 km);
 *     adopted Earth is pinned in the destination cache, so the
 *     relief geometry is retained for the session once built.
 *  4. Adopted catalogue Earth mesh (128x96 base geometry) — the
 *     one-Earth identity mesh relief swaps onto; small.
 *  5. Observation: continuous Earth is excluded by manifest, so
 *     destination relief (+ Observation-only globe DEM shell) is
 *     its only displaced Earth — relief cannot simply be deleted.
 *
 * WHY GEOMETRY IS NOT MERGED (gap, honestly): tiles are authored
 * in launch-tangent metres (origin at LC-39A, Earth centre at
 * y=-R) with pad fade, skirts and tile-local EOX UVs, updated
 * from the surf camera; relief is authored in catalogue geometry
 * units, scaled by ratio and posed by the destination body
 * quaternion under worldRoot. Sharing one BufferGeometry across
 * those frames/UV schemes would need a frame-transform layer in
 * the render path — not a safe minimal step, and Moon/Mars
 * relief has no tile counterpart at all.
 *
 * SAFE STEP SHIPPED HERE: one DEM sampler. Tiles/fallback and
 * relief each carried a bilinear sampler over the shared DEM;
 * identical on the shipped grid (720x361 @ 0.5 deg is not
 * cell-centred) but half a cell apart — and different at the
 * poles — on a cell-centred grid like Moon/Mars global. That is
 * exactly how tiles and relief would silently become different
 * terrain after a DEM swap. Continuous sample() now delegates
 * to UniverseRealism.sampleGlobalDem (the relief sampler), with
 * the old formula kept only as standalone fallback. Residency
 * reporting now names tileResident/tileCap/reliefSampler so
 * logs can prove the co-residency instead of guessing.
 *
 * REMAINING GAPS: relief sphere + tile roots still co-reside
 * (mobile ~65k relief verts beside 18-63 shed tiles after
 * handoff; desktop ~260k beside up to 224 tiles); relief is
 * retained while far (base geometry drawn, relief idle) because
 * adopted Earth is pinned; a third sampler copy remains in the
 * Observation-only globe DEM shell (globeDemSampleGlobal in
 * app.js, untouched here to keep this step minimal).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const Realism = require('../universe-realism.js'); /* sets globalThis.UniverseRealism */
const E = require('../universe-continuous-earth.js');
const dem = JSON.parse(read('assets/terrain/earth-global.json'));
const D2R = Math.PI / 180;

/* The pre-80 continuous sampler, verbatim, as the oracle for
 * "no terrain change on the shipped grid". */
function oldSample(d, lat, lon) {
  if (!d) return 0;
  let x = ((lon * 180 / Math.PI + 180) % 360 + 360) % 360 / 360 * d.width,
    y = Math.max(0, Math.min(d.height - 1, (90 - lat * 180 / Math.PI) / 180 * (d.height - 1)));
  const i = Math.floor(x) % d.width, j = Math.min(d.height - 2, Math.floor(y)),
    u = x - Math.floor(x), v = y - j, f = (i, j) => d.heights[j * d.width + (i % d.width)];
  return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - v) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * v;
}

test('shipped Earth grid: unified sampler = relief sampler (rad/deg round-trip <1e-9 m), old terrain unchanged', () => {
  assert.equal(dem.width, 720); assert.equal(dem.height, 361);
  assert.equal(dem.spacingDegrees, 0.5);
  assert.notEqual(dem.height * dem.spacingDegrees, 180, 'not cell-centred: formulas coincide');
  let maxOldDiff = 0;
  for (let lat = -90; lat <= 90; lat += 3.7) for (let lon = -180; lon < 180; lon += 4.3) {
    const got = E.sample(dem, lat * D2R, lon * D2R);
    assert.ok(Math.abs(got - Realism.sampleGlobalDem(dem, lat, lon)) < 1e-9,
      `tiles and relief same sampler at ${lat},${lon}`);
    maxOldDiff = Math.max(maxOldDiff, Math.abs(got - oldSample(dem, lat * D2R, lon * D2R)));
  }
  /* Pad, Everest, dateline, poles explicitly. */
  for (const [lat, lon] of [[28.6084, -80.6043], [27.988, 86.925], [0, 179.999], [0, -180], [90, 0], [-90, 45], [-85.05, 0]]) {
    assert.ok(Math.abs(E.sample(dem, lat * D2R, lon * D2R) - Realism.sampleGlobalDem(dem, lat, lon)) < 1e-9, `${lat},${lon}`);
  }
  assert.ok(maxOldDiff < 1e-6, `no terrain change vs pre-80 sampler (max diff ${maxOldDiff} m)`);
});

test('cell-centred DEM: tiles now follow relief, old sampler would have diverged', () => {
  /* Moon/Mars-shaped grid: height*spacing == 180 => cell-centred. */
  const w = 8, h = 4, heights = Array.from({ length: w * h }, (_, k) => k * 100);
  const cell = { width: w, height: h, spacingDegrees: 45, heights };
  let diverged = 0;
  for (let lat = -89; lat <= 89; lat += 7) for (let lon = -180; lon < 180; lon += 11) {
    const got = E.sample(cell, lat * D2R, lon * D2R);
    assert.ok(Math.abs(got - Realism.sampleGlobalDem(cell, lat, lon)) < 1e-9, `unified at ${lat},${lon}`);
    if (Math.abs(got - oldSample(cell, lat * D2R, lon * D2R)) > 1) diverged++;
  }
  assert.ok(diverged > 0, 'old dual samplers really did disagree on cell-centred grids');
});

test('standalone fallback: no realism, sample still exact on shipped grid; null DEM is 0', () => {
  const saved = globalThis.UniverseRealism;
  delete globalThis.UniverseRealism;
  try {
    assert.equal(E.sample(null, 0, 0), 0);
    for (const [lat, lon] of [[28.6084, -80.6043], [27.988, 86.925], [-33.9, 18.4], [90, 0], [-90, 0]]) {
      assert.ok(Math.abs(E.sample(dem, lat * D2R, lon * D2R) - oldSample(dem, lat * D2R, lon * D2R)) < 1e-9,
        `fallback ${lat},${lon}`);
    }
  } finally { globalThis.UniverseRealism = saved; }
  assert.ok(Math.abs(E.sample(dem, 28.6084 * D2R, -80.6043 * D2R) -
    Realism.sampleGlobalDem(dem, 28.6084, -80.6043)) < 1e-9, 'delegation restored');
});

test('audit invariants: fallback globe suppressed, shared DEM/atlas, relief band + pinning', () => {
  const cont = read('universe-continuous-earth.js');
  const tiles = (read('universe-earth-tiles.js')+read('universe-earth-tiles-flight.js'));
  const app = read('app.js');
  /* No second globe behind complete tiled coverage. */
  assert.match(cont, /if\(!state\.tiles\)\{/);
  assert.match(cont, /globeFar:!!state\.globeFar,lodNear:state\.lodNear/); /* deep-local-156 far globe is LOD layer, not duplicate */
  /* One shared DEM fetch/parse and one shared atlas object. */
  assert.match(cont, /UniverseTerrain\.loadGlobal\('earth'\)/);
  assert.match(cont, /acquireShared\('assets\/tex\/earth_daymap_2k\.jpg','continuous-earth'\)/);
  assert.match(cont, /state\.globeFar\.material\.map=hi/); /* deep-local-156 one atlas object near+far */
  /* deep-local-80 residency accounting. */
  assert.match(cont, /tileResident:state\.tiles\?\.stats\?\.resident/);
  assert.match(cont, /reliefSampler:root\.UniverseRealism\?\.sampleGlobalDem\?'shared-global-dem':'local-fallback'/);
  assert.match(cont, /sampleGlobalDem\(d,lat\*180\/Math\.PI,lon\*180\/Math\.PI\)|shared\(d,lat\*180\/Math\.PI,lon\*180\/Math\.PI\)/);
  /* Tile residency caps + shed path that bounds co-residency. */
  assert.match(tiles, /maxResident=mobile\?112:224/);
  assert.match(tiles, /function shedResident\(target,budget\)/);
  assert.match(app, /angular residency/, 'distance LOD bounds co-residency (158)');
  /* Relief: earth/moon/mars only, topology shared, near-band only,
   * adopted Earth pinned (hence relief retained while far: gap). */
  assert.match(app, /if\(!\['earth','moon','mars'\]\.includes\(id\)\)return null;/);
  assert.match(app, /__reliefTopology/);
  assert.match(app, /const near=was\?altKm<3200:altKm<2500/);
  assert.match(app, /earthGroupReady\(\)/, 'one Earth group owns Earth, no destination cache pin');
  /* Observation has no continuous Earth: relief must stay. */
  const obs = JSON.parse(read('observation/manifest.json'));
  assert.ok(obs.excludeScripts.includes('universe-continuous-earth.js'));
  const sim = JSON.parse(read('simulation/manifest.json'));
  assert.ok(!sim.excludeScripts.includes('universe-continuous-earth.js'));
  assert.ok(!sim.excludeScripts.includes('universe-earth-tiles.js'));
});

test('co-residency arithmetic pinned (audit numbers)', () => {
  const tileVerts = 33 * 33 + 4 * 32;            /* grid + skirt ring */
  assert.equal(tileVerts, 1217);
  assert.equal(18 * tileVerts, 21906);           /* z2 roots + polar caps */
  assert.equal(361 * 181, 65341);                /* mobile relief 360x180 */
  assert.equal(721 * 361, 260281);               /* desktop relief / fallback globe */
  /* Mobile relief pos+normal bytes alone (uv/index shared topology). */
  assert.equal(65341 * 3 * 4 * 2, 1568184);
});
