import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const read=f=>fs.readFileSync(new URL(f,root),'utf8');
test('capsule clip precomputed at attach, released source refused',()=>{
 const src=read('universe-return-visual.js');
 assert.match(src,/clipped:clipVisualGeometry\(T,o\.geometry,matrix,y-\.008\)/);
 assert.doesNotMatch(src,/clipped:null/);
 const ctx={console};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);
 class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}}
 class BG{setAttribute(k,a){(this.attributes??={})[k]=a}setIndex(i){this.index=i}computeBoundingBox(){this.boundingBox={}}computeBoundingSphere(){this.boundingSphere={}}computeVertexNormals(){}}
 class F32{constructor(a,n){this.array=new Float32Array(a);this.itemSize=n;this.count=a.length/n}getComponent(i,k){return this.array[i*this.itemSize+k]}getX(i){return this.getComponent(i,0)}getY(i){return this.getComponent(i,1)}getZ(i){return this.getComponent(i,2)}}
 const T={Vector3:V3,BufferGeometry:BG,Float32BufferAttribute:F32};
 const frame={elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]};
 const g=new BG();g.attributes={position:new F32([0,-1,0, 1,1,0, -1,1,0],3)};g.index=null;g.morphAttributes={};
 const clipped=ctx.UniverseReturnVisual.clipVisualGeometry(T,g,frame,0);
 assert.equal(clipped.hidden,false);assert.ok(clipped.geometry.attributes.position.count>=3);
 g.attributes.position.array=new Float32Array(0); // CPU release: count survives, array emptied
 assert.equal(ctx.UniverseReturnVisual.clipVisualGeometry(T,g,frame,0),null);
});
test('pose velocity per sim-second: batched + repeated snapshots never reverse',()=>{
 const src=read('simulation-app.js');
 const fn=src.slice(src.indexOf('function _poseSmooth240'),src.indexOf("if(typeof window!=='undefined')window.__poseSmooth240"));
 class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}clone(){return new V3(this.x,this.y,this.z)}copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this}addScaledVector(v,s){this.x+=v.x*s;this.y+=v.y*s;this.z+=v.z*s;return this}lerp(v,a){this.x+=(v.x-this.x)*a;this.y+=(v.y-this.y)*a;this.z+=(v.z-this.z)*a;return this}divideScalar(s){this.x/=s;this.y/=s;this.z/=s;return this}multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this}distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z)}}
 class Q{clone(){return new Q}copy(){return this}slerp(){return this}}
 let now=0;const ctx={THREE:{Vector3:V3},performance:{now:()=>now},console};vm.createContext(ctx);vm.runInContext(fn,ctx);
 const obj={position:new V3(0,0,0),quaternion:new Q,userData:{}};
 const xs=[];let simT=0;
 // vehicle moves +10 m/sim-s; snapshots batch 1.2 sim-s, then repeat 5 frames
 for(let batch=0;batch<8;batch++){
  simT+=1.2;obj.position=new V3(simT*10,0,0);
  now+=100;ctx._poseSmooth240(obj,simT);xs.push(obj.position.x);
  for(let r=0;r<5;r++){obj.position=new V3(simT*10,0,0);now+=16;ctx._poseSmooth240(obj,simT);xs.push(obj.position.x);}
 }
 for(let i=1;i<xs.length;i++)assert.ok(xs[i]>=xs[i-1]-1e-9,`reversed at ${i}: ${xs[i-1]} -> ${xs[i]}`);
 assert.ok(Math.abs(obj.userData._ps253.velDes.x-10)<1e-9);
});

test('root253 stall/batch cadence: monotonic, never overshoots newest snapshot',()=>{
 const src=read('simulation-app.js');
 const fn=src.slice(src.indexOf('function _poseSmooth240'),src.indexOf("if(typeof window!=='undefined')window.__poseSmooth240"));
 class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}clone(){return new V3(this.x,this.y,this.z)}copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this}lerp(v,a){this.x+=(v.x-this.x)*a;this.y+=(v.y-this.y)*a;this.z+=(v.z-this.z)*a;return this}divideScalar(k){this.x/=k;this.y/=k;this.z/=k;return this}multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this}distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z)}}
 class Q{clone(){return new Q}copy(){return this}slerp(){return this}}
 let now=0;const ctx={THREE:{Vector3:V3},performance:{now:()=>now},console};vm.createContext(ctx);vm.runInContext(fn,ctx);
 // accelerating ascent y=2.5 t^2; rec20 cadence: multi-second stalls,
 // snapshot credited <=1 sim-s per painted frame, repeats between drains
 const obj={position:new V3(0,250,0),quaternion:new Q,userData:{}};
 let simT=10,prevY=-Infinity,prevRenderT=-Infinity;
 const seq=[];for(let i=0;i<80;i++)seq.push([[3000,16,16,2500,100,16,3400,700][i%8],[1,0,0,1,0.1,0,1,0.3][i%8]]);
 for(const [wall,adv] of seq){now+=wall;simT+=adv;
  obj.position=new V3(0,2.5*simT*simT,0);ctx._poseSmooth240(obj,simT);
  assert.ok(obj.position.y>=prevY-1e-9,`reversed: ${prevY} -> ${obj.position.y} at simT ${simT}`);
  assert.ok(obj.position.y<=2.5*simT*simT+1e-9,`overshot newest snapshot at simT ${simT}`);
  assert.ok(obj.userData._ps253.renderT>=prevRenderT-1e-12,'renderT went backward');
  assert.ok(obj.userData._ps253.renderT<=simT+1e-12,'renderT past newest snapshot');
  prevY=obj.position.y;prevRenderT=obj.userData._ps253.renderT;}
});
