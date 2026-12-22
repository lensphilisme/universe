/* deep-local-162 cutaway/inspection inside live Simulation +
 * cold-entry bytes. Known GLB parts solid, inferred internals
 * translucent+labelled (never real SpaceX internals), propellant
 * levels from solver consumption, temperature/damage colour,
 * char/deformation/severed lines from ComponentState, clipping
 * plane + isolation, eye-cycle cutaway with exit to exact prior
 * view, drag 360, pad-settle precompile, angular LOD, budget.
 * Bytes: generated bundles ship no comments (source keeps them),
 * line numbers preserved. Headless only. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const CA=require('../universe-cutaway.js');
const Spine=require('../universe-spine.js');
const Components=require('../universe-components.js');
const LC=require('../universe-launch-cam.js');
const app=r('app.js'),shell=r('tools/shell.html'),lunx=r('lunx-model.js'),
 falcon=r('universe-falcon.js'),builder=r('tools/build-entries.mjs');
function summaries(){
 return{centre:Components.summary(Components.createAssembly('core','centre')),
  stage2:Components.summary(Components.createAssembly('stage2','stage2')),
  trunk:Components.summary(Components.createAssembly('trunk','trunk')),
  capsule:Components.summary(Components.createAssembly('capsule','capsule'))};
}
const CAPS={stage1Kg:395700,stage2Kg:92670,capsuleKg:2562};
function state(extra={}){
 return CA.cutawayState({summaries:summaries(),
  propellant:{centreKg:200000,sideKg:300000,stage2Kg:40000},
  capsuleFuelKg:1281,capacities:CAPS,...extra});
}

test('162 bytes first: generated bundles strip comments, source keeps them',()=>{
 const sim=r('simulation-app.js'),obs=r('observation-app.js');
 assert.match(builder,/function stripComments/);
 assert.match(builder,/new Script\(stripped/,'parse-validated before write');
 assert.match(builder,/@license\|@preserve/,'licence comments kept');
 assert.match(builder,/lines\(stripped\) !== lines\(worldApp\)/,
  'line numbers preserved or build fails');
 assert.ok(app.includes('/*162'),'source keeps comments');
 assert.ok(!sim.includes('/* deep-local-54:'),'bundle comments stripped');
 assert.ok(!obs.includes('/* deep-local-54:'),'obs bundle stripped too');
 assert.ok(sim.includes('https://'),'string literals untouched');
 assert.ok(sim.length<app.length-400000,
  `sim bundle ${sim.length} vs app ${app.length}`);
 /* Cold-entry margin recovered from 283 B (161) to >200 KB;
  * 164 conditioning ~14 KB + 165 sever/debris ~21 KB + 166
  * cap-mesh wiring ~8 KB, margin ~157 KB, pin lowered to
  * >150 KB (163/165 pins are >150 KB). */
 const html=r('simulation.html');
 const refs=[...new Set([...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map(m=>m[1].split('?')[0])
  .filter(x=>x&&!x.startsWith('http')&&!x.startsWith('data:')))];
 let bytes=fs.statSync(new URL('../simulation.html',import.meta.url)).size;
 for(const ref of refs)
  bytes+=fs.statSync(new URL('../'+ref,import.meta.url)).size;
 assert.ok(bytes<4.70*1048576-150000,
  `simulation cold entry ${bytes} B, margin ${Math.floor(4.70*1048576)-bytes} B`);
});

test('162 known GLB solid, inferred internals translucent + labelled',()=>{
 const s=state();
 assert.ok(s.counts.known>40&&s.counts.inferred===18,s.counts);
 for(const p of s.parts){
  if(p.geometry==='known-glb'){
   assert.equal(p.opacity,1,p.id);assert.equal(p.labelKind,'known');
   assert.match(p.label,/authored GLB/);
  }else{
   assert.ok(p.opacity<1,p.id);assert.equal(p.labelKind,'inferred');
   assert.match(p.label,/inferred/);
   assert.equal(p.claimKind,'illustrative');
  }
 }
 assert.match(s.label,/inferred, not real SpaceX internals/);
 const ids=s.parts.filter(p=>p.geometry==='inferred').map(p=>p.id);
 for(const id of['core-lox-tank','core-rp1-tank','core-feed-line',
  'merlin-internals','stage2-lox-tank','mvac-internals','trunk-interior',
  'shield-layer-pica','shield-layer-tile','shield-layer-structure',
  'capsule-propellant-tanks','draco-pods','superdraco-pods','chute-bay',
  'packed-canopies'])assert.ok(ids.includes(id),id);
});

