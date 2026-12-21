import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
await import('../universe-physics.js');await import('../universe-guidance.js');
const P=globalThis.UniversePhysics,read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('152 stamp+wiring',()=>{assert.ok(read('universe-build.js').includes('2026-12-21-deep-local-153'));
 const app=read('app.js');
 assert.doesNotMatch(app,/destinationPrewarm/); /* no prewarm patch: architectural cause in report */
 assert.match(app,/_rawDt\*60/);assert.match(app,/AUTO ✓/);
 assert.doesNotMatch(app,/Arm chutes/);});
test('152 AUTO picked stays AUTO after Deploy press',()=>{
 const s={propulsion:{spacecraft:'crew-dragon',fuelKg:0}};
 P.beginEarthReturn(s,1,'leo');
 assert.equal(s.returnVehicle.autoChutes,true);assert.equal(s.returnVehicle.chutesArmed,true);
 P.commandDragonReturn(s,'chutes-auto');P.commandDragonReturn(s,'drogue');
 assert.equal(s.returnVehicle.autoChutes,true,'Deploy must not cancel AUTO');
 assert.equal(s.returnVehicle.drogueRequested,true);assert.equal(s.returnVehicle.mainRequested,true);});
test('152 owner state: mains reefed at 180m/s 9.3kPa survive, splash ~8m/s',()=>{
 const R=P.bodies.earth[0],mu=P.bodies.earth[1];
 const s=P.start([R+120000,0,0],[0,7600,0]);
 s.propulsion={dryKg:9957,fuelKg:2350,spacecraft:'crew-dragon',ispS:300,thrustN:1600,guidancePhase:'earth-entry'};
 P.beginEarthReturn(s,1,'leo');s.returnVehicle.massKg=11850;s.returnVehicle.trunkJettisoned=true;
 P.commandDragonReturn(s,'chutes-auto');P.commandDragonReturn(s,'drogue');
 const pts=[{id:'earth',p:[0,0,0],v:[0,0,0],radius:R,mu,omega:[0,0,7.2921159e-5]}];
 let impact=null;
 for(let t=0;t<3000;t+=0.5){P.controlled(s,0.5,pts,[0,0,0],350);
  if(Math.hypot(...s.p)-R<0){impact=s.air.speed;break;}}
 assert.equal(s.returnVehicle.phase,'main');
 assert.ok(!s.returnVehicle.mainDestroyed);assert.ok(impact<12,'impact '+impact);});
test('152 destroyed-drogue mains at owner 180/9.3 survive reef',()=>{
 const s={propulsion:{spacecraft:'crew-dragon',fuelKg:0}};
 P.beginEarthReturn(s,1,'leo');const r=s.returnVehicle;
 r.massKg=11850;r.drogueDestroyed=true;r.mainRequested=true;
 const air={id:'earth',speed:180,q:9300,h:5500,up:[0,1,0],relative:[0,-180,0]};
 assert.equal(P.returnAerodynamics(s,air,.5).phase,'main');
 assert.equal(P.returnAerodynamics(s,air,.5).phase,'main');
 assert.ok(!r.mainDestroyed);});
