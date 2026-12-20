import {readFileSync} from 'node:fs';
import test from 'node:test';import assert from 'node:assert/strict';import '../universe-realism.js';import '../universe-physics.js';import '../universe-observer.js';import '../universe-descent-visual.js';
const O=globalThis.UniverseObserver,P=globalThis.UniversePhysics;
test('common body catalogue supplies SI gravity including small bodies',()=>{O.syncPhysics();for(const id of ['earth','moon','mars','phobos','ceres','titan','jupiter']){const b=O.body(id);assert.equal(P.bodies[id][0],b.meanRadiusM);assert.equal(P.bodies[id][1],b.mu);assert.ok(Math.abs(P.gravity(id,9000)-O.gravity(id,9000))<1e-10);}assert.ok(O.gravity('phobos',0)<.01);assert.ok(O.gravity('earth',0)>9.7);});
test('gravity points toward body and obeys inverse square',()=>{const r=O.body('earth').meanRadiusM,a=O.relative('earth',[r,0,0],[0,0,0]),b=O.relative('earth',[2*r,0,0],[0,0,0]);assert.ok(a.acceleration[0]<0);assert.equal(a.gravityMps2/b.gravityMps2,4);assert.equal(b.meanAltitudeM,r);});
test('real ellipsoid and gas cloud reference are distinct',()=>{assert.ok(O.radialRadius('jupiter',[1,0,0])>O.radialRadius('jupiter',[0,1,0]));assert.equal(O.body('jupiter').solid,false);assert.equal(O.body('mars').solid,true);});

test('zero-thrust freefall is body dependent with zero felt acceleration',()=>{O.syncPhysics();for(const id of ['earth','moon','mars','phobos']){const b=O.body(id),r=b.meanRadiusM+1000,s=P.start([r,0,0],[0,0,0]);P.coast(s,.1,[{p:[0,0,0],mu:b.mu,radius:b.meanRadiusM}]);assert.ok(s.v[0]<0);assert.ok(Math.abs(s.v[0]+b.mu/r**2*.1)<.001);assert.equal(s.load,0);assert.equal(s.arrived,false);}});
test('unpowered orbit conserves orbital energy to small integration error',()=>{O.syncPhysics();const b=O.body('earth'),r=b.meanRadiusM+400000,v=Math.sqrt(b.mu/r),s=P.start([r,0,0],[0,v,0]);const E0=v*v/2-b.mu/r;for(let i=0;i<6000;i++)P.coast(s,1,[{p:[0,0,0],mu:b.mu,radius:b.meanRadiusM}]);assert.ok(Math.abs((P.norm(s.v)**2/2-b.mu/P.norm(s.p)-E0)/E0)<1e-7);});

test('inclined circular orbit preserves radius and has derivative-consistent velocity',()=>{const mu=O.body('earth').mu,r=6771000,axis=[.8,.6,0],normal=[-.6,.8,0],t=1700,a=O.circular(mu,r,axis,normal,t),b=O.circular(mu,r,axis,normal,t+.001);assert.ok(Math.abs(P.norm(a.p)-r)<1e-6);assert.ok(Math.abs(P.dot(a.p,a.v))<.01);assert.ok(P.norm(P.sub(P.mul(P.sub(b.p,a.p),1000),a.v))<.01);});

test('standard atmosphere decreases by orders of magnitude with altitude',()=>{assert.ok(P.density('earth',9144)>.4);assert.ok(P.density('earth',91440)<4e-6);assert.equal(P.density('moon',100),0);});
test('drag opposes relative air motion and contributes felt g',()=>{O.syncPhysics();const b=O.body('earth'),p=[b.meanRadiusM+9000,0,0],v=[0,300,0],pts=[{id:'earth',p:[0,0,0],v:[0,0,0],mu:b.mu,radius:b.meanRadiusM}],s=P.start(p,v);P.controlled(s,.1,pts);assert.ok(s.v[1]<300);assert.ok(s.v[0]<0);assert.ok(s.load>0);assert.equal(s.air.id,'earth');const corot=P.atmosphericFlow(p,[0,300,0],[{...pts[0],omega:[0,0,300/p[0]]}]);assert.ok(corot.speed<1e-8);});
test('retrograde deorbit uses finite delta-v and lowers periapsis',()=>{const mu=O.body('earth').mu,r=6771000,rp=6361000,dv=P.retrogradeDeltaV(mu,r,rp),v=Math.sqrt(mu/r)-dv;assert.ok(dv>100&&dv<150);const a=1/(2/r-v*v/mu);assert.ok(Math.abs(2*a-r-rp)<1e-6);});


