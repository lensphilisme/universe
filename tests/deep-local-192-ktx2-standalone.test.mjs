import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('app.js'),assets=read('lunx-assets.js'),cont=read('universe-continuous-earth.js'),terr=read('universe-terrain.js'),cine=read('universe-cinematic.js'),build=read('universe-build.js');
test('192 stamp',()=>assert.match(build,/2026-12-24-deep-local-197/));
test('192 standalone KTX2 encodes present, ETC1S dims',()=>{
 const want={'assets/tex/sky/nasa-milkyway-2020.ktx2':[4096,2048],'assets/tex/earth_daymap_2k.ktx2':[2048,1024],'assets/tex/sun_2k.ktx2':[2048,1024],'assets/tex/moon_lroc_2k.ktx2':[2048,1024],'assets/tex/earth_clouds_2k.ktx2':[2048,1024],'assets/terrain/earth-region.ktx2':[2048,2048]};
 for(const [f,[w,h]] of Object.entries(want)){
  const b=fs.readFileSync(new URL('../'+f,import.meta.url));
  assert.equal(b.subarray(0,4).toString('latin1'),'\xabKTX',f);
  assert.equal(b.readUInt32LE(20),w,f+' width');assert.equal(b.readUInt32LE(24),h,f+' height');
  assert.ok(b.readUInt32LE(40)>1,f+' mip levels');
 }
});
test('192 flip baked, clouds linear, region repair baked (map contract)',()=>{
 assert.match(assets,/192 standalone KTX2 twins/);assert.match(assets,/bake a\s*\n?\s*\*?\s*vertical flip/);
 assert.match(assets,/earth_clouds_2k\.jpg':\{ktx2:'assets\/tex\/earth_clouds_2k\.ktx2',srgb:false\}/);
 assert.match(assets,/earth-region\.jpg':\{ktx2:'assets\/terrain\/earth-region\.ktx2',srgb:true\}/);
 assert.match(terr,/repair baked into earth-region\.ktx2/);
});
test('192 KTX2-first loaders, shared keys stay JPG url',()=>{
 assert.match(app,/192 KTX2-first for mapped maps; registry\/queue key below stays/);
 assert.match(app,/192 KTX2-first for mapped standalone maps \(sky\)/);
 assert.match(cont,/192 KTX2-first for daymap\/clouds; shared\/queue keys stay the/);
 assert.match(terr,/192 earth-region KTX2 \(repair\+flip baked\), JPG fallback/);
 assert.match(app,/key:'shared:'\+\(UniverseRuntime\.sharedTextureKey\?\.\(url\)\?\?url\)/);
});
test('192 capStartup + anisotropy guards for compressed/released',()=>{
 assert.match(app,/never canvas-cap KTX2/);
 assert.match(app,/bind-time parameter; needsUpdate on a/);
 assert.match(app,/tex\.flipY=tex\.isCompressedTexture\?false:true/);
});
test('192 ordinary JPG CPU release with restore address',()=>{
 assert.match(assets,/function releaseOrdinary192/);assert.match(assets,/ordinary192:true/);
 assert.match(assets,/192 JPG fallback restore/);
 assert.match(app,/releaseOrdinary192\?\.\(t,'assets\/tex\/sky\/nasa-milkyway-2020\.jpg'\)/);
 assert.match(terr,/JPG fallback CPU release after repair/);
});
test('192 census RGBA identity capped list',()=>{
 assert.match(app,/rgbaIdentity192/);assert.match(app,/192 identity for uncompressed textures only, capped push/);
 assert.match(app,/rgbaIdentity192\.length<512/);assert.match(app,/\.slice\(0,24\)/);
});
test('192 far env release keeps environment identity + shadow armed rule',()=>{
 assert.match(cine,/function releaseFarEnv192/);assert.match(cine,/armed rule is not weakened/);
 assert.match(app,/releaseFarEnv192\?\.\(lcSurf\(\),worldScene\)/);
 assert.match(cine,/if\(freed\)shadow\.needsUpdate=true/);
});
