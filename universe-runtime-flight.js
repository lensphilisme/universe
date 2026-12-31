/* deep-local-81: Simulation-only shader/shadow/warmup/pose, verbatim from core. */
(function(root){'use strict';
root.UniverseRuntime._registerFlight(function(){
/* Honest program key (polish8 audit): the old key omitted
 * customProgramCacheKey (v60 finish kind / return shield-shell /
 * batch hardware variants), every map slot except map/alpha/
 * normal, instancing/morph state and define VALUES, and keyed
 * ShaderMaterials by source LENGTH — so warmup and destination
 * precompile deduped DISTINCT programs away and they compiled
 * at first use (ignition / separation / destination frame),
 * exactly the burst precompile exists to prevent. Over-splitting
 * is safe (a cache-hit compile at pad idle); under-splitting is
 * the crash. Long strings (default customProgramCacheKey is the
 * onBeforeCompile source) are hashed, never retained in the set. */
function programKeyHash(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(36)+'.'+str.length;}
/* perf229: the custom-key hash is the dominant shaderProgramKey cost
 * (~35 us/key for a finish material whose customProgramCacheKey is a
 * multi-KB onBeforeCompile source, x thousands of meshes sharing the
 * material at warmup creation = a main-thread burst behind the gate).
 * Cache per material, validated by exact raw-string equality: a
 * changed closure result rehashes, an identical one never does.
 * Same for ShaderMaterial vertex/fragment sources. WeakMap: clones
 * and dead materials release their entry with the material. */
const _keyHashCache=new WeakMap();
function cachedKeyHash(m,slot,raw){
 let e=_keyHashCache.get(m);if(!e){e={};_keyHashCache.set(m,e);}
 const hit=e[slot];if(hit&&hit.raw===raw)return hit.hash;
 const hash=programKeyHash(raw);e[slot]={raw,hash};return hash;
}
/* deep-local-85 audit: attribute/morph signature was re-sorted per
 * mesh (thousands of vehicle meshes at pad warmup creation — the
 * burst the key cache exists to avoid, one level down). Geometry
 * attribute sets are immutable after build; cache by geometry. */
const _geoSigCache=new WeakMap();
function geometrySignature(geometry){
 if(!geometry||typeof geometry!=='object')return '|';
 let sig=_geoSigCache.get(geometry);
 if(sig===undefined){
  const attrs=geometry.attributes?Object.keys(geometry.attributes).sort().join(','):'';
  const morph=geometry.morphAttributes?Object.keys(geometry.morphAttributes).filter(k=>geometry.morphAttributes[k]?.length).sort().join(','):'';
  sig=attrs+'|'+morph;_geoSigCache.set(geometry,sig);
 }
 return sig;
}
const PROGRAM_MAP_SLOTS=['map','matcap','alphaMap','lightMap','aoMap','bumpMap','normalMap','displacementMap','roughnessMap','metalnessMap','emissiveMap','envMap','anisotropyMap','clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','iridescenceMap','iridescenceThicknessMap','sheenColorMap','sheenRoughnessMap','specularMap','specularColorMap','specularIntensityMap','transmissionMap','thicknessMap','gradientMap']; /* root291: anisotropyMap was the one getParameters map slot missing — an anisotropic rep deduped against a plain one and first-used at draw */
/* fps219 key alignment (owner iPhone 219: 2.5 fps, 295 programs,
 * 334 MiB peak, context 0 — compile/program-switch bound, not
 * memory): the old key split on state Three r180
 * WebGLPrograms.getParameters never puts in a program
 * (castShadow/receiveShadow, depthWrite/depthTest, shadowSide,
 * the alphaTest VALUE, the exact blending mode), so warmup
 * spent its one-compile-per-250 ms iPhone pumps re-compiling
 * cache hits while distinct programs waited — and it missed
 * real parameters (toneMapped, alphaToCoverage, wireframe,
 * dithering, premultipliedAlpha, sizeAttenuation, combine,
 * depthPacking, vertexAlphas, instancing/batching colour,
 * morph counts, map channels, anisotropy/clearcoat/dispersion/
 * iridescence/sheen/transmission > 0), so those variants were
 * deduped away and compiled at first use. Key = getParameters
 * material/object terms only; scene terms (light/shadow counts,
 * fog object, environment, tone mapping, render target) are
 * fixed by compiling in the one scene state, not by this key. */
function shaderProgramKey(o,m){
 let custom='';try{custom=m.customProgramCacheKey?String(m.customProgramCacheKey.call(m)):'';}catch(e){custom='custom-key-error';}
 if(!custom&&m.onBeforeCompile)custom=String(m.onBeforeCompile);
 const maps=PROGRAM_MAP_SLOTS.filter(k=>m[k]).map(k=>k+':'+(m[k].channel||0)).join(',');
 const morph=o.geometry?.morphAttributes||{};
 const morphSig=['position','normal','color'].map(k=>morph[k]?.length||0).join('/');
 const colorAttr=o.geometry?.attributes?.color;
 return [o.isPoints?'points':o.isSprite?'sprite':o.isLine?'line':'mesh',
  o.isInstancedMesh?'instanced':'',o.isBatchedMesh?'batched':'',o.isSkinnedMesh?'skinned':'',
  o.isInstancedMesh&&o.instanceColor?'instColor':'',o.isBatchedMesh&&o._colorsTexture?'batchColor':'',
  m.type,m.side,
  /* Three `opaque`: transparent===false && blending===Normal(1)
   * && !alphaToCoverage. Undefined blending = Normal default. */
  (!m.transparent&&(m.blending===undefined||m.blending===1)&&!m.alphaToCoverage)?'opaque':'',
  (m.alphaTest||0)>0?1:0,m.alphaHash?1:0,m.alphaToCoverage?1:0,m.fog?1:0,
  m.toneMapped===false?0:1,m.dithering?1:0,m.premultipliedAlpha?1:0,
  m.wireframe?1:0,m.sizeAttenuation?1:0,m.combine??'',m.depthPacking??'',
  (m.anisotropy||0)>0?1:0,(m.clearcoat||0)>0?1:0,(m.dispersion||0)>0?1:0,
  (m.iridescence||0)>0?1:0,(m.sheen||0)>0?1:0,(m.transmission||0)>0?1:0,
  maps,m.normalMapType??'',m.envMap?.mapping??'',m.vertexColors?1:0,
  (m.vertexColors&&colorAttr&&colorAttr.itemSize===4)?1:0,m.flatShading?1:0,
  m.clippingPlanes?.length||0,m.clipIntersection?1:0,m.clipShadows?1:0,
  /* root291 key completeness vs vendored three getParameters
   * (material/object terms only; scene terms stay fixed by
   * compiling in the one scene state): precision, glslVersion,
   * instancingMorph, index0AttributeName, extensions
   * clipCullDistance/multiDraw, decodeVideoTexture(+emissive),
   * envMapCubeUVHeight (CubeUV mapping 306), morph presence
   * (empty morph array still sets morphTargets in three).
   * Each was an under-split: distinct programs deduped away in
   * warmup, compiled at first use. Over-splitting stays safe. */
  m.precision??'',m.glslVersion??'',o.isInstancedMesh&&o.morphTexture?'instMorph':'',
  m.index0AttributeName??'',
  m.extensions?.clipCullDistance?1:0,m.extensions?.multiDraw?1:0,
  (m.map?.isVideoTexture&&m.map.colorSpace==='srgb')?1:0,
  (m.emissiveMap?.isVideoTexture&&m.emissiveMap.colorSpace==='srgb')?1:0,
  m.envMap?.mapping===306?(m.envMap.image?.height||0):'',
  morph.position!==undefined?1:0,morph.normal!==undefined?1:0,morph.color!==undefined?1:0,
  geometrySignature(o.geometry),morphSig,
  m.isShaderMaterial?cachedKeyHash(m,'v',String(m.vertexShader||''))+':'+cachedKeyHash(m,'f',String(m.fragmentShader||'')):'',
  custom?cachedKeyHash(m,'c',custom):'',
  m.defines?Object.keys(m.defines).sort().map(k=>k+'='+m.defines[k]).join(','):''].join('|');}
/* fps219 deferred-release policy (pure, unit-tested): on a
 * constrained device sep/handoff/coast releases only the
 * families the orbit frame actually draws (catalogue sky,
 * continuous Earth, vent plumes). Return/aero/splash/landing/
 * cutaway/depth families stay deferred until return/abort/
 * cutaway asks for them, instead of every family compiling
 * one-per-250 ms through ascent/coast and staying resident
 * (295 programs) whether or not the session ever returns.
 * Returns null = release all (desktop / return / abort). */
function warmupReleaseFamilies219(why,constrained){
 /* root286 pad-idle: detail/depth families are drawn at the pad
  * (detail reveal, first shadow render on shadow-capable
  * viewports), so they stage at pad idle after the gate warmup
  * drains — on every device, not only constrained, and never
  * the sky/earth/vent/return families the pad frame does not
  * draw. Cutaway clones are not a deferred family (prepared on
  * demand); the caller stages them at the same pad-idle point
  * instead of at cutaway entry, where the first cutaway frame
  * drew them before the queue could drain (SwiftShader pad:
  * cutaway +41 programs, owner 275 +35). */
 if(why==='pad-idle')return ['detail','depth'];
 if(!constrained)return null;
 if(why==='sep'||why==='handoff'||why==='coast')return ['sky','earth','vent'];
 return null;
}
/* Shadow-depth program (polish9): renderer.compile() compiles the
 * main material (including its shadow-RECEIVE variant when the
 * scene light casts) but never the depth material the shadow map
 * renders casters with — WebGLShadowMap builds that program at
 * the first shadow render. For the destination capsule that first
 * render is the handoff near-vehicle frame, so polish8's pad-idle
 * compile still left depth variants to compile there. The depth
 * program three r186 builds (WebGLShadowMap.getDepthMaterial) is
 * a plain MeshDepthMaterial (default BasicDepthPacking) mutated
 * from the caster material: side flipped unless shadowSide is set
 * (VSM keeps side), alphaMap/alphaTest (alphaToCoverage forces
 * 0.5)/map, clipping, displacement, wireframe copied;
 * onBeforeCompile/customProgramCacheKey/alphaHash are NOT copied,
 * so finish kinds share one depth program. A proxy carrying
 * exactly that state compiles the same program at pad idle.
 * Over-splitting the key is safe; under-splitting is the burst. */
function shadowDepthSide(m,shadowType,THREE){
 if(m.shadowSide!==null&&m.shadowSide!==undefined)return m.shadowSide;
 if(THREE&&shadowType===THREE.VSMShadowMap)return m.side;
 return m.side===0?1:m.side===1?0:m.side; /* Front<->Back, Double stays */
}
function shadowDepthKey(o,m,shadowType,THREE){
 if(o.customDepthMaterial)return 'custom|'+shaderProgramKey(o,o.customDepthMaterial);
 return ['depth',o.isPoints?'points':o.isLine?'line':'mesh',
  o.isInstancedMesh?'instanced':'',o.isBatchedMesh?'batched':'',o.isSkinnedMesh?'skinned':'',
  shadowDepthSide(m,shadowType,THREE),m.wireframe?1:0,
  m.map?'map':'',m.alphaMap?'alphaMap':'',m.displacementMap?'displacement':'',
  m.alphaToCoverage?0.5:(m.alphaTest||0),
  m.clippingPlanes?.length||0,m.clipIntersection?1:0,m.clipShadows?1:0,
  geometrySignature(o.geometry)].join('|');
}
function shadowDepthMaterial(THREE,o,m,shadowType){
 if(o.customDepthMaterial)return o.customDepthMaterial;
 const d=new THREE.MeshDepthMaterial();
 d.visible=m.visible;d.wireframe=m.wireframe;
 d.side=shadowDepthSide(m,shadowType,THREE);
 d.alphaMap=m.alphaMap||null;
 d.alphaTest=m.alphaToCoverage?0.5:(m.alphaTest||0);
 d.map=m.map||null;
 d.clipShadows=m.clipShadows;d.clippingPlanes=m.clippingPlanes||null;
 d.clipIntersection=m.clipIntersection;
 d.displacementMap=m.displacementMap||null;
 d.displacementScale=m.displacementScale;d.displacementBias=m.displacementBias;
 d.wireframeLinewidth=m.wireframeLinewidth;d.linewidth=m.linewidth;
 return d;
}
/* Collect deduped shadow-depth proxies for a vehicle root (polish10):
 * polish9 built these inline for the destination capsule only, so the
 * launch vehicle's depth variants still compiled at its first shadow
 * render and Dragon X / lander depth at their first close shadow.
 * One collector for every vehicle. castersOnly (destination vehicles,
 * whose cast flags are final) mirrors WebGLShadowMap exactly: a
 * transparent caster still needs its depth program. castersOnly:false
 * (launch vehicle at the pad) also covers opaque non-casters, because
 * pad cast flags are NOT final — hidden separation parts, Heavy side
 * cores and sub-texel parts pruned by the shadow classifier all start
 * casting later, and a preset/shadow-size change reclassifies casters
 * live. Transparent non-casters never cast (cinematic live()) and are
 * skipped. `seen` is the caller's session set: proxies must be
 * retained by the caller, disposing one releases its program. */
function shadowDepthProxies(THREE,roots,shadowType,seen,opts){
 const castersOnly=!opts||opts.castersOnly!==false,proxies=[];
 /* Key cache: the launch vehicle is thousands of meshes sharing a
  * handful of materials/attribute sets; building the depth key per
  * mesh at pad warmup creation would be its own burst. */
 const keyCache=new WeakMap();
 /* deep-local-85: iterative preorder walk — a deep vehicle graph
  * recursed one stack frame per nesting level at warmup creation.
  * deep-local-97: iterative alone still looped forever on a
  * cyclic graph and re-walked shared subtrees exponentially on a
  * diamond. Each node is visited once across all roots (proxy
  * dedupe by program key already made re-visits no-ops on a sane
  * graph, so the proxy list is unchanged), capped at 250k nodes;
  * skipped/truncated counts ride on the returned array only when
  * nonzero, so a sane result stays a plain array. */
 const _seenNodes=new Set();let _sharedSkipped=0,_truncated=0,_walked=0;
 const walk=rootNode=>{const stack=[rootNode];while(stack.length){const o=stack.pop();if(!o||typeof o!=='object')continue;if(_seenNodes.has(o)){_sharedSkipped++;continue;}if(_walked>=250000){_truncated+=1+stack.length;break;}_seenNodes.add(o);_walked++;visit(o);const kids=Array.isArray(o.children)?o.children:[];for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);}};
 function visit(o){
  if(!(o.isMesh||o.isLine||o.isPoints)||!o.material||!o.geometry)return;
  if(o.userData?.noSiteShadow)return;
  const mats=Array.isArray(o.material)?o.material:[o.material];
  for(const m of mats){
   if(!m)continue;
   if(castersOnly?!o.castShadow:(!o.castShadow&&m.transparent))continue;
   let key;
   if(o.customDepthMaterial)key=shadowDepthKey(o,m,shadowType,THREE);
   else{
    const sig=[o.isPoints?'p':o.isLine?'l':'m',o.isInstancedMesh?1:0,o.isBatchedMesh?1:0,o.isSkinnedMesh?1:0,
     geometrySignature(o.geometry)].join('|');
    let bySig=keyCache.get(m);if(!bySig){bySig=new Map();keyCache.set(m,bySig);}
    key=bySig.get(sig);if(key===undefined){key=shadowDepthKey(o,m,shadowType,THREE);bySig.set(sig,key);}
   }
   if(seen.has(key))continue;seen.add(key);
   try{
    const proxy=o.clone(false);
    proxy.material=shadowDepthMaterial(THREE,o,m,shadowType);
    proxy.visible=true;proxy.castShadow=false;proxy.receiveShadow=false;
    proxy.userData={shadowDepthProxy:true,depthKey:key};
    proxies.push(proxy);
   }catch(e){seen.delete(key);}
  }
 }
 const _rootList=Array.isArray(roots)?roots:[roots];
 if(_rootList.length>1024)_truncated+=_rootList.length-1024;
 for(const r of _rootList.slice(0,1024))walk(r);
 if(_sharedSkipped)proxies.sharedSkipped=_sharedSkipped;
 if(_truncated)proxies.truncated=_truncated;
 return proxies;
}
function createShaderWarmup(renderer,scene,camera,objects,allowed=()=>true,opts){
 let THREE=null;try{THREE=opts?.THREE||null;}catch(e){}
 /* deep-local-86: bounded parallel-compile timeout. compileAsync
  * can never settle (driver hang / context lost mid-compile);
  * before this, metrics.active stayed true forever, the queue
  * never drained and warmup never completed. On timeout the
  * entry is counted failed/timedOut and the queue moves on —
  * that one program compiles at first use, exactly like a
  * compile failure; no program is dropped from the scene and
  * no quality is cut. A late settle after timeout/cancel is
  * ignored (finished flag + generation), never double-counted
  * and never clears a later entry's active state. Sync compile
  * cannot be preempted; it is one material per pump as before. */
 const timeoutMs=(()=>{try{const n=Number(opts?.timeoutMs);return Number.isFinite(n)&&n>0?Math.max(250,Math.min(60000,n)):10000;}catch(e){return 10000;}})();
 /* fps219 adaptive backoff: iOS has no parallel compile, so each
  * pump is a synchronous compile inside a render frame. One per
  * 250 ms is still a collapse when each compile costs
  * 200-400 ms (owner 219: 2.5 fps): warmup itself becomes the
  * frame. Measure every sync compile; a compile over the
  * threshold defers the next pump by twice its cost (cap 1 s),
  * bounding warmup to ~1/3 of wall time. Nothing is dropped —
  * the queue drains slower, and a program needed sooner still
  * compiles at first use exactly as when the queue lagged.
  * Parallel (desktop) compiles never block a frame: no backoff. */
 const nowMs=(()=>{try{if(typeof opts?.now==='function')return opts.now;}catch(e){}return ()=>{try{return performance.now();}catch(e){return Date.now();}};})();
 const backoffThresholdMs=(()=>{try{const n=Number(opts?.backoffThresholdMs);return Number.isFinite(n)&&n>=0?n:60;}catch(e){return 60;}})();
 const backoffEnabled=(()=>{try{return opts?.adaptiveBackoff!==false;}catch(e){return true;}})();
 let nextPumpAt219=0;
 /* perf229 gate-burst: fps219 backoff bounds warmup to ~1/3 of wall
  * time, which is right for a VISIBLE pad/flight frame but defeats
  * the log227a behind-gate drain: at a realistic 300 ms iPhone sync
  * compile only 14 of 69 programs finish inside the 12 s gate cap,
  * the rest first-use in flight (measured perf229/bench.mjs). The
  * gate caller pumps 3x synchronously per frame; a visible caller
  * pumps once per throttled frame. Consecutive pumps in one
  * synchronous burst therefore signal drain-now and bypass backoff
  * (burst wall capped 900 ms so one gate frame cannot become a
  * multi-second watchdog block; the gate loop yields to rAF and
  * repaints progress between bursts). pump({behindGate:true}) is
  * the explicit form for future callers. Single-pump callers keep
  * exact fps219 behaviour. */
 let burstActive229=false,burstPumps229=0,burstWall229=0,depthRT229=null;
 const unique=new Set(),queuedKeys=new Set(),queue=[],metrics={queued:0,total:0,compiled:0,failed:0,active:false,unsupported:false,parallel:false,complete:false,backSideVariants:0,speculativeSkipped:0,droppedCandidates:0,depthTotal:0,depthCompiled:0,timedOut:0,cancelled:0,gateErrors:0,timeoutMs,compileMsTotal:0,compileMsMax:0,lastCompileMs:0,backoffs:0,backoffSkips:0,gateBypasses:0,activeCount:0,depthRTAllocations:0,parallelLimit:0};
 const activeKeys=new Set(),activeEntries=new Set();let cancelled=false,pumping=false;
 let unsupported=false;try{unsupported=!renderer||renderer.isWebGPURenderer||typeof renderer.compile!=='function';}catch(e){unsupported=true;}
 if(unsupported){metrics.unsupported=true;return {pump(){},enqueue(){return 0;},cancel(){},report:()=>({...metrics})};}
 /* iOS WebKit has no KHR_parallel_shader_compile, so the previous
    warmup was unsupported on exactly the phone that died at liftoff
    (owner, 2026-12-13): plume/smoke programs compiled in the first
    ignition frame on top of pad residency. Fall back to synchronous
    renderer.compile, ONE material per pump while the pad is idle —
    the cost is spread over idle frames instead of the liftoff frame.
    deep-local-86: a throwing getContext/getExtension is sync
    fallback, not a constructor crash. */
 try{metrics.parallel=!!(typeof renderer.compileAsync==='function'&&renderer.getContext?.()?.getExtension?.('KHR_parallel_shader_compile'));}catch(e){metrics.parallel=false;}
 /* perf229: KHR_parallel_shader_compile exists to overlap compiles,
  * but the queue serialised them one active at a time (69 x 100 ms
  * async = 6.9 s serial vs the 4 s desktop gate cap). Up to 4 in
  * flight; depth proxies stay sync-under-RT, one per pump. */
 const parallelLimit229=metrics.parallel?Math.max(1,Math.min(8,Number(opts?.parallelLimit)||4)):1;
 metrics.parallelLimit=parallelLimit229;
 /* Dedup by PROGRAM key, not material identity (phone budget
    2026-12-13): 9 identical jet materials wasted 9 of the old 24
    slots, so smoke/deluge/Heavy jets never queued. No 24 cap. */
 /* Program key (deferred-crash item 12): dedupe by the full
  * program-relevant state — side, blending, depth, fog, maps,
  * geometry attributes (jet aParcel vs cone uv) — so shared
  * plume programs compile once and no distinct variant is
  * skipped by an approximate key to compile mid-flight. */
 const programKey=shaderProgramKey;
 const syncMetrics=()=>{metrics.queued=queue.length;metrics.active=activeKeys.size>0;metrics.activeCount=activeKeys.size;metrics.complete=!queue.length&&activeKeys.size===0||cancelled;};
 function addObjects(list,force){
  if(cancelled||!Array.isArray(list))return 0;
  let added=0,len=0;
  try{len=list.length;}catch(e){return 0;}
  for(let idx=0;idx<len;idx++){
   /* deep-local-86: one poison object (throwing getter/clone/
    * defines) is isolated and counted; it cannot abort the
    * batch or leave a key marked unique-but-never-queued. */
   try{
    const o=list[idx];
    if(!o||o.children?.length||!o.material||Array.isArray(o.material)||!o.geometry)continue;
    /* Shadow-depth proxies (polish10) queue by their exact depth key
     * and compile under a render target in pump() — the shadow pass
     * renders into an RT (linear output, no tone mapping), so a
     * canvas compile would build a different variant and the first
     * shadow render would still compile its own. */
    const depth=!!o.userData?.shadowDepthProxy;
    const k=depth?(o.userData.depthKey||'depth|'+programKey(o,o.material)):programKey(o,o.material);
    /* Side-flip variant need is computed before the dedupe
     * continues: a known main program must not skip it, or a
     * back variant whose clone failed earlier could never retry
     * while its main program is still queued (deep-local-86). */
    const flips=!depth&&!!(o.userData?.sideFlip||o.material.userData?.sideFlip);
    const bk=flips&&o.material.isShaderMaterial&&o.material.side!==2?k+'|back':null;
    const needsBack=!!bk&&!queuedKeys.has(bk)&&!activeKeys.has(bk)&&(!unique.has(bk)||force);
    if(!needsBack){
     if(queuedKeys.has(k))continue; /* batch34: force requeue never duplicates a pending compile */
     if(activeKeys.has(k))continue; /* deep-local-86: nor the compile in flight */
     if(unique.has(k)&&!force)continue;
    }
    let mainAdded=false;
    if(!queuedKeys.has(k)&&!activeKeys.has(k)&&(!unique.has(k)||force)){
     /* Cap BEFORE marking unique: a dropped candidate stays
      * enqueueable after the queue drains, never deduped away. */
     if(queue.length>=512){metrics.droppedCandidates+=len-idx;break;}
     unique.add(k);queuedKeys.add(k);queue.push({o,k});added++;mainAdded=true;if(depth)metrics.depthTotal++;
    }
    if(depth)continue;
    /* Side-flip variant (item 12, narrowed program-residency):
     * ONLY materials that actually flip side at runtime (flame
     * plume universe-flame, fluid volume lunx-launch — marked
     * userData.sideFlip) precompile both sides. Every other
     * ShaderMaterial got a speculative BackSide clone that
     * first-use never needed: on the owner's phone warmup
     * alone was 66->89 programs before launch. Needed-only;
     * an unmarked material that ever flips compiles that one
     * program at first use, attributed by the ledger. */
    if(o.material.isShaderMaterial&&o.material.side!==2){
     if(!flips){if(mainAdded)metrics.speculativeSkipped++;}
     else if(needsBack){
       if(queue.length>=512){metrics.droppedCandidates+=1+(len-idx-1);break;}
       let clone=null;
       /* deep-local-98: addObjects already refuses objects with
        * children, so clone(false) is the same leaf copy without
        * Object3D.clone's recursive subtree walk. */
       try{clone=o.clone(false);clone.material=o.material.clone();clone.material.side=2;}
       catch(e){metrics.droppedCandidates++;clone=null;}
       if(clone){unique.add(bk);queuedKeys.add(bk);metrics.backSideVariants++;queue.push({o:clone,k:bk});added++;}
     }
    }
   }catch(e){metrics.droppedCandidates++;}
  }
  metrics.total+=added;syncMetrics();
  return added;
 }
 addObjects(objects,false);
 return {enqueue(list,opts){return addObjects(list,!!opts?.force);},
 /* deep-local-86: terminal cancel — queued entries dropped and
  * counted, an in-flight parallel compile abandoned (its late
  * settle ignored), enqueue/pump become no-ops. Object refs in
  * the queue are released instead of held for the session. */
 cancel(){if(cancelled)return;cancelled=true;
  for(const e of activeEntries){e.live=false;if(e.timer)clearTimeout(e.timer);}
  metrics.cancelled+=queue.length+activeEntries.size;
  queue.length=0;queuedKeys.clear();activeKeys.clear();activeEntries.clear();nextPumpAt219=0;
  if(depthRT229){try{depthRT229.dispose();}catch(e){}depthRT229=null;}
  syncMetrics();},
 pump(opts229){
  /* pumping guard: allowed()/compile re-entering pump() cannot
   * start a second compile or shift the queue under this call. */
  if(cancelled||pumping||!queue.length)return;
  if(!burstActive229){burstActive229=true;burstPumps229=0;burstWall229=0;
   if(typeof queueMicrotask==='function')queueMicrotask(()=>{burstActive229=false;});
   else burstActive229=false;}
  const behindGate229=opts229===true||!!opts229?.behindGate;
  const bypass229=behindGate229||(burstPumps229>0&&burstWall229<900);burstPumps229++;
  if(backoffEnabled&&nextPumpAt219&&nowMs()<nextPumpAt219&&!bypass229){metrics.backoffSkips++;return;}
  if(bypass229&&nextPumpAt219&&nowMs()<nextPumpAt219)metrics.gateBypasses++;
  pumping=true;
  const pumpT0=nowMs();
  try{
   let ok=false;
   try{ok=!!allowed();}catch(e){metrics.gateErrors++;return;} /* throwing gate holds, never escapes into the frame loop */
   if(!ok||cancelled||!queue.length)return;
   /* One sync/depth compile per pump; parallel compiles fill up
    * to parallelLimit229 active slots in this pump. */
   while(queue.length&&activeKeys.size<parallelLimit229){
    const _e=queue[0],o=_e.o;
    const depth229=!!o.userData?.shadowDepthProxy;
    if(activeKeys.size>0&&(depth229||!metrics.parallel))break;
    queue.shift();queuedKeys.delete(_e.k);activeKeys.add(_e.k);syncMetrics();
    const entry={k:_e.k,timer:null,live:true};activeEntries.add(entry);
    const done=(success,kind)=>{
     if(!entry.live)return;entry.live=false;activeEntries.delete(entry);
     if(entry.timer){clearTimeout(entry.timer);entry.timer=null;}
     if(success){metrics.compiled++;if(depth229)metrics.depthCompiled++;}
     else{metrics.failed++;if(kind==='timeout')metrics.timedOut++;}
     activeKeys.delete(_e.k);syncMetrics();
    };
    const noteCompile219=(startedAt)=>{
     const ms=Math.max(0,nowMs()-startedAt);
     metrics.lastCompileMs=Math.round(ms*10)/10;
     metrics.compileMsTotal=Math.round((metrics.compileMsTotal+ms)*10)/10;
     if(ms>metrics.compileMsMax)metrics.compileMsMax=Math.round(ms*10)/10;
     if(backoffEnabled&&ms>backoffThresholdMs){
      nextPumpAt219=nowMs()+Math.min(1000,ms*2);metrics.backoffs++;
     }
    };
    /* root282 exact-state compile: Three program parameters bake
     * the light census selected by the CAMERA layer mask
     * (compile() gathers traverseVisible lights testing
     * camera.layers) and numClippingPlanes only when
     * renderer.localClippingEnabled. Warmup pumped with the
     * restored mask 7 (dir2 incl. celestial globeSun) while the
     * surface pass draws mask 1 (dir1), atmosphere mask 4
     * (dir0), and cutaway clones draw with local clipping on —
     * so a complete 77/77 warmup still first-used 147-188
     * programs at first draw (owner 275; SwiftShader pad:
     * warmup 78/78, programs 136 at ready). Compile each rep
     * under its own draw state: its single layer bit (surface
     * 1 / celestial 2 / atmosphere 4; destination mask-7 draw
     * has the same census as mask 1 once the census is frozen
     * rig-resident, see freezeLightCensus282) and local
     * clipping on iff the material carries planes. Restored
     * after every compile; compileAsync captures parameters
     * synchronously inside compile(), so restore is safe. */
    const _mask282=(o.layers&&Number.isInteger(o.layers.mask)&&(o.layers.mask&(o.layers.mask-1))===0&&o.layers.mask>0)?o.layers.mask:1;
    const _clip282=!!(o.material&&o.material.clippingPlanes&&o.material.clippingPlanes.length);
    const _camMask282=camera&&camera.layers?camera.layers.mask:null;
    const _locClip282=renderer.localClippingEnabled;
    /* root282 shadow type: vendored three r186 removed
     * PCFSoftShadowMap (2); WebGLShadowMap.render flips it to
     * PCF (1) inside the first shadow render, before the main
     * pass reads it — so a warmup compile under type 2 builds a
     * program set the draw never uses, and the whole lit set
     * first-uses under type 1 (synthetic real-Three: 40 of 42
     * first-use from this axis alone). Normalize to PCF before
     * compiling, permanently: it is the type every main pass
     * already saw. Setters in app/cinematic now use PCF too;
     * this guard covers any path that re-arms the removed
     * type between warmup batches. */
    if(renderer.shadowMap&&renderer.shadowMap.type===2){renderer.shadowMap.type=1;metrics.shadowTypeNormalized282=(metrics.shadowTypeNormalized282||0)+1;}
    const _enter282=()=>{if(_camMask282!==null)camera.layers.mask=_mask282;if(_clip282)renderer.localClippingEnabled=true;metrics.exactStateCompiles=(metrics.exactStateCompiles||0)+1;};
    const _exit282=()=>{if(_camMask282!==null)camera.layers.mask=_camMask282;renderer.localClippingEnabled=_locClip282;};
    if(depth229){
     /* Sync under a 4x4 RT (see addObjects): compileAsync would capture
      * whatever target state exists when it resolves, not the shadow
      * pass's. Restore the previous target exactly. perf229: the RT
      * is allocated once per warmup and reused (was create+dispose
      * per depth pump = framebuffer churn per program); cancel()
      * disposes it, force-requeue after restore reuses it. */
     let oldRT=null;const _t219=nowMs();
     try{
      oldRT=renderer.getRenderTarget?renderer.getRenderTarget():null;
      if(THREE?.WebGLRenderTarget&&renderer.setRenderTarget){
       if(!depthRT229){depthRT229=new THREE.WebGLRenderTarget(4,4);metrics.depthRTAllocations++;}
       renderer.setRenderTarget(depthRT229);}
      _enter282();try{renderer.compile(o,camera,scene);}finally{_exit282();}done(true);
     }catch(e){done(false);}
     finally{if(depthRT229){try{renderer.setRenderTarget(oldRT);}catch(e){}}noteCompile219(_t219);}
     break;
    }
    else if(metrics.parallel){
     entry.timer=setTimeout(()=>done(false,'timeout'),timeoutMs);entry.timer?.unref?.();
     /* root287: compile parameters bake the bound render target
      * (srgb-linear/NoToneMapping RT variants). A target leaked
      * by an async batch job (geometry force-upload) must not
      * turn a canvas warmup compile into an RT variant the draw
      * never uses. compileAsync captures parameters
      * synchronously, so restore immediately after the call. */
     const _oldRT287=renderer.getRenderTarget?renderer.getRenderTarget():null;
     if(_oldRT287)renderer.setRenderTarget(null);
     _enter282();let _pa282;try{_pa282=renderer.compileAsync(o,camera,scene);}catch(e){_pa282=Promise.reject(e);}finally{_exit282();if(_oldRT287)renderer.setRenderTarget(_oldRT287);}
     Promise.resolve(_pa282).then(()=>done(true),()=>done(false));
    }
    else{const _t219=nowMs();const _oldRT287=renderer.getRenderTarget?renderer.getRenderTarget():null;
     if(_oldRT287)renderer.setRenderTarget(null);
     _enter282();try{renderer.compile(o,camera,scene);done(true);}catch(e){done(false);}finally{_exit282();if(_oldRT287)renderer.setRenderTarget(_oldRT287);}noteCompile219(_t219);break;}
   }
  }finally{burstWall229+=Math.max(0,nowMs()-pumpT0);pumping=false;}
 },report:()=>({...metrics})};
}
// Presentation-only interpolation of a bounded set of scalar pose fields.
// Never feeds an interpolated state back into physics, telemetry or events.
function createPoseSmoother(){
 let source=null,target=null,elapsed=0,duration=0,stamp=null;
 function current(){if(!target)return null;const a=duration>0?Math.min(1,elapsed/duration):1;return target.map((v,i)=>source[i]+(v-source[i])*a);}
 return {sample(next,simulationTime,wallDt,rate=1,discontinuity=false){
  if(!Array.isArray(next)||!next.every(Number.isFinite)||!Number.isFinite(simulationTime))return null;
  if(!Number.isFinite(rate)||rate<=0)rate=1; /* deep-local-85: NaN rate made duration/current NaN */
  const changed=stamp!==simulationTime;
  if(!target||discontinuity||rate>4||simulationTime<stamp||simulationTime-stamp>.5||next.length!==target.length){source=next.slice();target=next.slice();duration=elapsed=0;stamp=simulationTime;return current();}
  if(changed){source=current();target=next.slice();duration=Math.min(.2,Math.max(.016,(simulationTime-stamp)/Math.max(.1,rate)));elapsed=0;stamp=simulationTime;}
  elapsed+=Number.isFinite(wallDt)?Math.max(0,Math.min(.1,wallDt)):0;return current();
 },reset(){source=target=null;stamp=null;elapsed=duration=0;}};
}

/* deep-local-83: verbatim from universe-runtime.js core —
 * Simulation-only callers (warp cap, prefetch paging hint,
 * volume residency, shadow cadence). Cap requested warp BEFORE
 * both clock and solver consume it; never skip a physics step
 * or modify the fixed integration interval to gain FPS.
 * prefetchScore extrapolates screen size only for a recent,
 * approaching sample: a paging hint, not a physics prediction
 * or a visibility decision. Shadow cadence is a light-local
 * refresh budget; full quality stays unrestricted. */
function volumeResidency({active=false,visible=false,distance=0,extent=100,idle=0}={}){if(active)return 'active';if(distance>Math.max(1200,extent*6)&&idle>=5)return 'release';if(!visible&&idle>=30)return 'release';return 'retain';}
function prefetchScore(previous,pixels,now,threshold=1.25,horizon=2){
 if(!previous||!Number.isFinite(pixels)||!Number.isFinite(previous.pixels)||!Number.isFinite(now)||pixels<.12||pixels>=threshold)return 0;
 const dt=(now-previous.at)/1000;
 if(!(dt>=.016&&dt<=2)||pixels<=previous.pixels)return 0;
 const predicted=pixels+(pixels-previous.pixels)/dt*horizon;
 return predicted>=threshold?predicted:0;
}
function boundedStep(requested,steps,dt=.1){
 /* deep-local-85: NaN steps/dt returned NaN warp (clock/solver
  * consume this directly); fall back to one fixed step. */
 const cap=(Number.isFinite(steps)&&steps>=1?Math.floor(steps):1)*
  (Number.isFinite(dt)&&dt>0?dt:.1);
 return Math.min(Math.max(0,Number(requested)||0),cap);
}
function createShadowCadence(){
 let last=-Infinity,mode=null,requests=0,reuses=0;
 return {sample(now,{auto=true,moving=false,tier='balanced',invalidate=false}={}){
  if(!Number.isFinite(now))return true; /* deep-local-85: NaN now reused a stale shadow map forever */
  const key=auto?moving?'moving:'+tier:'idle':'full';
  const interval=!auto?0:!moving?250:tier==='low'?100:tier==='balanced'?66:33;
  const due=invalidate||key!==mode||now<last||now-last>=interval;
  mode=key;if(due){last=now;requests++;}else reuses++;
  return due;
 },report:()=>({requests,reuses,mode})};
}

/* root282 light-census freeze. Three counts only effectively
 * visible lights in program parameters, so any reveal/hide of
 * a light-bearing subtree (cabin/detail/site GLB point lights:
 * pad census point9 effVisible, 25 more hidden in the stack/
 * site) recompiles every lit material in that frame — the
 * cabin/cutaway/detail bursts (owner: cutaway +35 to 350,
 * cabin context lost at 356) on top of the mask mismatch.
 * Freeze the census before gate compiles: effectively-visible
 * point lights move to the always-visible rig (position synced
 * from their original parent each frame, intensity gated to 0
 * when their original ancestors hide, so lighting is unchanged
 * but the census never moves); hidden point lights stay
 * visible=false forever (asserted on sync), so a detail/cabin
 * reveal can never add a light. Live-driven lights (exhaust
 * position/intensity, return plasma intensity) keep their
 * writers: no position/intensity sync for them. Rig is
 * identity rotation/scale by construction (worldRoot), so
 * rig-local = world - rig translation. Idempotent: frozen
 * lights are marked and skipped, later roots (Heavy cores)
 * freeze only their new lights. */
/* root291 census ownership: freeze alone did not hold the
 * render census. lunx-launch updateLighting (nearest-6 budget)
 * runs in updateLaunch BEFORE renderSurfaceFrame and rewrites
 * visible on every registered booster/clone point light;
 * syncLightCensus282 runs in housekeeping AFTER the render.
 * So compiles (pump, post-sync) saw all-kept census while the
 * draw saw nearest-6 + ancestor visibility — two lit-set
 * variants, Heavy clone lights widening the gap (programs420
 * axis). A frozen light's visible is therefore OWNED by the
 * census (same accessor-ownership pattern as LOD-managed
 * meshes): external writes are ignored, intensity gating in
 * sync still carries ancestor hide/show, lighting unchanged.
 * Adoption: Object3D.clone copies userData, so a light cloned
 * after its source froze carries the census282 marker but no
 * entry — the old walk skipped it and it entered the scene
 * unfrozen. Track frozen lights in a WeakSet; a marked but
 * untracked light is adopted and frozen by its own effective
 * visibility. */
const _censusFrozen291=new WeakSet();
/* root307 entry registry: entries lived only on the launch
 * object L that froze them; a rebuilt L re-froze the same tree,
 * every light was already census-frozen and skipped, entries
 * came back empty and sync never ran again — kept rig lights
 * stayed at their pad positions for the whole flight (splash
 * diag: cabin/plasma lights at [14,65,0], capsule 619 km away).
 * The registry owns entry identity; re-freeze returns the
 * existing entries so any L inherits sync. */
const _censusEntries307=new Map();
function _ownCensusVisible291(o,val){
 try{Object.defineProperty(o,'visible',{configurable:true,enumerable:true,
  get(){return val;},set(){}});}catch(e){o.visible=val;}
}
function freezeLightCensus282(roots,rig,opts){
 const livePos=new Set(opts?.livePositionNames||[]);
 const liveInt=new Set(opts?.liveIntensityNames||[]);
 const entries=[];let kept=0,culled=0;
 const walk=(rootNode,parentVis)=>{
  const stack=[[rootNode,parentVis]];let guard=0;
  while(stack.length&&guard++<60000){
   const [o,vis]=stack.pop();
   if(!o||typeof o!=='object')continue;
   const eff=vis&&o.visible!==false;
   if(o.isPointLight&&_censusFrozen291.has(o)&&_censusEntries307.has(o)){
    /*root307 re-freeze: hand the existing entry to the new
     * caller so sync follows owners again; live-writer flags
     * refresh from the current opts*/
    const entry=_censusEntries307.get(o);
    if(!entry.culled){entry.livePosition=livePos.has(o.name);
     entry.liveIntensity=liveInt.has(o.name);}
    if(!entries.includes(entry))entries.push(entry);
   }else if(o.isPointLight&&!_censusFrozen291.has(o)){
    o.userData=o.userData||{};
    _censusFrozen291.add(o);
    if(!eff){o.userData.census282='culled';_ownCensusVisible291(o,false);culled++;
     const entry={light:o,culled:true};
     _censusEntries307.set(o,entry);entries.push(entry);}
    else{
     const entry={light:o,culled:false,origParent:o.parent||null,
      localPos:{x:o.position?.x||0,y:o.position?.y||0,z:o.position?.z||0},
      intensity:Number.isFinite(o.intensity)?o.intensity:0,
      livePosition:livePos.has(o.name),liveIntensity:liveInt.has(o.name)};
     o.userData.census282='kept';_ownCensusVisible291(o,true);
     /*root307 rig lights are live-position objects: freezeRigid
      * froze authored point lights matrixAutoUpdate=false, so
      * sync/writer position writes never entered matrixWorld
      * and kept lights rendered at authored pad translations
      * (fill local splash coords, world [14,65,0]). Census
      * ownership unfreezes the matrix; census/count unchanged.*/
     o.matrixAutoUpdate=true;if(o.updateMatrix)o.updateMatrix();
     if(rig&&o.parent!==rig)rig.add(o);
     _censusEntries307.set(o,entry);entries.push(entry);kept++;
    }
   }
   const kids=Array.isArray(o.children)?o.children:[];
   for(let i=kids.length-1;i>=0;i--)stack.push([kids[i],eff]);
  }
 };
 for(const r of (Array.isArray(roots)?roots:[roots]))if(r)walk(r,true);
 /*root307 kept lights live on the rig, outside the walked
  * roots, so a re-freeze walk never re-encounters them; the
  * registry is the census, return it whole (caller dedupes)*/
 for(const entry of _censusEntries307.values())
  if(!entries.includes(entry))entries.push(entry);
 return {entries,kept,culled};
}
function syncLightCensus282(entries,rig){
 if(!Array.isArray(entries))return 0;
 let synced=0;
 const rigT={x:0,y:0,z:0};
 try{rig?.updateWorldMatrix?.(true,false);
  const e=rig?.matrixWorld?.elements;
  if(e){rigT.x=e[12];rigT.y=e[13];rigT.z=e[14];}}catch(err){}
 for(const entry of entries){
  const o=entry?.light;if(!o)continue;
  if(entry.culled){if(o.visible!==false)o.visible=false;continue;}
  if(o.visible!==true)o.visible=true;
  if(!entry.livePosition&&entry.origParent){
   try{
    entry.origParent.updateWorldMatrix?.(true,false);
    const e=entry.origParent.matrixWorld?.elements;
    if(e){const p=entry.localPos;
     o.position.set(
      e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12]-rigT.x,
      e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13]-rigT.y,
      e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14]-rigT.z);}
   }catch(err){}
  }
  if(!entry.liveIntensity){
   let vis=true,n=entry.origParent,guard=0;
   while(n&&guard++<512){if(n.visible===false){vis=false;break;}n=n.parent;}
   o.intensity=vis?entry.intensity:0;
  }
  synced++;
 }
 return synced;
}

