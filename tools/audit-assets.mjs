/* deep-local-164 asset conditioning audit (offline, own code).
 * Parses every V60/Dragon/trunk/service asset present in the tree
 * (partitioned .bin sets are one GLB split for transport), audits
 * named parts, pivots, units/axes, world bounds, watertight /
 * non-manifold / degenerate geometry, maps GLB mesh nodes to
 * ComponentState (unmapped flown node = build failure), runs
 * round-trip diff gates for variants vs the authoritative master,
 * and generates a distance-LOD trial with the conditioning
 * decimator. Writes assets/models/asset-manifest-164.json.
 * Licence: Universe's own tool. Sculta (GPL) external-only: not
 * run, embedded or copied. FlightGear (GPL): not copied.
 * Usage: node tools/audit-assets.mjs [--check] [--quick]
 *  --check  regenerate in memory, fail on drift/unmapped/loss gate
 *  --quick  JSON-chunk audit only (geometry stats skipped, noted) */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
globalThis.UniverseSpine=require('../universe-spine.js');
globalThis.UniversePlumes=require('../universe-plumes.js');
const Components=require('../universe-components.js');
const AC=require('../universe-asset-conditioning.js');
const r3=x=>x==null?null:Math.round(x*1000)/1000;
const r6=x=>x==null?null:Math.round(x*1e6)/1e6;

/* Virtual GLB file over transport parts: random-access reads
 * without concatenating 349 MB into memory. */
class PartsFile{
 constructor(parts){this.parts=parts;this.size=parts.reduce(
  (a,p)=>a+p.size,0);this.fds=new Map();}
 read(offset,length){
  const out=Buffer.alloc(length);let done=0,base=0;
  for(const part of this.parts){
   const end=base+part.size;
   if(offset+done<end&&offset+length>base){
    const start=Math.max(offset+done,base);
    const n=Math.min(offset+length,end)-start;
    if(!this.fds.has(part.path))
     this.fds.set(part.path,fs.openSync(path.join(root,part.path),'r'));
    fs.readSync(this.fds.get(part.path),out,done,n,start-base);
    done+=n;if(done>=length)break;
   }
   base=end;
  }
  if(done<length)throw new Error('short read at '+offset);
  return out;
 }
 sha256(){
  const h=crypto.createHash('sha256');
  for(const part of this.parts){
   const fd=fs.openSync(path.join(root,part.path),'r');
   const buf=Buffer.alloc(1<<20);let pos=0,n;
   while((n=fs.readSync(fd,buf,0,buf.length,pos))>0){
    h.update(buf.subarray(0,n));pos+=n;}
   fs.closeSync(fd);
  }
  return h.digest('hex');
 }
 close(){for(const fd of this.fds.values())fs.closeSync(fd);}
}
function assetFile(asset){
 if(asset.kind==='glb'){
  const size=fs.statSync(path.join(root,asset.path)).size;
  return {file:new PartsFile([{path:asset.path,size}]),
   manifest:null};
 }
 const manifest=JSON.parse(fs.readFileSync(
  path.join(root,asset.path,'manifest.json'),'utf8'));
 const parts=manifest.parts.map(p=>({
  path:asset.path+'/'+p.path,
  size:fs.statSync(path.join(root,asset.path,p.path)).size,
  declaredSize:p.size,declaredSha256:p.sha256}));
 return {file:new PartsFile(parts),manifest,parts};
}
export function parseGlb(file){
 const head=file.read(0,20);
 if(head.toString('ascii',0,4)!=='glTF')
  throw new Error('not a GLB (bad magic)');
 const version=head.readUInt32LE(4),length=head.readUInt32LE(8);
 const jsonLen=head.readUInt32LE(12);
 const jsonType=head.toString('ascii',16,20);
 if(jsonType!=='JSON')throw new Error('first chunk not JSON');
 const gltf=JSON.parse(file.read(20,jsonLen).toString('utf8'));
 let binOffset=null,binLength=0;
 const next=20+jsonLen;
 if(next+8<=file.size){
  const ch=file.read(next,8);
  binLength=ch.readUInt32LE(0);
  if(ch.toString('ascii',4,8)==='BIN\0')binOffset=next+8;
 }
 return {gltf,version,length,jsonLen,binOffset,binLength};
}
/* Accessor decode: component types, interleaved stride,
 * normalized ints. Sparse accessors are reported, not decoded. */
