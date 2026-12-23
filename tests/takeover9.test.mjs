import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('app.js'),model=read('lunx-model.js');
test('takeover-9 stamp',()=>{
 assert.match(read('universe-build.js'),/2026-12-23-deep-local-188/);
 assert.match(read('index.html'),/universe-build" content="2026-12-23-deep-local-188"/);
});
test('duplicate capsule preload deleted entirely (158)',()=>{
 assert.doesNotMatch(app,/preloadCapsuleVisual|capsulePreloadDeferred/);
});
test('destination capsule is flown launch capsule, no second parse/adoption (158)',()=>{
 assert.doesNotMatch(app,/adoptCapsule/);
 assert.match(app,/flownCapsule/);
 assert.match(model,/Flown Crew Dragon \(one model\)/);
 assert.doesNotMatch(model,/adoptCapsule|releaseAdoptedCapsule/);
 assert.match(model,/reset\(\)\{resetComponentRegistry\(\);resetFlownCapsule\(\)/);
});
test('flown capsule never released as duplicate; reference cleared on pad reset (158)',()=>{
 assert.doesNotMatch(app,/launchDuplicateReleased|releaseLaunchDuplicate/);
 assert.match(app,/destinationReturnModel\?\.flown\)destinationReturnModel=null/);
});