test('Earth return deployment is descending, pressure gated, reefed and latched',()=>{
 const b=P.bodies.earth,point={id:'earth',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0]};
 const s=P.beginEarthReturn(P.start([b[0]+5000,0,0],[150,0,0]));
 P.controlled(s,.05,[point]);assert.equal(s.returnVehicle.phase,'capsule');
 s.v=[-300,0,0];P.controlled(s,.05,[point]);assert.equal(s.returnVehicle.phase,'capsule');
 s.v=[-150,0,0];P.controlled(s,.05,[point]);assert.equal(s.returnVehicle.phase,'drogue');
 assert.ok(s.returnVehicle.cdA>P.dragonReturn.capsuleCdA&&s.returnVehicle.cdA<P.dragonReturn.drogueCdA);
 s.v=[50,0,0];P.controlled(s,.05,[point]);assert.equal(s.returnVehicle.phase,'drogue');
});
test('finite-thrust return from 400 km reaches parachute-retarded contact in the idealized Earth model',()=>{
 const b=P.bodies.earth,point={id:'earth',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0]},r=b[0]+400000;
 const s=P.beginEarthReturn(P.start([r,0,0],[0,Math.sqrt(b[1]/r),0]));
 let dv=P.retrogradeDeltaV(b[1],r,b[0]-10000),peakG=0,steps=0;const phases=new Set();
 while(P.norm(s.p)>b[0]&&steps++<100000){
  const air=P.atmosphericFlow(s.p,s.v,[point]),dt=air&&air.rho>1e-8?.05:.5,burn=Math.min(P.G0,dv/dt);
  P.controlled(s,dt,[point],P.mul(P.unit(s.v),-burn));dv=Math.max(0,dv-burn*dt);
  phases.add(s.returnVehicle.phase);peakG=Math.max(peakG,s.load);assert.ok(s.p.every(Number.isFinite)&&s.v.every(Number.isFinite));
 }
 assert.deepEqual([...phases],['capsule','drogue','main']);assert.equal(dv,0);assert.ok(P.norm(s.p)<=b[0]);assert.ok(P.norm(s.v)>5&&P.norm(s.v)<12);assert.ok(peakG>1&&peakG<4);assert.ok(s.returnVehicle.heatLoadJm2>0&&s.returnVehicle.peakHeatWm2>0);
});
test('generic vacuum flight does not acquire parachutes',()=>{
 const b=P.bodies.moon,s=P.start([b[0]+1000,0,0],[-10,0,0]);
 P.controlled(s,.1,[{id:'moon',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0]}]);assert.equal(s.returnVehicle,undefined);assert.equal(s.air,null);
});

test('bank rotates lift perpendicular to relative flow with opposite crossrange',()=>{
 const air={up:[1,0,0],relative:[0,7000,0]},up=P.liftDirection(air,0),a=P.liftDirection(air,Math.PI/3),b=P.liftDirection(air,-Math.PI/3);
 assert.ok(Math.abs(P.dot(a,air.relative))<1e-9);assert.equal(up[0],1);assert.ok(Math.abs(P.norm(a)-1)<1e-12);assert.ok(a[2]*b[2]<0);assert.equal(a[0],b[0]);
 const st=P.beginEarthReturn(P.start([P.bodies.earth[0]+70000,0,0],[0,7000,0]));
 assert.equal(P.commandReturnBank(st,180),true);assert.ok(Math.abs(st.returnVehicle.bankCommandRad-2*Math.PI/3)<1e-12); /* anticipate-4: bank range to 120 deg lift-down recovery */
 P.controlled(st,1,[]);assert.ok(Math.abs(st.returnVehicle.bankRad-Math.PI/12)<1e-12);
 st.returnVehicle.phase='main';assert.equal(P.commandReturnBank(st,0),false);
});
test('lift does not add air-relative kinetic energy',()=>{
 const b=P.bodies.earth,point={id:'earth',p:[0,0,0],v:[0,0,0],mu:0,radius:b[0]},p=[b[0]+50000,0,0],v=[0,6500,0],st=P.beginEarthReturn(P.start(p,v));
 P.controlled(st,.05,[point]);assert.ok(P.norm(st.v)<P.norm(v));assert.ok(st.v[0]>0);assert.ok(st.load>0);
});

