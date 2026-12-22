/* deep-local-164 asset conditioning (Simulation only): GLB
 * audit/manifest, LOD gates, hulls/clearance for 165. Originals
 * authoritative; lossy copy rejected. Own code: Sculta (GPL) is external-only,
 * not run/embedded/copied; FlightGear (GPL) not
 * copied; Visualize (MIT licence) labelling adapted. */
(function(root){
'use strict';
const fin=(x,d=null)=>Number.isFinite(x)?x:d;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,fin(x,lo)));
const C=root.UniverseComponents||
 (typeof require==='function'?require('./universe-components.js'):null);

/* Asset catalogue: every V60/Dragon/trunk/service asset present in */
const ASSETS=[
 {id:'falcon-v60',path:'assets/models/falcon-v60',kind:'glb-parts',
  role:'master',assembly:'stack',authoritative:true,flown:true},
 {id:'falcon-v60-runtime',path:'assets/models/falcon-v60-runtime',
  kind:'glb-parts',role:'variant',assembly:'stack',flown:true},
 {id:'falcon-v60-mobile',path:'assets/models/falcon-v60-mobile',
  kind:'glb-parts',role:'variant',assembly:'stack',flown:false},
 {id:'falcon-v60-compressed',path:'assets/models/falcon-v60-compressed',
  kind:'glb-parts',role:'variant',assembly:'stack',flown:false},
 {id:'lunx-booster-v60',path:'assets/models/lunx-booster-v60',
  kind:'glb-parts',role:'partition',assembly:'core',flown:true},
 {id:'lunx-upper-v60',path:'assets/models/lunx-upper-v60',
  kind:'glb-parts',role:'partition',assembly:'upper',flown:true},
 {id:'lunx-dragon-v60',path:'assets/models/lunx-dragon-v60',
  kind:'glb-parts',role:'partition',assembly:'capsule',flown:true},
 {id:'lunx-site-v60',path:'assets/models/lunx-site-v60',
  kind:'glb-parts',role:'partition',assembly:'site',flown:false},
 {id:'launchpad',path:'assets/models/launchpad',kind:'glb-parts',
  role:'site',assembly:'site',flown:false},
 {id:'dragon-propulsion',path:'assets/models/dragon-propulsion.glb',
  kind:'glb',role:'overlay',assembly:'capsule',flown:true},
 {id:'flame-plume',path:'assets/flame-plume.glb',kind:'glb',
  role:'effect',assembly:'effect',flown:false},
 /* No service-module GLB exists in the tree: dragon-sm/orion-esm */
 {id:'service-module',path:null,kind:'missing',role:'modelled-kit',
  assembly:'service',flown:false,present:false,
  note:'no GLB in tree; modelled kit only, hull estimated'}];

/* Vehicle-local hull frame: metres, +Y up the stack axis, origin */
const HULLS=[
 {id:'core',assembly:'core',componentId:'structure',shape:'capsule',
  a:[0,0,0],b:[0,42.6,0],r:1.83,kind:'known'},
 {id:'interstage',assembly:'core',componentId:'interstage',
  shape:'capsule',a:[0,42.6,0],b:[0,48.56,0],r:1.83,kind:'known'},
 {id:'stage2',assembly:'stage2',componentId:'structure',
  shape:'capsule',a:[0,43.85,0],b:[0,58.5,0],r:1.83,kind:'known'},
 {id:'trunk',assembly:'trunk',componentId:'structure',
  shape:'capsule',a:[0,58.5,0],b:[0,62.2,0],r:1.85,kind:'estimated',
  note:'no named trunk nodes in GLB; split from Dragon bounds'},
 {id:'capsule',assembly:'capsule',componentId:'shell',
  shape:'capsule',a:[0,62.2,0],b:[0,66.35,0],r:1.85,kind:'known'},
 {id:'heat-shield',assembly:'capsule',componentId:'heat-shield',
  shape:'disc',a:[0,62.2,0],b:[0,62.45,0],r:1.85,kind:'known'},
 {id:'nose',assembly:'capsule',componentId:'nose',shape:'capsule',
  a:[0,64.5,0],b:[0,66.35,0],r:0.85,kind:'estimated'},
 {id:'chute-bay',assembly:'capsule',
  componentId:'parachute-compartment',shape:'capsule',
  a:[0,64.9,0],b:[0,65.9,0],r:1.15,kind:'estimated'},
 {id:'service',assembly:'service',componentId:'structure',
  shape:'capsule',a:[0,58.5,0],b:[0,62.2,0],r:2.0,kind:'estimated',
  note:'no GLB; ESM-class modelled kit dimensions'},
 {id:'grid-fin',assembly:'core',componentId:'grid-fins',
  shape:'box',center:[2.15,44.5,0],half:[0.5,0.85,0.75],
  count:4,kind:'estimated',note:'hinge pivots authored in GLB'},
 {id:'leg',assembly:'core',componentId:'legs',shape:'box',
  center:[2.05,3.6,0],half:[0.35,3.6,0.45],count:4,
  deployedHalf:[1.6,3.2,0.45],kind:'estimated',
  note:'hinge pivots authored in GLB'},
 /* Heavy struts bridge the 0.61 m skin gap at 4.27 m core */
 {id:'heavy-strut',assembly:'core',componentId:'structure',
  shape:'box',center:[2.135,4.2,0],half:[0.31,0.35,0.35],
  count:4,stationsY:[4.2,46.7],spacingM:4.27,gapM:0.61,
  kind:'estimated'}];
