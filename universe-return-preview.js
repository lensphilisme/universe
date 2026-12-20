/* universe-return-preview.js — pre-flight return planning (Package 2,
 * item 9) and the warn-and-allow start assessment (item 4a). DOM-free.
 *
 * predictReturn() runs the SAME deterministic return solver headlessly
 * — the UniverseReturnProof pattern — with the user's chosen profile /
 * atmosphere / shield, from the live orbital state (or a 200 km
 * circular reference orbit when there is no flight state yet). No
 * second solver: the prediction is whatever the solver itself does.
 *
 * deep-local-93: that run is ~5.5k solver steps for the reference
 * orbit and measured ~190 ms of main thread in the handoff state —
 * one long frame exactly when separation/handoff needs the thread.
 * predictReturnAsync() runs the identical step sequence (same
 * STEP_S, same MAX_STEPS, same result construction — one shared
 * stepper core, no quality cut) in time-sliced chunks of
 * CHUNK_BUDGET_MS, yielding a macrotask turn between chunks so
 * rendering/input interleave. It is cancellable (AbortSignal-shaped
 * `signal`, an `isCurrent` predicate, or a scheduler handle) and
 * generation-guarded through createPreviewScheduler()/startPreview():
 * starting a newer preview supersedes the older one, which then
 * resolves null instead of a result, so a stale preview can never
 * overwrite a newer one. The synchronous predictReturn() stays as
 * the oracle/fallback; both are pinned numerically identical by
 * tests/deep-local-93-preview-async.test.mjs.
 *
 * assessReturnStart() is the Dragon-return gate as a pure function:
 * it never refuses a return that has a state to fly from — a
 * sub-orbital orbit or a missing V60 model only adds a warning.
 * The only thing that cannot start is a return with no state at all,
 * or one asked for while the Falcon is still flying (sequencing, not
 * a physics refusal: the return loop only runs after mission end).
 */
