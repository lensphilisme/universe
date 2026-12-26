/* deep-local-161 entry/aero effects. Plasma/shock/wake/ablation/
 * blackout from Sutton-Graves flux+velocity+density+AoA+shield damage;
 * failed-orbit no-Return identical to Return; glow dies as flux dies;
 * stage-2 breakup heating visible; vapour cone only humidity+pressure
 * drop (unknown labelled); fin vortices AoA/q; canopy inflation q/
 * reefing, collapse/slack/float; splash spray impact velocity/mass;
 * ground dust/debris. One program per family, pad-settle precompile,
 * angular LOD, budget, no fps claim. Headless only. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const Spine=require('../universe-spine.js');
const EA=require('../universe-entry-aero.js');
const Components=require('../universe-components.js');
const app=r('app.js'),shell=r('tools/shell.html'),lunx=r('lunx-model.js'),
 rv=r('universe-return-visual.js'),guidance=r('universe-guidance.js'),
 falcon=r('universe-falcon.js');
const entry={densityKgM3:1e-4,speedMps:7800,aoaDeg:12,orientation:'shield',altitudeM:70000};

test('161 Sutton-Graves flux drives plasma/wake/ablation/blackout',()=>{
 const e=EA.entryState(entry);
 const flux=1.7415e-4*Math.sqrt(1e-4/1.85)*7800**3;
 assert.ok(Math.abs(e.heatWm2-flux)<1,e.heatWm2);
 assert.ok(e.visible&&e.shockGlow>.6&&e.wakeLengthM>10);
 assert.ok(e.ablationRateKgS>0&&e.particleRate>0);
 assert.ok(e.blackout.active&&e.blackout.attenuationDb>=12);
 assert.equal(e.blackout.kind,'estimated');
 /* Density/velocity/AoA/orientation all move the effect. */
 assert.ok(EA.entryState({...entry,densityKgM3:2e-4}).heatWm2>e.heatWm2);
 assert.ok(EA.entryState({...entry,speedMps:6000}).shockGlow<e.shockGlow);
 assert.ok(EA.entryState({...entry,orientation:'axial',aoaDeg:2}).shockGlow<e.shockGlow);
 /* Damaged shield ablates faster, longer wake. */
 const dmg=EA.entryState({...entry,shieldDamage:.8});
 assert.ok(dmg.ablationRateKgS>e.ablationRateKgS*2);
 assert.ok(dmg.wakeLengthM>e.wakeLengthM);
 /* Below pyrolysis: glow may live, ablation particles do not. */
 const graze=EA.entryState({densityKgM3:2e-6,speedMps:7800,orientation:'shield'});
 assert.ok(graze.heatWm2<90000&&graze.ablationRateKgS===0&&graze.particleRate===0);
});

test('161 glow dies as flux dies; no plasma subsonic/vacuum',()=>{
 let prev=2;
 for(const rho of [3e-4,1e-4,3e-5,1e-5,1e-6,0]){
  const e=EA.entryState({...entry,densityKgM3:rho});
  assert.ok(e.shockGlow<prev||rho===0);prev=e.shockGlow;
 }
 const dead=EA.entryState({...entry,densityKgM3:0});
 assert.equal(dead.shockGlow,0);assert.equal(dead.visible,false);
 assert.equal(dead.wakeLengthM,0);assert.equal(dead.blackout.active,false);
 const slow=EA.entryState({densityKgM3:1.2,speedMps:250,orientation:'axial',aoaDeg:2});
 assert.equal(slow.shockGlow,0,'hot dense slow air is not plasma');
});

test('161 failed-orbit no-Return identical to Return',()=>{
 const failed=EA.entryState({...entry,phase:'failed-orbit',returnCommanded:false});
 const ret=EA.entryState({...entry,phase:'earth-entry',returnCommanded:true});
 assert.deepEqual(failed,ret,'phase/Return are not effect inputs');
 /* Guidance/dragon-return glow targets come from the family. */
 assert.match(guidance,/EntryAero\.shockGlowFor/);
 assert.match(r('universe-dragon-return.js'),/EntryAero\.shockGlowFor/);
 assert.match(rv,/snapshot\?\.entryAero/);
});

