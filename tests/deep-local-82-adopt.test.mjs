import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const require=createRequire(import.meta.url);
/* deep-local-82 destination adopt pattern: Moon/Mars/Jupiter adopt the
 * exact orphaned Simulation catalogue mesh like Earth (deep-local-53),
 * deferred while sky-borrowed, with disposal guards. Behavioural:
 * extracts shipped destinationObject/evict/prune from app.js. */
test('82 body wrappers: singleton per id, first adopt wins (156 Earth unwrapped)',()=>{
 const W=require('../universe-simulation-world.js');
 assert.equal(W.getEarthWrapper,undefined);
 const moon=W.getBodyWrapper('moon');assert.equal(moon,W.getBodyWrapper('moon'));
 assert.notEqual(moon,W.getBodyWrapper('mars'));
 const geo={id:'g'},mat={id:'m'},mesh={geometry:geo,material:mat,userData:{}};
 assert.equal(moon.adopt(mesh),mesh);
 mesh.geometry={id:'relief'};mesh.material={id:'detail'};
 assert.equal(moon.adopt({geometry:{},material:{},userData:{}}),mesh,'first wins');
 assert.equal(moon.baseGeometry,geo);assert.equal(moon.baseMaterial,mat,'base captured once');
 assert.equal(mesh.userData.adoptedBody,'moon');assert.equal(mesh.userData.bodyWrapper,moon);
 moon.bind('destination',{mesh,baseGeometry:geo,baseMaterial:mat});
 const id=moon.identity();
 assert.deepEqual([id.adopted,id.sameMesh,id.sameGeometry,id.sameMaterial],[true,true,true,true]);
 moon.restoreBase();assert.equal(mesh.geometry,geo);assert.equal(mesh.material,mat);
});
function harness(){
 const app=read('app.js');
 const start=app.indexOf('function destinationObject(id){');
 const end=app.indexOf('// One body-fixed orientation');
 assert.ok(start>0&&end>start,'destination block found');
 const disposed=[];
 const mkRes=id=>({id,dispose:()=>disposed.push(id),clone(){return mkRes(id+':clone');}});
 const mkMesh=(name,geo,mat)=>{const m={isMesh:true,name,children:[],userData:{},geometry:geo,material:mat,parent:null,visible:true,
  add(c){c.parent=m;if(!m.children.includes(c))m.children.push(c);},
  remove(c){m.children=m.children.filter(x=>x!==c);if(c.parent===m)c.parent=null;},
  removeFromParent(){if(m.parent)m.parent.remove(m);m.parent=null;},
  traverse(fn){fn(m);[...m.children].forEach(c=>c.traverse(fn));}};return m;};
 const mkGroup=name=>{const g={isGroup:true,name,children:[],userData:{},parent:null,
  add(c){c.parent=g;if(!g.children.includes(c))g.children.push(c);},
  remove(c){g.children=g.children.filter(x=>x!==c);if(c.parent===g)c.parent=null;}};return g;};
 const catalogue={};
 for(const id of ['moon','mars','jupiter']){
  catalogue[id]=mkMesh(id,mkRes(id+':base-geo'),mkRes(id+':base-mat'));
 }
 const atmo=mkMesh('atmo',mkRes('mars:atmo-geo'),mkRes('mars:atmo-mat'));
 atmo.userData.atmoShell=true;catalogue.mars.add(atmo);
 const borrowed=new Set();
 const worldRoot=mkGroup('worldRoot'); /* deep-local-157 one root, kind tags */
 const W=require('../universe-simulation-world.js');
 /* Fresh wrappers per harness: module registry is process-wide, so
  * wrap getBodyWrapper with per-harness instances via a fresh load. */
 delete require.cache[require.resolve('../universe-simulation-world.js')];
 const W2=require('../universe-simulation-world.js');
 const sandbox={console,performance:{now:()=>100000},
  UniverseResidency:{angularDeg:(r,d)=>2*Math.atan(Math.max(0,r||0)/Math.max(1,d||Infinity))*180/Math.PI,
   decision:o=>o.pinned?'admit':(2*Math.atan((o.radiusM||0)/Math.max(1,o.distanceM||Infinity))*180/Math.PI<(o.resident?0.005:0.02)?(o.resident?'evict':'defer'):(o.resident?'keep':'admit'))},
  window:{UniverseSimulationWorld:{...W2,createBodyMesh:(T,g,m)=>mkMesh('copy',g,m&&m.clone?m.clone():m)},
   UniverseRealism:{BODIES:{moon:{radiusKm:1737.4},mars:{radiusKm:3389.5},jupiter:{radiusKm:69911},earth:{radiusKm:6371},venus:{radiusKm:6051.8}}}},
  ensureWorldScene:()=>{},isSimulationEntry:()=>true,lcSurf:()=>null,worldRoot,
  worldAdd:(o,k)=>{o.userData.worldKind=k;if(o.parent!==worldRoot)worldRoot.add(o);return o;},
  planetRecs:{mars:{mesh:catalogue.mars,el:{vr:2}},jupiter:{mesh:catalogue.jupiter,el:{vr:5}},earth:{mesh:mkMesh('earth',mkRes('e:g'),mkRes('e:m')),el:{vr:3}}},
  moonRecs:[{id:'moon',mn:{n:'Moon'},mesh:catalogue.moon,r:0.85}],
  skyRealObj:id=>catalogue[id]||null,skyMeshGeoR:(o,id)=>({moon:0.85,mars:2,jupiter:5}[id]),
  skyBorrowedHas:o=>borrowed.has(o),
  destinationMeshes:new Map(),destinationAtmospheres:new Map(),destinationRelief:new Map(),
  destinationTerrainReady:new Map(),destinationReliefAccess:new Map(),destinationCloseTerrain:new Map(),
  destinationPhotoLoads:new Map(),destinationDetail:null,destinationPruneAt:0,DEST_RELIEF_TTL_MS:900000,
  destinationCacheCap:()=>2,S:{view:{destinationView:{id:'moon'}}},
  queueDispose:r=>r?.dispose?.(),detachSharedSphereTopology:g=>g,
  isDataOnlyCraft:()=>false,craftRecs:{},
  THREE:{Mesh:function(g,m){return mkMesh('three',g,m);},Group:function(){return mkGroup('g');},Object3D:function(){return mkGroup('o');},
   MeshStandardMaterial:function(o){return {...o,clone(){return mkRes('sim-mat');}};}}};
 sandbox.releaseDestinationDetail=()=>{sandbox.destinationDetail=null;};
 vm.createContext(sandbox);
 /* deep-local-98: block calls bounded *98 helpers; include segment. */
 const helper98=app.slice(app.indexOf('/* deep-local-98: bounded mutation'),app.indexOf('/* deep-local-89 tranche C'));
 vm.runInContext(helper98+app.slice(start,end),sandbox);
 return {sandbox,catalogue,borrowed,disposed,worldRoot,mkRes,mkMesh,atmo};
}
test('82 Mars/Jupiter adopt exact catalogue mesh, atmo shell stripped',()=>{
 const {sandbox,catalogue,worldRoot,atmo}=harness();
 const rec=sandbox.destinationObject('mars');
 assert.equal(rec.mesh,catalogue.mars,'same object, no clone');
 assert.equal(rec.src,catalogue.mars);assert.equal(rec.adoptedBody,true);
 assert.equal(rec.baseGeometry,catalogue.mars.geometry);
 assert.equal(rec.baseMaterial,catalogue.mars.material);
 assert.ok(Math.abs(rec.ratio-3389.5/2)<1e-9);
 assert.equal(catalogue.mars.parent,worldRoot);assert.equal(catalogue.mars.userData.worldKind,'destination');
 assert.ok(!catalogue.mars.children.includes(atmo),'atmo shell stripped');
 assert.equal(rec.bodyWrapper.layers.atmoShell,atmo);
 assert.equal(catalogue.mars.userData.adoptedBody,'mars');
 assert.equal(sandbox.destinationObject('mars'),rec,'cached identity');
 const j=sandbox.destinationObject('jupiter');
 assert.equal(j.mesh,catalogue.jupiter);assert.equal(j.adoptedBody,true);
});
test('82 Moon adoption defers while sky-borrowed, upgrades copy at handoff',()=>{
 const {sandbox,catalogue,borrowed,disposed,worldRoot}=harness();
 borrowed.add(catalogue.moon);catalogue.moon.userData.worldKind='surface';worldRoot.add(catalogue.moon);
 const copy=sandbox.destinationObject('moon');
 assert.notEqual(copy.mesh,catalogue.moon,'pad prebuild copy while Moon in surface sky');
 assert.equal(catalogue.moon.userData.worldKind,'surface','sky Moon not stolen');
 borrowed.delete(catalogue.moon);catalogue.moon.removeFromParent(); /* skyReturnAll */
 const rec=sandbox.destinationObject('moon');
 assert.equal(rec.mesh,catalogue.moon,'upgraded to exact catalogue Moon');
 assert.equal(rec.adoptedBody,true);assert.equal(catalogue.moon.parent,worldRoot);assert.equal(catalogue.moon.userData.worldKind,'destination');
 assert.ok(disposed.some(d=>d.includes('clone')||d==='moon:base-geo:clone'),'copy geometry disposed: '+disposed);
 assert.ok(!disposed.includes('moon:base-geo')&&!disposed.includes('moon:base-mat'),'catalogue base never disposed');
 /* Re-borrowed for a later pad sky: cached adopted rec must not steal it back. */
 borrowed.add(catalogue.moon);catalogue.moon.userData.worldKind='surface';worldRoot.add(catalogue.moon);
 assert.equal(sandbox.destinationObject('moon'),rec);
 assert.equal(catalogue.moon.userData.worldKind,'surface','adopted Moon stays in pad sky while borrowed');
 borrowed.delete(catalogue.moon);
 sandbox.destinationObject('moon');
 assert.equal(catalogue.moon.userData.worldKind,'destination','returns to destination after sky return');
});
test('82 evict adopted: relief disposed once, base/children restored, re-adopt same',()=>{
 const {sandbox,catalogue,disposed,mkRes}=harness();
 const rec=sandbox.destinationObject('mars');
 const relief=mkRes('mars:relief-geo'),detail=mkRes('mars:detail-mat');
 catalogue.mars.geometry=relief;catalogue.mars.material=detail;
 assert.equal(sandbox.evictDestination('mars'),true);
 assert.deepEqual(disposed,['mars:relief-geo'],'only relief disposed');
 assert.equal(catalogue.mars.geometry,rec.baseGeometry,'base geometry restored');
 assert.equal(catalogue.mars.material,rec.baseMaterial,'base material restored');
 assert.equal(catalogue.mars.parent,null);
 const again=sandbox.destinationObject('mars');
 assert.equal(again.mesh,catalogue.mars,'re-adopt same mesh');
 assert.equal(again.baseGeometry,rec.baseGeometry,'base identity stable across evict');
 assert.ok(!disposed.includes('mars:base-geo')&&!disposed.includes('mars:atmo-geo'));
});
test('82 prune pins adopted bodies, evicts stale non-adopted',()=>{
 const {sandbox,disposed,mkMesh,mkRes}=harness();
 sandbox.destinationObject('mars');sandbox.destinationObject('jupiter');
 const venus=mkMesh('venus',mkRes('venus:geo'),mkRes('venus:mat'));
 sandbox.destinationMeshes.set('venus',{id:'venus',mesh:venus,src:venus,simulationOwned:true,lastRangeM:1e12});
 sandbox.destinationMeshes.get('mars').lastUsed=0;
 sandbox.destinationMeshes.get('jupiter').lastUsed=0;
 const evicted=sandbox.pruneDestinationCaches(100000);
 assert.equal(evicted,1,'only venus evicted down to cap');
 assert.ok(sandbox.destinationMeshes.has('mars')&&sandbox.destinationMeshes.has('jupiter'),'adopted pinned');
 assert.ok(!disposed.some(d=>d.startsWith('mars:base')||d.startsWith('jupiter:base')));
});
test('82 adopt wiring in app + generated Simulation bundle only',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 assert.ok(app.includes("['moon','mars','jupiter'].includes(id)"));
 assert.ok(app.includes('getBodyWrapper(id)'));
 assert.ok(app.includes('!rec.adoptedBody)walk98(rec.mesh'),'evict guard'); /* deep-local-98 bounded walk */
 assert.ok(app.includes('x.r.id!==current&&!x.r.adoptedBody'),'prune pin'); /* deep-local-158 angular prune */
 assert.ok(app.includes('adoptedBodies:'),'recorder identity');
 assert.ok(sim.includes('adoptedBody'),'Simulation bundle carries adopt pattern');
 assert.ok(read('universe-simulation-world.js').includes('getBodyWrapper'));
 assert.ok(!read('observation.html').includes('src="universe-simulation-world.js'),'Observation excludes simulation world script');
});
