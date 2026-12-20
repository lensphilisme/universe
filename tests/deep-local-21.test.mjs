import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';
const P=globalThis.UniversePhysics;
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');

test('travel-step never dies: always requeued, no 3-attempt kill',()=>{
  assert.ok(!app.includes('__attempts=(_ts.__attempts||0)+1)<=3'));
  assert.match(app,/deep-local-21: bounded retry killed departure/);
  assert.match(app,/if\(typeof S\.flight\.physicalTransfer!=='undefined'&&S\.flight\.physicalTransfer&&!S\.flight\.travelStep\)queueTravelStep\(_ts\)/);
});
test('stage2 retire runs after blanket-visible',()=>{
  const i=app.indexOf('for(const c of group.children)c.visible=true;destinationReturnModel.stage2Separation');
  assert.ok(i>0);
});
test('cabin selector and Return-to-observer hidden fromLaunch',()=>{
  assert.match(app,/physicalDragonCabinView'\);if\(_cabinSel\)_cabinSel\.hidden=cabinButton\.hidden/);
  assert.match(app,/if\(S\.flight\.physicalTransfer\.fromLaunch\)chaseBtn\.hidden=true/);
});
test('departure watchdog burns after stall, apoapsis rises',()=>{
  const muE=P.bodies.earth[1],muM=P.bodies.moon[1];
  const moonDist=384400000,rate=Math.sqrt(muE/moonDist**3);
  const moonAt=t=>{const a=0.7+rate*t;return{id:'moon',p:[moonDist*Math.cos(a),moonDist*Math.sin(a),0],v:[-moonDist*rate*Math.sin(a),moonDist*rate*Math.cos(a),0],mu:muM,radius:P.bodies.moon[0]};};
  const r0=6571000,vc=Math.sqrt(muE/r0);
  const s=P.start([r0,0,0],[0,vc,0]);
  s.propulsion={dryKg:12519,fuelKg:27500,ispS:300,thrustN:1600,usedDeltaVMps:29,destinationId:'moon',
    guidancePhase:'departure',_apsisDir:[-1,0,0],_depLastBurnAt:-20000};
  s.elapsed=0;
  let t=0;
  while(t<2*86400){const m=moonAt(t);const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu:muE,radius:P.bodies.earth[0]};
    P.step(s,20,{p:m.p,v:m.v},[earth,m],P.G0,30000);t+=20;}
  assert.ok(s.propulsion.usedDeltaVMps>300,`dv ${s.propulsion.usedDeltaVMps}`);
  assert.ok(s.propulsion._departureProgress.apoAltKm>1000,`apo ${s.propulsion._departureProgress.apoAltKm}`);
});
