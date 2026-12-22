import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('continuous frame: no flat pad clamp pinning camera at T+8:34',()=>{const c=r('universe-launch-cam.js');assert.match(c,/L\.padPos && !\(CE && L\.continuous && L\.continuous\.origin\)/);});
test('drag release listened on window, no stale pointer hijack',()=>{const c=r('universe-launch-cam.js');assert.match(c,/window:canvas\)\.addEventListener\('pointerup', endPointer\)/);assert.match(c,/window:canvas\)\.addEventListener\('pointercancel', endPointer\)/);});
test('stamp deep-local-27 everywhere',()=>{for(const f of['universe-build.js','index.html','simulation.html','observation.html'])assert.ok(r(f).includes('2026-12-22-deep-local-179'),f);});
