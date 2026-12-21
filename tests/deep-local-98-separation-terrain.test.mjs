/* deep-local-98 separation/terrain audit gaps (local only,
 * headless; owner device verdict governs). Reproduced first:
 *  - Realism: separationKm('constructor','earth') was NaN (not
 *    null), orbitBounds/orbitState all-NaN, localPatch crashed on
 *    inherited/unknown body and allocated n*n unbounded,
 *    sampleGlobalDem(NaN) returned NaN heights into geometry,
 *    jumpStep NaN/Infinity dt airborne NaN forever, clampAltitude
 *    NaN eye, apparentPx fov 360/-60 huge/negative pixels.
 *  - Descent visual: surface('constructor') NaN vector,
 *    surface('nope') threw, patchData n unbounded.
 *  - Terrain: lodBand(NaN) demanded full detail (band 3),
 *    loadGlobal('constructor') fetched a function string,
 *    load(id) interpolated unchecked ids into path/cache,
 *    fillRegionNoData looped over claimed area beyond buffer,
 *    tileIndex N unbounded + cache growth, photoSpecs unbounded.
 *  - Earth tiles: tileFor/bounds NaN addresses, tileIndex/UV N
 *    unbounded, warpBudget(Infinity) returned Infinity warp.
 *  - Env: eclipseShadow NaN craft read as full sun (fail-open),
 *    pointShadowFactor null bodies threw / NaN point full sun,
 *    scattering wavelength list unbounded.
 *  - LOD: bandFor(Infinity,Infinity) full detail (NaN ratio).
 *  - Orbital env: NaN radiance; NaN dir/sun/solar defeated the
 *    PMREM cache and regenerated every frame.
 * Finite goldens bit-identical; no quality cut (invalid input
 * takes the conservative tier, legitimate detail unchanged). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
globalThis.window = globalThis;
const R = require('../universe-realism.js');
require('../universe-descent-visual.js');
require('../universe-terrain.js');
require('../universe-env.js');
require('../universe-lod.js');
require('../universe-orbital-env.js');
const DV = globalThis.UniverseDescentVisual;
const Terrain = globalThis.UniverseTerrain;
const Env = globalThis.UniverseEnv;
const LOD = globalThis.UniverseLOD;
const Orbital = globalThis.UniverseOrbitalEnv;
const Tiles = require('../universe-earth-tiles.js');
const CE = require('../universe-continuous-earth.js');
const dem = { width: 8, height: 5, spacingDegrees: 36,
  heights: Array.from({ length: 40 }, (_, i) => i * 10 - 100) };

test('98 realism goldens bit-identical', () => {
  assert.equal(R.separationKm('earth', 'moon'), 384400);
  assert.equal(R.separationKm('moon', 'mars'), 272646066.3395969);
  assert.deepEqual(R.orbitBounds('moon'), { minKm: 1790.243,
    maxKm: 30762.038699092027, defaultKm: 5212.200000000001 });
  const st = R.orbitState('moon', 10000);
  assert.equal(st.altitudeKm, 8262.6);
  assert.equal(st.angularDeg, 20.01068447194742);
  assert.equal(st.velocityKmS, 0.7001999714367317);
  assert.equal(R.sampleGlobalDem(dem, 10, 20), 77.22222222222223);
  assert.deepEqual(R.jumpStep(1.62, 2, 3, 0.5),
    { h: 3.2975, v: 2.19, grounded: false });
  assert.equal(R.clampAltitude(100, 50), 101.7);
  assert.equal(R.apparentPx(0.5, 800, 60), 6.046036250161978);
  assert.equal(R.localPatch(dem, 0, 0, 680, 5, 'earth')
    .baseElevationM, 95);
});

test('98 realism inherited/NaN/unbounded fail closed', () => {
  assert.equal(R.separationKm('constructor', 'earth'), null);
  assert.equal(R.orbitBounds('constructor'), null);
  assert.equal(R.orbitState('__proto__', 10000), null);
  assert.equal(R.sampleGlobalDem(dem, NaN, 0), null);
  assert.equal(R.sampleGlobalDem({ width: 0, height: 0, heights: [] },
    0, 0), null);
  assert.ok(Number.isFinite(R.jumpStep(9.8, 1, 5, NaN).h));
  assert.ok(Number.isFinite(R.jumpStep(9.8, 1, 5, Infinity).v));
  assert.equal(R.clampAltitude(NaN, 100), 100);
  assert.ok(R.apparentPx(10, 800, 360) >= 0);
  assert.ok(R.apparentPx(10, 800, -60) >= 0);
  assert.equal(R.localPatch(dem, 0, 0, 680, Infinity, 'earth'), null);
  assert.equal(R.localPatch(dem, 0, 0, 680, 5, 'constructor'), null);
});

test('98 descent visual: unknown body null, golden intact', () => {
  assert.deepEqual(DV.surface('moon', dem, 10, 20),
    [1608479.3145582878, 301820.2918640364, -585438.5929321204]);
  assert.equal(DV.surface('constructor', dem, 0, 0), null);
  assert.equal(DV.surface('nope', dem, 0, 0), null);
  assert.equal(DV.surface('moon', dem, NaN, 0), null);
  assert.equal(DV.patchData('moon', dem, 0, 0, 1000, Infinity), null);
  assert.equal(DV.patchData('moon', dem, 0, 0, NaN, 65), null);
});

test('98 terrain: invalid LOD is globe-only, bounds held', async () => {
  const Rm = 3389500;
  assert.equal(Terrain.lodBand(50 * Rm, Rm), 1);
  assert.equal(Terrain.lodBand(2 * Rm, Rm), 3);
  assert.equal(Terrain.lodBand(NaN, Rm), 0);
  assert.equal(Terrain.lodBand(Infinity, Infinity), 0);
  assert.equal(await Terrain.loadGlobal('constructor'), null);
  assert.equal(await Terrain.load('../secret'), null);
  assert.equal(Terrain.fillRegionNoData(new Uint8Array(16),
    100000, 100000), 0);
  assert.throws(() => Terrain.tileIndex({}, 1e9), /Invalid tile grid/);
});

test('98 earth tiles goldens + invalid addresses', () => {
  assert.deepEqual(Tiles.tileFor(0.5, -1.2, 15), { z: 15, x: 10125, y: 13660 });
  assert.deepEqual(Tiles.bounds(15, 100, 200), {
    west: -3.122417893741223, east: -3.122226146142737,
    north: 1.4810499363301872, south: 1.4810327491258637 });
  assert.equal(Tiles.longitudeGap(3, -1, 1), 2);
  assert.deepEqual(Tiles.warpBudget(50), { warp: 50, errorScale: 1.5,
    concurrency: 2, buildPerTick: 2, admission: 24 });
  assert.equal(Tiles.warpBudget(Infinity).admission, 6);
  assert.throws(() => Tiles.tileFor(0, 0, NaN), /Invalid tile address/);
  assert.throws(() => Tiles.bounds(Infinity, 0, 0), /Invalid tile address/);
  assert.throws(() => Tiles.tileIndex({}, 1e9), /Invalid tile grid/);
  assert.throws(() => Tiles.tileImageryUv({}, NaN), /Invalid tile grid/);
});

test('98 continuous earth: NaN sample is datum, depth golden', () => {
  assert.equal(CE.sample(dem, NaN, 0), 0);
  assert.ok(Number.isFinite(CE.sample(dem, 0.2, 0.3)));
  assert.equal(CE.depthNear(10000, 100), 8);
  assert.deepEqual(CE.local(NaN, 0), [0, 0, 0]);
  assert.deepEqual(CE.oceanCutoutPlanes([0, 0, 0],
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]], Infinity, 10), []);
});

test('98 env shadow fail-closed, goldens intact', () => {
  const g = Env.eclipseShadow({ sunPosition: [149597870, 0, 0],
    bodyPosition: [0, 0, 0], spacecraftPosition: [-10000, 1000, 0],
    bodyRadius: 6371, sunRadius: 695700 });
  assert.equal(g.factor, 0);
  assert.equal(g.state, 'umbra');
  assert.equal(g.umbraRadius, 6324.9212022203255);
  assert.equal(g.separationDeg, 5.710210164467963);
  assert.equal(Env.eclipseShadow(
    { spacecraftPosition: [NaN, 0, 0] }).factor, 0);
  assert.equal(Env.pointShadowFactor([110000, 0, 0],
    [{ id: 'earth', centreKm: [100000, 0, 0], radiusKm: 6371 }], null),
    0.8066354541486525);
  assert.equal(Env.pointShadowFactor([NaN, 0, 0],
    [{ id: 'earth', centreKm: [100000, 0, 0], radiusKm: 6371 }], null), 0);
  assert.equal(Env.pointShadowFactor([0, 0, 0], null, null), 1);
  assert.deepEqual(Env.scatteringCoefficients({}).tauTotal,
    [0.06699376071378321, 0.13333726682394997, 0.2923845465815787]);
  assert.equal(Env.scatteringCoefficients(
    { wavelengthsNm: Array.from({ length: 10000 }, () => 550) })
    .tauTotal.length, 64);
});

test('98 lod + orbital env invalid input', () => {
  assert.equal(LOD.bandFor(50, 1), 1);
  assert.equal(LOD.bandFor(10, 1), 2);
  assert.equal(LOD.bandFor(2, 1), 3);
  assert.equal(LOD.bandFor(Infinity, Infinity), 0);
  assert.equal(LOD.bandFor(NaN, 1), 0);
  assert.deepEqual(Orbital.planetRadiance([NaN, 0, 0], [1, 0, 0], 0.5,
    [1, 0, 0], [0.2, 0.3, 0.4], 1), [0, 0, 0]);
  assert.equal(Orbital.orbitalEnvironment(null, 'earth', [NaN, 0, 0],
    [1, 0, 0], 0.5, 1), null);
  assert.match(read('tools/shell.html'), /2026-12-20-deep-local-150/);
});
