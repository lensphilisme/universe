import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sim=fs.readFileSync('simulation-app.js','utf8'),obs=fs.readFileSync('observation-app.js','utf8'),app=fs.readFileSync('app.js','utf8');
test('deep-local-73 tranches markers 74->92 var stubs',()=>{
 assert.equal((app.match(/@world:/g)||[]).length,149 /* deep-local-159 +1 spine marker */ /* deep-local-156: -3 Earth adoption/wrapper markers */ /* deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */) /* deep-local-80 shared +5 */ /* deep-local-75 tranche2 +19 markers104->123; earlier +9 SURF/clock/measure/startupQA */ /* deep-local-74 +3 MOONS/CRAFT/CRAFT_SIZE markers */;new vm.Script(sim);new vm.Script(obs);new vm.Script(app);
 for(const s of ['function benchmarkContext','function anticipateState','function bodyVelocityMps(' /* deep-local-73 Into shared for gravity points, wrapper sim-only */,'function clockClampRate'])
  assert.ok(sim.includes(s)&&!obs.includes(s),s+' simulation-only');
 for(const s of ['function buildCraftModel','function freezeObsNode','function craftDataUd','function attachMeasuredMoonShape','function simPixelAngle','function orbitOffset','function chainVisible','function shadowPlanetFrameM4','function fmtLight','function groupVisibleFor','function simCraftTheta'])
  assert.ok(obs.includes(s)&&!sim.includes(s),s+' observation-only');
 /* deep-local-98: fmtDur deleted (zero callers, flight HUD retired) */
 for(const b of [sim,obs])assert.equal((b.match(/fmtDur\(/g)||[]).length,0,'fmtDur gone, no caller');
 /* deep-local-98: auDistKm/moonObj/FLIGHT_TARGETS deleted both worlds */
 for(const b of [sim,obs])assert.ok(!b.includes('function auDistKm')&&!b.includes('function moonObj')&&!b.includes('var FLIGHT_TARGETS='));
 assert.ok(sim.includes('var DWARFS=[];')&&obs.includes("id:'ceres'")&&!sim.includes("id:'ceres'"),'dwarfs observation-only');
 assert.ok(sim.includes('var camAnim=null;')&&obs.includes('var camAnim=null;'),'camAnim var stub both worlds');
 assert.ok(obs.includes('var anticipateSample=function(){return null}'),'anticipate var stub in Observation');
 assert.ok(obs.includes('Device benchmark is Simulation-only'),'benchmark var stub in Observation');
 assert.ok(fs.readFileSync('universe-build.js','utf8').includes('2026-12-22-deep-local-175'));
});
test('deep-local-73 budget queue object keys do not dedupe distinct resources',()=>{
 const A=require('../universe-anticipate.js');
 const q=A.createBudgetQueue({label:'objects',maxItems:1000,maxMs:10000});
 const resources=Array.from({length:100},(_,i)=>({i,disposed:0,dispose(){this.disposed++;}}));
 let added=0;for(const r of resources)if(q.enqueue(r,()=>r.dispose()))added++;
 assert.equal(added,100,'100 distinct object keys all enqueue (Map, not [object Object])');
 assert.equal(q.enqueue(resources[0],()=>{}),false,'same object still dedupes');
 q.pump();
 assert.ok(resources.every(r=>r.disposed===1),'every resource disposed exactly once');
 assert.equal(q.report().deduped,1);
 /* string keys unchanged */
 const q2=A.createBudgetQueue({label:'strings',maxItems:10,maxMs:1000});
 assert.equal(q2.enqueue('k',()=>{}),true);assert.equal(q2.enqueue('k',()=>{}),false);
 q2.clear();assert.equal(q2.enqueue('k',()=>{}),true,'clear resets Map');
});
test('deep-local-73 recorder critical flush coalesces 500ms except error/context/exit',()=>{
 const {createFlightRecorder}=require('../universe-flight-recorder.js');
 const store=new Map();let writes=0;
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{writes++;store.set(k,String(v));}};
 let now=0;const timers=[];
 const rec=createFlightRecorder({storage,now:()=>now,wallNow:()=>1765570000000+now,
  setTimeout:(fn,ms)=>{const t={fn,ms};timers.push(t);return t;},clearTimeout:t=>{const i=timers.indexOf(t);if(i>=0)timers.splice(i,1);},
  setInterval:()=>null,clearInterval:()=>{}});
 rec.start('simulation',{});const afterStart=writes;
 now=100;rec.event('gate',{state:'a'},true);rec.event('mode',{to:'launch'},true);rec.event('anticipation-stage',{step:'x'},true);
 assert.equal(writes,afterStart,'critical burst within 500ms does not flush per event');
 const crit=timers.find(t=>t.ms===400);assert.ok(crit,'one coalesced flush scheduled at the 500ms boundary');
 now=500;crit.fn();assert.equal(writes,afterStart+1,'burst flushed once');
 now=600;rec.event('error',{message:'boom'},true);assert.equal(writes,afterStart+2,'error flushes immediately');
 now=650;rec.event('context',{state:'lost'},true);assert.equal(writes,afterStart+3,'context flushes immediately');
 now=700;rec.event('exit',{reason:'pagehide'},true);assert.equal(writes,afterStart+4,'exit flushes immediately');
 assert.ok(app.includes('destination-activation-frame')&&/destination-activation-frame[\s\S]{0,600}?\},false\)/.test(app),'activation frames non-critical');
});
test('deep-local-73 evictionPending pure read, single animate pump',()=>{
 const body=app.slice(app.indexOf('window.__evictionPending=function(){'),app.indexOf('var _frCensus'));
 assert.ok(!body.includes('.pump('),'pure read: no pump side effect');
 assert.ok(body.includes('m.evictionPending()'),'reads model count directly');
 const hk=app.slice(app.indexOf('function animateLaunchHousekeeping()'),app.indexOf('function animate(now)'));
 assert.ok(hk.includes('appDisposeQueue?.pump()')&&hk.includes('pumpDisposeQueues'),'single animate pump drains both queues');
 assert.ok(fs.readFileSync('lunx-model.js','utf8').includes('evictionPending(){return (coldManager.report().disposeQueued'));
});
test('deep-local-73 sim-hold recovery and unrendered frames not counted',()=>{
 assert.ok(app.includes('simHoldFrames>=120')&&app.includes('sim-hold-recovery')&&app.includes('enterLaunchPad()'),'recovery to pad after 120 held frames');
 assert.ok(app.includes('!lcPending&&!launchDirectEntry&&!_gateBusy'),'recovery does not fight pad entry/gate');
 assert.ok(app.includes("var _didRender=!(S.frame.route==='sim-hold'&&!S.view.destinationView)"),'unrendered sim-hold not counted');
 assert.ok(app.includes('S.frame.simHoldFrames=simHoldFrames'));
});
test('deep-local-73 pad clock advance disclosed in gate',()=>{
 assert.ok(app.includes('window.__padClockAdvanceH=_h')&&app.includes('Clock advanced +'),'advance recorded and worded');
 assert.ok(app.includes("setLaunchAssetGate('loading','Checking this device and preparing your simulation.'+_padClockNote)"),'gate discloses advance');
 assert.ok(app.includes("event('pad-clock'"),'recorder event for advance');
});
