import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const require=createRequire(import.meta.url);
/* deep-local-82 (local only): env trim (library in neither world),
 * relief idle TTL, EarthTiles dispose + group-keyed continuous
 * attach, catalogue sphere UV/index sharing. */
test('82 env core alone: called symbols only, library registers full API',()=>{
 const ctx={console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(read('universe-env.js'),ctx);
 const api=ctx.UniverseEnv;assert.ok(api);
 for(const k of ['bvToRgb','starDisplayBrightness','limitingMagnitude','starVisibility','STAR_BIN_MAG','patchBodyMaterial','pointShadowFactor','skyTintFactors','SHADOW_MAX_OCCLUDERS'])
  assert.notEqual(api[k],undefined,'core keeps '+k);
 for(const k of ['skyColor','weatherFor','environmentAt','speedOfSound','classifyTerrain','plumeExpansion','lambertPhase','BODY_WEATHER'])
  assert.equal(api[k],undefined,'core must not ship '+k);
 assert.ok(!read('universe-env.js').includes('function skyColor('));
 assert.ok(read('universe-env-library.js').includes('function skyColor('));
 vm.runInContext(read('universe-env-library.js'),ctx);
 for(const k of ['skyColor','weatherFor','environmentAt','BODY_WEATHER'])assert.notEqual(api[k],undefined,'library registers '+k);
 assert.equal(api.cityLightsVisibility,api.cityLightsFactor);
 assert.equal(api.terrainMaterial,api.classifyTerrain);
 assert.equal(api.exhaustPlume,api.plumeExpansion);
});
test('82 Node require env yields full API; library in neither world',()=>{
 const E=require('../universe-env.js');
 assert.equal(typeof E.skyColor,'function');assert.equal(typeof E.weatherFor,'function');
 assert.ok(Number.isFinite(E.bvToRgb(0.65)[0]));
 for(const page of ['simulation.html','observation.html']){
  assert.ok(!read(page).includes('src="universe-env-library.js'),page+' excludes library');
  assert.ok(read(page).includes('src="universe-env.js'),page+' loads core');
 }
 assert.ok(read('tools/shell.html').includes('src="universe-env-library.js'));
 for(const m of ['simulation/manifest.json','observation/manifest.json'])
  assert.ok(JSON.parse(read(m)).excludeScripts.includes('universe-env-library.js'),m);
 assert.match(read('tools/shell.html'),/var TOTAL=78,/ /* deep-local-159 spine script */); /* sim-observation retired */
 assert.match(read('simulation.html'),/var TOTAL=69,/ /* deep-local-159 spine script */);
 assert.match(read('observation.html'),/var TOTAL=35,/);
 /* Caller inventory: Simulation bundle UniverseEnv symbols are core;
    Observation may also use its augment (deep-local-85 shadowOccludersFor). */
 const ctx={console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(read('universe-env.js'),ctx);
 for(const bundle of ['simulation-app.js','observation-app.js']){
  if(bundle==='observation-app.js')vm.runInContext(read('universe-env-observation.js'),ctx);
  const used=new Set([...read(bundle).matchAll(/UniverseEnv\.(\w+)/g)].map(m=>m[1]));
  for(const k of used)assert.notEqual(ctx.UniverseEnv[k],undefined,bundle+' uses loaded symbol '+k);
 }
});
test('82/158 relief angular eviction: far Moon expires, Earth/bound kept, topology released',()=>{
 const app=read('app.js');
 const start=app.indexOf('function pruneDestinationRelief');
 const end=app.indexOf('// One body-fixed orientation');
 assert.ok(start>0&&end>start);
 const disposed=[];
 const base={id:'base'},reliefGeo={dispose:()=>disposed.push('moon-relief')};
 const sandbox={console,window:{__reliefTopology:{seg:360},UniverseRealism:{BODIES:{moon:{radiusKm:1737.4},mars:{radiusKm:3389.5},earth:{radiusKm:6371}}}},
  UniverseResidency:{decision:o=>(2*Math.atan((o.radiusM||0)/Math.max(1,o.distanceM||Infinity))*180/Math.PI<0.005?'evict':'keep')},
  destinationTerrainReady:new Map([['moon',{geometry:reliefGeo}],['earth',{geometry:{dispose:()=>disposed.push('earth-relief')}}]]),
  destinationRelief:new Map([['moon',Promise.resolve()],['earth',Promise.resolve()]]),
  destinationReliefAccess:new Map([['moon',0],['earth',0]]),
  destinationMeshes:new Map([['moon',{mesh:{geometry:{id:'other'}},baseGeometry:base,lastRangeM:1e12}]]),
  queueDispose:r=>r?.dispose?.(),DEST_RELIEF_TTL_MS:15*60*1000};
 vm.createContext(sandbox);
 vm.runInContext(app.slice(start,end),sandbox);
 const now=16*60*1000;
 assert.equal(sandbox.pruneDestinationRelief(now),1,'only Moon expires');
 assert.deepEqual(disposed,['moon-relief']);
 assert.equal(sandbox.destinationMeshes.get('moon').mesh.geometry,base,'geometry restored to base');
 assert.ok(sandbox.destinationTerrainReady.has('earth'),'Earth pinned');
 assert.ok(!sandbox.destinationRelief.has('moon')&&!sandbox.destinationReliefAccess.has('moon'));
 /* Bound relief renews instead of expiring. */
 const boundGeo={dispose:()=>disposed.push('bound')};
 sandbox.destinationTerrainReady.set('mars',{geometry:boundGeo});
 sandbox.destinationRelief.set('mars',Promise.resolve());
 sandbox.destinationReliefAccess.set('mars',0);
 sandbox.destinationMeshes.set('mars',{mesh:{geometry:boundGeo},baseGeometry:base,lastRangeM:1e12});
 assert.equal(sandbox.pruneDestinationRelief(now+1000),0);
 assert.equal(sandbox.destinationReliefAccess.get('mars'),now+1000,'bound renews');
 /* Topology released only when both maps empty. */
 sandbox.destinationTerrainReady.clear();sandbox.destinationRelief.clear();
 sandbox.pruneDestinationRelief(now+2000);
 assert.equal(sandbox.window.__reliefTopology,null);
 /* Wiring: sweep + near-bind touch. */
 assert.ok(app.includes('evicted+=pruneDestinationRelief(now)'));
 assert.ok(app.includes('if(near&&terrain)touchDestinationRelief(id)'));
});
test('82 EarthTiles dispose + group-keyed attach + catalogue sharing wiring',()=>{
 const tiles=(read('universe-earth-tiles.js')+read('universe-earth-tiles-flight.js'));
 assert.ok(tiles.includes('function dispose(){'));
 assert.ok(tiles.includes('return {update,stats,parent,shedResident,setDrawnInDestination,dispose,')); /* deep-local-156 shed gate */
 assert.ok(tiles.includes('if(disposed)return;'),'update no-op after dispose');
 const cont=read('universe-continuous-earth.js');
 assert.ok(cont.includes('group.userData.continuous'),'attach keyed by group');
 assert.ok(cont.includes('state.tiles?.dispose?.()'),'failure clears partial tiles');
 const app=read('app.js');
 assert.ok(app.includes('function shareSphereTopology(geo,w,h)'));
 assert.ok(app.includes('shareSphereTopology(mesh.geometry,128,96)'));
 assert.ok(app.includes("shareSphereTopology(mesh.geometry,_mid==='moon'?128:48"));
 assert.ok(app.includes('detachSharedSphereTopology(old);old.dispose();'));
 /* Behaviour: shared identity + detach. */
 const start=app.indexOf('var _sphereTopologyCache');
 const end=app.indexOf('function buildBody');
 const sandbox={console};vm.createContext(sandbox);
 vm.runInContext(app.slice(start,end),sandbox);
 const mk=()=>({attributes:{uv:{id:Math.random()}},index:{id:Math.random()},
  setAttribute(k,v){this.attributes[k]=v;},setIndex(v){this.index=v;}});
 const a=mk(),b=mk();
 sandbox.shareSphereTopology(a,128,96);sandbox.shareSphereTopology(b,128,96);
 assert.equal(a.attributes.uv,b.attributes.uv);assert.equal(a.index,b.index);
 sandbox.detachSharedSphereTopology(b);
 assert.equal(b.index,null);assert.equal(b.attributes.uv,undefined);
 assert.ok(a.attributes.uv&&a.index,'sibling untouched');
});
