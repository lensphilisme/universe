// Scene LOD (launch bulk) — universe-scene-lod.js.
// Proves: cabin interior hides outside cabin views and returns in them;
// Merlin internals hide when the engine bay is small on screen while
// bell exteriors stay; site dressing gates by camera distance; subpixel
// detail hides below 0.5 px and returns above 1.25 px; nothing is ever
// moved, rescaled or replaced; invalid spheres fail closed (never hidden).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../universe-scene-lod.js', import.meta.url), 'utf8');

// --- minimal THREE mock -------------------------------------------------
class V3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  clone() { return new V3(this.x, this.y, this.z); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  min(v) { this.x = Math.min(this.x, v.x); this.y = Math.min(this.y, v.y); this.z = Math.min(this.z, v.z); return this; }
  max(v) { this.x = Math.max(this.x, v.x); this.y = Math.max(this.y, v.y); this.z = Math.max(this.z, v.z); return this; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  applyMatrix4(m) {
    const e = m.elements, x = this.x, y = this.y, z = this.z;
    this.x = e[0] * x + e[4] * y + e[8] * z + e[12];
    this.y = e[1] * x + e[5] * y + e[9] * z + e[13];
    this.z = e[2] * x + e[6] * y + e[10] * z + e[14];
    return this;
  }
  toArray() { return [this.x, this.y, this.z]; }
  setFromMatrixPosition(m) { const e = m.elements; this.x = e[12]; this.y = e[13]; this.z = e[14]; return this; }
}
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
class Box3 {
  constructor() { this.min = new V3(Infinity, Infinity, Infinity); this.max = new V3(-Infinity, -Infinity, -Infinity); }
  isEmpty() { return this.max.x < this.min.x; }
  setFromObject(o) {
    const b = new Box3();
    const walk = (n) => {
      if (n._bounds) { b.min.min(n._bounds.min); b.max.max(n._bounds.max); }
      else if (n.geometry && n.geometry.boundingSphere) {
        const c = n.geometry.boundingSphere.center, r = n.geometry.boundingSphere.radius;
        b.min.min(new V3(c.x - r, c.y - r, c.z - r)); b.max.max(new V3(c.x + r, c.y + r, c.z + r));
      }
      for (const ch of (n.children || [])) walk(ch);
    };
    walk(o);
    this.min.copy(b.min); this.max.copy(b.max);
    return this;
  }
  union(b) { this.min.min(b.min); this.max.max(b.max); return this; }
  containsPoint(p) {
    return p.x >= this.min.x && p.x <= this.max.x && p.y >= this.min.y && p.y <= this.max.y && p.z >= this.min.z && p.z <= this.max.z;
  }
  getCenter(t) { return t.copy(this.min).add(this.max).multiplyScalar(0.5); }
  getSize(t) { return t.copy(this.max).sub(this.min); }
  clone() { const b = new Box3(); b.min.copy(this.min); b.max.copy(this.max); return b; }
  makeEmpty() { this.min = new V3(Infinity, Infinity, Infinity); this.max = new V3(-Infinity, -Infinity, -Infinity); return this; }
  copy(b) { this.min.copy(b.min); this.max.copy(b.max); return this; }
  expandByPoint(p) { this.min.min(p); this.max.max(p); return this; }
  applyMatrix4(m) {
    const mn = this.min.clone(), mx = this.max.clone();
    this.makeEmpty();
    for (const x of [mn.x, mx.x]) for (const y of [mn.y, mx.y]) for (const z of [mn.z, mx.z])
      this.expandByPoint(new V3(x, y, z).applyMatrix4(m));
    return this;
  }
}
/* deep-local-98: bounded *98 helpers compute matrices directly, so fakes
 * carry real matrix/matrixWorld/updateMatrix like THREE objects. */
class M4 {
  constructor() { this.elements = [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; }
  copy(m) { this.elements = m.elements.slice(); return this; }
  multiplyMatrices(a, b) {
    const ae = a.elements, be = b.elements, r = new Array(16);
    for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) {
      let s = 0; for (let k = 0; k < 4; k++) s += ae[k*4+row] * be[c*4+k];
      r[c*4+row] = s;
    }
    this.elements = r; return this;
  }
  invert() { /* affine, orthonormal rotation (fakes never rotate/scale) */
    const e = this.elements;
    const r = [e[0],e[4],e[8],0, e[1],e[5],e[9],0, e[2],e[6],e[10],0, 0,0,0,1];
    r[12] = -(r[0]*e[12] + r[4]*e[13] + r[8]*e[14]);
    r[13] = -(r[1]*e[12] + r[5]*e[13] + r[9]*e[14]);
    r[14] = -(r[2]*e[12] + r[6]*e[13] + r[10]*e[14]);
    this.elements = r; return this;
  }
}
const T = { Vector3: V3, Box3, Matrix4: M4 };
function loadApi() {
  const sandbox = { module: { exports: {} }, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'universe-scene-lod.js' });
  return sandbox.module.exports;
}
const LOD = loadApi();

