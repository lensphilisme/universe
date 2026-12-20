import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
const code=readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');
const payloads=[Buffer.from('original first chunk'),Buffer.from('original second chunk'),Buffer.from('original third chunk')];
const manifest={version:1,bytes:payloads.reduce((n,b)=>n+b.length,0),parts:payloads.map((b,i)=>({path:'part-'+String(i).padStart(3,'0')+'.bin',size:b.length,sha256:createHash('sha256').update(b).digest('hex')}))};
function setup(cached=new Map(),navigatorOverride=undefined){
 const requests=[],state={active:0,peak:0};
 const window={};
 const ctx=vm.createContext({window,console,performance,crypto:webcrypto,URL,Response,Blob,TextEncoder,AbortController,setTimeout,clearTimeout,navigator:navigatorOverride,location:{href:'https://example.test/'},screen:{width:390,height:844},caches:{open:async()=>({match:async k=>cached.get(k)?.clone(),put:async(k,v)=>cached.set(k,v.clone()),delete:async k=>cached.delete(k)})},fetch:async url=>{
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

test('verified cache survives a completely new page script instance',async()=>{
 const first=setup();
 await first.api.readParts('launchpad');
 const refreshed=setup(first.cached);
 const blob=await refreshed.api.readParts('launchpad');
 assert.deepEqual(Buffer.from(await blob.arrayBuffer()),Buffer.concat(payloads));
 assert.equal(refreshed.requests.length,0);
 assert.equal(refreshed.api.assetMetrics.launchpad.cachedBytes,manifest.bytes);
 assert.equal(refreshed.api.assetMetrics.launchpad.networkBytes,0);
});
test('cold CPU geometry releases buffers and restores exact original payload without changing object identity',async()=>{
 const window={};vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),vm.createContext({window,console}));
 const source=new Float32Array([0,1,2,3,4,5]);
 const g={attributes:{position:{array:source.slice()}},index:{array:new Uint16Array([0,1])},userData:{v60StreamSource:{assembly:'booster',key:'original'}},boundingBox:{},boundingSphere:{radius:5},dispose(){}};
 const shared={...g,userData:{v60StreamSource:{assembly:'site',key:'shared'}},attributes:{position:{array:source.slice()}}};
 const node=(geometry,children=[])=>({geometry,children,traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}});
 const cold=node(g,[node(shared)]),scope=node(null,[cold,node(shared)]);
 let loads=0;
 const m=window.LunxModel.createGeometryResidency(scope,new Set([g,shared]),async(id,targets)=>{
  assert.equal(id,'booster');assert.equal(targets.size,1);assert.equal(targets.get('original'),g);loads++;
  g.attributes={position:{array:source.slice()}};g.index={array:new Uint16Array([0,1])};
  return {cachedBytes:123,selective:true,payloadBytes:28};
 });
 m.scan([cold]);assert.equal(g.attributes.position,undefined);assert.ok(shared.attributes.position);
 assert.equal(m.isCold(cold),true);assert.equal(m.report().bytesReleased,28);
 m.scan([cold]);assert.equal(m.report().evicted,1);assert.equal(loads,0);
 assert.equal(await m.restoreAll(),true);assert.equal(loads,1);
 assert.deepEqual(g.attributes.position.array,source);assert.equal(m.report().cacheBytesRead,123);assert.equal(m.report().selectiveRestores,1);assert.equal(m.report().selectivePayloadBytes,28);assert.equal(m.report().fullAssemblyRestores,0);
 assert.equal(m.isCold(cold),false);
});

test('upper propulsion stage unloads without releasing capsule or shared buffers',async()=>{
 const window={};vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),vm.createContext({window,console}));
 const geometry=key=>({attributes:{position:{array:new Float32Array([1,2,3])}},index:null,userData:{v60StreamSource:{assembly:'upper',key}},boundingBox:{},boundingSphere:{radius:2},dispose(){}});
 const stage=geometry('stage'),capsule=geometry('capsule'),shared=geometry('shared');
 const node=(geometry,children=[])=>({geometry,children,traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}});
 const stageRoot=node(null,[node(stage),node(shared)]),dragon=node(null,[node(capsule),node(shared)]),scope=node(null,[stageRoot,dragon]);
 const pos=capsule.attributes.position,sharedPos=shared.attributes.position;
 let loads=0;
 const m=window.LunxModel.createGeometryResidency(scope,new Set([stage,capsule,shared]),async(id,targets)=>{
  assert.equal(id,'upper');assert.equal(targets.size,1);assert.equal(targets.get('stage'),stage);loads++;
  stage.attributes={position:{array:new Float32Array([1,2,3])}};return {cachedBytes:100};
 },g=>g===stage);
 m.scan([stageRoot]);assert.equal(m.isCold(stageRoot),true);assert.equal(m.isCold(dragon),false);
 assert.equal(capsule.attributes.position,pos);assert.equal(shared.attributes.position,sharedPos);
 m.scan([scope]);assert.equal(capsule.attributes.position,pos);assert.equal(shared.attributes.position,sharedPos);
 assert.equal(await m.restoreAll(),true);assert.equal(loads,1);assert.deepEqual([...stage.attributes.position.array],[1,2,3]);assert.equal(capsule.attributes.position,pos);
});