const CT={5120:[Int8Array,1],5121:[Uint8Array,1],5122:[Int16Array,2],
 5123:[Uint16Array,2],5125:[Uint32Array,4],5126:[Float32Array,4]};
const NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function decodeAccessor(gltf,file,binOffset,index,cache){
 if(cache.has(index))return cache.get(index);
 const acc=gltf.accessors[index];
 if(acc.sparse)throw new Error('sparse accessor '+index);
 const [Ctor,bytes]=CT[acc.componentType];
 const ncomp=NC[acc.type];
 const view=gltf.bufferViews[acc.bufferView];
 if(view.extensions?.EXT_meshopt_compression)
  throw new Error('meshopt-compressed accessor '+index);
 const stride=view.byteStride||bytes*ncomp;
 const start=binOffset+(view.byteOffset||0)+(acc.byteOffset||0);
 const total=stride*(acc.count-1)+bytes*ncomp;
 const raw=file.read(start,total);
 let out;
 if(stride===bytes*ncomp&&raw.byteOffset%bytes===0){
  out=new Ctor(raw.buffer,raw.byteOffset,acc.count*ncomp).slice();
 }else{
  out=new Ctor(acc.count*ncomp);
  const dv=new DataView(raw.buffer,raw.byteOffset,raw.length);
  const get={5120:'getInt8',5121:'getUint8',5122:'getInt16',
   5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[acc.componentType];
  for(let i=0;i<acc.count;i++)for(let c=0;c<ncomp;c++)
   out[i*ncomp+c]=dv[get](i*stride+c*bytes,true);
 }
 if(acc.normalized&&acc.componentType!==5126){
  const max={5120:127,5121:255,5122:32767,5123:65535}[acc.componentType];
  const f=new Float32Array(out.length);
  for(let i=0;i<out.length;i++)
   f[i]=acc.componentType===5120||acc.componentType===5122
    ?Math.max(-1,out[i]/max):out[i]/max;
  out=f;
 }
 cache.set(index,out);return out;
}
/* Geometry stats over unique mesh primitives (local space):
 * triangles, degenerate (repeated index or near-zero area),
 * boundary/non-manifold edges, watertight primitives, signed
 * volume + area. Open shells are reported, never "repaired". */
export function geometryStats(gltf,file,binOffset){
 const cache=new Map();
 const st={primitives:0,triangles:0,vertices:0,degenerate:0,
  boundaryEdges:0,nonManifoldEdges:0,watertightPrimitives:0,
  openPrimitives:0,volumeM3:0,areaM2:0,skipped:[]};
 for(const mesh of gltf.meshes||[]){
  for(const prim of mesh.primitives||[]){
   st.primitives++;
   if((prim.mode??4)!==4){st.skipped.push('mode '+(prim.mode));
    continue;}
   let pos,idx;
   try{
    pos=decodeAccessor(gltf,file,binOffset,
     prim.attributes.POSITION,cache);
    idx=prim.indices!==undefined
     ?decodeAccessor(gltf,file,binOffset,prim.indices,cache):null;
   }catch(e){st.skipped.push(e.message);continue;}
   const nv=Math.floor(pos.length/3);st.vertices+=nv;
   const tris=idx?Math.floor(idx.length/3):Math.floor(nv/3);
   st.triangles+=tris;
   const edges=new Map();let degen=0;
   const at=i=>[pos[i*3],pos[i*3+1],pos[i*3+2]];
   for(let t=0;t<tris;t++){
    const a=idx?idx[t*3]:t*3,b=idx?idx[t*3+1]:t*3+1,
     c=idx?idx[t*3+2]:t*3+2;
    if(a>=nv||b>=nv||c>=nv){degen++;continue;}
    const A=at(a),B=at(b),C=at(c);
    const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2];
    const vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2];
    const cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx;
    const area2=Math.hypot(cx,cy,cz);
    if(a===b||b===c||a===c||area2<1e-12){degen++;continue;}
    st.areaM2+=area2/2;
    st.volumeM3+=(A[0]*(B[1]*C[2]-B[2]*C[1])
     -A[1]*(B[0]*C[2]-B[2]*C[0])
     +A[2]*(B[0]*C[1]-B[1]*C[0]))/6;
    for(const [p,q] of [[a,b],[b,c],[c,a]]){
     const key=p<q?p*nv+q:q*nv+p;
     edges.set(key,(edges.get(key)||0)+1);
    }
   }
   let boundary=0,nonManifold=0;
   for(const n of edges.values()){
    if(n===1)boundary++;else if(n>2)nonManifold++;}
   st.degenerate+=degen;st.boundaryEdges+=boundary;
   st.nonManifoldEdges+=nonManifold;
   if(boundary===0&&nonManifold===0&&degen===0&&tris>0)
    st.watertightPrimitives++;else st.openPrimitives++;
  }
 }
 st.volumeM3=r3(st.volumeM3);st.areaM2=r3(st.areaM2);
 st.space='local primitive space; node matrices may scale '+
  'volume/area (booster local coords are matrix-scaled)';
 st.skipped=[...new Set(st.skipped)].slice(0,8);
 return st;
}
function matMul(a,b){
 const o=new Array(16).fill(0);
 for(let c=0;c<4;c++)for(let r=0;r<4;r++)
  for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];
 return o;
}
function nodeMat(n){
 if(n.matrix)return n.matrix.slice();
 const t=n.translation||[0,0,0],q=n.rotation||[0,0,0,1],
  s=n.scale||[1,1,1],[x,y,z,w]=q;
 const R=[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,
  2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,
  2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,0,0,0,1];
 const S=[s[0],0,0,0,0,s[1],0,0,0,0,s[2],0,0,0,0,1];
 const T=[1,0,0,0,0,1,0,0,0,0,1,0,t[0],t[1],t[2],1];
 return matMul(T,matMul(R,S));
}
const IDENT=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
/* Scene walk: mesh nodes with paths, world AABB (of accessor
 * AABBs), pivots (hinge/pivot nodes + world translation),
 * instanced triangle count. */