// --- fake scene graph ---------------------------------------------------
let uid = 0;
function obj(name, extra = {}) {
  const o = {
    uuid: 'uuid-' + (++uid), name, children: [], parent: null,
    visible: true, userData: {},
    position: new V3(), quaternion: { x: 0, y: 0, z: 0, w: 1 }, scale: new V3(1, 1, 1),
    matrix: new M4(), matrixWorld: new M4(),
    matrixAutoUpdate: true, matrixWorldAutoUpdate: true, matrixWorldNeedsUpdate: false,
    updateMatrix() {
      this.matrix.elements = [1,0,0,0,0,1,0,0,0,0,1,0,this.position.x,this.position.y,this.position.z,1];
      this.matrixWorldNeedsUpdate = true;
    },
    worldToLocal(v) { return v; },
    localToWorld(v) { return v; },
    traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
    getObjectByName(n) { let hit = null; this.traverse((x) => { if (!hit && x.name === n) hit = x; }); return hit; },
    add(c) { c.parent = this; this.children.push(c); return this; },
    ...extra,
  };
  return o;
}
function mesh(name, radius, extra = {}) {
  const m = obj(name, {
    isMesh: true,
    geometry: { attributes: { position: { count: 12 } }, boundingSphere: { center: new V3(0, 0, 0), radius } },
    material: { name: '' },
    ...extra,
  });
  // Bounds for Box3.setFromObject: centre +/- radius (local == world in the mock).
  m._bounds = { min: new V3(-radius, -radius, -radius), max: new V3(radius, radius, radius) };
  m.geometry.boundingBox = { min: m._bounds.min.clone(), max: m._bounds.max.clone() };
  return m;
}
function camAt(x, y, z, fov = 60) { return { position: new V3(x, y, z), fov }; }
function launchScene() {
  const lunxRoot = obj('Scene');
  const booster = obj('V26_Booster_visual_ROOT');
  const upper = obj('V26_Upper_stack_visual_ROOT');
  lunxRoot.add(booster); lunxRoot.add(upper);
  const pad = obj('ImportedPad');
  return { lunxRoot, booster, upper, pad };
}

test('cabin interior hides in exterior views, shows in cabin views', () => {
  const api = LOD.createController(T);
  const { lunxRoot, upper, pad } = launchScene();
  const cabin = obj('DragonCabin_Interior');
  const seat = mesh('Four_independent_seat_assemblies_01', 1.2);
  const consoleMesh = mesh('Flight_display_console_01', 0.8);
  cabin.add(seat); cabin.add(consoleMesh); upper.add(cabin);
  const n = api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  assert.ok(n >= 2, 'cabin meshes classified, got ' + n);
  const r1 = api.update(camAt(0, 2, 50), 'ground', new V3(0, 0, 0), 844);
  assert.equal(seat.visible, false, 'seat hidden from the ground view');
  assert.equal(consoleMesh.visible, false, 'console hidden from the ground view');
  assert.equal(r1.hidden.cabin, 2);
  const r2 = api.update(camAt(0, 2, 50), 'cabin', new V3(0, 0, 0), 844);
  assert.equal(seat.visible, true, 'seat back in the cabin view');
  assert.equal(consoleMesh.visible, true, 'console back in the cabin view');
  assert.equal(r2.hidden.cabin, 0);
  assert.equal(r2.cabinVisible, true);
});

test('cabin shows when the camera is physically inside the cabin box', () => {
  const api = LOD.createController(T);
  const { lunxRoot, upper, pad } = launchScene();
  const cabin = obj('DragonCabin_Interior');
  const seat = mesh('Seat_1_panel', 0.5);
  cabin.add(seat); upper.add(cabin);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  // Camera at the origin is inside the seat's +/-0.5 box.
  const r = api.update(camAt(0, 0, 0), 'ground', new V3(0, 0, 0), 844);
  assert.equal(seat.visible, true, 'inside the cabin box the interior shows even in ground mode');
  assert.equal(r.cabinVisible, true);
});

test('Merlin internals gate on engine-bay screen size; bells never gate', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const inner = mesh('V20_Merlin_01_turbopump', 0.4);
  inner.userData.v60Finish = { kind: 'engine', region: 'merlin' };
  const bell = mesh('V20_Merlin_01_nozzle_bell', 1.8);
  bell.userData.v60Finish = { kind: 'bell', region: 'merlin' };
  booster.add(inner); booster.add(bell);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  // Engine bay: union of the Merlin internals, radius ~0.7 (half-diagonal of the +/-0.4 box).
  // At 300 m, 844 px height, 60 deg fov: bay spans ~2*0.7*731/300 = 3.4 px < 6 -> internals hide.
  const far = api.update(camAt(0, 0, 300), 'chase', new V3(0, 0, 0), 844);
  assert.equal(inner.visible, false, 'Merlin internals hide at chase distance');
  assert.equal(bell.visible, true, 'bell exterior stays at chase distance');
  assert.ok(far.engineBayPx !== null && far.engineBayPx < 6, 'bay px small far away, got ' + far.engineBayPx);
  // At 20 m the bay spans ~51 px -> internals show.
  const near = api.update(camAt(0, 0, 20), 'chase', new V3(0, 0, 0), 844);
  assert.equal(inner.visible, true, 'Merlin internals show up close');
  assert.ok(near.engineBayPx > 10, 'bay px large up close, got ' + near.engineBayPx);
});

