/* Decode compressed, measured DEM image tiles without blocking render.
 * deep-local-86: malformed messages reply with an error instead of
 * throwing out of onmessage (an uncaught throw fires worker.onerror
 * on the main thread and rejects every other in-flight decode);
 * the 256x256 canvas/context are reused (draw + readback are
 * synchronous between awaits, so reuse cannot interleave), and the
 * pixel buffer length is validated before transfer. Queueing,
 * pending caps, stale-abort and timeouts live on the main thread in
 * universe-runtime.js, which dispatches bounded FIFO work here. */
let canvas=null,ctx=null;
self.onmessage=async e=>{
 const data=e&&e.data,id=data&&data.id,blob=data&&data.blob;
 if(id==null||!blob){if(id!=null)self.postMessage({id,error:'Terrain worker bad request'});return;}
 let bmp;
 try{
  bmp=await createImageBitmap(blob);
  if(!canvas){canvas=new OffscreenCanvas(256,256);ctx=canvas.getContext('2d',{willReadFrequently:true});}
  if(!ctx)throw Error('Terrain worker canvas unavailable');
  ctx.drawImage(bmp,0,0,256,256);
  const pixels=ctx.getImageData(0,0,256,256).data.buffer;
  if(pixels.byteLength!==256*256*4)throw Error('Terrain worker bad pixels');
  self.postMessage({id,pixels},[pixels]);
 }catch(err){
  try{self.postMessage({id,error:String(err&&err.message||err)});}catch(_){}
 }finally{bmp?.close();}
};
