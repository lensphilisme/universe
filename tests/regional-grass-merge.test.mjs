// Batch 6 (plan 1.7/1.8/1.6): regional-tile refinement, grass
// near->far instance order, site merge cell widening. Regional tiles
// and grass/merge run behaviourally in vm sandboxes against the real
// tileset; backdrop/cloud altitude bands are source-checked (their
// attach paths need the full surface scene).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const tileset = JSON.parse(read('assets/terrain-tiles/earth-lc39a/tileset.json'));
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

function loadRegional({ failUri = null, concurrency = 4 } = {}) {
  const requested = [];
  let maxLoading = 0;
  const group = { userData: { groundMesh: { visible: true } }, add() {} };
  const window = {
    UniverseTerrain: { siteImagery: async () => null, prepare() {}, setMap() {} },
    LunxAssets: { load: async blob => ({ scene: { name: blob, visible: true, updateMatrixWorld() {}, traverse(cb) { cb(this); } } }) },
    UniverseRuntime: {
      quality: () => ({ tileConcurrency: concurrency }),
      terrainFetch: async url => {
        requested.push(url);
        maxLoading = Math.max(maxLoading, group.userData.regionalTiles.loading);
        if (failUri && url.endsWith(failUri)) return { ok: false };
        return { ok: true, blob: async () => url };
      },
    },
  };
  const ctx = vm.createContext({
    window, console,
    UniverseTerrain: window.UniverseTerrain,
    LunxAssets: window.LunxAssets,
    UniverseRuntime: window.UniverseRuntime,
    fetch: async () => ({ ok: true, json: async () => structuredClone(tileset) }),
  });
  vm.runInContext(read('universe-regional-tiles.js'), ctx);
  const T = { Group: class { constructor() { this.position = { y: 0 }; this.children = []; } add(o) { this.children.push(o); } } };
  const cfg = { id: 'earth', realDem: { offset: 0 } };
  return { api: window.UniverseRegionalTiles, T, cfg, group, requested, maxLoading: () => maxLoading };
}
const cam = (x, y, z) => ({ position: { x, y, z } });
async function drive(state, camera, rounds = 12) {
  for (let i = 0; i < rounds; i++) { state.update(camera); await flush(); }
  state.update(camera);
}

test('regional tiles: far camera loads and shows only the root tile', async () => {
  const { api, T, cfg, group, requested } = loadRegional();
  await api.attach(T, cfg, group); await flush();
  const state = group.userData.regionalTiles;
  await drive(state, cam(0, 5000, 0));
  assert.deepEqual(requested, ['assets/terrain-tiles/earth-lc39a/t.glb']);
  assert.equal(state.visibleTiles, 1);
  assert.equal(state.root.object.visible, true);
  assert.equal(group.userData.groundMesh.visible, false);
  assert.equal(state.stitched, undefined);
});

test('regional tiles: mid distance shows four quadrant tiles, no leaves requested', async () => {
  const { api, T, cfg, group, requested } = loadRegional();
  await api.attach(T, cfg, group); await flush();
  const state = group.userData.regionalTiles;
  await drive(state, cam(0, 800, 0));
  assert.equal(state.visibleTiles, 4);
  assert.equal(requested.length, 5);
  assert.ok(requested.every(u => !/t\d\d\.glb$/.test(u)), requested.join(','));
});

test('regional tiles: pad camera refines to all sixteen leaves and stitches', async () => {
  const { api, T, cfg, group, requested, maxLoading } = loadRegional({ concurrency: 2 });
  await api.attach(T, cfg, group); await flush();
  const state = group.userData.regionalTiles;
  await drive(state, cam(16, 10, -34));
  assert.equal(state.visibleTiles, 16);
  assert.equal(requested.length, 21);
  assert.equal(state.stitched, true);
  assert.equal(state.leafObjects.length, 16);
  assert.ok(maxLoading() <= 2, 'tile concurrency bound respected: ' + maxLoading());
  // Coarsening on ascent reuses resident tiles: no new requests.
  await drive(state, cam(0, 5000, 0));
  assert.equal(state.visibleTiles, 1);
  assert.equal(requested.length, 21);
  assert.equal(state.stitched, true);
});

