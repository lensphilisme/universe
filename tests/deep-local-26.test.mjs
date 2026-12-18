import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('simulation loads no observation travel/transit code',()=>{const s=r('simulation.html');assert.ok(!s.includes('universe-observation.js'));assert.ok(!s.includes('universe-transit.js'));assert.ok(!s.includes('id="transitHud"'));assert.ok(!/<a id="entryPickObservation"/.test(s));});
test('entry lock absolute, observation paths refuse simulation',()=>{const a=r('app.js');assert.match(a,/__UNIVERSE_ENTRY_LOCK&&kind!==window\.__UNIVERSE_ENTRY_LOCK/);assert.match(a,/openDestinationPicker\(from\)\{ if\(window\.__UNIVERSE_ENTRY_LOCK==='simulation'\)return false/);assert.match(a,/startObserverTransit\(from,to,opts\)\{ if\(window\.__UNIVERSE_ENTRY_LOCK==='simulation'\)return false/);});
test('observation keeps its world',()=>{assert.ok(r('observation.html').includes('universe-observation.js'));});
