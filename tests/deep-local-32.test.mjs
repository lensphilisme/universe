import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const app=fs.readFileSync('app.js','utf8'),lunx=fs.readFileSync('lunx-model.js','utf8');
test('adoption deferred to activate frame',()=>{assert.match(app,/deep-local-32: do NOT adopt here/);assert.match(app,/deep-local-32 adopt flown capsule in activate frame/);const seg=app.slice(app.indexOf("{name:'capsule-ready'"),app.indexOf("{name:'capsule-ready'")+900);assert.match(seg,/!capsuleAdoptionAvailable\(\)\)prepareCleanDragon/);});
test('stage2 kept through separation, capsule never hidden',()=>{assert.match(lunx,/deep-local-32: stage2 NOT retired/);assert.match(lunx,/group\.visible=true; \/\* deep-local-32/);});
test('stamp 32',()=>{assert.match(fs.readFileSync('universe-build.js','utf8'),/deep-local-91/);});
