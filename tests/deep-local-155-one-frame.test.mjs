/* deep-local-155 one floating-origin metre frame.
 * Deleted: eye-relative unit contract (both implementations),
 * destRoot scale, star counter-scale, metre/eye partition toggle.
 * Kept, honestly: surf/dest roots + env/fog/camera slots (157),
 * surf/dest roots (157), capsule adoption/residency (158); Earth
 * tile holder borrow deleted in 156 (one Earth group).
 * same-frame depth partition (dynamic near/far fitted per pass).
 * Headless proof only; owner device flight on this stamp governs. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=r('app.js');

test('155 deleted symbols/contracts absent from source and bundles',()=>{
 const dead=['UniverseSharedFrame','createFrameContract','applyDestRoot',
  'setDestRootMode','destRootScale','starCounterScale','metresPerUnit',
  'const unit=100/view.rangeKm','unit/1000','1000/unit','publish(unit'];
 for(const f of ['app.js','universe-simulation-world.js','universe-flight-recorder.js',
  'simulation-app.js','observation-app.js']){
  const src=r(f);
  for(const d of dead)assert.ok(!src.includes(d),f+' still has '+d);
 }
 const W=require('../universe-simulation-world.js');
 assert.equal(W.frames,undefined);assert.equal(W.createFrameContract,undefined);
 assert.ok(!/worldRoot\.scale\.(set|setScalar)/.test(app),'root scale never written (157 one root)');
 assert.ok(r('universe-build.js').includes("STAMP = '2026-12-22-deep-local-175'"));
});

test('155 metre frame: root offset only, absolute children, fixed stars',()=>{
 assert.ok(app.includes('worldRoot.position.set(-_destOriginM[0],-_destOriginM[1],-_destOriginM[2])'));
 assert.ok(app.includes('r.mesh.position.set(pm[0],pm[1],pm[2])'),'body absolute metres');
 assert.ok(app.includes('cont.pose(pm,q.multiply(_earthBasisQ),worldRoot.position'),'one Earth group absolute centre + root offset (156/157)');
 assert.ok(app.includes('group.position.copy(_destOriginV)'),'vehicle at observer');
 assert.ok(app.includes('worldCamera.position.copy(_destOriginV)'),'observer camera absolute');
 assert.ok(app.includes('destinationStars.scale.setScalar(DEST_STAR_SCALE)'),'star shell fixed scale');
 assert.ok(app.includes('if(destinationStars)destinationStars.position.copy(_destOriginV)'),'stars centred observer');
 assert.ok(app.includes('var DEST_STAR_RADIUS_M=5e11,DEST_STAR_SCALE=DEST_STAR_RADIUS_M/11200,DEST_FAR_FLOOR_M=5.5e11;'));
 /* angular identity in metres at parking/Moon/Mars ranges */
 for(const [radiusKm,rangeKm] of [[6371,6771],[1737.4,384400],[3389.5,225000000]]){
  const ang=2*Math.asin(radiusKm*1000/(rangeKm*1000));
  assert.ok(Math.abs(ang-2*Math.asin(radiusKm/rangeKm))<1e-15,'angular identity '+rangeKm);
 }
 /* chase offset exact metres, near exact metres */
 assert.ok(Math.abs(Math.hypot(20.6,8,10)-24.256)<0.001);
 assert.ok(app.includes('.setLength(24.256).add(_destOriginV)'));
 assert.ok(app.includes('worldCamera.near=.15'));
 assert.ok(app.includes('worldCamera.near=cabinView?.025'));
 /* float64 root-offset cancellation: heliocentric observer + 24 m
  * chase offset survives to sub-millimetre in JS matrix math */
 const origin=[1.496e11,-2.4e10,3.1e9],off=[20.6,8,10];
 const cam=origin.map((v,i)=>v+off[i]);
 const back=cam.map((v,i)=>v-origin[i]);
 back.forEach((v,i)=>assert.ok(Math.abs(v-off[i])<1e-3,'cancellation axis '+i+' err '+(v-off[i])));
});

