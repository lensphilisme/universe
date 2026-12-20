import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-48 observation leaks closed in simulation',()=>{
 const app=read('app.js'),css=read('picker.css'),sim=read('simulation.html'),ui=read('universe-ui-ux.js'),integ=read('universe-integration.js');
 assert.ok(app.includes("__UNIVERSE_ENTRY_LOCK==='simulation'||")); // lock-aware before choose
 assert.ok(app.includes("location.href='index.html'")); // gate back never resurrects observation
 assert.ok(css.includes('#entryPicker[hidden]'));
 for(const id of ['id="transitHud"','id="flightHud"','atmoEntry','travelDisc','cockpitMount" aria-label'])assert.ok(!sim.includes(id),id); /* deep-local-98: transitHud/flightHud deleted; name only in retirement comment */
 assert.ok(sim.includes('deep-local-98 dead stack retired'));
 assert.ok(ui.includes("ENTRY_LOCK === 'simulation') return"));
 assert.ok(integ.includes("cockpit mount IIFE deleted")) /* deep-local-63 */;
 assert.ok(app.includes('function updateTelemetry(){if(typeof isSimulationEntry'));
});