test('site dressing gates by camera distance', () => {
  const api = LOD.createController(T);
  const { lunxRoot, pad } = launchScene();
  const pine = mesh('env_dl_pine_3', 8);
  const fence = mesh('env_dl_fence_12_4', 3);
  pad.add(pine); pad.add(fence);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  const near = api.update(camAt(0, 0, 100), 'ground', new V3(0, 0, 0), 844);
  assert.equal(pine.visible, true, 'tree shows at 100 m');
  assert.equal(fence.visible, true, 'fence shows at 100 m');
  assert.equal(near.hidden.site, 0);
  const far = api.update(camAt(0, 0, 2000), 'orbit', new V3(0, 0, 0), 844);
  assert.equal(pine.visible, false, 'tree hides at 2000 m');
  assert.equal(fence.visible, false, 'fence hides at 2000 m');
  assert.equal(far.hidden.site, 2);
});

test('subpixel detail hides below 0.5 px, returns above 1.25 px, with hysteresis', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const bolt = mesh('V19_fastener_012', 0.05);
  booster.add(bolt);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  // 0.05 m radius at 300 m: 2*0.05*731/300 = 0.24 px -> hidden.
  api.update(camAt(0, 0, 300), 'chase', new V3(0, 0, 0), 844);
  assert.equal(bolt.visible, false, '5 cm bolt hides at 300 m');
  // At 100 m: 0.73 px -> still hidden (hysteresis: needs 1.25 px to return).
  api.update(camAt(0, 0, 100), 'chase', new V3(0, 0, 0), 844);
  assert.equal(bolt.visible, false, 'bolt stays hidden at 0.73 px (hysteresis)');
  // At 40 m: 1.83 px -> returns.
  api.update(camAt(0, 0, 40), 'chase', new V3(0, 0, 0), 844);
  assert.equal(bolt.visible, true, 'bolt returns at 1.83 px');
});

test('invalid bounding spheres fail closed: never hidden', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const bad = mesh('V19_fastener_013', NaN);
  booster.add(bad);
  const n = api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  assert.equal(n, 0, 'mesh with an invalid sphere is not managed');
  api.update(camAt(0, 0, 100000), 'orbit', new V3(0, 0, 0), 844);
  assert.equal(bad.visible, true, 'invalid-sphere mesh stays visible at any distance');
});

test('flame/exhaust/plume meshes are never LOD-managed', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const fx = mesh('V20_Merlin_01_EXHAUST_SCALE', 0.4);
  fx.userData.v60Finish = { kind: 'engine', region: 'merlin' };
  const plume = mesh('V29_FX_Flame_01', 1.5);
  booster.add(fx); booster.add(plume);
  const n = api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  assert.equal(n, 0, 'effect meshes excluded, got ' + n);
  api.update(camAt(0, 0, 100000), 'orbit', new V3(0, 0, 0), 844);
  assert.equal(fx.visible, true);
  assert.equal(plume.visible, true);
});

test('LOD never moves, rescales or retextures anything; restore() returns base visibility', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const bolt = mesh('V19_fastener_014', 0.05);
  booster.add(bolt);
  const before = { p: bolt.position.toArray(), s: bolt.scale.toArray(), mat: bolt.material };
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  api.update(camAt(0, 0, 300), 'chase', new V3(0, 0, 0), 844);
  assert.equal(bolt.visible, false);
  assert.deepEqual(bolt.position.toArray(), before.p, 'position untouched');
  assert.deepEqual(bolt.scale.toArray(), before.s, 'scale untouched');
  assert.equal(bolt.material, before.mat, 'material untouched');
  api.restore();
  assert.equal(bolt.visible, true, 'restore returns base visibility');
  const rep = api.report();
  assert.equal(rep.managed, 1);
  assert.equal(rep.sets.detail, 1);
});

test('classify is idempotent for unchanged roots', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  booster.add(mesh('V19_fastener_015', 0.05));
  const L = { lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) };
  assert.equal(api.classify(L), 1);
  assert.equal(api.classify(L), 1, 'second classify with the same roots is a no-op');
});

test('pixelsFor/focalPx match the assembly-budget screen-size math', () => {
  assert.equal(LOD.pixelsFor(2, 300, 731).toFixed(1), '9.8');
  assert.ok(LOD.focalPx(844, 60) > 700 && LOD.focalPx(844, 60) < 750);
  assert.equal([...LOD.CABIN_VIEWS].join(','), 'cabin,screens,window-fwd,window-side');
  assert.equal(LOD.isCabinView('cabin'), true);
  assert.equal(LOD.isCabinView('chase'), false);
});

