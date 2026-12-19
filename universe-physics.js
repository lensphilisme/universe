/* SI units: m, s, kg. Newtonian point-mass educational flight, not certified guidance. */
(function(root){'use strict';
const G0=9.80665,C=299792458,AU=149597870700;
const bodies={
 sun:[695700000,1.32712440018e20,0,0],mercury:[2439700,2.2032e13,0,0],venus:[6051800,3.24859e14,65,15900],earth:[6371000,3.986004418e14,1.225,8500],moon:[1737400,4.902800118e12,0,0],mars:[3389500,4.282837e13,.015,11000],jupiter:[69911000,1.26686534e17,.16,27000],saturn:[58232000,3.7931187e16,.19,59500],uranus:[25362000,5.793939e15,.42,27700],neptune:[24622000,6.836529e15,.45,19700],io:[1821600,5.959916e12,0,0],europa:[1560800,3.202739e12,0,0],ganymede:[2634100,9.887834e12,0,0],callisto:[2410300,7.179289e12,0,0],titan:[2574730,8.978138e12,5.3,40000],enceladus:[252100,7.21037e9,0,0],triton:[1353400,1.4276e12,0,0],pluto:[1188300,8.696e11,0.00001,50000],charon:[606000,1.0588e11,0,0]};
/* Scalar vector helpers: identical arithmetic to the
 * map/reduce forms, without per-call array closures.
 * norm is sqrt(x^2+y^2+z^2): every state here is <=~1e12 m,
 * so squares stay far inside double range and the result
 * matches Math.hypot to ~1 ulp at a fraction of the cost. */
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],
sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
norm=a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]),
unit=a=>mul(a,1/Math.max(1e-20,norm(a))),
dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function gravity(id,h){const b=bodies[id];return b?b[1]/Math.pow(b[0]+Math.max(0,h),2):null}
// Representative US Standard Atmosphere density samples (kg/m³, geometric m).
// Log interpolation; above 120 km a nominal thermosphere, not real-time space weather.
const earthDensity=[[0,1.225],[10000,.4135],[20000,.08891],[30000,.01841],[40000,.003996],[50000,.001027],[60000,.0003097],[70000,.00008283],[80000,.00001846],[90000,.000003416],[100000,5.604e-7],[120000,2.222e-8],[150000,2.076e-9],[200000,2.541e-10],[300000,1.916e-11],[400000,2.803e-12],[600000,1.137e-13],[1000000,3.019e-15]];
function density(id,h){const b=bodies[id];if(!b||!b[2])return 0;h=Math.max(0,h);if(id==='earth'){for(let i=1;i<earthDensity.length;i++){const [a,r]=earthDensity[i-1],[z,s]=earthDensity[i];if(h<=z)return r*Math.exp(Math.log(s/r)*(h-a)/(z-a));}return earthDensity.at(-1)[1]*Math.exp(-(h-1000000)/120000);}return b[2]*Math.exp(-h/b[3]);}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/* Altitude above which density() is guaranteed <1e-18
 * (atmosphericFlow's existing skip threshold): exponential
 * bodies solve rho0*exp(-h/H)=1e-18; Earth's table tail
 * 3.019e-15*exp(-(h-1e6)/120000) crosses at h=1.97e6 m.
 * Skipping there is exact — the rho<1e-18 branch below
 * would discard the body anyway — and it keeps deep-space
 * steps from evaluating density/wind for every planet. */
const airCutoffM={};
for(const [id,b] of Object.entries(bodies))if(b[2])
 airCutoffM[id]=id==='earth'?1.97e6:b[3]*Math.log(b[2]/1e-18);
function atmosphericFlow(p,v,points,beta=350){let best=null;
 for(const b of points){
  if(!b.id||!bodies[b.id]?.[2]||!b.v)continue;
  const rx=p[0]-b.p[0],ry=p[1]-b.p[1],rz=p[2]-b.p[2];
  const h=Math.sqrt(rx*rx+ry*ry+rz*rz)-(b.referenceRadius||b.radius);
  if(h>airCutoffM[b.id])continue;
  const rho=density(b.id,h);
  if(rho<1e-18||best&&rho<=best.rho)continue;
  const om=b.omega||[0,0,0];
  const wind=[b.v[0]+om[1]*rz-om[2]*ry,b.v[1]+om[2]*rx-om[0]*rz,
   b.v[2]+om[0]*ry-om[1]*rx];
  const relative=[v[0]-wind[0],v[1]-wind[1],v[2]-wind[2]];
  const speed=norm(relative);
  best={id:b.id,h,rho,wind,relative,up:unit([rx,ry,rz]),speed,
   q:.5*rho*speed*speed,drag:.5*rho*speed*speed/beta,
   heat:(b.id==='mars'?1.9027e-4:1.7415e-4)*Math.sqrt(rho/1.8)*speed**3 /* Sutton-Graves, NASA k_Earth=1.7415e-4, k_Mars=1.9027e-4, R_n=1.8 m everywhere */};
 }return best;}
// Operator-split gravity/thrust and quadratic drag. Drag integration is analytic
// over the frozen local density, avoiding an unstable velocity sign reversal.
// Educational Dragon-like Earth return only. Effective CdA and mass are
// illustrative, not SpaceX flight data. Deployment is latched and reefed.
/* ONE capsule vehicle parameter block (M12, deferred-orbital):
 * both entry solvers (this file and universe-dragon-return.js)
 * fly exactly these numbers; dragon-return reads this block when
 * loaded after physics and carries a test-pinned identical copy
 * for standalone use. Sourced Crew Dragon values: diameter
 * 3.7 m (reference area pi*1.85^2 = 10.75 m2), hypersonic
 * Cd ~1.3 for the blunt capsule -> CdA 14.0 m2, ballistic
 * coefficient beta = 9500/14.0 = 679 kg/m2; lift-to-drag
 * 0.24 (offset-CG capsule, Apollo-class 0.3 / Dragon ~0.24);
 * drogue CdA 62 m2 sized so terminal descent under drogues
 * reaches NASA's main-deployment speed (~53 m/s at 1.8 km:
 * beta_drogue = 153 kg/m2, v_t = sqrt(2*beta*g/rho) = 53 m/s
 * at rho 1.05); main CdA 3400 m2 (four Mk3 mains) sized for
 * NASA's ~6.7 m/s splashdown at 9,500 kg:
 * v = sqrt(2*m*g/(rho0*CdA)) = 6.69 m/s. Deployment gates are
 * NASA Crew-2: drogues ~18,000 ft (5,486 m) at ~156 m/s,
 * mains ~6,000 ft (1,829 m) at ~53 m/s; gate speed caps keep
 * structural margin above the nominal deployment speeds. */
const dragonVehicle=Object.freeze({
 massKg:9500,diameterM:3.7,referenceAreaM2:Math.PI*1.85*1.85,
 capsuleCd:1.3,capsuleCdA:14.0,liftToDrag:.24,
 drogueCdA:62,mainCdA:3400,
 drogueDeployAltM:5486,drogueMaxSpeedMps:180,drogueMaxQM2:12000,
 mainDeployAltM:1829,mainMaxSpeedMps:80,mainMaxQM2:3500,
 drogueReefS:5,mainReefS:12,maxBankRateRadS:Math.PI/12,
 betaKgM2:9500/14.0,splashSpeedMps:Math.sqrt(2*9500*9.80665/(1.225*3400))});
const dragonReturn=dragonVehicle;
/* Heat-shield variants (owner decision 2026-12-13: build the
 * lunar-rated shield, honestly). PICA-X class ablative over the
 * 3.7 m Dragon shield (area pi*1.85^2 = 10.75 m2, density
 * ~270 kg/m3). Capacity is ablative mass x effective heat of
 * ablation / area; the effective value (10 MJ/kg net absorbed,
 * after reradiation and pyrolysis-gas blockage) is a stated
 * model assumption. Damage is energy balance (M12): integrated
 * Sutton-Graves stagnation flux / capacity. Nominal LEO entry
 * integrates ~200 MJ/m2 (~66% of the LEO shield); lunar-return
 * entry at ~11 km/s integrates ~420 MJ/m2 (~140% of LEO —
 * breakup, physics decides).
 * The lunar variant carries 850 kg ablative (+530 kg dry mass
 * over the 320 kg LEO shield, ~29 cm vs ~11 cm thick), capacity
 * ~790 MJ/m2 vs ~300 MJ/m2, a 2.66x budget: the same lunar
 * entry consumes ~53%, leaving ~47% shield (stagnation flux
 * over the full area is conservative; mean flux is lower). Peak-flux rating
 * (PICA class, >10 MW/m2 demonstrated on Stardust) is not the
 * binding limit at the modelled 4.3 MW/m2; total heat load is.
 * Warn-and-allow: flying lunar return on the LEO shield still
 * breaks up. Physics decides. */
const shieldAreaM2=Math.PI*1.85*1.85,shieldDensityKgM3=270,
 effectiveHeatOfAblationJkg=1.0e7;
const heatShields=Object.freeze({
 leo:{id:'leo',label:'LEO heat shield',ablativeKg:320,extraDryKg:0},
 lunar:{id:'lunar',label:'Lunar-return heat shield',ablativeKg:850,extraDryKg:530}});
for(const sh of Object.values(heatShields)){
 sh.capacityJm2=sh.ablativeKg*effectiveHeatOfAblationJkg/shieldAreaM2;
 sh.thicknessM=sh.ablativeKg/(shieldDensityKgM3*shieldAreaM2);
 sh.capacityRatio=sh.ablativeKg/heatShields.leo.ablativeKg;
 Object.freeze(sh);}
function heatShield(id){return heatShields[id]||heatShields.leo;}
function returnAerodynamics(s,air,dt){
 const r=s.returnVehicle;if(!r||r.type!=='dragon-earth')return null;
 const mass=r.massKg||dragonReturn.massKg,baseArea=r.kitAttached?20:dragonReturn.capsuleCdA;
 if(!air||air.id!=='earth')return {beta:mass/baseArea,phase:r.phase};
 /* After breakup the tracked point mass is the largest fragment,
  * not the intact capsule: its beta is the fragment's, so the
  * wreck decelerates and falls like debris. */
 if(r.failure)return {beta:r.debris?.largestBeta||mass/baseArea,phase:r.phase};
 const down=dot(air.relative,air.up||[0,0,0])<0;
 if(r.phase==='capsule'&&r.drogueDestroyed&&!r.mainDestroyed&&down&&air.speed<=dragonReturn.mainMaxSpeedMps&&air.q<=dragonReturn.mainMaxQM2&&(r.mainRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&air.h<=dragonReturn.mainDeployAltM))){r.phase='main';r.phaseTime=0;} /* destroyed drogue: mains alone, physics decides */
 if(r.phase==='capsule'&&!r.drogueDestroyed&&down&&air.speed<=dragonReturn.drogueMaxSpeedMps&&air.q<=dragonReturn.drogueMaxQM2&&(r.drogueRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&air.h<=dragonReturn.drogueDeployAltM))){r.phase='drogue';r.phaseTime=0;} /* manual request deploys at any altitude in envelope */
 if(r.phase==='drogue'&&!r.mainDestroyed&&down&&air.speed<=dragonReturn.mainMaxSpeedMps&&air.q<=dragonReturn.mainMaxQM2&&(r.mainRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&r.phaseTime>=5&&air.h<=dragonReturn.mainDeployAltM))){r.phase='main';r.phaseTime=0;}
 r.phaseTime+=dt;
 const smooth=(x)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const area=r.phase==='main'?dragonReturn.drogueCdA+(dragonReturn.mainCdA-dragonReturn.drogueCdA)*smooth(r.phaseTime/dragonReturn.mainReefS):r.phase==='drogue'?baseArea+(dragonReturn.drogueCdA-baseArea)*smooth(r.phaseTime/dragonReturn.drogueReefS):baseArea;
 r.cdA=area;return {beta:mass/area,phase:r.phase};
}
// The bank angle rotates the lift vector around the relative wind. A
// lift-up default reduces peak load; signed bank commands allow crossrange.
// These are point-mass approximations, not a six-DOF attitude solution.
function liftDirection(air,bank){
 const along=unit(air.relative),radial=sub(air.up,mul(along,dot(air.up,along)));
 if(norm(radial)<1e-8)return [0,0,0];
 const up=unit(radial);return add(mul(up,Math.cos(bank)),mul(cross(along,up),Math.sin(bank)));
}
/* deep-local-42 trunk separation: real Crew Dragon jettisons the
 * trunk before entry; the model flew entry at full 12,519 kg
 * (beta 894 vs nominal 679), penetrating deeper and integrating
 * ~268 MJ/m2 against a ~298 MJ/m2 LEO shield — 31% margin, so a
 * graze/bank excursion broke up mid-air (owner deep-local-39).
 * Entry mass is capsule 9,500 kg + propellant still aboard. */
function jettisonTrunk(s){const r=s.returnVehicle;if(!r||r.kitAttached||r.trunkJettisoned)return false;r.trunkJettisoned=true;r.massKg=dragonReturn.massKg+Math.max(0,s.propulsion?.fuelKg||0);return true;}
function beginEarthReturn(s,condition=1,shieldId='leo'){const sh=heatShield(shieldId);s.returnVehicle={type:'dragon-earth',phase:'capsule',phaseTime:0,cdA:dragonReturn.capsuleCdA,bankRad:0,bankCommandRad:0,peakG:0,heatLoadJm2:0,peakHeatWm2:0,condition:Math.max(.05,Math.min(1,Number.isFinite(condition)?condition:1)),shieldRemaining:Math.max(.05,Math.min(1,Number.isFinite(condition)?condition:1)),shield:sh.id,ablativeKg:sh.ablativeKg,shieldCapacityJm2:sh.capacityJm2,shieldCapacityRatio:sh.capacityRatio,temperatureK:290,peakTemperatureK:290,damage:0,stain:0,glow:0,failure:null,failedAt:null};return s;}

// Separate user-configurable Earth recovery state. The original capsule
// thermal budget remains untouched until the module is actually released.
function beginDragonXReturn(s,fuelKg=0,condition=1){
 beginEarthReturn(s,condition);const r=s.returnVehicle;
 r.kitAttached=true;r.kitFuelKg=Math.max(0,Number.isFinite(fuelKg)?fuelKg:0);
 r.kitDryKg=dragonKitDryKg;r.massKg=dragonReturn.massKg+r.kitDryKg+r.kitFuelKg;
 r.capsuleCondition=r.condition;r.autoChutes=true;r.chutesArmed=true;
 r.kitThermal=dragonXThermalState(condition);return s;
}
function commandDragonReturn(s,action){
 const r=s.returnVehicle;if(!r||r.failure)return false;
 if(action==='chutes-auto'){r.autoChutes=true;r.chutesArmed=true;return true;}
 if(action==='chutes-manual'){r.autoChutes=false;return true;} /* deep-local-42 owner pressed every panel button: Manual cleared the queued Deploy, so no canopy ever fired and the capsule impacted. Manual only disables AUTO; an explicit Deploy already queued stays queued. */
 if(action==='chutes-arm'){r.chutesArmed=true;return true;}
 if(action==='chutes-disarm'){if(r.phase!=='capsule')return false;r.chutesArmed=false;return true;}
 if(action==='drogue'||action==='main'){
  /* Owner principle: user commands anytime, physics decides.
     Deploy outside the envelope is accepted and fails physically
     (canopy destroyed by dynamic pressure), never locked out. */
  const air=s.air;
  /* deep-local-41 owner: pressed Deploy in orbit, nothing happened —
   * s.air is null in vacuum so the command silently returned false.
   * Queue the request: returnAerodynamics deploys it the moment speed
   * and q enter the envelope. Physics still decides the outcome. */
  if(!air||air.id!=='earth'){r.autoChutes=false;r.drogueRequested=true;r.mainRequested=true;r.chuteFailure=null;return true;} /* deep-local-42: Deploy drogues OR mains queues the whole sequence. Main-only never deployed (mains branch needs drogue first/destroyed) and drogue-only never got mains (auto off) — both impacted at 64-123 m/s in repro. */
  if(dot(air.relative,air.up)>=0)return false;
  r.autoChutes=false;
  const over=action==='drogue'
   ?(air.speed>dragonReturn.drogueMaxSpeedMps||air.q>dragonReturn.drogueMaxQM2)
   :(air.speed>dragonReturn.mainMaxSpeedMps||air.q>dragonReturn.mainMaxQM2);
  if(r[action+'Destroyed']){r.chuteFailure=action+' canopy already destroyed — it cannot redeploy';return true;}
  if(over){r.drogueRequested=true;r.mainRequested=true;r.chuteFailure='Deploy queued — fires when speed/pressure enter the envelope';return true;} /* deep-local-45 early Deploy queues like vacuum path, matching UI promise; canopy destroyed only on actual out-of-envelope deployment */
  r.drogueRequested=true;r.mainRequested=true;return true; /* deep-local-42 full sequence in envelope too */
 }
 if(action==='jettison-kit'){
  if(!r.kitAttached||r.phase!=='capsule'||(s.air?.q||0)>100||(s.air?.heat||0)>1000)return false;
  // Simulator separation impulse: 0.5 m/s relative, opposite the local
  // radial direction (or velocity fallback outside a body frame).
  const debrisMass=r.kitDryKg+r.kitFuelKg,capsuleMass=dragonReturn.massKg,total=debrisMass+capsuleMass;
  const axis=norm(s.air?.up||[])>.5?unit(s.air.up):norm(s.v)>1e-8?unit(s.v):[1,0,0];
  const relative=mul(axis,-.5),initialV=s.v.slice();
  r.separatedKit={massKg:debrisMass,thermal:{...r.kitThermal},positionM:s.p.slice(),velocityMps:add(initialV,mul(relative,capsuleMass/total)),elapsed:s.elapsed,ageS:0,phase:'free-flight'};
  s.v=sub(initialV,mul(relative,debrisMass/total));
  r.kitAttached=false;r.massKg=dragonReturn.massKg;r.kitFuelKg=0;
  // The exposed capsule starts with its own undamaged condition, not the
  // discarded module's heat load. No position or velocity reset.
  const pristine=dragonXThermalState(r.capsuleCondition);for(const k of ['condition','shieldRemaining','temperatureK','peakTemperatureK','damage','stain','glow','heatLoadJm2','peakHeatWm2','failure','failedAt'])r[k]=pristine[k];
  r.cdA=dragonReturn.capsuleCdA;return true;
 }
 return false;
}
const ABLATION_THRESHOLD_WM2=9e4,STRUCTURAL_LIMIT_G=28;
function returnThermal(r,heat,speed,g,dt,elapsed){
 const clamp=x=>Math.max(0,Math.min(1,x)),temp=r.temperatureK;
 // One-node radiation/conduction and persistent scorch proxy as in launch return.
 const absorbed=heat*.72,radiated=.82*5.670374419e-8*(temp**4-290**4),conducted=14*(temp-290);
 r.temperatureK=Math.max(180,Math.min(3500,temp+(absorbed-radiated-conducted)*dt/26000));
 r.peakTemperatureK=Math.max(r.peakTemperatureK,r.temperatureK);
 r.stain=clamp(r.stain+(1-r.stain)*(1-Math.exp(-(heat/1.35e8)*dt*(.3+.7*clamp((r.temperatureK-350)/650)))));
 /* Ablative consumption: recession rate is set by heat flux and
  * material; survival time scales with ablative mass carried.
  * Damage is the consumed fraction of the fitted shield, so the
  * increment divides by its capacity ratio (LEO = 1, unchanged). */
 /* Energy-balance ablation (M12): damage is the consumed
  * fraction of the fitted shield, i.e. integrated stagnation
  * heat flux over capacity (ablative kg x effective heat of
  * ablation / shield area). Stagnation flux applied over the
  * whole shield area is conservative (mean flux is lower).
  * The old proxy added temperature/g terms that double-counted
  * the same energy. Peak-flux rating is separate: PICA-class
  * material demonstrated >10 MW/m2 (Stardust); above the
  * 12 MW/m2 model rating the excess flux consumes shield at
  * 4x rate (recession cannot keep up, bondline heating). */
 const capacity=r.shieldCapacityJm2||heatShields.leo.capacityJm2;
 /* Ablation threshold: below ~90 kW/m2 the surface reradiates
  * the incident flux at ~1,150 K (0.82*sigma*T^4), under the
  * pyrolysis temperature of PICA-class ablators, so a long
  * decaying-orbit graze at 100-130 km (10-40 kW/m2 for many
  * minutes) heats and glows but does not consume shield.
  * Without this the energy balance burned the whole LEO shield
  * by 70 km on a shallow decay that a real capsule survives
  * thermally (owner decaying-orbit report 2026-12-16). */
 const ablative=Math.max(0,heat-ABLATION_THRESHOLD_WM2);
 r.damage+=dt*(ablative+3*Math.max(0,heat-1.2e7))/capacity;
 r.shieldRemaining=clamp(r.condition-r.damage);
 const target=clamp((Math.log10(Math.max(1,heat))-4)/1.9)*clamp((speed-800)/4500);
 r.glow+=(target-r.glow)*(1-Math.exp(-dt/1.8));
 if(r.shieldRemaining<=0&&!r.failure){r.failure='thermal-breakup';r.failedAt=elapsed;r.phase='breakup';}
 /* Structural limit: capsule primary structure is qualified to
  * roughly 20-30 g entry load (ballistic Soyuz peaks ~10 g;
  * Apollo skip entries ~7 g). Above 28 g felt load the vehicle
  * breaks up regardless of shield state — a steep dive must not
  * ride through 50 g intact. */
 if(g>STRUCTURAL_LIMIT_G&&!r.failure){r.failure='structural-breakup';r.failedAt=elapsed;r.phase='breakup';}
}
function commandReturnBank(s,degrees){const r=s.returnVehicle;if(r?.phase!=='capsule')return false;if(degrees===null){r.bankManual=false;return true;} /* batch90 Lift-up returns bank to guidance */ if(!Number.isFinite(degrees))return false;r.bankManual=true;r.bankCommandRad=Math.max(-120,Math.min(120,degrees))*Math.PI/180 /* guidance commands to 120 deg lift-down recovery */;return true;}
// Independent discarded-kit trajectory. No thrust or artificial following.
// CdA is an illustrative proxy; impact uses spherical reference surfaces.
function advanceSeparatedKit(s,dt,points){
 const k=s.returnVehicle?.separatedKit;if(!k||k.phase!=='free-flight'||!(dt>0))return;
 let remaining=dt,offset=0;
 while(remaining>1e-9){
  const h=Math.min(remaining,1),at=t=>points.map(b=>({...b,p:b.v?add(b.p,mul(b.v,t)):b.p}));
  const p0=at(offset),p1=at(offset+h),beta=k.massKg/12;
  let v=add(k.velocityMps,mul(field(k.positionM,p0),h/2));
  const drag=(p,v,pts)=>{const air=atmosphericFlow(p,v,pts,beta);return air?add(air.wind,mul(air.relative,1/(1+air.rho*air.speed*h/(4*beta)))):v;};
  v=drag(k.positionM,v,p0);k.positionM=add(k.positionM,mul(v,h));v=drag(k.positionM,v,p1);
  k.velocityMps=add(v,mul(field(k.positionM,p1),h/2));k.ageS+=h;
  const hit=p1.find(b=>b.radius>0&&norm(sub(k.positionM,b.p))<=b.radius);
  if(hit){k.phase='impact';k.impactBody=hit.id||null;k.impactSpeedMps=norm(sub(k.velocityMps,hit.v||[0,0,0]));break;}
  offset+=h;remaining-=h;
 }
}
/* Breakup debris (owner standing rule 2026-12-16): fragments
 * inherit the vehicle velocity (plus a small momentum-conserving
 * dispersion), then keep integrating gravity, quadratic drag and
 * Sutton-Graves heating with their own ballistic coefficient and
 * nose radius until each one burns up or impacts — never frozen
 * at breakup, never riding the intact-capsule beta to the ground
 * at capsule terminal velocity. Fragment masses are a fixed
 * deterministic partition of the vehicle mass; hollow-structure
 * density 250 kg/m3 gives beta 130-420 kg/m2 (panels and tanks
 * decelerate and demise high, dense pieces reach the surface),
 * the same demise ordering as reentry breakup analyses. Heat
 * capacity scales weakly with fragment mass: small pieces burn,
 * the largest survives to impact. */
