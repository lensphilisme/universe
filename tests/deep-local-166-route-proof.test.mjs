/* deep-local-166 full route proof (headless, narrower than
 * device; never fixed/live/fps). Routes exercised through actual
 * solver wiring as far as headless allows: entry picker ->
 * walkthrough plan -> launch readiness; MAX-Q abort -> SuperDraco
 * escape -> return solver chutes -> splash -> sever-body float/
 * canopy collapse; pad -> SECO -> visible Dragon separation ->
 * parking orbit -> return -> entry -> splash; failed-orbit
 * breakup without Return; reset/relaunch program+residency
 * accounting; Moon Heavy kit + elliptical-capture regression;
 * guided tiny-i numbers = spine; cutaway persists/exits to prior
 * view; no Observation leak; same Earth layer climb -> orbit;
 * sever cap-mesh render wiring (one instanced family, pad-settle
 * precompile, caps only where damage opened a plane).
 * Gaps named in the 166 report: no DOM click-through, no GLB
 * fragment reparenting, no device render/fps verdict. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const state={lcVehicle:'falcon9',lcSpacecraft:'crew-dragon',
 lcFollowCore:'dragon',lcGuidance:'autopilot',lcThrottle:'100',
 lcPitch:'0',lcMissionDestination:'earth',lcDragonFuel:'0',
 lcPayload:'12519',lcTargetAlt:'200',lcTargetInc:'28.6084',
 lcHeatShield:'leo',lcLunarOrbit:'0',lcReserve:'15',
 lcLandDown:'',lcWind:'3'};
const destOptions=['earth','moon','mars','manual','jupiter']
 .map(v=>({value:v,textContent:v+' orbit'}));
globalThis.document={readyState:'loading',addEventListener(){},
 getElementById(id){return{value:state[id]??'',
  options:id==='lcMissionDestination'?destOptions:undefined};}};
globalThis.UniverseSpine=require('../universe-spine.js');
globalThis.UniversePlumes=require('../universe-plumes.js');
const Spine=globalThis.UniverseSpine;
const C=require('../universe-components.js');
globalThis.UniverseComponents=C;
globalThis.UniverseAssetConditioning=
 require('../universe-asset-conditioning.js');
const Sever=require('../universe-sever-debris.js');
const Draco=require('../universe-draco.js');
globalThis.UniverseDraco=Draco;
require('../universe-physics.js');
require('../universe-guidance.js');
const P=globalThis.UniversePhysics;
const Falcon=require('../universe-falcon.js');
const Return=require('../universe-dragon-return.js');
const Vehicles=require('../universe-vehicles.js');
const EV=require('../universe-evidence.js');
const WT=require('../universe-walkthrough.js');
const CA=require('../universe-cutaway.js');
const LC=require('../universe-launch-cam.js');
const Cont=require('../universe-continuous-earth.js');
const app=r('app.js'),shell=r('tools/shell.html'),
 lunx=r('lunx-model.js'),index=r('index.html');
const EARTH_GATE={vehicle:'falcon9',dragonMassKg:12519,
 stage1ReserveKg:15000,targetAltitudeM:200000,
 targetInclinationDeg:28.608,guidance:'autopilot',
 dragonFuelKg:2562};
function flyTo(m,phase,maxSteps=14000){
 let s=m.snapshot();
 for(let i=0;i<maxSteps&&s.phase!==phase;i++)s=m.step(0.1);
 return s;
}
function splashFloat(rs){
 /* Return solver ends at sea-level-contact; float/canopy
  * collapse is the 165 sever-body water solver seeded from the
  * return final state (same capsule, contact speed, mains). */
 const cap=C.createAssembly('capsule','cap-float');
 const trunk=C.createAssembly('trunk','trunk-float');
 const pair=Sever.severPair(cap,trunk,'trunk-capsule',
  {position:[0,2,0],velocity:[0,-Math.max(1,rs.speedRel||7),0]},
  {separationMps:0,hullA:'capsule',hullB:'trunk',
   reason:'splashdown'});
 const field=Sever.createField({});
 Sever.addToField(field,pair.fragments);
 const capsule=pair.fragments[0];
 capsule.areaM2=180;capsule.cd=1.4;
 for(let t=0;t<2400;t++){
  Sever.stepField(field,0.5,{surface:'water'});
  if(capsule.state==='floating'&&capsule.canopyCollapse>0.9)break;
 }
 return {capsule,field};
}