test('physical Earth parachute inflation poses the authored V60 clip monotonically',()=>{
 const w={};new Function('window',readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'))(w);
 const M=w.LunxModel,key='V26_Parachute_compartment_and_deployment';
 for(const [phase,phaseTime,want] of [['capsule',100,0],['drogue',0,0],['drogue',2.5,.25],['drogue',5,.5],['main',0,.5],['main',6,.75],['main',12,1]]){
  const state={elapsed:500,returnVehicle:{type:'dragon-earth',phase,phaseTime,bankRad:0}};
  assert.equal(M.clipFractions({physicalState:state})[key],want);
 }
 assert.equal(M.physicalReturnSnapshot({}),null);
 assert.equal(M.clipFractions({returnSnap:{drogueFraction:.5,mainFraction:0}})[key],.25);
});

function landTrial(id,alt,limit=P.G0){
 const b=P.bodies[id],r=b[0]+alt,point={id,p:[0,0,0],v:[0,0,0],omega:[0,0,id==='moon'?2.66e-6:7.09e-5],mu:b[1],radius:b[0]};
 const st=P.start([r,0,0],[0,Math.sqrt(b[1]/r),0]);assert.equal(P.beginPoweredLanding(st,id),true);
 let n=0,prior=st.lander.fuelKg;
 while(P.norm(st.p)>b[0]&&n++<100000){
  const f=P.landingFrame(st,point),air=P.atmosphericFlow(st.p,st.v,[point]),dt=f.height<1000||air?.rho>1e-8?.05:.25;
  P.poweredLandingStep(st,dt,[point],limit);
  assert.ok(st.lander.fuelKg>=0&&st.lander.fuelKg<=prior);prior=st.lander.fuelKg;
  assert.ok(st.lander.thrustN<=P.landerProfiles[id].thrustN+1e-6);assert.ok(st.p.every(Number.isFinite)&&st.v.every(Number.isFinite));
 }
 return {st,f:P.landingFrame(st,point)};
}
test('generic lander reaches low speed contact on Moon and Mars from 100 km orbit',()=>{
 for(const id of ['moon','mars']){
  const {st,f}=landTrial(id,100000);assert.ok(f.height<=0);assert.ok(Math.abs(f.vertical)<2&&f.horizontalSpeed<1);assert.ok(st.lander.fuelKg>0);assert.equal(st.lander.phase,'terminal');assert.equal(st.returnVehicle,undefined);
 }
});
test('high Mars orbit uses finite deorbit and atmospheric coast to conserve fuel',()=>{
 const {st,f}=landTrial('mars',400000);assert.ok(st.lander.fuelKg>3000);assert.equal(st.lander.phase,'terminal');assert.ok(f.height<=0&&Math.abs(f.vertical)<2&&f.horizontalSpeed<1);
});
test('zero thrust preserves propellant and no Dragon parachute is created',()=>{
 const b=P.bodies.moon,point={id:'moon',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0]},r=b[0]+100000,st=P.start([r,0,0],[0,Math.sqrt(b[1]/r),0]);
 assert.equal(P.beginPoweredLanding(st,'earth'),false);assert.equal(P.beginPoweredLanding(st,'moon'),true);const fuel=st.lander.fuelKg;
 for(let i=0;i<400;i++)P.poweredLandingStep(st,.25,[point],0);
 assert.equal(st.lander.fuelKg,fuel);assert.equal(st.lander.thrustN,0);assert.ok(Math.abs(P.norm(st.p)-r)<1);assert.equal(st.returnVehicle,undefined);
});

