/* Polish32 shared textures + honest-complete census pins.
 * Executes production wiring headless: the registry in
 * universe-runtime.js, continuous-Earth attach/promotion against a
 * fake THREE, the LOD controller with registry-backed load/dispose
 * (the universe-integration.js contract), descent patch sharing,
 * and census byte arithmetic vs known dimensions. Source pins tie
 * app.js swap/evict sites to release-not-dispose. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Runtime = require('../universe-runtime.js');
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');

function fakeTex(url, w = 2048, h = 1024) {
  return { url, image: { width: w, height: h, src: 'https://example.test/' + url },
    anisotropy: 1, needsUpdate: false, disposed: 0,
    dispose() { this.disposed++; } };
}
const MiB = b => Math.round(b / 104857.6) / 10;

test('registry: one load, one object, dispose only at zero refs', async () => {
  const reg = Runtime.createSharedTextureRegistry();
  let loads = 0;
  const load = async () => { loads++; return fakeTex('assets/tex/earth_daymap_2k.jpg'); };
  const [a, b] = await Promise.all([
    reg.acquire('assets/tex/earth_daymap_2k.jpg', 'globe:earth', load),
    reg.acquire('assets/tex/earth_daymap_2k.jpg', 'continuous-earth', load),
  ]);
  assert.equal(a, b, 'same texture object for both consumers');
  assert.equal(loads, 1, 'second consumer adds no fetch/decode');
  assert.equal(reg.peek('/assets/tex/earth_daymap_2k.jpg?v=9'), a, 'key normalisation');
  assert.equal(reg.release(a, 'continuous-earth'), 'held');
  assert.equal(a.disposed, 0, 'promotion of one consumer cannot dispose the other\'s map');
  assert.deepEqual(reg.refs(a), ['globe:earth']);
  assert.equal(reg.release(a, 'globe:earth'), 'disposed');
  assert.equal(a.disposed, 1);
  assert.equal(reg.peek('assets/tex/earth_daymap_2k.jpg'), null, 'entry cleared for reload');
});

test('registry: budgeted disposeFn, hold/adopt, failure retry', async () => {
  const reg = Runtime.createSharedTextureRegistry();
  const tex = fakeTex('assets/tex/hires/earth-4k.jpg', 4096, 2048);
  await reg.acquire('assets/tex/hires/earth-4k.jpg', 'globe:earth', async () => tex);
  assert.equal(reg.hold(tex, 'surface-preset:earth'), true);
  assert.equal(reg.hold(fakeTex('x.jpg'), 'nobody'), false, 'unregistered borrow stays legacy');
  const queued = [];
  assert.equal(reg.release(tex, 'globe:earth', t => queued.push(t)), 'held');
  assert.equal(queued.length, 0, 'no budgeted dispose while surface binds it');
  assert.equal(reg.release(tex, 'surface-preset:earth', t => queued.push(t)), 'disposed');
  assert.deepEqual(queued, [tex], 'last release disposes through the budget queue');
  assert.equal(tex.disposed, 0, 'disposeFn owns the actual disposal');

  // Adopt: retained identity re-registers so later acquires share it.
  const kept = fakeTex('assets/tex/hires/moon-4k.jpg', 4096, 2048);
  assert.equal(reg.adopt(kept, kept.image.src, 'globe:moon'), true);
  let loads = 0;
  const again = await reg.acquire('assets/tex/hires/moon-4k.jpg', 'destination:moon',
    async () => { loads++; return fakeTex('dup.jpg'); });
  assert.equal(again, kept);
  assert.equal(loads, 0, 'adopted texture is shared, not reloaded beside itself');

  // Failed load clears the entry; a retry loads fresh.
  let attempts = 0;
  await assert.rejects(reg.acquire('assets/tex/earth_clouds_2k.jpg', 'globe:earth-clouds',
    async () => { attempts++; throw new Error('net'); }));
  const ok = await reg.acquire('assets/tex/earth_clouds_2k.jpg', 'continuous-earth-clouds',
    async () => { attempts++; return fakeTex('assets/tex/earth_clouds_2k.jpg'); });
  assert.ok(ok && attempts === 2, 'failure does not poison the URL');
});

/* --- continuous Earth production attach/promotion, fake THREE --- */
function fakeTHREE(loads) {
  class Vec { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    clone() { return new Vec(this.x, this.y, this.z); }
    set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} setScalar(v){return this.set(v,v,v);}
    add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z);} multiplyScalar(v){return this.set(this.x*v,this.y*v,this.z*v);} applyQuaternion(){return this;}
    sub(v) { return new Vec(this.x - v.x, this.y - v.y, this.z - v.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    toArray() { return [this.x, this.y, this.z]; } }
  class Geo { setAttribute() {} setIndex() {} computeVertexNormals() {} computeBoundingSphere() {} dispose() {} }
  class Mat { constructor(o) { Object.assign(this, o); } dispose() {} }
  class Obj { constructor(){this.children=[];this.parent=null;this.visible=true;this.position=new Vec();this.quaternion={identity(){return this;},copy(){return this;},setFromAxisAngle(){return this;}};this.scale=new Vec(1,1,1);this.layers={mask:1,set(n){this.mask=1<<n;}};this.userData={};} add(c){c.parent=this;this.children.push(c);return this;} updateMatrix(){} }
  class Mesh extends Obj { constructor(g, m) { super(); this.geometry = g; this.material = m; }
    updateMatrix() {} removeFromParent() {} }
  return {
    Vector3: Vec, Group: Obj, Quaternion: class { identity(){return this;} copy(){return this;} setFromAxisAngle(){return this;} }, BufferGeometry: Geo, Float32BufferAttribute: class {},
    Mesh, MeshStandardMaterial: Mat, MeshLambertMaterial: Mat,
    SRGBColorSpace: 'srgb', NoColorSpace: '', DoubleSide: 2, BackSide: 1, FrontSide: 0,
    TextureLoader: class { load(path, ok) { loads.push(path);
      const hi = /hires/.test(path);
      ok(fakeTex(path, hi ? 4096 : 2048, hi ? 2048 : 1024)); } },
  };
}

