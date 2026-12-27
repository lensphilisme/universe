import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const rv=read('universe-return-visual.js'),ea=read('universe-entry-aero.js'),
 rec=read('universe-recovery.js'),vd=read('universe-vehicle-detail.js');
await import('../universe-entry-aero.js');await import('../universe-recovery.js');
const EA=globalThis.UniverseEntryAero,REC=globalThis.UniverseRecovery;

test('229c recovery main radius = CdA diameter/2, drogue likewise',()=>{
 const main=REC.state({phase:'main',mainFraction:1,canopy:{inflation:1,pressureFactor:1,phase:'main'},t:10});
 assert.ok(Math.abs(main.radius-EA.CANOPY_DIAMETER_M.main/2)<1e-9,main.radius);
 assert.ok(Math.abs(main.radius-13.9)<.05);
 const drogue=REC.state({phase:'drogue',drogueFraction:1,canopy:{inflation:1,pressureFactor:1,phase:'drogue'},t:10});
 assert.ok(Math.abs(drogue.radius-EA.CANOPY_DIAMETER_M.drogue/2)<1e-9,drogue.radius);
 assert.doesNotMatch(rec,/16\.45/);
 assert.match(rec,/envMapIntensity:\.35/); // day-side white gores not env-blown/navy
});
test('229c spray alpha visible vs day ocean, plasma unchanged',()=>{
 assert.match(ea,/kind<1\.5\?\.5:kind>3\.5\?\.48:\.30/);
 assert.match(ea,/kind>3\.5&&kind<4\.5\?1\.35/);
 assert.match(ea,/entry-aero-family-shared-229c/);
});
test('229c turbulence clock is sim-flow, capped, no wall-only crawl',()=>{
 assert.match(rv,/snapshot\.t-set\._flowT/);
 assert.match(rv,/speedRel\|\|7900\)\/7900/);
 assert.match(rv,/\.5\/\(2\+6\*u\.glow\.value\)/); // advance cap .5/frame at warp
 assert.doesNotMatch(rv,/clock\.value\+=_dt\*\(2\+6/);
 assert.match(rv,/flowClock:set\._flow/);
});
test('229c Dragon hatch recess black, no pale triangle / navy ring guards kept',()=>{
 assert.match(vd,/multiplyScalar\(\.18\)/);
 assert.ok(!/dpBW=/.test(vd)); // 241 owner authored gradient exact, binarisation removed
});
