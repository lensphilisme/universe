import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('deep-local-65 UniverseState store defaults/identity/snapshot',()=>{
 const ctx={};vm.createContext(ctx);vm.runInContext(read('universe-state.js'),ctx);
 const U=ctx.UniverseState;assert.equal(U.version,1);assert.equal(U.current,null);
 const a=U.create({simMs:123}),b=U.create();
 assert.equal(a.clock.simMs,123);assert.equal(b.clock.simMs,0);
 assert.equal(a.clock.speed,86400);assert.equal(a.clock.paused,false);assert.equal(a.clock.dirSign,1);
assert.equal(a.view.surfaceActive,false);
 assert.equal(a.flight.launchActive,false);assert.equal(a.frame.route,null);
 a.clock.speed=1;assert.equal(b.clock.speed,86400); /* instances independent */
 const surf={id:'earth'},dest={id:'moon'},orbit={id:'earth'},transfer={};
 a.view.currentSurf=surf;a.view.destinationView=dest;a.flight.simOrbit=orbit;a.flight.physicalTransfer=transfer;
 assert.equal(a.view.currentSurf,surf);assert.equal(a.flight.physicalTransfer,transfer); /* identity, never cloned */
 const snap=U.snapshot(a);
 assert.equal(snap.view.currentSurf,'earth');assert.equal(snap.view.destinationView,'moon');
 assert.equal(snap.flight.simOrbit,'earth');assert.equal(snap.flight.physicalTransfer,true);
 assert.equal(U.snapshot(null),null);
});
test('deep-local-65 animate/destination/surface split + state wiring',()=>{
 const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js');
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */ /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 */ /* deep-local-75 +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE */);
 for(const s of ['function animateObservatoryCamera','function animateObservatoryRender','function updateSiteTags'])assert.ok(!sim.includes(s),s+' in sim');
 assert.ok(!obs.includes('function animateLaunchHousekeeping'));
 assert.ok(sim.includes('function animateLaunchHousekeeping'));
 assert.ok(obs.includes('function animateObservatoryCamera'));
 assert.ok(app.includes('var S=window.UniverseState.create({simMs:assetParityEpoch??Date.now()})'));
 assert.ok(app.includes("S.frame.route='surface'")&&app.includes("S.frame.route='destination'")&&app.includes("S.frame.route='observatory'"));
 assert.ok(!/\bvar (simMs|speed|paused|surfaceActive|destinationView|launchActive|simOrbit|physicalTransfer)\b/.test(app));
 for(const page of ['simulation.html','observation.html']){
  const html=read(page);assert.ok(html.includes('universe-state.js?v=2026-12-23-deep-local-186'),page);
  assert.ok(html.indexOf('universe-state.js')<html.indexOf('renderer-bootstrap.js'),page+' order');
 }
 for(const m of ['simulation/manifest.json','observation/manifest.json'])
  assert.ok(!read(m).includes('universe-state.js'),m+' must not exclude shared store');
 assert.ok(read('universe-integration.js').includes('Object.assign(window.UniverseState'));
 new vm.Script(sim);new vm.Script(obs);
 assert.ok(read('universe-build.js').includes('2026-12-23-deep-local-186'));
});
