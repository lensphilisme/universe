// census234 — 2,371 MiB separation census / Dragon upper stack
// invisible / stale separation canvas.
// Audit: upper skin panels (r~5.6 m, ~98 px at pad camera) are
// 'detail' records held behind the critical-governor reveal trickle
// (255 pending + 450 deferred, 14/1148 upper meshes visible);
// cold-disposed textures kept full census GPU price + CPU payload;
// T-10 pad hold froze cold eviction for the whole pad session.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');

// --- minimal scene-LOD harness (mirrors tests/pad233-*.test.mjs) ---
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
  applyMatrix4(m) { const e = m.elements, x = this.x, y = this.y, z = this.z;
    this.x = e[0]*x + e[4]*y + e[8]*z + e[12]; this.y = e[1]*x + e[5]*y + e[9]*z + e[13];
    this.z = e[2]*x + e[6]*y + e[10]*z + e[14]; return this; }
  toArray() { return [this.x, this.y, this.z]; }
  setFromMatrixPosition(m) { const e = m.elements; this.x = e[12]; this.y = e[13]; this.z = e[14]; return this; }
}
class M4 {
  constructor() { this.elements = [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; }
  copy(m) { this.elements = m.elements.slice(); return this; }
  multiplyMatrices(a, b) { const ae = a.elements, be = b.elements, r = new Array(16);
    for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) { let s = 0;
      for (let k = 0; k < 4; k++) s += ae[k*4+row] * be[c*4+k]; r[c*4+row] = s; }
    this.elements = r; return this; }
  invert() { const e = this.elements;
    const r = [e[0],e[4],e[8],0, e[1],e[5],e[9],0, e[2],e[6],e[10],0, 0,0,0,1];
    r[12] = -(r[0]*e[12] + r[4]*e[13] + r[8]*e[14]);
    r[13] = -(r[1]*e[12] + r[5]*e[13] + r[9]*e[14]);
    r[14] = -(r[2]*e[12] + r[6]*e[13] + r[10]*e[14]);
    this.elements = r; return this; }
}
class Box3 {
  constructor() { this.min = new V3(Infinity, Infinity, Infinity); this.max = new V3(-Infinity, -Infinity, -Infinity); }
  isEmpty() { return this.max.x < this.min.x; }
  setFromObject(o) { const b = new Box3();
    const walk = (n) => { if (n._bounds) { b.min.min(n._bounds.min); b.max.max(n._bounds.max); }
      for (const ch of (n.children || [])) walk(ch); };
    walk(o); this.min.copy(b.min); this.max.copy(b.max); return this; }
  union(b) { this.min.min(b.min); this.max.max(b.max); return this; }
  getCenter(t) { return t.copy(this.min).add(this.max).multiplyScalar(0.5); }
  getSize(t) { return t.copy(this.max).sub(this.min); }
  clone() { const b = new Box3(); b.min.copy(this.min); b.max.copy(this.max); return b; }
  makeEmpty() { this.min = new V3(Infinity, Infinity, Infinity); this.max = new V3(-Infinity, -Infinity, -Infinity); return this; }
  copy(b) { this.min.copy(b.min); this.max.copy(b.max); return this; }
  expandByPoint(p) { this.min.min(p); this.max.max(p); return this; }
  applyMatrix4(m) { const mn = this.min.clone(), mx = this.max.clone(); this.makeEmpty();
    for (const x of [mn.x, mx.x]) for (const y of [mn.y, mx.y]) for (const z of [mn.z, mx.z])
      this.expandByPoint(new V3(x, y, z).applyMatrix4(m)); return this; }
}
const T = { Vector3: V3, Box3, Matrix4: M4 };
const src = read('universe-scene-lod.js');
function loadApi() { const sandbox = { module: { exports: {} }, console }; sandbox.window = sandbox;
  vm.createContext(sandbox); vm.runInContext(src, sandbox, { filename: 'universe-scene-lod.js' });
  return sandbox.module.exports; }
