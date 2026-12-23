/* deep-local-164 asset conditioning: GLB audit/manifest for
 * V60/Dragon/trunk/service assets in tree, component manifest
 * with unmapped-node build failure, distance LOD generation with
 * round-trip diff gates (originals authoritative), collision
 * hulls + clearance pairs ready for 165. Headless only; own
 * tools/code, Sculta GPL external-only, no FlightGear copy. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
globalThis.UniverseSpine=require('../universe-spine.js');
globalThis.UniversePlumes=require('../universe-plumes.js');
const Components=require('../universe-components.js');
const AC=require('../universe-asset-conditioning.js');
const manifest=JSON.parse(r('assets/models/asset-manifest-164.json'));
const byId=id=>manifest.assets.find(a=>a.id===id);
const shell=r('tools/shell.html');

test('164 catalogue: every asset in tree + honest missing service',()=>{
 const ids=AC.ASSETS.map(a=>a.id);
 for(const id of ['falcon-v60','falcon-v60-runtime',
  'falcon-v60-mobile','falcon-v60-compressed','lunx-booster-v60',
  'lunx-upper-v60','lunx-dragon-v60','lunx-site-v60','launchpad',
  'dragon-propulsion','flame-plume','service-module'])
  assert.ok(ids.includes(id),id);
 assert.equal(byId('service-module').present,false);
 assert.match(byId('service-module').note,/no GLB/);
 assert.equal(AC.hullById('service').kind,'estimated');
 for(const a of manifest.assets.filter(a=>a.present)){
  assert.equal(a.lengthMatches,true,a.id+' GLB length');
  if(a.declaredSha256)assert.equal(a.shaMatches,true,a.id+' sha');
  assert.ok(a.nodes>0&&a.meshNodes>0,a.id+' named parts');
  assert.match(a.units,/metres/,a.id+' units');
  assert.match(a.axes,/\+Y up/,a.id+' axes');
 }
});

test('164 audit: bounds, pivots, geometry stats are real',()=>{
 const booster=byId('lunx-booster-v60'),upper=byId('lunx-upper-v60'),
  dragon=byId('lunx-dragon-v60'),master=byId('falcon-v60');
 assert.ok(Math.abs(booster.worldAabb.min[1]-4.008)<0.01);
 assert.ok(Math.abs(upper.worldAabb.max[1]-70.355)<0.01);
 assert.ok(Math.abs(dragon.worldAabb.min[1]-62.51)<0.01);
 assert.ok(booster.pivotCount>=12,'hinge/pivot nodes');
 assert.ok(booster.pivots.some(p=>/grid_fin|leg/.test(p.name)));
 for(const a of [master,booster,upper,dragon]){
  const g=a.geometry;
  assert.ok(g.triangles>100000,a.id+' triangles');
  assert.ok(g.watertightPrimitives>0,a.id+' watertight prims');
  assert.ok(g.openPrimitives>0,a.id+' open shells reported');
  assert.ok(g.boundaryEdges>0,a.id+' boundary edges');
  assert.ok(Number.isFinite(g.nonManifoldEdges),a.id);
  assert.ok(Number.isFinite(g.degenerate),a.id);
 }
 assert.equal(master.geometry.triangles,3314641);
 assert.equal(byId('falcon-v60-runtime').geometry.triangles,
  master.geometry.triangles,'runtime geometry identical count');
 /* Compressed variants: geometry not decoded, never claimed. */
 for(const id of ['falcon-v60-mobile','falcon-v60-compressed']){
  assert.equal(byId(id).triangles,null,id);
  assert.match(byId(id).geometry.skipped,/compressed/,id);
 }
});

