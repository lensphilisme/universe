import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-entry-aero.js');
await import('../universe-physics.js');
await import('../universe-components.js');
await import('../universe-guidance.js');
await import('../universe-recovery.js');
const P=globalThis.UniversePhysics,Re=P.bodies.earth[0];
const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu:P.bodies.earth[1],radius:Re,pole:[0,0,1],omega:[0,0,7.2921159e-5]};
const moon={id:'moon',p:[3.84e8,0,0],v:[0,1022,0],mu:P.bodies.moon[1],radius:P.bodies.moon[0]};
const sun={id:'sun',p:[1.496e11,0,0],v:[0,0,0],mu:1.327e20,radius:6.9634e8};
function stateAt(deg){
 const a=deg*Math.PI/180,r=Re+197000,vc=Math.sqrt(P.bodies.earth[1]/r);
 const s=P.start([r*Math.cos(a),r*Math.sin(a),0],[-vc*Math.sin(a),vc*Math.cos(a),0]);
 s.propulsion={dryKg:10487,fuelKg:2562,ispS:300,thrustN:1600,
  destinationId:'earth',spacecraft:'crew-dragon',shieldId:'leo',
  heatShield:'leo',guidancePhase:'return-deorbit',returnToEarth:true};
 P.beginEarthReturn(s,1,'leo');
 s.air={id:'earth',h:197000,relative:s.v.slice(),up:[Math.cos(a),Math.sin(a),0],speed:vc};
 return s;
}
test('root275 deorbit waits in orbit when splash would be night, trunk attached',()=>{
 /* sep point sunward: splash ~160deg ahead = night (calibrate.mjs) */
 const s=stateAt(0),fuel0=s.propulsion.fuelKg;
 P.step(s,1,{p:[0,0,0],v:[0,0,0]},[earth,moon,sun],9.81,30000);
 assert.ok(!s.returnVehicle.trunkJettisoned,'no trunk sep while waiting');
 assert.equal(s.propulsion.fuelKg,fuel0,'no burn while waiting');
 assert.equal(s.propulsion._daylightWait275?.waiting,true);
 assert.ok(s.propulsion._daylightWait275.predictedSunDot<0,
  'predicted splash night '+s.propulsion._daylightWait275.predictedSunDot);
});
test('root275 deorbit proceeds at once when splash predicted daylight',()=>{
 const s=stateAt(180);
 P.step(s,1,{p:[0,0,0],v:[0,0,0]},[earth,moon,sun],9.81,30000);
 assert.equal(s.returnVehicle.trunkJettisoned,true,'separation first, as root261');
 assert.ok(!s.propulsion._daylightWait275?.waiting);
});
test('root275 daylight wait is capped and fails open without sun data',()=>{
 const s=stateAt(0);
 P.step(s,1,{p:[0,0,0],v:[0,0,0]},[earth,moon,sun],9.81,30000);
 assert.equal(s.propulsion._daylightWait275?.waiting,true);
 s.elapsed+=7000; /* past one-orbit cap: burn regardless, honest */
 P.step(s,1,{p:[0,0,0],v:[0,0,0]},[earth,moon,sun],9.81,30000);
 assert.equal(s.returnVehicle.trunkJettisoned,true,'cap reached, proceeds');
 const s2=stateAt(0);
 P.step(s2,1,{p:[0,0,0],v:[0,0,0]},[earth,moon],9.81,30000);
 assert.equal(s2.returnVehicle.trunkJettisoned,true,'no sun data = no wait');
});
test('root275 recovery report carries real canopy extent for camera framing',()=>{
 const st=globalThis.UniverseRecovery.state(
  {phase:'main',mainFraction:1,canopy:{phase:'main',inflation:1,pressureFactor:1},qPa:100,t:10});
 assert.equal(st.count,4);
 assert.ok(st.radius>13&&st.radius<14.5,'main radius '+st.radius);
 const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/extentRadiusM/,'camera frames from recovery extent');
 assert.match(app,/root275 canopy framing/);
 const rec=fs.readFileSync(new URL('../universe-recovery.js',import.meta.url),'utf8');
 assert.match(rec,/extentRadiusM/);
 assert.match(rec,/topM/);
});
