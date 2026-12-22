import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';
import Runtime from '../universe-runtime.js';

/* Polish33: shadow-map / render-target residency. Production
   cinematic wiring executed headless with real THREE lights; the
   shadow "map" is a fake target recording dispose(), standing in
   for the GPU allocation three makes on first shadow render. */

const MiB = b => b / 1048576;

function loadCinematic(quality) {
  const sandbox = {
    window: {UniverseRuntime: {effects: () => quality, createShadowCadence: () => ({sample: () => false, report: () => ({})})}},
    console, screen: {width: 1920, height: 1080}, navigator: {}, innerWidth: 1920,
    location: {search: ''},
  };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL('../universe-orbital-env.js', import.meta.url), 'utf8'), sandbox); /* deep-local-78 split */
  vm.runInContext(readFileSync(new URL('../universe-cinematic.js', import.meta.url), 'utf8'), sandbox);
  return sandbox.window.UniverseCinematic;
}

function fakeMap(size) {
  return {width: size, height: size, disposed: 0, dispose() { this.disposed++; }};
}

function padFixture(quality) {
  const C = loadCinematic(quality);
  const group = new T.Group();
  const sun = new T.DirectionalLight(0xffffff, 2.4);
  sun.position.set(10, 20, 30);
  group.add(sun);
  const L = {padPos: new T.Vector3(0, 0, 0), lzPos: new T.Vector3(50, 0, 0),
    lunxRoot: new T.Group(), importedPad: new T.Group(),
    liveSiteEnv: {texture: {isTexture: true}, disposed: 0, dispose() { this.disposed++; }}};
  const scene = {environment: null, environmentIntensity: 1};
  const renderer = {shadowMap: {enabled: false, type: 0}, toneMappingExposure: 1,
    transmissionResolutionScale: 1, domElement: {width: 1920, height: 1080}};
  return {C, group, sun, L, scene, renderer};
}

test('governor shadows off releases the pad map; re-enable is lazy', async () => {
  let quality = {shadows: true, shadowSize: 2048, transmission: false, transmissionScale: .5, name: 'high'};
  const {C, group, sun, L, scene, renderer} = padFixture(quality);
  // live() reads effects() through window at call time; swap via closure object.
  await C.live(T, renderer, scene, group, L);
  assert.equal(sun.castShadow, true);
  assert.equal(sun.shadow.mapSize.x, 2048);
  sun.shadow.map = fakeMap(2048); // three allocates on first shadow render
  const map = sun.shadow.map;
  assert.equal(MiB(Runtime.shadowMapBytes(sun.shadow)), 32);
  // Deep auto step / performance preset: shadows off.
  quality.shadows = false; quality.shadowSize = 1024;
  C.updateLiveShadows(renderer, L, 1000, true, false);
  assert.equal(sun.castShadow, true, '157 cast state constant');
  assert.equal(sun.shadow.intensity, 0, 'governor off via intensity');
  assert.equal(map.disposed, 1, 'unsampled map released, not retained');
  assert.equal(sun.shadow.map, null);
  assert.equal(Runtime.shadowMapBytes(sun.shadow), 0, 'census reads the release');
  // Repeated off frames do not double-dispose.
  C.updateLiveShadows(renderer, L, 2000, true, false);
  assert.equal(map.disposed, 1);
  // Recovery: intensity back on, map stays null until three
  // reallocates at first shadow render (lazy, first visible need).
  quality.shadows = true;
  C.updateLiveShadows(renderer, L, 3000, true, false);
  assert.equal(sun.castShadow, true);assert.equal(sun.shadow.intensity, 1);
  assert.equal(sun.shadow.map, null, 'no eager reallocation');
  assert.equal(sun.shadow.needsUpdate, true);
});

test('endLive always releases map + PMREM env, even same-size prior', async () => {
  const quality = {shadows: true, shadowSize: 2048, transmission: false, transmissionScale: .5, name: 'high'};
  const {C, group, sun, L, scene, renderer} = padFixture(quality);
  sun.shadow.mapSize.set(2048, 2048); // prior size equals live size (old leak)
  await C.live(T, renderer, scene, group, L);
  assert.equal(scene.environment, L.liveSiteEnv.texture);
  sun.shadow.map = fakeMap(2048);
  const map = sun.shadow.map, env = L.liveSiteEnv;
  C.endLive(renderer, scene, L);
  assert.equal(map.disposed, 1, 'map released on mode exit');
  assert.equal(sun.shadow.map, null);
  assert.equal(env.disposed, 1, '24 MiB PMREM released on mode exit');
  assert.equal(L.liveSiteEnv, null);
  assert.equal(scene.environment, null, 'prior environment restored before disposal');
  assert.equal(L.liveSiteLighting, null);
  C.endLive(renderer, scene, L); // idempotent
  assert.equal(env.disposed, 1);
});

test('shared QA cinematicEnv is reused by live and not disposed by endLive', async () => {
  const quality = {shadows: true, shadowSize: 2048, transmission: false, transmissionScale: .5, name: 'high'};
  const {C, group, L, scene, renderer} = padFixture(quality);
  const shared = {texture: {isTexture: true}, disposed: 0, dispose() { this.disposed++; }};
  L.cinematicEnv = shared; L.liveSiteEnv = null;
  await C.live(T, renderer, scene, group, L);
  assert.equal(L.liveSiteEnv, shared, 'one PMREM object, not a second 24 MiB copy');
  assert.equal(scene.environment, shared.texture);
  C.endLive(renderer, scene, L);
  assert.equal(shared.disposed, 0, 'shared env survives endLive');
  assert.equal(L.liveSiteEnv, null);
});

