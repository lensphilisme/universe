import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const V=(await import('../universe-vehicles.js')).default||globalThis.UniverseVehicles;
test('catalog real params',()=>{assert.equal(V.get('crew-dragon').thrustN,1600);assert.equal(V.get('orion-esm').thrustN,26600);assert.equal(V.get('dragon-sm').modelled,true);assert.match(V.get('dragon-sm').name,/modelled/);});
test('dropdown not radios + wiring',()=>{const w=fs.readFileSync(new URL('../universe-walkthrough.js',import.meta.url),'utf8');assert.match(w,/lcSpacecraft.*wt-dropdown/s);const a=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');assert.match(a,/thrustN:plan\.thrustN/);const i=fs.readFileSync(new URL('../tools/shell.html',import.meta.url),'utf8');assert.match(i,/select id="lcSpacecraft"/);});
test('dv pricing differs by isp/dry',()=>{const dv=c=>c.ispS*9.80665*Math.log((c.dryFloorKg+8600)/c.dryFloorKg);assert.ok(dv(V.get('orion-esm'))<dv(V.get('crew-dragon')));});
