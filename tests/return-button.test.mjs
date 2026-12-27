import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const phys=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('return button commands Earth return during transfer',()=>{
 assert.match(app,/lcBind\('lcDragonReturn','onclick',async function\(\)\{const st=launchState;if\(S\.flight\.physicalTransfer&&S\.flight\.physicalTransfer\.state\.propulsion\)\{ \/\* deep-local-46 return press never no-ops on stop pin \*\//);
 /* deep-local-39: arm return IN PLACE — no transfer restart/scene swap */
 assert.match(app,/pf\.to='earth'; \/\* deep-local-46 return always acts/);
 assert.match(app,/UniversePhysics\.returnPhaseFor\(_gp,pf\.state\.propulsion\.destinationId/); /* deep-local-89 phase-aware arming: lunar TEI, transfer abort, Mars return */
 assert.match(app,/Dragon return commanded — deorbit burn armed in this space/);
});
test('earth retarget arms deorbit from departure phases',()=>{
 assert.match(app,/UniversePhysics\.returnPhaseFor\(initial\.propulsion\.guidancePhase/); /* deep-local-89 retarget arms by phase */
 assert.match(phys,/guidancePhase==='return-deorbit'/);
 assert.match(app,/case 'return-deorbit':\{const _rw=f\.state\.propulsion\._returnWarning;return 'Return to Earth — deorbit burn'/); /*240 warning suffix pin*/
});
import '../universe-physics.js';
const P=globalThis.UniversePhysics;
test('deorbit guidance drops perigee from phasing ellipse',()=>{
 const mu=P.bodies.earth[1],RE=P.bodies.earth[0],rp=RE+200000,ra=RE+140000000,a=(rp+ra)/2;
 const s=P.start([rp,0,0],[0,Math.sqrt(mu*(2/rp-1/a)),0]);
 s.propulsion={dryKg:9500,fuelKg:20000,ispS:300,thrustN:1600,usedDeltaVMps:0,returnToEarth:true,guidancePhase:'return-deorbit'};
 const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu,radius:RE};
 const moon={id:'moon',p:[384400000,0,0],v:[0,1022,0],mu:P.bodies.moon[1],radius:P.bodies.moon[0]};
 let t=0;while(t<20*86400&&s.propulsion.guidancePhase==='return-deorbit'){P.step(s,10,{p:earth.p,v:earth.v},[earth,moon],P.G0,30000);t+=10;}
 assert.equal(s.propulsion.guidancePhase,'return-coast',`phase ${s.propulsion.guidancePhase} after ${t}s fuel ${s.propulsion.fuelKg}`);
});
test('exit clean: no atmosphere animation anywhere',()=>{
 assert.doesNotMatch(app,/UniverseTransit\.start/);
 assert.match(app,/function showAtmoEntry\(cfg,done\)\{[^}]*done\(\);\}/);
 assert.match(app,/Clean exit \(owner\): no atmosphere-entry\/climb animation/);
});
