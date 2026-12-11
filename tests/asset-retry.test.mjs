import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';import {webcrypto} from 'node:crypto';
test('V60 loader retries a truncated chunk, verifies its hash, and assembles only validated bytes',async()=>{
 const good=new Uint8Array(32).fill(7),hash=Buffer.from(await webcrypto.subtle.digest('SHA-256',good)).toString('hex');let calls=0;
 const sandbox={window:{},console,performance,URL,location:{href:'https://example.test/'},crypto:webcrypto,AbortController,Blob,Uint8Array,ArrayBuffer,Number,Promise,setTimeout:(fn,ms)=>setTimeout(fn,Math.min(ms,10)),clearTimeout,
 fetch:async(url,opts)=>url.endsWith('manifest.json')?{ok:true,json:async()=>({version:1,bytes:32,parts:[{path:'part-000.bin',size:32,sha256:hash}]})}:{ok:true,blob:async()=>{calls++;return new Blob([calls===1?new Uint8Array(8):calls===2?new Uint8Array(32):good]);}}};
 vm.createContext(sandbox);vm.runInContext(readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8'),sandbox);
 const blob=await sandbox.window.LunxAssets.readParts('test');assert.equal(calls,3);assert.equal(blob.size,32);assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),good);
});