const DEBRIS_FRACTIONS=[.34,.18,.12,.09,.07,.05,.04,.03,.03,.02,.02,.01];
function breakupDebris(p,v,massKg,elapsed=0){
 const total=Math.max(1,massKg||dragonReturn.massKg);
 const frags=DEBRIS_FRACTIONS.map((frac,i)=>{
  const mass=total*frac,radius=Math.cbrt(3*mass/(4*Math.PI*250));
  const cdA=1.15*Math.PI*radius*radius;
  const hash=x=>{const s=Math.sin((i+1)*127.1+x*311.7)*43758.5453;return s-Math.floor(s);};
  const dir=unit([hash(1)-.5,hash(2)-.5,hash(3)-.5]);
  return {massKg:mass,radiusM:radius,cdA,beta:mass/cdA,
   positionM:p.slice(),velocityMps:add(v,mul(dir,3+12*hash(4))),
   phase:'falling',heatLoadJm2:0,peakHeatWm2:0,glow:0,
   heatCapacityJm2:5e7*Math.pow(mass/100,.25),
   impactSpeedMps:null,ageS:0};});
 // Momentum-conserving dispersion: remove the mass-weighted mean.
 const mean=[0,0,0];for(const f of frags)for(let k=0;k<3;k++)mean[k]+=f.massKg*(f.velocityMps[k]-v[k])/total;
 for(const f of frags)f.velocityMps=sub(f.velocityMps,mean);
 return {spawnedAt:elapsed,fragments:frags,
  largestBeta:frags[0].beta,
  get resolved(){return frags.every(f=>f.phase!=='falling');},
  summary(){const c={falling:0,burned:0,impacted:0};
   for(const f of frags)c[f.phase==='falling'?'falling':f.phase==='burned'?'burned':'impacted']++;
   return {...c,total:frags.length};}};
}
function advanceDebris(debris,dt,points){
 if(!debris||!(dt>0))return;
 let remaining=dt,offset=0;
 while(remaining>1e-9){
  const h=Math.min(remaining,1),pts=advancePoints(points,offset),ptsEnd=advancePoints(points,offset+h); /* deep-local-40: second half-step vs end bodies (Galilean) */
  for(const f of debris.fragments){
   if(f.phase!=='falling')continue;
   f.ageS+=h;
   let v=add(f.velocityMps,mul(field(f.positionM,pts),h/2));
   const drag=(p,vv,pp)=>{const air=atmosphericFlow(p,vv,pp||pts,f.beta);
    if(!air)return{ v:vv,heat:0,speed:0};
    // Sutton-Graves nose-radius scaling from the capsule value.
    const heat=air.heat*Math.sqrt(1.8/Math.max(.05,f.radiusM));
    return {v:add(air.wind,mul(air.relative,1/(1+air.rho*air.speed*h/(4*f.beta)))),heat,speed:air.speed};};
   const d1=drag(f.positionM,v);v=d1.v;
   f.positionM=add(f.positionM,mul(v,h));
   const d2=drag(f.positionM,v,ptsEnd);v=d2.v;
   f.velocityMps=add(v,mul(field(f.positionM,ptsEnd),h/2));
   const heat=(d1.heat+d2.heat)/2;
   f.heatLoadJm2+=heat*h;f.peakHeatWm2=Math.max(f.peakHeatWm2,heat);
   const target=Math.max(0,Math.min(1,(Math.log10(Math.max(1,heat))-4)/1.9))*Math.max(0,Math.min(1,(d2.speed-800)/4500));
   f.glow+=(target-f.glow)*(1-Math.exp(-h/1.8));
   if(f.heatLoadJm2>=f.heatCapacityJm2){f.phase='burned';continue;}
   const hit=ptsEnd.find(b=>b.radius>0&&norm(sub(f.positionM,b.p))<=(b.referenceRadius||b.radius));
   if(hit){f.phase='impact';
    const surf=add(hit.v||[0,0,0],hit.omega?cross(hit.omega,sub(f.positionM,hit.p)):[0,0,0]);
    f.impactSpeedMps=norm(sub(f.velocityMps,surf));f.impactBody=hit.id||null;}
  }
  offset+=h;remaining-=h;
 }
}
function controlled(s,dt,points,thrust=[0,0,0],beta=350){
 advanceSeparatedKit(s,dt,points);
 if(s.returnVehicle?.debris)advanceDebris(s.returnVehicle.debris,dt,points);
 if(s.lander?.debris)advanceDebris(s.lander.debris,dt,points);
 /* Uncommanded entry (owner decaying-orbit report 2026-12-16):
  * a propulsion spacecraft that decays or dives into the
  * atmosphere without a commanded return still flies entry
  * physics — capsule drag, heating, glow, shield ablation and
  * breakup. Previously returnVehicle existed only after an
  * explicit deorbit/return command, so a decaying parking orbit
  * showed no burn at all and impacted intact at ~1,600 km/h.
  * Arm on descending atmospheric entry at orbital speed; the
  * fitted shield comes from the propulsion declaration. */
 if(!s.returnVehicle&&s.propulsion&&!s.lander){
  const flow0=atmosphericFlow(s.p,s.v,points);
  if(flow0&&flow0.id==='earth'&&flow0.h<130000&&flow0.speed>2500&&dot(flow0.relative,flow0.up)<0){
   beginEarthReturn(s,1,s.propulsion.heatShield||'leo');
   s.returnVehicle.massKg=(s.propulsion.dryKg||dragonReturn.massKg)+(s.propulsion.fuelKg||0);jettisonTrunk(s);
   s.returnVehicle.autoArmedEntry=true;
  }
 }
 {const _f0=atmosphericFlow(s.p,s.v,points);if(_f0&&_f0.id==='earth'&&_f0.h<130000&&dot(_f0.relative,_f0.up)<0)jettisonTrunk(s);} /* deep-local-42 any entry-interface crossing */
 const aero=returnAerodynamics(s,atmosphericFlow(s.p,s.v,points,beta),dt);if(aero)beta=aero.beta;
 const old=s.p,advanced=points.map(b=>({...b,p:b.v?add(b.p,mul(b.v,dt)):b.p}));let aeroImpulse=[0,0,0];const rv=s.returnVehicle;
 if(s.propulsion?.attitudeJet)delete s.propulsion.attitudeJet;
 if(rv?.phase==='capsule'){
  if(s.propulsion?.spacecraft==='crew-dragon'&&globalThis.UniverseDraco){
   globalThis.UniverseDraco.steer(s.propulsion,rv,dt,dragonReturn.maxBankRateRadS);
  }else{
   const delta=rv.bankCommandRad-rv.bankRad,cap=dt*dragonReturn.maxBankRateRadS;
   rv.bankRad+=Math.max(-cap,Math.min(cap,delta));
  }
 }
 function damp(v,p,pts){const air=atmosphericFlow(p,v,pts,beta);if(!air)return v;const scale=1/(1+air.rho*air.speed*dt/(4*beta));let relative=mul(air.relative,scale);
 // Integrate lift as a rotation of the drag-retarded air-relative velocity:
 // lift itself does no work. Fade the illustrative hypersonic L/D to zero
 // below 500 m/s; parachutes never generate this capsule lift.
 if(rv?.phase==='capsule'&&air.id==='earth'&&air.speed>500){const dir=liftDirection(air,rv.bankRad),fade=Math.min(1,(air.speed-500)/1000),angle=dragonReturn.liftToDrag*fade*Math.log(1/scale);if(norm(dir)>.5)relative=add(mul(relative,Math.cos(angle)),mul(dir,norm(relative)*Math.sin(angle)));}
 const out=add(air.wind,relative);aeroImpulse=add(aeroImpulse,sub(out,v));return out;}
 let v=add(s.v,mul(add(field(s.p,points),thrust),dt/2));v=damp(v,s.p,points);s.p=add(s.p,mul(v,dt));v=damp(v,s.p,advanced);s.v=add(v,mul(add(field(s.p,advanced),thrust),dt/2));
 s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));s.distance+=norm(sub(s.p,old));s.load=norm(add(thrust,mul(aeroImpulse,1/Math.max(dt,1e-12))))/G0;s.air=atmosphericFlow(s.p,s.v,advanced,beta);if(s.air){s.air.beta=beta;s.air.phase=rv?.phase||'generic';}if(rv){rv.peakG=Math.max(rv.peakG,s.load);const heat=s.air?.id==='earth'?s.air.heat:0;const doseHeat=(s.air&&s.air.h<130000)||heat>10000?heat:0; /* Sutton-Graves invalid at orbital trickle; no shield damage in orbit */rv.heatLoadJm2+=doseHeat*dt;rv.peakHeatWm2=Math.max(rv.peakHeatWm2,heat);returnThermal(rv,doseHeat,s.air?.speed||0,s.load,dt,s.elapsed);if(rv.kitAttached){for(const k of ['condition','shieldRemaining','temperatureK','peakTemperatureK','damage','stain','glow','heatLoadJm2','peakHeatWm2','peakG','failure','failedAt'])rv.kitThermal[k]=rv[k];}
  /* Breakup spawns physical debris inheriting the live state;
   * surface contact above survivable speed destroys the capsule
   * (splashdown ~6.7 m/s, low-speed contact gate 12-15 m/s in
   * the app) instead of leaving an intact vehicle at impact. */
  if(rv.failure&&rv.failure!=='impact-destruction'&&!rv.debris)rv.debris=breakupDebris(s.p,s.v,rv.massKg||dragonReturn.massKg,s.elapsed);
  if(!rv.failure&&s.air?.id==='earth'&&s.air.h<=0&&s.air.speed>15){rv.failure='impact-destruction';rv.failedAt=s.elapsed;rv.phase='impact';rv.destroyed=true;rv.impactSpeedMps=s.air.speed;}
 }updateDragonXThermal(s,dt);
 if(s.lander?.tps?.failure&&!s.lander.debris)s.lander.debris=breakupDebris(s.p,s.v,s.lander.massKg,s.elapsed);
 s.arrived=false;return s;
}

// Fictional generic powered lander; not Dragon. Parameters are simulator
// assumptions, not a validated vehicle design. Terminal site guidance is local only.
const landerProfiles=Object.freeze({moon:Object.freeze({wetKg:20000,dryKg:6000,ispS:350,thrustN:220000,cdA:12}),mars:Object.freeze({wetKg:30000,dryKg:6500,ispS:380,thrustN:420000,cdA:20})});
// Simulator mass allocation, not measured spacecraft specifications.
// The original capsule return mass is kept; the kit is additive.
const dragonKitMass=Object.freeze({capsuleKg:9500,legsKg:420,enginesKg:620,structureKg:690,tpsKg:470});
const dragonKitDryKg=dragonKitMass.legsKg+dragonKitMass.enginesKg+dragonKitMass.structureKg+dragonKitMass.tpsKg;
function landingProfile(id,vehicle='generic'){
 const p=landerProfiles[id];if(!p)return null;
 if(vehicle!=='dragon-x')return p;
 const dryKg=dragonKitMass.capsuleKg+dragonKitDryKg;
 return {...p,dryKg,wetKg:dryKg+(p.wetKg-p.dryKg),massBreakdown:dragonKitMass};
}
function beginPoweredLanding(s,id,vehicle='generic'){
 const p=landingProfile(id,vehicle);if(!p)return false;
 s.lander={id,vehicle,phase:'deorbit',burnRemaining:null,massKg:p.wetKg,fuelKg:p.wetKg-p.dryKg,dryKg:p.dryKg,thrustN:0,deltaV:0};
 if(vehicle==='dragon-x')Object.assign(s.lander,{legFraction:0,tps:dragonXThermalState(),kitAttached:true,massBreakdown:dragonKitMass,autoLegs:true,autoPorts:true,engineArmed:true});
 return true;
}
function commandDragonX(s,action){
 const l=s.lander;
 if(l?.vehicle!=='dragon-x'||l.tps?.failure||l.kitAttached===false)return false;
 if(action==='legs-auto'){l.autoLegs=true;return true;}
 if(action==='ports-auto'){l.autoPorts=true;return true;}
 if(action==='engines-arm'||action==='engines-disarm'){l.engineArmed=action==='engines-arm';return true;}
 if(action==='legs-deploy'||action==='legs-retract'){
  if(action==='legs-deploy'&&l.tps?.entryLock)return false;
  l.autoLegs=false;l.legsCommanded=action==='legs-deploy';return true;
 }
 if(action==='ports-open'||action==='ports-close'){
  if(action==='ports-open'&&l.tps?.entryLock)return false;
  l.autoPorts=false;l.portsCommanded=action==='ports-open';return true;
 }
 return false;
}
function previewDragonXLanding(id,r,v,omega,limit=G0){
 const b=bodies[id];if(!b||!landingProfile(id,'dragon-x'))return null;
 const point={id,p:[0,0,0],v:[0,0,0],omega,mu:b[1],radius:b[0]},st=start(r,v);beginPoweredLanding(st,id,'dragon-x');
 let n=0;while(norm(st.p)>b[0]&&n++<180000&&!st.lander.tps.failure&&st.lander.fuelKg>0){
  const f=landingFrame(st,point),air=atmosphericFlow(st.p,st.v,[point]);
  poweredLandingStep(st,f.height<1000||air?.rho>1e-8?.05:.25,[point],limit);
 }
 const f=landingFrame(st,point),lowSpeed=f.height<=0&&norm(f.relative)<2&&st.lander.legFraction>=.999&&!st.lander.tps.failure,ok=lowSpeed&&st.lander.fuelKg>1000;
 return {ok,lowSpeed,reserveRequiredKg:1000,fuelKg:st.lander.fuelKg,contactSpeedMps:norm(f.relative),heightM:f.height,phase:st.lander.phase,model:'two-body fuel feasibility preview, terrain unverified'};
}
function landingFrame(s,body){const r=sub(s.p,body.p),up=unit(r),surfaceV=add(body.v||[0,0,0],cross(body.omega||[0,0,0],r)),relative=sub(s.v,surfaceV),vertical=dot(relative,up),horizontal=sub(relative,mul(up,vertical));return {up,relative,vertical,horizontal,horizontalSpeed:norm(horizontal),height:norm(r)-(body.surfaceRadius||body.referenceRadius||body.radius),radius:norm(r),surfaceV};}
// Target is expressed in the same inertial basis as the body. The
// caller updates it from geographic coordinates and rotation every step.
function landingTarget(f,dir){
 const u=unit(dir),c=Math.max(-1,Math.min(1,dot(f.up,u))),angle=Math.acos(c);
 return {distanceM:angle*f.radius,direction:unit(sub(u,mul(f.up,c)))};
}

/* Finite plane correction, not an instantaneous change of velocity.
   A bounded feedback law follows a requested inertial plane while
   maintaining approximately the original circular orbit radius. */
function planeChangeCommand(s,body,l,limit){
 const r=sub(s.p,body.p),v=sub(s.v,body.v||[0,0,0]),R=norm(r),up=unit(r),n=unit(l.planeNormal),normal=unit(cross(r,v));
 const err=Math.acos(Math.max(-1,Math.min(1,dot(normal,n)))),off=dot(r,n),vc=Math.sqrt(body.mu/R);
 if(err<.0005&&Math.abs(off)<500)return {done:true,cmd:[0,0,0],err,off};
 const tangent=unit(cross(n,up)),side=unit(sub(n,mul(up,dot(n,up)))),want=add(mul(tangent,vc),mul(side,Math.max(-100,Math.min(100,-off/30))));
 const radial=Math.max(-50,Math.min(50,(l.planeRadiusM-R)/20)),desired=add(want,mul(up,radial)),dv=sub(desired,v),mag=norm(dv);
 return {done:false,cmd:mul(dv,Math.min(limit,mag/2)/Math.max(1e-20,mag)),err,off};
}
function beginPlaneChange(s,body,normal,postWaitS=0){
 const l=s.lander;if(!l||!normal?.every(Number.isFinite)||norm(normal)<.5||!Number.isFinite(postWaitS)||postWaitS<0)return false;
 const r=sub(s.p,body.p),v=sub(s.v,body.v||[0,0,0]),n=unit(normal),current=unit(cross(r,v)),angle=Math.acos(Math.max(-1,Math.min(1,dot(current,n)))),p=landingProfile(l.id,l.vehicle);
 if(angle>Math.PI/6||Math.abs(dot(unit(r),n))>.001||norm(current)<.5||!p)return false;
 const dv=2*norm(v)*Math.sin(angle/2),minimumFuel=l.massKg*(1-Math.exp(-dv/(p.ispS*G0)));
 if(l.fuelKg-minimumFuel<1000)return false;
 Object.assign(l,{phase:'plane-change',planeNormal:n,planeRadiusM:norm(r),postPlaneWaitS:postWaitS,planeStartedAt:s.elapsed,planeAngleDeg:angle*180/Math.PI,idealPlaneDeltaVMps:dv,planeStartFuelKg:l.fuelKg});return true;
}
// Fictional simulation interlocks, not real qualification limits.
// Reuse the original Dragon one-node thermal proxy, with independent damage.
function dragonXThermalState(condition=1){
 const c=Math.max(.05,Math.min(1,Number.isFinite(condition)?condition:1));
 return {condition:c,shieldRemaining:c,temperatureK:290,peakTemperatureK:290,damage:0,stain:0,glow:0,heatLoadJm2:0,peakHeatWm2:0,peakG:0,failure:null,failedAt:null,phase:'protected',portFraction:0,entryLock:false,engineInhibited:true};
}
function dragonXInterlock(l,air,dt,request){
 const t=l.tps||(l.tps=dragonXThermalState()),heat=(air?.heat||0),q=air?.q||0;
 if(heat>35000||q>8000)t.entryLock=true;else if(heat<25000&&q<6000)t.entryLock=false;
 const open=(l.autoPorts===false?!!l.portsCommanded:request)&&!t.entryLock&&!t.failure;
 t.portFraction=Math.max(0,Math.min(1,t.portFraction+(open?dt/2:-dt/2)));
 t.engineInhibited=!open||l.engineArmed===false||t.portFraction<1-1e-8;
 t.phase=t.failure?'breakup':t.entryLock?'entry protected':open?(t.engineInhibited?'opening engine ports':'engine ports open'):(t.portFraction>0?'closing engine ports':'protected');
 if(t.entryLock){l.legsCommanded=false;l.legFraction=Math.max(0,(l.legFraction||0)-dt/8);}
 return t;
}
function updateDragonXThermal(s,dt){
 const l=s.lander;if(l?.vehicle!=='dragon-x'||!l.tps)return;
 const t=l.tps,air=s.air,heat=(air?.heat||0);
 t.heatLoadJm2+=heat*dt;t.peakHeatWm2=Math.max(t.peakHeatWm2,heat);t.peakG=Math.max(t.peakG,s.load);
 returnThermal(t,heat*(1+2*t.portFraction*(t.entryLock?1:0)),air?.speed||0,s.load,dt,s.elapsed);
}
// Couple the radial descent to horizontal braking time-to-go. Holding
// 20 km until horizontal velocity is zero wastes fuel against gravity.
// Keep an explicit terminal margin for legs, thrust interlocks and flare.
// The existing acceleration, fuel, thermal and contact constraints remain.
function dragonXBrakingVertical(height,horizontalSpeed,maxAccel,netBraking){
 const timeToGo=.65*horizontalSpeed/Math.max(1,maxAccel)+16;
 return -Math.min(400,.65*Math.sqrt(2*Math.max(.2,netBraking)*Math.max(0,height)),Math.max(0,height)/timeToGo);
}
function poweredLandingStep(s,dt,points,limit=G0){
 const l=s.lander,p=landingProfile(l?.id,l?.vehicle),body=points.find(b=>b.id===l?.id);if(!p||!body||!(dt>0))return false;
 const f=landingFrame(s,body),h=Math.max(0,f.height);
 if(l.vehicle==='dragon-x'){if(l.phase==='deorbit'&&l.burnRemaining===null&&f.height<=(l.id==='mars'?80000:40000)&&f.vertical<=0){l.phase='braking';l.burnRemaining=0;}const air=atmosphericFlow(s.p,s.v,points,l.massKg/p.cdA),request=!['await-window','coast','fuel exhausted'].includes(l.phase)&&limit>0&&l.fuelKg>0;
  const t=dragonXInterlock(l,air,dt,request);
  if(l.autoLegs!==false&&!t.entryLock&&!t.failure&&h<=1500&&f.vertical<0&&['braking','descent','terminal'].includes(l.phase))l.legsCommanded=true;
  if(!t.entryLock&&!t.failure){const fraction=Math.max(0,Math.min(1,(l.legFraction||0)+(l.legsCommanded?1:-1)*dt/8));l.legFraction=fraction<1e-10?0:fraction>1-1e-10?1:fraction;}
  if(t.failure||request&&t.engineInhibited){l.thrustN=0;l.thrustVector=[0,0,0];controlled(s,dt,points,[0,0,0],l.massKg/p.cdA);return true;}
 }
 const g=body.mu/(f.radius*f.radius),effectiveMax=Math.max(0,Math.min(limit,p.thrustN/l.massKg,l.fuelKg*p.ispS*G0/(dt*l.massKg)));let cmd=[0,0,0];
 if(l.phase==='plane-change'){
  const result=planeChangeCommand(s,body,l,effectiveMax);l.planeErrorRad=result.err;l.planeOffsetM=result.off;
  if(result.done){l.planeFinishedAt=s.elapsed;l.planeFuelKg=l.planeStartFuelKg-l.fuelKg;l.departureWaitS=s.elapsed+(l.postPlaneWaitS||0);l.phase=l.postPlaneWaitS>0?'await-window':'deorbit';}
  else if(s.elapsed-l.planeStartedAt>1200||l.fuelKg<1000||f.height<40000){l.windowAborted='plane change limit reached; emergency descent';l.phase='braking';}
  else cmd=result.cmd;
 }
 if(l.phase==='plane-change'){}else if(l.phase==='await-window'){
  if(f.height<40000){l.phase='braking';l.windowAborted='parking altitude fell below 40 km; emergency descent';}else if(s.elapsed+1e-8>=l.departureWaitS)l.phase='deorbit';else{l.thrustN=0;l.thrustVector=[0,0,0];controlled(s,dt,points,cmd,l.massKg/p.cdA);return true;}
 }
 if(l.phase==='plane-change'){}else if(l.phase==='deorbit'){
  // Coast to a low approach before braking. The Moon needs a vacuum
  // approach clearance, while Mars also benefits from atmospheric drag.
  if(l.burnRemaining===null&&f.height<=(l.vehicle==='dragon-x'&&l.id==='mars'?80000:40000)&&f.vertical<=0){l.phase='braking';l.burnRemaining=0;return poweredLandingStep(s,dt,points,limit);}
  if(l.burnRemaining===null)l.burnRemaining=retrogradeDeltaV(body.mu,f.radius,(body.surfaceRadius||body.referenceRadius||body.radius)+(l.id==='moon'?10000:20000))||0;
  const burn=Math.min(effectiveMax,l.burnRemaining/dt);
  cmd=mul(unit(sub(s.v,body.v||[0,0,0])),-burn);l.burnRemaining=Math.max(0,l.burnRemaining-burn*dt);
  if(l.burnRemaining<=1e-7)l.phase='coast';
 }else if(l.phase==='coast'){
  if(f.height<(l.vehicle==='dragon-x'&&l.id==='mars'?80000:40000)&&f.vertical<0)l.phase='braking';
 }else if(effectiveMax>0){
  const inertial=sub(s.v,body.v||[0,0,0]),tan=sub(inertial,mul(f.up,dot(inertial,f.up))),support=g-dot(tan,tan)/f.radius,braking=Math.max(.2,effectiveMax-g);
  if(l.phase==='braking'&&f.horizontalSpeed<80)l.phase='descent';if(l.phase==='descent'&&h<150)l.phase='terminal';
  const target=body.targetDirection?landingTarget(f,body.targetDirection):null;
  l.targetErrorM=target?.distanceM??null;
  const local=target&&target.distanceM<20000&&l.phase!=='braking';
  l.targetStatus=target?(local?'terminal guidance':'outside terminal guidance range'):'untargeted';
  // Preserve altitude until a reachable local target has been approached.
  const hold=local&&h<Math.max(30,Math.min(3000,target.distanceM*.3))&&target.distanceM>12;
  const desired=hold?Math.max(0,Math.min(40,(Math.max(30,Math.min(3000,target.distanceM*.3))-h)*.1)):l.phase==='braking'?(l.vehicle==='dragon-x'?dragonXBrakingVertical(h,f.horizontalSpeed,effectiveMax,braking):-Math.min(100,Math.max(0,(h-20000)/100))):-Math.max(.6,Math.min(500,Math.sqrt(2*braking*h)*.8,Math.max(.6,h*.4)));
  const radial=Math.max(-effectiveMax,Math.min(effectiveMax,support+(desired-f.vertical)/Math.max(.7,dt*4)));
  const horizontalCap=Math.sqrt(Math.max(0,effectiveMax**2-radial**2));
  const wanted=local?mul(target.direction,Math.min(80,target.distanceM*.15,Math.sqrt(Math.max(0,target.distanceM)*Math.max(.1,horizontalCap)))):[0,0,0];
  const error=sub(wanted,f.horizontal),lateral=mul(unit(error),Math.min(horizontalCap,norm(error)/Math.max(2,dt*4)));
  cmd=add(mul(f.up,radial),lateral);
 }
 const acc=norm(cmd),fuel=Math.min(l.fuelKg,acc*l.massKg*dt/(p.ispS*G0));l.thrustVector=cmd.slice();l.thrustN=acc*l.massKg;l.fuelKg-=fuel;l.massKg=p.dryKg+l.fuelKg;l.deltaV+=acc*dt;if(l.fuelKg<=1e-8)l.phase='fuel exhausted';controlled(s,dt,points,cmd,l.massKg/p.cdA);return true;
}

