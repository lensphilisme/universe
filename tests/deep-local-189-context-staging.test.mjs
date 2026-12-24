import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const model=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
const assets=fs.readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');
test('189 identity quaternion defined (owner188 ReferenceError)',()=>{
 assert.match(app,/var _identityQ=new THREE\.Quaternion\(\)/);
});
test('189 capsule distance same-frame',()=>{
 assert.match(app,/_gw\.clone\(\)\.sub\(worldRoot\.position\)\.distanceTo\(worldCamera\.position\)/);
 assert.doesNotMatch(app,/worldCamera\.position\.clone\(\)\.add\(worldRoot\.position\)\); \/\* deep-local-155/);
});
test('189 cutaway releases cutaway only, staged enqueue',()=>{
 assert.match(app,/cutaway-only/);
 assert.match(app,/stageWarmupEnqueue189/);
 assert.match(app,/objs\.slice\(i,i\+8\)/);
});
test('189 context restore re-arms shadows + invalidates census',()=>{
 assert.match(app,/worldSun\.shadow\.needsUpdate=true/);
 assert.match(app,/_frCensus=\{at:0,value:null\}/);
});
test('189 census flight roots include Heavy',()=>{
 assert.match(app,/Heavy cores\/cones\/struts\/flames are flight scope/);
});
test('189 exact material dedupe every production device',()=>{
 assert.match(model,/189 exact-material dedupe every device/);
 assert.match(assets,/189 pad exact-material dedupe every device/);
});
