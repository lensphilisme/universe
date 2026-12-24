import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as T from '../lib/three-r180/build/three.module.js';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('192 procedural KTX2 bake manifest: codec per slot, dims, levels', () => {
  const m = JSON.parse(read('assets/tex/proc192/manifest.json'));
  assert.equal(m.totals.files, 129);
  for (const [file, v] of Object.entries(m.files)) {
    const b = fs.readFileSync(new URL('../assets/tex/proc192/' + file, import.meta.url));
    assert.equal(b.subarray(0, 4).toString('latin1'), '\xabKTX', file);
    assert.equal(b.readUInt32LE(20), v.width, file);
    assert.equal(b.readUInt32LE(24), v.height, file);
    assert.equal(b.readUInt32LE(44), v.slot === 'normalMap' ? 2 : 1, file + ' UASTC normal / ETC1S albedo+roughness');
    assert.ok(b.readUInt32LE(40) > 1, file + ' mips');
    assert.equal(b.length, v.fileBytes, file);
  }
  for (const id of ['vehicle-tank', 'vehicle-shield', 'vehicle-legacy-paint', 'vehicle-trunk-solar',
    'cabin-fabric', 'cabin-liner', 'road-sand', 'road-shoulder', 'road-concrete', 'road-gravel'])
    assert.ok(Object.keys(m.files).some(f => f.startsWith(id + '-')), id);
});

test('192 procedural wiring: generator fallback + bind at every dressing site', () => {
  const assets = read('lunx-assets.js'), vehicle = read('universe-vehicle-detail.js'),
    cabin = read('universe-cabin-hero.js'), road = read('universe-road-materials.js'), app = read('app.js');
  assert.match(assets, /proceduralSet192/);
  assert.match(assets, /identity: never clobber a later edit/);
  assert.match(assets, /configure \(wrap\/anisotropy\/transform\) BEFORE staged upload/);
  assert.match(vehicle, /proceduralSet192\?\.\(set192,'vehicle-'\+kind,512\)/);
  assert.match(vehicle, /proceduralSet192\?\.\(set192,'vehicle-shield',1024\)/);
  assert.match(vehicle, /bindProcedural192\?\.\(booster\)/);
  assert.match(cabin, /proceduralSet192\?\.\(set192,'cabin-'\+kind,512\)/);
  assert.match(cabin, /bindProcedural192\?\.\(cabin\)/);
  assert.match(road, /'road-'\+name/);
  assert.match(road, /proceduralSet192\?\.\(set192,'road-concrete',512\)/);
  assert.match(app, /procedural192:\(function/);
  assert.match(app, /rgbaIdentity192/); /* census identity proof stays */
});

/* Registry logic extracted verbatim, stub KTX2 loader: identity swap,
 * variant clones, late clones, failure fallback, phone-size guard. */
function registry(loadImpl) {
  const src = read('lunx-assets.js');
  const start = src.indexOf('const proc192ByTex');
  const end = src.indexOf('/*191 staged first-upload');
  assert.ok(start > 0 && end > start);
  const walk98 = (root, fn) => { const st = [root]; while (st.length) { const o = st.pop(); fn(o); for (const c of o.children || []) st.push(c); } };
  const code = src.slice(start, end) +
    '\nreturn {proceduralSet192,bindProcedural192,registerProceduralClone192,proceduralReport192};';
  return new Function('loadKTX2Texture', 'walk98', 'released191', 'guardReleased191', code)(
    loadImpl, walk98, new Map(), () => {});
}
const fakeTex = (size = 512, srgb = false) => {
  const t = new T.DataTexture(new Uint8Array(size * size * 4), size, size, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 8;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  return t;
};
const fakeKtx2 = () => {
  const t = new T.CompressedTexture([{ data: new Uint8Array(16), width: 512, height: 512 }], 512, 512, T.RGBA_BPTC_Format);
  t.userData.gpuBytes191 = 349525;
  return t;
};
const settle = () => new Promise(r => setTimeout(r, 20));

test('192 identity swap: only exact registered slots/clones, transform copied', async () => {
  const reg = registry(async (url, _r, opts) => { const t = fakeKtx2(); opts.configure(t); return t; });
  const set = { map: fakeTex(512, true), normalMap: fakeTex(), roughnessMap: fakeTex() };
  reg.proceduralSet192(set, 'vehicle-tank', 512);
  assert.equal(set.map.name, 'proc192:vehicle-tank:map');
  const variant = set.roughnessMap.clone(); variant.offset.set(.25, .5); variant.needsUpdate = true;
  assert.equal(reg.registerProceduralClone192(variant, set.roughnessMap), variant);
  const m1 = new T.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: variant });
  const authored = fakeTex(512, true);
  const m2 = new T.MeshStandardMaterial({ map: authored }); /* later edit / authored: untouched */
  const root = new T.Group(); root.add(new T.Mesh(new T.BoxGeometry(), m1), new T.Mesh(new T.BoxGeometry(), m2));
  assert.equal(reg.bindProcedural192(root), 3);
  await settle();
  assert.ok(m1.map.isCompressedTexture && m1.normalMap.isCompressedTexture && m1.roughnessMap.isCompressedTexture);
  assert.equal(m1.map.repeat.x, 3); assert.equal(m1.map.wrapS, T.RepeatWrapping); assert.equal(m1.map.flipY, false);
  assert.equal(m1.roughnessMap.offset.x, .25); /* variant transform on KTX2 clone */
  assert.equal(m2.map, authored);
  const report = reg.proceduralReport192();
  assert.equal(report.swapped, 3); assert.equal(report.pending, 0);
  /* late variant clone after swap gets KTX2 clone directly */
  const late = set.roughnessMap.clone(); late.offset.set(.1, .2);
  const assigned = reg.registerProceduralClone192(late, set.roughnessMap);
  assert.ok(assigned.isCompressedTexture); assert.equal(assigned.offset.x, .1);
});

