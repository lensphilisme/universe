import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-56: one-scene step 1; deep-local-157 merged the
 * roots into one worldRoot with kind-tagged children. Empty
 * catalogue groups not constructed in Simulation, census
 * null-safe + destination bucket. */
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
 assert.ok(app.includes("worldRoot.name='worldRoot (one universe, floating-origin metres)'"));
 assert.ok(app.includes('worldScene.add(worldRoot)'));
 const adds=[...app.matchAll(/worldScene\.add\(([^)]*)\)/g)].map(m=>m[1]);
 assert.deepEqual([...new Set(adds)],['worldRoot'],'only the one root scene-level');
 assert.ok(app.includes("if(_wc.userData?.worldKind!=='surface')continue"),'clear scoped to surface kind, bounded');
 assert.ok(app.includes("worldAdd(surfCache[cfg.id],'surface')"));
 assert.ok(app.includes("worldAdd(obj,'surface'); /* deep-local-157 borrowed globe"));
 assert.ok(app.includes("o.userData?.worldKind!=='destination'&&o.userData?.worldKind!=='rig'"),'partition scoped to destination+rig kinds');
 assert.ok(app.includes('UniversePhysicalAtmosphere.attach(THREE,worldRoot,'));
 // Behavioural: clearing surface kind cannot orphan destination children.
 class G{constructor(n,k){this.name=n;this.children=[];this.parent=null;this.userData={worldKind:k}}
  add(o){o.parent=this;this.children.push(o)}
  remove(o){this.children=this.children.filter(c=>c!==o);o.parent=null}}
 const root=new G('worldRoot','root'),cache=new G('cache','surface'),capsule=new G('capsule','destination');
 root.add(capsule);root.add(new G('old','surface'));
 for(const c of [...root.children])if(c.userData.worldKind==='surface')root.remove(c);
 root.add(cache);
 assert.deepEqual(root.children,[capsule,cache]);
});
test('deep-local-56 scene census null-safe, destination bucket present',()=>{
 const app=read('app.js');
 assert.ok(app.includes("destinationCensus=censusKind('destination')")); /* deep-local-157 kind census, one root */
 const i=app.indexOf('window.UniverseSceneCensus=function(){');
 const j=app.indexOf('\n};',i);assert.ok(i>=0&&j>i);
 const ctx=vm.createContext({window:{},worldScene:null,worldRoot:null,worldCamera:null,
  scene:null,camera:null,renderer:{info:{}},
  perfState:{fps:null},console});
 vm.runInContext(app.slice(i,j+3),ctx);
 const out=ctx.window?.UniverseSceneCensus?ctx.window.UniverseSceneCensus():ctx.UniverseSceneCensus();
 for(const k of ['surface','destination','observatory']){
  assert.equal(out[k].total.meshes,0,k);assert.equal(out[k].total.tris,0,k);
 }
});

test('deep-local-56 marker20 destination QA captures simulation-only',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */) /* deep-local-65 tranches */ /* deep-local-61 tranches */;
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
