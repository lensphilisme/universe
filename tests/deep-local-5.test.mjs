import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Falcon from '../universe-falcon.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const lod=fs.readFileSync(new URL('../universe-scene-lod.js',import.meta.url),'utf8');
test('deep-local-5 dragonsep is last event; handoff wait cannot deadlock on frozen snap',()=>{
 const r=Falcon.runMission({vehicle:'falcon-heavy',dragonMassKg:37530,stage1ReserveKg:30000});
 const sep=r.events.find(e=>e.type==='dragonsep');
 assert.ok(sep); assert.equal(r.events[r.events.length-1].type,'dragonsep');
 assert.ok(r.duration<sep.t+6.5,`duration ${r.duration} sep ${sep.t}`);
 assert.match(app,/Math\.max\(snap\.t,st\.t\|\|0\)<_sepEv\.t\+6\.5&&!st\._sepWaited/);
 assert.match(app,/st\._sepWaited=true/);
 assert.match(app,/deep-local-5: handoff retry must survive mission-done/);
 assert.match(app,/st\.t=Math\.min\(st\.t\+launchClockStep\(dt\),st\._doneT0\+10\)/);
});
test('deep-local-5 LOD worldCenter refreshes stale child matrixWorld',()=>{
 assert.match(lod,/rec\.o\.updateWorldMatrix\(true, false\)/);
});
