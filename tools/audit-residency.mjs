/* deep-local-167 realism residency audit (offline, own code).
 * Measures what Simulation actually downloads / can reside:
 * tree bytes by class, cold-entry refs, dynamic module imports,
 * production pad model set (partitioned site/booster/upper +
 * launchpad) vs GPU-candidate pins vs master, embedded GLB
 * image/geometry bytes with authored vs mobile-capped GPU
 * texture estimates, standalone pad/orbit textures, and budget
 * scenarios vs the <~500 MiB owner target. Estimates are
 * labelled: authored ceiling != drawn resident (LOD/batching/
 * cold eviction decide drawn set; only the device census in
 * the flight recorder measures that). No fps claim.
 * Licence: own code. Visualize MIT labelling adapted;
 * Sculta/FlightGear GPL not copied/embedded/run.
 * Usage: node tools/audit-residency.mjs [--json] */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const MiB=1048576, TARGET=500*MiB;
const sz=p=>fs.statSync(path.join(root,p)).size;
const mib=n=>Math.round(n/MiB*10)/10;
/* RGBA8 + full mip chain, exact sum of levels. */
export function gpuRgbaBytes(w,h){
 let t=0;while(w>0&&h>0){t+=w*h*4;if(w===1&&h===1)break;
  w=Math.max(1,w>>1);h=Math.max(1,h>>1);}return t;}
/* Basis transcode targets, estimate: ETC2 RGB 4bpp, ASTC4x4 /
 * BC7 8bpp, each + mip chain (4/3 factor). */
export function gpuBasisBytes(w,h,format){
 const bpp=format==='astc'||format==='bc7'?1:0.5;
 return Math.round(w*h*bpp*4/3);}
export function imageDims(buf){
 if(buf.length>24&&buf.readUInt32BE(0)===0x89504e47)
  return {width:buf.readUInt32BE(16),height:buf.readUInt32BE(20),
   format:'png'};
 if(buf.length>4&&buf[0]===0xff&&buf[1]===0xd8){
  let i=2;while(i+9<buf.length){
   if(buf[i]!==0xff){i++;continue;}
   const m=buf[i+1];
   if(m>=0xc0&&m<=0xcf&&m!==0xc4&&m!==0xc8&&m!==0xcc)
    return {height:buf.readUInt16BE(i+5),
     width:buf.readUInt16BE(i+7),format:'jpeg'};
   i+=2+buf.readUInt16BE(i+2);} }
 return null;}
function walk(dir,out=[]){
 for(const e of fs.readdirSync(path.join(root,dir),
   {withFileTypes:true})){
  const p=dir+'/'+e.name;
  if(e.isDirectory())walk(p,out);else out.push(p);}return out;}
export function treeAudit(){
 const byClass={},byExt={};let total=0,files=0,ktx2=0;
 for(const p of walk('assets')){
  const s=sz(p);total+=s;files++;
  const cls=p.split('/').slice(0,2).join('/');
  byClass[cls]=(byClass[cls]||0)+s;
  const ext=path.extname(p).toLowerCase()||'(none)';
  byExt[ext]=(byExt[ext]||0)+s;if(ext==='.ktx2')ktx2++;}
 return {total,files,byClass,byExt,ktx2Files:ktx2};}
export function coldEntry(){
 const html=fs.readFileSync(path.join(root,'simulation.html'),
  'utf8');
 const refs=[...new Set([...html.matchAll(
   /(?:src|href)="([^"]+)"/g)].map(m=>m[1].split('?')[0])
  .filter(x=>x&&!x.startsWith('http')&&!x.startsWith('data:')))];
 const rows=refs.map(r=>({path:r,bytes:sz(r)}))
  .sort((a,b)=>b.bytes-a.bytes);
 return {htmlBytes:sz('simulation.html'),refs:rows,
  total:sz('simulation.html')+rows.reduce((a,r)=>a+r.bytes,0)};}
