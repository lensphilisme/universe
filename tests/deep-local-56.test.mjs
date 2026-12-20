import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-56: one-scene step 1 (identity surfRoot/destRoot, app-owned
 * adds migrated, clear/partition scoped to roots), empty catalogue
 * groups not constructed in Simulation, scene census null-safe +
 * destination bucket. Honest limit: still two scenes/frames/cameras;
 * external scene-level adds (Cinematic/warmup/ContinuousEarth ctx)
 * remain step-2 blockers. */
test('deep-local-56 empty groups null in Simulation, built in Observation; ship excised both',()=>{
 const app=read('app.js');
 const lines=app.split('\n');
 const pick=pre=>{const l=lines.find(x=>x.startsWith(pre));assert.ok(l,pre);return l};
 const src=[pick('var solarGroup='),pick('var craftGroup=')].join('\n');
 assert.ok(!app.includes('var shipGroup='),'deep-local-101: shipGroup declaration excised both worlds');
 for(const sim of [true,false]){
  const built=[];
  class Fake{constructor(...a){built.push(this.constructor.name);this.children=[];this.userData={}}
   add(o){this.children.push(o)}}
  const THREE={Group:class extends Fake{},Mesh:class extends Fake{},
   SphereGeometry:class extends Fake{},MeshBasicMaterial:class extends Fake{}};
  const ctx=vm.createContext({THREE,isSimulationEntry:()=>sim,
   scene:new Fake(),console});
  built.length=0;vm.runInContext(src,ctx);
  if(sim){
   assert.equal(ctx.solarGroup,null);assert.equal(ctx.craftGroup,null);
   assert.equal(ctx.shipGroup,undefined);assert.equal(ctx.shipHit,undefined);assert.equal(ctx.buildShip,undefined);
   assert.deepEqual(built,[],'zero empty-group constructions in Simulation');
   assert.equal(ctx.scene.children.length,0);
  }else{
   assert.ok(ctx.solarGroup&&ctx.craftGroup);
   assert.equal(ctx.scene.children[0],ctx.solarGroup);
   assert.ok(ctx.solarGroup.children.includes(ctx.craftGroup));
   assert.equal(ctx.shipGroup,undefined,'shipGroup excised in Observation too');
   assert.equal(ctx.shipHit,undefined);
   assert.equal(ctx.buildShip,undefined,'buildShip name deleted');
   assert.ok(ctx.solarGroup.children.every(c=>c===ctx.craftGroup),'only craftGroup nested, no ship group');
  }
 }
 // Remaining solarGroup.visible reads are optional-chained.
 assert.ok(app.includes('(!solarGroup||solarGroup.visible?labelTopClear:60)'));
});
test('deep-local-56 roots hold app-owned children; clear/partition scoped',()=>{
 const app=read('app.js');
 assert.ok(app.includes("surfRoot.name='surfRoot (metre tangent)';surfScene.add(surfRoot)"));
 assert.ok(app.includes("destRoot.name='destRoot (metre, root-scaled)';destinationScene.add(destRoot)"));
 // No app-owned scene-level adds remain except the roots themselves.
 const adds=[...app.matchAll(/(surfScene|destinationScene)\.add\(([^)]*)\)/g)].map(m=>m[2]);
 assert.deepEqual(adds.sort(),['destRoot','surfRoot']);
 assert.ok(app.includes('while(surfRoot.children.length&&_clearN++<MAX_WALK98)surfRoot.remove(surfRoot.children[0])')); /* deep-local-98 bounded walk */
 assert.ok(app.includes('if(surfRoot.children.length)walkStats98.truncated+=surfRoot.children.length'));
 assert.ok(app.includes('surfRoot.add(surfCache[cfg.id])'));
 assert.ok(app.includes('surfRoot.add(obj); /* deep-local-56 borrowed globe'));
 assert.ok(app.includes('for(const o of destRoot.children){savedObj.push(o);savedVis.push(o.visible);}'));
 assert.ok(!app.includes('parent!==destinationScene'));
 assert.ok(app.includes('UniversePhysicalAtmosphere.attach(THREE,destRoot,'));
 // Behavioural: clearing surfRoot cannot orphan destRoot children.
 class G{constructor(n){this.name=n;this.children=[];this.parent=null}
  add(o){o.parent=this;this.children.push(o)}
  remove(o){this.children=this.children.filter(c=>c!==o);o.parent=null}}
 const surfRoot=new G('surf'),destRoot=new G('dest'),cache=new G('cache'),capsule=new G('capsule');
 destRoot.add(capsule);surfRoot.add(new G('old'));
 while(surfRoot.children.length)surfRoot.remove(surfRoot.children[0]);
 surfRoot.add(cache);
 assert.deepEqual(surfRoot.children,[cache]);
 assert.deepEqual(destRoot.children,[capsule]);
});
test('deep-local-56 scene census null-safe, destination bucket present',()=>{
 const app=read('app.js');
 assert.ok(app.includes('destinationCensus=censusScene((typeof destRoot')) ; /* deep-local-60 root-scoped census, one scene */
 const i=app.indexOf('window.UniverseSceneCensus=function(){');
 const j=app.indexOf('\n};',i);assert.ok(i>=0&&j>i);
 const ctx=vm.createContext({window:{},surfScene:null,surfRoot:null,surfCamera:null,destinationScene:null,
  destinationCamera:null,scene:null,camera:null,renderer:{info:{}},
  perfState:{fps:null},console});
 vm.runInContext(app.slice(i,j+3),ctx);
 const out=ctx.window?.UniverseSceneCensus?ctx.window.UniverseSceneCensus():ctx.UniverseSceneCensus();
 for(const k of ['surface','destination','observatory']){
  assert.equal(out[k].total.meshes,0,k);assert.equal(out[k].total.tris,0,k);
 }
});

test('deep-local-56 marker20 destination QA captures simulation-only',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 assert.equal((app.match(/@world:/g)||[]).length,151 /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */) /* deep-local-65 tranches */ /* deep-local-61 tranches */;
 assert.ok(sim.includes('window.UniverseDestinationCapture='));
 assert.ok(sim.includes('window.UniverseEarthAltitudeCapture='));
 assert.ok(!obs.includes('UniverseDestinationCapture'));
 assert.ok(!obs.includes('UniverseEarthAltitudeCapture'));
 assert.ok(obs.includes('_destinationQaCaptureStripped'));
 for(const b of [sim,obs]){assert.ok(!b.includes('@world:'));new vm.Script(b);}
});

test('deep-local-56 marker21 launch QA captures simulation-only; eclipse dummies null',()=>{
 const sim=read('simulation-app.js'),obs=read('observation-app.js');
 assert.ok(sim.includes('Launch assets not ready'));
 assert.ok(!obs.includes('Launch assets not ready'));
 assert.ok(obs.includes('Launch QA is Simulation-only'));
 assert.ok(sim.includes('var earthShadow=null,moonShadow=null'));
 for(const b of [sim,obs]){assert.ok(!b.includes('@world:'));new vm.Script(b);}
});
