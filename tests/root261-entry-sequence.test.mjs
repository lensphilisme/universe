import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-entry-aero.js');
await import('../universe-physics.js');
await import('../universe-components.js');
await import('../universe-guidance.js');
const P=globalThis.UniversePhysics,EA=globalThis.UniverseEntryAero;
const Re=P.bodies.earth[0];
const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu:P.bodies.earth[1],radius:Re,pole:[0,0,1],omega:[0,0,7.2921159e-5]};
const moon={id:'moon',p:[3.84e8,0,0],v:[0,1022,0],mu:P.bodies.moon[1],radius:P.bodies.moon[0]};
const points=[earth,moon];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function state(phase='return-deorbit'){
 const s=P.start([Re+200000,0,0],[0,7780,0]);
 s.propulsion={dryKg:10487,fuelKg:2562,ispS:300,thrustN:1600,
  destinationId:'earth',spacecraft:'crew-dragon',shieldId:'leo',
  heatShield:'leo',guidancePhase:phase,returnToEarth:true};
 P.beginEarthReturn(s,1,'leo');
 s.air={id:'earth',h:200000,relative:[0,7780,0],up:[1,0,0],speed:7780};
 P.ensureCapsuleAttitude261(s,[0,1,0]);
 return s;
}
test('Earth return separates trunk before forward-Draco deorbit burn',()=>{
 const s=state(),fuel0=s.propulsion.fuelKg;
 P.step(s,1,{p:[0,0,0],v:[0,0,0]},points,9.81,30000);
 assert.equal(s.returnVehicle.trunkJettisoned,true);
 assert.equal(s.propulsion.fuelKg,fuel0,'no burn in separation step');
 assert.ok(s.propulsion._deorbitBurnAfter261>s.elapsed);
 const sep=s.componentAssemblies.separated.find(b=>b.kind==='trunk');
 assert.ok(sep);
 assert.ok(Math.abs(sep.attachedOffsetM[1]+3.7)<1e-9,'trunk centre trailing');
 assert.ok(dot(P.sub(sep.velocityMps,s.v),[0,1,0])<-0.89,'pushed trailing');
 s.elapsed=s.propulsion._deorbitBurnAfter261+1;
 P.step(s,1,{p:[0,0,0],v:[0,0,0]},points,9.81,30000);
 assert.ok(s.propulsion.fuelKg<fuel0,'deorbit burn after drift');
 assert.equal(s.propulsion.jetMode,'fore');
 assert.ok(dot(s.capsuleAttitude261.noseAxisM,[0,1,0])>0.99,'nose prograde');
});
test('shield-forward slew is torque-limited and continuous',()=>{
 const s=state('return-coast');s.returnVehicle.trunkJettisoned=true;
 let prev=s.capsuleAttitude261.noseAxisM.slice(),maxStep=0;
 for(let i=0;i<60;i++){
  P.stepCapsuleAttitude261(s,1,points);
  const axis=s.capsuleAttitude261.noseAxisM;
  maxStep=Math.max(maxStep,Math.acos(Math.max(-1,Math.min(1,dot(prev,axis)))));
  prev=axis.slice();
 }
 assert.ok(maxStep<=0.151,'max 1s slew '+maxStep);
 assert.ok(dot(prev,[0,1,0])<-0.99,'shield forward at end');
 assert.equal(s.capsuleAttitude261.targetMode,'shield-forward');
});
test('emergency separation after slew pushes trunk ahead, never through capsule',()=>{
 const s=state('earth-entry');
 s.capsuleAttitude261.noseAxisM=[0,-1,0];
 assert.equal(P.jettisonTrunk(s),true);
 const sep=s.componentAssemblies.separated.find(b=>b.kind==='trunk');
 assert.ok(Math.abs(sep.attachedOffsetM[1]-3.7)<1e-9,'trunk ahead of shield');
 assert.ok(dot(P.sub(sep.velocityMps,s.v),[0,1,0])>0.89,'pushed further ahead');
});
test('painted-frame cap binds during attitude slew',()=>{
 assert.equal(EA.transitionFrameBudgetS({attitudeErrorRad:3}),5); /*root265 large-error slew*/
 assert.equal(EA.transitionFrameBudgetS({attitudeErrorRad:0.1}),2);
 assert.equal(EA.transitionFrameBudgetS({attitudeErrorRad:0}),null);
 const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/capsuleAttitude261\?\.noseAxisM/);
 assert.match(app,/attitudeErrorRad:state\.capsuleAttitude261\?\.errorRad/);
});

test('separated trunk trails in orbit, no Euler radial sink',()=>{
 const s=state();
 P.jettisonTrunk(s);s.propulsion._deorbitBurnAfter261=1e9;
 for(let t=0;t<20;t++)P.step(s,1,{p:[0,0,0],v:[0,0,0]},points,9.81,30000);
 const sep=s.componentAssemblies.separated.find(b=>b.kind==='trunk');
 const rel=P.sub(sep.positionM,s.p);
 assert.ok(Math.abs(rel[0])<0.5,'radial offset '+rel[0]);
 assert.ok(rel[1]<-20&&rel[1]>-23,'trailing offset '+rel[1]);
});
