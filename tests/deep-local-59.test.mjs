import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-59 one-scene step 4: surfRoot+destRoot under ONE scene.
 * Equivalence: sequential renders, atomic bg/fog/env/intensity swap
 * + root visibility (layer partition) at frame entry; async writers
 * route to surf slot. Cameras/unit frames remain distinct. */
test('deep-local-59 state swap equivalence (extracted OneScene)',()=>{
 const app=read('app.js');
 const m=app.match(/window\.UniverseOneScene=\(function\(\)\{[\s\S]*?\}\)\(\);/);
 assert.ok(m,'OneScene block present');
 class Color{constructor(h){this.h=h;}}
 class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}equals(v){return this.x===v.x&&this.y===v.y&&this.z===v.z;}} /* deep-local-60 camera slots */
 const surfRoot={name:'surfRoot',visible:true},destRoot={name:'destRoot',visible:true};
 const surfScene={name:'',children:[surfRoot,destRoot],background:new Color(0),fog:{far:6000},environment:null,environmentIntensity:1,backgroundIntensity:1,backgroundBlurriness:0};
 const ctx=vm.createContext({window:{},THREE:{Color,Vector3:V3},surfScene,surfRoot,destRoot,console});
 vm.runInContext(m[0],ctx);
 const OS=ctx.window.UniverseOneScene;
 assert.equal(OS.scene,surfScene);assert.equal(OS.active,'surf');OS.activate('surf'); /* frame entry; real destRoot also created hidden */
 assert.equal(surfRoot.visible,true);assert.equal(destRoot.visible,false,'dest excluded from surf passes/lights');
 // surf mutations (sky/cinematic) then switch to dest
 surfScene.background=new Color(0x87ceeb);surfScene.environment='surfEnv';surfScene.environmentIntensity=.42;surfScene.backgroundIntensity=.8;
 OS.activate('dest');
 assert.equal(surfScene.background.h,0x01020a,'dest bg');assert.equal(surfScene.fog,null,'dest fog null');
 assert.equal(surfScene.environment,null);assert.equal(surfScene.environmentIntensity,1);
 assert.equal(surfRoot.visible,false);assert.equal(destRoot.visible,true);
 // dest partition mutations restored by its own code; env set then back
 surfScene.environment='destEnv';surfScene.environmentIntensity=.36;
 OS.activate('surf');
 assert.equal(surfScene.background.h,0x87ceeb,'surf bg restored');assert.equal(surfScene.fog.far,6000,'surf fog restored');
 assert.equal(surfScene.environment,'surfEnv');assert.equal(surfScene.environmentIntensity,.42);assert.equal(surfScene.backgroundIntensity,.8);
 // async writer while dest active routes to surf slot only
 OS.activate('dest');OS.write('surf',{environment:'lateEnv',environmentIntensity:.48});
 assert.equal(surfScene.environment,'destEnv','dest env unpolluted by async surf write');
 OS.activate('surf');assert.equal(surfScene.environment,'lateEnv');
 assert.equal(OS.state('dest').environment,'destEnv');
 assert.equal(OS.describe().shared,true);
 OS.activate('bogus');assert.equal(OS.active,'surf','invalid mode no-op');
});
test('deep-local-59 one scene wiring + census + stamp',()=>{
 const app=read('app.js');
 assert.ok(app.includes('destinationScene=surfScene;'),'dest aliases shared scene');
 assert.ok(!app.includes('destinationScene=(isSimulationEntry()'),'no second destination Scene constructed');
 assert.ok(app.includes("window.UniverseOneScene?.activate('surf'); /* deep-local-59 step 4"));
 assert.ok(app.includes("window.UniverseOneScene?.activate('dest'); /* deep-local-59 step 4"));
 assert.ok(app.includes("destRoot.visible=window.UniverseOneScene?.active==='dest'"));assert.ok(app.includes('flightRoots.push(destRoot)'));assert.ok(app.includes('surfaceRoots.push(surfRoot)'));
 assert.ok(app.includes('oneScene:(window.UniverseOneScene?'));
 const adds=[...app.matchAll(/(surfScene|destinationScene)\.add\(([^)]*)\)/g)].map(x=>x[2]);
 assert.deepEqual(adds.sort(),['destRoot','surfRoot'],'only roots scene-level');
 assert.ok(read('universe-cinematic.js').includes("os.write('surf',props)"),'cinematic routes surf slot');
 assert.ok(read('universe-continuous-earth.js').includes("_os.state('surf')"),'continuous earth routes surf slot');
 assert.ok(read('universe-build.js').includes('2026-12-20-deep-local-109'));
 for(const b of ['simulation-app.js','observation-app.js']){const src=read(b);assert.ok(src.includes('UniverseOneScene'),b);new vm.Script(src);}
});