test('preserved LOD history re-applies actual hiding on every frame',()=>{const api=LOD.createController(T);const {lunxRoot,upper,booster,pad}=launchScene();const cabin=obj('DragonCabin_Interior'),seat=mesh('Seat_1_panel',.5),bolt=mesh('V19_fastener_020',.05);cabin.add(seat);upper.add(cabin);booster.add(bolt);api.classify({lunxRoot,importedPad:pad});for(let i=0;i<4;i++){api.restore(true);api.update(camAt(0,0,300),'chase',new V3(),844,i*3000);assert.equal(seat.visible,false);assert.equal(bolt.visible,false);}assert.ok(api.coldRoots(9000,8000).includes(seat));api.restore(true);api.update(camAt(0,0,20),'cabin',new V3(),844,10000);assert.equal(seat.visible,true);assert.equal(bolt.visible,true);});
test('LOD never resurrects a mesh hidden by an authored animation after restore',()=>{const api=LOD.createController(T);const {lunxRoot,booster,pad}=launchScene();const bolt=mesh('V19_fastener_021',.05);booster.add(bolt);api.classify({lunxRoot,importedPad:pad});api.update(camAt(0,0,300),'chase',new V3(),844);api.restore(true);bolt.visible=false;api.update(camAt(0,0,20),'chase',new V3(),844);assert.equal(bolt.visible,false);});

test('original tower detail participates in subpixel culling without suppressing structural meshes or effects',()=>{const api=LOD.createController(T);const {lunxRoot,pad}=launchScene();const tower=obj('Tower'),bolt=mesh('bolt',.02),frame=mesh('Tower main frame',15),effect=mesh('water spray',.01);tower.add(bolt);tower.add(frame);tower.add(effect);lunxRoot.add(tower);api.classify({lunxRoot,importedPad:pad});api.update(camAt(0,0,300),'ground',new V3(),431);assert.equal(bolt.visible,false);assert.equal(frame.visible,true);assert.equal(effect.visible,true);api.restore(true);api.update(camAt(0,0,2),'ground',new V3(),431);assert.equal(bolt.visible,true);});

test('pad geometry bounds reclassify after authored foundation adjustment',()=>{const api=LOD.createController(T);const {lunxRoot,pad}=launchScene();const bolt=mesh('pad bolt',.1);pad.add(bolt);const L={lunxRoot,importedPad:pad};api.classify(L);api.update(camAt(0,0,1000),'ground',new V3(),844);assert.equal(bolt.visible,false);bolt.position.z=1000; /* deep-local-98: box98 refreshes matrixWorld like real setFromObject */L.siteLodRevision=1;api.classify(L);api.update(camAt(0,0,1001),'ground',new V3(),844);assert.equal(bolt.visible,true);});

test('authored V60 bell shells survive subpixel culling and bottom inspection restores the full bay', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const shell = mesh('pCube1_2918987466176_mesh_8', 0.3);
  shell.userData.v60Finish = {kind:'engine',region:'merlin',bellExterior:true};
  const part = mesh('internal', 0.45);
  part.userData.v60Finish = {kind:'engine',region:'merlin'};
  booster.add(shell); booster.add(part);
  const tree = mesh('env_dl_tree_120', 3), leaves = mesh('unlabelled', 1);
  tree.add(leaves); pad.add(tree);
  api.classify({lunxRoot, importedPad:pad, padPos:new V3()});
  api.update(camAt(0,0,5000), 'chase', new V3(), 320);
  assert.equal(shell.visible,true);
  assert.equal(part.visible,false);
  assert.equal(leaves.visible,false);
  api.update(camAt(0,0,130), 'bottom', new V3(), 320);
  assert.equal(part.visible,true);
  assert.equal(leaves.visible,true);
});

