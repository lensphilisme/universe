/* Polish10 — launch-vehicle + Dragon X/lander depth precompile,
 * painted nebula/galaxy sprites, Haumea irregular shape. Top finds:
 * warmup compiled main programs only so launch-vehicle depth variants
 * compiled at first shadow render (gate/separation/Heavy-switch/
 * context-restore); Dragon X and the generic lander were never
 * compiled at all (main + depth at first chase/close shadow);
 * galaxyTex painted a spiral stand-in for galaxies/clusters/bubbles
 * and three decorative nebula glows represented no object; Haumea
 * rendered as an 816 km sphere while its panel described a rugby
 * ball. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const Realism = require('../universe-realism.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

const THREE = { VSMShadowMap: 3, FrontSide: 0, BackSide: 1, DoubleSide: 2,
  MeshDepthMaterial: class { constructor() { this.type = 'MeshDepthMaterial'; this.depthPacking = 0; } },
  WebGLRenderTarget: class { constructor(w, h) { this.w = w; this.h = h; } dispose() { this.disposed = true; } } };

function mesh({ cast = true, transparent = false, side = 0, map = null, alphaTest = 0, name = 'm' } = {}) {
  const o = { isMesh: true, castShadow: cast, receiveShadow: true, visible: true, name,
    children: [], userData: {},
    geometry: { attributes: { position: {}, normal: {}, uv: {} } },
    material: { type: 'MeshStandardMaterial', side, transparent, map, alphaTest, visible: true },
    clone() { const c = { ...o, children: [], userData: { ...o.userData } }; return c; } };
  return o;
}
const rootOf = (...kids) => ({ children: kids });

test('shadowDepthProxies: casters-only vs pad-vehicle collection', () => {
  const caster = mesh({ cast: true, map: {} });
  const casterDup = mesh({ cast: true, map: {} });           // same depth state
  const alphaCaster = mesh({ cast: true, alphaTest: 0.5 });  // distinct variant
  const hiddenPart = mesh({ cast: false });                  // separation part, casts later
  const glass = mesh({ cast: false, transparent: true });    // never casts
  const plumeCaster = mesh({ cast: true, transparent: true }); // transparent caster still needs depth
  const root = rootOf(caster, casterDup, alphaCaster, hiddenPart, glass, plumeCaster);

  const seen = new Set();
  const dest = R.shadowDepthProxies(THREE, root, 2, seen);
  assert.equal(dest.length, 3, 'casters only, deduped by depth state (dup collapsed)');
  assert.ok(dest.every((p) => p.userData.shadowDepthProxy && p.userData.depthKey),
    'proxies marked for warmup RT compile');
  assert.ok(dest.every((p) => p.castShadow === false && p.receiveShadow === false && p.visible),
    'proxy itself never casts');
  assert.ok(dest.every((p) => p.material.type === 'MeshDepthMaterial'));
  assert.equal(R.shadowDepthProxies(THREE, root, 2, seen).length, 0,
    'session seen-set: shared variants collected once across vehicles');

  const padSeen = new Set();
  const pad = R.shadowDepthProxies(THREE, root, 2, padSeen, { castersOnly: false });
  /* caster(map) + alpha + hidden opaque (same key as plume? plume is
   * transparent, side 0, no map/alpha -> same depth key as hidden) */
  assert.equal(pad.length, 3, 'pad: opaque non-casters included, transparent non-caster (glass) skipped');
  const keys = pad.map((p) => p.userData.depthKey);
  assert.equal(new Set(keys).size, keys.length, 'no duplicate depth keys');
});

test('warmup compiles depth proxies sync under a render target, one per pump', async () => {
  const seen = new Set();
  const proxies = R.shadowDepthProxies(THREE,
    rootOf(mesh({ cast: true, map: {} }), mesh({ cast: true, alphaTest: 0.5 })), 2, seen);
  assert.equal(proxies.length, 2);
  const calls = [];
  let currentRT = 'canvas';
  const renderer = {
    getContext: () => ({ getExtension: () => ({}) }), // parallel available…
    compileAsync: async () => { calls.push(['async', currentRT]); },
    compile: (o) => { calls.push(['sync', currentRT, !!o.userData?.shadowDepthProxy]); },
    getRenderTarget: () => currentRT,
    setRenderTarget: (rt) => { currentRT = rt; },
  };
  const main = mesh({ cast: false });
  const w = R.createShaderWarmup(renderer, {}, {}, [main, ...proxies], () => true, { THREE });
  assert.equal(w.report().depthTotal, 2);
  assert.equal(w.report().complete, false);
  w.pump(); // main: parallel path
  await new Promise((r) => setTimeout(r, 0));
  {
    w.pump(); // depth 1
    w.pump(); // depth 2
    const depthCalls = calls.filter((c) => c[2]);
    assert.equal(depthCalls.length, 2, 'both depth proxies compiled');
    assert.ok(depthCalls.every((c) => c[0] === 'sync'),
      'depth never compileAsync (RT state must be captured)');
    assert.ok(depthCalls.every((c) => c[1] && c[1].w === 4 && c[1].h === 4),
      'depth compiled under the 4x4 RT like the shadow pass');
    assert.equal(currentRT, 'canvas', 'previous render target restored');
    assert.equal(w.report().depthCompiled, 2);
    assert.equal(w.report().complete, true);
    /* Context-restore force requeue recompiles depth too. */
    w.enqueue(proxies, { force: true });
    assert.equal(w.report().complete, false, 'force requeue re-queues depth proxies');
    w.pump(); w.pump();
    assert.equal(w.report().depthCompiled, 4);
  }
});

