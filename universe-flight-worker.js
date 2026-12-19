/* The same validated Falcon integrator runs off the render thread.
 * Deferred-crash item 13: snapshots are delta-encoded against the
 * previous snapshot this worker sent (top-level fields whose JSON
 * changed; first snapshot after init/promotion is full), and the
 * worker also serves as a checkpoint replica — 'checkpoint' jobs
 * advance the same mission without returning snapshots, so the
 * bridge can trim acknowledged history and promote this worker
 * on primary failure with only the pending batch to replay. */
const revision=self.location?.search||'';
importScripts(...['universe-sim.js','universe-draco.js','universe-falcon.js','universe-dragon-return.js'].map(path=>path+revision));
let mission=null,kind='falcon',lastSent=null,steps=0;
function deltaEncode(snap){
 const set={},del=[];
 for(const k of Object.keys(snap)){
  if(!lastSent||JSON.stringify(lastSent[k])!==JSON.stringify(snap[k]))set[k]=snap[k];
 }
 if(lastSent)for(const k of Object.keys(lastSent))if(!(k in snap))del.push(k);
 lastSent=snap;
 return {set,del};
}
self.onmessage=({data:m})=>{try{
 if(m.type==='init'){kind=m.kind||'falcon';mission=kind==='dragon'?self.UniverseDragonReturn.create(m.initial,m.options):self.UniverseFalcon.createMission(m.options);lastSent=null;steps=0;return;}
 if(m.type==='promote'){lastSent=null;return;}
 if(!mission)throw Error('Flight worker not initialized');
 if(m.type==='checkpoint'){
  for(const cmd of m.commands||[]){if(kind==='dragon')mission.controls(cmd);else mission.command(cmd);}
  let ran=0;
  for(let i=0;i<Math.min(120,m.count)&&!mission.done;i++){mission.step(kind==='dragon'?.2:.1);ran++;steps++;}
  self.postMessage({checkpoint:m.id,steps,ran});
  return;
 }
 if(m.type!=='advance')throw Error('Flight worker not initialized');
 for(const cmd of m.commands||[]){if(kind==='dragon')mission.controls(cmd);else mission.command(cmd);}
 const deltas=[];for(let i=0;i<Math.min(120,m.count)&&!mission.done;i++){const snap=mission.step(kind==='dragon'?.2:.1);steps++;deltas.push(deltaEncode({...snap,done:mission.done}));if(m.untilEvent&&(snap.events||[]).length>m.eventCount)break;}
 self.postMessage({id:m.id,deltas});
}catch(e){self.postMessage({id:m.id,checkpoint:m.type==='checkpoint'?m.id:undefined,error:String(e.message||e)});}};
