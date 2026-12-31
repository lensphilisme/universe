import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Falcon from '../universe-falcon.js';
import A from '../lib/astronomy.browser.min.js';
import '../universe-physics.js';
import '../universe-draco.js';
import '../universe-mars.js';
const P=globalThis.UniversePhysics,M=globalThis.UniverseMars;
const {norm,sub,mul,add,dot}=P,DAY=86400;
const w={};
new Function('window','fetch',fs.readFileSync(new URL('../universe-ephemeris.js',import.meta.url),'utf8'))(w,async file=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../'+file.split('?')[0],import.meta.url)))}));
await w.UniverseEphemeris.start();
const eps=23.439281*Math.PI/180,ce=Math.cos(eps),se=Math.sin(eps);
const scene=([x,y,z])=>[x,z*ce-y*se,-y*ce-z*se];
const omega=scene([0,0,7.292115e-5]);
function ephemeris(epoch){
 function fallback(id,ms){
  const t=new Date(ms),v=id==='moon'?A.GeoVector('Moon',t,false):A.HelioVector(id[0].toUpperCase()+id.slice(1),t);
  return mul(scene([v.x,v.y,v.z]),149597870700);
 }
 return function at(id,t){
  const ms=epoch+t*1000;
  if(id==='sun')return {p:[0,0,0],v:[0,0,0]};
  if(id==='phobos'||id==='deimos'){
   const c=at('mars',t),b=w.UniverseEphemeris.getState(id,ms);
   if(b)return {p:add(c.p,mul(b.p,1000)),v:add(c.v,mul(b.v,1000))};
   const r=id==='phobos'?9376000:23460000,omega=Math.sqrt(P.bodies.mars[1]/r**3),a=omega*(ms-946728000000)/1000;
   return {p:add(c.p,[r*Math.cos(a),0,r*Math.sin(a)]),v:add(c.v,[-r*omega*Math.sin(a),0,r*omega*Math.cos(a)])};
  }
  const b=w.UniverseEphemeris.getState('spice-'+id,ms);
  const x=b?{p:mul(b.p,1000),v:mul(b.v,1000)}:{p:fallback(id,ms),v:sub(fallback(id,ms+500),fallback(id,ms-500))};
  if(id==='moon'){const e=at('earth',t);x.p=add(e.p,x.p);x.v=add(e.v,x.v);}
  return x;
 };
}
const snap=Falcon.runMission({vehicle:'falcon-heavy',dragonMassKg:14732,stage1ReserveKg:18000}).finalState;
function launch(epoch,at){
 assert.ok(snap.orbit.periapsisAltitude>150000);
 const lon=(A.SiderealTime(new Date(epoch))*15-80.6043)*Math.PI/180;
 const map=([x,y,z])=>scene([x*Math.cos(lon)-y*Math.sin(lon),x*Math.sin(lon)+y*Math.cos(lon),z]);
 const earth=at('earth',snap.t),s=P.start(add(earth.p,map(snap.position)),add(earth.v,map(snap.velocity)));
 s.elapsed=snap.t;s.epochMs=epoch;
 s.propulsion={dryKg:10487,fuelKg:4245,onboardKg:2562,kitKg:1683,ispS:300,thrustN:1600,usedDeltaVMps:0,heatShield:'lunar',spacecraft:'crew-dragon',destinationId:'mars'};
 return s;
}
function reenter(s,at){
 const ids=['earth','sun','moon','mars','mercury','venus','jupiter','saturn','uranus','neptune'];
 const base=s.elapsed,others=ids.map(id=>({id,...at(id,base),radius:P.bodies[id][0],mu:P.bodies[id][1]}));
 for(let i=0;i<12000;i++){
  const e=at('earth',s.elapsed),rel=sub(s.p,e.p),h=norm(rel)-6371000;
  const rv=s.returnVehicle;
  if(h<0||rv.failure||h>200000){
   const speed=rv.contactSpeedMps;
   console.log('entry',rv.phase,rv.failure,h,speed,rv.peakG,rv.shieldRemaining,rv.entryGammaDeg302);
   assert.ok(rv.surfaceContact&&speed>0&&h<=0&&!rv.failure&&rv.shieldRemaining>0&&speed<12&&rv.phase==='main');
   return;
  }
  const points=others.map(b=>({...b,p:add(b.p,mul(b.v,s.elapsed-base))}));
  Object.assign(points[0],e,{omega,pole:P.unit(omega)});
  P.step(s,.5,e,points,P.G0,30000);
 }
 assert.fail('entry timed out');
}
for(const date of ['2026-11-10','2028-12-10','2026-12-30']){
 test('Heavy, orbital stage, MOI, TEI and direct entry '+date,()=>{
 const epoch=Date.parse(date),at=ephemeris(epoch);
 let reference;const planned=M.plan(launch(epoch,at),at);
 for(const rate of [10000,86400,2592000]){
  const s=launch(epoch,at),m=structuredClone(planned);
  console.log(date,rate,m.total,m.end/DAY,m.remaining,JSON.stringify(m.cruises));
  assert.deepEqual(m.burns.map(x=>x.event),['TMI','escape trim','approach trim','MOI','TEI','escape trim','approach trim']);
  assert.ok(Math.abs(m.total-m.ve*Math.log((m.dry+M.STAGE.fuelKg)/(m.dry+m.remaining)))<1e-6);
  assert.ok(m.legs.filter(x=>x.body==='sun'&&!x.burn).every(x=>x.missM<1&&x.cruise.gravityIds.length===12&&x.cruise.errorEstimateM<=250));
  assert.ok(m.burns.every(b=>b.duration>0&&b.peakThrustN<=M.STAGE.thrustN&&b.peakAccelMps2<=M.STAGE.accelLimitMps2&&b.residualM<.035&&b.residualMps<.00015));
  let previousFuel=m.stage.fuelKg;
  let captured=false,observedBurn=false;
  while(m.active){
   const old=s.elapsed,l=m.legs[m.index<0?0:s.elapsed>=m.legs[m.index].end?m.index+1:m.index];
   const budget=rate===10000&&l.burn&&s.elapsed===l.t?Math.min(rate/10,(l.end-l.t)/2):rate/10;
   M.advance(s,m,budget,at);
   if(m.stage.burning){
    observedBurn=true;
    assert.ok(m.stage.actualThrustN>0&&m.stage.actualThrustN<=M.STAGE.thrustN&&s.load<=M.STAGE.accelLimitMps2/P.G0+1e-6);
    assert.ok(m.stage.massFlowKgS>0&&s.propulsion.actualThrustN===0);
   }
   assert.ok(s.elapsed>old);
   assert.ok(m.stage.fuelKg<=previousFuel+1e-6);previousFuel=m.stage.fuelKg;
   if(!captured&&s.propulsion.guidancePhase==='mars-orbit'){
    const mars=at('mars',s.elapsed);
    assert.ok(Math.abs(norm(sub(s.p,mars.p))-3789500)<1);
    assert.ok(norm(sub(s.v,mars.v))**2/2-P.bodies.mars[1]/3789500<0);
    captured=true;
   }
  }
  if(rate===10000)assert.ok(observedBurn);
  assert.ok(captured&&m.separated&&m.remaining>=M.STAGE.reserveKg);
  assert.equal(s.propulsion.fuelKg,4245);
  if(reference)assert.deepEqual([s.elapsed,s.p,s.v,m.remaining],reference);
  else reference=[s.elapsed,s.p,s.v,m.remaining];
  reenter(s,at);
 }
 });
}
test('reject inadequate stage without modifying the spacecraft',()=>{
 const epoch=Date.parse('2026-12-30'),at=ephemeris(epoch),s=launch(epoch,at),original=structuredClone(s);
 assert.throws(()=>M.plan(s,at,{...M.STAGE,fuelKg:5000}),/Insufficient/);
 assert.deepEqual(s,original);
 s.v=at('earth',s.elapsed).v;
 assert.throws(()=>M.plan(s,at),/parking orbit/);
});
test('seasonal Mars atmosphere, local winds and dust',()=>{
 const t=Date.parse('2026-12-30'),u=[1,0,0],light=[.9,.4,0],pole=[0,1,0];
 const ground=P.marsWeather(t,0,u,light,pole);
 assert.ok(ground.densityKgM3>.006&&ground.densityKgM3<.03);
 assert.ok(P.marsWeather(t,30000,u,light,pole).densityKgM3<ground.densityKgM3*.15);
 assert.notEqual(ground.temperatureK,P.marsWeather(t,0,u,[.9,-.4,0],pole).temperatureK);
 assert.equal(dot(ground.wind,u),0);
 const storms=Array.from({length:200},(_,i)=>P.marsWeather(t+i*88775244,0,u,light,pole).storm);
 assert.ok(Math.max(...storms)>.5&&Math.min(...storms)===0);
 assert.ok(Math.abs(ground.pressurePa-P.marsWeather(t+1000,0,u,light,pole).pressurePa)<.05);
 const b={id:'mars',p:mul(light,-1e11),v:[0,0,0],radius:P.bodies.mars[0],omega:mul(pole,.000071),epochMs:t};
 const flow=P.atmosphericFlow(add(b.p,mul(u,b.radius)),[0,0,300],[b],350);
 assert.ok(Math.abs(flow.weather.densityKgM3-ground.densityKgM3)<1e-12&&norm(sub(flow.weather.wind,ground.wind))<1e-10);
});
test('all planets and both Mars moons exert attractive gravity',()=>{
 for(const id of ['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune','phobos','deimos']){
  const [radius,mu]=P.bodies[id],dist=radius*10;
  assert.ok(mu>0&&radius>0);
  const a=P.field([dist,0,0],[{id,radius,mu,p:[0,0,0]}]);
  assert.ok(Math.abs(-a[0]*dist*dist/mu-1)<.002,id);
 }
});
test('Mars return deploys above highlands without bypassing pressure or reefing',()=>{
 const s=P.start([0,0,0],[0,0,0]);P.beginEarthReturn(s,1,'lunar');
 const r=s.returnVehicle;r.fromMars=true;r.terrainElevationM=2400;
 const air={id:'earth',h:7600,speed:150,q:15000,relative:[-150,0,0],up:[1,0,0]};
 P.returnAerodynamics(s,air,.1);assert.equal(r.phase,'capsule');
 air.q=6500;P.returnAerodynamics(s,air,.1);assert.equal(r.phase,'drogue');
 air.h=4100;air.speed=66;air.q=1500;air.relative[0]=-66;
 P.returnAerodynamics(s,air,.1);assert.equal(r.phase,'drogue');
 for(let i=0;i<60;i++)P.returnAerodynamics(s,air,.1);
 assert.equal(r.phase,'main');
});
test('stage hardware and tile lifetime use bounded geometry and one outstanding load',async()=>{
 const T=(await import('../lib/three-r180/build/three.module.js'));
 const stage=M.stageMesh(T);
 assert.ok(stage.geometry.index.count<30000&&stage.geometry.boundingSphere.radius>20);
 assert.ok(stage.geometry.attributes.normal.array.every(Number.isFinite));
 const parent=new T.Mesh(new T.SphereGeometry(1,360,180),new T.MeshStandardMaterial());
 let loads=0,freed=0;
 const tiles=M.createTiles(T,async()=>{loads++;return new T.Texture()},t=>{t.dispose();freed++});
 const u=new T.Vector3(1,0,0),settle=()=>new Promise(resolve=>setImmediate(resolve));
 for(let i=0;i<10;i++)tiles.update(parent,u,2);
 assert.equal(loads,1);await settle();tiles.update(parent,u,2);await settle();
 assert.equal(parent.children.length,2);
 tiles.update(parent,new T.Vector3(-1,0,0),2);
 tiles.clear();await settle();
 assert.equal(freed,loads);assert.equal(parent.children.length,0);
});

test('cancelled asynchronous plan leaves flight state untouched',async()=>{const at=ephemeris(Date.parse('2026-12-30')),s=launch(Date.parse('2026-12-30'),at),original=structuredClone(s);await assert.rejects(M.planAsync(s,at,undefined,()=>false),/superseded/);assert.deepEqual(s,original);});

test('stage plume consumes only live burn state and preserves geometry and framing',async()=>{
 const T=await import('../lib/three-r180/build/three.module.js');
 const stage=M.stageMesh(T),jet=stage.children[0],g=jet.geometry,p=g.attributes.position;
 const low=M.stageEmission({burning:true,actualThrustN:1e6}),high=M.stageEmission({burning:true,actualThrustN:5e6});
 assert.ok(low.visible&&high.lengthM>low.lengthM&&high.opacity>low.opacity);
 assert.equal(M.stageEmission({burning:false,actualThrustN:5e6}).visible,false);
 assert.equal(M.stageEmission({burning:true,actualThrustN:Infinity}).visible,false);
 assert.equal(M.stageEmission({burning:true,actualThrustN:6e6}).throttle,1);
 stage.userData.updateStageEmission({burning:true,actualThrustN:1e6});
 assert.equal(jet.visible,true);
 assert.ok(p.array.every(Number.isFinite));
 const a=p.array.slice(0,72),min=Math.min(...Array.from(p.array).filter((_,i)=>i%3===1));
 stage.userData.updateStageEmission({burning:true,actualThrustN:5e6});
 assert.equal(jet.geometry,g);assert.equal(g.attributes.position,p);
 assert.deepEqual(a,p.array.slice(0,72));
 assert.ok(Math.min(...Array.from(p.array).filter((_,i)=>i%3===1))<min);
 stage.userData.updateStageEmission({burning:false,actualThrustN:5e6});
 assert.equal(jet.visible,false);assert.equal(jet.material.opacity,0);
 assert.ok(M.stageFrameDistance(60,.58).distanceM>M.stageFrameDistance(60,1.77).distanceM);
 assert.equal(M.stageFrameDistance(60,.58).centerY,M.stageFrameDistance(60,1.77).centerY);
 let disposals=0;for(const resource of [stage.geometry,stage.material,jet.geometry,jet.material])resource.addEventListener('dispose',()=>disposals++);
 stage.userData.disposeStage();assert.equal(disposals,4);
});

test('full-thrust stage is inside the default portrait and landscape camera frustum',async()=>{
 const T=await import('../lib/three-r180/build/three.module.js');
 const stage=M.stageMesh(T);stage.userData.updateStageEmission({burning:true,actualThrustN:M.STAGE.thrustN});
 const c=new T.PerspectiveCamera(60,1,.15,1000),v=new T.Vector3();
 for(const aspect of [375/640,16/9,1]){
  const fit=M.stageFrameDistance(60,aspect),center=new T.Vector3(0,fit.centerY,0);
  for(const direction of [[1,.35,.12],[0,1,1],[-1,-.25,0],[0,.01,-1]]){
   c.aspect=aspect;c.position.copy(center).addScaledVector(new T.Vector3(...direction).normalize(),fit.distanceM);
   c.lookAt(center);c.updateProjectionMatrix();c.updateMatrixWorld(true);
   for(const mesh of [stage,stage.children[0]]){
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).project(c);
     assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&Math.abs(v.z)<1,'Default camera clips stage geometry');
    }
   }
  }
 }
 stage.userData.disposeStage();
 const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(source,/if\(marsStageVisual\?\.visible\)foreground\.add\(marsStageVisual\)/);
});