test('regional tiles: a failed leaf keeps its parent quadrant visible, no hole', async () => {
  const { api, T, cfg, group } = loadRegional({ failUri: 't00.glb' });
  await api.attach(T, cfg, group); await flush();
  const state = group.userData.regionalTiles;
  await drive(state, cam(16, 10, -34));
  assert.equal(state.visibleTiles, 13); // 3 quadrants x 4 leaves + 1 parent
  assert.equal(state.stitched, undefined);
});

test('regional tiles: custom terrain hides tiles and restores the ground mesh', async () => {
  const { api, T, cfg, group } = loadRegional();
  await api.attach(T, cfg, group); await flush();
  const state = group.userData.regionalTiles;
  await drive(state, cam(16, 10, -34));
  cfg.customTerrain = { name: 'elsewhere' };
  state.update(cam(16, 10, -34));
  assert.equal(group.userData.groundMesh.visible, true);
  assert.equal(state.root.object.visible, false);
});

test('grass instances sort near->far from the pad so truncation drops far tufts', () => {
  const window = {};
  const ctx = vm.createContext({ window, console });
  vm.runInContext(read('universe-road-materials.js'), ctx);
  const { sortGrassNearFar, grassFraction } = window.UniverseRoadMaterials;
  const pad = { x: 16, z: -34 };
  const list = [
    { p: { x: 200, z: 200 } }, { p: { x: 20, z: -30 } },
    { p: { x: -100, z: 50 } }, { p: { x: 60, z: -34 } },
  ];
  sortGrassNearFar(list, pad);
  const dists = list.map(v => Math.hypot(v.p.x - pad.x, v.p.z - pad.z));
  assert.deepEqual(dists, [...dists].sort((a, b) => a - b));
  // A truncated prefix is exactly the nearest tufts.
  const kept = list.slice(0, Math.ceil(list.length * grassFraction(2, 'balanced')));
  assert.ok(kept.every(v => Math.hypot(v.p.x - pad.x, v.p.z - pad.z) <= dists[kept.length - 1]));
  // Wiring: species x 64 m cells retained, sort applied per cell at build.
  const src = read('universe-road-materials.js');
  assert.match(src, /Math\.floor\(v\.p\.x\/64\)/);
  assert.match(src, /sortGrassNearFar\(list,padRef\)/);
});

