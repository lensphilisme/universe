import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('app.js'),model=read('lunx-model.js');
test('takeover-9 stamp',()=>{
 assert.match(read('universe-build.js'),/2026-12-21-deep-local-153/);
 assert.match(read('index.html'),/universe-build" content="2026-12-21-deep-local-153"/);
});
test('duplicate capsule preload removed entirely',()=>{
 assert.match(app,/function preloadCapsuleVisual\(reason\)\{capsulePreloadDeferred=false;return;\}/);
 assert.doesNotMatch(app,/proven-idle-window/);
 assert.doesNotMatch(app,/capsule-load-window/);
});
test('destination capsule is adopted launch capsule, no second parse',()=>{
 assert.match(app,/adoptCapsule\?\.\(\)/);
 assert.match(app,/state:'ready',adopted:true,loadMs:0/);
 assert.match(model,/adoptCapsule\(\)\{/);
 assert.match(model,/group\.add\(upper\)/);
 assert.match(model,/releaseAdoptedCapsule\(\)/);
 assert.match(model,/reset\(\)\{resetComponentRegistry\(\);this\.releaseAdoptedCapsule\(\)/);
});
test('adopted capsule never released as duplicate; cleared on pad reset',()=>{
 assert.match(app,/if\(destinationReturnModel\?\.adopted\)return;if\(launchDuplicateReleased/);
 assert.match(app,/destinationReturnModel\?\.adopted\)destinationReturnModel=null/);
});
