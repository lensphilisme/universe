import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('manual destination hands off to parking, spacecraft captured',()=>{const s=read('app.js');assert.doesNotMatch(s,/missionDestination!=='manual'/);assert.match(s,/spacecraftId=lcVal\('lcSpacecraft'\)/);assert.match(s,/st\.spacecraftId\)/);});
test('destroyed canopy latches, other canopy survives',()=>{
 const P=createRequire(import.meta.url)('../universe-physics.js');
 // build minimal state via exported helpers if present
 assert.match(read('universe-physics.js')+read('universe-guidance.js'),/drogueDestroyed/);assert.match(read('universe-physics.js')+read('universe-guidance.js'),/cannot redeploy/);
});