test('rigid-batched originals get no record; tagged batch gates at 1500 m with hysteresis', () => {
  const api = LOD.createController(T);
  const { lunxRoot, pad } = launchScene();
  const original = mesh('env_dl_fence_12_4', 3);
  original.visible = false;
  original.userData.rigidBatched = true;
  const batch = mesh('V60 rigid batch', 10, { isInstancedMesh: true });
  batch.boundingSphere = { center: new V3(0, 0, 0), radius: 10 };
  batch.userData.rigidBatch = { instances: 40 };
  batch.userData.siteKind = 'fence';
  pad.add(original); pad.add(batch);
  const n = api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  assert.equal(n, 1, 'only the batch mesh is managed, got ' + n);
  api.update(camAt(0, 0, 100), 'ground', new V3(0, 0, 0), 844, 0);
  assert.equal(batch.visible, true, 'batch shows near the pad');
  api.update(camAt(0, 0, 1600), 'orbit', new V3(0, 0, 0), 844, 1000);
  assert.equal(batch.visible, true, 'inside 1500*1.1 the batch still shows');
  api.update(camAt(0, 0, 2000), 'orbit', new V3(0, 0, 0), 844, 2000);
  assert.equal(batch.visible, false, 'batch hides beyond 1650 m');
  assert.equal(original.visible, false);
  const cold = api.coldRoots(2000 + 8000, 8000);
  assert.ok(cold.includes(batch), 'hidden batch may go cold');
  assert.ok(!cold.includes(original), 'batched original never goes cold');
  api.update(camAt(0, 0, 1600), 'orbit', new V3(0, 0, 0), 844, 11000);
  assert.equal(batch.visible, false, 'hysteresis: still hidden at 1600 m');
  api.update(camAt(0, 0, 1400), 'ground', new V3(0, 0, 0), 844, 12000);
  assert.equal(batch.visible, true, 'batch returns inside 1500 m');
  assert.equal(original.visible, false, 'original never resurrects');
  api.restore();
  assert.equal(original.visible, false, 'restore never resurrects a batched original');
});

test('stale record for a since-batched original cannot resurrect or go cold', () => {
  const api = LOD.createController(T);
  const { lunxRoot, pad } = launchScene();
  const fence = mesh('env_dl_fence_9_1', 3);
  pad.add(fence);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  api.update(camAt(0, 0, 2000), 'orbit', new V3(0, 0, 0), 844, 0);
  assert.equal(fence.visible, false, 'LOD hid it first (saved base visibility is true)');
  // Batching replaces it while the stale record still exists.
  fence.userData.rigidBatched = true;
  api.restore(true);
  assert.equal(fence.visible, false, 'restore does not resurrect the batched original');
  assert.ok(!api.coldRoots(100000, 8000).includes(fence), 'coldRoots excludes batched originals');
  api.update(camAt(0, 0, 100), 'ground', new V3(0, 0, 0), 844, 20000);
  assert.equal(fence.visible, false, 'near update does not resurrect it either');
});

test('Merlin pipe/fastener internals gate with the engine bay; exterior hardware and bells do not', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const inner = mesh('V20_Merlin_01_turbopump', 0.4);
  inner.userData.v60Finish = { kind: 'engine', region: 'merlin' };
  // Large-radius bay hardware: ~9.7 px at 300 m, far above the 0.5 px
  // subpixel rule — only Merlin gating can hide these at chase.
  const pipe = mesh('V20_Merlin_01_feedline_pipe', 2);
  pipe.userData.v60Finish = { kind: 'pipe', region: 'merlin' };
  const clamp = mesh('V20_Merlin_01_flange_fastener', 2);
  clamp.userData.v60Finish = { kind: 'fastener', region: 'merlin' };
  const raceway = mesh('V20_stage1_raceway_pipe', 2);
  raceway.userData.v60Finish = { kind: 'pipe', region: 'stage1' };
  const skinBolt = mesh('V20_stage1_skin_fastener', 2);
  skinBolt.userData.v60Finish = { kind: 'fastener', region: 'stage1' };
  const shell = mesh('pCube1_2918987466176_mesh', 2);
  shell.userData.v60Finish = { kind: 'pipe', region: 'merlin', bellExterior: true };
  const bell = mesh('V20_Merlin_01_nozzle_bell', 2);
  bell.userData.v60Finish = { kind: 'bell', region: 'merlin' };
  const vac = mesh('V20_M1D_vac_nozzle', 2);
  vac.userData.v60Finish = { kind: 'vacuum', region: 'merlin' };
  for (const m of [inner, pipe, clamp, raceway, skinBolt, shell, bell, vac]) booster.add(m);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  // Bay sphere comes from the engine record only (radius ~0.69), so at
  // 300 m it spans ~3.4 px < 14: all Merlin internals hide together.
  const far = api.update(camAt(0, 0, 300), 'chase', new V3(0, 0, 0), 844);
  assert.equal(pipe.visible, false, 'merlin pipe hides at chase distance');
  assert.equal(clamp.visible, false, 'merlin fastener hides at chase distance');
  assert.equal(raceway.visible, true, 'exterior raceway pipe is never Merlin-gated');
  assert.equal(skinBolt.visible, true, 'exterior fastener is never Merlin-gated');
  assert.equal(shell.visible, true, 'bellExterior shell never gates');
  assert.equal(bell.visible, true, 'bell never gates');
  assert.equal(vac.visible, true, 'vacuum nozzle never gates');
  assert.equal(far.hidden.merlin, 3, 'engine+pipe+fastener counted as merlin');
  // Bottom view guard: full bay inspection at any distance.
  api.update(camAt(0, 0, 300), 'bottom', new V3(0, 0, 0), 844);
  assert.equal(pipe.visible, true, 'bottom view keeps merlin pipe');
  assert.equal(clamp.visible, true, 'bottom view keeps merlin fastener');
  // 145 m inspection guard: bay px still <14 at 100 m, internals stay.
  api.update(camAt(0, 0, 100), 'chase', new V3(0, 0, 0), 844);
  assert.equal(pipe.visible, true, 'inside 145 m the merlin pipe stays');
  assert.equal(clamp.visible, true, 'inside 145 m the merlin fastener stays');
});

