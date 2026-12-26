/* deep-local-160 volumetric plume family.
 * One shared shader family, instanced, precompiled at pad settle,
 * driven only by 159 spine/ComponentState: Merlin 9/27 + MVac
 * chamber-vs-ambient expansion, Mach diamonds at sea level, vacuum
 * underexpanded, throttle/gimbal/health/feed; Draco pale diffuse
 * allocated ports only; SuperDraco turbulent abort-only;
 * damaged/empty/feed-starved/uncommanded = no plume/no thrust;
 * vent/leak jets at actual location/rate, thrust reaction labelled;
 * impingement heating cues; pad recirculation/trench/dust.
 * Headless only; owner device flight on this stamp governs. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const Spine=require('../universe-spine.js');
const Plumes=require('../universe-plumes.js');
const Components=require('../universe-components.js');
const Draco=require('../universe-draco.js');
const Flame=require('../universe-flame.js');
const Smoke=require('../universe-smoke-water.js');
const app=r('app.js'),shell=r('tools/shell.html'),draco=r('universe-draco.js'),
 flame=r('universe-flame.js'),falcon=r('universe-falcon.js');

test('160 Merlin expansion: overexpanded sea level, diamonds, vacuum underexpanded',()=>{
 const sea=Plumes.plumeState({id:'merlin-1',kind:'engine',
  actualThrustN:Spine.CONSTANTS.merlinSeaLevelN,actualThrottle:1,
  ratedThrustN:Spine.CONSTANTS.merlinSeaLevelN},{altitudeM:0});
 assert.equal(sea.regime,'overexpanded');
 assert.ok(Math.abs(sea.pressureRatio-0.609)<0.01,sea.pressureRatio);
 assert.ok(sea.machDiamonds>=9&&sea.machDiamonds<=12,sea.machDiamonds);
 assert.ok(Math.abs(sea.diamondSpacingM-4.7)<0.15,sea.diamondSpacingM);
 assert.ok(sea.pmAngleDeg<0,'pinching at sea level');
 assert.ok(sea.lengthM>40&&sea.lengthM<60,sea.lengthM);
 assert.ok(sea.mdotKgS>280&&sea.mdotKgS<330,sea.mdotKgS);
 const vac=Plumes.plumeState({id:'merlin-1',kind:'engine',
  actualThrustN:Spine.CONSTANTS.merlinVacuumN,actualThrottle:1,
  ratedThrustN:Spine.CONSTANTS.merlinSeaLevelN},{altitudeM:120000});
 assert.equal(vac.regime,'vacuum-expanded');
 assert.equal(vac.machDiamonds,0,'no shock cells in free expansion');
 assert.equal(vac.shockStrength,0);
 assert.ok(vac.lengthM>sea.lengthM,'vacuum plume longer');
 assert.ok(vac.widthM>sea.widthM,'vacuum plume wider');
 assert.ok(vac.pmAngleDeg>30,'true PM angle exported, not hidden');
 /* Owner straight bound still caps rendered width. */
 const bound=0.92+2*vac.lengthM*Math.tan(1.5*Math.PI/180);
 assert.ok(vac.widthM<=bound+1e-9);
 /* Throttle scales chamber pressure: throttled = more overexpanded. */
 const thr=Plumes.expansionState({nozzle:'merlin',throttle:0.4,altitudeM:0});
 assert.ok(thr.pressureRatio<sea.pressureRatio);
 assert.ok(thr.chamberPressurePa<sea.chamberPressurePa);
 /* MVac: underexpanded in vacuum, no sea-level diamonds by habit. */
 const mvac=Plumes.plumeState({id:'mvac',kind:'mvac',
  actualThrustN:Spine.CONSTANTS.mvacVacuumN,actualThrottle:1,
  ratedThrustN:Spine.CONSTANTS.mvacVacuumN},{altitudeM:120000});
 assert.equal(mvac.class,'mvac');assert.equal(mvac.machDiamonds,0);
 assert.ok(mvac.lengthM>60);
});

