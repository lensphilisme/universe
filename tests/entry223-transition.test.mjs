// entry223: owner 219 log/photo — T+07:50, 81.2 km, 25.3k km/h,
// apoapsis 92 km / periapsis -1172 km, SECO false. Stuck, then
// reentry fire; module separation unseen; shield-forward teleport.
// Root causes pinned here: blend shortcut below 160 km returned 1
// while ascending, pose slew snapped on handoff owner change, and
// warp/context-restore catch-up raced past separation + glow rise.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-entry-aero.js';
const EA=globalThis.UniverseEntryAero;
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('owner low-apoapsis decay: no shield-forward while ascending',()=>{
 const v=25300/3.6;
 assert.equal(EA.shieldForwardBlend(81200,300,v),0,'ascending at photo point');
 assert.equal(EA.shieldForwardBlend(92000,0,v),0,'apoapsis');
 assert.equal(EA.shieldForwardBlend(92000,-30,v),0,'not yet committed');
 assert.ok(EA.shieldForwardBlend(100000,-200,v)>=.99,'complete by 100 km descending');
 assert.equal(EA.shieldForwardBlend(76000,-200,v),1,'before peak glow');
 /* Monotone once descending through the band. */
 let prev=0;for(let alt=160000;alt>=70000;alt-=5000){
  const b=EA.shieldForwardBlend(alt,-400,v);assert.ok(b>=prev);prev=b;}
 assert.equal(prev,1);
});

test('physics rates: attitude flip ~22 sim-s, frame sampling only',()=>{
 /* Draco torque/inertia, rate limit .15 rad/s: 180 deg in ~22 sim-s,
  * integrated in sim time (warp-scaled on wall clock, never slowed). */
 let ang=Math.PI,w=0,t=0,peak=0;
 while(ang>1e-4&&t<120){const st=EA.attitudeStep(ang,w,.05);ang-=st.stepRad;w=st.angVelRadS;peak=Math.max(peak,w);t+=.05;}
 assert.ok(t>18&&t<28,`flip duration ${t}s`);
 assert.ok(peak<=EA.ATTITUDE.maxRateRadS+1e-9,'rate limit');
 assert.equal(EA.attitudeStep(1,0,0).stepRad,0,'no sim time, no motion');
 /* Frame sampling bound: sim-s per painted frame, not a warp cap. */
 assert.equal(EA.transitionFrameBudgetS({stage2AgeS:30}),10); /*root265 age ramp*/
 assert.equal(EA.transitionFrameBudgetS({trunkAgeS:10}),5); /*root265*/
 assert.equal(EA.transitionFrameBudgetS({trunkAgeS:1}),1);
 assert.equal(EA.transitionFrameBudgetS({stage2AgeS:90,trunkAgeS:90}),null);
 assert.equal(EA.transitionFrameBudgetS({entryCommitted:true,altitudeM:135000}),2); /*root260 approach band*/
 assert.equal(EA.transitionFrameBudgetS({entryCommitted:true,altitudeM:90000}),null);
 assert.equal(EA.transitionFrameBudgetS({entryCommitted:true,altitudeM:200000}),null);
 assert.equal(EA.transitionFrameBudgetS({}),null);
});

test('wiring: no handoff snap, cap in step budget, side-quarter base',()=>{
 const app=read('app.js');
 assert.match(app,/attitudeStep\(ang,ud\._slewAngVel\|\|0,dtSim\)/,'physics-rate slew in sim time');
 assert.doesNotMatch(app,/_slewOwner!==owner/);
 assert.match(app,/transitionFrameBudgetS\(\{/);
 assert.match(app,/lcStage2AgeS\(f\)/);
 assert.match(app,/_returnChaseBase\(flow,up,side,distance\)/);
 assert.doesNotMatch(app,/addScaledVector\(_camAxis,19\)/);
 assert.doesNotMatch(app,/addScaledVector\(nose,19\)/);
 const rv=read('universe-return-visual.js');
 assert.match(rv,/u\.glow\.value=!active\?0:_glowTarget/,'plasma direct from conditions');
 const lm=read('lunx-model.js');
 assert.match(lm,/glowValue:\(\)=>returnVisual\?\.glowValue/);
 assert.match(lm,/delete flownGroup\.userData\._slewAt/,'reset re-arms first-pose snap');
});
