/* deep-local-196: geometry CPU release eligibility/address/derived
 * fix (195 merged constrained armed0/skipped2387), desktop+
 * constrained enable with restore, upper/pad audit, vehicle texture
 * distance tiers (4096 far->2048, full close). Local only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

function loadAssets(search = '') {
  const ctx = { console, performance, URL, URLSearchParams, setTimeout, clearTimeout,
    location: { href: 'https://example.test/', search },
    navigator: { userAgent: 'node' }, document: { getElementById: () => null } };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('lunx-assets.js'), ctx);
  ctx.window.LunxAssets.__ctx = ctx;
  return ctx.window.LunxAssets;
}
const attr = (arr, itemSize, usage = 35044) => ({ array: arr, itemSize,
  count: arr.length / itemSize, usage, version: 0, onUploadCallback: null,
  onUpload(cb) { this.onUploadCallback = cb; },
  set needsUpdate(v) { if (v) this.version++; } });
function fakeGeometry(assembly = 'booster', kind = 'lunx-booster-v60-gpu-candidate') {
  const position = attr(new Float32Array(3000), 3);
  const normal = attr(new Float32Array(3000), 3);
  const index = attr(new Uint32Array(3000), 1);
  return { attributes: { position, normal }, index, morphAttributes: {},
    boundingSphere: { radius: 10 }, boundingBox: { min: {}, max: {} },
    userData: { v60StreamSource: { assembly, key: assembly === 'pad' ? 'pad:1:0' : '1:root.0', kind,
      direct: null, meshopt: { attributes: { position: {}, normal: {} }, index: {} } } },
    _listeners: {}, addEventListener(k, fn) { this._listeners[k] = fn; } };
}

test('196 eligibility: upper/pad admitted, derived kept, instanced ok, skinned/morph out', () => {
  const A = loadAssets();
  assert.equal(A.geometryEligible195(fakeGeometry('upper', 'lunx-upper-v60-gpu-candidate'), null).ok, true);
  assert.equal(A.geometryEligible195(fakeGeometry('pad', 'launchpad-far1024-gpu-candidate'), null).ok, true);
  const derived = fakeGeometry();
  derived.attributes.hardwareFinish = attr(new Float32Array(4000), 4, 35048);
  const e = A.geometryEligible195(derived, { instanced: true });
  assert.equal(e.ok, true, 'derived instanced stream does not reject');
  assert.deepEqual([...e.derived], ['hardwareFinish']);
  assert.equal(e.bytes, 36000, 'derived bytes not counted as released');
  assert.equal(A.geometryEligible195(fakeGeometry(), { skinned: true }).ok, false);
  const skin = fakeGeometry(); skin.attributes.skinIndex = attr(new Uint16Array(4000), 4);
  assert.equal(A.geometryEligible195(skin, null).reason, 'skinned-attributes');
  const morph = fakeGeometry(); morph.morphAttributes = { position: [attr(new Float32Array(3000), 3)] };
  assert.equal(A.geometryEligible195(morph, null).ok, false);
  /* Shared-backing view admitted (sliced on arm). */
  const shared = fakeGeometry();
  shared.attributes.position = attr(new Float32Array(new ArrayBuffer(48000), 12000, 3000), 3);
  assert.equal(A.geometryEligible195(shared, null).ok, true);
  /* Small geometry threshold 4096. */
  const small = fakeGeometry();
  small.attributes.position = attr(new Float32Array(600), 3);
  small.attributes.normal = attr(new Float32Array(600), 3);
  small.index = attr(new Uint32Array(600), 1);
  assert.equal(A.geometryEligible195(small, null).ok, true, '7200 B over 4096');
});

test('196 staging: desktop enabled, slice-on-arm, release, skip reasons, audit', async () => {
  const A = loadAssets();
  const g = fakeGeometry('upper', 'lunx-upper-v60-gpu-candidate');
  g.attributes.position = attr(new Float32Array(new ArrayBuffer(48000), 12000, 3000), 3);
  g.attributes.hardwareFinish = attr(new Float32Array(4000), 4, 35048);
  const bad = fakeGeometry('upper', 'lunx-upper-v60-gpu-candidate');
  bad.userData.v60StreamSource.meshopt = null;
  const root = { children: [{ geometry: g, children: [] }, { geometry: bad, children: [] }] };
  const audit = A.geometryAudit196({ lunx: root });
  assert.equal(audit.roots.lunx.geometries, 2);
  assert.ok(audit.roots.lunx.hist.some(h => h.k.startsWith('ELIGIBLE|upper/meshopt')));
  assert.ok(audit.roots.lunx.hist.some(h => h.k.startsWith('meshopt-address-missing')));
  const report = await A.stageGeometryCpu195(null, [root], {});
  assert.equal(report.armed, 1, 'desktop (node UA) staging enabled');
  assert.equal(g.attributes.position.array.byteOffset, 0, 'shared backing sliced exact');
  assert.equal(g.attributes.position.array.buffer.byteLength, 12000);
  for (const a of [g.attributes.position, g.attributes.normal, g.index]) a.onUploadCallback();
  assert.equal(g.attributes.position.array.length, 0, 'package CPU released');
  assert.equal(g.attributes.position.count, 1000, 'draw count preserved');
  assert.equal(g.attributes.hardwareFinish.array.length, 4000, 'derived stream kept resident');
  const rep = A.geometryCpuReport195();
  assert.equal(rep.released, 1);
  assert.equal(rep.skipReasons196['meshopt-address-missing'], 1);
  assert.ok(rep.sliced196 >= 1);
  /* Opt-out. */
  const A2 = loadAssets('?geomcpu=0');
  const r2 = await A2.stageGeometryCpu195(null, [root], {});
  assert.equal(r2.skipped, 'opt-out');
});

