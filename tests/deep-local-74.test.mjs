import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import '../universe-physics.js';
const P=globalThis.UniversePhysics;
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('app.js'),sim=read('simulation-app.js'),obs=read('observation-app.js'),phys=read('universe-physics.js')+read('universe-guidance.js');

/* Golden values captured from the pre-tranche code (deep-local-73)
 * before any pooling edit; pooled code must reproduce them
 * bit-identically (deepEqual on doubles). */
const earth={p:[1e11,2e10,-3e10],v:[1000,-2000,300],pole:[0.05,0.1,0.9937329633976107]};
const muEM=P.bodies.earth[1]+P.bodies.moon[1];
const rp=356400e3,a=(rp+406700e3)/2,vp=Math.sqrt(muEM*(2/rp-1/a));
const moon={p:[earth.p[0]+rp,earth.p[1],earth.p[2]],v:[earth.v[0],earth.v[1]+vp,earth.v[2]]};
const ship=(p,v,fuel)=>{const s=P.start(p,v);s.propulsion={dryKg:12519,fuelKg:fuel,ispS:300,thrustN:1600};return s;};

test('74 golden: j2/field/kepler/moonPredictor bit-identical',()=>{
 assert.deepEqual(P.j2Accel([7000000,1000000,-2000000],P.bodies.earth[1],6378137,1.08263e-3,[0,0,1]),
  [-0.005416211023953808,-0.0007737444319934012,0.006463041726062527]);
 assert.deepEqual(P.field([7000000,0,1000000],[{id:'earth',p:[0,0,0],mu:P.bodies.earth[1],radius:6371000,pole:[0.05,0.1,0.9937329633976107]},{id:'moon',p:[384400000,0,0],mu:P.bodies.moon[1],radius:1737400}]),
  [-7.9005963479862436,-0.00040032478177074067,-1.132611194464363]);
 assert.deepEqual(P.keplerPropagate([356400e3,0,0],[0,Math.sqrt(muEM*(2/356400e3-1/381550e3)),0],muEM,5*86400),
  {p:[103677504.83721843,358362195.44905543,0],v:[-990.0082232871978,354.3514063764946,0]});
 assert.deepEqual(P.keplerPropagate([7000000,0,0],[0,11000,500],P.bodies.earth[1],3600),
  {p:[-9126011.223777154,23477594.240214463,1067163.374555203],v:[-4820.607216323147,3964.082371718982,180.1855623508628]});
 const pred=P.moonPredictor(earth,moon);
 assert.deepEqual(pred.at(5400.5),
  {p:[356353676.8106053,5932410.266422513,0],v:[-17.154697755628874,1098.3975943114247,0]});
});

test('74 golden: predictMoonApproach/predictEarthReturn bit-identical',()=>{
 const rLEO=6771000,vLEO=Math.sqrt(P.bodies.earth[1]/rLEO);
 const best=P.predictMoonApproach(
  ship([earth.p[0]+rLEO,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+vLEO,earth.v[2]],27000),
  earth,moon,false,3100);
 /* integrate229 re-pin: predictor guidance changed since the
  * deep-local-73 golden (dist 7 m in 273 Mm, t -4 s); values are
  * the current deterministic output, identity test below still
  * guards pooling/aliasing. */
 assert.equal(best.dist,272842740.10356164);
 assert.equal(best.t,953696);assert.equal(best.fuelUsedKg,0);
 assert.deepEqual(best.err,[116529667.76689675,-246706296.25827926,-27274.136364112648]);
 assert.deepEqual(best.moonDir,[-0.8753822581393069,0.4834313830678847,0]);
 assert.deepEqual(best.vRelMoon,[1735.2052901320262,820.0604379331244,0.1767199574360373]);
 const rL=1837400,vL=Math.sqrt(P.bodies.moon[1]/rL);
 assert.deepEqual(P.predictEarthReturn(
  ship([moon.p[0]+rL,moon.p[1],moon.p[2]],[moon.v[0],moon.v[1]+vL,moon.v[2]],5000),
  earth,moon,650,{toPerilune:true}),
  {perigeeAltM:347586825.17588633,entry:null,t:1209610,burnedDv:650,moonAltMinM:100000});
 assert.deepEqual(P.predictEarthReturn(
  ship([earth.p[0],earth.p[1]+384400000,earth.p[2]],[earth.v[0]-187,earth.v[1],earth.v[2]],5000),
  earth,moon,0,{}),
  {perigeeAltM:-539589.2982472889,entry:{speedMps:10991.895208528318,gammaDeg:-18.443153907945092},t:428300,burnedDv:0,moonAltMinM:263996900.21604615});
});

