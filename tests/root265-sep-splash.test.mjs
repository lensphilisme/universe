import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const aero=fs.readFileSync(new URL('../universe-entry-aero.js',import.meta.url),'utf8');
const rec=fs.readFileSync(new URL('../universe-flight-recorder.js',import.meta.url),'utf8');
// age-scaled caps, no flat 60s freeze
assert.match(aero,/youngCap=a=>.*a<3\?1:a<10\?2:a<30\?5:10/);
assert.match(app,/youngCap=a=>.*a<3\?0\.5:a<10\?2:a<30\?5:10/);
assert.match(app,/function sep229LaunchCapS\(phase,ageS\)/);
assert.match(app,/ageS<10\?0\.5:ageS<30\?1:2/);
// functional ramp via aero module if loadable in node
try{
 const m=await import(new URL('../universe-entry-aero.js',import.meta.url));
 const f=m.transitionFrameBudgetS||m.default?.transitionFrameBudgetS;
 if(f){
  assert.equal(f({trunkAgeS:1}),1);
  assert.equal(f({trunkAgeS:5}),2);
  assert.equal(f({trunkAgeS:20}),5);
  assert.equal(f({trunkAgeS:45}),10);
  assert.equal(f({trunkAgeS:90}),null);
  assert.equal(f({attitudeErrorRad:1}),5);
  assert.equal(f({attitudeErrorRad:0.1}),2);
  // monotonic non-decreasing with age: no stall-then-jump cliff beyond ramp
  let prev=0;for(const a of [0,2,5,15,40,59]){const v=f({trunkAgeS:a});assert.ok(v>=prev);prev=v;}
 }
}catch(e){ if(e.code!=='ERR_MODULE_NOT_FOUND'&&!/window|document/.test(String(e)))throw e; }
// splash sampling + completion
assert.match(app,/surfaceContact\)\s*\n\s*budget=Math\.min\(budget,Math\.max\(0\.25,dt\*\(\(state\.returnVehicle\.contactAgeS\|\|0\)<30\?10:60\)\)\)/);
assert.match(app,/guidancePhase=_rv\.waterContact\?'splashdown':'surface-contact'/);
// recorder semantics
assert.match(rec,/c\.trunk === false\) warn\('trunk-still-attached/);
assert.doesNotMatch(rec,/c\.trunk === true\) warn\('trunk-still-attached/);
assert.match(app,/trunkJettisoned:!!rv\.trunkJettisoned,altM:rv\.surfaceContact\?0:/);
console.log('root265-sep-splash ok');
