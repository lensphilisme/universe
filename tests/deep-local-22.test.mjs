import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';
const P=globalThis.UniversePhysics;
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const lunx=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
const phys=readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8');

test('applied warp not starved: dt cap .25, departure slicer 32ms',()=>{
  assert.match(app,/Math\.min\(\.25,\(now-last\)\/1000\)/);
  assert.match(app,/guidancePhase==='departure'&&UniverseSpeed\.get\(\)>=100\)\?32:8/);
});
test('watchdog half-orbit 2700s, burns from owner stall state',()=>{
  assert.match(phys,/_depLastBurnAt>2700/);
  const muE=P.bodies.earth[1],muM=P.bodies.moon[1],md=384400000,rate=Math.sqrt(muE/md**3);
  const moonAt=t=>{const a=0.7+rate*t;return{id:'moon',p:[md*Math.cos(a),md*Math.sin(a),0],v:[-md*rate*Math.sin(a),md*rate*Math.cos(a),0],mu:muM,radius:P.bodies.moon[0]};};
  const r0=6639000,vc=Math.sqrt(muE/r0); // apo ~268km owner state
  const s=P.start([r0,0,0],[0,vc*1.002,0]);
  s.propulsion={dryKg:12519,fuelKg:27400,ispS:300,thrustN:1600,usedDeltaVMps:29,destinationId:'moon',guidancePhase:'departure',_apsisDir:[-1,0,0],_depLastBurnAt:-2800};
  let t=0;while(t<86400){P.step(s,20,{p:moonAt(t).p,v:moonAt(t).v},[{id:'earth',p:[0,0,0],v:[0,0,0],mu:muE,radius:P.bodies.earth[0]},moonAt(t)],P.G0,30000);t+=20;}
  assert.ok(s.propulsion.usedDeltaVMps>200,`dv ${s.propulsion.usedDeltaVMps}`);
  assert.ok(s.propulsion._departureProgress.apoAltKm>800,`apo ${s.propulsion._departureProgress.apoAltKm}`);
});
test('recorder snapshot carries guidance telemetry',()=>{
  assert.match(app,/lastBurnAgoS/);assert.match(app,/appliedWarp:f\.appliedWarp/);
});
test('nose/hatch clips reset closed in adopted pose',()=>{
  assert.match(lunx,/noseClip=actions\['V26_Dragon_nose_cone_open'\]/);
  assert.match(lunx,/if\(!noseReset\)/);
});
test('stage2 retires by 60s, drifts clear fast',()=>{
  assert.match(lunx,/dist=2\*age\+0\.05\*age\*age/);
  assert.match(lunx,/if\(age>60\|\|dist>240\)/);
});
test('Earth priority + cloud shell not copied to destination',()=>{
  assert.match(app,/id==='earth'\?1:id==='moon'\?2:3/);
  assert.match(app,/cloud coverage\|atmosphere shell/);
});
