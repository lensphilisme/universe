/* Universe runtime budget, independently implemented from public paging
 * and fixed-step architecture principles. No FlightGear GPL code copied. */
(function(root){'use strict';
const MiB=1024*1024;
const presets=Object.freeze([
 Object.freeze({name:'low',fireSteps:12,nozzleSteps:7,smokeSteps:20,fluidInterval:.20,waterStride:3,tileConcurrency:1,physicsSteps:24}),
 Object.freeze({name:'balanced',fireSteps:18,nozzleSteps:10,smokeSteps:36,fluidInterval:.12,waterStride:2,tileConcurrency:2,physicsSteps:48}),
 Object.freeze({name:'high',fireSteps:28,nozzleSteps:14,smokeSteps:56,fluidInterval:.08,waterStride:1,tileConcurrency:4,physicsSteps:120})
]);
function controller(mobile=false){
 let tier=mobile?1:2,slow=0,fast=0,last=0;
 return {sample(fps,now,auto=true){if(!auto){slow=fast=0;tier=2;return presets[tier];}if(!Number.isFinite(fps)||fps<=0)return presets[tier];const dt=last?Math.max(0,Math.min(1,(now-last)/1000)):0;last=now;
 if(fps<26){slow+=dt;fast=0;if((slow>=2||fps<8)&&tier>0){tier--;slow=0;}}
 else if(fps>45){fast+=dt;slow=0;if(fast>=8&&tier<(mobile?1:2)){tier++;fast=0;}}
 else{slow=fast=0;}return presets[tier];},get(){return presets[tier];}};
}
// Cap requested warp BEFORE both clock and solver consume it. Never skip
// a physics step or modify the fixed integration interval to gain FPS.
function volumeResidency({active=false,visible=false,distance=0,extent=100,idle=0}={}){if(active)return 'active';if(distance>Math.max(1200,extent*6)&&idle>=5)return 'release';if(!visible&&idle>=30)return 'release';return 'retain';}
// Extrapolate screen size only for a recent, approaching sample. This is
// a paging hint, not a physics prediction or a visibility decision.
function prefetchScore(previous,pixels,now,threshold=1.25,horizon=2){
 if(!previous||!Number.isFinite(pixels)||!Number.isFinite(previous.pixels)||!Number.isFinite(now)||pixels<.12||pixels>=threshold)return 0;
 const dt=(now-previous.at)/1000;
 if(!(dt>=.016&&dt<=2)||pixels<=previous.pixels)return 0;
 const predicted=pixels+(pixels-previous.pixels)/dt*horizon;
 return predicted>=threshold?predicted:0;
}
function boundedStep(requested,steps,dt=.1){return Math.min(Math.max(0,Number(requested)||0),Math.max(1,steps)*dt);}
const mobile=typeof navigator!=='undefined'&&(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||navigator.deviceMemory<=4||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const budget=controller(mobile);
const metrics={hits:0,misses:0,networkBytes:0,cacheWrites:0,cacheErrors:0,workerDecoded:0,mainDecoded:0};
const cacheName='universe-public-terrain-v1',maxEntry=2*MiB,maxEntries=mobile?48:96;
let writeTail=Promise.resolve(),pendingCacheWrites=0;const maxPendingCacheWrites=mobile?2:4;
function eligible(url){try{const u=new URL(url,root.location?.href||'https://example.invalid/');return (u.protocol==='https:'&&((u.hostname==='s3.amazonaws.com'&&u.pathname.startsWith('/elevation-tiles-prod/terrarium/'))||(u.hostname==='tiles.maps.eox.at'&&u.pathname.includes('/s2cloudless_3857/'))||(u.hostname==='overlord.pgc.umn.edu'&&u.pathname.includes('/MapServer/tile/'))))||(u.origin===root.location?.origin&&/\/assets\/terrain-tiles\//.test(u.pathname));}catch{return false;}}
async function terrainFetch(url,init={}){
 if(!eligible(url)||typeof caches==='undefined')return fetch(url,init);
 const key=new URL(url,root.location.href).href;let cache;
 if(init.signal?.aborted)throw new DOMException('Aborted','AbortError');
 try{cache=await caches.open(cacheName);const hit=await cache.match(key);if(hit){if(init.signal?.aborted)throw new DOMException('Aborted','AbortError');metrics.hits++;return hit;}}catch(e){if(init.signal?.aborted)throw e;metrics.cacheErrors++;}
 metrics.misses++;const response=await fetch(url,init);
 if(!response.ok||!cache)return response;
 // Cache only bounded public, readable responses; do not cache opaque/error pages.
 const length=Number(response.headers.get('content-length'));
 if(length>maxEntry||pendingCacheWrites>=maxPendingCacheWrites)return response;
 const copy=response.clone();pendingCacheWrites++;
 writeTail=writeTail.catch(()=>{}).then(async()=>{try{
  const blob=await copy.blob();if(!blob.size||blob.size>maxEntry)return;
  metrics.networkBytes+=blob.size;
  const keys=await cache.keys();while(keys.length>=maxEntries)await cache.delete(keys.shift());
  await cache.put(key,new Response(blob,{headers:{'Content-Type':response.headers.get('content-type')||blob.type||'application/octet-stream'}}));metrics.cacheWrites++;
 }catch{metrics.cacheErrors++;}finally{pendingCacheWrites--;}});
 return response;
}
let worker=null,seq=0,pending=new Map();
function stopWorker(){if(worker)worker.terminate();worker=null;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('Terrain worker unavailable'));}pending.clear();}
function workerPixels(blob){
 if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return Promise.reject(Error('Worker decode unavailable'));
 if(!worker){worker=new Worker(new URL('universe-terrain-worker.js',root.location.href));worker.onmessage=e=>{const p=pending.get(e.data.id);if(!p)return;pending.delete(e.data.id);clearTimeout(p.timer);if(e.data.error)p.reject(Error(e.data.error));else p.resolve(new Uint8ClampedArray(e.data.pixels));};worker.onerror=stopWorker;}
 return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(stopWorker,10000);pending.set(id,{resolve,reject,timer});worker.postMessage({id,blob});});
}
async function decodePixels(blob){try{const p=await workerPixels(blob);metrics.workerDecoded++;return p;}catch{
 const bmp=await createImageBitmap(blob);try{const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bmp,0,0,256,256);metrics.mainDecoded++;return ctx.getImageData(0,0,256,256).data;}finally{bmp.close();}
}}
function createTextureQueue(limit,allowed=()=>true){let running=0,completed=0,failed=0;const queue=[];function pump(){while(running<limit&&queue.length&&allowed()){const job=queue.shift();running++;Promise.resolve().then(job.start).then(v=>{completed++;job.resolve(v);},e=>{failed++;job.reject(e);}).finally(()=>{running--;pump();});}}return {request(start){return new Promise((resolve,reject)=>{queue.push({start,resolve,reject});pump();});},pump,report:()=>({running,queued:queue.length,completed,failed,limit})};}
function promotionAllowed(){if(typeof document==='undefined')return true;const picker=document.getElementById('entryPicker'),gate=document.getElementById('launchAssetGate');if(picker&&!root.UniverseEntry?.chosen)return false;if(root.UniverseEntry?.chosen==='simulation'&&!gate)return false;return !gate||!['loading','streaming'].includes(gate.dataset.state);}
const textures=createTextureQueue(mobile?1:2,promotionAllowed);
// A zero-timeout WebGL2 fence avoids saturating the GPU command queue. No
// gl.finish, busy wait, geometry reduction or blocking wait on the UI thread.
function createGPUFrameGate(){
 let gl=null,fence=null,skipped=0;
 function reset(){if(fence)try{gl.deleteSync(fence);}catch{}fence=null;gl=null;}
 return {ready(context){if(!fence)return true;if(context!==gl){reset();return true;}
  try{const status=gl.clientWaitSync(fence,0,0);if(status===gl.TIMEOUT_EXPIRED){skipped++;return false;}reset();return true;}catch{reset();return true;}},
 submitted(context){if(!context?.fenceSync||!context?.clientWaitSync||context.isContextLost?.())return;reset();try{gl=context;fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(fence)gl.flush();}catch{reset();}},
 reset,report:()=>({pending:!!fence,skipped})};
}
// Warm only selected future effect shaders, one at a time. Browser/driver
// owns program binaries; no unsupported persistent shader binary API.
// A light-local shadow refresh budget. Full quality stays unrestricted.
function createShadowCadence(){
 let last=-Infinity,mode=null,requests=0,reuses=0;
 return {sample(now,{auto=true,moving=false,tier='balanced',invalidate=false}={}){
  const key=auto?moving?'moving:'+tier:'idle':'full';
  const interval=!auto?0:!moving?250:tier==='low'?100:tier==='balanced'?66:33;
  const due=invalidate||key!==mode||now<last||now-last>=interval;
  mode=key;if(due){last=now;requests++;}else reuses++;
  return due;
 },report:()=>({requests,reuses,mode})};
}
function createResolutionGovernor(){
 const scales=[.65,.75,.85,1];let tier=3,slow=0,fast=0,last=null;
 return {sample(fps,now,auto=true){
  if(!auto){tier=3;slow=fast=0;last=null;return scales[tier];}
  const dt=last===null?0:Math.max(0,Math.min(1,(now-last)/1000));last=now;
  if(!Number.isFinite(fps)||fps<=0)return scales[tier];
  if(fps<25){slow+=dt;fast=0;if((slow>=2.5||fps<8)&&tier>0){tier--;slow=0;}}
  else if(fps>48){fast+=dt;slow=0;if(fast>=10&&tier<3){tier++;fast=0;}}
  else{slow=fast=0;}
  return scales[tier];
 },get:()=>scales[tier]};
}
function createShaderWarmup(renderer,scene,camera,objects,allowed=()=>true){
 const unique=new Set(),queue=[],metrics={queued:0,compiled:0,failed:0,active:false,unsupported:false};
 if(renderer.isWebGPURenderer||!renderer.compileAsync||!renderer.getContext?.()?.getExtension?.('KHR_parallel_shader_compile')){metrics.unsupported=true;return {pump(){},report:()=>({...metrics})};}
 for(const o of objects){
  if(!o||o.children?.length||!o.material||Array.isArray(o.material)||!o.geometry||unique.has(o.material))continue;
  unique.add(o.material);queue.push(o);if(queue.length>=12)break;
 }
 metrics.queued=queue.length;
 return {pump(){
  if(metrics.active||!queue.length||!allowed())return;
  const o=queue.shift();metrics.queued=queue.length;metrics.active=true;
  Promise.resolve().then(()=>renderer.compileAsync(o,camera,scene)).then(()=>metrics.compiled++,()=>metrics.failed++).finally(()=>metrics.active=false);
 },report:()=>({...metrics})};
}
// Presentation-only interpolation of a bounded set of scalar pose fields.
// Never feeds an interpolated state back into physics, telemetry or events.
function createPoseSmoother(){
 let source=null,target=null,elapsed=0,duration=0,stamp=null;
 function current(){if(!target)return null;const a=duration>0?Math.min(1,elapsed/duration):1;return target.map((v,i)=>source[i]+(v-source[i])*a);}
 return {sample(next,simulationTime,wallDt,rate=1,discontinuity=false){
  if(!Array.isArray(next)||!next.every(Number.isFinite)||!Number.isFinite(simulationTime))return null;
  const changed=stamp!==simulationTime;
  if(!target||discontinuity||rate>4||simulationTime<stamp||simulationTime-stamp>.5||next.length!==target.length){source=next.slice();target=next.slice();duration=elapsed=0;stamp=simulationTime;return current();}
  if(changed){source=current();target=next.slice();duration=Math.min(.2,Math.max(.016,(simulationTime-stamp)/Math.max(.1,rate)));elapsed=0;stamp=simulationTime;}
  elapsed+=Math.max(0,Math.min(.1,Number(wallDt)||0));return current();
 },reset(){source=target=null;stamp=null;elapsed=duration=0;}};
}
const api={createPoseSmoother,createShadowCadence,createResolutionGovernor,createShaderWarmup,prefetchScore,createGPUFrameGate,controller,boundedStep,volumeResidency,eligible,createTextureQueue,promotionAllowed,queueTexture:start=>textures.request(start),pumpTextures:()=>textures.pump(),terrainFetch,decodePixels,quality:()=>budget.get(),sample:(fps,now,auto)=>budget.sample(fps,now,auto),report:()=>({quality:budget.get(),texturePromotions:textures.report(),cache:{...metrics,maxEntries,maxEntryBytes:maxEntry,maxBytes:maxEntries*maxEntry,pendingCacheWrites,maxPendingCacheWrites},mobile})};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseRuntime=api;
})(typeof window==='undefined'?globalThis:window);