test('continuous Earth shares globe daymap/clouds; promotion releases, never disposes', async () => {
  const reg = Runtime.createSharedTextureRegistry();
  const loads = [];
  const T = fakeTHREE(loads);
  // Observatory globe loads first, exactly as at boot.
  const globeDay = await reg.acquire('assets/tex/earth_daymap_2k.jpg', 'globe:earth',
    async () => { loads.push('globe-day'); return fakeTex('assets/tex/earth_daymap_2k.jpg'); });
  const globeCloud = await reg.acquire('assets/tex/earth_clouds_2k.jpg', 'globe:earth-clouds',
    async () => { loads.push('globe-cloud'); const t = fakeTex('assets/tex/earth_clouds_2k.jpg'); t.anisotropy = 16; return t; });
  const atlas = fakeTex('assets/tex/hires/earth-clouds-4k.jpg', 4096, 2048);
  globalThis.UniverseRuntime = {
    sharedTextures: reg,
    queueTexture: run => run(),
    quality: () => ({ anisotropy: 8, name: 'high' }),
    hiresTextureFile: () => 'earth-4k.jpg',
    BASE_TEX_PRIORITY: { essential: 0, hires: 30 },
  };
  globalThis.UniverseTerrain = { loadGlobal: async () => ({ width: 2, height: 2, heights: [0, 0, 0, 0] }) };
  globalThis.UniverseCloudAtlas = { prepare: async () => atlas, report: () => ({ width: 2048 }) }; /* batch136 approach-only */
  delete globalThis.UniverseEarthTiles;
  delete globalThis.UniversePhysicalAtmosphere;
  delete globalThis.UniverseQueueTextureUpload;
  const CE = require('../universe-continuous-earth.js');
  const L = { padPos: new T.Vector3(0, 0, 0) };
  const group = { userData: {}, add() {} };
  const scene = { background: { setRGB() {} }, fog: null, add() {} };
  const state = await CE.attach(T, L, group, scene);
  assert.equal(state.atlas.texture, globeDay, 'continuous atlas IS the globe daymap object');
  assert.equal(state.atlas.shared, true);
  assert.ok(!loads.includes('assets/tex/earth_daymap_2k.jpg'), 'no second daymap fetch/decode');
  assert.ok(!loads.includes('assets/tex/earth_clouds_2k.jpg'), 'no second clouds fetch/decode');
  assert.equal(globeDay.anisotropy, 8, 'anisotropy raised to continuous want, never lowered');
  globalThis.__cloudAtlasAssigners.forEach(fn => fn(atlas)); // batch136 approach trigger assigns
  await new Promise(r => setImmediate(r));
  assert.equal(state.clouds.material.alphaMap, atlas, 'shared hires cloud atlas bound');
  assert.equal(globeCloud.disposed, 0, '2K clouds survive continuous release: globe still binds');
  assert.deepEqual(reg.refs(globeCloud), ['globe:earth-clouds']);

  // X-exit / mode-switch: attach again returns the same state, no reload.
  const before = loads.length;
  assert.equal(await CE.attach(T, L, group, scene), state);
  assert.equal(loads.length, before, 're-entry adds no loads');

  // Altitude promotion >25 km: hires acquired shared, daymap released.
  const cam = { position: new T.Vector3(0, 30000, 0), near: 0.3, far: 1000, updateProjectionMatrix() {} };
  state.updateAltitude(30000, 1766296800000); /* 157 one altitude update */
  await new Promise(r => setImmediate(r));
  assert.equal(state.atlas.high, true);
  assert.equal(state.atlas.texture.image.width, 4096);
  assert.equal(globeDay.disposed, 0, 'daymap survives continuous promotion: globe still binds');
  assert.deepEqual(reg.refs(globeDay), ['globe:earth']);
  assert.deepEqual(reg.refs(state.atlas.texture), ['continuous-earth']);
  // Globe promotion/eviction then releases the last daymap ref.
  assert.equal(reg.release(globeDay, 'globe:earth'), 'disposed');
  assert.equal(globeDay.disposed, 1);
  delete globalThis.UniverseRuntime;
  delete globalThis.UniverseTerrain;
  delete globalThis.UniverseCloudAtlas;
});

