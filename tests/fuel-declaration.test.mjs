import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

/* Maneuver-fuel declaration contract (owner bug 2026-12-12): a
 * 10,000 kg declaration with capsule mass set to 1,000 kg arrived in
 * parking orbit as 0.0 kg, and Mars departure was impossible at any
 * panel setting. Declaration must be honoured exactly, defaults
 * must be valid, and a Mars-sufficient path must exist. */

const ctx=vm.createContext({console});
ctx.window=ctx;ctx.self=ctx;
vm.runInContext(readFileSync('lib/three.min.js','utf8'),ctx);
vm.runInContext(readFileSync('universe-physics.js','utf8'),ctx);
vm.runInContext(readFileSync('universe-state.js','utf8'),ctx); /* deep-local-65 S store */
const P=ctx.UniversePhysics,T=ctx.THREE;
const app=readFileSync('app.js','utf8');
const start=app.indexOf('function lcMinimumDepartureDv('),end=app.indexOf('function startLaunch()',start);
assert.ok(start>=0&&end>start);
let handoff;
Object.assign(ctx,{D2R:Math.PI/180,S:(()=>{const S=ctx.UniverseState.create({simMs:200000});S.flight.physicalTransfer={chase:true};return S;})(),canonicalBodyOrientation:()=>new T.Quaternion(),
 physicalBody:(_id,ms)=>[1e11,ms*30,0],UniverseRealism:{BODIES:{earth:{radiusKm:6371}}},
 lcSetMsg:()=>{},startPhysicalTransfer:(target,opts)=>{handoff={target,...opts};return true;},
 exitLaunch:()=>{},skyReturnAll:()=>{},document:{body:{classList:{remove(){}}},getElementById:()=>({title:'',click(){}})}});
vm.runInContext(app.slice(start,end),ctx);
const snap=(dragonMassKg)=>({phase:'dragon-coast',t:100,position:[6571000,0,0],velocity:[0,7800,0],altitude:200000,orbit:{periapsisAltitude:195000},dragonMassKg});

test('declaration is honoured exactly, never capped by capsule mass',()=>{
  const plan=ctx.lcFuelPlan(10000,1000,'mars');
  assert.equal(plan.fuelKg,10000);
  assert.equal(plan.dryKg,9500);
  assert.equal(plan.flownMassKg,19500);
  assert.ok(Math.abs(plan.dvMps-2116)<5,`dv ${plan.dvMps}`);
  assert.equal(plan.sufficient,false);
  // The exact stranded flight: fuel intact, and (owner bug
  // 2026-12-14) the insufficient declaration now ATTEMPTS the
  // requested departure warn-and-allow instead of silently parking.
  assert.equal(ctx.lcContinueDragon({done:true,snap:snap(19500),missionDestination:'mars',declaredDragonFuel:10000,launchEpoch:100000}),true);
  assert.equal(handoff.target,'mars');
  assert.equal(handoff.parking,false);
  assert.equal(handoff.requestedDestination,'mars');
  assert.equal(handoff.launchHandoff.propulsion.fuelKg,10000);
  assert.equal(handoff.launchHandoff.propulsion.dryKg,9500);
});

test('nominal declaration keeps prior accounting',()=>{
  const plan=ctx.lcFuelPlan(1000,12519,'earth');
  assert.equal(plan.flownMassKg,12519);
  assert.equal(plan.dryKg,11519);
  assert.equal(plan.kitKg,0);
  const zero=ctx.lcFuelPlan(0,12519,'mars');
  assert.equal(zero.fuelKg,0);assert.equal(zero.dvMps,0);assert.equal(zero.sufficient,false);
});

test('Mars-sufficient declaration path exists and departs',()=>{
  const plan=ctx.lcFuelPlan(20000,12519,'mars');
  assert.ok(plan.requiredDvMps>3200&&plan.requiredDvMps<3300,`required ${plan.requiredDvMps}`);
  assert.ok(plan.requiredFuelKg>18500&&plan.requiredFuelKg<19500,`requiredFuel ${plan.requiredFuelKg}`);
  assert.equal(plan.sufficient,true);
  assert.equal(ctx.lcContinueDragon({done:true,snap:snap(plan.flownMassKg),missionDestination:'mars',declaredDragonFuel:20000,launchEpoch:100000}),true);
  assert.equal(handoff.target,'mars');
  assert.equal(handoff.launchHandoff.propulsion.fuelKg,20000);
  const dv=300*P.G0*Math.log((handoff.launchHandoff.propulsion.dryKg+20000)/handoff.launchHandoff.propulsion.dryKg);
  assert.ok(dv>=plan.requiredDvMps);
});

