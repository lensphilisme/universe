import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const sim=fs.readFileSync('simulation-app.js','utf8'),obs=fs.readFileSync('observation-app.js','utf8'),app=fs.readFileSync('app.js','utf8');
test('deep-local-69 audit bugs',()=>{
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */);new vm.Script(sim);new vm.Script(obs);
 assert.ok(app.includes("if(!window.UniverseTerrain||!UniverseTerrain.apply){_fail();return;}"));
 assert.ok(app.includes("classList.remove('surfacing','surf-open','entering')"));
 const rd=app.slice(app.indexOf('function renderDestinationFrame()'));assert.ok(rd.indexOf('if(!S.view.destinationView)return false')<rd.indexOf("selectWorldKind('destination')")); /* deep-local-157 null view must not corrupt scene state */
 assert.ok(!app.includes('_apprCentre=')&&!app.includes('S.view.approachView')); /* deep-local-101 approach camera/centre excised, not null-guarded */
 assert.ok(!app.includes('!Array.isArray(o.material)'));assert.ok(app.includes('o.material.map(_simMat)'));
 assert.ok(app.includes('syncClockUI._eff===undefined')&&app.includes('function _mlc(id)'));
 const mlc=app.slice(app.indexOf('function measureLabelClear()'),app.indexOf('function chainVisible'));assert.ok(!mlc.includes('getElementById'));
 assert.ok(app.includes('_orbitState:state')&&app.includes('st.rendezvous){st=makeOrbitState'));
 assert.ok(fs.readFileSync('universe-simulation-world.js','utf8').includes('material.map(function(x)'));
});
test('deep-local-69 tranches Earth/heavy/collision/exit',()=>{
 for(const s of ['async function waitHeavyWindow','function heavyHeartbeat','function releaseHeavyWindow','makeExhaust','var padDisc=new THREE.Group(),mount2=' /*162 code anchor: bundle comments stripped*/,'g.userData.launch={falcon'])assert.ok(sim.includes(s)&&!obs.includes(s),s);
 for(const s of ['function prepExitFlight(reg)','buildSolidBodies(){\n solidBodies=','enforceBodyCollisions(prevPos)','lastPickedOrbitKm[cfgC.id]'])assert.ok(obs.includes(s)&&!sim.includes(s),s);
 assert.ok(obs.includes('var waitHeavyWindow=async function(){}'));
 assert.ok(sim.includes('function prepExitFlight(){}'));
});
