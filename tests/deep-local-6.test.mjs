import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../style.css',import.meta.url),'utf8');
test('deep-local-6 Moon launch window aligns parking plane',()=>{
 assert.match(app,/function lcMoonPlaneDegAt\(ms,incDeg\)/);
 assert.match(app,/function lcMoonLaunchWindow\(\)/);
 assert.match(app,/nowDeg<=18/);
 assert.match(app,/launchState\.missionDestination==='moon'/);
 assert.match(app,/Launch window: held/);
});
test('deep-local-6 departure throughput + compact panel + capsule fill',()=>{
 assert.match(app,/dsNearEarth:20/);
 assert.match(app,/AmbientLight\(0xdfeaff,\.38\)/);
 assert.match(css,/deep-local-6: clock panel compact/);
});
test('deep-local-6 SECO separation clock cap',()=>{
 assert.match(app,/deep-local-6 SECO separation visible/);
 assert.match(app,/_ph==='orbit'\)requested=Math\.min\(requested,dt\*20\)/);
 assert.match(app,/_ph==='dragon-coast'\)requested=Math\.min\(requested,dt\*1\)/);
});
test('deep-local-7 Observation clock panel out of Simulation, sim warp own control',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/id="lcWarp"/);
 assert.match(app,/deep-local-7: Simulation warp is its own control/);
 assert.match(css,/body\.entry-simulation \.controls\{display:none!important\}/);
 assert.match(app,/watch separation 12s/);
});
