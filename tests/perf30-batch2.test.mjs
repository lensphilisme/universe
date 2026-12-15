// Perf30 batch 2: draw-call audit + safe merge tuning.
// Headless GLB audit (2026-12-14): imported pad 1626 prims / 191
// materials / 51 exact-unique, 118 opaque mesh+material pair groups;
// V60 site 883 prims with zero mesh reuse (instancing saves nothing,
// merging is its only path); booster instancing groups are size 1 or
// 9 (no pairs); upper 1100 prims, 18 instancing-saved. Phone log
// baseline: pad 618-696 calls, ascent dragon 286 calls. Nothing here
// claims fps: only the owner's phone / live benchmark can prove that.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
function loadModel() {
  const src = read('lunx-model.js');
  const needle = "const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');";
  assert.ok(src.includes(needle));
  const ctx = vm.createContext({ window: {}, console, __mergeGeometries: gs => gs[0] });
  vm.runInContext(src.replace(needle, 'const mergeGeometries=__mergeGeometries;'), ctx);
  return { LunxModel: ctx.window.LunxModel, RealmFloat32Array: vm.runInContext('Float32Array', ctx) };
}
const { LunxModel } = loadModel();

test('batchRigid: small pair batches as one instanced draw, singleton and large pair do not', () => {
  const root = new T.Group(); const site = new T.Group(); root.add(site);
  const material = new T.MeshStandardMaterial();
  const small = new T.PlaneGeometry(1, 1);
  const pair = [0, 1].map(i => { const m = new T.Mesh(small, material); m.position.set(i, 0, 0); site.add(m); return m; });
  const singleGeo = new T.BoxGeometry(1, 1, 1); singleGeo.clearGroups();
  const single = new T.Mesh(singleGeo, material); single.position.set(5, 0, 0); site.add(single);
  // Pair above the 8192-vertex guard: bounding sphere would span both
  // instances, so an off-screen twin could cost more triangles than
  // the one saved draw is worth.
  const bigGeo = new T.BufferGeometry();
  bigGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(9000 * 3), 3));
  bigGeo.setIndex(Array.from({ length: 9000 }, (_, i) => i));
  const bigPair = [0, 1].map(i => { const m = new T.Mesh(bigGeo, material); m.position.set(10 + i, 0, 0); site.add(m); return m; });
  const stats = LunxModel.batchRigid(T, root, [], [], () => true);
  assert.equal(stats.pairBatches, 1);
  assert.equal(stats.batches, 1);
  assert.equal(stats.savedDraws, 1);
  assert.equal(stats.eligibleLeaves, 5);
  assert.equal(stats.groups, 3);
  assert.equal(stats.unbatchedLeaves, 3, 'singleton + large pair stay individual');
  assert.ok(pair.every(m => m.visible === false && m.userData.rigidBatched));
  assert.ok(bigPair.every(m => m.visible === true && !m.userData.rigidBatched));
  assert.equal(single.visible, true);
});

