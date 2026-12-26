import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const require=createRequire(import.meta.url);
/* deep-local-84 (local only): landingHazards sim-only realism-flight augment. */
test('84 core alone lacks landingHazards, flight augment registers it',()=>{
 const ctx={console,setTimeout,clearTimeout};ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(read('universe-realism.js'),ctx);
 assert.equal(ctx.UniverseRealism.landingHazards,undefined);
 assert.ok(!read('universe-realism.js').includes('function landingHazards('));
 vm.runInContext(read('universe-realism-flight.js'),ctx);
 assert.equal(typeof ctx.UniverseRealism.landingHazards,'function');
 const h=ctx.UniverseRealism.landingHazards(null,0,0,'moon');assert.equal(h.status,'unavailable');assert.equal(h.obstacles,'unknown');
});
test('84 Node require yields full API; augment only in Simulation page',()=>{
 const R=require('../universe-realism.js');
 assert.equal(typeof R.landingHazards,'function');
 assert.ok(R.PLACES.some(p=>p.id==='ksc'));
 const obsMan=JSON.parse(read('observation/manifest.json'));
 assert.ok(obsMan.excludeScripts.includes('universe-realism-flight.js'));
 assert.ok(read('simulation.html').includes('src="gen/universe-realism-flight.js'));
 assert.ok(!read('observation.html').includes('src="gen/universe-realism-flight.js'));
});