test('curved patch agrees with ellipsoid plus DEM and preserves dateline UV registration',()=>{
 const V=globalThis.UniverseDescentVisual,R=globalThis.UniverseRealism,dem={width:361,height:181,heights:Array(361*181).fill(250)};
 const patch=V.patchData('moon',dem,12,179.99,6000,17),center=V.surface('moon',dem,12,179.99),b=R.BODIES.moon,u=V.dir(12,179.99),eq=(b.equatorialRadiusKm||b.radiusKm)*1000,pol=(b.polarRadiusKm||b.radiusKm)*1000;
 const radius=1/Math.sqrt((u[0]**2+u[2]**2)/eq**2+u[1]**2/pol**2);
 assert.equal(patch.positions.length,17*17*3);assert.equal(patch.indices.length,16*16*6);
 assert.ok(P.norm(P.sub(patch.center,center))<1e-6);
 assert.ok(P.norm(patch.positions.slice((8*17+8)*3,(8*17+8)*3+3))<1e-6);
 assert.ok(Math.abs(P.norm(center)-radius-250)<.01);
 assert.ok(patch.positions.every(Number.isFinite)&&patch.uv.every(Number.isFinite));
 assert.ok(Math.max(...patch.uv.filter((_,i)=>i%2===0))-Math.min(...patch.uv.filter((_,i)=>i%2===0))<.01);
 assert.ok(V.geo(V.dir(12,179.99)).lon>179.9);
 assert.equal(R.landingHazards(dem,0,0,'moon').obstacles,'unknown');
 assert.equal(R.landingHazards(dem,0,0,'moon').footprintResolved,false);
});
test('terminal guidance approaches a local target without teleporting',()=>{
 for(const id of ['moon','mars']){
  const b=P.bodies[id],a=1000/b[0],point={id,p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0],targetDirection:[Math.cos(a),Math.sin(a),0]};
  const st=P.start([b[0]+1000,0,0],[0,0,0]);P.beginPoweredLanding(st,id);st.lander.phase='descent';
  for(let i=0;P.norm(st.p)>b[0]&&i<10000;i++)P.poweredLandingStep(st,.05,[point]);
  const f=P.landingFrame(st,point);assert.ok(f.height<=0&&P.norm(f.relative)<2);assert.ok(P.landingTarget(f,point.targetDirection).distanceM<2);assert.ok(st.lander.fuelKg>0);
 }
});
test('thermal damage persists after cooling and failure disables parachutes',()=>{
 const b=P.bodies.earth,s=P.beginEarthReturn(P.start([b[0]+65000,0,0],[0,7600,0]),.2),r=s.returnVehicle;
 for(let i=0;i<1000&&!r.failure;i++)P.returnThermal(r,1e6,7600,2,.1,i*.1);
 assert.equal(r.failure,'thermal-breakup');assert.equal(r.shieldRemaining,0);assert.equal(r.phase,'breakup');const stain=r.stain;
 P.returnThermal(r,0,0,0,20,200);assert.equal(r.stain,stain);assert.equal(r.shieldRemaining,0);
 s.p=[b[0]+1000,0,0];s.v=[-50,0,0];P.controlled(s,.05,[{id:'earth',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0]}]);assert.equal(r.phase,'breakup');
});

test('registered local surveys blend to global terrain without a boundary step',()=>{
 const R=globalThis.UniverseRealism,V=globalThis.UniverseDescentVisual,b=R.BODIES.moon,r=b.radiusKm*1000,span=120000;
 const d={width:361,height:181,heights:Array(361*181).fill(100),localSurvey:{n:3,span,latitude:0,longitude:179.8,radiusM:r,heights:Array(9).fill(200),nativeSpacingM:60000,source:'synthetic survey'}};
 const lonAt=x=>179.8+x/r*180/Math.PI;
 assert.ok(Math.abs(R.sampleGlobalDem(d,0,179.8)-200)<1e-7);
 assert.ok(Math.abs(R.sampleGlobalDem(d,0,lonAt(span*.5+10))-100)<1e-7);
 assert.ok(Math.abs(R.sampleGlobalDem(d,0,lonAt(span*.5-10))-100)<.01);
 assert.ok(R.sampleGlobalDem(d,0,lonAt(span*.5*.925))>100&&R.sampleGlobalDem(d,0,lonAt(span*.5*.925))<200);
 const p=V.surface('moon',d,0,179.8),q=V.surface('moon',{...d,localSurvey:null},0,179.8);
 assert.ok(Math.abs(P.norm(P.sub(p,q))-100)<1e-6);
 assert.equal(R.landingHazards(d,0,179.8,'moon').obstacles,'unknown');
});

test('high lunar orbit retains useful propellant reserve after coast-first braking',()=>{
 const {st,f}=landTrial('moon',523000);assert.ok(st.lander.fuelKg>3000);assert.ok(f.height<=0&&Math.abs(f.vertical)<2&&f.horizontalSpeed<1);
});

