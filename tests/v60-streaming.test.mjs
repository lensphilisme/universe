import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
const code=readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');
const payloads=[Buffer.from('original first chunk'),Buffer.from('original second chunk'),Buffer.from('original third chunk')];
const manifest={version:1,bytes:payloads.reduce((n,b)=>n+b.length,0),parts:payloads.map((b,i)=>({path:'part-'+String(i).padStart(3,'0')+'.bin',size:b.length,sha256:createHash('sha256').update(b).digest('hex')}))};
function setup(){
 const cached=new Map(),requests=[],state={active:0,peak:0};
 const window={};
 const ctx=vm.createContext({window,console,performance,crypto:webcrypto,URL,Response,Blob,AbortController,setTimeout,clearTimeout,location:{href:'https://example.test/'},screen:{width:390,height:844},caches:{open:async()=>({match:async k=>cached.get(k)?.clone(),put:async(k,v)=>cached.set(k,v.clone()),delete:async k=>cached.delete(k)})},fetch:async url=>{
 if(url.endsWith('manifest.json'))return new Response(JSON.stringify(manifest));
 const idx=manifest.parts.findIndex(p=>url.endsWith(p.path));assert.ok(idx>=0);
 requests.push(idx);state.active++;state.peak=Math.max(state.peak,state.active);
 await new Promise(r=>setTimeout(r,idx===0?20:2));state.active--;return new Response(payloads[idx]);
 }});
 vm.runInContext(code,ctx);return {api:window.LunxAssets,cached,requests,state};
}
test('verified mobile chunks download concurrently, reconstruct exact ordered bytes and reuse cache',async()=>{
 const {api,requests,state}=setup();
 const first=await api.readParts('launchpad');
 assert.deepEqual(Buffer.from(await first.arrayBuffer()),Buffer.concat(payloads));
 assert.equal(state.peak,2);
 assert.equal(requests.length,3);
 assert.equal(api.assetMetrics.launchpad.cachedBytes,0);
 const again=await api.readParts('launchpad');
 assert.deepEqual(Buffer.from(await again.arrayBuffer()),Buffer.concat(payloads));
 assert.equal(requests.length,3);
 assert.equal(api.assetMetrics.launchpad.cachedBytes,manifest.bytes);
});
test('corrupt cached chunk is replaced with exact verified original without downloading other chunks',async()=>{
 const {api,cached,requests}=setup();
 await api.readParts('launchpad');
 const key=[...cached.keys()].find(k=>k.endsWith(manifest.parts[1].sha256));
 cached.set(key,new Response(Buffer.alloc(payloads[1].length,7)));
 const blob=await api.readParts('launchpad');
 assert.deepEqual(Buffer.from(await blob.arrayBuffer()),Buffer.concat(payloads));
 assert.equal(requests.length,4);assert.equal(requests.at(-1),1);
});
test('production launch always requests the full master',()=>{
 const {api}=setup();
 for(const v of ['','mobile','runtime','compressed','master'])assert.equal(api.launchAssetVariant(new URLSearchParams('v60='+v)),'falcon-v60');
});

test('unchanged exact clip fractions skip evaluation without losing small movements or reset poses',()=>{
 const window={};
 const ctx=vm.createContext({window,console});
 vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),ctx);
 const c=window.LunxModel.createPoseCache();
 assert.equal(c.changed('tower',0),true);
 assert.equal(c.changed('tower',0),false);
 assert.equal(c.changed('tower',1e-9),true);
 assert.equal(c.changed('tower',1e-9),false);
 assert.equal(c.changed('booster',1e-9),true);
 c.reset();
 assert.equal(c.changed('tower',1e-9),true);
});

test('cold GPU resources are released once, shared allocations retained and returning textures restored',()=>{
 const window={};const ctx=vm.createContext({window,console});
 vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),ctx);
 const resource=(tex=false)=>({isTexture:tex,disposals:0,dispose(){this.disposals++;}});
 const g=resource(),shared=resource(),t=resource(true),external=resource(true);
 const node=(geometry,material,children=[])=>({geometry,material,children,traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}});
 const cold=node(g,{map:t,envMap:external},[node(shared,null)]);
 const warm=node(shared,null),scope=node(null,null,[cold,warm]);
 const mgr=window.LunxModel.createColdResourceManager(scope,{geometries:new Set([g,shared]),textures:new Set([t])});
 assert.equal(mgr.update([cold]).residentReleased,2);
 assert.equal(g.disposals,1);assert.equal(t.disposals,1);assert.equal(shared.disposals,0);assert.equal(external.disposals,0);
 mgr.update([cold]);assert.equal(g.disposals,1);
 assert.equal(mgr.update([]).residentReleased,0);assert.equal(t.needsUpdate,true);
 mgr.update([cold]);assert.equal(g.disposals,2);
});
