/* Universe runtime budget. */
(function(root){'use strict';
const MiB=1024*1024;
const presets=Object.freeze([
 Object.freeze({name:'low',fireSteps:12,nozzleSteps:7,smokeSteps:20,fluidInterval:.20,waterStride:3,tileConcurrency:1,physicsSteps:24}),
 Object.freeze({name:'balanced',fireSteps:18,nozzleSteps:10,smokeSteps:36,fluidInterval:.12,waterStride:2,tileConcurrency:2,physicsSteps:48}),
 Object.freeze({name:'high',fireSteps:28,nozzleSteps:14,smokeSteps:56,fluidInterval:.08,waterStride:1,tileConcurrency:4,physicsSteps:120})
]);
function controller(mobile=false){
 let tier=mobile?1:2,slow=0,fast=0,last=0;
 return {sample(fps,now,auto=true){if(!auto){slow=fast=0;tier=2;return presets[tier];}if(!Number.isFinite(fps)||fps<=0||!Number.isFinite(now))return presets[tier]; /* deep-local-93: NaN now banked NaN slow/fast, tier never moved again */const dt=last?Math.max(0,Math.min(1,(now-last)/1000)):0;last=now;
 if(fps<26){slow+=dt;fast=0;if((slow>=2||fps<8)&&tier>0){tier--;slow=0;}}
 else if(fps>45){fast+=dt;slow=0;if(fast>=8&&tier<(mobile?1:2)){tier++;fast=0;}}
 else{slow=fast=0;}return presets[tier];},get(){return presets[tier];}};
}
/* deep-local-83: volumeResidency/prefetchScore/boundedStep/
 * createShadowCadence moved to universe-runtime-flight.js
 * (Simulation-only callers; Observation never reads them). */
/* Integrated-GPU desktop = weak desktop (owner UHD log); discrete/Apple unbudgeted. */
function integratedGPU(renderer){
 const s=String(renderer||'');
 return /Intel.*(UHD|Iris|HD Graphics)|AMD Radeon\(TM\) Graphics|Radeon Vega|Mali|Adreno|PowerVR/i.test(s)&&!/Arc|GeForce|Radeon RX|RTX|GTX/i.test(s);
}
/* pad233: a software rasteriser (SwiftShader/llvmpipe/Basic Render) is
 * the weakest renderer there is, yet it classified as unbudgeted
 * desktop: full staged-reveal exemption, vehicle batching, transmission
 * resubmit, 1207 draws / 5.3M tri / ~250 programs at the pad and a
 * first frame so slow the presented canvas stayed black (route232).
 * Software = weak desktop, so every existing constrained budget
 * (scene-LOD reveal, vehicle LOD, transmission off, pixel cap) applies.
 * Same detail, same final state — arrival is sequenced. */
function softwareGPU(renderer){
 return /SwiftShader|llvmpipe|softpipe|Software Rasterizer|Microsoft Basic Render/i.test(String(renderer||''));
}
function deviceProfile(env=root,maxTextureSize=Infinity,rendererString=''){
 /* deep-local-98: env null threw; huge screen/dpr priced pixels
  * Infinity and dpr Infinity into governor pixel caps. */
 if(!env||typeof env!=='object')env={};
 const nav=env.navigator&&typeof env.navigator==='object'?env.navigator:{},screen=env.screen&&typeof env.screen==='object'?env.screen:{};
 // Batch 9a: mobile needs form-factor evidence; low memory alone = weak desktop.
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
// The old controller / resolution factories remain for standalone callers.
// Only this ladder owns the running application's quality.
/* deep-local-90: governor quality persistence is per-world, like the
 * recorder/settings keys (deep-local-89): a degraded level earned in
 * one world must not start the other world degraded. The legacy
 * shared key 'universe-quality-v1-mobile|desktop' held a bare digit
 * with no world or timestamp, and both worlds' governors wrote it,
 * so it cannot be attributed safely to either world. Decision:
 * neither world adopts it (it is never read or written again; the
 * record is left in place). Each world starts at its device initial
 * and re-learns its own level — sustained slow frames shed within
 * 1.5 s (urgent slideshow 0.5 s) and the settled level persists to
 * the world's own key after 15 s — so the cost is one brief
 * re-learn on first entry to each world, never a quality cut and
 * never cross-world poisoning. No valid world lock = in-memory
 * governor: nothing read, nothing persisted (fail closed). */
function governorWorld(world){return world==='simulation'||world==='observation'?world:null;}
function governorStorageKey(profile,world){
 const w=governorWorld(world);
 return w?'universe-quality-v1-'+(profile&&profile.mobile?'mobile':'desktop')+'.'+w:null; /* deep-local-98: null profile threw */
}
function createGovernor(profile,storage,world){
 if(!profile||typeof profile!=='object')profile={}; /* deep-local-98 */
 const best=profile.mobile?1:0,initial=profile.weak?2:best;
 const key=governorStorageKey(profile,world);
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
 try{const value=key?storage?.getItem(key):null;if(value!=null&&/^[0-9]$/.test(value)){stored=Math.max(initial,Number(value));level=Math.max(initial,stored-1);}}catch{}
 let quality,scene=null,settledAt=0,cooldown=0,ema=0,slow=0,urgent=0,fast=0;
 let thermal=false,trend=[],windowStart=0,windowTime=0,windowFrames=0;
 let lastRaf=null,refresh=0,reliableRefresh=0,rafHead=0,rafCount=0,rafShort=0;
 let p95=0,hitches=0,head=0,count=0,lastStats=-Infinity;
 const history=new Float32Array(120),rafWindow=new Float32Array(90);
 /* deep-local-101 perf: pooled sort scratch for the 500 ms frame
  * stats and the raf refresh check. history.slice() allocated a
  * typed array twice a second, and raf() spread+filtered+sorted
  * up to 90 intervals EVERY frame on a borderline panel (short
  * median implying 89 Hz never latches reliableRefresh, so the
  * check re-ran per rAF for the session: ~3.6 us/frame measured
  * headless). Values are already float32 in both rings, so
  * copying into a float32 scratch and sorting the subarray is
  * bit-identical (same multiset, same median/p95/hitch count). */
 const statsScratch=new Float32Array(120),rafScratch=new Float32Array(90);
 // Batch 9a: step-up ("fast") target. 58fps as before, unless a >=90Hz
 // display is reliably detected (see raf()), in which case quality
 // only steps up with proven headroom toward that refresh, capped at
 // 90fps so a 120/144Hz panel never demands near-refresh frame times
 // before recovering a step. Step-down thresholds are untouched, so
 // the 30fps floor protection (struggling EMA>20ms etc.) is identical
 // on every display, and without a reliable >=90Hz latch the target is
 // exactly the old 58fps rule.
 function fastTargetFps(){return reliableRefresh>=90?Math.min(reliableRefresh*.92,90):60;} /* batch222 60Hz recovery */ /* batch51 owner 60fps mandate (was 58) */
 function resolve(){
  const step=preset==='auto'?level:preset==='performance'?9:preset==='balanced'?1:0;
  const effects=presets[Math.max(0,2-step)];
  const mobileCap=(profile.mobile||profile.weakDesktop)&&preset!=='cinematic';
  const pixels=Math.max(0,step-4); /* deep-local-144 CPU tiers before resolution cuts */
  const scale=resolution[Math.min(3,pixels)]; // corrective: 0.65 floor restored (0.5 read cartoon, owner verdict)
  quality=Object.freeze({...effects,preset,step,scale,
   ...(step>=3?{tileConcurrency:1,physicsSteps:step>=4?12:16,fluidInterval:Math.max(effects.fluidInterval,step>=4?.4:.32),waterStride:Math.max(effects.waterStride,3)}:{}), /* deep-local-144 */
   // Phone budget (owner ignition death 2026-12-13): raymarch cost caps
   // on mobile-capped presets. Straight plumes preserved; fewer steps.
   ...(mobileCap?{fireSteps:Math.min(effects.fireSteps,8),nozzleSteps:Math.min(effects.nozzleSteps,5),smokeSteps:Math.min(effects.smokeSteps,12),fluidInterval:Math.max(effects.fluidInterval,.28)}:{}),
   launchCap:mobileCap?scale:2*scale,
   pixelCap:mobileCap?(profile.weakDesktop?Math.min([1.5,1.25,1,.85,.75,.65][Math.min(5,pixels)],(profile.dpr||1)*scale):[1.5,1.25,1,.85,.75,.65][Math.min(5,pixels)]):2*scale, /* weak DPR-1 desktop: every step cuts pixels */
   smokeStride:mobileCap?effects.waterStride:1,
   // Mobile caps the fluid grid at 16 in every preset except cinematic
   // (mobileCap is false there, so cinematic keeps the full 48); desktop
   // drops to 16 only once the ladder reaches step 2.
   gridCap:mobileCap||step>=2?16:48,
   pressureIterations:step>=2?8:step===1?12:16,
   sceneryScale:step>=(profile.weakDesktop?3:6)?.65:1, /* batch229 */shadows:!profile.mobile&&step<(profile.weakDesktop?3:8), /* batch226 */ /* weak desktop: shadow pass is its biggest pad GPU cost */
   // Batch 11: one transmissive material (the V25 dielectric water)
   // makes three.js resubmit the ENTIRE opaque list into its
   // transmission target every frame. Transmission therefore stays
   // authored only at the top of the ladder (desktop auto step<=1,
   // balanced, cinematic); degraded auto, performance and every
   // mobile-capped preset gate it off at the material, which removes
   // the pass outright. When it is on outside explicit cinematic the
   // transmission target renders at half resolution per axis
   transmission:!profile.mobile&&(!profile.weakDesktop||preset==='cinematic')&&step<=1, /* batch51 weak desktop: full opaque resubmit off in auto */
   transmissionScale:preset==='cinematic'?1:.5,
   shadowSize:(profile.weakDesktop||step>=4)?1024:2048,
   textureLimit:Math.min(profile.maxTextureSize||Infinity,(profile.mobile||profile.weakDesktop)?4096:8192),
   anisotropy:step>=2?4:(profile.mobile||profile.weakDesktop||step===1)?8:16}); /* batch224 */
  return quality;
 }
 function clear(now){
  /* deep-local-93: frame(ms,NaN,newView)/setPreset(name,NaN)
   * settled the governor at NaN — persistence/cooldown clocks
   * compared false forever. Unknown time settles at 0. */
  if(!Number.isFinite(now))now=0;
  settledAt=now;slow=urgent=fast=windowTime=windowFrames=0;
  windowStart=now;trend=[];ema=0;head=count=hitches=p95=0;
 }
 function change(next,now){
  if(!Number.isFinite(now))now=0;const _down=next>level;level=Math.min(9,Math.max(best,next));cooldown=now+(_down?1000:3000); /* batch78 step-down fast, step-up cautious */
  clear(now);resolve();
 }
 function setPreset(name,now=0){
  /* deep-local-85 audit: an unknown preset resolved as step 0 with
   * mobile caps still on (cinematic quality, capped) — ignore it. */
  if(!['auto','performance','balanced','cinematic'].includes(name))return quality;
  if(name!==preset){preset=name;clear(now);resolve();}
  return quality;
 }
 function frame(ms,now,view){
  if(scene!==view){scene=view;clear(now);return quality;}
  if(!(ms>0&&Number.isFinite(ms))||!Number.isFinite(now)||now-settledAt<250)return quality; /* batch200; deep-local-85: NaN now poisoned cooldown/window clocks */
  /* Perf audit: one load/compile hitch is not sustained fps. The old
   * raw sample let a single 2 s frame poison the EMA (~1.26 s) and
   * bank 500 ms of urgent time at once: two quality steps down from
   * ONE hitch, recovered only 8 s/step later — a quality cut caused
   * by the heavy load the sequencing exists to spread. Cap the
   * sample (and the slow/urgent/fast/thermal credit it banks) at
   * the same 100 ms frameCredit grants every other clock. Sustained
   * slow frames are unaffected at <=100 ms, and a sustained 250 ms
   * slideshow still banks 100 ms/frame and steps down within
   * 5 frames; only the single-outlier verdict changes. */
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
  const struggling=ema>17.5||count>=30&&(p95>25||hitches>=5); /* batch51: 50-58fps band was stable equilibrium, 60 unreachable */
  /* deep-local-85 audit: bank slow/urgent credit only on frames that
   * are themselves slow. EMA/p95/hitch-ring lag kept banking on
   * already-recovered 16 ms frames, so one 300 ms burst (5x60 ms)
   * cost an urgent TWO steps after it had ended, and one 100 ms
   * hitch/sec spiralled to step 9 at a 16 ms median. Fast frames
   * now decay the bank instead; sustained slow frames (dt>17.5 /
   * dt>25) bank exactly as before, so the 60 fps mandate and the
   * urgent slideshow shed are unchanged. */
  slow=!struggling?0:dt>17.5?slow+dt:Math.max(0,slow-dt);
  urgent=ema<=25?0:dt>25?urgent+dt:Math.max(0,urgent-dt); /* batch200 */
  /* deep-local-88: 1% vsync tolerance on recovery only. A locked
   * 60 Hz panel delivers 16.667 ms frames, which the strict
   * ema<1000/60 gate could never bank — quality stepped down under
   * load and then never recovered at a perfect vsync. 17.6 ms
   * frames still bank nothing (and still step down: the struggling
   * EMA>17.5 threshold above is untouched), and the 17 ms neutral
   * band still holds. */
  fast=ema<=1000/fastTargetFps()*1.01&&p95<22&&hitches===0?fast+dt:0;
  if(level<9&&(slow>=1500||urgent>=500))change(level+(urgent>=500?2:1),now) /* batch78 urgent two steps every device */; /* urgent constrained: two steps, not 21s of slideshow */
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
   if(!Number.isFinite(now))return; /* deep-local-85: NaN poisoned lastRaf */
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
/* deep-local-90: the entry lock is set inline by simulation.html /
 * observation.html before this deferred script runs; anything else
 * (picker, tools shell, unknown lock) gets an in-memory governor. */
const governorBootWorld=governorWorld(root.__UNIVERSE_ENTRY_LOCK);
let budget=createGovernor(device,storage,governorBootWorld);
function configure(renderer,preset){
 const max=renderer?.capabilities?.maxTextureSize /* deep-local-93: null renderer threw */||renderer?.backend?.device?.limits?.maxTextureDimension2D;
 let rendererString='';try{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');rendererString=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}catch(e){}
 Object.assign(device,deviceProfile(root,max,rendererString));
 budget=createGovernor(device,storage,governorBootWorld);budget.setPreset(preset);return budget;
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
// textureLimit). The governor encodes mobile/weak-desktop 4096 /
// desktop+cinematic 8192 (no step-based texture cut: deep-local-85
// audit corrected this comment, which claimed a step>=9 2048 cap
// resolve() never applied) and the hardware cap seen
// by configure(); only when no governor limit is available does the
// phone?4096:8192 fallback apply (opts.governor===false forces it).
function effectiveTextureLimit(opts={}){if(!opts||typeof opts!=='object')opts={}; /* deep-local-93 */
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
function selectTextureTier(entry,opts={}){if(!opts||typeof opts!=='object')opts={}; /* deep-local-93 */
 if(!entry)return null;
 const tiers=(Array.isArray(entry.tiers)&&entry.tiers.length?entry.tiers.slice(0,64):[entry]) /* deep-local-98: huge tier list filter/map/sort per call */
  .filter(t=>t&&typeof t.file==='string'&&t.file&&Number.isFinite(Number(t.width))&&Number(t.width)>0) /* deep-local-93: Infinity-width tier poisoned limit math */
  .map(t=>({file:t.file.slice(0,256),width:Number(t.width),height:Number.isFinite(Number(t.height))&&Number(t.height)>0?Number(t.height):Math.round(Number(t.width)/2)}))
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
 /* deep-local-93: 'constructor'/'__proto__' read inherited
  * members as tier lists and threw on tiers[0].file. */
 const key=String(id||'').toLowerCase().slice(0,64),tiers= /* deep-local-98: unbounded id built an unbounded filename */Object.prototype.hasOwnProperty.call(PLANETARY_TEXTURE_TIERS,key)?PLANETARY_TEXTURE_TIERS[key]:null;
 if(!tiers)return key?key+'.jpg':null;
 return selectTextureTier({file:tiers[0].file,width:tiers[0].width,height:tiers[0].height,tiers},opts).file;
}
const exactQA=typeof location!=='undefined'&&new URLSearchParams(location.search).has('launchqa');
const metrics={hits:0,misses:0,networkBytes:0,cacheWrites:0,cacheErrors:0,workerDecoded:0,mainDecoded:0,workerTimeouts:0,mainDecodeTimeouts:0,workerQueueFull:0,workerAbandoned:0,cacheWriteTimeouts:0};
const cacheName='universe-public-terrain-v1',maxEntry=2*MiB,maxEntries=mobile?48:96;
let writeTail=Promise.resolve(),pendingCacheWrites=0;const maxPendingCacheWrites=mobile?2:4,pendingWriteKeys=new Set();
/* deep-local-86 terrain bounds: every terrain queue below is FIFO with
 * a hard pending cap, a deadline, and stale-abort removal. Nothing
 * here substitutes terrain or cuts quality: a shed/aborted/timed-out
 * job fails honestly and the caller re-requests the same real tile
 * (parent tile / surveyed mesh stays visible meanwhile). */
function abortError(){return typeof DOMException!=='undefined'?new DOMException('Aborted','AbortError'):Object.assign(Error('Aborted'),{name:'AbortError'});}
/* Race a promise against a deadline and/or an AbortSignal. Late
 * settlement of the underlying work is swallowed (never an unhandled
 * rejection); ms<=0 means abort-only. */
function withDeadline(promise,ms,signal){
 return new Promise((resolve,reject)=>{
  let done=false,timer=null;
  const finish=(fn,value)=>{if(done)return;done=true;if(timer)clearTimeout(timer);signal?.removeEventListener?.('abort',onAbort);fn(value);};
  const onAbort=()=>finish(reject,signal?.reason?.name==='AbortError'?signal.reason:abortError());
  if(Number.isFinite(ms)&&ms>0){timer=setTimeout(()=>{const e=Error('Terrain deadline exceeded');e.code='TERRAIN_DEADLINE';finish(reject,e);},Math.min(ms,3600000));timer?.unref?.();} /* deep-local-98: ms Infinity/>2^31 overflowed setTimeout to ~1 ms — deadline fired immediately */
  if(signal){if(signal.aborted)onAbort();else signal.addEventListener?.('abort',onAbort,{once:true});}
  Promise.resolve(promise).then(v=>finish(resolve,v),e=>finish(reject,e));
 });
}
function eligible(url){try{const u=new URL(url,root.location?.href||'https://example.invalid/');return (u.protocol==='https:'&&((u.hostname==='s3.amazonaws.com'&&u.pathname.startsWith('/elevation-tiles-prod/terrarium/'))||(u.hostname==='tiles.maps.eox.at'&&u.pathname.includes('/s2cloudless_3857/'))||(u.hostname==='overlord.pgc.umn.edu'&&u.pathname.includes('/MapServer/tile/'))))||(u.origin===root.location?.origin&&/\/assets\/terrain-tiles\//.test(u.pathname));}catch{return false;}}
/* Bounded cache-copy read: a missing/lying content-length used to let
 * copy.blob() buffer an unbounded response before the size check.
 * Stream with a hard cap and cancel past it; the caller's own
 * response is a separate clone and is never touched. */
async function boundedCacheBlob(copy){
 const reader=copy.body?.getReader?.();
 if(!reader){const blob=await copy.blob();return blob.size>maxEntry?null:blob;}
 const chunks=[];let total=0;
 for(;;){const{done,value}=await reader.read();if(done)break;total+=value&&value.byteLength||0;
  /* deep-local-98: byte cap alone allowed ~2M one-byte chunks
   * retained in the chunks array; bound chunk count too. */
  if(total>maxEntry||chunks.length>=8192){try{await reader.cancel();}catch(e){}return null;}
  chunks.push(value);}
 return new Blob(chunks,{type:copy.headers?.get?.('content-type')||''});
}
async function terrainFetch(url,init={}){
 if(!init||typeof init!=='object')init={}; /* deep-local-98: init null threw on init.signal */
 if(!eligible(url)||typeof caches==='undefined')return fetch(url,init);
 const key=new URL(url,root.location.href).href;let cache=null;
 if(init.signal?.aborted)throw abortError();
 /* Cache open/match get one shared 5 s deadline and honour the
  * caller's abort promptly: a wedged Cache Storage used to hang the
  * tile load past its own abort, holding a loading slot. On deadline
  * we fall through to the network uncached — same real tile. */
 const cacheDeadline=Date.now()+5000,left=()=>Math.max(1,cacheDeadline-Date.now());
 try{cache=await withDeadline(caches.open(cacheName),left(),init.signal);
  const hit=await withDeadline(cache.match(key),left(),init.signal);
  if(hit){if(init.signal?.aborted)throw abortError();metrics.hits++;return hit;}
 }catch(e){if(init.signal?.aborted)throw e;metrics.cacheErrors++;cache=null;}
 metrics.misses++;const response=await fetch(url,init);
 if(!response.ok||!cache)return response;
 // Cache only bounded public, readable responses; do not cache opaque/error pages.
 const length=Number(response.headers.get('content-length'));
 /* FIFO write queue, pending-capped, one write per key: duplicate
  * concurrent fetches of one tile used to burn two pending slots and
  * evict an unrelated entry for a key already resident. */
 if((Number.isFinite(length)&&length>maxEntry)||pendingCacheWrites>=maxPendingCacheWrites||pendingWriteKeys.has(key))return response;
 let copy;try{copy=response.clone();}catch(e){return response;}
 pendingCacheWrites++;pendingWriteKeys.add(key);
 const write=async()=>{
  const blob=await boundedCacheBlob(copy);if(!blob||!blob.size||blob.size>maxEntry)return;
  metrics.networkBytes+=blob.size;
  const keys=await cache.keys();
  /* FIFO eviction of the oldest entries, only as many as the new
   * entry actually needs (re-writing a resident key evicts nobody). */
  if(!keys.some(k=>(k&&k.url||k)===key)){let evictBudget=keys.length;while(keys.length>=maxEntries&&evictBudget-->0)await cache.delete(keys.shift());} /* deep-local-98: shift-eviction was O(n^2) and unbounded on a huge cache */
  await cache.put(key,new Response(blob,{headers:{'Content-Type':response.headers.get('content-type')||blob.type||'application/octet-stream'}}));metrics.cacheWrites++;
 };
 /* Per-write deadline: one stalled blob/keys/put used to wedge the
  * FIFO tail and both pending slots for the whole session. The slot
  * and key free on deadline so later writes proceed in order; a late
  * put can only re-add its own bounded entry, which the next write's
  * eviction pass re-bounds. */
 writeTail=writeTail.catch(()=>{}).then(()=>withDeadline(Promise.resolve().then(write),15000).catch(e=>{
  if(e&&e.code==='TERRAIN_DEADLINE')metrics.cacheWriteTimeouts++;metrics.cacheErrors++;
 }).finally(()=>{pendingCacheWrites--;pendingWriteKeys.delete(key);}));
 return response;
}
/* Terrain DEM decode worker, bounded (deep-local-86). Before: every
 * decode posted straight into the worker — pending was an unbounded
 * Map, each blob + 256 KiB result retained, the 10 s timer started
 * at enqueue (a long queue timed out jobs the worker had not even
 * started), and ANY timeout/error terminated the worker and rejected
 * every pending job, fresh ones included, dumping them all onto
 * simultaneous main-thread decodes. A stale tile (camera moved on,
 * load aborted) could not be cancelled at all and decoded ahead of
 * the tiles actually wanted.
 * Now: main-thread FIFO queue, hard pending cap, bounded in-flight
 * dispatch, per-job timer starting at dispatch, abort removes a
 * queued job outright and abandons an in-flight one (caller rejects
 * promptly, slot honestly held until the worker replies or times
 * out, result discarded). A wedged/errored worker rejects only its
 * in-flight jobs; queued jobs retry once on a fresh worker, and two
 * consecutive worker failures open a 30 s cooldown (jobs then take
 * the serialised main-thread fallback instead of respawn-storming).
 * Queue-full and abort never fall back to the main thread — that
 * would unbound exactly the burst the cap exists to stop; the tile
 * load fails honestly and is re-requested, parent stays visible. */
const WORKER_PIXEL_BYTES=256*256*4,WORKER_TIMEOUT_MS=10000,WORKER_COOLDOWN_MS=30000;
const maxWorkerInFlight=mobile?2:4,maxWorkerPending=mobile?12:24;
let worker=null,seq=0,workerFailures=0,workerBrokenUntil=0;
const workerQueue=[],workerInFlight=new Map();
function finishWorkerJob(job,error,value){
 if(job.timer)clearTimeout(job.timer);
 job.signal?.removeEventListener?.('abort',job.onAbort);
 if(error)job.reject(error);else job.resolve(value); /* no-op if abandoned caller already rejected */
}
function failWorker(error){
 if(worker){try{worker.terminate();}catch(e){}worker=null;}
 const jobs=Array.from(workerInFlight.values());workerInFlight.clear();
 if(++workerFailures>=2)workerBrokenUntil=Date.now()+WORKER_COOLDOWN_MS;
 for(const job of jobs)finishWorkerJob(job,error);
 pumpWorker(); /* queued jobs were never in the dead worker: fresh-worker retry */
}
function ensureWorker(){
 if(worker)return worker;
 const instance=new Worker(root.UniverseBuild.versionedUrl('universe-terrain-worker.js',root.location.href));
 instance.onmessage=e=>{
  if(worker!==instance)return; /* stale worker generation */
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
  catch(e){workerInFlight.delete(job.id);finishWorkerJob(job,e);} /* clone failure rejects only this job, no pending leak */
 }
}
function workerPixels(blob,signal){
 if(signal?.aborted)return Promise.reject(abortError());
 if(blob&&Number.isFinite(blob.size)&&blob.size>maxEntry){const e=Error('Terrain tile too large');e.code='TERRAIN_TOO_LARGE';return Promise.reject(e);} /* deep-local-98: oversized blob cloned into worker; main path already refused */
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
/* Main-thread fallback, serialised FIFO with its own pending cap: a
 * worker failure used to start every rejected decode on the main
 * thread at once. Caller abort rejects promptly via withDeadline,
 * but the slot frees only when the decode actually settles, so a
 * hung createImageBitmap bounds memory instead of accumulating
 * background decodes; the worker path recovers after its cooldown. */
let mainDecodeTail=Promise.resolve(),mainDecodePending=0;const maxMainDecodePending=mobile?4:8;
function mainPixels(blob,signal){
 if(signal?.aborted)return Promise.reject(abortError());
 /* deep-local-87: a DEM tile is a 256px PNG far under the 2 MiB
  * cache cap; an oversized blob would decode full-size on the main
  * thread before the 256 draw-down. Fail honestly, parent visible. */
 if(blob&&Number.isFinite(blob.size)&&blob.size>maxEntry){
  const e=Error('Terrain tile too large');e.code='TERRAIN_TOO_LARGE';return Promise.reject(e);
 }
 if(mainDecodePending>=maxMainDecodePending){
  const e=Error('Terrain decode queue full');e.code='TERRAIN_QUEUE_FULL';return Promise.reject(e);
 }
 mainDecodePending++;
 /* deep-local-87 hung-bitmap bound: caller wait is deadline-bounded
  * (10 s, worker parity) so a wedged createImageBitmap cannot hold
  * its caller/tile slot for the session; the decode slot + pending
  * count still free only on actual settle, so timed-out decodes
  * cannot stack in the background. abandoned stops a queued job
  * whose caller already gave up from decoding at all. */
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
/* Batch 7 (plan 3.3): the texture queue takes a priority (lower runs
   sooner, FIFO within a priority) so an approached body's base map can
   jump ahead of idle background loads and hires promotions, while the
   existing allowed() gate (entry picker / launch asset gate) still
   holds every queued job. Callers that pass no priority keep FIFO. */
/* deep-local-86: cancel + dedupe + bounded run timeout.
 * request(start,priority,{key,signal,timeoutMs}):
 * - key: dedupe identity (Map SameValueZero; string/number/
 *   symbol/object identity exact, '__proto__' safe). A second
 *   request with a live key joins the same job — start runs
 *   once, every waiter gets the same result; a higher priority
 *   (lower number) join promotes a still-queued job. The key
 *   is released when the outcome is decided, so a failed or
 *   cancelled load never poisons a later retry. Callers must
 *   key the exact resource+variant; no key = no dedupe (same
 *   start function queued twice still runs twice).
 * - signal: aborting one waiter rejects only that waiter
 *   (AbortError); the job is abandoned only when its last
 *   waiter leaves or cancel(key) is called. A queued job is
 *   removed and never starts. A running job's cooperative
 *   signal (passed to start) is aborted and its result
 *   discarded, but its concurrency slot is held until the
 *   underlying load settles or the run timeout fires — a
 *   cancelled decode still resident must not stack the next
 *   decode on top of it. Already-aborted signal rejects
 *   immediately without queueing or creating a dedupe entry.
 * - timeoutMs: bounds the RUNNING phase only (a gate-held job
 *   may legitimately wait behind the picker/launch gate).
 *   Sanitised/clamped, default 45 s. On timeout waiters reject
 *   (TimeoutError), the cooperative signal aborts and the slot
 *   is released so one hung decode cannot strand the queue at
 *   limit 1; a late settle is discarded, never double-counted.
 *   Same real texture, same priority/gate admission — timing
 *   bound only, no quality cut.
 * Poison/reentrancy: non-function start rejects without
 * queueing or poisoning its key; throwing signal accessors/
 * listeners degrade to no-signal; pump() is reentrancy-guarded
 * (allowed()/limit re-entering pump/request/cancel cannot
 * double-start a job or splice the queue under the scan).
 * deep-local-93 queue-shed: the QUEUED set is bounded
 * (queueOpts.maxQueued, default 64 — observed held queues were
 * ~19; running stays bounded by limit+zombies). Under the cap
 * behaviour is unchanged. At the cap, admission is
 * priority-aware: a request may displace only a strictly
 * lower-priority queued job (lowest priority first, oldest
 * within it — the stalest held work), never an equal/higher
 * priority one; with no such victim a non-essential request
 * sheds ITSELF. Essential/upfront (priority<=0, gate-awaited)
 * is never shed: it displaces any non-essential queued job,
 * and if every queued job is essential it is admitted above
 * the cap (counted essentialOverflow, cap is soft for
 * essential only). A deduped join adds no job and is always
 * admitted (and may promote the queued job to essential).
 * Every shed settles explicitly: waiters reject with
 * QueueShedError (code TEXTURE_QUEUE_SHED, .reason/.priority),
 * the job never starts, its key is released before rejection
 * so a retry is clean, and shed/shedIncoming/shedQueued/
 * shedWaiters/lastShed are counted in report() plus a
 * 'queue-shed' recorder event. Shed is not a decode failure:
 * completed/failed/cancelled are untouched.
 * deep-local-102 waiter bound: the queued SET was bounded but
 * waiters were not — a deduped key re-requested in a loop (or
 * many keys each joined repeatedly) retained unbounded
 * promises/signals on live jobs. Call-site audit: every keyed
 * caller is behind a single-flight owner (shared-texture
 * registry acquire, base scheduler per body, cloud-atlas
 * singleton), so a legit job has exactly 1 waiter; unkeyed
 * jobs have 1 by construction. Caps are therefore generous
 * headroom, not a behaviour change: maxWaitersPerJob default
 * 32, maxWaiters (total across queued+running) default 512
 * (legit ceiling ~maxQueued+running at 1 waiter each).
 * Policy mirrors queue-shed: a non-essential join/new job at
 * either cap sheds ITSELF (QueueShedError reason 'waiter-cap'
 * / 'waiter-total-cap', counted shed/shedIncoming/shedWaiters
 * + 'queue-shed' recorder event; the existing job and its key
 * are untouched, so its waiters still settle normally and a
 * later retry joins cleanly once waiters drain). Essential/
 * upfront (priority<=0) is admitted above the soft cap,
 * counted waiterOverflow + 'queue-waiter-overflow' event.
 * deep-local-103 essential hard ceiling: the soft cap alone
 * retained unbounded essential waiters/jobs (reproduced:
 * 5,000 essential joins on one key and 5,000 distinct
 * essential jobs all admitted behind a held gate). Call-site
 * audit: legit essential concurrency is a handful — upfront
 * Sun/Earth/Moon (3, single-flight per body), continuous-
 * Earth atlas/clouds and road maps (sequential awaits, 1 at
 * a time), shared-registry joins (1 waiter/job) — far under
 * even the soft caps, so never-shed is preserved for every
 * real caller by a hard ceiling at 4x each soft cap
 * (defaults 128 waiters/job, 2,048 total, 256 queued;
 * queueOpts.maxEssentialWaitersPerJob / maxEssentialWaiters
 * / maxEssentialQueued, sanitised, never below the soft cap,
 * absolute-clamped). Only a flood past the ceiling sheds
 * ITSELF (reasons 'essential-waiter-cap' /
 * 'essential-waiter-total-cap' / 'essential-queue-cap',
 * counted shed/shedIncoming/shedWaiters + essentialShed +
 * 'queue-shed' event; admitted essential work is untouched
 * and still settles, a shed key is never registered so a
 * retry after drain is clean, and base-scheduler shed
 * handling already returns an upfront map to 'evicted' for
 * re-trigger). Displacement still admits at the ceiling:
 * shedding a non-essential victim keeps queued/waiter totals
 * flat, so essential work is never shed while a victim
 * exists. A queue-full
 * displacement frees the victim's waiters, so it needs no
 * waiter-cap check (net total does not grow). Abort/cancel/
 * timeout accounting: totalWaiters increments on attach and
 * decrements exactly once per waiter (abort removal or
 * finishJob), so report().waiters returns to 0 at drain. */
function createTextureQueue(limit,allowed=()=>true,queueOpts){
 const limitNow=()=>{try{const n=Math.floor(typeof limit==='function'?limit():limit);return Number.isFinite(n)&&n>=1?Math.min(64,n):1;}catch{return 1;}}; /* deep-local-85 NaN limit; deep-local-98: finite-huge limit started every queued decode at once (legit 1-2) */
 const sanitizeTimeout=(v,fallback)=>{try{const n=Number(v);return Number.isFinite(n)&&n>0?Math.max(100,Math.min(120000,n)):fallback;}catch{return fallback;}};
 const sanitizeMaxQueued=v=>{try{const n=Math.floor(Number(v));return Number.isFinite(n)&&n>=1?Math.min(4096,n):64;}catch{return 64;}};
 const sanitizeWaiterCap=(v,fallback,ceiling)=>{try{const n=Math.floor(Number(v));return Number.isFinite(n)&&n>=1?Math.min(ceiling,n):fallback;}catch{return fallback;}}; /* deep-local-102 */
 let queueTimeoutOpt,queueMaxQueuedOpt,queueMaxWaitersPerJobOpt,queueMaxWaitersOpt,queueMaxEssentialWaitersPerJobOpt,queueMaxEssentialWaitersOpt,queueMaxEssentialQueuedOpt;
 try{queueTimeoutOpt=queueOpts?.timeoutMs;queueMaxQueuedOpt=queueOpts?.maxQueued;queueMaxWaitersPerJobOpt=queueOpts?.maxWaitersPerJob;queueMaxWaitersOpt=queueOpts?.maxWaiters;queueMaxEssentialWaitersPerJobOpt=queueOpts?.maxEssentialWaitersPerJob;queueMaxEssentialWaitersOpt=queueOpts?.maxEssentialWaiters;queueMaxEssentialQueuedOpt=queueOpts?.maxEssentialQueued;}catch{queueTimeoutOpt=undefined;queueMaxQueuedOpt=undefined;queueMaxWaitersPerJobOpt=undefined;queueMaxWaitersOpt=undefined;queueMaxEssentialWaitersPerJobOpt=undefined;queueMaxEssentialWaitersOpt=undefined;queueMaxEssentialQueuedOpt=undefined;}
 const defaultTimeoutMs=sanitizeTimeout(queueTimeoutOpt,45000);
 const maxQueued=sanitizeMaxQueued(queueMaxQueuedOpt);
 const maxWaitersPerJob=sanitizeWaiterCap(queueMaxWaitersPerJobOpt,32,4096); /* deep-local-102 legit 1/job (single-flight owners) */
 const maxWaiters=sanitizeWaiterCap(queueMaxWaitersOpt,512,65536);
 /* deep-local-103: essential hard ceilings, 4x soft by default,
  * never below soft (essential always gets its soft-cap room),
  * absolute-clamped so a poison config cannot reopen the flood. */
 const hardCap=(v,soft,ceiling)=>Math.max(soft,Math.min(ceiling,sanitizeWaiterCap(v,soft*4,ceiling)));
 const maxEssentialWaitersPerJob=hardCap(queueMaxEssentialWaitersPerJobOpt,maxWaitersPerJob,16384);
 const maxEssentialWaiters=hardCap(queueMaxEssentialWaitersOpt,maxWaiters,65536);
 const maxEssentialQueued=hardCap(queueMaxEssentialQueuedOpt,maxQueued,16384);
 let running=0,zombies=0,completed=0,failed=0,cancelled=0,timedOut=0,deduped=0,retryTimer=null,pumping=false,pumpAgain=false;
 let shed=0,shedIncoming=0,shedQueued=0,shedWaiters=0,essentialOverflow=0,lastShed=null;
 let totalWaiters=0,waiterOverflow=0,essentialShed=0; /* deep-local-102; deep-local-103 essentialShed */
 const queue=[],byKey=new Map();
 /* Perf audit: allowed() is promotionAllowed — DOM lookups, heavy-
  * window and eviction reads per call. Admission depends only on
  * priority, so cache it per pump, and remember which non-essential
  * priorities were held at the last full scan: a new request at an
  * already-held priority does not rescan — the 500 ms retry (or a
  * completion, or an explicit pump) rechecks. Essential/upfront
  * (priority<=0, gate-awaited) is never memoised across pumps. */
 const heldPriorities=new Set();
 /* deep-local-101 perf: pooled per-pump verdict cache. pump()
  * runs per request/completion/retry and allocated a fresh Map
  * (plus a fresh held-priorities Set on every hold) each time.
  * pump() is non-reentrant (the pumping flag defers nested
  * calls to pumpAgain), so one cleared Map is safe; contents
  * and admission decisions are unchanged. */
 const verdicts=new Map(),pumpSnapshot=[];
 let pumpForce=false;
 function admits(p){if(!pumpForce&&heldPriorities.has(p))return false;if(!verdicts.has(p)){try{verdicts.set(p,!!allowed(p));}catch{verdicts.set(p,false);}}return verdicts.get(p);} /* deep-local-85: a throwing gate held the job for the 500 ms retry instead of rejecting pump() and stranding the promise */
 const abortError=()=>{try{return new DOMException('Aborted','AbortError');}catch{const e=Error('Aborted');e.name='AbortError';return e;}};
 const timeoutError=()=>{const e=Error('Texture load timed out');e.name='TimeoutError';return e;};
 const priorityNow=p=>Number.isFinite(p)?Math.max(BASE_TEX_PRIORITY.upfront,Math.min(BASE_TEX_PRIORITY.hires,p)):BASE_TEX_PRIORITY.hires; /* deep-local-85: NaN priority became essential (0, hold-exempt); unknown priority is hires, never exempt */
 /* Flight recorder: every queue completion/failure is a promotion
    event in the rolling session log (priority, decode time, image
    size, estimated mipmapped MiB) — the approach-streaming trail
    that precedes a phone jetsam. No-op when no recorder session. */
 function record(job,ok,value,started){try{const img=value&&(value.image||value.source?.data),w=img?.width||0,h=img?.height||0;root.UniverseFlightRecorder?.event('queue',{priority:job.priority,ok,durationMs:Math.round(performance.now()-started),width:w||null,height:h||null,textureMiBEstimate:w&&h?Math.round(w*h*4*4/3/104857.6)/10:null,running,queued:queue.length});}catch(e){}}
 function insert(job){let i=queue.length;while(i>0&&queue[i-1].priority>job.priority)i--;queue.splice(i,0,job);}
 function detachWaiter(w){if(w.signal&&w.onAbort){try{w.signal.removeEventListener?.('abort',w.onAbort);}catch{}}w.signal=null;w.onAbort=null;}
 /* Decide the waiter-visible outcome exactly once. The slot and
  * run timer are managed separately: cancel holds both until
  * settle/timeout, timeout releases the slot immediately. */
 function finishJob(job,ok,value,kind){
  if(job.done)return false;job.done=true;
  if(job.key!==null&&byKey.get(job.key)===job)byKey.delete(job.key);
  if(kind==='timeout'){timedOut++;failed++;}
  else if(kind==='cancel'||kind==='shed'){/* counted by caller; shed is not a decode failure */}
  else if(ok)completed++;else failed++;
  const waiters=[...job.waiters];job.waiters.clear();totalWaiters-=waiters.length; /* deep-local-102 exactly-once waiter accounting */
  for(const w of waiters){detachWaiter(w);if(ok)w.resolve(value);else w.reject(value);}
  return true;
 }
 function releaseSlot(job){if(job.slotHeld){job.slotHeld=false;running--;pump(true);}}
 function abandon(job){ /* no waiters left / cancel(key): never start, or discard */
  const i=queue.indexOf(job);if(i>=0)queue.splice(i,1);
  try{job.controller?.abort();}catch{}
  if(!queue.length&&retryTimer){clearTimeout(retryTimer);retryTimer=null;}
 }
 function cancelJob(job){
  if(job.done)return false;
  cancelled+=job.waiters.size;
  finishJob(job,false,abortError(),'cancel'); /* release key before abort listeners can re-request it */
  abandon(job);
  return true;
 }
 const shedError=(priority,reason)=>{const e=Error('Texture queue shed ('+reason+') at priority '+priority);e.name='QueueShedError';e.code='TEXTURE_QUEUE_SHED';e.reason=reason;e.priority=priority;return e;};
 function recordShed(priority,reason){try{root.UniverseFlightRecorder?.event('queue-shed',{priority,reason,queued:queue.length,running,shed,maxQueued});}catch(e){}}
 /* deep-local-102: incoming request sheds itself (queue-full /
  * waiter caps) — never queued, key never registered for a new
  * job, existing job/key untouched for a join. Counts and the
  * recorder event mirror shedJob exactly. */
 function shedIncomingWaiter(priority,reason){
  shed++;shedIncoming++;shedWaiters++;if(priority<=BASE_TEX_PRIORITY.essential)essentialShed++; /* deep-local-103 */
  lastShed={priority,reason,queued:queue.length};
  recordShed(priority,reason);
  return Promise.reject(shedError(priority,reason));
 }
 function recordWaiterOverflow(priority,jobWaiters){try{root.UniverseFlightRecorder?.event('queue-waiter-overflow',{priority,jobWaiters,waiters:totalWaiters,maxWaitersPerJob,maxWaiters,maxEssentialWaitersPerJob,maxEssentialWaiters,queued:queue.length,running});}catch(e){}} /* deep-local-103 hard ceilings in event */
 /* Lowest priority (highest number), oldest within it: the queue
  * is priority-sorted FIFO, so the first job at the maximum
  * sheddable priority is the stalest. Essential (<=0) is never
  * a victim; a non-essential request displaces only strictly
  * lower priority than its own. */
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
  finishJob(job,false,shedError(job.priority,reason),'shed'); /* key released before waiters can re-request it */
  abandon(job);
  recordShed(job.priority,reason);
  return true;
 }
 function attachWaiter(job,signal){
  return new Promise((resolve,reject)=>{
   const w={resolve,reject,signal:null,onAbort:null};
   job.waiters.add(w);totalWaiters++; /* deep-local-102 */
   if(signal){
    w.signal=signal;
    w.onAbort=()=>{
     if(job.done||!job.waiters.has(w))return;
     job.waiters.delete(w);totalWaiters--;detachWaiter(w);cancelled++; /* deep-local-102 */
     reject(abortError());
     if(!job.waiters.size){finishJob(job,false,abortError(),'cancel');abandon(job);}
    };
    try{signal.addEventListener?.('abort',w.onAbort,{once:true});
     if(signal.aborted)w.onAbort();} /* aborted between check and listen: event will not refire */
    catch{w.signal=null;w.onAbort=null;} /* poison signal: waiter simply cannot cancel */
   }
  });
 }
 function startJob(job){
  job.state='running';running++;job.slotHeld=true;
  const started=performance.now();
  try{job.controller=typeof AbortController==='function'?new AbortController():null;}catch{job.controller=null;}
  job.timer=setTimeout(()=>{
   job.timer=null;
   finishJob(job,false,timeoutError(),'timeout'); /* release key before abort listeners can re-request it */
   try{job.controller?.abort();}catch{}
   /* deep-local-87: slot frees so one hung decode cannot strand the
    * limit-1 queue, but the unsettled decode is a zombie: admission
    * stops once zombies reach the limit, so repeated timeouts bound
    * background decodes at 2x limit instead of stacking forever. */
   if(job.state==='running'&&!job.zombie){job.zombie=true;zombies++;}
   releaseSlot(job);
  },job.timeoutMs);
  job.timer?.unref?.();
  Promise.resolve().then(()=>job.start(job.controller?.signal)).then(
   v=>{job.state='settled';if(job.timer){clearTimeout(job.timer);job.timer=null;}
    if(job.zombie){job.zombie=false;zombies=Math.max(0,zombies-1);}
    if(!job.done){record(job,true,v,started);finishJob(job,true,v);}
    else if(job.disposeLate){try{job.disposeLate(v);}catch{}} /* opt-in only: shared-registry textures are never disposed here */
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
   while(running<limitNow()&&zombies<=limitNow()&&queue.length){ /* <=: one replacement generation runs beside the zombies (2x bound), then admission holds until a zombie settles */
    /* A held job (idle fill during flight) must not head-of-line
     * block an allowed approach/hires job queued behind it.
     * Snapshot scan: allowed() may cancel/request re-entrantly;
     * a candidate removed mid-scan is skipped, never spliced
     * by a stale index. Rescans bounded against a poison gate
     * mutating the queue on every call. */
    const snapshot=pumpSnapshot;snapshot.length=0;for(const qj of queue)snapshot.push(qj);let candidate=null;
    for(const j of snapshot){
     if(j.done||j.state!=='queued')continue;
     if(admits(j.priority)&&!j.done&&j.state==='queued'){candidate=j;break;}
    }
    if(!candidate){
     if(queue.length!==snapshot.length&&++rescans<=4)continue;
     heldPriorities.clear();for(const j of queue)if(j.priority>0)heldPriorities.add(j.priority);
     /* Polish23: held jobs (heavy holder / eviction drain / gate) must resume when the hold clears even if no new request or integration tick arrives — a held queue with no re-pump is a gate that never opens. Bounded 500 ms retry, unref'd in Node. */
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
     /* deep-local-102 waiter caps on join: check BEFORE deduped/
      * promotion — a shed join neither counts as deduped nor
      * promotes a job it never joined. Essential joins above
      * the soft cap, counted; deep-local-103: past the hard
      * ceiling the excess essential join sheds itself, the
      * job/key and admitted waiters untouched. */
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
   /* Bounded queued set (see header): decide displacement
    * before inserting, insert first so a re-entrant recorder/
    * abort path sees the admitted job, then shed the victim. */
   let victim=null,overflow=false,waiterOverflowJob=false;
   if(queue.length>=maxQueued){
    victim=pickShedVictim(prio);
    if(!victim){
     if(prio<=BASE_TEX_PRIORITY.essential){
      /* deep-local-103 hard ceilings: no victim to displace and
       * already at the essential queued/waiter ceiling — the
       * excess job sheds itself, admitted essential untouched. */
      if(queue.length>=maxEssentialQueued)return shedIncomingWaiter(prio,'essential-queue-cap');
      if(totalWaiters>=maxEssentialWaiters)return shedIncomingWaiter(prio,'essential-waiter-total-cap');
      overflow=true;if(totalWaiters>=maxWaiters)waiterOverflowJob=true;
     }
     else return shedIncomingWaiter(prio,'queue-full'); /* shed incoming: never queued, key never registered, explicit rejection */
    }
    /* victim displacement frees its waiters: net total cannot
     * grow, so no waiter-total check on that path (deep-local-103:
     * this also admits essential at the hard ceiling). */
   }else if(totalWaiters>=maxWaiters){ /* deep-local-102 total waiter cap, queue itself has room */
    if(prio<=BASE_TEX_PRIORITY.essential){
     if(totalWaiters>=maxEssentialWaiters)return shedIncomingWaiter(prio,'essential-waiter-total-cap'); /* deep-local-103 */
     waiterOverflowJob=true;
    }
    else return shedIncomingWaiter(prio,'waiter-total-cap');
   }
   if(hasKey)byKey.set(key,job);
   insert(job);
   const promise=attachWaiter(job,signal);
   if(!job.done){ /* a signal aborted during attach already settled it: shed nobody for it */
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
  report:()=>({running,zombies,queued:queue.length,completed,failed,cancelled,timedOut,deduped,limit:limitNow(),maxQueued,shed,shedIncoming,shedQueued,shedWaiters,essentialOverflow,lastShed:lastShed?{...lastShed}:null,waiters:totalWaiters,maxWaitersPerJob,maxWaiters,waiterOverflow,maxEssentialWaitersPerJob,maxEssentialWaiters,maxEssentialQueued,essentialShed}) /* deep-local-102/103 waiter bound fields */
 };
}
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
function createBaseTextureScheduler({load,queue,cancelQueue,onFinalFailure,maxAttempts=3,retryDelayMs=5000}={}){
 /* deep-local-93: maxAttempts NaN/Infinity retried forever;
  * retryDelayMs NaN never retried (state 'retry' for the
  * session). Bounded attempts, finite delay. */
 maxAttempts=Number.isFinite(maxAttempts)&&maxAttempts>=1?Math.min(32,Math.floor(maxAttempts)):3; /* deep-local-98: finite-huge attempts retried effectively forever */
 retryDelayMs=Number.isFinite(retryDelayMs)&&retryDelayMs>=0?Math.min(retryDelayMs,3600000):5000;
 const entries=new Map(); // key -> {key,tier,parent,state,attempts,lastFailureAt,reason}
 function enqueue(e,priority,reason){
  e.state='queued';e.reason=reason;
  /* deep-local-87: keyed job — scheduler state already single-flights
   * per body, the key makes that identity visible to the queue so a
   * queued observatory map can be cancelled on Simulation entry
   * instead of decoding unseen behind the hold. Generation guards
   * the settle handlers: a cancelled job's rejection is not a load
   * failure and must not burn a retry attempt. */
  const gen=(e.gen=(e.gen||0)+1);
  let queued;
  try{queued=queue(()=>{if(e.gen===gen)e.state='loading';return load(e.key);},priority,{key:'base:'+e.key});}
  catch(err){if(e.gen===gen)fail(e);return;} /* deep-local-93: a throwing queue left state 'queued' forever and threw into register/tick */
  Promise.resolve(queued).then(
   ()=>{if(e.gen===gen)e.state='loaded';},
   /* Queue-shed is not a load failure either: the map was never
    * fetched, so no retry attempt burns — it returns to
    * 'evicted' and approach trigger / idle restore re-enqueues
    * the same real map when the queue has room. */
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
  if(!['upfront','planet','deferred'].includes(tier))tier='deferred'; /* deep-local-93: unknown tier NaN'd report counts */
  if(entries.has(key))return entries.get(key).state;
  if(entries.size>=4096)return 'deferred'; /* deep-local-98: distinct keys grew entries without bound (catalogue ~53 legit) */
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
 function trigger(key,reason='approach',priority){
  const e=entries.get(key);if(!e||(e.state!=='deferred'&&e.state!=='evicted'))return false;
  /* moon237: caller may raise a deferred first-need map (Sun/Moon
   * in Simulation) to upfront priority so the launch-asset gate /
   * texture hold cannot starve it for the whole flight; default
   * approach priority unchanged for every other body. */
  enqueue(e,Number.isFinite(priority)?priority:BASE_TEX_PRIORITY.approach,reason);return true;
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
 function tick({entered=false,bands={},queueWaiting=0,now=Date.now(),idleAllowed}={}){if(!bands||typeof bands!=='object')bands={};if(!Number.isFinite(now))now=Date.now(); /* deep-local-93: bands:null threw; NaN now froze retries */
  const idleOk=idleAllowed===undefined?entered:!!idleAllowed;
  let idleUsed=false;
  for(const e of entries.values()){
   if(e.state==='deferred'||e.state==='evicted'){
    const own=Object.prototype.hasOwnProperty.call(bands,e.key)?bands[e.key]:undefined,parentBand=e.parent&&Object.prototype.hasOwnProperty.call(bands,e.parent)?bands[e.parent]:undefined; /* deep-local-98: inherited band members */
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
/* Priority-aware gate. Picker: nothing decodes. Launch asset gate:
   only essential (0, launch-scene imagery) may decode while assets
   stream. Simulation/flight hold (root.UniverseTextureHold, set by
   the app while at the pad, on a surface, in transit or flying):
   planet-queue (10) and idle fill (20) — observatory-only base maps
   the current mode cannot see — never decode, so they cannot resume
   at the pad or compete with countdown/flight; approach (1) and
   hires (30) for a body actually being approached still stream. */
let _evictCacheAt=0,_evictCacheN=0; /* deep-local-101: was a fresh {at,n} object per refresh */
function evictionPendingCached(){if(!device.constrained)return 0;const now=Date.now();if(now-_evictCacheAt<250)return _evictCacheN;let n=0;try{n=root.__evictionPending?.()||0;}catch{}_evictCacheAt=now;_evictCacheN=n;return n;}
function promotionAllowed(priority=BASE_TEX_PRIORITY.hires){
 if(!Number.isFinite(priority))return false; /* deep-local-98: NaN priority fell through every hold and admitted */
 if(typeof document==='undefined')return true;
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
 if(device.constrained&&priority>BASE_TEX_PRIORITY.essential){ /* batch29 constrained */
  const holder=(typeof root.__heavyHolder==='function'?root.__heavyHolder():root.__heavyHolderKind)||null;
  const evictionPending=evictionPendingCached();
  const d=root.UniverseAnticipate?.heavyAdmissionDecision
   ?root.UniverseAnticipate.heavyAdmissionDecision({mobile:true,constrained:true,priority,holder,evictionPending})
   :{admit:!(holder&&!(holder==='destination-building'&&priority===BASE_TEX_PRIORITY.approach))&&!(evictionPending>0)};
  if(!d.admit)return false;
 }
 /* Context-restore staged re-upload (item 14): during the
  * restore window only essential/approach decodes run;
  * planet/idle/hires wait instead of stacking decode+upload
  * on Three's wholesale re-upload of the visible scene. */
 if(root.__contextRestoreUntil&&(root.performance?root.performance.now():Date.now())<root.__contextRestoreUntil&&priority>BASE_TEX_PRIORITY.approach)return false; /* polish37 monotonic restore window */const picker=document.getElementById('entryPicker'),gate=document.getElementById('launchAssetGate');if(picker&&!root.UniverseEntry?.chosen)return false;if(root.UniverseTextureHold&&priority>=BASE_TEX_PRIORITY.planet&&priority<BASE_TEX_PRIORITY.hires)return false;if(root.__anticipateAdmission?.holdPlanetIdle&&priority>=BASE_TEX_PRIORITY.planet&&priority<BASE_TEX_PRIORITY.hires)return false; /* anticipation shed: held planet/idle maps never decode under pressure; approach/hires for a body being approached still stream */if(priority<=BASE_TEX_PRIORITY.essential)return true;/* moon205 blank white Moon: a missing gate is no gate holding. Destination/QA entry sets chosen='simulation' without ever creating launchAssetGate, so treating absence as a hold blocked approach-priority (Moon) textures forever. Normal entry creates the gate synchronously in choose() before any texture pump, and UniverseTextureHold/heavy admission above still hold planet/idle in flight; only an existing loading/streaming gate holds non-essential work. */return !gate||!['loading','streaming'].includes(gate.dataset.state);}
const textures=createTextureQueue(()=>device.constrained?1:2,promotionAllowed); /* batch29 live limit */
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
function createGPUFrameGate(maxInFlight=2,maxPendingMs=5000){
 const limit=Math.max(1,Math.min(4,Math.floor(maxInFlight)||1));
 /*root250 liftoff cadence: the fence is advisory pacing, never a
  * freeze. During terminal-count compile bursts the head fence
  * stayed unsignalled for seconds; ready() false returned from
  * animate() before clock/camera/render, so the countdown and
  * spacecraft froze then jumped (raf gaps 1.7-9.4 s, gate skipped
  * >1000 frames, presented frame stale/black in dragon view).
  * A fence pending past maxPendingMs is dropped and rendering
  * resumes: queue depth stays bounded in normal operation, and a
  * stalled queue can no longer own the frame cadence. */
 const pendingCapMs=Math.max(50,Math.min(30000,Number(maxPendingMs)||5000));
 let gl=null,fences=[],submittedAt=[],skipped=0,dropped=0;
 const nowMs=(v)=>Number.isFinite(v)?v:((typeof performance!=='undefined'&&performance.now)?performance.now():Date.now());
 function reset(){if(gl)for(const fence of fences)try{gl.deleteSync(fence);}catch{}fences=[];submittedAt=[];gl=null;}
 return {ready(context,now){if(!fences.length)return true;if(context!==gl){reset();return true;}
  try{while(fences.length){const status=gl.clientWaitSync(fences[0],0,0);if(status===gl.TIMEOUT_EXPIRED)break;try{gl.deleteSync(fences[0]);}catch{}fences.shift();submittedAt.shift();}}catch{reset();return true;}
  /* root263 presented-frame root: dropping a pending fence to
   * submit anyway unbounds the GPU queue — diag flight dropped
   * 19 fences, rendered 79 frames, canvas still showed the pad
   * at T+2:20/66 km while HUD/chase camera advanced. A pending
   * fence is never dropped for age; submit waits (clock/pose/
   * camera already advance in animate), so the presented frame
   * is at most `limit` frames old. Only a lost context or a
   * WAIT_FAILED status (handled above as non-timeout) resets. */
  if(fences.length&&gl.isContextLost?.()){dropped+=fences.length;reset();return true;}
  if(fences.length>=limit){skipped++;return false;}return true;},
 submitted(context,now){if(!context?.fenceSync||!context?.clientWaitSync||context.isContextLost?.())return;if(context!==gl)reset();try{gl=context;const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(fence){fences.push(fence);submittedAt.push(nowMs(now));gl.flush();}}catch{reset();}},
 reset,report:()=>({pending:fences.length>0,skipped,dropped})};
}
// Warm only selected future effect shaders, one at a time. Browser/driver
// owns program binaries; no unsupported persistent shader binary API.
function createResolutionGovernor(){
 const scales=[.65,.75,.85,1];let tier=3,slow=0,fast=0,last=null;
 return {sample(fps,now,auto=true){
  if(!auto){tier=3;slow=fast=0;last=null;return scales[tier];}
  if(!Number.isFinite(now))return scales[tier]; /* deep-local-93: NaN now poisoned slow/fast forever */
  const dt=last===null?0:Math.max(0,Math.min(1,(now-last)/1000));last=now;
  if(!Number.isFinite(fps)||fps<=0)return scales[tier];
  if(fps<25){slow+=dt;fast=0;if((slow>=2.5||fps<8)&&tier>0){tier--;slow=0;}}
  else if(fps>48){fast+=dt;slow=0;if(fast>=10&&tier<3){tier++;fast=0;}}
  else{slow=fast=0;}
  return scales[tier];
 },get:()=>scales[tier]};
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
 /* deep-local-103: entries were capped (4096 URLs) but refs per
  * entry were not — distinct-owner acquires/holds retained owner
  * strings without bound and pinned the texture forever. Legit
  * owners per URL are a handful of named consumers (globe:,
  * continuous-earth, destination:, surface borrowers). Cap
  * distinct owners per entry at 1024: a NEW owner past the cap
  * is refused explicitly (acquire rejects like registry-full,
  * hold returns false per its existing contract, adopt returns
  * false); existing owners re-acquiring/holding are untouched. */
 const MAX_REFS_PER_TEXTURE=1024;
 const refsFull=(e,owner)=>!!owner&&!e.refs.has(owner)&&e.refs.size>=MAX_REFS_PER_TEXTURE;
 /* deep-local-106: refs was a Set of owners, so duplicate
  * acquires/holds/adopts under the SAME owner aliased to one
  * ref — the first release disposed the texture under the
  * second logical hold still bound elsewhere. refs is now a
  * Map owner->count: every acquire/hold/adopt takes one
  * counted ref and must pair with one release; disposal only
  * when every count reaches zero. Distinct-owner cap above
  * is unchanged (a duplicate adds no retained string, only a
  * number); refs()/report() still list distinct owners. */
 const addRef=(e,owner)=>{if(owner)e.refs.set(owner,(e.refs.get(owner)||0)+1);};
 function acquire(url,owner,load,opts){ /* root243-earth: opts.onJoin fires when joining an in-flight entry, so a later essential consumer can promote the queued decode instead of silently inheriting the first caller's held priority */
  const key=sharedTextureKey(url).slice(0,512); /* deep-local-98 */
  /* deep-local-93: an empty key made every empty/null-url
   * consumer share one texture (wrong image, second load never
   * ran); a non-function load resolved undefined and left a
   * dead entry no retry could heal. Reject, register nothing. */
  if(!key)return Promise.reject(TypeError('Shared texture url required'));
  if(typeof load!=='function'&&!byUrl.has(key))return Promise.reject(TypeError('Shared texture load must be a function'));
  let e=byUrl.get(key);const joined243=!!e;
  if(e&&refsFull(e,owner))return Promise.reject(Error('Shared texture owner limit')); /* deep-local-103 */
  if(!e&&byUrl.size>=4096)return Promise.reject(Error('Shared texture registry full')); /* deep-local-98: distinct urls retained without bound */
  if(!e){
   e={key,texture:null,promise:null,refs:new Map()}; /* deep-local-106 counted refs */
   byUrl.set(key,e);
   e.promise=Promise.resolve().then(load).then(tex=>{
    e.texture=tex;if(tex)byTexture.set(tex,e);return tex;
   },err=>{if(byUrl.get(key)===e)byUrl.delete(key);e.refs.clear();throw err;});
  }
  addRef(e,owner); /* deep-local-106 */
  if(joined243&&!e.texture&&opts&&typeof opts.onJoin==='function'){try{opts.onJoin();}catch(_){/* join promotion is best-effort; the shared promise still settles this acquire */}}
  return e.promise;
 }
 function hold(tex,owner){
  const e=tex&&byTexture.get(tex);
  /* deep-local-93: hold(tex,null) returned true but added no
   * ref — the primary release then disposed under the borrower
   * who believed it held. No owner, no hold. */
  if(!e||!owner)return false;
  if(refsFull(e,owner))return false; /* deep-local-103: caller keeps legacy path */
  addRef(e,owner); /* deep-local-106 */
  return true;
 }
 /* Register an existing texture under its URL (observatory hires
  * restore: the texture survived eviction as a retained identity;
  * adopting it keeps later acquires from loading a duplicate). */
 function adopt(tex,url,owner){
  if(!tex)return false;
  const key=sharedTextureKey(url||tex.image?.src||'').slice(0,512); /* deep-local-101: adopt/peek used the unsliced key acquire() truncates, so a >512-char URL adopted under a key no acquire could ever join (duplicate live copy) */
  if(!key)return false;
  let e=byTexture.get(tex);
  if(e&&e.key!==key)return false; /* deep-local-93: already registered under another URL; claiming this one left peek/acquire loading a duplicate */
  if(!e){
   e=byUrl.get(key);
   if(e&&e.texture&&e.texture!==tex)return false; /* a different live copy owns the URL */
   if(e&&!e.texture)return false; /* deep-local-85: a load is in flight for this URL; adopting over it orphaned the pending texture (two live copies, one unregistered) */
   if(!e&&byUrl.size>=4096)return false; /* deep-local-101: adopt created entries past the cap acquire() enforces — distinct URLs retained without bound; caller keeps its legacy unregistered path */
   if(!e){e={key,texture:tex,promise:Promise.resolve(tex),refs:new Map()};byUrl.set(key,e);} /* deep-local-106 counted refs */
   e.texture=tex;byTexture.set(tex,e);
  }
  if(refsFull(e,owner))return false; /* deep-local-103 */
  addRef(e,owner); /* deep-local-106 */
  return true;
 }
 function release(tex,owner,disposeFn){
  if(!tex)return 'none';
  const e=byTexture.get(tex);
  const dispose=()=>{if(disposeFn)disposeFn(tex);else if(tex.dispose)tex.dispose();if((tex.isCompressedTexture&&!tex.mipmaps?.length)||!tex.image)tex.version=0;}; /*201 non-budgeted release bypassed simulation version0 Pe guard (disposeFn null)*/
  if(!e){dispose();return 'unregistered';}
  if(owner){const n=e.refs.get(owner)||0;if(n>1)e.refs.set(owner,n-1);else if(n===1)e.refs.delete(owner);} /* deep-local-106: one release ends one counted ref */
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
  refs:tex=>{const e=tex&&byTexture.get(tex);return e?[...e.refs.keys()]:[];}, /* deep-local-106 distinct owners */
  report:()=>({entries:byUrl.size,maxRefsPerTexture:MAX_REFS_PER_TEXTURE,textures:[...byUrl.values()].map(e=>({url:e.key,loaded:!!e.texture,refs:[...e.refs.keys()],refCounts:Object.fromEntries(e.refs)}))}) /* deep-local-103 */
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
 if(!rt||!Number.isFinite(rt.width)||!(rt.width>0)||!Number.isFinite(rt.height)||!(rt.height>0))return 0; /* deep-local-98: Infinity dims priced Infinity residency */
 const type=rt.texture&&rt.texture.type;
 const colour=type===1015?16:type===1016?8:4; /* THREE FloatType=1015, HalfFloatType=1016 */
 const faces=rt.isWebGLCubeRenderTarget?6:1;
 /* Polish33: MSAA targets (three's transmission target: samples 4,
    HalfFloat, mipmapped) also hold multisample colour+depth
    renderbuffers beside the resolved texture — the polish32 formula
    counted only the resolved texture, understating that target ~5x.
    samples/mipmaps absent (shadow maps, PMREM, fakes) = old formula. */
 const samples=Number.isFinite(rt.samples)&&rt.samples>0?Math.min(64,rt.samples):0; /* deep-local-98 */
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
 if(!Number.isFinite(width)||!(width>0)||!Number.isFinite(height)||!(height>0))return 0;
 const k=Number.isFinite(scale)&&scale>0?Math.min(8,scale):1; /* deep-local-98: scale Infinity priced Infinity */
 return renderTargetBytes({width:Math.max(1,Math.round(width*k)),height:Math.max(1,Math.round(height*k)),samples:4,texture:{type:1016,generateMipmaps:true}});
}
function drawingBufferBytes(width,height,samples){
 if(!Number.isFinite(width)||!(width>0)||!Number.isFinite(height)||!(height>0))return 0;
 const s=Number.isFinite(samples)&&samples>0?Math.min(64,samples):0; /* deep-local-98 */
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
  let n=0;const mips=tex.mipmaps.length>64?Array.prototype.slice.call(tex.mipmaps,0,64):tex.mipmaps; /* deep-local-98: unbounded mipmap walk */
  for(const m of mips){const d=m&&m.data;if(d&&Number.isFinite(d.byteLength||d.length))n+=d.byteLength||d.length||0;}
  if(n)return n;
 }
 const img=tex.image||(tex.source&&tex.source.data);
 if(!img||!Number.isFinite(img.width)||!(img.width>0)||!Number.isFinite(img.height)||!(img.height>0))return 0; /* deep-local-98 */
 if(img.data&&(img.data.byteLength||img.data.length))return img.data.byteLength||img.data.length;
 /* Decoded image/canvas/bitmap retained on CPU. A render-target
  * texture's image is a plain {width,height} with no src/tagName —
  * no CPU copy, correctly zero. */
 if(typeof img.src==='string'||img.tagName==='IMG'||img.tagName==='CANVAS'||img.tagName==='VIDEO')return img.width*img.height*4;
 if(typeof ImageBitmap!=='undefined'&&img instanceof ImageBitmap)return img.width*img.height*4;
 return 0;
}
/* deep-local-193 wider census + refraction buffer cap (pure):
 * - refractionScale: main drawing buffer stays native (3840x2160
 *   included); three's transmission/refraction target is capped at
 *   1920x1080 pixels. At 3840x2160 requested scale 1 (cinematic)
 *   becomes 0.5, target 1920x1080: transmissionTargetBytes falls
 *   486,604,800 -> 121,651,200 B (464.2 -> 116.0 MiB). Requested
 *   scale is never raised; invalid dims keep the request.
 * - backingExtraBytes: V8 ArrayBuffer backing retained beyond the
 *   counted views (subarray/oversized buffers), unique per buffer.
 * - shaderSourceBytes: unique shader/cache-key/onBeforeCompile
 *   source strings at UTF-16 upper bound 2 B/char, capped.
 * - cpuRetainedExtraBytes: CPU copies cpuImageBytes cannot see
 *   (cube/array texture faces retained beside the GPU upload). */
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
/* 195b RT/MSAA budget (pure). Base census: wider 835-859 MiB,
 * geometry 104, CPU images 31.3, render targets 38, MSAA extra
 * 49.2, shadow 8-32 MiB. The default framebuffer's SAMPLES are
 * fixed at context creation (antialias:true) and cannot be capped
 * afterwards without an RT pipeline or a context recreation, so
 * the budget caps the pixel count the samples multiply: a device
 * pixel ceiling (constrained 1080p, weak desktop 1440p, desktop
 * native 4K — never below the panel's native pixels at ratio 1 on
 * a 4K display, 193 rule) plus a residency factor that steps the
 * ratio down only while the wider census is over the device
 * threshold. Cinematic/QA/close views are exempt (no quality cut
 * close); the factor restores to 1 when residency falls. Shadow
 * depth and refraction targets resize on the same factor. */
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
 /* Quality floor: the governor's own 0.65 scale floor; a budget
  * still over at the floor is reported, not cut deeper. */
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
/* Shadow depth target on the residency factor: 2048 (32 MiB)
 * steps to 1024 (8 MiB) only under residency pressure on a
 * constrained/weak device; cinematic/QA/close keep authored size,
 * and a size at/below 1024 never grows. */
function shadowSize195(authored,opts){
 const size=Number.isFinite(authored)&&authored>0?Math.min(8192,Math.round(authored)):2048;
 if(!opts||typeof opts!=='object')return size;
 if(opts.cinematic||opts.qa||opts.close)return size;
 if(size<=1024)return size;
 /*196 wider over the 500 gate: shadow map 2048->1024 on any
  * device (Heavy pad shadow was 32 MiB vs F9 8; -24). Cinematic/
  * close exempt above; authored size returns under the gate. */
 if(Number(opts.widerMiB)>500)return 1024;
 return rtResidencyFactor195(opts)<1&&(opts.constrained||opts.weakDesktop)?1024:size;
}
/* Refraction target scale on the residency factor, still under
 * the 193 1080p pixel cap; gate-closed scale is the deferred
 * floor so a stray transmissive frame allocates small, and the
 * authored scale returns the frame the gate reopens. */
function refractionScale195(width,height,requested,opts){
 if(opts&&opts.allowed===false)return .25;
 const factor=rtResidencyFactor195(opts||{});
 return refractionScale(width,height,(Number.isFinite(requested)&&requested>0?requested:1)*factor);
}
/* deep-local-100 render residuals (local only, no stamp bump): the
 * deep-local-98 guard in app.js validates roots at render/compile,
 * but its epoch only moves on add/remove/attach, so (1) direct
 * children-array surgery after a validation rendered cyclic/shared
 * graphs until the 5 s revalidation, (2) a cycle created inside an
 * onBeforeRender/onAfterRender/onBeforeShadow/onAfterShadow callback
 * hung the in-flight THREE traversal before any next validation, and
 * (3) objects on the pre-bootstrap WebGPU THREE prototype (and
 * WebGL-prototype objects created before app.js loads) had no
 * add/attach prevention. This layer loads before both worlds' apps
 * (universe-runtime.js right after three.min.js; renderer-bootstrap.js
 * installs it on the WebGPU module before starting the world app):
 * - every children array seen by validation or add/attach gets a
 *   guarded Array prototype whose mutators (push/pop/shift/unshift/
 *   splice/sort/reverse/fill/copyWithin) bump a mutation epoch.
 *   Reads stay own-property fast paths: no Proxy, no children
 *   accessor, sane traversal untouched, no quality cut.
 * - WebGLRenderer/WebGPURenderer prototype render/compile/
 *   compileAsync validate roots first: O(1) epoch-cache hit when
 *   nothing mutated (<5 s), one iterative repair pass otherwise.
 *   app.js wrapRenderer98 wraps the instance on top of this.
 * - render callbacks wrap via prototype accessors; if the epoch
 *   moved during the callback, the rendered root (or topmost
 *   ancestor) is force-validated before THREE resumes traversal.
 * - add/attach refuse ancestor cycles / depth>1024 on both THREE
 *   prototypes; prototype patching is retroactive for objects
 *   created before install.
 * Residual, plainly: index assignment (kids[i]=x), kids.length=n,
 * delete kids[i] and whole-array replacement (node.children=[...])
 * do not bump the epoch; such graphs render until the 5 s
 * revalidation (or any instrumented mutation) repairs them, and a
 * callback creating a cycle only by such assignment is caught then,
 * not mid-traversal. Material onBeforeCompile gets no scene root,
 * so it is not wrapped. */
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
  instrumented.add(arr); /* frozen arrays refuse setPrototypeOf and
   * refuse surgery too, so one attempt is enough either way */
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
 /* sceneArg: index of the scene argument, or -1 to validate the
  * topmost ancestor of `this` (shadow callbacks get no scene). */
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
  const store=new WeakMap(); /* frozen-instance fallback only */
  try{
   Object.defineProperty(proto,name,{
    configurable:true,enumerable:false,
    get(){return store.has(this)?store.get(this):original;},
    set(fn){
     /* Per-instance accessor, not a WeakMap entry: delete restores
      * the prototype default and hasOwnProperty/enumerability match
      * stock assignment; reassignment re-wraps through the setter. */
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
 /* Descriptor-aware method patch: WebGPURenderer.compile is a
  * getter-only accessor on its Renderer base prototype, so plain
  * assignment throws (strict mode) and reading it binds the wrong
  * receiver. Shadow with an own data property; a getter original is
  * resolved per instance at call time, as stock access would. */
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
   /* Object callbacks: (renderer, scene, camera, ...) and scene's
    * own (renderer, scene, camera, target); shadow callbacks get
    * (renderer, object, camera, shadowCamera, ...), no scene. */
   installCallback(proto,'onBeforeRender',1);
   installCallback(proto,'onAfterRender',1);
   installCallback(proto,'onBeforeShadow',-1);
   installCallback(proto,'onAfterShadow',-1);
   try{Object.defineProperty(proto,'__renderGuard100',{value:true});}catch(e){}
   stats.prototypesPatched++;did=true;
  }
  /* BatchedMesh overrides onBeforeRender/onBeforeShadow on its own
   * prototype, which would shadow the Object3D accessor; patch it
   * too, keeping its internal method as the unassigned default. */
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
   /* Material onBeforeRender: (renderer, scene, camera, geometry,
    * object, group). */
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
 /* Browser: three.min.js (WebGL prototype) loads before this file,
  * so pre-app objects are covered from construction. Node / no
  * THREE global: no-op, callers install(T) explicitly. */
 try{install(root.THREE);}catch(e){}
 return guard;
})();
const api={createGovernor,governorStorageKey,configure,deviceProfile,integratedGPU,softwareGPU,mobile,renderGuard100,get constrained(){return !!device.constrained;},get weakDesktop(){return !!device.weakDesktop;},PLANETARY_TEXTURE_TIERS,effectiveTextureLimit,selectTextureTier,hiresTextureFile,effects:()=>exactQA?null:budget.get(),createResolutionGovernor,createGPUFrameGate,controller,eligible,createTextureQueue,createBaseTextureScheduler,BASE_TEX_PRIORITY,createSharedTextureRegistry,sharedTextures,sharedTextureKey,renderTargetBytes,shadowMapBytes,cpuImageBytes,transmissionTargetBytes,drawingBufferBytes,refractionScale,backingExtraBytes,shaderSourceBytes,cpuRetainedExtraBytes,REFRACTION_MAX_PIXELS193,RT_MAX_PIXELS195,rtResidencyFactor195,rtBudget195,shadowSize195,refractionScale195,promotionAllowed,queueTexture:(start,priority=BASE_TEX_PRIORITY.hires,opts)=>textures.request(start,priority,opts),cancelTexture:key=>textures.cancel(key),pumpTextures:()=>textures.pump(),terrainFetch,decodePixels,quality:()=>budget.get(),sample(fps,now,auto=true){budget.setPreset(auto?'auto':'cinematic',now);return budget.frame(1000/fps,now,'legacy');},report:()=>({quality:budget.get(),governor:budget.report(),device:{...device},texturePromotions:textures.report(),cache:{...metrics,maxEntries,maxEntryBytes:maxEntry,maxBytes:maxEntries*maxEntry,pendingCacheWrites,maxPendingCacheWrites,pendingWriteKeys:pendingWriteKeys.size},terrainWorker:{queued:workerQueue.length,inFlight:workerInFlight.size,pending:workerQueue.length+workerInFlight.size,maxPending:maxWorkerPending,maxInFlight:maxWorkerInFlight,mainDecodePending,maxMainDecodePending,mainDecodeTimeouts:metrics.mainDecodeTimeouts,brokenUntil:workerBrokenUntil||null},mobile}),
/* deep-local-81: shader/shadow/warmup/pose in universe-runtime-flight.js (Simulation only). */
_registerFlight(factory){Object.assign(api,factory());return api;}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseRuntime=api;
/* Node: auto-load sibling augment for full API (guidance pattern). */
if(typeof require==='function'&&typeof module!=='undefined'&&module.exports!==undefined){try{require('./universe-runtime-flight.js');}catch(e){if(!e||e.code!=='MODULE_NOT_FOUND')throw e;}}
})(typeof window==='undefined'?globalThis:window);