/* --- LOD controller with the integration registry contract --- */
import '../universe-lod.js';
const LOD = globalThis.UniverseLOD;

test('LOD low restore reuses shared base map; hires held by destination survives retreat', async () => {
  const reg = Runtime.createSharedTextureRegistry();
  const loads = [];
  const loadShared = (url, owner) => reg.acquire(url, owner,
    async () => { loads.push(url); return fakeTex(url, /hires/.test(url) ? 4096 : 2048, /hires/.test(url) ? 2048 : 1024); });
  const day = await loadShared('assets/tex/earth_daymap_2k.jpg', 'globe:earth');
  reg.hold(day, 'continuous-earth');
  const ctl = LOD.createController({
    loadTexture(url, onLoad, onError, body) {
      loadShared(url, 'globe:' + body.id).then(onLoad, onError);
    },
    disposeTexture(tex, body) { reg.release(tex, 'globe:' + body.id); },
    fetchJson(url, onOk) { onOk({ earth: { file: 'earth-4k.jpg', width: 4096 } }); },
    now: () => 0,
  });
  const b = { id: 'earth', name: 'Earth', kind: 'planet', radius: 1.55,
    material: { map: day, needsUpdate: false }, position: { x: 100, y: 0, z: 0 },
    lowUrl: 'assets/tex/earth_daymap_2k.jpg' };
  const cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0); // band 0, low: st.low acquires the same object
  await new Promise(r => setImmediate(r));
  assert.equal(b.material.map, day);
  assert.equal(loads.filter(u => u.includes('daymap')).length, 1, 'low restore did not reload the daymap');
  b.position = { x: 3, y: 0, z: 0 };
  ctl.update([b], cam, 100);
  ctl.update([b], cam, 800); // band 3 after hysteresis -> hires
  await new Promise(r => setImmediate(r));
  const hi = b.material.map;
  assert.equal(hi.image.width, 4096);
  assert.equal(day.disposed, 0, 'shared daymap survives globe hires promotion');
  reg.hold(hi, 'destination:earth');
  b.position = { x: 100, y: 0, z: 0 };
  ctl.update([b], cam, 900);
  ctl.update([b], cam, 1600); // retreat: hires released, low restored
  await new Promise(r => setImmediate(r));
  assert.equal(b.material.map, day, 'low tier is the original shared object again');
  assert.equal(hi.disposed, 0, 'hires survives retreat: destination still binds');
  assert.equal(reg.release(hi, 'destination:earth'), 'disposed');
  assert.equal(hi.disposed, 1);
});