test('161 stage-2 breakup heating visible per assembly',()=>{
 const s2=Components.createAssembly('stage2','stage2');
 const cap=Components.createAssembly('capsule','capsule');
 const env={altitudeM:70000,densityKgM3:1e-4,speedMps:7000,qPa:2450,
  heatWm2:Components.heatFluxWm2(1e-4,7000,1.85),aoaDeg:62,orientation:'tumbling'};
 Components.stepAssembly(s2,env,2);
 s2.failed=true;s2.failure='tank-rupture';
 const states=EA.assemblyEntryStates(
  {stage2:Components.summary(s2),capsule:Components.summary(cap)},env);
 assert.ok(states.stage2.visible&&states.stage2.shockGlow>.4,
  'failed stage 2 still heats/glows: '+states.stage2.shockGlow);
 assert.ok(states.stage2.wakeLengthM>0&&states.stage2.failed);
 assert.match(falcon,/snap\.entryAero/);
 assert.match(lunx,/byAssembly\?\.stage2/);
});

test('161 vapour cone only humidity + pressure-drop, unknown labelled',()=>{
 const humid=EA.vapourConeState({mach:.98,qPa:30000,humidity01:.9,ambientTemperatureK:288,aoaDeg:3});
 assert.ok(humid.active&&humid.strength>.5);
 assert.ok(humid.expansionCoolingK>humid.dewPointDepressionK);
 const unknown=EA.vapourConeState({mach:.98,qPa:30000,humidity01:null});
 assert.equal(unknown.active,false);assert.equal(unknown.kind,'unknown');
 const dry=EA.vapourConeState({mach:.98,qPa:30000,humidity01:.3,ambientTemperatureK:288});
 assert.equal(dry.active,false,'dry air: no cone by habit');
 assert.equal(EA.vapourConeState({mach:.6,qPa:30000,humidity01:.95}).active,false);
 assert.equal(EA.vapourConeState({mach:1.6,qPa:30000,humidity01:.95}).active,false);
 assert.equal(EA.vapourConeState({mach:.98,qPa:600,humidity01:.9,ambientTemperatureK:288}).active,false,
  'weak pressure drop cannot reach dew point');
});

test('161 grid-fin vortices from AoA/q, stowed/destroyed none',()=>{
 const v=EA.vortexState({qPa:30000,mach:.9,aoaDeg:12,deployed:true});
 assert.ok(v.active&&v.circulationM2S>10&&v.lengthM>10);
 assert.ok(EA.vortexState({qPa:30000,mach:.9,aoaDeg:3,deployed:true}).strength<v.strength);
 assert.equal(EA.vortexState({qPa:30000,mach:.9,aoaDeg:12,deployed:false}).active,false);
 assert.equal(EA.vortexState({qPa:30000,mach:.9,aoaDeg:12,deployed:true,destroyed:true}).active,false);
 assert.equal(EA.vortexState({qPa:100,mach:.3,aoaDeg:12,deployed:true}).active,false);
 assert.match(falcon,/gridFinVortex/);assert.match(lunx,/'vortex'/);
});

test('161 canopy inflation q/reefing, collapse/slack/float',()=>{
 assert.equal(EA.canopyState({phase:'main',phaseTimeS:0,qPa:1400}).canopyScale,0);
 const half=EA.canopyState({phase:'main',phaseTimeS:6,qPa:800});
 assert.ok(Math.abs(half.canopyScale-.5)<.02,half.canopyScale);
 const full=EA.canopyState({phase:'main',phaseTimeS:12,qPa:30});
 assert.equal(full.canopyScale,1,'terminal-q mains stay open');
 const vacuum=EA.canopyState({phase:'main',phaseTimeS:12,qPa:0});
 assert.ok(vacuum.canopyScale<.4,'no q: canopy deflates/breathes');
 const splash=EA.canopyState({phase:'main',phaseTimeS:30,qPa:0,
  canopyCollapse:1,floating:true,contact:true});
 assert.equal(splash.canopyScale,0);assert.equal(splash.lineSlack,1);
 assert.equal(splash.floating,true);
 assert.equal(EA.canopyState({phase:'main',phaseTimeS:30,qPa:30,destroyed:true}).canopyScale,0);
 assert.match(guidance,/rv\.canopy=EntryAero\.canopyState/);
 assert.match(lunx,/canopy\.canopyScale/);
});

