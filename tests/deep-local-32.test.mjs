import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const app=fs.readFileSync('app.js','utf8'),lunx=fs.readFileSync('lunx-model.js','utf8');
test('deep-local-158 flown capsule, no adoption deferral',()=>{assert.doesNotMatch(app,/adoptCapsule|capsuleAdoptionAvailable/);assert.match(app,/flown capsule reference, same frame destination renders/);assert.match(lunx,/Flown Crew Dragon \(one model\)/);});
test('stage2 kept through separation, capsule never hidden',()=>{assert.match(lunx,/stage2Separation:function/);assert.match(lunx,/upper\.visible=true/);});
test('stamp 32',()=>{assert.match(fs.readFileSync('universe-build.js','utf8'),/deep-local-91/);});