test('164 component manifest: flown nodes map, unmapped fails',()=>{
 for(const id of ['lunx-booster-v60','lunx-upper-v60',
  'lunx-dragon-v60','dragon-propulsion']){
  const cm=byId(id).componentManifest;
  assert.equal(cm.gate,true,id+' gated');
  assert.equal(cm.unmapped,0,id+' unmapped');
  assert.deepEqual(cm.unknownComponent,[],id);
  assert.equal(cm.ok,true,id);
 }
 assert.deepEqual(manifest.gateFailures,[]);
 /* Build failure, not silent decoration. */
 assert.throws(()=>AC.assertManifest(
  [{name:'mystery_widget',path:'/mystery_widget',mesh:true}],
  undefined,'synthetic'),/asset manifest failure/);
 const v=AC.validateManifest(
  [{name:'Merlin_1_nozzle',path:'/Merlin_1_nozzle',mesh:true}],'core');
 assert.equal(v.ok,true);assert.equal(v.counts['merlin-1'],1);
 /* Capsule fallback maps to a real ComponentState (shell). */
 assert.equal(Components.classifyNode('shroud','/shroud','capsule'),
  'shell');
 const capsuleIds=Components.createAssembly('capsule','capsule')
  .components.map(c=>c.id);
 assert.ok(capsuleIds.includes('shell'));
 assert.ok(!capsuleIds.includes('structure'));
 /* Every solver component has hull/sever/debris/thresholds. */
 const comps=AC.componentManifest();
 assert.ok(comps.length>=59);
 for(const c of comps){
  assert.ok(c.massKg>0,c.componentId);
  assert.ok(c.thresholds.failK>c.thresholds.softK,c.componentId);
  assert.ok(c.severPlane&&c.debrisVariant,c.componentId);
  assert.equal(c.inertiaKind,'estimated',c.componentId);
 }
 for(const kind of ['core','stage2','trunk','capsule','service'])
  assert.ok(comps.some(c=>c.assembly===kind),kind);
});

test('164 round-trip diff: runtime lossless, mobile/compressed lossy',()=>{
 const d=manifest.roundTripDiffsVsMaster;
 assert.equal(d['falcon-v60-runtime'].lossless,true);
 assert.equal(d['falcon-v60-runtime'].admittedForHero,true);
 for(const id of ['falcon-v60-mobile','falcon-v60-compressed']){
  assert.equal(d[id].lossless,false,id);
  assert.equal(d[id].admittedForHero,false,id);
  assert.ok(d[id].losses.some(l=>/textures 418->328/.test(l)),id);
 }
 assert.ok(d['falcon-v60-mobile'].losses
  .some(l=>/materials 320->313/.test(l)));
 /* Synthetic loss in any protected slot fails the gate. */
 const orig={nodes:10,meshes:5,materials:4,textures:4,images:4,
  animations:2,uvPrimitives:5,normalPrimitives:5,
  baseColorSlots:4,metallicRoughnessSlots:4,normalSlots:4,
  occlusionSlots:1,emissiveSlots:1,triangles:1000,
  worldAabb:{min:[0,0,0],max:[1,2,1]}};
 for(const f of ['nodes','materials','textures','uvPrimitives',
  'normalSlots','occlusionSlots','animations']){
  const c={...orig,[f]:orig[f]-1};
  assert.equal(AC.diffSummaries(orig,c).lossless,false,f);
 }
 assert.equal(AC.diffSummaries(orig,{...orig,triangles:500})
  .lossless,true,'triangle reduction alone is the LOD point');
});

test('164 LOD generation + gate: subpixel admitted, lossy rejected',()=>{
 assert.equal(AC.lodForAngularSize(500,{hero:true}).tier,'full');
 assert.equal(AC.lodForAngularSize(500,{}).tier,'full');
 assert.equal(AC.lodForAngularSize(60,{}).tier,'reduced-index');
 assert.equal(AC.lodForAngularSize(1,{}).tier,'culled-subpixel');
 assert.equal(AC.lodForAngularSize(NaN,{}).tier,'full');
 /* Synthetic grid decimation: originals untouched. */
 const pos=[],idx=[];
 for(let y=0;y<=10;y++)for(let x=0;x<=10;x++)pos.push(x/10,y/10,0);
 for(let y=0;y<10;y++)for(let x=0;x<10;x++){
  const a=y*11+x,b=a+1,c=a+11,d=c+1;idx.push(a,b,c,b,d,c);}
 const before=idx.slice();
 const dec=AC.decimateIndices(new Float32Array(pos),
  new Uint32Array(idx),0.25);
 assert.ok(dec.keptTriangles<200&&dec.keptTriangles>0);
 assert.ok(dec.errorM>0&&dec.errorM<0.4);
 assert.deepEqual(idx,before,'original indices authoritative');
 const orig={nodes:1,meshes:1,materials:1,textures:1,images:1,
  animations:0,uvPrimitives:1,normalPrimitives:1,
  baseColorSlots:1,metallicRoughnessSlots:1,normalSlots:1,
  occlusionSlots:0,emissiveSlots:0,triangles:200};
 const derived={...orig,triangles:dec.keptTriangles};
 assert.equal(AC.lodGate(orig,derived,0.4,60).ok,true);
 assert.equal(AC.lodGate(orig,derived,0.6,60).ok,false,
  'silhouette error over subpixel gate');
 assert.equal(AC.lodGate(orig,{...derived,textures:0},0.1,60).ok,
  false,'texture loss rejected');
 assert.equal(AC.lodGate(orig,{...derived,triangles:200},0.1,60).ok,
  false,'no reduction rejected');
 /* Real-asset trial recorded in manifest. */
 const trial=manifest.lodTrial;
 assert.equal(trial.asset,'dragon-propulsion');
 assert.ok(trial.trials.some(t=>t.gateOk),'admitted trial');
 assert.ok(trial.trials.some(t=>!t.gateOk),'rejected trial');
});

