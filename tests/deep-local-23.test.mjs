import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';
const P=globalThis.UniversePhysics;
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');

test('route watchdog: departure guidance owns route, no coast gate silences it',()=>{
  assert.match(app,/deep-local-23 route watchdog/);
  assert.match(app,/_depGuidance=state\.propulsion&&state\.propulsion\.fuelKg>0/);
  assert.match(app,/if\(_depGuidance\)\{f\.coasting=false;f\.parking=false;f\.arrived=false;/);
  assert.match(app,/if\(_depGuidance\)\{P\.step\(state,ds,target,pts,limit,cruise\);\}/);
  assert.match(app,/route:f\._route\|\|null/);
});
test('exact owner state burns: elapsed219362 lastBurn674 fuel27133 apo265 dv29 plane1',()=>{
  const muE=P.bodies.earth[1],muM=P.bodies.moon[1],md=384400000,rate=Math.sqrt(muE/md**3);
  const AU=149597870700,ev=29784,T0=219362;
  const earthAt=t=>({id:'earth',p:[AU,ev*t,0],v:[0,ev,0],mu:muE,radius:P.bodies.earth[0]});
  const moonAt=t=>{const a=0.7+rate*t,e=earthAt(t),incl=Math.PI/180;
    return{id:'moon',p:[e.p[0]+md*Math.cos(a),e.p[1]+md*Math.sin(a)*Math.cos(incl),md*Math.sin(a)*Math.sin(incl)],
    v:[e.v[0]-md*rate*Math.sin(a),e.v[1]+md*rate*Math.cos(a)*Math.cos(incl),md*rate*Math.cos(a)*Math.sin(incl)],mu:muM,radius:P.bodies.moon[0]};};
  const r0=6639000,vc=Math.sqrt(muE/r0);
  const s=P.start([AU+r0,ev*T0,0],[0,ev+vc*1.002,0]);s.elapsed=T0;
  s.propulsion={dryKg:12519,fuelKg:27133,ispS:300,thrustN:1600,usedDeltaVMps:29,
    destinationId:'moon',guidancePhase:'departure',_apsisDir:[-1,0,0],_depLastBurnAt:674};
  let t=T0;for(let i=0;i<4320;i++){const m=moonAt(t);
    P.step(s,20,{p:m.p,v:m.v},[earthAt(t),m],P.G0,30000);t+=20;}
  assert.ok(s.propulsion.usedDeltaVMps>200,`dv ${s.propulsion.usedDeltaVMps}`);
  assert.ok(s.propulsion._departureProgress.apoAltKm>800,`apo ${s.propulsion._departureProgress.apoAltKm}`);
  assert.ok(s.propulsion.fuelKg<27133);
});
test('Simulation globe identity: continuous NASA atlas, tagged, recorder proves',()=>{
  assert.match(app,/Simulation Earth globe — continuous NASA atlas/);
  assert.match(app,/simulationGlobe:_simGlobe/);
  assert.match(app,/simulation-continuous/);
});
test('flown capsule visible when chase wanted; observer stop never forces chase; compile chunk 1 constrained',()=>{
  /* deep-local-46: fromLaunch alone must not force chase (observer leak).
     deep-local-113: pose/separation advance in every eye stop, but
     camera + capsule drawing follow _chaseCam (chase/wanted/cabin). */
  assert.match(app,/const _chaseCam=!!\(transfer\?\.chase\|\|transfer\?\.capsuleChaseWanted/);
  assert.match(app,/transfer&&!transfer\.state\.lander&&!transfer\.state\.returnVehicle/);
  assert.match(app,/group\.visible=_chaseCam/);
  assert.match(app,/_chunkN=\(typeof constrainedDevice==='function'&&constrainedDevice\(\)\)\?1:4/);
});