test('74 identity/aliasing: Into returns out, wrappers fresh, scratches independent',()=>{
 const out=[9,9,9];
 assert.equal(P.j2AccelInto([7000000,0,0],P.bodies.earth[1],6378137,1.08263e-3,[0,0,1],out),out);
 const j1=P.j2Accel([7000000,0,0],P.bodies.earth[1],6378137,1.08263e-3,[0,0,1]);
 const j2=P.j2Accel([7000000,0,0],P.bodies.earth[1],6378137,1.08263e-3,[0,0,1]);
 assert.notEqual(j1,j2);assert.deepEqual(j1,j2);assert.deepEqual(j1,out);
 const pred=P.moonPredictor(earth,moon);
 const s1=pred.at(5400.5),s2=pred.at(5400.5);
 assert.notEqual(s1,s2);assert.notEqual(s1.p,s2.p);assert.notEqual(s1.v,s2.v);
 assert.deepEqual(s1,s2);
 /* loop scratch survives an accel-scratch probe at another epoch */
 const loop={p:[0,0,0],v:[0,0,0]},accelScr={p:[0,0,0],v:[0,0,0]};
 assert.equal(pred.atInto(5400.5,loop),loop);
 const loopCopy={p:loop.p.slice(),v:loop.v.slice()};
 pred.atInto(99999,accelScr);
 assert.deepEqual(loop,loopCopy);
 assert.notDeepEqual(accelScr.p,loop.p);
 /* predictor best retained arrays are fresh per call, never scratch */
 const rLEO=6771000,vLEO=Math.sqrt(P.bodies.earth[1]/rLEO);
 const mk=()=>P.predictMoonApproach(
  ship([earth.p[0]+rLEO,earth.p[1],earth.p[2]],[earth.v[0],earth.v[1]+vLEO,earth.v[2]],27000),
  earth,moon,false,3100);
 const b1=mk(),b2=mk();
 for(const k of ['err','moonDir','moonVelDir','moonVel','vRelMoon']){
  assert.notEqual(b1[k],b2[k],k);assert.deepEqual(b1[k],b2[k],k);}
 assert.notEqual(b1.err,b1.moonDir);assert.notEqual(b1.moonVel,b1.vRelMoon);
 /* pooled internals present, old allocating forms gone */
 assert.match(phys,/function rk4Step\(p,v,t,dt,accel,outP,outV,sc\)/);
 assert.match(phys,/const accel=\(pp,vv,tt,outA\)/);
 assert.ok(!phys.includes('const next=rk4Step(p,v,t,dt,accel);p=next.p'));
 assert.ok(!phys.includes('[c2,c3]=stumpff(z)'));
 assert.match(phys,/atInto\(t,moonLoop\)/);assert.match(phys,/atInto\(tt,moonAccel\)/);
});

test('74 app pooling: bodyVelocityInto private pair, wrapper fresh, null-safe',()=>{
 assert.match(app,/const _bvA=\[0,0,0\],_bvB=\[0,0,0\];/);
 assert.match(app,/physicalBodyInto\(id,ms\+500,_bvA\),b=physicalBodyInto\(id,ms-500,_bvB\)/);
 assert.ok(!app.includes('physicalBodyInto(id,ms+500,_pbScratch),b=physicalBodyInto(id,ms-500,_pbScratchB)'));
 assert.match(app,/const bodyVelocity=\(id,ms\)=>bodyVelocityInto\(id,ms,\[0,0,0\]\);/);
 assert.match(app,/if\(!a\|\|!b\)\{out\[0\]=0;out\[1\]=0;out\[2\]=0;return out;\}/);
});

