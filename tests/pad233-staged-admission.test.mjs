// pad233 — black pad pixels / 1207 draws / 5.3M tri / ~250 programs.
// Audit: (1) software rasteriser classified as unbudgeted desktop;
// (2) scene-LOD reveal budget governed only RE-reveal — records started
// visible, so first classify admitted ~750 detail/site meshes into the
// first pad frame wholesale. Fixes pinned here; desktop unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import R from '../universe-runtime.js';

test('software renderer is weak/constrained desktop, discrete GPU is not', () => {
  const env = { navigator: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120', deviceMemory: 8, hardwareConcurrency: 8 },
    screen: { width: 1920, height: 1080 }, devicePixelRatio: 1 };
  for (const s of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 17.0.6, 256 bits)', 'Microsoft Basic Render Driver']) {
    const p = R.deviceProfile(env, 16384, s);
    assert.equal(p.software, true, s);
    assert.equal(p.weakDesktop, true, s);
    assert.equal(p.constrained, true, s);
    assert.equal(p.mobile, false, s);
  }
  const gpu = R.deviceProfile(env, 16384, 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)');
  assert.equal(gpu.software, false);
  assert.equal(gpu.constrained, false, 'discrete desktop stays unbudgeted');
  assert.equal(R.softwareGPU('Intel(R) UHD Graphics 630'), false);
});

// --- minimal scene-LOD harness (mirrors tests/scene-lod.test.mjs) ---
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
const src = readFileSync(new URL('../universe-scene-lod.js', import.meta.url), 'utf8');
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
function scene(n) { const lunxRoot = obj('Scene'), booster = obj('V26_Booster_visual_ROOT'),
    upper = obj('V26_Upper_stack_visual_ROOT'), pad = obj('ImportedPad');
  lunxRoot.add(booster); lunxRoot.add(upper);
  const bolts = []; for (let i = 0; i < n; i++) { const b = mesh('V19_fastener_' + i, 0.3); booster.add(b); bolts.push(b); }
  return { lunxRoot, pad, bolts }; }
const cam = () => ({ position: new V3(0, 0, 20), fov: 60 });

test('constrained INITIAL admission is staged, not wholesale first frame', () => {
  const LOD = loadApi();
  const api = LOD.createController(T, { constrained: true, revealBudget: 2, revealIntervalMs: 100 });
  const { lunxRoot, pad, bolts } = scene(6);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3() });
  assert.ok(bolts.every((b) => !b.visible), 'new constrained records start hidden+pending');
  assert.ok(bolts.every((b) => api.authoredVisible(b)), 'authored visibility untouched');
  const r1 = api.update(cam(), 'ground', new V3(), 844, 0);
  assert.equal(bolts.filter((b) => b.visible).length, 2, 'first frame reveals only the budget');
  assert.equal(r1.pendingShow, 4);
  assert.equal(api.coldRoots(100000, 8000).filter((o) => bolts.includes(o)).length, 0,
    'initial pending is not cold-owned (nothing uploaded to release yet)');
  api.update(cam(), 'ground', new V3(), 844, 100);
  const r3 = api.update(cam(), 'ground', new V3(), 844, 200);
  assert.ok(bolts.every((b) => b.visible), 'same final detail, arrival spread');
  assert.equal(r3.pendingShow, 0);
});

test('desktop initial admission unchanged (unbudgeted)', () => {
  const LOD = loadApi();
  const api = LOD.createController(T, { constrained: false });
  const { lunxRoot, pad, bolts } = scene(6);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3() });
  assert.ok(bolts.every((b) => b.visible), 'desktop records start visible as before');
  const r = api.update(cam(), 'ground', new V3(), 844, 0);
  assert.ok(bolts.every((b) => b.visible));
  assert.equal(r.pendingShow, 0);
});

test('first-frame gate waits for GPU presentation fence, bounded', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const i = app.indexOf('first-frame-present233');
  assert.ok(i > 0, 'fence wait present');
  const seg = app.slice(Math.max(0, i - 1600), i + 400);
  assert.match(seg, /fenceSync/, 'submits a GPU fence');
  assert.match(seg, /15000/, 'bounded, never traps entry');
  assert.match(seg, /launchState/, 'skipped once a countdown exists');
  assert.ok(seg.indexOf('fenceSync') < seg.indexOf("setLaunchAssetGate('ready')") || i < app.indexOf("setLaunchAssetGate('ready')", i),
    'fence wait precedes gate ready');
});

test('staged admission reveals vehicle detail before site dressing', () => {
  const LOD = loadApi();
  const api = LOD.createController(T, { constrained: true, revealBudget: 1, revealIntervalMs: 100 });
  const { lunxRoot, pad, bolts } = scene(1);
  const pine = mesh('env_dl_pine_3', 8); pad.add(pine);
  api.classify({ lunxRoot, importedPad: pad, siteGrade: null, padPos: new V3() });
  api.update(cam(), 'ground', new V3(), 844, 0);
  assert.equal(bolts[0].visible, true, 'vehicle detail first despite site distance score');
  assert.equal(pine.visible, false, 'site dressing waits its turn');
});
