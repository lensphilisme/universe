import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../universe-physics.js';
const P=globalThis.UniversePhysics;
const phys=fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8')+fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');

/* deep-local-76: finitePropulsionCmd + marsGuidanceCmd pooling.
 * Golden values captured from the pre-pooling code (deep-local-75
 * tree) by driving P.step through every guidance phase below;
 * pooled code must reproduce them bit-identically (deepEqual on
 * doubles: position, velocity, fuel, phase, retained vectors,
 * search diagnostics). Scenarios are synthetic point-mass
 * fixtures (Earth at origin / heliocentric Mars), not ephemeris
 * flights; moon-return/lunar-shield/polish26/mars-transfer cover
 * the full flights. */
const muE=P.bodies.earth[1],muM=P.bodies.moon[1],muMars=P.bodies.mars[1],RE=P.bodies.earth[0],RM=P.bodies.moon[0],RMars=P.bodies.mars[0],AU=P.AU;
const moonDist=384400000,rate=Math.sqrt(muE/moonDist**3);
const moonAt=t=>{const a=0.7+rate*t;return{id:'moon',p:[moonDist*Math.cos(a),moonDist*Math.sin(a),0],v:[-moonDist*rate*Math.sin(a),moonDist*rate*Math.cos(a),0],mu:muM,radius:RM};};
const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu:muE,radius:RE};
const marsFar={id:'mars',p:[0,0,1.52*AU],v:[-24000,0,0],mu:muMars,radius:RMars};
const sun={id:'sun',p:[0,0,0],v:[0,0,0],mu:P.bodies.sun[1],radius:P.bodies.sun[0]};
function ship(p,v,prop){const s=P.start(p,v);s.propulsion=Object.assign({dryKg:9500,fuelKg:20000,ispS:300,thrustN:1600,usedDeltaVMps:0},prop);return s;}
const results={};
function run(name,s,steps,dt,ptsFn,targetFn){
 for(let i=0;i<steps;i++){const t=s.elapsed;P.step(s,dt,targetFn(t,s),ptsFn(t,s),P.G0,30000);}
 const pr=s.propulsion||{};
 const out={p:s.p,v:s.v,elapsed:s.elapsed,fuelKg:pr.fuelKg,used:pr.usedDeltaVMps,phase:pr.guidancePhase||null,
  apsis:pr._apsisDir||null,align:pr._alignDir||null,alignDv:pr._alignDv??null,corrVec:pr._corrVec||null,corrDv:pr._corrDv??null,
  depProg:pr._departureProgress||null,planeDeg:pr._planeAngleDeg??null,retInc:pr._retIncDeg??null,
  marsCorrDvVec:pr._marsCorrDvVec||null,marsCorrDv:pr._marsCorrDv??null,marsCapture:pr._marsCapture||null,
  captureTei:pr._captureTeiPrice||null,teiDv:pr._teiDv??null,teiAngle:pr._teiAngle??null,retBest:pr._retBest||null,retDiag:pr._retDiag||null,
  load:s.load,arrived:s.arrived};
 results[name]=out;
 return out;
}
const moonTarget=t=>{const m=moonAt(t);return{p:m.p,v:m.v};};
const earthMoon=t=>[earth,moonAt(t)];
const earthTarget={p:[RE+400000,0,0],v:[0,Math.sqrt(muE/(RE+400000)),0]};
// departure inclined parking
{const r0=RE+200000,vc=Math.sqrt(muE/r0),inc=28.6*Math.PI/180;
 const s=ship([r0,0,0],[0,vc*Math.cos(inc),vc*Math.sin(inc)],{destinationId:'moon',guidancePhase:'departure'});
 run('departure',s,40,5,earthMoon,moonTarget);}
// departure equatorial e>0.03 apsis tracking
{const r0=RE+200000,v=Math.sqrt(muE*(2/r0-2/(r0+3e7)));
 const s=ship([r0,0,0],[0,v,0],{destinationId:'moon',guidancePhase:'departure',_apsisDir:[1,0,0]});
 run('departure-eq',s,40,5,earthMoon,moonTarget);}
