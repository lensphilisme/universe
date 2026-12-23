import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-52 simulation boots without observation DOM, dead construction skipped',()=>{
 const app=read('app.js'),phys=read('universe-physics.js')+read('universe-guidance.js');
 assert.ok(!app.includes("document.getElementById('followStop').onclick"));
 assert.ok(app.includes("(document.getElementById('followStop')||{}).onclick"));
 assert.ok(app.includes('sidePanel?.addEventListener'));
 assert.ok(app.includes('catalogue observatory-only'));
 assert.ok(!app.includes('var shipGroup=')&&!app.includes('var flight={')&&!app.includes('var buildShip=')&&!app.includes('var shipHit=')); /* deep-local-101: ship/flight state excised, not merely nulled */
 assert.ok(app.includes('idleAllowed:entered&&!hold&&!isSimulationEntry()'));
 assert.ok(app.includes('evictDestination(id);cached=null'));
 assert.ok(phys.includes('candidate scored at 60'));
 assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-183'));
 assert.ok(read('simulation.html').includes('2026-12-22-deep-local-183')); /* exact current stamp, stronger than substring era pin */
});
