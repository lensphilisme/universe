
(function(root){'use strict';
root.UniverseRuntime._registerFlight(function(){











function programKeyHash(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(36)+'.'+str.length;}








const _keyHashCache=new WeakMap();
function cachedKeyHash(m,slot,raw){
 let e=_keyHashCache.get(m);if(!e){e={};_keyHashCache.set(m,e);}
 const hit=e[slot];if(hit&&hit.raw===raw)return hit.hash;
 const hash=programKeyHash(raw);e[slot]={raw,hash};return hash;
}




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
  m.isShaderMaterial?cachedKeyHash(m,'v',String(m.vertexShader||''))+':'+cachedKeyHash(m,'f',String(m.fragmentShader||'')):'',
  custom?cachedKeyHash(m,'c',custom):'',
  m.defines?Object.keys(m.defines).sort().map(k=>k+'='+m.defines[k]).join(','):''].join('|');}









function warmupReleaseFamilies219(why,constrained){
 if(!constrained)return null;
 if(why==='sep'||why==='handoff'||why==='coast')return ['sky','earth','vent'];
 return null;
}
















function shadowDepthSide(m,shadowType,THREE){
 if(m.shadowSide!==null&&m.shadowSide!==undefined)return m.shadowSide;
 if(THREE&&shadowType===THREE.VSMShadowMap)return m.side;
 return m.side===0?1:m.side===1?0:m.side;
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














function shadowDepthProxies(THREE,roots,shadowType,seen,opts){
 const castersOnly=!opts||opts.castersOnly!==false,proxies=[];



 const keyCache=new WeakMap();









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











 const timeoutMs=(()=>{try{const n=Number(opts?.timeoutMs);return Number.isFinite(n)&&n>0?Math.max(250,Math.min(60000,n)):10000;}catch(e){return 10000;}})();










 const nowMs=(()=>{try{if(typeof opts?.now==='function')return opts.now;}catch(e){}return ()=>{try{return performance.now();}catch(e){return Date.now();}};})();
 const backoffThresholdMs=(()=>{try{const n=Number(opts?.backoffThresholdMs);return Number.isFinite(n)&&n>=0?n:60;}catch(e){return 60;}})();
 const backoffEnabled=(()=>{try{return opts?.adaptiveBackoff!==false;}catch(e){return true;}})();
 let nextPumpAt219=0;













 let burstActive229=false,burstPumps229=0,burstWall229=0,depthRT229=null;
 const unique=new Set(),queuedKeys=new Set(),queue=[],metrics={queued:0,total:0,compiled:0,failed:0,active:false,unsupported:false,parallel:false,complete:false,backSideVariants:0,speculativeSkipped:0,droppedCandidates:0,depthTotal:0,depthCompiled:0,timedOut:0,cancelled:0,gateErrors:0,timeoutMs,compileMsTotal:0,compileMsMax:0,lastCompileMs:0,backoffs:0,backoffSkips:0,gateBypasses:0,activeCount:0,depthRTAllocations:0,parallelLimit:0};
 const activeKeys=new Set(),activeEntries=new Set();let cancelled=false,pumping=false;
 let unsupported=false;try{unsupported=!renderer||renderer.isWebGPURenderer||typeof renderer.compile!=='function';}catch(e){unsupported=true;}
 if(unsupported){metrics.unsupported=true;return {pump(){},enqueue(){return 0;},cancel(){},report:()=>({...metrics})};}








 try{metrics.parallel=!!(typeof renderer.compileAsync==='function'&&renderer.getContext?.()?.getExtension?.('KHR_parallel_shader_compile'));}catch(e){metrics.parallel=false;}




 const parallelLimit229=metrics.parallel?Math.max(1,Math.min(8,Number(opts?.parallelLimit)||4)):1;
 metrics.parallelLimit=parallelLimit229;








 const programKey=shaderProgramKey;
 const syncMetrics=()=>{metrics.queued=queue.length;metrics.active=activeKeys.size>0;metrics.activeCount=activeKeys.size;metrics.complete=!queue.length&&activeKeys.size===0||cancelled;};
 function addObjects(list,force){
  if(cancelled||!Array.isArray(list))return 0;
  let added=0,len=0;
  try{len=list.length;}catch(e){return 0;}
  for(let idx=0;idx<len;idx++){



   try{
    const o=list[idx];
    if(!o||o.children?.length||!o.material||Array.isArray(o.material)||!o.geometry)continue;





    const depth=!!o.userData?.shadowDepthProxy;
    const k=depth?(o.userData.depthKey||'depth|'+programKey(o,o.material)):programKey(o,o.material);




    const flips=!depth&&!!(o.userData?.sideFlip||o.material.userData?.sideFlip);
    const bk=flips&&o.material.isShaderMaterial&&o.material.side!==2?k+'|back':null;
    const needsBack=!!bk&&!queuedKeys.has(bk)&&!activeKeys.has(bk)&&(!unique.has(bk)||force);
    if(!needsBack){
     if(queuedKeys.has(k))continue;
     if(activeKeys.has(k))continue;
     if(unique.has(k)&&!force)continue;
    }
    let mainAdded=false;
    if(!queuedKeys.has(k)&&!activeKeys.has(k)&&(!unique.has(k)||force)){


     if(queue.length>=512){metrics.droppedCandidates+=len-idx;break;}
     unique.add(k);queuedKeys.add(k);queue.push({o,k});added++;mainAdded=true;if(depth)metrics.depthTotal++;
    }
    if(depth)continue;









    if(o.material.isShaderMaterial&&o.material.side!==2){
     if(!flips){if(mainAdded)metrics.speculativeSkipped++;}
     else if(needsBack){
       if(queue.length>=512){metrics.droppedCandidates+=1+(len-idx-1);break;}
       let clone=null;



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




 cancel(){if(cancelled)return;cancelled=true;
  for(const e of activeEntries){e.live=false;if(e.timer)clearTimeout(e.timer);}
  metrics.cancelled+=queue.length+activeEntries.size;
  queue.length=0;queuedKeys.clear();activeKeys.clear();activeEntries.clear();nextPumpAt219=0;
  if(depthRT229){try{depthRT229.dispose();}catch(e){}depthRT229=null;}
  syncMetrics();},
 pump(opts229){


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
   try{ok=!!allowed();}catch(e){metrics.gateErrors++;return;}
   if(!ok||cancelled||!queue.length)return;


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
    if(depth229){






     let oldRT=null;const _t219=nowMs();
     try{
      oldRT=renderer.getRenderTarget?renderer.getRenderTarget():null;
      if(THREE?.WebGLRenderTarget&&renderer.setRenderTarget){
       if(!depthRT229){depthRT229=new THREE.WebGLRenderTarget(4,4);metrics.depthRTAllocations++;}
       renderer.setRenderTarget(depthRT229);}
      renderer.compile(o,camera,scene);done(true);
     }catch(e){done(false);}
     finally{if(depthRT229){try{renderer.setRenderTarget(oldRT);}catch(e){}}noteCompile219(_t219);}
     break;
    }
    else if(metrics.parallel){
     entry.timer=setTimeout(()=>done(false,'timeout'),timeoutMs);entry.timer?.unref?.();
     Promise.resolve().then(()=>renderer.compileAsync(o,camera,scene)).then(()=>done(true),()=>done(false));
    }
    else{const _t219=nowMs();try{renderer.compile(o,camera,scene);done(true);}catch(e){done(false);}noteCompile219(_t219);break;}
   }
  }finally{burstWall229+=Math.max(0,nowMs()-pumpT0);pumping=false;}
 },report:()=>({...metrics})};
}


function createPoseSmoother(){
 let source=null,target=null,elapsed=0,duration=0,stamp=null;
 function current(){if(!target)return null;const a=duration>0?Math.min(1,elapsed/duration):1;return target.map((v,i)=>source[i]+(v-source[i])*a);}
 return {sample(next,simulationTime,wallDt,rate=1,discontinuity=false){
  if(!Array.isArray(next)||!next.every(Number.isFinite)||!Number.isFinite(simulationTime))return null;
  if(!Number.isFinite(rate)||rate<=0)rate=1;
  const changed=stamp!==simulationTime;
  if(!target||discontinuity||rate>4||simulationTime<stamp||simulationTime-stamp>.5||next.length!==target.length){source=next.slice();target=next.slice();duration=elapsed=0;stamp=simulationTime;return current();}
  if(changed){source=current();target=next.slice();duration=Math.min(.2,Math.max(.016,(simulationTime-stamp)/Math.max(.1,rate)));elapsed=0;stamp=simulationTime;}
  elapsed+=Number.isFinite(wallDt)?Math.max(0,Math.min(.1,wallDt)):0;return current();
 },reset(){source=target=null;stamp=null;elapsed=duration=0;}};
}










function volumeResidency({active=false,visible=false,distance=0,extent=100,idle=0}={}){if(active)return 'active';if(distance>Math.max(1200,extent*6)&&idle>=5)return 'release';if(!visible&&idle>=30)return 'release';return 'retain';}
function prefetchScore(previous,pixels,now,threshold=1.25,horizon=2){
 if(!previous||!Number.isFinite(pixels)||!Number.isFinite(previous.pixels)||!Number.isFinite(now)||pixels<.12||pixels>=threshold)return 0;
 const dt=(now-previous.at)/1000;
 if(!(dt>=.016&&dt<=2)||pixels<=previous.pixels)return 0;
 const predicted=pixels+(pixels-previous.pixels)/dt*horizon;
 return predicted>=threshold?predicted:0;
}
function boundedStep(requested,steps,dt=.1){


 const cap=(Number.isFinite(steps)&&steps>=1?Math.floor(steps):1)*
  (Number.isFinite(dt)&&dt>0?dt:.1);
 return Math.min(Math.max(0,Number(requested)||0),cap);
}
function createShadowCadence(){
 let last=-Infinity,mode=null,requests=0,reuses=0;
 return {sample(now,{auto=true,moving=false,tier='balanced',invalidate=false}={}){
  if(!Number.isFinite(now))return true;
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
