import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const assets=fs.readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const cine=fs.readFileSync(new URL('../universe-cinematic.js',import.meta.url),'utf8');
const build=fs.readFileSync(new URL('../universe-build.js',import.meta.url),'utf8');
test('191 stamp',()=>assert.match(build,/2026-12-24-deep-local-198/));
test('191 staged upload + CPU mip release with restore address',()=>{
 assert.match(assets,/stageUpload191/);assert.match(assets,/releaseCpuMips191/);
 assert.match(assets,/restoreReleased191/);assert.match(assets,/16\*1048576/);
 assert.match(app,/restoreReleased191/);
});
test('191 detail normals KTX2, far1024 pad/site packages',()=>{
 assert.match(cine,/191 detail normals KTX2/);
 for(const f of ['assets/lighting/detail/steel-normal.ktx2','assets/lighting/detail/concrete-normal.ktx2','assets/models/launchpad-far1024-gpu-candidate/manifest.json','assets/models/lunx-site-v60-far1024-gpu-candidate/manifest.json'])
  assert.ok(fs.existsSync(new URL('../'+f,import.meta.url)),f);
 assert.match(assets,/far1024/);
});
test('191 census format + duplicate groups',()=>{
 assert.match(app,/textureFormats191/);assert.match(app,/duplicateGroups191/);assert.match(app,/gpuBytes191/);
});
