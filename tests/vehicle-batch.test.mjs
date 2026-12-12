import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';
const sandbox={window:{},console};
vm.createContext(sandbox);
for(const file of ['lunx-model.js','universe-vehicle-batch.js'])vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),sandbox);
function fixture(){
 const scene=new T.Scene(),root=new T.Group(),booster=new T.Group(),camera=new T.PerspectiveCamera(60,1,0.1,100);
 scene.add(root);root.add(booster);booster.name='V26_Booster_visual_ROOT';
 const geometry=new T.BoxGeometry(),material=new T.MeshStandardMaterial();
 // Single contiguous index range, as required by the production eligibility check.
 geometry.clearGroups();
 const meshes=Array.from({length:5},(_,i)=>{const o=new T.Mesh(geometry,material);o.position.set(i-2,0,-10);booster.add(o);return o;});
 const batch=sandbox.window.UniverseVehicleBatch.create(T,scene,root);
 return {scene,root,booster,camera,meshes,batch};
}
test('live vehicle batching preserves geometry, transforms and original visibility',()=>{
 const {scene,root,camera,meshes,batch}=fixture();
 try{
  root.position.x=1;meshes[4].visible=false;meshes[1].position.y=2;
  batch.prepare(camera,true);
  const inst=scene.children.find(o=>o.isInstancedMesh);
  assert.ok(inst);assert.equal(inst.count,4);assert.equal(batch.report().savedDraws,3);
  for(let i=0;i<4;i++){const m=new T.Matrix4();inst.getMatrixAt(i,m);assert.ok(m.elements.every((v,j)=>Math.abs(v-meshes[i].matrixWorld.elements[j])<1e-6));assert.equal(meshes[i].visible,false);assert.equal(inst.geometry,meshes[i].geometry);}
  batch.restore();assert.ok(meshes.slice(0,4).every(o=>o.visible));assert.equal(meshes[4].visible,false);assert.ok(!inst.parent);
  meshes[0].position.y=3;batch.prepare(camera,true);const m=new T.Matrix4();inst.getMatrixAt(0,m);assert.equal(m.elements[13],3);
 }finally{batch.dispose();}
});
test('savedDraws is labelled per-opaque-pass, not per-frame',()=>{
 const {camera,batch}=fixture();
 try{
  batch.prepare(camera,true);
  // One group of five in one opaque submission: 4 draws removed.
  // A transmissive material makes three submit the opaque list twice
  // per frame (transmission target + main), so a measured frame delta
  // is 2x this number; the scope label keeps that from reading as a
  // double-count bug.
  assert.equal(batch.report().savedDraws,4);
  assert.equal(batch.report().savedDrawsScope,'per-opaque-pass');
 }finally{batch.dispose();}
});
test('UniverseStatus exposes padBatchStats, transmissionGate and vehicleBatch alongside batchStats',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/batchStats:L\?\.model\?\.batchStats\|\|null,padBatchStats:L\?\.padBatchStats\|\|null,transmissionGate:L\?\.transmissionGate\|\|null,vehicleBatch:L\?\.vehicleBatch\?\.report\(\)\|\|null/,
  'pad/vehicle batch reports and transmission gate reachable without a completed UniverseMeasureFPS');
});
test('sheared and mirrored transforms retain original shading and rendering path',()=>{
 const {camera,meshes,batch}=fixture();
 try{
  meshes[0].matrixAutoUpdate=false;meshes[0].matrix.makeShear(0.3,0,0,0,0,0);
  meshes[1].scale.x=-1;batch.prepare(camera,true);
  assert.equal(batch.report().instances,3);assert.equal(meshes[0].visible,true);assert.equal(meshes[1].visible,true);
  assert.ok(meshes.slice(2).every(o=>!o.visible));
 }finally{batch.dispose();}
});