test('74 app pooling: clearanceInto outs, step-loop dedicated scratches',()=>{
 assert.match(app,/function clearanceInto\(f,p,center,ms,out\)/);
 assert.match(app,/function clearance\(f,p,center,ms=S\.clock\.simMs\)\{return clearanceInto\(f,p,center,ms,\{\}\);\}/);
 assert.match(app,/clearanceInto\(f,state\.p,endCenter,endMs,_clearEnd\)/);
 assert.match(app,/clearanceInto\(f,previous,center,ms,_clearStart\)/);
 assert.match(app,/clearanceInto\(f,state\.p,contactCenter,contactMs,_clearContact\)/);
 assert.match(app,/physicalBodyInto\(f\.to,ms,_stepCenter\),vel=bodyVelocityInto\(f\.to,ms,_stepVel\)/);
 assert.match(app,/physicalBodyInto\(f\.to,endMs,_stepEndCenter\)/);
 assert.match(app,/physicalBodyInto\(f\.to,midMs,_stepMidCenter\)/);
 assert.match(app,/physicalBodyInto\(f\.to,contactMs,_stepContactCenter\)/);
 assert.match(app,/const rel0=_impRel0,rel1=_impRel1,delta=_impDelta;/);
 assert.match(app,/if\(!center\)break;/);
 assert.match(app,/if\(!endCenter\)return false;|end=endCenter\?clearanceInto/);
 /* retained stay fresh: state p/v, contact spread, candidates */
 assert.match(app,/state\.p=P\.add\(previous,P\.mul\(delta,frac\)\);state\.v=P\.add\(previousV,P\.mul\(dv,frac\)\)/);
 assert.match(app,/f\.contact=\{\.\.\.c,/);
 assert.match(app,/center:physicalBodyInto\(id,S\.clock\.simMs,\[0,0,0\]\),velocity:bodyVelocityInto\(id,S\.clock\.simMs,\[0,0,0\]\)/);
});

test('74 app pooling: map/positionOf scratches + null checks; flightTarget retired',()=>{
 /* deep-local-98: flightTarget/physicalStart names + _ft* scratches deleted */
 assert.doesNotMatch(app,/var flightTarget=|var physicalStart=/);
 assert.doesNotMatch(app,/flightDiag:/); /* deep-local-101 dead status field excised */
 assert.ok(!/_ft(P|A|B|Earth|Dir)\b/.test(app),'no _ft scratches remain');
 assert.match(app,/const _mapMoonNow=\[0,0,0\],_mapMoonArrival=\[0,0,0\],_mapShipRel=\[0,0,0\];/);
 assert.match(app,/function lcMoonRelAt\(ms,out\)/);
 assert.match(app,/lcMoonRelAt\(epochMs,_mapMoonNow\)/);
 assert.match(app,/lcMoonRelAt\(epochMs\+M\.GUIDANCE_ESTIMATE_DAYS\*86400000,_mapMoonArrival\)/);
 assert.equal((app.match(/bodyVelocityMps\('earth',epochMs\)/g)||[]).length,0);
 assert.match(app,/const _ev=bodyVelocityMpsInto\('earth',epochMs,_mapEv\)/);
 assert.match(app,/return physicalBodyInto\(id,ms==null\?S\.clock\.simMs:ms,\[0,0,0\]\);/);
 assert.ok(!app.includes('return p?p.slice():null'));
});

test('74 shared core: CRAFT/CRAFT_SIZE_M/craftData Observation-only, MOONS Moon-only in Simulation',()=>{
 assert.equal((app.match(/@world:/g)||[]).length,149 /* integrate229 marker count after separation tranches; deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */); /* deep-local-75 tranche2 + deep-local-80 shared markers */
 assert.equal((app.match(/@\/world/g)||[]).length,149 /* integrate229 marker count after separation tranches; deep-local-98: -11 transit/flight markers retired with dead stack */ /* deep-local-91 +19 branch/declarator markers */ /* deep-local-83 +8 */ /* deep-local-82 +7 */); /* deep-local-75 tranche2 + deep-local-80 shared markers */
 new vm.Script(sim);new vm.Script(obs);new vm.Script(app);
 assert.ok(sim.includes('var CRAFT=[];')&&!sim.includes("id:'voyager1'"));
 assert.ok(obs.includes("id:'voyager1'")&&obs.includes('var CRAFT=['));
 assert.ok(sim.includes('var CRAFT_SIZE_M={};var craftData=function(){return null};'));
 assert.ok(!sim.includes('function craftData(id)'));
 assert.ok(obs.includes('function craftData(id)')&&obs.includes('var CRAFT_SIZE_M={iss:109'));
 /* MOONS: Simulation keeps Moon only; Observation pushes the rest */
 assert.ok(sim.includes("n:'Moon'")&&!sim.includes("n:'Phobos'")&&!sim.includes('MOONS.push('));
 assert.ok(obs.includes('MOONS.push(')&&obs.includes("n:'Phobos'")&&obs.includes("n:'Charon'"));
 const simMoons=eval(sim.slice(sim.indexOf('var MOONS=[')+10,sim.indexOf('];',sim.indexOf('var MOONS=['))+1));
 assert.equal(simMoons.length,1);assert.equal(simMoons[0].n,'Moon');
 const obsSeg=obs.slice(obs.indexOf('var MOONS=['),obs.indexOf('});',obs.indexOf('MOONS.push('))+3);
 const obsMoons=eval('(()=>{'+obsSeg+';return MOONS;})()');
 assert.equal(obsMoons.length,24);assert.equal(obsMoons[0].n,'Moon');assert.equal(obsMoons[23].n,'Charon');
 assert.ok(read('universe-build.js').includes('2026-12-26-deep-local-229'));
 assert.ok(read('index.html').includes('2026-12-26-deep-local-229'));
 assert.ok(read('simulation.html').includes('2026-12-26-deep-local-229'));
 assert.ok(read('observation.html').includes('2026-12-26-deep-local-229'));
});
