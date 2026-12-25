/* deep-local-197 merge: A+B preserved, stamp, close-zoom wider
 * cut without close quality cut (booster 1024 far tier, geometry
 * CPU force-upload of armed/culled prims, site eviction >30km).
 * Local only, no push. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('197 stamp everywhere', () => {
  assert.match(read('universe-build.js'), /2026-12-24-deep-local-198/);
  for (const f of ['index.html', 'simulation.html', 'observation.html', 'tools/shell.html'])
    assert.ok(read(f).includes('2026-12-24-deep-local-198'), f);
  for (const f of ['index.html', 'simulation.html', 'observation.html'])
    assert.ok(!read(f).includes('deep-local-196'), f + ' no stale stamp');
});

test('197 A+B markers preserved in source and bundle', () => {
  for (const f of ['app.js', 'simulation-app.js']) {
    const app = read(f);
    for (const m of ['_renderDest197', 'surfaceContact', 'canopyCollapse',
      'evictRootTextures197', 'lcVehicleTier197', 'lcSiteEvict197'])
      assert.ok(app.includes(m), f + ' ' + m);
  }
  const assets = read('lunx-assets.js');
  for (const m of ['reuploadResized197', 'forceUploadArmed197', 'evictRootTextures197'])
    assert.ok(assets.includes(m), m);
  assert.ok(read('universe-guidance.js').includes('surfaceContact'));
  assert.ok(read('universe-continuous-earth.js').includes('uCentre168'));
});

test('197 geometry force-upload releases armed CPU arrays', async () => {
  const ctx = { console, performance, URL, URLSearchParams, setTimeout, clearTimeout,
    location: { href: 'https://example.test/', search: '' },
    navigator: { userAgent: 'node' }, document: { getElementById: () => null } };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('lunx-assets.js'), ctx);
  const A = ctx.window.LunxAssets;
  /* Fake THREE + renderer: render() fires onUpload for every
   * attribute of cloned geometries, like a real draw. */
  class Scene { constructor() { this.children = []; } add(o) { this.children.push(o); } clear() { this.children = []; } }
  class PerspectiveCamera { constructor() { this.position = { set() {} }; this.layers = { enableAll() {} }; } }
  class WebGLRenderTarget { dispose() {} }
  class ShaderMaterial { dispose() {} }
  class Mesh { constructor(geometry, material) { this.geometry = geometry; this.material = material; this.layers = { set() {} }; } }
  const T = { Scene, PerspectiveCamera, WebGLRenderTarget, ShaderMaterial, Mesh };
  let renders = 0;
  A.setRenderer({ isWebGLRenderer: true,
    getContext: () => ({ isContextLost: () => false }),
    getRenderTarget: () => null, setRenderTarget() {},
    render(scene) { renders++;
      for (const o of scene.children)
        for (const a of Object.values(o.geometry.attributes)) a.onUploadCallback?.();
      if (scene.children[0]?.geometry.index) scene.children[0].geometry.index.onUploadCallback?.();
    } });
  const attr = n => ({ array: new Float32Array(n), count: n / 3, itemSize: 3,
    usage: 35044, onUpload(cb) { this.onUploadCallback = cb; } });
  const geom = { attributes: { position: attr(3000), normal: attr(3000), uv: attr(2000) },
    index: null, morphAttributes: {},
    boundingSphere: { radius: 1 }, boundingBox: {},
    userData: { v60StreamSource: { assembly: 'upper', key: 'k1', kind: 'lunx-upper-v60-gpu-candidate',
      meshopt: { attributes: { position: {}, normal: {}, uv: {} }, index: null } } },
    addEventListener() {} };
  geom.attributes.uv.itemSize = 2; geom.attributes.uv.count = 1000;
  const mesh = { geometry: geom, children: [], clone() {
      return { geometry: geom, children: [], layers: { set() {} },
        position: { set() {} }, quaternion: { identity() {} }, scale: { set() {} } }; } };
  const root = { children: [mesh] };
  const r = await A.stageGeometryCpu195(T, [root], { ignoreHold: true });
  assert.equal(r.armed, 1);
  assert.equal(r.forceUploaded, 1, 'armed geometry force-uploaded, not left culled');
  assert.ok(renders >= 1);
  assert.equal(geom.attributes.position.array.length, 0, 'CPU array released after upload');
  assert.equal(geom.userData.cpuRelease195.state, 'released');
  const rep = A.geometryCpuReport195();
  assert.equal(rep.released, 1);
  assert.equal(rep.armed, 0);
});

