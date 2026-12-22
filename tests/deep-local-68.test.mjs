import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const sim=fs.readFileSync('simulation-app.js','utf8'),obs=fs.readFileSync('observation-app.js','utf8'),app=fs.readFileSync('app.js','utf8');
test('deep-local-68 T3b cabin/Draco/cameraOrbit + setMode legend split',()=>{
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */);new vm.Script(sim);new vm.Script(obs);
 // setMode legend observation-only, sim launch stub
 for(const s of ['Observable Solar System',"legendEl=document.getElementById('legend')",'◉ OBSERVATORY','function setMode(m)'])assert.ok(!sim.includes(s),s+' in sim');
 for(const s of ['Observable Solar System','function setMode(m)'])assert.ok(obs.includes(s),s+' missing obs');
 assert.ok(sim.includes("m!=='launch'")&&sim.includes('enterLaunchPad()'));
 assert.ok(sim.includes('var hintEl=null,legendEl=null'));
 // T3b cabin helper simulation-only
 assert.ok(sim.includes('function destinationCabinCamera()')); /* deep-local-155 metres */
 assert.ok(sim.includes('destinationReturnModel.draco'));
 assert.ok(!obs.includes('destinationReturnModel.draco'));
 assert.ok(!obs.includes('UniverseCabinHero'));
 assert.ok(obs.includes('var destinationCabinCamera=function(){return false}'));
 assert.ok(sim.includes('const cabinView=destinationCabinCamera()'));
 assert.ok(obs.includes('const cabinView=destinationCabinCamera()'));
});
test('deep-local-68 T3b drag/cabinPass + Space button',()=>{
 assert.ok(sim.includes('function destinationCraftCameraKind(f)'));
 assert.ok(sim.includes('function launchCabinPass(name)'));
 assert.ok(!obs.includes('CABIN_VIEWS'));
 assert.ok(!obs.includes('.cameraOrbit'));
 assert.ok(obs.includes('var destinationCraftCameraKind=function(){return null}'));
 assert.ok(app.includes('INPUT|SELECT|TEXTAREA|BUTTON|A'));
});
