/* deep-local-80 unit frames: surf metre tangent vs dest eye-relative.
 * Audit (deep-local-80): local authoring already unified in metres
 * (surfRoot identity; destRoot scale unit/1000 with metre children
 * since deep-local-63 Step B, stars counter-scaled 1000/unit), but
 * root/star scale writes re-derived the formulas inline, publish()
 * accepted any unit/rangeKm, and nothing audited live scale vs the
 * published unit. Next safe step: single writer/contract in
 * universe-simulation-world.js (frames), API-identical fallback in
 * app.js for Observation (which excludes that script), recorder
 * surfaces the audit. Camera pose/near/far writers untouched and
 * scale formulas bit-identical, so framing cannot change.
 * Honest limit: world units (m vs eye-relative) and origins
 * (tangent vs eye) still differ; merging them needs camera
 * near/far, fog, sky anchoring, shadow bounds and atmosphere
 * uniforms to move together with capture-diff + device proof. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const W=require('../universe-simulation-world.js');
const fakeRoot=()=>({scale:{x:1,setScalar(v){this.x=v;}}});

test('frames contract: bit-identical scales + conversions parking/Moon/surface',()=>{
 for(const rangeKm of [6771,384400,7000,149597870.7]){
  const F=W.createFrameContract(),unit=100/rangeKm;
  assert.equal(F.publish(unit,rangeKm),true);
  const root=fakeRoot(),stars=fakeRoot();
  assert.equal(F.applyDestRoot(root,stars),unit/1000);
  assert.equal(root.scale.x,unit/1000,'root exact shipped formula');
  assert.equal(stars.scale.x,1000/unit,'stars exact shipped formula');
  assert.equal(F.destRootScale,unit/1000);assert.equal(F.starCounterScale,1000/unit);
  assert.equal(F.metresPerUnit,1000/unit);
  /* eye-relative world: range itself is 100 world units */
  assert.ok(Math.abs(F.km2u(rangeKm)-100)<1e-9);
  assert.ok(Math.abs(F.u2km(100)-rangeKm)<1e-6*rangeKm);
  /* chase offset 24.25 m and near 0.15 m in world units */
  assert.equal(F.m2u(24.25),24.25*unit/1000);
  assert.ok(Math.abs(F.u2m(F.m2u(24.25))-24.25)<1e-12);
  assert.deepEqual(F.vecU2m(F.vecM2u([20.6,8,10])).map(v=>Math.round(v*1e9)/1e9),[20.6,8,10]);
  const d=F.describe('dest',74,60);
  assert.equal(d.surf.localUnits,'m');assert.equal(d.dest.localUnits,'m','local authoring unified');
  assert.equal(d.surf.worldUnits,'m');assert.equal(d.dest.worldUnits,'eye-relative','world still differs, honestly');
  assert.equal(d.surf.rootScale,1);assert.equal(d.dest.destRootScale,unit/1000);
  assert.equal(d.dest.cameraAtOrigin,true);assert.equal(d.surf.camera,'free');
 }
});

test('frames publish validation: invalid keeps last good, never NaN root',()=>{
 const F=W.createFrameContract(),root=fakeRoot(),stars=fakeRoot();
 assert.equal(F.applyDestRoot(root,stars),null,'no live unit, no write');
 assert.equal(root.scale.x,1);
 for(const [u,rk] of [[NaN,6771],[0,6771],[-1,6771],[Infinity,6771],[100/6771,0],[100/6771,NaN],[1,6771],[100/384400,6771]])
  assert.equal(F.publish(u,rk),false,u+'/'+rk);
 assert.equal(F.publishRejects,8);assert.equal(F.unit,null);
 assert.equal(F.publish(100/6771,6771),true);
 F.applyDestRoot(root,stars);const good=root.scale.x;
 assert.equal(F.publish(NaN,NaN),false);
 assert.equal(F.unit,100/6771,'last good unit kept');
 F.applyDestRoot(root,stars);assert.equal(root.scale.x,good,'root scale unpoisoned');
});

test('frames partition toggle + live-scale audit catches left-behind metre root',()=>{
 const F=W.createFrameContract(),unit=100/384400; /* Moon: rootScale ~2.6e-7 */
 F.publish(unit,384400);
 const root=fakeRoot(),stars=fakeRoot();F.applyDestRoot(root,stars);
 let a=F.audit('dest',root.scale.x,stars.scale.x,1);
 assert.equal(a.ok,true);assert.equal(a.rootDriftPpm,0);assert.equal(a.starDriftPpm,0);
 /* near-field partition: metre root is intentional inside the pass,
    but if it survives to the recorder snapshot audit must flag it */
 assert.equal(F.setDestRootMode(root,'metre'),1);assert.equal(root.scale.x,1);
 a=F.audit('dest',root.scale.x,stars.scale.x,1);
 assert.equal(a.ok,false);assert.ok(a.rootDriftPpm>1e6,'drift ppm survives recorder rounding');
 assert.equal(F.setDestRootMode(root,'eye'),unit/1000);
 assert.equal(F.audit('dest',root.scale.x,stars.scale.x,1).ok,true);
 /* stale star counter-scale and non-identity surf root also flag */
 assert.equal(F.audit('dest',root.scale.x,1,1).ok,false);
 assert.equal(F.audit('surf',null,null,1).ok,true);
 assert.equal(F.audit('surf',null,null,2).ok,false);
 assert.equal(F.audit('dest',null,null,null).ok,null,'unknown, not guessed');
});

