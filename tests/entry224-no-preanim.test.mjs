// entry224: owner — nothing preanimated, realistic not slow, live
// physics conditions only. Audit of entry/return transitions found
// canned timelines left after entry223: wall-clock glowSlew (dead),
// hash fragment release schedule + hash spread/lag/tumble, fixed
// 0.12 rad/s trunk tumble, fixed 2.1 rad/s canopy breathing,
// per-particle dust release delays, 3 s shield-loss ramp, fragment
// emissive exposure ramps. All removed/replaced with conditions.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-entry-aero.js';
const EA=globalThis.UniverseEntryAero;
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('trunk tip-off from pusher impulse/inertia, sim-time rate',()=>{
 const w=EA.trunkTipOffRadS();
 assert.ok(w>0.07&&w<0.12,`tip-off ${w} rad/s (~5 deg/s, RCS/pusher class)`);
 /* Derived, not tuned: doubling eccentricity doubles the rate. */
 const t=EA.TRUNK_TIPOFF;
 assert.ok(Math.abs(w-t.dvMps*t.eccentricityM*12/(3*t.radiusM**2+t.heightM**2))<1e-12);
 const rv=read('universe-return-visual.js');
 assert.match(rv,/trunkTipOffRadS/);
 assert.doesNotMatch(rv,/ageS\|\|0\)\*\.12/,'fixed tumble gone');
});

test('canopy breathing frequency from flow speed (Strouhal), none at rest',()=>{
 const main=EA.canopyState({phase:'main',phaseTimeS:20,qPa:30,speedMps:7,elapsedS:1});
 assert.ok(main.breathOmegaRadS>0.28&&main.breathOmegaRadS<0.36,`main ${main.breathOmegaRadS}`); /* entry226 D=27.8 CdA-sized, was 17 m */
 const fast=EA.canopyState({phase:'drogue',phaseTimeS:10,qPa:1500,speedMps:55,elapsedS:1});
 assert.ok(fast.breathOmegaRadS>main.breathOmegaRadS,'faster flow breathes faster');
 assert.ok(fast.breathOmegaRadS<=4,'capped');
 const rest=EA.canopyState({phase:'main',phaseTimeS:20,qPa:0,speedMps:0,elapsedS:99});
 assert.equal(rest.breathing,0,'no flow, no breathing clock');
 const ea=read('universe-entry-aero.js');
 assert.doesNotMatch(ea,/elapsedS,0\)\*2\.1/,'fixed breathing clock gone');
 /* Callers pass live speed. */
 assert.match(read('universe-guidance.js'),/speedMps:air\?\.speed/);
 assert.match(read('universe-dragon-return.js'),/speedMps:m\.speed/);
 assert.match(read('lunx-model.js'),/speedMps:s\.air\?\.speed/);
});

test('breakup fragments: no release schedule, position/tumble from solver debris',()=>{
 const rv=read('universe-return-visual.js');
 assert.doesNotMatch(rv,/kind==='shield'\?\.03\+hash/,'hash release by kind gone');
 assert.doesNotMatch(rv,/f\.release/,'no release field read');
 assert.doesNotMatch(rv,/dt\*\(\.27\+hash/,'hash spread gone');
 assert.doesNotMatch(rv,/euler\.set\(dt\*\(\.30\+hash/,'hash tumble gone');
 assert.match(rv,/pf\.positionM\[0\]-snapshot\.position\[0\]/,'solver relative position');
 assert.match(rv,/const tumble=Math\.hypot\(spread,lag\)\/Math\.max\(\.05,f\.size\)/);
 assert.doesNotMatch(rv,/age-seedData\.x/,'dust release delay gone');
 assert.match(rv,/fineEject\.value=clamp\(\(snapshot\?\.speedRel\|\|0\)\/3000/,'dust eject from flow speed');
 assert.doesNotMatch(rv,/clamp\(age\/3\)/,'shield-loss ramp gone');
 assert.match(rv,/const loss=broken\?1:/);
 assert.doesNotMatch(rv,/clamp\(dt\/1\.5\)/,'emissive exposure ramp gone');
});

test('reef/splash/collapse stay condition-triggered physics, not timelines',()=>{
 /* Deploy gates are altitude/speed/q conditions in both solvers;
  * reef duration is the CdA area law the drag integration uses,
  * in sim time — visual fraction = solver fraction. Splash/collapse
  * decays start at the contact condition with impact-speed inputs. */
 const dr=read('universe-dragon-return.js');
 assert.match(dr,/clearance<=VEHICLE\.drogueDeployAltM&&m0\.speed<=VEHICLE\.drogueMaxSpeedMps&&m0\.q<=VEHICLE\.drogueMaxQM2/);
 assert.match(dr,/smooth01\(\(at-mainAt\)\/VEHICLE\.mainReefS\)/,'reef = solver CdA law');
 const ea=read('universe-entry-aero.js');
 assert.match(ea,/cdAFraction\)!=null\?clamp01\(i\.cdAFraction\):reef/,'solver CdA truth wins');
 assert.match(ea,/impactSpeedMps/);
});