function glbParts(dir){
 const m=JSON.parse(fs.readFileSync(
  path.join(root,dir,'manifest.json'),'utf8'));
 const data=Buffer.concat(m.parts.map(p=>
  fs.readFileSync(path.join(root,dir,p.path))));
 const jl=data.readUInt32LE(12);
 const gltf=JSON.parse(data.subarray(20,20+jl).toString('utf8'));
 return {manifest:m,data,gltf,binOffset:20+jl+8};}
/* Embedded image/geometry audit for one partitioned GLB.
 * mobileCapPx: scenery cap (site 512 / pad 256, lunx-assets
 * capSceneTextures); vehicle assemblies cap data-slot maps
 * only at 512 (shareIdenticalTextures), colour stays full. */
export function assemblyAudit(id,dir,mobileCapPx){
 const {manifest,data,gltf,binOffset}=glbParts(dir);
 const bvs=gltf.bufferViews||[];
 const slots=new Map();
 const reg=(ti,slot)=>{if(!ti)return;
  const t=gltf.textures[ti.index];
  const src=t.extensions?.KHR_texture_basisu?.source??t.source;
  if(!slots.has(src))slots.set(src,new Set());
  slots.get(src).add(slot);};
 for(const mat of gltf.materials||[]){
  const pbr=mat.pbrMetallicRoughness||{};
  reg(pbr.baseColorTexture,'color');
  reg(pbr.metallicRoughnessTexture,'data');
  reg(mat.normalTexture,'data');reg(mat.occlusionTexture,'data');
  reg(mat.emissiveTexture,'color');}
 const mime={},unique=new Map();let imageBytes=0;
 (gltf.images||[]).forEach((im,i)=>{
  mime[im.mimeType]=(mime[im.mimeType]||0)+1;
  if(im.bufferView===undefined)return;
  const bv=bvs[im.bufferView];imageBytes+=bv.byteLength;
  const off=binOffset+(bv.byteOffset||0);
  const raw=data.subarray(off,off+bv.byteLength);
  const key=crypto.createHash('sha256').update(raw).digest('hex');
  if(unique.has(key)){for(const s of slots.get(i)||[])
    unique.get(key).slots.add(s);return;}
  const d=imageDims(raw);
  unique.set(key,{width:d?.width||0,height:d?.height||0,
   bytes:bv.byteLength,slots:new Set(slots.get(i)||[])});});
 const capped=(capFor)=>{let t=0;
  for(const v of unique.values()){
   let {width:w,height:h}=v;const cap=capFor(v);
   if(cap&&Math.max(w,h)>cap){const s=cap/Math.max(w,h);
    w=Math.max(1,Math.round(w*s));h=Math.max(1,Math.round(h*s));}
   t+=gpuRgbaBytes(w,h);}return t;};
 const authored=capped(()=>null);
 const mobile=capped(v=>mobileCapPx||
  (v.slots.size===1&&v.slots.has('data')?512:null));
 const geometryBytes=bvs.filter(bv=>
  bv.target===34962||bv.target===34963)
  .reduce((a,bv)=>a+bv.byteLength,0);
 return {id,dir,bytes:manifest.bytes,
  manifestBytes:sz(dir+'/manifest.json'),
  nodes:(gltf.nodes||[]).length,
  meshes:(gltf.meshes||[]).length,
  primitives:(gltf.meshes||[]).reduce(
   (a,m)=>a+m.primitives.length,0),
  materials:(gltf.materials||[]).length,
  textures:(gltf.textures||[]).length,
  images:(gltf.images||[]).length,mime,imageBytes,
  uniqueImages:unique.size,geometryBytes,
  authoredTextureGpuBytes:authored,
  mobileCappedTextureGpuBytes:mobile,
  basisEtc2TextureGpuBytes:Math.round(authored/8),
  extensionsUsed:gltf.extensionsUsed||[]};}