test('162 propellant levels fall with solver consumption; unknown labelled',()=>{
 const full=state({propellant:{centreKg:395700,stage2Kg:92670},
  capsuleFuelKg:2562});
 assert.equal(full.levels.centre.fraction,1);
 assert.equal(full.levels.capsule.fraction,1);
 const half=state();
 assert.ok(Math.abs(half.levels.centre.fraction-200000/395700)<1e-9);
 assert.equal(half.levels.capsule.fraction,.5);
 const empty=state({propellant:{centreKg:0,stage2Kg:0},capsuleFuelKg:0});
 assert.equal(empty.levels.centre.fraction,0);
 const tank=half.parts.find(p=>p.id==='core-lox-tank');
 assert.equal(tank.propellantFraction,half.levels.centre.fraction);
 const unknown=CA.cutawayState({summaries:summaries()});
 assert.equal(unknown.levels.centre.fraction,null);
 assert.equal(unknown.levels.centre.kind,'unknown');
 assert.equal(unknown.parts.find(p=>p.id==='core-lox-tank')
  .propellantFraction,null,'unknown level never invented');
});

test('162 temperature/damage colour, char, deformation, severed lines',()=>{
 const cold=CA.temperatureColour(290,0,0);
 const hot=CA.temperatureColour(1500,0,0);
 assert.ok(hot[0]>cold[0]&&hot[0]>hot[2]&&cold[2]>cold[0],'cold blue to hot red-white');
 const charred=CA.temperatureColour(1500,1,0);
 assert.ok(charred[0]<hot[0]*.3,'char darkens');
 const sums=summaries();
 const feed=sums.capsule.components.find(c=>c.id==='feed');
 feed.damage=.9;feed.char=.8;feed.deformation=.6;feed.ruptured=true;
 feed.temperatureK=1400;
 const shield=sums.capsule.components.find(c=>c.id==='heat-shield');
 shield.temperatureK=2200;shield.damage=.4;shield.char=.7;
 const s=CA.cutawayState({summaries:sums,capacities:CAPS,
  capsuleFuelKg:100});
 const line=s.parts.find(p=>p.id==='capsule-feed-lines');
 assert.equal(line.severed,true);assert.ok(line.severGap>.5);
 assert.equal(line.deformation,.6);
 const layer=s.parts.find(p=>p.id==='shield-layer-pica');
 assert.equal(layer.temperatureK,2200);
 assert.ok(layer.colour[0]>layer.colour[2],'hot shield layer glows');
 assert.ok(s.counts.severed>=1&&s.counts.ruptured>=1);
 const intact=state().parts.find(p=>p.id==='capsule-feed-lines');
 assert.equal(intact.severed,false,'intact feed never severed');
});

test('162 isolation + clipping plane follow the eye',()=>{
 const s=state({selectedId:'core-lox-tank'});
 const sel=s.parts.find(p=>p.id==='core-lox-tank');
 assert.equal(sel.selected,true);assert.equal(sel.opacity,1);
 assert.ok(s.parts.filter(p=>p.geometry==='inferred'&&p.id!=='core-lox-tank')
  .every(p=>p.opacity<=.12),'others ghosted under isolation');
 assert.ok(s.parts.filter(p=>p.geometry==='known-glb')
  .every(p=>p.opacity<=.18));
 const plane=CA.clipPlaneState(.7);
 assert.ok(Math.abs(Math.hypot(...plane.normal)-1)<1e-9,'unit normal');
 assert.equal(plane.keeps,'far-half');
 const turned=CA.clipPlaneState(.7+Math.PI);
 assert.ok(turned.normal[0]*plane.normal[0]<0,'cut follows drag yaw');
});

