import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-62: audit P0/P1 yaw-pitch, metre Step A, shared tranches */
test('deep-local-62 observer sightline solver round-trip incl pole',()=>{
 const Cam=vm.runInNewContext(read('universe-launch-cam.js')+';UniverseLaunchCam;');
 for(const [b,u,y,p] of [[[0,-1,0],[0,1,0],.7,.3],[[1,0,0],[0,1,0],-.5,.2],
  [[.2,-.9,.39],[0,1,0],2,-.4],[[0,1,0],[0,1,0],-1.2,.5]]){
  const d=Cam.observerLookDir(b,u,y,p);
  const sol=Cam.lookFromDirection(d,b,u);
  const d2=Cam.observerLookDir(b,u,sol.yaw,sol.pitch);
  assert.ok(Math.hypot(...d.map((v,i)=>v-d2[i]))<1e-12,'round-trip '+y+','+p);
 }
 const app=read('app.js');
 assert.ok(app.includes('lookFromDirection(_desired.toArray()'),'ground sightline solver wired');
 assert.ok(app.includes('observerLookDirInto(_destBaseArr,_destUpArr'),'spherical observer application');
 assert.ok(app.includes('_tf.eyeStop=_hv.eyeStop'),'eyeStop set at handoff'); /* deep-local-114 all stops */
 assert.ok(app.includes('_tf.eyeOrbits=_hv.eyeOrbits'),'all stop orbits populated'); /* deep-local-114 */
 assert.ok(app.includes("if(f.eyeStop)return f.eyeStop==='observer'"),'drag routes by eye intent');
 assert.ok(app.includes('kitAttached'),'kit cabin cycle sync');
 /* return camera velocity basis, not anti-flow group nose */
 assert.ok(app.includes('_camAxis=_poseCamNose.set(flow[0],flow[1],flow[2])')); /* deep-local-114 flow axis, transported side */
 assert.ok(app.includes('multiplyScalar(20.6*unit/1000)'));
 assert.ok(app.includes('20.6/24.25*_ld'),'lander direction unified');
});
test('deep-local-62 metre Step A equivalence',()=>{
 const app=read('app.js');
 const m=app.match(/window\.UniverseSharedFrame=\(function\(\)\{[\s\S]*?\}\)\(\);/);
 const ctx=vm.createContext({window:{UniverseOneScene:{active:'dest',cameraState:()=>({fov:60})}},console});
 vm.runInContext(m[0],ctx);const SF=ctx.window.UniverseSharedFrame;
 for(const rangeKm of [6771,384400,6371]){
  const unit=100/rangeKm;SF.publish(unit,rangeKm);
  assert.equal(SF.destRootScale,unit/1000);
  /* world today (eye-relative) == rootScale x metre local */
  for(const metres of [24.25,6371000,384400000]){
   assert.ok(Math.abs(SF.destRootScale*metres-SF.m2u(metres))<1e-9*metres*unit);
  }
  /* body: scale ratio*unit today == rootScale x ratio*1000 metre local */
  const ratio=6371/1;assert.ok(Math.abs(SF.destRootScale*ratio*1000-ratio*unit)<1e-9);
  assert.equal(SF.describe().dest.destRootScale,unit/1000);
 }
});
test('deep-local-62 shared tranches + stamp',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 assert.ok(!sim.includes('function updatePositions()'),'positions out of sim');
 assert.ok(obs.includes('function updatePositions()'));
 assert.ok(!sim.includes('function applyTrueScaleSim()'));
 assert.ok(!obs.includes('function prebuildDestinationAtPadIdle()'),'prebuild out of obs');
 assert.ok(sim.includes('function prebuildDestinationAtPadIdle()'));
 assert.ok(obs.includes('destinationPrebuilt=new Set()'),'shared Set stub in obs');
 assert.equal((app.match(/@world:/g)||[]).length,151 /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */); /* deep-local-65 tranches */
 new vm.Script(sim);new vm.Script(obs);
 assert.ok(read('universe-build.js').includes('2026-12-20-deep-local-125'));
});