test('160 zero command / damaged / empty / feed-starved = no plume, no thrust',()=>{
 const core=Components.createAssembly('core','centre');
 const m=core.byId['merlin-1'];
 let out=Components.stepEngine(m,{throttle:0,ratedThrustN:845000,
  ispS:282,propellantKg:100000,dt:1,environment:{altitudeM:0}});
 assert.equal(out.actualThrustN,0);assert.equal(m.plume,null);
 out=Components.stepEngine(m,{throttle:1,ratedThrustN:845000,
  ispS:282,propellantKg:0,dt:1,environment:{altitudeM:0}});
 assert.equal(out.actualThrustN,0,'empty = no thrust');
 assert.equal(m.plume,null,'empty = no plume');
 out=Components.stepEngine(m,{throttle:1,ratedThrustN:845000,
  ispS:282,propellantKg:100000,dt:1,feedFactor:0,
  environment:{altitudeM:0}});
 assert.equal(out.actualThrustN,0,'feed-starved = no thrust');
 assert.equal(m.plume,null);
 m.shutdown=true;
 out=Components.stepEngine(m,{throttle:1,ratedThrustN:845000,
  ispS:282,propellantKg:100000,dt:1,environment:{altitudeM:0}});
 assert.equal(out.actualThrustN,0,'shutdown = no thrust');
 assert.equal(m.plume,null);
 assert.equal(Plumes.plumeState({id:'merlin-1',kind:'engine',
  actualThrustN:0,actualThrottle:0}),null);
 assert.equal(Plumes.plumeState({id:'merlin-1',kind:'engine',
  actualThrustN:845000,actualThrottle:1,destroyed:true}),null);
});

test('160 firing set: 9/27 actual, damaged engine drops out, landing 1',()=>{
 const core=Components.createAssembly('core','centre');
 for(const c of core.components)if(c.kind==='engine')
  Components.stepEngine(c,{throttle:1,ratedThrustN:845000,ispS:282,
   propellantKg:100000,dt:0.1,environment:{altitudeM:0}});
 let set=Plumes.firingSet(Components.summary(core),{altitudeM:0});
 assert.equal(set.engines,9);
 assert.ok(set.thrustN>7e6);
 /* Kill one engine: count and thrust fall, id absent. */
 const dead=core.byId['merlin-5'];dead.shutdown=true;
 Components.stepEngine(dead,{throttle:1,ratedThrustN:845000,ispS:282,
  propellantKg:100000,dt:0.1,environment:{altitudeM:0}});
 set=Plumes.firingSet(Components.summary(core),{altitudeM:0});
 assert.equal(set.engines,8);
 assert.ok(!set.ids.includes('merlin-5'));
 /* Heavy 27 = three firing sets. */
 let total=0;
 for(const id of ['centre','sideLeft','sideRight']){
  const a=Components.createAssembly('core',id);
  for(const c of a.components)if(c.kind==='engine')
   Components.stepEngine(c,{throttle:1,ratedThrustN:845000,ispS:282,
    propellantKg:100000,dt:0.1,environment:{altitudeM:0}});
  total+=Plumes.firingSet(Components.summary(a),{altitudeM:0}).engines;
 }
 assert.equal(total,27);
 /* Solver lights only actual engines: landing burn component
  * state carries exactly one firing Merlin (falcon wiring). */
 assert.ok(falcon.includes("activeEngineIds(corePhase)"));
 assert.ok(falcon.includes("return ['merlin-1']"));
});

test('160 Draco pale allocated only; SuperDraco turbulent abort-only',()=>{
 const holder={fuelKg:2000,spacecraft:'crew-dragon'};
 const aft=Draco.allocate({prop:holder,mode:'aft',power:1,dt:0.1,
  ambientPressurePa:0,altitudeM:120000});
 const firing=aft.ports.filter(p=>p.plume);
 assert.equal(firing.length,4);
 assert.ok(firing.every(p=>!p.abort&&p.plume.hot===false),
  'Draco pale diffuse, no SuperDraco in normal mode');
 assert.ok(firing.every(p=>p.plume.class==='draco'&&
  p.plume.regime==='vacuum-expanded'&&p.plume.lengthM>1.5));
 const abort=Draco.allocate({prop:{fuelKg:2000,spacecraft:'crew-dragon'},
  mode:'abort',power:1,dt:0.1,abort:true,abortContext:true,
  ambientPressurePa:101325,altitudeM:0});
 const sd=abort.ports.filter(p=>p.plume);
 assert.equal(sd.length,8);
 assert.ok(sd.every(p=>p.abort&&p.plume.hot===true&&
  p.plume.turbulence>=0.85),'SuperDraco turbulent abort plumes');
 /* Damaged port: no plume, compensation stays in wrench limits. */
 const h2={fuelKg:2000,spacecraft:'crew-dragon'};
 Draco.ensureState(h2);
 h2.capsuleAssembly.byId['quad1_draco_axial_aft'].shutdown=true;
 const a2=Draco.allocate({prop:h2,mode:'aft',power:1,dt:0.1,
  ambientPressurePa:0});
 const q1=a2.ports.find(p=>p.name==='quad1_draco_axial_aft');
 assert.equal(q1.actualThrustN,0);assert.equal(q1.plume,null);
 /* Direction = nozzle axis + cant: port exhaust vectors unit. */
 for(const p of Draco.ports)
  assert.ok(Math.abs(Math.hypot(...p.exhaust)-1)<1e-9,p.name);
 /* No decorative mode/power synthesis in the rig update. */
 assert.ok(!draco.includes('setFor(state?.mode)'),
  'bare mode/power must not draw plumes');
 assert.ok(draco.includes('zero command = no plume'));
});