test('releaseLiveShadowMap frees handoff residency, state untouched', async () => {
  const quality = {shadows: true, shadowSize: 2048, transmission: false, transmissionScale: .5, name: 'high'};
  const {C, group, sun, L, scene, renderer} = padFixture(quality);
  await C.live(T, renderer, scene, group, L);
  sun.shadow.map = fakeMap(2048);
  const map = sun.shadow.map;
  assert.equal(C.releaseLiveShadowMap(L), true);
  assert.equal(map.disposed, 1);
  assert.equal(sun.castShadow, true, 'cast state preserved: surface re-render reallocates');
  assert.equal(C.releaseLiveShadowMap(L), false, 'second release is a no-op');
  assert.equal(C.releaseLiveShadowMap(null), false);
  assert.equal(C.disposeShadowMap(null), false);
});

test('census arithmetic: MSAA transmission target and drawing buffer', () => {
  // r180 transmission target: samples 4, HalfFloat, mipmapped, depth.
  // Per px: resolved 8*4/3 + (8 colour + 4 depth)*4 samples = 58.67 B.
  const t = Runtime.transmissionTargetBytes(3840, 2160, .5); // 1920x1080 target
  assert.ok(Math.abs(MiB(t) - 116.0) < .1, `transmission ${MiB(t)} MiB`);
  assert.ok(Math.abs(MiB(Runtime.transmissionTargetBytes(1920, 1080, .5)) - 29.0) < .1);
  assert.equal(Runtime.transmissionTargetBytes(0, 1080, .5), 0);
  // Drawing buffer: polish32 8 B/px without MSAA; 36 B/px at 4 samples.
  assert.ok(Math.abs(MiB(Runtime.drawingBufferBytes(1920, 1080, 0)) - 15.8) < .1);
  assert.ok(Math.abs(MiB(Runtime.drawingBufferBytes(1920, 1080, 4)) - 71.2) < .1);
  assert.ok(Math.abs(MiB(Runtime.drawingBufferBytes(540, 1170, 4)) - 21.7) < .1);
  // renderTargetBytes: samples/mips only when present (old formula else).
  assert.equal(Runtime.renderTargetBytes({width: 256, height: 256, texture: {type: 1016}}), 256 * 256 * 12);
  const msaa = Runtime.renderTargetBytes({width: 1920, height: 1080, samples: 4, texture: {type: 1016, generateMipmaps: true}});
  assert.ok(Math.abs(MiB(msaa) - 116.0) < .1);
  // Shadow maps unchanged: 1024 = 8, 2048 = 32, 4096 = 128 MiB.
  for (const [size, mib] of [[1024, 8], [2048, 32], [4096, 128]])
    assert.equal(MiB(Runtime.shadowMapBytes({map: {width: size, height: size, texture: {type: 1009}}})), mib);
  // PMREM live env 1536x2048 HalfFloat depthless = 24 MiB; orbital 336x128.
  assert.equal(MiB(Runtime.renderTargetBytes({width: 1536, height: 2048, depthBuffer: false, texture: {type: 1016}})), 24);
  assert.ok(Math.abs(MiB(Runtime.renderTargetBytes({width: 336, height: 128, depthBuffer: false, texture: {type: 1016}})) - .33) < .01);
});

test('texel math: no production shadow map is sub-pixel (no right-size cut)', () => {
  // Texel size at subject vs screen pixel size at closest supported
  // view, 4K (2160 px tall). Texel > pixel everywhere => the map is
  // the limiting factor; shrinking it would cut visible quality.
  const texelCm = (frustumM, size) => frustumM / size * 100;
  const pixelCm = (distM, fovDeg, hPx) => 2 * distM * Math.tan(fovDeg * Math.PI / 360) / hPx * 100;
  assert.ok(texelCm(280, 2048) > pixelCm(30, 52, 2160), 'pad 2048: 13.7cm texel vs 1.4cm px close view');
  assert.ok(texelCm(280, 2048) > pixelCm(130, 52, 2160), 'pad wide view still texel-limited');
  assert.ok(texelCm(12, 1024) > pixelCm(7.9, 43, 2160), 'capsule 1024: 1.17cm vs 0.29cm px');
  assert.ok(texelCm(12, 1024) > pixelCm(7.9, 43, 1170), 'capsule phone view also texel-limited');
  assert.ok(texelCm(90, 1024) > pixelCm(13, 60, 2160), 'lander 1024: 8.8cm vs 0.7cm px');
});

test('app wiring pins: handoff + X-exit release, census buckets', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const handoff = app.slice(app.indexOf("name:'activate-transfer'"), app.indexOf("name:'engage-chase'"));
  assert.ok(handoff.includes('releaseLiveShadowMap'), 'pad map released at orbit handoff');
  const exit = app.slice(app.indexOf('function exitLaunch()'), app.indexOf('function exitLaunch()') + 3000);
  assert.ok(exit.includes('disposeShadowMap?.(worldSun.shadow)'), '157 one sun map released on X-exit');
  assert.ok(exit.includes('endLive(renderer,worldScene,lcSurf())'), '157 endLive pad release path');
  for (const f of ['transmissionTargetMiBEstimate', 'msaaExtraMiBEstimate', 'drawingBufferSamples',
    'orbitalEnvironmentTarget', 'transmissionTargetEstimate'])
    assert.ok(app.includes(f), `census field/wiring ${f}`);
  const cinematic = readFileSync(new URL('../universe-cinematic.js', import.meta.url), 'utf8');
  assert.ok(cinematic.includes('if(!wantShadows)disposeShadowMap(shadow)'), 'governor-off release wired');
  // Phone pad shadows still none: small-screen return before shadow setup.
  assert.ok(cinematic.indexOf('if(small)return;') < cinematic.indexOf('sun.castShadow=true; /* deep-local-157 cast state constant once live'), /* 157 */
    'small-screen return precedes pad shadow allocation');
});