test('196 meshopt address: custom semantic derived, skin semantics mapped', () => {
  const A = loadAssets();
  const g = fakeGeometry();
  g.attributes._custom = attr(new Float32Array(1000), 1);
  const json = { meshes: [{ primitives: [{ mode: 4,
      attributes: { POSITION: 0, NORMAL: 1, _CUSTOM: 2, JOINTS_0: 3 }, indices: 4 }] }],
    accessors: [
      { type: 'VEC3', componentType: 5126, count: 1000, bufferView: 0, byteOffset: 0 },
      { type: 'VEC3', componentType: 5126, count: 1000, bufferView: 1, byteOffset: 0 },
      { type: 'SCALAR', componentType: 5126, count: 1000, bufferView: 2, byteOffset: 0 },
      { type: 'VEC4', componentType: 5123, count: 1000, bufferView: 3, byteOffset: 0 },
      { type: 'SCALAR', componentType: 5125, count: 3000, bufferView: 4, byteOffset: 0 }],
    bufferViews: [12, 12, 4, 8, 4].map((s, i) => ({ byteStride: s,
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: i * 100, byteLength: 50,
        mode: 'ATTRIBUTES', byteStride: s, count: 1000 } } })) };
  const F32 = vm.runInContext('Float32Array', A.__ctx), U32 = vm.runInContext('Uint32Array', A.__ctx), U16 = vm.runInContext('Uint16Array', A.__ctx);
  g.attributes.position.array = new F32(3000); g.attributes.normal.array = new F32(3000);
  g.index.array = new U32(3000);
  g.attributes.skinIndex = attr(new U16(4000), 4);
  const mesh = { geometry: g };
  const parser = { json, associations: new Map([[mesh, { meshes: 0, primitives: 0 }]]) };
  const addr = A.meshoptGeometry195(parser, mesh);
  assert.ok(addr, 'custom semantic does not void address');
  assert.ok(addr.attributes.position && addr.attributes.skinIndex);
  assert.equal(addr.attributes._custom, undefined);
});

test('196 wiring: pad marking/restore, tier trigger, stamp', () => {
  const assets = read('lunx-assets.js'), app = read('app.js');
  assert.match(assets, /assembly:'pad',key:'pad:'/);
  assert.match(assets, /reloadPadGeometry196/);
  assert.match(assets, /vehicleTier196Register\(tex,address\)/);
  assert.match(assets, /setVehicleTextureTier196/);
  assert.match(app, /__geometryRoots196/);
  assert.match(app, /setVehicleTextureTier196\?\.\(0[,)]/); /*197 per-assembly arg*/
  assert.match(app, /setVehicleTextureTier196\?\.\(1[,)]/);
  assert.match(read('universe-build.js'), /2026-12-24-deep-local-198/); /*197 merge stamp*/
  for (const f of ['simulation-app.js'])
    assert.match(read(f), /__geometryRoots196/, f);
});

test('196 backing slice-all + live PMREM tier wiring', async () => {
  const A = loadAssets();
  const small = fakeGeometry('site', 'lunx-site-v60-far1024-gpu-candidate');
  small.userData.v60StreamSource.meshopt = { attributes: { position: {}, normal: {} }, index: {} };
  small.attributes.position = attr(new Float32Array(new ArrayBuffer(48000), 12000, 300), 3);
  small.attributes.position.count = 100;
  await A.stageGeometryCpu195(null, [{ children: [{ geometry: small, children: [] }] }], {});
  assert.equal(small.attributes.position.array.byteOffset, 0);
  assert.equal(small.attributes.position.array.buffer.byteLength, 1200, 'backing freed for ineligible sibling');
  const cine = read('universe-cinematic.js');
  assert.match(cine, /liveEnvTier196/);
  assert.match(cine, /envfull/);
});

test('196 entry residency: 4K atlas/cloud caps, CPU release, width guard', () => {
  const app = read('app.js'), cont = read('universe-continuous-earth.js');
  assert.match(app, /cloud atlas 4K tier/);
  assert.match(app, /releaseOrdinary192\?\.\(tex,'assets\/tex\/hires\/'\+item\.file\)/);
  assert.match(app, /hires detail 4K cap/);
  assert.match(app, /half-screen guard/);
  assert.match(cont, /hiresTextureFile\('earth',\{limit:4096\}\)/);
  assert.match(cont, /hires JPG CPU release/);
});

test('196 shadow cap + late-clone procedural rebind wiring', () => {
  const app = read('app.js'), assets = read('lunx-assets.js'), rt = read('universe-runtime.js');
  assert.match(rt, /wider over the 500 gate: shadow map/);
  assert.match(app, /late-clone procedural re-bind/);
  assert.match(assets, /re-bind passes \(late material clones\)/);
});
