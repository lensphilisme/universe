// deep-local-105 audit tranche B (local only): closes the four
// deep-local-104 report-only gaps — (1) tile visit/prune
// shared-child DAG re-walk, (2) cinematic detailNormalClone
// unbounded-by-design verdict, (3) lunx-assets WeakRef dead
// entries, (4) fluid byte estimators Infinity for absurd dims.
// Sane-path goldens captured pre-edit from deep-local-104 code.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import '../universe-fluid.js';
import EarthTiles from '../universe-earth-tiles.js';

const F = globalThis.UniverseFluid;
const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/* ---------- (4) fluid byte estimators saturate, never Infinity ---------- */

test('fluid byte estimators: absurd dims saturate finite, sane goldens exact', () => {
  // Pre-edit: all four returned Infinity.
  for (const v of [
    F.solverMemoryBytes(1e308, 1e308, 1e308),
    F.solverMemoryBytes(1e200, 1e200, 1),
    F.fluidBufferBytes(1e308, 1e308, 1e308),
    F.fluidBufferBytes(64, 64, 64, { textureBytesPerCell: 1e308 }),
  ]) {
    assert.equal(v, Number.MAX_SAFE_INTEGER);
    assert.ok(Number.isFinite(v));
  }
  // Saturation still exceeds any real budget (admission unchanged).
  assert.ok(F.fluidBufferBytes(1e9, 1e9, 1e9) > 256 * 1024 * 1024);
  // Sane goldens (pre-edit, bit-identical).
  assert.equal(F.solverMemoryBytes(32, 32, 32), 2908160);
  assert.equal(F.solverMemoryBytes(16, 16, 16), 366592);
  assert.equal(F.solverMemoryBytes(128, 128, 1), 1312768);
  assert.equal(F.solverMemoryBytes(64, 64, 64), 23166976);
  assert.equal(F.solverMemoryBytes(1, 1, 1), 96);
  assert.equal(F.solverMemoryBytes(512, 512, 4), 94404608);
  assert.equal(F.fluidBufferBytes(64, 64, 64), 19923040);
  assert.equal(F.fluidBufferBytes(64, 64, 64, { textureBytesPerCell: 4 }), 20971616);
  assert.equal(F.fluidBufferBytes(128, 128, 128), 159383648);
  assert.equal(F.fluidBufferBytes(32, 32, 1), 77920);
  // Non-finite dims keep the old fallback defaults.
  assert.equal(F.solverMemoryBytes(Infinity, Infinity, Infinity), 82432);
  assert.equal(F.fluidBufferBytes(Infinity, Infinity, Infinity), 19923040);
});

/* ---------- (1) tile visit/prune shared-child DAG ---------- */