test('197 booster screen-pixel tier maths pinned in source', () => {
  const assets = read('lunx-assets.js');
  assert.match(assets, /88 px\/m/);
  assert.match(assets, /booster:vehicleTier196Level===0\?0:2/);
  assert.match(read('app.js'), /boosterDist>=66/);
});

test('197 booster small maps slice far, upper small never', async () => {
  const ctx = { console, performance, URL, URLSearchParams, setTimeout, clearTimeout,
    location: { href: 'https://example.test/', search: '' },
    navigator: { userAgent: 'node' }, document: { getElementById: () => null } };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('lunx-assets.js'), ctx);
  const A = ctx.window.LunxAssets;
  const uploads = [];
  A.setRenderer({ isWebGLRenderer: true, initTexture(t) { uploads.push(t.mipmaps[0]?.width); } });
  const mip = (w, b) => ({ width: w, height: w, data: { byteLength: b } });
  const mk = () => ({ isTexture: true, isCompressedTexture: true, userData: {},
    image: { width: 512, height: 512 }, source: { data: null },
    mipmaps: [mip(512, 400000), mip(256, 100000), mip(128, 25000)],
    dispose() {} });
  const booster = mk(), upper = mk();
  await A.stageUpload191([booster], () => ({ kind: 'lunx-booster-v60-gpu-candidate', hash: 'b1' }));
  await A.stageUpload191([upper], () => ({ kind: 'lunx-upper-v60-gpu-candidate', hash: 'u1' }));
  assert.deepEqual(uploads, [256, 512], 'booster small sliced, upper small full');
  assert.equal(booster.userData.gpuBytes191, 125000);
  assert.equal(upper.userData.gpuBytes191, 525000);
});

test('197 ISS benchmark: projectedPx angular diameter, strengths full in orbit', async () => {
  const { createRequire } = await import('node:module');
  const m = createRequire(import.meta.url)('../universe-continuous-earth.js');
  const orbit = m.photoState168(196000), iss = m.photoState168(400000);
  assert.ok(orbit.projectedPx > 2400 && orbit.projectedPx < 2460, orbit.projectedPx);
  assert.ok(iss.projectedPx > 2200 && iss.projectedPx < 2290, iss.projectedPx);
  for (const k of ['glintStrength','nightStrength','cloudStrength','shadowStrength'])
    assert.equal(orbit[k], 1, k);
  const src = read('universe-continuous-earth.js');
  assert.match(src, /diffuseColor\.a=\.98\*smoothstep\(\.08,\.52,cov198\)/, '198earth opaque cumulus cores'); assert.match(src,/D198\*2\.6/,'198earth broad sunglint lobe'); assert.match(src,/earth-photo-198earth/,'198earth cache key');
  assert.match(src, /197 wider headroom/, 'atlas promotion census gate');
  assert.match(read('universe-physical-atmosphere-flight.js'), /solar\*4\.2/, '197earth limb radiance');
});

test('197 cloud shell side: inward winding visible in orbit', async () => {
  const src = read('universe-continuous-earth.js');
  assert.match(src, /wantSide=h>6500\?T\.FrontSide:T\.BackSide/);
  assert.match(src, /cidx\.push\(a,b,a\+1,a\+1,b,b\+1\)/, '197orbit cloud outward winding (lit top in orbit)');
  assert.match(src, /uOrbitSky197/, '197earth disc skylight uniform');
  const { createRequire } = await import('node:module');
  const m = createRequire(import.meta.url)('../universe-continuous-earth.js');
  const m2 = m.photoState168(196000);
  assert.equal(m2.orbitSky197, 1, 'disc skylight full in orbit');
  assert.equal(m.photoState168(0).orbitSky197, 0, 'pad terrain untouched');
});

test('197 selective emissive bloom plume/entry, no composer', () => {
  assert.match(read('universe-flame.js'), /selective emissive bloom/);
  assert.match(read('universe-return-visual.js'), /selective entry bloom/);
  assert.doesNotMatch(read('universe-flame.js'), /UnrealBloomPass|EffectComposer/);
});