const hullById=id=>HULLS.find(h=>h.id===id)||null;

/* Separation planes (vehicle-local y) + clearance pairs 165 will */
const PLANES=[
 {id:'stage1-stage2',y:48.56,between:['interstage','stage2'],
  kind:'known'},
 {id:'stage2-dragon',y:58.5,between:['stage2','trunk'],
  kind:'estimated'},
 {id:'trunk-capsule',y:62.2,between:['trunk','capsule'],
  kind:'estimated'},
 {id:'capsule-service',y:62.2,between:['service','capsule'],
  kind:'estimated'},
 {id:'heavy-side-centre',y:null,between:['core','core'],
  lateralM:4.27,kind:'known'}];
const PAIRS=[
 {id:'trunk-capsule',a:'trunk',b:'capsule',plane:'trunk-capsule',
  requiredM:0.05},
 {id:'capsule-service',a:'service',b:'capsule',
  plane:'capsule-service',requiredM:0.05},
 {id:'stage-separation',a:'interstage',b:'stage2',
  plane:'stage1-stage2',requiredM:0.1},
 {id:'dragon-stage2',a:'stage2',b:'trunk',plane:'stage2-dragon',
  requiredM:0.1},
 {id:'heavy-cores',a:'core',b:'core',plane:'heavy-side-centre',
  requiredM:0.2,lateralM:4.27},
 {id:'fin-interstage',a:'grid-fin',b:'interstage',requiredM:0,relation:'attached'},
 {id:'leg-core',a:'leg',b:'core',requiredM:0,relation:'attached'},
 {id:'chute-bay-capsule',a:'chute-bay',b:'capsule',requiredM:0,
  relation:'contained'},
 {id:'strut-cores',a:'heavy-strut',b:'core',requiredM:0,
  relation:'attached'}];

/* Hull surface clearance. Hulls are flat-cap vertical cylinders */
function cyl(h){
 return h.shape==='box'
  ?{x:h.center[0],z:h.center[2],y0:h.center[1]-h.half[1],
    y1:h.center[1]+h.half[1],r:Math.hypot(h.half[0],h.half[2])}
  :{x:h.a[0],z:h.a[2],y0:h.a[1],y1:h.b[1],r:h.r};
}
function hullClearance(a,b,offset){
 const ha=typeof a==='string'?hullById(a):a,
  hb=typeof b==='string'?hullById(b):b;
 if(!ha||!hb)return null;
 const o=offset||[0,0,0],ca=cyl(ha),cb=cyl(hb);
 cb.x+=o[0];cb.y0+=o[1];cb.y1+=o[1];cb.z+=o[2];
 const lat=Math.hypot(cb.x-ca.x,cb.z-ca.z)-(ca.r+cb.r);
 const gap=Math.max(ca.y0-cb.y1,cb.y0-ca.y1);
 if(lat>=0&&gap<=0)return lat;
 if(gap>0&&lat<0)return gap;
 if(lat>0&&gap>0)return Math.hypot(lat,gap);
 return -Math.min(-lat,-gap);
}
/* Separation verdict for a pair after moving b by sepM along +Y */
function separationClearance(pairId,opts){
 const pair=PAIRS.find(p=>p.id===pairId);if(!pair)return null;
 const o=opts||{},sep=Math.max(0,fin(o.separationM,0)),
  lat=fin(o.lateralM,pair.lateralM||0),
  tilt=Math.abs(fin(o.tiltDeg,0))*Math.PI/180;
 const hb=hullById(pair.b);
 const tiltLoss=hb?hb.r*Math.sin(Math.min(tilt,Math.PI/2)):0;
 const offset=pair.id==='heavy-cores'
  ?[lat+sep,0,0]:[lat,Math.max(0,sep-tiltLoss),0];
 const clearanceM=hullClearance(pair.a,pair.b,offset);
 const relation=pair.relation||'separation';
 return {pair:pairId,clearanceM,requiredM:pair.requiredM,relation,
  clear:clearanceM!=null&&(relation==='separation'
   ?clearanceM>=pair.requiredM:clearanceM<=0.5),
  recontact:relation==='separation'&&clearanceM!=null&&
   clearanceM<pair.requiredM,
  plane:pair.plane||null};
}

