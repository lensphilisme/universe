import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';
const P=globalThis.UniversePhysics;
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const lunx=readFileSync(new URL('../lunx-model.js',import.meta.url),'utf8');
const phys=readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');

test('applied warp not starved: dt cap .25, departure slicer 32ms',()=>{
  assert.match(app,/Math\.min\(\.25,_rawDt\)/);
  assert.match(app,/guidancePhase==='departure'&&UniverseSpeed\.get\(\)>=100\)\?32:8/);
});
test('watchdog true-stall 10000s perigee-only, burns from owner stall state',()=>{
  assert.match(phys,/_depLastBurnAt>10000/);assert.match(phys,/vr>=-200&&cosNu>0\.5/); /* deep-local-110 plane-gated watchdog */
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
test('nose/hatch clips reset closed in flown pose (158)',()=>{
  assert.match(lunx,/flownNoseClip=actions\['V26_Dragon_nose_cone_open'\]/);
  assert.match(lunx,/flownNoseReset/); /* deep-local-110 nose closed return */
});
test('stage2 retires by 240s, drifts clear smoothly',()=>{
  /* deep-local-37/44: relative velocity eases 0->1.2 m/s (smooth, owner),
     retire at 240 s / 240 m so separation stays watchable. */
  assert.match(lunx,/return 1\.2\*\(age-4\*\(1-Math\.exp\(-age\/4\)\)\);/); /* deep-local-113 single-writer dist law */
  assert.match(lunx,/if\(age>240\|\|dist>240\)/);
  const dist=age=>1.2*(age-4*(1-Math.exp(-age/4)));
  assert.ok(dist(30)>25&&dist(30)<35,`30s gap ${dist(30)} m`);
});
test('Earth priority + cloud shell not copied to destination',()=>{
  assert.match(app,/id==='earth'\?1:id==='moon'\?2:3/);
  assert.match(app,/cloud coverage\|atmosphere shell/);
});
