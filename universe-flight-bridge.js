/* Authoritative fixed-step Falcon solver in a dedicated worker.
 * The main thread consumes ordered snapshots; it never estimates forces.
 * A single outstanding batch bounds memory and supplies backpressure.
 *
 * Deferred-crash item 13 — checkpoint + trim + delta + bounded
 * replay, replacing duplicate-local-mission + untrimmed history +
 * all-history main-thread replay:
 *  - A checkpoint worker replica advances every acknowledged
 *    batch off-thread; history trims as checkpoints land, and
 *    submission backpressures if checkpoint lag exceeds the cap,
 *    so retained history is bounded by construction.
 *  - Snapshots arrive delta-encoded (changed top-level fields);
 *    the bridge reconstructs the identical full snapshot.
 *  - On primary failure the checkpoint worker is promoted and
 *    only the unacknowledged batch replays (queued behind any
 *    checkpoint jobs already in flight to it, in order).
 *  - If no checkpoint survives, fallback replay is time-sliced
 *    (bounded steps per tick, busy meanwhile) instead of one
 *    synchronous all-history block on the render thread.
 * The local mission is built only for the synchronous initial
 * snapshot, then dropped while workers are alive. */
(function(root){'use strict';
function create(options,{factory=()=>new Worker(new URL('universe-flight-worker.js?v='+encodeURIComponent(root.UniverseBuild?.stamp||'2026-12-19-deep-local-41'),root.location.href)),solver=root.UniverseFalcon,timeoutMs=20000,kind='falcon',initial=null,checkpointLagCap=8,replaySliceSteps=60}={}){
 const dt=kind==='dragon'?.2:.1;
 const build=()=>kind==='dragon'?solver.create(initial,options):solver.createMission(options);
 const apply=(mission,cmd)=>kind==='dragon'?mission.controls(cmd):mission.command(cmd);
 if(!solver||typeof (kind==='dragon'?solver.create:solver.createMission)!=='function')throw Error('Flight solver unavailable');
 const opts={...options};
 let local=build(),latest=local.snapshot(),worker=null,checkpoint=null,pending=null,closed=false,failed=false,promoted=false,recovering=false;
 let sequence=0,commands=[],history=[],replayLog=[],ready=[],skip=false,steps=0;
 let count=0,failures=0,checkpointSteps=0,deltaFields=0,fullFields=0,deltaBase={};
 let replayQueue=null,replayJob=null,replayLeft=0,replayDeliver=false;
 function accept(snaps){for(const snap of snaps){latest=snap;ready.push(snap);steps++;}if(skip&&(latest.events?.length!==count||latest.done))skip=false;}
 function applyDelta(delta){
  const snap={...deltaBase,...delta.set};
  for(const k of delta.del||[])delete snap[k];
  deltaBase=snap;
  deltaFields+=Object.keys(delta.set||{}).length;
  fullFields+=Object.keys(snap).length;
  return snap;
 }
 function runLocal(job){for(const cmd of job.commands)apply(local,cmd);const snaps=[];for(let i=0;i<job.count&&!local.done;i++){const snap={...local.step(dt),done:local.done};snaps.push(snap);if(job.untilEvent&&(snap.events||[]).length>job.eventCount)break;}return snaps;}
 /* Bounded sliced replay: at most replaySliceSteps integrator
  * steps per tick; acknowledged batches replay silently to
  * rebuild state, the pending batch delivers its snapshots. */
 function pumpReplay(){
  if(closed||!recovering)return;
  let budget=replaySliceSteps;
  while(budget>0){
   if(!replayJob){
    replayJob=replayQueue.shift()||null;
    if(!replayJob){
     recovering=false;failed=true;history=[];
     return;
    }
    for(const cmd of replayJob.commands)apply(local,cmd);
    replayLeft=replayJob.count;
    replayDeliver=replayQueue.length===0&&replayJob.deliver;
   }
   if(replayLeft<=0||local.done){replayJob=null;continue;}
   const snap={...local.step(dt),done:local.done};
   replayLeft--;budget--;
   if(replayDeliver)accept([snap]);
   if(replayJob.untilEvent&&(snap.events||[]).length>replayJob.eventCount)replayJob=null;
  }
  setTimeout(pumpReplay,0);
 }
 function startSlicedReplay(pendingJob){
  recovering=true;worker=null;checkpoint=null;
  local=build();
  /* Compact command/batch log (no snapshots) is the last-resort
   * sliced-replay source if both workers die; checkpoint history
   * itself trims as checkpoints land. */
  replayQueue=replayLog.map(job=>({...job,deliver:false}));
  if(pendingJob)replayQueue.push({...pendingJob,deliver:true});
  history=[];replayJob=null;
  setTimeout(pumpReplay,0);
 }
 function fallback(){
  if(closed||failed||recovering)return;
  failures++;
  const pendingJob=pending?pending.job:null;
  if(pending){clearTimeout(pending.timer);pending=null;}
  try{worker?.terminate();}catch(e){}
  worker=null;
  if(checkpoint&&!promoted){
   /* Promote the checkpoint replica: acknowledged history is
    * already advanced there (or queued in order), so only the
    * unacknowledged batch runs — bounded replay by design. */
   worker=checkpoint;checkpoint=null;promoted=true;history=[];
   deltaBase={};
   try{worker.postMessage({type:'promote'});}catch(e){}
   wireWorker(worker);
   if(pendingJob){
    pending={job:pendingJob,timer:setTimeout(fallback,timeoutMs)};
    try{worker.postMessage(pendingJob);}catch(e){pending=null;startSlicedReplay(pendingJob);}
   }
   return;
  }
  startSlicedReplay(pendingJob);
 }
 function sendCheckpoint(job,ackedSteps){
  if(!checkpoint)return;
  try{checkpoint.postMessage({type:'checkpoint',id:job.id,count:ackedSteps,commands:job.commands});}
  catch(e){try{checkpoint.terminate();}catch(_){}checkpoint=null;}
 }
 function wireWorker(w){
  w.onmessage=e=>{
   if(closed||failed||recovering||w!==worker)return;
   const m=e.data;
   if(m.error){fallback();return;}
   if(!pending||m.id!==pending.job.id)return;
   const job=pending.job;clearTimeout(pending.timer);pending=null;
   const deltas=m.deltas||m.snapshots;
   if(!Array.isArray(deltas)||deltas.length>job.count){pending={job,timer:null};fallback();return;}
   const snaps=m.deltas?deltas.map(applyDelta):deltas;
   replayLog.push(job);if(replayLog.length>2000)replayLog.splice(0,replayLog.length-2000); /* batch235 cap */
   if(checkpoint){history.push(job);sendCheckpoint(job,snaps.length);}
   accept(snaps);
  };
  w.onerror=()=>{if(w===worker)fallback();};
  w.onmessageerror=()=>{if(w===worker)fallback();};
 }
 function wireCheckpoint(w){
  w.onmessage=e=>{
   if(closed||w!==checkpoint)return;
   const m=e.data;
   if(m.error){try{w.terminate();}catch(_){}if(checkpoint===w)checkpoint=null;return;}
   if(m.checkpoint!=null){
    checkpointSteps=m.steps||checkpointSteps;
    history=history.filter(job=>job.id>m.checkpoint);
   }
  };
  w.onerror=()=>{if(checkpoint===w){try{w.terminate();}catch(_){}checkpoint=null;}};
  w.onmessageerror=w.onerror;
 }
 try{
  worker=factory();wireWorker(worker);
  worker.postMessage({type:'init',options:opts,kind,initial});
  try{
   if(root.UniverseRuntime?.constrained)throw Error('constrained: no checkpoint replica'); /* batch208 */
   checkpoint=factory();wireCheckpoint(checkpoint);
   checkpoint.postMessage({type:'init',options:opts,kind,initial});
  }catch(e){checkpoint=null;}
  local=null; /* duplicate local mission dropped; checkpoint replica owns redundancy */
 }catch(e){worker=null;checkpoint=null;failed=true;}
 function submit(n){
  if(closed||pending||recovering||api.done||n<1)return 0;
  /* Checkpoint-lag backpressure: retained history (and thus
   * worst-case replay) stays bounded even at high warp. */
  if(worker&&checkpoint&&history.length>=checkpointLagCap)return 0;
  const job={type:'advance',id:++sequence,count:Math.max(1,Math.min(120,Math.floor(n))),commands:commands.splice(0),untilEvent:skip,eventCount:count};
  if(worker){pending={job,timer:setTimeout(fallback,timeoutMs)};try{worker.postMessage(job);}catch(e){fallback();}}
  else{
   if(!local)local=build();
   accept(runLocal(job));
  }
  return job.count;
 }
 const api={get t(){return latest.t;},get done(){return latest.done??(local?.done||false);},get events(){return latest.events||[];},get busy(){return !!pending||recovering;},get skipping(){return skip;},snapshot:()=>latest,command(cmd){if(!closed)commands.push({...cmd});},controls(cmd){if(closed)return;const last=commands[commands.length-1];if(last&&Object.keys(cmd).every(k=>last[k]===cmd[k])&&Object.keys(last).length===Object.keys(cmd).length)return;commands.push({...cmd});},advance:submit,drain(fn){const batch=ready;ready=[];for(const snap of batch)fn(snap);return batch.length;},skipToEvent(){if(!api.done){skip=true;count=api.events.length;}},dispose(){closed=true;clearTimeout(pending?.timer);try{worker?.terminate();}catch(e){}try{checkpoint?.terminate();}catch(e){}pending=null;ready=[];history=[];replayLog=[];commands=[];},report:()=>({kind,stepSeconds:dt,backend:recovering?'recovering-sliced-replay':worker?(promoted?'checkpoint-promoted':'worker'):'main-thread-replay',pending:!!pending,recovering,steps,queuedSnapshots:ready.length,failures,skipping:skip,historyJobs:history.length,replayLogJobs:replayLog.length,checkpointLagCap,checkpointSteps,checkpointAlive:!!checkpoint,deltaFields,fullFields})};
 return api;
}
const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseFlightWorker=api;
})(typeof window!=='undefined'?window:globalThis);
