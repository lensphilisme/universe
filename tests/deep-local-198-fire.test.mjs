import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const rv=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');
const fl=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');
test('198fire selective bloom: halo sprite only, no composer/RT',()=>{
 assert.match(rv,/entryFire198/);assert.match(rv,/AdditiveBlending,toneMapped:false/);
 assert.doesNotMatch(rv,/EffectComposer|UnrealBloom|WebGLRenderTarget/);
 assert.match(rv,/halo\.visible=k>\.01/); // cold = no bloom
});
test('198fire entry/chute light reaches canopy, heat vs fill',()=>{
 assert.match(rv,/PointLight\(0xff6420,0,r\*18,2\)/);
 assert.match(rv,/heatLight\*heatLight\*110/);
 assert.match(rv,/phase==='main'\|\|snapshot\?\.phase==='drogue'\?60:26/);
});
test('198fire HDR emissive shield+shell, plasma, plume, jet',()=>{
 assert.match(rv,/vec3\(1\.65,0\.40,0\.045\)\*uDragonGlow\*uDragonGlow/);
 assert.match(rv,/198fire shell lower-band/);
 assert.match(rv,/1\.0\+strength\*1\.15/);
 assert.match(fl,/1\.35\*uThrottle; \/\*198fire selective plume bloom/);
 assert.match(fl,/198fire selective jet bloom/);
});
test('198fire stamp',()=>{
 const b=fs.readFileSync(new URL('../universe-build.js',import.meta.url),'utf8');
 assert.match(b,/2026-12-24-deep-local-198/);
});
