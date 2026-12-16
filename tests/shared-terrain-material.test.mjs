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
 assert.match(terrain,/const photoPath='assets\/terrain\/'\+\(spec\?\.image\|\|dem\.albedo\);/); /* polish32: registered photo acquired shared with descent patch */
 assert.ok(terrain.indexOf("imageryStatus={state:'ready',registered")<terrain.indexOf('group.userData.demApplied=true'));
 assert.match(terrain,/setMap\(T,ground,tex,spec\.span\)/);
 assert.match(terrain,/surfaceGeo\(cfg\.id,dem\.latitude,dem\.longitude,x,z\)/);
 assert.match(terrain,/mat\.map=map;/); // polish4: shared globe atlas object, no clone GPU copy
 assert.match(terrain,/mesh\.geometry\.setAttribute\('uv1',uv\)/);
 assert.match(terrain,/tex\.channel=1/);
});

test('nested measured elevation is consistent between ground and physical descent and never extends beyond coverage',()=>{
 const ctx=vm.createContext({window:{},console});
 vm.runInContext(terrain,ctx);
 vm.runInContext(read('universe-realism.js'),ctx);
 const T=ctx.window.UniverseTerrain,R=ctx.window.UniverseRealism;
 const d={latitude:.674,longitude:23.473,span:120000,n:2,heights:[100,100,100,100],source:'test regional',nativeSpacingM:1900,radiusM:1737400,detailSurvey:{span:680,n:2,heights:[110,110,110,110],source:'test nested',nativeSpacingM:2}};
 assert.equal(T.sample(d,0,0),110);
 assert.equal(T.sample(d,340,0),100);
 assert.equal(T.sample(d,500,0),100);
 for(const x of [0,150,290,315,339,341,500]){
  const g=R.surfaceGeo('moon',d.latitude,d.longitude,x,0);
  const q=R.localSurveyCoverage({localSurvey:d},g.lat,g.lon);
  assert.ok(Math.abs(q.heightM-T.sample(d,x,0))<1e-5);
  assert.equal(q.nativeSpacingM,x<=289?2:1900);
 }
});