// phasing ellipse apo ~106Mm, searches latched off
{const r0=RE+200000,v=Math.sqrt(muE*(2/r0-2/(r0+1.06e8)));
 const s=ship([r0,0,0],[0,v*Math.cos(.02),v*Math.sin(.02)],{destinationId:'moon',guidancePhase:'phasing',_phasingSince:0,_alignChecked:true,_forcedAlignChecked:true,_phaseChecked:true,fuelKg:5000});
 run('phasing',s,40,20,earthMoon,moonTarget);}
// final
{const r0=RE+200000,v=Math.sqrt(muE*(2/r0-2/(r0+1.06e8)));
 const s=ship([r0,0,0],[0,v,0],{destinationId:'moon',guidancePhase:'final',fuelKg:5000});
 run('final',s,20,5,earthMoon,moonTarget);}
// transfer coast (corr search not due)
{const s=ship([1.5e8,2e7,1e6],[-200,1800,30],{destinationId:'moon',guidancePhase:'transfer',_transferAt:0,_corrAt:0,fuelKg:5000});
 run('transfer',s,20,20,earthMoon,moonTarget);}
// rephase
{const s=ship([3e8,0,0],[0,900,0],{destinationId:'moon',guidancePhase:'rephase',fuelKg:5000});
 run('rephase',s,10,20,earthMoon,moonTarget);}
// arrival hyperbolic
{const m=moonAt(0);const s=ship([m.p[0]-3e6,m.p[1]+2.5e6,1e5],[m.v[0]-800,m.v[1]-300,50],{destinationId:'moon',guidancePhase:'arrival',fuelKg:5000});
 run('arrival-hyp',s,20,5,earthMoon,moonTarget);}
// lunar orbit elliptical bound
{const m=moonAt(0),rM=2.8e6,vM=Math.sqrt(muM*(2/rM-1/1.4e7));
 const s=ship([m.p[0]+rM,m.p[1],0],[m.v[0],m.v[1]+vM,0],{destinationId:'moon',guidancePhase:'lunar-orbit',fuelKg:5000});
 run('lunar-orbit',s,20,20,earthMoon,moonTarget);}
// circularise
{const m=moonAt(0),rM=RM+300000,vM=Math.sqrt(muM/rM)*0.98;
 const s=ship([m.p[0]+rM,m.p[1],0],[m.v[0],m.v[1]+vM,0],{destinationId:'moon',guidancePhase:'lunar-circularise',lunarOrbitAltKm:100,fuelKg:5000});
 run('circularise',s,20,5,earthMoon,moonTarget);}
// return-wait (search not due)
{const m=moonAt(0),rM=2.8e6,vM=Math.sqrt(muM*(2/rM-1/1.4e7));
 const s=ship([m.p[0]+rM,m.p[1],0],[m.v[0],m.v[1]+vM,0],{destinationId:'earth',returnToEarth:true,guidancePhase:'return-wait',_retCheckAt:0,_retFirstWait:0,_retWaitSince:0,fuelKg:3000});
 run('return-wait',s,20,20,earthMoon,()=>earthTarget);}
// return-tei angled
{const m=moonAt(0),rM=2.8e6,vM=Math.sqrt(muM*(2/rM-1/1.4e7));
 const s=ship([m.p[0]+rM,m.p[1],0],[m.v[0],m.v[1]+vM,0],{destinationId:'earth',returnToEarth:true,guidancePhase:'return-tei',_teiDv:300,_teiAngle:0.15,_teiBaseDv:0,fuelKg:3000});
 run('return-tei',s,20,5,earthMoon,()=>earthTarget);}
// return-correction
{const s=ship([1e8,3e7,0],[-500,-2500,100],{destinationId:'earth',returnToEarth:true,guidancePhase:'return-correction',_retCorrDv:-8,_retCorrBaseDv:0,_teiDv:300,fuelKg:3000});
 run('return-correction',s,20,5,earthMoon,()=>earthTarget);}
// return-deorbit
{const r0=RE+400000,vc=Math.sqrt(muE/r0);
 const s=ship([r0,0,0],[0,vc,0],{destinationId:'earth',returnToEarth:true,guidancePhase:'return-deorbit',fuelKg:3000});
 run('return-deorbit',s,20,5,earthMoon,()=>earthTarget);}
// earth-entry
{const r0=RE+100000;const s=ship([r0,0,0],[-300,10500,0],{destinationId:'earth',returnToEarth:true,guidancePhase:'earth-entry',fuelKg:500});
 P.beginEarthReturn(s,1,'lunar');s.returnVehicle.massKg=10000;
 run('earth-entry',s,20,1,earthMoon,()=>earthTarget);}
