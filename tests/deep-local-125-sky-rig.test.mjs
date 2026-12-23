import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import Env from '../universe-env.js';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const STAMP='2026-12-22-deep-local-184';
test('125 sky rig: daylight pad hides deep sky, night/altitude reveals',()=>{
 const day=Env.skyRig({sunElevationDeg:40,altitudeM:0,kind:'earth'});
 assert.ok(day.limitingMag<0);assert.equal(day.deepSkyOpacity,0);assert.equal(day.daylight,true);
 const night=Env.skyRig({sunElevationDeg:-20,altitudeM:0,kind:'earth'});
 assert.ok(night.limitingMag>6);assert.ok(night.deepSkyOpacity>0.9);
 const orbit=Env.skyRig({sunElevationDeg:40,altitudeM:200000,kind:'earth'});
 assert.ok(orbit.limitingMag>6,'full catalogue in orbit daylight: '+orbit.limitingMag);
 const moon=Env.skyRig({sunElevationDeg:40,altitudeM:0,kind:'airless'});
 assert.ok(moon.limitingMag<2,'airless noon bright stars only');
 const moonNight=Env.skyRig({sunElevationDeg:-15,altitudeM:0,kind:'airless'});
 assert.ok(moonNight.limitingMag>6);
});
test('125 exposure one owner, cabin factor, QA restore wired',()=>{
 assert.equal(Env.skyRig({}).exposure,1.06);
 assert.ok(Math.abs(Env.skyRig({cabin:true}).exposure-1.06*0.78)<1e-12);
 assert.match(app,/UniverseEnv\.skyRig\(\{\}\)\.exposure/);
 assert.match(app,/renderer\.toneMappingExposure=_qaExposure/);
 assert.match(app,/skyRig\(\{sunElevationDeg:sky\.sunAlt/);
 assert.equal(STAMP,'2026-12-22-deep-local-184');
});