test('192 generator fallback: KTX2 failure and phone size keep generator', async () => {
  const reg = registry(async () => null);
  const set = { map: fakeTex(512, true), normalMap: fakeTex(), roughnessMap: fakeTex() };
  reg.proceduralSet192(set, 'cabin-fabric', 512);
  const phone = { map: fakeTex(128, true), normalMap: fakeTex(128), roughnessMap: fakeTex(128) };
  reg.proceduralSet192(phone, 'cabin-liner', 512);
  const m = new T.MeshStandardMaterial({ ...set });
  const root = new T.Group(); root.add(new T.Mesh(new T.BoxGeometry(), m));
  reg.bindProcedural192(root);
  await settle();
  assert.equal(m.map, set.map); assert.equal(m.normalMap, set.normalMap);
  const report = reg.proceduralReport192();
  assert.equal(report.failed, 3); assert.equal(report.skippedSize, 3); assert.equal(report.registered, 3);
});

/* Merged-original cold eligibility through the real residency manager. */
const context = { window: {}, console, performance, URL, location: { href: 'https://example.test/' }, setTimeout, clearTimeout };
vm.createContext(context);
for (const path of ['lunx-assets.js', 'lunx-model.js'])
  vm.runInContext(read(path), context);
const M = context.window.LunxModel;
function siteMesh(assembly, merged) {
  const g = new T.BoxGeometry(1, 1, 1);
  g.userData.v60StreamSource = { assembly, key: g.uuid, kind: 'x', direct: null };
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial());
  mesh.userData.rigidBatched = true; if (merged) mesh.userData.rigidMerged = true;
  mesh.visible = false;
  return mesh;
}
test('192 merged site original goes cold, never gates, shared/vehicle/instanced stay', () => {
  const scope = new T.Group();
  const merged = siteMesh('site', true);
  const vehicle = siteMesh('booster', true);
  const instanced = siteMesh('site', false);
  const shared = siteMesh('site', true);
  const liveShared = new T.Mesh(shared.geometry, new T.MeshBasicMaterial());
  scope.add(merged, vehicle, instanced, shared, liveShared);
  const eligible = new Set([merged, vehicle, instanced, shared].map(m => m.geometry));
  const controller = M.createGeometryResidency(scope, eligible, async () => ({}));
  controller.scan([]);
  assert.equal(merged.geometry.attributes.position, undefined, 'merged site original evicted');
  assert.ok(vehicle.geometry.attributes.position, 'vehicle merged original stays (breakup/inspection)');
  assert.ok(instanced.geometry.attributes.position, 'instanced original shares geometry, stays');
  assert.ok(shared.geometry.attributes.position, 'shared geometry stays');
  assert.equal(controller.isCold(scope), false, 'merged-original cold never gates assembly');
  const report = controller.report();
  assert.equal(report.mergedCold192.geometries, 1);
  assert.ok(report.mergedCold192.bytesReleased > 0);
  controller.scan([]); /* stays cold, no restore churn */
  assert.equal(merged.geometry.attributes.position, undefined);
});