test('app wiring: single writer, delegation, camera writers untouched',()=>{
 const app=r('app.js');
 assert.ok(!app.includes('destRoot.scale.setScalar'),'no inline dest root writer');
 assert.ok(!app.includes('destinationStars.scale.setScalar'),'no inline star writer');
 assert.ok(app.includes('window.UniverseSharedFrame?.applyDestRoot(destRoot,destinationStars)'),'main writer routed');
 assert.equal((app.match(/setDestRootMode\(destRoot,'(metre|eye)'\)/g)||[]).length,4,'partition toggles routed');
 assert.ok(app.includes('if(typeof _simF!==\'undefined\'&&_simF&&_simF.frames)return _simF.frames'),'Simulation delegates to simulation-world contract');
 assert.ok(app.includes('frameAudit:window.UniverseSharedFrame?.audit'),'recorder provider audits live scale');
 /* camera framing arithmetic unchanged (bit-identical offsets/near) */
 for(const s of ['multiplyScalar(20.6*unit/1000)','addScaledVector(up,8*unit/1000)',
  'addScaledVector(nose,10*unit/1000)','destinationCamera.near=Math.max(1e-9,.15*unit/1000)',
  'UniverseSharedFrame?.publish(unit,view.rangeKm)'])
  assert.ok(app.includes(s),'camera/publish writer kept: '+s);
 for(const b of ['simulation-app.js','observation-app.js']){
  const src=r(b);assert.ok(src.includes('applyDestRoot(destRoot,destinationStars)'),b+' regenerated');
  assert.ok(!src.includes('destRoot.scale.setScalar'),b);new vm.Script(src);}
 assert.ok(r('simulation.html').includes('universe-simulation-world.js'));
 assert.ok(!r('observation.html').includes('universe-simulation-world.js'),'Observation fallback by design');
});

test('Observation fallback contract parity with simulation-world frames',()=>{
 const app=r('app.js');
 const m=app.match(/window\.UniverseSharedFrame=\(function\(\)\{[\s\S]*?\}\)\(\);/);
 assert.ok(m,'SharedFrame block extractable');
 const ctx=vm.createContext({window:{UniverseOneScene:{active:'dest',cameraState:()=>({fov:60})}},console});
 vm.runInContext(m[0],ctx);const FB=ctx.window.UniverseSharedFrame;
 const F=W.createFrameContract();
 for(const rangeKm of [6771,384400]){
  const unit=100/rangeKm;
  assert.equal(FB.publish(unit,rangeKm),F.publish(unit,rangeKm));
  const r1=fakeRoot(),s1=fakeRoot(),r2=fakeRoot(),s2=fakeRoot();
  assert.equal(FB.applyDestRoot(r1,s1),F.applyDestRoot(r2,s2));
  assert.equal(r1.scale.x,r2.scale.x);assert.equal(s1.scale.x,s2.scale.x);
  assert.equal(FB.m2u(24.25),F.m2u(24.25));assert.equal(FB.km2u(rangeKm),F.km2u(rangeKm));
  assert.deepEqual({...FB.audit('dest',r1.scale.x,s1.scale.x,1)},
                   {...F.audit('dest',r2.scale.x,s2.scale.x,1)});
  assert.equal(FB.describe().dest.localUnits,'m');
  assert.equal(FB.describe().dest.worldUnits,'eye-relative');
 }
 assert.equal(FB.publish(NaN,1),false);assert.equal(FB.publishRejects,1);
});

test('recorder surfaces unit-frame audit in summary, log and tail',()=>{
 const {summarizeState,formatLog,tailLog}=require('../universe-flight-recorder.js');
 const state={phase:'launch:coast',camera:{mode:'chase',frame:'dest',
  frameAudit:{ok:false,activeFrame:'dest',rangeKm:384400,rootDriftPpm:3843990000,
   starDriftPpm:0,surfDriftPpm:0,publishRejects:2}}};
 const sm=summarizeState(state);
 assert.equal(sm.camera.unitFrame,'dest');
 assert.equal(sm.camera.frameAudit.ok,false);
 assert.equal(sm.camera.frameAudit.publishRejects,2);
 const log=formatLog({mode:'simulation',build:'test',startedWall:0,cleanExit:true,
  device:{},events:[],lastState:state});
 assert.ok(log.includes('UNIT FRAME: dest ok=false'),'log line');
 assert.ok(log.includes('publishRejects=2'));
 const tail=tailLog(log+'\n[1.00s | x] snapshot '+JSON.stringify(state));
 assert.ok(tail.includes('UNIT FRAME:'),'tail keeps summary');
 assert.ok(tail.includes('unitFrame=dest/false'),'tail last-state flags drift');
 /* absent audit stays absent, never invented */
 assert.equal(summarizeState({camera:{}}).camera.frameAudit,null);
});
