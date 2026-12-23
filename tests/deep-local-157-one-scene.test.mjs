/* deep-local-157 one scene state.
 * Deleted: surf/dest roots, UniverseOneScene slots/activate
 * partition, env/fog/background/camera swaps, root-visibility
 * partition, FOV slot swap, Earth poseSurface/poseDestination
 * split. One worldRoot (always visible, identity scale) under
 * one worldScene; one background colour, one fog, one
 * environment slot claimed once, one camera, one light rig.
 * Values are driven continuously by altitude/clearance, never
 * by phase name, so program-variant state (light types/count,
 * castShadow, shadowMap, fog presence, env presence, camera)
 * is identical pad -> SECO -> departure -> return by
 * construction. Named compromises: surface tangent-metre and
 * destination absolute-metre children co-reside under the root
 * with one coordinate kind visible per rendered frame (root
 * never toggles); depth passes transiently null background and
 * narrow layers/near/far, restoring the same objects; capsule
 * adoption/residency/Observation separation remain 158.
 * Headless proof only; owner device flight governs. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=r('app.js'),cont=r('universe-continuous-earth.js'),
 cine=r('universe-cinematic.js');

test('157 roots/slots/activate/pose-split symbols absent from source and bundles',()=>{
 const dead=['surfRoot','destRoot','UniverseOneScene','poseSurface',
  'poseDestination(','updateDest(','posedDest','releaseLiveEnvironment',
  "activate('surf')","activate('dest')",'syncCameraAspect','surfCamera','surfScene'];
 for(const f of ['app.js','universe-continuous-earth.js','universe-cinematic.js',
  'universe-simulation-world.js','universe-flight-recorder.js',
  'universe-surface-passes.js','simulation-app.js','observation-app.js']){
  const src=r(f);
  for(const d of dead)assert.ok(!src.includes(d),f+' still has '+d);
 }
});

test('157 one root/scene/camera/rig wiring in app',()=>{
 assert.ok(app.includes("worldRoot.name='worldRoot (one universe, floating-origin metres)'"));
 assert.ok(app.includes('worldScene.add(worldRoot)'),'one root in one scene');
 assert.ok(!/worldRoot\.visible\s*=/.test(app),'root visibility never toggled');
 assert.ok(!/worldRoot\.scale\.(set|setScalar)/.test(app),'root scale never written (identity)');
 assert.ok(app.includes('worldRoot.add(worldSun,worldSun.target)')
  &&app.includes('worldRoot.add(worldHemi)')&&app.includes('worldRoot.add(worldAmbient)')
  &&app.includes("[worldSun,worldSun.target,worldHemi,worldAmbient]"),'one light rig resident');
 assert.ok(app.includes('worldSun.castShadow=true;worldSun.shadow.autoUpdate=false'),
  'cast state constant; shadow decisions by intensity');
 assert.ok(app.includes('renderer.shadowMap.enabled=true'),'shadowMap state constant');
 assert.ok(!/worldSun\.castShadow=false/.test(app),'castShadow never toggled off');
 assert.ok(app.includes("selectWorldKind('surface')")&&app.includes("selectWorldKind('destination')"),
  'coordinate-kind child selection, not root partition');
 assert.ok(app.includes('window.UniverseWorldScene='),'one scene-state API');
 assert.ok(app.includes('function driveSceneState(o)'),'continuous scene-state drive');
 assert.ok(app.includes('function worldVariantAudit()'),'program-variant audit');
 /* environment claimed once, never swapped at a flight boundary */
 assert.ok(app.includes('if(!worldScene.environment){'),'orbital env claims empty slot only');
 assert.ok(cine.includes('if(!scene.environment)scene.environment=hdr'),
  'cinematic HDR claims empty slot only');
 assert.ok(!app.includes('worldScene.environment=reflected||null'),
  'foreground pass never swaps environment identity');
 /* chosen FOV continuous: no slot restore, no flight clobber */
 assert.ok(app.includes("if(!(S.flight.physicalTransfer||S.flight.simOrbit))worldCamera.fov=60"),
  'destination default FOV only when no flight view owns it');
 assert.ok(!app.includes('surfFov=')||app.includes('worldCamera.fov=surfFov'),
  'ground FOV restore only at explicit mode exit');
 /* Earth one pose */
 assert.ok(cont.includes('state.pose=(centreM,quaternion,rootOffsetM,altitudeM)'));
 assert.ok(app.includes('cont.pose(pm,q.multiply(_earthBasisQ),worldRoot.position'),
  'absolute inputs to the one pose');
 assert.ok(app.includes("worldAdd(cont.group,'earth')"),'Earth group under one root');
});

/* ---- extract and run the real driveSceneState ---- */
class Color{constructor(h=0){this.isColor=true;this.set(h);}
 set(h){this.r=((h>>16)&255)/255;this.g=((h>>8)&255)/255;this.b=(h&255)/255;return this;}
 copy(c){this.r=c.r;this.g=c.g;this.b=c.b;return this;}
 lerp(c,t){this.r+=(c.r-this.r)*t;this.g+=(c.g-this.g)*t;this.b+=(c.b-this.b)*t;return this;}
 multiplyScalar(s){this.r*=s;this.g*=s;this.b*=s;return this;}
 add(c){this.r+=c.r;this.g+=c.g;this.b+=c.b;return this;}
 getHex(){return (Math.round(this.r*255)<<16)|(Math.round(this.g*255)<<8)|Math.round(this.b*255);}}