// coast-dry + jupiter null + earth parking null
{const r0=RE+200000,vc=Math.sqrt(muE/r0);
 const s=ship([r0,0,0],[0,vc,0],{destinationId:'moon',guidancePhase:'departure',fuelKg:0});
 run('coast-dry',s,10,5,earthMoon,moonTarget);}
{const r0=RE+200000,vc=Math.sqrt(muE/r0);
 const s=ship([r0,0,0],[0,vc,0],{destinationId:'jupiter',guidancePhase:'departure',fuelKg:5000});
 run('jupiter-null',s,10,5,earthMoon,moonTarget);}
// Mars presets
const marsPlan=()=>({escapeAt:1e7,arrivalAt:2e7,leadDays:20,vinfDepVec:[3000,500,-200],vinfDepMps:Math.hypot(3000,500,-200),vinfArrVec:[-2000,300,100],vinfArrMps:Math.hypot(-2000,300,100),tofDays:200,totalDvMps:6000});
const earthMarsPts=()=>[sun,earth,moonAt(0),marsFar];
const marsTarget={p:[0,0,1.52*AU],v:[-24000,0,0]};
{const r0=RE+200000,vc=Math.sqrt(muE/r0)*0.99;
 const s=ship([r0,0,0],[0,vc,0],{destinationId:'mars',guidancePhase:'mars-wait',_marsPlan:marsPlan(),fuelKg:20000});
 run('mars-wait',s,20,5,earthMarsPts,()=>marsTarget);}
{const r0=RE+200000,vc=Math.sqrt(muE/r0);
 const s=ship([r0,0,0],[0,vc*Math.cos(.1),vc*Math.sin(.1)],{destinationId:'mars',guidancePhase:'mars-departure',_marsPlan:marsPlan(),_marsPlanAt:0,fuelKg:20000});
 run('mars-departure',s,40,5,earthMarsPts,()=>marsTarget);}
{const s=ship([AU*0.5,0,AU*0.5],[15000,0,15000],{destinationId:'mars',guidancePhase:'mars-cruise',_marsPlan:marsPlan(),_marsCorrBurning:true,_marsCorrDvVec:[10,-20,5],_marsCorrBaseDv:0,fuelKg:20000});
 run('mars-cruise-burning',s,20,20,earthMarsPts,()=>marsTarget);}
// mars arrival hyperbolic / bound / orbit: mars at origin-ish for geometry, earth far
const marsHere={id:'mars',p:[0,0,0],v:[0,0,0],mu:muMars,radius:RMars};
const earthFar={id:'earth',p:[AU,0,0],v:[0,29780,0],mu:muE,radius:RE};
const marsPts=()=>[sun,earthFar,moonAt(0),marsHere];
{const s=ship([-2e7,8e6,1e6],[2500,-800,100],{destinationId:'mars',guidancePhase:'mars-arrival',_marsPlan:marsPlan(),fuelKg:20000});
 run('mars-arrival-hyp',s,20,20,marsPts,()=>({p:[0,0,0],v:[0,0,0]}));}
{const rM=4e6,vM=Math.sqrt(muMars*(2/rM-1/1e8));
 const s=ship([rM,0,0],[0,vM,0],{destinationId:'mars',guidancePhase:'mars-arrival',_marsPlan:marsPlan(),fuelKg:20000});
 run('mars-arrival-bound',s,20,20,marsPts,()=>({p:[0,0,0],v:[0,0,0]}));}
{const rM=4e6,vM=Math.sqrt(muMars/rM);
 const s=ship([rM,0,0],[0,vM,0],{destinationId:'mars',guidancePhase:'mars-orbit',_marsPlan:marsPlan(),fuelKg:20000});
 run('mars-orbit',s,10,20,marsPts,()=>({p:[0,0,0],v:[0,0,0]}));}
// transfer correction search (one step)
{const s=ship([1.5e8,2e7,1e6],[-200,1800,30],{destinationId:'moon',guidancePhase:'transfer',_transferAt:0,fuelKg:5000});
 run('transfer-search',s,1,5,earthMoon,moonTarget);}