export const STANDALONE=[
 ['earth-2k','assets/tex/earth_daymap_2k.jpg','pad+orbit'],
 ['clouds-2k','assets/tex/earth_clouds_2k.jpg','pad+orbit'],
 ['night-2k','assets/tex/earth_nightmap_2k.jpg','pad+orbit'],
 ['sun-2k','assets/tex/sun_2k.jpg','pad+orbit'],
 ['moon-2k','assets/tex/moon_lroc_2k.jpg','pad+orbit'],
 ['sky','assets/tex/sky/nasa-milkyway-2020.jpg','pad+orbit'],
 ['earth-hires-8k','assets/tex/hires/earth.jpg','orbit-desktop'],
 ['earth-hires-4k','assets/tex/hires/earth-4k.jpg','orbit-mobile'],
 ['clouds-hires-8k','assets/tex/hires/earth-clouds-8k.jpg',
  'approach-desktop'],
 ['clouds-hires-4k','assets/tex/hires/earth-clouds-4k.jpg',
  'approach-mobile'],
 ['moon-hires-8k','assets/tex/hires/moon.jpg','moon-desktop'],
 ['moon-hires-4k','assets/tex/hires/moon-4k.jpg','moon-mobile'],
 ['earth-site-hd','assets/terrain/earth-site-hd.jpg','pad-desktop'],
 ['earth-site-hd-mobile','assets/terrain/earth-site-hd-mobile.jpg',
  'pad-mobile'],
 ['earth-region','assets/terrain/earth-region.jpg','pad'],
 ['road-albedo','assets/terrain/road-albedo.jpg','pad'],
 ['road-normal','assets/terrain/road-normal.jpg','pad'],
 ['road-roughness','assets/terrain/road-roughness.jpg','pad'],
 ['concrete-normal','assets/lighting/detail/concrete-normal.jpg',
  'pad-cinematic'],
 ['steel-normal','assets/lighting/detail/steel-normal.jpg',
  'pad-cinematic']];
export function standaloneAudit(){
 return STANDALONE.map(([id,p,role])=>{
  const head=Buffer.alloc(65536);
  const fd=fs.openSync(path.join(root,p),'r');
  const n=fs.readSync(fd,head,0,head.length,0);fs.closeSync(fd);
  const d=imageDims(head.subarray(0,n));
  /*169 sky capped to 2048 only on constrained/mobile
   * (capStartupTexture); desktop resides authored 4096. */
  const admitted=id==='sky'
   ?{width:2048,height:1024}:d;
  return {id,path:p,role,fileBytes:sz(p),
   width:d.width,height:d.height,
   gpuBytes:gpuRgbaBytes(d.width,d.height),
   admittedGpuBytes:gpuRgbaBytes(admitted.width,admitted.height),
   basisEtc2GpuBytes:gpuBasisBytes(d.width,d.height,'etc2')};});}
