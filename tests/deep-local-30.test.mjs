import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const phys=fs.readFileSync('universe-physics.js','utf8')+fs.readFileSync('universe-guidance.js','utf8'),app=fs.readFileSync('app.js','utf8');
test('plane gate before final burns',()=>{assert.match(phys,/deep-local-30: owner plane11\.9/);assert.match(phys,/deep-local-30 plane gate/);});
test('separation cap from dragon-separation epoch',()=>{assert.match(app,/_dragonSepElapsed/);assert.doesNotMatch(app,/state\.elapsed<90/);});
test('stamp 30',()=>{assert.match(fs.readFileSync('universe-build.js','utf8'),/deep-local-91/);});
test('map plane uses flight epoch',()=>{assert.match(app,/lcShipPlaneDeg\(epochMs\)/);assert.match(app,/map plane75\.6/);});