test('target windows coast continuously and land near the rotating site in two-body model',()=>{
 for(const [id,altitude] of [['moon',100000],['mars',400000]]){
  const b=P.bodies[id],r=[b[0]+altitude,0,0],v=[0,0,-Math.sqrt(b[1]/r[0])],omega=[0,id==='moon'?2.66e-6:7.09e-5,0],target=[0,0,1];
  const plan=P.planLandingWindow(id,r,v,omega,target);assert.equal(plan.status,'candidate window');assert.ok(plan.estimatedMissM<12000);
  const st=P.start(r,v),point={id,p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0],omega};P.beginPoweredLanding(st,id);st.lander.phase='await-window';st.lander.departureWaitS=plan.waitS;const fuel=st.lander.fuelKg;
  let n=0;while(P.norm(st.p)>b[0]&&n++<200000){
   const f=P.landingFrame(st,point),waiting=st.lander.phase==='await-window'&&st.elapsed<plan.waitS;
   point.targetDirection=P.rotateAxis(target,omega,P.norm(omega)*st.elapsed);
   const dt=waiting?Math.min(2,plan.waitS-st.elapsed):f.height<1000?.05:.25;
   P.poweredLandingStep(st,dt,[point]);if(waiting){assert.equal(st.lander.fuelKg,fuel);assert.equal(st.lander.thrustN,0);}
  }
  point.targetDirection=P.rotateAxis(target,omega,P.norm(omega)*st.elapsed);const f=P.landingFrame(st,point);
  assert.ok(f.height<=0&&P.norm(f.relative)<2);assert.ok(P.landingTarget(f,point.targetDirection).distanceM<5);assert.ok(st.lander.fuelKg>1000);
 }
});
test('reject unreachable orbital plane and a decaying Mars parking window',()=>{
 for(const [id,alt,target] of [['moon',100000,[0,1,0]],['mars',100000,[0,0,1]]]){
  const b=P.bodies[id],r=[b[0]+alt,0,0],v=[0,0,-Math.sqrt(b[1]/r[0])],omega=[0,id==='moon'?2.66e-6:7.09e-5,0];
  assert.equal(P.planLandingWindow(id,r,v,omega,target).status,'outside terminal reach');
 }
 const b=P.bodies.mars,st=P.start([b[0]+39000,0,0],[0,0,100]),point={id:'mars',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0]};
 P.beginPoweredLanding(st,'mars');st.lander.phase='await-window';st.lander.departureWaitS=100;P.poweredLandingStep(st,.05,[point]);assert.ok(st.lander.windowAborted);assert.equal(st.lander.phase,'braking');
});

test('finite plane correction consumes propellant then permits physical landing',()=>{
 for(const id of ['moon','mars']){
  const b=P.bodies[id],R=b[0]+400000,point={id,p:[0,0,0],v:[0,0,0],omega:[0,id==='moon'?2.66e-6:7.09e-5,0],mu:b[1],radius:b[0]},st=P.start([R,0,0],[0,0,-Math.sqrt(b[1]/R)]);
  P.beginPoweredLanding(st,id);const fuel=st.lander.fuelKg,normal=[0,Math.cos(Math.PI/36),Math.sin(Math.PI/36)];
  assert.equal(P.beginPlaneChange(st,point,[0,0,1]),false);assert.equal(P.beginPlaneChange(st,point,normal),true);
  let n=0;while(st.lander.phase==='plane-change'&&n++<4800){P.poweredLandingStep(st,.25,[point]);assert.ok(st.lander.thrustN<=P.landerProfiles[id].thrustN+1e-6);}
  assert.equal(st.lander.phase,'deorbit');assert.ok(st.lander.planeErrorRad<.0005);assert.ok(st.lander.planeFuelKg>0&&st.lander.fuelKg<fuel);assert.ok(st.elapsed>1);
  while(P.norm(st.p)>b[0]&&n++<150000){const f=P.landingFrame(st,point);P.poweredLandingStep(st,f.height<1000?.05:.25,[point]);}
  const f=P.landingFrame(st,point);assert.ok(f.height<=0&&P.norm(f.relative)<2&&st.lander.fuelKg>2500);
 }
});

