import test from 'node:test';import assert from 'node:assert/strict';import Falcon from '../universe-falcon.js';
test('deep-local-36 F9 overweight impact rests on surface not inside Earth',()=>{
 const r=Falcon.runMission({vehicle:'falcon9',dragonMassKg:37530,stage1ReserveKg:30000,targetAltitudeM:200000});
 assert.equal(r.finalState.phase,'crashed');assert.ok(r.finalState.altitude>=-1,`alt ${r.finalState.altitude}`);
});
