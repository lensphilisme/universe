import test from 'node:test';import assert from 'node:assert/strict';
import '../universe-physics.js';const P=globalThis.UniversePhysics;
function fly(press){
 const Re=P.bodies.earth[0],mu=P.bodies.earth[1],r=Re+174000,vc=Math.sqrt(mu/r);
 const s=P.start([r,0,0],[0,vc,0]);
 s.propulsion={dryKg:12019,fuelKg:500,ispS:300,thrustN:1600,returnToEarth:true,guidancePhase:'return-deorbit',heatShield:'leo'};
 P.beginEarthReturn(s,1,'leo');s.returnVehicle.massKg=12519;s.air=null;press(s);
 const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu,radius:Re};
 const moon={id:'moon',p:[3.84e8,0,0],v:[0,1022,0],mu:P.bodies.moon[1],radius:P.bodies.moon[0]};
 for(let t=0;t<20000&&!s.returnVehicle.failure;t+=5){P.step(s,5,{p:[r,0,0],v:[0,vc,0]},[earth,moon],1600/12519,1000);const alt=P.norm(s.p)-Re;if(alt<1000&&s.air?.speed<20)break;if(alt<=0)break;}
 return s;
}
test('deep-local-42 owner return: trunk jettison, shield margin, splashdown',()=>{
 const s=fly(()=>{});
 assert.equal(s.returnVehicle.failure,null);
 assert.equal(s.returnVehicle.trunkJettisoned,true);
 assert.ok(s.returnVehicle.shieldRemaining>0.35,'shield '+s.returnVehicle.shieldRemaining);
 assert.equal(s.returnVehicle.phase,'main');
});
test('deep-local-42 any single Deploy press queues full chute sequence',()=>{
 for(const act of ['main','drogue']){
  const s=fly(x=>P.commandDragonReturn(x,act));
  assert.equal(s.returnVehicle.failure,null,act);
  assert.equal(s.returnVehicle.phase,'main',act);
 }
});
test('deep-local-42 Manual does not clear queued Deploy',()=>{
 const s=fly(x=>{P.commandDragonReturn(x,'main');P.commandDragonReturn(x,'chutes-manual');});
 assert.equal(s.returnVehicle.failure,null);
 assert.equal(s.returnVehicle.phase,'main');
});