test('retired upper-stage decoded images are evicted without touching Dragon shared images',async()=>{
 const window={};vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),vm.createContext({window,console}));
 const image=key=>({data:{width:16,height:8},v60StreamSource:{assembly:'upper',key}});
 const unique=image('engine'),shared=image('shared'),capsule=image('cabin');
 const sharedData=image('alias');sharedData.data=shared.data;
 const tex=source=>({isTexture:true,source,disposals:0,dispose(){this.disposals++;}});
 const engineMap=tex(unique),stageShared=tex(shared),alias=tex(sharedData),dragonMap=tex(capsule),dragonShared=tex(shared);
 const node=(material,children=[])=>({material,children,traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}});
 const stage=node({map:engineMap,normalMap:stageShared,roughnessMap:alias}),dragon=node({map:dragonMap,normalMap:dragonShared}),scope=node(null,[stage,dragon]);
 const protectedImage=capsule.data,sharedImage=shared.data;
 const m=window.LunxModel.createGeometryResidency(scope,new Set(),async(id,geometries,images)=>{
  assert.equal(id,'upper');assert.equal(geometries.size,0);assert.equal(images.size,1);
  assert.equal(images.get('engine'),unique);unique.data={width:16,height:8};return {cachedBytes:100};
 },()=>false,new Set([unique,shared,sharedData]));
 m.scan([stage]);assert.equal(unique.data,null);assert.equal(engineMap.disposals,1);
 assert.equal(capsule.data,protectedImage);assert.equal(shared.data,sharedImage);assert.equal(sharedData.data,sharedImage);
 assert.equal(m.report().coldImages,1);assert.equal(m.report().imageBytesEstimateReleased,512);
 assert.equal(m.isCold(dragon),false);assert.equal(await m.restoreAll(),true);
 assert.equal(engineMap.needsUpdate,true);assert.equal(m.report().coldImages,0);
 assert.equal(capsule.data,protectedImage);assert.equal(shared.data,sharedImage);
});