/* Component manifest: every ComponentState the solver can damage */
const SEVER={core:'stage1-stage2',stage2:'stage2-dragon',
 trunk:'trunk-capsule',capsule:'trunk-capsule',
 service:'capsule-service'};
function componentManifest(){
 const out=[];
 for(const kind of ['core','stage2','trunk','capsule','service']){
  const asm=C.createAssembly(kind,kind);
  for(const c of asm.components){
   const hull=HULLS.find(h=>h.assembly===kind&&
    h.componentId===c.id)||null;
   const r=hull?hull.r||Math.hypot(hull.half[0],hull.half[2]):0.5;
   const len=hull&&hull.b?Math.max(0.2,hull.b[1]-hull.a[1]):1;
   out.push({assembly:kind,componentId:c.id,kind:c.kind,
    label:c.label,massKg:c.massKg,role:c.role,
    thresholds:{doseJm2:c.doseCapacityJm2,softK:c.softK,
     failK:c.failK,qPa:c.qLimitPa,g:c.gLimit},
    hullId:hull?hull.id:null,
    inertiaKgM2:Math.round(c.massKg*(3*r*r+len*len)/12),
    inertiaKind:'estimated',severPlane:SEVER[kind],
    debrisVariant:kind+'-'+c.id});
  }
 }
 return out;
}
/* Build-failure gate: unmapped visible mesh node = failure, not */
function validateManifest(nodes,assemblyKind){
 const audit=C.auditNodes(nodes,assemblyKind);
 const known=new Set(componentManifest()
  .filter(m=>!assemblyKind||m.assembly===assemblyKind||
   assemblyKind==='upper')
  .map(m=>m.componentId));
 const unknownComponent=Object.keys(audit.counts)
  .filter(id=>!id.startsWith('exclude:')&&known.size&&
   !known.has(id)&&assemblyKind!=='upper');
 return {...audit,unknownComponent,
  ok:audit.ok&&unknownComponent.length===0};
}
function assertManifest(nodes,assemblyKind,label){
 const v=validateManifest(nodes,assemblyKind);
 if(!v.ok)throw new Error('asset manifest failure '+(label||'')+
  ': unmapped '+JSON.stringify(v.unmapped.slice(0,5))+
  ' unknownComponent '+v.unknownComponent.join(','));
 return v;
}

/* Round-trip diff gate. Summaries are audit records (tool or */
const DIFF_FIELDS=['nodes','meshes','materials','textures',
 'images','animations','uvPrimitives','normalPrimitives',
 'baseColorSlots','metallicRoughnessSlots','normalSlots',
 'occlusionSlots','emissiveSlots'];