test('164 hulls + clearance pairs ready for 165 contact/sever',()=>{
 for(const id of ['core','interstage','stage2','trunk','capsule',
  'heat-shield','nose','chute-bay','service','grid-fin','leg',
  'heavy-strut'])assert.ok(AC.hullById(id),id);
 for(const p of AC.PLANES)assert.ok(p.id&&p.between.length===2);
 const pairIds=AC.PAIRS.map(p=>p.id);
 for(const id of ['trunk-capsule','capsule-service',
  'stage-separation','dragon-stage2','heavy-cores',
  'fin-interstage','leg-core','chute-bay-capsule','strut-cores'])
  assert.ok(pairIds.includes(id),id);
 /* Flat interface: 0 m = touching, 0.1 m = clear. */
 assert.equal(AC.separationClearance('trunk-capsule',
  {separationM:0}).clear,false);
 assert.equal(AC.separationClearance('trunk-capsule',
  {separationM:0.1}).clear,true);
 /* Tilt eats axial clearance. */
 assert.equal(AC.separationClearance('trunk-capsule',
  {separationM:0.1,tiltDeg:10}).clear,false);
 /* MVac nozzle inside interstage: 1 m is recontact, 5 m clear. */
 assert.equal(AC.separationClearance('stage-separation',
  {separationM:1}).recontact,true);
 assert.equal(AC.separationClearance('stage-separation',
  {separationM:5}).clear,true);
 /* Heavy skin gap 0.61 m at 4.27 m spacing (Heavy DIMS). */
 const heavy=AC.separationClearance('heavy-cores',
  {separationM:0});
 assert.ok(Math.abs(heavy.clearanceM-0.61)<1e-9);
 assert.equal(AC.hullById('heavy-strut').spacingM,4.27);
 assert.deepEqual(AC.hullById('heavy-strut').stationsY,[4.2,46.7]);
 /* Attached/contained overlap is by design, not recontact. */
 for(const id of ['fin-interstage','leg-core',
  'chute-bay-capsule','strut-cores']){
  const c=AC.separationClearance(id,{separationM:0});
  assert.equal(c.recontact,false,id);
  assert.equal(c.clear,true,id);
 }
});

test('164 separation, load order, stamp, bytes, licence',()=>{
 const order=['universe-components.js',
  'universe-asset-conditioning.js','universe-draco.js'];
 const at=order.map(f=>shell.indexOf('src="'+f));
 assert.ok(at.every((v,i)=>v>0&&(i===0||v>at[i-1])),
  'load order '+at);
 assert.match(shell,/var TOTAL=78,/);
 assert.match(r('simulation.html'),/var TOTAL=69,/);
 assert.match(r('observation.html'),/var TOTAL=35,/);
 assert.ok(r('simulation.html')
  .includes('universe-asset-conditioning.js'));
 assert.ok(!r('observation.html')
  .includes('universe-asset-conditioning.js'));
 assert.ok(!r('observation-app.js')
  .includes('UniverseAssetConditioning'));
 assert.match(r('universe-build.js'),/2026-12-22-deep-local-181/);
 assert.match(r('universe-asset-conditioning.js'),
  /Sculta \(GPL\) is external-only/);
 assert.match(r('tools/audit-assets.mjs'),/own code/);
 assert.match(r('lunx-model.js'),/assetConditioning/);
 const html=r('simulation.html');
 const refs=[...new Set([...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map(m=>m[1].split('?')[0])
  .filter(x=>x&&!x.startsWith('http')&&!x.startsWith('data:')))];
 let bytes=fs.statSync(new URL('../simulation.html',
  import.meta.url)).size;
 for(const ref of refs)
  bytes+=fs.statSync(new URL('../'+ref,import.meta.url)).size;
 assert.ok(bytes<4.70*1048576-150000,
  `simulation cold entry ${bytes} B, margin `+
  `${Math.floor(4.70*1048576)-bytes} B`);
});
