/* deep-local-80 unit frames, superseded by deep-local-155 one
 * floating-origin metre frame: the eye-relative contract
 * (unit=100/rangeKm, destRoot scale unit/1000, star counter-scale
 * 1000/unit, metre/eye partition toggle, publish/audit) is deleted
 * in both implementations. One root identity-scale metres (157);
 * destination children absolute heliocentric metres, camera-relative
 * rendering by root offset only. Recorder audit now flags any root
 * scale leaving identity. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const W=require('../universe-simulation-world.js');

test('metre frame descriptor: identity scale, fixed star shell',()=>{
 assert.equal(W.createFrameContract,undefined,'contract factory deleted');
 assert.equal(W.frames,undefined,'frames export deleted');
 const d=W.metreFrame.describe();
 assert.equal(d.units,'m');assert.equal(d.rootScale,1);
 assert.equal(d.root,'worldRoot');assert.equal(d.cameraRelative,'root-offset');
 assert.ok(d.farFloorM>d.starRadiusM,'far floor covers star shell');
 assert.equal(d.starRadiusM,5e11);
});

test('app wiring: root offset only, no scale writers, metre camera',()=>{
 const app=r('app.js');
 assert.ok(!app.includes('UniverseSharedFrame'),'unit contract gone from app');
 assert.ok(!/worldRoot\.scale\.(set|setScalar)/.test(app),'one root never scaled');
 assert.ok(app.includes('worldRoot.position.set(-_destOriginM[0],-_destOriginM[1],-_destOriginM[2])'),'root offset writer');
 assert.ok(app.includes('destinationStars.scale.setScalar(DEST_STAR_SCALE)'),'fixed star shell');
 assert.ok(app.includes('if(destinationStars)destinationStars.position.copy(_destOriginV)'),'stars centred on observer');
 assert.ok(app.includes('frameAudit:{activeFrame:_frame,ok:'),'recorder provider audits identity root scale');
 for(const s of ['multiplyScalar(20.6)','addScaledVector(up,8)',
  'addScaledVector(nose,10)','worldCamera.near=.15',
  '.setLength(24.256).add(_destOriginV)'])
  assert.ok(app.includes(s),'metre camera writer: '+s);
 for(const b of ['simulation-app.js','observation-app.js']){
  const src=r(b);assert.ok(src.includes('UniverseMetreFrame'),b+' regenerated');
  assert.ok(!src.includes('UniverseSharedFrame'),b);new vm.Script(src);}
 assert.ok(r('simulation.html').includes('universe-simulation-world.js'));
 assert.ok(!r('observation.html').includes('universe-simulation-world.js'),'Observation uses app descriptor');
});

test('Observation descriptor parity with simulation-world metreFrame',()=>{
 const app=r('app.js');
 const a=app.indexOf('var DEST_STAR_RADIUS_M='),b=app.indexOf('var surfYaw=0,');
 assert.ok(a>0&&b>a,'descriptor extractable');
 const ctx=vm.createContext({window:{},console,worldRoot:{scale:{x:1},position:{toArray:()=>[0,0,0]}},worldCamera:{fov:60},destinationStars:null});
 vm.runInContext(app.slice(a,b),ctx);const MF=ctx.window.UniverseMetreFrame;
 assert.equal(MF.units,W.metreFrame.units);
 assert.equal(MF.rootScale,W.metreFrame.rootScale);
 assert.equal(MF.starRadiusM,W.metreFrame.starRadiusM);
 assert.equal(MF.farFloorM,W.metreFrame.farFloorM);
 assert.equal(MF.describe().root,'worldRoot');
 assert.equal(MF.describe().cameraRelative,'root-offset');
});

test('recorder surfaces metre-frame audit in summary, log and tail',()=>{
 const {summarizeState,formatLog,tailLog}=require('../universe-flight-recorder.js');
 const state={phase:'launch:coast',camera:{mode:'chase',frame:'dest',
  frameAudit:{ok:false,activeFrame:'dest',rangeKm:384400,rootScale:2.6e-7,surfRootScale:1,starScale:44642857}}};
 const sm=summarizeState(state);
 assert.equal(sm.camera.unitFrame,'dest');
 assert.equal(sm.camera.frameAudit.ok,false);
 assert.equal(sm.camera.frameAudit.rootScale,0,'recorder rounding: drifted scale reads 0 vs identity 1, ok=false flags it');
 const log=formatLog({mode:'simulation',build:'test',startedWall:0,cleanExit:true,
  device:{},events:[],lastState:state});
 assert.ok(log.includes('UNIT FRAME: dest ok=false'),'log line');
 assert.ok(log.includes('rootScale=2.6e-7'));
 const tail=tailLog(log+'\n[1.00s | x] snapshot '+JSON.stringify(state));
 assert.ok(tail.includes('UNIT FRAME:'),'tail keeps summary');
 assert.ok(tail.includes('unitFrame=dest/false'),'tail last-state flags drift');
 assert.equal(summarizeState({camera:{}}).camera.frameAudit,null);
});
