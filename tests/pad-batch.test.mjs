// Pad dressing instancing (plan 1.5): fence/opaque-plant rigid batches,
// classify separation, material-clone dedupe identity, and the scenery
// index-LOD tag check for batch meshes.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';

function load(file, extra = {}) {
  const sandbox = { console, ...extra };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL('../' + file, import.meta.url), 'utf8'), sandbox, { filename: file });
  return sandbox;
}
const { LunxModel } = load('lunx-model.js').window;

function padScene() {
  const root = new T.Group(); root.name = 'Original imported launch complex';
  const site = new T.Group(); site.name = 'env_site'; root.add(site);
  return { root, site };
}
const classify = (o) => {
  let p = o;
  while (p) {
    const n = p.name || '';
    if (/^env_dl_fence_\d+_\d+$/i.test(n)) return 'fence';
    if (/^env_dl_(?:tree2?|pine|birch|dead|palm(?:_big)?|bush|liveoak(?:_landmark)?|horizon_jungle|horizon_pine|cattail|agave)_\d+$/i.test(n)) return 'tree';
    p = p.parent;
  }
  return null;
};

test('batchRigid tags batch and originals; mixed kinds never merge', () => {
  const { root, site } = padScene();
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.MeshStandardMaterial({ color: 0x888888 });
  const fence = new T.Group(); fence.name = 'env_dl_fence_12_4'; site.add(fence);
  const bush = new T.Group(); bush.name = 'env_dl_bush_7'; site.add(bush);
  const originals = [];
  // Same geometry, material and 64-unit cell: without classify these
  // eight leaves would collapse into one batch.
  for (let i = 0; i < 4; i++) {
    const f = new T.Mesh(geometry, material); f.position.set(i, 0, 0); fence.add(f); originals.push(f);
    const b = new T.Mesh(geometry, material); b.position.set(i, 2, 0); bush.add(b); originals.push(b);
  }
  const stats = LunxModel.batchRigid(T, root, [], [], () => true, classify);
  assert.equal(stats.batches, 2, 'fence and tree kinds batch separately');
  assert.equal(stats.instances, 8);
  assert.equal(stats.savedDraws, 6);
  assert.deepEqual({...stats.byKind.fence}, { batches: 1, instances: 4, savedDraws: 3 });
  assert.deepEqual({...stats.byKind.tree}, { batches: 1, instances: 4, savedDraws: 3 });
  const batches = site.children.filter((o) => o.isInstancedMesh);
  assert.equal(batches.length, 2);
  assert.deepEqual(batches.map((b) => b.userData.siteKind).sort(), ['fence', 'tree']);
  for (const b of batches) assert.deepEqual({...b.userData.rigidBatch}, { instances: 4 });
  for (const o of originals) {
    assert.equal(o.visible, false, 'original hidden behind its batch');
    assert.equal(o.userData.rigidBatched, true, 'original tagged rigidBatched');
  }
});

test('batchRigid without classify leaves siteKind unset and groups under other', () => {
  const { root, site } = padScene();
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.MeshStandardMaterial();
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(geometry, material); m.position.set(i, 0, 0); site.add(m);
  }
  const stats = LunxModel.batchRigid(T, root, [], [], () => true);
  assert.equal(stats.batches, 1);
  assert.deepEqual({...stats.byKind.other}, { batches: 1, instances: 3, savedDraws: 2 });
  const batch = site.children.find((o) => o.isInstancedMesh);
  assert.deepEqual({...batch.userData.rigidBatch}, { instances: 3 });
  assert.equal(batch.userData.siteKind, undefined);
});

test('groups below three leaves are neither batched nor tagged', () => {
  const { root, site } = padScene();
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.MeshStandardMaterial();
  const leaves = [];
  for (let i = 0; i < 2; i++) {
    const m = new T.Mesh(geometry, material); m.position.set(i, 0, 0); site.add(m); leaves.push(m);
  }
  const stats = LunxModel.batchRigid(T, root, [], [], () => true, classify);
  assert.equal(stats.batches, 0);
  for (const m of leaves) {
    assert.equal(m.visible, true);
    assert.equal(m.userData.rigidBatched, undefined);
  }
});

