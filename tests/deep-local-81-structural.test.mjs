import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const r=f=>fs.readFileSync(f,'utf8');
/* deep-local-81 batch C structural shared split (local only, stamp
   unchanged). Data-table rests are Observation-only; Simulation keeps
   exactly the entries its built bodies/readers reach. CSS id-corpus
   filter strips id rules absent from page+bundle+included scripts. */
test('deep-local-81 marker count and table rests stripped from Simulation',()=>{
 const app=r('app.js'),obs=r('observation-app.js'),sim=r('simulation-app.js');
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */); /* deep-local-83: +8 scratch markers */
 assert.equal((app.match(/@\/world/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */);
 for(const s of ['deep-local-81 PLANETS rest','deep-local-81 TEX rest','deep-local-81 SURF_SITE rest',
  'deep-local-81 SURF_SPIN rest','deep-local-81 ECC_FALLBACK','deep-local-81 keplerPos','deep-local-81 moonDistKm'])
  assert.ok(app.includes(s),s+' marker');
 /* Observation-only table data never ships in Simulation */
 for(const s of ['The fastest planet','saturn_2k.jpg','Sputnik Planitia (approx)','sync:\'saturn\'',
  'phobos:[9379.2292','function keplerPos(el,d)','function moonDistKm()']){
  assert.ok(obs.includes(s),'observation keeps '+s);
  assert.ok(!sim.includes(s),'simulation stripped '+s);
 }
 /* Simulation keeps exactly its reachable entries */
 for(const s of ["{id:'earth'","{id:'mars'","{id:'jupiter'",
  "sun:BASE+'sun_2k.jpg'","earth:BASE+'earth_daymap_2k.jpg'","moon:BASE+'moon_lroc_2k.jpg'",
  "earth:{lat:28.6084","moon:{lat:0.6741","mars:{lat:18.4447",
  'sun:{w0:84.176','jupiter:{w0:284.95','mars:{w0:176.049863','moon:{w0:38.3213'])
  assert.ok(sim.includes(s),'simulation keeps '+s);
 assert.ok(sim.includes('var ECC_FALLBACK={};'));
 assert.ok(sim.includes('var keplerPos=function(){return new THREE.Vector3()};'));
 assert.ok(sim.includes('var moonDistKm=function(){return 384400};'));
 /* Observation restores full tables before their consumers */
 assert.ok(obs.indexOf('Object.assign(SURF_SITE')<obs.indexOf('Object.freeze(SURF_SITE)'),'SURF_SITE rest before freeze');
 assert.ok(obs.includes('PLANETS=[')&&obs.includes('].concat(PLANETS,['),'PLANETS order restored by concat');
 /* fmtClock chain stays shared: pad-clock note reads it in Simulation */
 assert.ok(sim.includes('function fmtClock()')&&sim.includes('function fmtShortDateTime(ms)'),'fmtClock shared');
});
test('deep-local-81 CSS id-corpus filter strips absent-id rules per world',()=>{
 const simCss=r('simulation.css'),obsCss=r('observation.css'),build=r('tools/build-entries.mjs');
 /* superseded post-84: structural evidence replaces token corpus
  * (see tests/css-world-separation.test.mjs); outcomes below hold */
 assert.ok(build.includes('CSS separation audit (post deep-local-84)'));
 /* universe-ui-ux.js is Simulation-excluded: its created ids lose rules there, keep them in Observation */
 for(const id of ['#bubbleRail','#chromeHide','#controlsShow','#orbitShow']){
  assert.ok(!simCss.includes(id+'{')&&!simCss.includes(id+' '),id+' stripped from simulation.css');
  assert.ok(obsCss.includes(id),'observation.css keeps '+id);
 }
 /* walkthrough/lunx/trajectory ids are Observation-absent */
 for(const id of ['#wtSheet','#wtInfo','#launchProgressPanel','#trajectoryMapPanel','#dragonKitControls']){
  assert.ok(!obsCss.includes(id+'{')&&!obsCss.includes(id+' '),id+' stripped from observation.css');
  assert.ok(simCss.includes(id),'simulation.css keeps '+id);
 }
 /* shell-removed ids stay stripped even when a bundle string mentions them */
 assert.ok(!simCss.includes('#destPicker'),'destPicker stripped from simulation.css');
});
