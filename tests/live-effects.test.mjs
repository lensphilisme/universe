import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const T=require('../lib/three-r180/build/three.cjs');
globalThis.UniverseDragonReturn=require('../universe-dragon-return.js');
globalThis.UniverseEntryAero=require('../universe-entry-aero.js');
const R=require('../universe-recovery.js');
const A=require('../universe-audio.js');
const F=require('../universe-flame.js');

test('Merlin and MVac volumes follow engine commands without sprite doubles',()=>{
 for(const stage of ['s1','s2']){
  const g=F.createPlume(T,{drop:0,stage}),jets=g.userData.nozzleVolumes;
  const n=stage==='s1'?9:1;
  assert.equal(jets.length,n);
  for(let t=0;t<5;t++){
   const p=F.flameProfile({stage,engines:n,throttle:1,altitudeM:80});
   if(t===4)p.activeNozzleIds=[0];
   F.updatePlume(g,p,t);
   assert.equal(jets.filter(o=>o.visible).length,t===4?1:n);
  }
  g.traverse(o=>assert.ok(!o.isSprite||!o.visible));
  F.updatePlume(g,F.flameProfile({stage,engines:0,throttle:0}),6);
  assert.ok(!g.visible||jets.every(o=>!o.visible));
 }
});

test('recovery responds to aerodynamic load, failure, water, slack and reset without reallocating buffers',()=>{
 const rig=R.create(T,new T.Group(),new T.Vector3(),4);
 const buf=()=>rig.objects.map(o=>o.geometry.attributes.position.array);
 const start=buf();
 const main={phase:'main',mainFraction:1,qPa:53,t:17,windEastMps:5};
 assert.equal(rig.update({phase:'drogue',drogueFraction:.5,qPa:1200}).count,2);
 assert.equal(rig.update(main).count,4);
 assert.equal(rig.update({...main,chuteStatus:'failed'}).count,0);
 assert.equal(rig.update({...main,surfaceContact:true}).water,false);
 const hit={...main,waterContact:true,impactVerticalMps:8};
 assert.ok(rig.update({...hit,contactAgeS:.24}).spray>0);
 const late=rig.update({...hit,contactAgeS:12});
 assert.ok(late.slack>.98);
 assert.equal(late.spray,0);
 buf().forEach((b,i)=>{assert.equal(b,start[i]);assert.ok(b.every(Number.isFinite))});
 rig.update(null);
 assert.equal(rig.anchor.visible,false);
});

test('vacuum has no airborne engine, aerodynamic, heat or spray tracks',()=>{
 const p=A.engineParams({listener:'external',sources:[{body:'moon',thrustN:1600,qPa:30000,heatWm2:1e6}]});
 for(const k of ['engineGain','crackleGain','windGain','heatGain','waterGain'])assert.equal(p[k],0);
});
test('only cabin faults sound an alarm',()=>{
 for(const listener of ['external','cabin'])for(const fault of [false,true])
  assert.equal(A.eventParams('alarm',{listener,fault}).audible,fault&&listener==='cabin');
});
test('single boom on passing cone, silent subsonic',()=>{
 for(const mach of [.9,2]){
  const history={};
  assert.deepEqual([-200,0,200,400].map((x,i)=>A.coneCrossing(history,x,100,mach,0,i+1)),[false,false,mach>1,false]);
 }
});

test('Heavy core cutoff preserves the two independently throttled banks',()=>{
 const banks=[.68,1,.84].map(throttle=>{
  const g=F.createPlume(T,{drop:0});
  F.updatePlume(g,F.flameProfile({stage:'s1',engines:9,throttle,altitudeM:380}),1);
  return g;
 });
 const count=()=>banks.flatMap(g=>g.userData.nozzleVolumes.filter(o=>g.visible&&o.visible)).length;
 assert.equal(count(),27);
 F.updatePlume(banks[0],F.flameProfile({engines:0,throttle:0}),2);
 assert.equal(count(),18);
});
test('obstructions attenuate crackle more than rumble',()=>{
 const hear=occlusion=>A.engineParams({listener:'external',sources:[{distanceM:70,altM:0,thrustN:7600000,occlusion}]});
 const direct=hear(0),blocked=hear(1);
 assert.ok(blocked.engineGain>0&&blocked.engineGain<direct.engineGain);
 assert.ok(blocked.crackleGain/blocked.engineGain<direct.crackleGain/direct.engineGain);
});