// Stub-merge fixture (same pattern as regional-grass-merge): leaves
// with decoupled vertex count / byte size so cap arithmetic is exact.
function mergeFixture(specs, RealmFloat32Array) {
  class Matrix4 {
    constructor() { this.elements = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
    copy(m) { this.elements = [...m.elements]; return this; }
    determinant() { return 1; }
    invert() { return this; }
    multiply(m) { this.elements[12] += m.elements[12]; return this; }
  }
  const TT = {
    PropertyBinding: { parseTrackName: () => ({}), findNode: () => null },
    Matrix4,
    Mesh: class { constructor(g, m) { this.geometry = g; this.material = m; this.userData = {}; this.layers = { mask: 1 }; } removeFromParent() {} },
    BufferGeometry: class {},
    Vector3: class { setFromMatrixPosition(m) { this.x = m.elements[12]; this.y = 0; this.z = 0; return this; } },
    Box3: class { setFromBufferAttribute() { return this; } getBoundingSphere(s) { return s; } },
    Sphere: class {},
  };
  const anchor = { name: 'anchor', visible: true, children: [], userData: {}, matrixWorld: new Matrix4(), add(o) { this.children.push(o); } };
  const meshes = specs.map((s, i) => {
    const mw = new Matrix4(); mw.elements[12] = s.x ?? 0;
    const geometry = {
      attributes: { position: { count: s.verts ?? 3, itemSize: 3, normalized: false, array: new RealmFloat32Array(s.floats ?? 9) } },
      index: { count: 3 }, groups: [{ start: 0, count: 3 }], morphAttributes: {},
      clone() { return this; }, applyMatrix4() {}, dispose() {},
    };
    return { isMesh: true, visible: true, children: [], parent: anchor, geometry,
      material: { uuid: s.mat }, castShadow: false, receiveShadow: false, renderOrder: 0,
      layers: { mask: 1 }, matrixWorld: mw, userData: {}, _i: i };
  });
  anchor.children = [...meshes];
  const root = { name: 'root', visible: true, children: [anchor], userData: {},
    updateWorldMatrix() {}, traverse(cb) { cb(this); cb(anchor); meshes.forEach(cb); } };
  anchor.parent = root;
  return { TT, root, meshes };
}

test('mergeRigid: cap spent by saved draws per byte, never worse than largest-first', async () => {
  const { LunxModel: LM, RealmFloat32Array } = loadModel();
  // Big group: 10 leaves x ~40 KB = 400120 B, saves 9. Small
  // groups: 3 x (4 leaves x 48 B), each saves 3. Cap 400200 B.
  // Largest-first (old): big group fills cap, saved 9.
  // Efficiency-first: three small groups (432 B) + big no longer
  // fits, saved 9 too but 576 B spent. Planner picks tie -> fewer
  // bytes. With cap 401000 B everything fits: saved 18.
  const specs = [
    ...Array.from({ length: 10 }, () => ({ mat: 'big', floats: 10000 })),
    ...['s1', 's2', 's3'].flatMap(mat => Array.from({ length: 4 }, () => ({ mat }))),
  ];
  const a = mergeFixture(specs, RealmFloat32Array);
  const capped = await LM.mergeRigid(a.TT, a.root, [], [], () => true, 400200, null, 32);
  assert.equal(capped.savedDraws, 9);
  assert.ok(capped.mergedBytes < 1024, 'efficient plan wins the tie on bytes: ' + capped.mergedBytes);
  assert.equal(capped.skippedCapChunks, 1);
  assert.equal(capped.skippedCapSavedDraws, 9);
  const b = mergeFixture(specs, RealmFloat32Array);
  const roomy = await LM.mergeRigid(b.TT, b.root, [], [], () => true, 401000, null, 32);
  assert.equal(roomy.savedDraws, 18);
  assert.equal(roomy.skippedCapChunks, 0);
  // Knapsack corner: one chunk exactly filling the cap (saved 9)
  // vs one small efficient chunk (saved 3) — planner must keep 9.
  const corner = [
    ...Array.from({ length: 10 }, () => ({ mat: 'big', floats: 10000 })),
    ...Array.from({ length: 4 }, () => ({ mat: 'small' })),
  ];
  const c = mergeFixture(corner, RealmFloat32Array);
  const cornerStats = await LM.mergeRigid(c.TT, c.root, [], [], () => true, 400200, null, 32);
  assert.equal(cornerStats.savedDraws, 9, 'never worse than largest-first');
});

test('mergeRigid: 1-2 leaf remainder chunk rebalances instead of dropping to individual draws', async () => {
  const { LunxModel: LM, RealmFloat32Array } = loadModel();
  // 8 leaves of 30k verts: chunking at 120k gives 4 + 4 already;
  // use 7 leaves of 30k: 4 + 3. Remainder case: 6 leaves of 30k
  // gives 4 + 2, previously the pair dropped; rebalanced to 3 + 3.
  const specs = Array.from({ length: 6 }, () => ({ mat: 'm', verts: 30000, floats: 90 }));
  const f = mergeFixture(specs, RealmFloat32Array);
  const stats = await LM.mergeRigid(f.TT, f.root, [], [], () => true, 24 * 1024 * 1024, null, 32);
  assert.equal(stats.batches, 2);
  assert.equal(stats.instances, 6);
  assert.equal(stats.savedDraws, 4);
  assert.equal(stats.unbatchedLeaves, 0);
});

test('batch-2 wiring pins: pad material dedupe gate, recorder draw audit', () => {
  const assets = read('lunx-assets.js');
  assert.match(assets, /padConstrained&&LunxModel\.dedupeMaterials\?LunxModel\.dedupeMaterials\(T,root,\[\],allow\)/);
  assert.match(assets, /materialDedupe,instancing:/);
  const app = read('app.js');
  assert.match(app, /drawAudit:\{passes:/);
  assert.match(app, /padBatchStats:L\?L\.padBatchStats\|\|null:null/);
  assert.match(app, /vehicleBatch:L&&L\.vehicleBatch\?L\.vehicleBatch\.report\(\):null/);
});
