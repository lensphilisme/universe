/* deep-local-159 spine contract + program-precompile audit.
 * FlightState -> ComponentState[] -> physics/guidance/geometry/
 * shaders/audio/HUD/tiny-i/recorder, single-sourced constants, and
 * zero first-use program compiles after pad settle across ascent/
 * SECO/departure/return/entry/abort/chutes (source/headless proof +
 * recorder variant audit fields). Headless only; owner device
 * flight on this stamp governs. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const Spine=require('../universe-spine.js');
const Components=require('../universe-components.js');
const app=r('app.js'),model=r('lunx-model.js'),draco=r('universe-draco.js'),
 retVis=r('universe-return-visual.js'),shell=r('tools/shell.html');

function flownSnapshot(){
 const cap=Components.createAssembly('capsule','capsule');
 const core=Components.createAssembly('core','centre');
 Components.stepAssembly(cap,{altitudeM:80000,densityKgM3:1e-5,speedMps:7500,
  qPa:2000,heatWm2:5e5,orientation:'shield'},2);
 const port=cap.byId['quad1_superdraco_a'];
 Components.stepEngine(port,{throttle:1,ratedThrustN:port.ratedThrustN,ispS:235,
  propellantKg:2000,dt:1,environment:{altitudeM:1000}});
 const merlin=core.byId['merlin-1'];
 Components.stepEngine(merlin,{throttle:.8,ratedThrustN:Spine.CONSTANTS.merlinSeaLevelN,
  ispS:282,propellantKg:100000,dt:1,environment:{altitudeM:10000}});
 return Spine.snapshot({elapsed:120,phase:'entry',p:[0,6451000,0],v:[7500,0,0],
  altitude:80000,q:2000,
  air:{h:80000,rho:1e-5,q:2000,heat:5e5,speed:7500},
  propulsion:{dryKg:9500,fuelKg:1000,ispS:300},
  componentSummaries:{capsule:Components.summary(cap),
   centre:Components.summary(core),center:Components.summary(core)}});
}

test('159 spine snapshot: component fields, alias counted once, unknown labelled',()=>{
 const snap=flownSnapshot();
 assert.equal(snap.version,1);
 /* capsule 31 + core 16, centre/center alias not double-counted */
 assert.equal(snap.totals.componentCount,47);
 const shield=snap.components.find(c=>c.id==='heat-shield');
 for(const k of ['massKg','comM','inertiaKgM2','thrustN','torqueNm','propellantKg',
  'temperatureK','heatDoseJm2','damage','integrity','contact'])
  assert.ok(k in shield,'spine field '+k);
 assert.ok(shield.heatDoseJm2>0&&shield.temperatureK>290);
 assert.equal(shield.integrity,1-shield.damage);
 /* Not modelled per component: null + unknown, never invented. */
 assert.equal(shield.comM,null);assert.equal(shield.claims.comM,'unknown');
 assert.equal(shield.inertiaKgM2,null);assert.equal(shield.claims.inertiaKgM2,'unknown');
 assert.equal(shield.torqueNm,null);assert.equal(shield.claims.torqueNm,'unknown');
 assert.equal(snap.vehicle.comM,null);assert.equal(snap.claims.comM,'unknown');
 assert.equal(Spine.labelled(null,'derived','kg').label,'unknown — not modelled');
 assert.equal(Spine.labelled(5,'derived','kg').kind,'derived');
 /* Vehicle rollup from spine inputs only. */
 assert.equal(snap.vehicle.massKg,10500);
 assert.ok(Math.abs(snap.vehicle.dvRemainMps-
  300*Spine.CONSTANTS.g0Mps2*Math.log(10500/9500))<1e-9);
 assert.ok(snap.totals.thrustN>70000);
});

