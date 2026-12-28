
(function(root){'use strict';
const MiB=1024*1024;
const presets=Object.freeze([
 Object.freeze({name:'low',fireSteps:12,nozzleSteps:7,smokeSteps:20,fluidInterval:.20,waterStride:3,tileConcurrency:1,physicsSteps:24}),
 Object.freeze({name:'balanced',fireSteps:18,nozzleSteps:10,smokeSteps:36,fluidInterval:.12,waterStride:2,tileConcurrency:2,physicsSteps:48}),
 Object.freeze({name:'high',fireSteps:28,nozzleSteps:14,smokeSteps:56,fluidInterval:.08,waterStride:1,tileConcurrency:4,physicsSteps:120})
]);
function controller(mobile=false){
 let tier=mobile?1:2,slow=0,fast=0,last=0;
 return {sample(fps,now,auto=true){if(!auto){slow=fast=0;tier=2;return presets[tier];}if(!Number.isFinite(fps)||fps<=0||!Number.isFinite(now))return presets[tier];  const dt=last?Math.max(0,Math.min(1,(now-last)/1000)):0;last=now;
 if(fps<26){slow+=dt;fast=0;if((slow>=2||fps<8)&&tier>0){tier--;slow=0;}}
 else if(fps>45){fast+=dt;slow=0;if(fast>=8&&tier<(mobile?1:2)){tier++;fast=0;}}
 else{slow=fast=0;}return presets[tier];},get(){return presets[tier];}};
}




function integratedGPU(renderer){
 const s=String(renderer||'');
 return /Intel.*(UHD|Iris|HD Graphics)|AMD Radeon\(TM\) Graphics|Radeon Vega|Mali|Adreno|PowerVR/i.test(s)&&!/Arc|GeForce|Radeon RX|RTX|GTX/i.test(s);
}








function softwareGPU(renderer){
 return /SwiftShader|llvmpipe|softpipe|Software Rasterizer|Microsoft Basic Render/i.test(String(renderer||''));
}
function deviceProfile(env=root,maxTextureSize=Infinity,rendererString=''){


 if(!env||typeof env!=='object')env={};
 const nav=env.navigator&&typeof env.navigator==='object'?env.navigator:{},screen=env.screen&&typeof env.screen==='object'?env.screen:{};

 const mobile=/iPhone|iPad|iPod|Android/i.test(nav.userAgent||'')||
  nav.platform==='MacIntel'&&nav.maxTouchPoints>1||nav.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=820;
 const dprRaw=Number(env.devicePixelRatio);const dpr=Number.isFinite(dprRaw)&&dprRaw>0?Math.min(8,dprRaw):1;
 const pixels=Math.min(1e12,(Number.isFinite(screen.width)&&screen.width>0?screen.width:0)*(Number.isFinite(screen.height)&&screen.height>0?screen.height:0)*dpr**2);
 const software=softwareGPU(rendererString);
 const weakDesktop=!mobile&&(integratedGPU(rendererString)||software);
 const weak=weakDesktop||maxTextureSize<=4096||nav.deviceMemory<=2||nav.hardwareConcurrency<=4||
  !mobile&&nav.deviceMemory>0&&nav.deviceMemory<=4||
  mobile&&pixels>=4000000&&!nav.gpu&&nav.deviceMemory<=4||mobile&&nav.deviceMemory===undefined;
 return {mobile,weak,weakDesktop,software,constrained:mobile||weakDesktop,renderer:typeof rendererString==='string'&&rendererString?rendererString.slice(0,256):null,pixels,webgpu:!!nav.gpu,maxTextureSize:Number.isFinite(maxTextureSize)&&maxTextureSize>0?maxTextureSize:Infinity,dpr};
}
const device=deviceProfile(),mobile=device.mobile;
const resolution=[1,.85,.75,.65];
















function governorWorld(world){return world==='simulation'||world==='observation'?world:null;}
function governorStorageKey(profile,world){
 const w=governorWorld(world);
 return w?'universe-quality-v1-'+(profile&&profile.mobile?'mobile':'desktop')+'.'+w:null;
}
function createGovernor(profile,storage,world){
 if(!profile||typeof profile!=='object')profile={};
 const best=profile.mobile?1:0,initial=profile.weak?2:best;
 const key=governorStorageKey(profile,world);
 let preset='auto',level=initial,stored=initial;












 try{const value=key?storage?.getItem(key):null;if(value!=null&&/^[0-9]$/.test(value)){stored=Math.max(initial,Number(value));level=Math.max(initial,stored-1);}}catch{}
 let quality,scene=null,settledAt=0,cooldown=0,ema=0,slow=0,urgent=0,fast=0;
 let thermal=false,trend=[],windowStart=0,windowTime=0,windowFrames=0;
 let lastRaf=null,refresh=0,reliableRefresh=0,rafHead=0,rafCount=0,rafShort=0;
 let p95=0,hitches=0,head=0,count=0,lastStats=-Infinity;
 const history=new Float32Array(120),rafWindow=new Float32Array(90);









 const statsScratch=new Float32Array(120),rafScratch=new Float32Array(90);








 function fastTargetFps(){return reliableRefresh>=90?Math.min(reliableRefresh*.92,90):60;}
 function resolve(){
  const step=preset==='auto'?level:preset==='performance'?9:preset==='balanced'?1:0;
  const effects=presets[Math.max(0,2-step)];
  const mobileCap=(profile.mobile||profile.weakDesktop)&&preset!=='cinematic';
  const pixels=Math.max(0,step-4);
  const scale=resolution[Math.min(3,pixels)];
  quality=Object.freeze({...effects,preset,step,scale,
   ...(step>=3?{tileConcurrency:1,physicsSteps:step>=4?12:16,fluidInterval:Math.max(effects.fluidInterval,step>=4?.4:.32),waterStride:Math.max(effects.waterStride,3)}:{}),


   ...(mobileCap?{fireSteps:Math.min(effects.fireSteps,8),nozzleSteps:Math.min(effects.nozzleSteps,5),smokeSteps:Math.min(effects.smokeSteps,12),fluidInterval:Math.max(effects.fluidInterval,.28)}:{}),
   launchCap:mobileCap?scale:2*scale,
   pixelCap:mobileCap?(profile.weakDesktop?Math.min([1.5,1.25,1,.85,.75,.65][Math.min(5,pixels)],(profile.dpr||1)*scale):[1.5,1.25,1,.85,.75,.65][Math.min(5,pixels)]):2*scale,
   smokeStride:mobileCap?effects.waterStride:1,



   gridCap:mobileCap||step>=2?16:48,
   pressureIterations:step>=2?8:step===1?12:16,
   sceneryScale:step>=(profile.weakDesktop?3:6)?.65:1,  shadows:!profile.mobile&&step<(profile.weakDesktop?3:8),








   transmission:!profile.mobile&&(!profile.weakDesktop||preset==='cinematic')&&step<=1,
   transmissionScale:preset==='cinematic'?1:.5,
   shadowSize:(profile.weakDesktop||step>=4)?1024:2048,
   textureLimit:Math.min(profile.maxTextureSize||Infinity,(profile.mobile||profile.weakDesktop)?4096:8192),
   anisotropy:step>=2?4:(profile.mobile||profile.weakDesktop||step===1)?8:16});
  return quality;
 }
 function clear(now){



  if(!Number.isFinite(now))now=0;
  settledAt=now;slow=urgent=fast=windowTime=windowFrames=0;
  windowStart=now;trend=[];ema=0;head=count=hitches=p95=0;
 }
 function change(next,now){
  if(!Number.isFinite(now))now=0;const _down=next>level;level=Math.min(9,Math.max(best,next));cooldown=now+(_down?1000:3000);
  clear(now);resolve();
 }
 function setPreset(name,now=0){


  if(!['auto','performance','balanced','cinematic'].includes(name))return quality;
  if(name!==preset){preset=name;clear(now);resolve();}
  return quality;
 }
 function frame(ms,now,view){
  if(scene!==view){scene=view;clear(now);return quality;}
  if(!(ms>0&&Number.isFinite(ms))||!Number.isFinite(now)||now-settledAt<250)return quality;










  const dt=Math.min(ms,100);
  ema=ema?ema+(dt-ema)*(1-Math.exp(-dt/500)):dt;
  history[head]=dt;head=(head+1)%history.length;count=Math.min(history.length,count+1);
  if(now-lastStats>=500){
   lastStats=now;
   statsScratch.set(history.subarray(0,count));
   const samples=statsScratch.subarray(0,count).sort();
   p95=samples[Math.ceil(count*.95)-1];
   hitches=0;for(let si=0;si<count;si++)if(samples[si]>50)hitches++;
  }
  if(preset!=='auto')return quality;
  if(key&&now-settledAt>=15000&&stored!==level){
   stored=level;try{storage?.setItem(key,String(level));}catch{}
  }


  windowTime+=dt;windowFrames++;
  if(now-windowStart>=30000){
   trend.push(windowTime/windowFrames);if(trend.length>4)trend.shift();
   windowTime=windowFrames=0;windowStart=now;
   if(trend.length===4&&trend.every((v,i)=>!i||v>trend[i-1]*1.025)&&trend[3]>trend[0]*1.15){
    thermal=true;if(level<9)change(level+1,now);return quality;
   }
  }
  if(now<cooldown)return quality;
  const struggling=ema>17.5||count>=30&&(p95>25||hitches>=5);








  slow=!struggling?0:dt>17.5?slow+dt:Math.max(0,slow-dt);
  urgent=ema<=25?0:dt>25?urgent+dt:Math.max(0,urgent-dt);







  fast=ema<=1000/fastTargetFps()*1.01&&p95<22&&hitches===0?fast+dt:0;
  if(level<9&&(slow>=1500||urgent>=500))change(level+(urgent>=500?2:1),now)  ;
  else if(!thermal&&level>best&&fast>=8000)change(level-1,now);
  return quality;
 }
 resolve();
 return {frame,setPreset,get:()=>quality,reset(now){scene=null;lastRaf=null;clear(now);},











  raf(now){
   if(!Number.isFinite(now))return;
   const dt=lastRaf===null?0:now-lastRaf;lastRaf=now;
   if(!(dt>=4&&dt<=35))return;
   if(dt>=5)refresh=Math.max(refresh,Math.round(1000/dt));
   if(reliableRefresh)return;
   if(rafCount===rafWindow.length&&rafWindow[rafHead]<=11.25)rafShort--;
   rafWindow[rafHead]=dt;rafHead=(rafHead+1)%rafWindow.length;
   rafCount=Math.min(rafWindow.length,rafCount+1);
   if(dt<=11.25)rafShort++;
   if(rafCount>=30&&rafShort>=12){
    let shortCount=0;
    for(let ri=0;ri<rafCount;ri++){const v=rafWindow[ri];if(v<=11.25)rafScratch[shortCount++]=v;}
    const short=rafScratch.subarray(0,shortCount).sort();
    const median=(short[(shortCount-1)>>1]+short[shortCount>>1])/2;
    const hz=Math.round(1000/median);
    if(hz>=90)reliableRefresh=hz;
   }
  },
  report:()=>({emaFps:ema?1000/ema:null,p95FrameMs:p95,hitches,refreshHz:reliableRefresh||refresh||null,refreshReliable:!!reliableRefresh,fastTargetFps:fastTargetFps(),thermalHold:thermal,step:quality.step,world:governorWorld(world),storageKey:key})};
}
let storage;try{storage=root.localStorage;}catch{}



const governorBootWorld=governorWorld(root.__UNIVERSE_ENTRY_LOCK);
let budget=createGovernor(device,storage,governorBootWorld);
function configure(renderer,preset){
 const max=renderer?.capabilities?.maxTextureSize  ||renderer?.backend?.device?.limits?.maxTextureDimension2D;
 let rendererString='';try{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');rendererString=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}catch(e){}
 Object.assign(device,deviceProfile(root,max,rendererString));
 budget=createGovernor(device,storage,governorBootWorld);budget.setPreset(preset);return budget;
}






const PLANETARY_TEXTURE_TIERS=Object.freeze(Object.fromEntries(['earth','moon','mars','mercury'].map(id=>[id,Object.freeze([
 Object.freeze({file:id+'.jpg',width:8192,height:4096}),
 Object.freeze({file:id+'-4k.jpg',width:4096,height:2048})])])));







function effectiveTextureLimit(opts={}){if(!opts||typeof opts!=='object')opts={};
 const candidates=[];
 const hardware=Number(opts.maxTextureSize??opts.renderer?.capabilities?.maxTextureSize??opts.renderer?.backend?.device?.limits?.maxTextureDimension2D);
 if(Number.isFinite(hardware)&&hardware>0)candidates.push(hardware);
 let governor=Number(opts.textureLimit??opts.governorLimit);
 if(!Number.isFinite(governor)&&opts.governor!==false){try{governor=Number(budget.get()?.textureLimit);}catch{}}
 if(Number.isFinite(governor)&&governor>0)candidates.push(governor);
 else candidates.push((opts.mobile??opts.phone??device.mobile)?4096:8192);
 return Math.min(...candidates);
}






function selectTextureTier(entry,opts={}){if(!opts||typeof opts!=='object')opts={};
 if(!entry)return null;
 const tiers=(Array.isArray(entry.tiers)&&entry.tiers.length?entry.tiers.slice(0,64):[entry])
  .filter(t=>t&&typeof t.file==='string'&&t.file&&Number.isFinite(Number(t.width))&&Number(t.width)>0)
  .map(t=>({file:t.file.slice(0,256),width:Number(t.width),height:Number.isFinite(Number(t.height))&&Number(t.height)>0?Number(t.height):Math.round(Number(t.width)/2)}))
  .sort((a,b)=>b.width-a.width);
 if(!tiers.length)return null;
 const limit=Number(opts.limit)>0?Number(opts.limit):effectiveTextureLimit(opts);
 const hardware=Number(opts.maxTextureSize??opts.renderer?.capabilities?.maxTextureSize??opts.renderer?.backend?.device?.limits?.maxTextureDimension2D);
 const tier=tiers.find(t=>t.width<=limit)||tiers[tiers.length-1];
 return {...tier,limit,downscale:tier.width>limit,
  exceedsHardware:Number.isFinite(hardware)&&hardware>0&&tier.width>hardware};
}



function hiresTextureFile(id,opts={}){


 const key=String(id||'').toLowerCase().slice(0,64),tiers=  Object.prototype.hasOwnProperty.call(PLANETARY_TEXTURE_TIERS,key)?PLANETARY_TEXTURE_TIERS[key]:null;
 if(!tiers)return key?key+'.jpg':null;
 return selectTextureTier({file:tiers[0].file,width:tiers[0].width,height:tiers[0].height,tiers},opts).file;
}
const exactQA=typeof location!=='undefined'&&new URLSearchParams(location.search).has('launchqa');
const metrics={hits:0,misses:0,networkBytes:0,cacheWrites:0,cacheErrors:0,workerDecoded:0,mainDecoded:0,workerTimeouts:0,mainDecodeTimeouts:0,workerQueueFull:0,workerAbandoned:0,cacheWriteTimeouts:0};
const cacheName='universe-public-terrain-v1',maxEntry=2*MiB,maxEntries=mobile?48:96;
let writeTail=Promise.resolve(),pendingCacheWrites=0;const maxPendingCacheWrites=mobile?2:4,pendingWriteKeys=new Set();





function abortError(){return typeof DOMException!=='undefined'?new DOMException('Aborted','AbortError'):Object.assign(Error('Aborted'),{name:'AbortError'});}



function withDeadline(promise,ms,signal){
 return new Promise((resolve,reject)=>{
  let done=false,timer=null;
  const finish=(fn,value)=>{if(done)return;done=true;if(timer)clearTimeout(timer);signal?.removeEventListener?.('abort',onAbort);fn(value);};
  const onAbort=()=>finish(reject,signal?.reason?.name==='AbortError'?signal.reason:abortError());
  if(Number.isFinite(ms)&&ms>0){timer=setTimeout(()=>{const e=Error('Terrain deadline exceeded');e.code='TERRAIN_DEADLINE';finish(reject,e);},Math.min(ms,3600000));timer?.unref?.();}
  if(signal){if(signal.aborted)onAbort();else signal.addEventListener?.('abort',onAbort,{once:true});}
  Promise.resolve(promise).then(v=>finish(resolve,v),e=>finish(reject,e));
 });
}
function eligible(url){try{const u=new URL(url,root.location?.href||'https://example.invalid/');return (u.protocol==='https:'&&((u.hostname==='s3.amazonaws.com'&&u.pathname.startsWith('/elevation-tiles-prod/terrarium/'))||(u.hostname==='tiles.maps.eox.at'&&u.pathname.includes('/s2cloudless_3857/'))||(u.hostname==='overlord.pgc.umn.edu'&&u.pathname.includes('/MapServer/tile/'))))||(u.origin===root.location?.origin&&/\/assets\/terrain-tiles\//.test(u.pathname));}catch{return false;}}




async function boundedCacheBlob(copy){
 const reader=copy.body?.getReader?.();
 if(!reader){const blob=await copy.blob();return blob.size>maxEntry?null:blob;}
 const chunks=[];let total=0;
 for(;;){const{done,value}=await reader.read();if(done)break;total+=value&&value.byteLength||0;


  if(total>maxEntry||chunks.length>=8192){try{await reader.cancel();}catch(e){}return null;}
  chunks.push(value);}
 return new Blob(chunks,{type:copy.headers?.get?.('content-type')||''});
}
async function terrainFetch(url,init={}){
 if(!init||typeof init!=='object')init={};
 if(!eligible(url)||typeof caches==='undefined')return fetch(url,init);
 const key=new URL(url,root.location.href).href;let cache=null;
 if(init.signal?.aborted)throw abortError();




 const cacheDeadline=Date.now()+5000,left=()=>Math.max(1,cacheDeadline-Date.now());
 try{cache=await withDeadline(caches.open(cacheName),left(),init.signal);
  const hit=await withDeadline(cache.match(key),left(),init.signal);
  if(hit){if(init.signal?.aborted)throw abortError();metrics.hits++;return hit;}
 }catch(e){if(init.signal?.aborted)throw e;metrics.cacheErrors++;cache=null;}
 metrics.misses++;const response=await fetch(url,init);
 if(!response.ok||!cache)return response;

 const length=Number(response.headers.get('content-length'));



 if((Number.isFinite(length)&&length>maxEntry)||pendingCacheWrites>=maxPendingCacheWrites||pendingWriteKeys.has(key))return response;
 let copy;try{copy=response.clone();}catch(e){return response;}
 pendingCacheWrites++;pendingWriteKeys.add(key);
 const write=async()=>{
  const blob=await boundedCacheBlob(copy);if(!blob||!blob.size||blob.size>maxEntry)return;
  metrics.networkBytes+=blob.size;
  const keys=await cache.keys();


  if(!keys.some(k=>(k&&k.url||k)===key)){let evictBudget=keys.length;while(keys.length>=maxEntries&&evictBudget-->0)await cache.delete(keys.shift());}
  await cache.put(key,new Response(blob,{headers:{'Content-Type':response.headers.get('content-type')||blob.type||'application/octet-stream'}}));metrics.cacheWrites++;
 };





 writeTail=writeTail.catch(()=>{}).then(()=>withDeadline(Promise.resolve().then(write),15000).catch(e=>{
  if(e&&e.code==='TERRAIN_DEADLINE')metrics.cacheWriteTimeouts++;metrics.cacheErrors++;
 }).finally(()=>{pendingCacheWrites--;pendingWriteKeys.delete(key);}));
 return response;
}




















const WORKER_PIXEL_BYTES=256*256*4,WORKER_TIMEOUT_MS=10000,WORKER_COOLDOWN_MS=30000;
const maxWorkerInFlight=mobile?2:4,maxWorkerPending=mobile?12:24;
let worker=null,seq=0,workerFailures=0,workerBrokenUntil=0;
const workerQueue=[],workerInFlight=new Map();
function finishWorkerJob(job,error,value){
 if(job.timer)clearTimeout(job.timer);
 job.signal?.removeEventListener?.('abort',job.onAbort);
 if(error)job.reject(error);else job.resolve(value);
}
function failWorker(error){
 if(worker){try{worker.terminate();}catch(e){}worker=null;}
 const jobs=Array.from(workerInFlight.values());workerInFlight.clear();
 if(++workerFailures>=2)workerBrokenUntil=Date.now()+WORKER_COOLDOWN_MS;
 for(const job of jobs)finishWorkerJob(job,error);
 pumpWorker();
}
function ensureWorker(){
 if(worker)return worker;
 const instance=new Worker(root.UniverseBuild.versionedUrl('universe-terrain-worker.js',root.location.href));
 instance.onmessage=e=>{
  if(worker!==instance)return;
  const job=workerInFlight.get(e.data&&e.data.id);if(!job)return;
  workerInFlight.delete(job.id);
  if(e.data.error)finishWorkerJob(job,Error(e.data.error));
  else if(!e.data.pixels||e.data.pixels.byteLength!==WORKER_PIXEL_BYTES)finishWorkerJob(job,Error('Terrain worker bad pixels'));
  else{workerFailures=0;finishWorkerJob(job,job.abandoned?abortError():null,job.abandoned?undefined:new Uint8ClampedArray(e.data.pixels));}
  pumpWorker();
 };
 instance.onerror=()=>{if(worker===instance)failWorker(Error('Terrain worker unavailable'));};
 worker=instance;return instance;
}
function pumpWorker(){
 while(workerQueue.length&&workerInFlight.size<maxWorkerInFlight){
  if(Date.now()<workerBrokenUntil){
   for(const job of workerQueue.splice(0))finishWorkerJob(job,Error('Terrain worker unavailable'));
   break;
  }
  const job=workerQueue[0];let instance;
  try{instance=ensureWorker();}catch(e){workerQueue.shift();finishWorkerJob(job,e);continue;}
  workerQueue.shift();job.id=++seq;workerInFlight.set(job.id,job);
  job.timer=setTimeout(()=>{metrics.workerTimeouts++;failWorker(Error('Terrain worker timeout'));},WORKER_TIMEOUT_MS);
  job.timer?.unref?.();
  try{instance.postMessage({id:job.id,blob:job.blob});}
  catch(e){workerInFlight.delete(job.id);finishWorkerJob(job,e);}
 }
}
function workerPixels(blob,signal){
 if(signal?.aborted)return Promise.reject(abortError());
 if(blob&&Number.isFinite(blob.size)&&blob.size>maxEntry){const e=Error('Terrain tile too large');e.code='TERRAIN_TOO_LARGE';return Promise.reject(e);}
 if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return Promise.reject(Error('Worker decode unavailable'));
 if(workerQueue.length+workerInFlight.size>=maxWorkerPending){
  metrics.workerQueueFull++;const e=Error('Terrain worker queue full');e.code='TERRAIN_QUEUE_FULL';return Promise.reject(e);
 }
 return new Promise((resolve,reject)=>{
  const job={blob,resolve,reject,signal,id:0,timer:null,abandoned:false,onAbort:null};
  job.onAbort=()=>{
   metrics.workerAbandoned++;
   const qi=workerQueue.indexOf(job);
   if(qi>=0){workerQueue.splice(qi,1);finishWorkerJob(job,abortError());}
   else if(workerInFlight.has(job.id)){job.abandoned=true;reject(abortError());}
  };
  workerQueue.push(job);
  signal?.addEventListener?.('abort',job.onAbort,{once:true});
  if(signal?.aborted)job.onAbort();else pumpWorker();
 });
}






let mainDecodeTail=Promise.resolve(),mainDecodePending=0;const maxMainDecodePending=mobile?4:8;
function mainPixels(blob,signal){
 if(signal?.aborted)return Promise.reject(abortError());



 if(blob&&Number.isFinite(blob.size)&&blob.size>maxEntry){
  const e=Error('Terrain tile too large');e.code='TERRAIN_TOO_LARGE';return Promise.reject(e);
 }
 if(mainDecodePending>=maxMainDecodePending){
  const e=Error('Terrain decode queue full');e.code='TERRAIN_QUEUE_FULL';return Promise.reject(e);
 }
 mainDecodePending++;






 const job={abandoned:false};
 const run=async()=>{
  if(job.abandoned||signal?.aborted)throw abortError();
  const bmp=await createImageBitmap(blob);
  try{
   if(job.abandoned||signal?.aborted)throw abortError();
   if(bmp.width>512||bmp.height>512)throw Error('Terrain tile dimensions too large');
   const c=document.createElement('canvas');c.width=c.height=256;
   const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas decode unavailable');
   ctx.drawImage(bmp,0,0,256,256);metrics.mainDecoded++;return ctx.getImageData(0,0,256,256).data;
  }finally{bmp.close?.();}
 };
 const settled=mainDecodeTail.catch(()=>{}).then(run);
 mainDecodeTail=settled.catch(()=>{});
 const release=()=>{mainDecodePending--;};settled.then(release,release);
 return withDeadline(settled,WORKER_TIMEOUT_MS,signal).catch(e=>{
  job.abandoned=true;
  if(e&&e.code==='TERRAIN_DEADLINE')metrics.mainDecodeTimeouts++;
  throw e;
 });
}
async function decodePixels(blob,signal){
 try{const p=await workerPixels(blob,signal);metrics.workerDecoded++;return p;}
 catch(e){
  if(signal?.aborted)throw abortError();
  if(e&&(e.name==='AbortError'||e.code==='TERRAIN_QUEUE_FULL'))throw e;
  return mainPixels(blob,signal);
 }
}













































































































function createTextureQueue(limit,allowed=()=>true,queueOpts){
 const limitNow=()=>{try{const n=Math.floor(typeof limit==='function'?limit():limit);return Number.isFinite(n)&&n>=1?Math.min(64,n):1;}catch{return 1;}};
 const sanitizeTimeout=(v,fallback)=>{try{const n=Number(v);return Number.isFinite(n)&&n>0?Math.max(100,Math.min(120000,n)):fallback;}catch{return fallback;}};
 const sanitizeMaxQueued=v=>{try{const n=Math.floor(Number(v));return Number.isFinite(n)&&n>=1?Math.min(4096,n):64;}catch{return 64;}};
 const sanitizeWaiterCap=(v,fallback,ceiling)=>{try{const n=Math.floor(Number(v));return Number.isFinite(n)&&n>=1?Math.min(ceiling,n):fallback;}catch{return fallback;}};
 let queueTimeoutOpt,queueMaxQueuedOpt,queueMaxWaitersPerJobOpt,queueMaxWaitersOpt,queueMaxEssentialWaitersPerJobOpt,queueMaxEssentialWaitersOpt,queueMaxEssentialQueuedOpt;
 try{queueTimeoutOpt=queueOpts?.timeoutMs;queueMaxQueuedOpt=queueOpts?.maxQueued;queueMaxWaitersPerJobOpt=queueOpts?.maxWaitersPerJob;queueMaxWaitersOpt=queueOpts?.maxWaiters;queueMaxEssentialWaitersPerJobOpt=queueOpts?.maxEssentialWaitersPerJob;queueMaxEssentialWaitersOpt=queueOpts?.maxEssentialWaiters;queueMaxEssentialQueuedOpt=queueOpts?.maxEssentialQueued;}catch{queueTimeoutOpt=undefined;queueMaxQueuedOpt=undefined;queueMaxWaitersPerJobOpt=undefined;queueMaxWaitersOpt=undefined;queueMaxEssentialWaitersPerJobOpt=undefined;queueMaxEssentialWaitersOpt=undefined;queueMaxEssentialQueuedOpt=undefined;}
 const defaultTimeoutMs=sanitizeTimeout(queueTimeoutOpt,45000);
 const maxQueued=sanitizeMaxQueued(queueMaxQueuedOpt);
 const maxWaitersPerJob=sanitizeWaiterCap(queueMaxWaitersPerJobOpt,32,4096);
 const maxWaiters=sanitizeWaiterCap(queueMaxWaitersOpt,512,65536);



 const hardCap=(v,soft,ceiling)=>Math.max(soft,Math.min(ceiling,sanitizeWaiterCap(v,soft*4,ceiling)));
 const maxEssentialWaitersPerJob=hardCap(queueMaxEssentialWaitersPerJobOpt,maxWaitersPerJob,16384);
 const maxEssentialWaiters=hardCap(queueMaxEssentialWaitersOpt,maxWaiters,65536);
 const maxEssentialQueued=hardCap(queueMaxEssentialQueuedOpt,maxQueued,16384);
 let running=0,zombies=0,completed=0,failed=0,cancelled=0,timedOut=0,deduped=0,retryTimer=null,pumping=false,pumpAgain=false;
 let shed=0,shedIncoming=0,shedQueued=0,shedWaiters=0,essentialOverflow=0,lastShed=null;
 let totalWaiters=0,waiterOverflow=0,essentialShed=0;
 const queue=[],byKey=new Map();







 const heldPriorities=new Set();






 const verdicts=new Map(),pumpSnapshot=[];
 let pumpForce=false;
 function admits(p){if(!pumpForce&&heldPriorities.has(p))return false;if(!verdicts.has(p)){try{verdicts.set(p,!!allowed(p));}catch{verdicts.set(p,false);}}return verdicts.get(p);}
 const abortError=()=>{try{return new DOMException('Aborted','AbortError');}catch{const e=Error('Aborted');e.name='AbortError';return e;}};
 const timeoutError=()=>{const e=Error('Texture load timed out');e.name='TimeoutError';return e;};
 const priorityNow=p=>Number.isFinite(p)?Math.max(BASE_TEX_PRIORITY.upfront,Math.min(BASE_TEX_PRIORITY.hires,p)):BASE_TEX_PRIORITY.hires;




 function record(job,ok,value,started){try{const img=value&&(value.image||value.source?.data),w=img?.width||0,h=img?.height||0;root.UniverseFlightRecorder?.event('queue',{priority:job.priority,ok,durationMs:Math.round(performance.now()-started),width:w||null,height:h||null,textureMiBEstimate:w&&h?Math.round(w*h*4*4/3/104857.6)/10:null,running,queued:queue.length});}catch(e){}}
 function insert(job){let i=queue.length;while(i>0&&queue[i-1].priority>job.priority)i--;queue.splice(i,0,job);}
 function detachWaiter(w){if(w.signal&&w.onAbort){try{w.signal.removeEventListener?.('abort',w.onAbort);}catch{}}w.signal=null;w.onAbort=null;}



 function finishJob(job,ok,value,kind){
  if(job.done)return false;job.done=true;
  if(job.key!==null&&byKey.get(job.key)===job)byKey.delete(job.key);
  if(kind==='timeout'){timedOut++;failed++;}
  else if(kind==='cancel'||kind==='shed'){ }
  else if(ok)completed++;else failed++;
  const waiters=[...job.waiters];job.waiters.clear();totalWaiters-=waiters.length;
  for(const w of waiters){detachWaiter(w);if(ok)w.resolve(value);else w.reject(value);}
  return true;
 }
 function releaseSlot(job){if(job.slotHeld){job.slotHeld=false;running--;pump(true);}}
 function abandon(job){
  const i=queue.indexOf(job);if(i>=0)queue.splice(i,1);
  try{job.controller?.abort();}catch{}
  if(!queue.length&&retryTimer){clearTimeout(retryTimer);retryTimer=null;}
 }
 function cancelJob(job){
  if(job.done)return false;
  cancelled+=job.waiters.size;
  finishJob(job,false,abortError(),'cancel');
  abandon(job);
  return true;
 }
 const shedError=(priority,reason)=>{const e=Error('Texture queue shed ('+reason+') at priority '+priority);e.name='QueueShedError';e.code='TEXTURE_QUEUE_SHED';e.reason=reason;e.priority=priority;return e;};
 function recordShed(priority,reason){try{root.UniverseFlightRecorder?.event('queue-shed',{priority,reason,queued:queue.length,running,shed,maxQueued});}catch(e){}}




 function shedIncomingWaiter(priority,reason){
  shed++;shedIncoming++;shedWaiters++;if(priority<=BASE_TEX_PRIORITY.essential)essentialShed++;
  lastShed={priority,reason,queued:queue.length};
  recordShed(priority,reason);
  return Promise.reject(shedError(priority,reason));
 }
 function recordWaiterOverflow(priority,jobWaiters){try{root.UniverseFlightRecorder?.event('queue-waiter-overflow',{priority,jobWaiters,waiters:totalWaiters,maxWaitersPerJob,maxWaiters,maxEssentialWaitersPerJob,maxEssentialWaiters,queued:queue.length,running});}catch(e){}}





 function pickShedVictim(incomingPrio){
  let victim=null;
  for(const j of queue){
   if(j.done||j.state!=='queued'||j.priority<=BASE_TEX_PRIORITY.essential)continue;
   if(incomingPrio>BASE_TEX_PRIORITY.essential&&j.priority<=incomingPrio)continue;
   if(!victim||j.priority>victim.priority)victim=j;
  }
  return victim;
 }
 function shedJob(job,reason,incoming){
  if(job.done||job.state!=='queued')return false;
  const i=queue.indexOf(job);if(i>=0)queue.splice(i,1);
  shed++;if(incoming)shedIncoming++;else shedQueued++;
  shedWaiters+=job.waiters.size;
  lastShed={priority:job.priority,reason,queued:queue.length};
  finishJob(job,false,shedError(job.priority,reason),'shed');
  abandon(job);
  recordShed(job.priority,reason);
  return true;
 }
 function attachWaiter(job,signal){
  return new Promise((resolve,reject)=>{
   const w={resolve,reject,signal:null,onAbort:null};
   job.waiters.add(w);totalWaiters++;
   if(signal){
    w.signal=signal;
    w.onAbort=()=>{
     if(job.done||!job.waiters.has(w))return;
     job.waiters.delete(w);totalWaiters--;detachWaiter(w);cancelled++;
     reject(abortError());
     if(!job.waiters.size){finishJob(job,false,abortError(),'cancel');abandon(job);}
    };
    try{signal.addEventListener?.('abort',w.onAbort,{once:true});
     if(signal.aborted)w.onAbort();}
    catch{w.signal=null;w.onAbort=null;}
   }
  });
 }
 function startJob(job){
  job.state='running';running++;job.slotHeld=true;
  const started=performance.now();
  try{job.controller=typeof AbortController==='function'?new AbortController():null;}catch{job.controller=null;}
  job.timer=setTimeout(()=>{
   job.timer=null;
   finishJob(job,false,timeoutError(),'timeout');
   try{job.controller?.abort();}catch{}




   if(job.state==='running'&&!job.zombie){job.zombie=true;zombies++;}
   releaseSlot(job);
  },job.timeoutMs);
  job.timer?.unref?.();
  Promise.resolve().then(()=>job.start(job.controller?.signal)).then(
   v=>{job.state='settled';if(job.timer){clearTimeout(job.timer);job.timer=null;}
    if(job.zombie){job.zombie=false;zombies=Math.max(0,zombies-1);}
    if(!job.done){record(job,true,v,started);finishJob(job,true,v);}
    else if(job.disposeLate){try{job.disposeLate(v);}catch{}}
    releaseSlot(job);pump(true);},
   e=>{job.state='settled';if(job.timer){clearTimeout(job.timer);job.timer=null;}
    if(job.zombie){job.zombie=false;zombies=Math.max(0,zombies-1);}
    if(!job.done){record(job,false,null,started);finishJob(job,false,e);}releaseSlot(job);pump(true);});
 }
 function pump(force){
  if(pumping){pumpAgain=pumpAgain||!!force;return;}
  pumping=true;pumpForce=!!force;
  try{
   if(!force&&retryTimer&&heldPriorities.size&&queue.length&&queue.every(j=>heldPriorities.has(j.priority)))return;
   verdicts.clear();
   let rescans=0;
   while(running<limitNow()&&zombies<=limitNow()&&queue.length){






    const snapshot=pumpSnapshot;snapshot.length=0;for(const qj of queue)snapshot.push(qj);let candidate=null;
    for(const j of snapshot){
     if(j.done||j.state!=='queued')continue;
     if(admits(j.priority)&&!j.done&&j.state==='queued'){candidate=j;break;}
    }
    if(!candidate){
     if(queue.length!==snapshot.length&&++rescans<=4)continue;
     heldPriorities.clear();for(const j of queue)if(j.priority>0)heldPriorities.add(j.priority);

     if(queue.length&&!retryTimer&&typeof setTimeout==='function'){retryTimer=setTimeout(()=>{retryTimer=null;pump(true);},500);retryTimer?.unref?.();}
     break;
    }
    heldPriorities.delete(candidate.priority);
    queue.splice(queue.indexOf(candidate),1);
    startJob(candidate);
   }
  }finally{pumpSnapshot.length=0;pumping=false;if(pumpAgain){pumpAgain=false;pump(true);}}
 }
 return {
  request(start,priority=BASE_TEX_PRIORITY.hires,opts){
   const o=opts&&typeof opts==='object'?opts:{};
   if(typeof start!=='function')return Promise.reject(TypeError('Texture queue start must be a function'));
   let signal=null,key,timeoutOpt;
   try{signal=o.signal||null;if(signal?.aborted)return Promise.reject(abortError());}catch{signal=null;}
   let disposeLate=null;try{key=o.key;timeoutOpt=o.timeoutMs;disposeLate=typeof o.disposeLate==='function'?o.disposeLate:null;}catch{key=undefined;timeoutOpt=undefined;disposeLate=null;}
   const hasKey=key!==undefined&&key!==null&&key!=='';
   const prio=priorityNow(priority);
   if(hasKey){
    const existing=byKey.get(key);
    if(existing&&!existing.done){






     if(existing.waiters.size>=maxWaitersPerJob||totalWaiters>=maxWaiters){
      if(prio>BASE_TEX_PRIORITY.essential)
       return shedIncomingWaiter(prio,existing.waiters.size>=maxWaitersPerJob?'waiter-cap':'waiter-total-cap');
      if(existing.waiters.size>=maxEssentialWaitersPerJob||totalWaiters>=maxEssentialWaiters)
       return shedIncomingWaiter(prio,existing.waiters.size>=maxEssentialWaitersPerJob?'essential-waiter-cap':'essential-waiter-total-cap');
      waiterOverflow++;recordWaiterOverflow(prio,existing.waiters.size);
     }
     deduped++;
     if(existing.state==='queued'&&prio<existing.priority){
      const i=queue.indexOf(existing);
      if(i>=0){queue.splice(i,1);existing.priority=prio;insert(existing);heldPriorities.delete(prio);}
     }
     const joined=attachWaiter(existing,signal);
     pump();
     return joined;
    }
   }
   const job={start,priority:prio,key:hasKey?key:null,waiters:new Set(),state:'queued',
    done:false,slotHeld:false,timer:null,controller:null,zombie:false,disposeLate,
    timeoutMs:sanitizeTimeout(timeoutOpt,defaultTimeoutMs)};



   let victim=null,overflow=false,waiterOverflowJob=false;
   if(queue.length>=maxQueued){
    victim=pickShedVictim(prio);
    if(!victim){
     if(prio<=BASE_TEX_PRIORITY.essential){



      if(queue.length>=maxEssentialQueued)return shedIncomingWaiter(prio,'essential-queue-cap');
      if(totalWaiters>=maxEssentialWaiters)return shedIncomingWaiter(prio,'essential-waiter-total-cap');
      overflow=true;if(totalWaiters>=maxWaiters)waiterOverflowJob=true;
     }
     else return shedIncomingWaiter(prio,'queue-full');
    }



   }else if(totalWaiters>=maxWaiters){
    if(prio<=BASE_TEX_PRIORITY.essential){
     if(totalWaiters>=maxEssentialWaiters)return shedIncomingWaiter(prio,'essential-waiter-total-cap');
     waiterOverflowJob=true;
    }
    else return shedIncomingWaiter(prio,'waiter-total-cap');
   }
   if(hasKey)byKey.set(key,job);
   insert(job);
   const promise=attachWaiter(job,signal);
   if(!job.done){
    if(victim)shedJob(victim,prio<=BASE_TEX_PRIORITY.essential?'essential-displaced':'priority-displaced',false);
    else if(overflow){essentialOverflow++;try{root.UniverseFlightRecorder?.event('queue-essential-overflow',{priority:prio,queued:queue.length,running,maxQueued});}catch(e){}}
    if(waiterOverflowJob){waiterOverflow++;recordWaiterOverflow(prio,1);}
   }
   pump();
   return promise;
  },
  cancel(key){
   if(key===undefined||key===null||key==='')return false;
   const job=byKey.get(key);
   return job?cancelJob(job):false;
  },
  pump:()=>pump(true),
  report:()=>({running,zombies,queued:queue.length,completed,failed,cancelled,timedOut,deduped,limit:limitNow(),maxQueued,shed,shedIncoming,shedQueued,shedWaiters,essentialOverflow,lastShed:lastShed?{...lastShed}:null,waiters:totalWaiters,maxWaitersPerJob,maxWaiters,waiterOverflow,maxEssentialWaitersPerJob,maxEssentialWaiters,maxEssentialQueued,essentialShed})
 };
}

















const BASE_TEX_PRIORITY=Object.freeze({upfront:-1,essential:0,approach:1,planet:10,idle:20,hires:30});
function createBaseTextureScheduler({load,queue,cancelQueue,onFinalFailure,maxAttempts=3,retryDelayMs=5000}={}){



 maxAttempts=Number.isFinite(maxAttempts)&&maxAttempts>=1?Math.min(32,Math.floor(maxAttempts)):3;
 retryDelayMs=Number.isFinite(retryDelayMs)&&retryDelayMs>=0?Math.min(retryDelayMs,3600000):5000;
 const entries=new Map();
 function enqueue(e,priority,reason){
  e.state='queued';e.reason=reason;






  const gen=(e.gen=(e.gen||0)+1);
  let queued;
  try{queued=queue(()=>{if(e.gen===gen)e.state='loading';return load(e.key);},priority,{key:'base:'+e.key});}
  catch(err){if(e.gen===gen)fail(e);return;}
  Promise.resolve(queued).then(
   ()=>{if(e.gen===gen)e.state='loaded';},




   err=>{if(e.gen!==gen)return;if(err&&(err.name==='AbortError'||err.code==='TEXTURE_QUEUE_SHED')){e.state='evicted';e.reason=err.code==='TEXTURE_QUEUE_SHED'?'shed':'cancelled';return;}fail(e);});
 }
 function cancelQueued(key){
  const e=entries.get(key);if(!e||e.state!=='queued'||e.tier==='upfront')return false;
  e.gen=(e.gen||0)+1;e.state='evicted';e.reason='cancelled';
  try{cancelQueue?.('base:'+key);}catch{}
  return true;
 }
 function fail(e){
  e.attempts++;e.lastFailureAt=Date.now();
  if(e.attempts>=maxAttempts){e.state='failed';if(onFinalFailure)onFinalFailure(e.key);}
  else e.state='retry';
 }
 function register(key,{tier='deferred',parent=null}={}){
  if(!['upfront','planet','deferred'].includes(tier))tier='deferred';
  if(entries.has(key))return entries.get(key).state;
  if(entries.size>=4096)return 'deferred';
  const e={key,tier,parent,state:'deferred',attempts:0,lastFailureAt:0,reason:null};
  entries.set(key,e);







  if(tier==='upfront')enqueue(e,BASE_TEX_PRIORITY.upfront,'upfront');
  else if(tier==='planet')enqueue(e,BASE_TEX_PRIORITY.planet,'planet');
  return e.state;
 }
 function trigger(key,reason='approach',priority){
  const e=entries.get(key);if(!e||(e.state!=='deferred'&&e.state!=='evicted'))return false;




  enqueue(e,Number.isFinite(priority)?priority:BASE_TEX_PRIORITY.approach,reason);return true;
 }







 function evict(key){
  const e=entries.get(key);if(!e||e.state!=='loaded'||e.tier==='upfront')return false;
  e.state='evicted';e.reason='evicted';return true;
 }





 function tick({entered=false,bands={},queueWaiting=0,now=Date.now(),idleAllowed}={}){if(!bands||typeof bands!=='object')bands={};if(!Number.isFinite(now))now=Date.now();
  const idleOk=idleAllowed===undefined?entered:!!idleAllowed;
  let idleUsed=false;
  for(const e of entries.values()){
   if(e.state==='deferred'||e.state==='evicted'){
    const own=Object.prototype.hasOwnProperty.call(bands,e.key)?bands[e.key]:undefined,parentBand=e.parent&&Object.prototype.hasOwnProperty.call(bands,e.parent)?bands[e.parent]:undefined;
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
 return {register,trigger,evict,cancelQueued,tick,state,report};
}








let _evictCacheAt=0,_evictCacheN=0;
function evictionPendingCached(){if(!device.constrained)return 0;const now=Date.now();if(now-_evictCacheAt<250)return _evictCacheN;let n=0;try{n=root.__evictionPending?.()||0;}catch{}_evictCacheAt=now;_evictCacheN=n;return n;}
function promotionAllowed(priority=BASE_TEX_PRIORITY.hires){
 if(!Number.isFinite(priority))return false;
 if(typeof document==='undefined')return true;
 if(priority<0)return true;





 if(priority>BASE_TEX_PRIORITY.essential&&(document.hidden||root.__interruptionGuard?.active?.()))return false;






 if(device.constrained&&priority>BASE_TEX_PRIORITY.essential){
  const holder=(typeof root.__heavyHolder==='function'?root.__heavyHolder():root.__heavyHolderKind)||null;
  const evictionPending=evictionPendingCached();
  const d=root.UniverseAnticipate?.heavyAdmissionDecision
   ?root.UniverseAnticipate.heavyAdmissionDecision({mobile:true,constrained:true,priority,holder,evictionPending})
   :{admit:!(holder&&!(holder==='destination-building'&&priority===BASE_TEX_PRIORITY.approach))&&!(evictionPending>0)};
  if(!d.admit)return false;
 }




 if(root.__contextRestoreUntil&&(root.performance?root.performance.now():Date.now())<root.__contextRestoreUntil&&priority>BASE_TEX_PRIORITY.approach)return false;  const picker=document.getElementById('entryPicker'),gate=document.getElementById('launchAssetGate');if(picker&&!root.UniverseEntry?.chosen)return false;if(root.UniverseTextureHold&&priority>=BASE_TEX_PRIORITY.planet&&priority<BASE_TEX_PRIORITY.hires)return false;if(root.__anticipateAdmission?.holdPlanetIdle&&priority>=BASE_TEX_PRIORITY.planet&&priority<BASE_TEX_PRIORITY.hires)return false;  if(priority<=BASE_TEX_PRIORITY.essential)return true; return !gate||!['loading','streaming'].includes(gate.dataset.state);}
const textures=createTextureQueue(()=>device.constrained?1:2,promotionAllowed);













function createGPUFrameGate(maxInFlight=2,maxPendingMs=5000){
 const limit=Math.max(1,Math.min(4,Math.floor(maxInFlight)||1));









 const pendingCapMs=Math.max(50,Math.min(30000,Number(maxPendingMs)||5000));
 let gl=null,fences=[],submittedAt=[],skipped=0,dropped=0;
 const nowMs=(v)=>Number.isFinite(v)?v:((typeof performance!=='undefined'&&performance.now)?performance.now():Date.now());
 function reset(){if(gl)for(const fence of fences)try{gl.deleteSync(fence);}catch{}fences=[];submittedAt=[];gl=null;}
 return {ready(context,now){if(!fences.length)return true;if(context!==gl){reset();return true;}
  try{while(fences.length){const status=gl.clientWaitSync(fences[0],0,0);if(status===gl.TIMEOUT_EXPIRED)break;try{gl.deleteSync(fences[0]);}catch{}fences.shift();submittedAt.shift();}}catch{reset();return true;}
  if(fences.length&&nowMs(now)-submittedAt[0]>pendingCapMs){dropped+=fences.length;reset();return true;}
  if(fences.length>=limit){skipped++;return false;}return true;},
 submitted(context,now){if(!context?.fenceSync||!context?.clientWaitSync||context.isContextLost?.())return;if(context!==gl)reset();try{gl=context;const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(fence){fences.push(fence);submittedAt.push(nowMs(now));gl.flush();}}catch{reset();}},
 reset,report:()=>({pending:fences.length>0,skipped,dropped})};
}


function createResolutionGovernor(){
 const scales=[.65,.75,.85,1];let tier=3,slow=0,fast=0,last=null;
 return {sample(fps,now,auto=true){
  if(!auto){tier=3;slow=fast=0;last=null;return scales[tier];}
  if(!Number.isFinite(now))return scales[tier];
  const dt=last===null?0:Math.max(0,Math.min(1,(now-last)/1000));last=now;
  if(!Number.isFinite(fps)||fps<=0)return scales[tier];
  if(fps<25){slow+=dt;fast=0;if((slow>=2.5||fps<8)&&tier>0){tier--;slow=0;}}
  else if(fps>48){fast+=dt;slow=0;if(fast>=10&&tier<3){tier++;fast=0;}}
  else{slow=fast=0;}
  return scales[tier];
 },get:()=>scales[tier]};
}


























function sharedTextureKey(url){
 let u=String(url||'');
 u=u.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i,'').replace(/^\.?\//,'');
 return u.split(/[?#]/)[0];
}
function createSharedTextureRegistry(){
 const byUrl=new Map(),byTexture=new Map();









 const MAX_REFS_PER_TEXTURE=1024;
 const refsFull=(e,owner)=>!!owner&&!e.refs.has(owner)&&e.refs.size>=MAX_REFS_PER_TEXTURE;









 const addRef=(e,owner)=>{if(owner)e.refs.set(owner,(e.refs.get(owner)||0)+1);};
 function acquire(url,owner,load,opts){
  const key=sharedTextureKey(url).slice(0,512);




  if(!key)return Promise.reject(TypeError('Shared texture url required'));
  if(typeof load!=='function'&&!byUrl.has(key))return Promise.reject(TypeError('Shared texture load must be a function'));
  let e=byUrl.get(key);const joined243=!!e;
  if(e&&refsFull(e,owner))return Promise.reject(Error('Shared texture owner limit'));
  if(!e&&byUrl.size>=4096)return Promise.reject(Error('Shared texture registry full'));
  if(!e){
   e={key,texture:null,promise:null,refs:new Map()};
   byUrl.set(key,e);
   e.promise=Promise.resolve().then(load).then(tex=>{
    e.texture=tex;if(tex)byTexture.set(tex,e);return tex;
   },err=>{if(byUrl.get(key)===e)byUrl.delete(key);e.refs.clear();throw err;});
  }
  addRef(e,owner);
  if(joined243&&!e.texture&&opts&&typeof opts.onJoin==='function'){try{opts.onJoin();}catch(_){ }}
  return e.promise;
 }
 function hold(tex,owner){
  const e=tex&&byTexture.get(tex);



  if(!e||!owner)return false;
  if(refsFull(e,owner))return false;
  addRef(e,owner);
  return true;
 }



 function adopt(tex,url,owner){
  if(!tex)return false;
  const key=sharedTextureKey(url||tex.image?.src||'').slice(0,512);
  if(!key)return false;
  let e=byTexture.get(tex);
  if(e&&e.key!==key)return false;
  if(!e){
   e=byUrl.get(key);
   if(e&&e.texture&&e.texture!==tex)return false;
   if(e&&!e.texture)return false;
   if(!e&&byUrl.size>=4096)return false;
   if(!e){e={key,texture:tex,promise:Promise.resolve(tex),refs:new Map()};byUrl.set(key,e);}
   e.texture=tex;byTexture.set(tex,e);
  }
  if(refsFull(e,owner))return false;
  addRef(e,owner);
  return true;
 }
 function release(tex,owner,disposeFn){
  if(!tex)return 'none';
  const e=byTexture.get(tex);
  const dispose=()=>{if(disposeFn)disposeFn(tex);else if(tex.dispose)tex.dispose();if((tex.isCompressedTexture&&!tex.mipmaps?.length)||!tex.image)tex.version=0;};
  if(!e){dispose();return 'unregistered';}
  if(owner){const n=e.refs.get(owner)||0;if(n>1)e.refs.set(owner,n-1);else if(n===1)e.refs.delete(owner);}
  if(e.refs.size>0)return 'held';
  if(byUrl.get(e.key)===e)byUrl.delete(e.key);
  byTexture.delete(tex);
  dispose();
  return 'disposed';
 }
 return {
  acquire,hold,adopt,release,
  peek:url=>{const e=byUrl.get(sharedTextureKey(url).slice(0,512));return e?e.texture:null;},
  registered:tex=>!!(tex&&byTexture.has(tex)),
  refs:tex=>{const e=tex&&byTexture.get(tex);return e?[...e.refs.keys()]:[];},
  report:()=>({entries:byUrl.size,maxRefsPerTexture:MAX_REFS_PER_TEXTURE,textures:[...byUrl.values()].map(e=>({url:e.key,loaded:!!e.texture,refs:[...e.refs.keys()],refCounts:Object.fromEntries(e.refs)}))})
 };
}
const sharedTextures=createSharedTextureRegistry();











function renderTargetBytes(rt){
 if(!rt||!Number.isFinite(rt.width)||!(rt.width>0)||!Number.isFinite(rt.height)||!(rt.height>0))return 0;
 const type=rt.texture&&rt.texture.type;
 const colour=type===1015?16:type===1016?8:4;
 const faces=rt.isWebGLCubeRenderTarget?6:1;





 const samples=Number.isFinite(rt.samples)&&rt.samples>0?Math.min(64,rt.samples):0;
 const resolved=colour*(rt.texture&&rt.texture.generateMipmaps===true?4/3:1);
 const depth=rt.depthBuffer===false?0:4;
 return rt.width*rt.height*faces*(resolved+(samples?(colour+depth)*samples:depth));
}






function transmissionTargetBytes(width,height,scale){
 if(!Number.isFinite(width)||!(width>0)||!Number.isFinite(height)||!(height>0))return 0;
 const k=Number.isFinite(scale)&&scale>0?Math.min(8,scale):1;
 return renderTargetBytes({width:Math.max(1,Math.round(width*k)),height:Math.max(1,Math.round(height*k)),samples:4,texture:{type:1016,generateMipmaps:true}});
}
function drawingBufferBytes(width,height,samples){
 if(!Number.isFinite(width)||!(width>0)||!Number.isFinite(height)||!(height>0))return 0;
 const s=Number.isFinite(samples)&&samples>0?Math.min(64,samples):0;


 return width*height*(s?4+8*s:8);
}
function shadowMapBytes(shadow){
 if(!shadow||!shadow.map)return 0;
 return renderTargetBytes(shadow.map)+(shadow.mapPass?renderTargetBytes(shadow.mapPass):0);
}
function cpuImageBytes(tex){
 if(!tex)return 0;
 if(tex.mipmaps&&tex.mipmaps.length){
  let n=0;const mips=tex.mipmaps.length>64?Array.prototype.slice.call(tex.mipmaps,0,64):tex.mipmaps;
  for(const m of mips){const d=m&&m.data;if(d&&Number.isFinite(d.byteLength||d.length))n+=d.byteLength||d.length||0;}
  if(n)return n;
 }
 const img=tex.image||(tex.source&&tex.source.data);
 if(!img||!Number.isFinite(img.width)||!(img.width>0)||!Number.isFinite(img.height)||!(img.height>0))return 0;
 if(img.data&&(img.data.byteLength||img.data.length))return img.data.byteLength||img.data.length;



 if(typeof img.src==='string'||img.tagName==='IMG'||img.tagName==='CANVAS'||img.tagName==='VIDEO')return img.width*img.height*4;
 if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)return img.width*img.height*4;
 return 0;
}













const REFRACTION_MAX_PIXELS193=1920*1080;
function refractionScale(width,height,requested){
 const req=Number.isFinite(requested)&&requested>0?Math.min(8,requested):1;
 if(!Number.isFinite(width)||!(width>0)||!Number.isFinite(height)||!(height>0))return req;
 return Math.min(req,Math.sqrt(REFRACTION_MAX_PIXELS193/(width*height)));
}
function backingExtraBytes(views){
 const byBuffer=new Map();let seen=0;
 for(const v of views||[]){
  if(!v||!v.buffer||!Number.isFinite(v.byteLength))continue;
  if(++seen>262144)break;
  let e=byBuffer.get(v.buffer);
  if(!e){e={buffer:v.buffer.byteLength||0,views:0};byBuffer.set(v.buffer,e);}
  e.views+=v.byteLength;
 }
 let extra=0;for(const e of byBuffer.values())extra+=Math.max(0,e.buffer-e.views);
 return extra;
}
function shaderSourceBytes(strings){
 const seen=new Set();let bytes=0;
 for(const s of strings||[]){
  if(typeof s!=='string'||!s||seen.has(s))continue;
  if(seen.size>=8192)break;
  seen.add(s);bytes+=2*Math.min(s.length,262144);
 }
 return bytes;
}
function cpuRetainedExtraBytes(tex){
 if(!tex||!Array.isArray(tex.images)||!tex.images.length)return 0;
 let n=0;const faces=tex.images.length>64?tex.images.slice(0,64):tex.images;
 for(const img of faces){
  if(!img)continue;
  if(img.data&&(img.data.byteLength||img.data.length)){n+=img.data.byteLength||img.data.length;continue;}
  if(Number.isFinite(img.width)&&img.width>0&&Number.isFinite(img.height)&&img.height>0&&
     (typeof img.src==='string'||img.tagName==='IMG'||img.tagName==='CANVAS'||img.tagName==='VIDEO'))
   n+=img.width*img.height*4;
 }
 return n;
}













const RT_MAX_PIXELS195=Object.freeze({constrained:1920*1080,weakDesktop:2560*1440,desktop:3840*2160});
function rtResidencyFactor195(opts){
 if(!opts||typeof opts!=='object')opts={};
 if(opts.cinematic||opts.qa||opts.close)return 1;
 const wider=Number(opts.widerMiB);
 if(!Number.isFinite(wider)||wider<=0)return 1;
 if(opts.constrained)return wider>850?.75:wider>750?.85:wider>650?.92:1;
 if(opts.weakDesktop)return wider>1100?.85:wider>950?.92:1;
 return wider>1600?.85:wider>1300?.92:1;
}
function rtBudget195(opts){
 if(!opts||typeof opts!=='object')opts={};
 const cssW=Number.isFinite(opts.cssW)&&opts.cssW>0?Math.min(16384,opts.cssW):0;
 const cssH=Number.isFinite(opts.cssH)&&opts.cssH>0?Math.min(16384,opts.cssH):0;
 const requested=Number.isFinite(opts.requestedRatio)&&opts.requestedRatio>0?Math.min(8,opts.requestedRatio):1;
 const samples=Number.isFinite(opts.samples)&&opts.samples>0?Math.min(64,Math.round(opts.samples)):4;
 const exempt=!!(opts.cinematic||opts.qa||opts.close);
 const maxPixels=opts.constrained?RT_MAX_PIXELS195.constrained:opts.weakDesktop?RT_MAX_PIXELS195.weakDesktop:RT_MAX_PIXELS195.desktop;
 const factor=rtResidencyFactor195(opts);
 let ratio=requested*factor;
 if(!exempt&&cssW>0&&cssH>0)ratio=Math.min(ratio,Math.sqrt(maxPixels/(cssW*cssH)));


 ratio=Math.max(Math.min(requested,.65),ratio);
 const width=Math.round(cssW*ratio),height=Math.round(cssH*ratio);
 const drawing=drawingBufferBytes(width,height,samples);
 const shadowSize=shadowSize195(opts.shadowSize,opts);
 const shadow=shadowSize*shadowSize*8;
 const transmission=opts.transmissionAllowed?transmissionTargetBytes(width,height,refractionScale(width,height,(Number.isFinite(opts.transmissionScale)&&opts.transmissionScale>0?opts.transmissionScale:.5)*factor)):0;
 return {ratio,requestedRatio:requested,factor,maxPixels,width,height,samples,exempt,
  drawingBytes:drawing,msaaExtraBytes:Math.max(0,drawing-width*height*8),
  shadowSize,shadowBytes:shadow,transmissionBytes:transmission,
  totalRtBytes:drawing+shadow+transmission};
}




function shadowSize195(authored,opts){
 const size=Number.isFinite(authored)&&authored>0?Math.min(8192,Math.round(authored)):2048;
 if(!opts||typeof opts!=='object')return size;
 if(opts.cinematic||opts.qa||opts.close)return size;
 if(size<=1024)return size;



 if(Number(opts.widerMiB)>500)return 1024;
 return rtResidencyFactor195(opts)<1&&(opts.constrained||opts.weakDesktop)?1024:size;
}




function refractionScale195(width,height,requested,opts){
 if(opts&&opts.allowed===false)return .25;
 const factor=rtResidencyFactor195(opts||{});
 return refractionScale(width,height,(Number.isFinite(requested)&&requested>0?requested:1)*factor);
}


































const renderGuard100=(()=>{
 const MAX_DEPTH=1024,MAX_NODES=250000,REVALIDATE_MS=5000;
 const stats={validations:0,cacheHits:0,nodesChecked:0,rendersGuarded:0,compilesGuarded:0,rendersSkipped:0,compilesSkipped:0,addRejected:0,attachRejected:0,cyclesPruned:0,sharedPruned:0,invalidPruned:0,deepPruned:0,truncatedPruned:0,parentFixed:0,unrepairable:0,invalidRoots:0,mutations:0,callbackValidations:0,callbackRepairs:0,installs:0,prototypesPatched:0};
 let epoch=0,repairing=0,visitId=0,lastEventMs=0;
 const cache=new WeakMap(),instrumented=new WeakSet(),patched=new WeakSet();
 const stamp=typeof Symbol==='function'?Symbol('universeRenderGuard100'):null;
 function record(kind,data){
  const now=Date.now();
  if(lastEventMs&&now-lastEventMs<5000)return;
  lastEventMs=now;
  try{root.UniverseFlightRecorder?.event?.('render-graph-guard-100',Object.assign({kind},data||{}),true);}catch(e){}
 }
 function mutated(){if(repairing>0)return;epoch++;stats.mutations++;}
 class GuardedChildren extends Array{
  static get [Symbol.species](){return Array;}
  push(...a){mutated();return super.push(...a);}
  pop(){mutated();return super.pop();}
  shift(){mutated();return super.shift();}
  unshift(...a){mutated();return super.unshift(...a);}
  splice(...a){mutated();return super.splice(...a);}
  sort(cmp){mutated();return super.sort(cmp);}
  reverse(){mutated();return super.reverse();}
  fill(...a){mutated();return super.fill(...a);}
  copyWithin(...a){mutated();return super.copyWithin(...a);}
 }
 function instrument(arr){
  if(!Array.isArray(arr)||instrumented.has(arr))return arr;
  instrumented.add(arr);

  try{Object.setPrototypeOf(arr,GuardedChildren.prototype);}catch(e){}
  return arr;
 }
 const isNode=o=>!!o&&typeof o==='object'&&o.isObject3D===true;
 const nameOf=o=>(o&&(o.name||o.type))?String(o.name||o.type).slice(0,80):'';
 function validate(rootNode,opts){
  opts=opts||{};
  if(!isNode(rootNode)){stats.invalidRoots++;return{ok:false,nodes:0,pruned:0,cached:false};}
  const now=typeof opts.now==='number'?opts.now:Date.now();
  if(!opts.force){
   const hit=cache.get(rootNode);
   if(hit&&hit.epoch===epoch&&(now-hit.at)<REVALIDATE_MS){stats.cacheHits++;return{ok:true,nodes:hit.nodes,pruned:0,cached:true};}
  }
  const maxDepth=typeof opts.maxDepth==='number'?opts.maxDepth:MAX_DEPTH;
  const maxNodes=typeof opts.maxNodes==='number'?opts.maxNodes:MAX_NODES;
  if(visitId>1000000000)visitId=0;
  const id=++visitId;
  let fallback=null;
  const seen=o=>(stamp&&o[stamp]===id)||!!(fallback&&fallback.has(o));
  const mark=o=>{
   if(stamp){try{o[stamp]=id;}catch(e){}if(o[stamp]===id)return;}
   if(!fallback)fallback=new Set();
   fallback.add(o);
  };
  mark(rootNode);
  const stack=[rootNode],depths=[0],indexes=[0];
  let nodes=1,pruned=0,cycles=0,shared=0,invalid=0,deep=0,truncated=0,fixed=0;
  const fail=()=>{
   stats.unrepairable++;
   record('unrepairable',{root:nameOf(rootNode),nodes,pruned});
   return{ok:false,nodes,pruned,cached:false};
  };
  repairing++;
  try{
   while(stack.length){
    const node=stack[stack.length-1],depth=depths[depths.length-1];
    let kids=node.children;
    if(!Array.isArray(kids)){
     try{node.children=[];}catch(e){return fail();}
     if(!Array.isArray(node.children))return fail();
     invalid++;pruned++;kids=node.children;
    }
    instrument(kids);
    const idx=indexes[indexes.length-1];
    if(idx>=kids.length){stack.pop();depths.pop();indexes.pop();continue;}
    indexes[indexes.length-1]=idx+1;
    const child=kids[idx];
    let reason=null;
    if(!isNode(child))reason='invalid';
    else if(seen(child))reason=stack.indexOf(child)>=0?'cycle':'shared';
    else if(depth+1>maxDepth)reason='deep';
    else if(nodes>=maxNodes)reason='truncated';
    if(reason){
     try{kids.splice(idx,1);}catch(e){return fail();}
     indexes[indexes.length-1]=idx;
     pruned++;
     if(reason==='cycle')cycles++;
     else if(reason==='shared')shared++;
     else if(reason==='invalid')invalid++;
     else if(reason==='deep')deep++;
     else truncated++;
     if(child===node){try{node.parent=null;fixed++;}catch(e){}}
     continue;
    }
    mark(child);nodes++;
    if(child.parent!==node){try{child.parent=node;fixed++;}catch(e){}}
    stack.push(child);depths.push(depth+1);indexes.push(0);
   }
   if(rootNode.parent&&(rootNode.parent===rootNode||seen(rootNode.parent))){
    try{rootNode.parent=null;fixed++;}catch(e){}
   }
  }finally{repairing--;}
  stats.validations++;stats.nodesChecked+=nodes;
  stats.cyclesPruned+=cycles;stats.sharedPruned+=shared;
  stats.invalidPruned+=invalid;stats.deepPruned+=deep;
  stats.truncatedPruned+=truncated;stats.parentFixed+=fixed;
  cache.set(rootNode,{epoch,at:now,nodes});
  if(pruned||fixed)record('repair',{root:nameOf(rootNode),nodes,pruned,cycles,shared,invalid,deep,truncated,parentFixed:fixed});
  return{ok:true,nodes,pruned,cached:false};
 }
 function wouldCycle(parent,object){
  let n=parent,steps=0;
  while(n&&typeof n==='object'){
   if(n===object)return'cycle';
   if(++steps>MAX_DEPTH)return'deep';
   n=n.parent;
  }
  return null;
 }
 function topmost(node){
  const seenSet=new Set();
  let n=node,top=node;
  while(isNode(n)&&!seenSet.has(n)&&seenSet.size<=MAX_DEPTH){
   seenSet.add(n);top=n;n=n.parent;
  }
  return top;
 }


 function wrapCallback(fn,sceneArg){
  if(typeof fn!=='function')return fn;
  if(fn.__renderGuard100)return fn;
  const wrapped=function(...args){
   const before=epoch;
   const result=fn.apply(this,args);
   if(epoch!==before){
    stats.callbackValidations++;
    const scene=sceneArg>=0?args[sceneArg]:null;
    const rootNode=isNode(scene)?scene:(isNode(this)?topmost(this):null);
    if(rootNode){
     const res=validate(rootNode,{force:true});
     if(res.pruned)stats.callbackRepairs+=res.pruned;
    }
   }
   return result;
  };
  try{Object.defineProperty(wrapped,'__renderGuard100',{value:true});}catch(e){}
  return wrapped;
 }
 function installCallback(proto,name,sceneArg){
  if(!proto)return false;
  const original=proto[name];
  if(typeof original!=='function')return false;
  const store=new WeakMap();
  try{
   Object.defineProperty(proto,name,{
    configurable:true,enumerable:false,
    get(){return store.has(this)?store.get(this):original;},
    set(fn){



     let current=wrapCallback(fn,sceneArg);
     try{
      Object.defineProperty(this,name,{
       configurable:true,enumerable:true,
       get(){return current;},
       set(next){current=wrapCallback(next,sceneArg);}
      });
     }catch(e){store.set(this,current);}
    }
   });
  }catch(e){return false;}
  return true;
 }
 function guardRoots(roots){
  for(const r of roots){
   if(r==null)continue;
   if(!validate(r).ok)return false;
  }
  return true;
 }





 function patchMethod(proto,name,makeWrapper){
  let p=proto,desc=null;
  while(p&&!(desc=Object.getOwnPropertyDescriptor(p,name)))p=Object.getPrototypeOf(p);
  if(!desc)return false;
  let orig=null;
  if(typeof desc.value==='function')orig=desc.value;
  else if(typeof desc.get==='function'){
   const get=desc.get;
   orig=function(...args){const fn=get.call(this);return fn.apply(this,args);};
  }else return false;
  try{
   Object.defineProperty(proto,name,{value:makeWrapper(orig),writable:true,configurable:true,enumerable:false});
   return true;
  }catch(e){return false;}
 }
 function install(T){
  if(!T||(typeof T!=='object'&&typeof T!=='function'))return false;
  let did=false;
  const proto=T.Object3D&&T.Object3D.prototype;
  if(proto&&!patched.has(proto)){
   patched.add(proto);
   patchMethod(proto,'add',origAdd=>function(...objects){
    const kept=[];
    for(const object of objects){
     if(isNode(object)){
      const bad=wouldCycle(this,object);
      if(bad){
       stats.addRejected++;
       record('add-rejected',{reason:bad,parent:nameOf(this),child:nameOf(object)});
       continue;
      }
      instrument(object.children);
     }
     kept.push(object);
    }
    instrument(this.children);
    for(const object of kept)origAdd.call(this,object);
    return this;
   });
   patchMethod(proto,'attach',origAttach=>function(object){
    if(isNode(object)){
     const bad=wouldCycle(this,object);
     if(bad){
      stats.attachRejected++;
      record('attach-rejected',{reason:bad,parent:nameOf(this),child:nameOf(object)});
      return this;
     }
     instrument(object.children);
    }
    instrument(this.children);
    return origAttach.apply(this,arguments);
   });



   installCallback(proto,'onBeforeRender',1);
   installCallback(proto,'onAfterRender',1);
   installCallback(proto,'onBeforeShadow',-1);
   installCallback(proto,'onAfterShadow',-1);
   try{Object.defineProperty(proto,'__renderGuard100',{value:true});}catch(e){}
   stats.prototypesPatched++;did=true;
  }



  const batched=T.BatchedMesh&&T.BatchedMesh.prototype;
  if(batched&&!patched.has(batched)){
   patched.add(batched);
   installCallback(batched,'onBeforeRender',1);
   installCallback(batched,'onBeforeShadow',-1);
   stats.prototypesPatched++;did=true;
  }
  const matProto=T.Material&&T.Material.prototype;
  if(matProto&&!patched.has(matProto)){
   patched.add(matProto);


   installCallback(matProto,'onBeforeRender',1);
   stats.prototypesPatched++;did=true;
  }
  for(const cls of[T.WebGLRenderer,T.WebGPURenderer]){
   const rproto=cls&&cls.prototype;
   if(!rproto||patched.has(rproto))continue;
   patched.add(rproto);
   const didRender=patchMethod(rproto,'render',origRender=>function(scene,camera){
    stats.rendersGuarded++;
    if(!isNode(scene)||!isNode(camera)||!guardRoots([scene,camera])){
     stats.rendersSkipped++;
     record('render-skipped',{root:nameOf(scene)});
     return undefined;
    }
    return origRender.apply(this,arguments);
   });
   const didCompile=patchMethod(rproto,'compile',origCompile=>function(scene,camera,targetScene){
    stats.compilesGuarded++;
    if(!isNode(scene)||!isNode(camera)||!guardRoots([scene,targetScene,camera])){
     stats.compilesSkipped++;
     record('compile-skipped',{root:nameOf(scene)});
     return new Set();
    }
    return origCompile.apply(this,arguments);
   });
   patchMethod(rproto,'compileAsync',origCompileAsync=>function(scene,camera,targetScene){
    stats.compilesGuarded++;
    if(!isNode(scene)||!isNode(camera)||!guardRoots([scene,targetScene,camera])){
     stats.compilesSkipped++;
     record('compile-skipped',{root:nameOf(scene)});
     return Promise.resolve(scene);
    }
    return origCompileAsync.apply(this,arguments);
   });
   if(!didRender&&!didCompile)continue;
   try{Object.defineProperty(rproto,'__renderGuard100',{value:true});}catch(e){}
   stats.prototypesPatched++;did=true;
  }
  if(did)stats.installs++;
  return did;
 }
 const guard={stats,validate,install,instrument,wrapCallback,
  get epoch(){return epoch;},maxDepth:MAX_DEPTH,maxNodes:MAX_NODES};
 try{root.UniverseRenderGuard100=guard;}catch(e){}



 try{install(root.THREE);}catch(e){}
 return guard;
})();
const api={createGovernor,governorStorageKey,configure,deviceProfile,integratedGPU,softwareGPU,mobile,renderGuard100,get constrained(){return !!device.constrained;},get weakDesktop(){return !!device.weakDesktop;},PLANETARY_TEXTURE_TIERS,effectiveTextureLimit,selectTextureTier,hiresTextureFile,effects:()=>exactQA?null:budget.get(),createResolutionGovernor,createGPUFrameGate,controller,eligible,createTextureQueue,createBaseTextureScheduler,BASE_TEX_PRIORITY,createSharedTextureRegistry,sharedTextures,sharedTextureKey,renderTargetBytes,shadowMapBytes,cpuImageBytes,transmissionTargetBytes,drawingBufferBytes,refractionScale,backingExtraBytes,shaderSourceBytes,cpuRetainedExtraBytes,REFRACTION_MAX_PIXELS193,RT_MAX_PIXELS195,rtResidencyFactor195,rtBudget195,shadowSize195,refractionScale195,promotionAllowed,queueTexture:(start,priority=BASE_TEX_PRIORITY.hires,opts)=>textures.request(start,priority,opts),cancelTexture:key=>textures.cancel(key),pumpTextures:()=>textures.pump(),terrainFetch,decodePixels,quality:()=>budget.get(),sample(fps,now,auto=true){budget.setPreset(auto?'auto':'cinematic',now);return budget.frame(1000/fps,now,'legacy');},report:()=>({quality:budget.get(),governor:budget.report(),device:{...device},texturePromotions:textures.report(),cache:{...metrics,maxEntries,maxEntryBytes:maxEntry,maxBytes:maxEntries*maxEntry,pendingCacheWrites,maxPendingCacheWrites,pendingWriteKeys:pendingWriteKeys.size},terrainWorker:{queued:workerQueue.length,inFlight:workerInFlight.size,pending:workerQueue.length+workerInFlight.size,maxPending:maxWorkerPending,maxInFlight:maxWorkerInFlight,mainDecodePending,maxMainDecodePending,mainDecodeTimeouts:metrics.mainDecodeTimeouts,brokenUntil:workerBrokenUntil||null},mobile}),

_registerFlight(factory){Object.assign(api,factory());return api;}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseRuntime=api;

if(typeof require==='function'&&typeof module!=='undefined'&&module.exports!==undefined){try{require('./universe-runtime-flight.js');}catch(e){if(!e||e.code!=='MODULE_NOT_FOUND')throw e;}}
})(typeof window==='undefined'?globalThis:window);