// mars cruise correction search (one step): heliocentric, earth/mars real-ish
{const earthH={id:'earth',p:[AU,0,0],v:[0,0,-29780],mu:muE,radius:RE};
 const marsH={id:'mars',p:[0,0,-1.52*AU],v:[24000,0,0],mu:muMars,radius:RMars};
 const plan=marsPlan();plan.arrivalAt=100*86400;plan.escapeAt=-86400;
 const s=ship([AU*0.8,0,-AU*0.4],[8000,0,-22000],{destinationId:'mars',guidancePhase:'mars-cruise',_marsPlan:plan,fuelKg:30000});
 run('mars-cruise-search',s,1,20,()=>[sun,earthH,moonAt(0),marsH],()=>({p:marsH.p,v:marsH.v}));}
// phasing align search at apoapsis, plane 20deg
{const rapo=1.06e8,r0=RE+200000,vapo=Math.sqrt(muE*(2/rapo-2/(r0+rapo))),inc=20*Math.PI/180;
 const s=ship([-rapo,0,0],[0,-vapo*Math.cos(inc),-vapo*Math.sin(inc)],{destinationId:'moon',guidancePhase:'phasing',_phasingSince:0,fuelKg:8000});
 run('phasing-align',s,5,20,earthMoon,moonTarget);}
// forced align
{const rapo=1.06e8,r0=RE+200000,vapo=Math.sqrt(muE*(2/rapo-2/(r0+rapo))),inc=20*Math.PI/180;
 const s=ship([-rapo,0,0],[0,-vapo*Math.cos(inc),-vapo*Math.sin(inc)],{destinationId:'moon',guidancePhase:'phasing',_phasingSince:0,_alignChecked:true,fuelKg:8000});
 s.elapsed=6*86400;
 run('phasing-forced-align',s,5,20,earthMoon,moonTarget);}
// TEI window search one step
{const m=moonAt(0);
 const s=ship([m.p[0]+2e7,m.p[1],0],[m.v[0]-200,m.v[1]+300,0],{destinationId:'earth',returnToEarth:true,guidancePhase:'return-wait',_retFirstWait:0,_retWaitSince:0,fuelKg:3000});
 run('tei-search',s,1,5,earthMoon,()=>earthTarget);}
// return-coast correction search
{const s=ship([1e8,3e7,0],[-500,-2500,100],{destinationId:'earth',returnToEarth:true,guidancePhase:'return-coast',_teiDv:300,fuelKg:3000});
 run('return-coast-search',s,1,5,earthMoon,()=>earthTarget);}
// mars departure burn arc: align ship perigee with vinf geometry approx - many steps
{const r0=RE+200000,vc=Math.sqrt(muE/r0);
 const s=ship([r0,0,0],[0,vc,0],{destinationId:'mars',guidancePhase:'mars-departure',_marsPlan:marsPlan(),_marsPlanAt:0,fuelKg:20000});
 run('mars-departure-long',s,400,20,earthMarsPts,()=>marsTarget);}
{const m=moonAt(0);
 const s=ship([m.p[0]+1.5e7,m.p[1],0],[m.v[0]-200,m.v[1]+300,0],{destinationId:'earth',returnToEarth:true,guidancePhase:'return-wait',_retFirstWait:0,_retWaitSince:0,fuelKg:3000});
 run('tei-search2',s,1,5,earthMoon,()=>earthTarget);}
{const r0=RE+200000,vc=Math.sqrt(muE/r0);const plan=marsPlan();
 plan.vinfDepVec=[-2644.35,1525,0];plan.vinfDepMps=Math.hypot(-2644.35,1525,0);
 const s=ship([r0,0,0],[0,vc,0],{destinationId:'mars',guidancePhase:'mars-departure',_marsPlan:plan,_marsPlanAt:0,fuelKg:20000});
 run('mars-departure-burn',s,40,5,earthMarsPts,()=>marsTarget);}

