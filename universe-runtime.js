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
/* Integrated-GPU desktop detection (owner desktop log 2026-12-14,
   build entry-pad-1): Windows/Chrome on Intel UHD Graphics reported
   deviceMemory 8 / 8 cores, so the profile read as a strong desktop
   and NOTHING was budgeted — pad 12.55M triangles / 1365 calls /
   7.7 fps, Merlin+site hidden 0, tiles level 13, 2250 MiB of
   referenced textures. The unmasked renderer string is the honest
   signal: Intel UHD/Iris/HD and AMD integrated Radeon Graphics are
   weak desktops and get the constrained budget; discrete cards
   (GeForce, Radeon RX, Arc) and Apple silicon stay unbudgeted. */
function integratedGPU(renderer){
 const s=String(renderer||'');
 return /Intel.*(UHD|Iris|HD Graphics)|AMD Radeon\(TM\) Graphics|Radeon Vega|Mali|Adreno|PowerVR/i.test(s)&&!/Arc|GeForce|Radeon RX|RTX|GTX/i.test(s);
}
function deviceProfile(env=root,maxTextureSize=Infinity,rendererString=''){
 const nav=env.navigator||{},screen=env.screen||{};
 // Batch 9a: mobile needs form-factor evidence (mobile UA, iPad-style
 // MacIntel+touch, or touch on a small screen). Low deviceMemory alone
 // no longer makes a desktop "mobile" (which capped its DPR, smoke
 // stride, grid and texture limit); it makes a non-mobile device weak
 // instead, so it still starts a step down the ladder. The mobile weak
 // clause is unchanged, so phones/tablets classify exactly as before.
 const mobile=/iPhone|iPad|iPod|Android/i.test(nav.userAgent||'')||
  nav.platform==='MacIntel'&&nav.maxTouchPoints>1||nav.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=820;
 const pixels=(screen.width||0)*(screen.height||0)*(env.devicePixelRatio||1)**2;
 const weakDesktop=!mobile&&integratedGPU(rendererString);
 const weak=weakDesktop||maxTextureSize<=4096||nav.deviceMemory<=2||nav.hardwareConcurrency<=4||
  !mobile&&nav.deviceMemory>0&&nav.deviceMemory<=4||
  mobile&&pixels>=4000000&&!nav.gpu&&nav.deviceMemory<=4||mobile&&nav.deviceMemory===undefined;
 return {mobile,weak,weakDesktop,constrained:mobile||weakDesktop,renderer:rendererString||null,pixels,webgpu:!!nav.gpu,maxTextureSize};
}
const device=deviceProfile(),mobile=device.mobile;
const resolution=[1,.85,.75,.65];
// The old controller / resolution factories remain for standalone callers.
// Only this ladder owns the running application's quality.
function createGovernor(profile,storage){
 const best=profile.mobile?1:0,initial=profile.weak?2:best;
 const key='universe-quality-v1-'+(profile.mobile?'mobile':'desktop');
 let preset='auto',level=initial,stored=initial;
 // Batch 9a: a stored level from a previous session decays one step
 // toward initial per new session (floored at initial), so one bad
 // (e.g. thermally throttled) session does not start every later visit
 // fully degraded; recovery within the session is still 8s/step and
 // the thermal latch still blocks step-up for the whole session. The
 // decayed level is NOT written back here: `stored` keeps the old
 // value, so the existing 15s-settled persistence in frame() writes
 // the decayed level once the session proves itself. That also makes
 // the boot-time double construction (module load + configure()) see
 // the same stored value and decay it once, not twice. A session
 // shorter than the persistence point simply repeats the same decayed
 // start next time instead of compounding.
 try{const value=storage?.getItem(key);if(value!=null&&/^[0-9]$/.test(value)){stored=Math.max(initial,Number(value));level=Math.max(initial,stored-1);}}catch{}
 let quality,scene=null,settledAt=0,cooldown=0,ema=0,slow=0,urgent=0,fast=0;
 let thermal=false,trend=[],windowStart=0,windowTime=0,windowFrames=0;
 let lastRaf=null,refresh=0,reliableRefresh=0,rafHead=0,rafCount=0,rafShort=0;
 let p95=0,hitches=0,head=0,count=0,lastStats=-Infinity;
 const history=new Float32Array(120),rafWindow=new Float32Array(90);
 // Batch 9a: step-up ("fast") target. 58fps as before, unless a >=90Hz
 // display is reliably detected (see raf()), in which case quality
 // only steps up with proven headroom toward that refresh, capped at
 // 90fps so a 120/144Hz panel never demands near-refresh frame times
 // before recovering a step. Step-down thresholds are untouched, so
 // the 30fps floor protection (struggling EMA>20ms etc.) is identical
 // on every display, and without a reliable >=90Hz latch the target is
 // exactly the old 58fps rule.
 function fastTargetFps(){return reliableRefresh>=90?Math.min(reliableRefresh*.92,90):58;}
 function resolve(){
  const step=preset==='auto'?level:preset==='performance'?9:preset==='balanced'?1:0;
  const effects=presets[Math.max(0,2-step)];
  const mobileCap=(profile.mobile||profile.weakDesktop)&&preset!=='cinematic';
  const pixels=Math.max(0,step-2);
  const scale=resolution[Math.min(3,pixels)]; // corrective: 0.65 floor restored (0.5 read cartoon, owner verdict)
  quality=Object.freeze({...effects,preset,step,scale,
   // Phone budget (owner ignition death 2026-12-13): raymarch cost caps
   // on mobile-capped presets. Straight plumes preserved; fewer steps.
   ...(mobileCap?{fireSteps:Math.min(effects.fireSteps,8),nozzleSteps:Math.min(effects.nozzleSteps,5),smokeSteps:Math.min(effects.smokeSteps,12),fluidInterval:Math.max(effects.fluidInterval,.28)}:{}),
   launchCap:mobileCap?scale:2*scale,
   pixelCap:mobileCap?[1.5,1.25,1,.85,.75,.65][Math.min(5,pixels)]:2*scale,
   smokeStride:mobileCap?effects.waterStride:1,
   // Mobile caps the fluid grid at 16 in every preset except cinematic
   // (mobileCap is false there, so cinematic keeps the full 48); desktop
   // drops to 16 only once the ladder reaches step 2.
   gridCap:mobileCap||step>=2?16:48,
   pressureIterations:step>=2?8:step===1?12:16,
   sceneryScale:step>=6?.65:1,shadows:!profile.mobile&&step<8,
   // Batch 11: one transmissive material (the V25 dielectric water)
   // makes three.js resubmit the ENTIRE opaque list into its
   // transmission target every frame. Transmission therefore stays
   // authored only at the top of the ladder (desktop auto step<=1,
   // balanced, cinematic); degraded auto, performance and every
   // mobile-capped preset gate it off at the material, which removes
   // the pass outright. When it is on outside explicit cinematic the
   // transmission target renders at half resolution per axis
   // (renderer.transmissionResolutionScale, WebGL only): the water's
   // authored roughness is 1, so its transmission sample is already
   // heavily blurred and the quarter-pixel target is not the limiting
   // factor. Cinematic keeps the full-resolution target.
   transmission:!profile.mobile&&step<=1,
   transmissionScale:preset==='cinematic'?1:.5,
   // 2048 until the ladder is deep (step>=4); balanced/cinematic and a
   // healthy desktop auto all keep the full map.
   shadowSize:step>=4?1024:2048,
   textureLimit:Math.min(profile.maxTextureSize||Infinity,(profile.mobile||profile.weakDesktop)?4096:8192), // corrective+4K mandate: phone hires tier stays 4K at every governor step (was 2048 at step>=9)
   anisotropy:step>=2?4:profile.mobile||step===1?8:16});
  return quality;
 }
 function clear(now){
  settledAt=now;slow=urgent=fast=windowTime=windowFrames=0;
  windowStart=now;trend=[];ema=0;head=count=hitches=p95=0;
 }
 function change(next,now){
  level=Math.min(9,Math.max(best,next));cooldown=now+3000;
  clear(now);resolve();
 }
 function setPreset(name,now=0){
  if(name!==preset){preset=name;clear(now);resolve();}
  return quality;
 }
 function frame(ms,now,view){
  if(scene!==view){scene=view;clear(now);return quality;}
  if(!(ms>0&&Number.isFinite(ms))||now-settledAt<1000)return quality;
  const dt=Math.min(ms,500);
  ema=ema?ema+(ms-ema)*(1-Math.exp(-dt/500)):ms;
  history[head]=ms;head=(head+1)%history.length;count=Math.min(history.length,count+1);
  if(now-lastStats>=500){
   lastStats=now;
   const samples=history.slice(0,count).sort();
   p95=samples[Math.ceil(count*.95)-1];
   hitches=0;for(const value of samples)if(value>50)hitches++;
  }
  if(preset!=='auto')return quality;
  if(now-settledAt>=15000&&stored!==level){
   stored=level;try{storage?.setItem(key,String(level));}catch{}
  }
  // Sustained decay at a fixed setting and in the same scene is a proxy
  // for throttling. Latch only after four successive 30-second windows.
  windowTime+=dt;windowFrames++;
  if(now-windowStart>=30000){
   trend.push(windowTime/windowFrames);if(trend.length>4)trend.shift();
   windowTime=windowFrames=0;windowStart=now;
   if(trend.length===4&&trend.every((v,i)=>!i||v>trend[i-1]*1.025)&&trend[3]>trend[0]*1.15){
    thermal=true;if(level<9)change(level+1,now);return quality;
   }
  }
  if(now<cooldown)return quality;
  const struggling=ema>20||count>=30&&(p95>33.34||hitches>=5);
  slow=struggling?slow+dt:0;
  urgent=ema>40?urgent+dt:0;
  fast=ema<1000/fastTargetFps()&&p95<22&&hitches===0?fast+dt:0;
  if(level<9&&(slow>=1500||urgent>=500))change(level+1,now);
  else if(!thermal&&level>best&&fast>=8000)change(level-1,now);
  return quality;
 }
 resolve();
 return {frame,setPreset,get:()=>quality,reset(now){scene=null;lastRaf=null;clear(now);},
  // Reliable >=90Hz detection: at least 12 short intervals (<=11.25ms)
  // inside the last 90 rAF intervals (and at least 30 intervals seen),
  // with the median short interval implying >=90Hz. A single jittered
  // or duplicated callback on a 60Hz panel cannot latch it, while a
  // 120Hz panel under load still can: at ~65fps its intervals mix
  // 8.3ms and 16.7ms, so short intervals keep appearing in the window.
  // Once latched it holds for the governor's life (reset() included:
  // refresh is a display property, not scene state) and is re-detected
  // next load/configure, e.g. after moving to another monitor.
  // Intervals under 4ms (>250Hz) are ignored, so such panels keep
  // the 58fps target; the reported max still only counts >=5ms.
  raf(now){
   const dt=lastRaf===null?0:now-lastRaf;lastRaf=now;
   if(!(dt>=4&&dt<=35))return;
   if(dt>=5)refresh=Math.max(refresh,Math.round(1000/dt));
   if(reliableRefresh)return;
   if(rafCount===rafWindow.length&&rafWindow[rafHead]<=11.25)rafShort--;
   rafWindow[rafHead]=dt;rafHead=(rafHead+1)%rafWindow.length;
   rafCount=Math.min(rafWindow.length,rafCount+1);
   if(dt<=11.25)rafShort++;
   if(rafCount>=30&&rafShort>=12){
    const short=[...rafWindow.slice(0,rafCount)].filter(v=>v<=11.25).sort((a,b)=>a-b);
    const median=(short[(short.length-1)>>1]+short[short.length>>1])/2;
    const hz=Math.round(1000/median);
    if(hz>=90)reliableRefresh=hz;
   }
  },
  report:()=>({emaFps:ema?1000/ema:null,p95FrameMs:p95,hitches,refreshHz:reliableRefresh||refresh||null,refreshReliable:!!reliableRefresh,fastTargetFps:fastTargetFps(),thermalHold:thermal,step:quality.step})};
}
let storage;try{storage=root.localStorage;}catch{}
let budget=createGovernor(device,storage);
function configure(renderer,preset){
 const max=renderer.capabilities?.maxTextureSize||renderer.backend?.device?.limits?.maxTextureDimension2D;
 let rendererString='';try{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');rendererString=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}catch(e){}
 Object.assign(device,deviceProfile(root,max,rendererString));
 budget=createGovernor(device,storage);budget.setPreset(preset);return budget;
}
// Planetary hires texture tiers: the SAME real map at a lower tier for
// phones/limited devices, never a substitute image. Earth/Moon/Mars/
// Mercury ship an 8192px map plus a 4096px tier derived from it
// (assets/tex/hires/manifest.json "tiers"); every other hires body is
// already <=4096px. This is the single selection helper for all hires
// call sites (app.js, LOD, continuous Earth, transit).
const PLANETARY_TEXTURE_TIERS=Object.freeze(Object.fromEntries(['earth','moon','mars','mercury'].map(id=>[id,Object.freeze([
 Object.freeze({file:id+'.jpg',width:8192,height:4096}),
 Object.freeze({file:id+'-4k.jpg',width:4096,height:2048})])])));
// Effective width limit = min(renderer maxTextureSize, governor
// textureLimit). The governor already encodes mobile 4096 / step>=9
// (performance) 2048 / desktop+cinematic 8192 and the hardware cap seen
// by configure(); only when no governor limit is available does the
// phone?4096:8192 fallback apply (opts.governor===false forces it).
function effectiveTextureLimit(opts={}){
 const candidates=[];
 const hardware=Number(opts.maxTextureSize??opts.renderer?.capabilities?.maxTextureSize??opts.renderer?.backend?.device?.limits?.maxTextureDimension2D);
 if(Number.isFinite(hardware)&&hardware>0)candidates.push(hardware);
 let governor=Number(opts.textureLimit??opts.governorLimit);
 if(!Number.isFinite(governor)&&opts.governor!==false){try{governor=Number(budget.get()?.textureLimit);}catch{}}
 if(Number.isFinite(governor)&&governor>0)candidates.push(governor);
 else candidates.push((opts.mobile??opts.phone??device.mobile)?4096:8192);
 return Math.min(...candidates);
}
// Pick the highest tier <= limit from a manifest entry ({file,width,
// height,tiers?}). If every tier exceeds the limit (limit<4096, e.g.
// performance step 9), the SMALLEST tier is returned — the 4K tier,
// never the 8K — flagged downscale:true so a caller with a canvas path
// can shrink it as a last resort. exceedsHardware flags a tier wider
// than the GPU can hold, where callers keep their current map instead.
function selectTextureTier(entry,opts={}){
 if(!entry)return null;
 const tiers=(Array.isArray(entry.tiers)&&entry.tiers.length?entry.tiers:[entry])
  .filter(t=>t&&t.file&&Number(t.width)>0)
  .map(t=>({file:t.file,width:Number(t.width),height:Number(t.height)||Math.round(Number(t.width)/2)}))
  .sort((a,b)=>b.width-a.width);
 if(!tiers.length)return null;
 const limit=Number(opts.limit)>0?Number(opts.limit):effectiveTextureLimit(opts);
 const hardware=Number(opts.maxTextureSize??opts.renderer?.capabilities?.maxTextureSize??opts.renderer?.backend?.device?.limits?.maxTextureDimension2D);
 const tier=tiers.find(t=>t.width<=limit)||tiers[tiers.length-1];
 return {...tier,limit,downscale:tier.width>limit,
  exceedsHardware:Number.isFinite(hardware)&&hardware>0&&tier.width>hardware};
}
// Synchronous file choice for call sites with no manifest in hand
// (destinationTexture, continuous-Earth promotion). Tiered bodies
// follow the same rule; other hires bodies keep their single map.
function hiresTextureFile(id,opts={}){
 const key=String(id||'').toLowerCase(),tiers=PLANETARY_TEXTURE_TIERS[key];
 if(!tiers)return key?key+'.jpg':null;
 return selectTextureTier({file:tiers[0].file,width:tiers[0].width,height:tiers[0].height,tiers},opts).file;
}
const exactQA=typeof location!=='undefined'&&new URLSearchParams(location.search).has('launchqa');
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
/* Batch 7 (plan 3.3): the texture queue takes a priority (lower runs
   sooner, FIFO within a priority) so an approached body's base map can
   jump ahead of idle background loads and hires promotions, while the
   existing allowed() gate (entry picker / launch asset gate) still
   holds every queued job. Callers that pass no priority keep FIFO. */
function createTextureQueue(limit,allowed=()=>true){let running=0,completed=0,failed=0,retryTimer=null;const queue=[];
 /* Flight recorder: every queue completion/failure is a promotion
    event in the rolling session log (priority, decode time, image
    size, estimated mipmapped MiB) — the approach-streaming trail
    that precedes a phone jetsam. No-op when no recorder session. */
 function record(job,ok,value,started){try{const img=value&&(value.image||value.source?.data),w=img?.width||0,h=img?.height||0;root.UniverseFlightRecorder?.event('queue',{priority:job.priority,ok,durationMs:Math.round(performance.now()-started),width:w||null,height:h||null,textureMiBEstimate:w&&h?Math.round(w*h*4*4/3/104857.6)/10:null,running,queued:queue.length});}catch(e){}}
 function pump(){while(running<limit&&queue.length){/* A held job (idle fill during flight) must not head-of-line block an allowed approach/hires job queued behind it. */const i=queue.findIndex(j=>allowed(j.priority));if(i<0){/* Polish23: held jobs (heavy holder / eviction drain / gate) must resume when the hold clears even if no new request or integration tick arrives — a held queue with no re-pump is a gate that never opens. Bounded 500 ms retry, unref'd in Node. */if(!retryTimer&&typeof setTimeout==='function'){retryTimer=setTimeout(()=>{retryTimer=null;pump();},500);retryTimer?.unref?.();}break;}const job=queue.splice(i,1)[0];running++;const started=performance.now();Promise.resolve().then(job.start).then(v=>{completed++;record(job,true,v,started);job.resolve(v);},e=>{failed++;record(job,false,null,started);job.reject(e);}).finally(()=>{running--;pump();});}}return {request(start,priority=BASE_TEX_PRIORITY.hires){return new Promise((resolve,reject)=>{const job={start,resolve,reject,priority:Number.isFinite(priority)?priority:0};let i=queue.length;while(i>0&&queue[i-1].priority>job.priority)i--;queue.splice(i,0,job);pump();});},pump,report:()=>({running,queued:queue.length,completed,failed,limit})};}
/* Batch 7 (plan 3.3): base-texture scheduler. One real texture per body;
   this only decides WHEN each body's base map is fetched:
   - 'upfront' (Sun/Earth/Moon) queues at upfront priority (polish23: counted, serialised on mobile);
   - 'planet' enqueues at registration, ahead of everything else queued;
   - 'deferred' (dwarf planets + moons) is not fetched at boot at all.
     It enqueues when approached (own LOD band >= 1, or its parent
     planet at band >= 2 so a visited system's moons texture with it),
     on an explicit trigger(), or one at a time from idle ticks after
     the entry choice while the queue has nothing waiting — so the
     observatory still fills in completely in the background, but the
     first load and the launch gate never pay for 23 far bodies.
   Until its real map lands a body keeps whatever neutral/catalogue
   colour the caller set; there is no substitute texture. Failures
   retry a bounded number of times (tick-driven, so a failure cannot
   spin), then onFinalFailure fires exactly once.
   load(key) -> Promise and queue(start, priority) -> Promise are
   injected, so the policy is testable without THREE/DOM. */
const BASE_TEX_PRIORITY=Object.freeze({upfront:-1,essential:0,approach:1,planet:10,idle:20,hires:30});
function createBaseTextureScheduler({load,queue,onFinalFailure,maxAttempts=3,retryDelayMs=5000}={}){
 const entries=new Map(); // key -> {key,tier,parent,state,attempts,lastFailureAt,reason}
 function enqueue(e,priority,reason){
  e.state='queued';e.reason=reason;
  queue(()=>{e.state='loading';return load(e.key);},priority).then(
   ()=>{e.state='loaded';},
   ()=>fail(e));
 }
 function fail(e){
  e.attempts++;e.lastFailureAt=Date.now();
  if(e.attempts>=maxAttempts){e.state='failed';if(onFinalFailure)onFinalFailure(e.key);}
  else e.state='retry';
 }
 function register(key,{tier='deferred',parent=null}={}){
  if(entries.has(key))return entries.get(key).state;
  const e={key,tier,parent,state:'deferred',attempts:0,lastFailureAt:0,reason:null};
  entries.set(key,e);
  /* Polish23: upfront (Sun/Earth/Moon) used to decode directly,
     outside the queue — three parallel decodes at boot, and
     invisible to heavyLoadDecision's queue-running check, so a
     capsule parse could start on top of a still-decoding upfront
     map. They now queue at upfront priority (admitted even
     behind the entry picker, serialised 1-at-a-time on mobile,
     counted as queue load). Same real maps, same timing class. */
  if(tier==='upfront')enqueue(e,BASE_TEX_PRIORITY.upfront,'upfront');
  else if(tier==='planet')enqueue(e,BASE_TEX_PRIORITY.planet,'planet');
  return e.state;
 }
 function trigger(key,reason='approach'){
  const e=entries.get(key);if(!e||(e.state!=='deferred'&&e.state!=='evicted'))return false;
  enqueue(e,BASE_TEX_PRIORITY.approach,reason);return true;
 }
 /* Memory residency: a loaded base map the current mode cannot see
    (observatory-only bodies while standing at the Earth pad / flying)
    can be evicted — the caller disposes the GPU texture and clears
    the material — and later restored by approach trigger or by the
    same one-at-a-time idle fill in Observation. Same real map,
    refetched (browser cache) and re-uploaded under the upload
    budget; never a substitute, never a permanent low tier. */
 function evict(key){
  const e=entries.get(key);if(!e||e.state!=='loaded'||e.tier==='upfront')return false;
  e.state='evicted';e.reason='evicted';return true;
 }
 /* bands: {key: LOD band} for every body the caller can measure;
    entered: the entry choice has been made; queueWaiting: jobs already
    waiting in the texture queue (idle fill-in never piles up behind
    them, so an approach trigger is never stuck behind a backlog of
    idle loads — at most the one already waiting). */
 function tick({entered=false,bands={},queueWaiting=0,now=Date.now(),idleAllowed}={}){
  const idleOk=idleAllowed===undefined?entered:!!idleAllowed;
  let idleUsed=false;
  for(const e of entries.values()){
   if(e.state==='deferred'||e.state==='evicted'){
    const own=bands[e.key],parentBand=e.parent?bands[e.parent]:undefined;
    if(own>=1||parentBand>=2){enqueue(e,BASE_TEX_PRIORITY.approach,own>=1?'approach':'parent-approach');continue;}
    if(idleOk&&!idleUsed&&queueWaiting===0){enqueue(e,BASE_TEX_PRIORITY.idle,e.state==='evicted'?'restore':'idle');idleUsed=true;}
   }else if(e.state==='retry'&&idleOk&&now-e.lastFailureAt>=retryDelayMs){
    enqueue(e,e.tier==='upfront'?BASE_TEX_PRIORITY.upfront:e.tier==='planet'?BASE_TEX_PRIORITY.planet:BASE_TEX_PRIORITY.idle,'retry');
   }
  }
 }
 function state(key){const e=entries.get(key);return e?e.state:null;}
 function report(){
  const counts={upfront:0,planet:0,deferred:0,loaded:0,queued:0,loading:0,waiting:0,retry:0,failed:0,evicted:0};
  for(const e of entries.values()){counts[e.tier]++;if(e.state==='deferred')counts.waiting++;else counts[e.state]++;}
  return counts;
 }
 return {register,trigger,evict,tick,state,report};
}
/* Priority-aware gate. Picker: nothing decodes. Launch asset gate:
   only essential (0, launch-scene imagery) may decode while assets
   stream. Simulation/flight hold (root.UniverseTextureHold, set by
   the app while at the pad, on a surface, in transit or flying):
   planet-queue (10) and idle fill (20) — observatory-only base maps
   the current mode cannot see — never decode, so they cannot resume
   at the pad or compete with countdown/flight; approach (1) and
   hires (30) for a body actually being approached still stream. */
let _evictCache={at:0,n:0};
function evictionPendingCached(){if(!mobile)return 0;const now=Date.now();if(now-_evictCache.at<250)return _evictCache.n;let n=0;try{n=root.__evictionPending?.()||0;}catch{}_evictCache={at:now,n};return n;}
function promotionAllowed(priority=BASE_TEX_PRIORITY.hires){if(typeof document==='undefined')return true;
 if(priority<0)return true; /* upfront Sun/Earth/Moon: boot maps, admitted behind the picker as before, now queue-counted */
 /* Polish37: while interrupted (hidden/frozen/context-lost) no
  * non-essential decode starts unseen — residency must not grow
  * while the owner is away and land as a resume peak. Essential
  * (gate-awaited) stays exempt so a gate can never trap. Held
  * jobs retry-pump and resume on release. */
 if(priority>BASE_TEX_PRIORITY.essential&&(document.hidden||root.__interruptionGuard?.active?.()))return false;
 /* Polish23 central admission: approach/planet/idle/hires decodes
    never stack on a heavy-window holder or an undrained eviction
    backlog on the constrained profile (see
    UniverseAnticipate.heavyAdmissionDecision; inline fallback
    keeps the rule if the anticipate module failed to load).
    Essential stays exempt — the entry gate awaits it. */
 if(mobile&&priority>BASE_TEX_PRIORITY.essential){
  const holder=(typeof root.__heavyHolder==='function'?root.__heavyHolder():root.__heavyHolderKind)||null;
  const evictionPending=evictionPendingCached();
  const d=root.UniverseAnticipate?.heavyAdmissionDecision
   ?root.UniverseAnticipate.heavyAdmissionDecision({mobile:true,priority,holder,evictionPending})
   :{admit:!(holder&&!(holder==='destination-building'&&priority===BASE_TEX_PRIORITY.approach))&&!(evictionPending>0)};
  if(!d.admit)return false;
 }
 /* Context-restore staged re-upload (item 14): during the
  * restore window only essential/approach decodes run;
  * planet/idle/hires wait instead of stacking decode+upload
  * on Three's wholesale re-upload of the visible scene. */
 if(root.__contextRestoreUntil&&(root.performance?root.performance.now():Date.now())<root.__contextRestoreUntil&&priority>BASE_TEX_PRIORITY.approach)return false; /* polish37 monotonic restore window */const picker=document.getElementById('entryPicker'),gate=document.getElementById('launchAssetGate');if(picker&&!root.UniverseEntry?.chosen)return false;if(root.UniverseTextureHold&&priority>=BASE_TEX_PRIORITY.planet&&priority<BASE_TEX_PRIORITY.hires)return false;if(root.__anticipateAdmission?.holdPlanetIdle&&priority>=BASE_TEX_PRIORITY.planet&&priority<BASE_TEX_PRIORITY.hires)return false; /* anticipation shed: held planet/idle maps never decode under pressure; approach/hires for a body being approached still stream */if(priority<=BASE_TEX_PRIORITY.essential)return true;if(root.UniverseEntry?.chosen==='simulation'&&!gate)return false;return !gate||!['loading','streaming'].includes(gate.dataset.state);}
const textures=createTextureQueue(mobile?1:2,promotionAllowed);
// Zero-timeout WebGL2 fences bound the GPU command queue. No gl.finish,
// busy wait, geometry reduction or blocking wait on the UI thread.
//
// Depth matters: with ONE frame in flight the CPU and GPU take turns
// idling — the next frame's CPU submit (~40 ms on the owner's desktop)
// cannot start until the GPU finishes the previous frame, and the GPU
// then sits idle through that submit, so frame time is CPU+GPU instead
// of max(CPU,GPU). The owner's pad benchmark (7 fps, submit ~40 ms vs
// 119-137 ms frames, ~500 queue skips/15 s) is exactly that signature.
// Two frames in flight pipelines submit against execution while still
// bounding queued work (and input latency) to a fixed small depth.
// Fences on one context signal in submission order, so only the head
// fence needs polling; signalled heads are pruned in ready().
function createGPUFrameGate(maxInFlight=2){
 const limit=Math.max(1,Math.min(4,Math.floor(maxInFlight)||1));
 let gl=null,fences=[],skipped=0;
 function reset(){if(gl)for(const fence of fences)try{gl.deleteSync(fence);}catch{}fences=[];gl=null;}
 return {ready(context){if(!fences.length)return true;if(context!==gl){reset();return true;}
  try{while(fences.length){const status=gl.clientWaitSync(fences[0],0,0);if(status===gl.TIMEOUT_EXPIRED)break;try{gl.deleteSync(fences[0]);}catch{}fences.shift();}}catch{reset();return true;}
  if(fences.length>=limit){skipped++;return false;}return true;},
 submitted(context){if(!context?.fenceSync||!context?.clientWaitSync||context.isContextLost?.())return;if(context!==gl)reset();try{gl=context;const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(fence){fences.push(fence);gl.flush();}}catch{reset();}},
 reset,report:()=>({pending:fences.length>0,skipped})};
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
const PROGRAM_MAP_SLOTS=['map','matcap','alphaMap','lightMap','aoMap','bumpMap','normalMap','displacementMap','roughnessMap','metalnessMap','emissiveMap','envMap','clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','iridescenceMap','iridescenceThicknessMap','sheenColorMap','sheenRoughnessMap','specularMap','specularColorMap','specularIntensityMap','transmissionMap','thicknessMap','gradientMap'];
function shaderProgramKey(o,m){
 let custom='';try{custom=m.customProgramCacheKey?String(m.customProgramCacheKey.call(m)):'';}catch(e){custom='custom-key-error';}
 if(!custom&&m.onBeforeCompile)custom=String(m.onBeforeCompile);
 const maps=PROGRAM_MAP_SLOTS.filter(k=>m[k]).join(',');
 const morph=o.geometry?.morphAttributes?Object.keys(o.geometry.morphAttributes).filter(k=>o.geometry.morphAttributes[k]?.length).sort().join(','):'';
 return [o.isPoints?'points':o.isSprite?'sprite':o.isLine?'line':'mesh',
  o.isInstancedMesh?'instanced':'',o.isBatchedMesh?'batched':'',o.isSkinnedMesh?'skinned':'',
  o.castShadow?'cast':'',o.receiveShadow?'recv':'',
  m.type,m.side,m.shadowSide??'',m.transparent?1:0,m.alphaTest||0,m.alphaHash?1:0,m.blending,m.depthWrite?1:0,m.depthTest?1:0,m.fog?1:0,
  maps,m.normalMapType??'',m.envMap?.mapping??'',m.vertexColors?1:0,m.flatShading?1:0,
  m.clippingPlanes?.length||0,m.clipIntersection?1:0,m.clipShadows?1:0,
  o.geometry?.attributes?Object.keys(o.geometry.attributes).sort().join(','):'',morph,
  m.isShaderMaterial?programKeyHash(String(m.vertexShader||''))+':'+programKeyHash(String(m.fragmentShader||'')):'',
  custom?programKeyHash(custom):'',
  m.defines?Object.keys(m.defines).sort().map(k=>k+'='+m.defines[k]).join(','):''].join('|');}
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
 const morph=o.geometry?.morphAttributes?Object.keys(o.geometry.morphAttributes).filter(k=>o.geometry.morphAttributes[k]?.length).sort().join(','):'';
 return ['depth',o.isPoints?'points':o.isLine?'line':'mesh',
  o.isInstancedMesh?'instanced':'',o.isBatchedMesh?'batched':'',o.isSkinnedMesh?'skinned':'',
  shadowDepthSide(m,shadowType,THREE),m.wireframe?1:0,
  m.map?'map':'',m.alphaMap?'alphaMap':'',m.displacementMap?'displacement':'',
  m.alphaToCoverage?0.5:(m.alphaTest||0),
  m.clippingPlanes?.length||0,m.clipIntersection?1:0,m.clipShadows?1:0,
  o.geometry?.attributes?Object.keys(o.geometry.attributes).sort().join(','):'',morph].join('|');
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
 const walk=o=>{if(!o)return;visit(o);for(const c of o.children||[])walk(c);};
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
     o.geometry?.attributes?Object.keys(o.geometry.attributes).sort().join(','):'',
     o.geometry?.morphAttributes?Object.keys(o.geometry.morphAttributes).filter(k=>o.geometry.morphAttributes[k]?.length).sort().join(','):''].join('|');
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
 for(const r of Array.isArray(roots)?roots:[roots])walk(r);
 return proxies;
}
function createShaderWarmup(renderer,scene,camera,objects,allowed=()=>true,opts){
 const THREE=opts?.THREE||null;
 const unique=new Set(),queue=[],metrics={queued:0,total:0,compiled:0,failed:0,active:false,unsupported:false,parallel:false,complete:false,backSideVariants:0,speculativeSkipped:0,droppedCandidates:0,depthTotal:0,depthCompiled:0};
 if(renderer.isWebGPURenderer||!renderer.compile){metrics.unsupported=true;return {pump(){},enqueue(){return 0;},report:()=>({...metrics})};}
 /* iOS WebKit has no KHR_parallel_shader_compile, so the previous
    warmup was unsupported on exactly the phone that died at liftoff
    (owner, 2026-12-13): plume/smoke programs compiled in the first
    ignition frame on top of pad residency. Fall back to synchronous
    renderer.compile, ONE material per pump while the pad is idle —
    the cost is spread over idle frames instead of the liftoff frame. */
 metrics.parallel=!!(renderer.compileAsync&&renderer.getContext?.()?.getExtension?.('KHR_parallel_shader_compile'));
 /* Dedup by PROGRAM key, not material identity (phone budget
    2026-12-13): 9 identical jet materials wasted 9 of the old 24
    slots, so smoke/deluge/Heavy jets never queued. No 24 cap. */
 /* Program key (deferred-crash item 12): dedupe by the full
  * program-relevant state — side, blending, depth, fog, maps,
  * geometry attributes (jet aParcel vs cone uv) — so shared
  * plume programs compile once and no distinct variant is
  * skipped by an approximate key to compile mid-flight. */
 const programKey=shaderProgramKey;
 function addObjects(list,force){
  let added=0;
  for(const o of list||[]){
   if(!o||o.children?.length||!o.material||Array.isArray(o.material)||!o.geometry)continue;
   /* Shadow-depth proxies (polish10) queue by their exact depth key
    * and compile under a render target in pump() — the shadow pass
    * renders into an RT (linear output, no tone mapping), so a
    * canvas compile would build a different variant and the first
    * shadow render would still compile its own. */
   const depth=!!o.userData?.shadowDepthProxy;
   const k=depth?(o.userData.depthKey||'depth|'+programKey(o,o.material)):programKey(o,o.material);
   if(unique.has(k)&&!force)continue;
   if(!unique.has(k)||force){unique.add(k);queue.push(o);added++;if(depth)metrics.depthTotal++;}
   if(depth){if(queue.length>=512){metrics.droppedCandidates+=list.length-list.indexOf(o)-1;break;}continue;}
   /* Side-flip variant (item 12, narrowed program-residency):
    * ONLY materials that actually flip side at runtime (flame
    * plume universe-flame, fluid volume lunx-launch — marked
    * userData.sideFlip) precompile both sides. Every other
    * ShaderMaterial got a speculative BackSide clone that
    * first-use never needed: on the owner's phone warmup
    * alone was 66->89 programs before launch. Needed-only;
    * an unmarked material that ever flips compiles that one
    * program at first use, attributed by the ledger. */
   const flips=!!(o.userData?.sideFlip||o.material.userData?.sideFlip);
   if(o.material.isShaderMaterial&&o.material.side!==2&&queue.length<512){
    if(!flips)metrics.speculativeSkipped++;
    else{const bk=k+'|back';
    if(!unique.has(bk)||force){unique.add(bk);metrics.backSideVariants++;
     const clone=o.clone();clone.material=o.material.clone();clone.material.side=2;queue.push(clone);added++;}}}
   if(queue.length>=512){metrics.droppedCandidates+=list.length-list.indexOf(o)-1;break;}
  }
  metrics.queued=queue.length;metrics.total+=added;metrics.complete=!queue.length;
  return added;
 }
 addObjects(objects,false);
 return {enqueue(list,opts){return addObjects(list,!!opts?.force);},pump(){
  if(metrics.active||!queue.length||!allowed())return;
  const o=queue.shift();metrics.queued=queue.length;metrics.active=true;
  const done=ok=>{if(ok){metrics.compiled++;if(o.userData?.shadowDepthProxy)metrics.depthCompiled++;}else metrics.failed++;metrics.active=false;metrics.complete=!queue.length;};
  if(o.userData?.shadowDepthProxy){
   /* Sync under a 4x4 RT (see addObjects): compileAsync would capture
    * whatever target state exists when it resolves, not the shadow
    * pass's. Restore the previous target exactly. */
   let rt=null;const oldRT=renderer.getRenderTarget?renderer.getRenderTarget():null;
   try{
    if(THREE?.WebGLRenderTarget&&renderer.setRenderTarget){rt=new THREE.WebGLRenderTarget(4,4);renderer.setRenderTarget(rt);}
    renderer.compile(o,camera,scene);done(true);
   }catch(e){done(false);}
   finally{if(rt){try{renderer.setRenderTarget(oldRT);}catch(e){}rt.dispose();}}
  }
  else if(metrics.parallel)Promise.resolve().then(()=>renderer.compileAsync(o,camera,scene)).then(()=>done(true),()=>done(false));
  else{try{renderer.compile(o,camera,scene);done(true);}catch(e){done(false);}}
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

/* Polish32 shared-texture registry: one GPU texture per image URL,
 * reference-counted by consumer owner. The Earth daymap was resident
 * twice at the pad (observatory globe + continuous-Earth atlas,
 * 10.7 MiB each) and the 2K clouds twice until the shared hires
 * atlas replaced both, because each consumer ran its own
 * TextureLoader load and disposed its copy on promotion — sharing
 * the object without a guard would let one consumer's promotion
 * dispose the texture still bound in the other scene (the polish4
 * shared-atlas hazard, across modules). Consumers acquire(url,
 * owner, load): the first caller's load() runs (through whatever
 * bounded queue that caller already used — polish23 admission
 * sequencing is preserved, later consumers add no fetch, decode or
 * upload), every caller gets the same Texture object. A consumer
 * that swaps away calls release(tex, owner[, disposeFn]) instead of
 * tex.dispose(); the texture disposes (via disposeFn, so budgeted
 * eviction queues still apply) only when the last owner releases.
 * Borrowers of an already-registered texture (surface ground,
 * DEM tile shell, descent patch — the polish4 borrowers) hold(tex,
 * owner) so promotion/eviction of the primary consumer can never
 * free a map still bound elsewhere; hold() on an unregistered
 * texture returns false and the caller keeps its legacy path.
 * Sampling reconciliation is the callers' explicit duty: shared
 * consumers raise anisotropy to the max any consumer wanted (never
 * lower it), colourspace/wrap/flipY must already agree per URL.
 * A failed load clears the entry so a later acquire retries; a
 * waiter on the failed promise may fall back to its own load. */
function sharedTextureKey(url){
 let u=String(url||'');
 u=u.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i,'').replace(/^\.?\//,'');
 return u.split(/[?#]/)[0];
}
function createSharedTextureRegistry(){
 const byUrl=new Map(),byTexture=new Map();
 function acquire(url,owner,load){
  const key=sharedTextureKey(url);
  let e=byUrl.get(key);
  if(!e){
   e={key,texture:null,promise:null,refs:new Set()};
   byUrl.set(key,e);
   e.promise=Promise.resolve().then(load).then(tex=>{
    e.texture=tex;if(tex)byTexture.set(tex,e);return tex;
   },err=>{if(byUrl.get(key)===e)byUrl.delete(key);e.refs.clear();throw err;});
  }
  if(owner)e.refs.add(owner);
  return e.promise;
 }
 function hold(tex,owner){
  const e=tex&&byTexture.get(tex);
  if(!e)return false;
  if(owner)e.refs.add(owner);
  return true;
 }
 /* Register an existing texture under its URL (observatory hires
  * restore: the texture survived eviction as a retained identity;
  * adopting it keeps later acquires from loading a duplicate). */
 function adopt(tex,url,owner){
  if(!tex)return false;
  const key=sharedTextureKey(url||tex.image?.src||'');
  if(!key)return false;
  let e=byTexture.get(tex);
  if(!e){
   e=byUrl.get(key);
   if(e&&e.texture&&e.texture!==tex)return false; /* a different live copy owns the URL */
   if(!e){e={key,texture:tex,promise:Promise.resolve(tex),refs:new Set()};byUrl.set(key,e);}
   e.texture=tex;byTexture.set(tex,e);
  }
  if(owner)e.refs.add(owner);
  return true;
 }
 function release(tex,owner,disposeFn){
  if(!tex)return 'none';
  const e=byTexture.get(tex);
  const dispose=()=>{if(disposeFn)disposeFn(tex);else if(tex.dispose)tex.dispose();};
  if(!e){dispose();return 'unregistered';}
  if(owner)e.refs.delete(owner);
  if(e.refs.size>0)return 'held';
  if(byUrl.get(e.key)===e)byUrl.delete(e.key);
  byTexture.delete(tex);
  dispose();
  return 'disposed';
 }
 return {
  acquire,hold,adopt,release,
  peek:url=>{const e=byUrl.get(sharedTextureKey(url));return e?e.texture:null;},
  registered:tex=>!!(tex&&byTexture.has(tex)),
  refs:tex=>{const e=tex&&byTexture.get(tex);return e?[...e.refs]:[];},
  report:()=>({entries:byUrl.size,textures:[...byUrl.values()].map(e=>({url:e.key,loaded:!!e.texture,refs:[...e.refs]}))})
 };
}
const sharedTextures=createSharedTextureRegistry();
/* Polish32 census byte arithmetic (pure, headless-testable): the
 * recorder census previously excluded shadow maps, render targets
 * and CPU-side images, understating residency. Estimates, labelled
 * as such in the log: shadow RT = RGBA8 colour + depth renderbuffer
 * (8 B/px, three r180 WebGLShadowMap default target; VSM adds the
 * mapPass blur target, another 8 B/px); render target = colour by
 * type (UnsignedByte 4, HalfFloat 8, Float 16 B/px) + 4 B/px depth
 * when depthBuffer, x6 for cube targets; drawing buffer = RGBA8 +
 * packed depth24/stencil8 (8 B/px); CPU image = decoded RGBA8
 * retained behind the texture (upper bound — a browser may drop
 * the decoded copy after upload, which headless cannot see). */
function renderTargetBytes(rt){
 if(!rt||!(rt.width>0)||!(rt.height>0))return 0;
 const type=rt.texture&&rt.texture.type;
 const colour=type===1015?16:type===1016?8:4; /* THREE FloatType=1015, HalfFloatType=1016 */
 const faces=rt.isWebGLCubeRenderTarget?6:1;
 /* Polish33: MSAA targets (three's transmission target: samples 4,
    HalfFloat, mipmapped) also hold multisample colour+depth
    renderbuffers beside the resolved texture — the polish32 formula
    counted only the resolved texture, understating that target ~5x.
    samples/mipmaps absent (shadow maps, PMREM, fakes) = old formula. */
 const samples=rt.samples>0?rt.samples:0;
 const resolved=colour*(rt.texture&&rt.texture.generateMipmaps===true?4/3:1);
 const depth=rt.depthBuffer===false?0:4;
 return rt.width*rt.height*faces*(resolved+(samples?(colour+depth)*samples:depth));
}
/* Polish33 census helpers for targets the census cannot reach as
   objects: three's per-camera transmission target (private, sized
   drawingBuffer x transmissionResolutionScale, samples 4 HalfFloat
   mipmapped in r180) and the default framebuffer's MSAA
   renderbuffers (antialias:true; SAMPLES read live by the census).
   Tile GPUs may keep MSAA in tile memory — estimates, labelled. */
function transmissionTargetBytes(width,height,scale){
 if(!(width>0)||!(height>0))return 0;
 const k=scale>0?scale:1;
 return renderTargetBytes({width:Math.max(1,Math.round(width*k)),height:Math.max(1,Math.round(height*k)),samples:4,texture:{type:1016,generateMipmaps:true}});
}
function drawingBufferBytes(width,height,samples){
 if(!(width>0)||!(height>0))return 0;
 const s=samples>0?samples:0;
 /* Resolved RGBA8 (4) + multisample colour/depth-stencil (8/sample);
    no MSAA = RGBA8 + packed depth/stencil (8), the polish32 figure. */
 return width*height*(s?4+8*s:8);
}
function shadowMapBytes(shadow){
 if(!shadow||!shadow.map)return 0;
 return renderTargetBytes(shadow.map)+(shadow.mapPass?renderTargetBytes(shadow.mapPass):0);
}
function cpuImageBytes(tex){
 if(!tex)return 0;
 if(tex.mipmaps&&tex.mipmaps.length){
  let n=0;for(const m of tex.mipmaps){const d=m&&m.data;if(d)n+=d.byteLength||d.length||0;}
  if(n)return n;
 }
 const img=tex.image||(tex.source&&tex.source.data);
 if(!img||!(img.width>0)||!(img.height>0))return 0;
 if(img.data&&(img.data.byteLength||img.data.length))return img.data.byteLength||img.data.length;
 /* Decoded image/canvas/bitmap retained on CPU. A render-target
  * texture's image is a plain {width,height} with no src/tagName —
  * no CPU copy, correctly zero. */
 if(typeof img.src==='string'||img.tagName==='IMG'||img.tagName==='CANVAS'||img.tagName==='VIDEO')return img.width*img.height*4;
 if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)return img.width*img.height*4;
 return 0;
}
const api={createGovernor,configure,deviceProfile,integratedGPU,mobile,PLANETARY_TEXTURE_TIERS,effectiveTextureLimit,selectTextureTier,hiresTextureFile,effects:()=>exactQA?null:budget.get(),createPoseSmoother,createShadowCadence,createResolutionGovernor,createShaderWarmup,shaderProgramKey,shadowDepthKey,shadowDepthMaterial,shadowDepthProxies,prefetchScore,createGPUFrameGate,controller,boundedStep,volumeResidency,eligible,createTextureQueue,createBaseTextureScheduler,BASE_TEX_PRIORITY,createSharedTextureRegistry,sharedTextures,sharedTextureKey,renderTargetBytes,shadowMapBytes,cpuImageBytes,transmissionTargetBytes,drawingBufferBytes,promotionAllowed,queueTexture:(start,priority=BASE_TEX_PRIORITY.hires)=>textures.request(start,priority),pumpTextures:()=>textures.pump(),terrainFetch,decodePixels,quality:()=>budget.get(),sample(fps,now,auto=true){budget.setPreset(auto?'auto':'cinematic',now);return budget.frame(1000/fps,now,'legacy');},report:()=>({quality:budget.get(),governor:budget.report(),device:{...device},texturePromotions:textures.report(),cache:{...metrics,maxEntries,maxEntryBytes:maxEntry,maxBytes:maxEntries*maxEntry,pendingCacheWrites,maxPendingCacheWrites},mobile})};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseRuntime=api;
})(typeof window==='undefined'?globalThis:window);
