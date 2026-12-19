import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const dr=fs.readFileSync(new URL('../universe-dragon-return.js',import.meta.url),'utf8');
const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8');
test('deep-local-45 second return solver trunk + chute gates unified',()=>{
 assert.ok(dr.includes('trunkJettisoned?9500+fuelKg'));
 assert.ok(dr.includes('m0.speed<=180')&&dr.includes('m0.speed<=80'));
 assert.ok(!dr.includes('m0.speed<=55'));
});
test('deep-local-45 steeper deorbit, early Deploy queues',()=>{
 assert.ok(ph.includes('periAlt<40000'));
 assert.ok(ph.includes('Deploy queued'));
});
