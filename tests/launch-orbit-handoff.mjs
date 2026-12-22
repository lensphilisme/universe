import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({console});
ctx.window=ctx;ctx.self=ctx;
vm.runInContext(readFileSync('lib/three.min.js','utf8'),ctx);
vm.runInContext(readFileSync('universe-physics.js','utf8'),ctx);
const P=ctx.UniversePhysics,T=ctx.THREE;
const app=readFileSync('app.js','utf8');
const start=app.indexOf('function lcMinimumDepartureDv('),end=app.indexOf('function startLaunch()',start);
assert.ok(start>=0&&end>start);
let handoff,exited=false;
Object.assign(ctx,{D2R:Math.PI/180,simMs:200000,S:{clock:{simMs:200000},flight:{physicalTransfer:null,launchActive:true},view:{}},lcSpacecraft:()=>({id:'crew-dragon',dryFloorKg:9957,ispS:300,thrustN:1600,thrusterCount:24,thrustPerThrusterN:400}),canonicalBodyOrientation:()=>new T.Quaternion(),
 physicalBody:(_id,ms)=>[1e11,ms*30,0],UniverseRealism:{BODIES:{earth:{radiusKm:6371}}},
 lcSetMsg:()=>{},startPhysicalTransfer:(target,opts)=>{handoff={target,...opts};ctx.S.flight.physicalTransfer={to:target,state:opts.flightState,epoch:opts.flightState.epochMs};return true;},
 exitLaunch:()=>{exited=true;},skyReturnAll:()=>{},document:{body:{classList:{remove(){}}},getElementById:()=>({title:'',click(){}})},physicalTransfer:{chase:true}});
vm.runInContext(app.slice(start,end),ctx);
const snap={phase:'dragon-coast',t:100,position:[6571000,0,0],velocity:[0,7800,0],altitude:200000,orbit:{periapsisAltitude:195000},dragonMassKg:12519};
assert.equal(ctx.lcContinueDragon({done:false,snap:{...snap,phase:'ascent-s2'}}),false); /*154 activation only at dragon-coast, same state*/
assert.equal(ctx.lcContinueDragon({done:true,snap,missionDestination:'moon',declaredDragonFuel:0,launchEpoch:100000}),true);
assert.equal(handoff.target,'earth');assert.equal(handoff.parking,true);assert.equal(exited,false); /*154 SECO is not an exit: launch stays active, same state continues*/
const center=ctx.physicalBody('earth',ctx.simMs),bodyV=P.sub(ctx.physicalBody('earth',ctx.simMs+500),ctx.physicalBody('earth',ctx.simMs-500));
const rp=P.sub(handoff.flightState.p,center),rv=P.sub(handoff.flightState.v,bodyV);
assert.ok(Math.abs(P.norm(rp)-P.norm(snap.position))<.001);
assert.ok(Math.abs(P.norm(rv)-7800)<.001);assert.ok(Math.abs(P.dot(rp,rv))<100);
assert.equal(ctx.lcContinueDragon({done:true,snap,missionDestination:'mars',declaredDragonFuel:1000,launchEpoch:100000}),true);
// Warn-and-allow (2026-12-14): insufficient fuel attempts departure, never silently parks.
assert.equal(handoff.target,'mars');assert.equal(handoff.parking,false);assert.equal(handoff.flightState.propulsion.fuelKg,1000);assert.ok(ctx.S.flight.physicalTransfer.departureWarning.includes('departure attempted'));assert.equal(handoff.flightState.propulsion.thrustN,1600);
const s=P.start([0,0,0],[0,0,0]);s.propulsion={dryKg:1000,fuelKg:1,ispS:300,thrustN:4000};
for(let i=0;i<20;i++)P.step(s,1,{p:[1e8,0,0],v:[0,0,0]},[],100,10000);
const maxDv=300*P.G0*Math.log(1001/1000);
assert.ok(s.propulsion.fuelKg<1e-8);assert.ok(Math.abs(P.norm(s.v)-maxDv)<1e-8);
const v=s.v.slice();P.step(s,1,{p:[1e8,0,0],v:[0,0,0]},[],100,10000);assert.deepEqual(s.v,v);
console.log('Launch state continuity, failed launch guard, zero-fuel parking, target selection and finite rocket-equation budget passed.');