// Local two-body planning preview. No live position or velocity is overwritten.
// Orbit plane changes, terrain and third-body perturbations are not included.
function rotateAxis(v,axis,angle){
 const u=unit(axis);if(norm(u)<.5)return v.slice();
 return add(add(mul(v,Math.cos(angle)),mul(cross(u,v),Math.sin(angle))),mul(u,dot(u,v)*(1-Math.cos(angle))));
}
function predictPoweredFootprint(id,r,v,omega,limit=G0,vehicle='generic'){
 const b=bodies[id];if(!landerProfiles[id]||!b||!(limit>0))return null;
 const point={id,p:[0,0,0],v:[0,0,0],omega,mu:b[1],radius:b[0]},st=start(r,v);beginPoweredLanding(st,id,vehicle);if(vehicle==='dragon-x'){st.lander.vehicle=vehicle;st.lander.legFraction=0;st.lander.tps=dragonXThermalState();}
 // Match the live control step for braking; accelerate only unpowered coast.
 for(let i=0;i<30000&&st.elapsed<30000;i++){
  const f=landingFrame(st,point);
  if(f.height<=0||st.lander.fuelKg<=0||st.lander.tps?.failure)return null;
  if((st.lander.phase==='descent'||st.lander.phase==='terminal')&&f.height<3000){
   return {direction:f.up,elapsed:st.elapsed,fuelKg:st.lander.fuelKg,altitudeM:f.height};
  }
  const dt=st.lander.phase==='coast'&&f.height>50000?2:.25;
  poweredLandingStep(st,dt,[point],limit);
 }
 return null;
}
function planLandingWindow(id,r,v,omega,target,limit=G0,vehicle='generic'){
 const b=bodies[id],radius=norm(r),speed=norm(v),normal=unit(cross(r,v)),rate=Math.sqrt((b?.[1]||0)/radius**3),period=2*Math.PI/rate,spin=norm(omega);
 if(!b||!landerProfiles[id]||!(radius>b[0]+40000&&rate>0)||norm(normal)<.5||norm(target)<.5||Math.abs(dot(unit(r),unit(v)))>.02||Math.abs(speed-radius*rate)>radius*rate*.025)return {status:'requires near-circular parking orbit'};
 const base=predictPoweredFootprint(id,r,v,omega,limit,vehicle);if(!base)return {status:'no viable predicted descent'};
 const targetAt=t=>rotateAxis(unit(target),omega,spin*t);
 // Predicted footprint rotates with the initial orbit phase; this cheap
 // search is refined by integrating the actual candidate departure state.
 const approx=t=>Math.acos(Math.max(-1,Math.min(1,dot(rotateAxis(base.direction,normal,rate*t),targetAt(t+base.elapsed)))))*b[0];
 const horizon=period*3,step=period/360,candidates=[];
 for(let t=0;t<=horizon;t+=step)candidates.push({t,error:approx(t)});
 candidates.sort((a,b)=>a.error-b.error);
 const evaluate=t=>{
  t=Math.max(0,Math.min(horizon,t));
  // Integrate the waiting orbit as well: Mars drag can invalidate a
  // mathematically convenient window long before the planned burn.
  const parked=start(r,v),point={id,p:[0,0,0],v:[0,0,0],omega,mu:b[1],radius:b[0]},p=landingProfile(id,vehicle);
  while(parked.elapsed<t-1e-8){
   const f=landingFrame(parked,point);if(f.height<40000)return null;
   controlled(parked,Math.min(2,t-parked.elapsed),[point],[0,0,0],p.wetKg/p.cdA);
  }
  if(landingFrame(parked,point).height<40000)return null;
  const pred=predictPoweredFootprint(id,parked.p,parked.v,omega,limit,vehicle);if(!pred)return null;
  const error=Math.acos(Math.max(-1,Math.min(1,dot(pred.direction,targetAt(t+pred.elapsed)))))*b[0];
  return {waitS:t,estimatedMissM:error,predictedTerminalAltitudeM:pred.altitudeM,predictedTerminalFuelKg:pred.fuelKg,estimatedApproachS:pred.elapsed};
 };
 let best=evaluate(0);const considered=[];
 for(const c of candidates){
  if(considered.some(t=>Math.abs(t-c.t)<step*6))continue;
  considered.push(c.t);const result=evaluate(c.t);
  if(result&&(!best||result.estimatedMissM<best.estimatedMissM))best=result;
  if(considered.length>=4)break;
 }
 if(!best)return {status:'no viable predicted descent'};
 for(const delta of [step*2,step,.5*step,.25*step,.125*step]){
  const t=best.waitS;for(const sign of [-1,1]){const result=evaluate(t+sign*delta);if(result&&result.estimatedMissM<best.estimatedMissM)best=result;}
 }
 return {...best,status:best.estimatedMissM<12000?'candidate window':'outside terminal reach',periodS:period,searchOrbits:3,model:'two-body spherical preview; actual terrain and perturbations may shift approach'};
}
function retrogradeDeltaV(mu,r,periapsis){if(!(mu>0&&r>periapsis&&periapsis>0))return null;return Math.sqrt(mu/r)-Math.sqrt(mu*(2/r-2/(r+periapsis)));}
function atmosphere(id,h,v,beta=350){const rho=density(id,h),drag=rho*v*v/(2*beta);return {rho,drag,q:.5*rho*v*v,g:gravity(id,h),load:drag/G0,heat:rho>0?(id==='mars'?1.9027e-4:1.7415e-4)*Math.sqrt(rho/1.8)*v*v*v:0};}
/* J2 oblateness (M10): Earth J2 = 1.08263e-3 (EGM2008 zonal
 * harmonic; equatorial radius 6,378,137 m). Acceleration of a
 * ship at r_vec from the body centre, z = component along the
 * spin pole:
 *   a = -mu/r^3 * r_vec
 *       - (3/2) J2 mu Re^2 / r^5 *
 *         [ (1 - 5 z^2/r^2) r_vec + 2 z * pole ]
 * This regresses a 200 km / 28.6 deg parking-orbit node by
 * dOmega/dt = -(3/2) J2 (Re/p)^2 n cos i = ~7.9 deg/day
 * (verified in tests/deferred-orbital-math.test.mjs) and
 * precesses perigee; guidance prediction (predictMoonApproach)
 * stays two-body + Moon, which is honest at phasing radii
 * where J2 is <1e-6 of central gravity, and the closed-loop
 * phasing/plane guidance absorbs the parking-orbit regression.
 * Pole: point.pole, else unit(point.omega), else +z (the
 * physics-frame convention; app.js supplies the true pole). */
const J2=Object.freeze({earth:{j2:1.08263e-3,eqRadiusM:6378137}});
function j2Accel(rVec,mu,eqRadiusM,j2,pole){
 const r2=rVec[0]*rVec[0]+rVec[1]*rVec[1]+rVec[2]*rVec[2],
  r=Math.sqrt(r2),z=rVec[0]*pole[0]+rVec[1]*pole[1]+rVec[2]*pole[2];
 const c=-1.5*j2*mu*eqRadiusM*eqRadiusM/(r2*r2*r),k=c*(1-5*z*z/r2);
 return [rVec[0]*k+pole[0]*c*2*z,rVec[1]*k+pole[1]*c*2*z,
  rVec[2]*k+pole[2]*c*2*z];
}
function field(p,points){let ax=0,ay=0,az=0;
 for(const b of points){
  const dx=b.p[0]-p[0],dy=b.p[1]-p[1],dz=b.p[2]-p[2];
  const r=Math.max(b.radius||1,Math.sqrt(dx*dx+dy*dy+dz*dz));
  const k=b.mu/(r*r*r);ax+=dx*k;ay+=dy*k;az+=dz*k;
  const j=b.id&&J2[b.id];
  if(j&&r>j.eqRadiusM){
   const pole=b.pole&&norm(b.pole)>.5?unit(b.pole):
    b.omega&&norm(b.omega)>1e-12?unit(b.omega):[0,0,1];
   const ja=j2Accel([-dx,-dy,-dz],b.mu,j.eqRadiusM,j.j2,pole);
   ax+=ja[0];ay+=ja[1];az+=ja[2];}}
 return [ax,ay,az];}
/* Integrator phase-error step cap (M10): velocity Verlet has
 * fractional mean-motion error ~(n h)^2/24, so along-track
 * phase drift per day is r * n * 86400 * (n h)^2/24. Capping
 * that drift at 100 m/day gives h <= sqrt(2400/(86400 r n^3))
 * with n = sqrt(mu/r^3) the local mean motion: ~1.65 s in
 * 200 km LEO, ~4.6 s in 100 km LLO, minutes at phasing radii.
 * (Uncapped ds=60 s in LEO drifts ~130 km/day of phase.) */
function phaseErrorStepCapS(mu,r){
 if(!(mu>0&&r>0))return Infinity;
 const n=Math.sqrt(mu/(r*r*r));
 return Math.sqrt(2400/(86400*r*n*n*n));
}
function stepCapS(s,points){
 let cap=Infinity;
 for(const b of points){if(!b.mu)continue;
  const dx=s.p[0]-b.p[0],dy=s.p[1]-b.p[1],dz=s.p[2]-b.p[2];
  /* Clamp at the body radius, as field() does: inside the
   * body the point-mass phase cap is meaningless and
   * r->0 drove it to zero, hanging an impact trajectory
   * in unbounded substeps (Mars cruise proof). */
  const r=Math.max(b.radius||1,Math.sqrt(dx*dx+dy*dy+dz*dz));
  cap=Math.min(cap,phaseErrorStepCapS(b.mu,r));}
 return cap;
}
/* Substep body advance: points/target are the state at the
 * START of the caller step. Splitting dt without advancing
 * them froze every body for the whole caller step (the Moon
 * sat still through a 10-60 s step, then jumped ~10-60 km),
 * so the flown TEI beside the Moon diverged ~2 m/s of
 * effective delta-v from prediction and the circular return
 * skipped out at 232 km perigee at test/app cadence while
 * entering cleanly at dt=2 s (proof). Each substep therefore
 * receives points/target advanced by its offset, the same
 * linear extrapolation controlled() already applies for its
 * second half-step. */
function advancePoints(points,tau){
 if(!(tau>0))return points;
 return points.map(b=>b.v?{...b,p:add(b.p,mul(b.v,tau))}:b);
}
function advanceTarget(target,tau){
 if(!(tau>0)||!target.v)return target;
 return {...target,p:add(target.p,mul(target.v,tau))};
}
function start(p,v){return {p:p.slice(),v:v.slice(),elapsed:0,proper:0,load:0,distance:0,arrived:false};}
/* Circular-orbit velocity at radius vector rVec around a body of mu,
   prograde with refVel (the target's velocity relative to that body):
   refVel projected onto the plane perpendicular to rVec, scaled to the
   circular speed sqrt(mu/|rVec|). Used for the flight console's
   parking-orbit departure: a ship leaving Earth orbit starts with this
   velocity instead of at rest, so the 1 g autopilot only has to close
   the gap and match velocities instead of building 7.66 km/s from a
   dead stop while gravity pulls it down. If refVel is almost radial
   (no orbital sense to follow) any perpendicular direction is used. */
function orbitVelocity(mu,rVec,refVel){
 const r=norm(rVec),vCirc=Math.sqrt(mu/r),tang=sub(refVel,mul(rVec,dot(refVel,rVec)/(r*r))),tn=norm(tang);
 if(tn>=1)return mul(tang,vCirc/tn);
 var alt=sub([0,0,1],mul(rVec,rVec[2]/(r*r)));if(norm(alt)<.5)alt=sub([1,0,0],mul(rVec,rVec[0]/(r*r)));
 return mul(unit(alt),vCirc);
}
// Unpowered free flight uses velocity Verlet. In free fall the accelerometer reads zero even as gravity changes trajectory.
function coast(s,dt,points){const _cap=stepCapS(s,points);
 if(dt>_cap){const n=Math.ceil(dt/_cap),h=dt/n;
  for(let i=0;i<n;i++)coast(s,h,advancePoints(points,i*h));return s;}
 if(s.propulsion){s.propulsion.actualThrustN=0;s.propulsion.massFlowKgS=0;s.propulsion.massKg=s.propulsion.dryKg+s.propulsion.fuelKg;}if(points.some(b=>b.v&&b.id&&bodies[b.id]?.[2]))return controlled(s,dt,points);advanceSeparatedKit(s,dt,points);if(s.returnVehicle?.debris)advanceDebris(s.returnVehicle.debris,dt,points);if(s.lander?.debris)advanceDebris(s.lander.debris,dt,points);const old=s.p,a=field(s.p,points);s.p=add(s.p,add(mul(s.v,dt),mul(a,.5*dt*dt)));const advanced=points.map(b=>({...b,p:b.v?add(b.p,mul(b.v,dt)):b.p})),a1=field(s.p,advanced);s.v=add(s.v,mul(add(a,a1),.5*dt));s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));s.distance+=norm(sub(s.p,old));s.load=0;s.arrived=false;return s;}

/* Finite-propulsion Moon guidance (launch-linked Dragon).
 * The generic pursuit autopilot steers at the target and cancels
 * differential gravity; at Draco thrust (1,600 N on ~29.5 t =
 * 0.054 m/s^2) that spends the burn fighting gravity instead of
 * raising the orbit, and the ship falls into Earth (film-render
 * finding 2026-12-12: impact 4,080 s after handoff, 17,781 kg
 * still aboard). Real low-thrust departure burns PROGRADE near
 * perigee (Oberth), coast to apoapsis, repeat — a continuous
 * tangential spiral would need ~7.7 km/s to escape, perigee
 * burns need the panel's ~3.14 km/s.
 * The departure takes weeks and the Moon moves ~13 deg/day, so
 * phasing is closed-loop, never a fixed offset: (1) perigee
 * burns (gated to Moon-plane node crossings while the ellipse
 * forms, so the apsidal line lies in the Moon plane) raise
 * apoapsis to a ~140,000 km phasing ellipse; (2) in that
 * ellipse guidance aligns the orbit plane with the Moon's
 * (normal-thrust burns at node crossings near apoapsis, where
 * speed is ~0.27 km/s) and actively adjusts the phasing
 * period with a predictive perigee burn so the next orbit's
 * final burn meets the moving Moon — passive waiting sampled
 * Moon phase in ~32-degree steps and took months in the
 * owner's 2026-12-15 flight; (3) then the final perigee burn
 * raises apoapsis to the Moon;
 * (4) transfer correction burns fix residual timing error;
 * (5) perilune raise + retrograde capture into lunar orbit.
 * Periapsis guard throughout: burns after perigee passage when
 * perigee has decayed, prograde guard on a perturbed return.
 * Returns a thrust direction (scaled by the caller's cap), a
 * zero vector to coast, or null to keep the generic autopilot. */
function perigeeBurnArc(e){return e<0.3?0.8:e<0.7?0.65:0.5;} /* takeover-8 */
function perigeeBurnNow(e,cosNu,rPeri,vr){
 if(e<0.01)return true;
 if(cosNu<=Math.cos(perigeeBurnArc(e)))return false;
 /* Pre-perigee burns lower perigee; if it has decayed toward
  * the atmosphere, burn only after perigee passage. */
 if(rPeri<bodies.earth[0]+400000&&vr<0)return false;
 return true;
}
/* Perigee-maintenance burn, budget-capped per apoapsis pass:
 * uncapped arc burns raised perigee to 1.7M km altitude in
 * proof, wasting Oberth and capture/return fuel. */
/* Exact finite-burn accounting: burned delta-v is the change
 * in prop.usedDeltaVMps (integrated by step() from the rocket
 * equation) since the burn started, not thrust/mass x elapsed
 * between guidance calls. The elapsed form lagged one guidance
 * step (~0.15-0.45 m/s at TEI cadence) — material against a
 * ~2 m/s entry corridor, and it changed with substep cadence.
 * Burn-start sites call startBurn, capturing the base
 * delta-v BEFORE the first thrust step (initialising it
 * on the next guidance call undercounted that step and
 * overshot the burn); resuming after a coast keeps
 * BaseDv, so accumulation is exact across arcs. */
function startBurn(prop,key){
 prop[key+'Burned']=0;prop[key+'BaseDv']=prop.usedDeltaVMps||0;
}
function trackBurn(prop,key){
 const used=prop.usedDeltaVMps||0;
 if(prop[key+'BaseDv']===undefined)
  prop[key+'BaseDv']=used-(prop[key+'Burned']||0);
 prop[key+'Burned']=Math.max(0,used-prop[key+'BaseDv']);
 return prop[key+'Burned'];
}
function maintenanceCmd(prop,s,vVec){
 const fresh=prop._maintLast===undefined||
  s.elapsed-prop._maintLast>3600;
 if(fresh)startBurn(prop,'_maint');
 prop._maintLast=s.elapsed;
 if(trackBurn(prop,'_maint')>=9999)return null;
 return mul(unit(vVec),1e6);
}
function moonRateOf(earth,moon,moonDist){
 return moon.v?norm(sub(moon.v,earth.v||[0,0,0]))/moonDist
  :Math.sqrt(bodies.earth[1]/(moonDist*moonDist*moonDist));
}
/* Propagate a clone: optionally final perigee burns to transfer
 * energy, then coast to closest Moon approach. Moon modelled
 * circular at its current distance/rate (prediction only; the
 * live state always integrates the real ephemeris points). */
function moonPredictor(earth,moon){
 /* anticipate-4 math audit: circular-Moon prediction erred median
  * 22,377 km at 5 d vs DE440 (Moon e~0.055, radial motion ignored).
  * Propagate the Moon state by two-body Kepler (mu_E+mu_M), cached
  * hourly with cubic Hermite interpolation (metre-level), so
  * candidate searches stay cheap. Prediction only; live flight
  * integrates ephemeris points. */
 const mu=bodies.earth[1]+bodies.moon[1];
 const p0=sub(moon.p,earth.p),v0=sub(moon.v||[0,0,0],earth.v||[0,0,0]);
 const dist0=norm(p0),cache=new Map();
 const atHour=(h)=>{let st=cache.get(h);if(!st){st=norm(v0)>1?keplerPropagate(p0,v0,mu,h*3600):{p:p0,v:v0};cache.set(h,st);}return st;};
 let lastH=-1,lastA=null,lastB=null,lastT=null,lastState=null;
 return {dist0,at(t){if(t===lastT)return lastState;
  const h=Math.floor(t/3600),f=t/3600-h;
  if(h!==lastH){lastH=h;lastA=atHour(h);lastB=atHour(h+1);}
  const a=lastA,b=lastB;
  /* Cubic Hermite between hourly Kepler nodes (position +
   * velocity), not linear: linear interpolation misplaced the
   * Moon by up to a*T^2/8 ~ 4.4 km mid-hour, which during a
   * TEI burn beside the Moon perturbed predicted perigee by
   * tens of km and made gamma discontinuous in delta-v.
   * Hermite error is metres. */
  const f2=f*f,f3=f2*f,dtH=3600;
  const h00=2*f3-3*f2+1,h10=(f3-2*f2+f)*dtH,h01=-2*f3+3*f2,h11=(f3-f2)*dtH;
  const d00=(6*f2-6*f)/dtH,d10=3*f2-4*f+1,d01=(-6*f2+6*f)/dtH,d11=3*f2-2*f;
  const state={p:[h00*a.p[0]+h10*a.v[0]+h01*b.p[0]+h11*b.v[0],
                  h00*a.p[1]+h10*a.v[1]+h01*b.p[1]+h11*b.v[1],
                  h00*a.p[2]+h10*a.v[2]+h01*b.p[2]+h11*b.v[2]],
               v:[d00*a.p[0]+d10*a.v[0]+d01*b.p[0]+d11*b.v[0],
                  d00*a.p[1]+d10*a.v[1]+d01*b.p[1]+d11*b.v[1],
                  d00*a.p[2]+d10*a.v[2]+d01*b.p[2]+d11*b.v[2]]};
  lastT=t;lastState=state;return state;}};
}
/* RK4 step for guidance prediction. Velocity Verlet at the
 * old prediction steps (5-60 s) left ~80 km of perigee noise
 * between neighbouring TEI delta-v candidates — gamma read
 * discontinuous (-2.8 vs -7.0 deg for 0.04 m/s), so no
 * corridor bisection could converge. RK4 at 2-3x the step
 * has (n h)^4 phase error: smooth in delta-v, similar cost. */
