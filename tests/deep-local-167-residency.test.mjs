/* deep-local-167 realism residency (headless, narrower than
 * device; never fixed/live/fps). Measured audit of tree /
 * cold entry / pad download / embedded GLB textures vs the
 * <~500 MiB target; KTX2/Basis source resolution with honest
 * JPG fallback (no encoder/.ktx2 standalone in tree yet);
 * angular-size admission budgets wired into Earth atlas
 * promotion; assembly admission mirrors lunx distance
 * residency. Authored ceiling != drawn resident. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const stat=f=>fs.statSync(new URL('../'+f,import.meta.url)).size;
globalThis.UniverseComponents=require('../universe-components.js');
const AC=require('../universe-asset-conditioning.js');
const auditTool=await import('../tools/audit-residency.mjs');
const A=auditTool.audit();
const MiB=1048576;

test('167 audit: tree + cold entry measured, not invented',()=>{
 assert.equal(A.tree.total,1202272689);
 assert.equal(A.tree.files,243);
 assert.equal(A.tree.byClass['assets/models'],1032101639);
 assert.equal(A.tree.byClass['assets/tex'],72703730);
 assert.equal(A.tree.byClass['assets/terrain'],31500455);
 assert.equal(A.tree.ktx2Files,0,'no standalone .ktx2 in tree');
 assert.deepEqual(A.ktx2EncoderTools,[],
  'no toktx/basisu encoder on PATH: encoder gap named');
 assert.equal(A.coldEntry.refs,68);
 assert.equal(A.coldEntry.total,4776382, /*169 catalogue sky*/
  '168: photo code offset by identical-segment comment trims');
 assert.ok(A.coldEntry.total<4.70*MiB-150000,
  `cold entry ${A.coldEntry.total} B margin `+
  `${Math.floor(4.70*MiB)-A.coldEntry.total} B`);
 assert.equal(A.dynamicImportBytes,194124,
  'GLTF+meshopt+KTX2Loader+ktx-parse dynamic imports');
 assert.equal(A.basisTranscoderBytes,584862,
  'basis transcoder conditional on KTX2 textures');
 assert.equal(A.fpsClaim,null);
});

test('167 audit: pad download + variants + GPU gate honesty',()=>{
 /* Production pad = partitioned site/booster/upper +
  * launchpad, uncompressed PNG/JPEG embedded images. */
 assert.equal(A.padModelBytes,220897422);
 assert.equal(A.gpuCandidatePadBytes,184326488);
 assert.equal(A.gpuReleaseApprovedPresent,false,
  'GPU/KTX2 candidates not runtime-approved: gate stays shut');
 assert.equal(A.variants['falcon-v60'].bytes,348943524);
 assert.equal(A.variants['falcon-v60-runtime'].bytes,157135456);
 assert.equal(A.variants['falcon-v60-mobile'].bytes,107075968);
 assert.ok(A.variants['falcon-v60-mobile'].extensions
  .includes('KHR_texture_basisu'));
 assert.ok(A.variants['falcon-v60-compressed'].extensions
  .includes('EXT_meshopt_compression'));
 const byId=Object.fromEntries(A.assemblies.map(a=>[a.id,a]));
 assert.equal(byId.upper.triangles,1204408);
 assert.equal(byId.booster.triangles,559430);
 assert.equal(byId.site.triangles,193712);
 assert.equal(byId.launchpad.triangles,319769);
 assert.equal(byId.upper.mime['image/png'],84);
 assert.equal(byId.booster.mime['image/png'],48);
 assert.equal(byId.launchpad.materials,191);
 assert.equal(byId.upper.imageBytes,50134708);
 assert.equal(byId.upper.geometryBytes,30616440);
 /* Authored texture GPU ceiling dwarfs download bytes:
  * PNG 4K maps decode to RGBA+mips. Mobile caps cut it. */
 assert.equal(byId.upper.authoredTextureGpuBytes,555957076);
 assert.equal(byId.upper.mobileCappedTextureGpuBytes,350436180);
 assert.equal(byId.launchpad.authoredTextureGpuBytes,836069972);
 assert.equal(byId.launchpad.mobileCappedTextureGpuBytes,22374996);
 assert.ok(byId.upper.basisEtc2TextureGpuBytes<
  byId.upper.authoredTextureGpuBytes/7,
  'Basis ETC2 estimate ~8x GPU saving, labelled estimate');
});