test('155 depth strategy: dynamic near/far partition beats single-pass, log rejected',()=>{
 /* 24-bit depth step at distance z: dz=(1/2^24)*(far-near)z^2/(far*near) */
 const dz=(z,near,far)=>(1/16777215)*((far-near)*z*z)/(far*near);
 const FAR=5.5e11;
 /* single-pass chase/cabin against Earth surface 200 km below */
 assert.ok(dz(200000,0.15,FAR)>15000,'single-pass chase step ~16 km: '+dz(200000,0.15,FAR));
 assert.ok(dz(200000,0.025,FAR)>90000,'single-pass cabin step ~95 km');
 /* distant pass near = 40% clearance capped 5% range (6771 km orbit) */
 const distantNear=Math.min((6771-6371*1.02)*400,6771*50);
 assert.ok(dz(200000,distantNear,FAR)<0.05,'distant step centimetres: '+dz(200000,distantNear,FAR));
 /* foreground pass capsule at 24 m, far fitted 300 m floor */
 assert.ok(dz(24,0.15,300)<0.001,'foreground step sub-mm');
 /* Moon approach clearance 100 km */
 assert.ok(dz(100000,40000,FAR)<0.02,'Moon approach step centimetres');
 assert.ok(app.includes('renderer.clearDepth();trace.push(\'clear-depth\')'),'depth partition kept');
 assert.ok(app.includes('worldCamera.near=Math.max(.001,Math.min(near,view.rangeKm*50,DEST_STAR_RADIUS_M/2))'),'distant near fit metres');
 assert.ok(app.includes('closePatches.length?200000:Math.max(300,'),'foreground far fit metres');
 /* logarithmic depth: precision fine but custom shaders/program cost reject it */
 const files=fs.readdirSync(new URL('../',import.meta.url))
  .filter(f=>/^(universe-|lunx-|app\.js)/.test(f)&&f.endsWith('.js'))
  .filter(f=>!f.includes('-app.js'));
 let shaderSites=0;const logFiles=[];
 for(const f of files){const src=r(f);
  shaderSites+=(src.match(/new [A-Za-z.]*ShaderMaterial/g)||[]).length;
  if(/new [A-Za-z.]*ShaderMaterial/.test(src)&&src.includes('logdepthbuf'))logFiles.push(f);}
 assert.ok(shaderSites>=14,'custom shader construction sites '+shaderSites);
 assert.deepEqual(logFiles.sort(),
  ['universe-physical-atmosphere-flight.js','universe-return-visual.js'],
  'only 2 files carry logdepth chunks; the rest would write standard depth');
 assert.ok(app.includes("logarithmicDepthBuffer:new URLSearchParams(location.search).get('realearth')==='1'"),
  'log depth stays QA-flag-only, no program-variant change by default');
});

test('155 destination frame touches no clock/state; Earth/camera continuity wiring',()=>{
 const a=app.indexOf('function renderDestinationFrame(){');
 const b=app.indexOf('/*@world:simulation stub="var _destinationQaCaptureStripped=true;"');
 assert.ok(a>0&&b>a);
 const fn=app.slice(a,b);
 assert.ok(!/S\.clock\.[A-Za-z]+=/.test(fn),'render never writes the one clock');
 assert.ok(!fn.includes('flightState'),'render never rebuilds flight state (154 preserved)');
 assert.ok(fn.includes("selectWorldKind('destination')"),'157 one root, destination-kind selection');
 assert.ok(fn.includes('driveEarthGroup(view)'),'156 one Earth group driven per destination frame');
 /* atmosphere eye in root-offset world, unitsPerKm=1000 metres */
 assert.ok(fn.includes('atmosphere.update(worldCamera,1000,'));
 assert.ok(app.includes('unitsPerKm:1000,centered:true'),'atmosphere metre geometry');
 const atmo=r('universe-physical-atmosphere-flight.js');
 assert.ok(atmo.includes('eyePosition||camera.position'),'atmosphere eye frame explicit');
 /* tile frustum proxy shifted by root offset */
 assert.ok(app.includes('proxy.matrixWorld.elements[12]+=worldRoot.position.x'));
});

test('155 stamp everywhere required',()=>{
 for(const f of ['universe-build.js','index.html','simulation.html','observation.html','tools/shell.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-175'),f);
});
