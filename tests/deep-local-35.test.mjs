import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import '../universe-physics.js';
const P=globalThis.UniversePhysics,app=readFileSync(new URL('../app.js',import.meta.url),'utf8'),phys=readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('deep-local-35 phasing adjust not 30d, watchdog sustained',()=>{
 assert.match(phys,/pred\.dist>5e7\?2:5/);assert.match(phys,/_depWatchdogUntil=s\.elapsed\+600/);
 const muE=P.bodies.earth[1],muM=P.bodies.moon[1],md=384400000,rate=Math.sqrt(muE/md**3);
 const moonAt=t=>{const a=2.5+rate*t;return{id:'moon',p:[md*Math.cos(a),md*Math.sin(a),0],v:[-md*rate*Math.sin(a),md*rate*Math.cos(a),0],mu:muM,radius:P.bodies.moon[0]};};
 const rp=6571000,ra=145237000,a=(rp+ra)/2,vp=Math.sqrt(muE*(2/rp-1/a)),s=P.start([rp,0,0],[0,vp,0]);
 s.propulsion={dryKg:10030,fuelKg:4500,ispS:300,thrustN:1600,usedDeltaVMps:3222,destinationId:'moon',guidancePhase:'phasing',_phasingSince:0,_depLastBurnAt:0};
 let t=0,finalAt=null;while(t<35*86400){const m=moonAt(t);P.step(s,20,{p:m.p,v:m.v},[{id:'earth',p:[0,0,0],v:[0,0,0],mu:muE,radius:P.bodies.earth[0]},m],P.G0,30000);t+=20;if(finalAt===null&&s.propulsion.guidancePhase==='final')finalAt=t;if(s.propulsion.guidancePhase==='lunar-orbit')break;}
 assert.ok(finalAt&&finalAt<25*86400,`final ${finalAt/86400}d`);assert.equal(s.propulsion.guidancePhase,'lunar-orbit');
});
test('deep-local-35 camera 360 drag + no observatory controls in Simulation',()=>{
 assert.match(app,/window\.addEventListener\(name,e=>\{dcPointers\.delete/);
 assert.match(app,/cabin pitch clamp, chase 360/);assert.match(app,/_kind==='chase'\?\.009:\.007/); /* deep-local-114 kind resolved once */
 assert.match(app,/no OrbitControls constructed in Simulation/);assert.match(app,/createControls\(THREE\)/);
 assert.doesNotMatch(app,/controls\.enabled=true/);
});