/* root291 phasing warp policy (pure; app ds/slicer literals are
 * integrator-owned, exact hunk in root291-heavy/REPORT.md).
 * Root290 measured: phasing/final/rephase ds capped 10 s and
 * slicer 8 ms (only departure/return@warp>=100 get 32 ms), so
 * applied warp is slicer-bound ~90 sim-s/frame desktop
 * (~450@5fps, 900@10) however high the selected warp — a 3 d
 * phasing coast is ~5-10 min wall and reads as a stall.
 * The 10 s ds exists for burn windows at the apsides; mid-arc
 * coast needs no such resolution (deep-local-6: dt20 phasing
 * identical dv/apo vs dt5). Policy: phasing-family slicer
 * 16 ms at warp>=100 (half the departure slice — fps trade
 * bounded, warp doubled), ds 30 s only when the caller proves
 * mid-arc (secondsToApsis>600 and no burn armed), else the
 * proven 10 s. Departure/return/other phases return null =
 * keep current literals. Guidance decisions unchanged: ds
 * sequence coarsens only where no burn can be commanded. */
function phasingWarpPolicy291(phase,warp,opts){
 if(phase!=='phasing'&&phase!=='final'&&phase!=='rephase')return null;
 const w=Number.isFinite(warp)?warp:1;
 const midArc=Number.isFinite(opts?.secondsToApsis)&&opts.secondsToApsis>600&&!opts?.burnArmed;
 return {dsCapS:midArc?30:10,slicerMs:w>=100?16:8};
}

return {createPoseSmoother,createShaderWarmup,shaderProgramKey,warmupReleaseFamilies219,shadowDepthKey,shadowDepthMaterial,shadowDepthProxies,volumeResidency,prefetchScore,boundedStep,createShadowCadence,freezeLightCensus282,syncLightCensus282,phasingWarpPolicy291};
});
})(typeof window==='undefined'?globalThis:window);
