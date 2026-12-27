import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const rv=read('universe-return-visual.js'), fl=read('universe-flame.js');
test('thermal emission stays in gas volume without postprocessing or halo',()=>{
 assert.doesNotMatch(rv,/entryFire198|EffectComposer|UnrealBloom|WebGLRenderTarget/);
 assert.match(rv,/trans\*opacity\*hot/);
 assert.match(rv,/plasma.visible=active&&!broken&&u.glow.value>\.01/);
});
test('entry and canopy lighting responds to heat and phase',()=>{
 assert.match(rv,/PointLight\(0xff6420,0,r\*18,2\)/);
 assert.match(rv,/heatLight\*heatLight\*110/);
 assert.match(rv,/phase==='main'\|\|snapshot\?\.phase==='drogue'\?60:26/);
});
test('shield and gas emission depend on local temperature and optical depth',()=>{
 assert.match(rv,/drGrain\)\*uDragonGlow\*uDragonGlow/);
 assert.match(rv,/198fire shell lower-band/);
 assert.match(rv,/strength\*strength\*2\.3\*opticalStep/); /* laneA241 downstream wake translucent, was 3.6 solid slab */
 assert.match(fl,/opticalStep\*\(\.82\+1\.08\*uThrottle\)/);
 assert.match(fl,/uDensity\*mixGas\*tail\*dilution/);
});
test('recovery is versioned and loads before the return renderer in Simulation alone',()=>{
 const stamp=read('universe-build.js').match(/var STAMP = '([^']+)'/)[1];
 const sim=read('simulation.html');
 const a=sim.indexOf('universe-recovery.js?v='+stamp);
 assert.ok(a>0&&a<sim.indexOf('universe-return-visual.js?v='+stamp));
 assert.doesNotMatch(read('observation.html'),/universe-recovery\.js/);
});
