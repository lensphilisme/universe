import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const sandbox={window:{},console};
vm.createContext(sandbox);
vm.runInContext(src('lunx-assets.js'),sandbox);
const assets=sandbox.window.LunxAssets;
test('normal vehicle selection never silently chooses lossy mobile geometry',()=>{
 for(const requested of [null,'','mobile','compressed','runtime','master','unrecognized']){
  const order=Array.from(assets.vehicleAssetOrder(requested,false));
  assert.deepEqual(order,requested==='master'?['falcon-v60','falcon-v60-runtime']:['falcon-v60-runtime','falcon-v60']);
 }
 assert.equal(Object.isFrozen(assets.DRAGON_SOURCE),true);
 assert.equal(assets.DRAGON_SOURCE.experimentalLandingKit,false);
});
test('legacy optimized variants are restricted to explicit diagnostic mode',()=>{
 assert.equal(assets.vehicleAssetOrder('mobile',true)[0],'falcon-v60-mobile');
 assert.equal(assets.vehicleAssetOrder('compressed',true)[0],'falcon-v60-compressed');
});
test('clean capsule loader rejects unsafe sources before loading any asset',async()=>{
 vm.runInContext(src('lunx-model.js'),sandbox);
 let attempted=false;assets.readParts=async()=>{attempted=true;throw Error('unexpected download');};
 await assert.rejects(sandbox.window.LunxModel.loadPhysicalReturn({},'falcon-v60-mobile'),/geometry-preserving/);
 await assert.rejects(sandbox.window.LunxModel.loadPhysicalReturn({},'falcon-v60-compressed'),/geometry-preserving/);
 assert.equal(attempted,false);
});
test('live simulation uses shared canonical source rather than a hardcoded derivative',()=>{
 const app=src('app.js');
 assert.ok(app.includes('LunxModel.loadPhysicalReturn(THREE,LunxAssets.DRAGON_SOURCE.isolated,progress)'));
 assert.ok(app.includes('LunxAssets.approvedDragonExtract(candidate)'));
 assert.ok(!/loadPhysicalReturn\(THREE,\s*['"]falcon-v60-mobile/.test(app));
});