const GOLDEN={"departure": {"p": [6386868.38825257, 1355784.5757911534, 739176.2401398347], "v": [-1833.0864561719607, 6655.996711655036, 3628.64693449728], "elapsed": 200, "fuelKg": 19891.23027061578, "used": 10.867504801582035, "phase": "departure", "apsis": [1, 0, 0], "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "departure", "apoAltKm": 236.171998838583, "targetApoKm": 100000, "planeDeg": 28.597978322032283, "usedDvMps": 10.799458079746094}, "planeDeg": 28.597978322032283, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.005548805779109446, "arrived": false}, "departure-eq": {"p": [6388497.304814332, 1977928.1750663249, 0], "v": [-1801.115213511037, 9714.659847017218, 0], "elapsed": 200, "fuelKg": 19891.23027061578, "used": 10.867504801582035, "phase": "departure", "apsis": [0.9999992901760775, 0.0011914895472294462, 0], "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "departure", "apoAltKm": 23987.229950588076, "targetApoKm": 100000, "planeDeg": 0, "usedDvMps": 10.799458079746094}, "planeDeg": 0, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.0055508671280250785, "arrived": false}, "phasing": {"p": [4175879.2849144, 7608231.971927643, 152137.5890961117], "v": [-4982.104857935006, 7738.160805889273, 154.65238324056355], "elapsed": 799.9999999999984, "fuelKg": 5000, "used": 0, "phase": "phasing", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "phasing", "apoAltKm": 99077.07344913465, "targetApoKm": 100000, "planeDeg": 1.1452769287379663, "usedDvMps": 0}, "planeDeg": 1.1452769287379663, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "final": {"p": [6524952.334248258, 1066888.9169894666, 0], "v": [-917.2130867243832, 10624.880455577399, 0], "elapsed": 100, "fuelKg": 4945.615135307817, "used": 11.055228056201223, "phase": "final", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "final", "apoAltKm": 103443.51530297536, "targetApoKm": 100000, "planeDeg": 0, "usedDvMps": 10.916780996471864}, "planeDeg": 0, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.011292643472641029, "arrived": false}, "transfer": {"p": [149918623.09772226, 20719818.365248926, 1011990.7427882537], "v": [-206.8835025553803, 1799.086342804817, 29.953623770610747], "elapsed": 400, "fuelKg": 5000, "used": 0, "phase": "transfer", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "transfer", "apoAltKm": 243699.27364676463, "targetApoKm": 100000, "planeDeg": 1.0142173169587854, "usedDvMps": 0}, "planeDeg": 1.0142173169587854, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "rephase": {"p": [299999911.38310254, 180001.5801165058, 0], "v": [-0.8861704371392344, 900.0157112410686, 0], "elapsed": 200, "fuelKg": 5000, "used": 0, "phase": "rephase", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "rephase", "apoAltKm": 293629.0000318332, "targetApoKm": 100000, "planeDeg": 0, "usedDvMps": 0}, "planeDeg": 0, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "arrival-hyp": {"p": [290860442.5454583, 250183942.44270843, 104990.92951051303], "v": [-1441.8843865449708, 454.5195993448907, 49.81683213471678], "elapsed": 100, "fuelKg": 4945.615135307835, "used": 11.055228056201225, "phase": "arrival", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "arrival", "apoAltKm": null, "targetApoKm": 100000, "planeDeg": 2.2281994331538915, "usedDvMps": 10.501478903993172}, "planeDeg": 2.2281994331538915, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.01129333976858667, "arrived": false}, "lunar-orbit": {"p": [296493238.844804, 248654643.69639516, 0], "v": [-902.0303506203846, 2522.522149881238, 0], "elapsed": 400.0000000000003, "fuelKg": 5000, "used": 0, "phase": "lunar-orbit", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "lunar-orbit", "apoAltKm": null, "targetApoKm": 100000, "planeDeg": 0, "usedDvMps": 0}, "planeDeg": 0, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": {"incDeg": 0, "outPlaneM": 0, "periAltKm": 1062.608869494449, "captureDvMps": 0, "teiIdealMps": 273.6437276981176, "planePenaltyMps": 0, "teiNeedMps": 273.6437276981176, "lowPeriPenaltyMps": 0, "availDvMps": 1244.0427408282846, "totalNeedMps": 293.6437276981176, "marginMps": 950.3990131301671, "shortfallMps": 0, "feasible": true}, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "circularise": {"p": [295970838.7366523, 247867428.69595504, 0], "v": [-781.9064056886541, 2302.4518066820565, 0], "elapsed": 100, "fuelKg": 4945.615135307835, "used": 11.055228056201225, "phase": "lunar-circularise", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "lunar-circularise", "apoAltKm": null, "targetApoKm": 100000, "planeDeg": 0, "usedDvMps": 10.501478903993172}, "planeDeg": 0, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.01129333976858667, "arrived": false}, "return-wait": {"p": [296493238.9031992, 248654643.19733125, 0], "v": [-902.030640350222, 2522.5220827881767, 0], "elapsed": 400, "fuelKg": 3000, "used": 0, "phase": "return-wait", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": 0, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "return-tei": {"p": [296736497.9458316, 247893254.28867283, 0], "v": [-720.8060728972289, 2564.665509698823, 0], "elapsed": 100, "fuelKg": 2945.615135307844, "used": 12.827926080484458, "phase": "return-tei", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": 300, "teiAngle": 0.15, "retBest": null, "retDiag": null, "load": 0.013107971849513636, "arrived": false}, "return-correction": {"p": [99949932.79763918, 29750486.46289068, 9978.448248715293], "v": [-501.9334112149095, -2493.2058777516395, 99.68634054119174], "elapsed": 100, "fuelKg": 2966.0556319801362, "used": 8, "phase": "return-coast", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": 300, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "return-deorbit": {"p": [6727536.197136531, 764977.5317812742, 0], "v": [-868.1077981044892, 7610.548273156281, 0], "elapsed": 100.00000000000007, "fuelKg": 2945.615135307844, "used": 12.827926080484463, "phase": "return-deorbit", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.013108950431256337, "arrived": false}, "earth-entry": {"p": [6463092.642189167, 209967.27455564737, -2.35157944750113], "v": [-490.83079864738164, 10495.501051689003, -0.2826071578183688], "elapsed": 20, "fuelKg": 500, "used": 0, "phase": "earth-entry", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.01009900924241157, "arrived": false}, "coast-dry": {"p": [6559446.303840552, 389196.27467310714, 0], "v": [-462.0128067165168, 7774.793532541413, 0], "elapsed": 50, "fuelKg": 0, "used": 0, "phase": "coast-dry", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 2.2470263142222113e-06, "arrived": false}, "jupiter-null": {"p": [6559566.56968238, 389264.0985079183, 0], "v": [-457.1936458120919, 7777.499515576467, 0], "elapsed": 50, "fuelKg": 4972.807567653908, "used": 5.522421208454975, "phase": "departure", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.011271942711411539, "arrived": false}, "mars-wait": {"p": [6511848.520653516, 769014.6913127846, 4.136279482094811e-06], "v": [-1182.3675934492667, 7646.484767201299, 8.261025618658945e-08], "elapsed": 100.00000000000034, "fuelKg": 19945.615135307962, "used": 5.428734437068017, "phase": "mars-wait", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.0055368948670831905, "arrived": false}, "mars-departure": {"p": [6334983.5832827, 1531267.6685469064, 153634.71725114435], "v": [-2353.1634394659973, 7469.49105564073, 749.3811203495746], "elapsed": 200.0000000000009, "fuelKg": 20000, "used": 0, "phase": "mars-departure", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 2.135410527861053e-05, "arrived": false}, "mars-cruise-burning": {"p": [74804936577.48671, -3796.7307485026104, 74804935628.3042], "v": [15006.149217824071, -19.007041981256357, 15001.39745812197], "elapsed": 400, "fuelKg": 19782.46054123134, "used": 21.775302219605, "phase": "mars-cruise", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": [10, -20, 5], "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.0055707169639379155, "arrived": false}, "mars-arrival-hyp": {"p": [-18375219.390570864, 7432226.758362402, 1011164.7724250882], "v": [5582.369048174417, -2024.4135559745334, -44.53059899989356], "elapsed": 399.9999999999944, "fuelKg": 19782.460541231558, "used": 21.77530221960493, "phase": "mars-arrival", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.00557173082541454, "arrived": false}, "mars-arrival-bound": {"p": [3666515.0412836787, 1781451.4876167108, 0], "v": [-1634.3652412029992, 4203.61862409881, 0], "elapsed": 399.9999999999944, "fuelKg": 20000, "used": 0, "phase": "mars-orbit", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": {"apoRadiusM": 195999999.99999863, "periRadiusM": 4000000.0000000005, "periodS": 960094.7511040053, "at": 0}, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "mars-orbit": {"p": [3915025.3586592823, 649784.2566988028, 0], "v": [-848.8283866108516, 3202.3133430220446, 0], "elapsed": 200.00000000000176, "fuelKg": 20000, "used": 0, "phase": "mars-orbit", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "transfer-search": {"p": [149998999.784797, 20008999.97195986, 1000149.998559159], "v": [-200.08608073647798, 1799.9887813841335, 29.999423621473525], "elapsed": 5, "fuelKg": 5000, "used": 0, "phase": "transfer", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": {"phase": "transfer", "apoAltKm": 243684.47581090752, "targetApoKm": 100000, "planeDeg": 1.0142328382144978, "usedDvMps": 0}, "planeDeg": 1.0142328382144978, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "mars-cruise-search": {"p": [119678456558.674, 1.019622007013831e-10, -59839588279.33698], "v": [7999.867400497862, 1.0196500439066233e-11, -21999.933698080476], "elapsed": 20, "fuelKg": 30000, "used": 0, "phase": "mars-cruise", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "phasing-align": {"p": [-105999822.52822752, -62417.87732804037, -22231.274675483644], "v": [3.5494371189090606, -625.7442153006327, -218.00792345315716], "elapsed": 100, "fuelKg": 7945.615135307844, "used": 9.157093303580009, "phase": "phasing", "apsis": null, "align": [0, -0.34202014332566877, 0.9396926207859085], "alignDv": 60, "corrVec": null, "corrDv": null, "depProg": {"phase": "phasing", "apoAltKm": 99629.00006137796, "targetApoKm": 100000, "planeDeg": 19.366764342617397, "usedDvMps": 7.323393073811419}, "planeDeg": 19.366764342617397, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.009349269270181915, "arrived": false}, "phasing-forced-align": {"p": [-105999822.66921222, -62340.68489247975, -22210.628791616582], "v": [3.546617376959258, -624.1995995022664, -217.59480013327956], "elapsed": 518500, "fuelKg": 7945.615135307844, "used": 9.157093303580009, "phase": "phasing", "apsis": null, "align": [0, -0.17364817766693044, 0.984807753012208], "alignDv": 60, "corrVec": null, "corrDv": null, "depProg": {"phase": "phasing", "apoAltKm": 99628.99997112472, "targetApoKm": 100000, "planeDeg": 19.375249952220305, "usedDvMps": 7.323393073811419}, "planeDeg": 19.375249952220305, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.009349269270181915, "arrived": false}, "tei-search": {"p": [314001056.569141, 247642673.16191515, 0], "v": [-856.0801414526634, 1078.8336884051673, 0], "elapsed": 5, "fuelKg": 3000, "used": 0, "phase": "return-wait", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": 0, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "return-coast-search": {"p": [99997499.56264454, 29987499.86918762, 500], "v": [-500.1749550694816, -2500.0523185281318, 99.99999956183692], "elapsed": 5, "fuelKg": 3000, "used": 0, "phase": "return-coast", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": 300, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0, "arrived": false}, "mars-departure-long": {"p": [4326686.871177795, 2365447.24926557, 0.000154349134839671], "v": [-159.02960746431785, -86.94308566028127, 1.0056360002582489e-08], "elapsed": 7999.999999997106, "fuelKg": 20000, "used": 0, "phase": "mars-departure", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 0.9735885652353099, "arrived": false}, "tei-search2": {"p": [309001056.4496443, 247642673.16133744, 0], "v": [-856.1279443078834, 1078.8334541610993, 0], "elapsed": 5, "fuelKg": 3000, "used": 0, "phase": "return-tei-armed", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": 0, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": 301.171875, "teiAngle": 0, "retBest": {"dv": 301.171875, "gammaDeg": -4.559558417371827, "entrySpeedMps": 10990.47720802569, "ang": 0}, "retDiag": {"availDv": 807.3918278703504, "impacts": 0, "candidates": 48, "bestPerigeeKm": -6239.7003612844055, "bestPerigeeDv": 400, "bestPerigeeAng": 0, "reservePerigeeKm": -6239.7003612844055, "reserveDv": 400}, "load": 0, "arrived": false}, "mars-departure-burn": {"p": [6334925.489293824, 1539965.2448982287, 1.6471228803390082e-05], "v": [-2353.7202557838195, 7514.990008364857, 1.637047009127451e-07], "elapsed": 200.0000000000009, "fuelKg": 19918.422702961943, "used": 8.146862809793314, "phase": "mars-departure", "apsis": null, "align": null, "alignDv": null, "corrVec": null, "corrDv": null, "depProg": null, "planeDeg": null, "retInc": null, "marsCorrDvVec": null, "marsCorrDv": null, "marsCapture": null, "captureTei": null, "teiDv": null, "teiAngle": null, "retBest": null, "retDiag": null, "load": 2.1091843386141143e-05, "arrived": false}};
test('guidance pooling is bit-identical across all phases',()=>{
 assert.deepEqual(Object.keys(results).sort(),Object.keys(GOLDEN).sort());
 /* JSON golden cannot carry -0; canonicalise both sides the
  * same way (sign-of-zero is preserved by construction: pooled
  * copies multiply by +-1 exactly as mul() did). */
 const canon=JSON.parse(JSON.stringify(results));
 for(const name of Object.keys(GOLDEN))
  assert.deepEqual(canon[name],GOLDEN[name],name);
});
test('hot guidance paths allocate no return/state vectors',()=>{
 const guid=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
 const a=guid.indexOf('function marsGuidanceCmd');
 const b=guid.indexOf('function finitePropulsionCmd');
 const seg=guid.slice(a,b).replace(/\/\*[\s\S]*?\*\//g,'');
 assert.ok(a>0&&b>a);
 assert.equal((seg.match(/return \[0,0,0\]/g)||[]).length,0);
 assert.equal((seg.match(/return mul\(/g)||[]).length,0);
 assert.equal((seg.match(/\.find\(/g)||[]).length,0);
 assert.equal((seg.match(/\.includes\(/g)||[]).length,0);
 assert.equal((seg.match(/burnTrack/g)||[]).length,0);
 assert.equal((seg.match(/\bcross\(/g)||[]).length,0);
 assert.equal((seg.match(/\badd\(/g)||[]).length,0);
 /* Remaining sub/mul/unit sites are retained vectors only:
  * plan asymptotes, correction dv, align/apsis directions,
  * transfer-search candidates retained in grid/best. */
 assert.ok((seg.match(/\bsub\(/g)||[]).length<=3);
 assert.ok((seg.match(/\bmul\(/g)||[]).length<=3);
 assert.ok((seg.match(/\bunit\(/g)||[]).length<=4);
 assert.match(seg,/_marsCorrDvVec=mul\(unit\(best\.dvVec\),dvMag\)/);
 assert.match(guid,/prop\._alignDir=\[bestDir\[0\]/);
 assert.match(seg,/_subInto\(sol\.v1,esc\.v,plan\.vinfDepVec\)/);
});
test('departure progress and apsis direction are mutated in place',()=>{
 const r0=P.bodies.earth[0]+200000,muE=P.bodies.earth[1];
 const v=Math.sqrt(muE*(2/r0-2/(r0+3e7)));
 const s=P.start([r0,0,0],[0,v,0]);
 s.propulsion={dryKg:9500,fuelKg:20000,ispS:300,thrustN:1600,
  usedDeltaVMps:0,destinationId:'moon',guidancePhase:'departure',
  _apsisDir:[1,0,0]};
 const moon={id:'moon',p:[384400000,0,0],v:[0,1022,0],
  mu:P.bodies.moon[1],radius:P.bodies.moon[0]};
 const earth={id:'earth',p:[0,0,0],v:[0,0,0],mu:muE,
  radius:P.bodies.earth[0]};
 P.step(s,5,{p:moon.p,v:moon.v},[earth,moon],P.G0,30000);
 const dp=s.propulsion._departureProgress,ap=s.propulsion._apsisDir;
 P.step(s,5,{p:moon.p,v:moon.v},[earth,moon],P.G0,30000);
 assert.equal(s.propulsion._departureProgress,dp);
 assert.equal(s.propulsion._apsisDir,ap);
});
test('exported rotateAxis keeps its fresh-vector contract',()=>{
 const a=P.rotateAxis([1,0,0],[0,0,1],0.3);
 const b=P.rotateAxis([1,0,0],[0,0,1],0.3);
 assert.notEqual(a,b);assert.deepEqual(a,b);
});
test('physics split audit: guidance is sim-only but step-bound',()=>{
 /* deep-local-77: split done — core hooks, guidance file sim-only. */
 assert.match(phys,/_hooks\.finiteCmd\?_hooks\.finiteCmd\(s,target,points\):null/);
 const guid=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
 assert.ok(guid.length>150000,'guidance slice is the bulk');
 assert.ok(fs.readFileSync(new URL('../universe-physics.js',import.meta.url),'utf8').length<40000,'core is small');
});