// --- accessor-capture visibility ownership (2026-12-12) -----------------
// LOD flips rec.hidden on transitions only and never writes o.visible;
// authored writes are captured by the setter even while LOD-hidden.
test('authored write while LOD-hidden (true->false) is never resurrected', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const bolt = mesh('V19_fastener_030', 0.05);
  booster.add(bolt);
  api.classify({ lunxRoot, importedPad: pad });
  api.update(camAt(0, 0, 300), 'chase', new V3(), 844);
  assert.equal(bolt.visible, false, 'LOD-hidden at 300 m');
  bolt.visible = false; // authored animation hides it while LOD-hidden
  assert.equal(api.authoredVisible(bolt), false, 'setter captured the authored hide');
  api.update(camAt(0, 0, 20), 'chase', new V3(), 844);
  assert.equal(bolt.visible, false, 'band return does not resurrect an authored hide');
  bolt.visible = true; // authored show while band wants it shown
  assert.equal(bolt.visible, true, 'authored show takes effect in-band');
});

test('authored write while LOD-hidden (false->true) shows only when the band returns', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const bolt = mesh('V19_fastener_031', 0.05);
  bolt.visible = false; // authored-hidden before classify
  booster.add(bolt);
  api.classify({ lunxRoot, importedPad: pad });
  api.update(camAt(0, 0, 20), 'chase', new V3(), 844);
  assert.equal(bolt.visible, false, 'authored hide holds in-band');
  api.update(camAt(0, 0, 300), 'chase', new V3(), 844);
  bolt.visible = true; // authored show while LOD-hidden
  assert.equal(api.authoredVisible(bolt), true, 'setter captured the authored show');
  assert.equal(bolt.visible, false, 'still LOD-hidden until the band returns');
  api.update(camAt(0, 0, 20), 'chase', new V3(), 844);
  assert.equal(bolt.visible, true, 'authored show appears on band return');
});

test('steady state is zero visibility transitions; band changes count once per mesh', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  for (let i = 0; i < 50; i++) booster.add(mesh('bolt_' + i, 0.05));
  api.classify({ lunxRoot, importedPad: pad });
  const r1 = api.update(camAt(0, 0, 300), 'chase', new V3(), 844, 0);
  assert.equal(r1.hidden.detail, 50);
  assert.equal(r1.visibilityTransitions, 50, 'one transition per newly hidden mesh');
  for (let f = 1; f <= 5; f++) {
    api.restore(true); // per-frame relinquish in lunx-model update()
    const r = api.update(camAt(0, 0, 300), 'chase', new V3(), 844, f * 16);
    assert.equal(r.visibilityTransitions, 50, 'steady frame ' + f + ': zero writes/transitions');
    assert.equal(r.hidden.detail, 50, 'still hidden');
  }
  const r2 = api.update(camAt(0, 0, 20), 'chase', new V3(), 844, 100);
  assert.equal(r2.visibilityTransitions, 100, 'band return: one transition per mesh');
});

test('restore(true) is a no-op; full restore() unhides and the next update re-gates', () => {
  const api = LOD.createController(T);
  const { lunxRoot, pad } = launchScene();
  const bolt = mesh('env_dl_fence_1_1', 3); // site kind: coldRoots-eligible
  pad.add(bolt);
  api.classify({ lunxRoot, importedPad: pad });
  api.update(camAt(0, 0, 2000), 'orbit', new V3(), 844, 0);
  assert.equal(bolt.visible, false);
  api.restore(true);
  assert.equal(bolt.visible, false, 'restore(true) no longer rewrites visibility between frames');
  assert.ok(api.coldRoots(100000, 8000).includes(bolt), 'cold history survives restore(true)');
  api.restore();
  assert.equal(bolt.visible, true, 'full restore unhides to authored visibility');
  assert.ok(!api.coldRoots(100000, 8000).includes(bolt), 'full restore clears cold history');
  api.update(camAt(0, 0, 2000), 'orbit', new V3(), 844, 200000);
  assert.equal(bolt.visible, false, 'next update re-gates by band');
});

