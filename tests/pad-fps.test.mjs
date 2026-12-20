import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as T from '../lib/three-r180/build/three.module.js';

/* Owner pad benchmark 2026-12-14 (iPhone 12 mini, main 8a28a98):
 * 16 fps, median 59 ms, 1.62M tris / 323 calls, submitMs 30.
 * These tests pin the four pad-fps levers. */

const terrainSandbox={window:{},console};
vm.createContext(terrainSandbox);
vm.runInContext(readFileSync(new URL('../universe-terrain.js',import.meta.url),'utf8'),terrainSandbox);
const Terrain=terrainSandbox.window.UniverseTerrain;

test('mobile backdrop rings are the mid band: 65,536 tris vs 262,144 desktop, same DEM/imagery path',()=>{
 const mobile=Terrain.backdropSpecs(true,true,1360);
 const desktop=Terrain.backdropSpecs(false,true,1360);
 const sum=specs=>specs.reduce((v,s)=>v+Terrain.ringTriangles(s),0);
 assert.equal(sum(desktop),262144);
 assert.equal(sum(mobile),65536);
 // Near/far shared edge matches segment-for-segment in both bands.
 for(const specs of [mobile,desktop]){
  const near=specs.find(s=>s.key==='near'),far=specs.find(s=>s.key==='far');
  assert.equal(near.center+2*near.outerSeg,far.center);
  assert.equal(near.outer,far.inner);
 }
 // No-HD fallback also tiers down on mobile only.
 assert.equal(sum(Terrain.backdropSpecs(false,false,1360)),98304);
 assert.equal(sum(Terrain.backdropSpecs(true,false,1360)),24576);
});

let worker;
class FakeWorker{
 constructor(){worker=this;}
 postMessage(m){this.input=m;}
 terminate(){this.terminated=true;}
}
const sandbox={window:{UniverseBuild:{versionedUrl:n=>n+'?v=test'}},console,Worker:FakeWorker,URL,location:{href:'https://example.test/'},performance};
vm.createContext(sandbox);
for(const f of ['lunx-model.js','universe-scenery-lod.js'])vm.runInContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),sandbox);
const api=sandbox.window.UniverseSceneryLOD;

test('scenery reduction: mobile span cap rises, error bound and desktop thresholds unchanged',()=>{
 // Large-span imported-pad batch, bounded error: desktop refuses, mobile reduces.
 assert.equal(api.useReduced(.3,300,150,'low'),false);
 assert.equal(api.useReduced(.3,300,150,'low',false,true),true);
 assert.equal(api.useReduced(.3,321,150,'low',false,true),false);
 assert.equal(api.useReduced(.3,350,150,'low',true,true),true);
 // Error bound still guards on mobile; high quality never reduces.
 assert.equal(api.useReduced(.5,300,150,'low',false,true),false);
 assert.equal(api.useReduced(.1,300,150,'high',false,true),false);
 assert.equal(api.useReduced(.1,80,40,'low',false,true),false);
});

test('vehicle LOD prepare throttles on a static camera and swaps persist between evaluations',()=>{
 const root=new T.Group(),booster=new T.Group(),cam=new T.PerspectiveCamera(52,1,.1,1000);
 booster.name='V26_Booster_visual_ROOT';root.add(booster);
 const g=new T.SphereGeometry(1,64,32);g.clearGroups();
 const o=new T.Mesh(g,new T.MeshStandardMaterial());o.position.z=-100;booster.add(o);
 const controller=api.createVehicle(T,root,true);
 try{
  controller.prepare(cam,780,'auto',1000);
  assert.equal(controller.report().pending,true);
  const indices=worker.input.index.slice(0,3000);
  worker.onmessage({data:{id:worker.input.id,indices,error:.001}});
  // Generation landed: next prepare re-evaluates despite static camera.
  controller.prepare(cam,780,'auto',1100);
  assert.notEqual(o.geometry,g);
  const reduced=o.geometry;
  // Static camera inside the throttle window: no re-evaluation,
  // reduced geometry stays swapped in (no per-frame restore churn).
  controller.prepare(cam,780,'auto',1200);
  assert.equal(o.geometry,reduced);
  assert.ok(controller.report().savedTriangles>0);
  // Camera moves close: re-evaluation restores full geometry.
  cam.position.z=-90;
  controller.prepare(cam,780,'auto',1300);
  assert.equal(o.geometry,g);
  // Quality opt-out restores and clears the throttle.
  cam.position.z=0;
  controller.prepare(cam,780,'cinematic',1400);
  assert.equal(o.geometry,g);
 }finally{controller.dispose();}
});

test('vehicle LOD records Heavy side-core clones sharing centre geometry',()=>{
 const root=new T.Group(),booster=new T.Group(),cam=new T.PerspectiveCamera(52,1,.1,1000);
 booster.name='V26_Booster_visual_ROOT';root.add(booster);
 const g=new T.SphereGeometry(1,64,32);g.clearGroups();
 const centre=new T.Mesh(g,new T.MeshStandardMaterial());centre.position.z=-100;booster.add(centre);
 let extras=[];
 const controller=api.createVehicle(T,root,true,()=>extras);
 try{
  controller.prepare(cam,780,'auto',1000);
  assert.equal(controller.report().eligible,1);
  const indices=worker.input.index.slice(0,3000);
  worker.onmessage({data:{id:worker.input.id,indices,error:.001}});
  // Side core appears later (Heavy selection), sharing the geometry.
  const side=new T.Group(),clone=new T.Mesh(g,new T.MeshStandardMaterial());
  clone.position.z=-100;side.add(clone);extras=[side];
  controller.prepare(cam,780,'auto',1100);
  assert.equal(controller.report().eligible,2,'clone mesh recorded on rescan');
  assert.notEqual(clone.geometry,g,'clone draws the same reduced index');
  assert.equal(clone.geometry,centre.geometry);
 }finally{controller.dispose();}
});

