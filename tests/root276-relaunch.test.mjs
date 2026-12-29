import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const T=require('../lib/three-r180/build/three.cjs');
const {createFlightRecorder}=require('../universe-flight-recorder.js');
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const context={window:{},console,performance,URL,location:{href:'https://example.test/'},setTimeout,clearTimeout};
vm.createContext(context);
for(const f of ['lunx-assets.js','lunx-model.js'])vm.runInContext(read(f),context);
const M=context.window.LunxModel;

test('site cull, Heavy side core cull and restart keep six lights without lighting hidden geometry',()=>{
 const parent=new T.Group(),root=new T.Group(),side=new T.Group(),site=new T.Group();
 parent.add(root,side);root.add(site);
 const lamps=Array.from({length:6},(_,i)=>{
  const lamp=new T.PointLight(0xffeecc,2);(i<4?site:side).add(lamp);return lamp;
 });
 const balance=M.createSurfaceLightBudget276(T,root,lamps,parent);
 for(const [a,b,expected] of [[true,true,0],[false,true,4],[false,false,6],[true,false,2],[true,true,0]]){
  site.visible=a;side.visible=b;assert.equal(balance(),expected);
  let count=0,flux=0;
  parent.traverseVisible(o=>{if(o.isPointLight){count++;flux+=o.intensity;}});
  assert.equal(count,6);assert.equal(flux,2*(6-expected));
 }
});

function setup(siteRestartBudget,merged=false){
 const scope=new T.Group(),g=new T.BoxGeometry(),mesh=new T.Mesh(g);
 mesh.userData.rigidMerged=merged;
 scope.add(mesh);g.userData.v60StreamSource={assembly:'site',key:g.uuid,kind:'x',direct:null};
 const manager=M.createGeometryResidency(scope,new Set([g]),async()=>({}),undefined,new Set(),{siteRestartBudget});
 return {scope,g,mesh,manager};
}
test('pad restart retains small unmerged buffers once, charges the whole backing store and enforces its cap',()=>{
 const {manager,mesh,g}=setup(1048576);
 manager.scan([mesh]);const bytes=manager.report().siteRestartBytes;
 assert.ok(bytes>0&&bytes<=1048576);manager.scan([mesh]);
 assert.equal(manager.report().siteRestartBytes,bytes);assert.ok(g.attributes.position);
 const big=setup(1048576),a=big.g.attributes.position;
 a.array=new Float32Array(new ArrayBuffer(1048580),0,a.array.length);
 big.manager.scan([big.mesh]);assert.equal(big.manager.report().coldGeometries,1);
 assert.equal(big.manager.report().siteRestartBytes,0);
});
test('merged site sources stay evictable and do not block a demanded site',()=>{
 const {manager,mesh}=setup(1048576,true);
 manager.scan([mesh]);manager.scan([],true,new Map([['site',30]]));
 const r=manager.report();assert.equal(r.coldGeometries,1);assert.equal(r.wantedCold,0);
 assert.equal(r.loading.length,0);assert.equal(manager.isCold(mesh),false);
});
test('each pad visit gets its own time and duplicate restoration signals count once',()=>{
 let now=0,phase;
 const rec=createFlightRecorder({now:()=>now,wallNow:()=>1765570000000+now,setTimeout:()=>null,clearTimeout:()=>{},setInterval:()=>null,clearInterval:()=>{}});
 rec.start('simulation',{});rec.setProvider(()=>({phase}));
 for(phase of ['launch:pad','launch:orbit','launch:pad','launch:Dragon escape']){rec.snapshot('manual');now+=3000;}
 for(let i=0;i<2;i++){
  rec.event('context',{state:'lost'},true);now+=100;
  rec.event('interruption',{state:'end',reason:'context-lost',durationMs:100},true);
  rec.event('context',{state:'restored'},true);
 }
 assert.match(rec.currentLog(),/contextRestores=2/);
 assert.match(rec.currentLog(),/launch:pad@0s.*launch:orbit@3s.*launch:pad@6s.*launch:Dragon escape@9s/);
});
test('contact and live orbit values use the correct reference and stop reporting stale parking elements',()=>{
 const app=read('simulation-app.js'),ctx={physicalObserverState:()=>({referenceAltitudeM:6200,periapsisM:-11000,apoapsisM:177000})};
 vm.runInNewContext(app.slice(app.indexOf('function flightRecorderOrbit276'),app.indexOf('function physicalGuidanceLabel')),ctx);
 const f={state:{returnVehicle:{}},clearanceM276:755};
 assert.deepEqual({...ctx.flightRecorderOrbit276(f)},{altKm:1,periKm:-11,apoKm:177});
 f.state.returnVehicle.surfaceContact=true;
 assert.deepEqual({...ctx.flightRecorderOrbit276(f)},{altKm:0,periKm:null,apoKm:null});
});

test('mobile promotions charge each upload until a newer complete scan covers it',()=>{
 const src=read('universe-continuous-earth.js'),census={residencyWiderTotalMiBEstimate:400,scanStartMs276:1};
 const ctx={root:{UniverseRuntime:{constrained:true},__census191:census},state:{},performance:{now:()=>10}};
 vm.runInNewContext(src.slice(src.indexOf('const promo264='),src.indexOf('const promoteAtlas='))+';this.gate=gate264;this.settle=settle264;',ctx);
 assert.equal(ctx.gate('atlas',44),'ok');
 assert.equal(ctx.gate('clouds',32),'busy');
 ctx.settle('atlas');
 assert.equal(ctx.gate('clouds',32),'wider');
 census.scanStartMs276=11;
 assert.equal(ctx.gate('clouds',32),'ok');
});
test('return status distinguishes post-jettison drift, firing and floating',()=>{
 const src=read('simulation-app.js'),ctx={},start=src.indexOf('function physicalGuidanceLabel');
 vm.runInNewContext(src.slice(start,src.indexOf('\n}',start)+2),ctx);
 const f={to:'earth',state:{elapsed:44,propulsion:{guidancePhase:'return-deorbit',_daylightWait275:{waiting:true},_deorbitBurnAfter261:300},returnVehicle:{trunkJettisoned:true}}};
 assert.match(ctx.physicalGuidanceLabel(f),/coast after trunk separation/);
 f.state.elapsed=303;assert.match(ctx.physicalGuidanceLabel(f),/deorbit burn/);
 f.state.propulsion.guidancePhase='splashdown';f.state.returnVehicle.floating=true;
 assert.match(ctx.physicalGuidanceLabel(f),/Splashdown · floating/);
});
