import test from 'node:test';import assert from 'node:assert/strict';import '../universe-dragon-return.js';
const D=globalThis.UniverseDragonReturn;
test('Dragon return integrates from LEO and deploys parachutes in descent order',()=>{
 const r=D.R+200000,m=D.create({position:[r,0,0],velocity:[0,Math.sqrt(D.MU/r),0]});let s=m.snapshot();
 for(let i=0;i<120000&&!m.done;i++)s=m.step(.2);
 assert.equal(s.phase,'sea-level-contact',JSON.stringify(s.events));assert.ok(s.speedRel<15);assert.deepEqual(s.events.map(e=>e.type),['deorbit','entry','drogue','main','sea-level-contact']);assert.ok(s.mainFraction>.99);
 const d=s.events.find(e=>e.type==='drogue'),c=s.events.find(e=>e.type==='main');assert.ok(d.altitude<=5486.4&&d.speed<=160);assert.ok(c.altitude<=1828.8&&c.speed<=55);
});
test('return requires orbital state',()=>assert.throws(()=>D.create({position:[D.R,0,0],velocity:[0,0,0]})));
