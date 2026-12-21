import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-53 true one-Earth mesh adoption 5 touchpoints',async()=>{
 const app=read('app.js'),world=read('universe-simulation-world.js');
 assert.ok(world.includes('adopt:function(mesh)'));
 assert.ok(app.includes('true one-Earth mesh adoption (T1->T4->T5)'));
 assert.ok(app.includes('_w.adopt(planetRecs.earth.mesh)'));
 assert.ok(app.includes('adoptedEarth:true'));
 assert.ok(app.includes('if(rec.simulationOwned&&!rec.adoptedBody&&!rec.adoptedEarth)walk98(rec.mesh,')); // evict never disposes adopted base; deep-local-98 bounded walk
 assert.ok(app.includes('!r.adoptedBody&&!r.adoptedEarth&&now-(r.lastUsed||0)>20000')); // prune pin
 assert.ok(app.includes("rec.mesh.userData.adoptedEarth")); // spin/scale guard
 assert.ok(app.includes('simulation-one-earth-mesh')); // recorder proof
 assert.ok(app.includes('_w.layers.tiles')); // LOD layers registered
 const {createRequire}=await import('node:module');const W=createRequire(import.meta.url)('../universe-simulation-world.js');
 const w=W.getEarthWrapper();const mesh={userData:{}};
 assert.equal(w.adopt(mesh),mesh);assert.equal(w.adopt({userData:{}}),mesh); // first wins, identity
 w.bind('destination',{mesh});assert.equal(w.identity().sameMesh,true);
});
test('deep-local-53 split app/style worlds',()=>{
 const sim=read('simulation.html'),obs=read('observation.html');
 assert.ok(sim.includes('simulation-app.js')&&sim.includes('simulation.css'));
 assert.ok(obs.includes('observation-app.js')&&obs.includes('observation.css'));
 assert.ok(!sim.includes('observation-app')&&!obs.includes('simulation-app'));
 const scss=read('simulation.css'),ocss=read('observation.css');
 assert.ok(!scss.includes('#transitHud')&&!scss.includes('#destPicker'));
 assert.ok(!ocss.includes('#launchHud')&&!ocss.includes('#launchBtns'));
 assert.ok(scss.length<read('style.css').length&&ocss.length<read('style.css').length);
 assert.ok(read('simulation-app.js').includes("__UNIVERSE_ENTRY_LOCK='simulation'"));
 assert.ok(read('observation-app.js').includes("__UNIVERSE_ENTRY_LOCK='observation'"));
 assert.ok(read('renderer-bootstrap.js').includes('simulation-app.js'));
 assert.ok(read('tools/build-entries.mjs').includes('filterCss'));
 assert.ok(read('universe-build.js').includes('2026-12-21-deep-local-153'));
});
