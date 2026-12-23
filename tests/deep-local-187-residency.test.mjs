import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const assets=fs.readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');
test('187 canonical sharing all devices, data cap constrained only',()=>{
 assert.match(assets,/const prepared=await dedupeGLBImages\(blob\)/);
 assert.match(assets,/shareIdenticalTextures\(g,memoryConstrainedDevice\(\)\)/);
 assert.match(assets,/if\(!capData\|\|!DATA_SLOTS\.has\(key\)\)return/);
 assert.doesNotMatch(assets,/memoryConstrainedDevice\(\)\?await dedupeGLBImages/);
});
test('187 pad window: no per-frame forced opaque, batch/LOD restored',()=>{
 assert.match(app,/__pad187Chain/);
 assert.match(app,/const _padWindow184=false/);
 assert.doesNotMatch(app,/forcedOpaque:_v184/);
});
