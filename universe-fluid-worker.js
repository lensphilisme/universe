/* A dedicated visual fluid solver. No renderer or flight-physics state.
 * Keep a single solver in this worker and transfer only the packed density
 * field back to the renderer. The owner allows one outstanding step.
 * deep-local-90: every 8th step also transfers a full state checkpoint
 * (velocity/density/temperature/pressure, ~100 KB at 16^3) so a worker
 * death respawns from checkpointed state instead of restarting the
 * volume from zero; init accepts a checkpoint back the same way.
 * Message fields are bounded: an unbounded sources array or extreme
 * solver options could stall/poison the worker into a respawn loop. */
importScripts('universe-fluid.js'+(self.location?.search||''));
let solver=null,epoch=0,steps=0;
const clampNum=(v,lo,hi,fallback)=>{const n=Number(v);return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):fallback;};
self.onmessage=({data:m})=>{
 try{
  if(m.type==='init'){
   const o=m.options;
   if(!o||!Number.isInteger(o.nx)||o.nx<4||o.nx>16||o.nx!==o.ny||o.nx!==o.nz)throw Error('Invalid worker fluid grid');
   solver=UniverseFluid.createFluidSolver({
    nx:o.nx,ny:o.ny,nz:o.nz,
    cellSize:clampNum(o.cellSize,0.001,1000,1),
    boundary:o.boundary==='open'?'open':'walls',
    jacobiIterations:Math.round(clampNum(o.jacobiIterations,1,24,16)),
    buoyancy:clampNum(o.buoyancy,-10,10,1),
    smokeWeight:clampNum(o.smokeWeight,-10,10,0.2),
    ambientTemperature:clampNum(o.ambientTemperature,-100,100,0),
    confinement:clampNum(o.confinement,0,10,1),
    viscosity:clampNum(o.viscosity,0,1,0),
    densityDissipation:clampNum(o.densityDissipation,0,10,0.05),
    temperatureDissipation:clampNum(o.temperatureDissipation,0,10,0.15)
   });
   epoch=m.epoch??0;steps=0;
   const restored=m.checkpoint?solver.restoreState(m.checkpoint):null;
   self.postMessage({type:'ready',restored:!!restored?.restored,
    restoreReason:restored?restored.reason:null,
    sanitized:restored?restored.sanitized:0});return;
  }
  if(!solver)throw Error('Fluid worker not initialized');
  if(m.type==='reset'){solver.reset();epoch=m.epoch;steps=0;return;}
  if(m.type!=='step'||m.epoch!==epoch)return;
  const dt=Math.max(0,Math.min(.2,Number(m.dt)||0));
  const count=Math.max(1,Math.ceil(dt/.1));
  // Governor pressure iterations, clamped so a bad message can neither
  // stall the worker nor skip the projection entirely.
  const requested=Number(m.jacobiIterations);
  const jacobiIterations=Number.isFinite(requested)&&requested>0?Math.max(1,Math.min(24,Math.round(requested))):16;
  // Real emitters: 1 thrust + 4 vents. Bound the array so a bad
  // message cannot queue unbounded O(cells) source injections.
  const sources=Array.isArray(m.sources)?m.sources.slice(0,8):[];
  for(let i=0;i<count;i++)solver.step(dt/count,{sources,jacobiIterations});
  steps++;
  const density=new Uint8Array(solver.density.length);let max=0;
  for(let i=0;i<density.length;i++){const q=Math.round(255*Math.min(1,Math.max(0,solver.density[i]/3)));density[i]=q;max=Math.max(max,q);}
  const msg={type:'density',id:m.id,epoch,max,density:density.buffer};
  const transfer=[density.buffer];
  if(steps%8===0){
   const checkpoint=solver.snapshotState();
   msg.checkpoint=checkpoint;msg.checkpointStep=steps;
   for(const k of['u','v','w','density','temperature','pressure'])transfer.push(checkpoint[k].buffer);
  }
  self.postMessage(msg,transfer);
 }catch(e){self.postMessage({error:String(e.message||e),id:m.id,epoch:m.epoch});}
};
