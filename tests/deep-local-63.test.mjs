import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-63 metre Step B equivalence',()=>{
 for(const rangeKm of [6771,384400,6371]){const unit=100/rangeKm,root=unit/1000;
  for(const m of [24.25,6371000,384400000])assert.ok(Math.abs(root*m-m*unit/1000)<1e-9*m*unit);
  assert.ok(Math.abs(root*(6371*1000)-6371*unit)<1e-9); /* body ratio*1000 local */
  assert.ok(Math.abs(root*(1000/unit)*11000-11000)<1e-9); /* stars counter-scale */
 }
 const app=read('app.js');
 /* deep-local-80: root/star writes routed through the single frame
    writer (same unit/1000 + 1000/unit formulas, proven in
    tests/deep-local-80-frames.test.mjs); no inline writers remain */
 assert.ok(app.includes('applyDestRoot(destRoot,destinationStars)'));
 assert.ok(!app.includes('destRoot.scale.setScalar'));
 assert.ok(!app.includes('destinationStars.scale.setScalar'));
 assert.ok(!app.includes('group.scale.setScalar(unit/1000)'));
 assert.ok(!app.includes('patch.mesh.scale.setScalar(unit/1000)'));
 assert.ok(app.includes('20.6*unit/1000'),'camera eye units unchanged');
 assert.ok(app.includes('destRoot.scale.setScalar(1);destRoot.updateMatrixWorld(true); /* Step B eye frame')===false);
 assert.ok((read('universe-physical-atmosphere.js')+read('universe-physical-atmosphere-flight.js')).includes('unitsPerKm/_ps'));
});
test('deep-local-63 tranches + cockpit out of Observation',()=>{
 const sim=read('simulation-app.js'),obs=read('observation-app.js'),obsH=read('observation.html');
 assert.equal((read('app.js').match(/@world:/g)||[]).length,151 /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */); /* deep-local-65 tranches */
 assert.ok(!sim.includes('labelPlacedPool=labelPlacedPool')&&sim.includes('function updateLabels(){hideAllLabels()'));
 assert.ok(obs.includes('function updateLabels(){'));
 assert.ok(!obs.includes('gate-ringwrap'),'gate body out of obs');
 assert.ok(sim.includes('gate-ringwrap'));
 assert.ok(!obsH.includes('cockpit'),'no cockpit obs page');
 assert.ok(!obsH.includes('universe-cockpit'));
 new vm.Script(sim);new vm.Script(obs);
 assert.ok(read('universe-build.js').includes('2026-12-20-deep-local-150'));
});
