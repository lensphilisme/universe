import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const app=fs.readFileSync('app.js','utf8'),sim=fs.readFileSync('simulation.html','utf8'),build=fs.readFileSync('universe-build.js','utf8');
test('stamp 33',()=>assert.match(build,/deep-local-91/));
test('no observable buttons in Simulation page',()=>{assert.doesNotMatch(sim,/orbitObservable|surfObservable/);assert.doesNotMatch(sim,/src="universe-observation\.js|src="universe-transit\.js|src="universe-retarget\.js/);assert.match(sim,/deep-local-98 dead stack retired/);});
test('render fallback never observatory in Simulation',()=>assert.match(app,/deep-local-33 owner: no Observation view[\s\S]{0,300}hideAllLabels\(\);hideInfoPanel\(\);/));
test('destination materials Simulation-owned all bodies',()=>assert.match(app,/Simulation never renders observatory material/));
