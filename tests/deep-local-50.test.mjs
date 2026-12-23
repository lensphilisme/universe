import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-50 own DOM/manifests, observatory construction skipped, factory material',()=>{
 const sim=read('simulation.html'),obs=read('observation.html'),app=read('app.js');
 for(const id of ['entryPicker','destPicker','travelOv','transitHud','atmoEntry','topstack','infoPanel','telemetry','surfaceHudControls'])assert.ok(!sim.includes(`id="${id}"`),id);
 for(const id of ['entryPicker','launchBtns','launchHud','lcCueBanner'])assert.ok(!obs.includes(`id="${id}"`),id);
 assert.ok(sim.includes('simulation.webmanifest')&&obs.includes('observation.webmanifest'));
 assert.ok(JSON.parse(read('simulation.webmanifest')).start_url.includes('simulation.html'));
 assert.ok(app.includes("['earth','mars','jupiter'].includes(p.id)"));
 assert.ok(app.includes('Simulation registers no catalogue pickables/labels'));
 assert.ok(app.includes('baseMaterial:mesh.isMesh?mesh.material:null'));
 assert.ok(app.includes('dispose Simulation-owned clones'));
 assert.ok(read('universe-build.js').includes('2026-12-23-deep-local-186'));
 for(const g of ['exo builder skipped','deep builder skipped','milky builder skipped','nearby-stars builder skipped','cosmic builder skipped','exo systems skipped','helio/oort/ism builders skipped','no OrbitControls constructed in Simulation','Simulation own scene','Simulation own camera'])assert.ok(app.includes(g),g);
 for(const f of ['universe-labels.js','universe-human.js','universe-cockpit.js','universe-cockpit3d.js','universe-missions.js','universe-cockpit.css'])assert.ok(!sim.includes(f),f);
 assert.ok(sim.includes('universe-simulation-world.js')&&!obs.includes('universe-simulation-world.js'));
 const world=read('universe-simulation-world.js');assert.ok(world.includes('createControls')&&!world.includes('OrbitControls('));
 assert.ok(app.includes('locked world boots itself'));assert.ok(app.includes('asteroids observatory-only'));assert.ok(app.includes('eclipse diagram observatory-only'));
});