test('162 view state: enter/exit exact prior, drag 360, zoom clamp',()=>{
 const v=CA.createViewState();
 v.enter({mode:'dragon',yaw:1.2,pitch:.3,dist:24,fov:60},
  {yaw:.7,pitch:.18,dist:110});
 assert.equal(v.drag(698,0),true);
 assert.ok(Math.abs(v.state().yaw-.7)<.01,'698px drag wraps 360');
 v.zoom(100);assert.equal(v.state().dist,12,'zoom clamps at minimum');
 const out=v.exit();
 assert.deepEqual(out.prior,{mode:'dragon',yaw:1.2,pitch:.3,dist:24,fov:60},
  'exit returns exact prior view');
 assert.equal(out.active,false);
});

test('162 eye cycle: cutaway stop, exit exact prior, then advance',()=>{
 assert.deepEqual(LC.VIEWS,['ground','top','bottom','chase','orbit',
  'booster','dragon','cutaway','cabin','screens','window-fwd','window-side']);
 assert.ok(LC.ORBIT_VIEWS.includes('cutaway'));
 LC.reset();LC.set('dragon');LC.setDist(24);
 assert.equal(LC.cycle(),'cutaway');
 assert.equal(LC.cutawayReturn(),'dragon');
 LC.drag(300,40); /* drag orbits the cutaway stop itself */
 const snap=LC.viewsSnapshot();
 assert.ok(Math.abs(snap.dragon.dist-24)<1e-9,'dragon state untouched');
 assert.equal(LC.cycle(),'dragon','exit exact prior view');
 assert.equal(LC.cycle(),'cabin','next tap advances past cutaway');
 assert.equal(LC.cycle(),'screens');
 /* Destination cycle mirrors it. */
 const cut={};let cur='dragon';
 cur=LC.destinationEyeNext(cur,cut);assert.equal(cur,'cutaway');
 cur=LC.destinationEyeNext(cur,cut);assert.equal(cur,'dragon');
 cur=LC.destinationEyeNext(cur,cut);assert.equal(cur,'cabin');
 /* Handoff preserves the stop + its orbit state. */
 const stops=LC.handoffStops('cutaway',LC.viewsSnapshot(),{});
 assert.equal(stops.eyeStop,'cutaway');
 assert.ok(stops.eyeOrbits.cutaway,'cutaway orbit carried over handoff');
 LC.reset();
});

test('162 spine effects/recorder + pad-settle family; falcon capacities',()=>{
 const snap=Spine.snapshot({componentSummaries:summaries(),
  propellant:{centreKg:100000,stage2Kg:20000},
  propellantCapacities:{stage1Kg:395700,stage2Kg:92670},
  propulsion:{fuelKg:1000,dryKg:9500}});
 const e=Spine.effects(snap);
 assert.equal(e.cutaway.counts.inferred,18);
 assert.ok(Math.abs(e.cutaway.levels.centre.fraction-100000/395700)<1e-9);
 const rec=Spine.recorder(snap);
 assert.equal(rec.cutaway.inferred,18);
 assert.match(rec.cutaway.label,/not real SpaceX internals/);
 const fam=Spine.PROGRAM_FAMILIES.find(f=>f.id==='cutaway-family-shared');
 assert.ok(fam&&fam.route==='pad-settle','precompile at pad settle');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31); /*166 sever-cap family*/
 assert.match(falcon,/propellantCapacities: \{/);
 assert.match(falcon,/stage1Kg: VEHICLE\.stage1\.propellantKg/);
});

