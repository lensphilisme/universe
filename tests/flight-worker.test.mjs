import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';
import Bridge from '../universe-flight-bridge.js';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
function fakeWorker(){const w={terminate(){},postMessage(m){queueMicrotask(()=>ctx.self.onmessage({data:m}));}};const ctx=vm.createContext({self:null,queueMicrotask,console});ctx.self=ctx;ctx.postMessage=m=>queueMicrotask(()=>w.onmessage({data:m}));ctx.importScripts=(...files)=>files.forEach(f=>vm.runInContext(src(f),ctx));vm.runInContext(src('universe-flight-worker.js'),ctx);return w;}
const flush=()=>new Promise(r=>setImmediate(r));
test('worker batches match the authoritative local integrator and command timing',async()=>{const opts={targetAltitudeM:200000},ref=Falcon.createMission(opts),m=Bridge.create(opts,{solver:Falcon,factory:fakeWorker});try{for(let j=0;j<4;j++){if(j===2){const cmd={throttleOverride:.8};ref.command(cmd);m.command(cmd);}assert.equal(m.advance(24),24);assert.equal(m.advance(2),0);await flush();const actual=[];m.drain(s=>actual.push(s));assert.equal(actual.length,24);for(const snap of actual){const expected=ref.step(.1);assert.equal(snap.t,expected.t);assert.deepEqual(Array.from(snap.position),expected.position);assert.equal(snap.altitude,expected.altitude);assert.equal(snap.throttle,expected.throttle);}}assert.equal(m.report().steps,96);assert.equal(m.report().backend,'worker');}finally{m.dispose();}});
test('worker failure replays acknowledged history and pending work without double stepping',async()=>{const w=fakeWorker(),m=Bridge.create({}, {solver:Falcon,factory:()=>w}),ref=Falcon.createMission({});try{m.advance(10);await flush();m.drain(()=>{});for(let i=0;i<10;i++)ref.step(.1);m.command({throttleOverride:.7});ref.command({throttleOverride:.7});m.advance(15);w.onerror();const got=[];m.drain(s=>got.push(s));assert.equal(got.length,15);for(let i=0;i<15;i++)ref.step(.1);assert.deepEqual(m.snapshot().position,ref.snapshot().position);assert.equal(m.report().backend,'main-thread-replay');}finally{m.dispose();}});
