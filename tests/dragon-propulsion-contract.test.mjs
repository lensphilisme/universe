import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../universe-draco.js';
const D=globalThis.UniverseDraco;
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
test('24 unique ports, four quads, unit exhaust and opposite thrust',()=>{
 assert.equal(D.ports.length,24);
 assert.equal(new Set(D.ports.map(p=>p.name)).size,24);
 for(let q=1;q<=4;q++){
  const p=D.ports.filter(p=>p.quad===q);
  assert.equal(p.filter(p=>p.abort).length,2);
  assert.equal(p.filter(p=>!p.abort).length,4);
 }
 for(const p of D.ports){
  near(Math.hypot(...p.exhaust),1);
  p.thrust.forEach((v,i)=>near(v,-p.exhaust[i]));
  assert.equal(p.forceN,p.abort?71000:400);
  assert.ok(Math.hypot(...p.position.slice(0,2))>1.8);
 }
});
test('balanced translation and escape; no abort engines in orbital modes',()=>{
 for(const mode of ['aft','fore','abort']){
  const w=D.wrench(mode);
  near(w.force[0],0);near(w.force[1],0);
  w.torque.forEach(v=>near(v,0));
 }
 assert.ok(D.wrench('aft').force[2]<0);
 assert.ok(D.wrench('fore').force[2]>0);
 assert.equal(D.wrench('abort').rated,568000);
 for(const [mode,ids] of Object.entries(D.sets))
  if(mode!=='abort') assert.ok(ids.every(i=>!D.ports[i].abort));
});
test('zero-kit inventory preserves launch mass and burns finite fuel',()=>{
 const inv=D.inventory(12500,0);
 assert.equal(inv.onboardKg,2562);
 assert.equal(inv.flownMassKg,12500);
 const p={...inv,spacecraft:'crew-dragon',massKg:inv.flownMassKg};
 const shot=D.pulse(p,'aft',10);
 assert.ok(shot.dv[2]<0);
 near(inv.fuelKg-p.fuelKg,1600*10/(9.80665*300));
 near(p.massKg,p.dryKg+p.fuelKg);
 const escape=D.abortStep(6,6,1);
 near(escape.spent,1);
 assert.ok(escape.power<1);
});

test('full baseline inventory also applies below 12062 kg wet mass',()=>{
 for(const wet of [9500,10000,12000,12500]){
  const inv=D.inventory(wet,0);
  assert.equal(inv.onboardKg,2562);
  assert.equal(inv.dryKg,wet-2562);
  assert.equal(inv.flownMassKg,wet);
 }
});
