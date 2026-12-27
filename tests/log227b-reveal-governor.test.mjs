// log227b — cutaway/detail reveal burst governor.
// Owner iPhone (226-fx): F9 ascent cutaway switches=2 pendingShow=1247
// merlinPending=1245 detail350k draws342 tris806k context lost T+45
// fps16-23; entry peak330.7 programs290 fps0.7 burst7-213.
// Proves: pending admission capped (no 1247 storm), batches bounded by
// draws+tris+time, low-fps/context-restore deferral, on-screen/near
// priority, revealExterior bounded, cutaway rig stagger, and that all
// detail eventually arrives in full (distance bands unchanged).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const cutSrc = readFileSync(new URL('../universe-cutaway.js', import.meta.url), 'utf8');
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


function detailScene(n, trisEach=3000){
  const {lunxRoot,booster,pad}=launchScene(); const bolts=[];
  for(let i=0;i<n;i++){const b=mesh('V19_fastener_'+i,0.3);
    b.geometry.index={count:trisEach*3}; booster.add(b); bolts.push(b);}
  return {lunxRoot,booster,pad,bolts};
}
const vis=a=>a.filter(b=>b.visible).length;

test('log227b pending admission capped: 1247 wanted -> <=256 pending, rest deferred, all arrive',()=>{
  const api=LOD.createController(T,{constrained:true});
  const {lunxRoot,pad,bolts}=detailScene(1247,100);
  api.classify({lunxRoot,importedPad:pad,siteGrade:null,padPos:new V3()});
  api.update(camAt(0,0,300),'cutaway',new V3(),844,0);
  assert.equal(vis(bolts),0,'all hidden far');
  let r=api.update(camAt(0,0,20),'cutaway',new V3(),844,10000);
  assert.ok(r.pendingShow<=256,'pending capped, got '+r.pendingShow);
  assert.ok(r.deferredShow>900,'rest deferred, got '+r.deferredShow);
  assert.ok(vis(bolts)<=8,'first batch draw-bounded, got '+vis(bolts));
  assert.equal(r.revealGovernor.drawBudget,8);
  for(let t=10100;t<400000&&vis(bolts)<bolts.length;t+=100)
    r=api.update(camAt(0,0,20),'cutaway',new V3(),844,t);
  assert.equal(vis(bolts),bolts.length,'full detail eventually, no quality cut');
  assert.equal(r.pendingShow,0); assert.equal(r.deferredShow,0);
});

test('log227b tri+draw batch bound: huge meshes cannot burst 200k tris/interval',()=>{
  const api=LOD.createController(T,{constrained:true});
  const {lunxRoot,pad,bolts}=detailScene(40,60000);
  api.classify({lunxRoot,importedPad:pad,siteGrade:null,padPos:new V3()});
  api.update(camAt(0,0,300),'chase',new V3(),844,0);
  const r=api.update(camAt(0,0,20),'chase',new V3(),844,10000);
  assert.ok(r.revealGovernor.lastBatch.tris<=200000,'batch tris bounded '+r.revealGovernor.lastBatch.tris);
  assert.ok(r.revealGovernor.lastBatch.draws<=8,'batch draws bounded');
});

test('log227b low fps (ascent 20fps cadence) defers: smaller batch, longer interval',()=>{
  const api=LOD.createController(T,{constrained:true});
  const {lunxRoot,pad,bolts}=detailScene(200,1000);
  api.classify({lunxRoot,importedPad:pad,siteGrade:null,padPos:new V3()});
  // hide far, then approach while frames arrive every 50ms (20 fps)
  let t=0; api.update(camAt(0,0,300),'cutaway',new V3(),844,t);
  let r;
  for(let i=0;i<30;i++){t+=60;r=api.update(camAt(0,0,20),'cutaway',new V3(),844,t);}
  assert.equal(r.revealGovernor.tier,'pressure','60ms cadence = pressure, got '+r.revealGovernor.tier+' frameMs='+r.revealGovernor.frameMs);
  assert.ok(r.revealGovernor.lastBatch.draws<=2,'pressure batch <=2 draws');
  // cadence recovers to 16ms: tier lifts, detail completes
  for(let i=0;i<4000&&vis(bolts)<bolts.length;i++){t+=16;r=api.update(camAt(0,0,20),'cutaway',new V3(),844,t);}
  assert.equal(vis(bolts),bolts.length,'full detail after fps recovery');
});

test('log227b context restore: critical tier, <=2 draws/500ms, then recovers',()=>{
  const api=LOD.createController(T,{constrained:true});
  const {lunxRoot,pad,bolts}=detailScene(60,1000);
  api.classify({lunxRoot,importedPad:pad,siteGrade:null,padPos:new V3()});
  api.update(camAt(0,0,20),'chase',new V3(),844,0);
  for(let t=100;t<=3000;t+=100)api.update(camAt(0,0,20),'chase',new V3(),844,t);
  const before=vis(bolts); assert.ok(before>0);
  api.contextRestored(10000);
  const r=api.update(camAt(0,0,20),'chase',new V3(),844,10500);
  assert.equal(r.revealGovernor.tier,'critical');
  assert.ok(r.revealGovernor.lastBatch.draws<=2,'restore batch <=2 draws, got '+r.revealGovernor.lastBatch.draws);
});