function diffSummaries(original,conditioned,opts){
 const o=original||{},c=conditioned||{},tol=fin(opts?.boundsTolM,0.02);
 const losses=[],deltas={};
 for(const f of DIFF_FIELDS){
  if(!Number.isFinite(o[f])||!Number.isFinite(c[f]))continue;
  deltas[f]=c[f]-o[f];
  if(c[f]<o[f])losses.push(f+' '+o[f]+'->'+c[f]);
 }
 if(Number.isFinite(o.triangles)&&Number.isFinite(c.triangles))
  deltas.triangles=c.triangles-o.triangles;
 let boundsDriftM=null;
 if(o.worldAabb&&c.worldAabb){
  boundsDriftM=0;
  for(let i=0;i<3;i++)boundsDriftM=Math.max(boundsDriftM,
   Math.abs(o.worldAabb.min[i]-c.worldAabb.min[i]),
   Math.abs(o.worldAabb.max[i]-c.worldAabb.max[i]));
  if(boundsDriftM>tol)losses.push('boundsDriftM '+
   boundsDriftM.toFixed(3)+' > '+tol);
 }
 return {lossless:losses.length===0,losses,deltas,boundsDriftM,
  admittedForHero:losses.length===0,
  policy:'original authoritative; lossy copy never replaces hero'};
}
/* Distance LOD policy: flown spacecraft full quality close, */
function lodForAngularSize(projectedPx,opts){
 const px=fin(projectedPx),hero=!!opts?.hero;
 if(px==null||px<0)return {tier:'full',reason:'unknown size'};
 if(hero&&px>120)return {tier:'full',reason:'hero close'};
 if(px>120)return {tier:'full',reason:'detail visible'};
 if(px>24)return {tier:'reduced-index',
  reason:'subpixel-error gate required',maxErrorPx:0.45};
 if(px>2)return {tier:'reduced-index',
  reason:'far: silhouette only',maxErrorPx:0.45};
 return {tier:'culled-subpixel',reason:'below 2 px'};
}
function lodGate(original,derived,errorPx,spanPx){
 const diff=diffSummaries(original,derived);
 const err=fin(errorPx),span=fin(spanPx);
 const triOk=Number.isFinite(derived?.triangles)&&
  Number.isFinite(original?.triangles)&&
  derived.triangles>0&&derived.triangles<original.triangles;
 const ok=diff.lossless&&triOk&&err!=null&&err<=0.45&&
  span!=null&&span<=120;
 return {ok,diff,trianglesReduced:triOk,errorPx:err,spanPx:span,
  reason:ok?'admitted: lossless slots, subpixel error':
   !diff.lossless?'rejected: round-trip loss '+diff.losses.join('; '):
   !triOk?'rejected: triangles not reduced':
   'rejected: silhouette error/span over gate'};
}
/* Own LOD generation: vertex-clustering decimation over indexed */
function decimateIndices(positions,indices,cellM){
 const cell=fin(cellM);
 if(!positions||!indices||!(cell>0))
  return {indices:new Uint32Array(0),errorM:null,removed:0,
   keptTriangles:0,reason:'invalid input'};
 const n=Math.floor(positions.length/3),rep=new Int32Array(n),
  clusters=new Map();
 for(let i=0;i<n;i++){
  const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
  if(!Number.isFinite(x+y+z)){rep[i]=i;continue;}
  const key=Math.floor(x/cell)+','+Math.floor(y/cell)+','+
   Math.floor(z/cell);
  if(clusters.has(key))rep[i]=clusters.get(key);
  else{clusters.set(key,i);rep[i]=i;}
 }
 let errorM=0;
 for(let i=0;i<n;i++){
  if(rep[i]===i)continue;
  const d=Math.hypot(positions[i*3]-positions[rep[i]*3],
   positions[i*3+1]-positions[rep[i]*3+1],
   positions[i*3+2]-positions[rep[i]*3+2]);
  if(d>errorM)errorM=d;
 }
 const out=[];let removed=0;
 for(let t=0;t+2<indices.length;t+=3){
  const a=rep[indices[t]],b=rep[indices[t+1]],c=rep[indices[t+2]];
  if(a===b||b===c||a===c){removed++;continue;}
  out.push(a,b,c);
 }
 return {indices:new Uint32Array(out),errorM,removed,
  keptTriangles:out.length/3,clusters:clusters.size,
  originalTriangles:Math.floor(indices.length/3)};
}
/* deep-local-167 realism residency: measured texture/assembly
 * catalogue (tools/audit-residency.mjs pins; drift fails tests),
 * KTX2/Basis source resolution with JPG fallback, and angular-
 * size admission budgets vs the <~500 MiB target. No .ktx2
 * standalone file and no Basis encoder exist in the tree yet,
 * so resolveTextureSource honestly falls back until a real
 * encoded file is catalogued; GLB KHR_texture_basisu already
 * loads via lunx-assets KTX2Loader. Detail only: admission
 * never changes physics, positions or the flown spacecraft. */