test('enhance dedupes material clones by source and class', () => {
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {}, beginPath() {}, ellipse() {}, fill() {}, fillRect() {}, drawImage() {},
  };
  const document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  const sandbox = load('universe-road-materials.js', {
    document,
    UniverseSiteGrade: {
      vegetationExcluded: () => false,
      overlaps: () => false,
      segmentHits: () => false,
      clearanceWeight: () => 1,
      classify: () => ({ paved: 1 }),
    },
  });
  const obj = new T.Group();
  const barkSource = new T.MeshStandardMaterial({ color: 0x554433 }); barkSource.name = 'shared';
  const leafSource = new T.MeshStandardMaterial({ color: 0x335522 }); leafSource.name = 'shared';
  const leafSource2 = new T.MeshStandardMaterial({ color: 0x335522 }); leafSource2.name = 'shared';
  const bushes = [];
  for (let i = 0; i < 3; i++) {
    const bush = new T.Group(); bush.name = 'env_dl_bush_' + (i + 1); bush.position.set(i * 10, 0, 0);
    const trunk = new T.Mesh(new T.BoxGeometry(.3, 2, .3), barkSource); trunk.name = 'trunk';
    const canopy = new T.Mesh(new T.BoxGeometry(2, 2, 2), i === 2 ? leafSource2 : leafSource); canopy.name = 'canopy';
    canopy.position.y = 2;
    bush.add(trunk, canopy); obj.add(bush); bushes.push({ trunk, canopy });
  }
  const bodySource = new T.MeshStandardMaterial({ color: 0x777777 }); bodySource.name = 'shared';
  const cars = [];
  for (let i = 0; i < 2; i++) {
    const car = new T.Group(); car.name = 'env_dl_car_' + (i + 1); car.position.set(100 + i * 10, 0, 0);
    const body = new T.Mesh(new T.BoxGeometry(4, 1.5, 2), bodySource); body.name = 'body';
    const tire = new T.Mesh(new T.BoxGeometry(.6, .6, .3), bodySource); tire.name = 'tire';
    const glass = new T.Mesh(new T.BoxGeometry(2, .8, 1.8), bodySource); glass.name = 'glass';
    car.add(body, tire, glass); obj.add(car); cars.push({ body, tire, glass });
  }
  const group = new T.Group();
  const s = { cap: 0, vegetationMasks: [], clutter: { landing: {}, roadA: {}, roadB: {} } };
  const report = sandbox.window.UniverseRoadMaterials.enhance(T, { padPos: new T.Vector3() }, group, obj, s);

  assert.equal(bushes[0].trunk.material, bushes[1].trunk.material, 'same source+class shares one clone');
  assert.equal(bushes[0].canopy.material, bushes[1].canopy.material);
  assert.notEqual(bushes[0].trunk.material, bushes[0].canopy.material, 'bark and leaf classes stay separate');
  assert.notEqual(bushes[2].canopy.material, bushes[0].canopy.material, 'different source stays separate');
  assert.notEqual(bushes[0].canopy.material, leafSource, 'clone, not the source');
  assert.equal(bushes[0].canopy.material.roughness, .93);
  // Dressing applied exactly once, not once per sharing mesh.
  const once = leafSource.color.clone().lerp(new T.Color(0x737b53), .38);
  assert.ok(bushes[0].canopy.material.color.equals(once), 'single lerp, not compounded');
  assert.equal(cars[0].body.material, cars[1].body.material);
  assert.equal(cars[0].tire.material, cars[1].tire.material);
  assert.equal(cars[0].glass.material, cars[1].glass.material);
  assert.notEqual(cars[0].body.material, cars[0].tire.material, 'vehicle classes stay separate');
  assert.notEqual(cars[0].body.material, cars[0].glass.material);
  assert.equal(cars[0].glass.material.envMapIntensity, 1);
  assert.equal(cars[0].body.material.envMapIntensity, .65);
  assert.equal(report.materialClones, 6, 'bark, leaf, leaf2, body, tire, glass');
});