test('161 splash spray + ground dust from impact velocity/mass',()=>{
 const s=EA.splashState({impactSpeedMps:8,massKg:9500});
 assert.equal(s.radiusM,7);assert.ok(s.sprayHeightM>4&&s.crownStrength>.4);
 assert.ok(EA.splashState({impactSpeedMps:16,massKg:9500}).sprayHeightM>s.sprayHeightM);
 assert.ok(EA.splashState({impactSpeedMps:8,massKg:19000}).energyJ>s.energyJ*1.9);
 assert.ok(EA.splashState({impactSpeedMps:8,massKg:9500,contactAgeS:6}).sprayHeightM<s.sprayHeightM,
  'crown dissipates with contact age');
 const g=EA.groundImpactState({impactSpeedMps:60,massKg:9500});
 assert.ok(g.active&&g.dustRate>0&&g.debrisCue>0);
 assert.equal(g.soilKind,'unknown');
 assert.equal(EA.groundImpactState({impactSpeedMps:1,massKg:9500}).active,false);
 assert.match(lunx,/spray/);assert.match(lunx,/'dust'/);
});

test('161 spine effects/recorder carry entry-aero; one program, precompile, LOD, budget',()=>{
 const cap=Components.createAssembly('capsule','capsule');
 Components.stepAssembly(cap,{altitudeM:70000,densityKgM3:1e-4,speedMps:7800,
  qPa:3042,heatWm2:6e5,aoaDeg:12,orientation:'shield'},1);
 const snap=Spine.snapshot({elapsed:10,speedRel:7800,
  air:{h:70000,rho:1e-4,q:3042,heat:6e5,speed:7800},
  componentSummaries:{capsule:Components.summary(cap)}});
 const eff=Spine.effects(snap);
 assert.ok(eff.entryAero.byAssembly.capsule.shockGlow>.5);
 assert.equal(eff.entryAero.humidityKind,'unknown');
 assert.equal(eff.entryAero.vapourCone.active,false);
 const rec=Spine.recorder(snap);
 assert.ok(rec.entryAero.maxShockGlow>.5&&rec.entryAero.blackout);
 const fam=Spine.PROGRAM_FAMILIES.find(f=>f.id==='entry-aero-family-shared');
 assert.ok(fam&&fam.route==='pad-settle');
 const b=EA.budgetReport();
 assert.equal(b.programs,1);assert.equal(b.fpsClaim,null);
 assert.match(b.precompile,/pad-settle/);
 assert.equal(EA.lodForAngularSize(800).detail,'full');
 assert.equal(EA.lodForAngularSize(30).detail,'far');
 assert.match(r('universe-entry-aero.js'),/Visualize \(MIT/);
 assert.match(app,/aeroRig/);assert.match(lunx,/precompileObjects.*aeroRig/s);
 assert.match(rv,/ablation_particles/);
});

const buildStamp=r('universe-build.js').match(/var STAMP = '(20[0-9-]+deep-local-[^']+)'/)[1];
test('161 separation, load order, stamp',()=>{
 assert.ok(shell.includes('universe-entry-aero.js?v='+buildStamp));
 assert.match(r('simulation.html'),/universe-entry-aero\.js/);
 assert.doesNotMatch(r('observation.html'),/universe-entry-aero\.js/);
 assert.doesNotMatch(r('observation-app.js'),/UniverseEntryAero/);
 const iPlume=shell.indexOf('universe-plumes.js'),
  iAero=shell.indexOf('universe-entry-aero.js'),
  iComp=shell.indexOf('universe-components.js');
 assert.ok(iPlume<iAero&&iAero<iComp,'spine/plumes -> entry-aero -> components');
 assert.match(r('universe-flight-worker.js'),/universe-entry-aero\.js/);
 assert.match(shell,/var TOTAL=79,/); /*162 cutaway script*/
 assert.match(r('simulation.html'),/var TOTAL=70,/);
});
