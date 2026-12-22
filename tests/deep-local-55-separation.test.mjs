import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-55: dead catalogue scene construction removed from
 * Simulation. At deep-local-54 the catalogue `scene` was still built
 * there (via UniverseSimulationWorld.createScene) holding only an
 * ambient + point light: solarGroup/sky/exo/deep/milky/stars/cosmic/
 * craft groups were all sim-skipped, animate never rendered it
 * (destination/surface frames or hold), and flight lighting is
 * destinationScene/surfScene's own. Now scene/sunLight are null in
 * Simulation; Observation/legacy construction is byte-for-byte the
 * same behaviour. Honest limit: surfScene + destinationScene remain
 * (2 flight scenes, metre tangent + eye-relative km) — not unified. */
test('deep-local-55 catalogue scene + lights not constructed in Simulation',()=>{
 const app=read('app.js');
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */) /* deep-local-65 tranches */ /* deep-local-61 tranches */; // marker tranches untouched
 const line=pred=>{const l=app.split('\n').find(pred);assert.ok(l,'line found');return l};
 const sceneLine=line(l=>l.startsWith('var scene='));
 const ambientLine=line(l=>l.includes('AmbientLight(0x334155'));
 const sunLine=line(l=>l.startsWith('var sunLight='));
 assert.match(sceneLine,/isSimulationEntry\(\)\?null:new THREE\.Scene\(\)/);
 assert.ok(!app.includes('_simWorld.createScene(THREE)'),'catalogue scene factory call gone');
 // Behavioural: run the real statements under both entry locks.
 for(const sim of [true,false]){
  const built=[];
  class Fake{constructor(...a){built.push(this.constructor.name);this.args=a;this.children=[]}
   add(o){this.children.push(o)}}
  const THREE={Scene:class extends Fake{},Color:class extends Fake{},
   FogExp2:class extends Fake{},AmbientLight:class extends Fake{},
   PointLight:class extends Fake{}};
  const ctx=vm.createContext({THREE,isSimulationEntry:()=>sim,console});
  vm.runInContext(sceneLine+'\n'+ambientLine+'\n'+sunLine,ctx);
  if(sim){
   assert.equal(ctx.scene,null);assert.equal(ctx.sunLight,null);
   assert.deepEqual(built,[],'zero scene/light constructions in Simulation');
  }else{
   assert.ok(ctx.scene instanceof THREE.Scene);
   assert.equal(ctx.scene.background.args[0],0x02030a);
   assert.equal(ctx.scene.fog.args[0],0x02030a);
   assert.equal(ctx.scene.fog.args[1],0.00004);
   assert.equal(ctx.scene.children.length,2); // ambient + sun point light
   assert.ok(ctx.scene.children[0] instanceof THREE.AmbientLight);
   assert.equal(ctx.sunLight,ctx.scene.children[1]);
   assert.deepEqual(ctx.sunLight.args,[0xfff2cc,3.2,0,0]);
  }
 }
});
test('deep-local-55 remaining scene derefs null-safe; flight scenes kept',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 for(const b of [sim,obs]){assert.ok(!b.includes('@world:'));new vm.Script(b);} // bundles parse
 for(const b of [app,sim,obs]){
  assert.ok(b.includes('var scene=isSimulationEntry()?null:new THREE.Scene()'));
  if(b!==sim)assert.ok(b.includes('if(parent||scene)(parent||scene).add(l)')); // orbitPoints (deep-local-75 tranche2 Observation-only)
  else assert.ok(b.includes('var orbitPoints=function(){return null};'));
  if(b!==sim)assert.ok(b.includes('if(scene){const seen=new Set(),stack=[scene]')); /* deep-local-97 bounded freeze census */ // freeze census (deep-local-73 freezeObs Observation-only; Simulation stub)
  assert.ok(b.includes("typeof scene!=='undefined'&&scene)observatoryRoots.push(scene)")); // residency census already truthy-guarded
 }
 // Freeze census behaviour with scene=null (Simulation): honest zero.
 const i=app.indexOf('var census=function()');assert.ok(i>=0);
 const ctx=vm.createContext({scene:null,console});
 vm.runInContext(app.slice(i,app.indexOf('};};',i)+4),ctx);
 assert.deepEqual({...ctx.census()},{total:0,auto:0,truncated:0,sharedSkipped:0});
 // Flight scenes untouched: surface + destination still constructed
 // via the Simulation world factory in the Simulation bundle.
 assert.ok(sim.includes('_simF.createScene(THREE,{background:0x000000,fog:null})'));
 assert.ok(sim.includes('var worldScene=_simF?_simF.createScene')); /* deep-local-157 one world scene */
 assert.ok(sim.includes('worldAmbient=new THREE.AmbientLight')); // one rig ambient kept (157)
 // Animate still never renders the catalogue scene in Simulation.
 assert.ok(app.includes('hold last Simulation frame — observatory scene/camera never render in Simulation'));
 // Observation keeps its catalogue groups/render path.
 assert.ok(obs.includes('if(solarGroup)scene.add(solarGroup)')&&obs.includes('renderer.render(scene,camera)'));
});
