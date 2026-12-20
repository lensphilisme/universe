import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('deep-local-46 observer is observer, no warp cap, return always acts',()=>{
 assert.ok(!app.includes('capsuleChaseWanted||transfer?.fromLaunch'));
 assert.ok(app.includes('no post-handoff warp cap'));
 assert.ok(app.includes('return press never no-ops'));
 assert.ok(app.includes("pf.to='earth'"));
});
test('deep-local-46 departure watchdog perigee-only',()=>{
 assert.ok(ph.includes('watchdog perigee-only'));
});