test('Dragon X legs deploy only during low-altitude descending flight and latch',()=>{
 const b=P.bodies.moon,point={id:'moon',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0]},st=P.start([b[0]+1800,0,0],[-2,0,0]);
 P.beginPoweredLanding(st,'moon','dragon-x');Object.assign(st.lander,{phase:'descent',legFraction:0});
 P.poweredLandingStep(st,.05,[point]);assert.equal(st.lander.legFraction,0);
 st.p=[b[0]+1400,0,0];st.v=[-2,0,0];P.poweredLandingStep(st,.05,[point]);assert.ok(st.lander.legsCommanded);assert.ok(Math.abs(st.lander.legFraction-.05/8)<1e-12);
 for(let i=0;i<160;i++)P.poweredLandingStep(st,.05,[point]);assert.equal(st.lander.legFraction,1);
 const generic=P.start([b[0]+1000,0,0],[-2,0,0]);P.beginPoweredLanding(generic,'moon');generic.lander.phase='descent';P.poweredLandingStep(generic,.05,[point]);assert.equal(generic.lander.legsCommanded,undefined);
});

test('Dragon X independent foot strokes follow measured datum and flag excess travel',()=>{
 const R=globalThis.UniverseRealism,V=globalThis.UniverseDescentVisual,b=R.BODIES.moon,r=b.radiusKm*1000;
 const d={width:361,height:181,heights:Array(361*181).fill(100),localSurvey:{n:3,span:20,latitude:0,longitude:0,radiusM:r,heights:[99,100,101,99,100,101,99,100,101],nativeSpacingM:10,source:'synthetic sloped survey'}};
 const c=V.surface('moon',d,0,0),feet=[[0,3,3],[0,3,-3],[0,-3,3],[0,-3,-3]],f=V.footTerrain('moon',d,c,feet);
 assert.ok(f&&f.strokesM.length===4);assert.ok(!f.withinStroke);assert.ok(f.strokesM.every(x=>Math.abs(x)<=.22));assert.ok(f.strokesM.some(x=>x>0)&&f.strokesM.some(x=>x<0));
 const flat=V.footTerrain('moon',{...d,localSurvey:null},c,feet);assert.ok(flat.withinStroke&&flat.strokesM.every(x=>Math.abs(x)<.001));
});

test('Dragon X protects engine openings and retracts legs during thermal lock',()=>{
 const l={vehicle:'dragon-x',legFraction:1,legsCommanded:true,tps:P.dragonXThermalState()};
 P.dragonXInterlock(l,null,1,true);assert.equal(l.tps.portFraction,.5);assert.equal(l.tps.engineInhibited,true);
 P.dragonXInterlock(l,null,1,true);assert.equal(l.tps.portFraction,1);assert.equal(l.tps.engineInhibited,false);
 P.dragonXInterlock(l,{heat:1e6,q:30000},.5,true);assert.equal(l.tps.entryLock,true);assert.equal(l.tps.engineInhibited,true);assert.ok(l.legFraction<1);
 P.dragonXInterlock(l,{heat:1e6,q:30000},2,true);assert.equal(l.tps.portFraction,0);
 P.dragonXInterlock(l,null,2,true);assert.equal(l.tps.entryLock,false);assert.equal(l.tps.portFraction,1);
});
test('Dragon X coordinated braking retains the actual kit mass and landing reserve',()=>{
 for(const [id,alt] of [['moon',100000],['mars',100000],['mars',400000]]){
  const b=P.bodies[id],R=b[0]+alt,omega=[0,id==='moon'?2.66e-6:7.09e-5,0],st=P.start([R,0,0],[0,0,-Math.sqrt(b[1]/R)]);
  P.beginPoweredLanding(st,id,'dragon-x');assert.equal(st.lander.dryKg,11700);assert.equal(st.lander.massKg,11700+st.lander.fuelKg);
  const preview=P.previewDragonXLanding(id,st.p,st.v,omega);
  assert.equal(preview.ok,true,JSON.stringify(preview));assert.equal(preview.lowSpeed,true);
  assert.ok(preview.fuelKg>1000);assert.ok(preview.contactSpeedMps<2);
 }
 const b=P.bodies.mars,R=b[0]+100000,retro=P.previewDragonXLanding('mars',[R,0,0],[0,0,Math.sqrt(b[1]/R)],[0,7.09e-5,0]);
 assert.equal(retro.ok,false,'Unviable retrograde approach must not be approved');
});
test('Dragon X hot entry inhibits actual thrust and preserves independent thermal damage',()=>{
 const b=P.bodies.mars,point={id:'mars',p:[0,0,0],v:[0,0,0],omega:[0,0,0],mu:b[1],radius:b[0]},st=P.start([b[0]+18000,0,0],[-200,0,3100]);
 P.beginPoweredLanding(st,'mars','dragon-x');Object.assign(st.lander,{phase:'braking',legFraction:0,tps:P.dragonXThermalState(.05)});
 const fuel=st.lander.fuelKg;for(let i=0;i<100;i++)P.poweredLandingStep(st,.05,[point]);assert.equal(st.lander.tps.entryLock,true);assert.equal(st.lander.thrustN,0);assert.equal(st.lander.fuelKg,fuel);assert.ok(st.lander.tps.damage>0);
 const t=st.lander.tps;for(let i=0;i<1000&&!t.failure;i++)P.returnThermal(t,1e6,7600,2,.1,i*.1);assert.equal(t.failure,'thermal-breakup');assert.equal(t.shieldRemaining,0);assert.equal(st.returnVehicle,undefined);
});

