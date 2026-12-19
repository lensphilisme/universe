import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import Falcon from '../universe-falcon.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('deep-local-38 Dragon return after SECO failed separates Dragon',()=>{
 const r=Falcon.runMission({vehicle:'falcon9',dragonMassKg:37000,stage1ReserveKg:30000,targetAltitudeM:200000,script:[{t:700,cmd:{abort:true,dragonReturn:true}}]});
 assert.ok(r.events.some(e=>e.type==='seco-failed'),'SECO failed first');
 assert.ok(r.events.some(e=>e.type==='dragonsep'&&e.abortReturn),'Dragon separated on return command');
 assert.match(app,/lcFlightCmd\(\{abort:true,dragonReturn:true\}\)/);
 assert.doesNotMatch(app,/Still flying — the return starts after orbit insertion/);
});