const TEX167=[ /* id,path,w,h,fileBytes,admittedW,admittedH */
 ['earth-2k','assets/tex/earth_daymap_2k.jpg',2048,1024,402893],
 ['clouds-2k','assets/tex/earth_clouds_2k.jpg',2048,1024,728732],
 ['night-2k','assets/tex/earth_nightmap_2k.jpg',2048,1024,152472], /*168 shared city lights*/
 ['sun-2k','assets/tex/sun_2k.jpg',2048,1024,822427],
 ['moon-2k','assets/tex/moon_lroc_2k.jpg',2048,1024,576463],
 ['sky','assets/tex/sky/nasa-milkyway-2020.jpg',4096,2048,
  4530273,2048,1024],
 ['earth-hires-8k','assets/tex/hires/earth.jpg',8192,4096,4490113],
 ['earth-hires-4k','assets/tex/hires/earth-4k.jpg',4096,2048,
  1515738],
 ['clouds-hires-8k','assets/tex/hires/earth-clouds-8k.jpg',
  8192,4096,5179633],
 ['clouds-hires-4k','assets/tex/hires/earth-clouds-4k.jpg',
  4096,2048,2215339],
 ['moon-hires-8k','assets/tex/hires/moon.jpg',8192,4096,7959586],
 ['moon-hires-4k','assets/tex/hires/moon-4k.jpg',4096,2048,
  1979872]];
const ASM167={ /* bytes,triangles,geoBytes,texGpuAuthored,texGpuMobile */
 site:[24202780,193712,4420872,125829048,59419248],
 booster:[68965716,559430,29387268,439003748,195734116],
 upper:[78370272,1204408,30616440,555957076,350436180],
 launchpad:[49223152,319769,11877206,836069972,22374996]};
const TARGET167=500*1048576;
function gpuTextureBytes(w,h,format){
 w=Math.max(0,Math.floor(fin(w,0)));h=Math.max(0,Math.floor(fin(h,0)));
 if(format==='etc2')return Math.round(w*h*0.5*4/3);
 if(format==='astc'||format==='bc7')return Math.round(w*h*4/3);
 let t=0;while(w>0&&h>0){t+=w*h*4;if(w===1&&h===1)break;
  w=Math.max(1,w>>1);h=Math.max(1,h>>1);}return t;}
function textureCatalogue(){return TEX167.map(a=>({id:a[0],
 path:a[1],width:a[2],height:a[3],fileBytes:a[4],ktx2:null,
 gpuBytes:gpuTextureBytes(a[5]||a[2],a[6]||a[3]),
 basisEtc2GpuBytes:gpuTextureBytes(a[2],a[3],'etc2')}));}
function resolveTextureSource(entry,caps){
 const e=typeof entry==='string'?textureCatalogue()
  .find(x=>x.id===entry):entry;
 if(!e)return {kind:'missing',reason:'unknown texture id'};
 const c=caps||{};
 if(e.ktx2&&c.ktx2Loader&&c.gpuFormat)
  return {kind:'ktx2',path:e.ktx2,format:c.gpuFormat,
   gpuBytes:gpuTextureBytes(e.width,e.height,c.gpuFormat)};
 return {kind:'jpg-fallback',path:e.path,gpuBytes:e.gpuBytes,
  reason:!e.ktx2?'no encoded .ktx2 in tree (encoder gap)'
   :!c.ktx2Loader?'KTX2Loader unavailable'
   :'no GPU compressed format'};}
/* Angular-size admission, hysteresis mirroring lunx-model
 * distanceResidency (evict <0.5 px, admit >1.25 px at a
 * 1000 px focal). Pinned (flown upper/capsule, close Earth)
 * is never deferred/evicted; over-budget detail defers. */
function textureAdmission(o){
 o=o||{};const px=fin(o.projectedPx);
 const neededWidth=px==null?8192:clamp(
  Math.pow(2,Math.ceil(Math.log2(Math.max(1,px*2)))),512,8192);
 if(o.pinned)return {decision:o.resident?'keep':'admit',
  neededWidth,reason:'pinned'};
 if(px!=null&&o.resident&&px<0.5)
  return {decision:'evict',neededWidth,reason:'subpixel'};
 if(px!=null&&!o.resident&&px<1.25)
  return {decision:'defer',neededWidth,reason:'below admit band'};
 const gpu=fin(o.gpuBytes,0),res=fin(o.residentBytes,0),
  budget=fin(o.budgetBytes,TARGET167);
 if(!o.resident&&res+gpu>budget)
  return {decision:'defer',neededWidth,reason:'over budget',
   overByBytes:res+gpu-budget};
 return {decision:o.resident?'keep':'admit',neededWidth,
  reason:'angular size + budget'};}