test('rigid-batched original never resurrects through accessor, restore, or reclassify', () => {
  const api = LOD.createController(T);
  const { lunxRoot, pad } = launchScene();
  const fence = mesh('env_dl_fence_9_2', 3);
  pad.add(fence);
  const L = { lunxRoot, importedPad: pad };
  api.classify(L);
  api.update(camAt(0, 0, 2000), 'orbit', new V3(), 844, 0);
  assert.equal(fence.visible, false, 'LOD hid it first');
  // tagRigidBatch pattern: flag + visible=false, through the setter.
  fence.userData.rigidBatched = true;
  fence.visible = false;
  fence.visible = true; // even an authored-style write cannot resurrect it
  assert.equal(fence.visible, false, 'getter suppresses batched originals');
  api.restore();
  assert.equal(fence.visible, false, 'full restore does not resurrect');
  api.update(camAt(0, 0, 100), 'ground', new V3(), 844, 1000);
  assert.equal(fence.visible, false, 'near update does not resurrect');
  L.siteLodRevision = 1;
  api.classify(L); // teardown uninstalls the accessor
  assert.equal(fence.visible, false, 'reclassify teardown leaves it hidden');
  const desc = Object.getOwnPropertyDescriptor(fence, 'visible');
  assert.equal(desc.value, false, 'visible is a plain data property again after teardown');
});

test('reclassify recaptures authored base written while LOD-hidden', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const bolt = mesh('V19_fastener_033', 0.05);
  booster.add(bolt);
  const L = { lunxRoot, importedPad: pad };
  api.classify(L);
  api.update(camAt(0, 0, 300), 'chase', new V3(), 844, 0);
  bolt.visible = false; // authored hide while LOD-hidden
  L.siteLodRevision = 1;
  api.classify(L);
  assert.equal(api.authoredVisible(bolt), false, 'authored base survives reclassify');
  api.update(camAt(0, 0, 20), 'chase', new V3(), 844, 1000);
  assert.equal(bolt.visible, false, 'no resurrection after reclassify + band return');
});

test('authoredVisible reports authored base for managed meshes, plain visible otherwise', () => {
  const api = LOD.createController(T);
  const { lunxRoot, booster, pad } = launchScene();
  const bolt = mesh('V19_fastener_034', 0.05);
  const plain = mesh('unmanaged', 1);
  plain.visible = false;
  booster.add(bolt);
  api.classify({ lunxRoot, importedPad: pad });
  api.update(camAt(0, 0, 300), 'chase', new V3(), 844, 0);
  assert.equal(bolt.visible, false, 'effective visibility is LOD-hidden');
  assert.equal(api.authoredVisible(bolt), true, 'authored base is still true (assembly save/restore)');
  assert.equal(api.authoredVisible(plain), false, 'unmanaged object reports its own visible');
});

test('constrained devices sequence approach reveals under a budget (drag-zoom crash)', () => {
  const api = LOD.createController(T, { constrained: true, revealBudget: 2, revealIntervalMs: 100 });
  const { lunxRoot, booster, pad } = launchScene();
  const bolts = [];
  for (let i = 0; i < 6; i++) { const b = mesh('V19_fastener_10' + i, 0.3); booster.add(b); bolts.push(b); }
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  // Far: all subpixel-hidden long enough to be cold/GPU-released.
  api.update(camAt(0, 0, 300), 'chase', new V3(0, 0, 0), 844, 0);
  assert.ok(bolts.every((b) => !b.visible), 'all detail hidden far away');
  // Drag closer: only the budgeted batch reveals in the first frame,
  // the rest stay pending instead of re-uploading all at once.
  const r1 = api.update(camAt(0, 0, 20), 'chase', new V3(0, 0, 0), 844, 10000);
  assert.equal(bolts.filter((b) => b.visible).length, 2, 'first reveal batch is budgeted');
  assert.equal(r1.pendingShow, 4);
  assert.equal(r1.revealBudget, 2);
  // Same instant: no further reveals until the interval passes.
  const r2 = api.update(camAt(0, 0, 20), 'chase', new V3(0, 0, 0), 844, 10050);
  assert.equal(bolts.filter((b) => b.visible).length, 2, 'interval gates the next batch');
  assert.equal(r2.pendingShow, 4);
  // Pending detail stays cold-OWNED while waiting to show (screens
  // storm fix 2026-12-13): it is still hidden, so the cold-resource
  // manager must keep its GPU resources released/owned instead of
  // wholesale-restoring everything the moment it is wanted. Only
  // actually-revealed meshes leave the cold set.
  assert.equal(api.coldRoots(100000, 8000).filter((o) => bolts.includes(o)).length, 4,
    'pending meshes remain cold-owned until revealed');
  // Batches continue until the same final state as unbudgeted LOD.
  api.update(camAt(0, 0, 20), 'chase', new V3(0, 0, 0), 844, 10100);
  const r4 = api.update(camAt(0, 0, 20), 'chase', new V3(0, 0, 0), 844, 10200);
  assert.ok(bolts.every((b) => b.visible), 'all detail eventually shows — same real detail');
  assert.equal(r4.pendingShow, 0);
});

test('desktop reveal is unbudgeted (unchanged behaviour)', () => {
  const api = LOD.createController(T, { constrained: false });
  const { lunxRoot, booster, pad } = launchScene();
  const bolts = [];
  for (let i = 0; i < 6; i++) { const b = mesh('V19_fastener_20' + i, 0.05); booster.add(b); bolts.push(b); }
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3(0, 0, 0) });
  api.update(camAt(0, 0, 300), 'chase', new V3(0, 0, 0), 844, 0);
  const r = api.update(camAt(0, 0, 20), 'chase', new V3(0, 0, 0), 844, 10000);
  assert.ok(bolts.every((b) => b.visible), 'desktop reveals immediately as before');
  assert.equal(r.pendingShow, 0);
  assert.equal(r.revealBudget, null);
});