test('162 rig: liquids by fraction, severed split, LOD, budget',()=>{
 class V3{constructor(){this.x=0;this.y=0;this.z=0;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  copy(o){this.x=o.x;this.y=o.y;this.z=o.z;return this;}}
 class Obj{constructor(){this.children=[];this.position=new V3();
   this.scale=new V3();this.rotation={z:0};this.visible=true;
   this.quaternion={copy(o){return this;}};}
  add(o){this.children.push(o);}}
 class Mesh extends Obj{constructor(geo,mat){super();
  this.geometry=geo;this.material=mat;this.isMesh=true;}}
 const T={Group:Obj,Mesh,
  CylinderGeometry:class{},SphereGeometry:class{},BoxGeometry:class{},
  MeshBasicMaterial:class{constructor(o){Object.assign(this,o);
   this.color={setRGB(r,g,b){this.rgb=[r,g,b];}};}}};
 const rig=CA.createRig(T);
 assert.ok(rig&&rig.meshes.length>30,rig?.meshes.length);
 const anchor={position:new V3(),quaternion:{}};
 const anchors={centre:anchor,stage2:anchor,capsule:anchor};
 const sums=summaries();
 sums.centre.components.find(c=>c.id==='feed').ruptured=true;
 sums.centre.components.find(c=>c.id==='feed').damage=.9;
 const s=CA.cutawayState({summaries:sums,capacities:CAPS,
  propellant:{centreKg:395700/2,stage2Kg:92670},capsuleFuelKg:2562});
 const rep=CA.updateRig(rig,s,anchors,CA.lodForAngularSize(800));
 assert.equal(rep.visible,true);assert.ok(rep.meshes>20);
 const liquid=rig.meshes.find(m=>m.userData.cutawayId==='core-lox-tank'&&
  m.userData.role==='liquid');
 assert.ok(liquid.visible&&Math.abs(liquid.scale.y-11)<.01,
  'LOX liquid half of 22 m tank at half propellant');
 const severed=rig.meshes.find(m=>m.userData.role==='severed'&&
  m.userData.cutawayId==='core-feed-line');
 assert.equal(severed.visible,true,'severed feed segment shown split');
 const far=CA.updateRig(rig,s,anchors,CA.lodForAngularSize(30));
 assert.equal(far.visible,false,'far LOD hides internals, physics unchanged');
 assert.equal(CA.budgetReport().programs,1);
 assert.equal(CA.budgetReport().fpsClaim,null);
});

test('162 model/app wiring: ghost+clip, warmup, label, no panel',()=>{
 assert.match(lunx,/prepareCutaway/);
 assert.match(lunx,/clippingPlanes=\[cutawayPlane\]/);
 assert.match(lunx,/rec\.o\.material=on\?clone:\(rec\.clone\|\|rec\.originalMaterial\)/,
  'exit restores exact prior material incl char clone');
 assert.match(lunx,/cutawayRig\?\.precompileObjects/);
 assert.match(lunx,/updateCutaway\(st\)/);
 assert.match(app,/prepareCutaway\?\.\(\)/,'pad-settle warmup queue');
 assert.match(app,/window\.__cutawayActive/,'render clipping enable');
 assert.match(app,/function cutawayLabelSync/);
 assert.match(app,/cutawayLabelSync\(nxt\)/,'destination label sync');
 assert.match(r('style.css'),/\.cutaway-label\{[^}]*pointer-events:none/,
  'label never covers/blocks the ship');
 assert.match(app,/cutawayLabelSync\('ground'\);window\.__cutawayActive=false/,
  'exit clears cutaway, no leak');
});

test('162 separation, load order, stamp',()=>{
 const order=['universe-spine.js','universe-plumes.js',
  'universe-entry-aero.js','universe-cutaway.js','universe-components.js'];
 const at=order.map(f=>shell.indexOf('src="'+f));
 assert.ok(at.every((v,i)=>v>0&&(i===0||v>at[i-1])),'load order '+at);
 assert.match(shell,/var TOTAL=78,/);
 assert.match(r('simulation.html'),/var TOTAL=69,/);
 assert.match(r('observation.html'),/var TOTAL=35,/);
 assert.ok(r('simulation.html').includes('universe-cutaway.js'));
 assert.ok(!r('observation.html').includes('universe-cutaway.js'));
 assert.ok(!r('observation-app.js').includes('cutawayLabelSync'),
  'no cutaway code in Observation bundle');
 assert.match(r('universe-flight-worker.js'),/'universe-cutaway\.js'/);
 assert.match(r('universe-build.js'),/2026-12-22-deep-local-178/);
 assert.match(r('universe-cutaway.js'),/Visualize \(MIT licence\)/);
});