test('manual Dragon X actuator commands drive real leg position and engine thrust',()=>{
 const b=P.bodies.moon,point={id:'moon',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0]},st=P.start([b[0]+2000,0,0],[-2,0,0]);
 P.beginPoweredLanding(st,'moon','dragon-x');st.lander.phase='descent';assert.equal(P.commandDragonX(st,'legs-deploy'),true);assert.equal(st.lander.legFraction,0);
 for(let i=0;i<160;i++)P.poweredLandingStep(st,.05,[point]);assert.equal(st.lander.legFraction,1);
 P.commandDragonX(st,'legs-retract');P.commandDragonX(st,'engines-disarm');const fuel=st.lander.fuelKg;
 for(let i=0;i<160;i++)P.poweredLandingStep(st,.05,[point]);assert.equal(st.lander.legFraction,0);assert.equal(st.lander.thrustN,0);assert.equal(st.lander.fuelKg,fuel);
 P.commandDragonX(st,'ports-close');for(let i=0;i<40;i++)P.poweredLandingStep(st,.05,[point]);assert.ok(st.lander.tps.portFraction<1e-8);
});
test('kit jettison preserves position, momentum and original shield; parachute commands queue in vacuum',()=>{
 const b=P.bodies.earth,st=P.beginDragonXReturn(P.start([b[0]+400000,0,0],[0,7600,0]),500);
 assert.equal(st.returnVehicle.massKg,12200);assert.equal(P.commandDragonReturn(st,'drogue'),true);assert.equal(st.returnVehicle.drogueRequested,true); /* deep-local-41 queued in orbit, deploys in envelope */
 const p=st.p.slice(),v=st.v.slice();st.returnVehicle.kitThermal.damage=.1;
 assert.equal(P.commandDragonReturn(st,'jettison-kit'),true);assert.equal(st.returnVehicle.massKg,9500);assert.equal(st.returnVehicle.separatedKit.massKg,2700);assert.equal(st.returnVehicle.shieldRemaining,1);
 assert.deepEqual(st.p,p);
 const debris=st.returnVehicle.separatedKit,capsuleMass=st.returnVehicle.massKg,total=capsuleMass+debris.massKg;
 const momentum=st.v.map((x,i)=>x*capsuleMass+debris.velocityMps[i]*debris.massKg);
 for(let i=0;i<3;i++)assert.ok(Math.abs(momentum[i]-v[i]*total)<1e-6,'Separation conserves momentum');
 assert.ok(Math.abs(Math.hypot(...st.v.map((x,i)=>x-debris.velocityMps[i]))-.5)<1e-8,'Authored relative separation impulse');
 assert.equal(P.commandDragonReturn(st,'jettison-kit'),false);
 const r=st.returnVehicle;P.commandDragonReturn(st,'chutes-manual');
 st.air={id:'earth',h:5000,speed:150,q:1000,relative:[-150,0,0],up:[1,0,0]};
 P.returnAerodynamics(st,st.air,1);assert.equal(r.phase,'drogue'); /* deep-local-42 manual does not clear queued Deploy */
 st.air={...st.air,h:1800,speed:70,q:500,relative:[-70,0,0]};assert.equal(P.commandDragonReturn(st,'main'),true);P.returnAerodynamics(st,st.air,1);assert.equal(r.phase,'drogue','deep-local-121 mains held for drogue reef dwell');P.returnAerodynamics(st,st.air,5);P.returnAerodynamics(st,st.air,1);assert.equal(r.phase,'main');
});
test('attached Dragon X completes numerical Earth recovery with mass-dependent drag',()=>{
 const b=P.bodies.earth,R=b[0]+400000,point={id:'earth',p:[0,0,0],v:[0,0,0],mu:b[1],radius:b[0],omega:[0,0,0]},st=P.beginDragonXReturn(P.start([R,0,0],[0,Math.sqrt(b[1]/R),0]),0);
 let rem=P.retrogradeDeltaV(b[1],R,b[0]-10000),n=0;
 while(P.norm(st.p)>b[0]&&n++<100000&&!st.returnVehicle.failure){const air=P.atmosphericFlow(st.p,st.v,[point]),dt=air?.rho>1e-8?.05:.5,thrust=Math.min(P.G0,rem/dt);P.controlled(st,dt,[point],P.mul(P.unit(st.v),-thrust));rem-=thrust*dt;}
 assert.equal(st.returnVehicle.phase,'main');assert.equal(st.returnVehicle.massKg,11700);assert.ok(P.norm(st.p)<=b[0]);
 /* Terminal speed under the same four mains is analytic:
  * v_t=sqrt(2*m*g/(rho0*CdA)). M12 resized mainCdA
  * 2300->3400 m2 for NASA's ~6.7 m/s splashdown at the
  * 9,500 kg capsule mass, so the attached 11,700 kg stack
  * must touch down at sqrt(2*11700*9.80665/(1.225*3400))
  * =7.43 m/s — faster than capsule-only (mass-dependent
  * drag), not the pre-M12 >8.2 m/s floor the smaller
  * canopies produced. Tight band around the derived
  * value, not a loosened one. */
 const vTerm=Math.sqrt(2*11700*P.G0/(1.225*P.dragonVehicle.mainCdA));
 assert.ok(Math.abs(P.norm(st.v)-vTerm)<0.25,`touchdown ${P.norm(st.v).toFixed(2)} vs terminal ${vTerm.toFixed(2)} m/s`);
 assert.ok(P.norm(st.v)>P.dragonVehicle.splashSpeedMps,'attached kit descends faster than capsule alone');
 assert.equal(st.returnVehicle.cdA,P.dragonVehicle.mainCdA);
 assert.ok(st.returnVehicle.shieldRemaining>0);
});

