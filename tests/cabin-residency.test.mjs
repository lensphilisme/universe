// Cabin residency + restore-gate honesty (owner log 2026-12-14,
// build 2026-12-14-entry-pad-1, iPhone 12 mini): cabin entered at
// 2,998,016 m raised gate:streaming at 367 s and it never cleared
// (log end 563 s+) with restore loading=[] queued=[] failures=0 —
// nothing was streaming; the waiting assembly's cold payload was
// kept cold by scan() under an eviction root. Live cabin residency
// was tiny (23 textures / 25 geometries / 107k tris); 1495/4905
// were cumulative gpuRelease counters. Pins: cabin visible-triangle
// ceiling + sequenced reveal + context-restore re-reveal under cap
// on constrained, desktop uncapped, gate only while a restore is
// in flight/failed, demanded payload overrides kept-cold, honest
// booster-vs-Dragon outcome copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../universe-scene-lod.js', import.meta.url), 'utf8');
class V3 {
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  clone(){return new V3(this.x,this.y,this.z);}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
  add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;}
  sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
  multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this;}
  min(v){this.x=Math.min(this.x,v.x);this.y=Math.min(this.y,v.y);this.z=Math.min(this.z,v.z);return this;}
  max(v){this.x=Math.max(this.x,v.x);this.y=Math.max(this.y,v.y);this.z=Math.max(this.z,v.z);return this;}
  length(){return Math.hypot(this.x,this.y,this.z);}
  applyMatrix4(m){const e=m.elements,x=this.x,y=this.y,z=this.z;
    this.x=e[0]*x+e[4]*y+e[8]*z+e[12];this.y=e[1]*x+e[5]*y+e[9]*z+e[13];this.z=e[2]*x+e[6]*y+e[10]*z+e[14];return this;}
}
const IDENTITY=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
class Box3{
  constructor(){this.min=new V3(Infinity,Infinity,Infinity);this.max=new V3(-Infinity,-Infinity,-Infinity);}
  isEmpty(){return this.max.x<this.min.x;}
  setFromObject(o){const b=new Box3();const walk=n=>{
    if(n._bounds){b.min.min(n._bounds.min);b.max.max(n._bounds.max);}
    else if(n.geometry?.boundingSphere){const c=n.geometry.boundingSphere.center,r=n.geometry.boundingSphere.radius;
      b.min.min(new V3(c.x-r,c.y-r,c.z-r));b.max.max(new V3(c.x+r,c.y+r,c.z+r));}
    for(const ch of n.children||[])walk(ch);};
    walk(o);this.min.copy(b.min);this.max.copy(b.max);return this;}
  union(b){this.min.min(b.min);this.max.max(b.max);return this;}
  getCenter(t){return t.copy(this.min).add(this.max).multiplyScalar(0.5);}
  getSize(t){return t.copy(this.max).sub(this.min);}
  clone(){const b=new Box3();b.min.copy(this.min);b.max.copy(this.max);return b;}
}
const T={Vector3:V3,Box3,Matrix4:class{constructor(){this.elements=IDENTITY.slice();}}};
function loadApi(){const sandbox={module:{exports:{}},console};sandbox.window=sandbox;
  vm.createContext(sandbox);vm.runInContext(src,sandbox,{filename:'universe-scene-lod.js'});
  return sandbox.module.exports;}
const LOD=loadApi();
let uid=0;
function obj(name,extra={}){return{uuid:'u'+(++uid),name,children:[],parent:null,visible:true,userData:{},
  matrixWorld:{elements:IDENTITY.slice()},updateWorldMatrix(){},worldToLocal(v){return v;},localToWorld(v){return v;},
  traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);},
  getObjectByName(n){let h=null;this.traverse(x=>{if(!h&&x.name===n)h=x;});return h;},
  add(c){c.parent=this;this.children.push(c);return this;},...extra};}
function mesh(name,radius,tris=4){
  const m=obj(name,{isMesh:true,material:{name:''},
    geometry:{attributes:{position:{count:12}},index:{count:tris*3},
      boundingSphere:{center:new V3(0,0,0),radius}}});
  m._bounds={min:new V3(-radius,-radius,-radius),max:new V3(radius,radius,radius)};
  return m;}
function cabinScene(n,trisEach){
  const lunxRoot=obj('Scene');const booster=obj('V26_Booster_visual_ROOT');
  const upper=obj('V26_Upper_stack_visual_ROOT');lunxRoot.add(booster);lunxRoot.add(upper);
  const cabin=obj('DragonCabin_Interior');upper.add(cabin);
  const meshes=[];
  const consoleMesh=mesh('Console_LCD_screen',0.5,5000);cabin.add(consoleMesh);meshes.push(consoleMesh);
  for(let i=0;i<n;i++){const m=mesh('Cabin_panel_'+i,0.5,trisEach);cabin.add(m);meshes.push(m);}
  return{lunxRoot,upper,pad:obj('ImportedPad'),meshes,consoleMesh};}