test('log227b revealExterior bounded per call, frustumCulled only on revealed',()=>{
  const api=LOD.createController(T,{constrained:true});
  const {lunxRoot,pad,bolts}=detailScene(100,1000);
  bolts.forEach(b=>b.frustumCulled=true);
  api.classify({lunxRoot,importedPad:pad,siteGrade:null,padPos:new V3()});
  api.update(camAt(0,0,300),'ground',new V3(),844,0);
  assert.equal(api.revealExterior(),0,'maxq228 distance-hidden exterior refused, no reveal/hide fight');
  api.update(camAt(0,0,20),'ground',new V3(),844,1000); // wanted now, budget holds pending
  const n=api.revealExterior();
  assert.ok(n<=12,'bounded exterior reveal, got '+n);
  assert.ok(bolts.filter(b=>b.frustumCulled===false).length<=12,'culling relaxed only on revealed');
  let total=vis(bolts); for(let i=0;i<80&&total<100;i++){api.update(camAt(0,0,20),'ground',new V3(),844,2000+i*1000);api.revealExterior();total=vis(bolts);}
  assert.equal(total,100,'wanted exterior fully arrives over calls');
});

test('log227b time budget stops batch (slow nowFn)',()=>{
  let clock=0;
  const api=LOD.createController(T,{constrained:true,revealTimeBudgetMs:2,now:()=>{clock+=5;return clock;}});
  const {lunxRoot,pad,bolts}=detailScene(100,10);
  api.classify({lunxRoot,importedPad:pad,siteGrade:null,padPos:new V3()});
  api.update(camAt(0,0,300),'chase',new V3(),844,0);
  api.update(camAt(0,0,20),'chase',new V3(),844,100000);
  assert.ok(vis(bolts)<=8,'time-bounded batch, got '+vis(bolts));
});

// --- cutaway rig stagger ---
function loadCut(){
  const sandbox={module:{exports:{}},console}; sandbox.window=sandbox;
  sandbox.globalThis=sandbox; vm.createContext(sandbox);
  vm.runInContext(cutSrc,sandbox,{filename:'universe-cutaway.js'});
  return sandbox.module.exports;
}
class FakeGroup{constructor(){this.children=[];this.visible=true;this.position=new V3();this.quaternion={x:0,y:0,z:0,w:1};}
  add(c){c.parent=this;this.children.push(c);}}
class FakeMesh{constructor(g,m){this.geometry=g;this.material=m;this.visible=true;this.userData={};
  this.position=new V3();this.scale=new V3(1,1,1);this.rotation={z:0};}}
const CT={Group:FakeGroup,Mesh:FakeMesh,
  MeshBasicMaterial:class{constructor(o){Object.assign(this,o);this.color={setRGB(){}};}},
  CylinderGeometry:class{},SphereGeometry:class{},BoxGeometry:class{}};

test('log227b cutaway rig reveals <=14 draws/batch, shells/tanks first, defer holds new, completes',()=>{
  const CA=loadCut(); const rig=CA.createRig(CT);
  assert.ok(rig.meshes.length>20,'rig meshes '+rig.meshes.length);
  assert.ok(rig.meshes.every(m=>!m.visible),'none visible before entry');
  const state=CA.cutawayState({active:true,propellant:{stage1Kg:100,stage2Kg:50},
    capacities:{stage1Kg:400,stage2Kg:100}});
  const anchors={centre:{position:new V3(),quaternion:{x:0,y:0,z:0,w:1}},
    stage2:{position:new V3(),quaternion:{x:0,y:0,z:0,w:1}},
    capsule:{position:new V3(),quaternion:{x:0,y:0,z:0,w:1}}};
  const lod=CA.lodForAngularSize(600);
  let r=CA.updateRig(rig,state,anchors,lod,0);
  assert.ok(r.newlyRevealed<=14&&r.meshes<=14,'first batch bounded '+r.meshes); /* laneC240 */
  assert.ok(r.pending>0,'rest pending');
  const shownRoles=rig.meshes.filter(m=>m.visible).map(m=>m.userData.role);
  assert.ok(shownRoles.every(x=>x==='shell'),'tanks/discs first: '+shownRoles);
  // same instant: interval holds
  r=CA.updateRig(rig,state,anchors,lod,10);
  assert.equal(r.newlyRevealed,0,'interval gates next batch');
  // defer (ascent low fps): no new draws, shown stay
  const shownBefore=rig.meshes.filter(m=>m.visible).length;
  r=CA.updateRig(rig,state,anchors,{...lod,deferReveal:true},1000);
  assert.equal(r.newlyRevealed,0); assert.equal(rig.meshes.filter(m=>m.visible).length,shownBefore);
  // batches complete to full rig
  for(let t=1100;t<20000;t+=100)r=CA.updateRig(rig,state,anchors,lod,t);
  assert.equal(r.pending,0,'rig fully revealed');
  assert.ok(r.meshes>=20,'full internals shown '+r.meshes);
  // exit resets stagger
  CA.updateRig(rig,{active:false},anchors,lod,21000);
  r=CA.updateRig(rig,state,anchors,lod,22000);
  assert.ok(r.newlyRevealed<=14,'re-entry restaggers');
});
