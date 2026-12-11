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
test('sheared and mirrored transforms retain original shading and rendering path',()=>{
 const {camera,meshes,batch}=fixture();
 try{
  meshes[0].matrixAutoUpdate=false;meshes[0].matrix.makeShear(0.3,0,0,0,0,0);
  meshes[1].scale.x=-1;batch.prepare(camera,true);
  assert.equal(batch.report().instances,3);assert.equal(meshes[0].visible,true);assert.equal(meshes[1].visible,true);
  assert.ok(meshes.slice(2).every(o=>!o.visible));
 }finally{batch.dispose();}
});
