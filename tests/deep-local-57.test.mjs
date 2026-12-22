import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-57 one-scene step 2: external adds census + shared-scene
 * partition. Vehicle batch (only true external scene-level add) now
 * under the one root (157); Cinematic/ContinuousEarth/warmup audited
 * add-nothing-scene-level; surface-pass pruning ancestor-aware
 * (step 1 root silently disabled it); marker22 far-QA obs-only.
 * Still two scenes/frames/cameras — not unified. */
test('deep-local-57 external adds under roots; census externalAdds',()=>{
 const app=read('app.js');
 assert.ok(app.includes('UniverseVehicleBatch.create(THREE,worldRoot,L.lunxRoot,heavyCores)'));
 assert.ok(!app.includes('UniverseVehicleBatch.create(THREE,worldScene'));
 assert.ok(app.includes('externalAdds:externalAdds')) ;
 const adds=[...app.matchAll(/worldScene\.add\(([^)]*)\)/g)].map(m=>m[1]);
 assert.deepEqual([...new Set(adds)],['worldRoot'],'only one root scene-level (157)');
});
test('deep-local-57 surface-pass partition works under worldRoot',()=>{
 const src=read('universe-surface-passes.js');
 const ctx=vm.createContext({window:{},console});
 vm.runInContext(src,ctx);
 const P=ctx.window.UniverseSurfacePasses||ctx.UniverseSurfacePasses;
 const node=(name,mask=1)=>({name,visible:true,children:[],parent:null,layers:{mask}});
 const scene=node('scene'),root=node('worldRoot'),group=node('earth');
 const dome=node('dome',4),terrain=node('terrain',1);
 const add=(p,c)=>{c.parent=p;p.children.push(c)};
 add(scene,root);add(root,group);add(group,dome);add(group,terrain);
 const c={scene,group,sky:{dome},atmosphereMesh:null,borrowed:[]};
 const hide=P.hideList('atmosphere',c);
 assert.ok(hide.includes(terrain)&&!hide.includes(dome),'pruning live under root');
 const orphan=node('orphan');orphan.children=[dome];
 assert.equal(P.hideList('atmosphere',{...c,group:orphan}).length,0,'orphan group fails open');
});
test('deep-local-57 marker22 far-QA observation-only',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */) /* deep-local-65 tranches */ /* deep-local-61 tranches */;
 assert.ok(obs.includes('UniverseFarCapture'));
 assert.ok(!sim.includes('UniverseFarCapture'));
 assert.ok(sim.includes('UniverseSimDebug={camera:function(){return null}'));
 for(const b of [sim,obs]){assert.ok(!b.includes('@world:'));new vm.Script(b);}
});
