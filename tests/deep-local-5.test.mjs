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
 /* deep-local-44: handoff waits for 30 sim-s separation watch in launch
    scene (dragonSepT epoch), retry queue survives mission-done below. */
 assert.match(app,/var epoch=lcDragonSepEpoch\(st,snap\)/);assert.match(app,/epoch!==undefined&&\s*\(snap\.t>=epoch\+30/); /* deep-local-113 missed event derives epoch, watch never bypassed */
 assert.match(app,/if\(ev\.type==='dragonsep'\)st\.dragonSepT=ev\.t/);
 assert.match(app,/deep-local-5: handoff retry must survive mission-done/);
 assert.match(app,/st\.t=Math\.min\(st\.t\+launchClockStep\(dt\),Math\.max\(st\._doneT0\+10,\(lcDragonSepEpoch\(st,st\.snap\)\?\?-Infinity\)\+30\)\)/); /* deep-local-89/113 clock reaches full watch, epoch derived */
});
test('deep-local-5 LOD worldCenter refreshes stale child matrixWorld',()=>{
 /* deep-local-94: ancestor refresh memoized per scan generation —
    worldCenter still refreshes the full chain before reading
    matrixWorld (parents first, then the record itself), shared
    ancestors only once per scan. Behaviour proven in
    tests/deep-local-94-perf-residency.test.mjs. */
 assert.match(lod,/refreshWorld\(rec\.o\)/);
 assert.match(lod,/while \(p && !seen\.has\(p\)\)/); /* deep-local-97 iterative ancestor chain, cycle-safe */
 assert.match(lod,/updateWorldMatrix98\(chain\[i\],false, false\)/); /* deep-local-98 bounded */
 assert.match(lod,/_refreshGen\+\+; _inScan = true/);
});