test('tile visit/prune thread a per-tick seen Map; subtreeBusy memoised', () => {
  const tiles = src('universe-earth-tiles-flight.js');
  assert.match(tiles, /function prune\(n,budget,pressure,_d98,_seen105\)/);
  assert.match(tiles, /prune\(c,budget,pressure,\(_d98\|\|0\)\+1,_seenP\)/);
  assert.match(tiles, /function visit\(n,lat,lon,h,screenH,frustum,_d98,_seen105\)/);
  assert.match(tiles, /visit\(c,lat,lon,h,screenH,frustum,\(_d98\|\|0\)\+1,_seenV\)/g);
  assert.equal((tiles.match(/visit\(c,lat,lon,h,screenH,frustum,\(_d98\|\|0\)\+1,_seenV\)/g) || []).length, 2,
    'both visit recursions (refine + retention) thread the seen Map');
  assert.match(tiles, /const _visitSeen105=new Map\(\)/);
  assert.match(tiles, /const _pruneSeen105=new Map\(\)/);
  assert.match(tiles, /const busyMemo=new Map\(\)/);
  assert.match(tiles, /busyMemo\.clear\(\); \/\* disposal changed busy flags \*\//);
  // Oracle: diamond DAG (each node lists the next twice). Naive
  // per-child recursion is exponential; the shipped Map-depth
  // seen rule walks each node once at its shallowest depth.
  const depth = 24;
  const nodes = Array.from({ length: depth + 1 }, (_, i) => ({ id: i, children: [] }));
  for (let i = 0; i < depth; i++) nodes[i].children = [nodes[i + 1], nodes[i + 1]];
  let naive = 0;
  const walkNaive = (n) => { if (++naive > 200000) return; for (const c of n.children) walkNaive(c); };
  walkNaive(nodes[0]);
  assert.ok(naive > 200000, 'pre-fix shape re-walks exponentially (2^24 paths)');
  let bounded = 0;
  const seen = new Map();
  const walkSeen = (n, d) => {
    if (seen.has(n) && seen.get(n) <= d) return;
    seen.set(n, d); bounded++;
    for (const c of n.children) walkSeen(c, d + 1);
  };
  walkSeen(nodes[0], 0);
  assert.equal(bounded, depth + 1, 'each shared node once');
  // Sane tree order/count unchanged by the seen rule.
  const tree = { id: 1, children: [{ id: 2, children: [] },
    { id: 3, children: [{ id: 4, children: [] }] }] };
  const order = [], seen2 = new Map();
  const walkTree = (n, d) => {
    if (seen2.has(n) && seen2.get(n) <= d) return;
    seen2.set(n, d); order.push(n.id);
    for (const c of n.children) walkTree(c, d + 1);
  };
  walkTree(tree, 0);
  assert.deepEqual(order, [1, 2, 3, 4]);
});

test('tile mount/update sane golden unchanged (18 roots visible)', async () => {
  globalThis.UniverseRuntime = {
    constrained: false,
    terrainFetch: async () => { throw Error('no net in test'); },
    decodePixels: async () => { throw Error('no decode in test'); },
    quality: () => ({ tileConcurrency: 4, anisotropy: 4 }),
  };
  class V3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
  class Attr { constructor(a, n) { this.array = ArrayBuffer.isView(a) ? a : new Float32Array(a); this.itemSize = n; } }
  class Geom { constructor() { this.attributes = {}; }
    setAttribute(k, v) { this.attributes[k] = v; } setIndex(i) { this.index = i; }
    computeVertexNormals() {} computeBoundingSphere() {} dispose() {} }
  class Mesh { constructor(g, m) { this.geometry = g; this.material = m;
      this.position = new V3(); this.children = []; this.visible = true; this.matrixAutoUpdate = true; }
    updateMatrix() {} removeFromParent() {} }
  class Group { constructor() { this.children = []; this.position = new V3(); this.matrixAutoUpdate = true; }
    add(o) { this.children.push(o); o.parent = this; } updateMatrix() {} removeFromParent() {} }
  const T = { MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
    Group, BufferGeometry: Geom, Float32BufferAttribute: Attr,
    Uint16BufferAttribute: Attr, Uint32BufferAttribute: Attr, Mesh,
    FrontSide: 0, SRGBColorSpace: 'srgb',
    Texture: class { constructor(i) { this.image = i; } } };
  const E = { local: (lat, lon, h) => { const R = 6371000 + h;
      return [R * Math.cos(lat) * Math.sin(lon), R * Math.sin(lat), R * Math.cos(lat) * Math.cos(lon)]; },
    sample: () => 0 };
  const m = EarthTiles.mount(T, E, new Group(), new V3(0, 0, 0), { isTexture: true }, null);
  assert.equal(m.stats.resident, 18);
  assert.equal(m.stats.nodes, 18);
  const R = 6371000, lat = 28.6084 * Math.PI / 180, lon = -80.6043 * Math.PI / 180;
  const p = E.local(lat, lon, 200000);
  const cam = { position: new V3(p[0], p[1] - R, p[2]) };
  m.update(cam);
  await new Promise((r) => setTimeout(r, 400)); // pass the 350 ms tick throttle
  m.update(cam);
  // Pre-edit golden: one root pair refined (18 + 8 children).
  assert.equal(m.stats.visible, 18);
  assert.equal(m.stats.resident, 18);
  assert.equal(m.stats.nodes, 26);
  assert.equal(m.dispose(), true);
  await new Promise((r) => setTimeout(r, 10)); // let load rejection settle/clear timer
});

/* ---------- (2) cinematic detailNormalClone: by-design bound ---------- */

test('detailNormalClone count is exactly distinct transforms (by design)', () => {
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(src('universe-cinematic.js'), sandbox);
  const clone = sandbox.window.UniverseCinematic.detailNormalClone;
  const fake = (uuid) => ({ uuid, anisotropy: 4, rotation: 0, needsUpdate: false,
    repeat: { x: 1, y: 1, copy(v) { this.x = v.x; this.y = v.y; } },
    offset: { x: 0, y: 0, copy(v) { this.x = v.x; this.y = v.y; } },
    center: { x: 0, y: 0, copy(v) { this.x = v.x; this.y = v.y; } },
    clone() { const t = fake(uuid + '-c'); t.anisotropy = this.anisotropy; return t; } });
  const nm = (rx) => ({ repeat: { x: rx, y: 1 }, offset: { x: 0, y: 0 },
    center: { x: 0, y: 0 }, rotation: 0, channel: 0 });
  const cache = new Map(), steel = fake('steel');
  // 200 materials, 3 distinct transforms => exactly 3 clones.
  for (let i = 0; i < 200; i++) clone(cache, steel, nm(1 + (i % 3)), 8);
  assert.equal(cache.size, 3, 'sharing is already minimal per transform');
  // Distinct transforms each get their exact clone (no cap/quantise).
  for (let i = 0; i < 50; i++) clone(cache, steel, nm(10 + i), 8);
  assert.equal(cache.size, 53);
  // Shipped-scene bound pins: fresh local Map per apply, per-material
  // done set, retry skips 4096px clones, success latches, census kept.
  const cine = src('universe-cinematic.js');
  assert.match(cine, /const clones=new Map\(\);/);
  assert.match(cine, /const done=new Set\(\);/);
  assert.match(cine, /if\(m\.normalMap\?\.image\?\.width>=4096\)continue;/);
  assert.match(cine, /if\(L\.cinematicReady\)return;/);
  assert.match(cine, /L\.cinematicDetailTextures=clones\.size;L\.cinematicDetailClones=\[\.\.\.clones\.values\(\)\];/);
  assert.match(cine, /deep-local-105 audit verdict, by design/);
});

/* ---------- (3) lunx WeakRef dead entries swept ---------- */

function lunxWithFakeWeakRef() {
  const registry = [];
  let derefCalls = 0;
  class FakeWeakRef {
    constructor(t) { this.t = t; this.dead = false; registry.push(this); }
    deref() { derefCalls++; return this.dead ? undefined : this.t; }
  }
  const window = {};
  vm.runInContext(src('lunx-assets.js'),
    vm.createContext({ window, console, WeakRef: FakeWeakRef }));
  return { api: window.LunxAssets, registry,
    derefs: () => derefCalls, resetDerefs: () => { derefCalls = 0; } };
}
const tex = () => ({ isTexture: true, source: { data: { width: 64, height: 64 } },
  colorSpace: '', wrapS: 1000, wrapT: 1000, magFilter: 1006, minFilter: 1008,
  flipY: false, channel: 0, generateMipmaps: true, format: 1023, type: 1009,
  anisotropy: 1, repeat: { x: 1, y: 1 }, offset: { x: 0, y: 0 },
  center: { x: 0, y: 0 }, rotation: 0, dispose() {} });
function gltf(materials, hashes) {
  const textures = hashes.map((_, i) => ({ source: i }));
  const associations = new Map();
  let next = 0;
  for (const m of materials)
    for (const v of Object.values(m))
      if (v?.isTexture && !associations.has(v)) associations.set(v, { textures: next++ });
  return { __imageHashes: hashes, parser: { associations, json: { textures } },
    scene: { children: materials.map((material) => ({ material, children: [] })) } };
}

test('canonicalTextures dead WeakRefs swept past 512; live entries kept', () => {
  const { api, registry, derefs, resetDerefs } = lunxWithFakeWeakRef();
  const mats = [], hashes = [];
  for (let i = 0; i < 600; i++) { mats.push({ map: tex() }); hashes.push('h' + i); }
  const firstTex = mats[0].map;
  api.shareIdenticalTextures(gltf(mats, hashes));
  assert.equal(registry.length, 600);
  // All but the first canonical die (assembly evicted/GC'd).
  registry.forEach((r, i) => { r.dead = i !== 0; });
  resetDerefs();
  // Next load reuses the live h0 canonical exactly as before.
  const m = { map: tex() };
  const report = api.shareIdenticalTextures(gltf([m], ['h0']));
  assert.ok(derefs() >= 600, 'sweep dereferenced every retained entry (was: lookup only)');
  assert.equal(m.map, firstTex, 'live canonical still shared, golden unchanged');
  assert.equal(report.shared, 1);
});

test('below the sweep threshold no scan; image-data map sweeps too (pinned)', () => {
  const { api, registry, derefs, resetDerefs } = lunxWithFakeWeakRef();
  const mats = [], hashes = [];
  for (let i = 0; i < 10; i++) { mats.push({ map: tex() }); hashes.push('s' + i); }
  api.shareIdenticalTextures(gltf(mats, hashes));
  registry.forEach((r) => { r.dead = true; });
  resetDerefs();
  const m = { map: tex() };
  api.shareIdenticalTextures(gltf([m], ['fresh']));
  assert.equal(derefs(), 0, 'small registry: no sweep cost on the sane path');
  const lunx = src('lunx-assets.js');
  assert.match(lunx, /function pruneDeadWeakRefs\(map\)\{if\(map\.size<=512\)return 0;/);
  assert.match(lunx, /pruneDeadWeakRefs\(canonicalImageData\);/);
  assert.match(lunx, /pruneDeadWeakRefs\(canonicalTextures\);/);
});