test('iPhone downloads one verified chunk at a time and reuses durable chunks after refresh',async()=>{
 const ua={userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X)'};
 const first=setup(new Map(),ua);
 await first.api.readParts('launchpad');
 assert.equal(first.state.peak,1);
 assert.equal(first.api.assetMetrics.launchpad.workers,1);
 const refreshed=setup(first.cached,ua);
 const b=await refreshed.api.readParts('launchpad');
 assert.deepEqual(Buffer.from(await b.arrayBuffer()),Buffer.concat(payloads));
 assert.equal(refreshed.requests.length,0);
});
test('returning site and booster restores one package at a time and retains shared decoded textures',async()=>{
 const window={};vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),vm.createContext({window,console}));
 const source=(assembly,key)=>({data:{width:32,height:16},v60StreamSource:{assembly,key}});
 const site=source('site','tower'),booster=source('booster','engine'),shared=source('site','shared'),dragon=source('upper','cabin');
 const tex=source=>({isTexture:true,source,dispose(){}});
 const node=(material,children=[])=>({material,children,traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}});
 const tower=node({map:tex(site),normalMap:tex(shared)}),stage=node({map:tex(booster)}),capsule=node({map:tex(dragon),normalMap:tex(shared)}),scope=node(null,[tower,stage,capsule]);
 const sharedData=shared.data,dragonData=dragon.data;let active=0,peak=0;const calls=[];
 const m=window.LunxModel.createGeometryResidency(scope,new Set(),async(id,geometries,images)=>{
  active++;peak=Math.max(peak,active);calls.push(id);
  await Promise.resolve();for(const s of images.values())s.data={width:32,height:16};active--;
  return {cachedBytes:100};
 },()=>false,new Set([site,booster,shared]));
 m.scan([tower,stage]);assert.equal(m.report().coldImages,2);assert.equal(shared.data,sharedData);assert.equal(dragon.data,dragonData);
 assert.equal(await m.restoreAll(),true);assert.equal(peak,1);assert.deepEqual(calls.sort(),['booster','site']);assert.equal(m.report().coldImages,0);
 assert.equal(shared.data,sharedData);assert.equal(dragon.data,dragonData);
});

test('selective restore reads exact original accessor bytes and preserves live geometry identity',async()=>{
 const api=setup().api;
 const data=new ArrayBuffer(44),v=new DataView(data);v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,44,true);v.setUint32(12,4,true);v.setUint32(16,0x4e4f534a,true);v.setUint32(24,12,true);v.setUint32(28,0x004e4942,true);new Float32Array(data,32,3).set([1,2,3]);
 const g={attributes:{},index:null,userData:{v60StreamSource:{direct:{attributes:{position:{offset:0,length:12,componentType:5126,itemSize:3,normalized:false}},index:null}}}};
 const T={BufferAttribute:class{constructor(array,itemSize,normalized){Object.assign(this,{array,itemSize,normalized});}}};
 const result=await api.restoreDirect(T,new Blob([data]),new Map([['g',g]]),new Map());assert.equal(result.selective,true);assert.equal(result.payloadBytes,12);assert.deepEqual([...g.attributes.position.array],[1,2,3]);
 const previous=g.attributes;g.userData.v60StreamSource.direct.attributes.position.offset=4;await assert.rejects(api.restoreDirect(T,new Blob([data]),new Map([['g',g]]),new Map()),/out of range/);assert.equal(g.attributes,previous);
});

test('lazy cached range only verifies touched chunks and preserves cross-chunk bytes',async()=>{const {api,requests,cached}=setup(new Map(),{userAgent:'iPhone'});await api.readParts('launchpad');const reader=await api.openVerifiedRangeReader('launchpad');try{const b=await reader.read(1,5);assert.deepEqual(Buffer.from(await b.arrayBuffer()),payloads[0].subarray(1,5));assert.equal(reader.report().chunkReads,1);const split=payloads[0].length;const cross=await reader.read(split-2,split+3);assert.deepEqual(Buffer.from(await cross.arrayBuffer()),Buffer.concat(payloads).subarray(split-2,split+3));assert.equal(reader.report().chunkReads,2);assert.equal(reader.report().peakHeldChunks,1);assert.equal(reader.report().requestedBytes,9);assert.equal(requests.length,3);const key=[...cached.keys()].find(k=>k.endsWith(manifest.parts[2].sha256));cached.set(key,new Response(Buffer.alloc(payloads[2].length,0)));await assert.rejects(reader.read(split+payloads[1].length,manifest.bytes),/hash mismatch/);}finally{reader.close();}});