test('constrained cabin reveal is sub-budgeted, screens first (LCD storm)', () => {
  const api = LOD.createController(T, { constrained: true });
  const { lunxRoot, upper, pad } = launchScene();
  const cabin = obj('DragonCabin_Interior');
  const consoleRoot = obj('Flight_display_console');
  const screens = [];
  for (let i = 0; i < 3; i++) { const s = mesh('LCD_screen_' + i, 0.4); consoleRoot.add(s); screens.push(s); }
  cabin.add(consoleRoot);
  const rest = [];
  for (let i = 0; i < 17; i++) { const m = mesh('Cabin_panel_' + i, 0.5); cabin.add(m); rest.push(m); }
  upper.add(cabin);
  api.classify({ lunxRoot, importedPad: pad });
  api.update(camAt(0, 2, 300), 'chase', new V3(), 844, 0);
  assert.ok(screens.every((s) => !s.visible) && rest.every((m) => !m.visible), 'cabin hidden outside');
  // Enter screens: only the cabin sub-budget (4) reveals, LCD first.
  const r1 = api.update(camAt(0, 2, 50), 'screens', new V3(), 844, 10000);
  assert.equal(r1.cabinRevealBudget, 4);
  assert.ok(screens.every((s) => s.visible), 'LCD screens reveal in the first batch');
  assert.equal(rest.filter((m) => m.visible).length, 1, 'cabin sub-budget caps the batch at 4 total');
  assert.equal(r1.cabinPending, 16);
  assert.equal(r1.pendingShow, 16);
  // Dragging inside screens at the same instant reveals nothing more.
  const r2 = api.update(camAt(5, 2, 50), 'screens', new V3(), 844, 10050);
  assert.equal(r2.cabinPending, 16, 'interval gates drag reveals — no burst');
  // Pending cabin stays cold-owned; revealed cabin leaves the cold set.
  const cold = api.coldRoots(100000, 8000);
  assert.ok(rest.filter((m) => !m.visible).every((m) => cold.includes(m)), 'pending cabin cold-owned');
  assert.ok(screens.every((s) => !cold.includes(s)), 'revealed screens no longer cold');
  // Batches continue to the same final state.
  let r;
  for (let t = 10100; t <= 11000; t += 100) r = api.update(camAt(0, 2, 50), 'screens', new V3(), 844, t);
  assert.ok(rest.every((m) => m.visible), 'whole cabin eventually shows — same real detail');
  assert.equal(r.cabinPending, 0);
  assert.equal(r.cabinRevealedTotal, 20);
});

test('constrained cabin subpixel detail stays hidden, console exempt; desktop unchanged', () => {
  for (const constrained of [true, false]) {
    const api = LOD.createController(T, { constrained });
    const { lunxRoot, upper, pad } = launchScene();
    const cabin = obj('DragonCabin_Interior');
    const consoleRoot = obj('Flight_display_console');
    const tinyScreen = mesh('LCD_screen_tiny', 0.01);
    consoleRoot.add(tinyScreen); cabin.add(consoleRoot);
    const tinyBolt = mesh('Cabin_fastener_tiny', 0.01);
    cabin.add(tinyBolt);
    upper.add(cabin);
    api.classify({ lunxRoot, importedPad: pad });
    api.update(camAt(0, 2, 300), 'chase', new V3(), 844, 0);
    api.update(camAt(0, 2, 50), 'screens', new V3(), 844, 10000);
    assert.equal(tinyScreen.visible, true, 'console/LCD never subpixel-culled (constrained=' + constrained + ')');
    assert.equal(tinyBolt.visible, !constrained,
      constrained ? 'subpixel cabin detail culled on phone' : 'desktop cabin unchanged');
  }
});

test('desktop cabin reveal is unbudgeted (unchanged behaviour)', () => {
  const api = LOD.createController(T, { constrained: false });
  const { lunxRoot, upper, pad } = launchScene();
  const cabin = obj('DragonCabin_Interior');
  const meshes = [];
  for (let i = 0; i < 20; i++) { const m = mesh('Cabin_panel_d' + i, 0.5); cabin.add(m); meshes.push(m); }
  upper.add(cabin);
  api.classify({ lunxRoot, importedPad: pad });
  api.update(camAt(0, 2, 300), 'chase', new V3(), 844, 0);
  const r = api.update(camAt(0, 2, 50), 'screens', new V3(), 844, 10000);
  assert.ok(meshes.every((m) => m.visible), 'desktop cabin shows immediately as before');
  assert.equal(r.cabinPending, 0);
  assert.equal(r.cabinRevealBudget, null);
});
