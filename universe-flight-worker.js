/* The same validated Falcon integrator runs off the render thread. */
importScripts('universe-sim.js','universe-falcon.js','universe-dragon-return.js');
let mission=null,kind='falcon';
self.onmessage=({data:m})=>{try{
 if(m.type==='init'){kind=m.kind||'falcon';mission=kind==='dragon'?self.UniverseDragonReturn.create(m.initial,m.options):self.UniverseFalcon.createMission(m.options);return;}
 if(m.type!=='advance'||!mission)throw Error('Flight worker not initialized');
 for(const cmd of m.commands||[]){if(kind==='dragon')mission.controls(cmd);else mission.command(cmd);}
 const snapshots=[];for(let i=0;i<Math.min(120,m.count)&&!mission.done;i++){const snap=mission.step(kind==='dragon'?.2:.1);snapshots.push({...snap,done:mission.done});if(m.untilEvent&&(snap.events||[]).length>m.eventCount)break;}
 self.postMessage({id:m.id,snapshots});
}catch(e){self.postMessage({id:m.id,error:String(e.message||e)});}};