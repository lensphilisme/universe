import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import Falcon from '../universe-falcon.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('deep-local-38 Dragon return after SECO failed separates Dragon',()=>{
 const r=Falcon.runMission({vehicle:'falcon9',dragonMassKg:37000,stage1ReserveKg:30000,targetAltitudeM:200000,script:[{t:700,cmd:{abort:true,dragonReturn:true}}]});
 assert.ok(r.events.some(e=>e.type==='seco-failed'),'SECO failed first');
 assert.ok(r.events.some(e=>e.type==='dragonsep'&&e.abortReturn),'Dragon separated on return command');
 assert.match(app,/lcFlightCmd\(\{abort:true,dragonReturn:true\}\)/);
 assert.doesNotMatch(app,/Still flying — the return starts after orbit insertion/);
});
test('deep-local-38 light F9 inserts at corrected reserve, periapsis priority guidance',()=>{
 for(const reserve of [15000,30000]){
  const r=Falcon.runMission({vehicle:'falcon9',dragonMassKg:12519,stage1ReserveKg:reserve,targetAltitudeM:200000});
  const s=r.events.find(e=>/seco/.test(e.type));
  assert.equal(r.finalState.phase,'dragon-coast');assert.ok(s.periapsisAltitude>150000,`reserve ${reserve} peri ${s.periapsisAltitude}`);
 }
 assert.match(app,/Reserve set to 15 t for Falcon 9/);
});
