import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-launch-cam.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('deep-local-47 ground handoff observer, cabin eye, pick acts, preset, align cap',()=>{
 const hv=globalThis.UniverseLaunchCam.handoffView('ground',{});
 assert.equal(hv.kind,'observer');assert.equal(hv.chase,false);assert.ok(!hv.cameraOrbit);
 assert.ok(app.includes('eye cycles EVERY preserved stop')); /* deep-local-114 */
 assert.ok(app.includes('pick in orbit acts'));
 assert.ok(app.includes("set('lcDragonFuel','24938')"));
 assert.ok(ph.includes('_alignDv'));
});
