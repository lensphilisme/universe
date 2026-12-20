// View-cycle residency budget (owner log 2026-12-14, session 08:14Z):
// eye-cycling all views accumulated residency (textures 131->259,
// geometries 460->1142, programs 73->188) and bottom view spiked to
// 8.41M triangles / 742 calls, pendingShow 2142, then WebGL context
// was lost/restored in chase view and the tab died. Pins: Merlin
// sub-budget + pixel tier + visible-triangle cap on constrained
// devices, view-switch cold release, context-restore sequencing,
// desktop unbudgeted.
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
  setFromMatrixPosition(m){const e=m.elements;this.x=e[12];this.y=e[13];this.z=e[14];return this;}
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
  makeEmpty(){this.min=new V3(Infinity,Infinity,Infinity);this.max=new V3(-Infinity,-Infinity,-Infinity);return this;}
  copy(b){this.min.copy(b.min);this.max.copy(b.max);return this;}
  expandByPoint(p){this.min.min(p);this.max.max(p);return this;}
  applyMatrix4(m){const mn=this.min.clone(),mx=this.max.clone();this.makeEmpty();
    for(const x of[mn.x,mx.x])for(const y of[mn.y,mx.y])for(const z of[mn.z,mx.z])
      this.expandByPoint(new V3(x,y,z).applyMatrix4(m));return this;}
}
class M4{constructor(){this.elements=IDENTITY.slice();}
 copy(m){this.elements=m.elements.slice();return this;}
 multiplyMatrices(a,b){const ae=a.elements,be=b.elements,r=new Array(16);
  for(let c=0;c<4;c++)for(let row=0;row<4;row++){let s=0;for(let k=0;k<4;k++)s+=ae[k*4+row]*be[c*4+k];r[c*4+row]=s;}
  this.elements=r;return this;}
 invert(){const e=this.elements,r=[e[0],e[4],e[8],0,e[1],e[5],e[9],0,e[2],e[6],e[10],0,0,0,0,1];
  r[12]=-(r[0]*e[12]+r[4]*e[13]+r[8]*e[14]);r[13]=-(r[1]*e[12]+r[5]*e[13]+r[9]*e[14]);
  r[14]=-(r[2]*e[12]+r[6]*e[13]+r[10]*e[14]);this.elements=r;return this;}}
const T={Vector3:V3,Box3,Matrix4:M4}; /* deep-local-98 real matrix fakes */
function loadApi(){const sandbox={module:{exports:{}},console};sandbox.window=sandbox;
  vm.createContext(sandbox);vm.runInContext(src,sandbox,{filename:'universe-scene-lod.js'});
  return sandbox.module.exports;}
const LOD=loadApi();
let uid=0;
function obj(name,extra={}){return{uuid:'u'+(++uid),name,children:[],parent:null,visible:true,userData:{},
  position:new V3(),quaternion:{x:0,y:0,z:0,w:1},scale:new V3(1,1,1),
  matrix:new M4(),matrixWorld:new M4(),matrixAutoUpdate:true,matrixWorldAutoUpdate:true,matrixWorldNeedsUpdate:false,
  updateMatrix(){this.matrix.elements=[1,0,0,0,0,1,0,0,0,0,1,0,this.position.x,this.position.y,this.position.z,1];this.matrixWorldNeedsUpdate=true;},
  traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);},
  getObjectByName(n){let h=null;this.traverse(x=>{if(!h&&x.name===n)h=x;});return h;},
  add(c){c.parent=this;this.children.push(c);return this;},...extra};}
function mesh(name,radius,tris=4,extra={}){
  const m=obj(name,{isMesh:true,material:{name:''},
    geometry:{attributes:{position:{count:12}},index:{count:tris*3},
      boundingSphere:{center:new V3(0,0,0),radius}},...extra});
  m._bounds={min:new V3(-radius,-radius,-radius),max:new V3(radius,radius,radius)};
  m.geometry.boundingBox={min:m._bounds.min.clone(),max:m._bounds.max.clone()};
  return m;}
