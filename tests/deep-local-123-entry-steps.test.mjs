import test from 'node:test';import assert from 'node:assert/strict';
import '../universe-physics.js';import '../universe-guidance.js';import '../universe-dragon-return.js';
const P=globalThis.UniversePhysics,D=globalThis.UniverseDragonReturn;
const STAMP='2026-12-20-deep-local-151';
test('123 shared entry step law',()=>{
 assert.equal(P.entryStepCapS({phase:'earth-entry',altM:80000}),0.5);
 assert.equal(P.entryStepCapS({phase:'return-deorbit',altM:200000}),5);
 assert.equal(P.entryStepCapS({phase:'return-deorbit',altM:100000}),0.5);
 assert.equal(P.entryStepCapS({phase:'return-coast',altM:null}),0.5);
 assert.equal(P.entryStepCapS({phase:'return-mars',altM:100000}),Infinity);
 assert.equal(P.entryStepCapS({phase:'parking',canopy:true}),0.1); /* root277: mains beta ~2.8-3.5 stiff drag, dt0.5 inflated terminal descent 6.5% */
 assert.equal(P.entryStepCapS({phase:'departure',altM:200000}),Infinity);
 assert.equal(P.entryStepCapS(null),Infinity);
});
test('123 lab solver substeps large dt identically to 0.5 s cadence',()=>{
 const init={position:[D.R+200000,0,0],velocity:[0,Math.sqrt(D.MU/(D.R+200000)),0]};
 const a=D.create(init),b=D.create(init);
 let sa,sb;
 for(let i=0;i<200;i++)sa=a.step(0.5);
 for(let i=0;i<20;i++)sb=b.step(5);
 assert.equal(sa.t,sb.t);
 assert.deepEqual(sb.position,sa.position);
 assert.deepEqual(sb.events.map(e=>e.type),sa.events.map(e=>e.type));
 assert.throws(()=>b.step(6),/0–5/);
});
test('123 stamp',()=>assert.equal(STAMP,'2026-12-20-deep-local-151'));
