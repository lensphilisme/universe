import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-68 mode in UniverseState S.view.mode',()=>{
 const ctx={};vm.createContext(ctx);vm.runInContext(read('universe-state.js'),ctx);
 const U=ctx.UniverseState,a=U.create(),b=U.create({mode:'launch'});
 assert.equal(a.view.mode,'solar');assert.equal(b.view.mode,'launch');
 a.view.mode='surface';assert.equal(b.view.mode,'launch');
 assert.equal(U.snapshot(a).view.mode,'surface');
 const app=read('app.js');
 assert.equal((app.match(/S\.view\.mode/g)||[]).length,94); /* deep-local-98: -1 dead flight mode read (95 since deep-local-73) */
 assert.ok(!/var mode='solar'/.test(app));
 assert.ok(app.includes('mode:function(){return S.view.mode}'));
 /* shadow guards untouched */
 assert.ok(app.includes("let mode=(win.nowDeg>18"));
 assert.ok(app.includes('var mode=opts.mode'));
});
test('deep-local-68 destination/surface tranches + gaps',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */);
 for(const s of ['function buildSurfaceSights','function buildRealismBar','function observerExactKm'])
  {assert.ok(!sim.includes(s),s+' in sim');assert.ok(obs.includes(s),s+' missing obs');}
 for(const s of ['function physicalGuidanceLabel','function openSimDestinationChooser'])
  {assert.ok(!obs.includes(s),s+' in obs');assert.ok(sim.includes(s),s+' missing sim');}
 assert.ok(!app.includes('...destinationView.offset')); /* G1 bare global */
 assert.ok(app.includes('...S.view.destinationView.offset'));
 assert.ok(sim.includes('siteTags')); /* G2 sim stub hides tags */
 assert.ok(app.includes('function travelOvHidden()')); /* G6 cache sentinel */
 assert.ok(!app.includes("!document.getElementById('travelOv')?.hidden)||window.UniverseTransit"));
 new vm.Script(sim);new vm.Script(obs);
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-182'));
 assert.equal((sim.match(/S\.view\.mode/g)||[]).length,22); /* deep-local-80 measured-asteroid fetch stripped -1 */ /* deep-local-75 tranche2 inSolarMode stripped -11 */ /* deep-local-75 syncClockUI/measureLabelClear stripped -2 */ /* deep-local-73 chainVisible/groupVisibleFor stripped */
 assert.equal((obs.match(/S\.view\.mode/g)||[]).length,89); /* deep-local-98: -1 dead flight mode read */
});
