import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('takeover-10 stamp',()=>{assert.match(read('universe-build.js'),/2026-12-23-deep-local-188/);});
test('flown capsule before activation, no capsule-ready gate (158)',()=>{
 const app=read('app.js');assert.doesNotMatch(app,/name:'capsule-ready'|capsuleAdoptionAvailable/);assert.match(app,/flown capsule reference, same frame destination renders/);});
test('mission never frozen during staging (154 one clock)',()=>{
 const app=read('app.js');
 assert.doesNotMatch(app,/st\.acc=st\.handoffStaging\?0:/);
 assert.match(app,/var launchStep=launchClockStep\(dt\)/);
 assert.match(app,/st\.snap=snap;lcSyncFlightState\(st,snap\);/);});
test('one-state radius is flown radius, never forced from altitude (154)',()=>{
 const app=read('app.js');
 assert.doesNotMatch(app,/_rTarget=6371000/);
 assert.doesNotMatch(app,/buildHandoff/);
 assert.match(app,/mapInto\(fs\.p,snap\.position,center\)/);});