(function(root){'use strict';
var MAX_STEPS=40000,STEP_S=0.5;
/* Chunk budget: 4 ms leaves most of a 16.7 ms frame for the flight
 * render/physics at handoff; the ~190 ms run becomes ~48 slices.
 * The clock is checked after every solver step (performance.now()
 * is ~0.1 µs), so a chunk overshoots the budget by at most the one
 * step that crossed it — a single solver step is itself unbounded
 * in principle (measured p99 0.07 ms, max 2.7 ms desktop), which is
 * the honest floor on slice length. */
var CHUNK_BUDGET_MS=4;
var OUTCOME_LABELS={
 'sea-level-contact':'sea-level contact',
 'impact':'impact',
 'breakup':'thermal breakup',
 'thermal-breakup':'thermal breakup',
 'timeout':'no contact (timeout)'
};
function fmtDuration(s){
 if(!Number.isFinite(s)||s<0)return '?'; /* deep-local-101: negative printed '-30s' */
 if(s>=1e6)return s.toExponential(2)+'s'; /* deep-local-101: 309-digit minute wall */
 var total=Math.round(s),m=Math.floor(total/60),ss=total%60;
 return m>0?m+'m '+String(ss).padStart(2,'0')+'s':ss+'s';
}
/* One stepper core for both drivers: identical create/snapshot/step
 * sequence and identical result object, so sync and async cannot
 * drift numerically. `done` mirrors the old sync loop condition
 * (!m.done && steps<MAX_STEPS) exactly. */
function createRun(solver,initial,opts){
 var m=solver.create(initial,opts||{});
 var s=m.snapshot(),steps=0;
 return {
  get done(){return m.done||steps>=MAX_STEPS;},
  get steps(){return steps;},
  stepOnce:function(){s=m.step(STEP_S);steps++;},
  result:function(){
   return {
    outcome:s.failure==='thermal-breakup'?'breakup':s.phase,failure:s.failure||null, /* debris falls to impact; preview outcome stays breakup */done:m.done,
    durationS:s.t,peakHeatKwM2:s.peakHeatWm2/1000,
    heatLoadMJm2:s.heatLoadJm2/1e6,shieldRemaining:s.shieldRemaining,
    stain:s.stain,suborbital:!!s.suborbital,
    touchdownSpeedMps:s.speedRel,events:s.events,
    /* deep-local-93 heavy-entry venting, predicted by the
     * same solver guidance flies. */
    ventedKg:s.ventedKg||0,entryMassKg:s.entryMassKg,
    entryMassWarning:s.entryMassWarning||null
   };
  }
 };
}
function predictReturn(solver,initial,opts){
 var run=createRun(solver,initial,opts);
 while(!run.done)run.stepOnce();
 return run.result();
}
function defaultNow(){
 return (typeof performance!=='undefined'&&performance&&
  typeof performance.now==='function')
  ?performance.now():Date.now();
}
/* One macrotask turn between chunks. MessageChannel rather than
 * setTimeout: nested timers clamp to 4 ms in browsers, which would
 * add ~4 ms of dead wall time per chunk (~48 chunks); a channel
 * message is not clamped and is not throttled in a hidden tab
 * (same choice as universe-ephemeris.js yieldTurn). */
function defaultYieldTurn(){
 return new Promise(function(resolve){
  if(typeof MessageChannel!=='undefined'){
   var channel=new MessageChannel();
   channel.port1.onmessage=function(){
    if(channel.port1.close)channel.port1.close();
    if(channel.port2.close)channel.port2.close();
    resolve();
   };
   channel.port2.postMessage(0);
  }else setTimeout(resolve,0);
 });
}
/* Chunked async preview. Resolves the same result object as
 * predictReturn(), or null when cancelled/superseded (checked
 * before the solver is even created, at every chunk boundary,
 * after every yield, and once more after the final chunk — a run
 * superseded during its last chunk still resolves null). Solver
 * errors reject, exactly as the sync version throws; a caller
 * guarding on generation should ignore rejections from stale runs.
 *
 * control (all optional, injectable for tests):
 *  budgetMs  slice budget; finite >=0, else CHUNK_BUDGET_MS.
 *            0 still makes progress: every chunk runs >=1 step.
 *  now       clock, ms. Default performance.now()/Date.now().
 *  yieldTurn () => Promise, awaited between chunks. If it never
 *            resolves the preview promise never settles.
 *  signal    AbortSignal-shaped {aborted}; polled per chunk
 *            (<= one slice of latency), no listener needed.
 *  isCurrent () => boolean; false means superseded.
 *  onChunk   ({chunks,steps,done,elapsedMs}) after each chunk;
 *            throwing rejects the preview.
 * The first chunk runs synchronously in the caller's task, bounded
 * by the budget counted from entry (solver create+snapshot included
 * in that first slice), so a caller pays at most one slice. */
async function predictReturnAsync(solver,initial,opts,control){
 control=control||{};
 var budgetMs=(Number.isFinite(control.budgetMs)&&control.budgetMs>=0)
  ?control.budgetMs:CHUNK_BUDGET_MS;
 var nowFn=typeof control.now==='function'?control.now:defaultNow;
 var yieldFn=typeof control.yieldTurn==='function'
  ?control.yieldTurn:defaultYieldTurn;
 var signal=control.signal||null;
 var isCurrent=typeof control.isCurrent==='function'?control.isCurrent:null;
 var onChunk=typeof control.onChunk==='function'?control.onChunk:null;
 function stale(){
  return !!((signal&&signal.aborted)||(isCurrent&&!isCurrent()));
 }
 if(stale())return null;
 var chunkStart=nowFn(); /* first slice includes create+snapshot */
 var run=createRun(solver,initial,opts);
 var chunks=0;
 while(!run.done){
  if(chunks>0&&stale())return null;
  do{run.stepOnce();}while(!run.done&&nowFn()-chunkStart<budgetMs);
  chunks++;
  if(onChunk)onChunk({chunks:chunks,steps:run.steps,done:run.done,
   elapsedMs:nowFn()-chunkStart});
  if(!run.done){
   if(stale())return null;
   await yieldFn();
   if(stale())return null;
   chunkStart=nowFn();
  }
 }
 if(stale())return null;
 return run.result();
}
/* Generation guard: each start() bumps the generation, so any
 * earlier unfinished run is stale and resolves null at its next
 * boundary (or after its final chunk) instead of delivering.
 * handle.cancel() cancels just that run; scheduler.cancel()
 * cancels whatever is current. A caller-supplied control.isCurrent
 * is ANDed with the generation check. */
function createPreviewScheduler(){
 var generation=0,active=null;
 function start(solver,initial,opts,control){
  control=control||{};
  var gen=++generation,cancelled=false;
  var extraCurrent=typeof control.isCurrent==='function'
   ?control.isCurrent:null;
  var merged={},k;
  for(k in control)if(Object.prototype.hasOwnProperty.call(control,k))merged[k]=control[k]; /* deep-local-101: inherited control keys copied */
  merged.isCurrent=function(){
   return !cancelled&&gen===generation&&(!extraCurrent||extraCurrent());
  };
  var handle={
   generation:gen,
   cancel:function(){cancelled=true;},
   get cancelled(){return cancelled||gen!==generation;}
  };
  handle.promise=predictReturnAsync(solver,initial,opts,merged);
  active=handle;
  return handle;
 }
 function cancel(){
  generation++;
  if(active)active.cancel();
 }
 return {
  start:start,cancel:cancel,
  get generation(){return generation;},
  get active(){return active;}
 };
}
/* Shared scheduler for the single Return Lab preview slot. */
var sharedScheduler=createPreviewScheduler();
function assessReturnStart(snap,modelLoaded,missionDone){
 if(missionDone===false)
  return {canStart:false,warnings:['Falcon still flying — the return starts when the mission ends.']};
 if(!snap||!Array.isArray(snap.position)||!Array.isArray(snap.velocity)||
    snap.position.length!==3||snap.velocity.length!==3||
    !snap.position.concat(snap.velocity).every(Number.isFinite)||
    !(Math.hypot(snap.position[0],snap.position[1],snap.position[2])>0))
  return {canStart:false,warnings:['No flight state yet — fly the Falcon first. There is nothing to return from.']}; /* deep-local-101: zero position read as a returnable state */
 var warnings=[];
 if(!snap.orbit||typeof snap.orbit.periapsisAltitude!=='number'||
    !(snap.orbit.periapsisAltitude>=140000)) /* deep-local-101: string periapsis coerced clean */
  warnings.push('returning from a sub-orbital / unstable orbit — this will likely fail');
 if(!modelLoaded)
  warnings.push('V60 model not loaded — the capsule visual will be missing, the physics still flies');
 return {canStart:true,warnings:warnings};
}
function formatPreview(pred,sourceNote){
 if(!pred||typeof pred!=='object')return 'Preview unavailable — no prediction yet.'; /* deep-local-101: null preview threw */
 /* deep-local-101: outcome 'constructor' read the inherited
  * Object function as its label and printed its source. */
 var label=Object.prototype.hasOwnProperty.call(OUTCOME_LABELS,pred.outcome)
  ?OUTCOME_LABELS[pred.outcome]
  :(typeof pred.outcome==='string'&&pred.outcome?pred.outcome.slice(0,64):'unknown outcome');
 /* deep-local-91: a NaN solver field printed 'NaN kW/m²' /
  * threw on undefined.toFixed; unknown reads as '?'. */
 var num=function(v,f){return Number.isFinite(v)?f(v):'?';};
 var text='Preview ('+(typeof sourceNote==='string'&&sourceNote?sourceNote.slice(0,80):'chosen settings')+', auto chutes): expected '+label+ /* deep-local-101 */
  ' in '+fmtDuration(pred.durationS)+
  ' · peak heat '+num(pred.peakHeatKwM2,function(v){return Math.round(v);})+' kW/m²'+
  ' · dose '+num(pred.heatLoadMJm2,function(v){return v.toFixed(0);})+' MJ/m²'+
  ' · shield '+num(pred.shieldRemaining,function(v){return Math.round(v*100);})+'% left';
 if(pred.suborbital)text+=' · from a sub-orbital state';
 if(Number.isFinite(pred.ventedKg)&&pred.ventedKg>0)text+=' · vented '+
  (pred.ventedKg>=1e15?pred.ventedKg.toExponential(2):Math.round(pred.ventedKg))+
  ' kg excess propellant before entry (entry mass '+
  (Number.isFinite(pred.entryMassKg)?Math.round(pred.entryMassKg):'?')+
  ' kg, parachute envelope)'; /* deep-local-101: Infinity/NaN vent text */
 else if(typeof pred.entryMassWarning==='string'&&pred.entryMassWarning)
  text+=' · ⚠ '+pred.entryMassWarning.slice(0,300);
 if(typeof pred.failure==='string'&&pred.failure)
  text='⚠ Predicted '+pred.failure.slice(0,64)+' — '+text;
 return text;
}
/* deep-local-115: the return target is the LIVE ship state, every
 * frame. The preview used launchState.snap.position, which freezes
 * at orbit handoff (deep-local-109: owner t583/alt197 while guidance
 * elapsed 15681) — so "from current orbit" priced the handoff orbit
 * forever, however far the ship had since flown, burned or decayed.
 * liveReturnTarget() prefers the physical-transfer state converted
 * to Earth-relative coordinates at call time, falls back to the
 * mission snapshot only pre-handoff, then to the reference orbit.
 * Pure + allocation-light: safe to call per frame; the solver
 * preview itself stays throttled by previewDue(). */
function _vec3(a){return Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)?a:null;}
function liveReturnTarget(input){
 input=input||{};
 var st=input.transferState||null;
 var p=st?_vec3(st.p):null,v=st?_vec3(st.v):null;
 var ep=_vec3(input.earthPosition),ev=_vec3(input.earthVelocity);
 if(p&&v&&ep&&ev){
  var rel=[p[0]-ep[0],p[1]-ep[1],p[2]-ep[2]];
  var relV=[v[0]-ev[0],v[1]-ev[1],v[2]-ev[2]];
  if(Math.hypot(rel[0],rel[1],rel[2])>0)
   return {initial:{position:rel,velocity:relV},source:'from current orbit',
    live:true,elapsedS:Number.isFinite(st.elapsed)?st.elapsed:null};
 }
 var snap=input.snap||null;
 if(snap&&_vec3(snap.position)&&_vec3(snap.velocity)&&
    Math.hypot(snap.position[0],snap.position[1],snap.position[2])>0)
  return {initial:{position:snap.position.slice(),velocity:snap.velocity.slice()},
   source:'from current orbit',live:false,
   elapsedS:Number.isFinite(snap.t)?snap.t:null};
 var ref=input.reference||null;
 if(ref&&_vec3(ref.position)&&_vec3(ref.velocity))
  return {initial:{position:ref.position.slice(),velocity:ref.velocity.slice()},
   source:'200 km circular reference orbit',live:false,elapsedS:null};
 return null;
}
/* Material-change key for throttling the solver preview while the
 * target itself refreshes every frame: 25 km position / 25 m/s
 * velocity buckets plus the settings string. A burn, decay or
 * plane change crosses a bucket and reprices; coasting in a stable
 * orbit does not rerun a 40k-step solver every frame. */
function returnTargetKey(target,settingsKey){
 if(!target||!target.initial)return null;
 var p=target.initial.position,v=target.initial.velocity;
 return [target.source,settingsKey||'',
  Math.round(p[0]/25000),Math.round(p[1]/25000),Math.round(p[2]/25000),
  Math.round(v[0]/25),Math.round(v[1]/25),Math.round(v[2]/25)].join('|');
}
function previewDue(prevKey,nextKey,nowMs,lastRunMs,panelOpen,hasPreview){
 if(!nextKey)return false;
 if(prevKey===nextKey&&hasPreview)return false;
 if(!panelOpen&&hasPreview)return false; /* closed panel: target tracked, solver not rerun */
 if(Number.isFinite(lastRunMs)&&Number.isFinite(nowMs)&&nowMs-lastRunMs<2000&&hasPreview)return false;
 return true;
}
var api={predictReturn:predictReturn,predictReturnAsync:predictReturnAsync,
 liveReturnTarget:liveReturnTarget,returnTargetKey:returnTargetKey,
 previewDue:previewDue,
 createPreviewScheduler:createPreviewScheduler,
 startPreview:function(solver,initial,opts,control){
  return sharedScheduler.start(solver,initial,opts,control);
 },
 cancelPreview:function(){sharedScheduler.cancel();},
 assessReturnStart:assessReturnStart,
 formatPreview:formatPreview,MAX_STEPS:MAX_STEPS,STEP_S:STEP_S,
 CHUNK_BUDGET_MS:CHUNK_BUDGET_MS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.UniverseReturnPreview=api;
})(typeof window!=='undefined'?window:globalThis);
