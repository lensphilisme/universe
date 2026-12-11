/* SI units: m, s, kg. Newtonian point-mass educational flight, not certified guidance. */
(function(root){'use strict';
const G0=9.80665,C=299792458,AU=149597870700;
const bodies={
 sun:[695700000,1.32712440018e20,0,0],mercury:[2439700,2.2032e13,0,0],venus:[6051800,3.24859e14,65,15900],earth:[6371000,3.986004418e14,1.225,8500],moon:[1737400,4.9048695e12,0,0],mars:[3389500,4.282837e13,.015,11000],jupiter:[69911000,1.26686534e17,.16,27000],saturn:[58232000,3.7931187e16,.19,59500],uranus:[25362000,5.793939e15,.42,27700],neptune:[24622000,6.836529e15,.45,19700],io:[1821600,5.959916e12,0,0],europa:[1560800,3.202739e12,0,0],ganymede:[2634100,9.887834e12,0,0],callisto:[2410300,7.179289e12,0,0],titan:[2574730,8.978138e12,5.3,40000],enceladus:[252100,7.21037e9,0,0],triton:[1353400,1.4276e12,0,0],pluto:[1188300,8.696e11,0.00001,50000],charon:[606000,1.0588e11,0,0]};
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),norm=a=>Math.hypot(...a),unit=a=>mul(a,1/Math.max(1e-20,norm(a))),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function gravity(id,h){const b=bodies[id];return b?b[1]/Math.pow(b[0]+Math.max(0,h),2):null}
// Representative US Standard Atmosphere density samples (kg/m³, geometric m).
// Log interpolation; above 120 km a nominal thermosphere, not real-time space weather.
const earthDensity=[[0,1.225],[10000,.4135],[20000,.08891],[30000,.01841],[40000,.003996],[50000,.001027],[60000,.0003097],[70000,.00008283],[80000,.00001846],[90000,.000003416],[100000,5.604e-7],[120000,2.222e-8],[150000,2.076e-9],[200000,2.541e-10],[300000,1.916e-11],[400000,2.803e-12],[600000,1.137e-13],[1000000,3.019e-15]];
function density(id,h){const b=bodies[id];if(!b||!b[2])return 0;h=Math.max(0,h);if(id==='earth'){for(let i=1;i<earthDensity.length;i++){const [a,r]=earthDensity[i-1],[z,s]=earthDensity[i];if(h<=z)return r*Math.exp(Math.log(s/r)*(h-a)/(z-a));}return earthDensity.at(-1)[1]*Math.exp(-(h-1000000)/120000);}return b[2]*Math.exp(-h/b[3]);}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function atmosphericFlow(p,v,points,beta=350){let best=null;for(const b of points){if(!b.id||!bodies[b.id]?.[2]||!b.v)continue;const r=sub(p,b.p),h=norm(r)-(b.referenceRadius||b.radius),rho=density(b.id,h);if(rho<1e-18||best&&rho<=best.rho)continue;const wind=add(b.v,cross(b.omega||[0,0,0],r)),relative=sub(v,wind),speed=norm(relative);best={id:b.id,h,rho,wind,relative,up:unit(r),speed,q:.5*rho*speed*speed,drag:.5*rho*speed*speed/beta,heat:1.83e-4*Math.sqrt(rho/.8)*speed**3};}return best;}
// Operator-split gravity/thrust and quadratic drag. Drag integration is analytic
// over the frozen local density, avoiding an unstable velocity sign reversal.
// Educational Dragon-like Earth return only. Effective CdA and mass are
// illustrative, not SpaceX flight data. Deployment is latched and reefed.
const dragonReturn=Object.freeze({massKg:9500,capsuleCdA:13,drogueCdA:45,mainCdA:2300,liftToDrag:.25,maxBankRateRadS:Math.PI/12});
function returnAerodynamics(s,air,dt){
 const r=s.returnVehicle;if(!r||r.type!=='dragon-earth')return null;
 const mass=r.massKg||dragonReturn.massKg,baseArea=r.kitAttached?20:dragonReturn.capsuleCdA;
 if(!air||air.id!=='earth')return {beta:mass/baseArea,phase:r.phase};
 if(r.failure)return {beta:mass/baseArea,phase:r.phase};
 const down=dot(air.relative,air.up||[0,0,0])<0;
 if(r.phase==='capsule'&&r.chutesArmed!==false&&(r.autoChutes!==false||r.drogueRequested)&&down&&air.h<=5500&&air.speed<=180&&air.q<=12000){r.phase='drogue';r.phaseTime=0;}
 if(r.phase==='drogue'&&r.chutesArmed!==false&&(r.autoChutes!==false||r.mainRequested)&&down&&r.phaseTime>=5&&air.h<=2000&&air.speed<=80&&air.q<=3500){r.phase='main';r.phaseTime=0;}
 r.phaseTime+=dt;
 const smooth=(x)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const area=r.phase==='main'?dragonReturn.drogueCdA+(dragonReturn.mainCdA-dragonReturn.drogueCdA)*smooth(r.phaseTime/12):r.phase==='drogue'?baseArea+(dragonReturn.drogueCdA-baseArea)*smooth(r.phaseTime/5):baseArea;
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
function beginEarthReturn(s,condition=1){s.returnVehicle={type:'dragon-earth',phase:'capsule',phaseTime:0,cdA:dragonReturn.capsuleCdA,bankRad:0,bankCommandRad:0,peakG:0,heatLoadJm2:0,peakHeatWm2:0,condition:Math.max(.05,Math.min(1,Number.isFinite(condition)?condition:1)),shieldRemaining:Math.max(.05,Math.min(1,Number.isFinite(condition)?condition:1)),temperatureK:290,peakTemperatureK:290,damage:0,stain:0,glow:0,failure:null,failedAt:null};return s;}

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
 if(action==='chutes-manual'){r.autoChutes=false;r.drogueRequested=false;r.mainRequested=false;return true;}
 if(action==='chutes-arm'){r.chutesArmed=true;return true;}
 if(action==='chutes-disarm'){if(r.phase!=='capsule')return false;r.chutesArmed=false;return true;}
 if(action==='drogue'||action==='main'){
  const air=s.air;if(!r.chutesArmed||!air||air.id!=='earth'||dot(air.relative,air.up)>=0)return false;
  if(action==='drogue'&&(r.phase!=='capsule'||air.h>5500||air.speed>180||air.q>12000))return false;
  if(action==='main'&&(r.phase!=='drogue'||r.phaseTime<5||air.h>2000||air.speed>80||air.q>3500))return false;
  r.autoChutes=false;r[action==='drogue'?'drogueRequested':'mainRequested']=true;return true;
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
function returnThermal(r,heat,speed,g,dt,elapsed){
 const clamp=x=>Math.max(0,Math.min(1,x)),temp=r.temperatureK;
 // One-node radiation/conduction and persistent scorch proxy as in launch return.
 const absorbed=heat*.72,radiated=.82*5.670374419e-8*(temp**4-290**4),conducted=14*(temp-290);
 r.temperatureK=Math.max(180,Math.min(3500,temp+(absorbed-radiated-conducted)*dt/26000));
 r.peakTemperatureK=Math.max(r.peakTemperatureK,r.temperatureK);
 r.stain=clamp(r.stain+(1-r.stain)*(1-Math.exp(-(heat/1.35e8)*dt*(.3+.7*clamp((r.temperatureK-350)/650)))));
 r.damage+=dt*(heat/3.4e8+Math.max(0,r.temperatureK-1750)/250000+Math.max(0,heat-8e5)/3e8+Math.max(0,g-8)/6000);
 r.shieldRemaining=clamp(r.condition-r.damage);
 const target=clamp((Math.log10(Math.max(1,heat))-4)/1.9)*clamp((speed-800)/4500);
 r.glow+=(target-r.glow)*(1-Math.exp(-dt/1.8));
 if(r.shieldRemaining<=0&&!r.failure){r.failure='thermal-breakup';r.failedAt=elapsed;r.phase='breakup';}
}
function commandReturnBank(s,degrees){const r=s.returnVehicle;if(r?.phase!=='capsule'||!Number.isFinite(degrees))return false;r.bankCommandRad=Math.max(-90,Math.min(90,degrees))*Math.PI/180;return true;}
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
function controlled(s,dt,points,thrust=[0,0,0],beta=350){
 advanceSeparatedKit(s,dt,points);
 const aero=returnAerodynamics(s,atmosphericFlow(s.p,s.v,points,beta),dt);if(aero)beta=aero.beta;
 const old=s.p,advanced=points.map(b=>({...b,p:b.v?add(b.p,mul(b.v,dt)):b.p}));let aeroImpulse=[0,0,0];const rv=s.returnVehicle;if(rv?.phase==='capsule'){const delta=rv.bankCommandRad-rv.bankRad,cap=dt*dragonReturn.maxBankRateRadS;rv.bankRad+=Math.max(-cap,Math.min(cap,delta));}
 function damp(v,p,pts){const air=atmosphericFlow(p,v,pts,beta);if(!air)return v;const scale=1/(1+air.rho*air.speed*dt/(4*beta));let relative=mul(air.relative,scale);
 // Integrate lift as a rotation of the drag-retarded air-relative velocity:
 // lift itself does no work. Fade the illustrative hypersonic L/D to zero
 // below 500 m/s; parachutes never generate this capsule lift.
 if(rv?.phase==='capsule'&&air.id==='earth'&&air.speed>500){const dir=liftDirection(air,rv.bankRad),fade=Math.min(1,(air.speed-500)/1000),angle=dragonReturn.liftToDrag*fade*Math.log(1/scale);if(norm(dir)>.5)relative=add(mul(relative,Math.cos(angle)),mul(dir,norm(relative)*Math.sin(angle)));}
 const out=add(air.wind,relative);aeroImpulse=add(aeroImpulse,sub(out,v));return out;}
 let v=add(s.v,mul(add(field(s.p,points),thrust),dt/2));v=damp(v,s.p,points);s.p=add(s.p,mul(v,dt));v=damp(v,s.p,advanced);s.v=add(v,mul(add(field(s.p,advanced),thrust),dt/2));
 s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));s.distance+=norm(sub(s.p,old));s.load=norm(add(thrust,mul(aeroImpulse,1/Math.max(dt,1e-12))))/G0;s.air=atmosphericFlow(s.p,s.v,advanced,beta);if(s.air){s.air.beta=beta;s.air.phase=rv?.phase||'generic';}if(rv){rv.peakG=Math.max(rv.peakG,s.load);const heat=s.air?.id==='earth'?s.air.heat*Math.sqrt(.8/1.8):0;rv.heatLoadJm2+=heat*dt;rv.peakHeatWm2=Math.max(rv.peakHeatWm2,heat);returnThermal(rv,heat,s.air?.speed||0,s.load,dt,s.elapsed);if(rv.kitAttached){for(const k of ['condition','shieldRemaining','temperatureK','peakTemperatureK','damage','stain','glow','heatLoadJm2','peakHeatWm2','peakG','failure','failedAt'])rv.kitThermal[k]=rv[k];}}updateDragonXThermal(s,dt);s.arrived=false;return s;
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
 const t=l.tps||(l.tps=dragonXThermalState()),heat=(air?.heat||0)*Math.sqrt(.8/1.8),q=air?.q||0;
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
 const t=l.tps,air=s.air,heat=(air?.heat||0)*Math.sqrt(.8/1.8);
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
function atmosphere(id,h,v,beta=350){const rho=density(id,h),drag=rho*v*v/(2*beta);return {rho,drag,q:.5*rho*v*v,g:gravity(id,h),load:drag/G0,heat:rho>0?1.83e-4*Math.sqrt(rho/.8)*v*v*v:0};}
function field(p,points){let a=[0,0,0];for(const b of points){const delta=sub(b.p,p),r=Math.max(b.radius||1,norm(delta));a=add(a,mul(delta,b.mu/(r*r*r)));}return a;}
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
function coast(s,dt,points){if(s.propulsion){s.propulsion.actualThrustN=0;s.propulsion.massFlowKgS=0;s.propulsion.massKg=s.propulsion.dryKg+s.propulsion.fuelKg;}if(points.some(b=>b.v&&b.id&&bodies[b.id]?.[2]))return controlled(s,dt,points);advanceSeparatedKit(s,dt,points);const old=s.p,a=field(s.p,points);s.p=add(s.p,add(mul(s.v,dt),mul(a,.5*dt*dt)));const advanced=points.map(b=>({...b,p:b.v?add(b.p,mul(b.v,dt)):b.p})),a1=field(s.p,advanced);s.v=add(s.v,mul(add(a,a1),.5*dt));s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));s.distance+=norm(sub(s.p,old));s.load=0;s.arrived=false;return s;}
function step(s,dt,target,points,limit,cruise){
 if(limit===0)return coast(s,dt,points);
 const d=sub(target.p,s.p),r=norm(d),rel=sub(s.v,target.v),n=unit(d),g=field(s.p,points),gT=field(target.p,points);
 const speed=Math.min(cruise,Math.sqrt(2*limit*Math.max(0,r-1000))*.85);
 const desired=add(target.v,mul(n,speed)),err=sub(desired,s.v),mag=norm(err);
 // Bounded autopilot thrust. It cancels only the DIFFERENTIAL gravity
 // (ship minus target): the target falls on the same field, so the
 // autopilot only corrects the relative motion and the ship keeps its
 // orbit. Cancelling the full gravity made an orbiting ship spend its
 // 1 g budget hovering instead of matching velocities, and the ship
 // stalled ~1 km from the ISS instead of arriving. Far from the target
 // (Moon, planets) gT is small, so this behaves like the old full
 // cancellation there.
 const cmd=sub(mul(err,1/Math.max(2,dt*4)),sub(g,gT));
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
 }
 const thrust=mul(cmd,Math.min(1,cap/Math.max(1e-20,norm(cmd))));
 if(prop){
  const dv=norm(thrust)*dt,mass=prop.dryKg+prop.fuelKg;
  const burned=Math.min(prop.fuelKg,mass*(-Math.expm1(-dv/(prop.ispS*G0))));
  prop.fuelKg=Math.max(0,prop.fuelKg-burned);
  prop.massKg=prop.dryKg+prop.fuelKg;
  prop.massFlowKgS=burned/dt;
  prop.actualThrustN=prop.massFlowKgS*prop.ispS*G0;
  prop.usedDeltaVMps=(prop.usedDeltaVMps||0)+dv;
 }
 if(points.some(b=>b.v&&b.id&&bodies[b.id]?.[2]))controlled(s,dt,points,thrust);else{advanceSeparatedKit(s,dt,points);const acc=add(g,thrust),old=s.p;s.p=add(s.p,add(mul(s.v,dt),mul(acc,.5*dt*dt)));s.v=add(s.v,mul(acc,dt));s.elapsed+=dt;s.proper+=dt*Math.sqrt(Math.max(0,1-Math.min(.999999,norm(s.v)/C)**2));s.load=norm(thrust)/G0;s.distance+=norm(sub(s.p,old));}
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
root.UniversePhysics={G0,C,AU,bodies,add,sub,mul,norm,unit,dot,gravity,density,atmosphere,field,start,step,coast,controlled,atmosphericFlow,beginEarthReturn,beginDragonXReturn,commandDragonReturn,returnThermal,commandReturnBank,liftDirection,returnAerodynamics,dragonReturn,landerProfiles,landingProfile,dragonKitMass,beginPoweredLanding,commandDragonX,previewDragonXLanding,dragonXBrakingVertical,landingFrame,landingTarget,poweredLandingStep,dragonXThermalState,dragonXInterlock,updateDragonXThermal,beginPlaneChange,planeChangeCommand,predictPoweredFootprint,planLandingWindow,rotateAxis,retrogradeDeltaV,entry,orbitVelocity};
})(typeof window==='undefined'?globalThis:window);