let uid = 0;
function obj(name, extra = {}) { const o = { uuid: 'uuid-' + (++uid), name, children: [], parent: null,
    visible: true, userData: {}, position: new V3(), quaternion: { x:0,y:0,z:0,w:1 }, scale: new V3(1,1,1),
    matrix: new M4(), matrixWorld: new M4(), matrixAutoUpdate: true, matrixWorldAutoUpdate: true,
    matrixWorldNeedsUpdate: false,
    updateMatrix() { this.matrix.elements = [1,0,0,0,0,1,0,0,0,0,1,0,this.position.x,this.position.y,this.position.z,1];
      this.matrixWorldNeedsUpdate = true; },
    worldToLocal(v) { return v; }, localToWorld(v) { return v; },
    traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
    add(c) { c.parent = this; this.children.push(c); return this; }, ...extra }; return o; }
function mesh(name, radius) { const m = obj(name, { isMesh: true,
    geometry: { attributes: { position: { count: 12 } }, boundingSphere: { center: new V3(), radius } },
    material: { name: '' } });
  m._bounds = { min: new V3(-radius,-radius,-radius), max: new V3(radius,radius,radius) }; return m; }

test('silhouette detail (>=48px) admits immediately, small detail still trickles', () => {
  const LOD = loadApi();
  const api = LOD.createController(T, { constrained: true, revealBudget: 2, revealIntervalMs: 100 });
  const lunxRoot = obj('Scene'), booster = obj('V26_Booster_visual_ROOT'),
    upper = obj('V26_Upper_stack_visual_ROOT'), pad = obj('ImportedPad');
  lunxRoot.add(booster); lunxRoot.add(upper);
  const skin = mesh('Upper_stage_skin_panel_01', 5.6); upper.add(skin);
  const dragon = mesh('Dragon_outer_surface_A_panel_04', 5.0); upper.add(dragon);
  const bolts = []; for (let i = 0; i < 6; i++) { const b = mesh('V19_fastener_' + i, 0.3); booster.add(b); bolts.push(b); }
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3() });
  assert.ok(!skin.visible && !dragon.visible, 'staged hidden before first scan');
  const cam = { position: new V3(0, 0, 30), fov: 74 };
  const r = api.update(cam, 'ground', new V3(), 844, 0);
  assert.ok(skin.visible, 'upper-stage skin visible on first scan, not budget-held');
  assert.ok(dragon.visible, 'Dragon shell visible on first scan');
  assert.ok(bolts.filter((b) => b.visible).length <= 2, 'small detail still budget-trickled');
  assert.ok(r.pendingShow > 0, 'small detail pending as before');
});

test('silhouette admission is distance-only: far camera still culls it', () => {
  const LOD = loadApi();
  const api = LOD.createController(T, { constrained: true, revealBudget: 2, revealIntervalMs: 100 });
  const lunxRoot = obj('Scene'), booster = obj('V26_Booster_visual_ROOT'),
    upper = obj('V26_Upper_stack_visual_ROOT'), pad = obj('ImportedPad');
  lunxRoot.add(booster); lunxRoot.add(upper);
  const skin = mesh('Upper_stage_skin_panel_01', 5.6); upper.add(skin);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3() });
  api.update({ position: new V3(0, 0, 70), fov: 74 }, 'ground', new V3(), 844, 0);
  assert.ok(skin.visible);
  api.update({ position: new V3(0, 0, 20000), fov: 74 }, 'chase', new V3(), 844, 1000);
  assert.ok(!skin.visible, 'subpixel at 20 km: hidden by the normal band');
  const cold = api.coldRoots(1000 + 10000, 2500);
  assert.ok(cold.includes(skin), 'distance-hidden silhouette becomes cold-eviction eligible');
});

test('cold dispose flags texture, drops CPU payload only with restore address', () => {
  const model = read('lunx-model.js'), assets = read('lunx-assets.js'), app = read('app.js');
  assert.match(model, /coldDisposed234=true/);
  assert.match(model, /evictColdTexture234/);
  assert.match(model, /delete resource\.userData\.coldDisposed234/, 'restore clears the flag');
  assert.match(assets, /function evictColdTexture234\(tex\)/);
  assert.match(assets, /evictRootTextures197,evictColdTexture234,stageUpload191/, 'exported');
  assert.match(app, /v\.userData\.evicted197\|\|v\.userData\.coldDisposed234/,
    'census prices cold-disposed GPU at 0, CPU copy still counted');
});

test('pad hold T-10 does not freeze cold eviction; countdown does', () => {
  const model = read('lunx-model.js');
  assert.match(model, /const frozen=missionT!==null&&missionT>-10&&missionT<=10;/);
});
