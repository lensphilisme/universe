import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const require=createRequire(import.meta.url);
/* deep-local-82 batch A (local only, stamp stays deep-local-80):
   both-world scripts split by world following the physics/guidance
   register pattern. Caller audit before the split:
   - anticipate flight exports: every app.js caller sits inside an
     @world:simulation block (watchdog/state/preflight 3252, handoff
     staging 3399, heavy decisions 6900, destination prebuild 7504);
     destinationPrebuildIds additionally method-guarded. Shared
     schedulers/tile+heavy admission stay core (earth-tiles and
     runtime promotionAllowed read them in both worlds).
   - runtime shader/shadow/warmup/pose: every app.js caller is
     @world:simulation-marked AND method-guarded
     (UniverseRuntime?.shaderProgramKey etc.).
   - realism PLACES/resolveSegmentCollision: sole app.js callers are
     @world:observation-marked (free-landing spots, observatory
     camera collision); PLACES read is R.PLACES-guarded.
   Node require of a core auto-loads its sibling augment, so the
   full pre-split API is present for existing tests. */
const SPLITS=[
 {core:'universe-anticipate.js',aug:'universe-anticipate-flight.js',key:'UniverseAnticipate',
  moved:['signals','assess','idleWindow','heavyLoadDecision','preflight','residentTarget','admission','createWatchdog','isBurstPhase','handoffPlan','destinationPrebuildIds'],
  kept:['LEVELS','destinationActivationBudget','createBudgetQueue','runStaged','createProgramLedger','createHeavyWindow','tileAdmissionDecision','heavyAdmissionDecision','frameCredit','createInterruptionGuard','createWakeLockGuard']},
 {core:'universe-runtime.js',aug:'universe-runtime-flight.js',key:'UniverseRuntime',
  moved:['createPoseSmoother','createShaderWarmup','shaderProgramKey','shadowDepthKey','shadowDepthMaterial','shadowDepthProxies','volumeResidency','prefetchScore','boundedStep','createShadowCadence'], /* deep-local-83: last four sim-only */
  kept:['createGovernor','createResolutionGovernor','createTextureQueue','createBaseTextureScheduler','createSharedTextureRegistry','promotionAllowed','queueTexture','terrainFetch','quality','report']},
 {core:'universe-realism.js',aug:'universe-realism-observation.js',key:'UniverseRealism',
  moved:['PLACES','resolveSegmentCollision','phaseAngleDeg','travelPlan'], /* deep-local-85 */
  kept:['BODIES','destinations','clampAltitude','jumpStep','sampleGlobalDem','localPatch','surfaceGeo']},
 {core:'universe-env.js',aug:'universe-env-observation.js',key:'UniverseEnv', /* deep-local-85 */
  moved:['shadowOccludersFor'],
  kept:['shadowCanReach','pointShadowFactor','patchBodyMaterial','SHADOW_MAX_OCCLUDERS']},
 {core:'universe-realism.js',aug:'universe-realism-flight.js',key:'UniverseRealism',
  moved:['landingHazards'],kept:['BODIES','localPatch','localSurveyCoverage']},
];
test('81 core alone lacks moved exports, augment registers them (vm, no require)',()=>{
 for(const s of SPLITS){
  const ctx={console,setTimeout,clearTimeout};ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(read(s.core),ctx);
  const api=ctx[s.key];assert.ok(api,s.key+' core installs');
  for(const k of s.moved)assert.equal(api[k],undefined,`${s.core} core must not ship ${k}`);
  for(const k of s.kept)assert.notEqual(api[k],undefined,`${s.core} core keeps ${k}`);
  vm.runInContext(read(s.aug),ctx);
  for(const k of s.moved)assert.notEqual(api[k],undefined,`${s.aug} registers ${k}`);
  /* Moved definitions live only in the augment source. */
  for(const k of s.moved){
   if(k==='PLACES')continue;
   assert.ok(!read(s.core).includes('function '+k+'('),s.core+' definition gone: '+k);
   assert.ok(read(s.aug).includes('function '+k+'('),s.aug+' definition present: '+k);
  }
 }
 assert.ok(!read('universe-realism.js').includes('const PLACES=['));
 assert.ok(read('universe-realism-observation.js').includes('const PLACES=['));
});
test('81 Node require of each core still yields the full API + behaviour',()=>{
 const A=require('../universe-anticipate.js');
 assert.equal(A.assess({mobile:true,totalMiB:1200,programs:160}).level,'pressure');
 assert.deepEqual(A.destinationPrebuildIds('moon',[],['earth','sun','moon']),['earth','sun','moon']);
 assert.equal(A.handoffPlan({mobile:true}).staged,true);
 assert.equal(typeof A.createWatchdog,'function');
 const R=require('../universe-runtime.js');
 assert.match(R.shaderProgramKey({geometry:{attributes:{position:1}}},{type:'M',side:0}),/mesh\|.*\|M\|0\|/);
 assert.equal(typeof R.createShaderWarmup,'function');
 const pose=R.createPoseSmoother();
 assert.deepEqual(pose.sample([1,2],0,0.016,1),[1,2]);
 const Re=require('../universe-realism.js');
 assert.ok(Re.PLACES.some(p=>p.id==='ksc'));
 assert.ok(Re.resolveSegmentCollision([-5,0,0],[5,0,0],[{center:[0,0,0],radius:1}]).hit);
 assert.deepEqual(Re.resolveSegmentCollision([0,5,0],[0,6,0],[{center:[0,0,0],radius:1}]).position,[0,6,0]);
});
test('81 augments load only in their world (shell, manifests, generated pages)',()=>{
 const shell=read('tools/shell.html');
 assert.match(shell,/var TOTAL=78,/ /* deep-local-159 spine script */); /* sim-observation retired */
 const order=f=>shell.indexOf('src="'+f);
 for(const s of SPLITS){
  assert.ok(order(s.core)>=0&&order(s.aug)>order(s.core),s.aug+' after core in shell');
  assert.ok(shell.includes('src="'+s.aug+'?v=2026-12-23-deep-local-186"'),s.aug+' stamp');
 }
 const obsMan=JSON.parse(read('observation/manifest.json'));
 const simMan=JSON.parse(read('simulation/manifest.json'));
 for(const f of ['universe-anticipate-flight.js','universe-runtime-flight.js','universe-realism-flight.js']){
  assert.ok(obsMan.excludeScripts.includes(f),f+' excluded from Observation');
  assert.ok(!simMan.excludeScripts.includes(f),f+' kept in Simulation');
 }
 for(const f of ['universe-realism-observation.js','universe-env-observation.js']){
  assert.ok(simMan.excludeScripts.includes(f),f+' excluded from Simulation');
  assert.ok(!obsMan.excludeScripts.includes(f),f+' kept in Observation');
 }
 const obs=read('observation.html'),sim=read('simulation.html');
 for(const f of ['universe-anticipate-flight.js','universe-runtime-flight.js','universe-realism-flight.js']){
  assert.ok(!obs.includes('src="'+f),'observation page drops '+f);
  assert.ok(sim.includes('src="'+f),'simulation page keeps '+f);
 }
 for(const f of ['universe-realism-observation.js','universe-env-observation.js']){
  assert.ok(obs.includes('src="'+f),'observation page keeps '+f);
  assert.ok(!sim.includes('src="'+f),'simulation page drops '+f);
 }
 for(const f of ['universe-anticipate.js','universe-runtime.js','universe-realism.js','universe-env.js','universe-sim.js'])
  for(const page of [obs,sim])assert.ok(page.includes('src="'+f),'both worlds keep core '+f);
 assert.match(obs,/var TOTAL=35,/);
 assert.match(sim,/var TOTAL=69,/ /* deep-local-159 spine script */);
});
