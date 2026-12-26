import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const require=createRequire(import.meta.url);
/* deep-local-83 shared-core tranche (local only): one-world scratch
 * statements marked @world, dead helpers deleted, sim-only runtime
 * policy moved core -> flight augment. Audit: transitive reachability
 * from shared roots + per-world marked roots + per-world script
 * corpora; every name below had references in exactly one world
 * (or zero call sites tree-wide for the deletions). */
test('83 observation scratch stripped from Simulation bundle, stubbed inert',()=>{
 const sim=read('simulation-app.js'),obs=read('observation-app.js');
 for(const stub of ['var ringTexC=null;','var tmpV=null,tmpV2=null;',
  'var _YAXIS=null,_spinX=null,_spinY=null,_spinZ=null,_spinV=null,_spinM=null,_spinQ=null,_spinQ2=null;',
  'var _shQ=null,_shM4=null,_shRx=null;','var REAL_TERRAIN_ORDER=[];'])
  assert.ok(sim.includes(stub),'sim stub '+stub);
 assert.ok(!sim.includes('var ringTexC=canvasTex'),'sim builds no ring texture');
 assert.ok(!sim.includes('var tmpV=new THREE.Vector3()'),'sim allocates no follow scratch');
 assert.ok(obs.includes('var ringTexC=canvasTex'),'obs keeps ring texture');
 assert.ok(obs.includes('var tmpV=new THREE.Vector3()'),'obs keeps follow scratch');
 assert.ok(obs.includes("var REAL_TERRAIN_ORDER=['earth'"),'obs keeps terrain order');
});
test('83 simulation scratch stripped from Observation bundle, stubbed inert',()=>{
 const sim=read('simulation-app.js'),obs=read('observation-app.js');
 for(const stub of ['var _obsLocalV=null,_obsLocalArr=[0,0,0];',
  'var _poseFeet=[],_poseFeetArr=[];','var _refCand=[],_refCandSlots=[];'])
  assert.ok(obs.includes(stub),'obs stub '+stub);
 assert.ok(sim.includes('var _refCand=[],_refCandSlots=[{id:null'),'sim keeps ref candidates');
 /* lcElCache declared once per world: sim body + obs stub, no shared duplicate */
 assert.equal((sim.match(/var lcElCache=\{\};/g)||[]).length,1,'sim lcElCache once');
 assert.equal((obs.match(/var lcElCache=\{\};/g)||[]).length,1,'obs lcElCache once');
 assert.equal((read('app.js').match(/var lcElCache=\{\};/g)||[]).length,2,'app.js: stub + sim body only');
});
test('83 dead helpers deleted from app and both bundles',()=>{
 for(const f of ['app.js','simulation-app.js','observation-app.js']){
  const s=read(f);
  for(const dead of ['function destinationTexture(','function skyPoleApp(',
   'function surfGMST(','function s3norm(','function s3scale(',
   'function surfSkyAddExtras(','function moonSurfBtns(','var earthGlobalDem'])
   assert.ok(!s.includes(dead),f+' must not ship '+dead);
 }
});
test('83 runtime core alone lacks sim-only policy, flight augment registers it',()=>{
 const ctx={console,setTimeout,clearTimeout};ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(read('universe-runtime.js'),ctx);
 const api=ctx.UniverseRuntime;assert.ok(api);
 for(const k of ['volumeResidency','prefetchScore','boundedStep','createShadowCadence'])
  assert.equal(api[k],undefined,'core must not ship '+k);
 assert.ok(!read('universe-runtime.js').includes('function boundedStep('));
 vm.runInContext(read('universe-runtime-flight.js'),ctx);
 for(const k of ['volumeResidency','prefetchScore','boundedStep','createShadowCadence'])
  assert.equal(typeof api[k],'function','flight augment registers '+k);
 /* golden values unchanged */
 assert.equal(api.boundedStep(60,24),2.4000000000000004);
 assert.equal(api.volumeResidency({active:true,distance:10000,idle:60}),'active');
 assert.equal(api.volumeResidency({visible:true,distance:100,idle:120}),'retain');
 assert.ok(api.prefetchScore({pixels:.2,at:1000},.5,1500)>1.25);
 const cad=api.createShadowCadence();
 assert.equal(cad.sample(0),true);assert.equal(cad.sample(10),false);
 assert.equal(cad.sample(10,{moving:true}),true);
});
test('83 Node require runtime yields full API; flight augment sim-only page wiring',()=>{
 const R=require('../universe-runtime.js');
 for(const k of ['volumeResidency','prefetchScore','boundedStep','createShadowCadence'])
  assert.equal(typeof R[k],'function','Node full API '+k);
 assert.ok(read('simulation.html').includes('src="gen/universe-runtime-flight.js'),'sim loads flight augment');
 assert.ok(!read('observation.html').includes('src="gen/universe-runtime-flight.js'),'obs drops flight augment');
});
