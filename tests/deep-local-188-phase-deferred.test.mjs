import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const assets=fs.readFileSync(new URL('../lunx-assets.js',import.meta.url),'utf8');
test('188 warmup: return/cutaway/sky/depth deferred, abort draco pad-now',()=>{
 assert.match(app,/deferredWarmup188/);
 assert.match(app,/releaseDeferredWarmup188/);
 assert.match(app,/draco\|superdraco\|plume\|nozzle/);
 assert.doesNotMatch(app,/prepareCutaway\?\.\(\)\|\|\[\]\)\)if\(o&&o\.material&&o\.geometry\)effects\.push/);
 assert.match(app,/__warmup188/);
});
test('188 sharing: anisotropy not in share key, canonical max',()=>{
 assert.doesNotMatch(assets,/tex\.anisotropy\|\|1,v\(tex\.repeat\)/);
 assert.match(assets,/canonical max anisotropy/);
});