test('159 consumers read spine: HUD/recorder/guidance/effects/geometry/audio agree',()=>{
 const snap=flownSnapshot();
 const hud=Spine.hud(snap),rec=Spine.recorder(snap),
  guide=Spine.guidanceInput(snap),fx=Spine.effects(snap);
 assert.equal(hud.dvRemainMps,snap.vehicle.dvRemainMps);
 assert.equal(hud.thrustN,snap.vehicle.thrustN);
 assert.equal(guide.massKg,snap.vehicle.massKg);
 assert.equal(guide.propellantKg,snap.vehicle.propellantKg);
 assert.equal(rec.componentCount,snap.totals.componentCount);
 assert.equal(rec.thrustN,Math.round(snap.vehicle.thrustN));
 assert.ok(rec.unknownFields.includes('comM'));
 assert.ok(rec.worst.length<=8);
 /* Effects: only firing ports with a plume; zero command = no fire. */
 assert.equal(fx.plumes.length,2);
 assert.ok(fx.plumes.every(p=>p.thrustN>0&&p.lengthM>0));
 assert.equal(fx.audio.thrustN,snap.totals.thrustN);
 assert.equal(fx.audio.qPa,2000);
 const idle=Spine.snapshot({componentSummaries:{capsule:
  Components.summary(Components.createAssembly('capsule','capsule'))}});
 assert.equal(Spine.effects(idle).plumes.length,0,'no command, no plume');
 /* Geometry + assembly thrust from summaries via spine. */
 const capSum={id:'capsule',components:[{id:'mains',damage:.8,health:.2,
  char:.5,glow:.1,deformation:.4,detached:true,temperatureK:900}]};
 const g=Spine.geometryState(capSum,'mains');
 assert.equal(g.visible,false);assert.equal(g.integrity,.2);
 assert.equal(Spine.assemblyThrustN({components:
  [{actualThrustN:100},{actualThrustN:250},{}]}),350);
 assert.equal(Spine.assemblyThrustN(null),null);
});

test('159 tiny-i taught numbers equal spine; unknown teaches no number',()=>{
 const snap=flownSnapshot();
 for(const topic of Spine.TEACHING_TOPICS){
  const rec=Spine.teaching(snap,topic);
  assert.deepEqual(Spine.validateTeaching(rec,snap),{ok:true},topic);
  assert.ok(Spine.CLAIM_KINDS.includes(rec.claimKind));
 }
 const tampered={...Spine.teaching(snap,'rocket-equation'),
  values:{...Spine.teaching(snap,'rocket-equation').values,dvRemainMps:9999}};
 assert.equal(Spine.validateTeaching(tampered,snap).ok,false,
  'taught number disagreeing with spine fails');
 const empty=Spine.snapshot({});
 for(const topic of Spine.TEACHING_TOPICS){
  const rec=Spine.teaching(empty,topic);
  assert.equal(rec.claimKind,'unknown',topic);
  assert.match(rec.text,/unknown/i);
 }
 const bogus=Spine.teaching(snap,'not-a-topic');
 assert.equal(bogus.claimKind,'unknown');
 /* Walkthrough evidence export delegates to spine. */
 const wt=require('../universe-walkthrough.js');
 assert.deepEqual(wt.spineEvidence(snap,'integrity'),
  Spine.teaching(snap,'integrity'));
});