function scene(){const lunxRoot=obj('Scene');const booster=obj('V26_Booster_visual_ROOT');
  const upper=obj('V26_Upper_stack_visual_ROOT');lunxRoot.add(booster);lunxRoot.add(upper);
  return{lunxRoot,booster,upper,pad:obj('ImportedPad')};}
const cam=(x,y,z)=>({position:new V3(x,y,z),fov:60});

test('constrained bottom view: Merlin reveals sequenced, triangle-capped, never wholesale',()=>{
  const api=LOD.createController(T,{constrained:true});
  const{lunxRoot,booster,pad}=scene();
  const inners=[];
  for(let i=0;i<20;i++){
    const m=mesh('V20_Merlin_'+i+'_turbopump',0.4,100000);
    m.userData.v60Finish={kind:'engine',region:'merlin'};
    // Spread bounds so the engine bay spans ~123 px at 29 m (owner log: 98 px).
    m._bounds={min:new V3(-2.8,-0.4,-0.4),max:new V3(2.8,0.4,0.4)};
    m.geometry.boundingBox={min:m._bounds.min.clone(),max:m._bounds.max.clone()};
    booster.add(m);inners.push(m);
  }
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  // Ground view first: internals hidden, cold-owned.
  api.update(cam(0,1,38),'ground',new V3(),640,0);
  assert.ok(inners.every(m=>!m.visible),'internals hidden at ground view');
  // Bottom view: first interval reveals at most the triangle budget.
  const r1=api.update(cam(0,0,29),'bottom',new V3(),640,1000);
  const shown1=inners.filter(m=>m.visible).length;
  assert.ok(shown1<=2,'first interval reveals <=200k tris of Merlin, showed '+shown1);
  assert.ok(r1.viewCycle.merlinVisibleTris<=200000,'visible Merlin tris within interval budget');
  assert.ok(r1.viewCycle.merlinPending>0,'rest pending, not wholesale');
  // Many intervals later: hard visible-triangle ceiling holds.
  let r=r1;
  for(let t=1100;t<=6000;t+=100)r=api.update(cam(0,0,29),'bottom',new V3(),640,t);
  assert.ok(r.viewCycle.merlinVisibleTris<=600000,
    'visible Merlin tris capped at 600k, got '+r.viewCycle.merlinVisibleTris);
  assert.ok(inners.filter(m=>m.visible).length<=6,'at most 6x100k-tri internals visible');
  assert.ok(r.viewCycle.merlinPending>=14,'remainder stays pending/cold-owned');
});

test('constrained bottom view far away: bay gate still hides internals',()=>{
  const api=LOD.createController(T,{constrained:true});
  const{lunxRoot,booster,pad}=scene();
  const inner=mesh('V20_Merlin_01_turbopump',0.4,1000);
  inner.userData.v60Finish={kind:'engine',region:'merlin'};
  booster.add(inner);
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  const r=api.update(cam(0,0,300),'bottom',new V3(),640,0);
  assert.equal(inner.visible,false,'small bay hides internals even in bottom view');
  assert.ok(r.engineBayPx<90,'bay px below bottom gate, got '+r.engineBayPx);
});

test('bottom view during ascent: bay shrinking to ~18px re-hides every revealed internal (owner log 09:51Z, 11.16M tris)',()=>{
  const api=LOD.createController(T,{constrained:true});
  const{lunxRoot,booster,pad}=scene();
  const inners=[];
  for(let i=0;i<20;i++){
    const m=mesh('V20_Merlin_'+i+'_turbopump',0.4,100000);
    m.userData.v60Finish={kind:'engine',region:'merlin'};
    m._bounds={min:new V3(-2.8,-0.4,-0.4),max:new V3(2.8,0.4,0.4)};
    m.geometry.boundingBox={min:m._bounds.min.clone(),max:m._bounds.max.clone()};
    booster.add(m);inners.push(m);
  }
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  // Close bottom view at the pad: sequenced reveals begin.
  let r;
  for(let t=0;t<=3000;t+=100)r=api.update(cam(0,0,29),'bottom',new V3(),640,t);
  assert.ok(inners.some(m=>m.visible),'some internals revealed close-up');
  assert.ok(r.viewCycle.merlinVisibleTris<=600000,'cap holds close-up');
  // Ascent: bottom camera falls behind, bay spans ~18 px (owner log
  // engineBayPx 18.62, Merlin hidden only 218/1834 on the old build).
  // Every internal must hide in ONE update — hides are not budgeted.
  r=api.update(cam(0,0,190),'bottom',new V3(),640,3100);
  assert.ok(r.engineBayPx<25,'bay px small during ascent, got '+r.engineBayPx);
  assert.ok(inners.every(m=>!m.visible),'all internals re-hidden at small bay px');
  assert.equal(r.viewCycle.merlinVisibleTris,0,'zero visible Merlin tris during ascent');
  assert.equal(r.hidden.merlin,20,'hidden count covers every internal');
});

