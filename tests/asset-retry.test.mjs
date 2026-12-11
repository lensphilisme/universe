import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';import {webcrypto} from 'node:crypto';
test('V60 loader retries a truncated chunk, verifies its hash, and assembles only validated bytes',async()=>{
 const good=new Uint8Array(32).fill(7),hash=Buffer.from(await webcrypto.subtle.digest('SHA-256',good)).toString('hex');let calls=0;
 const sandbox={window:{},console,performance,URL,location:{href:'https://example.test/'},crypto:webcrypto,AbortController,Blob,Uint8Array,ArrayBuffer,Number,Promise,setTimeout:(fn,ms)=>setTimeout(fn,Math.min(ms,10)),clearTimeout,
 fetch:async(url,opts)=>url.endsWith('manifest.json')?{ok:true,json:async()=>({version:1,bytes:32,parts:[{path:'part-000.bin',size:32,sha256:hash}]})}:{ok:true,blob:async()=>{calls++;return new Blob([calls===1?new Uint8Array(8):calls===2?new Uint8Array(32):good]);}}};
 vm.createContext(sandbox);vm.runInContext(readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8'),sandbox);
 const blob=await sandbox.window.LunxAssets.readParts('test');assert.equal(calls,3);assert.equal(blob.size,32);assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),good);
});

async function cacheFixture({hang='',corrupt=false,malformed=false}={}){
 const good=new Uint8Array(32).fill(7),hash=Buffer.from(await webcrypto.subtle.digest('SHA-256',good)).toString('hex');
 const part={path:'part-000.bin',size:32,sha256:hash},manifest={version:1,bytes:32,parts:malformed?[part,part]:[part]};
 const entries=new Map();let network=0,removed=0;
 const never=()=>new Promise(()=>{});
 const store={
  match:async key=>hang==='match'?never():entries.has(key)?new Response(entries.get(key)):undefined,
  put:async(key,response)=>{if(hang==='put')return never();entries.set(key,await response.blob());},
  delete:async key=>{removed++;return entries.delete(key);}
 };
 if(corrupt)entries.set('https://example.test/assets/models/.verified/'+hash,new Blob([new Uint8Array(32)]));
 function context(){
  const sandbox={window:{},console:{warn(){}},performance,URL,location:{href:'https://example.test/'},crypto:webcrypto,AbortController,Blob,Response,Uint8Array,ArrayBuffer,Number,Promise,
   caches:{open:async()=>hang==='open'?never():store},
   setTimeout:(fn,ms)=>setTimeout(fn,ms===15000?10:ms),clearTimeout,
   fetch:async url=>url.endsWith('manifest.json')?{ok:true,json:async()=>manifest}:{ok:true,blob:async()=>{network++;return new Blob([good]);}}};
  vm.createContext(sandbox);vm.runInContext(readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8'),sandbox);return sandbox.window.LunxAssets;
 }
 return {context,good,counts:()=>({network,removed})};
}
test('fresh loader context reuses verified cache without binary downloads',async()=>{
 const f=await cacheFixture();await f.context().readParts('test');
 const second=f.context(),blob=await second.readParts('test');
 assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),f.good);
 assert.equal(f.counts().network,1);assert.equal(second.assetMetrics.test.cachedBytes,32);assert.equal(second.assetMetrics.test.networkBytes,0);
});
for(const hang of ['open','match','put'])test('stalled CacheStorage '+hang+' does not prevent asset readiness',async()=>{
 const f=await cacheFixture({hang}),loader=f.context(),blob=await loader.readParts('test');
 assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),f.good);assert.equal(f.counts().network,1);
});
test('corrupt cache is removed and replaced with verified data',async()=>{
 const f=await cacheFixture({corrupt:true}),loader=f.context();
 const blob=await loader.readParts('test');assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),f.good);
 assert.deepEqual(f.counts(),{network:1,removed:1});
 await f.context().readParts('test');assert.equal(f.counts().network,1);
});
test('malformed manifest fails before any binary request',async()=>{
 const f=await cacheFixture({malformed:true});await assert.rejects(f.context().readParts('test'),/Invalid part manifest|Asset length mismatch/);assert.equal(f.counts().network,0);
});

test('GPU production release requires both device profiles and every pinned package',()=>{
 const sandbox={window:{},console,performance,URL,location:{href:'https://example.test/'},crypto:webcrypto,setTimeout,clearTimeout};
 vm.createContext(sandbox);vm.runInContext(readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8'),sandbox);
 const A=sandbox.window.LunxAssets;
 const kinds=['launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60'];
 const marker={version:1,runtimeValidated:true,sourceSHA256:A.DRAGON_SOURCE.masterSHA256,acceptanceRunId:'123',acceptanceCommit:'a'.repeat(40),profiles:['desktop-webgl','mobile-emulated-webgl'],packages:kinds.map(k=>({kind:k+'-gpu-candidate',sha256:A.GPU_CANDIDATES[k].sha,bytes:A.GPU_CANDIDATES[k].bytes,sourceSHA256:A.GPU_CANDIDATES[k].source}))};
 assert.equal(A.validateGPURelease(marker),true);
 for(const bad of [{...marker,runtimeValidated:false},{...marker,profiles:['desktop-webgl']},{...marker,packages:marker.packages.slice(1)},{...marker,packages:[marker.packages[0],...marker.packages.slice(1).map(p=>({...p,sha256:'0'.repeat(64)}))]},{...marker,acceptanceRunId:'missing'}])assert.equal(A.validateGPURelease(bad),false);
});
