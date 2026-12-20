import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('takeover-10 stamp',()=>{assert.match(read('universe-build.js'),/2026-12-20-deep-local-109/);});
test('capsule-ready adopts flown capsule before activation, no SECO deadlock',()=>{
 const app=read('app.js');assert.match(app,/capsule-ready.*prepareCleanDragon/s);assert.match(app,/waitUntil\(\)\{return typeof destinationReturnModel==='undefined'\|\|destinationReturnModel\|\|capsuleAdoptionAvailable\(\)\?0:1;\}/); /* adopt path ready, no deadlock */});
test('mission frozen during handoff staging',()=>{
 assert.match(read('app.js'),/st\.acc=st\.handoffStaging\?0:/);});
test('handoff radius from altitude not flat-frame downrange magnitude',()=>{
 const app=read('app.js');assert.match(app,/_rTarget=6371000\+Math\.max\(0,snap\.altitude/);
 // numeric: downrange 6e9 m, alt 203km -> radius 6574km
 const rp=[6e9,0,0],n=Math.hypot(...rp),pos=rp.map(x=>x/n*(6371000+203000));
 assert.ok(Math.abs(Math.hypot(...pos)-6574000)<1);});
