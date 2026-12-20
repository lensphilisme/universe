import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const simHtml=fs.readFileSync(new URL('../simulation.html',import.meta.url),'utf8');
const State=(await import('../universe-state.js')).default||globalThis.UniverseState;
test('cold Simulation entry: state seed has flight, no S shadow in baseTexTick/loadTexHiAllowed',()=>{
  const S=State.create({simMs:Date.now()});
  assert.equal(S.flight.launchActive,false);
  assert.ok(!app.includes('var L=window.UniverseLOD,S=window.UniverseLODSource'),
    'local S must never shadow global state S');
  assert.equal((app.match(/LS=window\.UniverseLODSource/g)||[]).length,2);
  // hold expression from baseTexTick, with LOD source present as LS
  const LS={bodies:()=>[],cameraPosition:()=>({x:0,y:0,z:0})};
  const hold=(typeof S.flight.launchActive!=='undefined'&&S.flight.launchActive)||
    (typeof S.view.surfaceActive!=='undefined'&&S.view.surfaceActive)||
    (typeof S.flight.simOrbit!=='undefined'&&!!S.flight.simOrbit);
  assert.equal(hold,false); assert.ok(LS.bodies);
  // wiring: state script loads in Simulation entry before app bundle bootstrap
  assert.ok(simHtml.indexOf('universe-state.js')>0);
  assert.match(simHtml,/2026-12-20-deep-local-125/);
});