test('167 budget scenarios vs 500MiB: orbit-mobile only fits (168 night+mask counted)',()=>{
 const byName=Object.fromEntries(A.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['pad-mobile'].totalBytes,773098930); /*169 +sky geometry*/
 assert.equal(byName['pad-mobile'].withinTarget,false);
 assert.equal(byName['pad-mobile'].overByBytes,248810930);
 assert.equal(byName['pad-desktop'].totalBytes,2135548666); /*169 desktop sky 4096 counted*/
 assert.equal(byName['orbit-mobile'].totalBytes,483439656);
 assert.equal(byName['orbit-mobile'].withinTarget,true,
  'orbit fits only with site/booster/pad evicted');
 assert.equal(byName['orbit-desktop'].totalBytes,856732712);
 assert.equal(byName['orbit-desktop'].withinTarget,false);
 for(const s of A.scenarios)
  assert.match(s.kind,/ceiling estimate, not drawn resident/);
 /* Runtime module budget agrees byte-for-byte with audit. */
 for(const name of Object.keys(byName)){
  const b=AC.residencyBudget(name);
  assert.equal(b.totalBytes,byName[name].totalBytes,name);
  assert.equal(b.withinTarget,byName[name].withinTarget,name);
  assert.equal(b.fpsClaim,null);}
 assert.equal(AC.residencyBudget('nope'),null);
 assert.equal(AC.RESIDENCY_TARGET_BYTES,500*MiB);
});

test('167 catalogue pins match real files; KTX2 fallback honest',()=>{
 const cat=AC.textureCatalogue();
 assert.equal(cat.length,12);
 for(const e of cat){
  assert.equal(stat(e.path),e.fileBytes,e.id+' fileBytes');
  const head=fs.readFileSync(new URL('../'+e.path,
   import.meta.url)).subarray(0,65536);
  const d=auditTool.imageDims(head);
  assert.equal(d.width,e.width,e.id+' width');
  assert.equal(d.height,e.height,e.id+' height');
  assert.equal(e.ktx2,null,e.id+' no fake ktx2 path');
  const src=AC.resolveTextureSource(e.id,
   {ktx2Loader:true,gpuFormat:'etc2'});
  assert.equal(src.kind,'jpg-fallback',e.id);
  assert.match(src.reason,/encoder gap/);
  assert.equal(src.path,e.path);}
 /* Synthetic encoded entry: KTX2 only with loader+format. */
 const enc={id:'x',path:'x.jpg',width:4096,height:2048,
  ktx2:'x.ktx2',gpuBytes:44739244};
 assert.equal(AC.resolveTextureSource(enc,
  {ktx2Loader:true,gpuFormat:'etc2'}).kind,'ktx2');
 assert.equal(AC.resolveTextureSource(enc,
  {ktx2Loader:true,gpuFormat:'etc2'}).gpuBytes,5592405);
 assert.match(AC.resolveTextureSource(enc,{})
  .reason,/KTX2Loader unavailable/);
 assert.match(AC.resolveTextureSource(enc,
  {ktx2Loader:true}).reason,/no GPU compressed format/);
 assert.equal(AC.resolveTextureSource('nope',{}).kind,'missing');
 /* GPU byte math: exact mip chain, Basis estimates labelled. */
 assert.equal(AC.gpuTextureBytes(2048,1024),11184812);
 assert.equal(AC.gpuTextureBytes(8192,4096),178956972);
 assert.equal(AC.gpuTextureBytes(8192,4096,'etc2'),22369621);
 assert.equal(AC.gpuTextureBytes(4096,4096,'astc'),22369621);
 assert.equal(AC.gpuTextureBytes(0,0),0);
});

