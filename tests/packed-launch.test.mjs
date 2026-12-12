import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto,createHash} from 'node:crypto';
const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const source=read('lunx-assets.js').toString();
function setup(fetch){
 const window={};
 vm.runInNewContext(source,{window,fetch,Blob,Response,DecompressionStream,console,crypto:webcrypto,
  setTimeout,clearTimeout,AbortController,performance,location:{href:'https://launch.invalid/'},URL});
 return window.LunxAssets;
}
test('shipped gzip objects reconstruct all seven original parts, fetching shared objects once',async()=>{
 const seen=new Set(),cache=new Map();
 const api=setup(async url=>{
  assert.match(url,/^assets\/models\/launch-gzip\/[0-9a-f]{64}\.gz$/);
  assert.ok(!seen.has(url));seen.add(url);
  const data=read(url);assert.equal(sha(data),url.split('/').pop().split('.')[0]);
  return new Response(data);
 });
 let bytes=0,raw=0;
 for(const name of ['launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60']){
  const manifest=JSON.parse(read('assets/models/'+name+'/manifest.json'));
  const all=createHash('sha256');
  for(const p of manifest.parts){
   const blob=await api.packedPart(p,cache,n=>bytes+=n);
   const data=Buffer.from(await blob.arrayBuffer());
   assert.equal(data.length,p.size);assert.equal(sha(data),p.sha256);
   all.update(data);raw+=data.length;
  }
  assert.equal(all.digest('hex'),manifest.sha256);
 }
 assert.equal(raw,220761920);assert.ok(bytes<120*1024**2);
});
test('invalid packed range rejected before fetching and malformed gzip falls back to SHA-verified original',async()=>{
 const good=Buffer.from('0123456789original verified test file');
 const part={size:good.length,sha256:sha(good),path:'part-000.bin',packed:{
  chunks:[{id:'0'.repeat(64),size:6,bytes:good.length}],slices:[[0,1,good.length]]}};
 const calls=[];
 const api=setup(async url=>{
  calls.push(url);
  if(url.endsWith('manifest.json'))return Response.json({version:1,bytes:good.length,parts:[part]});
  return new Response(url.endsWith('.gz')?'broken':good);
 });
 await assert.rejects(api.packedPart(part,new Map(),()=>{}),/range/);
 assert.equal(calls.length,0);
 part.packed.slices[0][1]=0;
 const blob=await api.readParts('test');
 assert.equal(sha(Buffer.from(await blob.arrayBuffer())),part.sha256);
 assert.equal(calls.length,3);
});

test('repartitioned GPU files exactly match the accepted assembled hashes and the source pins',()=>{
 const A=setup(()=>{throw Error('unexpected request');});
 const release=JSON.parse(read('assets/models/v60-gpu-release-approved.json'));
 assert.ok(A.validateGPURelease(release));
 assert.equal(release.packages.length,4);
 for(const record of release.packages){
  const base='assets/models/'+record.kind+'/';
  const m=JSON.parse(read(base+'manifest.json'));
  assert.ok(A.validateGPUCandidate(m,record.kind));
  const full=createHash('sha256');
  for(const p of m.parts){
   const bytes=read(base+p.path);
   assert.equal(bytes.length,p.size);assert.equal(sha(bytes),p.sha256);
   full.update(bytes);
  }
  assert.equal(full.digest('hex'),record.sha256);
 }
});

test('compressed scenery has the original pixel dimensions, intact chunks and matching JPEG sources',()=>{
 const manifest=JSON.parse(read('assets/terrain/ktx2.json'));
 assert.equal(Object.keys(manifest).length,7);
 for(const [url,m] of Object.entries(manifest)){
  const data=Buffer.concat(m.paths.map(read));
  assert.equal(sha(read(url)),m.source);assert.equal(sha(data),m.sha256);
  assert.equal(data.readUInt32LE(20),m.width);assert.equal(data.readUInt32LE(24),m.height);
  assert.ok(data.readUInt32LE(40)>1,'mip chain');
 }
});

test('WebGL can upload every ETC2 level without partial block sub-images',()=>{
 // Check both vendored entry points. The app uses the classic build,
 // while module consumers import the unminified r180 renderer.
 const bundle=read('lib/three.min.js').toString();
 const module=read('lib/three-r180/build/three.module.js').toString();
 const expr=bundle.match(/ze=(S\.isVideoTexture!==!0[^,]*),Ke=/)?.[1];
 assert.ok(expr,'review ETC2 upload strategy when upgrading Three');
 for(const [format,immutable] of [[0x9274,false],[0x9278,false],[0x93b0,true],[1023,true]]){
  assert.equal(vm.runInNewContext(expr,{S:{format}}),immutable);
 }
 assert.match(module,/texture\.format !== RGB_ETC2_Format && texture\.format !== RGBA_ETC2_EAC_Format/);
 assert.doesNotMatch(source,/texture\.mipmaps=texture\.mipmaps\.slice/);
});

test('ordinary launch avoids the GPU download unless explicitly requested on a supported device',async()=>{
 const window={};
 let requests=0;
 const fetch=async(url,{signal})=>{
  requests++;
  assert.equal(url,'assets/models/v60-gpu-release-approved.json');
  assert.equal(signal.aborted,false);
  return new Response(read(url));
 };
 vm.runInNewContext(source.replace('window.LunxAssets={','window.LunxAssets={approvedGPURelease,'),
  {window,fetch,crypto:webcrypto,AbortController,setTimeout,clearTimeout});
 const api=window.LunxAssets;
 api.setRenderer({isWebGLRenderer:true,extensions:{has:name=>name==='WEBGL_compressed_texture_etc'}});
 const opt=new URLSearchParams('v60gpu=1');
 assert.equal(await api.approvedGPURelease(new URLSearchParams()),false);
 assert.equal(await api.approvedGPURelease(opt,{mode:'partitioned-gpu-candidate'}),false);
 assert.equal(requests,0);
 assert.equal(await api.approvedGPURelease(opt),true);
 assert.equal(requests,1);
});

test('even opt-in GPU flights reserve the compressed pad for explicit startup QA',()=>{
 const selection=source.match(/const padKind=([^;]+);/)?.[1];
 assert.ok(selection);
 for(const [diagnosticGPU,productionGPU,expected] of [
  [false,false,'launchpad'], [false,true,'launchpad'], [true,false,'launchpad-gpu-candidate']
 ]){
  assert.equal(vm.runInNewContext(selection,{diagnosticGPU,productionGPU,gpuCandidate:productionGPU||diagnosticGPU}),expected);
 }
});