/* --- descent patch: shared atlas bound, not cloned --- */
test('descent patch binds shared atlas under a ref; unregistered map keeps clone', async () => {
  const reg = Runtime.createSharedTextureRegistry();
  globalThis.UniverseRuntime = { sharedTextures: reg };
  globalThis.UniverseRealism = { BODIES: { moon: { radiusKm: 1737.4 } },
    sampleGlobalDem: () => 0 };
  require('../universe-descent-visual.js');
  const Descent = globalThis.UniverseDescentVisual;
  const loads = [];
  const T = fakeTHREE(loads);
  T.MeshLambertMaterial = class { constructor(o) { Object.assign(this, o); this.color = { copy() { return this; }, multiplyScalar() { return this; }, set() { return this; }, setScalar() { return this; } }; this.emissive = { set() {} }; } dispose() {} };
  const atlas = await reg.acquire('assets/tex/hires/moon-4k.jpg', 'globe:moon',
    async () => fakeTex('assets/tex/hires/moon-4k.jpg', 4096, 2048));
  atlas.clone = () => { throw new Error('clone must not happen for a shared atlas'); };
  const srcMat = { map: atlas, color: { copy() { return this; } } };
  const data = { positions: [0, 0, 0, 1, 0, 0, 0, 0, 1], uv: [0, 0, 1, 0, 0, 1], indices: [0, 1, 2] };
  const patch = Descent.makeTerrain(T, data, srcMat);
  patch.syncMaterial('moon', srcMat);
  assert.equal(patch.mesh.material.map, atlas, 'patch binds the shared object itself');
  assert.deepEqual(reg.refs(atlas).sort(), ['descent:moon', 'globe:moon']);
  assert.equal(reg.release(atlas, 'globe:moon'), 'held', 'globe promotion cannot free the patch map');
  patch.dispose();
  assert.equal(atlas.disposed, 1, 'last release (patch dispose) disposes');
  delete globalThis.UniverseRuntime;
  delete globalThis.UniverseRealism;
});

test('registered site photo shared between surface cache and descent patch', async () => {
  const reg = Runtime.createSharedTextureRegistry();
  globalThis.UniverseRuntime = { sharedTextures: reg, queueTexture: run => run(),
    BASE_TEX_PRIORITY: { approach: 1 } };
  globalThis.UniverseRealism = { BODIES: { mars: { radiusKm: 3389.5 } },
    sampleGlobalDem: () => 0 };
  globalThis.UniverseTerrain = { localPhotoSpec: async () =>
    ({ image: 'mars-hirise-site.png', source: 'HiRISE', span: 680, nativeMPerPixel: 0.25 }) };
  require('../universe-descent-visual.js');
  const Descent = globalThis.UniverseDescentVisual;
  const loads = [];
  const T = fakeTHREE(loads);
  T.MeshLambertMaterial = class { constructor(o) { Object.assign(this, o);
    this.color = { copy() { return this; }, multiplyScalar() { return this; }, set() { return this; }, setScalar() { return this; } };
    this.emissive = { set() {} }; } dispose() {} };
  T.DataTexture = class { constructor() {} dispose() {} };
  T.LinearFilter = 1006; T.ClampToEdgeWrapping = 1001; T.RGBAFormat = 1023;
  // Surface ground acquired the photo first (universe-terrain apply).
  const surfaceTex = await reg.acquire('assets/terrain/mars-hirise-site.png', 'surface-photo:mars',
    async () => { loads.push('surface'); return fakeTex('assets/terrain/mars-hirise-site.png', 2720, 2720); });
  const dem = { localSurvey: { albedo: 'mars-hirise-site.png', latitude: 18.44, longitude: 77.45 } };
  const patch = await Descent.makeRegisteredPhoto(T, 'mars', dem, { map: null, color: { copy() { return this; } } });
  assert.ok(patch, 'photo patch built');
  assert.equal(patch.mesh.material.map, surfaceTex, 'descent patch binds the surface photo object');
  assert.deepEqual(loads, ['surface'], 'no second 37.6 MiB photo decode');
  patch.dispose();
  assert.equal(surfaceTex.disposed, 0, 'patch dispose releases only its ref');
  assert.equal(reg.release(surfaceTex, 'surface-photo:mars'), 'disposed');
  delete globalThis.UniverseRuntime;
  delete globalThis.UniverseRealism;
  delete globalThis.UniverseTerrain;
});

