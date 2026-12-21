import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-60 one-scene step 5: ONE camera object, intrinsics+
 * layers+up+userData slot swap (pose excluded), live unit contract. */
test('deep-local-60 camera slot swap equivalence (extracted OneScene)',()=>{
 const app=read('app.js');
 const m=app.match(/window\.UniverseOneScene=\(function\(\)\{[\s\S]*?\}\)\(\);/);
 assert.ok(m,'OneScene block present');
 class Color{constructor(h){this.h=h;}}
 class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
  equals(v){return this.x===v.x&&this.y===v.y&&this.z===v.z;}}
 const surfRoot={name:'surfRoot',visible:true},destRoot={name:'destRoot',visible:true};
 const surfScene={name:'',children:[surfRoot,destRoot],background:new Color(0),fog:{far:6000},environment:null,environmentIntensity:1,backgroundIntensity:1,backgroundBlurriness:0};
 const surfCamera={fov:74,near:0.3,far:12000,aspect:0.5,zoom:1,layers:{mask:3},up:new V3(0,1,0),userData:{surf:1},
  position:new V3(10,2,3),proj:0,updateProjectionMatrix(){this.proj++;}};
 const ctx=vm.createContext({window:{},THREE:{Color,Vector3:V3},surfScene,surfRoot,destRoot,surfCamera,console});
 vm.runInContext(m[0],ctx);
 const OS=ctx.window.UniverseOneScene;
 OS.activate('surf');
 assert.equal(surfCamera.fov,74);assert.equal(surfCamera.layers.mask,3);
 // dest compile-chunk activate: pose must NOT clobber, intrinsics swap
 surfCamera.position.x=999;
 OS.activate('dest');
 assert.equal(surfCamera.position.x,999,'pose excluded from slot');
 assert.equal(surfCamera.fov,60);assert.equal(surfCamera.near,0.0001);
 assert.equal(surfCamera.far,24000);assert.equal(surfCamera.layers.mask,1);
 assert.equal(Object.keys(surfCamera.userData).length,0);
 // dest frame mutates intrinsics; surf slot must restore exactly
 surfCamera.fov=42;surfCamera.near=1e-9;surfCamera.far=99999;surfCamera.up.set?.(0,0,1);surfCamera.up.z=1;surfCamera.up.y=0;
 OS.activate('surf');
 assert.equal(surfCamera.fov,74);assert.equal(surfCamera.near,0.3);
 assert.equal(surfCamera.far,12000);assert.equal(surfCamera.layers.mask,3);
 assert.equal(surfCamera.userData.surf,1,'surf userData restored by ref');
 assert.equal(surfCamera.up.y,1);assert.equal(surfCamera.up.z,0);
 // dest mutations persisted in dest slot
 OS.activate('dest');
 assert.equal(surfCamera.fov,42);assert.equal(surfCamera.near,1e-9);
 // resize syncs both slots
 OS.syncCameraAspect(2);assert.equal(surfCamera.aspect,2);
 OS.activate('surf');assert.equal(surfCamera.aspect,2,'aspect both slots');
 assert.equal(OS.describe().camera.shared,true);
 assert.equal(OS.cameraState('dest').fov,42);
});
test('deep-local-60 live unit contract numeric round-trip',()=>{
 const app=read('app.js');
 const m=app.match(/window\.UniverseSharedFrame=\(function\(\)\{[\s\S]*?\}\)\(\);/);
 assert.ok(m,'SharedFrame block present');
 const ctx=vm.createContext({window:{UniverseOneScene:{active:'dest',cameraState:()=>({fov:60})}},console});
 vm.runInContext(m[0],ctx);
 const SF=ctx.window.UniverseSharedFrame;
 for(const rangeKm of [6771,384400,7000]){ /* parking, Moon, surface-ish */
  const unit=100/rangeKm;SF.publish(unit,rangeKm);
  for(const metres of [0.15,24.25,1000,6371000]){
   const u=SF.m2u(metres);
   assert.ok(Math.abs(u-metres*unit/1000)<1e-12);
   assert.ok(Math.abs(SF.u2m(u)-metres)<1e-6*metres+1e-9,'round-trip '+rangeKm+' '+metres);
  }
  assert.equal(SF.describe().unit,unit);
  assert.equal(SF.describe().activeFrame,'dest');
 }
});
test('deep-local-60 one camera wiring + recorder frame + stamp',()=>{
 const app=read('app.js');
 assert.ok(app.includes('destinationCamera=surfCamera;'),'one camera object');
 assert.ok(!app.includes('destinationCamera=(isSimulationEntry()'),'no second destination camera constructed');
 assert.ok(app.includes('UniverseSharedFrame?.publish(unit,view.rangeKm)'),'live unit published');
 assert.ok(app.includes("var _frame=window.UniverseOneScene?window.UniverseOneScene.active:'surf'"),'recorder active frame');
 assert.ok(app.includes('multiplyScalar(20.6*unit/1000)'),'return offset true 24.25m, deep-local-61 same base as clean chase');
 assert.ok(read('universe-build.js').includes('2026-12-20-deep-local-151'));
 for(const b of ['simulation-app.js','observation-app.js']){const src=read(b);assert.ok(src.includes('destinationCamera=surfCamera'),b);new vm.Script(src);}
 /* separation: wrong-world chrome removed at build, launch objects
  * Simulation-only on Earth surface */
 assert.ok(app.includes("cfg.id==='earth'&&typeof isSimulationEntry==='function'&&isSimulationEntry()"),'launch block sim-only');
 const simH=read('simulation.html'),obsH=read('observation.html');
 assert.ok(!simH.includes('<header class="top">'));assert.ok(!simH.includes('#cockpitMount'));
 assert.ok(!/data-mode="(?:flight|launch)"/.test(obsH));
 assert.ok(!simH.includes('entryPick')&&!obsH.includes('entryPick'),'dead picker handler gone');
});