const cam=(x,y,z)=>({position:new V3(x,y,z),fov:70});

test('constrained cabin: sequenced reveal under visible-triangle ceiling, console first',()=>{
  const api=LOD.createController(T,{constrained:true});
  const{lunxRoot,pad,meshes,consoleMesh}=cabinScene(20,50000); // 1M cabin tris wanted
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  api.update(cam(0,0,3),'dragon',new V3(),640,0);
  assert.ok(meshes.every(m=>!m.visible),'cabin hidden outside cabin view');
  let rep;
  for(let t=100;t<=4000;t+=100){
    rep=api.update(cam(0,0,3),'cabin',new V3(),640,t);
    assert.ok(rep.viewCycle.cabinVisibleTris<=300000,
      'cabin visible tris '+rep.viewCycle.cabinVisibleTris+' exceed 300k ceiling');
  }
  assert.equal(rep.viewCycle.cabinTriCap,300000);
  assert.equal(consoleMesh.visible,true,'tier-0 console/LCD reveals despite cap pressure');
  assert.ok(rep.cabinPending>0,'over-cap cabin detail stays pending/cold-owned, not resident');
  assert.ok(meshes.filter(m=>m.visible).length<meshes.length,'not wholesale cabin residency');
});

test('constrained cabin context restore: re-reveal sequenced under cap, no wholesale storm',()=>{
  const api=LOD.createController(T,{constrained:true});
  const{lunxRoot,pad,meshes}=cabinScene(10,20000);
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  api.update(cam(0,0,3),'dragon',new V3(),640,0);
  for(let t=100;t<=3000;t+=100)api.update(cam(0,0,3),'cabin',new V3(),640,t);
  const before=meshes.filter(m=>m.visible).length;
  assert.ok(before>4,'cabin revealed before restore');
  const rehidden=api.contextRestored(3100);
  assert.ok(rehidden>=before,'context restore re-hides visible cabin detail');
  let rep=api.update(cam(0,0,3),'cabin',new V3(),640,3200);
  assert.ok(rep.viewCycle.cabinVisibleTris<=300000);
  assert.ok(meshes.filter(m=>m.visible).length<=4,
    'first post-restore interval reveals at most cabin budget 4, got '+meshes.filter(m=>m.visible).length);
  for(let t=3300;t<=6000;t+=100)rep=api.update(cam(0,0,3),'cabin',new V3(),640,t);
  assert.equal(meshes.filter(m=>m.visible).length,before,'cabin fully re-reveals after restore');
  assert.equal(rep.viewCycle.contextRestores,1);
});

test('desktop cabin unchanged: uncapped, immediate',()=>{
  const api=LOD.createController(T,{constrained:false});
  const{lunxRoot,pad,meshes}=cabinScene(20,50000);
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  api.update(cam(0,0,3),'dragon',new V3(),1080,0);
  const rep=api.update(cam(0,0,3),'cabin',new V3(),1080,100);
  assert.ok(meshes.every(m=>m.visible),'desktop cabin reveals wholesale as before');
  assert.equal(rep.viewCycle.cabinTriCap,null);
});

test('gate honesty: overlay only while a waiting restore is in flight or failed',()=>{
  const model=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
  assert.match(model,/function gateDecision\(waitingIds,forceScan\)/);
  assert.match(model,/stalledIds:flying\.length\|\|failedId\?\[\]:\[\.\.\.waitingIds\]/,
    'kept-cold waiting payload recorded as stalled, never gates');
  assert.match(model,/return flying\.length>0\|\|!!failedId;/);
  assert.match(model,/streamLoading\(gateDecision\(waitingIds,/,
    'forced scan before gate decision so restorable payload can queue');
  assert.match(model,/wantedDemand=.*>=20/,
    'camera-target demand overrides kept-cold exclusion (priority-10 visible-size demand must not churn culled payload)');
  assert.match(model,/coldIn\(a\.o,stage2Only,stage2Images,true\)/,
    'cold stage-2 propulsion must not hide/gate the capsule in cabin views');
  assert.match(model,/coldByAssembly/,'recorder can name which assembly is cold');
  assert.match(model,/streamGate:\{\.\.\.streamGateInfo\}/);
});

test('recorder snapshot carries gate + cabin residency fields',()=>{
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  assert.match(app,/gate:rb\?rb\.streamGate\|\|null:null/);
  const lod=readFileSync(new URL('../universe-scene-lod.js',import.meta.url),'utf8');
  assert.match(lod,/cabinVisibleTris: visibleCabinTris/);
  assert.match(lod,/cabinTriCap: cabinTriCap === Infinity \? null : cabinTriCap/);
});

test('honest outcome copy: booster crash is not mission end while Dragon continues',()=>{
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  assert.match(app,/_coreOutcome\+' · Dragon continues'/);
  assert.match(app,/Centre booster/);
  assert.match(app,/snap\.phase==='dragon-coast'\?_coreOutcome\+' · Dragon continues':/,
    'dragon-coast label names the core outcome, never mission end');
});