test('view switch backdates exclusive-scope cold history for release',()=>{
  const api=LOD.createController(T,{constrained:true});
  const{lunxRoot,upper,pad}=scene();
  const cabin=obj('DragonCabin_Interior');const seat=mesh('Seat_1_panel',0.5);
  cabin.add(seat);upper.add(cabin);
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  api.update(cam(0,2,50),'cabin',new V3(),640,0);
  assert.equal(seat.visible,true,'seat visible in cabin view');
  api.update(cam(0,2,50),'ground',new V3(),640,1000);
  assert.equal(seat.visible,false,'seat hidden leaving cabin view');
  assert.ok(!api.coldRoots(1000,2500).includes(seat),'not yet cold-eligible');
  // Next eye tap: exclusive detail becomes releasable within grace.
  api.update(cam(0,2,50),'chase',new V3(),640,2000);
  assert.ok(api.coldRoots(2000,2500).includes(seat),
    'cabin detail cold-eligible after view switch, not after full grace');
  const r=api.report();
  assert.ok(r.viewCycle.switches>=2,'view switches counted');
});

test('context restore re-hides managed detail for sequenced re-upload',()=>{
  const api=LOD.createController(T,{constrained:true});
  const{lunxRoot,booster,pad}=scene();
  const bolts=[];
  for(let i=0;i<40;i++){const b=mesh('V19_fastener_'+i,0.2,10);booster.add(b);bolts.push(b);}
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  // Reveal under budget over several intervals.
  for(let t=0;t<=3000;t+=100)api.update(cam(0,0,20),'chase',new V3(),640,t);
  const before=bolts.filter(b=>b.visible).length;
  assert.ok(before>16,'detail revealed over time, got '+before);
  const rehidden=api.contextRestored(4000);
  assert.ok(rehidden>=before,'context restore re-hides visible managed detail');
  assert.ok(bolts.every(b=>!b.visible),'nothing re-uploads wholesale next frame');
  const r=api.update(cam(0,0,20),'chase',new V3(),640,4100);
  assert.ok(bolts.filter(b=>b.visible).length<=16,'re-reveal sequenced by budget');
  assert.equal(r.viewCycle.contextRestores,1);
});

test('desktop unbudgeted: bottom view shows all internals immediately',()=>{
  const api=LOD.createController(T,{constrained:false});
  const{lunxRoot,booster,pad}=scene();
  const inners=[];
  for(let i=0;i<20;i++){const m=mesh('V20_Merlin_'+i+'_turbopump',0.4,100000);
    m.userData.v60Finish={kind:'engine',region:'merlin'};booster.add(m);inners.push(m);}
  api.classify({lunxRoot,importedPad:pad,padPos:new V3()});
  api.update(cam(0,0,300),'bottom',new V3(),844,0);
  assert.ok(inners.every(m=>m.visible),'desktop bottom exemption unchanged');
  assert.equal(api.contextRestored(1000),0,'desktop context restore does not re-hide');
});

test('heavy side cores and cold grace follow the same budget',()=>{
  const heavy=readFileSync(new URL('../universe-heavy.js',import.meta.url),'utf8');
  assert.match(heavy,/o\.view === 'bottom' && !_constrainedLOD/);
  const model=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
  assert.match(model,/coldRoots\?\.\(now,productionConstrained\?2500:8000\)/);
  assert.match(model,/lastColdView/);
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  assert.match(app,/webglcontextrestored/);
  assert.match(app,/viewCycle:rb\.sceneLod\.viewCycle/);
});
