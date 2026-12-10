import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const terrain=read('universe-terrain.js'),descent=read('universe-descent-visual.js');
test('registered photograph metadata is identical across ground and descent; Mars HD is coordinate gated',async()=>{
 const manifest={siteLatitude:18.44,siteLongitude:77.45,span:680,nativeMPerPixel:.25,image:'site.jpg',source:'survey'};
 const ctx=vm.createContext({window:{},fetch:async()=>({ok:true,json:async()=>manifest}),console});
 vm.runInContext(terrain,ctx);
 const api=ctx.window.UniverseTerrain;
 const moon={latitude:.674,longitude:23.473,albedo:'moon-albedo.jpg',albedoSource:'NASA LRO NAC'};
 const a=await api.localPhotoSpec('moon',moon),b=await api.localPhotoSpec('moon',{...moon});
 assert.equal(a,b);assert.equal(a.span,680);assert.equal(a.nativeMPerPixel,1);
 const mars={latitude:18.44,longitude:77.45,albedo:'mars-albedo.jpg'};
 assert.equal((await api.localPhotoSpec('mars',mars)).image,'site.jpg');
 assert.equal((await api.localPhotoSpec('mars',{...mars,latitude:19})).image,'mars-albedo.jpg');
 assert.equal(await api.localPhotoSpec('titan',{albedo:'huygens.jpg'}),null);
 assert.match(descent,/UniverseTerrain\.localPhotoSpec\(id,survey\)/);
});
test('terrain completion waits for the actual local image and the LOD uses shared geographic UV coordinates',()=>{
 assert.match(terrain,/const tex=await texture\(T,'assets\/terrain\/'\+\(spec\?\.image\|\|dem\.albedo\)\)/);
 assert.ok(terrain.indexOf("imageryStatus={state:'ready',registered")<terrain.indexOf('group.userData.demApplied=true'));
 assert.match(terrain,/setMap\(T,ground,tex,spec\.span\)/);
 assert.match(terrain,/surfaceGeo\(cfg\.id,dem\.latitude,dem\.longitude,x,z\)/);
 assert.match(terrain,/mat\.map=map\.clone\(\)/);
 assert.match(terrain,/mesh\.geometry\.setAttribute\('uv1',uv\)/);
 assert.match(terrain,/tex\.channel=1/);
});