test('separately exported byte-identical geometry batches without replacing source objects',()=>{
 const {scene,root,camera,meshes,batch:old}=fixture();old.dispose();
 for(const o of meshes)o.geometry=o.geometry.clone();
 const batch=sandbox.window.UniverseVehicleBatch.create(T,scene,root);
 try{
  assert.equal(batch.report().exactDuplicateGeometries,4);
  batch.prepare(camera,true);assert.equal(batch.report().instances,5);batch.restore();
  assert.equal(new Set(meshes.map(o=>o.geometry)).size,5);
  const p=meshes[1].geometry.attributes.position;p.setX(0,p.getX(0)+.25);p.needsUpdate=true;
  batch.prepare(camera,true);assert.equal(batch.report().instances,4);assert.equal(meshes[1].visible,true);batch.restore();
  // Exact cache restoration can replace the attribute/array identities.
  const g=meshes[0].geometry;g.setAttribute('position',g.attributes.position.clone());
  meshes[2].geometry.setAttribute('position',meshes[2].geometry.attributes.position.clone());
  batch.prepare(camera,true);assert.equal(batch.report().instances,4);batch.restore();
  g.attributes.position.setX(0,g.attributes.position.getX(0)+.5);g.attributes.position.needsUpdate=true;
  batch.prepare(camera,true);assert.equal(batch.report().active,0);assert.ok(meshes.every(o=>o.visible));
  assert.equal(batch.report().rejected.changed,4);
 }finally{batch.dispose();}
});
test('sample collisions cannot merge different vertex, UV or index bytes',()=>{
 const {meshes,batch}=fixture();batch.dispose();
 const equal=sandbox.window.UniverseVehicleBatch.exactGeometry,g=meshes[0].geometry;
 assert.equal(equal(g,g.clone()),true);
 for(const name of ['position','uv','@index']){
  const q=g.clone(),a=name==='@index'?q.index:q.attributes[name];a.array[1]+=1;
  assert.equal(equal(g,q),false,name);
 }
});
test('hardware family batches across byte-identical geometries from different exports',()=>{
 const scene=new T.Scene(),root=new T.Group(),booster=new T.Group(),camera=new T.PerspectiveCamera(60,1,0.1,100);
 scene.add(root);root.add(booster);booster.name='V26_Booster_visual_ROOT';
 // Same original material + kind, but each engine exported its own
 // geometry object (distinct uuids, byte-identical streams) and its
 // own bucket-variant material, as universe-vehicle-detail produces.
 const meshes=Array.from({length:9},(_,i)=>{
  const geometry=new T.BoxGeometry();geometry.clearGroups();
  const material=new T.MeshStandardMaterial({roughness:.5+i*.01});
  material.color.setRGB(.4+i*.02,.42,.44);
  material.userData.v60Hardware='orig-mat-uuid:engine:'+geometry.uuid;
  const o=new T.Mesh(geometry,material);o.position.set(i-4,0,-10);booster.add(o);return o;
 });
 assert.equal(new Set(meshes.map(o=>o.geometry.uuid)).size,9);
 const batch=sandbox.window.UniverseVehicleBatch.create(T,scene,root);
 try{
  assert.equal(batch.report().exactDuplicateGeometries,8);
  batch.prepare(camera,true);
  assert.equal(batch.report().instances,9,'all nine engines batch into one draw');
  assert.equal(batch.report().savedDraws,8);
  const inst=scene.children.find(o=>o.isInstancedMesh);
  assert.ok(inst&&inst.geometry.getAttribute('hardwareFinish'),'proxy carries per-instance finish');
  batch.restore();assert.ok(meshes.every(o=>o.visible));
  const pose=inst.instanceMatrix,finish=inst.geometry.getAttribute('hardwareFinish');
  const pv=pose.version,fv=finish.version;
  batch.prepare(camera,true);
  assert.equal(batch.report().instanceBytesMarked,0);
  assert.equal(pose.version,pv);assert.equal(finish.version,fv);batch.restore();
  meshes[1].material.roughness=.73;
  batch.prepare(camera,true);
  assert.equal(pose.version,pv);assert.equal(finish.version,fv+1);
  assert.equal(finish.getW(1),Math.fround(.73));batch.restore();
  // Mutating one geometry breaks its exact proof: it leaves the batch,
  // the other eight stay instanced, nothing renders wrong geometry.
  const p=meshes[3].geometry.attributes.position;p.setX(0,p.getX(0)+.25);p.needsUpdate=true;
  batch.prepare(camera,true);
  assert.equal(batch.report().instances,8);
  assert.equal(meshes[3].visible,true,'mutated mesh back on original draw path');
  batch.restore();
  // A different kind in the same family material never merges.
  meshes[3].material.userData.v60Hardware='orig-mat-uuid:pipe:'+meshes[3].geometry.uuid;
  const p2=meshes[3].geometry.attributes.position;p2.setX(0,p2.getX(0)-.25);p2.needsUpdate=true;
  batch.prepare(camera,true);
  assert.equal(batch.report().instances,8,'kind change after scan is rejected, not merged');
  batch.restore();
 }finally{batch.dispose();}
});

test('stationary batch reuses GPU streams across camera motion and recovers from a small group',()=>{
 const {camera,meshes,batch,scene}=fixture();
 batch.prepare(camera,true);const inst=scene.children.find(o=>o.isInstancedMesh);
 const v=inst.instanceMatrix.version;batch.restore();
 camera.position.x=.1;batch.prepare(camera,false);
 assert.equal(inst.instanceMatrix.version,v);
 assert.equal(batch.report().instanceBytesMarked,0);batch.restore();
 for(let i=2;i<5;i++)meshes[i].visible=false;
 meshes[0].position.y=3;batch.prepare(camera,true);batch.restore();
 for(const o of meshes)o.visible=true;
 batch.prepare(camera,true);
 assert.equal(inst.instanceMatrix.version,v+1);
 assert.equal(inst.instanceMatrix.array[13],3);
 batch.dispose();
});
