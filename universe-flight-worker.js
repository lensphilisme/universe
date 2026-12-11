/* The same validated Falcon integrator runs off the render thread. */
importScripts('universe-sim.js','universe-falcon.js');
let mission=null;
self.onmessage=({data:m})=>{try{
 if(m.type==='init'){mission=self.UniverseFalcon.createMission(m.options);return;}
 if(m.type!=='advance'||!mission)throw Error('Flight worker not initialized');
 for(const cmd of m.commands||[])mission.command(cmd);
 const snapshots=[];for(let i=0;i<Math.min(120,m.count)&&!mission.done;i++){const snap=mission.step(.1);snapshots.push({...snap,done:mission.done});if(m.untilEvent&&mission.events.length>m.eventCount)break;}
 self.postMessage({id:m.id,snapshots});
}catch(e){self.postMessage({id:m.id,error:String(e.message||e)});}};