function assemblyAdmission(o){
 o=o||{};const a=ASM167[o.id];if(!a)
  return {decision:'defer',reason:'unknown assembly'};
 const r=Math.max(1,fin(o.radiusM,1)),
  d=Math.max(1,fin(o.distanceM,Infinity));
 const px=2*r*1000/Math.max(1,d-r);
 const pinned=o.id==='upper'||!!o.pinned;
 const t=textureAdmission({projectedPx:px,pinned,
  resident:!!o.resident});
 return {...t,projectedPx:px,bytes:a[0],triangles:a[1],
  geometryBytes:a[2],
  textureGpuBytes:o.mobile?a[4]:a[3]};}
function residencyBudget(scenario){
 const cat=Object.fromEntries(textureCatalogue()
  .map(x=>[x.id,x.gpuBytes]));
 const base=['earth-2k','clouds-2k','night-2k','sun-2k','moon-2k','sky']; /*168 night was loaded but uncounted in 167*/
 const plan={'pad-mobile':{asm:Object.keys(ASM167),tex:base,
   mobile:true},
  'pad-desktop':{asm:Object.keys(ASM167),tex:base},
  'orbit-mobile':{asm:['upper'],mobile:true,
   tex:[...base.filter(x=>x!=='earth-2k'),'earth-hires-4k']},
  'orbit-desktop':{asm:['upper'],
   tex:[...base.filter(x=>x!=='earth-2k'),'earth-hires-8k']}}
  [scenario];
 if(!plan)return null;
 const texGpu=plan.asm.reduce((t,id)=>t+
   (plan.mobile?ASM167[id][4]:ASM167[id][3]),0);
 const geo=plan.asm.reduce((t,id)=>t+ASM167[id][2],0);
 const standalone=plan.tex.reduce((t,id)=>t+(id==='sky'&&!plan.mobile?gpuTextureBytes(4096,2048):cat[id]),0)+gpuTextureBytes(720,361) /*168 mask*/+338652; /*169 sky geometry (8920 HYG + 487 OpenNGC) x36B; desktop sky authored 4096, mobile capped 2048*/
 const total=texGpu+geo+standalone;
 return {scenario,assemblyTextureGpuBytes:texGpu,
  geometryBytes:geo,standaloneTextureGpuBytes:standalone,
  totalBytes:total,targetBytes:TARGET167,
  overByBytes:Math.max(0,total-TARGET167),
  withinTarget:total<=TARGET167,fpsClaim:null,
  kind:'authored/admitted ceiling estimate, not drawn resident'};}
function report(){
 return {assets:ASSETS.length,
  missing:ASSETS.filter(a=>a.present===false).map(a=>a.id),
  hulls:HULLS.length,planes:PLANES.length,pairs:PAIRS.length,
  components:componentManifest().length,
  clearances:PAIRS.map(p=>separationClearance(p.id,
   {separationM:p.relation?0:1})),
  residency:{targetBytes:TARGET167,
   scenarios:['pad-mobile','pad-desktop','orbit-mobile',
    'orbit-desktop'].map(residencyBudget),
   ktx2StandaloneFiles:0,encoderGap:'no toktx/basisu in tree'},
  policy:'originals authoritative; unmapped node = build failure; '+
   'LOD admitted only through round-trip + subpixel gate; '+
   'hulls ready for 165 contact/sever'};
}
const api={ASSETS,HULLS,PLANES,PAIRS,hullById,hullClearance,
 separationClearance,componentManifest,validateManifest,
 assertManifest,diffSummaries,lodForAngularSize,lodGate,
 decimateIndices,report,gpuTextureBytes,textureCatalogue,
 resolveTextureSource,textureAdmission,assemblyAdmission,
 residencyBudget,RESIDENCY_TARGET_BYTES:TARGET167};
root.UniverseAssetConditioning=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