test('159 divergent duplicate constants single-sourced from spine',()=>{
 const C=Spine.CONSTANTS;
 assert.equal(C.merlinSeaLevelN,845000);assert.equal(C.superDracoN,71000);
 assert.equal(C.dracoN,400);assert.equal(C.dragonOnboardPropellantKg,2562);
 assert.equal(C.dragonPresetMassKg,12519);
 for(const [file,dead] of [
  ['universe-components.js',['ratedThrustN:71000','ratedThrustN:400']],
  ['universe-draco.js',['forceN:abort?71000:400','CAPACITY=2562']],
  ['universe-falcon.js',['thrustSeaLevelPerEngineN: 845000','dragonMassKg: 12519']],
  ['universe-vehicles.js',['propellantCapacityKg:2562','capsuleMassKg:12519']],
  ['universe-audio.js',['9 * 845000','* 845000']],
  ['universe-smoke-water.js',['845e3']],
  ['app.js',['*845000']],
  ['universe-walkthrough.js',['8 × 71 kN = 568 kN','p.craft.ispS * 9.80665']]]){
  const src=r(file);
  for(const d of dead)assert.ok(!src.includes(d),file+' still re-types '+d);
  assert.ok(/UniverseSpine|universe-spine/.test(src),file+' reads spine');
 }
 /* Consumers agree with spine values at runtime. */
 const vehicles=require('../universe-vehicles.js');
 const dragon=vehicles.get('crew-dragon');
 assert.equal(dragon.thrustPerThrusterN,C.dracoN);
 assert.equal(dragon.propellantCapacityKg,C.dragonOnboardPropellantKg);
 assert.equal(dragon.dryFloorKg,C.dragonDryFloorKg);
 const dracoApi=require('../universe-draco.js');
 assert.equal(dracoApi.CAPACITY,C.dragonOnboardPropellantKg);
 assert.ok(dracoApi.ports.every(p=>p.forceN===(p.abort?C.superDracoN:C.dracoN)));
 /* Shared catalogue modules (physics/sim/env, also Observation)
  * cannot read the Simulation-only spine; pin equality instead so
  * the sourced Earth constants cannot silently diverge. */
 require('../universe-physics.js');
 const earth=globalThis.UniversePhysics.bodies.earth;
 assert.equal(earth[0],C.earthRadiusM);assert.equal(earth[1],C.earthMuM3S2);
 const cap=Components.createAssembly('capsule','capsule');
 assert.equal(cap.byId['quad1_superdraco_a'].ratedThrustN,C.superDracoN);
 assert.equal(cap.byId['quad1_draco_axial_aft'].ratedThrustN,C.dracoN);
});

test('159 program families enumerated with precompile routes',()=>{
 const fams=Spine.PROGRAM_FAMILIES;
 assert.ok(fams.length>=24,'families enumerated: '+fams.length);
 const ids=new Set(fams.map(f=>f.id));
 assert.equal(ids.size,fams.length,'unique family ids');
 for(const id of ['merlin-plume-volume','draco-plume-instanced',
  'return-shell-shield-weathering','entry-plasma-volume','fine-debris-points',
  'fragment-wake-instanced','splash-ring','parachute-canopy-glb',
  'vehicle-shadow-depth','destination-body-atmosphere-stars',
  'component-char-glow-clone','fragment-material-clones'])
  assert.ok(ids.has(id),'family '+id);
 for(const f of fams){
  assert.ok(['pad-settle','pad-render','staged-before-need','same-program']
   .includes(f.route),f.id+' route');
  assert.ok(f.source&&f.firstNeeded&&f.variants,f.id+' audit fields');
 }
 /* Flight-route families needed after ignition are pad-compiled or
  * same-program; only destination/lander/inspection stage later. */
 for(const f of fams.filter(f=>['ignition','ascent','abort-or-departure',
   'entry','breakup','chutes','splashdown'].includes(f.firstNeeded)))
  assert.ok(['pad-settle','pad-render','same-program'].includes(f.route),
   f.id+' must not first-compile at '+f.firstNeeded);
});

test('159 lazy compile paths fixed: draco plume, fine debris, splash, clones',()=>{
 /* Draco plume rig at attach, not first firing. */
 assert.ok(draco.includes('let plumes=makePlumes(T);group.add(plumes.mesh);'));
 assert.ok(!draco.includes('if(!plumes){plumes=makePlumes(T)'),
  'no lazy plume creation on first firing');
 assert.ok(draco.includes('precompileObjects:[plumes.mesh,nozzles,pods,rails]'));
 /* Fine debris material/points at attach; buildFine geometry only. */
 assert.ok(retVis.includes('fineMaterial=new T.ShaderMaterial'));
 assert.equal((retVis.match(/new T\.ShaderMaterial/g)||[]).length,3,
  'plasma shell + plasma volume + fine debris, all at attach');
 assert.ok(retVis.includes('geometry only — material/Points from attach'));
 assert.ok(retVis.includes('precompileObjects=[plasma,wakes'));
 /* Fragment + component clones preserve program identity. */
 assert.ok(retVis.includes('_fm.onBeforeCompile=material.onBeforeCompile'));
 assert.ok(retVis.includes('_fm.customProgramCacheKey=material.customProgramCacheKey'));
 assert.ok(!retVis.includes('_fm.emissiveMap=null'),
  'emissiveMap nulling changed map slots = new variant at breakup');
 assert.ok(model.includes('rec.clone.onBeforeCompile=rec.material.onBeforeCompile'));
 assert.ok(model.includes('rec.clone.customProgramCacheKey=rec.material.customProgramCacheKey'));
 /* Splash ring at model setup + warmup set reaches pad warmup. */
 assert.ok(model.includes('splash ring created at model'));
 assert.ok(model.includes('precompileObjects:()=>[splashRing'));
 assert.ok(app.includes('L.model?.precompileObjects?.()'),
  'createEffectWarmup enqueues flown-model families at pad settle');
 /* Geometry consumer reads spine state. */
 assert.ok(model.includes('UniverseSpine?.geometryState(summary,id)'));
});

