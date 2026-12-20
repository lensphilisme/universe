import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const r=f=>fs.readFileSync(f,'utf8');
/* deep-local-80 shared-core tranches (local only). Audit of the
   unmarked remainder of app.js: 123 @world blocks / 747,007 B marked
   of 1,222,592 B before this batch; the unmarked ~475 KB is mostly
   genuinely shared scene/surface/destination/animate/anticipate
   code. Only exact tranches below were marked — no behaviour change
   in either world (stubs reproduce the other world's prior state). */
test('deep-local-80 @world tranches stripped to stubs in the other world',()=>{
 const app=r('app.js'),obs=r('observation-app.js'),sim=r('simulation-app.js');
 assert.ok((app.match(/@world:/g)||[]).length>=128,'marker count');
 for(const name of ['measuredAsteroidRecs','MODEL_NOTES','FREE_LAND_SPOTS','evictObservatoryBaseTextures','physicalObserverState'])
  assert.ok(app.includes('deep-local-83')&&app.includes(name),name+' marker');
 /* Observation-only bodies never ship in Simulation */
 for(const s of ['assets/shape/asteroids.json','Mare Imbrium','warm electronics box']){
  assert.ok(obs.includes(s),'observation keeps '+s);
  assert.ok(!sim.includes(s),'simulation stripped '+s);
 }
 assert.ok(sim.includes('var measuredAsteroidRecs=[];'));
 assert.ok(sim.includes('var MODEL_NOTES={};'));
 assert.ok(sim.includes('var FREE_LAND_SPOTS={};'));
 /* Simulation-only bodies never ship in Observation */
 for(const s of ['observatory-eviction','analytical circular orbit']){
  assert.ok(sim.includes(s),'simulation keeps '+s);
  assert.ok(!obs.includes(s),'observation stripped '+s);
 }
 assert.ok(obs.includes('var evictObservatoryBaseTextures=function(){return 0};'));
 assert.ok(obs.includes('var physicalObserverState=function(){return null};'));
 /* Shared exposures/callers survive in both worlds */
 for(const b of [obs,sim]){
  assert.ok(b.includes('observerState:physicalObserverState'),'UniverseSimulation exposure');
  assert.ok(b.includes('evictObservatory:evictObservatoryBaseTextures'),'UniverseBaseTextures exposure');
 }
});
test('deep-local-80 road-materials/site-grade excluded from Observation only',()=>{
 const man=JSON.parse(r('observation/manifest.json'));
 for(const f of ['universe-road-materials.js','universe-site-grade.js'])
  assert.ok(man.excludeScripts.includes(f),f+' excluded');
 const obsPage=r('observation.html'),simPage=r('simulation.html');
 for(const f of ['universe-road-materials.js','universe-site-grade.js']){
  assert.ok(!obsPage.includes('src="'+f),'observation page drops '+f);
  assert.ok(simPage.includes('src="'+f),'simulation page keeps '+f);
  assert.ok(fs.statSync(f).size>0,f+' still on disk for Simulation');
 }
 /* Inertness evidence: the only install() caller is lunx-assets.js
    (already Simulation-only); every shared reader is gated on
    site-grade state only install() creates, or optional-chained. */
 assert.ok(r('lunx-assets.js').includes('UniverseSiteGrade.install'));
 assert.ok(JSON.parse(r('observation/manifest.json')).excludeScripts.includes('lunx-assets.js'));
 assert.match(r('universe-road-materials.js'),/const s=group\.userData\.siteGrade,st=s\?\.realism[\s\S]{0,120}if\(!st\|\|st\.grassReady/,'grass gated on install-created realism');
 assert.match(r('universe-terrain.js'),/cfg\?\.siteGrade\?\.ready\?window\.UniverseSiteGrade\.height\(cfg\.siteGrade\.zones,x,z,y,GUARD\):y/,'height gated on ready, null cfg safe (deep-local-101)');
 assert.match(r('universe-terrain.js'),/window\.UniverseRoadMaterials\?\.grass/,'grass call optional');
 assert.match(r('universe-site-grade.js'),/if\(!s\.ready\)return;/,'applyMesh no-ops before install');
});
