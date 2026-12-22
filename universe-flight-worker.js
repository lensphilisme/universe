/* The same validated Falcon integrator runs off the render thread.
 * Deferred-crash item 13: snapshots are delta-encoded against the
 * previous snapshot this worker sent (top-level fields whose JSON
 * changed; first snapshot after init/promotion is full), and the
 * worker also serves as a checkpoint replica — 'checkpoint' jobs
 * advance the same mission without returning snapshots, so the
 * bridge can trim acknowledged history and promote this worker
 * on primary failure with only the pending batch to replay. */
const revision=self.location?.search||'';
importScripts(...['universe-spine.js','universe-plumes.js','universe-entry-aero.js','universe-cutaway.js','universe-sim.js','universe-components.js','universe-draco.js','universe-falcon.js','universe-dragon-return.js'].map(path=>path+revision)); /* deep-local-159 spine constants for components/draco/falcon */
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
 /* deep-local-98: a null/scalar message threw in the catch
  * itself (m.id) and killed the worker handler; a huge commands
  * array iterated without bound. Malformed = error reply. */
 if(!m||typeof m!=='object')throw Error('Flight worker bad message');
 const cmds=Array.isArray(m.commands)?m.commands.slice(0,1024):[];
 if(m.type==='init'){kind=m.kind||'falcon';mission=kind==='dragon'?self.UniverseDragonReturn.create(m.initial,m.options):self.UniverseFalcon.createMission(m.options);lastSent=null;steps=0;return;}
 if(m.type==='promote'){lastSent=null;return;}
 if(!mission)throw Error('Flight worker not initialized');
 if(m.type==='checkpoint'){
  for(const cmd of cmds){if(kind==='dragon')mission.controls(cmd);else mission.command(cmd);}
  let ran=0;
  for(let i=0;i<Math.min(120,m.count)&&!mission.done;i++){mission.step(kind==='dragon'?.2:.1);ran++;steps++;}
  self.postMessage({checkpoint:m.id,steps,ran});
  return;
 }
 if(m.type!=='advance')throw Error('Flight worker not initialized');
 for(const cmd of cmds){if(kind==='dragon')mission.controls(cmd);else mission.command(cmd);}
 const deltas=[];for(let i=0;i<Math.min(120,m.count)&&!mission.done;i++){const snap=mission.step(kind==='dragon'?.2:.1);steps++;deltas.push(deltaEncode({...snap,done:mission.done}));if(m.untilEvent&&(snap.events||[]).length>m.eventCount)break;}
 self.postMessage({id:m.id,deltas});
}catch(e){self.postMessage({id:m&&m.id,checkpoint:m&&m.type==='checkpoint'?m.id:undefined,error:String(e&&e.message||e)});}};