test('160 vent/leak jets: actual rate/location, thrust labelled',()=>{
 const v=Plumes.ventState({id:'feed',leakKgS:18},{altitudeM:0});
 assert.ok(v&&v.rateKgS===18&&v.lengthM>2&&v.hot===false);
 assert.equal(v.thrustReaction,'thrustless-unknown');
 assert.equal(Plumes.ventState({id:'feed',leakKgS:0}),null);
 const vVac=Plumes.ventState({id:'feed',leakKgS:18},{altitudeM:120000});
 assert.ok(vVac.lengthM>v.lengthM,'vacuum vent expands');
 /* Spine effects carry vents + enriched plumes. */
 const cap=Components.createAssembly('capsule','capsule');
 cap.byId.feed.ruptured=true;cap.byId.feed.leakKgS=18;
 const snap=Spine.snapshot({componentSummaries:
  {capsule:Components.summary(cap)},ventRateKgS:12});
 const fx=Spine.effects(snap);
 assert.ok(fx.vents.some(x=>x.id==='feed'&&x.rateKgS===18));
 assert.ok(fx.vents.some(x=>x.id==='propellant-vent'&&x.rateKgS===12));
 assert.ok(fx.vents.every(x=>x.thrustReaction==='thrustless-unknown'));
 /* Guidance/dragon-return vent rate + label wired. */
 assert.ok(r('universe-guidance.js').includes("ventThrustReaction='thrustless-unknown'"));
 assert.ok(r('universe-dragon-return.js').includes('ventRateKgS'));
 /* Flame vent rig + vent-only visibility path. */
 assert.ok(flame.includes('vent/leak gas jets (shared plume family)'));
 assert.ok(flame.includes('updateVentJets'));
 const prof=Flame.flameProfile({throttle:0,engines:0,
  ventJets:[{x:1,y:2,z:0,dir:[1,0,0],state:v}]});
 assert.equal(prof.visible,false);assert.equal(prof.ventJets.length,1);
});

test('160 impingement cues + pad recirculation/trench/dust',()=>{
 const near=Plumes.impingementState({thrustN:981000,mdotKgS:287,
  distanceM:8,plumeLengthM:80});
 assert.ok(near.active&&near.heatWm2>10000&&near.glow>0);
 const far=Plumes.impingementState({thrustN:981000,mdotKgS:287,
  distanceM:400,plumeLengthM:80});
 assert.equal(far.active,false);assert.equal(far.heatWm2,0);
 assert.equal(Plumes.impingementState({thrustN:0,mdotKgS:0,
  distanceM:5,plumeLengthM:80}).heatWm2,0,'zero thrust, no cue');
 assert.ok(falcon.includes("'mvac-on-booster'"));
 assert.ok(falcon.includes("'superdraco-on-stage'"));
 assert.ok(falcon.includes("'pad-recirculation'"));
 const pad=Plumes.padRecirculation({thrustN:9*845000,altitudeM:0,
  windEastMps:6});
 assert.ok(pad.active&&pad.recirculation>0.9&&pad.trenchSmoke>0&&
  pad.dust>0&&pad.baseHeatWm2>0);
 assert.equal(pad.humidityKind,'unknown','humidity not invented');
 const high=Plumes.padRecirculation({thrustN:9*845000,altitudeM:500});
 assert.ok(high.drive<pad.drive*0.01,'recirculation dies off deck');
 const smoke=Smoke.smokeProfile({throttle:1,engines:9,
  thrustN:9*845000,altitudeM:0,flameLengthM:105,flameWidthM:10,
  windEastMps:6});
 assert.ok(smoke.recirculation>0.9&&smoke.trenchSmoke>0&&
  smoke.dustDrive>0&&smoke.baseHeatWm2>0);
 const smokeOff=Smoke.smokeProfile({throttle:0,engines:0});
 assert.equal(smokeOff.recirculation,0);
});