export function audit(){
 const tree=treeAudit(),cold=coldEntry();
 const assemblies=[
  assemblyAudit('site','assets/models/lunx-site-v60',512),
  assemblyAudit('booster','assets/models/lunx-booster-v60',null),
  assemblyAudit('upper','assets/models/lunx-upper-v60',null),
  assemblyAudit('launchpad','assets/models/launchpad',256)];
 /* Triangle/vertex counts from the 164 conditioning audit
  * (unique primitives; drawn set is LOD/batching dependent). */
 try{const m164=JSON.parse(fs.readFileSync(path.join(root,
   'assets/models/asset-manifest-164.json'),'utf8'));
  const byDir={site:'lunx-site-v60',booster:'lunx-booster-v60',
   upper:'lunx-upper-v60',launchpad:'launchpad'};
  for(const a of assemblies){const rec=m164.assets.find(
    x=>x.id===byDir[a.id]);
   a.triangles=rec?.geometry?.triangles??null;
   a.vertices=rec?.geometry?.vertices??null;}}catch{}
 const variants={};
 for(const id of ['falcon-v60','falcon-v60-runtime',
   'falcon-v60-mobile','falcon-v60-compressed',
   'lunx-dragon-v60']){
  const m=JSON.parse(fs.readFileSync(path.join(root,
   'assets/models',id,'manifest.json'),'utf8'));
  variants[id]={bytes:m.bytes,
   extensions:m.extensions||null};}
 /* GPU-candidate pins from lunx-assets GPU_CANDIDATES: packages
  * are NOT in the tree and NOT runtime-approved (no
  * v60-gpu-release-approved.json), so production cannot use
  * them today; bytes are the pinned candidate sizes. */
 const gpuCandidates={launchpad:41373032,'lunx-site-v60':18800284,
  'lunx-booster-v60':60954400,'lunx-upper-v60':63198772,
  'lunx-dragon-v60':33799268};
 const standalone=standaloneAudit();
 const byId=Object.fromEntries(standalone.map(s=>[s.id,s]));
 const dynImports=[
  'lib/three-r180/examples/jsm/loaders/GLTFLoader.js',
  'lib/three-r180/examples/jsm/libs/meshopt_decoder.module.js',
  'lib/three-r180/examples/jsm/loaders/KTX2Loader.js',
  'lib/three-r180/examples/jsm/libs/ktx-parse.module.js']
  .map(p=>({path:p,bytes:sz(p)}));
 const basisTranscoder=[
  'lib/three-r180/examples/jsm/libs/basis/basis_transcoder.js',
  'lib/three-r180/examples/jsm/libs/basis/basis_transcoder.wasm']
  .map(p=>({path:p,bytes:sz(p)}));
 const padModelBytes=assemblies.reduce((a,x)=>a+x.bytes+
  x.manifestBytes,0);
 /*169 catalogue sky geometry: HYG stars + valid OpenNGC rows,
  * 9 Float32 attributes each (pos3+color3+aSky3), shared by
  * every sky instance, counted once. */
 const _stars=JSON.parse(fs.readFileSync(path.join(root,
  'assets/data/stars.json'),'utf8')).stars
  .filter(r=>r&&r.slice(0,3).every(Number.isFinite)).length;
 const _deep=JSON.parse(fs.readFileSync(path.join(root,
  'assets/data/deepsky.json'),'utf8')).objects
  .filter(o=>o&&Number.isFinite(o.mag)&&o.size_arcmin>0
   &&Number.isFinite(o.ra_deg)&&Number.isFinite(o.dec_deg)).length;
 const skyGeometry169=(_stars+_deep)*36;
 const scenario=(name,assemblyIds,texIds,mobile)=>{
  const texGpu=assemblies.filter(a=>assemblyIds.includes(a.id))
   .reduce((t,a)=>t+(mobile?a.mobileCappedTextureGpuBytes
    :a.authoredTextureGpuBytes),0);
  const geo=assemblies.filter(a=>assemblyIds.includes(a.id))
   .reduce((t,a)=>t+a.geometryBytes,0);
  const standaloneGpu=texIds.reduce(
   (t,id)=>t+(id==='sky'&&!mobile?byId[id].gpuBytes
    :byId[id].admittedGpuBytes),0)+gpuRgbaBytes(720,361) /*168 mask*/
   +skyGeometry169; /*169 catalogue sky attributes, counted*/
  const total=texGpu+geo+standaloneGpu;
  return {name,assemblyTextureGpuBytes:texGpu,
   geometryBytes:geo,standaloneTextureGpuBytes:standaloneGpu,
   totalBytes:total,totalMiB:mib(total),targetBytes:TARGET,
   overByBytes:Math.max(0,total-TARGET),
   withinTarget:total<=TARGET,
   kind:'authored/admitted ceiling estimate, not drawn resident'};};
 const baseTex=['earth-2k','clouds-2k','night-2k','sun-2k','moon-2k','sky'];
 const scenarios=[
  scenario('pad-mobile',['site','booster','upper','launchpad'],
   baseTex,true),
  /* hires globe/atlas promotion is held at the pad (>25 km /
   * launch hold), so pad scenarios carry the 2K Earth. */
  scenario('pad-desktop',['site','booster','upper','launchpad'],
   baseTex,false),
  scenario('orbit-mobile',['upper'],
   [...baseTex.filter(x=>x!=='earth-2k'),'earth-hires-4k'],true),
  scenario('orbit-desktop',['upper'],
   [...baseTex.filter(x=>x!=='earth-2k'),'earth-hires-8k'],false)];
 const encoders=['toktx','basisu','ktx2ktx2'].filter(cmd=>
  (process.env.PATH||'').split(':').some(d=>{
   try{fs.accessSync(path.join(d,cmd),fs.constants.X_OK);
    return true;}catch{return false;}}));
 return {stamp:'2026-12-22-deep-local-178',targetBytes:TARGET,
  tree,coldEntry:{total:cold.total,htmlBytes:cold.htmlBytes,
   refs:cold.refs.length,top:cold.refs.slice(0,8)},
  dynamicImports:dynImports,
  dynamicImportBytes:dynImports.reduce((a,x)=>a+x.bytes,0),
  basisTranscoder,
  basisTranscoderBytes:basisTranscoder.reduce(
   (a,x)=>a+x.bytes,0),
  assemblies,padModelBytes,
  padModelMiB:mib(padModelBytes),
  gpuCandidatePadBytes:Object.entries(gpuCandidates)
   .filter(([k])=>k!=='lunx-dragon-v60')
   .reduce((a,[,v])=>a+v,0),
  gpuReleaseApprovedPresent:fs.existsSync(path.join(root,
   'assets/models/v60-gpu-release-approved.json')),
  variants,standalone,scenarios,
  skyCatalogue169:{stars:_stars,deepSky:_deep,geometryBytes:skyGeometry169,skyDesktopGpuBytes:byId.sky.gpuBytes,skyMobileGpuBytes:byId.sky.admittedGpuBytes},
  ktx2EncoderTools:encoders,
  fpsClaim:null,
  note:'headless byte/GPU-ceiling audit; device census governs'};}