test('iOS GLB preparation remaps byte-identical embedded images before decode',async()=>{
 const {api}=setup(new Map(),{userAgent:'iPhone'});
 const a=Buffer.from([1,2,3,4]),b=Buffer.from([5,6,7,8,9]);
 const bin=Buffer.concat([a,a,b]);
 const json={asset:{version:'2.0'},buffers:[{byteLength:bin.length}],bufferViews:[
  {buffer:0,byteOffset:0,byteLength:a.length},
  {buffer:0,byteOffset:a.length,byteLength:a.length},
  {buffer:0,byteOffset:a.length*2,byteLength:b.length}],
  images:[{bufferView:0,mimeType:'image/png'},{bufferView:1,mimeType:'image/png'},{bufferView:2,mimeType:'image/png'}],
  textures:[{source:0},{source:1},{source:2}]};
 const jsonBytes=Buffer.from(JSON.stringify(json));
 const padded=Math.ceil(jsonBytes.length/4)*4,total=12+8+padded+8+bin.length;
 const glb=Buffer.alloc(total);glb.writeUInt32LE(0x46546c67,0);glb.writeUInt32LE(2,4);glb.writeUInt32LE(total,8);
 glb.writeUInt32LE(padded,12);glb.writeUInt32LE(0x4e4f534a,16);jsonBytes.copy(glb,20);glb.fill(0x20,20+jsonBytes.length,20+padded);
 glb.writeUInt32LE(bin.length,20+padded);glb.writeUInt32LE(0x004e4942,24+padded);bin.copy(glb,28+padded);
 const prepared=await api.dedupeGLBImages(new Blob([glb]));
 assert.equal(prepared.remapped,1);
 assert.equal(prepared.hashes[0],prepared.hashes[1]);
 assert.notEqual(prepared.hashes[0],prepared.hashes[2]);
 const out=Buffer.from(await prepared.blob.arrayBuffer());
 const outJsonLength=out.readUInt32LE(12);
 const outJson=JSON.parse(out.subarray(20,20+outJsonLength).toString());
 assert.deepEqual(outJson.textures.map(t=>t.source),[0,0,2]);
 assert.deepEqual(out.subarray(28+outJsonLength),bin,'binary payload is unchanged');
});

test('phone pad texture cap downscales scenery sources once and reports bytes',()=>{
 const window={};
 const document={createElement:()=>({width:0,height:0,getContext:()=>({drawImage(){}})})};
 vm.runInContext(code,vm.createContext({window,console,document}));
 let closed=0;
 const source={data:{width:4096,height:2048,close(){closed++;}}};
 const tex={isTexture:true,source};
 const root={children:[{material:{map:tex,normalMap:tex},children:[]}]}; /* deep-local-98 */
 const report=window.LunxAssets.capSceneTextures(root,1024);
 assert.deepEqual({...report},{sources:1,capped:1,bytesBefore:4096*2048*4,bytesAfter:1024*512*4});
 assert.equal(source.data.width,1024);assert.equal(source.data.height,512);assert.equal(closed,1);
});

test('demanded restore only queues the followed assembly, invisible cold assemblies stay cold',async()=>{
 const window={};vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),vm.createContext({window,console}));
 const geometry=(assembly,key)=>({attributes:{position:{array:new Float32Array([1,2,3])}},index:null,userData:{v60StreamSource:{assembly,key}},boundingBox:{},boundingSphere:{radius:2},dispose(){}});
 const booster=geometry('booster','b'),site=geometry('site','s');
 const node=(geometry,children=[])=>({geometry,children,traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}});
 const boosterRoot=node(booster),siteRoot=node(site),scope=node(null,[boosterRoot,siteRoot]);
 const calls=[];
 const m=window.LunxModel.createGeometryResidency(scope,new Set([booster,site]),async(id,targets)=>{
  calls.push(id);
  for(const g of targets.values())g.attributes={position:{array:new Float32Array([1,2,3])}};
  return {cachedBytes:10};
 });
 m.scan([boosterRoot,siteRoot],true,new Map());
 assert.equal(m.report().coldGeometries,2);assert.deepEqual(calls,[]);
 // Follow booster: only booster restores; cold tower must not queue ahead.
 m.scan([],false,new Map([['booster',20]]));
 await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(calls,['booster']);
 assert.equal(m.isCold(boosterRoot),false);
 assert.equal(m.isCold(siteRoot),true);
 m.scan([],false,new Map([['site',10]]));
 await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(calls,['booster','site']);
 assert.equal(m.report().coldGeometries,0);
});

