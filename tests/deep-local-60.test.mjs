import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-60 one camera with intrinsics slot swap.
 * deep-local-157 deleted the slots: one camera, chosen
 * FOV/pose continuous across pad/SECO/orbit/departure/return. */
test('deep-local-60 camera slots deleted, chosen FOV continuous (157)',()=>{
 const app=read('app.js');
 for(const dead of ['UniverseOneScene','surfCamera','destinationCamera','syncCameraAspect','cameraState('])
  assert.ok(!app.includes(dead),'deleted '+dead);
 assert.ok(app.includes("if(!(S.flight.physicalTransfer||S.flight.simOrbit))worldCamera.fov=60"),
  'flight FOV never reset by destination frame');
 assert.ok(app.includes('worldCamera.aspect=innerWidth/innerHeight'),'resize writes the one camera');
});
test('deep-local-60 live unit contract numeric round-trip',()=>{
 /* deep-local-155: unit contract deleted; metre frame descriptor
  * is identity-scale at every range, no publish/conversion.
  * deep-local-157: descriptor names the one root. */
 const app=read('app.js');
 assert.ok(!app.includes('UniverseSharedFrame'),'unit contract gone');
 const _a=app.indexOf('var DEST_STAR_RADIUS_M='),_b=app.indexOf('var surfYaw=0,');
 assert.ok(_a>0&&_b>_a,'MetreFrame block present');
 const ctx=vm.createContext({window:{},console,
  worldRoot:{scale:{x:1},position:{toArray:()=>[0,0,0]}},
  worldCamera:{fov:60},destinationStars:null});
 vm.runInContext(app.slice(_a,_b),ctx);
 const MF=ctx.window.UniverseMetreFrame;
 assert.equal(MF.units,'m');assert.equal(MF.rootScale,1);
 assert.equal(MF.describe().root,'worldRoot');
 assert.equal(MF.describe().cameraRelative,'root-offset');
 assert.ok(MF.farFloorM>MF.starRadiusM,'far floor covers star shell');
});
test('deep-local-60 one camera wiring + recorder frame + stamp',()=>{
 const app=read('app.js');
 assert.ok(app.includes('worldRoot.position.set(-_destOriginM[0],-_destOriginM[1],-_destOriginM[2])'),'deep-local-155/157 root offset only');
 assert.ok(app.includes("S.frame.route==='destination'"),'recorder frame from render route');
 assert.ok(app.includes('multiplyScalar(20.6)'),'return offset true metres, deep-local-155');
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-176'));
 for(const b of ['simulation-app.js','observation-app.js']){const src=read(b);
  assert.ok(!src.includes('destinationCamera'),b);new vm.Script(src);}
 assert.ok(app.includes("cfg.id==='earth'&&typeof isSimulationEntry==='function'&&isSimulationEntry()"),'launch block sim-only');
 const simH=read('simulation.html'),obsH=read('observation.html');
 assert.ok(!simH.includes('<header class="top">'));assert.ok(!simH.includes('#cockpitMount'));
 assert.ok(!/data-mode="(?:flight|launch)"/.test(obsH));
 assert.ok(!simH.includes('entryPick')&&!obsH.includes('entryPick'),'dead picker handler gone');
});
