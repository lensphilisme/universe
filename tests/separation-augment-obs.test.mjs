import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const require=createRequire(import.meta.url);
/* Separation augment tranche (local only, no stamp bump): one-world
   Observation functions out of shared cores via the register/augment
   pattern. Caller audit before the move:
   - realism phaseAngleDeg/travelPlan: sole app.js caller startRealTravel
     (@world:observation-marked); deps BODIES/separationKm/orbitBounds/
     angularDiameterDeg are core API.
   - env shadowOccludersFor (+shadowPotential, its only helper): sole
     app.js caller updateShadowUniforms (@world:observation-marked);
     shadowCanReach/pointShadowFactor stay core (point factor both worlds).
   - sim applyManeuverNode/rocketDeltaV: sole caller was
     universe-retarget.js; deep-local-98 retired the augment with it
     (zero callers either world, Node tests only).
   Not tranched: shedResident (closure over tile-instance state),
   flight-recorder seal (internal, recorder loads in both worlds),
   terrain mountTiles/sampleGrid (internal to apply/sample, both worlds),
   rigid-body (large, Simulation core). */
const SPLITS=[
 {core:'universe-realism.js',aug:'universe-realism-observation.js',key:'UniverseRealism',
  moved:['phaseAngleDeg','travelPlan'],kept:['BODIES','separationKm','orbitBounds','illuminatedFraction']},
 {core:'universe-env.js',aug:'universe-env-observation.js',key:'UniverseEnv',
  moved:['shadowOccludersFor'],kept:['shadowCanReach','pointShadowFactor','SHADOW_MAX_OCCLUDERS']},
];
test('augment: core alone lacks moved exports, augment registers them (vm)',()=>{
 for(const s of SPLITS){
  const ctx={console,setTimeout,clearTimeout};ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(read(s.core),ctx);
  const api=ctx[s.key];assert.ok(api,s.key+' core installs');
  for(const k of s.moved)assert.equal(api[k],undefined,`${s.core} core must not ship ${k}`);
  for(const k of s.kept)assert.notEqual(api[k],undefined,`${s.core} core keeps ${k}`);
  vm.runInContext(read(s.aug),ctx);
  for(const k of s.moved){
   assert.notEqual(api[k],undefined,`${s.aug} registers ${k}`);
   assert.ok(!read(s.core).includes('function '+k+'('),s.core+' definition gone: '+k);
   assert.ok(read(s.aug).includes('function '+k+'('),s.aug+' definition present: '+k);
  }
 }
 assert.ok(!read('universe-env.js').includes('function shadowPotential('));
 assert.ok(read('universe-env-observation.js').includes('function shadowPotential('));
});
test('augment: Node require of each core yields full API, golden values',()=>{
 const R=require('../universe-realism.js');
 assert.equal(R.phaseAngleDeg([1,2,3],[4,5,6],null),9.274499806697392);
 const p=R.travelPlan('moon','earth',1,{distanceKm:384400,arrivalDistanceKm:20000});
 assert.equal(p.durationSec,12146.666666666666);
 assert.deepEqual(p.sample(.5),{t:.5,remainingKm:202200,surfaceRemainingKm:195829,
  travelledKm:182200,apparentDeg:3.611195228246958,phase:'cruise'});
 const p2=R.travelPlan('earth','mars',1,{positions:{earth:[0,0,0],mars:[1e8,0,0]}});
 assert.equal(p2.arrivalDistanceKm,10168.5);assert.equal(p2.source,'current calculated positions');
 const E=require('../universe-env.js'),AU=149597870.7;
 assert.deepEqual(E.shadowOccludersFor(
  {id:'moon',centreKm:[AU+384400,0,0],radiusKm:1737.4},
  [{id:'earth',centreKm:[AU,0,0],radiusKm:6371}],4).map(o=>o.id),['earth']);
 assert.deepEqual(E.shadowOccludersFor(
  {id:'moon',centreKm:[AU,384400,0],radiusKm:1737.4},
  [{id:'earth',centreKm:[AU,0,0],radiusKm:6371}],4),[]);
 const S=require('../universe-sim.js');
 /* deep-local-98: dead sim augment retired, not Node-preserved */
 assert.equal(S.rocketDeltaV,undefined);
 assert.equal(S.applyManeuverNode,undefined);
 assert.equal(S._registerObservation,undefined);
 assert.equal(typeof S.propellantForDeltaV,'function');
});
test('augment: shell/manifests/generated pages/TOTAL, stamp deep-local-98',()=>{
 const shell=read('tools/shell.html');
 assert.match(shell,/var TOTAL=78,/ /* deep-local-159 spine script */); /* 71 - sim-observation retired */
 const order=f=>shell.indexOf('src="'+f);
 for(const s of SPLITS){
  assert.ok(order(s.aug)>order(s.core),s.aug+' after core in shell');
  assert.ok(shell.includes('src="'+s.aug+'?v=2026-12-22-deep-local-180"'),s.aug+' same stamp, no bump');
 }
 const simMan=JSON.parse(read('simulation/manifest.json'));
 const obsMan=JSON.parse(read('observation/manifest.json'));
 const sim=read('simulation.html'),obs=read('observation.html');
 for(const s of SPLITS){
  assert.ok(simMan.excludeScripts.includes(s.aug),s.aug+' excluded from Simulation');
  assert.ok(!obsMan.excludeScripts.includes(s.aug),s.aug+' kept in Observation');
  assert.ok(!sim.includes('src="'+s.aug),'simulation page drops '+s.aug);
  assert.ok(obs.includes('src="'+s.aug),'observation page keeps '+s.aug);
  for(const page of [sim,obs])assert.ok(page.includes('src="'+s.core),'both worlds keep core '+s.core);
 }
 assert.match(sim,/var TOTAL=69,/ /* deep-local-159 spine script */); /* shell 71 - 9 sim excludes (sim-observation retired) */
 assert.match(obs,/var TOTAL=35,/); /* shell 70 - 35 obs excludes */
});
test('augment: sole callers are Observation-side (source audit)',()=>{
 const app=read('app.js');
 /* travel/phase callers sit in the @world:observation startRealTravel block */
 const travel=app.slice(app.indexOf('function startRealTravel'),app.indexOf('/*@/world*/',app.indexOf('function startRealTravel')));
 assert.ok(travel.includes('R.travelPlan(')&&travel.includes('R.phaseAngleDeg('));
 assert.equal((app.match(/\.travelPlan\(|\.phaseAngleDeg\(/g)||[]).length,2);
 const shadow=app.slice(app.indexOf('function updateShadowUniforms'),app.indexOf('/*@/world*/',app.indexOf('function updateShadowUniforms')));
 assert.ok(shadow.includes('UniverseEnv.shadowOccludersFor('));
 assert.equal((app.match(/shadowOccludersFor\(/g)||[]).length,1);
 /* deep-local-98: retarget sole caller deleted, then the sim
  * augment itself retired — file, shell tag, manifest exclusion
  * and Node auto-require all gone; app calls neither name. */
 assert.equal(fs.existsSync(new URL('../universe-retarget.js',import.meta.url)),false);
 assert.equal(fs.existsSync(new URL('../universe-sim-observation.js',import.meta.url)),false);
 assert.ok(!read('tools/shell.html').includes('src="universe-sim-observation.js'));
 assert.ok(!JSON.parse(read('simulation/manifest.json')).excludeScripts.includes('universe-sim-observation.js'));
 assert.ok(!read('universe-sim.js').includes("require('./universe-sim-observation.js')"));
 assert.ok(!app.includes('applyManeuverNode(')&&!app.includes('rocketDeltaV('));
});
