import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const model=fs.readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
const assets=fs.readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');
const build=fs.readFileSync(new URL('../universe-build.js',import.meta.url),'utf8');
test('190 stamp',()=>{assert.match(build,/2026-12-24-deep-local-197/);});
test('190 light budget every production device, before first paint',()=>{
 assert.match(model,/190 light budget every production device/);
 assert.match(model,/updateLighting\(null,true\); \/\*190 selection before first paint\*\//);
 assert.match(model,/registerCloneLights190/);
 assert.match(model,/o\.visible=i<6/);
});
test('190 pinned GPU packages admitted in production, opt-out kept',()=>{
 assert.match(assets,/190 pinned in-tree packages/);
 assert.match(assets,/params\.get\('v60gpu'\)==='0'/);
 assert.match(assets,/KHR_texture_basisu/);
});
test('190 GPU candidate packages present with manifests',()=>{
 for(const k of ['launchpad','lunx-site-v60','lunx-booster-v60','lunx-upper-v60']){
  const m=JSON.parse(fs.readFileSync(new URL(`../assets/models/${k}-gpu-candidate/manifest.json`,import.meta.url),'utf8'));
  assert.equal(m.sourceKind,k);assert.ok(m.textureEvidenceCount>0,k);
  assert.ok(m.extensions.includes('KHR_texture_basisu'),k);
  for(const p of m.parts)assert.ok(fs.existsSync(new URL(`../assets/models/${k}-gpu-candidate/${p.path}`,import.meta.url)),k+' '+p.path);
 }
});
test('190 compressed duplicates share canonical GPU texture',()=>{
 assert.match(assets,/texDefSource190/);
 assert.match(assets,/compressed KTX2 duplicates share one canonical GPU texture/);
 assert.doesNotMatch(assets,/tex\.isCompressedTexture\|\|tex\.isDataTexture/);
 assert.match(assets,/never canvas-cap KTX2/);
});
test('190 road/site KTX2 maps present',()=>{
 for(const f of ['road-albedo.ktx2','road-normal.ktx2','road-roughness.ktx2','earth-site-hd.ktx2'])
  assert.ok(fs.existsSync(new URL(`../assets/terrain/${f}`,import.meta.url)),f);
});