test('pad launch-vehicle depth joins warmup; Heavy switch enqueues side cores', () => {
  const warm = app.slice(app.indexOf('function launchDepthRoots'),
    app.indexOf('function beginLaunchAtPad'));
  assert.match(warm, /castersOnly:false/, 'hidden/pruned parts covered, not only current casters');
  assert.match(warm, /model\?\.heavy\?\.cores/, 'Heavy side core roots collected');
  assert.match(warm, /collectLaunchDepth\(L,heavyChosen\)/,
    'needed-only: Heavy depth only when Heavy chosen at warmup creation');
  assert.match(warm, /L\.effectWarmupObjects=\[\.\.\.effects,\.\.\.depthProxies\]/,
    'proxies retained in effectWarmupObjects (context-restore/return force requeue)');
  assert.match(warm, /createShaderWarmup\(.*,\{THREE\}\)/s, 'warmup gets THREE for RT compile');
  const sw = app.slice(app.indexOf("lcBind('lcVehicle'"), app.indexOf("lcBind('lcFollowCore'"));
  assert.match(sw, /enqueueLaunchDepth\(_L\)/, 'switching to Heavy enqueues side-core depth at the pad');
});

test('Dragon X and lander compile main+depth before first chase frame', () => {
  assert.match(app, /destinationDragonX=m;compileDragonXForDestination\(\);/,
    'Dragon X compiles staged right after load, before descent');
  assert.match(app, /if\(destinationDragonX\)\{compileDragonXForDestination\(\);return destinationDragonX;\}/,
    'already-loaded Dragon X retries an aborted compile');
  const ensure = app.slice(app.indexOf('function ensureDestinationLander'),
    app.indexOf('function ensureCapsuleChase'));
  assert.match(ensure, /makeLander\(THREE\)/);
  assert.match(ensure, /compileVehicleForDestination\('lander'/, 'lander main+depth compile');
  assert.match(app, /initial\.lander&&initial\.lander\.vehicle!=='dragon-x'\)ensureDestinationLander\(\)/,
    'lander created+compiled at transfer command, not first chase render');
  const renderSeg = app.slice(app.indexOf('function renderDestinationFrame'),
    app.indexOf('if(new URLSearchParams(location.search).has(\'destinationqa\'))window.UniverseCleanDragonOrbitCapture'));
  assert.ok(!/makeLander/.test(renderSeg),
    'no synchronous lander creation left in the render frame');
  const generic = app.slice(app.indexOf('function compileVehicleForDestination'),
    app.indexOf('function compileCapsuleForDestination'));
  assert.match(generic, /kind\+'-depth-compile-chunk-'/, 'staged depth steps for every vehicle');
  assert.match(generic, /heavyWindow\.acquire\(kind\+'-compile'\)/, 'heavy-window sequenced');
  assert.match(generic, /event\(kind\+'-compile'/, 'recorder proves compile ran per vehicle');
});

test('painted galaxy/nebula sprites deleted; real photos or honest marker', () => {
  assert.ok(!/function galaxyTex/.test(app), 'galaxy painter deleted');
  assert.ok(!/galaxyTex\(/.test(app), 'no painted spiral call sites');
  assert.ok(!/nebulaSprites/.test(app), 'decorative nebula glows deleted');
  assert.ok(!/SETTINGS\.nebula/.test(app), 'nebula-glow setting deleted with the glows');
  assert.ok(!/tglRow\('nebula'/.test(app), 'no toggle for a deleted effect');
  const deep = app.slice(app.indexOf('DEEP.forEach'), app.indexOf('FULL DEEP-SKY CATALOGUE'));
  assert.match(deep, /map:dotTex/, 'deep marker starts as navigation glow');
  assert.match(deep, /queuePlanetTexture\(dm\.img/, 'real telescope photo replaces the marker');
  assert.match(deep, /stylised navigation marker; no photo bundled/,
    'no-photo objects disclosed as markers, not painted stand-ins');
});

test('Haumea is the measured triaxial ellipsoid with its measured ring', () => {
  const h = Realism.BODIES.haumea;
  assert.deepEqual(h.axesKm, [1161, 852, 513], 'Ortiz et al. 2017 semi-axes a>b>c');
  assert.equal(h.radiusKm, 797.5, 'volume-equivalent radius (1595 km diameter)');
  const volR = Math.cbrt(1161 * 852 * 513);
  assert.ok(Math.abs(volR - h.radiusKm) < 1, `axes volume-equivalent radius ${volR.toFixed(1)} ≈ radiusKm`);
  assert.equal(h.equatorialRadiusKm, 1161, 'max radius for near/far culling');
  assert.equal(h.polarRadiusKm, 513);
  assert.match(app, /axesKm\[0\]\/physical\.radiusKm,physical\.axesKm\[2\]\/physical\.radiusKm,physical\.axesKm\[1\]\/physical\.radiusKm/,
    'geometry scaled x=a, y=c (spin/polar), z=b — same borrowed geometry in observatory, destination and sky');
  assert.match(app, /visRadiusFactor/, 'zoom/collision floor clears the long axis');
  assert.match(app, /\(2287-35\)\/797\.5/, 'ring inner edge: radius 2287 km, width 70 km');
  assert.match(app, /\(2287\+35\)\/797\.5/, 'ring outer edge');
  assert.match(app, /el\.id==='haumea'\?0\.5:/, 'measured ring opacity 0.5');
  assert.match(app, /2,322 × 1,704 × 1,026 km \(triaxial\)/, 'panel states the triaxial dimensions');
  const clear = app.slice(app.indexOf('function clearance'), app.indexOf('function landingBody'));
  assert.match(clear, /b\.axesKm/, 'clearance uses the triaxial surface radius, not a sphere');
});
