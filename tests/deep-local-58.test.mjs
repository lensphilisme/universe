import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
/* deep-local-58 one-scene step 3 (safe): shared frame descriptor +
 * camera fov continuity. Launch orbit fov carried in cameraOrbit,
 * ground surface fov carried as observer zoom; destination
 * chase/return no longer hardcode 55 vs launch 60. Scenes/roots
 * NOT merged (bg/fog/env/layers/units differ) — step 4. */
test('deep-local-58 handoff carries fov',async()=>{
 await import('../universe-launch-cam.js');
 const Cam=globalThis.UniverseLaunchCam;
 assert.equal(Cam.handoffView('dragon',{dist:24,fov:60}).cameraOrbit.fov,60);
 assert.equal(Cam.handoffView('dragon',{dist:24,fov:42}).cameraOrbit.fov,42);
 assert.ok(Math.abs(Cam.handoffView('ground',{fov:74}).lookOrbit.zoom-74/60)<1e-9);
 assert.ok(Math.abs(Cam.handoffView('ground',{}).lookOrbit.zoom-74/60)<1e-9);
});
test('deep-local-58 shared frame + no hardcoded chase fov',()=>{
 const app=read('app.js');
 /* deep-local-155: shared eye-relative frame contract deleted;
  * one floating-origin metre frame descriptor instead. */
 assert.ok(!app.includes('window.UniverseSharedFrame'));
 assert.ok(app.includes('window.UniverseMetreFrame='));
 assert.ok(app.includes('frame:(window.UniverseMetreFrame?'));
 assert.ok(!app.includes('destinationCamera.fov=55'));
 assert.ok(read('universe-build.js').includes('2026-12-23-deep-local-188'));
});
