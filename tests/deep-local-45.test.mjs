import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const dr=fs.readFileSync(new URL('../universe-dragon-return.js',import.meta.url),'utf8');
const ph=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('deep-local-45 second return solver trunk + chute gates unified',()=>{
 assert.ok(dr.includes('trunkJettisoned?Math.min(dryKg,9500)+fuelKg'));
 assert.ok(dr.includes('drogueMaxSpeedMps:180')&&dr.includes('mainMaxSpeedMps:80')&&dr.includes('m0.q<=VEHICLE.drogueMaxQM2')&&dr.includes('m0.q<=VEHICLE.mainMaxQM2')); /* deep-local-93 gates named + q caps unified with guidance */
 assert.ok(!dr.includes('mainMaxSpeedMps:55'));
});
test('deep-local-45 steeper deorbit, early Deploy queues',()=>{
 assert.ok(ph.includes('periAlt<40000'));
 assert.ok(ph.includes('Deploy queued'));
});
