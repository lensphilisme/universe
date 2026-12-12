/* A dedicated visual fluid solver. No renderer or flight-physics state.
 * Keep a single solver in this worker and transfer only the packed density
 * field back to the renderer. The owner allows one outstanding step. */
importScripts('universe-fluid.js');
let solver=null,epoch=0;
self.onmessage=({data:m})=>{
 try{
  if(m.type==='init'){
   const o=m.options;
   if(!o||!Number.isInteger(o.nx)||o.nx<4||o.nx>16||o.nx!==o.ny||o.nx!==o.nz)throw Error('Invalid worker fluid grid');
   solver=UniverseFluid.createFluidSolver(o);epoch=m.epoch??0;self.postMessage({type:'ready'});return;
  }
  if(!solver)throw Error('Fluid worker not initialized');
  if(m.type==='reset'){solver.reset();epoch=m.epoch;return;}
  if(m.type!=='step'||m.epoch!==epoch)return;
  const dt=Math.max(0,Math.min(.2,Number(m.dt)||0));
  const count=Math.max(1,Math.ceil(dt/.1));
  // Governor pressure iterations, clamped so a bad message can neither
  // stall the worker nor skip the projection entirely.
  const requested=Number(m.jacobiIterations);
  const jacobiIterations=Number.isFinite(requested)&&requested>0?Math.max(1,Math.min(24,Math.round(requested))):16;
  for(let i=0;i<count;i++)solver.step(dt/count,{sources:m.sources||[],jacobiIterations});
  const density=new Uint8Array(solver.density.length);let max=0;
  for(let i=0;i<density.length;i++){const q=Math.round(255*Math.min(1,Math.max(0,solver.density[i]/3)));density[i]=q;max=Math.max(max,q);}
  self.postMessage({type:'density',id:m.id,epoch,max,density:density.buffer},[density.buffer]);
 }catch(e){self.postMessage({error:String(e.message||e),id:m.id,epoch:m.epoch});}
};
