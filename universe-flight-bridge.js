/* Authoritative fixed-step Falcon solver in a dedicated worker.
 * The main thread consumes ordered snapshots; it never estimates forces.
 * A single outstanding batch bounds memory and supplies backpressure.
 * On worker failure replay acknowledged operations with the same solver.
 */
(function(root){'use strict';
function create(options,{factory=()=>new Worker(new URL('universe-flight-worker.js',root.location.href)),solver=root.UniverseFalcon,timeoutMs=20000,kind='falcon',initial=null}={}){
 const dt=kind==='dragon'?.2:.1;
 const build=()=>kind==='dragon'?solver.create(initial,options):solver.createMission(options);
 const apply=(mission,cmd)=>kind==='dragon'?mission.controls(cmd):mission.command(cmd);
 if(!solver||typeof (kind==='dragon'?solver.create:solver.createMission)!=='function')throw Error('Flight solver unavailable');
 const opts={...options};let local=build(),latest=local.snapshot(),worker=null,pending=null,closed=false,failed=false,sequence=0,commands=[],history=[],ready=[],skip=false,steps=0;
 let count=0,failures=0;
 function accept(snaps){for(const snap of snaps){latest=snap;ready.push(snap);steps++;}if(skip&&(latest.events?.length!==count||latest.done))skip=false;}
 function runLocal(job){for(const cmd of job.commands)apply(local,cmd);const snaps=[];for(let i=0;i<job.count&&!local.done;i++){const snap={...local.step(dt),done:local.done};snaps.push(snap);if(job.untilEvent&&(snap.events||[]).length>job.eventCount)break;}return snaps;}
 function fallback(){if(closed||failed)return;failed=true;failures++;worker?.terminate();worker=null;
  // Replay only acknowledged batches, then execute the unacknowledged
  // batch exactly once. Commands are stored in original order.
  local=build();for(const job of history)runLocal(job);
  if(pending){const job=pending.job;clearTimeout(pending.timer);pending=null;const snaps=runLocal(job);accept(snaps);}history=[];
 }
 try{worker=factory();worker.onmessage=e=>{if(closed||failed)return;const m=e.data;if(m.error){fallback();return;}if(!pending||m.id!==pending.job.id)return;const job=pending.job;clearTimeout(pending.timer);pending=null;
  if(!Array.isArray(m.snapshots)||m.snapshots.length>job.count){pending={job,timer:null};fallback();return;}
  history.push(job);accept(m.snapshots);
 };worker.onerror=fallback;worker.onmessageerror=fallback;worker.postMessage({type:'init',options:opts,kind,initial});}catch{fallback();}
 function submit(n){if(closed||pending||api.done||n<1)return 0;const job={type:'advance',id:++sequence,count:Math.max(1,Math.min(120,Math.floor(n))),commands:commands.splice(0),untilEvent:skip,eventCount:count};
  if(worker){pending={job,timer:setTimeout(fallback,timeoutMs)};try{worker.postMessage(job);}catch{fallback();}}
  else accept(runLocal(job));
  return job.count;
 }
 const api={get t(){return latest.t;},get done(){return latest.done??(local?.done||false);},get events(){return latest.events||[];},get busy(){return !!pending;},get skipping(){return skip;},snapshot:()=>latest,command(cmd){if(!closed)commands.push({...cmd});},controls(cmd){if(closed)return;const last=commands[commands.length-1];if(last&&Object.keys(cmd).every(k=>last[k]===cmd[k])&&Object.keys(last).length===Object.keys(cmd).length)return;commands.push({...cmd});},advance:submit,drain(fn){const batch=ready;ready=[];for(const snap of batch)fn(snap);return batch.length;},skipToEvent(){if(!api.done){skip=true;count=api.events.length;}},dispose(){closed=true;clearTimeout(pending?.timer);worker?.terminate();pending=null;ready=[];history=[];commands=[];},report:()=>({kind,stepSeconds:dt,backend:worker?'worker':'main-thread-replay',pending:!!pending,steps,queuedSnapshots:ready.length,failures,skipping:skip})};
 return api;
}
const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.UniverseFlightWorker=api;
})(typeof window!=='undefined'?window:globalThis);