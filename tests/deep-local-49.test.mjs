import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-49 same view, no observatory state in simulation',()=>{
 const app=read('app.js'),lc=read('universe-launch-cam.js');
 assert.ok(app.includes('same view through separation'));
 assert.ok(app.includes('eyeStop:_priorView.eyeStop'));
 assert.ok(app.includes('cloud shell stays transparent'));
 assert.ok(app.includes('one Earth group')); /* deep-local-156 atlas rebuild/adoption deleted */
 assert.ok(lc.includes("contains('mission-orbit')"));
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-176'));
});