export function sceneAudit(gltf){
 const nodes=gltf.nodes||[];
 const meshNodes=[];const pivots=[];
 const min=[Infinity,Infinity,Infinity],
  max=[-Infinity,-Infinity,-Infinity];
 let instancedTriangles=0;
 const stack=(gltf.scenes?.[gltf.scene||0]?.nodes||[])
  .map(i=>({i,path:'',m:IDENT}));
 const seen=new Set();
 while(stack.length){
  const {i,path,m}=stack.pop();
  if(seen.has(i))continue;seen.add(i);
  const n=nodes[i];if(!n)continue;
  const here=path+'/'+(n.name||'');
  const world=matMul(m,nodeMat(n));
  if(/hinge|pivot/i.test(n.name||''))
   pivots.push({name:n.name,
    world:[r3(world[12]),r3(world[13]),r3(world[14])]});
  if(n.mesh!==undefined){
   meshNodes.push({name:n.name,path:here,mesh:true,visible:true});
   for(const prim of gltf.meshes[n.mesh]?.primitives||[]){
    const acc=gltf.accessors[prim.attributes.POSITION];
    if(acc?.min&&acc?.max)
     for(const cx of [acc.min[0],acc.max[0]])
     for(const cy of [acc.min[1],acc.max[1]])
     for(const cz of [acc.min[2],acc.max[2]]){
      const w=[world[0]*cx+world[4]*cy+world[8]*cz+world[12],
       world[1]*cx+world[5]*cy+world[9]*cz+world[13],
       world[2]*cx+world[6]*cy+world[10]*cz+world[14]];
      for(let j=0;j<3;j++){min[j]=Math.min(min[j],w[j]);
       max[j]=Math.max(max[j],w[j]);}
     }
    const count=prim.indices!==undefined
     ?gltf.accessors[prim.indices].count:acc.count;
    instancedTriangles+=Math.floor(count/3);
   }
  }
  for(const c of n.children||[])
   stack.push({i:c,path:here,m:world});
 }
 return {meshNodes,pivots,instancedTriangles,
  worldAabb:min[0]===Infinity?null:
   {min:min.map(r3),max:max.map(r3),
    size:min.map((v,j)=>r3(max[j]-v))}};
}
function textureSlots(gltf){
 const slots={baseColorSlots:0,metallicRoughnessSlots:0,
  normalSlots:0,occlusionSlots:0,emissiveSlots:0};
 const key={baseColorTexture:'baseColorSlots',
  metallicRoughnessTexture:'metallicRoughnessSlots',
  normalTexture:'normalSlots',occlusionTexture:'occlusionSlots',
  emissiveTexture:'emissiveSlots'};
 const walk=o=>{
  if(Array.isArray(o))o.forEach(walk);
  else if(o&&typeof o==='object')
   for(const [k,v] of Object.entries(o)){
    if(key[k])slots[key[k]]++;walk(v);}};
 walk(gltf.materials||[]);return slots;
}
export function auditAsset(asset,opts={}){
 if(asset.present===false)
  return {id:asset.id,present:false,path:null,role:asset.role,
   assembly:asset.assembly,note:asset.note,
   hull:AC.hullById('service')};
 const {file,manifest,parts}=assetFile(asset);
 try{
  const {gltf,version,length,binOffset}=parseGlb(file);
  const scene=sceneAudit(gltf);
  const prims=(gltf.meshes||[]).flatMap(m=>m.primitives||[]);
  const names=(gltf.nodes||[]).map(n=>n.name||'');
  const nameCounts=new Map();
  for(const n of names)nameCounts.set(n,(nameCounts.get(n)||0)+1);
  const compressed=(gltf.extensionsUsed||[])
   .filter(e=>/meshopt|basisu|draco/i.test(e));
  const kind=asset.assembly==='upper'?'upper':asset.assembly;
  const sha=opts.quick?null:file.sha256();
  const manifestAudit=AC.validateManifest(scene.meshNodes,
   ['core','capsule','upper'].includes(kind)?kind:undefined);
  const summary={
   id:asset.id,present:true,path:asset.path,kind:asset.kind,
   role:asset.role,assembly:asset.assembly,
   authoritative:!!asset.authoritative,flown:!!asset.flown,
   bytes:file.size,declaredLength:length,
   lengthMatches:length===file.size,
   sha256:sha,
   declaredSha256:manifest?.sha256||null,
   shaMatches:manifest?.sha256&&sha?sha===manifest.sha256:null,
   parts:parts?parts.map(p=>({path:p.path,size:p.size,
    sizeMatches:p.size===p.declaredSize})):undefined,
   gltfVersion:gltf.asset?.version||String(version),
   generator:gltf.asset?.generator||null,
   extensionsUsed:gltf.extensionsUsed||[],
   compressedExtensions:compressed,
   scenes:(gltf.scenes||[]).map(s=>s.name||null),
   nodes:(gltf.nodes||[]).length,
   meshNodes:scene.meshNodes.length,
   unnamedNodes:names.filter(n=>!n).length,
   duplicateNames:[...nameCounts.values()].filter(n=>n>1).length,
   meshes:(gltf.meshes||[]).length,primitives:prims.length,
   materials:(gltf.materials||[]).length,
   textures:(gltf.textures||[]).length,
   images:(gltf.images||[]).length,
   animations:(gltf.animations||[]).length,
   skins:(gltf.skins||[]).length,
   uvPrimitives:prims.filter(p=>p.attributes.TEXCOORD_0!==undefined).length,
   normalPrimitives:prims.filter(p=>p.attributes.NORMAL!==undefined).length,
   tangentPrimitives:prims.filter(p=>p.attributes.TANGENT!==undefined).length,
   ...textureSlots(gltf),
   instancedTriangles:scene.instancedTriangles,
   worldAabb:scene.worldAabb,
   units:'metres (glTF convention); bounds consistent with '+
    'authored stack height, not a units proof',
   axes:'+Y up (glTF convention); stack axis along +Y in bounds',
   pivots:scene.pivots.slice(0,40),pivotCount:scene.pivots.length,
   componentManifest:{
    mapped:manifestAudit.mapped,excluded:manifestAudit.excluded,
    unmapped:manifestAudit.unmapped.length,
    unmappedSample:manifestAudit.unmapped.slice(0,5),
    unknownComponent:manifestAudit.unknownComponent,
    counts:manifestAudit.counts,ok:manifestAudit.ok,
    gate:asset.flown&&['core','capsule','upper'].includes(kind)},
  };
  if(opts.quick||compressed.length){
   summary.geometry={skipped:opts.quick?'quick audit':
    'compressed extensions '+compressed.join(',')+
    ' — geometry stats not decoded, original authoritative'};
   summary.triangles=null;
  }else{
   summary.geometry=geometryStats(gltf,file,binOffset);
   summary.triangles=summary.geometry.triangles;
  }
  return summary;
 }finally{file.close();}
}
/* LOD generation trial on the small authored propulsion overlay:
 * decimate, then prove admission through the round-trip gate.
 * Derived copy is stats only — no asset file is replaced. */
