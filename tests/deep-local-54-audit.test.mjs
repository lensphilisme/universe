import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('audit: enterOrbit/startRealTravel never deref Observation-only DOM',()=>{
 const app=read('app.js'),sim=read('simulation.html');
 for(const id of ['orbitDistLabel','orbitLand','physicalDeorbit','travelTxt','travelOv','orbitCtl'])
  assert.ok(!sim.includes(`id="${id}"`),id+' absent in Simulation');
 for(const bad of ["getElementById('orbitDistLabel').textContent",
  "getElementById('orbitLand').hidden",
  "getElementById('travelTxt').textContent",
  "if(txt._txt!==_rt)",
  "ov.hidden=true;ctl.hidden=true"])
  assert.ok(!app.includes(bad),bad);
 assert.ok(app.includes("else if(deorbitButton&&deorbitButton.parentElement)"));
 // cinematic travel is Observation-only code now (tranche 16)
 const simApp=read('simulation-app.js'),obsApp=read('observation-app.js');
 assert.ok(!simApp.includes('function startRealTravel(from'));
 assert.ok(simApp.includes('var startRealTravel=function(){return false}'));
 assert.ok(obsApp.includes('function startRealTravel(from'));
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */) /* deep-local-65 tranches */; /* deep-local-61 +search +capsule +cabin-bind +lcHud */
});
test('audit: change destination reachable in powered Simulation, picker never',()=>{
 const app=read('app.js');
 assert.ok(app.includes("retarget.hidden=!initial.propulsion;"));
 assert.ok(!app.includes("retarget.hidden=!initial.propulsion||!!opts.launchHandoff"));
 assert.ok(app.includes("if(!_host){box.remove();return false;}"));
 assert.ok(app.indexOf('return openSimDestinationChooser()')<
  app.indexOf("if(window.__UNIVERSE_ENTRY_LOCK==='simulation')return false;"));
 assert.ok(!read('simulation.html').includes('destPicker'));
});
test('audit: wrong-world scripts and CSS classes stripped',()=>{
 const sim=read('simulation.html'),obs=read('observation.html');
 assert.ok(!sim.includes('satellite.min.js'),'SGP4 lib out of Simulation');
 assert.ok(obs.includes('satellite.min.js'));
 assert.ok(!obs.includes('universe-falcon.js'),'Falcon physics out of Observation');
 assert.ok(sim.includes('universe-falcon.js'));
 for(const f of ['universe-gfx.js','universe-stream.js','universe-core.js','universe-scene.js'])
  assert.ok(!sim.includes('src="'+f),f+' out of Simulation');
 for(const f of ['universe-fluid.js','universe-scene-lod.js','universe-scenery-lod.js','universe-vehicle-batch.js'])
  assert.ok(!obs.includes('src="'+f),f+' out of Observation');
 const simCss=read('simulation.css'),obsCss=read('observation.css');
 for(const c of ['.dest-head','.dest-mode','.searchres','.atmo-card'])
  assert.ok(!simCss.includes(c),c+' out of Simulation CSS');
 for(const c of ['.wt-radio','.wt-step','.wt-warn','.surfHint'])
  assert.ok(!obsCss.includes(c),c+' out of Observation CSS');
 assert.ok(simCss.includes('.wt-radio'),'walkthrough CSS kept in Simulation');
 assert.ok(obsCss.includes('.dest-head'),'picker CSS kept in Observation');
 assert.ok(read('tools/build-entries.mjs').includes('absentClass'));
});
test('audit: resonance gate cannot freeze TEI search (+240 epoch)',()=>{
 const phys=read('universe-physics.js')+read('universe-guidance.js');
 const i=phys.indexOf('Resonance break');
 const seg=phys.slice(i,i+2600);
 assert.ok(seg.includes('fall through to the search'));
 assert.ok(!/if\(vrM>=0&&rM<6e6\)\{[\s\S]*?\}\n     \}\n     return \[0,0,0\];/.test(seg),
  'no unconditional return blocking the window search');
 assert.ok(phys.includes('_retShapeTotal'));assert.ok(phys.includes('_retIncDeg<25'),'shape burns inhibited on inclined capture');
 assert.ok(!phys.includes('also RAISES perilune'));
});