test('backdrop rings and cloud sphere swap segment counts by altitude band, same imagery', () => {
  const terrain = read('universe-terrain.js');
  assert.match(terrain, /coarseCenter:32,coarseOuter:16/);
  assert.match(terrain, /coarseCenter:64,coarseOuter:16/);
  assert.match(terrain, /state\.coarse\?dist>2500:dist>3500/);
  // Coarse rings reuse the fine rings' map and span.
  assert.match(terrain, /makeRing\(T,cfg,group,s\.inner,s\.outer,s\.coarseCenter,s\.coarseOuter,s\.map,s\.span/);
  const continuous = read('universe-continuous-earth.js');
  assert.match(continuous, /cloudGeometry\(_cseg,_cseg\/2\)/);
  assert.match(continuous, /cloudGeometry\(180,90\)/);
  assert.match(continuous, /cloudIsCoarse\?h<30000:h<25000/);
  // Triangle arithmetic behind the report numbers.
  const ringTris = (center, outer) => { const n = outer + center + outer; return (n * n - center * center) * 2; };
  assert.equal(ringTris(128, 64) + ringTris(256, 64), 262144);
  assert.equal(ringTris(32, 16) + ringTris(64, 16), 16384);
  assert.equal(360 * 180 * 2 - 180 * 90 * 2, 97200);
});

// --- mergeRigid cell widening, behaviourally with a stubbed merge ---
async function loadModel() {
  // The suite runs without --experimental-vm-modules, so the dynamic
  // three/addons import is stubbed by source substitution (asserted
  // present first); everything else runs as shipped.
  const src = read('lunx-model.js');
  const needle = "const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');";
  assert.ok(src.includes(needle));
  const ctx = vm.createContext({ window: {}, console, __mergeGeometries: gs => gs[0] });
  vm.runInContext(src.replace(needle, 'const mergeGeometries=__mergeGeometries;'), ctx);
  // mergeRigid checks `array instanceof Float32Array` in its own realm.
  return { LunxModel: ctx.window.LunxModel, Float32Array: vm.runInContext('Float32Array', ctx) };
}
function mergeFixture(xs, RealmFloat32Array) {
  class Matrix4 {
    constructor() { this.elements = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
    copy(m) { this.elements = [...m.elements]; return this; }
    determinant() { return 1; }
    invert() { return this; }
    multiply(m) { this.elements[12] += m.elements[12]; this.elements[13] += m.elements[13]; this.elements[14] += m.elements[14]; return this; }
  }
  const T = {
    PropertyBinding: { parseTrackName: () => ({}), findNode: () => null },
    Matrix4,
    Mesh: class { constructor(g, m) { this.geometry = g; this.material = m; this.userData = {}; this.layers = { mask: 1 }; } removeFromParent() {} dispose() {} },
    BufferGeometry: class {},
    Vector3: class { setFromMatrixPosition(m) { this.x = m.elements[12]; this.y = m.elements[13]; this.z = m.elements[14]; return this; } },
    Box3: class { setFromBufferAttribute() { return this; } getBoundingSphere(s) { return s; } },
    Sphere: class {},
  };
  const material = { uuid: 'mat-1' };
  const anchor = { name: 'anchor', visible: true, children: [], userData: {}, matrixWorld: new Matrix4(), add(o) { this.children.push(o); } };
  const meshes = xs.map(x => {
    const mw = new Matrix4(); mw.elements[12] = x;
    const geometry = {
      attributes: { position: { count: 3, itemSize: 3, normalized: false, array: new RealmFloat32Array(9) } },
      index: { count: 3 }, groups: [{ start: 0, count: 3 }], morphAttributes: {},
      clone() { return this; }, applyMatrix4() {}, dispose() {},
    };
    return { isMesh: true, visible: true, children: [], parent: anchor, geometry, material,
      castShadow: false, receiveShadow: false, renderOrder: 0, layers: { mask: 1 },
      matrixWorld: mw, userData: {} };
  });
  anchor.children = [...meshes];
  meshes.forEach(m => { m.parent = anchor; });
  const root = { name: 'root', visible: true, children: [anchor], userData: {},
    updateWorldMatrix() {}, traverse(cb) { cb(this); cb(anchor); meshes.forEach(cb); } };
  anchor.parent = root;
  return { T, root, meshes };
}

test('mergeRigid: 32 m cells group what 10 m cells split; byte cap still binds', async () => {
  const { LunxModel, Float32Array: RealmFloat32Array } = await loadModel();
  const a = mergeFixture([0, 15, 25], RealmFloat32Array);
  const narrow = await LunxModel.mergeRigid(a.T, a.root, [], [], () => true, 24 * 1024 * 1024, null, 10);
  assert.equal(narrow.savedDraws, 0);
  const b = mergeFixture([0, 15, 25], RealmFloat32Array);
  const wide = await LunxModel.mergeRigid(b.T, b.root, [], [], () => true, 24 * 1024 * 1024, null, 32);
  assert.equal(wide.batches, 1);
  assert.equal(wide.savedDraws, 2);
  const c = mergeFixture([0, 15, 25], RealmFloat32Array);
  const capped = await LunxModel.mergeRigid(c.T, c.root, [], [], () => true, 1, null, 32);
  assert.equal(capped.savedDraws, 0);
  // Site call site: 32 m cells, 4/24 MB caps, booster/upper excluded.
  const src = read('lunx-model.js');
  assert.match(src, /productionMobile\?4\*1024\*1024:24\*1024\*1024,null,32\)/);
  assert.match(src, /p===booster\|\|p===upper\|\|p===lz/);
});
