import test from 'node:test';import assert from 'node:assert/strict';
import '../universe-physics.js';import '../universe-guidance.js';import '../universe-dragon-return.js';
const P=globalThis.UniversePhysics,D=globalThis.UniverseDragonReturn;
const STAMP='2026-12-21-deep-local-153';
function ship(rv){return {p:[0,0,0],v:[0,0,0],returnVehicle:Object.assign({type:'dragon-earth',phase:'capsule',phaseTime:0,massKg:9500,chutesArmed:true,autoChutes:true},rv)};}
const air=(h,speed)=>({id:'earth',h,speed,q:0.5*1.0*speed*speed*0.01,relative:[0,0,-speed],up:[0,0,1]});
test('121 guidance: manual both-requested low/slow fires drogue first, mains after reef dwell',()=>{
 const s=ship({drogueRequested:true,mainRequested:true,autoChutes:false});
 let out=P.returnAerodynamics(s,air(1700,60),0.1);
 assert.equal(s.returnVehicle.phase,'drogue','drogue first, not same-call mains');
 assert.ok(s.returnVehicle.cdA<20,'area starts at capsule, no jump to 62: '+s.returnVehicle.cdA);
 for(let i=0;i<40;i++)out=P.returnAerodynamics(s,air(1600,55),0.1); /* 4.1 s total */
 assert.equal(s.returnVehicle.phase,'drogue','mains held during drogue reef');
 for(let i=0;i<20;i++)out=P.returnAerodynamics(s,air(1500,53),0.1);
 assert.equal(s.returnVehicle.phase,'main','mains after dwell');
 assert.ok(s.returnVehicle.mainStartCdA>50&&s.returnVehicle.mainStartCdA<=62,'main reef starts from reached drogue area '+s.returnVehicle.mainStartCdA);
 assert.ok(s.returnVehicle.cdA>=s.returnVehicle.mainStartCdA,'area continuous at main deploy');
});
test('121 guidance: auto sequence unchanged nominal, reef smooth midpoint',()=>{
 const s=ship({});
 P.returnAerodynamics(s,air(5400,150),0.1);assert.equal(s.returnVehicle.phase,'drogue');
 for(let i=0;i<25;i++)P.returnAerodynamics(s,air(4000,90),0.1); /* 2.6 s: half reef */
 const mid=s.returnVehicle.cdA;
 assert.ok(Math.abs(mid-(14+48*0.5))<3,'smooth01 midpoint area ~38, got '+mid);
 for(let i=0;i<40;i++)P.returnAerodynamics(s,air(1800,60),0.1);
 assert.equal(s.returnVehicle.phase,'main');
});
test('121 dragon-return solver: late slow descent still sequences drogue then mains >=5 s apart',()=>{
 const m=D.create({position:[D.R+1700,0,0],velocity:[-60,0,0]});
 let s=m.snapshot();
 for(let i=0;i<2000&&!m.done;i++)s=m.step(0.25);
 const d=s.events.find(e=>e.type==='drogue'),c=s.events.find(e=>e.type==='main');
 assert.ok(d&&c,JSON.stringify(s.events.map(e=>e.type)));
 assert.ok(c.t-d.t>=5,'dwell '+(c.t-d.t));
 assert.equal(s.phase,'sea-level-contact');
 assert.ok(s.speedRel<15);
});
test('121 stamp',()=>{assert.equal(STAMP,'2026-12-21-deep-local-153');});
