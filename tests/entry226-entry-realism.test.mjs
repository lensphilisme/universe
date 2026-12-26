// entry226 batch C: entry225 faults 1,2,8,9 — shield radial
// emissive + halo cut, physics wakeLengthM uniform/scale, chute
// fill daylight/contact, CdA-sized canopy breathing diameters.
// Condition-driven only; no timelines added.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-entry-aero.js';
const EA=globalThis.UniverseEntryAero;
const rv=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');

test('fault 9: breathing diameters from solver CdA, drogue < main',()=>{
 assert.equal(EA.CANOPY_DIAMETER_M.main,27.8); // CdA 3400/4 at Cd 1.4
 assert.equal(EA.CANOPY_DIAMETER_M.drogue,6.3); // CdA 62/2 at Cd ~1.0
 const main=EA.canopyState({phase:'main',phaseTimeS:20,qPa:30,speedMps:7,elapsedS:1});
 assert.equal(main.canopyDiameterM,27.8);
 assert.ok(Math.abs(main.breathOmegaRadS-2*Math.PI*.2*7/27.8)<1e-9,`${main.breathOmegaRadS}`);
 const drogue=EA.canopyState({phase:'drogue',phaseTimeS:10,qPa:1500,speedMps:15,elapsedS:1});
 assert.equal(drogue.canopyDiameterM,6.3);
 assert.ok(Math.abs(drogue.breathOmegaRadS-2*Math.PI*.2*15/6.3)<1e-9,`${drogue.breathOmegaRadS}`);
 const fast=EA.canopyState({phase:'drogue',phaseTimeS:10,qPa:1500,speedMps:55,elapsedS:1});
 assert.equal(fast.breathOmegaRadS,4,'visual cap binds (uncapped ~11 rad/s)');
 assert.doesNotMatch(rv,/phase==='main'\?17:20/);
});

test('fault 1: shield emissive radial centre-hot/rim-cool + grain, halo cut',()=>{
 assert.match(rv,/float drRad=clamp\(length\(drP\.xz\),0\.0,1\.0\)/);
 assert.match(rv,/mix\(vec3\(2\.05,0\.72,0\.16\),vec3\(0\.74,0\.20,0\.025\),smoothstep\(0\.0,1\.0,drRad\)\)/);
 assert.match(rv,/\(0\.82\+0\.36\*drGrain\)\*uDragonGlow\*uDragonGlow/);
 assert.doesNotMatch(rv,/vec3\(1\.65,0\.40,0\.045\)\*uDragonGlow/,'flat disc gone');
 assert.doesNotMatch(rv,/entryFire198|fire198\.halo/,'no additive halo');
 assert.match(rv,/smoothstep\(-\.165,-\.095,worldY\)/,'bow stays close to shield as wake lengthens');
 assert.doesNotMatch(rv,/\.62\*Math\.pow\(k,1\.4\)|max\(1,r\)\*5\.4/);
});

test('fault 2: wakeLengthM uniform + plasma Y scale from entryState',()=>{
 assert.match(rv,/wakeLengthM:wakeLengthU/,'uniform wired');
 assert.match(rv,/uniform float strength,clock,sampleCount,enthalpy,wakeLengthM/);
 assert.match(rv,/\.9\*2\.87\*dimensions\.y\/max\(1\.,wakeLengthM\)/,'axial decay from wake');
 assert.match(rv,/_wakeScaleY=clamp\(_wl\/\(2\.87\*height\),\.35,2\.2\)/);
 assert.match(rv,/plasma\.scale\.y=_wakeScaleY/,'plasma mesh only, not group');
 assert.doesNotMatch(rv,/group\.scale\.y/);
 // Physics side: wake grows with flux, dies with it.
 const hot=EA.entryState({densityKgM3:3.5e-5,speedMps:7900,altitudeM:76000});
 const cold=EA.entryState({densityKgM3:1.2,speedMps:200,altitudeM:2000});
 assert.ok(hot.wakeLengthM>12,`hot wake ${hot.wakeLengthM} m`);
 assert.ok(cold.wakeLengthM<hot.wakeLengthM*.1,`cold wake ${cold.wakeLengthM} m`);
});

test('fault 8: chute fill daylight-scaled, drops after contact',()=>{
 assert.match(rv,/snapshot\?\.daylight01/);
 assert.match(rv,/snapshot\?\.sunDotUp/);
 assert.match(rv,/\(1-_day\)/,'fill scaled by 1-daylight');
 assert.match(rv,/if\(_contact\)_fill=Math\.min\(_fill,26\*\(1-_day\)\)/,'contact cap 26');
 assert.match(rv,/surfaceContact\|\|snapshot\?\.floating/);
});