test('required fuel is the true minimum, not solved against current dry mass',()=>{
  // Owner live find 2026-12-12: capsule 12,519, 0 declared, Moon
  // warning said "declare ≥23,776 kg" because requiredFuelKg was
  // solved against dryKg=12,519, but dry mass falls to the 9,500 kg
  // floor as declaration grows. True minimum is ~18,042 kg.
  const moon=ctx.lcFuelPlan(0,12519,'moon');
  assert.ok(Math.abs(moon.requiredDvMps-3132)<2,`moon dv ${moon.requiredDvMps}`);
  assert.ok(moon.requiredFuelKg>=18042&&moon.requiredFuelKg<=18044,`moon required ${moon.requiredFuelKg}`);
  // Declaring exactly the displayed requirement is sufficient;
  // one kg less is not. The panel never contradicts itself.
  assert.equal(ctx.lcFuelPlan(moon.requiredFuelKg,12519,'moon').sufficient,true);
  assert.equal(ctx.lcFuelPlan(moon.requiredFuelKg-1,12519,'moon').sufficient,false);
  // Requirement is a property of capsule+destination, not of the
  // current declaration.
  assert.equal(ctx.lcFuelPlan(500,12519,'moon').requiredFuelKg,moon.requiredFuelKg);
  assert.equal(ctx.lcFuelPlan(10000,12519,'moon').requiredFuelKg,moon.requiredFuelKg);
  // Mars consistent: ~18,942 kg at the default capsule.
  const mars=ctx.lcFuelPlan(0,12519,'mars');
  assert.ok(mars.requiredFuelKg>=18940&&mars.requiredFuelKg<=18945,`mars required ${mars.requiredFuelKg}`);
  assert.equal(ctx.lcFuelPlan(mars.requiredFuelKg,12519,'mars').sufficient,true);
  assert.equal(ctx.lcFuelPlan(mars.requiredFuelKg-1,12519,'mars').sufficient,false);
  // Heavy capsule stays in the capsule-mass regime (dry above floor):
  // requirement solves against capsule mass and is still exact.
  const heavy=ctx.lcFuelPlan(0,30000,'moon');
  assert.equal(ctx.lcFuelPlan(heavy.requiredFuelKg,30000,'moon').sufficient,true);
  assert.equal(ctx.lcFuelPlan(heavy.requiredFuelKg-1,30000,'moon').sufficient,false);
  // Light capsule: dry floor governs from the first kg.
  assert.equal(ctx.lcFuelPlan(0,1000,'moon').requiredFuelKg,moon.requiredFuelKg);
  // No requirement where no departure is needed.
  assert.equal(ctx.lcFuelPlan(0,12519,'earth').requiredFuelKg,0);
  assert.equal(ctx.lcFuelPlan(0,12519,'manual').requiredFuelKg,0);
});

test('in-orbit top-up declaration adds fuel and delta-v honestly',()=>{
  const propulsion={dryKg:9500,fuelKg:0,ispS:300,massKg:9500};
  assert.equal(ctx.lcDeclareTopUp(propulsion,20000),20000);
  assert.equal(propulsion.fuelKg,20000);
  assert.equal(propulsion.massKg,29500);
  const dv=300*P.G0*Math.log((9500+20000)/9500);
  assert.ok(dv>3237,`dv ${dv}`);
  assert.equal(ctx.lcDeclareTopUp(propulsion,-500),0);
  assert.equal(ctx.lcDeclareTopUp(propulsion,NaN),0);
  assert.equal(propulsion.fuelKg,20000);
});

test('panel defaults are valid and fuel range admits Mars',()=>{
  const html=readFileSync('tools/shell.html','utf8');
  const input=(id)=>{const m=html.match(new RegExp(`id="${id}"[^>]*`));assert.ok(m,id);const attrs={};for(const a of m[0].matchAll(/(\w+)="([^"]*)"/g))attrs[a[1]]=a[2];return attrs;};
  for(const id of ['lcDragonFuel','lcPayload']){
    const a=input(id),min=+a.min,max=+a.max,step=+a.step,value=+a.value;
    assert.ok(value>=min&&value<=max,`${id} default in range`);
    assert.ok(Math.abs((value-min)/step-Math.round((value-min)/step))<1e-9,`${id} default step-aligned`);
  }
  assert.ok(+input('lcDragonFuel').max>=20000,'fuel max admits Mars-sufficient declaration');
  assert.ok(html.includes('id="lcFuelWarn"'),'live fuel-plan warning element exists');
  assert.ok(app.includes("lcBind('lcDragonFuel','onchange'"),'declaration live-editable during flight');
  assert.ok(app.includes('physicalFuelDeclare'),'in-orbit declaration control exists');
});
