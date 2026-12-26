




















(function(root){'use strict';
function create(options,{factory=()=>new Worker(root.UniverseBuild.versionedUrl('universe-flight-worker.js',root.location.href)),solver=root.UniverseFalcon,timeoutMs=20000,kind='falcon',initial=null,checkpointLagCap=8,replaySliceSteps=60}={}){







 timeoutMs=Number.isFinite(timeoutMs)&&timeoutMs>0?Math.max(100,Math.min(120000,timeoutMs)):20000;
 checkpointLagCap=Number.isFinite(checkpointLagCap)&&checkpointLagCap>=1?Math.min(1024,Math.floor(checkpointLagCap)):8;
 replaySliceSteps=Number.isFinite(replaySliceSteps)&&replaySliceSteps>=1?Math.min(600,Math.floor(replaySliceSteps)):60;
 const dt=kind==='dragon'?.2:.1;
 const build=()=>kind==='dragon'?solver.create(initial,options):solver.createMission(options);
 const apply=(mission,cmd)=>kind==='dragon'?mission.controls(cmd):mission.command(cmd);
 if(!solver||typeof (kind==='dragon'?solver.create:solver.createMission)!=='function')throw Error('Flight solver unavailable');
 const opts={...options};
 let local=build(),latest=local.snapshot(),worker=null,checkpoint=null,pending=null,closed=false,failed=false,promoted=false,recovering=false;
 let sequence=0,commands=[],history=[],replayLog=[],ready=[],skip=false,steps=0;
 let count=0,failures=0,checkpointSteps=0,deltaFields=0,fullFields=0,deltaBase={};
 let replayDroppedJobs=0,replayDroppedSteps=0,replayTruncated=false;
 let replayQueue=null,replayJob=null,replayLeft=0,replayDeliver=false;
 function accept(snaps){for(const snap of snaps){latest=snap;ready.push(snap);steps++;}if(skip&&(latest.events?.length!==count||latest.done))skip=false;}
 function applyDelta(delta){




  const set=delta&&typeof delta==='object'&&delta.set&&typeof delta.set==='object'&&!Array.isArray(delta.set)?delta.set:{};
  const snap={...deltaBase,...set};
  for(const k of (Array.isArray(delta&&delta.del)?delta.del.slice(0,1024):[]))delete snap[k];
  deltaBase=snap;
  deltaFields+=Object.keys(set).length;
  fullFields+=Object.keys(snap).length;
  return snap;
 }











 function pushReplay(job){
  const entry={...job,commands:job.commands.slice()};
  const last=replayLog[replayLog.length-1];
  if(last&&!last.commands.length&&!entry.commands.length&&!last.untilEvent&&!entry.untilEvent){last.count+=entry.count;return;}
  replayLog.push(entry);
  if(replayLog.length>2000){const dropped=replayLog.splice(0,replayLog.length-2000);for(const d of dropped){replayDroppedJobs++;replayDroppedSteps+=d.count;}}
 }
 function runLocal(job){for(const cmd of job.commands)apply(local,cmd);const snaps=[];for(let i=0;i<job.count&&!local.done;i++){const snap={...local.step(dt),done:local.done};snaps.push(snap);if(job.untilEvent&&(snap.events||[]).length>job.eventCount)break;}return snaps;}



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
  worker=null;checkpoint=null;
  if(replayDroppedJobs>0){replayTruncated=true;failed=true;recovering=false;history=[];return;}
  recovering=true;
  local=build();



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
   const m=e&&e.data;
   if(!m||typeof m!=='object'){pending={job:pending?pending.job:null,timer:null};if(pending.job)fallback();else pending=null;return;}
   if(m.error){fallback();return;}
   if(!pending||m.id!==pending.job.id)return;
   const job=pending.job;clearTimeout(pending.timer);pending=null;
   const deltas=m.deltas||m.snapshots;
   if(!Array.isArray(deltas)||deltas.length>job.count){pending={job,timer:null};fallback();return;}
   const snaps=m.deltas?deltas.map(applyDelta):deltas;
   pushReplay(job);
   if(checkpoint){history.push(job);sendCheckpoint(job,snaps.length);}
   accept(snaps);
  };
  w.onerror=()=>{if(w===worker)fallback();};
  w.onmessageerror=()=>{if(w===worker)fallback();};
 }
 function wireCheckpoint(w){
  w.onmessage=e=>{
   if(closed||w!==checkpoint)return;
   const m=e&&e.data;
   if(!m||typeof m!=='object')return;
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
   if(root.UniverseRuntime?.constrained)throw Error('constrained: no checkpoint replica');
   checkpoint=factory();wireCheckpoint(checkpoint);
   checkpoint.postMessage({type:'init',options:opts,kind,initial});
  }catch(e){checkpoint=null;}
  local=null;
 }catch(e){worker=null;checkpoint=null;failed=true;}
 function submit(n){
  if(closed||pending||recovering||replayTruncated||api.done||!(n>=1))return 0;
  if(ready.length>=8192)return 0;


  if(worker&&checkpoint&&history.length>=checkpointLagCap)return 0;
  const job={type:'advance',id:++sequence,count:Math.max(1,Math.min(120,Math.floor(n))),commands:commands.splice(0),untilEvent:skip,eventCount:count};
  if(worker){pending={job,timer:setTimeout(fallback,timeoutMs)};try{worker.postMessage(job);}catch(e){fallback();}}
  else{
   if(!local)local=build();
   accept(runLocal(job));
  }
  return job.count;
 }






 function queueCommand(cmd){
  if(closed||api.done||!cmd||typeof cmd!=='object'||Array.isArray(cmd))return;
  const last=commands[commands.length-1];
  const keys=Object.keys(cmd);
  if(last&&keys.length===Object.keys(last).length&&keys.every(k=>last[k]===cmd[k]))return;
  if(commands.length>=1024)commands.splice(0,commands.length-1023);
  commands.push({...cmd});
 }
 const api={get t(){return latest.t;},get done(){return latest.done??(local?.done||false);},get events(){return latest.events||[];},get busy(){return !!pending||recovering;},get skipping(){return skip;},snapshot:()=>latest,command:queueCommand,controls:queueCommand,advance:submit,drain(fn){const batch=ready;ready=[];if(typeof fn==='function')for(const snap of batch)fn(snap);return batch.length;}  ,skipToEvent(){if(!api.done){skip=true;count=api.events.length;}},dispose(){closed=true;clearTimeout(pending?.timer);try{worker?.terminate();}catch(e){}try{checkpoint?.terminate();}catch(e){}pending=null;ready=[];history=[];replayLog=[];commands=[];},report:()=>({kind,stepSeconds:dt,backend:replayTruncated?'replay-truncated':recovering?'recovering-sliced-replay':worker?(promoted?'checkpoint-promoted':'worker'):'main-thread-replay',pending:!!pending,recovering,steps,queuedSnapshots:ready.length,failures,skipping:skip,historyJobs:history.length,replayLogJobs:replayLog.length,replayDroppedJobs,replayDroppedSteps,replayTruncated,checkpointLagCap,checkpointSteps,checkpointAlive:!!checkpoint,deltaFields,fullFields})};
 return api;
}
const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseFlightWorker=api;
})(typeof window!=='undefined'?window:globalThis);
