import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-61: metre contract, shared-core tranches, Observation
 * capsule chain removal, detached-DOM deletion, yaw/pitch carry. */
test('deep-local-61 metre contract numeric',()=>{
 const app=read('app.js');
 const m=app.match(/window\.UniverseSharedFrame=\(function\(\)\{[\s\S]*?\}\)\(\);/);
 assert.ok(m);
 const ctx=vm.createContext({window:{UniverseOneScene:{active:'dest',cameraState:()=>({fov:60})}},console});
 vm.runInContext(m[0],ctx);
 const SF=ctx.window.UniverseSharedFrame;
 for(const rangeKm of [6771,384400,7000]){
  const unit=100/rangeKm;SF.publish(unit,rangeKm);
  assert.ok(Math.abs(SF.metresPerUnit-1000/unit)<1e-9);
  assert.ok(Math.abs(SF.m2u(SF.metresPerUnit)-1)<1e-12,'one dest unit in metres round-trips');
  const v=[20.6,8,10].map(x=>x*unit/1000); /* chase offset dest units */
  const vmtr=SF.vecU2m(v);
  assert.ok(Math.abs(Math.hypot(...vmtr)-Math.hypot(20.6,8,10))<1e-6,'chase offset is 24.25 m at any range');
  const back=SF.vecM2u(vmtr);
  back.forEach((x,i)=>assert.ok(Math.abs(x-v[i])<1e-12));
  assert.equal(SF.describe().dest.canonical,'m');
 }
});
test('deep-local-61 yaw/pitch carry',()=>{
 const Cam=vm.runInNewContext(read('universe-launch-cam.js')+';UniverseLaunchCam;');
 const g=Cam.handoffView('ground',{yaw:.7,pitch:-.2,fov:74});
 assert.equal(g.lookOrbit.yaw,.7);assert.equal(g.lookOrbit.pitch,-.2);
 const to={yaw:0,pitch:0,zoom:1};Cam.carryOrbit({yaw:.5,pitch:.1},to);
 assert.deepEqual(to,{yaw:.5,pitch:.1,zoom:1},'first entry seeds');
 const kept={yaw:.9,pitch:0,zoom:1};Cam.carryOrbit({yaw:.5,pitch:.1},kept);
 assert.equal(kept.yaw,.9,'dragged kind preserved');
 const app=read('app.js');
 assert.ok(app.includes('surfYaw:0'),'ground rendered surf yaw passed to handoff'); /* deep-local-114 not drag target */
 assert.ok(app.includes('carryOrbit?.(_fromOrbit,_toOrbit)'),'eye switch seeds fresh stop only'); /* deep-local-114 */
 /* return base = clean chase base exactly */
 assert.ok(app.includes('multiplyScalar(20.6*unit/1000).addScaledVector(up,8*unit/1000).addScaledVector(_camAxis,10*unit/1000).setLength(24.256*unit/1000)')); /* deep-local-62/114 flow axis, transported side, exact distance */
 assert.ok(!app.includes('distance*.9066'),'old return direction gone');
});
test('deep-local-61 separation: capsule chain, detached DOM, tranches',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 const simH=read('simulation.html'),obsH=read('observation.html');
 for(const f of ['universe-return-visual.js','universe-vehicle-detail.js','universe-cabin-hero.js','lunx-model.js','lunx-assets.js']){
  assert.ok(!obsH.includes('src="'+f),'obs no '+f);
  assert.ok(simH.includes('src="'+f),'sim keeps '+f);
 }
 assert.ok(!obs.includes('approvedDragonExtract'),'capsule load stripped from obs bundle');
 assert.ok(sim.includes('approvedDragonExtract'),'capsule load in sim bundle');
 assert.ok(obs.includes('Capsule is Simulation-only'),'inert stub in obs');
 for(const src of [app,sim,obs]){
  assert.ok(!src.includes('_obsDetached'),'detached registry gone');
  assert.ok(!src.includes('removeObservationComponents'),'detached machinery gone');
 }
 assert.ok(!sim.includes('function runSearch()'),'search stripped from sim');
 assert.ok(obs.includes('function runSearch()'),'search in obs');
 assert.ok(!obs.includes('function lcHudBubbleSync()'),'HUD bubble stripped from obs');
 assert.ok(sim.includes('function lcHudBubbleSync()'),'HUD bubble in sim');
 const tiles=read('universe-regional-tiles.js');
 assert.ok(tiles.includes('loadTileGlb')&&tiles.includes('adoptTile'),'regional tiles load without LunxAssets');
 assert.ok(!tiles.includes('window.LunxAssets.load(b,T)'),'no unguarded LunxAssets tile load');
 assert.equal((app.match(/@world:/g)||[]).length,151 /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */,'marker count deep-local-65');
 new vm.Script(sim);new vm.Script(obs);
 assert.ok(read('universe-build.js').includes('2026-12-20-deep-local-125'));
});