test('166 entry -> walkthrough -> launch readiness',()=>{
 /* Entry picker: two worlds, Simulation is the physics route. */
 assert.match(index,/id="entryPickSimulation"[^>]*href="simulation\.html"/);
 assert.match(index,/id="entryPickObservation"[^>]*href="observation\.html"/);
 assert.match(index,/Real physics/);
 /* Simulation shell carries the walkthrough/launch controls;
  * Observation shell does not (separation, checked again below). */
 for(const id of ['lcMissionDestination','lcDragonFuel','lcPayload',
   'lcReserve','lcIgnite','lcAbortBtn','lcCamEye'])
  assert.ok(r('simulation.html').includes('id="'+id+'"'),id);
 assert.ok(!r('observation.html').includes('id="lcIgnite"'));
 assert.match(app,/lcBind\('lcIgnite','onclick',function\(\)\{startLaunch\(\)/);
 /* Walkthrough plan for the Earth gate judges ready, no warn. */
 const plan=Vehicles.plan(0,12519,'earth','leo','crew-dragon');
 const sum=WT.summaryText({dest:'earth',spacecraft:'crew-dragon',
  vehicle:'falcon9',shield:{id:'leo'},fuel:2562,onboard:2562,
  kit:0,dv:plan.dvMps,req:0,flown:12519,reserveT:15,
  targetAltKm:200});
 assert.equal(sum.warn,false,sum.line);
 /* Solver readiness: prelaunch, on pad, healthy components. */
 const m=Falcon.createMission(EARTH_GATE);
 const s=m.snapshot();
 assert.equal(s.phase,'prelaunch');
 assert.ok(s.altitude<100,'on pad alt '+s.altitude);
 assert.equal(s.components.capsule.failed,false);
 assert.equal(s.components.stage2.failed,false);
 assert.deepEqual(Sever.capsFromSummaries(s.components),[],
  'healthy stack shows no sever caps');
});

test('166 route: MAX-Q abort -> SuperDraco -> chutes -> splash/float',()=>{
 const m=Falcon.createMission(EARTH_GATE);
 let s,peakQ=0;for(let i=0;i<613;i++){s=m.step(0.1);
  peakQ=Math.max(peakQ,s.q);} /* t=61.3, MAX-Q peak */
 assert.equal(s.phase,'ascent-s1');
 assert.ok(peakQ>20000&&s.q>20000,
  'abort at MAX-Q peak q='+Math.round(s.q));
 m.command({abort:true,dragonEscape:true});
 s=m.step(0.1);
 assert.equal(s.phase,'dragon-escape');
 assert.ok(s.escape.thrustN>400000,
  'SuperDraco escape thrust '+Math.round(s.escape.thrustN));
 assert.ok(s.escape.spentKg>0,'escape burns onboard propellant');
 /* Per-port truth: abortStep ports are SuperDraco-only. */
 const burn=Draco.abortStep(6,0.1,2562,
  {prop:{fuelKg:2562},altitudeM:s.altitude});
 assert.equal(burn.ports.filter(p=>p.plume).length,8);
 assert.ok(burn.ports.filter(p=>p.plume).every(p=>p.abort));
 for(let i=0;i<80;i++)s=m.step(0.1);
 assert.equal(s.phase,'dragon-coast','escape ends, clock lives');
 assert.ok(s.spentUpper,'stage2/trunk own falling body');
 assert.ok(s.booster.altitude>0&&s.booster.phase==='aborted');
 const gap=Math.hypot(...s.position.map((v,i)=>v-s.booster.position[i]));
 assert.ok(gap>500,'capsule clear of booster '+Math.round(gap));
 /* Descent through the actual return solver: auto drogue/main. */
 const ret=Return.create({...s,propulsion:{dryKg:12519-2562,
  fuelKg:Math.max(0,2562-(s.escape?.spentKg||0)),onboardKg:2562,
  ispS:235,thrustN:1600,heatShield:'leo'}},{});
 let rs=ret.snapshot();
 for(let i=0;i<20000&&!rs.done;i++)rs=ret.step(0.2);
 const types=rs.events.map(e=>e.type);
 assert.ok(types.includes('drogue')&&types.includes('main'),
  'chutes '+types.join(','));
 assert.equal(rs.failure,null);
 assert.equal(rs.phase,'sea-level-contact');
 assert.ok(rs.contact.speedMps<15,'splash speed '+rs.contact.speedMps);
 const {capsule,field}=splashFloat(rs);
 assert.equal(capsule.state,'floating');
 assert.ok(capsule.canopyCollapse>0.9,'canopy collapses');
 assert.ok(capsule.lineSlack>0.9,'lines slacken');
 assert.ok(capsule.position[1]>0&&capsule.position[1]<capsule.radiusM,
  'floats at draft');
 assert.ok(Math.abs(Sever.massAccount(field).errorKg)<1e-9);
});

test('166 route: pad -> SECO -> separation -> orbit -> return -> splash',()=>{
 LC.reset();LC.set('dragon');LC.setDist(24);
 const m=Falcon.createMission(EARTH_GATE);
 const seco=flyTo(m,'orbit');
 assert.equal(seco.phase,'orbit','SECO phase t='+seco.t);
 assert.equal(seco.seco.success,true,JSON.stringify(seco.seco));
 assert.equal(seco.throttle,0,'MVac cut at SECO');
 assert.ok(seco.altitude>180000&&seco.speed>7700,
  'orbit energy alt '+Math.round(seco.altitude/1000)+'km v '+
  Math.round(seco.speed));
 assert.ok(seco.events.some(e=>e.type==='seco'));
 /* Same Earth layer climb -> orbit (distance LOD only). */
 assert.equal(Cont.lodNearAltitude(12,true),true,'climb near layer');
 assert.equal(Cont.lodNearAltitude(200,true),true,'orbit same layer');
 assert.equal(Cont.lodNearAltitude(400,true),true,'close orbit same');
 assert.match(app,/worldAdd\(cont\.group,'earth'\)/);
 /* Visible separation: Dragon leaves spent upper behind, gap
  * grows under the physics coast (falcon mission ends at sep;
  * coast is the one-state physics layer, 154). */
 const sep=flyTo(m,'dragon-coast');
 assert.equal(sep.phase,'dragon-coast');
 assert.ok(sep.events.some(e=>e.type==='dragonsep'));
 assert.ok(sep.spentUpper&&sep.spentUpper.position,
  'spent upper is its own body');
 assert.ok(sep.orbit.periapsisAltitude>150000&&
  sep.orbit.apoapsisAltitude<250000,
  'parking orbit '+Math.round(sep.orbit.periapsisAltitude/1000)+
  'x'+Math.round(sep.orbit.apoapsisAltitude/1000)+'km');
 const earthPt={id:'earth',p:[0,0,0],v:[0,0,0],
  radius:P.bodies.earth[0],mu:P.bodies.earth[1],
  omega:[0,0,7.2921159e-5]};
 const coast=P.start(sep.position.slice(),sep.velocity.slice());
 coast.propulsion={spacecraft:'crew-dragon',dryKg:9957,
  fuelKg:2562,thrustN:1600,ispS:300};
 const upper=P.start(sep.spentUpper.position.slice(),
  sep.spentUpper.velocity.slice());
 const gap0=Math.hypot(...coast.p.map((v,i)=>v-upper.p[i]));
 for(let i=0;i<600;i++){P.controlled(coast,1,[earthPt]);
  P.controlled(upper,1,[earthPt]);}
 const gap1=Math.hypot(...coast.p.map((v,i)=>v-upper.p[i]));
 assert.ok(gap1>gap0+10,'separation gap grows '+gap0+'->'+gap1);
 assert.ok(Math.hypot(...coast.p)-P.bodies.earth[0]>150000,
  'still in orbit after coast');
 assert.equal(LC.mode(),'dragon','chosen view unchanged pad->orbit');
 assert.ok(Math.abs(LC.viewsSnapshot().dragon.dist-24)<1e-9);
 /* Return from the flown orbit state through return solver. */
 const ret=Return.create({position:coast.p.slice(),
  velocity:coast.v.slice(),propulsion:{dryKg:9957,fuelKg:2562,
  onboardKg:2562,ispS:235,thrustN:1600,heatShield:'leo'}},{});
 let rs=ret.snapshot();
 for(let i=0;i<40000&&!rs.done;i++)rs=ret.step(0.5);
 const types=rs.events.map(e=>e.type);
 for(const e of ['deorbit','entry','drogue','main','sea-level-contact'])
  assert.ok(types.includes(e),e+' in '+types.join(','));
 assert.equal(rs.failure,null);
 const {capsule}=splashFloat(rs);
 assert.equal(capsule.state,'floating');
 assert.ok(capsule.canopyCollapse>0.9);
 LC.reset();
});

test('166 route: failed orbit breaks up without Return, not intact at 40km',()=>{
 /* Falcon 9 cannot lift the Moon kit: SECO fails, stack falls
  * back uncommanded (no abort/Return pressed anywhere here). */
 const failed=Falcon.runMission({vehicle:'falcon9',
  dragonMassKg:37987,stage1ReserveKg:15000,
  targetAltitudeM:200000,guidance:'autopilot',
  dragonFuelKg:27500,dragonKitKg:24938,dragonOnboardKg:2562,
  maxTime:1200});
 const types=failed.events.map(e=>e.type);
 assert.ok(types.includes('seco-failed'),types.join(','));
 const breakup=failed.events.find(e=>e.type==='stage2-breakup');
 assert.ok(breakup,'breakup event '+types.join(','));
 assert.ok(breakup.altitude>40000&&breakup.altitude<90000,
  'breakup begins at '+Math.round(breakup.altitude/1000)+
  'km, before intact descent to 40km');
 assert.equal(failed.finalState.components.stage2.failed,true);
 assert.ok(failed.finalState.debris.length>0,'debris bodies exist');
 assert.ok(failed.finalState.debris.every(d=>
  ['burned','impacted'].includes(d.phase)),
  'every debris body resolved: '+
  failed.finalState.debris.map(d=>d.phase).join(','));
 assert.ok(failed.finalState.altitude>=-1,'never under Earth');
 /* Sever layer agrees: caps open only on the failed assembly. */
 const caps=Sever.capsFromSummaries(failed.finalState.components);
 assert.ok(caps.some(c=>c.planeId==='stage2-tank-rupture'),
  'stage2 rupture cap '+caps.map(c=>c.planeId).join(','));
 assert.ok(caps.some(c=>c.planeId==='heat-shield-failure'),
  'wreck caps honest: '+caps.map(c=>c.planeId).join(','));
 /* Heating identity: failed-orbit entry state = Return entry. */
 const EA=require('../universe-entry-aero.js');
 const env={densityKgM3:1e-4,speedMps:7800,aoaDeg:12,
  orientation:'shield',altitudeM:70000};
 assert.deepEqual(
  EA.entryState({...env,phase:'failed-orbit',returnCommanded:false}),
  EA.entryState({...env,phase:'earth-entry',returnCommanded:true}));
});

test('166 reset/relaunch: program + residency accounting, no accumulation',()=>{
 /* Program audit: pad settle then route phases compile nothing. */
 const tr=Spine.createProgramAuditTracker();
 tr.markPadSettle({programs:158,warmupCompiled:40,warmupTotal:40});
 for(const phase of ['ascent','seco','orbit','entry','chutes','splash'])
  tr.sample('render',0,phase);
 tr.sample('warmup',2,'pad');
 let rep=tr.report(158);
 assert.equal(rep.firstUseAfterPadSettle,0);
 assert.equal(rep.ok,true);
 const fam=Spine.PROGRAM_FAMILIES.find(
  f=>f.id==='sever-cap-family-shared');
 assert.ok(fam&&fam.route==='pad-settle'&&fam.firstNeeded==='breakup');
 /* Residency reset audit stable across cycles (158 policy). */
 const start=app.indexOf('var UniverseResidency=');
 const end=app.indexOf('if(typeof window',start);
 const Residency=eval(app.slice(
  start+'var UniverseResidency='.length,end).replace(/;\s*$/,''));
 const counts={programs:158,textures:400,geometries:900,
  materials:600,destinationBodies:4,depthProxies:12};
 for(let cycle=0;cycle<5;cycle++){
  const audit=Residency.resetAudit(counts);
  assert.ok(audit.bounded);
  assert.deepEqual(audit.counts,counts,'cycle '+cycle);
 }
 /* Relaunch solver: fresh mission is healthy, caps closed,
  * registry reset allocates nothing (source contract). */
 for(let cycle=0;cycle<3;cycle++){
  const m=Falcon.createMission(EARTH_GATE);
  let s;for(let i=0;i<200;i++)s=m.step(0.1);
  assert.equal(s.phase,'ascent-s1');
  assert.deepEqual(Sever.capsFromSummaries(s.components),[]);
 }
 assert.match(lunx,/reset\(\)\{resetComponentRegistry\(\);resetFlownCapsule\(\);/);
 assert.match(app,/launchState\?\.mission\?\.dispose/);
 const resetFalcon=app.slice(app.indexOf('function resetSurfaceFalcon()'),
  app.indexOf('function lcReturnControlsReset()'));
 assert.ok(!/new THREE\.(Mesh|Group|BufferGeometry|MeshStandardMaterial|CanvasTexture)/
  .test(resetFalcon),'reset allocates no GPU resources');
 /* Cap rig reuse: same rig across sever/reset cycles, count
  * returns to zero, one geometry/material throughout. */
 const rig=mkRig();
 const geo=rig.mesh.geometry,mat=rig.mesh.material;
 const dmg={center:{components:[{id:'legs',detached:true,
  damage:0.9,char:0.4,glow:0.2}]}};
 for(let cycle=0;cycle<3;cycle++){
  let out=Sever.updateCapRig(rig,
   Sever.capsFromSummaries(dmg),ANCHORS,FAKE_T);
  assert.equal(out.instances,1,'cycle '+cycle+' cap shown');
  out=Sever.updateCapRig(rig,[],ANCHORS,FAKE_T);
  assert.equal(out.instances,0,'cycle '+cycle+' reset hides caps');
  assert.equal(rig.mesh.visible,false);
 }
 assert.equal(rig.mesh.geometry,geo);
 assert.equal(rig.mesh.material,mat);
});

/* Fake THREE surface for the cap rig (headless render wiring). */
class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
 clone(){return new V3(this.x,this.y,this.z);}
 normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;
  this.x/=n;this.y/=n;this.z/=n;return this;}
 applyQuaternion(){return this;}}
class Obj{constructor(){this.position=new V3();this.scale=new V3(1,1,1);
 this.quaternion={copy(q){this.q=q;return this;},
  setFromUnitVectors(a,b){this.a=a;this.b=b;return this;}};}
 updateMatrix(){this.matrix={pos:this.position.clone(),
  scale:this.scale.clone()};}}
class Instanced{constructor(geo,mat,cap){this.geometry=geo;
  this.material=mat;this.capacity=cap;this.count=cap;
  this.visible=true;this.matrices=[];this.colors=[];
  this.instanceMatrix={setUsage(){},needsUpdate:false};}
 setMatrixAt(i,m){this.matrices[i]=m;}
 setColorAt(i,c){this.colors[i]=c;this.instanceColor=
  {needsUpdate:false};}}
const FAKE_T={Object3D:Obj,Vector3:V3,
 Quaternion:class{setFromUnitVectors(){return this;}},
 Color:class{constructor(r,g,b){this.r=r;this.g=g;this.b=b;}},
 CircleGeometry:class{constructor(r,s){this.r=r;this.seg=s;}},
 MeshBasicMaterial:class{constructor(o){Object.assign(this,o);}},
 InstancedMesh:Instanced,DoubleSide:2,DynamicDrawUsage:1};
const ANCHORS={center:{position:new V3(0,1,0),quaternion:null},
 stage2:{position:new V3(0,42,0),quaternion:null},
 capsule:{position:new V3(0,62,0),quaternion:null}};
function mkRig(){return Sever.createCapRig(FAKE_T,48);}

test('166 cap-mesh wiring: one family, state-driven, pad-settle',()=>{
 const rig=mkRig();
 assert.ok(rig&&rig.capacity===48);
 assert.deepEqual(rig.budget.programs,1);
 assert.equal(rig.budget.geometries,1);
 assert.equal(rig.budget.materials,1);
 assert.equal(rig.mesh.visible,false,'no caps before sever');
 assert.equal(rig.precompileObjects[0],rig.mesh);
 /* Healthy + commanded separation: no decorative caps. */
 const healthy={center:{components:[{id:'tank',damage:0.1}]},
  trunk:{components:[{id:'structure',detached:true,damage:0.05}]},
  capsule:{components:[{id:'shell',damage:0}]}};
 assert.deepEqual(Sever.capsFromSummaries(healthy),[]);
 /* Failed stage2 + lost legs: caps at 164 stations, coloured
  * by interior/char/glow, radius from hull. */
 const dmg={center:{components:[{id:'legs',detached:true,
   damage:0.9,char:0.5,glow:0.1}]},
  stage2:{components:[{id:'tank',ruptured:true,damage:0.8,
   char:0.2,glow:0.6}]}};
 const caps=Sever.capsFromSummaries(dmg);
 assert.deepEqual(caps.map(c=>c.planeId).sort(),
  ['leg-loss','stage2-tank-rupture']);
 const tank=caps.find(c=>c.planeId==='stage2-tank-rupture');
 assert.equal(tank.stationY,58.5,'stage2-dragon plane station');
 assert.ok(Math.abs(tank.radiusM-1.83)<1e-9);
 assert.ok(tank.colour[0]>tank.colour[2],'glow lifts red');
 const leg=caps.find(c=>c.planeId==='leg-loss');
 assert.ok(leg.colour.every(v=>v<0.4),'char darkens cap');
 const out=Sever.updateCapRig(rig,caps,ANCHORS,FAKE_T);
 assert.equal(out.instances,2);
 assert.equal(rig.mesh.visible,true);
 assert.ok(rig.mesh.matrices[0].scale.x>0,'cap disc scaled to hull');
 /* Body caps: sever fragments cap, burned/merged do not. */
 const core=C.createAssembly('core','cap-body');
 core.byId.legs.damage=0.95;
 const sev=Sever.sever(core,'leg-loss',
  {position:[0,1000,0],velocity:[0,-10,0]});
 const bodyCaps=Sever.capRenderState(
  [...sev.fragments,sev.remainder]);
 assert.equal(bodyCaps.length,sev.fragments.length+1);
 assert.ok(bodyCaps.every(c=>c.radiusM>0&&c.colour.length===3));
 sev.fragments[0].state='burned';
 assert.equal(Sever.capRenderState(sev.fragments).length,
  sev.fragments.length-1,'burned fragment shows no cap');
 /* Lunx wiring: setup creation, update, warmup, report. */
 assert.match(lunx,/createCapRig\(T,48\)/);
 assert.match(lunx,/updateSeverCaps\(st\); \/\*166\*\//);
 assert.match(lunx,/severCapRig\?\.mesh/);
 assert.match(lunx,/severCapReport/);
 assert.equal(Sever.capBudgetReport().route,'pad-settle');
 assert.equal(Sever.capBudgetReport().fpsClaim,null);
});

test('166 Moon guidance regression: Heavy kit, elliptical capture',()=>{
 const plan=Vehicles.plan(24938,12519,'moon','lunar','crew-dragon');
 assert.equal(plan.kitKg,24938);
 assert.equal(plan.onboardKg,2562);
 assert.equal(plan.fuelKg,27500,'kit + onboard total');
 assert.equal(plan.flownMassKg,37987);
 assert.equal(plan.captureIncluded,true);
 const sum=WT.summaryText({dest:'moon',spacecraft:'crew-dragon',
  vehicle:'falcon-heavy',shield:{id:'lunar'},fuel:plan.fuelKg,
  onboard:plan.onboardKg,kit:plan.declaredKg,dv:plan.dvMps,
  req:plan.requiredDvMps,reqKg:plan.requiredFuelKg,
  flown:plan.flownMassKg,reserveT:30,targetAltKm:200});
 assert.equal(sum.warn,false,sum.line);
 /* Heavy actually lifts the flown mass to parking orbit. */
 const m=Falcon.createMission({vehicle:'falcon-heavy',
  dragonMassKg:37987,dragonFuelKg:27500,dragonOnboardKg:2562,
  dragonKitKg:24938,stage1ReserveKg:30000,
  targetAltitudeM:200000,targetInclinationDeg:28.608,
  guidance:'autopilot'});
 const sep=flyTo(m,'dragon-coast');
 assert.equal(sep.phase,'dragon-coast','Heavy SECO+sep t='+sep.t);
 assert.ok(sep.orbit.periapsisAltitude>150000,
  'parking periapsis '+Math.round(sep.orbit.periapsisAltitude/1000));
 assert.deepEqual(sep.cores.map(c=>c.phase),
  ['landed','landed','landed'],'three cores home');
 /* Elliptical capture is the lower-cost option. Circular is
  * priced beyond Heavy lift (existing guidance definition). */
 assert.match(app,/Elliptical capture uses less fuel/);
 assert.match(r('universe-walkthrough.js'),
  /Capture and return depend on the trajectory/);
 assert.equal(state.lcLunarOrbit,'0','elliptical selector default');
});

test('166 guided tiny-i numbers = spine on the flown route',()=>{
 Object.assign(state,{lcVehicle:'falcon-heavy',
  lcMissionDestination:'moon',lcDragonFuel:'24938',
  lcHeatShield:'lunar',lcReserve:'30'});
 const lv=WT.evidenceLiveValues();
 for(const id of WT.infoIds){
  const t=WT.INFO[id][0]+' '+WT.INFO[id][1]();
  const v=EV.validateCopy(t,{liveValues:lv});
  assert.ok(v.ok,id+' unmatched '+
   v.unmatched.map(u=>u.raw).join(' '));
 }
 const snap=Spine.snapshot({elapsed:600,phase:'departure',
  speedMps:7792,propulsion:{dryKg:10487,fuelKg:27500,ispS:300,
  massKg:37987,actualThrustN:1600},
  air:{h:200000,rho:1e-9,q:0,mach:25,heatWm2:0},
  componentSummaries:{capsule:C.summary(
   C.createAssembly('capsule','capsule'))}});
 for(const topic of Spine.TEACHING_TOPICS){
  const rec=Spine.teaching(snap,topic);
  assert.deepEqual(Spine.validateTeaching(rec,snap),{ok:true},topic);
 }
 const guided=EV.createGuided();
 assert.equal(guided.predict('fuel-dv','enough'),true);
 guided.observe({phase:'departure',destination:'moon',planeDeg:1.0,
  intercept:true,dvMarginMps:120,propellantKg:9000,heatWm2:0,
  altitudeM:200000,speedMps:7788,chute:{status:'armed'}});
 assert.equal(guided.state().outcomes['fuel-dv'].actual,'enough',
  'guided reads actual outcome');
 guided.dismiss();
 assert.equal(guided.isDismissed(),true,'Done dismisses whole flight');
 assert.ok(!/\.pause\(|teleport\(|startLaunch|resetFlight/
  .test(r('universe-evidence.js').replace(/\/\*[\s\S]*?\*\//g,'')),
  'guided never pauses/teleports/resets flight');
});

test('166 cutaway persists in flight, exits to exact prior view',()=>{
 LC.reset();LC.set('dragon');LC.setDist(24);
 assert.equal(LC.cycle(),'cutaway');
 assert.equal(LC.cutawayReturn(),'dragon');
 const v=CA.createViewState();
 v.enter({mode:'dragon',yaw:1.2,pitch:0.3,dist:24,fov:60},
  {yaw:0.7,pitch:0.18,dist:110});
 assert.equal(v.state().active,true);
 const out=v.exit();
 assert.deepEqual(out.prior,
  {mode:'dragon',yaw:1.2,pitch:0.3,dist:24,fov:60});
 assert.equal(LC.cycle(),'dragon','eye exit exact prior');
 assert.equal(LC.cycle(),'cabin','next tap advances');
 LC.reset();
});

test('166 separation: no Observation leak in Simulation, stamp, bytes',()=>{
 const sim=r('simulation.html'),obs=r('observation.html');
 const simApp=r('simulation-app.js'),obsApp=r('observation-app.js');
 assert.match(shell,/var TOTAL=78,/);
 assert.match(sim,/var TOTAL=69,/);
 assert.match(obs,/var TOTAL=35,/);
 for(const f of ['universe-sever-debris.js','universe-spine.js',
   'universe-cutaway.js','universe-components.js',
   'universe-walkthrough.js','universe-falcon.js'])
  assert.ok(sim.includes(f)&&!obs.includes(f),f+' sim-only');
 assert.ok(!simApp.includes('function observationTeleport(to,opts)'),
  'no teleport impl in Simulation');
 assert.ok(!obsApp.includes('UniverseSeverDebris'),
  'no sever impl in Observation');
 assert.ok(!obsApp.includes('createCapRig'),
  'no cap rig in Observation');
 assert.ok(!/data-mode="(flight|launch)"/.test(obs));
 const simManifest=JSON.parse(r('simulation/manifest.json'));
 const obsManifest=JSON.parse(r('observation/manifest.json'));
 assert.ok(obsManifest.excludeScripts.includes(
  'universe-sever-debris.js'));
 assert.ok(!simManifest.excludeScripts.includes(
  'universe-sever-debris.js'));
 const stamp = r('universe-build.js').match(/var STAMP = '([0-9]{4}-[0-9]{2}-[0-9]{2}-deep-local-[0-9]+)'/)[1];
 for(const f of ['universe-build.js','index.html','tools/shell.html',
   'simulation.html','observation.html'])
  assert.ok(r(f).includes(stamp),f+' stamp');
 const refs=[...new Set([...sim.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map(m=>m[1].split('?')[0])
  .filter(x=>x&&!x.startsWith('http')&&!x.startsWith('data:')))];
 let bytes=fs.statSync(new URL('../simulation.html',
  import.meta.url)).size;
 for(const ref of refs)
  bytes+=fs.statSync(new URL('../'+ref,import.meta.url)).size;
 assert.ok(bytes<4.70*1048576-150000,
  `simulation cold entry ${bytes} B, margin `+
  `${Math.floor(4.70*1048576)-bytes} B`);
});
