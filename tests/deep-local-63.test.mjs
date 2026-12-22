import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-63 metre Step B equivalence',()=>{
 /* deep-local-155: Step B metre locals are now world metres under an
  * identity root; stars are a fixed metre shell, not counter-scaled. */
 const app=read('app.js');
 assert.ok(!app.includes('applyDestRoot'));
 assert.ok(!/worldRoot\.scale\.(set|setScalar)/.test(app),'one root never scaled (157)');
 assert.ok(app.includes('destinationStars.scale.setScalar(DEST_STAR_SCALE)'),'fixed star shell scale once');
 assert.ok(!app.includes('group.scale.setScalar(unit/1000)'));
 assert.ok(!app.includes('patch.mesh.scale.setScalar(unit/1000)'));
 assert.ok(app.includes('multiplyScalar(20.6)'),'camera offset metres');
 assert.ok(app.includes('worldRoot.position.set(-_destOriginM[0]'),'root offset only');
 assert.ok((read('universe-physical-atmosphere.js')+read('universe-physical-atmosphere-flight.js')).includes('unitsPerKm/_ps'));
});
test('deep-local-63 tranches + cockpit out of Observation',()=>{
 const sim=read('simulation-app.js'),obs=read('observation-app.js'),obsH=read('observation.html');
 assert.equal((read('app.js').match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */); /* deep-local-65 tranches */
 assert.ok(!sim.includes('labelPlacedPool=labelPlacedPool')&&sim.includes('function updateLabels(){hideAllLabels()'));
 assert.ok(obs.includes('function updateLabels(){'));
 assert.ok(!obs.includes('gate-ringwrap'),'gate body out of obs');
 assert.ok(sim.includes('gate-ringwrap'));
 assert.ok(!obsH.includes('cockpit'),'no cockpit obs page');
 assert.ok(!obsH.includes('universe-cockpit'));
 new vm.Script(sim);new vm.Script(obs);
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-176'));
});