function rk4Step(p,v,t,dt,accel){
 const h=dt/2;
 const a1=accel(p,v,t);
 const p2=[p[0]+v[0]*h,p[1]+v[1]*h,p[2]+v[2]*h],
       v2=[v[0]+a1[0]*h,v[1]+a1[1]*h,v[2]+a1[2]*h];
 const a2=accel(p2,v2,t+h);
 const p3=[p[0]+v2[0]*h,p[1]+v2[1]*h,p[2]+v2[2]*h],
       v3=[v[0]+a2[0]*h,v[1]+a2[1]*h,v[2]+a2[2]*h];
 const a3=accel(p3,v3,t+h);
 const p4=[p[0]+v3[0]*dt,p[1]+v3[1]*dt,p[2]+v3[2]*dt],
       v4=[v[0]+a3[0]*dt,v[1]+a3[1]*dt,v[2]+a3[2]*dt];
 const a4=accel(p4,v4,t+dt),w=dt/6;
 return {p:[p[0]+w*(v[0]+2*v2[0]+2*v3[0]+v4[0]),
            p[1]+w*(v[1]+2*v2[1]+2*v3[1]+v4[1]),
            p[2]+w*(v[2]+2*v2[2]+2*v3[2]+v4[2])],
         v:[v[0]+w*(a1[0]+2*a2[0]+2*a3[0]+a4[0]),
            v[1]+w*(a1[1]+2*a2[1]+2*a3[1]+a4[1]),
            v[2]+w*(a1[2]+2*a2[2]+2*a3[2]+a4[2])]};
}
function predictMoonApproach(s,earth,moon,finalBurn,dvAlong=0,opts){
 const mu=bodies.earth[1],muM=bodies.moon[1],prop=s.propulsion;
 const rVec=sub(s.p,earth.p),vVec=sub(s.v,earth.v||[0,0,0]);
 const normal=unit(cross(rVec,vVec));
 const moonVec0=sub(moon.p,earth.p),moonDist=norm(moonVec0);
 const moonPred=moonPredictor(earth,moon);
 /* Honest geometry (owner flight 2026-12-15): the Moon must be
  * propagated in ITS OWN orbital plane, not rotated inside the
  * ship's plane. The old prediction assumed the Moon would meet
  * the ship in-plane, so a parking orbit inclined to the Moon's
  * plane (LC-39A eastward launch vs the lunar plane) predicted
  * a 14,000 km intercept and actually missed by 53,000 km, then
  * re-phased for months. */
 const moonVel0=sub(moon.v||[0,0,0],earth.v||[0,0,0]);
 const moonNormal=norm(moonVel0)>1?unit(cross(moonVec0,moonVel0)):normal;
 const finalDelayS=(opts&&opts.finalDelayS)||0;
 let p=rVec.slice(),v=vVec.slice(),fuel=prop?prop.fuelKg:0,t=0;
 if(dvAlong)v=add(v,mul(unit(v),dvAlong));
 if(opts&&opts.dvVec)v=add(v,opts.dvVec);
 const mdot=prop?(prop.thrustN||1600)/((prop.ispS||300)*G0):0;
 let done=!finalBurn,best={dist:Infinity,err:null,moonDir:null,
   moonVelDir:null,t:0};
 const horizonS=(opts&&opts.horizonS)||16*86400;
 for(let i=0;i<900000&&t<horizonS;i++){
  const moonState=moonPred.at(t),moonP=moonState.p,moonDir=unit(moonP);
  const r=norm(p),sp=norm(v),h=cross(p,v);
  const eVec=sub(mul(cross(v,h),1/mu),mul(p,1/r)),e=norm(eVec);
  const eps=sp*sp/2-mu/r,a=eps<0?-mu/(2*eps):Infinity;
  const rPeri=eps<0?a*(1-e):r;
  if(r<bodies.earth[0]+80000){best.dist=Math.max(best.dist,1e12);break;}
  if(!done&&t>=finalDelayS&&eps>=-mu/(rPeri+0.98*moonDist))done=true;
  const md=norm(sub(p,moonP));
  if(done&&md<best.dist)best={dist:md,err:sub(p,moonP),moonDir,
    moonVelDir:unit(moonState.v),t};
  /* No early break at md<3 Mm: that returned the first
   * sample inside 3,000 km as the "miss distance", so a
   * trajectory with true perilune 482 km altitude and one
   * with 1,263 km both predicted ~2,980 km centre, the
   * transfer correction (aim 3,000 km) never fired, and
   * arrival relied on the osculating-periapsis raise burn
   * inside 35 Mm to avoid impact (9500 kg case: 124 m/s;
   * 20,000 kg declaration: raise burn exhausted the last
   * 210 kg and impacted at -371 km). Propagate through
   * perilune until receding well past the minimum so
   * best.dist is the true predicted perilune and the
   * correction search can aim it. */
  if(done&&best.dist<3e8&&md>best.dist+5e7&&t>best.t+86400)break;
  if(!done&&fuel<=0)break;
  const dt=md<8e7?20:r<3e7?10:120;
  const cosNu=e>1e-6?dot(eVec,p)/(e*r):1,vr=dot(p,v)/r;
  const burning=!done&&t>=finalDelayS&&fuel>0&&
   perigeeBurnNow(e,cosNu,rPeri,vr);
  if(burning)fuel=Math.max(0,fuel-mdot*dt);
  const thrustMag=burning?(prop.thrustN||1600)/(prop.dryKg+fuel):0;
  const accel=(pp,vv,tt)=>{const mp=moonPred.at(tt).p;
   const rr=Math.hypot(pp[0],pp[1],pp[2]),
    dx=pp[0]-mp[0],dy=pp[1]-mp[1],dz=pp[2]-mp[2],
    rd=Math.hypot(dx,dy,dz),ce=-mu/(rr*rr*rr),cm=-muM/(rd*rd*rd);
   let ax=pp[0]*ce+dx*cm,ay=pp[1]*ce+dy*cm,az=pp[2]*ce+dz*cm;
   /* Same J2 as the flown field (M10): prediction without it
    * mis-aimed the final burn by Mm at arrival. */
   const ja=j2Accel(pp,mu,J2.earth.eqRadiusM,J2.earth.j2,
    earth.pole&&norm(earth.pole)>.5?unit(earth.pole):[0,0,1]);
   ax+=ja[0];ay+=ja[1];az+=ja[2];
   if(thrustMag){const sp=Math.hypot(vv[0],vv[1],vv[2])||1,
     k=thrustMag/sp;ax+=vv[0]*k;ay+=vv[1]*k;az+=vv[2]*k;}
   return [ax,ay,az];};
  const next=rk4Step(p,v,t,dt,accel);p=next.p;v=next.v;t+=dt;
 }
 return best;
}

/* Predict an Earth return: optionally coast to next perilune,
 * finite burn (prograde Moon-relative for TEI, or along
 * Earth-relative velocity for a correction), then coast under
 * Earth+Moon gravity (Moon circular in prediction only) to
 * entry interface or Earth perigee. Returns perigee altitude,
 * entry speed/flight-path angle when reached, and duration. */
function predictEarthReturn(s,earth,moon,dv,opts){
 const mu=bodies.earth[1],muM=bodies.moon[1],prop=s.propulsion;
 const moonVec0=sub(moon.p,earth.p),moonDist=norm(moonVec0);
 const moonVel0=sub(moon.v||[0,0,0],earth.v||[0,0,0]);
 const moonPred=moonPredictor(earth,moon);
 let p=sub(s.p,earth.p),v=sub(s.v,earth.v||[0,0,0]);
 let fuel=prop?prop.fuelKg:0,t=0,burned=0;
 const mdot=prop?(prop.thrustN||1600)/((prop.ispS||300)*G0):0;
 const moonAt=(tt)=>moonPred.at(tt);
 let stage=(opts&&opts.toPerilune)?'perilune':(dv?'burn':'coast');
 let prevVrM=null,prevVrE=null,minR=Infinity,entry=null,prevP=null,prevV=null,prevR=null;
 /* Osculating Earth perigee from energy/angular momentum:
  * sampled minR sticks at the 120 km entry break (~117 km
  * whatever the true perigee), which hid the corridor. */
 const perigeeOf=(pp,vv)=>{const rr=norm(pp),hh=cross(pp,vv),
  ee=norm(sub(mul(cross(vv,hh),1/mu),mul(pp,1/rr)));
  return dot(hh,hh)/(mu*(1+ee));};
 let minPerigee=Infinity,minMoonAlt=Infinity;
 for(let i=0;i<800000&&t<((opts&&opts.horizonS)||14*86400);i++){
  const m=moonAt(t),r=norm(p),rMVec=sub(p,m.p),rM=norm(rMVec);
  const vMVec=sub(v,m.v),vrM=dot(rMVec,vMVec)/Math.max(1,rM);
  if(r<minR)minR=r;
  if(rM-bodies.moon[0]<minMoonAlt)minMoonAlt=rM-bodies.moon[0];
  if(r<1e8)minPerigee=Math.min(minPerigee,perigeeOf(p,v));
  if(rM<bodies.moon[0])return {moonImpact:true,perigeeAltM:minR-bodies.earth[0],moonAltMinM:minMoonAlt,t};
  if(r<bodies.earth[0]+120000){
   /* Interpolate the state to the 120 km interface: sampling
    * gamma at the first step below it (dt 2 s = 22 km along
    * track) read degrees too steep and made the TEI corridor
    * look discontinuous in delta-v. */
   let pi=p,vi=v;
   if(prevP&&prevR>bodies.earth[0]+120000){
    const f=(prevR-(bodies.earth[0]+120000))/(prevR-r);
    pi=add(prevP,mul(sub(p,prevP),f));
    vi=add(prevV,mul(sub(v,prevV),f));
   }
   const ri=norm(pi),vr=dot(pi,vi)/ri,sp=norm(vi);
   entry={speedMps:sp,gammaDeg:Math.asin(Math.max(-1,Math.min(1,vr/sp)))*180/Math.PI};
   minPerigee=Math.min(minPerigee,perigeeOf(pi,vi));
   break;
  }
  prevP=p;prevV=v;prevR=r;
  const vrE=dot(p,v)/Math.max(1,r);
  if(stage==='coast'&&t>86400&&prevVrE!==null&&prevVrE<0&&vrE>=0&&
     minR<bodies.earth[0]+3e7)break;
  prevVrE=vrE;
  if(stage==='coast'&&minR<bodies.earth[0]+3e6&&r>minR+5e6)break;
  /* Early exit, clearly-missed return: burn done, clear of
   * lunar gravity, osculating Earth perigee tens of Mm up
   * and days after departure — no entry this pass, and
   * integrating the full 14-day horizon for every bad-
   * geometry candidate made the window search (and the
   * lunar-shield proof) crawl. Perigee reported is the
   * osculating value, ample for candidate ranking. */
  if(stage==='coast'&&t>3*86400&&rM>6e7){
   const pg=perigeeOf(p,v);
   if(pg>bodies.earth[0]+2e7){
    minPerigee=Math.min(minPerigee,pg);break;}
  }
  if(stage==='perilune'){
   if(prevVrM!==null&&prevVrM<0&&vrM>=0&&rM<1.6e7){
    /* periluneSkip: coast through N perilunes before the
     * burn — phase-adjust search prices TEI geometry at
     * future perilunes, not just the next one. */
    if((opts&&opts.periluneSkip)>0)opts.periluneSkip--;
    else stage=dv?'burn':'coast';
   }
   else if(t>6*86400&&!(opts&&opts.periluneSkip>0))
    stage=dv?'burn':'coast';
   prevVrM=vrM;
  }
  /* 10 s near the Moon while burning: 60 s sampling started
   * the predicted TEI burn up to a minute after perilune
   * while the flown burn starts within a step, rotating the
   * burn direction enough to move entry gamma from -6 to
   * -19 deg (proof). Coast steps are coarser (20/90/180 s,
   * RK4): gamma prediction unchanged to 1e-6 deg on the
   * round-trip proofs, search ~3x cheaper. */
  const dt=r<3e7?20:stage==='burn'&&rM<2e7?10:rM<2e7?20:rM<8e7?90:180;
  let thrustMag=0;
  if(stage==='burn'&&fuel>0&&burned<Math.abs(dv)){
   const full=(prop.thrustN||1600)/(prop.dryKg+fuel);
   const use=Math.min(dt,(Math.abs(dv)-burned)/full);
   thrustMag=full*use/dt; /* partial final step, exact dv */
   burned+=full*use;fuel=Math.max(0,fuel-mdot*use);
   if(burned>=Math.abs(dv))stage='coast';
  }
  const accel=(pp,vv,tt)=>{const mm=moonAt(tt);
   const rr=Math.hypot(pp[0],pp[1],pp[2]),
    dx=pp[0]-mm.p[0],dy=pp[1]-mm.p[1],dz=pp[2]-mm.p[2],
    rd=Math.hypot(dx,dy,dz),ce=-mu/(rr*rr*rr),cm=-muM/(rd*rd*rd);
   let ax=pp[0]*ce+dx*cm,ay=pp[1]*ce+dy*cm,az=pp[2]*ce+dz*cm;
   const ja=j2Accel(pp,mu,J2.earth.eqRadiusM,J2.earth.j2,
    earth.pole&&norm(earth.pole)>.5?unit(earth.pole):[0,0,1]);
   ax+=ja[0];ay+=ja[1];az+=ja[2];
   if(thrustMag){
    let ux,uy,uz;
    if(opts&&opts.alongEarth){ux=vv[0]*Math.sign(dv);
     uy=vv[1]*Math.sign(dv);uz=vv[2]*Math.sign(dv);}
    else{ux=vv[0]-mm.v[0];uy=vv[1]-mm.v[1];uz=vv[2]-mm.v[2];
     if(opts&&opts.burnAngle){
      const h=[dx*uz-dz*uy,dz*ux-dx*uz,dx*uy-dy*ux];
      const rot=rotateAxis([ux,uy,uz],h,opts.burnAngle);
      ux=rot[0];uy=rot[1];uz=rot[2];}}
    const sp=Math.hypot(ux,uy,uz)||1,k=thrustMag/sp;
    ax+=ux*k;ay+=uy*k;az+=uz*k;}
   return [ax,ay,az];};
  const next=rk4Step(p,v,t,dt,accel);p=next.p;v=next.v;t+=dt;
 }
 return {perigeeAltM:(minPerigee<Infinity?minPerigee:minR)-bodies.earth[0],
  entry,t,burnedDv:burned,moonAltMinM:minMoonAlt};
}
/* Finite-propulsion Mars guidance (owner order 2026-12-13:
 * "Try go to mars" — headless). As shipped, the finite
 * propulsion guidance was destination-blind: selecting Mars
 * orbit flew the Moon departure/phasing guidance (and, in the
 * live app, gravity points carried no body velocity far from
 * Earth, so the Earth-relative state was heliocentric garbage;
 * headless as-shipped attempt at the panel-minimum 18,942 kg
 * declaration impacted Earth on day 7.9, Mars never closer
 * than 149M km). This guidance is interplanetary, in the same
 * spirit as the Moon guidance:
 *  (1) departure-window search: Lambert transfers from Earth's
 *      position at candidate escape epochs to Mars at candidate
 *      arrival epochs (planets propagated two-body from their
 *      current ephemeris state vectors; the live state always
 *      integrates the real ephemeris points), priced on TOTAL
 *      mission delta-v — departure burn from parking orbit
 *      plus elliptical-capture burn at Mars, never departure
 *      alone;
 *  (2) perigee-burn escape campaign (Oberth, as for the Moon)
 *      steered by velocity-target feedback toward the target
 *      departure hyperbola, so the escape asymptote (v-infinity
 *      vector) points where the Lambert solution needs it,
 *      including the plane change the launch plane imposes;
 *  (3) heliocentric cruise with periodic Lambert re-targeting
 *      corrections against the moving Mars;
 *  (4) elliptical capture at Mars (periapsis ~400 km, apoapsis
 *      ~200,000 km radius): retrograde burns near periapsis
 *      over successive passes, periapsis guard throughout.
 * Warn-and-allow: insufficient declared fuel still flies the
 * plan and runs dry wherever physics says; nothing is refused
 * and no lift or thrust is faked. Dragon life support,
 * radiation and power for a ~7-month cruise are NOT modelled.
 * Returns a thrust direction, zero to coast, or null. */