test('queued camera demand jumps speculative restores; failures surface in report',async()=>{
 const window={};vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),vm.createContext({window,console}));
 const geometry=assembly=>({attributes:{position:{array:new Float32Array([1,2,3])}},index:null,userData:{v60StreamSource:{assembly,key:assembly}},boundingBox:{},boundingSphere:{radius:2},dispose(){}});
 const site=geometry('site'),upper=geometry('upper'),booster=geometry('booster');
 const node=(geometry,children=[])=>({geometry,children,traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}});
 const roots=[node(site),node(upper),node(booster)],scope=node(null,roots);
 const calls=[];let releaseSite;
 const m=window.LunxModel.createGeometryResidency(scope,new Set([site,upper,booster]),async(id,targets)=>{
  calls.push(id);
  if(id==='site')await new Promise(r=>{releaseSite=r;});
  for(const g of targets.values())g.attributes={position:{array:new Float32Array([1,2,3])}};
  return {cachedBytes:10};
 },()=>true);
 m.scan(roots,true,new Map());
 m.scan([],false,new Map([['site',1]]));
 m.scan([],false,new Map([['upper',10]]));
 m.scan([],false,new Map([['booster',20]]));
 assert.deepEqual([...m.report().queued],['upper','booster']);
 releaseSite();
 await new Promise(r=>setTimeout(r,30));
 assert.deepEqual(calls,['site','booster','upper']);
 assert.equal(m.report().coldGeometries,0);
});

test('failed restore records lastError and does not immediately requeue',async()=>{
 const window={};vm.runInContext(readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8'),vm.createContext({window,console}));
 const g={attributes:{position:{array:new Float32Array([1,2,3])}},index:null,userData:{v60StreamSource:{assembly:'booster',key:'b'}},boundingBox:{},boundingSphere:{radius:2},dispose(){}};
 const node=(geometry,children=[])=>({geometry,children,traverse(fn){fn(this);for(const c of this.children)c.traverse(fn);}});
 const root=node(g),scope=node(null,[root]);
 let loads=0;
 const m=window.LunxModel.createGeometryResidency(scope,new Set([g]),async()=>{loads++;throw Error('cache gone');});
 m.scan([root],true,new Map());
 m.scan([],false,new Map([['booster',20]]));
 await new Promise(r=>setTimeout(r,20));
 assert.equal(loads,1);
 assert.equal(m.report().failures,1);
 assert.equal(m.report().lastError.assembly,'booster');
 assert.match(m.report().lastError.message,/cache gone/);
 m.scan([],false,new Map([['booster',20]]));
 await new Promise(r=>setTimeout(r,20));
 assert.equal(loads,1,'retry backoff prevents a tight failure loop');
});

test('selective restore reads attribute slices in byte-offset order',async()=>{
 const api=setup().api;
 const data=new ArrayBuffer(56),v=new DataView(data);
 v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,56,true);
 v.setUint32(12,4,true);v.setUint32(16,0x4e4f534a,true);
 v.setUint32(24,24,true);v.setUint32(28,0x004e4942,true);
 new Float32Array(data,32,3).set([1,2,3]);
 new Float32Array(data,44,3).set([4,5,6]);
 const blob=new Blob([data]),reads=[];
 const reader={size:blob.size,read(start,end){reads.push(start);return blob.slice(start,end);}};
 const mk=offset=>({attributes:{},index:null,userData:{v60StreamSource:{direct:{attributes:{position:{offset,length:12,componentType:5126,itemSize:3,normalized:false}},index:null}}}});
 const late=mk(12),early=mk(0);
 const T={BufferAttribute:class{constructor(array,itemSize,normalized){Object.assign(this,{array,itemSize,normalized});}}};
 const result=await api.restoreDirect(T,reader,new Map([['late',late],['early',early]]),new Map());
 assert.equal(result.restored,2);
 assert.deepEqual([...early.attributes.position.array],[1,2,3]);
 assert.deepEqual([...late.attributes.position.array],[4,5,6]);
 const sliceReads=reads.filter(start=>start>=32);
 assert.deepEqual(sliceReads,[32,44],'attribute slices read in offset order, not target order');
});
