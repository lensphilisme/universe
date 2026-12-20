import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

/* Owner log 2026-12-15 04:43:36Z (mainthread-fps-1): tab killed at
 * 113.3 s, dragon-view ascent, fps 18.1, NO context loss, programs
 * 311, referenced textures 682 / ~458 MiB, geometries 2614 / 87 MiB,
 * restore evicted 0. iOS jetsam, not a GL fault: residency only
 * accumulated — programs never released (cold manager disposed
 * geometry/textures, never materials), site CPU payload never
 * evicted (assembly culling is subpixel-only; site never culls in
 * ascent), tiles resident 106/112.
 * 30 fps programme batch 1 (realism preserved, detail-only):
 * cold material/program release, site detail CPU eviction in
 * flight, exact material dedupe for site merging, MSAA off on
 * constrained, governor pixel floor at deepest steps, finer
 * subpixel detail gate, tile residency 112 -> 96 mobile. */

function loadModel() {
  const window = {};
  vm.runInContext(readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8'),
    vm.createContext({ window, console }));
  return window.LunxModel;
}
const node = (geometry, material, children = []) => ({
  geometry, material, children, isMesh: !!geometry,
  traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
});

test('cold manager disposes exclusive materials (programs), protects shared, restores capped', async () => {
  const { createColdResourceManager } = loadModel();
  const mat = () => ({ isMaterial: true, type: 'MeshStandardMaterial', disposals: 0, dispose() { this.disposals++; } });
  const coldMats = Array.from({ length: 6 }, mat);
  const shared = mat();
  const coldNodes = coldMats.map(m => node({ dispose() {} }, m));
  const sharedCold = node({ dispose() {} }, shared);
  const warm = node({ dispose() {} }, shared);
  let scopeNodes = [...coldNodes, sharedCold, warm];
  const scope = { children: scopeNodes }; /* deep-local-98 */
  const mgr = createColdResourceManager(scope, {
    geometries: new Set(), textures: new Set(),
    materials: new Set([...coldMats, shared]),
  }, { restoreCap: 2, disposeMaterials: true });
  let r = mgr.update([...coldNodes, sharedCold]);
  assert.equal(r.materials, 6, 'exclusive cold materials disposed');
  assert.ok(coldMats.every(m => m.disposals === 1));
  assert.equal(shared.disposals, 0, 'shared material protected');
  // Return to use: needsUpdate (program recompile) capped per window.
  r = mgr.update([]);
  assert.equal(r.materialsRestored, 2, 'restore capped');
  await new Promise(res => setTimeout(res, 120));
  r = mgr.update([]);
  assert.equal(r.materialsRestored, 4);
  assert.ok(coldMats.filter(m => m.needsUpdate).length >= 4);
});

test('cold manager without disposeMaterials leaves materials resident (desktop unchanged)', () => {
  const { createColdResourceManager } = loadModel();
  const m = { isMaterial: true, disposals: 0, dispose() { this.disposals++; } };
  const n = node({ dispose() {} }, m);
  const scope = { children: [n] }; /* deep-local-98 */
  const mgr = createColdResourceManager(scope,
    { geometries: new Set(), textures: new Set(), materials: new Set([m]) }, {});
  mgr.update([n]);
  assert.equal(m.disposals, 0);
});

const geometry = (assembly, key) => ({
  attributes: { position: { array: new Float32Array([1, 2, 3]) } },
  index: null, userData: { v60StreamSource: { assembly, key } },
  boundingBox: {}, boundingSphere: { radius: 2 }, dispose() {},
});
const tick = () => new Promise(r => setTimeout(r, 20));

