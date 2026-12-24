import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-physics.js';import '../universe-draco.js';import '../universe-launch-cam.js';
const P=globalThis.UniversePhysics,app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
test('deep-local-44 owner Earth-orbit return full inventory survives, trunk mass stays jettisoned',()=>{
 const Re=P.bodies.earth[0],mu=P.bodies.earth[1],r=Re+174000,vc=Math.sqrt(mu/r);
 const s=P.start([r,0,0],[0,vc,0]);
 s.propulsion={dryKg:9957,fuelKg:2403,ispS:300,thrustN:1600,spacecraft:'crew-dragon',returnToEarth:true,guidancePhase:'return-deorbit',heatShield:'leo'};
 P.beginEarthReturn(s,1,'leo');s.returnVehicle.massKg=9957+2403;
 const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu,radius:Re},moon={id:'moon',p:[3.84e8,0,0],v:[0,1022,0],mu:P.bodies.moon[1],radius:P.bodies.moon[0]};
 for(let t=0;t<30000;t+=5){P.step(s,5,{p:[r,0,0],v:[0,vc,0]},[earth,moon],1600/12360,1000);const a=P.norm(s.p)-Re;if(a<1000&&s.air?.speed<20)break;if(a<=0)break;}
 assert.equal(s.returnVehicle.failure,null);
 assert.equal(s.returnVehicle.phase,'main');
 assert.ok(s.returnVehicle.shieldRemaining>0.25,'shield '+s.returnVehicle.shieldRemaining);
 assert.ok(Math.abs(s.returnVehicle.massKg-(9500+s.propulsion.fuelKg))<1,'entry mass '+s.returnVehicle.massKg);
});
test('deep-local-44 chosen view preserved handoff and return',()=>{
 const hv=globalThis.UniverseLaunchCam.handoffView('dragon',{yaw:.5,pitch:.2,dist:33,fov:60});
 assert.ok(Math.abs(hv.cameraOrbit.zoom*24-33)<.01,'dist preserved '+hv.cameraOrbit.zoom*24);
 assert.ok(!app.includes("pf.look='horizon'")&&!app.includes("f.look='horizon'"));
 assert.ok(!app.includes('Math.min(.79,Math.max(.44'));
 assert.ok(app.includes('const distance=24;') /*193 return Dragon 24 m*/);
});
test('deep-local-44 separation watched in launch scene before handoff',()=>{
 assert.ok(app.includes('stage2SeparationLaunch'));
 assert.ok(app.includes('snap.t>=epoch+30')); /* deep-local-113 */
 assert.ok(app.includes("const _cap=_ph==='dragon-coast'?5:_ph==='orbit'?20:60;"));
});