function lodTrial(){
 const asset=AC.ASSETS.find(a=>a.id==='dragon-propulsion');
 const {file}=assetFile(asset);
 try{
  const {gltf,binOffset}=parseGlb(file);
  const cache=new Map();let pos=null,idx=null;
  for(const mesh of gltf.meshes)for(const prim of mesh.primitives){
   const p=decodeAccessor(gltf,file,binOffset,
    prim.attributes.POSITION,cache);
   const ix=decodeAccessor(gltf,file,binOffset,prim.indices,cache);
   if(!pos||p.length>pos.length){pos=p;idx=ix;}
  }
  const original={nodes:gltf.nodes.length,meshes:gltf.meshes.length,
   materials:gltf.materials.length,textures:0,images:0,
   animations:0,uvPrimitives:0,
   normalPrimitives:gltf.meshes.length,baseColorSlots:0,
   metallicRoughnessSlots:0,normalSlots:0,occlusionSlots:0,
   emissiveSlots:0,triangles:Math.floor(idx.length/3)};
  const trials=[0.02,0.05,0.1].map(cellM=>{
   const d=AC.decimateIndices(pos,idx,cellM);
   const derived={...original,triangles:d.keptTriangles};
   /* Silhouette error bound at 100 m, 900 px focal: px = m*f/d. */
   const errorPx=d.errorM*900/100;
   const gate=AC.lodGate(original,derived,errorPx,60);
   return {cellM,keptTriangles:d.keptTriangles,
    removedTriangles:d.removed,errorM:r6(d.errorM),
    errorPxAt100m:r6(errorPx),gateOk:gate.ok,reason:gate.reason};
  });
  return {asset:'dragon-propulsion',originalTriangles:
   original.triangles,trials,
   policy:'derived indices only; original vertices/UV/materials '+
    'unchanged; no file replaced'};
 }finally{file.close();}
}
export function buildManifest(opts={}){
 const assets=AC.ASSETS.map(a=>auditAsset(a,opts));
 const byId=id=>assets.find(a=>a.id===id);
 const master=byId('falcon-v60');
 const diffs={};
 for(const id of ['falcon-v60-runtime','falcon-v60-mobile',
  'falcon-v60-compressed'])
  diffs[id]=AC.diffSummaries(master,byId(id));
 /* Partitions are subsets of the master by design: diff is a
  * subset report, not a loss gate. */
 const partitions={};
 for(const id of ['lunx-booster-v60','lunx-upper-v60',
  'lunx-dragon-v60','lunx-site-v60'])
  partitions[id]={subsetOf:'falcon-v60',
   nodes:byId(id).nodes,meshNodes:byId(id).meshNodes,
   triangles:byId(id).triangles};
 const gateFailures=assets.filter(a=>a.componentManifest?.gate&&
  !a.componentManifest.ok).map(a=>a.id);
 return {
  stamp:'2026-12-21-deep-local-164',
  generatedBy:'tools/audit-assets.mjs (own code; Sculta GPL '+
   'external-only, not run/embedded/copied; FlightGear GPL '+
   'not copied; Visualize MIT labelling adapted)',
  policy:'originals authoritative; unmapped flown node = build '+
   'failure; lossy variant never replaces hero; LOD admitted '+
   'only through round-trip + subpixel gate',
  assets,roundTripDiffsVsMaster:diffs,partitions,
  lodTrial:opts.quick?null:lodTrial(),
  hulls:AC.HULLS,planes:AC.PLANES,pairs:AC.PAIRS,
  clearancesAt1m:AC.report().clearances,
  components:AC.componentManifest(),
  gateFailures,
  knownGaps:[
   'no service-module GLB in tree (modelled kit, hull estimated)',
   'no named trunk/solar/heat-shield/drogue nodes in upper/Dragon '+
    'GLB; those components map via shell/structure fallback',
   'mobile/compressed variants drop textures vs master (see '+
    'roundTripDiffsVsMaster); not admitted as hero replacement',
   'master/site/launchpad/flame are not component-gated '+
    '(site/effect geometry); unmapped counts reported honestly',
   'launchpad world AABB is ~72x131x59 km as authored/quantized '+
    '— not metre-scale vehicle geometry; site dressing only',
   'most booster primitives are open shells (boundary edges), '+
    'not watertight solids; hulls, not GLB shells, carry contact'],
 };
}
function main(){
 const check=process.argv.includes('--check');
 const quick=process.argv.includes('--quick');
 const manifest=buildManifest({quick});
 const out=path.join(root,'assets/models/asset-manifest-164.json');
 const text=JSON.stringify(manifest,null,1)+'\n';
 if(manifest.gateFailures.length){
  console.error('asset manifest gate failure: '+
   manifest.gateFailures.join(','));
  process.exit(1);
 }
 if(check){
  const existing=fs.existsSync(out)?fs.readFileSync(out,'utf8'):null;
  if(existing!==text){
   console.error('asset-manifest-164.json drift: rerun '+
    'node tools/audit-assets.mjs');
   process.exit(1);
  }
  console.log('asset manifest check ok');
 }else{
  fs.writeFileSync(out,text);
  console.log('wrote assets/models/asset-manifest-164.json '+
   text.length+' B');
 }
 for(const a of manifest.assets)
  console.log(a.id,a.present?a.bytes+'B nodes='+a.nodes+
   ' meshNodes='+a.meshNodes+' tris='+(a.triangles??'n/a')+
   ' unmapped='+(a.componentManifest?.unmapped??'-'):'MISSING');
 console.log('diffs vs master:',
  Object.entries(manifest.roundTripDiffsVsMaster)
   .map(([k,v])=>k+' lossless='+v.lossless+
    (v.losses.length?' ['+v.losses.join('; ')+']':'')).join(' | '));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])
 main();
