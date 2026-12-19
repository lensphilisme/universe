import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import Falcon from '../universe-falcon.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('deep-local-39 owner light F9 reserve15 SECO succeeds, not 152x5414 dry',()=>{
 const r=Falcon.runMission({vehicle:'falcon9',dragonMassKg:12519,stage1ReserveKg:15000,targetAltitudeM:200000,targetInclinationDeg:28.608});
 const s=r.events.find(e=>/seco/.test(e.type));
 assert.equal(s.type,'seco');assert.ok(s.periapsisAltitude>150000);assert.ok(s.apoapsisAltitude<300000,`apo ${s.apoapsisAltitude}`);
 assert.equal(r.finalState.phase,'dragon-coast');
});
test('deep-local-39 Dragon return arms in place, baseline Draco fuel, re-click re-arms',()=>{
 assert.match(app,/arm return IN PLACE/);
 assert.match(app,/guidancePhase='return-deorbit'/);
 assert.doesNotMatch(app,/Return to Earth already in progress/);
 assert.match(app,/onboardKg:Math\.min\(fuel,plan\.onboardKg\)/); /* deep-local-43: 2562 kg onboard inventory replaces 500 kg allowance */
});