/* --- census arithmetic vs known dimensions --- */
test('census bytes: shadow maps, render targets, drawing buffer, CPU images', () => {
  // 2048 shadow map: RGBA8 + depth = 8 B/px = 32 MiB; VSM adds mapPass.
  const shadow = { map: { width: 2048, height: 2048, texture: { type: 1009 } } };
  assert.equal(MiB(Runtime.shadowMapBytes(shadow)), 32);
  shadow.mapPass = { width: 2048, height: 2048, texture: { type: 1009 } };
  assert.equal(MiB(Runtime.shadowMapBytes(shadow)), 64);
  assert.equal(Runtime.shadowMapBytes({ map: null }), 0);
  assert.equal(Runtime.shadowMapBytes(null), 0);
  // 4096 shadow map (pad sun, non-wide screens) = 128 MiB.
  assert.equal(MiB(Runtime.shadowMapBytes({ map: { width: 4096, height: 4096, texture: { type: 1009 } } })), 128);
  // PMREM-style HalfFloat target 256x256: (8+4) B/px.
  assert.equal(Runtime.renderTargetBytes({ width: 256, height: 256, texture: { type: 1016 } }), 256 * 256 * 12);
  assert.equal(Runtime.renderTargetBytes({ width: 256, height: 256, texture: { type: 1016 }, depthBuffer: false }), 256 * 256 * 8);
  assert.equal(Runtime.renderTargetBytes({ width: 512, height: 512, texture: { type: 1009 }, isWebGLCubeRenderTarget: true }), 512 * 512 * 6 * 8);
  assert.equal(Runtime.renderTargetBytes(null), 0);
  // CPU decoded image: 2048x1024 RGBA8 = 8 MiB (GPU mipmapped is 10.7).
  assert.equal(MiB(Runtime.cpuImageBytes(fakeTex('a.jpg'))), 8);
  // Render-target texture image is a plain {width,height}: no CPU copy.
  assert.equal(Runtime.cpuImageBytes({ image: { width: 256, height: 256 } }), 0);
  // DataTexture / compressed mip data counted at byteLength.
  assert.equal(Runtime.cpuImageBytes({ mipmaps: [{ data: new Uint8Array(1000) }, { data: new Uint8Array(250) }] }), 1250);
  assert.equal(Runtime.cpuImageBytes({ image: { width: 4, height: 4, data: new Uint8Array(64) } }), 64);
  assert.equal(Runtime.cpuImageBytes(null), 0);
});

/* --- app.js wiring pins --- */
test('app swap/evict sites release shared textures instead of disposing', () => {
  assert.match(app, /acquireSharedTexture\(TEX\[key\],'globe:'\+key,undefined,true\)/, 'base maps acquired shared inside scheduler slot');
  assert.match(app, /acquireSharedTexture\(TEX_CLOUDS,'globe:earth-clouds'\)/);
  assert.match(app, /releaseSharedTexture\(old,'globe:'\+key\)/, 'promoteHiTex releases replaced base map');
  assert.match(app, /releaseSharedTexture\(hiresTex,'globe:'\+key,true\)/, 'eviction budgeted at zero refs');
  assert.match(app, /releaseSharedTexture\(old,'globe:earth-clouds'\)/, 'cloud atlas releases 2K ref');
  assert.match(app, /acquireSharedTexture\('assets\/tex\/hires\/'\+tier\.file,'destination:'\+id/);
  assert.match(app, /releaseSharedTexture\(d\.texture,'destination:'\+d\.id\)/);
  assert.doesNotMatch(app, /loadHiresManifest\(\)\.then\(function\(r\)\{if\(!r\.ok\)/,
    'polish31 double-parse that killed promoteHiTex is gone');
  // Census fields present, existing semantics untouched.
  for (const f of ['shadowMapMiBEstimate', 'renderTargetMiBEstimate', 'drawingBufferMiBEstimate',
    'cpuImageMiBEstimate', 'residencyTotalMiBEstimate', 'duplicateTextureMiBEstimate',
    'censusFlightTextureMiBEstimate'])
    assert.ok(app.includes(f), 'census field ' + f);
  const cont = read('universe-continuous-earth.js');
  assert.match(cont, /acquireShared\('assets\/tex\/earth_daymap_2k\.jpg','continuous-earth'\)/);
  assert.match(cont, /releaseShared\(old,'continuous-earth',oldShared\)/);
  const integ = read('universe-integration.js');
  assert.match(integ, /sharedTextures\.acquire\(url,'globe:'\+body\.id,load\)/);
  assert.match(integ, /sharedTextures\.release\(tex,'globe:'\+body\.id\)/);
});
