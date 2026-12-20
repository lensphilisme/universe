import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';
let worker;
class FakeWorker{
 constructor(){worker=this;}
 postMessage(m){this.input=m;}
 terminate(){this.terminated=true;}
}
const sandbox={window:{UniverseBuild:{versionedUrl:n=>n+'?v=test'}},console,Worker:FakeWorker,URL,location:{href:'https://example.test/'},performance};
vm.createContext(sandbox);
for(const f of ['lunx-model.js','universe-scenery-lod.js'])vm.runInContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),sandbox);
const api=sandbox.window.UniverseSceneryLOD;
test('vehicle LOD is conservative, distance dependent and opt-in quality only',()=>{
 assert.equal(api.vehicleReduced(.2,70,100,'auto'),true);
 for(const args of [[.46,70,100,'auto'],[.2,121,100,'auto'],[.2,70,39,'auto'],[.2,70,100,'high'],[.2,70,100,'cinematic'],[NaN,70,100,'auto']])assert.equal(api.vehicleReduced(...args),false);
 assert.equal(api.vehicleReduced(.4,100,100,'auto',true),true);
});
test('original booster geometry is restored after every reduced draw and evicted derivatives release on source disposal',()=>{
 const root=new T.Group(),booster=new T.Group(),cam=new T.PerspectiveCamera(52,1,.1,1000);
 booster.name='V26_Booster_visual_ROOT';root.add(booster);
 const g=new T.SphereGeometry(1,64,32);g.clearGroups();
 const o=new T.Mesh(g,new T.MeshStandardMaterial());o.position.z=-100;booster.add(o);
 const fx=new T.Mesh(g,new T.MeshStandardMaterial());fx.name='engine flame';booster.add(fx);
 assert.equal(api.vehicleEligible(o),true);assert.equal(api.vehicleEligible(fx),false);
 const controller=api.createVehicle(T,root,true);
 try{
  controller.prepare(cam,780,'auto',1000);assert.equal(controller.report().pending,true);
  assert.equal(o.geometry,g);assert.ok(worker.input.index.length>3000);
  const indices=worker.input.index.slice(0,3000);
  worker.onmessage({data:{id:worker.input.id,indices,error:.001}});
  controller.prepare(cam,780,'auto',1500);assert.notEqual(o.geometry,g);assert.equal(o.geometry.attributes.position,g.attributes.position);
  assert.ok(controller.report().savedTriangles>0);assert.equal(o.geometry.index.array.BYTES_PER_ELEMENT,2);assert.equal(controller.report().bytes,indices.length*2);controller.restore();assert.equal(o.geometry,g);
  cam.position.z=-90;controller.prepare(cam,780,'auto',2000);assert.equal(o.geometry,g);
  cam.position.z=0;controller.prepare(cam,780,'cinematic',2500);assert.equal(o.geometry,g);
  g.dispose();assert.equal(controller.report().bytes,0);
 }finally{controller.dispose();}
});

test('shared visible geometry gets priority over a larger isolated mesh',()=>{
 const root=new T.Group(),booster=new T.Group(),cam=new T.PerspectiveCamera(52,1,.1,1000);
 booster.name='V26_Booster_visual_ROOT';root.add(booster);
 const shared=new T.SphereGeometry(1,32,32),large=new T.SphereGeometry(1,64,32);
 shared.clearGroups();large.clearGroups();
 const material=new T.MeshStandardMaterial();
 for(const g of [large,shared,shared,shared]){
  const o=new T.Mesh(g,material);o.position.z=-100;booster.add(o);
 }
 const controller=api.createVehicle(T,root,true);
 try{
  controller.prepare(cam,780,'auto',1000);
  assert.equal(worker.input.index.length,shared.index.count);
  assert.equal(controller.report().queuedCandidates,2);
  const bad=worker.input.index.slice(0,3000);bad[0]=shared.attributes.position.count;
  worker.onmessage({data:{id:worker.input.id,indices:bad,error:.001}});
  assert.equal(controller.report().generated,0);
  assert.equal(controller.report().bytes,0);
  controller.prepare(cam,780,'auto',1500);
  assert.equal(worker.input.index.length,large.index.count);
 }finally{controller.dispose();}
});

test('hidden booster skips world updates and leaves unrelated assembly untouched',()=>{
 const root=new T.Group(),booster=new T.Group(),other=new T.Group(),cam=new T.PerspectiveCamera(52,1,.1,1000);
 booster.name='V26_Booster_visual_ROOT';root.add(booster,other);
 const g=new T.SphereGeometry(1,64,32);g.clearGroups();
 const o=new T.Mesh(g,new T.MeshStandardMaterial());o.position.z=-100;booster.add(o);
 /* deep-local-98: evaluation refreshes via bounded helpers;
  * walkStats98.walks counts them, other.matrixWorld must stay stale. */
 const walks=()=>api.walkStats98.walks;
 other.position.x=777;
 const controller=api.createVehicle(T,root,true);
 try{
  booster.visible=false;const w0=walks();controller.prepare(cam,780,'auto',1000);
  assert.equal(walks(),w0,'hidden booster: no evaluation walk');
  assert.equal(other.matrixWorld.elements[12],0,'unrelated assembly untouched');
  assert.equal(controller.report().active,0);
  booster.visible=true;controller.prepare(cam,780,'auto',1500);
  assert.ok(walks()>w0,'visible booster evaluates');
  assert.equal(other.matrixWorld.elements[12],0,'unrelated assembly untouched');
  assert.equal(controller.report().pending,true);
  booster.visible=false;const w1=walks();controller.prepare(cam,780,'auto',1600);
  assert.equal(walks(),w1,'hidden again: no evaluation walk');
  assert.equal(controller.report().active,0);
 }finally{controller.dispose();}
});
