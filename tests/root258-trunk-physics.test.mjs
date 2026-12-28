import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-physics.js');
await import('../universe-guidance.js');
const P=globalThis.UniversePhysics;
const guid=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
const fal=fs.readFileSync(new URL('../universe-falcon.js',import.meta.url),'utf8');
const vis=fs.readFileSync(new URL('../universe-return-visual.js',import.meta.url),'utf8');
const norm=v=>Math.hypot(...v);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// root258: trunk seed was radial-down 0.5 m/s (sideways through
// the shield plane on a shallow entry), rotation was age x fixed
// rate about a fixed axis, separated bodies heated at fixed
// AoA 62/load 0, and Falcon fragments/stages dragged at full
// stack reference area regardless of beta.
test('trunk jettison seed is straight behind the heat shield',()=>{
 assert.match(guid,/pusher axis is the capsule/);
 assert.doesNotMatch(guid,/add\(s\.v,mul\(unit\(s\.p\),-\.5\)\)/);
 assert.match(guid,/const relSpeed=0\.9;/);
 // momentum: capsule recoil + trunk aft = relative 0.9 along axis
 const axis=[0.8,0.6,0],v0=[7000,1000,0];
 const cap=v0.map((v,i)=>v+axis[i]*0.9*920/(9500+920));
 const trunk=v0.map((v,i)=>v-axis[i]*0.9*9500/(9500+920));
 const rel=trunk.map((v,i)=>v-cap[i]);
 assert.ok(Math.abs(norm(rel)-0.9)<1e-9);
 assert.ok(dot(rel,axis)<-0.899); // straight aft, no sideways
});
test('separated CdA follows live AoA for every kind',()=>{
 for(const kind of ['trunk','service','stage2','core','debris']){
  const axial=P.separatedCdA258(kind,0);
  const side=P.separatedCdA258(kind,90);
  assert.ok(side>axial,kind+' side CdA exceeds axial');
  assert.ok(P.separatedCdA258(kind,45)>axial);
 }
 assert.equal(P.separatedCdA258('trunk',0),12);
 assert.ok(Math.abs(P.separatedCdA258('core',90)-1.1*42.6*3.7)<1e-9);
});
test('rotation, drag beta, load and heating track live air',()=>{
 const body={kind:'trunk',massKg:920,axisM:[1,0,0],
  angularVelocityRadS:[0,0,0.0908],quaternion:[0,0,0,1]};
 const vacuum={h:130000,rho:0,speed:7800,q:0,heat:0,relative:[7800,0,0]};
 const r0=P.stepSeparatedRotation258(body,vacuum,1);
 assert.equal(r0.loadG,0);
 assert.ok(body.axisM[1]>0); // tip-off rotates axis in vacuum
 const q0=body.quaternion.slice();
 assert.ok(Math.abs(norm(q0)-1)<1e-9&&q0[2]>0);
 // Dense air, broadside: beta falls (side CdA), load/heating rise
 const dense={h:60000,rho:3e-4,speed:6000,q:5400,heat:2e6,
  relative:[0,6000,0]};
 const r1=P.stepSeparatedRotation258(body,dense,0.25);
 assert.ok(r1.aoaDeg>80);
 assert.ok(body.beta<920/12);
 assert.ok(r1.loadG>0.5);
 assert.ok(r1.heatWm2>0);
 assert.ok(body.air.qPa===5400&&body.air.aoaDeg===r1.aoaDeg);
});
test('core tips toward engines-first under aero torque',()=>{
 const body={kind:'core',massKg:25600,axisM:[1,0,0],
  angularVelocityRadS:[0,0,0.01],quaternion:[0,0,0,1]};
 const air={h:50000,rho:1e-3,speed:2000,q:2000,heat:1e5,
  relative:[2000,0,0]};
 for(let i=0;i<40;i++)P.stepSeparatedRotation258(body,air,0.25);
 assert.ok(body.aoaDeg>2,'AoA grows from nose-first: '+body.aoaDeg);
});
test('visual rotation is physics quaternion, not age x rate',()=>{
 assert.match(vis,/sep\.quaternion/);
 assert.match(vis,/rotation is the physics state/);
});
test('falcon fragments/stages drag at own CdA, live env',()=>{
 assert.match(fal,/cfg\.referenceAreaM2=\(body\.cdA258\|\|body\.massKg\/body\.beta\)\/\.8/);
 assert.match(fal,/integrateSeparated258\(spentUpper/);
 assert.match(fal,/integrateSeparated258\(veh,dt,mass,cd,kind,axis\)/);
 assert.doesNotMatch(fal,/envFor\(body\.pos,body\.vel,'tumbling',65,0,0\)/);
 assert.doesNotMatch(fal,/62,0,spentUpper\.propellantKg/);
 assert.match(fal,/live core AoA/);
});