function loadDrive(){
 const i=app.indexOf('var _sceneBgDay'),j=app.indexOf('function worldVariantAudit');
 assert.ok(i>0&&j>i,'drive block found');
 const THREE={Color};
 const worldScene={background:new Color(0x01020a),
  fog:{isFog:true,color:new Color(0xd6e9f8),near:20,far:60000},
  environment:{isTexture:true},environmentIntensity:.42};
 const fn=new Function('THREE','worldScene',
  app.slice(i,j)+'\nreturn driveSceneState;');
 return{drive:fn(THREE,worldScene),worldScene,THREE};
}

test('157 background/fog/env identity continuous pad->SECO->departure->return',()=>{
 const{drive,worldScene,THREE}=loadDrive();
 const bg=worldScene.background,fog=worldScene.fog,env=worldScene.environment;
 const day=new THREE.Color(0x6ba8e0),fogDay=new THREE.Color(0xd6e9f8);
 const seq=[ /* altitude/clearance metres along the flight */
  {altitudeM:0,clearanceM:60,backgroundDay:day,fogColor:fogDay,fogFarBase:60000,dayMix:1,environmentIntensity:.42},
  {altitudeM:12000,clearanceM:12000,backgroundDay:day,fogColor:fogDay,fogFarBase:60000,dayMix:1,environmentIntensity:.6},
  {altitudeM:200000,clearanceM:200000,backgroundDay:day,fogColor:fogDay,fogFarBase:60000,dayMix:1,environmentIntensity:1},
  {altitudeM:384400000,clearanceM:384400000,backgroundDay:day,fogColor:fogDay,fogFarBase:60000,dayMix:1,environmentIntensity:1},
  {altitudeM:200000,clearanceM:200000,backgroundDay:day,fogColor:fogDay,fogFarBase:60000,dayMix:1,environmentIntensity:1},
  {altitudeM:0,clearanceM:60,backgroundDay:day,fogColor:fogDay,fogFarBase:60000,dayMix:1,environmentIntensity:.42}];
 const seen=[];
 for(const o of seq){drive(o);
  assert.equal(worldScene.background,bg,'background object never swapped');
  assert.equal(worldScene.fog,fog,'fog object never swapped');
  assert.equal(worldScene.environment,env,'environment object never swapped');
  seen.push({bg:bg.getHex(),near:fog.near,far:fog.far,envI:worldScene.environmentIntensity});}
 /* pad: day sky; orbit/departure: space; return to pad restores day */
 assert.equal(seen[0].bg,0x6ba8e0);
 assert.equal(seen[2].bg,0x01020a,'orbit background is space by altitude, not slot');
 assert.equal(seen[3].bg,0x01020a);
 assert.equal(seen[5].bg,0x6ba8e0,'return restores day through same object');
 /* fog far grows past target range so departure bodies never fog out,
  * and SECO fog matches the old continuous-Earth orbit values */
 assert.ok(seen[2].far>=4000000,'orbit fog far beyond Earth limb');
 assert.ok(seen[3].far>384400000,'departure fog far beyond Moon range');
 assert.ok(seen[0].far>=60000&&seen[0].near>=20);
 assert.equal(seen[0].envI,.42);assert.equal(seen[2].envI,1);
 /* continuity: small altitude step near SECO changes values smoothly */
 drive({altitudeM:199000,clearanceM:199000,backgroundDay:day,fogColor:fogDay,fogFarBase:60000,dayMix:1,environmentIntensity:1});
 const nearA=fog.near,farA=fog.far;
 drive({altitudeM:201000,clearanceM:201000,backgroundDay:day,fogColor:fogDay,fogFarBase:60000,dayMix:1,environmentIntensity:1});
 assert.ok(Math.abs(fog.near-nearA)<2000&&Math.abs(fog.far-farA)<100000,
  'no fog discontinuity across the old handoff altitude');
});

test('157 program-variant audit fields are phase-independent by construction',()=>{
 /* The audit reads only identity/type fields; drive changes values,
  * never types. Source-level: no variant-relevant assignment exists
  * outside one-time construction / claim-once / pass-local restore. */
 assert.equal((app.match(/worldScene\.fog\s*=(?!=)/g)||[]).length,1,
  'fog assigned once at construction');
 const variantWrites=[
  /worldScene\.background\s*=\s*new THREE\.Color\(0x(?!01020a)/g,
  /worldSun\.castShadow\s*=\s*false/g,/renderer\.shadowMap\.enabled\s*=\s*false/g,
  /worldHemi\.visible\s*=/g,/worldAmbient\.visible\s*=/g,/worldSun\.visible\s*=/g];
 for(const re of variantWrites)assert.ok(!re.test(app),'variant write '+re);
 /* background null is pass-local compositing with same-object restore */
 const nulls=(app.match(/worldScene\.background=null/g)||[]).length;
 const restores=(app.match(/worldScene\.background=(bg|background);/g)||[]).length;
 assert.ok(nulls>0&&restores>=nulls,'every pass-local background null restores same object');
 /* audit shape pinned */
 for(const k of ['rootVisible','rootScale','background','fog','environment',
  'lights','cameraFov','children'])
  assert.ok(app.includes(k+':')||app.includes(k+'='),'audit field '+k);
});

test('157 stamp everywhere required',()=>{
 for(const f of ['universe-build.js','index.html','simulation.html','observation.html','tools/shell.html'])
  assert.ok(r(f).includes('2026-12-23-deep-local-188'),f);
});