test('vehicle LOD is default-on for mobile in app.js, opt-out flag preserved, QA frozen path untouched',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/flags\.get\('vehiclelod'\)!=='0'/);
 // Polish5: same mobile boolean read directly (report() built a
 // nested object graph per frame just to reach .mobile).
 assert.match(app,/const runtimeMobile=!!window\.UniverseRuntime\?\.mobile;/);
 assert.match(app,/!allowExperimentalLOD&&!frozenComparison&&runtimeConstrained/);
 // Persistent swaps: restore only when the draw did not run LOD.
 assert.match(app,/if\(!vehicleLOD\)L\?\.vehicleLOD\?\.restore\(\)/);
});

test('build stamp: index meta, script ?v= values and module stamp all agree; stale shell reloads once',()=>{
 const buildSandbox={window:{},console};
 vm.createContext(buildSandbox);
 vm.runInContext(readFileSync(new URL('../universe-build.js',import.meta.url),'utf8'),buildSandbox);
 const Build=buildSandbox.window.UniverseBuild;
 const index=readFileSync(new URL('../tools/shell.html',import.meta.url),'utf8');
 assert.equal(Build.parseStamp(index),Build.stamp);
 const versioned=[...index.matchAll(/(?:src|href)="([A-Za-z0-9_.-]+\.(?:js|css))\?v=([^"]+)"/g)];
 assert.ok(versioned.length>=55,'script/style URLs versioned, got '+versioned.length);
 assert.ok(versioned.every(m=>m[2]===Build.stamp),'every ?v= equals the build stamp');
 assert.ok(index.indexOf('universe-build.js')<index.indexOf('lib/three.min.js'),'build module loads first');
 // Decide logic: mismatch reloads, once per stamp, never loops.
 assert.equal(Build.decide('a','b',null),'reload');
 assert.equal(Build.decide('a','b','b'),'already-tried');
 assert.equal(Build.decide('a','a',null),'current');
 assert.equal(Build.decide('a',null,null),'current');
 // No-cache headers for shell, immutable only for assets.
 const vercel=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
 const shell=vercel.headers.find(h=>h.source.includes('html'));
 assert.equal(shell.headers[0].value,'no-cache');
 assert.match(vercel.headers[0].source,/assets/);
 assert.equal(vercel.headers[0].headers[0].value,'no-cache');assert.match(vercel.headers[1].headers[0].value,/immutable/);
});

test('flight recorder stamps the build into the session header',()=>{
 const recSandbox={window:{UniverseBuild:{stamp:'test-stamp-1'}},console};
 vm.createContext(recSandbox);
 vm.runInContext(readFileSync(new URL('../universe-flight-recorder.js',import.meta.url),'utf8'),recSandbox);
 const core=recSandbox.window.UniverseFlightRecorderCore;
 const store=new Map();
 const rec=core.createFlightRecorder({storage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
 rec.start('simulation',{});
 assert.match(rec.currentLog(),/Build: test-stamp-1/);
 rec.finish?.('test');
});

test('cold manager: orphaned released resources stay released; used restores are capped per window',async()=>{
 const modelSandbox={window:{},console};
 vm.createContext(modelSandbox);
 vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),modelSandbox);
 const create=modelSandbox.window.LunxModel.createColdResourceManager;
 const mkTex=()=>({isTexture:true,needsUpdate:false,dispose(){this.disposed=(this.disposed||0)+1;}});
 const node=(tex)=>({geometry:null,material:{map:tex},children:[],traverse(fn){fn(this);}});
 const texes=Array.from({length:10},mkTex);
 const nodes=texes.map(node);
 let inScope=nodes;
 const scope={get children(){return inScope;}}; /* deep-local-98 */
 const eligible={geometries:new Set(),materials:new Set(),textures:new Set(texes)};
 const mgr=create(scope,eligible,{restoreCap:3});
 // All cold: all released.
 let r=mgr.update(nodes);
 assert.equal(r.textures,10);assert.equal(r.residentReleased,10);
 // Owners leave the scope (gate reload / assembly teardown):
 // orphaned — NO wholesale restore, no needsUpdate storm.
 inScope=[];
 r=mgr.update([]);
 assert.equal(r.restored,0,'orphans do not restore');
 assert.equal(r.residentReleased,10);
 assert.ok(texes.every(t=>!t.needsUpdate),'no needsUpdate storm');
 // Genuine return to use: capped at 3 per scan, rest deferred.
 inScope=nodes;
 r=mgr.update([]);
 assert.equal(r.restored,3);assert.equal(r.restoreDeferred,7);
 r=mgr.update([]);assert.equal(r.restored,3,'same 100ms window: no further restores');
 await new Promise(res=>setTimeout(res,120));
 r=mgr.update([]);assert.equal(r.restored,6);
 await new Promise(res=>setTimeout(res,120));
 r=mgr.update([]);
 await new Promise(res=>setTimeout(res,120));
 r=mgr.update([]);
 assert.equal(r.restored,10);assert.equal(r.residentReleased,0);
});

test('scene LOD static-camera throttle is mobile-only with pending-reveal and view-switch bypass',()=>{
 const model=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
 assert.match(model,/productionConstrained&&cam\?\.position/);
 assert.match(model,/sceneLodGate\.view===view&&!\(rep\.pendingShow>0\)&&now-sceneLodGate\.at<200/);
});