test('scenery index LOD skips batched originals and site-kind batches only', async () => {
  // Host-realm import: eligible() instanceof-checks typed arrays.
  const { default: scenery } = await import('../universe-scenery-lod.js');
  const { eligible } = scenery;
  const geometry = new T.SphereGeometry(1, 32, 32); geometry.clearGroups();
  const material = new T.MeshStandardMaterial();
  const plain = new T.Mesh(geometry, material);
  assert.equal(eligible(plain), true, 'ordinary merged-size mesh stays eligible');
  const original = new T.Mesh(geometry, material);
  original.userData.rigidBatched = true; original.visible = false;
  assert.equal(eligible(original), false, 'batched original never recorded');
  const fenceBatch = new T.Mesh(geometry, material);
  fenceBatch.userData.rigidBatch = { instances: 40 }; fenceBatch.userData.siteKind = 'fence';
  assert.equal(eligible(fenceBatch), false, 'site-kind batch keeps source exclusion');
  const genericBatch = new T.Mesh(geometry, material);
  genericBatch.userData.rigidBatch = { instances: 40 };
  assert.equal(eligible(genericBatch), true, 'untagged merged batch stays eligible as before');
  const instanced = new T.InstancedMesh(geometry, material, 4);
  instanced.userData.rigidBatch = { instances: 4 }; instanced.userData.siteKind = 'tree';
  assert.equal(eligible(instanced), false, 'instanced batch ineligible');
});

test('distant opaque pad batches use shared indices and restore before close viewing or movement', async t => {
  const { default: scenery } = await import('../universe-scenery-lod.js');
  const { root, site } = padScene();
  const g = new T.SphereGeometry(1, 12, 12);
  g.clearGroups();
  const copies = 8;
  const tree = new T.InstancedMesh(g, new T.MeshStandardMaterial(), copies);
  tree.name = 'V60 rigid batch';
  tree.userData = { siteKind: 'tree', rigidBatch: { instances: copies } };
  for (let i = 0; i < copies; ++i) tree.setMatrixAt(i, new T.Matrix4().makeTranslation(0, 0, 5*i));
  tree.computeBoundingSphere();
  site.add(tree);
  const alpha = tree.clone(); alpha.material = new T.MeshStandardMaterial({ alphaTest: .5 });
  const vehicle = tree.clone(); vehicle.userData.siteKind = 'booster';
  site.add(alpha, vehicle);
  root.updateMatrixWorld(true);
  const worker = class {
    postMessage({ id, index }) { this.onmessage({data: {id, indices: index.slice(0, 90), error: .001}}); }
    terminate() {}
  };
  const saved = {Worker: globalThis.Worker, location: globalThis.location};
  t.after(() => { for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
  }});
  globalThis.Worker = worker;
  globalThis.location = {href: 'https://launch.invalid/'};
  const lod = scenery.create(T, {importedPad:root});
  const cam = new T.PerspectiveCamera();
  const frame = (z, quality='low') => {
    cam.position.z = z;
    lod.update(cam, 720, quality, 1000);
  };
  frame(500); frame(500);
  assert.equal(lod.report().eligible, 1);
  assert.equal(lod.report().savedTriangles, copies*(g.index.count-90)/3);
  assert.equal(tree.geometry.attributes.position, g.attributes.position);
  assert.equal(vehicle.geometry, g);
  assert.equal(alpha.geometry, g);
  frame(100); // nearest tree is closer than the 70 m exclusion
  assert.equal(tree.geometry, g);
  frame(500);
  assert.notEqual(tree.geometry, g);
  frame(500,'high');
  assert.equal(tree.geometry, g);
  frame(500);
  tree.instanceMatrix.needsUpdate = true;
  frame(500);
  assert.equal(tree.geometry, g);
  lod.dispose();
});

test('one long shader compilation cannot disable the scenery worker before its reply', t => {
  const worker = class {
    postMessage({ id }) { this.id = id; worker.latest = this; }
    terminate() {}
  };
  const { UniverseSceneryLOD } = load('universe-scenery-lod.js', {
    Worker: worker, location: { href: 'https://launch.invalid/' },
    URL, performance: {now: () => 500}, Float32Array, Uint16Array, Uint32Array
  });
  const {root,site} = padScene();
  const g = new T.SphereGeometry(1, 32, 32);
  g.computeBoundingSphere();
  site.add(new T.Mesh(g, new T.MeshStandardMaterial()));
  root.updateMatrixWorld(true);
  const cam = new T.PerspectiveCamera(); cam.position.z = 500;
  const lod = UniverseSceneryLOD.create(T, {importedPad:root});
  t.after(lod.dispose);
  lod.update(cam, 720, 'low', 500);
  lod.update(cam, 720, 'low', 16000);
  assert.equal(lod.report().pending, true);
  const reply = worker.latest;
  reply.onmessage({data:{id:reply.id,indices:g.index.array.slice(0,900),error:.001}});
  lod.update(cam, 720, 'low', 16500);
  assert.equal(lod.report().active, 1);
  assert.equal(lod.report().failed, 0);
});