test('167 admission: angular hysteresis, pinned, budget gate',()=>{
 assert.equal(AC.textureAdmission({projectedPx:0.4,
  resident:true}).decision,'evict');
 assert.equal(AC.textureAdmission({projectedPx:0.4,
  resident:true,pinned:true}).decision,'keep',
  'pinned flown/close-Earth never evicted');
 assert.equal(AC.textureAdmission({projectedPx:1.0})
  .decision,'defer','below 1.25px admit band');
 assert.equal(AC.textureAdmission({projectedPx:1.0,
  resident:true}).decision,'keep','hysteresis band keeps');
 assert.equal(AC.textureAdmission({projectedPx:2000})
  .decision,'admit');
 assert.equal(AC.textureAdmission({projectedPx:2000})
  .neededWidth,4096);
 assert.equal(AC.textureAdmission({projectedPx:100})
  .neededWidth,512);
 const over=AC.textureAdmission({projectedPx:2000,
  gpuBytes:200*MiB,residentBytes:400*MiB});
 assert.equal(over.decision,'defer');
 assert.equal(over.reason,'over budget');
 assert.ok(over.overByBytes>0);
 assert.equal(AC.textureAdmission({projectedPx:2000,
  gpuBytes:200*MiB,residentBytes:400*MiB,pinned:true})
  .decision,'admit','pinned detail never budget-deferred');
 /* Assemblies mirror lunx distanceResidency bands. */
 const far=AC.assemblyAdmission({id:'booster',
  distanceM:500000,radiusM:25,resident:true,mobile:true});
 assert.equal(far.decision,'evict');
 assert.equal(far.textureGpuBytes,195734116);
 const near=AC.assemblyAdmission({id:'booster',
  distanceM:200,radiusM:25,mobile:true});
 assert.equal(near.decision,'admit');
 const upperFar=AC.assemblyAdmission({id:'upper',
  distanceM:400000000,radiusM:15,resident:true,mobile:true});
 assert.equal(upperFar.decision,'keep',
  'flown upper pinned at any distance');
 assert.equal(AC.assemblyAdmission({id:'nope'}).decision,
  'defer');
});

test('167 wiring: Earth atlas admission + KTX2 loader, no new program',()=>{
 const cont=r('universe-continuous-earth.js');
 assert.match(cont,/textureAdmission/);
 assert.match(cont,/neededWidth<=2048/);
 assert.match(cont,/atlasAdmission/);
 /* Close orbit admits hires; far departure defers. */
 const R=6371000;
 const orbit=AC.textureAdmission(
  {projectedPx:2*R*1000/(R+200000)});
 assert.ok(orbit.neededWidth>2048,
  '200km orbit keeps detailed Earth atlas');
 const far=AC.textureAdmission(
  {projectedPx:2*R*1000/(R+100000000)});
 assert.ok(far.neededWidth<=2048,'far disc defers hires decode');
 const lunx=r('lunx-assets.js');
 assert.match(lunx,/KTX2Loader/);
 assert.match(lunx,/setTranscoderPath/);
 assert.match(lunx,/approvedForRuntime===false/,
  'GPU candidates stay unapproved in code');
 assert.match(lunx,/v60-gpu-release-approved\.json/);
 /* No new shader program family for residency. */
 globalThis.UniversePlumes=require('../universe-plumes.js');
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31);
 const rep=AC.report();
 assert.equal(rep.residency.ktx2StandaloneFiles,0);
 assert.match(rep.residency.encoderGap,/no toktx\/basisu/);
 assert.equal(rep.residency.scenarios.length,4);
});

test('167 separation, stamp, bytes',()=>{
 const sim=r('simulation.html'),obs=r('observation.html');
 assert.match(r('tools/shell.html'),/var TOTAL=78,/);
 assert.match(sim,/var TOTAL=69,/);
 assert.match(obs,/var TOTAL=35,/);
 assert.ok(sim.includes('universe-asset-conditioning.js'));
 assert.ok(!obs.includes('universe-asset-conditioning.js'));
 assert.ok(!r('observation-app.js')
  .includes('UniverseAssetConditioning'));
 assert.ok(!r('observation-app.js').includes('textureAdmission'));
 for(const f of ['universe-build.js','index.html',
   'tools/shell.html','simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-23-deep-local-186'),f);
 const refs=[...new Set([...sim.matchAll(
   /(?:src|href)="([^"]+)"/g)].map(m=>m[1].split('?')[0])
  .filter(x=>x&&!x.startsWith('http')&&!x.startsWith('data:')))];
 let bytes=stat('simulation.html');
 for(const ref of refs)bytes+=stat(ref);
 assert.equal(bytes,A.coldEntry.total);
 assert.ok(bytes<4.70*MiB-150000,
  `simulation cold entry ${bytes} B, margin `+
  `${Math.floor(4.70*MiB)-bytes} B`);
});
