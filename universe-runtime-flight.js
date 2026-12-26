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
const PROGRAM_MAP_SLOTS=['map','matcap','alphaMap','lightMap','aoMap','bumpMap','normalMap','displacementMap','roughnessMap','metalnessMap','emissiveMap','envMap','clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','iridescenceMap','iridescenceThicknessMap','sheenColorMap','sheenRoughnessMap','specularMap','specularColorMap','specularIntensityMap','transmissionMap','thicknessMap','gradientMap'];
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
  geometrySignature(o.geometry),morphSig,
  m.isShaderMaterial?programKeyHash(String(m.vertexShader||''))+':'+programKeyHash(String(m.fragmentShader||'')):'',
  custom?programKeyHash(custom):'',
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
 const unique=new Set(),queuedKeys=new Set(),queue=[],metrics={queued:0,total:0,compiled:0,failed:0,active:false,unsupported:false,parallel:false,complete:false,backSideVariants:0,speculativeSkipped:0,droppedCandidates:0,depthTotal:0,depthCompiled:0,timedOut:0,cancelled:0,gateErrors:0,timeoutMs,compileMsTotal:0,compileMsMax:0,lastCompileMs:0,backoffs:0,backoffSkips:0};
 let activeKey=null,activeTimer=null,generation=0,cancelled=false,pumping=false;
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
 /* Dedup by PROGRAM key, not material identity (phone budget
    2026-12-13): 9 identical jet materials wasted 9 of the old 24
    slots, so smoke/deluge/Heavy jets never queued. No 24 cap. */
 /* Program key (deferred-crash item 12): dedupe by the full
  * program-relevant state — side, blending, depth, fog, maps,
  * geometry attributes (jet aParcel vs cone uv) — so shared
  * plume programs compile once and no distinct variant is
  * skipped by an approximate key to compile mid-flight. */
 const programKey=shaderProgramKey;
 const syncMetrics=()=>{metrics.queued=queue.length;metrics.active=activeKey!==null;metrics.complete=!queue.length&&activeKey===null||cancelled;};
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
    const needsBack=!!bk&&!queuedKeys.has(bk)&&bk!==activeKey&&(!unique.has(bk)||force);
    if(!needsBack){
     if(queuedKeys.has(k))continue; /* batch34: force requeue never duplicates a pending compile */
     if(k===activeKey)continue; /* deep-local-86: nor the compile in flight */
     if(unique.has(k)&&!force)continue;
    }
    let mainAdded=false;
    if(!queuedKeys.has(k)&&k!==activeKey&&(!unique.has(k)||force)){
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
 cancel(){if(cancelled)return;cancelled=true;generation++;
  if(activeTimer){clearTimeout(activeTimer);activeTimer=null;}
  metrics.cancelled+=queue.length+(activeKey!==null?1:0);
  queue.length=0;queuedKeys.clear();activeKey=null;nextPumpAt219=0;syncMetrics();},
 pump(){
  /* pumping guard: allowed()/compile re-entering pump() cannot
   * start a second compile or shift the queue under this call. */
  if(cancelled||pumping||activeKey!==null||!queue.length)return;
  if(backoffEnabled&&nextPumpAt219&&nowMs()<nextPumpAt219){metrics.backoffSkips++;return;}
  pumping=true;
  try{
   let ok=false;
   try{ok=!!allowed();}catch(e){metrics.gateErrors++;return;} /* throwing gate holds, never escapes into the frame loop */
   if(!ok||cancelled||activeKey!==null||!queue.length)return;
   const _e=queue.shift(),o=_e.o;queuedKeys.delete(_e.k);activeKey=_e.k;syncMetrics();
   const gen=++generation;let finished=false;
   const done=(success,kind)=>{
    if(finished||gen!==generation)return;finished=true;generation++;
    if(activeTimer){clearTimeout(activeTimer);activeTimer=null;}
    if(success){metrics.compiled++;if(o.userData?.shadowDepthProxy)metrics.depthCompiled++;}
    else{metrics.failed++;if(kind==='timeout')metrics.timedOut++;}
    activeKey=null;syncMetrics();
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
   if(o.userData?.shadowDepthProxy){
    /* Sync under a 4x4 RT (see addObjects): compileAsync would capture
     * whatever target state exists when it resolves, not the shadow
     * pass's. Restore the previous target exactly. */
    let rt=null,oldRT=null;const _t219=nowMs();
    try{
     oldRT=renderer.getRenderTarget?renderer.getRenderTarget():null;
     if(THREE?.WebGLRenderTarget&&renderer.setRenderTarget){rt=new THREE.WebGLRenderTarget(4,4);renderer.setRenderTarget(rt);}
     renderer.compile(o,camera,scene);done(true);
    }catch(e){done(false);}
    finally{if(rt){try{renderer.setRenderTarget(oldRT);}catch(e){}try{rt.dispose();}catch(e){}}noteCompile219(_t219);}
   }
   else if(metrics.parallel){
    activeTimer=setTimeout(()=>done(false,'timeout'),timeoutMs);activeTimer?.unref?.();
    Promise.resolve().then(()=>renderer.compileAsync(o,camera,scene)).then(()=>done(true),()=>done(false));
   }
   else{const _t219=nowMs();try{renderer.compile(o,camera,scene);done(true);}catch(e){done(false);}noteCompile219(_t219);}
  }finally{pumping=false;}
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
return {createPoseSmoother,createShaderWarmup,shaderProgramKey,warmupReleaseFamilies219,shadowDepthKey,shadowDepthMaterial,shadowDepthProxies,volumeResidency,prefetchScore,boundedStep,createShadowCadence};
});
})(typeof window==='undefined'?globalThis:window);
