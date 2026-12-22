import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../style.css',import.meta.url),'utf8');
test('deep-local-6 Moon launch window aligns parking plane',()=>{
 assert.match(app,/function lcMoonPlaneDegAt\(ms,incDeg\)/);
 assert.match(app,/function lcMoonLaunchWindow\(\)/);
 assert.match(app,/nowDeg<=18/);
 assert.match(app,/lcVal\('lcMissionDestination'\)/);
 assert.match(app,/Holding for Moon window/);
});
test('deep-local-6 departure throughput + compact panel + capsule fill',()=>{
 assert.match(app,/dsNearEarth:20/);
 assert.match(app,/worldAmbient=new THREE.AmbientLight/); /* deep-local-157 one rig */
 assert.match(css,/deep-local-6: clock panel compact/);
});
test('deep-local-6 SECO separation clock cap',()=>{
 assert.match(app,/deep-local-6 SECO separation visible/);
 assert.match(app,/_ph==='orbit'\?20:60/);
 assert.match(app,/const _cap=_ph==='dragon-coast'\?5:_ph==='orbit'\?20:60/); /* deep-local-44: 5x separation watch, not 1x */
});
test('deep-local-7 Observation clock panel out of Simulation, sim warp own control',()=>{
 const html=readFileSync(new URL('../tools/shell.html',import.meta.url),'utf8');
 assert.match(html,/id="lcWarp"/);
 assert.match(app,/deep-local-7: Simulation warp is its own control/);
 assert.match(css,/body\.entry-simulation \.controls\{display:none!important\}/);
 assert.match(app,/watch separation 12s/);
});

test('deep-local-12 window choice, no silent clock jump',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/lcShowWindowChoice/);
 assert.match(app,/Hold for window/);
 assert.match(app,/Launch now keeps daylight/);
 assert.match(app,/Holding for Moon window — T−/);
 assert.doesNotMatch(app,/simMs=win\.ms;launchState\.weatherEpochMs/);
});

test('deep-local-13 panel DOM-removed, warp capped, stage2 hidden',()=>{
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../tools/shell.html',import.meta.url),'utf8');
 assert.ok(!app.includes('removeObservationComponents')); /* deep-local-61 DOM absent at build, detached machinery deleted (was deep-local-13 removal) */
 assert.match(app,/entry-simulation'\)\)v=Math\.min\(v,86400\)/);
 assert.match(app,/stage2SeparationLaunch\(Math\.max\(0,Math\.max\(snap\.t,st\.t\|\|0\)-_sepEpoch\)\)/); /* deep-local-44/113: stage2 drifts clear, epoch derived if event missed */
 assert.match(app,/stage2 stays visible through disconnect/);
 assert.doesNotMatch(html,/id="lcWarp"[^>]*>(?:(?!<\/select>).)*604800/s);
});
