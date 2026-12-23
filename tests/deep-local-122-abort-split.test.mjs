import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-physics.js';import '../universe-draco.js';import Falcon from '../universe-falcon.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const STAMP='2026-12-23-deep-local-188';
function kitAbort(){
 const m=Falcon.createMission({vehicle:'falcon-heavy',dragonMassKg:37987,dragonFuelKg:27500,
  dragonOnboardKg:2562,dragonKitKg:24938,stage1ReserveKg:30000,targetAltitudeM:200000,
  targetInclinationDeg:28.608,guidance:'autopilot'});
 let s;for(let i=0;i<300;i++)s=m.step(0.1);
 m.command({abort:true,dragonEscape:true});
 s=m.snapshot();return {m,s};
}
test('122 escape burns onboard tank only, kit separates with upper',()=>{
 const {m,s}=kitAbort();
 assert.equal(s.escape.onboardKg,2562);
 assert.equal(s.escape.kitKg,24938);
 assert.equal(s.escape.kitSeparated,true);
 assert.equal(s.escape.initialKg,2562,'escape tank is onboard, not 27,500');
 assert.equal(s.escape.capsuleMassKg,37987-24938);
 assert.ok(s.spentUpper.massKg>24938,'kit mass rides spent upper: '+s.spentUpper.massKg);
 let snap;for(let i=0;i<70;i++)snap=m.step(0.1);
 assert.ok(snap.escape.spentKg>0&&snap.escape.spentKg<=2562,'spent '+snap.escape.spentKg);
 assert.ok(Math.abs(snap.escape.fuelRemainingKg-(2562-snap.escape.spentKg))<1e-6);
 assert.ok(Math.abs(snap.dragonMassKg-(13049-snap.escape.spentKg))<1e-6,
  'capsule mass excludes kit: '+snap.dragonMassKg);
});
test('122 no-kit abort unchanged: capsule mass and tank from declaration',()=>{
 const m=Falcon.createMission({vehicle:'falcon9',dragonMassKg:12519,dragonFuelKg:2562,
  stage1ReserveKg:15000,targetAltitudeM:200000,targetInclinationDeg:28.608,guidance:'autopilot'});
 let s;for(let i=0;i<100;i++)s=m.step(0.1);
 m.command({abort:true,dragonEscape:true});s=m.snapshot();
 assert.equal(s.escape.kitKg,0);assert.equal(s.escape.capsuleMassKg,12519);
 assert.equal(s.escape.initialKg,2562);
});
test('122 app wires split and prices return from onboard remainder',()=>{
 assert.match(app,/dragonOnboardKg:_fuelPlan\.onboardKg,dragonKitKg:_fuelPlan\.kitKg/);
 assert.match(app,/snap\.escape\.fuelRemainingKg/);
 assert.equal(STAMP,'2026-12-23-deep-local-188');
});