if(process.argv[1]&&import.meta.url===
  new URL('file://'+process.argv[1]).href){
 const a=audit();
 if(process.argv.includes('--json'))
  console.log(JSON.stringify(a,null,1));
 else{
  console.log('tree',a.tree.total,'B',mib(a.tree.total),
   'MiB files',a.tree.files,'ktx2 files',a.tree.ktx2Files);
  for(const [k,v] of Object.entries(a.tree.byClass)
    .sort((x,y)=>y[1]-x[1]))
   console.log(' ',k,v,mib(v),'MiB');
  console.log('cold entry',a.coldEntry.total,'B refs',
   a.coldEntry.refs);
  console.log('dynamic imports',a.dynamicImportBytes,
   'basis transcoder (conditional)',a.basisTranscoderBytes);
  for(const x of a.assemblies)
   console.log(x.id,x.bytes,'B tris/nodes/mats/tex',
    x.primitives,x.nodes,x.materials,x.textures,
    'imgB',x.imageBytes,'geoB',x.geometryBytes,
    'texGPU authored',mib(x.authoredTextureGpuBytes),
    'MiB mobile-capped',mib(x.mobileCappedTextureGpuBytes),
    'MiB basis-etc2-est',mib(x.basisEtc2TextureGpuBytes),'MiB');
  console.log('pad models download',a.padModelBytes,'B',
   a.padModelMiB,'MiB; gpu-candidate pins',
   a.gpuCandidatePadBytes,'B approved file present:',
   a.gpuReleaseApprovedPresent);
  for(const s of a.scenarios)
   console.log(s.name,s.totalBytes,'B',s.totalMiB,
    'MiB within500MiB',s.withinTarget,'overBy',
    s.overByBytes);
  console.log('ktx2 encoders on PATH:',a.ktx2EncoderTools);
  console.log(a.note);}}
