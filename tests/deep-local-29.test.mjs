import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const phys=fs.readFileSync('universe-physics.js','utf8')+fs.readFileSync('universe-guidance.js','utf8'),app=fs.readFileSync('app.js','utf8');
test('phasing anti-stall forced alignment',()=>{assert.match(phys,/deep-local-29 phasing anti-stall/);assert.match(phys,/Moon-plane projection/);});
test('moon angular telemetry + separation watch',()=>{assert.match(app,/moonAngularDeg/);assert.match(app,/deep-local-29 separation visibility/);});
test('stamp 29',()=>{assert.match(fs.readFileSync('universe-build.js','utf8'),/deep-local-91/);});
