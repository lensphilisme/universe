import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const server=spawn('python3',['-m','http.server','18766','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:18766')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({args:['--enable-unsafe-webgpu','--enable-dawn-features=allow_unsafe_apis','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage();
 await page.route('http://127.0.0.1:18766/gpu-test',r=>r.fulfill({contentType:'text/html',body:'<script src="/lunx-launch.js"></script>'}));
 await page.goto('http://127.0.0.1:18766/gpu-test');
 const stats=await page.evaluate(async()=>{
  const adapter=await navigator.gpu?.requestAdapter();if(!adapter)throw Error('WebGPU adapter required for this test');
  const d=await adapter.requestDevice(),U=GPUBufferUsage,n=8,count=n**3,size=count*32;
  d.pushErrorScope('validation');
  const b=d.createBuffer({size,usage:U.STORAGE|U.COPY_SRC|U.COPY_DST});
  const params=d.createBuffer({size:64,usage:U.UNIFORM|U.COPY_DST});
  const read=d.createBuffer({size,usage:U.COPY_DST|U.MAP_READ});
  const x=new Float32Array(count*8);let seed=12345;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5;};
  for(let i=0;i<count;i++){for(let k=0;k<3;k++)x[i*8+k]=rnd();x[i*8+4]=(i%251)/70;}
  function rms(data){let sum=0;for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=x+n*(y+n*z),v=0;for(const [k,c,step] of [[0,x,1],[1,y,n],[2,z,n*n]]){if(c<n-1)v+=data[8*i+k];if(c>0)v-=data[8*(i-step)+k];}sum+=v*v;}return Math.sqrt(sum/count);}
  const before=rms(x);d.queue.writeBuffer(b,0,x);d.queue.writeBuffer(params,0,new Float32Array([n,0,0,0]));
  const p=await Lunx.createProjection(d,n,params,[b]);const e=d.createCommandEncoder();p.encode(e,0,160);e.copyBufferToBuffer(b,0,read,0,size);d.queue.submit([e.finish()]);
  await read.mapAsync(GPUMapMode.READ);const y=new Float32Array(read.getMappedRange()).slice();read.unmap();const err=await d.popErrorScope();if(err)throw Error(err.message);
  const after=rms(y);
  d.pushErrorScope('validation');
  const pack=await Lunx.createDensityPacker(d,n,params,[b]),pack2=await Lunx.createDensityPacker(d,n,params,[b]);
  const compact=d.createBuffer({size:pack.size,usage:U.COPY_DST|U.MAP_READ}),ce=d.createCommandEncoder();pack.encode(ce,0);ce.copyBufferToBuffer(pack.buffer,0,compact,0,pack.size);d.queue.submit([ce.finish()]);await compact.mapAsync(GPUMapMode.READ);
  const bytes=new Uint8Array(compact.getMappedRange());let mismatch=0;for(let i=0;i<count;i++){const expected=Math.round(255*Math.min(1,Math.max(0,y[i*8+4]/3)));if(bytes[i]!==expected)mismatch++;}
  const readbackBytes=pack.size,sharedPipeline=pack.pipe===pack2.pipe;compact.unmap();const packError=await d.popErrorScope();if(packError)throw Error(packError.message);
  pack.dispose();pack2.dispose();compact.destroy();p.dispose();b.destroy();params.destroy();read.destroy();d.destroy();return {before,after,reduction:1-after/before,mismatch,readbackBytes,fullBytes:size,sharedPipeline};
 });console.log('GPU pressure projection',stats);assert.ok(stats.reduction>.9,'divergence reduction >90%');assert.equal(stats.mismatch,0,'packed density matches old transfer');assert.equal(stats.readbackBytes*32,stats.fullBytes);assert.equal(stats.sharedPipeline,true);
}finally{if(browser)await browser.close();server.kill();}