test('owner route: site detail CPU payload evicts in ascent, vehicle payload untouched, restores on return', async () => {
  const { createGeometryResidency } = loadModel();
  // Site dressing mesh with a decoded image, hidden by scene LOD in
  // dragon view; booster mesh also detail-hidden; visible site mesh
  // shares the dressing image source (protected).
  const img = { width: 512, height: 512 };
  const siteSource = { data: img, v60StreamSource: { assembly: 'site', key: 'img1' } };
  const siteTex = { isTexture: true, source: siteSource, dispose() {} };
  const dressingGeo = geometry('site', 'dressing');
  const boosterGeo = geometry('booster', 'b');
  const dressing = node(dressingGeo, { map: siteTex });
  const boosterNode = node(boosterGeo, { map: { isTexture: true, source: { data: { width: 64, height: 64 } } } });
  const visibleSite = node(geometry('site', 'visible'), { map: { isTexture: true, source: { data: { width: 128, height: 128 }, v60StreamSource: { assembly: 'site', key: 'img2' } } } });
  const scope = node(null, null, [dressing, boosterNode, visibleSite]);
  const calls = [];
  const m = createGeometryResidency(scope,
    new Set([dressingGeo, boosterGeo, visibleSite.geometry]),
    async (id, targets, images) => {
      calls.push(id);
      for (const g of targets.values()) g.attributes = { position: { array: new Float32Array([1, 2, 3]) } };
      for (const src of images.values()) src.data = { width: 512, height: 512 };
      return { cachedBytes: 10 };
    }, () => true, new Set([siteSource]));
  // Ascent scan: detail roots = LOD-hidden dressing + booster.
  m.scan([], true, new Map([['site', 10], ['booster', 10]]),
    { detailRoots: [dressing, boosterNode], detailAssemblies: new Set(['site']) });
  await tick();
  const r = m.report();
  assert.equal(r.coldGeometries, 1, 'site dressing geometry CPU-evicted');
  assert.equal(r.coldImages, 1, 'site dressing image CPU-evicted');
  assert.equal(siteSource.data, null, 'decoded image released');
  assert.equal(r.imageBytesEstimateReleased, 512 * 512 * 4);
  assert.ok(boosterGeo.attributes.position, 'booster geometry untouched');
  assert.deepEqual(calls, [], 'wanted-only payload does not restore at priority 10 (no churn)');
  assert.equal(m.isCold(visibleSite, true), false, 'visible assembly not gated by detail-cold payload');
  // Return: dressing revealed (no detail roots), site demanded.
  m.scan([], true, new Map([['site', 10]]));
  await tick();
  assert.equal(m.report().coldGeometries, 0, 'restored on return');
  assert.equal(m.report().coldImages, 0);
  assert.ok(siteSource.data, 'image restored');
  assert.deepEqual(calls, ['site']);
});

test('exact material dedupe: identical site materials canonicalise, animated/shader excluded', () => {
  const { dedupeMaterials } = loadModel();
  const tex = { isTexture: true, uuid: 't1' };
  const mkMat = (rough) => ({
    type: 'MeshStandardMaterial', uuid: Math.random().toString(), name: 'm',
    roughness: rough, metalness: 0, map: tex, transparent: false,
    color: { isColor: true, r: 1, g: 1, b: 1 },
  });
  const a = node({}, mkMat(0.5)), b = node({}, mkMat(0.5)), c = node({}, mkMat(0.9));
  const shader = node({}, { type: 'ShaderMaterial', isShaderMaterial: true, uniforms: {} });
  const root = node(null, null, [a, b, c, shader]);
  const T = { PropertyBinding: { parseTrackName: n => ({ nodeName: n }), findNode: () => null } };
  const stats = dedupeMaterials(T, root, [], () => true);
  assert.equal(stats.deduped, 1);
  assert.equal(a.material, b.material, 'identical materials share one object (merge groups unlock)');
  assert.notEqual(a.material, c.material, 'different roughness stays distinct');
});

test('corrective wiring: realism restored, churn paths off, dedupe kept', () => {
  const model = readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');
  assert.ok(!model.includes('detailCpu='), 'detail CPU eviction off in production');
  assert.ok(!model.includes('disposeMaterials:productionConstrained'), 'material dispose off');
  assert.match(model, /dedupeMaterials\(T,root,gltf\.animations,siteStatic\)/);
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /antialias:true/);
  const runtime = readFileSync(new URL('../universe-runtime.js', import.meta.url), 'utf8');
  assert.ok(!runtime.includes('step>=8?.5'), '0.5 pixel floor removed');
  assert.match(runtime, /resolution=\[1,\.85,\.75,\.65\]/);
  const tiles = (readFileSync(new URL('../universe-earth-tiles.js', import.meta.url), 'utf8')+readFileSync(new URL('../universe-earth-tiles-flight.js', import.meta.url), 'utf8'));
  assert.match(tiles, /maxResident=mobile\?112:224/);
  const lod = readFileSync(new URL('../universe-scene-lod.js', import.meta.url), 'utf8');
  assert.match(lod, /detailScale = constrained \? 6 : 1/);
});