test('flight reference is nearest body, not destination (owner 2026-12-15)',()=>{
 // Ship 201.6 km above Earth, Moon 386.9k km away: altitude/speed/
 // gravity/up must read Earth, distance-to-Moon stays separate.
 const er=O.body('earth').meanRadiusM,ship=[er+201600,0,0];
 const vCirc=Math.sqrt(O.body('earth').mu/(er+201600));
 const ref=O.flightReference(ship,[0,vCirc,0],[
  {id:'earth',center:[0,0,0],velocity:[0,0,0]},
  {id:'moon',center:[386900000+O.body('moon').meanRadiusM,0,0],velocity:[0,1022,0]}]);
 assert.equal(ref.id,'earth');
 assert.ok(Math.abs(ref.altitudeM-201600)<1);
 assert.ok(Math.abs(ref.speedRelativeMps-vCirc)<1e-6);
 assert.ok(Math.abs(ref.circularSpeedMps-vCirc)<1e-6);
 assert.ok(ref.gravityMps2>9&&ref.gravityMps2<9.5);
 assert.deepEqual(ref.up,[1,0,0]);
 // Near the Moon the reference flips to the Moon.
 const mr=O.body('moon').meanRadiusM;
 const ref2=O.flightReference([mr+100000,0,0],[0,1600,0],[
  {id:'earth',center:[384400000,0,0],velocity:[0,0,0]},
  {id:'moon',center:[0,0,0],velocity:[0,0,0]}]);
 assert.equal(ref2.id,'moon');assert.ok(Math.abs(ref2.altitudeM-100000)<1);
 // Wiring: HUD never prints destination distance as altitude again.
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.ok(!app.includes("' · altitude ref '"));
 assert.match(app,/altitude above '\+refName/);
 assert.match(app,/speed rel '\+refName/);
 assert.match(app,/distance to '\+R\.BODIES\[f\.to\]\.name/);
});

test('batch90 manual entry bank latched until Lift up',()=>{
 const st=P.beginEarthReturn(P.start([P.bodies.earth[0]+70000,0,0],[0,7000,0]));
 assert.equal(P.commandReturnBank(st,-90),true);
 assert.equal(st.returnVehicle.bankManual,true);
 assert.ok(Math.abs(st.returnVehicle.bankCommandRad+Math.PI/2)<1e-12);
 assert.equal(P.commandReturnBank(st,null),true);
 assert.equal(st.returnVehicle.bankManual,false);
});