test('159 program audit tracker: pad settle, staged vs first-use, unknown honest',()=>{
 const tr=Spine.createProgramAuditTracker();
 let rep=tr.report(120);
 assert.equal(rep.padSettle,null);
 assert.equal(rep.firstUseAfterPadSettle,null,'unknown, not zero');
 assert.equal(rep.ok,null);
 tr.sample('render',5,'ascent'); /* before settle: not counted */
 tr.markPadSettle({programs:150,warmupCompiled:42,warmupTotal:42});
 tr.sample('warmup',2,'pad');
 tr.sample('destination-compile',3,'orbit');
 tr.sample('lander-depth-compile',1,'descent');
 rep=tr.report(156);
 assert.equal(rep.firstUseAfterPadSettle,0);
 assert.equal(rep.stagedBeforeNeed,6);
 assert.equal(rep.ok,true);
 assert.equal(rep.padSettle.scene,'one-scene-one-camera-one-rig');
 tr.sample('render',1,'entry');
 tr.sample('snapshot-unattributed',2,'chutes');
 rep=tr.report(159);
 assert.equal(rep.firstUseAfterPadSettle,3);
 assert.equal(rep.firstUseByPhase.entry,1);
 assert.equal(rep.firstUseByPhase.chutes,2);
 assert.equal(rep.ok,false);
 assert.ok(Spine.isPrecompileSource('warmup'));
 assert.ok(Spine.isPrecompileSource('dragon-x-compile'));
 assert.ok(!Spine.isPrecompileSource('render'));
});

test('159 wiring: recorder/HUD/audio read spine; audit fields recorded',()=>{
 assert.ok(app.includes('UniverseSpine.recorder(UniverseSpine.snapshot(_in))')&&app.includes('...spineRecorderFields()'),
  'recorder provider spine field');
 assert.ok(app.includes('programAuditTracker.report('),'recorder programAudit field');
 assert.ok(app.includes('programAuditTracker?.markPadSettle('),
  'pad settle marked when warmup drains before ignition');
 assert.ok(app.includes('programAuditTracker?.sample(r.source,r.added'),
  'ledger samples feed first-use audit');
 assert.ok(app.includes('UniverseSpine.hud(UniverseSpine.snapshot(state)).dvRemainMps'),
  'HUD dv from spine');
 assert.ok(app.includes('UniverseSpine.assemblyThrustN(snap.components'),
  'audio separated-core thrust from spine');
});

test('159 separation + stamp: spine Simulation-only, loaded before consumers',()=>{
 assert.ok(shell.includes('universe-spine.js?v=2026-12-22-deep-local-183'));
 assert.ok(shell.indexOf('universe-spine.js')<shell.indexOf('universe-components.js'),
  'spine loads before component consumers');
 assert.ok(shell.indexOf('universe-spine.js')<shell.indexOf('universe-walkthrough.js'));
 assert.ok(r('simulation.html').includes('universe-spine.js'));
 assert.ok(!r('observation.html').includes('universe-spine.js'));
 assert.ok(!r('observation-app.js').includes('createProgramAuditTracker'),
  'no spine implementation in Observation bundle');
 assert.ok(r('simulation-app.js').includes('programAuditTracker'));
 for(const f of ['universe-build.js','index.html','tools/shell.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-183'),f+' stamp');
});