test('160 shared shader family: one program, instanced, pad precompile',()=>{
 const budget=Plumes.budgetReport();
 assert.equal(budget.programs,1);
 assert.equal(budget.fpsClaim,null,'no fps claim headless');
 assert.ok(Plumes.VERT.includes('attribute vec4 aPlume'));
 assert.ok(Plumes.VERT.includes('attribute vec2 aShock'));
 assert.ok(Plumes.FRAG.includes('vShock'),'Mach diamonds in shader');
 assert.ok(r('universe-plumes.js').includes('Visualize (MIT licence)'),
  'attribution note');
 assert.ok(!/from 'react'|require\('react'\)/.test(r('universe-plumes.js')),
  'no React/player import');
 /* Draco rig + flame vent rig use the shared family. */
 assert.ok(draco.includes('Plumes.createInstancedRig(T,32'));
 assert.ok(flame.includes('createInstancedRig(T,8'));
 /* Pad-settle warmup queues vent rigs; model precompileObjects
  * carries the Draco rig (159). */
 assert.ok(app.includes('ventRig?.mesh'));
 assert.ok(app.includes('zero first-use'));
 const fam=Spine.PROGRAM_FAMILIES.find(f=>f.id==='plume-family-shared');
 assert.ok(fam&&fam.route==='pad-settle');
 /* LOD by angular size only. */
 assert.equal(Plumes.lodForAngularSize(500,16).detail,'full');
 assert.equal(Plumes.lodForAngularSize(30,16).detail,'far');
 assert.equal(Plumes.lodForAngularSize(30,16).nozzleJets,false);
 assert.ok(Plumes.lodForAngularSize(null,16).steps===16,
  'unknown size keeps full detail, never degrades blind');
});

test('160 app drive: spine firing set feeds flame/smoke, gimbal kept',()=>{
 assert.ok(app.includes('_lcPlumeDrive'));
 assert.ok(app.includes('UniversePlumes.firingSet'));
 assert.ok(app.includes('activeNozzleIds:_driveCentre.activeNozzleIds'));
 assert.ok(app.includes('gimbalDeg:snapLive?.boosterAttitude?.gimbalDeg'));
 assert.ok(app.includes('_spineThrustN'));
 /* Per-engine nozzle volumes honour actual ids + health length. */
 assert.ok(flame.includes('profile.activeNozzleIds'));
 assert.ok(flame.includes('per-engine health/feed length'));
 assert.ok(flame.includes('uActiveMask'));
 /* Component plume carries gimbal/direction when supplied. */
 const p=Plumes.plumeState({id:'merlin-1',kind:'engine',
  actualThrustN:845000,actualThrottle:1,ratedThrustN:845000},
  {altitudeM:0,gimbalDeg:3,direction:[0.05,-1,0]});
 assert.equal(p.gimbalDeg,3);assert.deepEqual(p.direction,[0.05,-1,0]);
});

const buildStamp=r('universe-build.js').match(/var STAMP = '(20[0-9-]+deep-local-[^']+)'/)[1];
test('160 separation + stamp: plumes Simulation-only, load order',()=>{
 assert.ok(shell.includes('universe-plumes.js?v=' + buildStamp));
 assert.ok(shell.indexOf('universe-spine.js')<
  shell.indexOf('universe-plumes.js'));
 assert.ok(shell.indexOf('universe-plumes.js')<
  shell.indexOf('universe-components.js'));
 assert.ok(r('simulation.html').includes('universe-plumes.js'));
 assert.ok(!r('observation.html').includes('universe-plumes.js'));
 assert.ok(!r('observation-app.js').includes('plume-family-shared'));
 assert.ok(r('universe-flight-worker.js').includes('universe-plumes.js'));
 for(const f of ['universe-build.js','index.html','tools/shell.html'])
  assert.ok(r(f).includes(buildStamp),f+' stamp');
});