function keplerPropagate(r0,v0,mu,dt){
 /* Two-body propagation by universal variables. Prediction
  * only (planet positions for planning); the flown state is
  * always integrated against the real ephemeris points. */
 const R0=norm(r0),V02=dot(v0,v0),rv0=dot(r0,v0),sqrtMu=Math.sqrt(mu);
 const alpha=2/R0-V02/mu;
 let chi=sqrtMu*Math.abs(alpha)*dt;
 if(chi===0)chi=sqrtMu*dt/R0; /* deep-local-40: sign-aware, negative dt kept */
 if(alpha<0){const a=1/alpha;chi=Math.sign(dt||1)*Math.sqrt(-a)*Math.log(Math.max(1e-12,(-2*mu*alpha*dt)/(rv0+Math.sign(dt||1)*Math.sqrt(-mu*a)*(1-R0*alpha))));if(!Number.isFinite(chi))chi=sqrtMu*dt/R0;}
 const stumpff=z=>{
  if(z>1e-6){const w=Math.sqrt(z);
   return [(1-Math.cos(w))/z,(w-Math.sin(w))/(w*w*w)];}
  if(z<-1e-6){const w=Math.sqrt(-z);
   return [(Math.cosh(w)-1)/(-z),(Math.sinh(w)-w)/(w*w*w)];}
  return [0.5-z/24+z*z/720,1/6-z/120+z*z/5040];};
 for(let i=0;i<60;i++){
  const z=alpha*chi*chi,[c2,c3]=stumpff(z);
  const F=(rv0/sqrtMu)*chi*chi*c2+(1-alpha*R0)*chi**3*c3+R0*chi-sqrtMu*dt;
  const dF=(rv0/sqrtMu)*chi*(1-z*c3)+(1-alpha*R0)*chi*chi*c2+R0;
  const step=F/dF;chi-=step;
  if(Math.abs(step)<1e-6)break;
 }
 const z=alpha*chi*chi,[c2,c3]=stumpff(z);
 const resid=(rv0/sqrtMu)*chi*chi*c2+(1-alpha*R0)*chi**3*c3+R0*chi-sqrtMu*dt;
 if(!Number.isFinite(chi)||Math.abs(resid)>1e-3*Math.max(1,Math.abs(sqrtMu*dt)))return {p:r0.slice(),v:v0.slice(),keplerFailed:true};
 const f=1-chi*chi*c2/R0,g=dt-chi**3*c3/sqrtMu;
 const r=add(mul(r0,f),mul(v0,g)),R=norm(r);
 const gdot=1-chi*chi*c2/R,fdot=sqrtMu/(R*R0)*chi*(z*c3-1);
 const v=add(mul(r0,fdot),mul(v0,gdot));
 return {p:r,v};
}
function lambertTransfer(r1,r2,tof,mu){
 /* Short-way prograde Lambert (universal variables). Scene
  * +y is the ecliptic pole, so prograde angular momentum has
  * positive y; the sign of A selects that solution. */
 const R1=norm(r1),R2=norm(r2);
 const cosD=Math.max(-1,Math.min(1,dot(r1,r2)/(R1*R2)));
 const cr=cross(r1,r2);
 let A=Math.sin(Math.acos(cosD))*Math.sqrt(R1*R2/Math.max(1e-12,1-cosD));
 if(cr[1]<0)A=-A;
 if(Math.abs(A)<1e-9)return null;
 const C=z=>z>1e-6?(1-Math.cos(Math.sqrt(z)))/z:
  z<-1e-6?(Math.cosh(Math.sqrt(-z))-1)/(-z):0.5-z/24+z*z/720;
 const S=z=>z>1e-6?(Math.sqrt(z)-Math.sin(Math.sqrt(z)))/(Math.sqrt(z)**3):
  z<-1e-6?(Math.sinh(Math.sqrt(-z))-Math.sqrt(-z))/(Math.sqrt(-z)**3):
  1/6-z/120+z*z/5040;
 let z=0,y=0,x=0,dt=0;
 for(let i=0;i<80;i++){
  y=R1+R2+A*(z*S(z)-1)/Math.sqrt(C(z));
  if(y<0){z+=0.1;continue;}
  x=Math.sqrt(y/C(z));
  dt=(x**3*S(z)+A*Math.sqrt(y))/Math.sqrt(mu);
  /* Tolerance 0.05 s of time-of-flight (M15; was 30 s, worth
   * up to ~109 km of arrival error at cruise speed). At
   * ~30 km/s heliocentric speed 0.05 s is ~1.5 km. */
  if(Math.abs(dt-tof)<0.05)break;
  const dz=1e-4;
  const y2=R1+R2+A*((z+dz)*S(z+dz)-1)/Math.sqrt(C(z+dz));
  if(y2<0){z+=0.1;continue;}
  const x2=Math.sqrt(y2/C(z+dz));
  const dt2=(x2**3*S(z+dz)+A*Math.sqrt(y2))/Math.sqrt(mu);
  const deriv=(dt2-dt)/dz;
  if(!isFinite(deriv)||deriv===0)return null;
  z+=(tof-dt)/deriv;
 }
 if(Math.abs(dt-tof)>60||!(y>0))return null; /* unconverged: reject, do not price a wrong transfer */
 const f=1-y/R1,g=A*Math.sqrt(y/mu),gdot=1-y/R2;
 if(Math.abs(g)<1e-9)return null;
 return {v1:mul(sub(r2,mul(r1,f)),1/g),
  v2:mul(sub(mul(r2,gdot),r1),1/g)};
}
const MARS_CAPTURE={periAltM:400000,apoRadiusM:2e8};
function marsCaptureDv(vinf){
 const rp=bodies.mars[0]+MARS_CAPTURE.periAltM,muM=bodies.mars[1];
 const vHyp=Math.sqrt(vinf*vinf+2*muM/rp);
 const a=(rp+MARS_CAPTURE.apoRadiusM)/2;
 return vHyp-Math.sqrt(muM*(2/rp-1/a));
}
function marsDepartureDv(vinf){
 const r=6571000,muE=bodies.earth[1];
 return Math.sqrt(2*muE/r+vinf*vinf)-Math.sqrt(muE/r);
}
/* Price a Lambert transfer on total mission delta-v. */
function marsTransferPrice(vinfDep,vinfArr){
 return marsDepartureDv(vinfDep)+marsCaptureDv(vinfArr);
}
function planMarsTransfer(s,earth,mars){
 /* Escape-epoch / time-of-flight search over the next
  * ~150 days of escape epochs. A ship already in parking
  * orbit cannot wait years for a better window (drag,
  * consumables — neither modelled, but waiting in parking
  * orbit for the next synodic window is not a flight plan);
  * it departs on the best transfer available now and the
  * panel prices the window honestly. The escape campaign
  * itself takes days of perigee burns, so the earliest
  * escape epoch is now + campaign lead time. */
 const muS=bodies.sun[1],prop=s.propulsion;
 const earthV=earth.v||[0,0,0],marsV=mars.v||[0,0,0];
 const accel=(prop.thrustN||1600)/(prop.dryKg+prop.fuelKg*0.7);
 const leadDays=Math.max(8,Math.min(90,(4400/accel)/86400/0.028));
 let best=null;
 for(let escD=leadDays;escD<=leadDays+150;escD+=2){
  const esc=keplerPropagate(earth.p,earthV,muS,escD*86400);
  for(let tofD=140;tofD<=400;tofD+=5){
   const arr=keplerPropagate(mars.p,marsV,muS,(escD+tofD)*86400);
   const sol=lambertTransfer(esc.p,arr.p,tofD*86400,muS);
   if(!sol)continue;
   const vinfDepVec=sub(sol.v1,esc.v),vinfArrVec=sub(sol.v2,arr.v);
   const total=marsTransferPrice(norm(vinfDepVec),norm(vinfArrVec));
   if(!best||total<best.totalDvMps)best={
    escapeAt:s.elapsed+escD*86400,arrivalAt:s.elapsed+(escD+tofD)*86400,
    tofDays:tofD,vinfDepVec,vinfArrVec,
    vinfDepMps:norm(vinfDepVec),vinfArrMps:norm(vinfArrVec),
    departureDvMps:marsDepartureDv(norm(vinfDepVec)),
    captureDvMps:marsCaptureDv(norm(vinfArrVec)),totalDvMps:total,
    leadDays};
  }
 }
 return best;
}
function marsGuidanceCmd(s,earth,mars){
 const prop=s.propulsion,muE=bodies.earth[1],muM=bodies.mars[1],
  muS=bodies.sun[1];
 const earthV=earth.v||[0,0,0],marsV=mars.v||[0,0,0];
 const rVec=sub(s.p,earth.p),vVec=sub(s.v,earthV);
 const r=norm(rVec),v=norm(vVec);
 const epsE=v*v/2-muE/r;
 const rMVec=sub(s.p,mars.p),vMVec=sub(s.v,marsV);
 const rM=norm(rMVec),vM=norm(vMVec);
 const epsM=vM*vM/2-muM/rM;
 const burnTrack=(key)=>trackBurn(prop,key);
 if(!prop._marsPlan){
  prop._marsPlan=planMarsTransfer(s,earth,mars);
  if(!prop._marsPlan){prop.guidancePhase='mars-no-window';return [0,0,0];}
  prop.guidancePhase=prop._marsPlan.escapeAt-s.elapsed>
   prop._marsPlan.leadDays*86400+3600?'mars-wait':'mars-departure';
 }
 const plan=prop._marsPlan;
 /* Arrival / capture takes precedence once inside Mars's
  * sphere of influence, whatever the plan clock says. */
 if(rM<8e8||prop.guidancePhase==='mars-arrival'||
    prop.guidancePhase==='mars-orbit'){
  const hM=cross(rMVec,vMVec);
  const eMVec=sub(mul(cross(vMVec,hM),1/muM),mul(rMVec,1/rM));
  const eM=norm(eMVec);
  const periM=dot(hM,hM)/(muM*(1+eM));
  const vrM=dot(rMVec,vMVec)/rM;
  if(prop.guidancePhase==='mars-orbit'){
   /* Captured: coast. No station-keeping is modelled; solar
    * perturbation drift is whatever physics does. */
   return [0,0,0];
  }
  prop.guidancePhase='mars-arrival';
  if(epsM<0){
   const aM=-muM/(2*epsM),apoM=aM*(1+eM);
   if(apoM<=MARS_CAPTURE.apoRadiusM*1.05&&
      periM>bodies.mars[0]+250000){
    prop.guidancePhase='mars-orbit';
    prop._marsCapture={apoRadiusM:apoM,periRadiusM:periM,
     periodS:2*Math.PI*Math.sqrt(aM**3/muM),at:s.elapsed};
    return [0,0,0];
   }
   /* Bound but periapsis below the safe floor: raise it
    * before trimming apoapsis. The wide capture arc can
    * leave a bound orbit whose periapsis is under the
    * surface (proof: apoapsis ~750 Mm, periapsis impact
    * on the second pass); the hyperbolic branch guarded
    * periapsis, the bound branch did not. Inbound, thrust
    * away from Mars perpendicular to velocity; near
    * apoapsis, prograde (cheapest angular momentum). */
   if(periM<bodies.mars[0]+250000){
    const apoM2=aM*(1+eM);
    if(vrM<0&&rM>bodies.mars[0]+600000){
     const away=sub(rMVec,mul(vMVec,dot(rMVec,vMVec)/(vM*vM)));
     if(norm(away)>1)return mul(unit(away),1e6);}
    if(rM>0.75*apoM2)return mul(unit(vMVec),1e6);
    return [0,0,0];}
   /* Bound but apoapsis too high: trim at periapsis only,
    * where Oberth makes the burn cheapest. */
   const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;
   if(cosNuM>Math.cos(0.7))return mul(unit(vMVec),-1e6);
   return [0,0,0];
  }
  /* Hyperbolic arrival: raise periapsis clear of the surface
   * first (thrust away from Mars, perpendicular to velocity,
   * as at the Moon), then capture retrograde near periapsis.
   * Burning retrograde all the way in steers into Mars. */
  if(periM<bodies.mars[0]+250000&&rM>bodies.mars[0]+600000){
   const away=sub(rMVec,mul(vMVec,dot(rMVec,vMVec)/(vM*vM)));
   if(norm(away)>1)return mul(unit(away),1e6);
  }
  /* Wide capture arc: at 1,600 N the capture burn takes
   * over an hour, far longer than the periapsis passage
   * itself, so burning only near periapsis cannot capture
   * in one pass (proof-tested: hyperbolic escape with fuel
   * exhausted). Periapsis guard above keeps the arc safe. */
  if(rM<2.5e8&&Math.abs(vrM)<0.75*vM&&
     periM>bodies.mars[0]+300000)
   return mul(unit(vMVec),-1e6);
  if(rM>3e8&&vrM>0){
   /* Missed capture (ran dry or periapsis too high): fall
    * back to cruise re-targeting rather than coast away
    * silently. Physics decides whether a second approach
    * is affordable. */
   prop.guidancePhase='mars-cruise';
   prop._marsCorrAt=undefined;
   plan.arrivalAt=s.elapsed+60*86400;
  }
  return [0,0,0];
 }
 if(prop.guidancePhase==='mars-wait'){
  if(s.elapsed>=plan.escapeAt-plan.leadDays*86400)
   prop.guidancePhase='mars-departure';
  else{
   /* Parking-orbit station-keeping: at ~200 km the model's
    * drag (beta 350) decays the orbit ~3 km/day and an
    * unpowered wait re-enters inside a week (headless proof
    * 2026-12-13). Small prograde burns hold orbital energy;
    * the fuel is honestly burned. */
   const epsTarget=-muE/(2*(bodies.earth[0]+230000));
   if(epsE<epsTarget)return mul(unit(vVec),1e6);
   return [0,0,0];
  }
 }
 if(prop.guidancePhase==='mars-departure'){
  /* Refresh the Lambert asymptote against current ephemeris
   * state vectors every two days; escape/arrival epochs stay
   * fixed so the campaign converges on one transfer. */
  if(prop._marsPlanAt===undefined||s.elapsed-prop._marsPlanAt>2*86400){
   prop._marsPlanAt=s.elapsed;
   /* If the campaign has overrun the planned escape epoch,
    * re-plan the whole transfer (arrival re-optimised)
    * instead of chasing a fixed arrival with exploding
    * v-infinity. */
   if(s.elapsed>plan.escapeAt+2*86400){
    const replanned=planMarsTransfer(s,earth,mars);
    if(replanned){prop._marsPlan=replanned;
     return marsGuidanceCmd(s,earth,mars);}
   }
   const escAt=Math.max(plan.escapeAt,s.elapsed);
   const esc=keplerPropagate(earth.p,earthV,muS,escAt-s.elapsed);
   const arr=keplerPropagate(mars.p,marsV,muS,
    Math.max(86400,plan.arrivalAt-s.elapsed));
   const sol=lambertTransfer(esc.p,arr.p,
    Math.max(86400,plan.arrivalAt-escAt),muS);
   if(sol){plan.vinfDepVec=sub(sol.v1,esc.v);
    plan.vinfDepMps=norm(plan.vinfDepVec);
    plan.vinfArrVec=sub(sol.v2,arr.v);
    plan.vinfArrMps=norm(plan.vinfArrVec);}
  }
  const vinf=plan.vinfDepMps,vinfHat=unit(plan.vinfDepVec);
  const h=cross(rVec,vVec),normal=unit(h);
  const eVec=sub(mul(cross(vVec,h),1/muE),mul(rVec,1/r));
  const e=norm(eVec),a=epsE<0?-muE/(2*epsE):Infinity;
  const rPeri=epsE<0?a*(1-e):r;
  const cosNu=e>1e-6?dot(eVec,rVec)/(e*r):1,vr=dot(rVec,vVec)/r;
  /* Target hyperbola: periapsis at the current periapsis
   * radius, asymptote along the Lambert v-infinity. */
  if(!prop._marsRp)prop._marsRp=Math.max(rPeri,bodies.earth[0]+150000);
  const rp=prop._marsRp;
  const eHyp=1+rp*vinf*vinf/muE;
  const nuInf=Math.acos(-1/eHyp);
  const vPeriHat=rotateAxis(vinfHat,normal,-(nuInf-Math.PI/2));
  const rPeriDir=unit(cross(vPeriHat,normal));
  /* Escape achieved: energy at target and outbound clear of
   * the perigee-burn zone. */
  /* Escape only at (near) target asymptote energy: bare
   * eps>0 proof-tested 1.4 km/s short of the Lambert
   * v-infinity, beyond cruise-correction reach. */
  if(epsE>0.85*vinf*vinf/2&&r>1.5e7&&vr>0){
   prop.guidancePhase='mars-cruise';
   prop._marsEscapeAt=s.elapsed;
   prop._marsCorrAt=undefined;
   return [0,0,0];
  }
  /* Burn only near perigee (Oberth), and never pre-perigee
   * when periapsis has decayed toward the atmosphere. For
   * the initial near-circular orbit, "perigee" is where the
   * ship crosses the required periapsis direction. */
  const align=dot(unit(rVec),rPeriDir);
  /* Wider arc than the Moon campaign: escape energy is far
   * larger and a narrow perigee arc stretches the campaign
   * over months while the departure window closes. The
   * steering feedback prices the wider arc's losses honestly
   * in fuel burned. */
  const arc=e<0.3?1.2:e<0.7?1.1:1.15;
  /* Initial alignment gate is narrow: the first burns set
   * the apsidal line, and a wide gate proof-tested at
   * +/-63 degrees left the escape asymptote tens of degrees
   * off, beyond cruise-correction reach. Alignment passes
   * every parking orbit, so waiting for it is cheap. */
  const nearPerigee=e<0.05?align>Math.cos(0.18):
   cosNu>Math.cos(arc);
  if(!nearPerigee)return [0,0,0];
  if(rPeri<bodies.earth[0]+400000&&vr<0&&e>=0.05)return [0,0,0];
  /* Prograde perigee burns (Oberth) with capped plane
   * steering toward the target periapsis velocity direction.
   * Full velocity-target feedback was proof-tested first: it
   * ratcheted periapsis up from 6,571 km to >14,000 km and
   * then gated itself off, trapping the ship in a high
   * ellipse for months. Prograde burns keep the apsidal line
   * set at campaign start; the perpendicular component
   * rotates the orbit plane toward the departure asymptote
   * plane, and residual asymptote error is closed by cruise
   * corrections. */
  const vHat=unit(vVec);
  const perp=sub(vPeriHat,mul(vHat,dot(vPeriHat,vHat)));
  const steer=add(vHat,mul(perp,0.35));
  return mul(unit(steer),1e6);
 }
 /* Heliocentric cruise: periodic Lambert re-targeting
  * against the moving Mars. Corrections keep a capture
  * reserve; warn-and-allow if the budget cannot cover both. */
 prop.guidancePhase='mars-cruise';
 if(prop._marsCorrBurning){
  if(burnTrack('_marsCorr')>=norm(prop._marsCorrDvVec||[0,0,0])-0.001){
   prop._marsCorrBurning=false;return [0,0,0];
  }
  return mul(unit(prop._marsCorrDvVec),1e6);
 }
 if(prop._marsCorrAt===undefined||
    s.elapsed-prop._marsCorrAt>
     (plan.arrivalAt-s.elapsed<30*86400?2:10)*86400){
  prop._marsCorrAt=s.elapsed;
  const availDv=(prop.ispS||300)*G0*
   Math.log((prop.dryKg+prop.fuelKg)/prop.dryKg);
  if(!plan._arrival0)plan._arrival0=plan.arrivalAt;
  let best=null;
  for(let shiftD=-10;shiftD<=10;shiftD+=5){
   const arrAt=plan.arrivalAt+shiftD*86400;
   if(Math.abs(arrAt-plan._arrival0)>45*86400)continue;
   const tof=arrAt-s.elapsed;
   if(tof<3*86400)continue;
   const arr=keplerPropagate(mars.p,marsV,muS,tof);
   /* Aim at a periapsis offset from Mars centre, not the
    * centre: centre-targeting proof-tested a 70,000 km
    * periapsis, above the capture-burn gate, and the ship
    * sailed past. Offset perpendicular to the arrival
    * asymptote sets the capture periapsis. */
   const rpT=bodies.mars[0]+MARS_CAPTURE.periAltM;
   const offDir=unit(cross(unit(plan.vinfArrVec||[1,0,0]),[0,1,0]));
   const aim=add(arr.p,mul(offDir,rpT));
   const sol=lambertTransfer(s.p,aim,tof,muS);
   if(!sol)continue;
   let dvVec=sub(sol.v1,s.v);
   /* Closed-loop refinement: Lambert is Sun-only, but the
    * flown ship feels Earth and Mars gravity too, so raw
    * Lambert corrections proof-tested ~50 m/s every ten days
    * chasing their own prediction error. Propagate the ship
    * under Sun+Earth+Mars gravity (planets two-body from
    * current state vectors) and iterate the correction to
    * zero predicted miss at the aim point. */
   /* Planet states on a 6 h grid, Hermite-interpolated
    * (metre-level, as moonPredictor): identical for every
    * refinement iteration of this shift, propagated once.
    * The ship integration itself is adaptive: fixed 6 h
    * Verlet steps through the Mars encounter (relative
    * speed ~4 km/s, step ~86 Mm) sampled Mars gravity so
    * coarsely that predicted miss was noise, the iteration
    * chased it with ~100 m/s corrections every ten days,
    * arrival epoch walked +5 d per search, and periapsis
    * missed by 10,000 km (proof). Step cap is the flown
    * integrator's own phase-error cap against Earth/Mars,
    * so prediction and flight integrate the encounter at
    * the same fidelity. */
   const nodeH=21600,nodes=Math.ceil(tof/nodeH);
   const earthGrid=[],marsGrid=[];
   for(let i=0;i<=nodes;i++){
    earthGrid.push(keplerPropagate(earth.p,earthV,muS,i*nodeH));
    marsGrid.push(keplerPropagate(mars.p,marsV,muS,i*nodeH));}
   const gridAt=(grid,tt)=>{
    const x=Math.max(0,Math.min(nodes-1e-9,tt/nodeH)),
     i=Math.floor(x),f=x-i,a=grid[i],b=grid[i+1];
    const f2=f*f,f3=f2*f;
    const h00=2*f3-3*f2+1,h10=(f3-2*f2+f)*nodeH,
     h01=-2*f3+3*f2,h11=(f3-f2)*nodeH;
    return [h00*a.p[0]+h10*a.v[0]+h01*b.p[0]+h11*b.v[0],
     h00*a.p[1]+h10*a.v[1]+h01*b.p[1]+h11*b.v[1],
     h00*a.p[2]+h10*a.v[2]+h01*b.p[2]+h11*b.v[2]];};
   const predict=(dv)=>{
    let px=s.p[0],py=s.p[1],pz=s.p[2];
    let vx=s.v[0]+dv[0],vy=s.v[1]+dv[1],vz=s.v[2]+dv[2];
    const grav=(tt)=>{
     const ep=gridAt(earthGrid,tt),mp=gridAt(marsGrid,tt);
     const r2=px*px+py*py+pz*pz,ks=-muS/(r2*Math.sqrt(r2));
     const dex=ep[0]-px,dey=ep[1]-py,dez=ep[2]-pz;
     const de2=dex*dex+dey*dey+dez*dez,
      ke=bodies.earth[1]/(de2*Math.sqrt(de2));
     const dmx=mp[0]-px,dmy=mp[1]-py,dmz=mp[2]-pz;
     const dm2=dmx*dmx+dmy*dmy+dmz*dmz,
      km=muM/(dm2*Math.sqrt(dm2));
     return [px*ks+dex*ke+dmx*km,py*ks+dey*ke+dmy*km,
      pz*ks+dez*ke+dmz*km];};
    let tt=0;
    while(tt<tof){
     const ep=gridAt(earthGrid,tt),mp=gridAt(marsGrid,tt);
     const rE=Math.max(bodies.earth[0],Math.hypot(
      px-ep[0],py-ep[1],pz-ep[2]));
     const rM=Math.max(bodies.mars[0],Math.hypot(
      px-mp[0],py-mp[1],pz-mp[2]));
     const h=Math.min(nodeH,tof-tt,
      phaseErrorStepCapS(bodies.earth[1],rE),
      phaseErrorStepCapS(muM,rM));
     const a1=grav(tt);
     px+=vx*h+a1[0]*.5*h*h;py+=vy*h+a1[1]*.5*h*h;
     pz+=vz*h+a1[2]*.5*h*h;
     tt+=h;
     const a2=grav(tt);
     vx+=(a1[0]+a2[0])*.5*h;vy+=(a1[1]+a2[1])*.5*h;
     vz+=(a1[2]+a2[2])*.5*h;
    }
    return {p:[px,py,pz],v:[vx,vy,vz]};
   };
   let pred=null,bestDvVec=dvVec,bestMiss=Infinity;
   for(let iter=0;iter<14;iter++){
    pred=predict(dvVec);
    const miss=sub(pred.p,aim),missNorm=norm(miss);
    if(missNorm<bestMiss){bestMiss=missNorm;bestDvVec=dvVec;}
    if(missNorm<200000)break;
    dvVec=sub(dvVec,mul(miss,0.55/tof));
   }
   if(bestDvVec!==dvVec){dvVec=bestDvVec;pred=predict(dvVec);}
   const vinfArr=pred?norm(sub(pred.v,arr.v)):norm(sub(sol.v2,arr.v));
   if(vinfArr>12000||norm(dvVec)>6000)continue;
   /* Penalise arrival-epoch shifts: unpenalised search
    * proof-tested repeated ~150 m/s corrections chasing
    * small capture savings by moving the arrival date. */
   const cost=norm(dvVec)+marsCaptureDv(vinfArr)+Math.abs(shiftD)*15;
   if(!best||cost<best.cost)best={dvVec,vinfArr,cost,arrAt};
  }
  if(best){
   plan.arrivalAt=best.arrAt;
   plan.vinfArrMps=best.vinfArr;
   const reserve=marsCaptureDv(best.vinfArr)+50;
   const budget=Math.max(0,availDv-reserve);
   const dvMag=Math.min(norm(best.dvVec),budget);
   prop._marsCorrDv=dvMag;
   if(dvMag>2){
    prop._marsCorrDvVec=mul(unit(best.dvVec),dvMag);
    startBurn(prop,'_marsCorr');prop._marsCorrLast=undefined;
    prop._marsCorrBurning=true;
    return mul(unit(best.dvVec),1e6);
   }
  }
 }
 return [0,0,0];
}
function finitePropulsionCmd(s,target,points){
 const prop=s.propulsion;if(!prop)return null;
 /* Fuel-exhausted return phases still need guidance calls
  * to transition tei/correction -> coast -> earth-entry;
  * returning null here stuck the phase machine through
  * entry with no parachutes (proof). */
 prop.noFuel=!(prop.fuelKg>0); /* batch54: dry ship still runs phase machine (thrust cap is 0), labels/transitions stay honest */
 const earth=points.find(b=>b.id==='earth'),moon=points.find(b=>b.id==='moon');
 if(!earth||!moon)return null;
 const shipMoonDist0=norm(sub(s.p,moon.p));
 const returnMode=prop.returnToEarth||
  (prop.guidancePhase&&prop.guidancePhase.indexOf('return-')===0)||
  prop.guidancePhase==='earth-entry'||
  (norm(sub(target.p,earth.p))<2e7&&
   (prop.guidancePhase==='lunar-orbit'||prop.guidancePhase==='arrival'||
    prop.guidancePhase==='lunar-circularise')&&
   shipMoonDist0<1.2e8);
 if(norm(sub(target.p,earth.p))<2e7&&!returnMode)return null; // Earth parking target
 /* batch98 dry guidance escape: burning phases never stick dry */
 if(prop.noFuel){
  if(prop.guidancePhase==='return-deorbit')prop.guidancePhase='return-coast';
  else if(['departure','phasing','final','rephase','transfer','arrival','lunar-circularise'].includes(prop.guidancePhase))prop.guidancePhase='coast-dry';
  if(prop.guidancePhase==='coast-dry')return [0,0,0];
 }
 /* Destination dispatch: the target point orbits the chosen
  * destination, so the body centre nearest the target names
  * it. Mars gets interplanetary guidance, not the Moon's. */
 const mars=points.find(b=>b.id==='mars');
 /* batch93 explicit destination dispatch: Jupiter/Venus/etc never
    fly Moon/Mars guidance; generic pursuit autopilot instead. */
 if(prop.destinationId&&!returnMode&&!['moon','mars','earth'].includes(prop.destinationId))return null;
 if(prop.destinationId==='mars'&&mars&&!returnMode)return marsGuidanceCmd(s,earth,mars);
 if(!prop.destinationId&&mars&&norm(sub(target.p,mars.p))<norm(sub(target.p,moon.p))&&
    norm(sub(target.p,mars.p))<norm(sub(target.p,earth.p)))
  return marsGuidanceCmd(s,earth,mars);
 const mu=bodies.earth[1],rVec=sub(s.p,earth.p),vVec=sub(s.v,earth.v||[0,0,0]);
 const r=norm(rVec),v=norm(vVec),moonVec=sub(moon.p,earth.p),moonDist=norm(moonVec);
 const shipMoonDist=norm(sub(s.p,moon.p));
 const h=cross(rVec,vVec),eVec=sub(mul(cross(vVec,h),1/mu),mul(rVec,1/r)),e=norm(eVec);
 const eps=v*v/2-mu/r,a=eps<0?-mu/(2*eps):Infinity;
 const _hN=norm(h),rPeri=eps<0?a*(1-e):_hN*_hN/(mu*(1+e)),rApo=eps<0?a*(1+e):Infinity; /* batch65: hyperbolic periapsis h^2/(mu(1+e)), not current radius */
 const epsTarget=-mu/(rPeri+0.98*moonDist); // apoapsis at the Moon
 const cosNu=e>1e-6?dot(eVec,rVec)/(e*r):1,vr=dot(rVec,vVec)/r;
 if(returnMode){
  /* Moon -> Earth return guidance. TEI is a finite prograde
   * (Moon-relative) burn at perilune, but only in a window
   * where closed-loop prediction shows the burn drops Earth
   * perigee into the entry corridor (Earth moves; the window
   * repeats roughly monthly). Then predictive corrections,
   * then entry interface hands over to the Dragon return
   * model (aero, heating proxy, drogue/main parachutes).
   * Warn-and-allow: insufficient fuel still burns what it has
   * in the best window found; physics decides. */
  const muM=bodies.moon[1],rMVec=sub(s.p,moon.p),vMVec=sub(s.v,moon.v||[0,0,0]);
  const rM=norm(rMVec),vM=norm(vMVec),vrM=dot(rMVec,vMVec)/Math.max(1,rM);
  const epsM=vM*vM/2-muM/rM;
  if(!prop.guidancePhase||prop.guidancePhase==='lunar-orbit'||
     prop.guidancePhase==='arrival'||
     prop.guidancePhase==='lunar-circularise')prop.guidancePhase='return-wait';
  if(prop.guidancePhase==='return-deorbit'){
   /* Abort return from Earth departure/phasing/parking: retrograde
      burn near apoapsis (most perigee drop per m/s) until perigee
      is inside the entry corridor, then coast to entry. */
   const periAlt=rPeri-bodies.earth[0];
   if(eps>=0){if(vr<0&&periAlt<70000){prop.guidancePhase='return-coast';return [0,0,0];}return mul(unit(vVec),-1e6);} /* batch54 hyperbolic: kill excess energy, never coast forever */
   if(periAlt<40000){prop.guidancePhase='return-coast';return [0,0,0];} /* deep-local-45 steeper deorbit: shallow gamma heat-soaked shield to 90% capacity */
   if(vr<200)return mul(unit(vVec),-1e6);
   return [0,0,0];
  }
  const burnTrack=(key)=>trackBurn(prop,key);
  if(prop.guidancePhase==='return-wait'&&epsM>0&&vrM>0&&rM>2e7){prop.guidancePhase='return-coast';prop._teiDv=prop._teiDv||1;prop._retCorrAt=undefined;return [0,0,0];} /* batch54: hyperbolic perilune pass will not recur */
  if(prop.guidancePhase==='return-wait'||prop.guidancePhase==='return-tei-armed'){
   /* Orbit maintenance while waiting for the window: keep
    * apoapsis inside the stable capture band. */
   if(epsM<0){
    const hM=cross(rMVec,vMVec),
     eMVec=sub(mul(cross(vMVec,hM),1/muM),mul(rMVec,1/rM)),eM=norm(eMVec);
    const aM=-muM/(2*epsM),apoM=aM*(1+eM);
    const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;
    /* Orbit maintenance is load-bearing: the elliptical
     * capture orbit (apoapsis ~35 Mm) decays perilune into
     * the Moon within ~3 days under Earth perturbation if
     * apoapsis is not tightened while waiting for the TEI
     * window. It burns real reserve, which is why the TEI
     * candidate grid includes near-available delta-v. */
    if(prop.guidancePhase==='return-wait'&&apoM>3.5e7&&cosNuM>Math.cos(1.2)&&prop.fuelKg>400)
     return mul(unit(vMVec),-1e6);
    /* Periapsis maintenance while waiting: Earth perturbation
     * decays the elliptical capture orbit's perilune every
     * orbit (lunar-shield proof: osculating periapsis 970 km
     * altitude at capture, 331 km after one-orbit stay,
     * below the surface by the next apoapsis; the flown ship
     * impacted the Moon ~1.8 days into return-wait and the
     * TEI predictor reported moonImpact for every candidate
     * thereafter, so no window ever armed in 90 days). The
     * lunar-orbit phase already guards perilune this way;
     * return-wait dropped the guard. Prograde at apoapsis
     * (cheapest angular momentum) until osculating periapsis
     * is back above 150 km altitude — actual perilune runs
     * ~50-100 km below the osculating value at apoapsis and
     * the predictor needs clear margin — capped at 35 m/s
     * cumulative so maintenance cannot eat the TEI reserve;
     * warn-and-allow beyond the cap, physics decides. */
    const periM=aM*(1-eM);
    if(prop.guidancePhase==='return-wait'&&
       periM<bodies.moon[0]+1.5e5&&rM>0.92*apoM&&
       cosNuM<-Math.cos(0.5)&&prop.fuelKg>250){
     if(prop._retMaintBurned===undefined){
      startBurn(prop,'_retMaint');}
     if(trackBurn(prop,'_retMaint')<35)
      return mul(unit(vMVec),1e6);
    }
   }
   /* Resonance break: capture-orbit period (~39 h) steps
    * Moon phase ~21 deg per perilune and can step over the
    * TEI window every orbit for months (proof: 150 days, no
    * entry candidate). After 12 days without a window, a
    * small retrograde perilune burn changes the period and
    * re-samples the geometry. */
   if(prop.guidancePhase==='return-wait'){
    if(prop._retWaitSince===undefined)prop._retWaitSince=s.elapsed;
    if(prop._retFirstWait===undefined)prop._retFirstWait=s.elapsed;
    if(s.elapsed-prop._retWaitSince>12*86400&&prop.fuelKg>500){
     if(vrM>=0&&rM<4e6){
      if(prop._retShapeBurned===undefined){
       startBurn(prop,'_retShape');}
      if(trackBurn(prop,'_retShape')>=14.999){
       prop._retShapeBurned=undefined;prop._retWaitSince=s.elapsed;
       return [0,0,0];}
      return mul(unit(vMVec),-1e6);
     }
     return [0,0,0];
    }
   }
   if(prop.guidancePhase==='return-tei-armed'){
    if(vrM>=0&&rM<1.6e7){prop.guidancePhase='return-tei';
     startBurn(prop,'_tei');prop._teiLast=undefined;}
    else return [0,0,0];
   }else{
    /* Window search on perilune approach. A circular lunar
     * orbit has no perilune to wait for: TEI from 100 km
     * needs ~1,136 m/s of finite burn in proof (vs ~312
     * from the elliptical capture perilune; escape alone
     * is 675 m/s and does not reach Earth entry), so the
     * candidate list extends and prediction burns
     * immediately from the current position; the flown
     * burn then starts at once, matching prediction.
     * Predicted entry gamma target -6.6 deg circular /
     * -4.6 deg elliptical (deferred-orbital TEI retune,
     * then takeover-orbital: elliptical flown gamma ran
     * 1.9-2.7 deg steeper than predicted on both round-trip
     * proofs — predictor Moon Kepler mu_E+mu_M vs the
     * prescribed-motion fixture, plus finite-burn geometry
     * — peaking 17.6 g at a -5.9 deg target; -4.6 deg
     * target flew -7.2 deg / 11.0 g lunar-shield and
     * -6.5 deg / 9.5 g on the LEO shield, corrections
     * closing the rest). */
    const hMw=cross(rMVec,vMVec),
     eMw=norm(sub(mul(cross(vMVec,hMw),1/muM),mul(rMVec,1/rM)));
    const circularWait=epsM<0&&eMw<0.08&&rM<4e6;
    const gammaTarget=circularWait?-6.6:-4.6;
    if((circularWait||(vrM<0&&rM<2e7))&&
        (prop._retCheckAt===undefined||
        s.elapsed-prop._retCheckAt>(circularWait?7200:10800))){ /* window geometry rotates ~13 deg/day and the capture orbit period (~39 h) steps Moon phase ~21 deg per perilune: 6 h cadence on a narrow inbound arc sampled one geometry per orbit and missed the window for 150 days (proof). 3 h cadence over the wider inbound arc samples several. */
     prop._retCheckAt=s.elapsed;
     const avail=(prop.ispS||300)*G0*
      Math.log((prop.dryKg+prop.fuelKg)/prop.dryKg);
     let best=null;const loByAng={},hiByAng={};
     /* Candidate grid plus near-available delta-v: when the
      * TEI need sits between grid points and the next grid
      * point exceeds available delta-v, the search found no
      * entry candidate at all and waited forever (proof:
      * avail 313 m/s, grid tried only to 290). */
     /* Burn-direction search (elliptical): prograde-only TEI
      * at perilune has no window at all for some capture
      * geometries — apsidal direction can stay locked against
      * the Earth-Moon line under Earth perturbation and
      * 150 days of waiting found no entry candidate (proof).
      * Rotating the burn in the orbital plane steers the
      * departure asymptote; real TEI targeting does the same. */
     /* Stuck search: after 8 days without a window the
      * coarse grid (angles every 0.3 rad, off-axis only at
      * 260/avail-6 m/s) is demonstrably stepping over the
      * corridor — lunar-shield round trip waited 90 days
      * with 290 m/s available and never armed TEI. Widen
      * to 0.15 rad steps to +-1.2 rad and a 30 m/s dv grid
      * at every angle; prediction cost is paid only when
      * stuck, not on the normal 3 h cadence. */
     const stuck=!circularWait&&prop._retFirstWait!==undefined&&
      s.elapsed-prop._retFirstWait>8*86400;
     const angles=circularWait?[0]:stuck?
      [0,-0.15,0.15,-0.3,0.3,-0.45,0.45,-0.6,0.6,-0.75,0.75,
       -0.9,0.9,-1.05,1.05,-1.2,1.2]:
      [0,-0.15,0.15,-0.3,0.3,-0.45,0.45,-0.6,0.6,-0.9,0.9];
     /* polish26 margin audit: the normal (non-stuck) angle grid
      * stepped 0.3 rad and armed TEI at -0.3 rad / 287.2 m/s on
      * the proven round trip; the 0.15 rad grid finds the
      * 0.15 rad / 282.3 m/s candidate in the same window,
      * +17 kg of margin at the same declaration, no other
      * phase changed. Off-axis delta-v candidates stay
      * restricted (260 / near-available) so search cost grows
      * only by the added angles. */
     let bestPerigee=null,bestPerigeeReserve=null,impactCount=0,candidateCount=0;
     for(const ang of angles)
     for(const dv of circularWait?
        [900,1000,1100,1200,avail-12]:stuck?
        [200,230,260,290,320,360,400,avail-12,avail-6,avail-3]:
        [200,260,300,340,400,avail-12,avail-6,avail-3]){
      if(dv>avail-3)continue;
      if(!stuck&&ang!==0&&dv!==260&&dv!==avail-12&&dv!==avail-6&&dv!==avail-3)continue;
      candidateCount++;
      const pred=predictEarthReturn(s,earth,moon,dv,
       {toPerilune:!circularWait,burnAngle:ang});
      if(pred.moonImpact)impactCount++;
      else{
       if(!bestPerigee||pred.perigeeAltM<bestPerigee.perigeeAltM)
        bestPerigee={dv,ang,perigeeAltM:pred.perigeeAltM,
         entry:!!pred.entry};
       if(dv<=avail-20&&(!bestPerigeeReserve||
          pred.perigeeAltM<bestPerigeeReserve.perigeeAltM))
        bestPerigeeReserve={dv,ang,perigeeAltM:pred.perigeeAltM};
      }
      if(pred.entry){
       const score=Math.abs(pred.entry.gammaDeg-gammaTarget)+dv*(circularWait?0.0002:0.003)+Math.abs(ang)*0.7;
       if(!best||score<best.score)best={dv,pred,score,ang};
       if(!hiByAng[ang]||dv<hiByAng[ang].dv)hiByAng[ang]={dv,pred};
      }else if(!pred.moonImpact&&
       (!loByAng[ang]||dv>loByAng[ang].dv))loByAng[ang]={dv,pred};
     }
     /* Entry corridor is only ~2 m/s wide in TEI delta-v:
      * bisect between the highest non-entry and lowest entry
      * candidate for the target flight-path angle. */
     const lo=best?loByAng[best.ang]:null,
      hi=best?hiByAng[best.ang]:null;
     if(lo&&hi&&hi.dv>lo.dv){
      let a=lo.dv,b=hi.dv;
      for(let i=0;i<(circularWait?14:9);i++){
       const dv=(a+b)/2;
       const pred=predictEarthReturn(s,earth,moon,dv,
        {toPerilune:!circularWait,burnAngle:best?best.ang||0:0});
       if(pred.entry){
        const score=Math.abs(pred.entry.gammaDeg-gammaTarget)+dv*(circularWait?0.0002:0.003)+Math.abs(best?best.ang||0:0)*0.7;
        if(!best||score<best.score)best={dv,pred,score,ang:best?best.ang||0:0};
        if(pred.entry.gammaDeg<gammaTarget)b=dv;else a=dv;
       }else a=dv;
      }
     }
     prop._retBest=best?{dv:best.dv,gammaDeg:best.pred.entry.gammaDeg,
      entrySpeedMps:best.pred.entry.speedMps,ang:best.ang||0}:null;
     /* Search diagnostics / fallback candidate: closest
      * predicted Earth perigee among non-impact candidates,
      * and how many candidates impacted the Moon. */
     prop._retDiag={availDv:avail,impacts:impactCount,
      candidates:candidateCount,
      bestPerigeeKm:bestPerigee?bestPerigee.perigeeAltM/1000:null,
      bestPerigeeDv:bestPerigee?bestPerigee.dv:null,
      bestPerigeeAng:bestPerigee?bestPerigee.ang:null,
      reservePerigeeKm:bestPerigeeReserve?bestPerigeeReserve.perigeeAltM/1000:null,
      reserveDv:bestPerigeeReserve?bestPerigeeReserve.dv:null};
     /* Arm gate: first entry candidate is not always worth
      * flying — an angled near-available-dv candidate armed
      * at 335 m/s / -0.6 rad (score 1.9) days before the
      * 285 m/s prograde window (score 0.7) on the 9,500 kg
      * proof, leaving 19 kg for corrections. Wait for a
      * good candidate unless it leaves correction reserve
      * or the wait is already long. */
     if(best&&best.pred.entry.gammaDeg>-9.5&&best.pred.entry.gammaDeg<-3.5&&
        (best.score<1.3||
         s.elapsed-prop._retFirstWait>14*86400)){
      prop._teiDv=best.dv;prop._teiAngle=best.ang||0;
      if(circularWait){prop.guidancePhase='return-tei';
       startBurn(prop,'_tei');prop._teiLast=undefined;
       return mul(unit(vMVec),1e6);}
      prop.guidancePhase='return-tei-armed';
      return [0,0,0];
     }
     /* TEI fallback, scored on predicted perigee: geometry
      * can align only to a ~10 Mm perigee at the delta-v
      * actually available (lunar-shield proof: best perigee
      * 9.4 Mm at 236 m/s with 248 available, no entry
      * candidate in 90 days, resonance burns draining the
      * reserve while waiting for a window that never quite
      * opens). After two weeks without a window, if a
      * candidate reserving 20 m/s for mid-course correction
      * predicts perigee under 12 Mm altitude, fly it: the
      * predictive correction search then closes the rest
      * (retrograde correction lowers perigee), verified in
      * prediction before burning. Waiting longer only
      * spends the reserve on resonance/maintenance. */
     if(!circularWait&&bestPerigeeReserve&&
        s.elapsed-prop._retFirstWait>14*86400&&
        bestPerigeeReserve.perigeeAltM<1.2e7){
      prop._teiDv=bestPerigeeReserve.dv;
      prop._teiAngle=bestPerigeeReserve.ang||0;
      prop._teiFallbackPerigeeKm=
       bestPerigeeReserve.perigeeAltM/1000;
      prop.guidancePhase='return-tei-armed';
      return [0,0,0];
     }
    }
    return [0,0,0];
   }
  }
  if(prop.guidancePhase==='return-tei'){
   if(burnTrack('_tei')>=(prop._teiDv||0)-0.001||prop.fuelKg<=0){ /* batch65 dry escape like return-correction: phase machine + entry bank still run dry */
    prop.guidancePhase='return-coast';prop._retCorrAt=undefined;
    return [0,0,0];
   }
   const hTei=cross(rMVec,vMVec);
   return mul(unit(rotateAxis(vMVec,hTei,prop._teiAngle||0)),1e6);
  }
  if(prop.guidancePhase==='return-coast'||prop.guidancePhase==='return-correction'){
   const earthAlt=r-bodies.earth[0];
   /* deep-local-41 owner deep-local-39 log: return from 174 km parking
    * entered 'earth-entry' immediately (alt<250 km, descending half of
    * every orbit), then never exited (exit needed alt>250 km) — ship
    * orbited 35 h sim in entry phase at applied warp ~20, frozen/
    * floating, chute buttons dead. Entry begins at the real entry
    * interface (~130 km) descending; above it this is return-coast. */
   if(earthAlt<130000&&vr<0){
    if(!s.returnVehicle)beginEarthReturn(s,1,prop.heatShield||'leo');
    if(s.returnVehicle){s.returnVehicle.massKg=prop.dryKg+prop.fuelKg;jettisonTrunk(s);}
    prop.guidancePhase='earth-entry';return [0,0,0];
   }
   if(prop.guidancePhase==='return-correction'){
    if(burnTrack('_retCorr')>=Math.abs(prop._retCorrDv||0)-0.001||
       prop.fuelKg<=0){
     prop.guidancePhase='return-coast';return [0,0,0];
    }
    return mul(unit(vVec),Math.sign(prop._retCorrDv)*1e6);
   }
   /* Mid-course corrections only, clear of lunar gravity:
    * near the Moon the prediction is hypersensitive and coarse
    * correction burns wrecked a good TEI trajectory (lunar-
    * shield ship, 2026-12-13: gamma swung to -20 deg in
    * prediction, fuel exhausted, skip-out). Small burns, and
    * only when the corrected prediction lands in the entry
    * corridor and the uncorrected one does not. */
   /* Gate widened for the TEI-fallback trajectory (perigee
    * ~10 Mm): correction leverage is highest early, and the
    * search still only burns when the corrected prediction
    * lands in the corridor, bisected — the hypersensitivity
    * failure was coarse unverified burns, not early ones. */
   if(prop._teiDv&&r>5e7&&shipMoonDist>5e7&&
      (prop._retCorrAt===undefined||s.elapsed-prop._retCorrAt>21600)){
    prop._retCorrAt=s.elapsed;
    const base=predictEarthReturn(s,earth,moon,0,{});
    const circCorr=prop.lunarOrbitAltKm>0;
    const gammaTarget=-6.3;
    const inCorridor=(pred)=>pred.entry&&(circCorr?
     pred.entry.gammaDeg>-6.8&&pred.entry.gammaDeg<-5.8:
     pred.entry.gammaDeg>-7.0&&pred.entry.gammaDeg<-5.4);
    const scoreOf=(pred)=>pred.entry?
     Math.abs(pred.entry.gammaDeg-gammaTarget):
     10+Math.abs(pred.perigeeAltM-65000)/50000;
    let bestDv=0,bestScore=scoreOf(base);
    /* Bisect the correction dv to the target gamma, do not
     * land on a coarse grid point at the corridor edge: the
     * old [-12..12] grid chose +8 m/s, flown gamma -6.74 deg,
     * peak 8.1 g on the circular return (proof), while the
     * entry matrix peaks <=7.4 g only at gamma >= -6.5 deg.
     * Gamma is monotone in along-track dv (prograde raises
     * perigee/shallows gamma; no-entry reads shallower than
     * target), so bracket on the grid then bisect. Trigger
     * also when the base prediction is merely off-target
     * inside the corridor (>0.25 deg), not only outside it. */
    const offTarget=!base.entry||
     Math.abs(base.entry.gammaDeg-gammaTarget)>0.25;
    if(offTarget){
     const gammaOf=(pred)=>pred.entry?pred.entry.gammaDeg:0;
     const grid=[-28,-22,-16,-12,-8,-4,-2,0,2,4,8,12,16,22,28];
     const evals=grid.map(dv=>({dv,pred:dv===0?base:
      predictEarthReturn(s,earth,moon,dv,{alongEarth:true})}));
     for(const e of evals){
      if(e.dv===0||!inCorridor(e.pred))continue;
      const sc=scoreOf(e.pred);
      if(sc<bestScore-0.1){bestScore=sc;bestDv=e.dv;}
     }
     let lo=null,hi=null;
     for(let i=1;i<evals.length;i++){
      const a=evals[i-1],b=evals[i];
      if(gammaOf(a.pred)<=gammaTarget&&
         gammaOf(b.pred)>=gammaTarget){lo=a;hi=b;break;}
     }
     if(lo&&hi)for(let i=0;i<12;i++){
      const dv=(lo.dv+hi.dv)/2;
      const pred=predictEarthReturn(s,earth,moon,dv,
       {alongEarth:true});
      const e={dv,pred};
      if(gammaOf(pred)<gammaTarget)lo=e;else hi=e;
      if(inCorridor(pred)){
       const sc=scoreOf(pred);
       if(sc<bestScore-0.1){bestScore=sc;bestDv=dv;}
      }
     }
     if(Math.abs(bestDv)<0.3)bestDv=0;
    }
    prop._retPred=base.entry?{gammaDeg:base.entry.gammaDeg,
     entrySpeedMps:base.entry.speedMps}:{perigeeAltM:base.perigeeAltM};
    /* Cap correction at available delta-v minus 1 m/s
     * reserve: an uncapped correction ran the tank dry
     * mid-burn and stuck the phase machine in
     * return-correction through entry (proof). */
    const corrAvail=(prop.ispS||300)*G0*
     Math.log((prop.dryKg+prop.fuelKg)/prop.dryKg);
    if(Math.abs(bestDv)>corrAvail-1)
     bestDv=Math.sign(bestDv)*Math.max(0,corrAvail-1);
    if(Math.abs(bestDv)<0.3)bestDv=0;
    if(bestDv!==0&&prop.fuelKg>3){
     prop._retCorrDv=bestDv;startBurn(prop,'_retCorr');
     prop._retCorrLast=undefined;prop.guidancePhase='return-correction';
     return mul(unit(vVec),Math.sign(bestDv)*1e6);
    }
   }
   return [0,0,0];
  }
  if(prop.guidancePhase==='earth-entry'){
   if(r-bodies.earth[0]>150000&&vr>0){prop.guidancePhase='return-coast';return [0,0,0];} /* deep-local-41 skip-out/still-orbiting: re-arm return, never orbit in entry phase */
   /* Apollo-style bank modulation, gentler entry (owner
    * order 2026-12-13). Constant-bank proof sweep at
    * 10,990 m/s: the <=7 g + shield-margin corridor is
    * narrow and the right bank depends on entry gamma
    * (-6.0 deg wants ~75 deg bank, -6.3 wants ~60, -6.5
    * wants ~45; lift-up skips out and cumulative re-entry
    * heat breaks even the lunar shield, neutral bank peaks
    * 8-15 g). Guidance therefore latches the bank from the
    * measured entry flight-path angle at the 120 km interface, then caps
    * load factor by rolling toward lift-up above 5.8 g
    * (deferred-orbital retune with the unified vehicle block:
    * beta 679, L/D 0.24; matrix peaks 6.5-7.4 g), and
    * rolls lift-down only on a genuine skip-out trend
    * (gamma shallower than -1.5 deg, fast, high). Proven
    * entry-only matrix: gamma -5.7..-6.5 deg peaks
    * 6.5-7.4 g with ~46-54% lunar shield remaining under
    * energy-balance ablation. The bank
    * rate limit in controlled() still applies. */
   const rv=s.returnVehicle;
   if(rv&&rv.phase==='capsule'&&!rv.bankManual){ /* batch90 manual bank latched, guidance must not overwrite */
    const gammaDeg=Math.asin(Math.max(-1,Math.min(1,vr/Math.max(1,v))))*180/Math.PI;
    const altM=r-bodies.earth[0];
    if(rv.entryBankDeg===undefined&&v>9000&&altM<122000)
     rv.entryBankDeg=Math.max(0,Math.min(105,65+(gammaDeg+6.3)*65));
    if(v<3500)rv.bankCommandRad=0;
    else{
     let bankDeg=rv.entryBankDeg===undefined?65:rv.entryBankDeg;
     if(s.load>5.8)bankDeg=Math.max(0,bankDeg-(s.load-5.8)*60);
     if(gammaDeg>-1.5&&v>6500&&altM>55000)
      bankDeg=Math.min(120,bankDeg+50);
     rv.bankCommandRad=bankDeg*Math.PI/180;
    }
   }
   return [0,0,0];
  }
  return [0,0,0];
 }
 /* Moon-plane geometry shared by departure/phasing. The
  * parking orbit plane is generally inclined to the Moon's
  * plane; an intercept is only possible once the ship's plane
  * is rotated into the Moon's, and that rotation is only
  * possible around a radius vector lying IN the Moon plane
  * (the node line). So departure perigee burns are gated to
  * node crossings: the ellipse's apsidal line then lies in
  * the Moon plane, apoapsis sits on the node line, and the
  * phasing plane-change burn at apoapsis can actually align
  * the planes. Phasing apoapsis is ~140,000 km altitude —
  * the flown optimum, reconciled (M14; an earlier comment
  * claimed 260,000 km, which the code never flew): at 140k
  * apoapsis speed is ~0.47 km/s (20 deg plane change
  * ~164 m/s, vs ~90 m/s at 260k where v_apo ~0.26 km/s),
  * but raising apoapsis 140k->260k costs ~107 m/s more
  * perigee delta-v, stretches the phasing period
  * 2.4 d -> 5.9 d (coarser Moon-phase sampling, slower
  * period-adjust), and lunar perturbation decays perigee
  * into Earth within one orbit at the higher apoapsis
  * (proof: impact ~day 17; low declarations ran dry
  * reaching it). Net delta-v is a wash; period and
  * stability decide for 140k. */
 const _moonVelVec=sub(moon.v||[0,0,0],earth.v||[0,0,0]);
 const _moonNormal=norm(_moonVelVec)>1?
  unit(cross(moonVec,_moonVelVec)):null;
 const _shipNormal=unit(h);
 let _planeAngle=0;
 if(_moonNormal){
  /* Signed plane angle (M14): acos(dot), NOT acos(|dot|).
   * The absolute value read a retrograde parking orbit
   * (normals antiparallel, 180 deg) as aligned (0 deg), so
   * node gating and plane alignment never fired and the
   * intercept geometry could never close. Retrograde now
   * reads ~180 deg: departure burns stay node-gated and the
   * phasing alignment search (signed score below) rotates
   * the plane the short way at apoapsis, where flipping a
   * plane costs ~2*v_apo ~ 0.94 km/s of honest delta-v. */
  const d=Math.max(-1,Math.min(1,dot(_shipNormal,_moonNormal)));
  _planeAngle=Math.acos(d);
  prop._planeAngleDeg=_planeAngle*180/Math.PI;
  prop._planeRetrograde=d<0;
 }
 if(!prop.guidancePhase)prop.guidancePhase=
   eps>=epsTarget?'transfer':rApo>bodies.earth[0]+1.4e8?'phasing':'departure';
 prop._departureProgress={phase:prop.guidancePhase,apoAltKm:Number.isFinite(rApo)?Math.max(0,(rApo-bodies.earth[0])/1000):null,targetApoKm:140000,planeDeg:_planeAngle*180/Math.PI,usedDvMps:prop.usedDeltaVMps||0};
 if(prop.guidancePhase==='departure'){
  /* Enter phasing at the 140,000 km apoapsis (see optimum
   * note above; 20,000 kg proof at higher apoapsis: perigee
   * decayed into Earth at 246,000 km with 495 kg left). */
  if(rApo>bodies.earth[0]+1.4e8||
     (rApo>bodies.earth[0]+1.4e8&&prop.fuelKg<1600)){
   prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;}
  /* Perigee guard during departure: at apoapsis above ~150,000
   * km lunar perturbation decays perigee below the surface
   * within one orbit (proof: Earth impact ~day 17 raising
   * toward the phasing apoapsis). A prograde burn
   * at apoapsis raises perigee cheaply — same maintenance the
   * phasing phase already flew, now also in departure.
   * The guard must arm well below the phasing apoapsis:
   * deferred-orbital departure reached apoapsis altitude
   * 136,208 km (just under the 140,000 km phasing entry)
   * with perigee decaying 198 -> 58 km during the apoapsis
   * coast, then impacted Earth on day ~17 while the old
   * rApo>200 Mm guard never fired (proof, moon-return and
   * lunar-shield both). Arm at apoapsis altitude >50,000 km
   * (lunar perturbation decay is material there and the
   * apoapsis burn is cheap) with the phasing phase's
   * 350 km perigee floor and apoapsis arc. */
  else if(rApo>bodies.earth[0]+5e7&&
      rPeri<bodies.earth[0]+350000&&cosNu<-Math.cos(0.5)&&
      prop.fuelKg>250)return maintenanceCmd(prop,s,vVec)||[0,0,0];
  else{
   /* Node-gated perigee burns throughout departure: burn
    * prograde only near a Moon-plane node crossing on the
    * perigee side, so the apsidal line stays on the node line
    * and apoapsis sits in the Moon plane for the phasing
    * plane-change burn. Gating only while the ellipse formed
    * let lunar perturbation drift the apsidal line off-node;
    * then no node crossing occurred at large r and plane
    * alignment never fired (proof: phasing 140 days, plane
    * angle growing). Burning at the node near perigee also
    * pulls a drifted perigee back toward the node. */
   const nodeArc=!_moonNormal||_planeAngle<=0.05||
    Math.abs(dot(unit(rVec),_moonNormal))<0.15; /* takeover-8 */
   const perigeeSide=_planeAngle<=0.05||e<0.1||dot(rVec,eVec)>0;
   /* Apsidal gating while the ellipse forms (M10): with J2
    * in the flown field, osculating eccentricity of a near-
    * circular equatorial orbit is a J2 artefact whose
    * perigee tracks the ship, so the perigee-arc test passed
    * continuously and departure spiralled circularly to
    * 20 Mm, burning 51 t (proof). Until a real ellipse
    * exists (tracking threshold below), burn only within
    * an arc of a fixed inertial apsidal direction chosen
    * at departure start. */
   if(!prop._apsisDir){
    /* Latch the apsidal direction ON the Moon-plane node line
     * (nearest node to the handoff radius), not on the handoff
     * radius itself. Latching to rVec deadlocked departure
     * whenever handoff sat far from a node: the apsis arc
     * (+/-0.8 rad around rVec) and the node arc then never
     * intersected, e stayed at the J2 artefact level so the
     * tracking below never re-aimed it, and the ship coasted
     * in its 178x204 km parking orbit with delta-v frozen
     * until drag decayed it into Earth (owner flight
     * 2026-12-16 takeover-4; headless repro: plane 28 deg,
     * start 90 deg from node, usedDv exactly 0, impact
     * day 3.6). The node direction is where the apsidal line
     * must lie anyway for the phasing plane change, so the
     * first burn arc is the first node crossing. Equatorial
     * planes keep the proven rVec latch. */
    if(_moonNormal&&_planeAngle>0.05){
     const nodeDir=unit(cross(_shipNormal,_moonNormal));
     prop._apsisDir=dot(nodeDir,rVec)<0?mul(nodeDir,-1):nodeDir;
    }else prop._apsisDir=unit(rVec);
   }
   /* Once a real ellipse exists, track its perigee: J2
    * apsidal precession (~15-17 deg/day in LEO) otherwise
    * rotates perigee out of the fixed arc and departure
    * stalls for weeks. The tracking threshold must sit
    * above the J2 osculating-e artefact but below the
    * eccentricity the first node-gated burns actually
    * reach: measured artefact for a circular 200 km orbit
    * is e<=0.0031 (0/20/28.6 deg), while the 20 deg
    * parking plane's first burns reached only e=0.027 —
    * under the old 0.03 threshold the fixed +x arc then
    * rejected every later perigee, including the opposite
    * node window at day ~23, and departure burned nothing
    * from day 1 to day 46 (arrival day 85). e>0.01 is
    * >3x the artefact, so perigee is real there, and
    * perigeeBurnNow's cosNu arc — not the fixed direction
    * — gates the burn, so no circular spiral returns.
    * Scoped to inclined planes: there the node gate already
    * forbids continuous burning, while equatorial departure
    * keeps its proven e>0.03 tracking (tracking from 0.01
    * equatorially re-timed the moon-return chain so the LEO
    * shield survived lunar entry — a different flight, not
    * a proven one). */
   if(e>(_planeAngle>0.05?0.01:0.03))prop._apsisDir=unit(eVec);
   const apsisArc=e>=0.1||
    dot(unit(rVec),prop._apsisDir)>Math.cos(0.8);
   if(nodeArc&&perigeeSide&&apsisArc&&
      (perigeeBurnNow(e,cosNu,rPeri,vr)||
       (_planeAngle>0.05&&e>=0.1&&r<3e7&&cosNu>0.5))){
    prop._depLastBurnAt=s.elapsed;
    return mul(unit(vVec),1e6); // perigee/node burn, prograde
   }
   /* deep-local-21 anti-stall watchdog: owner flights froze at
    * apo 268 km / dv 29 for 41 days at plane 1.0. Whatever gate
    * combination stalls, departure with fuel and apoapsis far
    * under target must burn: after 10,000 s without a burn,
    * burn prograde on the perigee half of the orbit (vr>=-200)
    * while still in Earth vicinity. Physics decides the rest. */
   if(prop._depLastBurnAt===undefined)prop._depLastBurnAt=s.elapsed;
   /* deep-local-35: watchdog was one guidance step (20 s, <1 m/s)
    * then reset its own clock — owner apo267/dv29/lastBurn2568
    * looped. Sustain the perigee-half burn up to 600 s. */
   if(prop._depWatchdogUntil!==undefined&&s.elapsed<prop._depWatchdogUntil&&
      prop.fuelKg>0&&rApo<bodies.earth[0]+1.4e8&&r<3e7&&vr>=-200&&cosNu>0.5){ /* deep-local-46 watchdog perigee-only: off-perigee sustained burns spiralled circularly and drained Moon fuel (owner apo50k dry) */
    prop._depLastBurnAt=s.elapsed;
    return mul(unit(vVec),1e6);
   }
   if(s.elapsed-prop._depLastBurnAt>2700&&prop.fuelKg>0&&
      rApo<bodies.earth[0]+1.4e8&&r<3e7&&vr>=-200){
    prop._depWatchdogUntil=s.elapsed+600;
    prop._depLastBurnAt=s.elapsed;
    return mul(unit(vVec),1e6);
   }
   return [0,0,0];
  }
 }
 if(prop.guidancePhase==='phasing'){
  if(eps>=epsTarget)prop.guidancePhase='transfer';
  else{
   /* Active phasing (owner flight 2026-12-15: passive waiting
    * held the ship in the phasing ellipse from December into
    * February). Two real problems, two real burns:
    * (1) PLANE: the parking orbit is inclined to the Moon's
    * orbital plane and nothing ever aligned it, so the
    * intercept geometry could miss by tens of thousands of km
    * forever. At phasing apoapsis the ship moves only
    * ~0.5 km/s, so rotating the plane there costs ~0.25 km/s
    * for 30 degrees — cheap, unlike parking orbit. Burn
    * toward the Moon-plane projection of the velocity.
    * (2) PERIOD: perigee passages sample the Moon's phase in
    * ~32-degree steps (2.4-day ellipse vs 13 deg/day Moon),
    * so a passive wait for a <16,000 km window can take
    * months. Search a small perigee period-adjust burn whose
    * predicted NEXT-orbit final burn meets the Moon, and fly
    * it. That is what a phasing orbit is for. */
   if(prop._phasingSince===undefined)prop._phasingSince=s.elapsed;
   const moonNormal=_moonNormal,shipNormal=_shipNormal;
   const planeAngle=_planeAngle;
   if(prop._phaseAdjustDv){
    /* Accumulate burned dv only while actually burning:
     * counting coast time cleared the adjust burn before
     * perigee ever arrived (proof: adjMiss 2,993 km repeated
     * for weeks, fuel frozen, final never triggered). */
    if(!perigeeBurnNow(e,cosNu,rPeri,vr)){
     prop._phaseAdjustLast=undefined;return [0,0,0];}
    prop._phaseAdjustLast=s.elapsed;
    if(trackBurn(prop,'_phaseAdjust')>=Math.abs(prop._phaseAdjustDv)-0.001)
     prop._phaseAdjustDv=0;
    else return mul(unit(vVec),Math.sign(prop._phaseAdjustDv)*1e6);
   }
   /* Plane + apsidal alignment by predictive search at
    * apoapsis. Fixed-direction burns proof-failed three ways:
    * velocity steering fought natural turning (2,400 kg,
    * angle worse); normal thrust at apoapsis stuck at the
    * apoapsis direction's off-plane angle (1,700 kg, stuck
    * 11 degrees); node-gated burns never fired when the
    * apsidal line sat off-node (phasing 140 days). So: at
    * apoapsis, simulate candidate 30 m/s burns (normal,
    * radial, prograde, both signs) one phasing period ahead
    * under Earth+Moon gravity, score plane angle plus
    * apoapsis off-plane angle, and fly the best. Closed-loop,
    * geometry-agnostic, budget-capped per pass. */
   if(prop._alignDir){
    prop._alignLast=s.elapsed;prop._depLastBurnAt=s.elapsed;
    if(trackBurn(prop,'_align')>=59.999)prop._alignDir=null;
    else return mul(prop._alignDir,1e6);
   }
   if(moonNormal&&planeAngle>0.05&&r>0.9*rApo&&
      cosNu<-Math.cos(0.15)&&prop.fuelKg>650&&eps<0&& /* proven reserve: alignment must not starve capture/TEI (batch13 lowering broke polish26 margin) */
      !prop._alignChecked){
    prop._alignChecked=true;
    const score=(dvVec)=>{
     /* Osculating elements immediately after the candidate
      * burn: scoring one period later drowned the burn's
      * effect in lunar-perturbation swing (proof: no candidate
      * ever beat base by the threshold, alignment never fired). */
     const vv=add(vVec,dvVec),hh=cross(rVec,vv);
     const ev=sub(mul(cross(vv,hh),1/mu),mul(rVec,1/r));
     const d=Math.max(-1,Math.min(1,
      dot(unit(hh),moonNormal)));
     const apoOff=norm(ev)>1e-6?
      Math.abs(dot(unit(ev),moonNormal)):0;
     return Math.acos(d)+0.05*apoOff; /* batch55: apoOff weight stalled alignment at 4.35deg residual, mutually unreachable with final gate */
    };
    const base=score([0,0,0]);
    let bestDir=null,bestScore=base,bestBasis=null;
    const cands=[shipNormal,mul(shipNormal,-1),
     unit(rVec),mul(unit(rVec),-1),
     unit(vVec),mul(unit(vVec),-1)];
    cands.forEach((dir,idx)=>{
     const sc=score(mul(dir,60));
     if(sc<bestScore-0.002){bestScore=sc;bestDir=dir;bestBasis=idx;} /* batch55 */
    });
    prop._alignScore=bestScore;prop._alignBase=base;
    if(bestDir){prop._alignDir=bestDir;startBurn(prop,'_align');
     prop._alignLast=undefined;return mul(bestDir,1e6);}
   }
   if(r<8e7)prop._alignChecked=false;
   /* deep-local-29 phasing anti-stall: owner deep-local-28 plane
    * 5.0deg, apo 210k, dv 3304, last burn 1.74M s ago, T+34d loop.
    * Candidate search can reject every 60 m/s burn (score threshold)
    * forever. After 5 d in phasing with plane >2.9deg, force the
    * geometric plane rotation at apoapsis: steer velocity toward
    * its Moon-plane projection, 60 m/s per pass, real fuel. */
   if(moonNormal&&planeAngle>0.05&&r>0.9*rApo&&cosNu<-Math.cos(0.15)&&
      prop.fuelKg>650&&eps<0&&!prop._alignDir&&
      s.elapsed-(prop._phasingSince??s.elapsed)>5*86400){
    const vMag=norm(vVec),proj=sub(vVec,mul(moonNormal,dot(vVec,moonNormal)));
    if(norm(proj)>1){const desired=mul(unit(proj),vMag),dv=sub(desired,vVec);
     if(norm(dv)>1){prop._alignDir=unit(dv);startBurn(prop,'_align');prop._alignLast=undefined;prop._depLastBurnAt=s.elapsed;return mul(prop._alignDir,1e6);}}
   }
   /* Perigee maintenance: lunar perturbation decays perigee
    * over successive phasing orbits; a prograde burn at
    * apoapsis raises it cheaply. Keep final-burn fuel. */
   if(rPeri<bodies.earth[0]+350000&&cosNu<-Math.cos(0.5)&&
      prop.fuelKg>700)return mul(unit(vVec),1e6);
   if(r<2e7&&vr<0&&!prop._phaseChecked){
    prop._phaseChecked=true;
    const pred=predictMoonApproach(s,earth,moon,true);
    prop._phaseMissKm=pred.dist/1000;
    const periAngle=(pred.err&&pred.moonDir&&pred.dist>0)?
     Math.acos(Math.max(-1,Math.min(1,
      -dot(unit(pred.err),pred.moonDir)))):0;
    prop._phasePeriAngleDeg=periAngle*180/Math.PI;
    if(pred.dist<1.6e7&&planeAngle<=0.05)prop.guidancePhase='final'; /* deep-local-30: owner plane11.9 apo386k dv3882 fuel0 — final perigee burns spent all fuel raising apoapsis while plane never aligned. No final until plane <=2.9deg; phasing alignment owns fuel first. */
    else if(prop.fuelKg>350&&planeAngle<0.1&&eps<0&&
     /* Period-adjust when stuck, not after 60 days (M14):
      * 30 days in phasing without a final-burn window is
      * stuck (passive Moon-phase sampling steps ~32 deg/
      * orbit and is not closing); search at most once per
      * period thereafter. Earlier triggers burned ~1 t in
      * proof to save two days — a closing geometry should
      * be left alone. */
     s.elapsed-(prop._phasingSince??s.elapsed)>(planeAngle>0.05?5:pred.dist>5e7?2:5)*86400&& /* deep-local-35: owner plane1.0 apo138866 dv3222 lastBurn163715 — aligned phasing waited 30 d before period-adjust, infinite Earth loop. Search after 2 d when miss is large, 5 d otherwise; burn only if prediction improves (below). */
     s.elapsed-(prop._phaseAdjustSearchAt??-Infinity)>
      2*Math.PI*Math.sqrt(a*a*a/mu)){
     prop._phaseAdjustSearchAt=s.elapsed;
     const period=2*Math.PI*Math.sqrt(a*a*a/mu);
     let bestDv=0,bestDist=pred.dist;
     for(const dv of(prop.fuelKg>1400?[-80,-55,-40,-25,-15,-8,-4,4,8,15,25,40,55,80]:[-15,-8,-4,4,8,15]))
      for(const orbits of[1,2]){
       const m=predictMoonApproach(s,earth,moon,true,dv,
        {finalDelayS:Math.max(0,orbits*period-3600),horizonS:24*86400});
       if(m.dist<bestDist){bestDist=m.dist;bestDv=dv;}
      }
     prop._phaseAdjustMissKm=bestDist/1000;
     if(bestDv!==0&&(bestDist<2e7||bestDist<pred.dist*0.75)){ /* batch55 fly improving adjust */
      prop._phaseAdjustDv=bestDv;startBurn(prop,'_phaseAdjust');
      prop._phaseAdjustLast=undefined;
     }
    }
   }
   if(r>3e7)prop._phaseChecked=false;
   if(prop.guidancePhase==='phasing')return [0,0,0];
  }
 }
 if(prop.guidancePhase==='final'){
  if(_planeAngle>0.05){prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;return [0,0,0];} /* deep-local-30 plane gate */
  if(rPeri<bodies.earth[0]+350000&&r<6e7&&r>0.9*rApo&&cosNu<-0.877)return mul(unit(vVec),1e6); /* batch65: apoapsis arc only */
  if(eps>=epsTarget)prop.guidancePhase='transfer';
  else if(perigeeBurnNow(e,cosNu,rPeri,vr))
    return mul(unit(vVec),1e6);
  else return [0,0,0];
 }
 if(prop.guidancePhase==='transfer'){
  if(prop._transferAt===undefined)prop._transferAt=s.elapsed;
  if(shipMoonDist<1e8)prop.guidancePhase='arrival';
  else if(eps>=0&&vr>0){return mul(unit(vVec),-1e6);} /* batch54: overshoot past Moon recaptures Earth energy, fuel decides; was coast forever at 5.99M km */
  else{
   /* Periapsis guard on a perturbed return leg. */
   if(rPeri<bodies.earth[0]+170000&&r<6e7&&vr<0)
     return mul(unit(vVec),1e6);
   /* Predictive correction while outbound: search the
    * delta-v vector (along-track / radial / normal) whose
    * propagated coast meets the Moon, then burn it.
    * Along-track alone cannot fix apsidal/cross-track error
    * from the finite final burn (proof: predicted miss
    * 2,988 km, actual perilune 5,138 km, capture failed).
    * Re-checked every few hours. */
   /* Not in the first hours after the final burn: at
    * r<80 Mm the predicted perilune is hypersensitive to
    * the finite burn arc the impulsive correction model
    * ignores, and successive 3 h corrections chased their
    * own error (45 m/s made predicted miss worse,
    * 10,522 -> 15,836 km; total correction 111 m/s on the
    * lunar-shield round trip, leaving capture avail
    * 182 m/s against TEI ~270). Beyond 80 Mm the same
    * search prices the real geometry. */
   /* polish26 margin audit: the correction gate also closed
    * at r=300 Mm, but predicted miss drifts as the ship
    * approaches (predictor Moon Kepler vs flown ephemeris):
    * on a +60 deg departure-epoch round trip the predicted
    * miss grew 2,392 -> 3,350 km through the deadband while
    * r crossed 300 Mm, no late correction fired, actual
    * perilune was 2,694 km altitude, and capture plus the
    * apoapsis periapsis-drop burn cost 394 m/s instead of
    * ~340. Corrections stay predictive and verified, so the
    * gate extends to 360 Mm (arrival phase still takes over
    * inside 100 Mm of the Moon); capture fuel at that epoch
    * 856 -> 1,044 kg, proven epoch unchanged. */
   if(r>8e7&&r<3.6e8&&vr>0&&(prop._corrAt===undefined||
       s.elapsed-prop._corrAt>10800)){
    prop._corrAt=s.elapsed;
    const base=predictMoonApproach(s,earth,moon,false);
    prop._corrBaseKm=base.dist/1000;
    /* Aim perilune for the chosen lunar orbit: elliptical
     * capture aims a 3,000 km centre miss; a circular target aims
     * perilune near that altitude (capture/circularisation
     * burns then work at the right radius, Oberth-cheap). */
    const aimDist=prop.lunarOrbitAltKm>0?
     bodies.moon[0]+Math.max(50,Math.min(2000,prop.lunarOrbitAltKm))*1000+600000
     :3000000;
    if(base.err&&(prop.lunarOrbitAltKm>0?
        (base.dist>aimDist*1.2||base.dist<aimDist*0.85):
        (base.dist>3300000||base.dist<2700000) /* aim 3,000 km centre (1,263 km altitude): lower perilune is Oberth-cheaper for capture and TEI; 6,000 km aim accepted perilune 1,563 km alt and TEI need exceeded remaining delta-v, and 3,400-3,800 km aims re-proved worse on the lunar-shield mass in takeover-orbital probes (capture avail 222-247 m/s vs 290) */)){
     /* Perilune direction in the score (elliptical only):
      * distance-only corrections rotated the miss vector
      * to a far-side perilune (135 deg from Earth-facing)
      * where no TEI window opens at available delta-v,
      * while the phasing prediction had it at 46 deg.
      * Small weight: pick the correction that fixes the
      * miss distance without wrecking return geometry. */
     const periAngleOf=(m)=>(m.err&&m.moonDir&&m.dist>0)?
      Math.acos(Math.max(-1,Math.min(1,
       -dot(unit(m.err),m.moonDir)))):0;
     const scoreOf=(m,vec)=>Math.abs(m.dist-aimDist)+
      (prop.lunarOrbitAltKm>0?0:5e5*periAngleOf(m))+
      (vec?5e4*norm(vec):0);
     let bestVec=null,bestDist=scoreOf(base,null);
     const axes=[unit(vVec),unit(rVec),unit(cross(rVec,vVec))];
     const tryVec=(vec)=>{const m=predictMoonApproach(s,earth,moon,
       false,0,{dvVec:vec});const score=scoreOf(m,vec);
       if(score<bestDist){bestDist=score;bestVec=vec;}};
     for(const ax of axes)for(const dv of[-45,-28,-16,-8,-3,3,8,16,28,45])
      tryVec(mul(ax,dv));
     if(bestVec){const dir=unit(bestVec),mag=norm(bestVec);
      for(const dv of[mag-6,mag-3,mag+3,mag+6])
       if(dv>0)tryVec(mul(dir,dv));}
     /* polish26: one coordinate-refinement pass around the
      * grid winner (+-3 m/s per axis). The axis grid plus
      * magnitude scaling cannot rotate the correction vector;
      * refinement prices the rotated candidates in the same
      * predictive score. Across six departure epochs at the
      * proven declaration capture fuel rose at five and was
      * unchanged at the proven epoch, and completed round
      * trips went 1/6 -> 4/6 (proof polish26.md). A second,
      * wider refinement pass re-rolled the proven epoch's
      * capture geometry and its TEI window never armed, so
      * refinement stays one small pass. */
     if(bestVec)for(const ax of axes)for(const dv of[-3,3])
      tryVec(add(bestVec,mul(ax,dv)));
     if(bestVec&&bestDist<scoreOf(base,null)*0.9){
      prop._corrVec=bestVec;prop._corrDv=norm(bestVec);
      startBurn(prop,'_corr');prop._corrLast=undefined;
     }
    }
   }
   if(prop._corrDv){
    prop._corrLast=s.elapsed;
    if(trackBurn(prop,'_corr')>=Math.abs(prop._corrDv)-0.001){
     prop._corrDv=0;prop._corrVec=null;}
    else return mul(unit(prop._corrVec||vVec),1e6);
   }
   /* Missed intercept: falling back with the Moon far away —
    * drop apoapsis at perigee and re-phase rather than coast
    * into a perturbed perigee. */
   if(r<1.6e8&&vr<0&&shipMoonDist>1.2e8&&s.elapsed-prop._transferAt>3*86400){
    prop.guidancePhase=rApo>bodies.earth[0]+3.2e8?'rephase':'phasing';
    prop._transferAt=undefined;
    return [0,0,0];
   }
   return [0,0,0];
  }
 }
 if(prop.guidancePhase==='rephase'){
  if(rPeri<bodies.earth[0]+170000){
   prop.guidancePhase='phasing';
   if(vr<0&&r<6e7)return mul(unit(vVec),1e6);
  }else if(rApo<=bodies.earth[0]+2.9e8)prop.guidancePhase='phasing';
  else if(cosNu>Math.cos(0.2))return mul(unit(vVec),-1e6);
  return [0,0,0];
 }
 if(prop.guidancePhase==='arrival'||prop.guidancePhase==='lunar-orbit'||
    prop.guidancePhase==='lunar-circularise'){
  const muM=bodies.moon[1],rMVec=sub(s.p,moon.p),vMVec=sub(s.v,moon.v||[0,0,0]);
  const rM=norm(rMVec),vM=norm(vMVec),epsM=vM*vM/2-muM/rM;
  const hM=cross(rMVec,vMVec),eMVec=sub(mul(cross(vMVec,hM),1/muM),mul(rMVec,1/rM)),eM=norm(eMVec);
  /* Missed intercept must not stick in 'arrival' forever
   * (headless incl-10 case: closest approach 52,827 km, then
   * months labelled arrival). Receding, unbound and far from
   * the Moon means the intercept failed — re-phase honestly. */
  if(prop.guidancePhase==='arrival'&&epsM>0&&rM>1.2e8&&
     dot(rMVec,vMVec)>0){
   prop.guidancePhase=rApo>bodies.earth[0]+3.2e8?'rephase':'phasing';
   prop._transferAt=undefined;prop._phaseChecked=false;
   return [0,0,0];
  }
  /* Selectable circular lunar orbit (owner order
   * 2026-12-13): Apollo-style altitude choice, 50-2,000 km.
   * Velocity-target feedback after elliptical capture
   * (below). Element-arc burns and continuous
   * energy/angular-momentum steering were proof-tested
   * first: arcs escaped under Earth perturbation at high
   * apoapsis, steering burned from too far out and
   * steered into the Moon. Circular costs real delta-v:
   * capture + circularisation + TEI from 100 km is
   * ~2,490 m/s after arrival vs ~490 m/s for the
   * elliptical round trip, so the panel
   * reprices the declaration honestly; warn-and-allow,
   * physics decides. Default (no target) is the
   * fuel-optimal elliptical capture, unchanged. */
  if(prop.lunarOrbitAltKm>0&&epsM<0){
   const rtM=bodies.moon[0]+
    Math.max(50,Math.min(2000,prop.lunarOrbitAltKm))*1000;
   const aM=-muM/(2*epsM),apoM=aM*(1+eM),periM=aM*(1-eM);
   /* Once achieved, coast: osculating periapsis swings
    * under Earth perturbation and chasing it burned
    * ~294 kg/day of station-keeping in proof. */
   if(prop._lunarOrbitAchieved&&prop.guidancePhase==='lunar-orbit')
    return [0,0,0];
   if(Math.abs(periM-rtM)<40000&&Math.abs(apoM-rtM)<80000&&eM<0.04){
    prop._lunarOrbitAchieved=true;
    prop.guidancePhase='lunar-orbit';return [0,0,0];}
   prop.guidancePhase='lunar-circularise';
   /* Perilune guard (anticipate-4 audit P2-4): velocity-target
    * feedback alone spiralled periapsis 104 km BELOW the surface
    * in proof after the Kepler-predictor correction. If periapsis
    * is under target and we are still far out, raise perilune
    * first (thrust away, perpendicular to velocity). */
   if(periM<rtM-20000&&rM>rtM+300000){
    const away=sub(rMVec,mul(vMVec,dot(rMVec,vMVec)/(vM*vM)));
    if(norm(away)>1)return mul(unit(away),1e6);
   }
   /* Velocity-target feedback: thrust toward local circular
    * velocity plus a bounded radial correction toward the
    * target radius. Robust across ship mass in proof
    * (element-arc burns escaped under Earth perturbation
    * at high apoapsis); the cost is honest low-thrust
    * spiral delta-v, repriced in the panel. */
   const tHat=unit(cross(unit(hM),unit(rMVec)));
   const vDes=add(mul(tHat,Math.sqrt(muM/rM)),
    mul(unit(rMVec),Math.max(-30,Math.min(30,(rtM-rM)/3000))));
   const dvVec=sub(vDes,vMVec);
   if(norm(dvVec)<3||rM>5e6)return [0,0,0];
   return mul(unit(dvVec),1e6);
  }
  if(epsM<0){
   const aM=-muM/(2*epsM),apoM=aM*(1+eM),periM=aM*(1-eM);
   /* Perilune ceiling too: accepting periapsis at 1,563 km
    * altitude left TEI need above the 295 m/s remaining and
    * return-wait never found a window (proof). TEI Oberth
    * needs a low perilune; above ~1,200 km, burn retrograde
    * at apoapsis to drop perilune first. */
   if(apoM<2.6e7&&periM>bodies.moon[0]+2e5&&
      periM<bodies.moon[0]+1.2e6){prop.guidancePhase='lunar-orbit';return [0,0,0];}
   /* In lunar orbit, coast: Earth perturbation swings
    * osculating peri/apo and chasing the capture band burned
    * 57 kg during a one-orbit stay, dropping available TEI
    * delta-v below the 283 m/s window need (proof). Only
    * impact-risk perilune is corrected. */
   if(prop.guidancePhase==='lunar-orbit'&&
      periM>bodies.moon[0]+1e5)return [0,0,0];
   const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;
   if(apoM>=2.6e7&&(eM<0.03||cosNuM>Math.cos(1.2)))
    return mul(unit(vMVec),-1e6);
   /* Periapsis-adjust burns only near apoapsis, where they
    * are cheap: the cos(1.2) arc alone fired at true anomaly
    * 113 deg (r=12.6 Mm of a 25.9 Mm apoapsis) and burned
    * 193 m/s outbound dropping perilune, vs ~40 m/s at
    * apoapsis where speed is ~0.26 km/s (proof). */
   if(periM>=bodies.moon[0]+1.2e6&&rM>0.75*apoM&&
      cosNuM<-Math.cos(0.5))
    return mul(unit(vMVec),-1e6);
   if(periM<=bodies.moon[0]+2e5&&rM>0.75*apoM&&
      cosNuM<-Math.cos(0.5))
    return mul(unit(vMVec),1e6);
   return [0,0,0];
  }
  /* Hyperbolic arrival: first raise perilune clear of the
   * surface (thrust away from the Moon, perpendicular to
   * velocity), then capture retrograde near perilune where
   * Oberth helps. Burning retrograde all the way in just
   * steers into the Moon. */
  const periM=dot(hM,hM)/(muM*(1+eM));
  const vrMIn=dot(rMVec,vMVec)/rM;
  /* Inbound only: after a high perilune pass the receding
   * trajectory is nearly radial, osculating periapsis reads
   * low, and the raise burn fired continuously outbound,
   * exhausting 8.4 t (proof). Raising perilune after
   * passage cannot change the pass that already happened.
   * Inside 35 Mm only: Moon-relative osculating periapsis
   * is meaningless far from the Moon, where Earth gravity
   * dominates the relative motion (Moon gravity exceeds
   * Earth tidal acceleration inside ~70 Mm, by 8x inside
   * 35 Mm). At arrival entry (100 Mm) it read 1,610 km
   * BELOW the surface on a trajectory whose predicted and
   * actual perilune was 1,263 km altitude, and the raise
   * burn fired 39 m/s, lifting actual perilune to
   * 3,918 km altitude; capture then cost 490 m/s instead
   * of ~270, leaving 78 m/s against a ~253 m/s TEI —
   * the elliptical round-trip fuel blocker (proof:
   * takeover-orbital probe, dry 10,030 kg). Gated to
   * 35 Mm, capture fuel is 1,239 kg, TEI 253 m/s, entry
   * 10,992 m/s at -6.1 deg, peak 6.2 g, shield 49%,
   * splashdown 7.0 m/s. A genuine impact course still
   * reads low inside 35 Mm with ~10,000 s to perilune,
   * ample for the raise burn at Dragon thrust. */
  if(vrMIn<0&&rM<3.5e7&&periM<bodies.moon[0]+400000&&
     rM>bodies.moon[0]+500000){
   const away=sub(rMVec,mul(vMVec,dot(rMVec,vMVec)/(vM*vM)));
   if(norm(away)>1)return mul(unit(away),1e6);
  }
  const vrM=dot(rMVec,vMVec)/rM;
  /* Capture burn only near perilune: at a high perilune the
   * old 45 Mm gate kept burning retrograde while receding
   * and exhausted 8.4 t without capturing (proof). Arc
   * |vr|<0.35 v (flight-path angle under ~20 deg, was
   * 0.5): off-perilune retrograde burns lower periapsis
   * and waste Oberth; narrowing saved capture delta-v
   * and left a capture geometry whose return-wait
   * maintenance was 2.9 m/s instead of 10.1, so the
   * lunar-shield round trip splashes with 25 kg and
   * 7.1 g peak instead of 1 kg and 11 g (proof). */
  if(rM<12000000&&Math.abs(vrM)<0.35*vM)
    return mul(unit(vMVec),-1e6); // capture near perilune
  return [0,0,0];
 }
 return null;
}
function step(s,dt,target,points,limit,cruise){
 if(limit===0)return coast(s,dt,points);
 /* Return guidance is prediction-driven; at coarse caller steps
  * (60 s coast) the flown trajectory diverged ~1.4 degrees of
  * entry flight-path angle from prediction and skipped out.
  * Substep return phases to <=5 s so flown matches predicted
  * at any warp. Physics fidelity, not a guidance fudge. */
 const _gp=s.propulsion?.guidancePhase;
 /* Under canopy the drag time constant is ~1 s; 5 s steps
  * oscillated around terminal velocity and read 9.2 m/s at
  * splashdown instead of the sized 6.9 m/s (proof). */
 const _canopy=s.returnVehicle&&
  (s.returnVehicle.phase==='drogue'||s.returnVehicle.phase==='main');
 const _cap=Math.min(stepCapS(s,points),_canopy?0.5:
  (_gp==='earth-entry'||(_gp&&_gp.indexOf('return-')===0))?5:Infinity);
 if(dt>_cap){
  const n=Math.ceil(dt/_cap),h=dt/n;
  for(let i=0;i<n;i++)
   step(s,h,advanceTarget(target,i*h),advancePoints(points,i*h),
    limit,cruise);
  return s;
 }
 const rel=sub(s.v,target.v);
 const finiteCmd=finitePropulsionCmd(s,target,points);
 let useControlled=false;
 for(const b of points)
  if(b.v&&b.id&&bodies[b.id]?.[2]){useControlled=true;break;}
 const g=finiteCmd&&useControlled?null:field(s.p,points);
 // Bounded autopilot thrust. It cancels only the DIFFERENTIAL gravity
 // (ship minus target): the target falls on the same field, so the
 // autopilot only corrects the relative motion and the ship keeps its
 // orbit. Cancelling the full gravity made an orbiting ship spend its
 // 1 g budget hovering instead of matching velocities, and the ship
 // stalled ~1 km from the ISS instead of arriving. Far from the target
 // (Moon, planets) gT is small, so this behaves like the old full
 // cancellation there.
 let cmd=finiteCmd;
 if(!cmd){
  const d=sub(target.p,s.p),r=norm(d),n=unit(d),
   gT=field(target.p,points);
  const speed=Math.min(cruise,
   Math.sqrt(2*limit*Math.max(0,r-1000))*.85);
  const desired=add(target.v,mul(n,speed)),
   err=sub(desired,s.v);
  cmd=sub(mul(err,1/Math.max(2,dt*4)),sub(g,gT));
 }
 // Launch-linked spacecraft have an explicit finite propulsion budget.
 // Legacy free-flight laboratory states deliberately remain unchanged.
 const prop=s.propulsion;let cap=limit;
 if(prop){
  const mass=prop.dryKg+prop.fuelKg,ve=prop.ispS*G0;
  // Constant force during a substep gives mdot=F/ve. Integrate
  // the exact rocket-equation impulse with changing mass rather
  // than treating starting mass as constant or granting free thrust.
  const maxBurn=Math.min(prop.fuelKg,prop.thrustN*dt/ve);
  const maxDv=ve*Math.log1p(maxBurn/(mass-maxBurn));
  cap=Math.max(0,Math.min(cap,maxDv/dt));
  /* Exact-dv burns shut down mid-substep: guidance only
   * re-checks burned dv at the next call, so a 5 s return
   * substep overshot an 8 m/s correction by 0.8 m/s —
   * material against a ~2 m/s entry corridor, and exactly
   * the partial-final-step the predictor already models.
   * Cap this substep's dv at the burn's remainder. */
  const gp=prop.guidancePhase;
  let remain=Infinity;
  if(gp==='return-tei'&&prop._teiDv)
   remain=prop._teiDv-(prop._teiBurned||0);
  else if(gp==='return-correction'&&prop._retCorrDv)
   remain=Math.abs(prop._retCorrDv)-(prop._retCorrBurned||0);
  else if(gp==='mars-cruise'&&prop._marsCorrBurning)
   remain=norm(prop._marsCorrDvVec||[0,0,0])-
    (prop._marsCorrBurned||0);
  else if(gp==='transfer'&&prop._corrDv)
   remain=Math.abs(prop._corrDv)-(prop._corrBurned||0);
  else if(gp==='phasing'&&prop._phaseAdjustDv)
   remain=Math.abs(prop._phaseAdjustDv)-
    (prop._phaseAdjustBurned||0);
  if(Number.isFinite(remain))
   cap=Math.min(cap,Math.max(0,remain)/dt);
 }
 const thrust=mul(cmd,Math.min(1,cap/Math.max(1e-20,norm(cmd))));
 if(prop){
  const dv=norm(thrust)*dt,mass=prop.dryKg+prop.fuelKg;
  const burned=Math.min(prop.fuelKg,mass*(-Math.expm1(-dv/(prop.ispS*G0))));
  prop.fuelKg=Math.max(0,prop.fuelKg-burned);
  prop.massKg=prop.dryKg+prop.fuelKg;
  prop.massFlowKgS=burned/dt;
  prop.actualThrustN=prop.massFlowKgS*prop.ispS*G0;
  if(prop.spacecraft==='crew-dragon'){
   globalThis.UniverseDraco?.sync(prop);
   prop.thrustUnit=dv>0?unit(thrust):null;
   const ref=points.find(b=>b.id==='earth');
   prop.jetMode=dv>0&&!prop.returnToEarth&&ref?.v&&dot(thrust,sub(s.v,ref.v))<0?'fore':'aft';
   if(s.returnVehicle&&!s.returnVehicle.kitAttached)s.returnVehicle.massKg=s.returnVehicle.trunkJettisoned?dragonReturn.massKg+prop.fuelKg:prop.massKg; /* deep-local-44 */
  }
  prop.usedDeltaVMps=(prop.usedDeltaVMps||0)+dv;
 }
 if(useControlled)controlled(s,dt,points,thrust);else{advanceSeparatedKit(s,dt,points);const acc=add(g,thrust),old=s.p;s.p=add(s.p,add(mul(s.v,dt),mul(acc,.5*dt*dt)));const acc1=add(field(s.p,advancePoints(points,dt)),thrust);s.v=add(s.v,mul(add(acc,acc1),.5*dt)); /* deep-local-40 velocity Verlet, no secular energy growth */s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));s.load=norm(thrust)/G0;s.distance+=norm(sub(s.p,old));}
 // Arrival is judged on the true relative state: propagate the target by
 // its velocity over dt. The target is frozen during the substep, so
 // comparing the ship's new position against the frozen target mixed
 // ~|v|*dt of common-mode heliocentric motion into the range — a ship
 // parked ~900 m from the ISS at ~1 m/s relative speed never "arrived"
 // (the check saw ~3 km). Thresholds unchanged: 1500 m, 30 m/s.
 var endP=add(target.p,mul(target.v,dt));
 s.arrived=norm(sub(endP,s.p))<Math.max(1500,limit*dt*dt*2)&&norm(rel)<Math.max(30,limit*dt*2);return s;
}
function entry(id,s,dt,beta=350){const a=atmosphere(id,s.h,s.v,beta),g=a.g||0;const vertical=Math.max(.1,Math.min(1,s.angle||.17));s.v=Math.max(0,s.v+(g*vertical-a.drag)*dt);s.h=Math.max(0,s.h-s.v*vertical*dt);s.elapsed+=dt;s.metrics=a;return s;}
root.UniversePhysics={G0,C,AU,bodies,add,sub,mul,norm,unit,dot,cross,gravity,density,atmosphere,field,start,step,coast,controlled,atmosphericFlow,beginEarthReturn,beginDragonXReturn,jettisonTrunk,heatShields,heatShield,commandDragonReturn,returnThermal,breakupDebris,advanceDebris,ABLATION_THRESHOLD_WM2,STRUCTURAL_LIMIT_G,commandReturnBank,liftDirection,returnAerodynamics,dragonReturn,dragonVehicle,J2,j2Accel,phaseErrorStepCapS,stepCapS,landerProfiles,landingProfile,dragonKitMass,beginPoweredLanding,commandDragonX,previewDragonXLanding,dragonXBrakingVertical,landingFrame,landingTarget,poweredLandingStep,dragonXThermalState,dragonXInterlock,updateDragonXThermal,beginPlaneChange,planeChangeCommand,predictPoweredFootprint,planLandingWindow,rotateAxis,retrogradeDeltaV,entry,orbitVelocity,predictEarthReturn,predictMoonApproach,moonPredictor,keplerPropagate,lambertTransfer,planMarsTransfer,marsCaptureDv,marsDepartureDv,marsTransferPrice,MARS_CAPTURE};
})(typeof window==='undefined'?globalThis:window);