/* deep-local-77: Simulation-only guidance/return/landing extracted
 * verbatim from universe-physics.js (core). Registers hooks into the
 * core integrator and augments UniversePhysics with guidance exports.
 * Observation never loads this file. */
(function(root){'use strict';
root.UniversePhysics._registerGuidance(function(core){
const {G0,C,AU,bodies,add,sub,mul,norm,unit,dot,cross,gravity,density,atmosphere,field,fieldInto,atmosphericFlowInto,_makeFlowScratch,J2,j2AccelInto,phaseErrorStepCapS,stepCapS,advancePoints,advanceTarget,start,controlled,orbitVelocity,_ZERO_THRUST}=core;
const _KIT_THERMAL_KEYS=['condition','shieldRemaining','temperatureK','peakTemperatureK','damage','stain','glow','heatLoadJm2','peakHeatWm2','peakG','failure','failedAt'];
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
 drogueCdA:62,mainCdA:3400,drogueCount:2,mainCount:4, /* moon210: two drogues, four mains (Crew Dragon Mk3); CdA above is the combined area */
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
/* deep-local-97: own-property — heatShield('constructor')
 * returned the inherited Object, so beginEarthReturn built a
 * shield with undefined id/ablative/capacity (NaN shield). */
function heatShield(id){return Object.prototype.hasOwnProperty.call(heatShields,id)?heatShields[id]:heatShields.leo;}
/*242 laneF designer pricing only: entry heat load the fitted
 * shield must absorb on Earth return, from the integrated
 * loads above (LEO entry ~200 MJ/m2, lunar return ~420).
 * Mars/other returns are not priced here — load null, never
 * invented; the designer warns unpriced. Warn-and-allow. */
function entryHeatPrice(destination,shieldId){
 const sh=heatShield(shieldId);
 const loadMJm2=destination==='moon'?420
  :destination==='earth'||destination==='manual'?200:null;
 const capacityMJm2=sh.capacityJm2/1e6;
 return {destination:typeof destination==='string'?destination.slice(0,64):null,
  shieldId:sh.id,loadMJm2,capacityMJm2,
  usedFrac:loadMJm2==null?null:loadMJm2/capacityMJm2,
  marginMJm2:loadMJm2==null?null:capacityMJm2-loadMJm2,
  survives:loadMJm2==null?null:loadMJm2<=capacityMJm2,
  entrySpeedKms:destination==='moon'?11.0
   :destination==='earth'||destination==='manual'?7.8:null};}

const _smooth01=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};

/* deep-local-153 canonical component state. Guidance/Return commands
 * never enable the atmosphere: assemblies exist from propulsion state
 * creation and are stepped from the measured air sample in every
 * phase, including a failed-orbit descent with no Return press. */
const Components=root.UniverseComponents||
 (typeof require==='function'?require('./universe-components.js'):null);
const EntryAero=root.UniverseEntryAero|| /*161*/
 (typeof require==='function'?require('./universe-entry-aero.js'):null);
function _componentSummarySource(s){
 return s?.componentSummaries||s?.propulsion?.componentSummaries||
  s?.returnVehicle?.componentSummaries||null;
}
function ensureComponentAssemblies(s){
 if(!s||typeof s!=='object'||!Components)return null;
 if(!s.componentAssemblies)s.componentAssemblies={separated:[]};
 const box=s.componentAssemblies,summaries=_componentSummarySource(s);
 const shield=heatShield(s.returnVehicle?.shield||
  s.propulsion?.heatShield||s.propulsion?.shieldId||'leo');
 const make=(key,kind,id,opts)=>{
  if(!box[key]||box[key].kind!==kind){
   box[key]=Components.createAssembly(kind,id,opts);
   if(summaries?.[key])Components.restoreSummary(box[key],summaries[key]);
  }
  return box[key];
 };
 make('capsule','capsule','capsule',
  {shieldKg:shield.ablativeKg,shieldCapacityJm2:shield.capacityJm2});
 make('trunk','trunk','trunk');
 if(s.propulsion?.spacecraft==='dragon-sm'||
    s.propulsion?.spacecraft==='orion-esm'||summaries?.service)
  make('service','service','service');
 if(summaries?.stage2&&!box.stage2){
  box.stage2=Components.createAssembly('stage2','stage2');
  Components.restoreSummary(box.stage2,summaries.stage2);
  box.stage2.state=summaries.stage2.state||'separated';
 }
 if(!Array.isArray(box.separated))box.separated=[];
 if(!box.separated.length&&Array.isArray(summaries?.separated)){
  for(const saved of summaries.separated.slice(0,24)){
   const kind=['trunk','service','stage2','core','debris'].includes(saved.kind)?saved.kind:'debris';
   const assembly=Components.createAssembly(kind,saved.id||kind);
   if(saved.components)Components.restoreSummary(assembly,saved.components);
   box.separated.push({id:saved.id||kind,kind,assembly,
    positionM:saved.positionM?.slice(),velocityMps:saved.velocityMps?.slice(),
    massKg:saved.massKg,beta:saved.beta,cdA:saved.cdA,
    axisM:saved.axisM?.slice(),attachedOffsetM:saved.attachedOffsetM?.slice(),
    angularVelocityRadS:saved.angularVelocityRadS?.slice(),
    quaternion:saved.quaternion?.slice(),
    aoaDeg:saved.aoaDeg,loadG:saved.loadG,air:saved.air||null,
    phase:saved.phase||'falling',ageS:0});
  }
 }
 if(s.propulsion){
  s.propulsion.capsuleAssembly=box.capsule;
  if(root.UniverseDraco?.ensureState)
   root.UniverseDraco.ensureState(s.propulsion);
 }
 if(s.returnVehicle)s.returnVehicle.componentAssemblies=box;
 return box;
}
function componentSummaries(s){
 const box=ensureComponentAssemblies(s);if(!box||!Components)return null;
 const out={};
 for(const key of ['capsule','trunk','stage2','service','core'])
  if(box[key])out[key]=Components.summary(box[key]);
 out.separated=(box.separated||[]).slice(0,24).map(b=>({
  id:b.id,kind:b.kind,phase:b.phase,massKg:b.massKg,beta:b.beta,
  cdA:b.cdA,aoaDeg:b.aoaDeg,loadG:b.loadG,air:b.air?{...b.air}:null,
  axisM:b.axisM?.slice(),attachedOffsetM:b.attachedOffsetM?.slice(),
  angularVelocityRadS:b.angularVelocityRadS?.slice(),
  quaternion:b.quaternion?.slice(),
  positionM:b.positionM?.slice(),velocityMps:b.velocityMps?.slice(),
  components:b.assembly?Components.summary(b.assembly):null}));
 return out;
}
function _envFromAir(s,air,orientation,aoaDeg,contact=false){
 return {altitudeM:air?.h??1e9,densityKgM3:air?.rho||0,
  speedMps:air?.speed||0,qPa:air?.q||0,heatWm2:air?.heat||0,
  loadG:Number.isFinite(s?.load)?s.load:0,aoaDeg,
  orientation,propellantKg:s?.propulsion?.fuelKg||0,
  ventingKgS:s?.propulsion?.ventingKgS||0,contact,
  waterContact:!!(s?.waterContact||s?.returnVehicle?.waterContact)};
}
function stepComponentAssemblies(s,dt,points){
 if(!s||!Number.isFinite(dt)||dt<=0||!Components)return null;
 const box=ensureComponentAssemblies(s);if(!box)return null;
 let air=s.air&&Number.isFinite(s.air.h)?s.air:null;
 if(!air&&Array.isArray(points)){
  const flow=_makeFlowScratch();
  air=atmosphericFlowInto(s.p,s.v,points,shipBeta(s),flow);
  if(air)air={...air,relative:air.relative.slice(),up:air.up.slice()};
 }
 const rv=s.returnVehicle;
 const descending=air?.relative&&air?.up?dot(air.relative,air.up)<0:false;
 /*197a: app clearance contact (ellipsoid+DEM) can fire while
  * air.h vs the 6371 km reference radius is still ~1.2 km over
  * terrain; that actual contact must drive canopy collapse/
  * float, not wait for air.h<=0 which the stop pin prevents. */
 const contact=!!(rv?.surfaceContact||(air&&air.id==='earth'&&air.h<=0&&air.speed<=15));
 const capsuleOrientation=rv?.phase==='drogue'||rv?.phase==='main'?'axial':
  air&&air.speed>500&&descending?'shield':'axial';
 /* integrate229 daylight/AoA producer (visual229c gap): the
  * return visual's earthshine fill stayed at night level in
  * daylight because no snapshot carried daylight01/sunDotUp,
  * and AoA/orientation were hardcoded shield/12 downstream.
  * Sun direction from the gravity points when present (sun and
  * earth centres), else heliocentric state (Sun ~origin);
  * up is the air radial. Pure function of live state. */
 if(rv){
  rv.orientation=contact?'axial':capsuleOrientation;
  rv.aoaDeg=contact?0:capsuleOrientation==='shield'?12:8;
  let _sunDir=null;
  if(Array.isArray(points)){
   const _sp=points.find(b=>b?.id==='sun'&&b.p),_ep=points.find(b=>b?.id==='earth'&&b.p);
   if(_sp&&_ep)_sunDir=[_sp.p[0]-_ep.p[0],_sp.p[1]-_ep.p[1],_sp.p[2]-_ep.p[2]];
  }
  if(!_sunDir&&Array.isArray(s.p)&&Math.hypot(s.p[0],s.p[1],s.p[2])>1e10)
   _sunDir=[-s.p[0],-s.p[1],-s.p[2]];
  if(_sunDir&&air?.up){
   const _sl=Math.hypot(_sunDir[0],_sunDir[1],_sunDir[2])||1;
   rv.sunDotUp=Math.max(-1,Math.min(1,
    (_sunDir[0]*air.up[0]+_sunDir[1]*air.up[1]+_sunDir[2]*air.up[2])/_sl));
   rv.daylight01=Math.max(0,Math.min(1,(rv.sunDotUp+.12)/.35));
  }
 }
 Components.stepAssembly(box.capsule,
  _envFromAir(s,air,capsuleOrientation,
   capsuleOrientation==='shield'?12:8,contact),dt);
 if(box.trunk&&!rv?.trunkJettisoned&&!box.trunk.detachedBody)
  Components.stepAssembly(box.trunk,
   _envFromAir(s,air,air&&air.speed>2500&&descending?'tumbling':'axial',
    air&&air.speed>2500&&descending?62:8,contact),dt);
 if(box.service&&!box.service.detachedBody)
  Components.stepAssembly(box.service,
   _envFromAir(s,air,air&&air.speed>2500&&descending?'tumbling':'axial',
    air&&air.speed>2500&&descending?62:8,contact),dt);
 if(box.stage2?.state==='attached')
  Components.stepAssembly(box.stage2,
   _envFromAir(s,air,air&&air.speed>2500&&descending?'tumbling':'axial',
    air&&air.speed>2500&&descending?62:8,contact),dt);
 /* Feed/tank rupture honestly drains the shared Dragon inventory. */
 const leak=(box.capsule.byId.feed?.leakKgS||0)+
  (box.service?.byId.feed?.leakKgS||0)+
  (box.service?.byId.tank?.leakKgS||0);
 if(s.propulsion&&leak>0){
  const lost=Math.min(Math.max(0,s.propulsion.fuelKg||0),leak*dt);
  s.propulsion.fuelKg-=lost;
  s.propulsion.leakedKg=(s.propulsion.leakedKg||0)+lost;
  if(root.UniverseDraco?.sync)root.UniverseDraco.sync(s.propulsion);
 }
 if(rv){
  rv.canopyCollapse=box.capsule.canopyCollapse||0;
  rv.floating=!!box.capsule.floating;
  rv.contactAgeS=box.capsule.contactAgeS||0;
  rv.componentGlow=box.capsule.glow;rv.componentChar=box.capsule.char;
  if(EntryAero)rv.canopy=EntryAero.canopyState({phase:rv.phase,phaseTimeS:rv.phaseTime,
   qPa:air?.q,speedMps:air?.speed, /* entry224 breathing from flow speed */canopyCollapse:rv.canopyCollapse,floating:rv.floating,
   contactAgeS:rv.contactAgeS,contact,elapsedS:s.elapsed,
   destroyed:rv.drogueDestroyed&&rv.mainDestroyed}); /*161 inflation/collapse/slack/float*/
  if(!rv.failure&&(box.capsule.failed||
      box.capsule.byId['heat-shield']?.destroyed)){
   rv.failure=box.capsule.failed?'component-'+box.capsule.failure:
    'thermal-breakup';rv.failedAt=s.elapsed;rv.destroyed=true;
   if(!rv.debris)rv.debris=breakupDebris(s.p,s.v,
    rv.massKg||dragonReturn.massKg,s.elapsed);
  }
  if(box.trunk?.failed&&!rv.trunkJettisoned)jettisonTrunk(s);
 }
 if(s.propulsion){
  const ambient=Components.ambient(air?.h??1e9).pressurePa;
  if(s.propulsion.spacecraft==='crew-dragon'&&
     root.UniverseDraco?.capability){
   s.propulsion.availableThrustN=
    root.UniverseDraco.capability(s.propulsion,'aft',ambient)
     .actualThrustN;
  }else if(box.service){
   const eng=box.service.byId['main-engine'];
   s.propulsion.availableThrustN=(s.propulsion.thrustN||0)*
    (eng?.shutdown||eng?.destroyed?0:
     Math.max(0,Math.min(1,(eng?.health-.22)/.78||0)));
  }
 }
 const summaries=componentSummaries(s);
 s.componentSummaries=summaries;
 if(rv)rv.componentSummaries=summaries;
 if(s.propulsion)s.propulsion.componentSummaries=summaries;
 return box;
}
/* root258 one separated-body physics law for trunk, service
 * module, stage 2, cores and fragments: every detached body
 * carries its own axis + angular velocity, and each step reads
 * ITS live air (density/q/heat from its own position/velocity),
 * prices drag from its live angle of attack (axial vs side CdA),
 * load from q*CdA/m, heating scaled by its nose radius, and
 * aero torque/damping from q, side area, length and inertia.
 * stabilityM is the signed centre-of-pressure offset: negative
 * bodies (trunk/service/stage2, engines-heavy core) tip away
 * from nose-first toward tumble/engines-first; nothing rotates
 * on a clock. Dimensions are the real vehicle dimensions. */
const SEPARATED_BODY258=Object.freeze({
 trunk:{lengthM:3.7,diameterM:3.7,axialCdA:12,sideCd:1.1,
  noseRadiusM:1.85,stabilityM:-0.25},
 service:{lengthM:4.0,diameterM:5.2,axialCdA:21,sideCd:1.1,
  noseRadiusM:2.6,stabilityM:-0.5},
 stage2:{lengthM:13.8,diameterM:3.7,axialCdA:3.2,sideCd:1.1,
  noseRadiusM:1.85,stabilityM:-0.8},
 core:{lengthM:42.6,diameterM:3.7,axialCdA:3.8,sideCd:1.1,
  noseRadiusM:1.85,stabilityM:-2.5},
 debris:{lengthM:2,diameterM:2,axialCdA:3,sideCd:1.15,
  noseRadiusM:1,stabilityM:-0.2}});
function separatedBodySpec258(kind){
 return SEPARATED_BODY258[kind]||SEPARATED_BODY258.debris;}
function separatedCdA258(kind,aoaDeg){
 const sp=separatedBodySpec258(kind);
 const side=sp.sideCd*sp.lengthM*sp.diameterM;
 const s=Math.sin(Math.max(0,Math.min(180,
  Number.isFinite(aoaDeg)?aoaDeg:62))*Math.PI/180);
 return sp.axialCdA+(side-sp.axialCdA)*s*s;}
function _unit258(v,fallback){
 const n=v?Math.hypot(v[0],v[1],v[2]):0;
 return n>1e-9&&Number.isFinite(n)?[v[0]/n,v[1]/n,v[2]/n]
  :(fallback?fallback.slice():[0,1,0]);}
function addSeparatedComponentBody(s,kind,assembly,positionM,velocityMps,massKg,beta,opts){
 const box=ensureComponentAssemblies(s);if(!box)return null;
 if(box.separated.length>=24)return null;
 const sp=separatedBodySpec258(kind);
 const axisM=_unit258(opts?.axisM,[0,1,0]);
 const body={id:kind+'-'+box.separated.length,kind,assembly,
  positionM:positionM?.slice(),velocityMps:velocityMps?.slice(),
  massKg,beta:beta||massKg/sp.axialCdA,cdA:massKg/(beta||massKg/sp.axialCdA),
  axisM,attachedOffsetM:Array.isArray(opts?.attachedOffsetM)?opts.attachedOffsetM.slice():[0,0,0],angularVelocityRadS:Array.isArray(opts?.angularVelocityRadS)?
   opts.angularVelocityRadS.slice():[0,0,0],
  quaternion:[0,0,0,1],aoaDeg:0,loadG:0,air:null,
  phase:'falling',ageS:0};
 box.separated.push(body);return body;
}
/* Advance one body's rotation from live aero conditions.
 * Returns {aoaDeg,cdA,loadG,heatWm2} for drag/heating pricing. */
function stepSeparatedRotation258(b,air,h){
 const sp=separatedBodySpec258(b.kind);
 if(!Array.isArray(b.axisM))b.axisM=_unit258(air?.relative,[0,1,0]);
 if(!Array.isArray(b.angularVelocityRadS))b.angularVelocityRadS=[0,0,0];
 if(!Array.isArray(b.quaternion))b.quaternion=[0,0,0,1];
 const flow=_unit258(air?.relative,b.axisM);
 const cosA=Math.max(-1,Math.min(1,dot(b.axisM,flow)));
 const aoaDeg=Math.acos(cosA)*180/Math.PI;
 const cdA=separatedCdA258(b.kind,aoaDeg);
 const q=Number.isFinite(air?.q)?Math.max(0,air.q):0;
 const mass=Number.isFinite(b.massKg)&&b.massKg>0?b.massKg:1;
 const inertia=Math.max(1,mass*(sp.lengthM*sp.lengthM+
  sp.diameterM*sp.diameterM)/12);
 if(q>0&&h>0){
  const sideCdA=sp.sideCd*sp.lengthM*sp.diameterM;
  const torque=cross(b.axisM,flow);
  const k=q*sideCdA*sp.stabilityM/inertia;
  /* Rotational damping: side force at the ends opposes spin. */
  const damp=0.5*q*sideCdA*sp.lengthM*sp.lengthM/inertia;
  const om=b.angularVelocityRadS;
  const omAxial=dot(om,b.axisM);
  for(let i=0;i<3;i++){
   const omPerp=om[i]-b.axisM[i]*omAxial;
   om[i]+=h*(torque[i]*k-damp*omPerp);
  }
  const omN=Math.hypot(om[0],om[1],om[2]);
  if(omN>2)for(let i=0;i<3;i++)om[i]*=2/omN;
 }
 if(h>0){
  const om=b.angularVelocityRadS;
  const dAxis=cross(om,b.axisM);
  b.axisM=_unit258([b.axisM[0]+dAxis[0]*h,
   b.axisM[1]+dAxis[1]*h,b.axisM[2]+dAxis[2]*h],b.axisM);
  /* dq/dt = 0.5 * omega_quat * q (world-frame omega). */
  const [qx,qy,qz,qw]=b.quaternion;
  const dqx=.5*(om[0]*qw+om[1]*qz-om[2]*qy);
  const dqy=.5*(-om[0]*qz+om[1]*qw+om[2]*qx);
  const dqz=.5*(om[0]*qy-om[1]*qx+om[2]*qw);
  const dqw=.5*(-om[0]*qx-om[1]*qy-om[2]*qz);
  const nq=[qx+dqx*h,qy+dqy*h,qz+dqz*h,qw+dqw*h];
  const nn=Math.hypot(nq[0],nq[1],nq[2],nq[3])||1;
  b.quaternion=nq.map(v=>v/nn);
 }
 b.aoaDeg=aoaDeg;
 if(!b.preserveBeta258){b.cdA=cdA;b.beta=mass/cdA;}
 b.loadG=q*(b.cdA||cdA)/(mass*G0);
 const heat=(Number.isFinite(air?.heat)?Math.max(0,air.heat):0)*
  Math.sqrt(1.8/sp.noseRadiusM);
 b.air=air?{altitudeM:air.h,densityKgM3:air.rho,speedMps:air.speed,
  qPa:q,heatWm2:heat,aoaDeg,loadG:b.loadG}:null;
 return {aoaDeg,cdA:b.cdA||cdA,loadG:b.loadG,heatWm2:heat};
}
function advanceSeparatedComponentBodies(s,dt,points){
 const box=s?.componentAssemblies;if(!box||!Array.isArray(points))return;
 for(const b of box.separated||[]){
  if(b.phase!=='falling'||!b.positionM||!b.velocityMps)continue;
  let remaining=Math.min(dt,3600),offset=0;
  while(remaining>1e-9&&b.phase==='falling'){
   const flow=_makeFlowScratch();
   const air0=atmosphericFlowInto(b.positionM,b.velocityMps,
    advancePoints(points,offset,6),b.beta,flow);
   const airCopy=air0?{...air0,relative:air0.relative.slice(),
    up:air0.up.slice()}:null;
   /* root258: substep tightens under real dynamic pressure so
    * rotation/drag/heating track live conditions, not 1 s lumps. */
   const h=Math.min(remaining,(airCopy?.q||0)>1000?0.25:1);
   const pts=advancePoints(points,offset,6);
   const ptsEnd=advancePoints(points,offset+h,7);
   const rot=stepSeparatedRotation258(b,airCopy,h);
   /* root261 leapfrog, same law as kit/debris/capsule: Euler
    * (v+=g*h then p+=v*h) dropped the trunk an extra 0.5*g*h^2
    * every step — a fake -4.6 m/s radial drift in orbit, trunk
    * sinking below the capsule instead of trailing behind it. */
   fieldInto(b.positionM,pts,_kitField);
   _kitV[0]=b.velocityMps[0]+_kitField[0]*(h/2);
   _kitV[1]=b.velocityMps[1]+_kitField[1]*(h/2);
   _kitV[2]=b.velocityMps[2]+_kitField[2]*(h/2);
   _dragInto(b.positionM,_kitV,pts,b.beta,h,flow);
   b.positionM=[b.positionM[0]+_kitV[0]*h,
    b.positionM[1]+_kitV[1]*h,b.positionM[2]+_kitV[2]*h];
   _dragInto(b.positionM,_kitV,ptsEnd,b.beta,h,flow);
   fieldInto(b.positionM,ptsEnd,_kitField);
   b.velocityMps=[_kitV[0]+_kitField[0]*(h/2),
    _kitV[1]+_kitField[1]*(h/2),_kitV[2]+_kitField[2]*(h/2)];
   if(b.assembly&&Components)Components.stepAssembly(b.assembly,
    {altitudeM:airCopy?.h??1e9,densityKgM3:airCopy?.rho||0,
     speedMps:airCopy?.speed||0,qPa:airCopy?.q||0,
     heatWm2:rot.heatWm2,loadG:rot.loadG,aoaDeg:rot.aoaDeg,
     orientation:rot.aoaDeg<20||rot.aoaDeg>160?'axial':'tumbling'},h);
   if(b.assembly?.failed&&(airCopy?.h??1e9)>3000)b.phase='burned';
   for(const body of ptsEnd){
    if(!body?.p||!(body.radius>0))continue;
    const dx=b.positionM[0]-body.p[0],dy=b.positionM[1]-body.p[1],
     dz=b.positionM[2]-body.p[2],r=Math.hypot(dx,dy,dz);
    const rad=body.referenceRadius||body.radius;
    if(r<=rad){
     b.positionM=[body.p[0]+dx/(r||1)*rad,body.p[1]+dy/(r||1)*rad,
      body.p[2]+dz/(r||1)*rad];b.phase='impact';break;
    }
   }
   b.ageS+=h;offset+=h;remaining-=h;
  }
 }
}
function returnAerodynamicsInto(s,air,dt,out){
 const r=s&&s.returnVehicle;if(!r||r.type!=='dragon-earth'||!out)return null; /* deep-local-101 */
 /* deep-local-101: dt NaN/negative poisoned phaseTime (reef
  * area NaN, beta NaN); a negative/NaN mass priced negative
  * beta (anti-drag). Invalid dt advances no reef clock. */
 if(!Number.isFinite(dt)||dt<0)dt=0;
 if(!Number.isFinite(r.phaseTime)||r.phaseTime<0)r.phaseTime=0;
 const mass=Number.isFinite(r.massKg)&&r.massKg>0?r.massKg:dragonReturn.massKg,baseArea=r.kitAttached?20:dragonReturn.capsuleCdA;
 /* deep-local-96: vacuum (air null) loads no canopy — phase
  * is preserved untouched. A non-Earth atmosphere still
  * drags on a deployed canopy and can destroy it over its
  * envelope; only deployment sequencing stays Earth-gated
  * below. Previously any non-Earth air returned capsule
  * beta, so a canopy carried to Mars was drag-free and
  * indestructible there. */
 if(!air){out.beta=mass/baseArea;out.phase=r.phase;return out;}
 /* After breakup the tracked point mass is the largest fragment,
  * not the intact capsule: its beta is the fragment's, so the
  * wreck decelerates and falls like debris. */
 if(r.failure){out.beta=r.debris?.largestBeta||mass/baseArea;out.phase=r.phase;return out;}
 const down=(air.up&&air.relative?dot(air.relative,air.up):0)<0;
 /* deep-local-101: NaN speed/q/h comparisons are all false, so
  * a poisoned air state neither destroyed nor deployed a
  * canopy and beta still priced it; below-surface air deployed
  * auto canopies underground. Envelope reads need finite
  * speed/q and a non-negative altitude. */
 const airOk=Number.isFinite(air.speed)&&air.speed>=0&&Number.isFinite(air.q)&&air.q>=0;
 const clearance=air.h-(r.fromMars&&Number.isFinite(r.terrainElevationM)?Math.max(0,r.terrainElevationM):0);
 const aboveGround=!Number.isFinite(air.h)||clearance>=0;
 /* Flight-route audit: a canopy actually deployed and then
  * flown over its speed/q cap (departure burn under canopy,
  * retarget with the canopy still out) was indestructible in
  * this solver — drogueDestroyed/mainDestroyed were only ever
  * set by the app's instant retarget click, never by physics.
  * Over-cap now destroys that canopy and returns to capsule
  * phase; the other canopy can still deploy in its envelope.
  * Nominal descent never reaches this: drogue terminal
  * q ~1.5 kPa, main terminal q ~0.03 kPa, both far under cap,
  * and deployment itself is gated at/below the caps.
  * deep-local-96: this is now the ONLY canopy-destruction
  * path — the app retarget click no longer destroys either
  * canopy; it warns and lets this solver evolve the state
  * (canopy drag via beta below, destruction at the actual
  * speed/q crossing, other canopy untouched). */
 if(r.phase==='main')r.drogueSpent=true; /* mains out = drogue used/cut away; deep-local-96: without this, a main destroyed by a burn let the spent drogue magically redeploy in envelope (fake survival) */
 /*152*/
 const _ms=r.mainStartCdA>0?r.mainStartCdA:dragonReturn.drogueCdA,_reefArea=r.phase==='main'?_ms+(dragonReturn.mainCdA-_ms)*_smooth01(r.phaseTime/dragonReturn.mainReefS):r.phase==='drogue'?baseArea+(dragonReturn.drogueCdA-baseArea)*_smooth01(r.phaseTime/dragonReturn.drogueReefS):baseArea;
 const _loadOver=(capSpeed,capQ,fullCdA)=>air.q*_reefArea>capQ*fullCdA||air.speed>capSpeed*Math.sqrt(fullCdA/Math.max(1,_reefArea));
 if(r.phase==='drogue'&&airOk&&_loadOver(dragonReturn.drogueMaxSpeedMps,dragonReturn.drogueMaxQM2,dragonReturn.drogueCdA)){
  r.drogueDestroyed=true;r.phase='capsule';r.phaseTime=0;
  r.chuteStatus=r.mainDestroyed?'failed':'armed';
  r.chuteFailure='drogue canopy destroyed over its envelope ('+
   Math.round(air.speed)+' m/s, '+Math.round(air.q/100)/10+
   ' kPa; cap 180 m/s, 12 kPa) — mains can still deploy in envelope';}
 if(r.phase==='main'&&airOk&&_loadOver(dragonReturn.mainMaxSpeedMps,dragonReturn.mainMaxQM2,dragonReturn.mainCdA)){
  r.mainDestroyed=true;r.phase='capsule';r.phaseTime=0;
  r.chuteStatus='failed'; /* drogue already spent/destroyed: no canopy left */
  r.chuteFailure='main canopy destroyed over its envelope ('+
   Math.round(air.speed)+' m/s, '+Math.round(air.q/100)/10+
   ' kPa; cap 80 m/s, 3.5 kPa)';
  r.chuteEvent302={kind:'main-destroyed',speedMps:air.speed,
   qPa:air.q,altM:air.h,phaseTimeS:r.phaseTime};} /*root302 recorder truth: root301 main-destroyed string with 6.8 m/s splash was undiagnosable*/
 if(air.id==='earth'&&r.phase==='capsule'&&r.drogueDestroyed&&!r.mainDestroyed&&down&&airOk&&aboveGround&&air.h<=6000&&(r.mainRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&clearance<=dragonReturn.mainDeployAltM))){r.phase='main';r.phaseTime=0;r.drogueSpent=true;r.mainStartCdA=baseArea;} /* deep-local-131 destroyed drogue: mains deploy at altitude/command even over cap (terminal q 6.66kPa > cap made gate unreachable); canopy destruction next step decides */
 if(air.id==='earth'&&r.phase==='capsule'&&!r.drogueDestroyed&&!r.drogueSpent&&down&&airOk&&aboveGround&&air.speed<=dragonReturn.drogueMaxSpeedMps&&air.q<=dragonReturn.drogueMaxQM2&&air.h<=12000&&(r.drogueRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&clearance<=dragonReturn.drogueDeployAltM))){r.phase='drogue';r.phaseTime=0;} /* deep-local-109 manual request queues above 12 km drogue / 6 km main — never in orbit/pre-entry */
 /* deep-local-121 sequence: mains only after the drogue has
  * reefed (drogueReefS dwell) in EVERY path — manual queued
  * presses fired drogue+mains in the same call when slow/low,
  * so the drogue never opened and area jumped capsule->62.
  * Main reef starts from the drogue area actually reached,
  * not a fixed 62, so opening load is continuous. */
 if(air.id==='earth'&&r.phase==='drogue'&&!r.mainDestroyed&&down&&airOk&&aboveGround&&air.speed<=dragonReturn.mainMaxSpeedMps&&air.q<=dragonReturn.mainMaxQM2&&air.h<=6000&&r.phaseTime>=dragonReturn.drogueReefS&&(r.mainRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&clearance<=dragonReturn.mainDeployAltM))){r.mainStartCdA=baseArea+(dragonReturn.drogueCdA-baseArea)*_smooth01(r.phaseTime/dragonReturn.drogueReefS);r.phase='main';r.phaseTime=0;r.drogueSpent=true;}
 r.phaseTime+=dt;
 const _mainStart=Number.isFinite(r.mainStartCdA)&&r.mainStartCdA>0?r.mainStartCdA:dragonReturn.drogueCdA;
 const _collapse=Math.max(0,Math.min(1,Number.isFinite(r.canopyCollapse)?r.canopyCollapse:0));
 const _reefArea2=r.phase==='main'?_mainStart+(dragonReturn.mainCdA-_mainStart)*_smooth01(r.phaseTime/dragonReturn.mainReefS):r.phase==='drogue'?baseArea+(dragonReturn.drogueCdA-baseArea)*_smooth01(r.phaseTime/dragonReturn.drogueReefS):baseArea;
 const area=baseArea+(_reefArea2-baseArea)*(1-_collapse); /*153 splashdown canopy slack/collapse*/
 r.cdA=area;out.beta=mass/area;out.phase=r.phase;return out;
}
/* deep-local-123 one entry step law for flown guidance, the
 * dragon-return lab solver and the preview: in atmosphere
 * (<=130 km) the step is 0.5 s — the cadence the preview/lab
 * always used. Flown guidance capped return at 5 s, sampling
 * heating/reef/chute gates 10x coarser than the preview that
 * predicted survival. Above the atmosphere return coast/
 * deorbit keeps 5 s; cruise is uncapped here.
 * root277 canopy cadence 0.1 s: under mains beta is only
 * ~2.8-3.5 kg/m2, so the drag timescale beta/(rho*v) is
 * ~0.33 s and the gravity/drag operator split at dt=0.5 s
 * inflated terminal descent 6.5% (9,500 kg: 7.12 flown vs
 * sqrt(2mg/(rho0*CdA))=6.69 m/s analytic; root276 contact
 * 7.71 m/s). At 0.1 s the split error is ~0.3%. Capsule
 * entry beta 679 keeps 0.5 s (timescale tens of seconds). */
function entryStepCapS(o){
 const phase=o&&typeof o.phase==='string'?o.phase:null;
 const h=o&&Number.isFinite(o.altM)?o.altM:null;
 if(o&&o.canopy)return 0.1;
 if(phase==='earth-entry')return 0.5;
 if(phase&&phase.indexOf('return-')===0&&phase!=='return-mars')
  return h!==null&&h>130000?5:0.5;
 return Infinity;
}
function returnAerodynamics(s,air,dt){
 return returnAerodynamicsInto(s,air,dt,{});}
/* deep-local-119 drag beta in ALL phases: aeroBeta returned null
 * without a returnVehicle, so parking/departure/phasing/transfer/
 * cruise/entry-arming all dragged at the generic beta 350 kg/m2 —
 * a 37,987 kg kit ship (true beta ~1,900-2,700) decayed 5-8x too
 * fast in parking orbit and paid phantom drag on every perigee
 * pass. Beta is ship mass over its architecture CdA in every
 * phase: capsule 14 m2, external kit 20 m2, SM/Orion stack
 * 21 m2 (5.2 m ESM diameter). Canopy phases keep the reefed
 * returnAerodynamics beta above. */
function shipBeta(s){
 const prop=s&&s.propulsion,rv=s&&s.returnVehicle;
 if(rv&&rv.kitAttached)return (Number.isFinite(rv.massKg)&&rv.massKg>0?rv.massKg:dragonReturn.massKg)/20;
 if(prop){
  const _us=prop.upperStage?.attached?Math.max(0,(Number.isFinite(prop.upperStage.dryKg)?prop.upperStage.dryKg:3900)+(Number.isFinite(prop.upperStage.fuelKg)?prop.upperStage.fuelKg:0)):0;
  const attachedStage2=_us>0?_us:(s.componentAssemblies?.stage2?.state==='attached'?Math.max(0,Number.isFinite(s.attachedStage2MassKg)?s.attachedStage2MassKg:3900):0);
  const mass=(Number.isFinite(prop.dryKg)?prop.dryKg:0)+(Number.isFinite(prop.fuelKg)?prop.fuelKg:0)+attachedStage2;
  const area=(prop.spacecraft==='dragon-sm'||prop.spacecraft==='orion-esm')?21:
   ((attachedStage2>0||Number.isFinite(prop.kitKg)&&prop.kitKg>0)?20:dragonReturn.capsuleCdA);
  if(mass>0)return mass/area;
 }
 if(rv)return (Number.isFinite(rv.massKg)&&rv.massKg>0?rv.massKg:dragonReturn.massKg)/dragonReturn.capsuleCdA;
 return dragonReturn.betaKgM2;
}
/* deep-local-119 parking maintenance: an Earth-parking ship with
 * fuel aboard station-keeps its arrival energy/periapsis with
 * small prograde burns (fuel honestly burned), instead of the
 * old return-null generic pursuit / app coast that let drag
 * decay it into entry with fuel still aboard. Dry ship: zero
 * command, decay and entry physics decide. Target is captured
 * on first parking guidance call and never ratchets down. */
/* deep-local-154: epoch-skew helper deleted — one flight state, epochMs=ignition, elapsed never resets, no skew accounting. */
function parkingMaintenanceCmd(s,earth){
 const prop=s.propulsion,mu=bodies.earth[1];
 const rVec=_subInto(s.p,earth.p,_guidR),vVec=_subInto(s.v,earth.v||_guidZero,_guidV);
 const r=norm(rVec),v=norm(vVec);
 if(!(r>0)||!(v>0)||!Number.isFinite(r+v))return _cmdZero();
 const eps=v*v/2-mu/r;
 const h=_crossInto(rVec,vVec,_guidH),eVec=_eccInto(vVec,h,mu,r,rVec,_guidE),e=norm(eVec);
 const rPeri=eps<0?(-mu/(2*eps))*(1-e):r;
 if(prop._parkingEpsTarget===undefined||!Number.isFinite(prop._parkingEpsTarget)){
  prop._parkingEpsTarget=eps;prop._parkingPeriTarget=rPeri;
 }
 if(!prop.destinationId||prop.destinationId==='earth')prop.guidancePhase='parking'; /* deep-local-200: plane-wait maintenance during Moon departure must not overwrite 'departure' — 'parking' has no Moon dispatch, fell through to generic pursuit (retrograde burn into entry) */
 if(!(prop.fuelKg>0))return _cmdZero();
 if(eps>=0)return _cmdUnitScaled(vVec,-1e6); /* hyperbolic in parking: kill excess */
 const aSma=-mu/(2*eps);
 const rApo=aSma*(1+e); /*151*/
 const periFloor=Math.max(bodies.earth[0]+140000,Math.min(prop._parkingPeriTarget-15000,bodies.earth[0]+165000));
 /* moon202 mean-elements law: osculating perigee under J2
  * short-periodic swing dips below periFloor every orbit even
  * when the mean orbit is safely above it; burning prograde on
  * each dip ratcheted apoapsis 203->1,156 km and burned
  * 261 m/s / 3,228 kg in the 14.46 d plane-wait (moon201).
  * Station-keep the MEAN elements instead: exponential average
  * of a and the eccentricity vector with tau = one orbital
  * period (attenuates the once-per-orbit J2 swing ~6x), burn
  * only when mean perigee is below the floor, near mean
  * apoapsis, with a delta-v cap sized by the local
  * d(perigee)/d(dv) finite difference so the EMA lag cannot
  * overshoot. Hard backstop unchanged in spirit: osculating
  * perigee under 140 km altitude burns at apoapsis regardless
  * of the mean (entry safety, not threshold tuning). */
 const periodS=2*Math.PI*Math.sqrt(aSma*aSma*aSma/mu);
 const meanGap=Number.isFinite(prop._parkingMeanAt)?s.elapsed-prop._parkingMeanAt:Infinity;
 if(!Number.isFinite(prop._parkingMeanA)||!Array.isArray(prop._parkingMeanE)||
    !(meanGap>=0)||meanGap>2*periodS){
  prop._parkingMeanA=aSma;prop._parkingMeanE=[eVec[0],eVec[1],eVec[2]];
  prop._parkingMeanSpan=0;
 }else if(meanGap>0){
  const alpha=1-Math.exp(-meanGap/periodS);
  prop._parkingMeanA+=(aSma-prop._parkingMeanA)*alpha;
  for(let i=0;i<3;i++)prop._parkingMeanE[i]+=(eVec[i]-prop._parkingMeanE[i])*alpha;
  prop._parkingMeanSpan=(prop._parkingMeanSpan||0)+meanGap;
 }
 prop._parkingMeanAt=s.elapsed;
 const meanE=norm(prop._parkingMeanE);
 const meanPeri=prop._parkingMeanA*(1-meanE);
 prop._parkingMeanPeriAltKm=(meanPeri-bodies.earth[0])/1000;
 prop._parkingMeanApoAltKm=(prop._parkingMeanA*(1+meanE)-bodies.earth[0])/1000;
 if(rPeri<bodies.earth[0]+140000&&r>0.9*rApo) /* owner201 60x2096: alt<1,000 km gate + near-apoapsis were mutually unreachable on an eccentric ellipse (apoapsis alt 2,096 km), so the backstop never fired and entry armed with 2,586 kg aboard; near-apoapsis is the real gate */
  return _cmdUnitScaled(vVec,1e6); /* hard entry backstop */
 if(prop._parkingMaintDvCap>0){
  if(trackBurn(prop,'_parkingMaint')>=prop._parkingMaintDvCap-0.001){
   prop._parkingMaintDvCap=0;
   prop._parkingMaintCooldownUntil=s.elapsed+0.75*periodS;
   return _cmdZero();
  }
  return _cmdUnitScaled(vVec,1e6);
 }
 const meanFloor=periFloor+5000;
 if((prop._parkingMeanSpan||0)>=periodS&&meanPeri<meanFloor&& /* owner201: same alt gate removed from mean law */
    s.elapsed>=(prop._parkingMaintCooldownUntil||0)&&
    (meanE<1e-4||_dotUnitUnit(rVec,prop._parkingMeanE)<-0.7)){
  /* Local d(perigee)/d(prograde dv) by finite difference. */
  const vTest=[vVec[0]+vVec[0]/v,vVec[1]+vVec[1]/v,vVec[2]+vVec[2]/v];
  const epsTest=norm(vTest)*norm(vTest)/2-mu/r;
  const hTest=_crossInto(rVec,vTest,_guidTmp);
  const eTest=_eccInto(vTest,hTest,mu,r,rVec,_guidTmp2);
  const periTest=epsTest<0?(-mu/(2*epsTest))*(1-norm(eTest)):rPeri;
  const dPeriDdv=Math.max(500,periTest-rPeri); /* m per m/s */
  prop._parkingMaintDvCap=Math.max(0.5,Math.min(20,
   (meanFloor+3000-meanPeri)/dPeriDdv));
  startBurn(prop,'_parkingMaint');
  return _cmdUnitScaled(vVec,1e6);
 }
 return _cmdZero();
}
// The bank angle rotates the lift vector around the relative wind. A
// lift-up default reduces peak load; signed bank commands allow crossrange.
// These are point-mass approximations, not a six-DOF attitude solution.
const _liftAlong=[0,0,0],_liftRadial=[0,0,0],_liftUp=[0,0,0];
function liftDirectionInto(air,bank,out){
 if(!air||!air.relative||!air.up||!out||!Number.isFinite(bank)||!Number.isFinite(norm(air.relative))||!Number.isFinite(norm(air.up))){if(out){out[0]=0;out[1]=0;out[2]=0;}return out;} /* deep-local-101: NaN bank/air gave NaN lift */
 const rel=air.relative,ak=1/Math.max(1e-20,norm(rel));
 _liftAlong[0]=rel[0]*ak;_liftAlong[1]=rel[1]*ak;_liftAlong[2]=rel[2]*ak;
 const d=dot(air.up,_liftAlong);
 _liftRadial[0]=air.up[0]-_liftAlong[0]*d;
 _liftRadial[1]=air.up[1]-_liftAlong[1]*d;
 _liftRadial[2]=air.up[2]-_liftAlong[2]*d;
 if(norm(_liftRadial)<1e-8){out[0]=0;out[1]=0;out[2]=0;return out;}
 const uk=1/Math.max(1e-20,norm(_liftRadial));
 _liftUp[0]=_liftRadial[0]*uk;_liftUp[1]=_liftRadial[1]*uk;_liftUp[2]=_liftRadial[2]*uk;
 const cb=Math.cos(bank),sb=Math.sin(bank);
 out[0]=_liftUp[0]*cb+(_liftAlong[1]*_liftUp[2]-_liftAlong[2]*_liftUp[1])*sb;
 out[1]=_liftUp[1]*cb+(_liftAlong[2]*_liftUp[0]-_liftAlong[0]*_liftUp[2])*sb;
 out[2]=_liftUp[2]*cb+(_liftAlong[0]*_liftUp[1]-_liftAlong[1]*_liftUp[0])*sb;
 return out;}
function liftDirection(air,bank){
 return liftDirectionInto(air,bank,[0,0,0]);}
/* deep-local-42 trunk separation: real Crew Dragon jettisons the
 * trunk before entry; the model flew entry at full 12,519 kg
 * (beta 894 vs nominal 679), penetrating deeper and integrating
 * ~268 MJ/m2 against a ~298 MJ/m2 LEO shield — 31% margin, so a
 * graze/bank excursion broke up mid-air (owner deep-local-39).
 * Entry mass is capsule 9,500 kg + propellant still aboard. */
function capsuleDryKg(s){
 const craft=s&&s.propulsion?.spacecraft; /* deep-local-101 */
 /* deep-local-83: Dragon trunk mass must not vanish 6 t
  * from Orion/ESM or add mass to a lighter ship.
  * deep-local-90: the service module itself separates
  * before entry (real ESM jettison); entering at full
  * stack mass (17.2 t, beta ~1,227) impacted under
  * parachutes in the Mars-return proof. Capsule dry is
  * stack dry minus the 6,185 kg module; remaining fuel
  * mass stays aboard (conservative beta). */
 if(craft==='dragon-sm'||craft==='orion-esm')
  return Math.max(dragonReturn.massKg,
   (s.propulsion.dryKg||0)-6185);
 if(craft&&craft!=='crew-dragon')return null;
 const sh=heatShield(s.returnVehicle?.shield||s.propulsion?.shieldId||'leo');return dragonReturn.massKg+(sh.extraDryKg||0); /* deep-local-130 lunar shield dry mass stays */}
/* root261 real Crew Dragon return sequence/attitude. The capsule
 * axis is physics state, not a renderer phase guess: nose prograde
 * in orbit and for the forward-Draco deorbit burn (trunk trailing),
 * trunk separation before that burn, then a torque-limited
 * 180-degree slew to heat-shield-forward for entry, nose-up under
 * canopy. Emergency separation uses whatever axis the ship truly
 * has at that instant; the trunk is seeded at its attached centre
 * behind the shield and pushed along -nose, so it can never cross
 * through the capsule or teleport to the other side. */
function ensureCapsuleAttitude261(s,flowAxis){
 if(!s||typeof s!=='object')return null;
 let a=s.capsuleAttitude261;
 if(!a||!Array.isArray(a.noseAxisM)||norm(a.noseAxisM)<1e-9){
  a={noseAxisM:_unit258(flowAxis||s.air?.relative||s.v,[0,1,0]),
   angularVelocityRadS:[0,0,0],rateRadS:0,errorRad:0,
   targetMode:'prograde',targetAxisM:null};
  s.capsuleAttitude261=a;
 }
 return a;
}
function _attitudeFrame261(s,points){
 const earth=Array.isArray(points)?points.find(b=>b?.id==='earth'&&b.p):null;
 const moon=Array.isArray(points)?points.find(b=>b?.id==='moon'&&b.p):null;
 if(!earth)return null;
 const rVec=sub(s.p,earth.p),r=Math.max(1,norm(rVec));
 const up=mul(rVec,1/r);
 const rel=s.air?.id==='earth'&&Array.isArray(s.air.relative)?
  s.air.relative:sub(s.v,earth.v||[0,0,0]);
 const flow=_unit258(rel,up);
 const moonDist=moon?norm(sub(s.p,moon.p)):Infinity;
 const moonFlow=moon?_unit258(sub(s.v,moon.v||[0,0,0]),flow):flow;
 return {earth,moon,rVec,r,up,rel,flow,moonDist,moonFlow,
  altitudeM:r-bodies.earth[0],radialSpeedMps:dot(rel,up),
  speedMps:norm(rel)};
}
function stepCapsuleAttitude261(s,dt,points){
 if(!s||!Number.isFinite(dt)||dt<0)return null;
 const f=_attitudeFrame261(s,points);if(!f)return null;
 const a=ensureCapsuleAttitude261(s,f.flow);
 const prop=s.propulsion||{},rv=s.returnVehicle;
 const phase=prop.guidancePhase||'';
 const trunkAttached=!!(rv&&!rv.trunkJettisoned&&!rv.kitAttached);
 let mode='prograde',target=f.flow;
 if(rv&&(rv.phase==='drogue'||rv.phase==='main'||rv.surfaceContact)){
  mode='canopy-up';target=f.up;
 }else if(phase==='return-wait'||phase==='return-tei'||
   phase==='return-tei-armed'||phase==='lunar-orbit'||
   phase==='lunar-circularise'||phase==='arrival'){
  mode='lunar-prograde';target=f.moonFlow;
 }else if((phase==='return-coast'||phase==='earth-entry')&&
   !trunkAttached){
  mode='shield-forward';target=mul(f.flow,-1);
 }else if(!trunkAttached&&f.altitudeM<450000&&
   f.radialSpeedMps<-150&&f.speedMps>2500&&
   (phase.indexOf('return-')===0||phase==='earth-entry'||rv)){
  mode='shield-forward';target=mul(f.flow,-1);
 }else if(prop.actualThrustN>0&&Array.isArray(prop.thrustUnit)&&
   phase!=='return-deorbit'){
  mode=prop.jetMode==='fore'?'fore-thrust':'aft-thrust';
  target=_unit258(prop.thrustUnit,f.flow);
  if(prop.jetMode==='fore')target=mul(target,-1);
 }
 a.targetMode=mode;a.targetAxisM=target.slice();
 const cosA=Math.max(-1,Math.min(1,dot(a.noseAxisM,target)));
 const angle=Math.acos(cosA);a.errorRad=angle;
 if(dt>0&&angle>1e-9){
  const st=EntryAero?.attitudeStep?
   EntryAero.attitudeStep(angle,a.rateRadS||0,dt):
   {stepRad:angle,angVelRadS:0};
  let axis=cross(a.noseAxisM,target);
  if(norm(axis)<1e-9)axis=cross(a.noseAxisM,f.up);
  if(norm(axis)<1e-9)axis=cross(a.noseAxisM,[0,0,1]);
  axis=_unit258(axis,[1,0,0]);
  const step=Math.min(angle,st.stepRad);
  const c=Math.cos(step),sn=Math.sin(step),k=cross(axis,a.noseAxisM);
  a.noseAxisM=_unit258([
   a.noseAxisM[0]*c+k[0]*sn+axis[0]*dot(axis,a.noseAxisM)*(1-c),
   a.noseAxisM[1]*c+k[1]*sn+axis[1]*dot(axis,a.noseAxisM)*(1-c),
   a.noseAxisM[2]*c+k[2]*sn+axis[2]*dot(axis,a.noseAxisM)*(1-c)],target);
  a.rateRadS=step>=angle?0:st.angVelRadS;
  a.angularVelocityRadS=mul(axis,a.rateRadS);
  a.errorRad=Math.acos(Math.max(-1,Math.min(1,
   dot(a.noseAxisM,target))));
 }else if(angle<=1e-9){
  a.rateRadS=0;a.angularVelocityRadS=[0,0,0];a.errorRad=0;
 }
 if(rv){rv.noseAxisM=a.noseAxisM.slice();
  rv.attitudeTargetMode=a.targetMode;rv.attitudeErrorRad=a.errorRad;}
 return a;
}
function maybeSeparateTrunkForEntry261(s,points){
 const rv=s?.returnVehicle,prop=s?.propulsion;
 if(!rv||rv.trunkJettisoned||rv.kitAttached)return false;
 const f=_attitudeFrame261(s,points);if(!f)return false;
 const phase=prop?.guidancePhase||'';
 const committed=phase==='return-coast'||phase==='earth-entry'||
  (f.radialSpeedMps<-150&&f.speedMps>2500);
 if(f.altitudeM<450000&&f.radialSpeedMps<0&&committed)
  return jettisonTrunk(s);
 return false;
}
function jettisonTrunk(s){const r=s&&s.returnVehicle;if(!r||r.kitAttached)return false; /* deep-local-101 */
 const capsuleDry=capsuleDryKg(s);if(capsuleDry===null)return false;
 const was=r.trunkJettisoned;r.trunkJettisoned=true;
 const target=capsuleDry+Math.max(0,s.propulsion?.fuelKg||0);
 r.massKg=Number.isFinite(r.massKg)&&r.massKg>0?Math.min(r.massKg,target):target;
 if(!was&&Array.isArray(s.p)&&Array.isArray(s.v)){
  const box=ensureComponentAssemblies(s);
  if(box?.trunk&&!box.trunk.detachedBody){
   box.trunk.state='separated';box.trunk.detachedBody=true;
   const kind=s.propulsion?.spacecraft==='dragon-sm'||
    s.propulsion?.spacecraft==='orion-esm'?'service':'trunk';
   const assembly=kind==='service'&&box.service?box.service:box.trunk;
   if(assembly!==box.trunk){assembly.state='separated';assembly.detachedBody=true;}
   /* root261: pusher axis is the capsule's actual nose axis.
    * Nominal Earth return separates before deorbit with nose
    * prograde, so trunk trails behind the shield and is pushed
    * further trailing; capsule recoils prograde. Emergency
    * separation after shield-forward slew pushes the trunk
    * further ahead of the shield. Either way relative motion is
    * along the stack axis from the attached centre — no crossing,
    * no sideways radial seed, no teleport. */
   const att=ensureCapsuleAttitude261(s,s.air?.relative);
   const noseAxis=_unit258(att?.noseAxisM,
    _unit258(s.air?.relative||s.v,[0,1,0]));
   const upM=_unit258(s.air?.up,noseAxis);
   let tipAxis=cross(noseAxis,upM);
   if(Math.hypot(tipAxis[0],tipAxis[1],tipAxis[2])<1e-6)
    tipAxis=cross(noseAxis,[0,0,1]);
   tipAxis=_unit258(tipAxis,[1,0,0]);
   const tipRate=root.UniverseEntryAero?.trunkTipOffRadS?.()??0.0908;
   const trunkMassKg=kind==='service'?6185:920;
   const capsuleMassKg=Math.max(1,target);
   const relSpeed=0.9;
   const centreOffsetM=(3.7+separatedBodySpec258(kind).lengthM)/2;
   const attachedOffsetM=mul(noseAxis,-centreOffsetM);
   const v0=s.v.slice();
   s.v=add(v0,mul(noseAxis,
    relSpeed*trunkMassKg/(capsuleMassKg+trunkMassKg)));
   addSeparatedComponentBody(s,kind,assembly,
    add(s.p,attachedOffsetM),
    add(v0,mul(noseAxis,-relSpeed*capsuleMassKg/
     (capsuleMassKg+trunkMassKg))),trunkMassKg,
    trunkMassKg/separatedBodySpec258(kind).axialCdA,
    {axisM:noseAxis,attachedOffsetM,
     angularVelocityRadS:mul(tipAxis,tipRate)});
   r.trunkSeparatedAtElapsedS=s.elapsed;
   r.trunkSeparationAxisM=noseAxis.slice();
  }
 }
 return true;} /*153 separated trunk/service keeps heating/debris physics*/
/* deep-local-93 heavy-entry chute limit: real physics, not a
 * gate bug. The canopy block is fixed Crew Dragon hardware
 * (drogue CdA 62 m2, deploy gate <=180 m/s and q<=12 kPa at
 * 5,486 m); entry mass is capsule dry + propellant still
 * aboard. A Mars return that arrives with 6.0-6.7 t of fuel
 * left (2031/2032 owner-preset epochs) enters at 15.4-16.2 t,
 * beta 1,104-1,155 vs the nominal 679. Terminal velocity
 * under the capsule alone is then ~133-136 m/s at sea level
 * and terminal q = m*g/CdA is 10.8-11.3 kPa — under the cap
 * on paper, but the capsule arrives at drogue altitude still
 * doing ~191-196 m/s at q ~13-14 kPa and the excess over
 * terminal decays asymptotically: q never falls to the
 * 12 kPa gate before the ground, so no drogue, no mains,
 * impact at ~141-145 m/s (sweep-proven at Mars/lunar/LEO
 * entry speeds; failure threshold entry mass 15.0-15.25 t,
 * marginal drogue-only deployment at 15.25 t). Widening the
 * gates would fake survival against a real canopy q limit.
 * The real vehicle sheds this mass: excess propellant is
 * vented/burned off before entry (entry mass ~9.5-12 t).
 * Guidance therefore vents propellant down to capsule dry +
 * a 1,500 kg reserve (~280 m/s of correction dv at target
 * mass) once entry is committed. root277: the vent used to
 * fire only above 85% of the mass whose terminal q equals
 * the drogue q cap (0.85*12,000*14.0/g = 14,561 kg), so a
 * nominal Earth return kept 2,344 kg residual aboard, entered
 * at 11,844 kg and descended under mains at ~7.5 m/s
 * analytic (7.71-7.85 flown with the root277 split error)
 * instead of the real ~6.7 m/s at ~9.5 t splash mass. The
 * committed-entry vent now always sheds to the reserve
 * (entry ~11.0 t, mains terminal ~7.2 m/s); the 14,561 kg
 * trigger remains the envelope-survival threshold named in
 * the warning. Venting is thrustless (paired vents, rate
 * not modelled) and priced honestly: vented kg are recorded
 * on prop.ventedKg / rv.ventedKg with rv.entryMassWarning,
 * never counted as burned dv. Warn-and-allow: 'vent-hold'
 * disables the automatic vent and physics decides (impact);
 * 'vent-propellant' vents on command any time pre-entry. */
const VENT_RESERVE_FUEL_KG=1500;
const VENT_TRIGGER_ENTRY_MASS_KG=Math.floor(
 .85*dragonReturn.drogueMaxQM2*dragonReturn.capsuleCdA/G0);
function entryVentPlan(s){
 const prop=s&&s.propulsion,r=s&&s.returnVehicle; /* deep-local-101 */
 if(!prop||!Number.isFinite(prop.fuelKg))return null;
 const capsuleDry=capsuleDryKg(s);if(capsuleDry===null)return null;
 const entryMassKg=capsuleDry+Math.max(0,prop.fuelKg);
 const targetFuelKg=Math.min(VENT_RESERVE_FUEL_KG,
  Math.max(0,VENT_TRIGGER_ENTRY_MASS_KG-capsuleDry));
 return {capsuleDryKg:capsuleDry,entryMassKg,
  triggerKg:VENT_TRIGGER_ENTRY_MASS_KG,
  overEnvelope:entryMassKg>VENT_TRIGGER_ENTRY_MASS_KG,
  targetEntryMassKg:capsuleDry+targetFuelKg,
  /* root277 committed-entry shed to reserve (see above);
   * callers gate on committed entry, vent-hold opts out. */
  ventKg:Math.max(0,prop.fuelKg-targetFuelKg)};}
function ventExcessPropellant(s){
 const prop=s&&s.propulsion,r=s&&s.returnVehicle; /* deep-local-101 */
 if(!prop||r?.kitAttached||r?.failure)return 0;
 if(r&&r.phase!=='capsule')return 0;
 const plan=entryVentPlan(s);
 if(!plan||!(plan.ventKg>0))return 0;
 prop.fuelKg-=plan.ventKg;
 prop.ventedKg=(Number.isFinite(prop.ventedKg)?prop.ventedKg:0)+plan.ventKg; /* deep-local-101 */
 /* deep-local-160 vent jet over modelled 10 s window, thrustless-unknown. */
 prop.ventRateKgS=plan.ventKg/10;prop.ventUntilElapsed=(Number.isFinite(s.elapsed)?s.elapsed:0)+10;prop.ventThrustReaction='thrustless-unknown';
 prop._entryVentDone=true;
 if(r){r.ventedKg=(Number.isFinite(r.ventedKg)?r.ventedKg:0)+plan.ventKg; /* deep-local-101 */
  r.entryMassWarning='Entry mass '+Math.round(plan.entryMassKg)+
   (plan.overEnvelope?
   ' kg exceeds the parachute envelope (drogue gate 180 m/s, '+
   '12 kPa; terminal q approaches the cap and never decays '+
   'to it before the ground) — vented ':
   ' kg carries excess residual propellant for splashdown '+
   '(mains terminal rises with entry mass) — vented ')+
   Math.round(plan.ventKg)+' kg of propellant to '+
   Math.round(plan.targetEntryMassKg)+' kg entry mass. '+
   'Hold venting to fly it heavy: physics decides.';
  r.massKg=r.trunkJettisoned?
   plan.capsuleDryKg+prop.fuelKg:
   (prop.dryKg||plan.capsuleDryKg)+prop.fuelKg;}
 return plan.ventKg;}
function maybeVentForEntry(s){
 const prop=s&&s.propulsion; /* deep-local-101 */
 if(!prop||prop.ventHold||prop._entryVentDone)return 0;
 return ventExcessPropellant(s);}
function beginEarthReturn(s,condition=1,shieldId='leo'){
 if(!s||typeof s!=='object')return s;const sh=heatShield(shieldId);
 const prior=s.returnVehicle?.type==='dragon-earth'?s.returnVehicle:null;
 const fresh={type:'dragon-earth',phase:'capsule',phaseTime:0,
  cdA:dragonReturn.capsuleCdA,bankRad:0,bankCommandRad:0,peakG:0,
  heatLoadJm2:0,peakHeatWm2:0,
  condition:Math.max(.05,Math.min(1,Number.isFinite(condition)?condition:1)),
  shieldRemaining:Math.max(.05,Math.min(1,Number.isFinite(condition)?condition:1)),
  shield:sh.id,ablativeKg:sh.ablativeKg,shieldCapacityJm2:sh.capacityJm2,
  shieldCapacityRatio:sh.capacityRatio,temperatureK:290,
  peakTemperatureK:290,damage:0,stain:0,glow:0,failure:null,failedAt:null,
  autoChutes:true,chutesArmed:true,chuteStatus:'armed',
  canopyCollapse:0,floating:false,contactAgeS:0};
 /*153 Return command never resets pre-existing heat/damage/component
  * state; it only arms guidance/configuration from the actual state. */
 s.returnVehicle=prior&&(prior.heatLoadJm2>0||prior.damage>0||
  prior.failure||prior.phase!=='capsule')?Object.assign(fresh,prior):fresh;
 ensureComponentAssemblies(s);return s;} /*152/153*/

// Separate user-configurable Earth recovery state. The original capsule
// thermal budget remains untouched until the module is actually released.
function beginDragonXReturn(s,fuelKg=0,condition=1){
 beginEarthReturn(s,condition);const r=s&&s.returnVehicle;if(!r)return s; /* deep-local-101 */
 r.kitAttached=true;r.kitFuelKg=Math.max(0,Number.isFinite(fuelKg)?fuelKg:0);
 r.kitDryKg=dragonKitDryKg;r.massKg=dragonReturn.massKg+r.kitDryKg+r.kitFuelKg;
 r.capsuleCondition=r.condition;r.autoChutes=true;r.chutesArmed=true;
 r.kitThermal=dragonXThermalState(condition);return s;
}
function commandDragonReturn(s,action){
 const r=s&&s.returnVehicle;if(!r||r.failure)return false; /* deep-local-101 */
 /* deep-local-93: heavy-entry propellant venting. Manual vent
  * any time before the atmosphere (in-atmosphere venting is
  * not modelled — too late is physics' verdict); hold/auto
  * toggle the guidance auto-vent on committed return. */
 if(action==='vent-hold'){if(!s.propulsion){r.entryMassWarning='No propulsion state — venting cannot be held.';return false;} /* deep-local-101: claimed held with nothing to hold */s.propulsion.ventHold=true;
  /* Flight-route audit: hold after the auto-vent already fired
   * claimed the entry mass 'stays heavy' — vented propellant
   * cannot be un-vented; say so instead of lying. */
  r.entryMassWarning=s.propulsion?._entryVentDone?
   'Already vented '+Math.round(s.propulsion.ventedKg||0)+
   ' kg for entry — holding now cannot restore it.':
   'Venting held by command — entry mass '+
   'stays heavy; parachute envelope and physics decide.';
  return true;}
 if(action==='vent-auto'){if(!s.propulsion){r.entryMassWarning='No propulsion state — auto-vent cannot be armed.';return false;} /* deep-local-101 */s.propulsion.ventHold=false;
  if(!s.propulsion?._entryVentDone)r.entryMassWarning=
   'Auto-vent re-armed — excess propellant vents when entry commits.';
  return true;}
 if(action==='vent-propellant'){
  if(s.air?.id==='earth'&&s.air.h<=130000){r.entryMassWarning='Too late to vent — already in the atmosphere; entry mass and parachute envelope decide.';return false;} /* deep-local-101: dead button, no reason given */
  const vented=ventExcessPropellant(s);
  if(!(vented>0))r.entryMassWarning=s.propulsion?._entryVentDone?
   'Already vented '+Math.round(s.propulsion.ventedKg||0)+
   ' kg for entry — nothing left to vent.':
   'Residual propellant at or below the 1,500 kg entry reserve — nothing to vent.';
  return true;}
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
  if(!air||air.id!=='earth'){r.chutesArmed=true;r.drogueRequested=true; /*152*/r.mainRequested=true;r.chuteFailure=null;return true;} /* deep-local-42: Deploy drogues OR mains queues the whole sequence. Main-only never deployed (mains branch needs drogue first/destroyed) and drogue-only never got mains (auto off) — both impacted at 64-123 m/s in repro. */
  if(!air.relative||!air.up||!(dot(air.relative,air.up)<0)){ /* deep-local-101: malformed/ascending air queues, never throws/refuses */r.chutesArmed=true;r.drogueRequested=true;r.mainRequested=true;r.chuteFailure='Deploy queued — fires when descending in the envelope';return true;} /* deep-local-83: ascending (skip-out apex) Deploy was silently refused, then impact; queue like the vacuum path */
  r.chutesArmed=true;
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
  r.separatedKit={massKg:debrisMass,thermal:{...r.kitThermal},positionM:s.p.slice(),velocityMps:add(initialV,mul(relative,capsuleMass/total)),elapsed:s.elapsed,ageS:0,phase:'free-flight',assembly:ensureComponentAssemblies(s)?.service||null};if(r.separatedKit.assembly){r.separatedKit.assembly.state='separated';r.separatedKit.assembly.detachedBody=true;}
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
function returnThermal(r,heat,speed,g,dt,elapsed,air){
 if(!r)return; /* deep-local-101 */
 /* deep-local-101: NaN heat made temperature/damage/shield
  * NaN and the shield could never break up (immortal);
  * negative dt healed damage; dt Infinity consumed the
  * shield in one call. Invalid heat/speed read as no
  * heating, invalid dt advances no thermal clock, and the
  * structural g limit still applies on its own. */
 if(!Number.isFinite(heat)||heat<0)heat=0;
 if(!Number.isFinite(speed)||speed<0)speed=0;
 if(!Number.isFinite(dt)||dt<0)dt=0;
 if(!Number.isFinite(r.temperatureK))r.temperatureK=290;
 if(!Number.isFinite(r.peakTemperatureK))r.peakTemperatureK=r.temperatureK;
 if(!Number.isFinite(r.damage)||r.damage<0)r.damage=0;
 if(!Number.isFinite(r.condition))r.condition=1;
 if(!Number.isFinite(r.stain))r.stain=0;
 if(!Number.isFinite(r.glow))r.glow=0;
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
 /*161 plasma/wake/ablation/blackout from Sutton-Graves conditions +
  * shield/component damage; identical with or without Return. Glow
  * target dies as flux dies; 1.8 s is skin thermal inertia only. */
 const target=EntryAero?EntryAero.shockGlowFor(heat,speed,1,r.componentGlow)
  :clamp((Math.log10(Math.max(1,heat))-4)/1.9)*clamp((speed-800)/4500);
 r.glow+=(target-r.glow)*(1-Math.exp(-dt/1.8));
 if(r.shieldRemaining<=0&&!r.failure){r.failure='thermal-breakup';r.failedAt=Number.isFinite(elapsed)?elapsed:null;r.phase='breakup';} /* deep-local-101 */
 /* Structural limit: capsule primary structure is qualified to
  * roughly 20-30 g entry load (ballistic Soyuz peaks ~10 g;
  * Apollo skip entries ~7 g). Above 28 g felt load the vehicle
  * breaks up regardless of shield state — a steep dive must not
  * ride through 50 g intact. */
 if(Number.isFinite(g)&&g>STRUCTURAL_LIMIT_G&&!r.failure){r.failure='structural-breakup';r.failedAt=Number.isFinite(elapsed)?elapsed:null;r.phase='breakup';} /* deep-local-101 */
}
/* deep-local-102 bank range, audited: live-flight manual
 * bank is ±120 here and on the app slider (physicalBank
 * min/max ∓120), pinned as the lift-down recovery range.
 * The return-lab solver is ±180 because its select
 * promises 'Lift down' 180. Each UI promise matches its
 * own clamp; the auto skip-out recovery cap (120, in the
 * earth-entry guidance below) is guidance's own command
 * limit, not the manual range. */
function commandReturnBank(s,degrees){const r=s&&s.returnVehicle; /* deep-local-101 */if(r?.phase!=='capsule')return false;if(degrees===null){r.bankManual=false;return true;} /* batch90 Lift-up returns bank to guidance */ if(!Number.isFinite(degrees))return false;r.bankManual=true;r.bankCommandRad=Math.max(-120,Math.min(120,degrees))*Math.PI/180 /* guidance commands to 120 deg lift-down recovery */;return true;}
// Independent discarded-kit trajectory. No thrust or artificial following.
// CdA is an illustrative proxy; impact uses spherical reference surfaces.
const _kitV=[0,0,0],_kitField=[0,0,0],_kitFlow=_makeFlowScratch();
function advanceSeparatedKit(s,dt,points){
 const k=s.returnVehicle?.separatedKit;
 /* deep-local-91 latent hang: dt=Infinity passed !(dt>0)
  * and the 1 s substep loop never terminated; huge finite
  * dt was unbounded work. Non-finite/non-positive dt is a
  * no-op, and one call advances at most a day of kit
  * motion (flown cadence is seconds; beyond that the kit
  * state is stale, not worth unbounded steps). */
 if(!k||k.phase!=='free-flight'||!Number.isFinite(dt)||dt<=0||!Array.isArray(points))return; /* deep-local-101 */
 let remaining=Math.min(dt,86400),offset=0;
 while(remaining>1e-9){
  const h=Math.min(remaining,1);
  /* deep-local-75 layered advance pools 4/5: p0/p1 live together;
   * no-v entries alias the input entry (read-only here), as in
   * advancePoints. Position/velocity stay fresh retained arrays. */
  const p0=advancePoints(points,offset,4),p1=advancePoints(points,offset+h,5),beta=k.massKg/12;
  fieldInto(k.positionM,p0,_kitField);
  _kitV[0]=k.velocityMps[0]+_kitField[0]*(h/2);
  _kitV[1]=k.velocityMps[1]+_kitField[1]*(h/2);
  _kitV[2]=k.velocityMps[2]+_kitField[2]*(h/2);
  _dragInto(k.positionM,_kitV,p0,beta,h,_kitFlow);
  k.positionM=[k.positionM[0]+_kitV[0]*h,k.positionM[1]+_kitV[1]*h,
   k.positionM[2]+_kitV[2]*h];
  _dragInto(k.positionM,_kitV,p1,beta,h,_kitFlow);
  fieldInto(k.positionM,p1,_kitField);
  k.velocityMps=[_kitV[0]+_kitField[0]*(h/2),_kitV[1]+_kitField[1]*(h/2),
   _kitV[2]+_kitField[2]*(h/2)];
  k.ageS+=h;
  let hit=null;
  for(const b of p1){
   if(!(b.radius>0))continue;
   const dx=k.positionM[0]-b.p[0],dy=k.positionM[1]-b.p[1],
    dz=k.positionM[2]-b.p[2];
   if(Math.sqrt(dx*dx+dy*dy+dz*dz)<=b.radius){hit=b;break;}}
  if(hit){k.phase='impact';k.impactBody=hit.id||null;
   const hv=hit.v;
   const dx=k.velocityMps[0]-(hv?hv[0]:0),dy=k.velocityMps[1]-(hv?hv[1]:0),
    dz=k.velocityMps[2]-(hv?hv[2]:0);
   k.impactSpeedMps=Math.sqrt(dx*dx+dy*dy+dz*dz);break;}
  offset+=h;remaining-=h;
 }
}
/* Shared quadratic-drag half-step, in place on v: analytic decay of
 * the air-relative velocity over h at frozen density. Returns the
 * flow scratch (or null in vacuum) for heat/speed readers. */
function _dragInto(p,v,pts,beta,h,flow){
 if(!(beta>0)||!Number.isFinite(beta))beta=350; /* deep-local-101: raw beta NaN/negative anti-dragged debris/kit */
 if(!Number.isFinite(h)||h<0)h=0;
 const air=atmosphericFlowInto(p,v,pts,beta,flow);
 if(!air)return null;
 const scale=1/(1+air.rho*air.speed*h/(4*beta));
 v[0]=air.wind[0]+air.relative[0]*scale;
 v[1]=air.wind[1]+air.relative[1]*scale;
 v[2]=air.wind[2]+air.relative[2]*scale;
 return air;}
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
 if(!p||!v||!Number.isFinite(norm(p))||!Number.isFinite(norm(v)))return null; /* deep-local-101 */
 const total=Number.isFinite(massKg)&&massKg>0?Math.max(1,massKg):dragonReturn.massKg; /* deep-local-101: negative/Infinity mass fragments */
 if(!Number.isFinite(elapsed))elapsed=0;
 const frags=DEBRIS_FRACTIONS.map((frac,i)=>{
  const mass=total*frac,radius=Math.cbrt(3*mass/(4*Math.PI*250));
  const cdA=1.15*Math.PI*radius*radius;
  const hash=x=>{const s=Math.sin((i+1)*127.1+x*311.7)*43758.5453;return s-Math.floor(s);};
  const dir=unit([hash(1)-.5,hash(2)-.5,hash(3)-.5]);
  return {kind:'debris',massKg:mass,radiusM:radius,cdA,beta:mass/cdA,
   preserveBeta258:true,
   axisM:unit([hash(5)-.5,hash(6)-.5,hash(7)-.5]),
   angularVelocityRadS:mul(unit([hash(8)-.5,hash(9)-.5,hash(10)-.5]),
    .2+.8*hash(11)),
   quaternion:[0,0,0,1],aoaDeg:62,loadG:0,air:null,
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
const _debV=[0,0,0],_debField=[0,0,0],_debFlow=_makeFlowScratch();
function advanceDebris(debris,dt,points){
 /* deep-local-91 latent hang: same dt guard as
  * advanceSeparatedKit — dt=Infinity looped forever in
  * 1 s substeps, huge finite dt was unbounded, and a
  * fully resolved debris set still iterated every step. */
 if(!debris||!Number.isFinite(dt)||dt<=0||!Array.isArray(points))return; /* deep-local-101 */
 if(!Array.isArray(debris.fragments)||!debris.fragments.some(f=>f&&f.phase==='falling'&&f.positionM&&f.velocityMps))return; /* deep-local-101 */
 let remaining=Math.min(dt,86400),offset=0;
 while(remaining>1e-9){
  const _maxSp=Math.max(1,...debris.fragments.filter(f=>f&&f.phase==='falling'&&f.velocityMps).map(f=>norm(f.velocityMps)));const h=Math.min(remaining,Math.max(.02,Math.min(1,5000/_maxSp))), /* deep-local-139 adaptive debris step */pts=advancePoints(points,offset,1),ptsEnd=advancePoints(points,offset+h,2); /* deep-local-75 layered: pts/ptsEnd live together */ /* deep-local-40: second half-step vs end bodies (Galilean) */
  for(const f of debris.fragments){
   if(!f||f.phase!=='falling'||!f.positionM||!f.velocityMps)continue; /* deep-local-101 */
   f.ageS+=h;
   fieldInto(f.positionM,pts,_debField);
   _debV[0]=f.velocityMps[0]+_debField[0]*(h/2);
   _debV[1]=f.velocityMps[1]+_debField[1]*(h/2);
   _debV[2]=f.velocityMps[2]+_debField[2]*(h/2);
   /* Sutton-Graves nose-radius scaling from the capsule value. */
   const heatScale=Math.sqrt(1.8/Math.max(.05,f.radiusM));
   let air=_dragInto(f.positionM,_debV,pts,f.beta,h,_debFlow);
   /* root258 fragments rotate/load/heat from live conditions
    * under the same separated-body law as trunk/stages. */
   if(air)stepSeparatedRotation258(f,
    {...air,relative:air.relative?.slice()},h);
   const heat1=air?air.heat*heatScale:0;
   f.positionM=[f.positionM[0]+_debV[0]*h,f.positionM[1]+_debV[1]*h,
    f.positionM[2]+_debV[2]*h];
   air=_dragInto(f.positionM,_debV,ptsEnd,f.beta,h,_debFlow);
   const heat2=air?air.heat*heatScale:0,speed2=air?air.speed:0;
   fieldInto(f.positionM,ptsEnd,_debField);
   f.velocityMps=[_debV[0]+_debField[0]*(h/2),_debV[1]+_debField[1]*(h/2),
    _debV[2]+_debField[2]*(h/2)];
   const heat=(heat1+heat2)/2;
   if(!Number.isFinite(f.heatLoadJm2))f.heatLoadJm2=0;if(!Number.isFinite(f.glow))f.glow=0; /* deep-local-101 */
   f.heatLoadJm2+=heat*h;f.peakHeatWm2=Math.max(Number.isFinite(f.peakHeatWm2)?f.peakHeatWm2:0,heat);
   const target=EntryAero?EntryAero.shockGlowFor(heat,speed2,.78,0):Math.max(0,Math.min(1,(Math.log10(Math.max(1,heat))-4)/1.9))*Math.max(0,Math.min(1,(speed2-800)/4500)); /*161 debris/stage breakup heating*/
   f.glow+=(target-f.glow)*(1-Math.exp(-h/1.8));
   if(f.heatLoadJm2>=f.heatCapacityJm2){f.phase='burned';continue;}
   let hit=null;
   for(const b of ptsEnd){
    if(!b||!b.p||!(b.radius>0))continue; /* deep-local-101 */
    const dx=f.positionM[0]-b.p[0],dy=f.positionM[1]-b.p[1],
     dz=f.positionM[2]-b.p[2];
    if(Math.sqrt(dx*dx+dy*dy+dz*dz)<=(b.referenceRadius||b.radius)){hit=b;break;}}
   if(hit){const _rr=Math.hypot(f.positionM[0]-hit.p[0],f.positionM[1]-hit.p[1],f.positionM[2]-hit.p[2])||1,_rad=hit.referenceRadius||hit.radius;f.positionM=[hit.p[0]+(f.positionM[0]-hit.p[0])/_rr*_rad,hit.p[1]+(f.positionM[1]-hit.p[1])/_rr*_rad,hit.p[2]+(f.positionM[2]-hit.p[2])/_rr*_rad];f.phase='impact'; /* deep-local-139 surface projection */
    const hv=hit.v,om=hit.omega;
    const rx=f.positionM[0]-hit.p[0],ry=f.positionM[1]-hit.p[1],
     rz=f.positionM[2]-hit.p[2];
    const sx=(hv?hv[0]:0)+(om?om[1]*rz-om[2]*ry:0);
    const sy=(hv?hv[1]:0)+(om?om[2]*rx-om[0]*rz:0);
    const sz=(hv?hv[2]:0)+(om?om[0]*ry-om[1]*rx:0);
    const dx=f.velocityMps[0]-sx,dy=f.velocityMps[1]-sy,
     dz=f.velocityMps[2]-sz;
    f.impactSpeedMps=Math.sqrt(dx*dx+dy*dy+dz*dz);
    f.impactBody=hit.id||null;}
  }
  offset+=h;remaining-=h;
 }
}
// Fictional generic powered lander; not Dragon. Parameters are simulator
// assumptions, not a validated vehicle design. Terminal site guidance is local only.
const landerProfiles=Object.freeze({moon:Object.freeze({wetKg:20000,dryKg:6000,ispS:350,thrustN:220000,cdA:12}),mars:Object.freeze({wetKg:30000,dryKg:6500,ispS:380,thrustN:420000,cdA:20})});
// Simulator mass allocation, not measured spacecraft specifications.
// The original capsule return mass is kept; the kit is additive.
const dragonKitMass=Object.freeze({capsuleKg:9500,legsKg:420,enginesKg:620,structureKg:690,tpsKg:470});
const dragonKitDryKg=dragonKitMass.legsKg+dragonKitMass.enginesKg+dragonKitMass.structureKg+dragonKitMass.tpsKg;
/* deep-local-75: dragon-x profile is constant per body; cache the
 * frozen object instead of spreading per landing step/frame.
 * Every caller reads fields only (pose, cabin hero, step). */
const _dragonXProfiles={};
function landingProfile(id,vehicle='generic'){
 /* deep-local-97: own-property — landingProfile('constructor')
  * returned the inherited Object; beginPoweredLanding then
  * created a NaN-mass lander instead of refusing. */
 const p=Object.prototype.hasOwnProperty.call(landerProfiles,id)?landerProfiles[id]:null;if(!p)return null;
 if(vehicle!=='dragon-x')return p;
 let hit=_dragonXProfiles[id];
 if(!hit){
  const dryKg=dragonKitMass.capsuleKg+dragonKitDryKg;
  hit=Object.freeze({...p,dryKg,wetKg:dryKg+(p.wetKg-p.dryKg),
   massBreakdown:dragonKitMass});
  _dragonXProfiles[id]=hit;}
 return hit;
}
function beginPoweredLanding(s,id,vehicle='generic'){
 const p=landingProfile(id,vehicle);if(!p||!s||typeof s!=='object')return false; /* deep-local-101 */
 s.lander={id,vehicle,phase:'deorbit',burnRemaining:null,massKg:p.wetKg,fuelKg:p.wetKg-p.dryKg,dryKg:p.dryKg,thrustN:0,deltaV:0};
 if(vehicle==='dragon-x')Object.assign(s.lander,{legFraction:0,tps:dragonXThermalState(),kitAttached:true,massBreakdown:dragonKitMass,autoLegs:true,autoPorts:true,engineArmed:true});
 return true;
}
function commandDragonX(s,action){
 const l=s&&s.lander; /* deep-local-101 */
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
 const b=Object.prototype.hasOwnProperty.call(bodies,id)?bodies[id]:null;if(!b||!landingProfile(id,'dragon-x')||!r||!v||!Number.isFinite(norm(r))||!Number.isFinite(norm(v))||!(limit>0)||!Number.isFinite(limit))return null; /* deep-local-97/101 */
 const point={id,p:[0,0,0],v:[0,0,0],omega,mu:b[1],radius:b[0]},st=start(r,v);beginPoweredLanding(st,id,'dragon-x');
 const pts=[point],frame=_makeLandingFrame(),flow=_makeFlowScratch();
 let n=0;while(norm(st.p)>b[0]&&n++<180000&&!st.lander.tps.failure&&st.lander.fuelKg>0){
  const f=landingFrameInto(st,point,frame),
   air=atmosphericFlowInto(st.p,st.v,pts,350,flow);
  poweredLandingStep(st,f.height<1000||air?.rho>1e-8?.05:.25,pts,limit);
 }
 const f=landingFrame(st,point),lowSpeed=f.height<=0&&norm(f.relative)<2&&st.lander.legFraction>=.999&&!st.lander.tps.failure,ok=lowSpeed&&st.lander.fuelKg>1000;
 return {ok,lowSpeed,reserveRequiredKg:1000,fuelKg:st.lander.fuelKg,contactSpeedMps:norm(f.relative),heightM:f.height,phase:st.lander.phase,model:'two-body fuel feasibility preview, terrain unverified'};
}
const _landR=[0,0,0];
function landingFrameInto(s,body,out){
 if(!s||!s.p||!s.v||!body||!body.p||!out||!out.up||!out.relative||!out.horizontal||!out.surfaceV)return out; /* deep-local-101 */
 const r=_landR;
 r[0]=s.p[0]-body.p[0];r[1]=s.p[1]-body.p[1];r[2]=s.p[2]-body.p[2];
 const radius=norm(r),uk=1/Math.max(1e-20,radius);
 out.up[0]=r[0]*uk;out.up[1]=r[1]*uk;out.up[2]=r[2]*uk;
 const bv=body.v,om=body.omega;
 out.surfaceV[0]=(bv?bv[0]:0)+(om?om[1]*r[2]-om[2]*r[1]:0);
 out.surfaceV[1]=(bv?bv[1]:0)+(om?om[2]*r[0]-om[0]*r[2]:0);
 out.surfaceV[2]=(bv?bv[2]:0)+(om?om[0]*r[1]-om[1]*r[0]:0);
 out.relative[0]=s.v[0]-out.surfaceV[0];
 out.relative[1]=s.v[1]-out.surfaceV[1];
 out.relative[2]=s.v[2]-out.surfaceV[2];
 out.vertical=dot(out.relative,out.up);
 out.horizontal[0]=out.relative[0]-out.up[0]*out.vertical;
 out.horizontal[1]=out.relative[1]-out.up[1]*out.vertical;
 out.horizontal[2]=out.relative[2]-out.up[2]*out.vertical;
 out.horizontalSpeed=norm(out.horizontal);
 out.height=radius-((Number.isFinite(body.surfaceRadius)&&body.surfaceRadius>0?body.surfaceRadius:Number.isFinite(body.referenceRadius)&&body.referenceRadius>0?body.referenceRadius:Number.isFinite(body.radius)&&body.radius>0?body.radius:0)); /* deep-local-101 */
 out.radius=radius;
 return out;}
function _makeLandingFrame(){
 return {up:[0,0,0],relative:[0,0,0],vertical:0,horizontal:[0,0,0],
  horizontalSpeed:0,height:0,radius:0,surfaceV:[0,0,0]};}
function landingFrame(s,body){
 return landingFrameInto(s,body,_makeLandingFrame());}
// Target is expressed in the same inertial basis as the body. The
// caller updates it from geographic coordinates and rotation every step.
const _targetU=[0,0,0],_targetD=[0,0,0];
function landingTargetInto(f,dir,out){
 if(!f||!f.up||!dir||!out||!out.direction||!Number.isFinite(norm(dir))){if(out){out.distanceM=Infinity;if(out.direction){out.direction[0]=0;out.direction[1]=0;out.direction[2]=0;}}return out;} /* deep-local-101 */
 const uk=1/Math.max(1e-20,norm(dir));
 _targetU[0]=dir[0]*uk;_targetU[1]=dir[1]*uk;_targetU[2]=dir[2]*uk;
 const c=Math.max(-1,Math.min(1,dot(f.up,_targetU))),angle=Math.acos(c);
 _targetD[0]=_targetU[0]-f.up[0]*c;_targetD[1]=_targetU[1]-f.up[1]*c;
 _targetD[2]=_targetU[2]-f.up[2]*c;
 const dk=1/Math.max(1e-20,norm(_targetD));
 out.direction[0]=_targetD[0]*dk;out.direction[1]=_targetD[1]*dk;
 out.direction[2]=_targetD[2]*dk;
 out.distanceM=angle*f.radius;
 return out;}
function landingTarget(f,dir){
 return landingTargetInto(f,dir,{distanceM:0,direction:[0,0,0]});}

/* Finite plane correction, not an instantaneous change of velocity.
   A bounded feedback law follows a requested inertial plane while
   maintaining approximately the original circular orbit radius. */
const _planeR=[0,0,0],_planeV=[0,0,0],_planeUp=[0,0,0],_planeN=[0,0,0],
 _planeNormal=[0,0,0],_planeTmp=[0,0,0],_planeTmp2=[0,0,0];
function _unitInto(a,out){
 const k=1/Math.max(1e-20,norm(a));
 out[0]=a[0]*k;out[1]=a[1]*k;out[2]=a[2]*k;return out;}
function planeChangeCommandInto(s,body,l,limit,out){
 if(!s||!s.p||!s.v||!body||!body.p||!l||!l.planeNormal||!out||!out.cmd||!(body.mu>0)||!Number.isFinite(body.mu)){if(out){out.done=false;out.err=Infinity;out.off=0;if(out.cmd){out.cmd[0]=0;out.cmd[1]=0;out.cmd[2]=0;}}return out;} /* deep-local-101 */
 if(!(limit>=0)||!Number.isFinite(limit))limit=0;
 const r=_planeR,v=_planeV,bv=body.v;
 r[0]=s.p[0]-body.p[0];r[1]=s.p[1]-body.p[1];r[2]=s.p[2]-body.p[2];
 v[0]=s.v[0]-(bv?bv[0]:0);v[1]=s.v[1]-(bv?bv[1]:0);
 v[2]=s.v[2]-(bv?bv[2]:0);
 const R=norm(r);
 _unitInto(r,_planeUp);_unitInto(l.planeNormal,_planeN);
 _planeTmp[0]=r[1]*v[2]-r[2]*v[1];_planeTmp[1]=r[2]*v[0]-r[0]*v[2];
 _planeTmp[2]=r[0]*v[1]-r[1]*v[0];
 _unitInto(_planeTmp,_planeNormal);
 const err=Math.acos(Math.max(-1,Math.min(1,dot(_planeNormal,_planeN)))),
  off=dot(r,_planeN),vc=Math.sqrt(body.mu/R);
 out.err=err;out.off=off;
 if(err<.0005&&Math.abs(off)<500){
  out.done=true;out.cmd[0]=0;out.cmd[1]=0;out.cmd[2]=0;return out;}
 /* tangent=unit(cross(n,up)) into _planeTmp;
  * side=unit(sub(n,mul(up,dot(n,up)))) into _planeTmp2 */
 _planeTmp[0]=_planeN[1]*_planeUp[2]-_planeN[2]*_planeUp[1];
 _planeTmp[1]=_planeN[2]*_planeUp[0]-_planeN[0]*_planeUp[2];
 _planeTmp[2]=_planeN[0]*_planeUp[1]-_planeN[1]*_planeUp[0];
 _unitInto(_planeTmp,_planeTmp);
 const nd=dot(_planeN,_planeUp);
 _planeTmp2[0]=_planeN[0]-_planeUp[0]*nd;
 _planeTmp2[1]=_planeN[1]-_planeUp[1]*nd;
 _planeTmp2[2]=_planeN[2]-_planeUp[2]*nd;
 _unitInto(_planeTmp2,_planeTmp2);
 const sideK=Math.max(-100,Math.min(100,-off/30));
 const radial=Math.max(-50,Math.min(50,(l.planeRadiusM-R)/20));
 /* dv = want + up*radial - v, want = tangent*vc + side*sideK */
 const dvx=_planeTmp[0]*vc+_planeTmp2[0]*sideK+_planeUp[0]*radial-v[0];
 const dvy=_planeTmp[1]*vc+_planeTmp2[1]*sideK+_planeUp[1]*radial-v[1];
 const dvz=_planeTmp[2]*vc+_planeTmp2[2]*sideK+_planeUp[2]*radial-v[2];
 const mag=Math.sqrt(dvx*dvx+dvy*dvy+dvz*dvz);
 const k=Math.min(limit,mag/2)/Math.max(1e-20,mag);
 out.done=false;out.cmd[0]=dvx*k;out.cmd[1]=dvy*k;out.cmd[2]=dvz*k;
 return out;}
function planeChangeCommand(s,body,l,limit){
 return planeChangeCommandInto(s,body,l,limit,
  {done:false,cmd:[0,0,0],err:0,off:0});}
function beginPlaneChange(s,body,normal,postWaitS=0){
 const l=s&&s.lander;if(!l||!body||!body.p||!s.p||!s.v||!Array.isArray(normal)||!normal.every(Number.isFinite)||norm(normal)<.5||!Number.isFinite(postWaitS)||postWaitS<0||!Number.isFinite(l.massKg)||!(l.massKg>0)||!Number.isFinite(l.fuelKg))return false; /* deep-local-101 */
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
 if(!l||typeof l!=='object')return dragonXThermalState(); /* deep-local-101 */
 if(!Number.isFinite(dt)||dt<0)dt=0;
 const t=l.tps||(l.tps=dragonXThermalState());
 /* deep-local-101: NaN heat/q read as calm (||0) and unlocked
  * the engine ports in entry. Unknown air with an air state
  * present fails closed; no air state is vacuum. */
 const heat=air?(Number.isFinite(air.heat)?air.heat:Infinity):0,q=air?(Number.isFinite(air.q)?air.q:Infinity):0;
 if(heat>35000||q>8000)t.entryLock=true;else if(heat<25000&&q<6000)t.entryLock=false;
 const open=(l.autoPorts===false?!!l.portsCommanded:request)&&!t.entryLock&&!t.failure;
 t.portFraction=Math.max(0,Math.min(1,(Number.isFinite(t.portFraction)?t.portFraction:0)+(open?dt/2:-dt/2))); /* deep-local-101 */
 t.engineInhibited=!open||l.engineArmed===false||t.portFraction<1-1e-8;
 t.phase=t.failure?'breakup':t.entryLock?'entry protected':open?(t.engineInhibited?'opening engine ports':'engine ports open'):(t.portFraction>0?'closing engine ports':'protected');
 if(t.entryLock){l.legsCommanded=false;l.legFraction=Math.max(0,(l.legFraction||0)-dt/8);}
 return t;
}
function updateDragonXThermal(s,dt){
 const l=s&&s.lander;if(l?.vehicle!=='dragon-x'||!l.tps||!Number.isFinite(dt)||dt<0)return; /* deep-local-101 */
 const t=l.tps,air=s.air,heat=Number.isFinite(air?.heat)&&air.heat>0?air.heat:0;
 if(!Number.isFinite(t.heatLoadJm2))t.heatLoadJm2=0;
 t.heatLoadJm2+=heat*dt;t.peakHeatWm2=Math.max(Number.isFinite(t.peakHeatWm2)?t.peakHeatWm2:0,heat);t.peakG=Math.max(Number.isFinite(t.peakG)?t.peakG:0,Number.isFinite(s.load)?s.load:0);
 returnThermal(t,heat*(1+2*t.portFraction*(t.entryLock?1:0)),air?.speed||0,s.load,dt,s.elapsed);
}
// Couple the radial descent to horizontal braking time-to-go. Holding
// 20 km until horizontal velocity is zero wastes fuel against gravity.
// Keep an explicit terminal margin for legs, thrust interlocks and flare.
// The existing acceleration, fuel, thermal and contact constraints remain.
function dragonXBrakingVertical(height,horizontalSpeed,maxAccel,netBraking){
 if(!Number.isFinite(height)||height<0)height=0; /* deep-local-101 */
 if(!Number.isFinite(horizontalSpeed)||horizontalSpeed<0)horizontalSpeed=0;
 if(!Number.isFinite(maxAccel))maxAccel=1;
 if(!Number.isFinite(netBraking))netBraking=.2;
 const timeToGo=.65*horizontalSpeed/Math.max(1,maxAccel)+16;
 return -Math.min(400,.65*Math.sqrt(2*Math.max(.2,netBraking)*Math.max(0,height)),Math.max(0,height)/timeToGo);
}
const _landFrameOut=_makeLandingFrame(),_landFlow=_makeFlowScratch(),
 _landCmd=[0,0,0],_landTmp=[0,0,0],_landTmp2=[0,0,0],
 _landTargetOut={distanceM:0,direction:[0,0,0]},
 _planeOut={done:false,cmd:[0,0,0],err:0,off:0};
function poweredLandingStep(s,dt,points,limit=G0){
 const l=s&&s.lander,p=landingProfile(l?.id,l?.vehicle);
 let body=null;
 if(Array.isArray(points))for(const b of points)if(b&&b.id===l?.id){body=b;break;}
 /* deep-local-101: dt Infinity / limit NaN / NaN lander mass
  * or fuel NaN'd fuel/mass/deltaV in one step. */
 if(!p||!body||!(dt>0)||!Number.isFinite(dt)||!(limit>=0)||!Number.isFinite(limit)||!Number.isFinite(l.massKg)||!(l.massKg>0)||!Number.isFinite(l.fuelKg)||l.fuelKg<0)return false;
 const f=landingFrameInto(s,body,_landFrameOut),h=Math.max(0,f.height);
 if(l.vehicle==='dragon-x'){if(l.phase==='deorbit'&&l.burnRemaining===null&&f.height<=(l.id==='mars'?80000:40000)&&f.vertical<=0){l.phase='braking';l.burnRemaining=0;}const air=atmosphericFlowInto(s.p,s.v,points,l.massKg/p.cdA,_landFlow),request=l.phase!=='await-window'&&l.phase!=='coast'&&l.phase!=='fuel exhausted'&&limit>0&&l.fuelKg>0;
  const t=dragonXInterlock(l,air,dt,request);
  if(l.autoLegs!==false&&!t.entryLock&&!t.failure&&h<=1500&&f.vertical<0&&(l.phase==='braking'||l.phase==='descent'||l.phase==='terminal'))l.legsCommanded=true;
  if(!t.entryLock&&!t.failure){const fraction=Math.max(0,Math.min(1,(l.legFraction||0)+(l.legsCommanded?1:-1)*dt/8));l.legFraction=fraction<1e-10?0:fraction>1-1e-10?1:fraction;}
  if(t.failure||request&&t.engineInhibited){l.thrustN=0;l.thrustVector=[0,0,0];controlled(s,dt,points,_ZERO_THRUST,l.massKg/p.cdA);return true;}
 }
 const g=body.mu/(f.radius*f.radius),effectiveMax=Math.max(0,Math.min(limit,p.thrustN/l.massKg,l.fuelKg*p.ispS*G0/(dt*l.massKg)));
 const cmd=_landCmd;cmd[0]=0;cmd[1]=0;cmd[2]=0;
 if(l.phase==='plane-change'){
  const result=planeChangeCommandInto(s,body,l,effectiveMax,_planeOut);l.planeErrorRad=result.err;l.planeOffsetM=result.off;
  if(result.done){l.planeFinishedAt=s.elapsed;l.planeFuelKg=l.planeStartFuelKg-l.fuelKg;l.departureWaitS=s.elapsed+(l.postPlaneWaitS||0);l.phase=l.postPlaneWaitS>0?'await-window':'deorbit';}
  else if(s.elapsed-l.planeStartedAt>1200||l.fuelKg<1000||f.height<40000){l.windowAborted='plane change limit reached; emergency descent';l.phase='braking';}
  else{cmd[0]=result.cmd[0];cmd[1]=result.cmd[1];cmd[2]=result.cmd[2];}
 }
 if(l.phase==='plane-change'){}else if(l.phase==='await-window'){
  if(f.height<40000){l.phase='braking';l.windowAborted='parking altitude fell below 40 km; emergency descent';}else if(s.elapsed+1e-8>=l.departureWaitS)l.phase='deorbit';else{l.thrustN=0;l.thrustVector=[0,0,0];controlled(s,dt,points,cmd,l.massKg/p.cdA);return true;}
 }
 if(l.phase==='plane-change'){}else if(l.phase==='deorbit'){
  // Coast to a low approach before braking. The Moon needs a vacuum
  // approach clearance, while Mars also benefits from atmospheric drag.
  if(l.burnRemaining===null&&f.height<=(l.vehicle==='dragon-x'&&l.id==='mars'?80000:40000)&&f.vertical<=0){l.phase='braking';l.burnRemaining=0;return poweredLandingStep(s,dt,points,limit);}
  if(l.burnRemaining===null)l.burnRemaining=retrogradeDeltaV(body.mu,f.radius,(body.surfaceRadius||body.referenceRadius||body.radius)+(l.id==='moon'?10000:20000))||0;
  const burn=Math.min(effectiveMax,l.burnRemaining/dt),bv=body.v;
  _landTmp[0]=s.v[0]-(bv?bv[0]:0);_landTmp[1]=s.v[1]-(bv?bv[1]:0);
  _landTmp[2]=s.v[2]-(bv?bv[2]:0);
  _unitInto(_landTmp,_landTmp);
  cmd[0]=_landTmp[0]*-burn;cmd[1]=_landTmp[1]*-burn;cmd[2]=_landTmp[2]*-burn;
  l.burnRemaining=Math.max(0,l.burnRemaining-burn*dt);
  if(l.burnRemaining<=1e-7)l.phase='coast';
 }else if(l.phase==='coast'){
  if(f.height<(l.vehicle==='dragon-x'&&l.id==='mars'?80000:40000)&&f.vertical<0)l.phase='braking';
 }else if(effectiveMax>0){
  const bv=body.v;
  const inertial=_landTmp,tan=_landTmp2;
  inertial[0]=s.v[0]-(bv?bv[0]:0);inertial[1]=s.v[1]-(bv?bv[1]:0);
  inertial[2]=s.v[2]-(bv?bv[2]:0);
  const idot=dot(inertial,f.up);
  tan[0]=inertial[0]-f.up[0]*idot;tan[1]=inertial[1]-f.up[1]*idot;
  tan[2]=inertial[2]-f.up[2]*idot;
  const support=g-dot(tan,tan)/f.radius,braking=Math.max(.2,effectiveMax-g);
  if(l.phase==='braking'&&f.horizontalSpeed<80)l.phase='descent';if(l.phase==='descent'&&h<150)l.phase='terminal';
  const target=body.targetDirection?landingTargetInto(f,body.targetDirection,_landTargetOut):null;
  l.targetErrorM=target?.distanceM??null;
  const local=target&&target.distanceM<20000&&l.phase!=='braking';
  l.targetStatus=target?(local?'terminal guidance':'outside terminal guidance range'):'untargeted';
  // Preserve altitude until a reachable local target has been approached.
  const hold=local&&h<Math.max(30,Math.min(3000,target.distanceM*.3))&&target.distanceM>12;
  const desired=hold?Math.max(0,Math.min(40,(Math.max(30,Math.min(3000,target.distanceM*.3))-h)*.1)):l.phase==='braking'?(l.vehicle==='dragon-x'?dragonXBrakingVertical(h,f.horizontalSpeed,effectiveMax,braking):-Math.min(100,Math.max(0,(h-20000)/100))):-Math.max(.6,Math.min(500,Math.sqrt(2*braking*h)*.8,Math.max(.6,h*.4)));
  const radial=Math.max(-effectiveMax,Math.min(effectiveMax,support+(desired-f.vertical)/Math.max(.7,dt*4)));
  const horizontalCap=Math.sqrt(Math.max(0,effectiveMax**2-radial**2));
  /* wanted/error/lateral in _landTmp (inertial dead) + _landTmp2 */
  if(local){
   const wk=Math.min(80,target.distanceM*.15,Math.sqrt(Math.max(0,target.distanceM)*Math.max(.1,horizontalCap)));
   _landTmp[0]=target.direction[0]*wk;_landTmp[1]=target.direction[1]*wk;
   _landTmp[2]=target.direction[2]*wk;
  }else{_landTmp[0]=0;_landTmp[1]=0;_landTmp[2]=0;}
  _landTmp[0]-=f.horizontal[0];_landTmp[1]-=f.horizontal[1];
  _landTmp[2]-=f.horizontal[2];
  const errNorm=norm(_landTmp);
  const latK=Math.min(horizontalCap,errNorm/Math.max(2,dt*4)),
   unitK=1/Math.max(1e-20,errNorm);
  cmd[0]=f.up[0]*radial+_landTmp[0]*unitK*latK;
  cmd[1]=f.up[1]*radial+_landTmp[1]*unitK*latK;
  cmd[2]=f.up[2]*radial+_landTmp[2]*unitK*latK;
 }
 const acc=norm(cmd),fuel=Math.min(l.fuelKg,acc*l.massKg*dt/(p.ispS*G0));l.thrustVector=cmd.slice();l.thrustN=acc*l.massKg;l.fuelKg-=fuel;l.massKg=p.dryKg+l.fuelKg;l.deltaV+=acc*dt;if(l.fuelKg<=1e-8)l.phase='fuel exhausted';controlled(s,dt,points,cmd,l.massKg/p.cdA);return true;
}

// Local two-body planning preview. No live position or velocity is overwritten.
// Orbit plane changes, terrain and third-body perturbations are not included.
function rotateAxis(v,axis,angle){
 if(!v||!axis||!Number.isFinite(angle)||!Number.isFinite(norm(v)))return v&&v.slice?v.slice():[0,0,0]; /* deep-local-101 */
 const u=unit(axis);if(norm(u)<.5)return v.slice();
 return add(add(mul(v,Math.cos(angle)),mul(cross(u,v),Math.sin(angle))),mul(u,dot(u,v)*(1-Math.cos(angle))));
}
function predictPoweredFootprint(id,r,v,omega,limit=G0,vehicle='generic'){
 const b=Object.prototype.hasOwnProperty.call(bodies,id)?bodies[id]:null;if(!landingProfile(id)||!b||!(limit>0)||!Number.isFinite(limit)||!r||!v||!Number.isFinite(norm(r))||!Number.isFinite(norm(v)))return null; /* deep-local-97/101 */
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
 if(!r||!v||!omega||!target||!Number.isFinite(norm(r))||!Number.isFinite(norm(v))||!Number.isFinite(norm(omega))||!Number.isFinite(norm(target)))return {status:'requires near-circular parking orbit'}; /* deep-local-101 */
 const b=Object.prototype.hasOwnProperty.call(bodies,id)?bodies[id]:null,radius=norm(r),speed=norm(v),normal=unit(cross(r,v)),rate=Math.sqrt((b?.[1]||0)/radius**3),period=2*Math.PI/rate,spin=norm(omega);
 if(!b||!landingProfile(id)||!(radius>b[0]+40000&&rate>0)||norm(normal)<.5||norm(target)<.5||Math.abs(dot(unit(r),unit(v)))>.02||Math.abs(speed-radius*rate)>radius*rate*.025)return {status:'requires near-circular parking orbit'};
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
function retrogradeDeltaV(mu,r,periapsis){if(!(mu>0&&r>periapsis&&periapsis>0)||!Number.isFinite(mu)||!Number.isFinite(r)||!Number.isFinite(periapsis))return null; /* deep-local-101 */return Math.sqrt(mu/r)-Math.sqrt(mu*(2/r-2/(r+periapsis)));}
function perigeeBurnArc(e){return e<0.3?0.8:e<0.7?0.65:0.5;} /* takeover-8 */
/* Kepler time to perilune on an inbound ellipse (Infinity
 * otherwise). TEI finite-burn centring: the burn used to
 * start AT perilune and run entirely outbound, paying
 * Oberth loss as speed fell away from perilune. Starting
 * half a burn-duration early centres the arc on perilune,
 * where speed is highest — measured on the polish26 round
 * trip, TEI at the same perilune fell 293.5 -> 272.4 m/s
 * (flagship) with entry gamma/g/shield unchanged in kind.
 * Predictor and flown burn use the same lead so the priced
 * candidate is the flown candidate. */
const _ttpH=[0,0,0],_ttpE=[0,0,0];
function timeToPeriluneS(rVec,vVec,mu){
 if(!rVec||!vVec||!(mu>0)||!Number.isFinite(mu)||!Number.isFinite(norm(rVec))||!Number.isFinite(norm(vVec))||!(norm(rVec)>0))return Infinity; /* deep-local-101: NaN lead time */
 const r=norm(rVec),vr=dot(rVec,vVec)/r;if(!(vr<0))return Infinity;
 const eps=dot(vVec,vVec)/2-mu/r;if(eps>=0)return Infinity;
 const h=_crossInto(rVec,vVec,_ttpH),eVec=_eccInto(vVec,h,mu,r,rVec,_ttpE),e=norm(eVec);
 if(e<1e-6||e>=1)return Infinity;
 const nu=-Math.acos(Math.max(-1,Math.min(1,dot(eVec,rVec)/(e*r))));
 const E=2*Math.atan(Math.sqrt((1-e)/(1+e))*Math.tan(nu/2));
 const M=E-e*Math.sin(E),a=-mu/(2*eps);
 return -M/Math.sqrt(mu/(a*a*a));
}
function perigeeBurnNow(e,cosNu,rPeri,vr){
 if(e<0.01)return true;
 if(cosNu<=Math.cos(perigeeBurnArc(e)))return false;
 /* Pre-perigee burns lower perigee; if it has decayed toward
  * the atmosphere, burn only after perigee passage. */
 if(rPeri<bodies.earth[0]+400000&&vr<0)return false;
 return true;
}
/* moon213 predictor/flown thrust parity: physics step() caps
 * flown thrust at min(thrustN, availableThrustN) when the
 * latter is finite (Draco capability / feed / damage, set by
 * propulsionSync and stepComponentAssemblies in the browser;
 * absent in headless fixtures, where rated thrust flies).
 * The predictors modelled rated thrustN only, so a capped
 * ship armed final on a full-thrust prediction, flew the
 * multi-pass final burn at capped thrust, slipped arrival
 * by ~a phasing period and missed by ~170 Mm (browser
 * moon212: final d1.85 vs fixture d26.9, transfer min
 * 170,735 km, capture only d68.2; headless avail-800 repro:
 * pred 3,060 km at first check, final d2.04, no capture by
 * d85). Mirror the flown cap exactly. */
function effectiveThrustN(prop){
 const rated=prop&&Number.isFinite(prop.thrustN)&&prop.thrustN>0?
  prop.thrustN:1600;
 return prop&&Number.isFinite(prop.availableThrustN)?
  Math.max(0,Math.min(rated,prop.availableThrustN)):rated;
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
 if(!prop)return; /* deep-local-101 */
 prop[key+'Burned']=0;prop[key+'BaseDv']=Number.isFinite(prop.usedDeltaVMps)?prop.usedDeltaVMps:0;
}
function trackBurn(prop,key){
 if(!prop)return 0; /* deep-local-101 */
 const used=Number.isFinite(prop.usedDeltaVMps)?prop.usedDeltaVMps:0;
 if(prop[key+'BaseDv']===undefined)
  prop[key+'BaseDv']=used-(prop[key+'Burned']||0);
 if(!Number.isFinite(prop[key+'BaseDv']))prop[key+'BaseDv']=used;
 prop[key+'Burned']=Math.max(0,used-prop[key+'BaseDv']); /* deep-local-101 */
 return prop[key+'Burned'];
}
function maintenanceCmd(prop,s,vVec){
 if(!prop||!s||!vVec||!Number.isFinite(s.elapsed))return null; /* deep-local-101 */
 const fresh=prop._maintLast===undefined||!Number.isFinite(prop._maintLast)||
  s.elapsed-prop._maintLast>3600||s.elapsed<prop._maintLast; /* deep-local-101: clock rebase never refreshed */
 if(fresh)startBurn(prop,'_maint');
 prop._maintLast=s.elapsed;
 if(trackBurn(prop,'_maint')>=9999)return null;
 return _cmdUnitScaled(vVec,1e6); /* deep-local-76 pooled command (defined below; sole caller returns it straight to step()) */
}
/* moon217 apoapsis perigee-maintenance budget/guard, shared by
 * phasing and final and mirrored in predictMoonApproachInto:
 * 25 m/s per apoapsis pass (raising perigee at apoapsis is
 * cheap; the uncapped burn spent ~180-210 m/s through the
 * moon216 run-3 approach) and never inside 120 Mm of the Moon,
 * where osculating perigee is a perturbation artefact and a
 * prograde burn only raises arrival v-infinity. The arc latch
 * resets when the ship leaves the apoapsis region (callers). */
function apoMaintCmd(prop,vVec,shipMoonDist){
 if(!prop)return null;
 /* Scoped like the margin floor: heavy Dragon-alone geometry
  * is proven with the uncapped burn (polish26); the waste
  * mechanism priced here is the light-kit TLI branch. */
 if(!captureMarginFloorApplies(prop))
  return _cmdUnitScaled(vVec,1e6);
 if(shipMoonDist<=1.2e8)return null;
 if(!prop._apoMaintArc){prop._apoMaintArc=true;
  startBurn(prop,'_apoMaint');}
 if(trackBurn(prop,'_apoMaint')>=25)return null;
 return _cmdUnitScaled(vVec,1e6);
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
 const atHour=(h)=>{let st=cache.get(h);if(!st){st={p:[0,0,0],v:[0,0,0]};if(norm(v0)>1)keplerPropagateInto(p0,v0,mu,h*3600,st);else{st.p[0]=p0[0];st.p[1]=p0[1];st.p[2]=p0[2];st.v[0]=v0[0];st.v[1]=v0[1];st.v[2]=v0[2];}cache.set(h,st);}return st;};
 let lastH=-1,lastA=null,lastB=null;
 /* root303 exact-t memo: RK4 stages probe t+h twice and the
  * loop probes t again in accel; atInto is a pure function of
  * t, so returning the identical numbers for an identical t
  * is bit-identical flown behaviour, only cheaper. */
 let _memoT=null;const _memoP=[0,0,0],_memoV=[0,0,0];
 /* deep-local-74: atInto writes caller-owned out {p,v} (predictor
  * loops keep a loop scratch and a separate accel scratch, so an
  * RK4 stage probe never overwrites the loop's Moon state);
  * at() keeps the fresh-state contract. Same Hermite arithmetic. */
 const atInto=(t,out)=>{
  if(t===_memoT){out.p[0]=_memoP[0];out.p[1]=_memoP[1];
   out.p[2]=_memoP[2];out.v[0]=_memoV[0];out.v[1]=_memoV[1];
   out.v[2]=_memoV[2];return out;}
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
  out.p[0]=h00*a.p[0]+h10*a.v[0]+h01*b.p[0]+h11*b.v[0];
  out.p[1]=h00*a.p[1]+h10*a.v[1]+h01*b.p[1]+h11*b.v[1];
  out.p[2]=h00*a.p[2]+h10*a.v[2]+h01*b.p[2]+h11*b.v[2];
  out.v[0]=d00*a.p[0]+d10*a.v[0]+d01*b.p[0]+d11*b.v[0];
  out.v[1]=d00*a.p[1]+d10*a.v[1]+d01*b.p[1]+d11*b.v[1];
  out.v[2]=d00*a.p[2]+d10*a.v[2]+d01*b.p[2]+d11*b.v[2];
  _memoT=t;_memoP[0]=out.p[0];_memoP[1]=out.p[1];_memoP[2]=out.p[2];
  _memoV[0]=out.v[0];_memoV[1]=out.v[1];_memoV[2]=out.v[2];
  return out;};
 return {dist0,atInto,at(t){return atInto(t,{p:[0,0,0],v:[0,0,0]});}};
}
/* RK4 step for guidance prediction. Velocity Verlet at the
 * old prediction steps (5-60 s) left ~80 km of perigee noise
 * between neighbouring TEI delta-v candidates — gamma read
 * discontinuous (-2.8 vs -7.0 deg for 0.04 m/s), so no
 * corridor bisection could converge. RK4 at 2-3x the step
 * has (n h)^4 phase error: smooth in delta-v, similar cost. */
/* deep-local-74: rk4Step writes caller-owned outP/outV; stage
 * vectors live in a per-predictor scratch bundle (a1..a4 must all
 * survive to the weighted sum). accel(pp,vv,tt,outA) writes its
 * acceleration into outA. Arithmetic order unchanged. */
function makeRk4Scratch(){return {p2:[0,0,0],v2:[0,0,0],p3:[0,0,0],
 v3:[0,0,0],p4:[0,0,0],v4:[0,0,0],a1:[0,0,0],a2:[0,0,0],
 a3:[0,0,0],a4:[0,0,0]};}
function rk4Step(p,v,t,dt,accel,outP,outV,sc){
 const h=dt/2,p2=sc.p2,v2=sc.v2,p3=sc.p3,v3=sc.v3,p4=sc.p4,v4=sc.v4;
 const a1=accel(p,v,t,sc.a1);
 p2[0]=p[0]+v[0]*h;p2[1]=p[1]+v[1]*h;p2[2]=p[2]+v[2]*h;
 v2[0]=v[0]+a1[0]*h;v2[1]=v[1]+a1[1]*h;v2[2]=v[2]+a1[2]*h;
 const a2=accel(p2,v2,t+h,sc.a2);
 p3[0]=p[0]+v2[0]*h;p3[1]=p[1]+v2[1]*h;p3[2]=p[2]+v2[2]*h;
 v3[0]=v[0]+a2[0]*h;v3[1]=v[1]+a2[1]*h;v3[2]=v[2]+a2[2]*h;
 const a3=accel(p3,v3,t+h,sc.a3);
 p4[0]=p[0]+v3[0]*dt;p4[1]=p[1]+v3[1]*dt;p4[2]=p[2]+v3[2]*dt;
 v4[0]=v[0]+a3[0]*dt;v4[1]=v[1]+a3[1]*dt;v4[2]=v[2]+a3[2]*dt;
 const a4=accel(p4,v4,t+dt,sc.a4),w=dt/6;
 outP[0]=p[0]+w*(v[0]+2*v2[0]+2*v3[0]+v4[0]);
 outP[1]=p[1]+w*(v[1]+2*v2[1]+2*v3[1]+v4[1]);
 outP[2]=p[2]+w*(v[2]+2*v2[2]+2*v3[2]+v4[2]);
 outV[0]=v[0]+w*(a1[0]+2*a2[0]+2*a3[0]+a4[0]);
 outV[1]=v[1]+w*(a1[1]+2*a2[1]+2*a3[1]+a4[1]);
 outV[2]=v[2]+w*(a1[2]+2*a2[2]+2*a3[2]+a4[2]);
}
/* deep-local-77 cold pooling: predictor scratch bundle + in-place
 * best (was 6 allocs per improvement, ~20-30k/candidate). Sequential
 * searches only; base/candidate use separate out structs. */
const _pmaScr={p:[0,0,0],v:[0,0,0],pNext:[0,0,0],vNext:[0,0,0],pole:[0,0,1],
 moonLoop:{p:[0,0,0],v:[0,0,0]},moonAccel:{p:[0,0,0],v:[0,0,0]},
 h:[0,0,0],vh:[0,0,0],e:[0,0,0],ja:[0,0,0],rk4:null};
const _moonBestBase=_makeMoonBest0(),_moonBestCand=_makeMoonBest0();
function _makeMoonBest0(){return {dist:Infinity,err:null,moonDir:null,moonVelDir:null,moonVel:null,moonDist:0,vRelMoon:null,t:0,fuelUsedKg:0,
 _err:[0,0,0],_moonDir:[0,0,0],_moonVelDir:[0,0,0],_moonVel:[0,0,0],_vRel:[0,0,0]};}
function predictMoonApproachInto(s,earth,moon,finalBurn,dvAlong,opts,out,sharedPred){
 if(!s||!s.p||!s.v||!earth||!earth.p||!moon||!moon.p||!out)return out; /* deep-local-101 */
 if(!Number.isFinite(dvAlong))dvAlong=0;
 const mu=bodies.earth[1],muM=bodies.moon[1],prop=s.propulsion;
 const _ev=earth.v||_guidZero;
 const _mdx=moon.p[0]-earth.p[0],_mdy=moon.p[1]-earth.p[1],_mdz=moon.p[2]-earth.p[2];const moonDist=Math.sqrt(_mdx*_mdx+_mdy*_mdy+_mdz*_mdz);
 const moonPred=sharedPred||moonPredictor(earth,moon);
 /* Honest geometry (owner flight 2026-12-15): the Moon must be
  * propagated in ITS OWN orbital plane, not rotated inside the
  * ship's plane. The old prediction assumed the Moon would meet
  * the ship in-plane, so a parking orbit inclined to the Moon's
  * plane (LC-39A eastward launch vs the lunar plane) predicted
  * a 14,000 km intercept and actually missed by 53,000 km, then
  * re-phased for months. */
 const finalDelayS=opts&&Number.isFinite(opts.finalDelayS)&&opts.finalDelayS>0?opts.finalDelayS:0; /* deep-local-101 */
 /* deep-local-74 pooling: ping-pong p/v buffers, loop + accel Moon
  * scratches, hoisted pole/accel closure (thrustMag mutable).
  * best stays fresh arrays on every improvement (retained). */
 let p=_pmaScr.p,v=_pmaScr.v,pNext=_pmaScr.pNext,vNext=_pmaScr.vNext;
 p[0]=s.p[0]-earth.p[0];p[1]=s.p[1]-earth.p[1];p[2]=s.p[2]-earth.p[2];
 v[0]=s.v[0]-_ev[0];v[1]=s.v[1]-_ev[1];v[2]=s.v[2]-_ev[2];
 let fuel=prop&&Number.isFinite(prop.fuelKg)&&prop.fuelKg>0?prop.fuelKg:0,t=0,thrustMag=0; /* deep-local-101 */
 const fuel0=fuel;
 if(dvAlong){const k=1/Math.max(1e-20,norm(v));v[0]+=v[0]*k*dvAlong;v[1]+=v[1]*k*dvAlong;v[2]+=v[2]*k*dvAlong;}
 if(opts&&opts.dvVec&&Number.isFinite(norm(opts.dvVec))){v[0]+=opts.dvVec[0];v[1]+=opts.dvVec[1];v[2]+=opts.dvVec[2];} /* deep-local-101 */
 const pole=_pmaScr.pole;
 if(earth.pole&&norm(earth.pole)>.5){const k=1/Math.max(1e-20,norm(earth.pole));pole[0]=earth.pole[0]*k;pole[1]=earth.pole[1]*k;pole[2]=earth.pole[2]*k;}
 else{pole[0]=0;pole[1]=0;pole[2]=1;}
 const moonLoop=_pmaScr.moonLoop,moonAccel=_pmaScr.moonAccel;
 const hScr=_pmaScr.h,vhScr=_pmaScr.vh,eVec=_pmaScr.e,jaScr=_pmaScr.ja;
 const rk4Scr=_pmaScr.rk4||(_pmaScr.rk4=makeRk4Scratch());
 const accel=(pp,vv,tt,outA)=>{const mp=moonPred.atInto(tt,moonAccel).p;
  const rr=Math.hypot(pp[0],pp[1],pp[2]),
   dx=pp[0]-mp[0],dy=pp[1]-mp[1],dz=pp[2]-mp[2],
   rd=Math.hypot(dx,dy,dz),ce=-mu/(rr*rr*rr),cm=-muM/(rd*rd*rd);
  let ax=pp[0]*ce+dx*cm,ay=pp[1]*ce+dy*cm,az=pp[2]*ce+dz*cm; /* deep-local-150 flown frame is Earth-centred with Earth fixed at origin: direct terms only, indirect double-counted Moon and broke capture/TEI */
  /* Same J2 as the flown field (M10): prediction without it
   * mis-aimed the final burn by Mm at arrival. */
  const ja=j2AccelInto(pp,mu,J2.earth.eqRadiusM,J2.earth.j2,pole,jaScr);
  ax+=ja[0];ay+=ja[1];az+=ja[2];
  if(thrustMag){const sp=Math.hypot(vv[0],vv[1],vv[2])||1,
    k=thrustMag/sp;ax+=vv[0]*k;ay+=vv[1]*k;az+=vv[2]*k;}
  outA[0]=ax;outA[1]=ay;outA[2]=az;return outA;};
 const mdot=prop?effectiveThrustN(prop)/((Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0):0; /* moon213 flown thrust cap */
 /* moon211: period-adjust candidate flown as the real finite
  * perigee-arc burn (opts.adjustDv), not an impulse at the
  * inbound check point. The impulse model applied dv at
  * r~20 Mm / v~5.8 km/s while the flown burn applies it at
  * perigee / v~10.6 km/s, so flown period change was ~1.84x
  * the priced change and every searched window missed. */
 let adjustRemaining=opts&&Number.isFinite(opts.adjustDv)?opts.adjustDv:0;
 let maintDvUsed=0; /* moon217 per-pass maintenance budget */
 let done=!finalBurn,doneAt=0,best=out;
 best.dist=Infinity;best.err=null;best.moonDir=null;best.moonVelDir=null;best.moonVel=null;best.vRelMoon=null;best.t=0;best.moonDist=0;
 const horizonS=opts&&Number.isFinite(opts.horizonS)&&opts.horizonS>0?Math.min(opts.horizonS,64*86400):16*86400; /* deep-local-101: unbounded horizon still capped by step count, now explicit */
 for(let i=0;i<900000&&t<horizonS;i++){
  const moonState=moonPred.atInto(t,moonLoop),moonP=moonState.p;
  const r=norm(p),sp=norm(v),h=hScr;
  h[0]=p[1]*v[2]-p[2]*v[1];h[1]=p[2]*v[0]-p[0]*v[2];h[2]=p[0]*v[1]-p[1]*v[0];
  vhScr[0]=v[1]*h[2]-v[2]*h[1];vhScr[1]=v[2]*h[0]-v[0]*h[2];
  vhScr[2]=v[0]*h[1]-v[1]*h[0];
  eVec[0]=vhScr[0]*(1/mu)-p[0]*(1/r);eVec[1]=vhScr[1]*(1/mu)-p[1]*(1/r);
  eVec[2]=vhScr[2]*(1/mu)-p[2]*(1/r);
  const e=norm(eVec);
  const eps=sp*sp/2-mu/r,a=eps<0?-mu/(2*eps):Infinity;
  const rPeri=eps<0?a*(1-e):r;
  if(r<bodies.earth[0]+80000){best.dist=Math.max(best.dist,1e12);break;}
  /* moon211: final-burn done threshold mirrors flown
   * epsTarget, which uses CURRENT Moon distance. Real Moon
   * distance swings 357-405 Mm over the month; freezing it
   * at prediction start made the adjust search (Moon
   * 391 Mm) and the final-start check (369 Mm) target
   * apoapses 22 Mm apart, finish the final burn a perigee
   * pass apart, and disagree on miss by ~335 Mm — verified
   * windows never entered final. */
  if(!done&&adjustRemaining===0&&t>=finalDelayS&&
   eps>=-mu/(rPeri+0.98*norm(moonP))){done=true;doneAt=t;}
  /* moon217: predictor done stays at epsTarget. The flown
   * encounter-leg handoff (apoapsis in the Moon band, ship
   * inside 180 Mm) is NOT mirrored here: marking done at the
   * apoapsis band stopped modelled final burns on legs whose
   * encounter is a later orbit, wrecking adjust-search windows
   * (angle -45 fixture: capture d37.8/506 m/s became phasing
   * past d100). Predictor fuelUsed therefore still prices the
   * remaining final passes; the flown handoff + correction
   * margin floor protect the capture avail in flight. */
  const mdx=p[0]-moonP[0],mdy=p[1]-moonP[1],mdz=p[2]-moonP[2];
  const md=Math.sqrt(mdx*mdx+mdy*mdy+mdz*mdz);
  /* Predictor/flown mismatch (lunar-shield deep-local-53):
   * the 16-day horizon counted encounters on a LATER orbit
   * that the flown phase machine abandons as a missed
   * intercept (inbound inside 160 Mm, Moon >120 Mm away,
   * >3 d after transfer start -> rephase). Final accepted
   * a 13.9 Mm predicted miss whose first leg never came
   * within 380 Mm of the Moon; three such legs burned the
   * TEI reserve (capture avail 106 m/s vs ~270 needed).
   * Mirror the flown missed-intercept rule so a predicted
   * encounter is one this leg can actually fly. */
  if(done&&t-doneAt>3*86400&&r<1.6e8&&dot(p,v)/r<0&&md>1.2e8)break;
  if(done&&md<best.dist){best.dist=md;best.t=t;best.moonDist=norm(moonP);
    best.err=best._err;best.moonDir=best._moonDir;best.moonVelDir=best._moonVelDir;
    best.moonVel=best._moonVel;best.vRelMoon=best._vRel;
    best._err[0]=mdx;best._err[1]=mdy;best._err[2]=mdz;
    {const k=1/Math.max(1e-20,norm(moonP));best._moonDir[0]=moonP[0]*k;best._moonDir[1]=moonP[1]*k;best._moonDir[2]=moonP[2]*k;}
    {const k=1/Math.max(1e-20,norm(moonState.v));best._moonVelDir[0]=moonState.v[0]*k;best._moonVelDir[1]=moonState.v[1]*k;best._moonVelDir[2]=moonState.v[2]*k;}
    best._moonVel[0]=moonState.v[0];best._moonVel[1]=moonState.v[1];best._moonVel[2]=moonState.v[2];
    best._vRel[0]=v[0]-moonState.v[0];best._vRel[1]=v[1]-moonState.v[1];best._vRel[2]=v[2]-moonState.v[2];}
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
  /* root303 planner-only predictor sampling: the planner clone
   * carries _planner303 (flown propulsion never does), so its
   * coast candidate predictions step x2; perigee burn-arc dt2
   * and any final-burn prediction keep flown sampling exactly.
   * Search decisions are planner estimates, warned in plan. */
  const _pf303=(prop&&prop._planner303&&!finalBurn)?2:1;
  /* Near-Moon dt20 stays flown: x2 there shifted SPICE plan-3
   * capture inc 2.16->1.46 (root303 bisect); far-coast x2 is
   * where the candidate cost lives and plan-3 holds. */
  const dt=md<8e7?20:r<3e7?2:120*_pf303; /* moon211: perigee burn-arc sampling at dt10 diverged from flown ~1.6 s cadence by ~1 m/s/pass, flipping final-burn pass count and verified windows */
  const cosNu=e>1e-6?dot(eVec,p)/(e*r):1,vr=dot(p,v)/r;
  /* moon211 predictor/flown parity: the flown phasing/final
   * phases fly apoapsis perigee maintenance (lunar
   * perturbation decays perigee hundreds of km per phasing
   * orbit at ~125,000 km apoapsis); this predictor modelled
   * only the final perigee burns, so at the real
   * 2026-12-26 epoch geometry its perigee decayed into
   * Earth before transfer energy on every orbit, predicted
   * miss stayed Infinity/~350,000 km, and the final gate
   * (miss<30,000 km) never opened — 71 d in phasing, plane
   * 1.0->2.1 deg, dv 73 m/s, Moon min 267,822 km (browser
   * moon210; headless SPICE-epoch repro identical). Mirror
   * the flown maintenance burn (same 350 km floor, apoapsis
   * arc, prograde, fuel debited) so a predicted window is
   * one the flown guidance can actually fly. Maintenance
   * also flies before finalDelayS, as phasing does. */
  const rApoPred=eps<0?a*(1+e):Infinity;
  /* moon217 maintenance guard parity: no apoapsis maintenance
   * inside 120 Mm of the Moon (osculating perigee there is a
   * lunar-perturbation artefact, not next-perigee truth; the
   * burn only raises arrival v-infinity) and a 25 m/s budget
   * per apoapsis pass, reset leaving the arc. */
  if(r<0.75*rApoPred)maintDvUsed=0;
  const maintBurn=!done&&fuel>0&&
   (!captureMarginFloorApplies(prop)||
    (md>1.2e8&&maintDvUsed<25))&&
   rPeri<bodies.earth[0]+350000&&
   r>0.9*rApoPred&&cosNu<-0.877;
  if(maintBurn)maintDvUsed+=effectiveThrustN(prop)/
   Math.max(1,(prop?prop.dryKg:10487)+fuel)*dt;
  const adjustBurn=!done&&fuel>0&&adjustRemaining!==0&&
   perigeeBurnNow(e,cosNu,rPeri,vr);
  const burning=!done&&fuel>0&&(maintBurn||adjustBurn||
   (adjustRemaining===0&&t>=finalDelayS&&
    perigeeBurnNow(e,cosNu,rPeri,vr)));
  if(burning)fuel=Math.max(0,fuel-mdot*dt);
  thrustMag=burning?effectiveThrustN(prop)/(prop.dryKg+fuel):0; /* moon213 */
  if(adjustBurn){ /* exact-dv cap, resumes next perigee pass
    * if the arc ends first, exactly as flown _phaseAdjust */
   const dvStep=thrustMag*dt;
   if(dvStep>=Math.abs(adjustRemaining)){
    thrustMag*=Math.abs(adjustRemaining)/dvStep;
    adjustRemaining=0;
   }else adjustRemaining-=Math.sign(adjustRemaining)*dvStep;
   thrustMag*=Math.sign(opts.adjustDv);
  }
  rk4Step(p,v,t,dt,accel,pNext,vNext,rk4Scr);
  const swapP=p,swapV=v;p=pNext;v=vNext;pNext=swapP;vNext=swapV;t+=dt;
 }
 /* moon213 horizon honesty: a best sample still approaching
  * the Moon when the horizon cuts the propagation is not a
  * measured miss — the true minimum lies beyond the horizon
  * and can be far larger. Reporting the truncated sample
  * armed final on an encounter the predictor never saw.
  * A receding best (minimum already passed) stays honest. */
 if(done&&Number.isFinite(best.dist)&&t>=horizonS&&
    best.t>horizonS-86400){
  const mEnd=moonPred.atInto(t,moonLoop);
  const approaching=(p[0]-mEnd.p[0])*(v[0]-mEnd.v[0])+
   (p[1]-mEnd.p[1])*(v[1]-mEnd.v[1])+
   (p[2]-mEnd.p[2])*(v[2]-mEnd.v[2])<0;
  if(approaching){best.dist=Infinity;best.err=null;
   best.moonDir=null;best.moonVelDir=null;best.vRelMoon=null;}
 }
 best.fuelUsedKg=fuel0-fuel; /* final-burn fuel priced for candidate scoring */
 return best;
}
function predictMoonApproach(s,earth,moon,finalBurn,dvAlong=0,opts){
 const out=predictMoonApproachInto(s,earth,moon,finalBurn,dvAlong,opts,_makeMoonBest0(),null);
 delete out._err;delete out._moonDir;delete out._moonVelDir;delete out._moonVel;delete out._vRel;
 if(!out.err){delete out.moonVel;delete out.moonDist;delete out.vRelMoon;}
 return out;}
/* TEI B-plane / total-mission price of a predicted perilune
 * (deep-local-55, +240 deg epoch audit). Capture used to be
 * chosen on scalar miss distance alone: at +240 deg the
 * predicted perilune undershot the 3,000 km aim (2,206 km),
 * and the cheapest way to raise |miss| back to aim was a
 * pure out-of-Moon-plane correction (11 + 3 m/s normal),
 * which bought a 107 deg-inclination capture orbit from
 * which TEI was physically impossible at the available
 * delta-v for ~107 days. The B-plane vector matters, not
 * just its magnitude: perilune offset out of the Moon's
 * orbital plane and capture-plane inclination decide
 * whether a TEI asymptote can ever target Earth entry.
 * This prices the WHOLE remaining mission at perilune
 * selection time, in m/s, by vis-viva:
 *   correction dv (candidate) + capture dv (hyperbolic
 *   perilune speed down to the capture ellipse, apoapsis
 *   28 Mm elliptical / target radius circular) + TEI dv
 *   (capture-ellipse perilune speed up to the escape
 *   hyperbola whose v-infinity cancels the Moon's orbital
 *   motion down to Earth-transfer speed at lunar distance)
 *   + 20 m/s mid-course correction reserve,
 * against the rocket-equation delta-v actually remaining.
 * Inclination enters as an m/s-equivalent geometry penalty
 * (250 sin^2 i): an inclined capture plane's TEI asymptote
 * stays in that plane while Earth entry lies in the Moon
 * plane, so windows are starved (the >=25 deg resonance
 * inhibition is the same physics); it is a pricing
 * equivalent, not a claimed burn. Warn-and-allow: an
 * infeasible price never refuses capture or correction,
 * it only makes guidance choose the least-infeasible
 * geometry it can reach; physics decides the rest.
 * opts.alreadyCaptured prices TEI from an existing capture
 * ellipse (opts.periM/apoM) with no capture dv left. */
const _teiScrN=[0,0,0],_teiScrH=[0,0,0],_teiPriceScr={};
function _unitCrossInto(a,b,out){const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0];
 const k=1/Math.max(1e-20,Math.sqrt(x*x+y*y+z*z));out[0]=x*k;out[1]=y*k;out[2]=z*k;return out;}
function teiCapturePriceInto(m,prop,corrDv,opts,out){
 /* deep-local-101: NaN err/vRel/fuel/corr priced NaN margins
  * into the panel (feasible false but numbers NaN). */
 if(!m||!m.err||!m.vRelMoon||!prop||!(prop.dryKg>0)||!Number.isFinite(prop.dryKg)||
    !Number.isFinite(norm(m.err))||!Number.isFinite(norm(m.vRelMoon))||
    !Number.isFinite(prop.fuelKg)||prop.fuelKg<0||
    (corrDv!==undefined&&!Number.isFinite(corrDv))||!out)return null;
 const muM=bodies.moon[1],muE=bodies.earth[1];
 const rp=(opts&&opts.periM)||m.dist;
 if(!(rp>bodies.moon[0]+5e4)||rp>8e6)return null;
 const moonNormal=m.moonDir&&m.moonVelDir?
  _unitCrossInto(m.moonDir,m.moonVelDir,_teiScrN):null;
 const hHat=_unitCrossInto(m.err,m.vRelMoon,_teiScrH);
 const incDeg=moonNormal?Math.acos(Math.max(-1,Math.min(1,
  dot(hHat,moonNormal))))*180/Math.PI:0;
 const outPlaneM=moonNormal&&!(opts&&opts.alreadyCaptured)?
  dot(m.err,moonNormal):0;
 const apoM=opts&&Number.isFinite(opts.apoM)&&opts.apoM>0?opts.apoM:2.8e7; /* deep-local-101 */
 const aEll=apoM>rp?(rp+apoM)/2:rp;
 const vEllPeri=Math.sqrt(muM*(2/rp-1/aEll));
 const vEscPeri=Math.sqrt(2*muM/rp);
 const captureDv=(opts&&opts.alreadyCaptured)?0:
  Math.max(0,norm(m.vRelMoon)-vEllPeri);
 const moonDist=Number.isFinite(m.moonDist)&&m.moonDist>0?m.moonDist:3.844e8; /* deep-local-101 */
 const moonSpeed=m.moonVel&&Number.isFinite(norm(m.moonVel))?norm(m.moonVel):1022;
 const vTransferAtMoon=Math.sqrt(Math.max(0,
  muE*(2/moonDist-2/(moonDist+bodies.earth[0]))));
 const vinfReq=Math.max(600,Math.min(1100,
  moonSpeed-vTransferAtMoon));
 const teiIdealMps=Math.sqrt(vEscPeri*vEscPeri+
  vinfReq*vinfReq)-vEllPeri;
 const planePenaltyMps=250*Math.pow(
  Math.sin(incDeg*Math.PI/180),2);
 const teiNeedMps=teiIdealMps+planePenaltyMps;
 const availDv=(Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0*
  Math.log((prop.dryKg+Math.max(0,prop.fuelKg))/prop.dryKg);
 /* Perilune below the 200 km capture-acceptance floor is
  * capturable but owes a periapsis-raise burn at apoapsis;
  * price it (0.5 m/s per km under the floor) instead of
  * calling it impact, so the no-correction option competes
  * honestly in total-mission targeting (+240 deg base
  * perilune 115 km altitude, retrograde, TEI-feasible). */
 const lowPeriPenaltyMps=Math.max(0,
  (2e5-(rp-bodies.moon[0]))/2000);
 const totalNeedMps=Math.abs(corrDv||0)+captureDv+
  teiNeedMps+lowPeriPenaltyMps+20; /* +20: correction reserve */
 const marginMps=availDv-totalNeedMps;
 out.incDeg=incDeg;out.outPlaneM=outPlaneM;out.periAltKm=(rp-bodies.moon[0])/1000;
 out.captureDvMps=captureDv;out.teiIdealMps=teiIdealMps;out.planePenaltyMps=planePenaltyMps;
 out.teiNeedMps=teiNeedMps;out.lowPeriPenaltyMps=lowPeriPenaltyMps;out.availDvMps=availDv;
 out.totalNeedMps=totalNeedMps;out.marginMps=marginMps;
 out.shortfallMps=Math.max(0,-marginMps);out.feasible=marginMps>=0;return out;
}
function teiCapturePrice(m,prop,corrDv=0,opts){return teiCapturePriceInto(m,prop,corrDv,opts,{});}
/* moon217 capture-margin floor. Browser moon216 run 3 captured
 * with 190 m/s left (est. return 268) where identical setups
 * captured with 453-455: the final-burn pass count left eps
 * just short of epsTarget on the encounter leg, so guidance
 * stayed in 'final', transfer corrections never ran, and the
 * uncapped apoapsis perigee-maintenance burn fired prograde
 * through the Moon approach (osculating perigee decays under
 * lunar perturbation near the Moon; ~180-210 m/s burned,
 * raising arrival v-infinity and capture cost). Margin is
 * therefore priced BEFORE commitment, by vis-viva at the aim
 * perilune from the predicted Moon-relative energy (works at
 * any predicted miss, unlike teiCapturePrice's 8 Mm bound):
 * predicted capture avail = rocket-equation avail after the
 * priced burns - capture dv at aim perilune - correction
 * allowance. Final/adjust arming and transfer corrections
 * must keep it >= CAPTURE_MARGIN_FLOOR_MPS; the encounter-leg
 * handoff and maintenance guard below remove the mechanism
 * that spent it. Warn-and-allow escape: when avail itself is
 * already under ~500 m/s the floor is unreachable after
 * capture+TEI, so guidance arms the best window it has and
 * physics decides, rather than phasing dry. */
const CAPTURE_MARGIN_FLOOR_MPS=300;
/* Floor scope: the light-kit upper-stage-TLI architecture,
 * whose capture avail should clear TEI (~260) with reserve.
 * Heavy Dragon-alone declarations capture at ~280 m/s avail
 * by design (polish26 flagship, TEI ~272, splash margin tens
 * of kg); a universal 300 floor would refuse their final
 * burn and break a proven round trip. Warn-and-allow there
 * is unchanged. */
function captureMarginFloorApplies(prop){
 return !!(prop&&(prop.upperStage||
  (Number.isFinite(prop.kitKg)&&prop.kitKg<=5000)));
}
function availDvMps(prop,fuelKg){
 if(!prop||!(prop.dryKg>0)||!Number.isFinite(prop.dryKg))return 0;
 const isp=Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300;
 return isp*G0*Math.log((prop.dryKg+
  Math.max(0,Number.isFinite(fuelKg)?fuelKg:0))/prop.dryKg);
}
/*240 lunar-orbit clamp made explicit: guidance targets
 * 50..2,000 km circular (below 50 km mascon/terrain risk in
 * this model, above 2,000 the elliptical capture is cheaper).
 * The walkthrough now offers the 50 km floor itself, and any
 * out-of-range declaration is recorded on prop, never silent. */
function lunarOrbitTargetKm(prop){
 const want=prop&&Number.isFinite(prop.lunarOrbitAltKm)?
  prop.lunarOrbitAltKm:0;
 if(!(want>0))return 0;
 const clamped=Math.max(50,Math.min(2000,want));
 if(prop)prop._lunarOrbitClamped=clamped!==want?
  {requestedKm:want,flownKm:clamped,
   reason:'guidance circular range 50-2000 km'}:null;
 return clamped;}
/* root304 A2 degraded low-circular periapsis shaping.
 * Root cause of peri 1,160 km alt on the circ-50 preset was
 * not B-plane (capture inc 1.01 deg) and not the finite
 * capture burn (no-capture flyby perilune 1,167 km alt):
 * transfer aim itself is target+600 km = 650 km alt, the
 * +-10% deadband accepted predicted 861 km alt, corrections
 * stop at arrival entry (100 Mm, ~1.3 d before perilune),
 * and predictor (Kepler Moon) vs flown ephemeris drifted
 * +306 km to the actual 1,167 km passage. Tightening aim
 * to target+350 with +-5% deadband was flown headless and
 * re-rolled geometry worse (inc 3.44 deg, splash fuel
 * 198 vs 249 kg, planner wall +18 s) while still landing
 * predicted perilune at 649 km alt -- aim-only tightening
 * cannot reach <=300 km without aiming at the surface and
 * fighting the 400 km raise guard. Periapsis is therefore
 * set where it is cheap and closed-loop: after degraded
 * capture, an apoapsis retrograde shaping burn drops
 * osculating periapsis to <=300 km alt (vis-viva ~32 m/s
 * impulsive at the preset apoapsis, 54.5 flown on the arc;
 * TEI need falls ~35 m/s from the lower perilune, so the
 * round-trip margin is roughly preserved). Earth
 * perturbation then swings actual perilune below the
 * osculating value, so return-wait maintenance holds a
 * 250 km osculating floor (terrain rises ~10.8 km; the
 * preset's lowest actual passage is 183 km alt).
 * Shaping applies only to degraded targets <=300 km;
 * elliptical and higher circular targets are unchanged. */
const LUNAR_SHAPE_PERI_CEIL304_M=3e5;
const LUNAR_SHAPE_PERI_FLOOR304_M=2.5e5;
function lunarShape304(prop){
 return !!(prop&&prop._lunarDegraded304&&
  lunarOrbitTargetKm(prop)<=300&&
  !prop._lunarShapeSkipped304);}
/*242 laneE owner add: autopilot lunar-orbit count before TEI.
 * Choice 1 / 3 / 6 / custom (custom bounds 1..30, labelled in
 * the walkthrough). Guidance counts COMPLETED lunar orbits by
 * periapsis passages (Moon-relative radial velocity - -> + near
 * periapsis, bound orbit, at least 0.6 period since arming/the
 * last count so a near-circular orbit's small radial wobble
 * cannot double-count) and only then arms TEI/return
 * (return-wait window search). Return pressed any time sets
 * returnToEarth first and is never gated by the count; manual
 * guidance (prop flag or walkthrough-published mode) counts
 * and labels but never auto-arms. Warn-and-allow: an
 * unaffordable count still flies, physics decides. */
const LUNAR_ORBITS_MIN=1,LUNAR_ORBITS_MAX=30,
 LUNAR_ORBIT_MAINT_MPS=15; /* priced allowance per extra orbit */
function parseLunarOrbitsBeforeReturn(value,customValue){
 let choice=null,requested=null;
 if(value&&typeof value==='object'){
  choice=value.choice!=null?String(value.choice):
   value.count!=null?String(value.count):null;
  if(customValue===undefined)customValue=
   value.custom!=null?value.custom:value.customCount;}
 else if(value!=null&&value!=='')choice=String(value);
 if(choice==='custom'){requested=Number(customValue);}
 else if(choice!=null&&choice!==''){requested=Number(choice);}
 const valid=Number.isFinite(requested)&&requested>0;
 const rounded=valid?Math.round(requested):LUNAR_ORBITS_MIN;
 const count=Math.max(LUNAR_ORBITS_MIN,
  Math.min(LUNAR_ORBITS_MAX,rounded));
 return {count,
  choice:choice==='custom'||(valid&&[1,3,6].indexOf(count)<0)?
   'custom':String(count),
  requested:valid?requested:null,valid,
  clamped:valid&&count!==rounded,
  min:LUNAR_ORBITS_MIN,max:LUNAR_ORBITS_MAX};}
function lunarOrbitsTarget(prop){
 const raw=prop&&(prop.lunarOrbitsBeforeReturn!=null?
   prop.lunarOrbitsBeforeReturn:
   prop.lunarOrbitCount!=null?prop.lunarOrbitCount:
   prop._lunarOrbitsChoice);
 const parsed=parseLunarOrbitsBeforeReturn(
  raw!=null?raw:root.__universeLunarOrbitsBeforeReturn,
  prop&&prop.lunarOrbitsCustom!=null?prop.lunarOrbitsCustom:
   root.__universeLunarOrbitsCustom);
 if(prop){prop._lunarOrbitsTarget=parsed.count;
  prop._lunarOrbitsChoiceParsed=parsed;}
 return parsed;}
function lunarOrbitManual(prop){
 return !!(prop&&(prop.manualGuidance===true||
  prop.guidanceMode==='manual'))||
  root.__universeGuidanceMode==='manual';}
/* Sample: {elapsed,rM,vrM,vM,epsM,periM,apoM,eM}. Returns the
 * live counter state; arms return on prop when the chosen
 * count completes (autopilot only, never over a Return press
 * already made). Exported for tests. */
function updateLunarOrbitCounter(prop,sample){
 if(!prop||!sample||!Number.isFinite(sample.elapsed)||
    !Number.isFinite(sample.rM)||!Number.isFinite(sample.vrM)||
    !Number.isFinite(sample.epsM))return null;
 const target=lunarOrbitsTarget(prop).count;
 if(!Number.isFinite(prop._lunarOrbitsCompleted))
  prop._lunarOrbitsCompleted=0;
 const muM=bodies.moon[1];
 const aM=sample.epsM<0?-muM/(2*sample.epsM):Infinity;
 const periodS=Number.isFinite(aM)&&aM>0?
  2*Math.PI*Math.sqrt(aM*aM*aM/muM):null;
 const periM=Number.isFinite(sample.periM)?sample.periM:
  Number.isFinite(aM)&&Number.isFinite(sample.eM)?
   aM*(1-sample.eM):sample.rM;
 const apoM=Number.isFinite(sample.apoM)?sample.apoM:
  Number.isFinite(aM)&&Number.isFinite(sample.eM)?
   aM*(1+sample.eM):sample.rM;
 if(prop._lunarOrbitCountArmedAt===undefined){
  prop._lunarOrbitCountArmedAt=sample.elapsed;
  /* root291 counter edge: capture accepted at apoapsis puts
   * the first real periapsis at 0.5 period, inside the
   * 0.6-period anti-double-count guard, so that passage was
   * skipped and the stay grew a full orbit. Remember an
   * eccentric apoapsis arming; only the FIRST count may use
   * the shorter guard, and only when apo>>peri (near-circular
   * wobble double-count protection is unchanged). */
  prop._lunarOrbitArmedNearApo=!!(Number.isFinite(apoM)&&
   Number.isFinite(periM)&&apoM>1.5*periM&&
   sample.rM>=periM+0.7*(apoM-periM));}
 const sinceRef=sample.elapsed-Math.max(
  prop._lunarOrbitCountArmedAt,
  Number.isFinite(prop._lunarOrbitLastCountAt)?
   prop._lunarOrbitLastCountAt:-Infinity);
 const bound=sample.epsM<0&&sample.rM>bodies.moon[0];
 const nearPeri=sample.rM<=Math.max(periM*1.5,periM+6e5);
 const crossed=Number.isFinite(prop._lunarOrbitPrevVrM)&&
  prop._lunarOrbitPrevVrM<0&&sample.vrM>=0;
 let counted=false;
 const _guard291=(prop._lunarOrbitsCompleted===0&&
   prop._lunarOrbitArmedNearApo)?0.35:0.6;
 if(bound&&nearPeri&&crossed&&periodS&&
    sinceRef>=_guard291*periodS&&!prop.returnToEarth){
  prop._lunarOrbitsCompleted+=1;counted=true;
  prop._lunarOrbitLastCountAt=sample.elapsed;}
 prop._lunarOrbitPrevVrM=sample.vrM;
 const completed=prop._lunarOrbitsCompleted;
 const remaining=Math.max(0,target-completed);
 const manual=lunarOrbitManual(prop);
 let armed=false;
 if(remaining===0&&!manual&&!prop.returnToEarth&&
    prop.guidancePhase==='lunar-orbit'){
  prop.returnToEarth=true;prop.guidancePhase='return-wait';
  prop._lunarReturnArmedByAutopilot=true;
  prop._lunarReturnArmedAt=sample.elapsed;armed=true;}
 const live={target,completed,remaining,counted,armed,manual,
  periodS,periAltKm:(periM-bodies.moon[0])/1000,
  apoAltKm:(apoM-bodies.moon[0])/1000,
  altKm:(sample.rM-bodies.moon[0])/1000,
  speedKmh:Number.isFinite(sample.vM)?sample.vM*3.6:null,
  periSpeedKmh:Number.isFinite(aM)&&periM>0?
   Math.sqrt(Math.max(0,muM*(2/periM-1/aM)))*3.6:null,
  apoSpeedKmh:Number.isFinite(aM)&&apoM>0?
   Math.sqrt(Math.max(0,muM*(2/apoM-1/aM)))*3.6:null,
  fuelKg:Number.isFinite(prop.fuelKg)?prop.fuelKg:null,
  availDvMps:availDvMps(prop,prop.fuelKg),
  phase:prop.guidancePhase||null,elapsed:sample.elapsed};
 prop._lunarOrbitLive=live;
 root.__universeLunarOrbitLive=live;
 return live;}
/* root304 capture pricing decomposition. Capture is priced
 * as the bound capture ELLIPSE the flown capture burn
 * actually targets (aim perilune, apoapsis 28 Mm acceptance
 * below), never as the final circular orbit. Pricing apo=
 * peri=target made circ-50 capture alone ~843 m/s at the
 * preset arrival energy (v-inf 0.87 km/s), predCaptureAvail
 * -147 m/s, correction budget negative, so zero MCC flew
 * and the ship missed by ~25,800 km (root303). Impulsive
 * circ-50 capture+TEI is ~1,675 m/s (843+832 vis-viva) and
 * the flown low-thrust spiral prices ~2,490 in the panel;
 * both exceed the preset's 1,000 m/s total / 765 at arrival,
 * so circular-50 round trip is honestly infeasible there —
 * but capture into the ellipse (~260 m/s at aim perilune
 * 650 km alt) + TEI (~249) is not. Circularisation is a
 * separate surplus-only spend after capture, guarded by
 * the TEI margin floor in the arrival branch; when the
 * surplus runs out guidance accepts the best achievable
 * orbit and says so (prop._lunarDegraded304), instead of
 * refusing to target the Moon at all. Elliptical pricing
 * (rp 3 Mm, apo 28 Mm) is bit-identical. */
function captureDvEstMps(prop,m){
 if(!m||!m.vRelMoon||!(m.dist>0)||!Number.isFinite(norm(m.vRelMoon)))
  return Infinity;
 const muM=bodies.moon[1];
 const rp=prop&&prop.lunarOrbitAltKm>0?bodies.moon[0]+
  lunarOrbitTargetKm(prop)*1000+600000:3e6;
 const apoM=2.8e7;
 const epsM=norm(m.vRelMoon)*norm(m.vRelMoon)/2-muM/m.dist;
 const vPeri=Math.sqrt(Math.max(0,2*(epsM+muM/rp)));
 const vEll=Math.sqrt(muM*(2/rp-2/(rp+apoM)));
 return Math.max(0,vPeri-vEll);
}
function predCaptureAvailMps(prop,m,fuelUsedKg,corrAllowanceMps){
 const cap=captureDvEstMps(prop,m);
 if(!Number.isFinite(cap))return -Infinity;
 return availDvMps(prop,(prop.fuelKg||0)-
  Math.max(0,fuelUsedKg||0))-cap-
  (Number.isFinite(corrAllowanceMps)?corrAllowanceMps:70); /* moon217: 40 priced angle-180 capture at 299 flown; buffer covers predictor/flown drift */
}

/* Predict an Earth return: optionally coast to next perilune,
 * finite burn (prograde Moon-relative for TEI, or along
 * Earth-relative velocity for a correction), then coast under
 * Earth+Moon gravity (Moon circular in prediction only) to
 * entry interface or Earth perigee. Returns perigee altitude,
 * entry speed/flight-path angle when reached, and duration. */
const _perScr={p:[0,0,0],v:[0,0,0],pNext:[0,0,0],vNext:[0,0,0],pole:[0,0,1],
 moonLoop:{p:[0,0,0],v:[0,0,0]},moonAccel:{p:[0,0,0],v:[0,0,0]},
 rM:[0,0,0],vM:[0,0,0],ja:[0,0,0],h:[0,0,0],u:[0,0,0],rot:[0,0,0],
 pgH:[0,0,0],pgVH:[0,0,0],pi:[0,0,0],vi:[0,0,0],rk4:null};
function _makeReturnPred(){return {moonImpact:false,perigeeAltM:0,moonAltMinM:0,t:0,entry:null,burnedDv:0,_entry:{speedMps:0,gammaDeg:0}};}
const _retPredScr=_makeReturnPred(),_retPredBase=_makeReturnPred();
function predictEarthReturnInto(s,earth,moon,dv,opts,out,sharedPred){
 const mu=bodies.earth[1],muM=bodies.moon[1],prop=s.propulsion;
 if(!s||!s.p||!s.v||!earth||!earth.p||!moon||!moon.p||!out)return out; /* deep-local-101 */
 if(!Number.isFinite(dv))dv=0;
 const moonPred=sharedPred||moonPredictor(earth,moon);
 const _ev=earth.v||_guidZero;
 let p=_perScr.p,v=_perScr.v,pNext=_perScr.pNext,vNext=_perScr.vNext;
 p[0]=s.p[0]-earth.p[0];p[1]=s.p[1]-earth.p[1];p[2]=s.p[2]-earth.p[2];
 v[0]=s.v[0]-_ev[0];v[1]=s.v[1]-_ev[1];v[2]=s.v[2]-_ev[2];
 let fuel=prop?prop.fuelKg:0,t=0,burned=0,thrustMag=0;
 const mdot=prop?effectiveThrustN(prop)/((Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0):0; /* moon213 */
 let stage=(opts&&opts.toPerilune)?'perilune':(dv?'burn':'coast');let _periluneSkip=Math.max(0,(opts&&opts.periluneSkip)||0); /* deep-local-149 never mutate caller opts */
 let prevVrM=null,prevVrE=null,minR=Infinity,entry=null,prevP=null,prevV=null,prevR=null;
 /* deep-local-74 pooling: ping-pong p/v (prevP/prevV alias the
  * buffer the NEXT step writes; the entry interpolation at the
  * top of an iteration reads them before that step runs), loop +
  * accel Moon scratches, hoisted pole/accel closure. */
 const pole=_perScr.pole;
 if(earth.pole&&norm(earth.pole)>.5){const k=1/Math.max(1e-20,norm(earth.pole));pole[0]=earth.pole[0]*k;pole[1]=earth.pole[1]*k;pole[2]=earth.pole[2]*k;}
 else{pole[0]=0;pole[1]=0;pole[2]=1;}
 const moonLoop=_perScr.moonLoop,moonAccel=_perScr.moonAccel;
 const rMVec=_perScr.rM,vMVec=_perScr.vM,jaScr=_perScr.ja,hScr=_perScr.h,uScr=_perScr.u;
 const rk4Scr=_perScr.rk4||(_perScr.rk4=makeRk4Scratch());
 const accel=(pp,vv,tt,outA)=>{const mm=moonPred.atInto(tt,moonAccel);
  const rr=Math.hypot(pp[0],pp[1],pp[2]),
   dx=pp[0]-mm.p[0],dy=pp[1]-mm.p[1],dz=pp[2]-mm.p[2],
   rd=Math.hypot(dx,dy,dz),ce=-mu/(rr*rr*rr),cm=-muM/(rd*rd*rd);
  let ax=pp[0]*ce+dx*cm,ay=pp[1]*ce+dy*cm,az=pp[2]*ce+dz*cm; /* deep-local-150 direct only, matches flown Earth-fixed frame */
  const ja=j2AccelInto(pp,mu,J2.earth.eqRadiusM,J2.earth.j2,pole,jaScr);
  ax+=ja[0];ay+=ja[1];az+=ja[2];
  if(thrustMag){
   let ux,uy,uz;
   if(opts&&opts.burnVec){ux=opts.burnVec[0];uy=opts.burnVec[1];
    uz=opts.burnVec[2];} /* moon218 fixed inertial MCC vector */
   else if(opts&&opts.alongEarth){ux=vv[0]*Math.sign(dv);
    uy=vv[1]*Math.sign(dv);uz=vv[2]*Math.sign(dv);}
   else{ux=vv[0]-mm.v[0];uy=vv[1]-mm.v[1];uz=vv[2]-mm.v[2];
    if(opts&&opts.burnAngle){
     hScr[0]=dx*uz-dz*uy;hScr[1]=dz*ux-dx*uz;hScr[2]=dx*uy-dy*ux;
     uScr[0]=ux;uScr[1]=uy;uScr[2]=uz;
     const rot=_rotateAxisInto(uScr,hScr,opts.burnAngle,_perScr.rot);
     ux=rot[0];uy=rot[1];uz=rot[2];}}
   const sp=Math.hypot(ux,uy,uz)||1,k=thrustMag/sp;
   ax+=ux*k;ay+=uy*k;az+=uz*k;}
  outA[0]=ax;outA[1]=ay;outA[2]=az;return outA;};
 /* Osculating Earth perigee from energy/angular momentum:
  * sampled minR sticks at the 120 km entry break (~117 km
  * whatever the true perigee), which hid the corridor. */
 const pgH=_perScr.pgH,pgVH=_perScr.pgVH;
 const perigeeOf=(pp,vv)=>{const rr=norm(pp),hh=pgH;
  hh[0]=pp[1]*vv[2]-pp[2]*vv[1];hh[1]=pp[2]*vv[0]-pp[0]*vv[2];
  hh[2]=pp[0]*vv[1]-pp[1]*vv[0];
  pgVH[0]=vv[1]*hh[2]-vv[2]*hh[1];pgVH[1]=vv[2]*hh[0]-vv[0]*hh[2];
  pgVH[2]=vv[0]*hh[1]-vv[1]*hh[0];
  const ex=pgVH[0]*(1/mu)-pp[0]*(1/rr),ey=pgVH[1]*(1/mu)-pp[1]*(1/rr),
   ez=pgVH[2]*(1/mu)-pp[2]*(1/rr);
  const ee=Math.sqrt(ex*ex+ey*ey+ez*ez);
  return dot(hh,hh)/(mu*(1+ee));};
 let minPerigee=Infinity,minMoonAlt=Infinity;
 for(let i=0;i<800000&&t<((opts&&opts.horizonS)||14*86400);i++){
  const m=moonPred.atInto(t,moonLoop),r=norm(p);
  rMVec[0]=p[0]-m.p[0];rMVec[1]=p[1]-m.p[1];rMVec[2]=p[2]-m.p[2];
  const rM=norm(rMVec);
  vMVec[0]=v[0]-m.v[0];vMVec[1]=v[1]-m.v[1];vMVec[2]=v[2]-m.v[2];
  const vrM=dot(rMVec,vMVec)/Math.max(1,rM);
  if(r<minR)minR=r;
  if(rM-bodies.moon[0]<minMoonAlt)minMoonAlt=rM-bodies.moon[0];
  /* moon218: osculating perigee sampled inside 120 Mm.
   * Sampling at lunar distance (rM>60 Mm) read a false
   * perigee while lunar gravity was still bending the
   * trajectory and the MCC solver steepened a good TEI
   * entry to -74 deg (moon210); inside 120 Mm the Earth
   * osculating perigee is corridor truth, and a missed
   * TEI that never comes that close reports min radius,
   * whose gradient still prices a correction. */
  if(r<1.2e8)minPerigee=Math.min(minPerigee,perigeeOf(p,v));
  if(rM<bodies.moon[0]){out.moonImpact=true;out.perigeeAltM=minR-bodies.earth[0];out.moonAltMinM=minMoonAlt;out.t=t;out.entry=null;out.burnedDv=burned;return out;}
  if(r<bodies.earth[0]+120000){
   /* Interpolate the state to the 120 km interface: sampling
    * gamma at the first step below it (dt 2 s = 22 km along
    * track) read degrees too steep and made the TEI corridor
    * look discontinuous in delta-v. */
   let pi=p,vi=v;
   if(prevP&&prevR>bodies.earth[0]+120000){
    const f=(prevR-(bodies.earth[0]+120000))/(prevR-r);
    pi=_perScr.pi;vi=_perScr.vi;
    pi[0]=prevP[0]+(p[0]-prevP[0])*f;pi[1]=prevP[1]+(p[1]-prevP[1])*f;pi[2]=prevP[2]+(p[2]-prevP[2])*f;
    vi[0]=prevV[0]+(v[0]-prevV[0])*f;vi[1]=prevV[1]+(v[1]-prevV[1])*f;vi[2]=prevV[2]+(v[2]-prevV[2])*f;
   }
   const ri=norm(pi),vr=dot(pi,vi)/ri,sp=norm(vi);
   entry=out._entry;entry.speedMps=sp;entry.gammaDeg=Math.asin(Math.max(-1,Math.min(1,vr/sp)))*180/Math.PI;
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
   /* Centre the finite TEI burn on perilune (see
    * timeToPeriluneS): start half a burn early. Skipped
    * perilunes never start the burn. */
   if(dv&&!(_periluneSkip>0)&&rM<1.6e7&&
      timeToPeriluneS(rMVec,vMVec,muM)<=Math.abs(dv)/2/
      (effectiveThrustN(prop)/(prop.dryKg+fuel)))stage='burn'; /* moon213 */
   else if(prevVrM!==null&&prevVrM<0&&vrM>=0&&rM<1.6e7){
    /* periluneSkip: coast through N perilunes before the
     * burn — phase-adjust search prices TEI geometry at
     * future perilunes, not just the next one. */
    if(_periluneSkip>0)_periluneSkip--;
    else stage=dv?'burn':'coast';
   }
   else if(t>6*86400&&!(_periluneSkip>0))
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
  /* root303 planner-only coast sampling x2 (see predictMoon-
   * ApproachInto); TEI burn-arc dt10 and entry-interface dt20
   * keep flown sampling — gamma truth lives there. */
  const _pf303=(prop&&prop._planner303)?2:1;
  const dt=r<3e7?20:stage==='burn'&&rM<2e7?10:rM<2e7?20*_pf303:rM<8e7?90*_pf303:180*_pf303;
  thrustMag=0;
  /* moon229 priceBurn: pricing a needed correction must not
   * collapse when the tank cannot afford it (dry needed read
   * 1.06 vs 23.64 m/s at 60 kg; dry shallow trim read
   * needed 0 / affordable=true outside the corridor).
   * Price the finite burn at current mass; affordability is
   * compared against avail afterwards. Flown predictions
   * (no priceBurn) keep the real fuel gate exactly. */
  if(stage==='burn'&&(fuel>0||(opts&&opts.priceBurn))&&burned<Math.abs(dv)){
   const full=effectiveThrustN(prop)/((Number.isFinite(prop.dryKg)&&prop.dryKg>0?prop.dryKg:10487)+Math.max(0,Number.isFinite(fuel)?fuel:0)); /* moon213/229 */
   const use=Math.min(dt,(Math.abs(dv)-burned)/full);
   thrustMag=full*use/dt; /* partial final step, exact dv */
   burned+=full*use;fuel=Math.max(0,fuel-mdot*use);
   if(burned>=Math.abs(dv))stage='coast';
  }
  rk4Step(p,v,t,dt,accel,pNext,vNext,rk4Scr);
  const swapP=p,swapV=v;p=pNext;v=vNext;pNext=swapP;vNext=swapV;t+=dt;
 }
 out.moonImpact=false;
 out.perigeeAltM=(minPerigee<Infinity?minPerigee:minR)-bodies.earth[0];
 out.entry=entry;out.t=t;out.burnedDv=burned;out.moonAltMinM=minMoonAlt;
 return out;
}
function predictEarthReturn(s,earth,moon,dv,opts){
 const out=predictEarthReturnInto(s,earth,moon,dv,opts,_makeReturnPred(),null);
 const entry=out.entry;delete out._entry;
 if(out.moonImpact){delete out.entry;delete out.burnedDv;}else delete out.moonImpact;
 return out;}
/* moon218 anytime-return corridor solver (Artemis-style MCC
 * targeting): from ANY state clear of the Moon — TEI coast,
 * mid-transfer abort, hyperbolic flyby, failed-orbit return —
 * price a finite correction burn that puts predicted Earth
 * perigee in the entry corridor (~65 km, gamma ~-6 deg at
 * lunar-return energy). Minimum-norm Newton on predicted
 * perigee altitude over the 3-vector burn (patched-conic
 * predictor: Earth+Moon gravity, J2, finite burn, Kepler
 * Moon), finite-difference Jacobian, trust-region capped.
 * The old solver searched along-track dv only, +-28 m/s, and
 * burned only if one grid point landed in the corridor:
 * browser moon217 TEI armed 434 m/s (priced need ~250),
 * flew a ~1 Mm ellipse with Earth distance growing past
 * 516,076 km, and the 65 m/s still aboard could never be
 * spent because no along-track candidate entered. A vector
 * burn early has orders of magnitude more perigee leverage.
 * Warn-and-allow: if the priced burn exceeds available dv,
 * the plan scales to what is aboard (partial, toward the
 * corridor) and flags affordable=false — never blocks.
 * Free return: base prediction already in the corridor
 * prices dv=0. */
const _retPlanScr=_makeReturnPred(),_retPlanScr2=_makeReturnPred();
function returnCorrectionPlan(s,earth,moon,moonPred){
 const prop=s.propulsion;
 /* moon229: availDvMps sanitises dry/fuel (NaN fuel read
  * avail/dv NaN, G6); needed is priced priceBurn below. */
 const avail=availDvMps(prop,prop.fuelKg);
 const predOf=(vec,scr)=>{
  const dv=Math.hypot(vec[0],vec[1],vec[2]);
  const opts={horizonS:18*86400,priceBurn:true}; /* moon229 needed-price, see predictor */
  if(dv>1e-9)opts.burnVec=[vec[0]/dv,vec[1]/dv,vec[2]/dv];
  const p=predictEarthReturnInto(s,earth,moon,dv,opts,scr,moonPred);
  return {moonImpact:!!p.moonImpact,perigeeAltM:p.perigeeAltM,
   gammaDeg:p.entry?p.entry.gammaDeg:null,
   speedMps:p.entry?p.entry.speedMps:null,t:p.t};};
 const base=predOf([0,0,0],_retPlanScr);
 const plan={mode:'correction',dvMps:0,neededMps:0,vec:[0,0,0],
  availMps:avail,affordable:true,perigeeKm:base.perigeeAltM/1000,
  gammaDeg:base.gammaDeg,etaS:base.t,basePerigeeKm:base.perigeeAltM/1000,
  baseGammaDeg:base.gammaDeg};
 if(base.moonImpact){plan.mode='moon-impact';return plan;}
 const inCorridor=base.gammaDeg!==null&&base.gammaDeg>-7.0&&
  base.gammaDeg<-5.6&&base.perigeeAltM>0&&base.perigeeAltM<2e5;
 plan.trim=base.gammaDeg!==null&&base.gammaDeg>-9&&
  base.gammaDeg<-3;
 /* A predicted entry within a degree of target needs no
  * trim: predictor/flown perigee offset turned a 2.5 m/s
  * trim into a -4.37 deg skip-out (moon210). */
 if(plan.trim&&base.gammaDeg>-7.0&&base.gammaDeg<-5.6){
  plan.mode='free-return';return plan;}
 /* Trim: 1-D along-track gamma targeting (proven pre-
  * moon218 law), bisected on predicted entry gamma. */
 if(plan.trim){
  const vHat=unit(sub(s.v,earth.v||_guidZero));
  const gammaOf=dv=>{const p=predOf(vHat.map(x=>x*dv),
   _retPlanScr2);return p;};
  let lo=-12,hi=12,bestDv=0,bestErr=Math.abs(base.gammaDeg+6.3);
  for(const dv of [-12,-8,-5,-3,-1.5,1.5,3,5,8,12]){
   const p=gammaOf(dv);
   if(p.gammaDeg===null)continue;
   const e=Math.abs(p.gammaDeg+6.3);
   if(e<bestErr){bestErr=e;bestDv=dv;}}
  for(let i=0;i<10;i++){
   const dv=(lo+hi)/2,p=gammaOf(dv);
   const g=p.gammaDeg===null?0:p.gammaDeg;
   if(g<-6.3)lo=dv;else hi=dv;
   if(p.gammaDeg!==null&&Math.abs(p.gammaDeg+6.3)<bestErr){
    bestErr=Math.abs(p.gammaDeg+6.3);bestDv=dv;}}
  /* moon229: needed priced priceBurn; flown dv scales to
   * what is aboard (reserve withheld), like Newton branch. */
  plan.neededMps=Math.abs(bestDv);
  /*240 corridor-now: a trim the tank can fully fund burns in
   * full even inside the 5 m/s reserve — reaching the corridor
   * now beats reserving for a later trim that may not exist.
   * Unaffordable still scales to avail-5 (later MCC leverage). */
  const _useDv=plan.neededMps<=avail?bestDv:
   Math.sign(bestDv)*Math.max(0,avail-5);
  const pred=gammaOf(_useDv);
  plan.vec=vHat.map(x=>x*_useDv);
  plan.dvMps=Math.abs(_useDv);
  plan.perigeeKm=pred.perigeeAltM/1000;
  plan.gammaDeg=pred.gammaDeg;plan.etaS=pred.t;
  plan.affordable=plan.neededMps<=avail; /*240 corridor-now*/
  if(plan.gammaDeg!==null&&plan.gammaDeg>-8.5&&
     plan.gammaDeg<-3.5)plan.mode='correction-corridor';
  return plan;}
 if(inCorridor){plan.mode='free-return';return plan;}
 /* Regime cap: a base trajectory already entering needs a
  * trim, not a Newton leap — near the Moon the predictor's
  * Kepler-Moon error is amplified by lunar focusing and an
  * uncapped vector burn wrecked a good TEI (headless -30
  * deg: 65+47 m/s burned, entry lost; pre-fix along-track
  * trim was 2.6 m/s). Far-miss plans may spend more. */
 const dvCap=base.gammaDeg!==null&&base.gammaDeg>-9&&
  base.gammaDeg<-3?15:base.perigeeAltM<2e6?40:
  base.perigeeAltM<2e7?60:90;
 let vec=[0,0,0],pred=base;
 for(let iter=0;iter<4;iter++){
  const err=pred.perigeeAltM-65000;
  if(Math.abs(err)<12000&&pred.gammaDeg!==null)break;
  const g=[0,0,0];let ok=true;
  for(let i=0;i<3;i++){
   const trial=vec.slice();trial[i]+=2;
   const tp=predOf(trial,_retPlanScr2);
   if(tp.moonImpact){ok=false;break;}
   g[i]=(tp.perigeeAltM-pred.perigeeAltM)/2;}
  const gg=g[0]*g[0]+g[1]*g[1]+g[2]*g[2];
  if(!ok||!(gg>1))break;
  let step=[-err*g[0]/gg,-err*g[1]/gg,-err*g[2]/gg];
  let sn=Math.hypot(step[0],step[1],step[2]);
  const cap=Math.min(30,dvCap);
  if(sn>cap){step=step.map(x=>x*cap/sn);sn=cap;}
  let trialVec=vec.map((x,i)=>x+step[i]);
  let trialPred=predOf(trialVec,_retPlanScr2);
  if(!trialPred.moonImpact&&
     Math.abs(trialPred.perigeeAltM-65000)>Math.abs(err)&&iter>0){
   trialVec=vec.map((x,i)=>x+step[i]/2);
   trialPred=predOf(trialVec,_retPlanScr2);}
  if(trialPred.moonImpact)break;
  vec=trialVec;pred=trialPred;
  const vn=Math.hypot(vec[0],vec[1],vec[2]);
  if(vn>dvCap){vec=vec.map(x=>x*dvCap/vn);
   pred=predOf(vec,_retPlanScr2);break;}
 }
 /* Newton can stall when finite-difference trials impact
  * the Moon in prediction or perigee sensitivity vanishes
  * (far-ellipse probe: needed read 0 at 379 Mm perigee).
  * Fall back to a basis grid (along-track / radial /
  * normal) so a priced plan always exists. */
 if(Math.hypot(vec[0],vec[1],vec[2])<0.5&&
    Math.abs(base.perigeeAltM-65000)>5e5){
  const rHat=unit(sub(s.p,earth.p));
  const vHat=unit(sub(s.v,earth.v||_guidZero));
  const nHat=unit(cross(rHat,vHat));
  let bestErr=Math.abs(base.perigeeAltM-65000);
  for(const basis of [vHat,rHat,nHat])
   for(const mag of [15,60,-15,-60]){
    if(Math.abs(mag)>dvCap)continue;
    const trial=basis.map(x=>x*mag);
    const tp=predOf(trial,_retPlanScr2);
    if(tp.moonImpact)continue;
    const e=Math.abs(tp.perigeeAltM-65000);
    if(e<bestErr){bestErr=e;vec=trial;pred=tp;}}
 }
 /* Trim burns fly along-track only (the proven pre-moon218
  * correction direction); vector trims overshot gamma in
  * both directions across geometries. Far-miss plans keep
  * the full vector. */
 if(plan.trim&&Math.hypot(vec[0],vec[1],vec[2])>0.5){
  const vHat=unit(sub(s.v,earth.v||_guidZero));
  const along=vec[0]*vHat[0]+vec[1]*vHat[1]+vec[2]*vHat[2];
  vec=vHat.map(x=>x*along);pred=predOf(vec,_retPlanScr2);}
 /*240 true price: dvCap is a flown-tranche safety cap, not the
  * corridor price — capped far-miss plans read needed=90 m/s
  * with perigee still 77,339 km (G2). Continue Newton in
  * pricing only (priceBurn predictor, nothing flown) to price
  * the real corridor burn; flown vec stays capped/tranched. */
 plan.neededCapped=Math.hypot(vec[0],vec[1],vec[2])>=dvCap-1e-9&&
  Math.abs(pred.perigeeAltM-65000)>3e6;
 let neededTrue=Math.hypot(vec[0],vec[1],vec[2]);
 if(plan.neededCapped){
  let pVec=vec.slice(),pPred=pred;
  for(let iter=0;iter<10;iter++){
   const err=pPred.perigeeAltM-65000;
   if(Math.abs(err)<12000)break;
   const g=[0,0,0];let ok=true;
   for(let i=0;i<3;i++){
    const trial=pVec.slice();trial[i]+=2;
    const tp=predOf(trial,_retPlanScr2);
    if(tp.moonImpact){ok=false;break;}
    g[i]=(tp.perigeeAltM-pPred.perigeeAltM)/2;}
   const gg=g[0]*g[0]+g[1]*g[1]+g[2]*g[2];
   if(!ok||!(gg>1))break;
   let step=[-err*g[0]/gg,-err*g[1]/gg,-err*g[2]/gg];
   const sn=Math.hypot(step[0],step[1],step[2]);
   if(sn>400)step=step.map(x=>x*400/sn);
   const trialVec=pVec.map((x,i)=>x+step[i]);
   const trialPred=predOf(trialVec,_retPlanScr2);
   if(trialPred.moonImpact)break;
   if(Math.abs(trialPred.perigeeAltM-65000)>
      Math.abs(err)&&iter>0)break;
   pVec=trialVec;pPred=trialPred;
   if(Math.hypot(pVec[0],pVec[1],pVec[2])>4000)break;}
  neededTrue=Math.hypot(pVec[0],pVec[1],pVec[2]);
  plan.neededPerigeeKm=pPred.perigeeAltM/1000;}
 plan.neededMps=neededTrue;
 plan.affordable=plan.neededMps<=avail; /*240 corridor-now*/
 const _vecMag=Math.hypot(vec[0],vec[1],vec[2]);
 if(_vecMag>0&&plan.neededMps>avail){
  const use=Math.min(_vecMag,Math.max(0,avail-5));
  vec=vec.map(x=>x*use/_vecMag);
  pred=predOf(vec,_retPlanScr2);}
 plan.vec=vec;plan.dvMps=Math.hypot(vec[0],vec[1],vec[2]);
 plan.perigeeKm=pred.perigeeAltM/1000;plan.gammaDeg=pred.gammaDeg;
 plan.etaS=pred.t;
 if(plan.gammaDeg!==null&&plan.gammaDeg>-8.5&&plan.gammaDeg<-3.5)
  plan.mode='correction-corridor';
 return plan;
}
function startReturnCorrection(s,plan){
 const prop=s.propulsion;
 /* Tranche cap: predictor-vs-ephemeris error beside the
  * Moon makes a single 96-120 m/s vector burn a leap of
  * faith (synthetic capture probes: predicted 65 km
  * perigee, flown 2,065 km, tank emptied by replans).
  * Burn at most 25 m/s, then re-price from the new state
  * 3 h later — closed-loop MCC, Artemis-style. */
 const trancheCap=plan.trim?1.2:25;
 if(plan.dvMps>trancheCap){
  plan={...plan,vec:plan.vec.map(x=>x*trancheCap/plan.dvMps),
   dvMps:trancheCap,tranche:true};}
 prop._retCorrTotalMps=(prop._retCorrTotalMps||0)+plan.dvMps;
 if(plan.trim)prop._retTrimTotalMps=
  (prop._retTrimTotalMps||0)+plan.dvMps;
 prop._returnPlan=plan;
 prop._returnWarning=plan.affordable?null:
  'Return correction needs '+Math.round(plan.neededMps)+
  ' m/s, available '+Math.round(plan.availMps)+
  ' m/s — burning what is aboard toward the entry corridor; physics decides.';
 prop._retCorrVec=plan.vec.slice();
 prop._retCorrDv=plan.dvMps;
 startBurn(prop,'_retCorr');prop._retCorrLast=undefined;
 prop.guidancePhase='return-correction';
 return _cmdUnitScaled(plan.vec,1e6);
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
function keplerPropagateInto(r0,v0,mu,dt,out){
 /* Two-body propagation by universal variables. Prediction
  * only (planet positions for planning); the flown state is
  * always integrated against the real ephemeris points. */
 if(!out||!out.p||!out.v)return out; /* deep-local-101 */
 if(!r0||!v0||!(mu>0)||!Number.isFinite(mu)||!Number.isFinite(dt)||
    !Number.isFinite(norm(r0))||!Number.isFinite(norm(v0))||!(norm(r0)>0)){
  out.p[0]=r0&&Number.isFinite(r0[0])?r0[0]:0;out.p[1]=r0&&Number.isFinite(r0[1])?r0[1]:0;out.p[2]=r0&&Number.isFinite(r0[2])?r0[2]:0;
  out.v[0]=v0&&Number.isFinite(v0[0])?v0[0]:0;out.v[1]=v0&&Number.isFinite(v0[1])?v0[1]:0;out.v[2]=v0&&Number.isFinite(v0[2])?v0[2]:0;
  out.keplerFailed=true;return out;} /* deep-local-101: null state threw */
 const R0=norm(r0),V02=dot(v0,v0),rv0=dot(r0,v0),sqrtMu=Math.sqrt(mu);
 const alpha=2/R0-V02/mu;
 let chi=sqrtMu*Math.abs(alpha)*dt;
 if(chi===0)chi=sqrtMu*dt/R0; /* deep-local-40: sign-aware, negative dt kept */
 if(alpha<0){const a=1/alpha;chi=Math.sign(dt||1)*Math.sqrt(-a)*Math.log(Math.max(1e-12,(-2*mu*alpha*dt)/(rv0+Math.sign(dt||1)*Math.sqrt(-mu*a)*(1-R0*alpha))));if(!Number.isFinite(chi))chi=sqrtMu*dt/R0;}
 /* deep-local-74 stumpff scalar: writes c2/c3 locals, no pair array */
 let c2=0,c3=0;
 const stumpff=z=>{
  if(z>1e-6){const w=Math.sqrt(z);
   c2=(1-Math.cos(w))/z;c3=(w-Math.sin(w))/(w*w*w);}
  else if(z<-1e-6){const w=Math.sqrt(-z);
   c2=(Math.cosh(w)-1)/(-z);c3=(Math.sinh(w)-w)/(w*w*w);}
  else{c2=0.5-z/24+z*z/720;c3=1/6-z/120+z*z/5040;}};
 for(let i=0;i<60;i++){
  const z=alpha*chi*chi;stumpff(z);
  const F=(rv0/sqrtMu)*chi*chi*c2+(1-alpha*R0)*chi**3*c3+R0*chi-sqrtMu*dt;
  const dF=(rv0/sqrtMu)*chi*(1-z*c3)+(1-alpha*R0)*chi*chi*c2+R0;
  const step=F/dF;chi-=step;
  if(Math.abs(step)<1e-6)break;
 }
 const z=alpha*chi*chi;stumpff(z);
 const resid=(rv0/sqrtMu)*chi*chi*c2+(1-alpha*R0)*chi**3*c3+R0*chi-sqrtMu*dt;
 if(!Number.isFinite(chi)||Math.abs(resid)>1e-3*Math.max(1,Math.abs(sqrtMu*dt))){out.p[0]=r0[0];out.p[1]=r0[1];out.p[2]=r0[2];out.v[0]=v0[0];out.v[1]=v0[1];out.v[2]=v0[2];out.keplerFailed=true;return out;}
 const f=1-chi*chi*c2/R0,g=dt-chi**3*c3/sqrtMu;
 out.p[0]=r0[0]*f+v0[0]*g;out.p[1]=r0[1]*f+v0[1]*g;out.p[2]=r0[2]*f+v0[2]*g;
 const R=norm(out.p);
 const gdot=1-chi*chi*c2/R,fdot=sqrtMu/(R*R0)*chi*(z*c3-1);
 out.v[0]=r0[0]*fdot+v0[0]*gdot;out.v[1]=r0[1]*fdot+v0[1]*gdot;out.v[2]=r0[2]*fdot+v0[2]*gdot;
 out.keplerFailed=false;return out;
}
function keplerPropagate(r0,v0,mu,dt){const out=keplerPropagateInto(r0,v0,mu,dt,{p:[0,0,0],v:[0,0,0]});if(!out.keplerFailed)delete out.keplerFailed;return out;}
function lambertTransferInto(r1,r2,tof,mu,out,tolerance=.05){
 if(!r1||!r2||!out||!out.v1||!out.v2||!(tof>0)||!Number.isFinite(tof)||!(mu>0)||!Number.isFinite(mu)||
    !Number.isFinite(norm(r1))||!Number.isFinite(norm(r2))||!(norm(r1)>0)||!(norm(r2)>0))return null; /* deep-local-101 */
 /* Short-way prograde Lambert (universal variables). Scene
  * +y is the ecliptic pole, so prograde angular momentum has
  * positive y; the sign of A selects that solution. */
 const R1=norm(r1),R2=norm(r2);
 const cosD=Math.max(-1,Math.min(1,dot(r1,r2)/(R1*R2)));
 const cr1=r1[2]*r2[0]-r1[0]*r2[2];
 let A=Math.sin(Math.acos(cosD))*Math.sqrt(R1*R2/Math.max(1e-12,1-cosD));
 if(cr1<0)A=-A;
 if(Math.abs(A)<1e-9)return null;
 const C=z=>z>1e-6?(1-Math.cos(Math.sqrt(z)))/z:
  z<-1e-6?(Math.cosh(Math.sqrt(-z))-1)/(-z):0.5-z/24+z*z/720;
 const S=z=>z>1e-6?(Math.sqrt(z)-Math.sin(Math.sqrt(z)))/(Math.sqrt(z)**3):
  z<-1e-6?(Math.sinh(Math.sqrt(-z))-Math.sqrt(-z))/(Math.sqrt(-z)**3):
  1/6-z/120+z*z/5040;
 let z=0,y=0,x=0,dt=0;
 for(let i=0;i<80;i++){
  const cz=C(z),sz=S(z);
  y=R1+R2+A*(z*sz-1)/Math.sqrt(cz);
  if(y<0){z+=0.1;continue;}
  x=Math.sqrt(y/cz);
  dt=(x**3*sz+A*Math.sqrt(y))/Math.sqrt(mu);
  /* Tolerance 0.05 s of time-of-flight (M15; was 30 s, worth
   * up to ~109 km of arrival error at cruise speed). At
   * ~30 km/s heliocentric speed 0.05 s is ~1.5 km. */
  if(Math.abs(dt-tof)<tolerance)break;
  const dz=1e-4,cz2=C(z+dz),sz2=S(z+dz);
  const y2=R1+R2+A*((z+dz)*sz2-1)/Math.sqrt(cz2);
  if(y2<0){z+=0.1;continue;}
  const x2=Math.sqrt(y2/cz2);
  const dt2=(x2**3*sz2+A*Math.sqrt(y2))/Math.sqrt(mu);
  const deriv=(dt2-dt)/dz;
  if(!isFinite(deriv)||deriv===0)return null;
  z+=(tof-dt)/deriv;
 }
 if(Math.abs(dt-tof)>60||!(y>0))return null; /* unconverged: reject, do not price a wrong transfer */
 const f=1-y/R1,g=A*Math.sqrt(y/mu),gdot=1-y/R2;
 if(Math.abs(g)<1e-9)return null;
 const invG=1/g;
 out.v1[0]=(r2[0]-r1[0]*f)*invG;out.v1[1]=(r2[1]-r1[1]*f)*invG;out.v1[2]=(r2[2]-r1[2]*f)*invG;
 out.v2[0]=(r2[0]*gdot-r1[0])*invG;out.v2[1]=(r2[1]*gdot-r1[1])*invG;out.v2[2]=(r2[2]*gdot-r1[2])*invG;
 return out;
}
function lambertTransfer(r1,r2,tof,mu,tolerance){return lambertTransferInto(r1,r2,tof,mu,{v1:[0,0,0],v2:[0,0,0]},tolerance);}
const MARS_CAPTURE=Object.freeze({periAltM:400000,apoRadiusM:2e8}); /* deep-local-101: mutable capture constants repriced Mars */
function marsCaptureDv(vinf){
 /* deep-local-101: NaN vinf priced NaN, huge vinf squared to
  * Infinity. Magnitude semantics kept (sign squared away
  * before), hypot keeps finite inputs finite. */
 if(!Number.isFinite(vinf))return null;
 const rp=bodies.mars[0]+MARS_CAPTURE.periAltM,muM=bodies.mars[1];
 const vHyp=Math.hypot(vinf,Math.sqrt(2*muM/rp));
 const a=(rp+MARS_CAPTURE.apoRadiusM)/2;
 return vHyp-Math.sqrt(muM*(2/rp-1/a));
}
function marsDepartureDv(vinf){
 if(!Number.isFinite(vinf))return null; /* deep-local-101 */
 const r=6571000,muE=bodies.earth[1];
 return Math.hypot(vinf,Math.sqrt(2*muE/r))-Math.sqrt(muE/r);
}
/* Price a Lambert transfer on total mission delta-v. */
function marsTransferPrice(vinfDep,vinfArr){
 const d=marsDepartureDv(vinfDep),c=marsCaptureDv(vinfArr);
 return d===null||c===null?null:d+c; /* deep-local-101: never NaN total */
}
function planMarsTransfer(s,earth,mars){
 if(!s||!s.propulsion||!earth||!earth.p||!mars||!mars.p||!Number.isFinite(norm(earth.p))||!Number.isFinite(norm(mars.p)))return null; /* deep-local-101: null state threw */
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
 const accel=(Number.isFinite(prop.thrustN)&&prop.thrustN>0?prop.thrustN:1600)/((Number.isFinite(prop.dryKg)&&prop.dryKg>0?prop.dryKg:10487)+(Number.isFinite(prop.fuelKg)&&prop.fuelKg>0?prop.fuelKg:0)*0.7); /* deep-local-101 */
 const leadDays=Math.max(8,Math.min(90,(4400/accel)/86400/0.028));
 /* deep-local-77 cold pooling: 4,028 candidates, esc/arr/sol/vinf
  * scratches reused; best scalars + owned vecs, fresh result once. */
 const _esc={p:[0,0,0],v:[0,0,0]},_arr={p:[0,0,0],v:[0,0,0]},
  _sol={v1:[0,0,0],v2:[0,0,0]},_vd=[0,0,0],_va=[0,0,0];
 let best=null;
 for(let escD=leadDays;escD<=leadDays+150;escD+=2){
  const esc=keplerPropagateInto(earth.p,earthV,muS,escD*86400,_esc);
  for(let tofD=140;tofD<=400;tofD+=5){
   const arr=keplerPropagateInto(mars.p,marsV,muS,(escD+tofD)*86400,_arr);
   const sol=lambertTransferInto(esc.p,arr.p,tofD*86400,muS,_sol);
   if(!sol)continue;
   _vd[0]=sol.v1[0]-esc.v[0];_vd[1]=sol.v1[1]-esc.v[1];_vd[2]=sol.v1[2]-esc.v[2];
   _va[0]=sol.v2[0]-arr.v[0];_va[1]=sol.v2[1]-arr.v[1];_va[2]=sol.v2[2]-arr.v[2];
   const nd=norm(_vd),na=norm(_va),total=marsTransferPrice(nd,na);
   if(total===null||!Number.isFinite(total))continue; /* deep-local-101 */
   if(!best||total<best.totalDvMps){
    if(!best)best={vinfDepVec:[0,0,0],vinfArrVec:[0,0,0]};
    best.escapeAt=s.elapsed+escD*86400;best.arrivalAt=s.elapsed+(escD+tofD)*86400;
    best.tofDays=tofD;
    best.vinfDepVec[0]=_vd[0];best.vinfDepVec[1]=_vd[1];best.vinfDepVec[2]=_vd[2];
    best.vinfArrVec[0]=_va[0];best.vinfArrVec[1]=_va[1];best.vinfArrVec[2]=_va[2];
    best.vinfDepMps=nd;best.vinfArrMps=na;
    best.departureDvMps=marsDepartureDv(nd);
    best.captureDvMps=marsCaptureDv(na);best.totalDvMps=total;
    best.leadDays=leadDays;}
  }
 }
 return best;
}
/* deep-local-76 guidance pooling: finitePropulsionCmd and
 * marsGuidanceCmd run every physics step; their command
 * vector and relative-state vectors were fresh arrays per
 * call (return [0,0,0] / mul(unit(v),1e6) plus sub/cross/
 * unit temporaries, find/includes closures). The sole
 * caller, step(), consumes the command components
 * immediately and retains nothing, and guidance is never
 * re-entered while a command is live (the Mars re-plan
 * recursion returns the pooled vector straight out), so one
 * shared command vector plus module scratch is safe. Every
 * helper reproduces the allocating form's arithmetic
 * operation-for-operation (unit then scale, never a
 * combined factor), so results are bit-identical. Vectors
 * retained on prop/plan (align/correction directions,
 * Lambert asymptotes) stay fresh; _apsisDir and
 * _departureProgress are mutated in place, which their
 * readers already read live. */
const _guidZero=[0,0,0],_guidX=[1,0,0],_guidY=[0,1,0]; /* read-only */
const _guidCmd=[0,0,0],_guidR=[0,0,0],_guidV=[0,0,0],
 _guidMoonVec=[0,0,0],_guidH=[0,0,0],_guidE=[0,0,0],
 _guidRM=[0,0,0],_guidVM=[0,0,0],_guidHM=[0,0,0],
 _guidEM=[0,0,0],_guidMoonVel=[0,0,0],
 _guidMoonNormal=[0,0,0],_guidShipNormal=[0,0,0],
 _guidTmp=[0,0,0],_guidTmp2=[0,0,0],_guidTmp3=[0,0,0],
 _guidTmp4=[0,0,0],_guidTmp5=[0,0,0],_guidTmp6=[0,0,0],
 _guidAxis=[[0,0,0],[0,0,0],[0,0,0]],
 _guidCand=[[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]],
 _marsAim=[0,0,0],_marsMiss=[0,0,0],
 _marsPred={p:[0,0,0],v:[0,0,0]},
 _marsEp=[0,0,0],_marsMp=[0,0,0],
 _marsGravE=[0,0,0],_marsGravM=[0,0,0],
 _marsA1=[0,0,0],_marsA2=[0,0,0],_guidRotU=[0,0,0],
 _marsEsc={p:[0,0,0],v:[0,0,0]},_marsArr={p:[0,0,0],v:[0,0,0]},
 _retMoonArr={p:[0,0,0],v:[0,0,0]}, /* deep-local-90 Earth aim */
 _retMarsPeriVel=[0,0,0],_retMarsPeriRad=[0,0,0],
 _marsSol={v1:[0,0,0],v2:[0,0,0]},_marsDv=[0,0,0],_marsBestDv=[0,0,0],
 _earthGridPool=[],_marsGridPool=[];
function _cmdZero(){_guidCmd[0]=0;_guidCmd[1]=0;_guidCmd[2]=0;
 return _guidCmd;}
function _cmdMul(a,s){_guidCmd[0]=a[0]*s;_guidCmd[1]=a[1]*s;
 _guidCmd[2]=a[2]*s;return _guidCmd;}
function _cmdUnitScaled(a,s){const k=1/Math.max(1e-20,norm(a));
 _guidCmd[0]=(a[0]*k)*s;_guidCmd[1]=(a[1]*k)*s;
 _guidCmd[2]=(a[2]*k)*s;return _guidCmd;}
function _subInto(a,b,out){out[0]=a[0]-b[0];out[1]=a[1]-b[1];
 out[2]=a[2]-b[2];return out;}
function _crossInto(a,b,out){const x=a[1]*b[2]-a[2]*b[1],
 y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0];
 out[0]=x;out[1]=y;out[2]=z;return out;}
function _dist(a,b){const x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2];
 return Math.sqrt(x*x+y*y+z*z);}
function _dotUnit(a,b){const k=1/Math.max(1e-20,norm(a));
 return (a[0]*k)*b[0]+(a[1]*k)*b[1]+(a[2]*k)*b[2];}
function _dotUnitUnit(a,b){const ka=1/Math.max(1e-20,norm(a)),
 kb=1/Math.max(1e-20,norm(b));
 return (a[0]*ka)*(b[0]*kb)+(a[1]*ka)*(b[1]*kb)+(a[2]*ka)*(b[2]*kb);}
function _eccInto(v,h,mu,r,rVec,out){
 /* sub(mul(cross(v,h),1/mu),mul(rVec,1/r)) */
 const cx=v[1]*h[2]-v[2]*h[1],cy=v[2]*h[0]-v[0]*h[2],
  cz=v[0]*h[1]-v[1]*h[0],km=1/mu,kr=1/r;
 out[0]=cx*km-rVec[0]*kr;out[1]=cy*km-rVec[1]*kr;
 out[2]=cz*km-rVec[2]*kr;return out;}
function _awayInto(rVec,vVec,v,out){
 /* sub(rVec,mul(vVec,dot(rVec,vVec)/(v*v))) */
 const k=dot(rVec,vVec)/(v*v);
 out[0]=rVec[0]-vVec[0]*k;out[1]=rVec[1]-vVec[1]*k;
 out[2]=rVec[2]-vVec[2]*k;return out;}
function _rotateAxisInto(v,axis,angle,out){
 /* rotateAxis arithmetic into out (exported rotateAxis
  * keeps its fresh-vector contract) */
 _unitInto(axis,_guidRotU);const u=_guidRotU;
 if(norm(u)<.5){out[0]=v[0];out[1]=v[1];out[2]=v[2];return out;}
 const c=Math.cos(angle),s=Math.sin(angle),d=dot(u,v)*(1-c);
 const cx=u[1]*v[2]-u[2]*v[1],cy=u[2]*v[0]-u[0]*v[2],
  cz=u[0]*v[1]-u[1]*v[0];
 out[0]=(v[0]*c+cx*s)+u[0]*d;out[1]=(v[1]*c+cy*s)+u[1]*d;
 out[2]=(v[2]*c+cz*s)+u[2]*d;return out;}
function marsGuidanceCmd(s,earth,mars){
 const prop=s.propulsion,muE=bodies.earth[1],muM=bodies.mars[1],
  muS=bodies.sun[1];
 const earthV=earth.v||_guidZero,marsV=mars.v||_guidZero;
 const rVec=_subInto(s.p,earth.p,_guidR),vVec=_subInto(s.v,earthV,_guidV);
 const r=norm(rVec),v=norm(vVec);
 const epsE=v*v/2-muE/r;
 const rMVec=_subInto(s.p,mars.p,_guidRM),vMVec=_subInto(s.v,marsV,_guidVM);
 const rM=norm(rMVec),vM=norm(vMVec);
 const epsM=vM*vM/2-muM/rM;
 if(!prop._marsPlan){
  prop._marsPlan=planMarsTransfer(s,earth,mars);
  if(!prop._marsPlan){prop.guidancePhase='mars-no-window';return _cmdZero();}
  prop.guidancePhase=prop._marsPlan.escapeAt-s.elapsed>
   prop._marsPlan.leadDays*86400+3600?'mars-wait':'mars-departure';
 }
 const plan=prop._marsPlan;
 /* Arrival / capture takes precedence once inside Mars's
  * sphere of influence, whatever the plan clock says. */
 if(rM<8e8||prop.guidancePhase==='mars-arrival'||
    prop.guidancePhase==='mars-orbit'){
  const hM=_crossInto(rMVec,vMVec,_guidHM);
  const eMVec=_eccInto(vMVec,hM,muM,rM,rMVec,_guidEM);
  const eM=norm(eMVec);
  const periM=dot(hM,hM)/(muM*(1+eM));
  const vrM=dot(rMVec,vMVec)/rM;
  if(prop.guidancePhase==='mars-orbit'){
   /* Captured: coast, with the same periapsis maintenance
    * return-mars flies while waiting for its window. Solar
    * tide on the elliptical capture orbit decayed periapsis
    * 400 -> 232 -> 92 km in two orbits (deep-local-90 proof);
    * a ship left in capture orbit before pressing return
    * impacted within ~a month. Prograde at apoapsis, exact
    * 12 m/s cap per pass, until periapsis is back above
    * 350 km altitude; self-limiting, physics decides. */
   if(epsM<0){
    const aM=-muM/(2*epsM),apoM=aM*(1+eM);
    const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;
    if(apoM>0&&rM<0.5*apoM){
     prop._marsOrbitMaintBurned=undefined;
     prop._marsOrbitMaintActive=false;}
    if(prop.fuelKg>0&&apoM>0&&periM-bodies.mars[0]<350000&&
       rM>0.92*apoM&&cosNuM<-Math.cos(0.5)){
     if(prop._marsOrbitMaintBurned===undefined)
      startBurn(prop,'_marsOrbitMaint');
     if(trackBurn(prop,'_marsOrbitMaint')<12){
      prop._marsOrbitMaintActive=true;
      return _cmdUnitScaled(vMVec,1e6);}
    }
    prop._marsOrbitMaintActive=false;
   }
   return _cmdZero();
  }
  prop.guidancePhase='mars-arrival';
  if(epsM<0){
   const aM=-muM/(2*epsM),apoM=aM*(1+eM);
   if(apoM<=MARS_CAPTURE.apoRadiusM*1.05&&
      periM>bodies.mars[0]+250000){
    prop.guidancePhase='mars-orbit';
    prop._marsCapture={apoRadiusM:apoM,periRadiusM:periM,
     periodS:2*Math.PI*Math.sqrt(aM**3/muM),at:s.elapsed};
    return _cmdZero();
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
     const away=_awayInto(rMVec,vMVec,vM,_guidTmp);
     if(norm(away)>1)return _cmdUnitScaled(away,1e6);}
    if(rM>0.75*apoM2)return _cmdUnitScaled(vMVec,1e6);
    return _cmdZero();}
   /* Bound but apoapsis too high: trim at periapsis only,
    * where Oberth makes the burn cheapest. */
   const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;
   if(cosNuM>Math.cos(0.7))return _cmdUnitScaled(vMVec,-1e6);
   return _cmdZero();
  }
  /* Hyperbolic arrival: raise periapsis clear of the surface
   * first (thrust away from Mars, perpendicular to velocity,
   * as at the Moon), then capture retrograde near periapsis.
   * Burning retrograde all the way in steers into Mars. */
  if(periM<bodies.mars[0]+250000&&rM>bodies.mars[0]+600000){
   const away=_awayInto(rMVec,vMVec,vM,_guidTmp);
   if(norm(away)>1)return _cmdUnitScaled(away,1e6);
  }
  /* Wide capture arc: at 1,600 N the capture burn takes
   * over an hour, far longer than the periapsis passage
   * itself, so burning only near periapsis cannot capture
   * in one pass (proof-tested: hyperbolic escape with fuel
   * exhausted). Periapsis guard above keeps the arc safe. */
  if(rM<2.5e8&&Math.abs(vrM)<0.75*vM&&
     periM>bodies.mars[0]+300000)
   return _cmdUnitScaled(vMVec,-1e6);
  if(rM>3e8&&vrM>0){
   /* Missed capture (ran dry or periapsis too high): fall
    * back to cruise re-targeting rather than coast away
    * silently. Physics decides whether a second approach
    * is affordable. */
   prop.guidancePhase='mars-cruise';
   prop._marsCorrAt=undefined;
   plan.arrivalAt=s.elapsed+60*86400;
  }
  return _cmdZero();
 }
 if(prop.guidancePhase==='mars-wait'){
  if(s.elapsed>=plan.escapeAt-plan.leadDays*86400)
   prop.guidancePhase='mars-departure';
  else{
   /* Parking-orbit station-keeping: at ~200 km the model's
    * drag at the ship's true beta (deep-local-119; was generic 350) decays the orbit and an
    * unpowered wait re-enters inside a week (headless proof
    * 2026-12-13). Small prograde burns hold orbital energy;
    * the fuel is honestly burned. */
   const epsTarget=-muE/(2*(bodies.earth[0]+230000));
   if(epsE<epsTarget)return _cmdUnitScaled(vVec,1e6);
   return _cmdZero();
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
   const esc=keplerPropagateInto(earth.p,earthV,muS,escAt-s.elapsed,_marsEsc);
   const arr=keplerPropagateInto(mars.p,marsV,muS,
    Math.max(86400,plan.arrivalAt-s.elapsed),_marsArr);
   const sol=lambertTransferInto(esc.p,arr.p,
    Math.max(86400,plan.arrivalAt-escAt),muS,_marsSol);
   if(sol){_subInto(sol.v1,esc.v,plan.vinfDepVec);
    plan.vinfDepMps=norm(plan.vinfDepVec);
    _subInto(sol.v2,arr.v,plan.vinfArrVec);
    plan.vinfArrMps=norm(plan.vinfArrVec);}
  }
  const vinf=plan.vinfDepMps,vinfHat=_unitInto(plan.vinfDepVec,_guidTmp);
  const h=_crossInto(rVec,vVec,_guidH),normal=_unitInto(h,_guidTmp2);
  const eVec=_eccInto(vVec,h,muE,r,rVec,_guidE);
  const e=norm(eVec),a=epsE<0?-muE/(2*epsE):Infinity;
  const rPeri=epsE<0?a*(1-e):r;
  const cosNu=e>1e-6?dot(eVec,rVec)/(e*r):1,vr=dot(rVec,vVec)/r;
  /* Target hyperbola: periapsis at the current periapsis
   * radius, asymptote along the Lambert v-infinity. */
  if(!prop._marsRp)prop._marsRp=Math.max(rPeri,bodies.earth[0]+150000);
  const rp=prop._marsRp;
  const eHyp=1+rp*vinf*vinf/muE;
  const nuInf=Math.acos(-1/eHyp);
  const vPeriHat=_rotateAxisInto(vinfHat,normal,-(nuInf-Math.PI/2),_guidTmp3);
  const rPeriDir=_unitInto(_crossInto(vPeriHat,normal,_guidTmp4),_guidTmp4);
  /* Escape achieved: energy at target and outbound clear of
   * the perigee-burn zone. */
  /* Escape only at (near) target asymptote energy: bare
   * eps>0 proof-tested 1.4 km/s short of the Lambert
   * v-infinity, beyond cruise-correction reach. */
  if(epsE>0.85*vinf*vinf/2&&r>1.5e7&&vr>0){
   prop.guidancePhase='mars-cruise';
   prop._marsEscapeAt=s.elapsed;
   prop._marsCorrAt=undefined;
   return _cmdZero();
  }
  /* Burn only near perigee (Oberth), and never pre-perigee
   * when periapsis has decayed toward the atmosphere. For
   * the initial near-circular orbit, "perigee" is where the
   * ship crosses the required periapsis direction. */
  const align=_dotUnit(rVec,rPeriDir);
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
  if(!nearPerigee)return _cmdZero();
  if(rPeri<bodies.earth[0]+400000&&vr<0&&e>=0.05)return _cmdZero();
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
  const vHat=_unitInto(vVec,_guidTmp5);
  const perp=_awayInto(vPeriHat,vHat,1,_guidTmp6); /* dot/(1*1) == dot */
  const steer=vHat; /* add(vHat,mul(perp,0.35)) in place */
  steer[0]=vHat[0]+perp[0]*0.35;steer[1]=vHat[1]+perp[1]*0.35;
  steer[2]=vHat[2]+perp[2]*0.35;
  return _cmdUnitScaled(steer,1e6);
 }
 /* Heliocentric cruise: periodic Lambert re-targeting
  * against the moving Mars. Corrections keep a capture
  * reserve; warn-and-allow if the budget cannot cover both. */
 prop.guidancePhase='mars-cruise';
 if(prop._marsCorrBurning){
  if(trackBurn(prop,'_marsCorr')>=norm(prop._marsCorrDvVec||_guidZero)-0.001){
   prop._marsCorrBurning=false;return _cmdZero();
  }
  return _cmdUnitScaled(prop._marsCorrDvVec,1e6);
 }
 if(prop._marsCorrAt===undefined||
    s.elapsed-prop._marsCorrAt>
     (plan.arrivalAt-s.elapsed<30*86400?2:10)*86400){
  prop._marsCorrAt=s.elapsed;
  const availDv=(Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0*
   Math.log((prop.dryKg+prop.fuelKg)/prop.dryKg);
  if(!plan._arrival0)plan._arrival0=plan.arrivalAt;
  let best=null;
  for(let shiftD=-10;shiftD<=10;shiftD+=5){
   const arrAt=plan.arrivalAt+shiftD*86400;
   if(Math.abs(arrAt-plan._arrival0)>45*86400)continue;
   const tof=arrAt-s.elapsed;
   if(tof<3*86400)continue;
   const arr=keplerPropagateInto(mars.p,marsV,muS,tof,_marsArr);
   /* Aim at a periapsis offset from Mars centre, not the
    * centre: centre-targeting proof-tested a 70,000 km
    * periapsis, above the capture-burn gate, and the ship
    * sailed past. Offset perpendicular to the arrival
    * asymptote sets the capture periapsis. */
   const rpT=bodies.mars[0]+MARS_CAPTURE.periAltM;
   const offDir=_unitInto(_crossInto(
    _unitInto(plan.vinfArrVec||_guidX,_guidTmp),_guidY,_guidTmp2),_guidTmp2);
   const aim=_marsAim; /* add(arr.p,mul(offDir,rpT)), dead after this shift */
   aim[0]=arr.p[0]+offDir[0]*rpT;aim[1]=arr.p[1]+offDir[1]*rpT;
   aim[2]=arr.p[2]+offDir[2]*rpT;
   const sol=lambertTransferInto(s.p,aim,tof,muS,_marsSol);
   if(!sol)continue;
   let dvVec=_subInto(sol.v1,s.v,_marsDv);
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
   const earthGrid=_earthGridPool,marsGrid=_marsGridPool;
   earthGrid.length=nodes+1;marsGrid.length=nodes+1;
   for(let i=0;i<=nodes;i++){
    if(!earthGrid[i])earthGrid[i]={p:[0,0,0],v:[0,0,0]};
    if(!marsGrid[i])marsGrid[i]={p:[0,0,0],v:[0,0,0]};
    keplerPropagateInto(earth.p,earthV,muS,i*nodeH,earthGrid[i]);
    keplerPropagateInto(mars.p,marsV,muS,i*nodeH,marsGrid[i]);}
   const gridAt=(grid,tt,out)=>{
    const x=Math.max(0,Math.min(nodes-1e-9,tt/nodeH)),
     i=Math.floor(x),f=x-i,a=grid[i],b=grid[i+1];
    const f2=f*f,f3=f2*f;
    const h00=2*f3-3*f2+1,h10=(f3-2*f2+f)*nodeH,
     h01=-2*f3+3*f2,h11=(f3-f2)*nodeH;
    out[0]=h00*a.p[0]+h10*a.v[0]+h01*b.p[0]+h11*b.v[0];
    out[1]=h00*a.p[1]+h10*a.v[1]+h01*b.p[1]+h11*b.v[1];
    out[2]=h00*a.p[2]+h10*a.v[2]+h01*b.p[2]+h11*b.v[2];
    return out;};
   const predict=(dv)=>{
    let px=s.p[0],py=s.p[1],pz=s.p[2];
    let vx=s.v[0]+dv[0],vy=s.v[1]+dv[1],vz=s.v[2]+dv[2];
    const grav=(tt,out)=>{
     const ep=gridAt(earthGrid,tt,_marsGravE),
      mp=gridAt(marsGrid,tt,_marsGravM);
     const r2=px*px+py*py+pz*pz,ks=-muS/(r2*Math.sqrt(r2));
     const dex=ep[0]-px,dey=ep[1]-py,dez=ep[2]-pz;
     const de2=dex*dex+dey*dey+dez*dez,
      ke=bodies.earth[1]/(de2*Math.sqrt(de2));
     const dmx=mp[0]-px,dmy=mp[1]-py,dmz=mp[2]-pz;
     const dm2=dmx*dmx+dmy*dmy+dmz*dmz,
      km=muM/(dm2*Math.sqrt(dm2));
     out[0]=px*ks+dex*ke+dmx*km;out[1]=py*ks+dey*ke+dmy*km;
     out[2]=pz*ks+dez*ke+dmz*km;return out;};
    let tt=0;
    while(tt<tof){
     const ep=gridAt(earthGrid,tt,_marsEp),
      mp=gridAt(marsGrid,tt,_marsMp);
     const rE=Math.max(bodies.earth[0],Math.hypot(
      px-ep[0],py-ep[1],pz-ep[2]));
     const rM=Math.max(bodies.mars[0],Math.hypot(
      px-mp[0],py-mp[1],pz-mp[2]));
     const h=Math.min(nodeH,tof-tt,
      phaseErrorStepCapS(bodies.earth[1],rE),
      phaseErrorStepCapS(muM,rM));
     const a1=grav(tt,_marsA1);
     px+=vx*h+a1[0]*.5*h*h;py+=vy*h+a1[1]*.5*h*h;
     pz+=vz*h+a1[2]*.5*h*h;
     tt+=h;
     const a2=grav(tt,_marsA2);
     vx+=(a1[0]+a2[0])*.5*h;vy+=(a1[1]+a2[1])*.5*h;
     vz+=(a1[2]+a2[2])*.5*h;
    }
    _marsPred.p[0]=px;_marsPred.p[1]=py;_marsPred.p[2]=pz;
    _marsPred.v[0]=vx;_marsPred.v[1]=vy;_marsPred.v[2]=vz;
    return _marsPred; /* consumed before the next predict call */
   };
   let pred=null,bestMiss=Infinity;
   _marsBestDv[0]=dvVec[0];_marsBestDv[1]=dvVec[1];_marsBestDv[2]=dvVec[2];
   for(let iter=0;iter<14;iter++){
    pred=predict(dvVec);
    const miss=_subInto(pred.p,aim,_marsMiss),missNorm=norm(miss);
    if(missNorm<bestMiss){bestMiss=missNorm;
     _marsBestDv[0]=dvVec[0];_marsBestDv[1]=dvVec[1];_marsBestDv[2]=dvVec[2];}
    if(missNorm<200000)break;
    const mk=0.55/tof;
    dvVec[0]-=miss[0]*mk;dvVec[1]-=miss[1]*mk;dvVec[2]-=miss[2]*mk;
   }
   if(_marsBestDv[0]!==dvVec[0]||_marsBestDv[1]!==dvVec[1]||_marsBestDv[2]!==dvVec[2]){
    dvVec[0]=_marsBestDv[0];dvVec[1]=_marsBestDv[1];dvVec[2]=_marsBestDv[2];
    pred=predict(dvVec);}
   const vinfArr=pred?_dist(pred.v,arr.v):_dist(sol.v2,arr.v);
   if(vinfArr>12000||norm(dvVec)>6000)continue;
   /* Penalise arrival-epoch shifts: unpenalised search
    * proof-tested repeated ~150 m/s corrections chasing
    * small capture savings by moving the arrival date. */
   const cost=norm(dvVec)+marsCaptureDv(vinfArr)+Math.abs(shiftD)*15;
   if(!best||cost<best.cost)best={dvVec:[dvVec[0],dvVec[1],dvVec[2]],vinfArr,cost,arrAt};
  }
  if(best){
   plan.arrivalAt=best.arrAt;
   plan.vinfArrMps=best.vinfArr;
   const reserve=marsCaptureDv(best.vinfArr)+50;
   const budget=Math.max(0,availDv-reserve);
   const dvMag=Math.min(norm(best.dvVec),budget);
   prop._marsCorrDv=dvMag;
   if(dvMag>2){
    prop._marsCorrDvVec=mul(unit(best.dvVec),dvMag); /* retained: fresh */
    startBurn(prop,'_marsCorr');prop._marsCorrLast=undefined;
    prop._marsCorrBurning=true;
    return _cmdUnitScaled(best.dvVec,1e6);
   }
  }
 }
 return _cmdZero();
}
/* deep-local-89 tranche B: phase-aware return arming. One mapping
 * for every return press / Earth re-click, so a transfer abort and
 * a Mars return never fall into the Earth-parking deorbit burn
 * (Earth-relative retrograde in heliocentric cruise burned the
 * reserve with no Earth targeting) and never no-op. Re-pressing
 * return while already returning preserves the phase exactly —
 * TEI wait timers and burn latches are not reset. Warn-and-allow:
 * arming never refuses; physics decides whether the burn affords
 * the return. */
function returnPhaseFor(phase,destinationId){
 if(typeof phase!=='string')phase=''; /* deep-local-101: numeric phase threw on indexOf */
 if(phase&&(phase.indexOf('return-')===0||phase==='earth-entry'))
  return phase;
 if(phase==='lunar-orbit'||phase==='arrival'||
    phase==='lunar-circularise')return 'return-wait';
 if(phase==='transfer')return 'return-transfer';
 if(phase==='mars-cruise'||phase==='mars-arrival'||
    phase==='mars-orbit')return 'return-mars';
 if(phase==='coast-dry'&&destinationId==='mars')return 'return-mars';
 /* Earth-bound phases (departure/phasing/final/rephase, Mars
  * wait/departure still in Earth ellipse, parking, unknown):
  * the apoapsis perigee-drop deorbit is the correct burn. */
 return 'return-deorbit';
}
/* deep-local-154: timer-rebase helper deleted — retarget/return preserve the same state object and absolute timers on the one clock. */
/* deep-local-89 Mars -> Earth return guidance, deep-local-90
 * end-to-end proof fixes. Three regimes, physics decides
 * each: bound at Mars, wait in Mars orbit for the priced
 * departure window, then escape prograde at periapsis
 * toward the priced departure v-infinity (Oberth — burning
 * only to eps=0 and paying the full heliocentric v-infinity
 * afterwards cost ~2.65 km/s where the periapsis burn costs
 * ~0.72 km/s, proof); heliocentric cruise, Lambert
 * re-targeting corrections against the committed arrival
 * epoch (the window is latched: re-searching it every ten
 * days with no delay penalty perpetually deferred departure
 * to a marginally cheaper window ~700 days out and the ship
 * never burned, proof); Earth vicinity, hand to return-coast
 * (entry perigee) or return-deorbit (bound). Aim point is
 * the impact-parameter offset for a ~65 km entry perigee at
 * the actual arrival v-infinity, perpendicular to the
 * arrival asymptote; direct entry, no capture burn (Dragon
 * cannot capture at Mars-return v-infinity). Corrections
 * run until arrival (stopping them 20 days out left the
 * Sun-only Lambert aim error uncorrected through Earth
 * approach, proof) and are capped at available delta-v
 * minus a small reserve. Life support/radiation/power for
 * the cruise are not modelled, as on the outbound transfer. */
function marsReturnCmd(s,earth,mars,moon){
 const prop=s.propulsion,muE=bodies.earth[1],muS=bodies.sun[1];
 const earthV=earth.v||_guidZero;
 const rVec=_subInto(s.p,earth.p,_guidR),
  vVec=_subInto(s.v,earthV,_guidV);
 const rE=norm(rVec),vE=norm(vVec),vrE=dot(rVec,vVec)/Math.max(1,rE);
 const epsE=vE*vE/2-muE/Math.max(1,rE);
 if(rE<6e7){
  const hE=_crossInto(rVec,vVec,_guidH);
  const eE=norm(_eccInto(vVec,hE,muE,rE,rVec,_guidE));
  const periAlt=dot(hE,hE)/(muE*(1+eE))-bodies.earth[0];
  if(epsE<0){maybeVentForEntry(s); /* deep-local-93 bound arrival: shed entry mass before deorbit */
   prop.guidancePhase='return-deorbit';return _cmdZero();}
  if(vrE<0&&prop.fuelKg>0){
   /* Final perigee trim to the entry gamma corridor.
    * deep-local-91: the deep-local-90 single-shot
    * angular-momentum formula dv=v*(hTarget-h)/h ignored
    * that an along-track burn also changes the energy:
    * prograde trim raises v-infinity and entry speed, so
    * hTarget itself rises ~0.6% during a 136 m/s burn and
    * the trim under-delivered by ~22% (proof: residual
    * gamma -7.0 deg, then the return-coast grid maxed at
    * +28 m/s trying to recover). It also fired once, never
    * re-checking. Size the burn by bisecting the same
    * Earth+Moon+J2 finite-burn predictor the return-coast
    * correction uses, to gamma -6.3 deg at the 120 km
    * interface, and re-evaluate after each burn (up to 3,
    * each capped 200 m/s: a trajectory far outside the
    * corridor is physics' verdict, not a multi-km/s trim).
    * Warn-and-allow: insufficient fuel burns what it has
    * and the predictor prices that honestly. */
   if(prop._retMarsPeriBurning){
    if(trackBurn(prop,'_retMarsPeri')>=
       Math.abs(prop._retMarsPeriDv||0)-0.001){
     prop._retMarsPeriBurning=false;
    }else return _cmdUnitScaled(vVec,
     Math.sign(prop._retMarsPeriDv)*1e6);
   }
   if(!prop._retMarsPeriDone){
    prop._retMarsPeriCount=prop._retMarsPeriCount||0;
    if(!moon||prop._retMarsPeriCount>=3||rE<8e6){
     prop._retMarsPeriDone=true;
    }else{
     const moonPred=moonPredictor(earth,moon);
     const gammaOf=dv=>{
      const pred=predictEarthReturnInto(s,earth,moon,dv,
       {alongEarth:true},_retPredScr,moonPred);
      return pred.entry?pred.entry.gammaDeg:0;};
     const gammaTarget=-6.3;
     let dvNeed=0;
     const g0=gammaOf(0);
     prop._retMarsPeriPredGamma=g0;
     if(Math.abs(g0-gammaTarget)>0.05){
      const grid=[-200,-120,-60,-30,-15,0,15,30,60,120,200];
      const evals=grid.map(dv=>({dv,
       gamma:dv===0?g0:gammaOf(dv)}));
      let lo=null,hi=null;
      for(let i=1;i<evals.length;i++){
       if(evals[i-1].gamma<=gammaTarget&&
          evals[i].gamma>=gammaTarget){
        lo=evals[i-1];hi=evals[i];break;}}
      if(lo&&hi){
       for(let i=0;i<12;i++){
        const dv=(lo.dv+hi.dv)/2,g=gammaOf(dv);
        if(g<gammaTarget)lo={dv,gamma:g};
        else hi={dv,gamma:g};}
       dvNeed=(lo.dv+hi.dv)/2;
      }else{
       /* No bracket inside the cap: burn the cap end
        * closest to the corridor, re-evaluate after. */
       dvNeed=g0<gammaTarget?200:-200;
      }
     }
     if(Math.abs(dvNeed)>0.5){
      prop._retMarsPeriDv=dvNeed;
      prop._retMarsPeriCount++;
      startBurn(prop,'_retMarsPeri');
      prop._retMarsPeriBurning=true;
      return _cmdUnitScaled(vVec,Math.sign(dvNeed)*1e6);
     }
     prop._retMarsPeriDone=true;
    }
   }
  }
  if(vrE<0&&periAlt<150000){maybeVentForEntry(s); /* deep-local-93 trim done, entry committed: vent excess propellant to chute-envelope entry mass */
   prop.guidancePhase='return-coast';
   prop._teiDv=prop._teiDv||1;prop._retCorrAt=undefined;
   return _cmdZero();}
  /* Hyperbolic, perigee above the entry corridor (or outbound
   * past perigee): retrograde Earth-relative burn drops
   * perigee / kills excess energy; physics decides. */
  return prop.fuelKg>0?_cmdUnitScaled(vVec,-1e6):_cmdZero();
 }
 /* A committed plan whose arrival has passed with the ship
  * outbound past Earth (or still bound at Mars long after
  * departure) is missed: clear it and price the next window
  * instead of correcting toward a stale epoch forever. */
 if(prop._retMarsArrivalAt!==undefined&&
    s.elapsed>prop._retMarsArrivalAt+10*86400&&vrE>0){
  prop._retMarsArrivalAt=undefined;prop._retMarsDepartAt=undefined;
  prop._retMarsVinfDepVec=undefined;prop._retMarsCorrAt=undefined;
  prop._retMarsPricedDvMps=undefined;
  prop._retMarsVinfTargetMps=undefined;}
 /* Escape asymptote geometry: the departure v-infinity
  * direction is rotated from periapsis velocity by the
  * hyperbola turn (acos(-1/e)-90 deg, ~38 deg at
  * v-infinity 2.3 km/s from capture periapsis), so pricing
  * alignment on periapsis velocity understated the
  * correction by ~1 km/s (proof). Choose the escape
  * v-infinity magnitude minimising escape burn plus
  * heliocentric correction for the asymptote error. */
 /* deep-local-93 finite-arc escape pricing. The old plan
  * priced an impulsive Oberth burn: escDv to any chosen
  * v-infinity at periapsis, correction the vector error
  * at infinity. Flown, 1.6 kN on the 37,987 kg owner
  * preset (accel 0.042 m/s2) delivers only ~50-70 m/s in
  * the +/-0.7 rad periapsis arc guidance burns, the ship
  * meets its first heliocentric correction at the 3e8 m
  * gate still carrying |v-Mars| ~534 m/s along the escape
  * asymptote (escape speed at the gate, not v-infinity),
  * and the correction chain after the first burn costs
  * another 8-18% of it (finite-burn direction fixed for
  * ~11 h, Lambert re-targeting against real gravity),
  * plus ~30 m/s perigee trim and periapsis maintenance
  * while waiting (~0.15 m/s/day, capped 40). Pricing the
  * impulsive plan underpriced the flown total 22-55% on
  * some epochs and chose windows the tank could not fly
  * (2027-07-01 press tank-dry breakup, 2031-01-01 miss,
  * proof). Price what flies: escape burn capped at one
  * arc of thrust, correction the vector error against
  * the gate velocity, chain/trim/maintenance included.
  * Chain fraction scales down with thrust acceleration
  * (shorter correction burns, less finite-burn error);
  * 0.15 is the Dragon-accel calibration, floor 0.35x for
  * service-module class thrust. Warn-and-allow: a priced
  * total over the tank still flies the best window. */
 const chainFrac=accel=>0.15*Math.max(0.35,Math.min(1,
  0.05/Math.max(1e-6,accel||0.042)));
 const escapePlan=(ctx,vinfDepVec,delayD)=>{
  const vinfDep=norm(vinfDepVec);
  const accel=ctx.accel||0.042;
  /* One periapsis arc of thrust: burn while cosNu>cos0.7.
   * Arc duration from eccentric anomaly of the capture
   * ellipse; near-circular orbits burn continuously and
   * get a quarter period before the direction rotates. */
  let arcS=1500;
  if(ctx.eM>0.05&&ctx.eM<1){
   const aM=ctx.rpM/(1-ctx.eM),nM=Math.sqrt(ctx.muMars/(aM*aM*aM));
   const cosE=Math.max(-1,Math.min(1,(ctx.eM+Math.cos(0.7))/
    (1+ctx.eM*Math.cos(0.7))));
   const eccAnom=Math.acos(cosE);
   arcS=2*(eccAnom-ctx.eM*Math.sin(eccAnom))/nM;
  }else if(ctx.eM<=0.05){
   arcS=(Math.PI/2)/Math.sqrt(ctx.muMars/Math.pow(ctx.rpM,3));}
  const arcDv=Math.max(10,accel*Math.min(86400,Math.max(60,arcS)));
  const escZero=Math.max(0,Math.sqrt(2*ctx.muMars/ctx.rpM)-ctx.vpM);
  const gateV2=2*ctx.muMars/3e8; /* correction gate radius */
  const maint=Math.min(40,0.15*Math.max(0,delayD||0));
  let best=null;
  for(let frac=0;frac<=1.0001;frac+=0.05){
   const vinfAct=vinfDep*frac;
   const escImp=Math.sqrt(2*ctx.muMars/ctx.rpM+
    vinfAct*vinfAct)-ctx.vpM;
   if(escImp>arcDv)continue; /* one arc cannot deliver it */
   /* Guidance burns at least to escape, even for a
    * zero v-infinity target: price that burn. */
   const escBurn=Math.max(escZero,escImp);
   const eHyp=1+ctx.rpM*vinfAct*vinfAct/ctx.muMars;
   const delta=Math.acos(Math.max(-1,Math.min(1,-1/eHyp)))-
    Math.PI/2;
   const asym=[0,1,2].map(k=>Math.cos(delta)*ctx.periVelDir[k]-
    Math.sin(delta)*ctx.periRadDir[k]);
   const gateV=Math.sqrt(vinfAct*vinfAct+gateV2);
   const corr=Math.sqrt(Math.max(0,vinfDep*vinfDep+
    gateV*gateV-2*gateV*dot(asym,vinfDepVec)));
   const chain=chainFrac(accel)*corr+30+maint;
   const cost=escBurn+corr+chain;
   if(!best||cost<best.cost)best={vinfTarget:vinfAct,cost,
    escBurn,corr,chain,arcDv};
  }
  if(!best){ /* arc cannot even escape: price escape-to-zero
    * and the full correction, physics decides the rest */
   const corr=vinfDep+Math.sqrt(gateV2);
   const chain=chainFrac(accel)*corr+30+maint;
   best={vinfTarget:0,cost:escZero+corr+chain,escBurn:escZero,
    corr,chain,arcDv};}
  return best;
 };
 const moonW=moon?bodies.moon[1]/(muE+bodies.moon[1]):0;
 const moonV=moon?(moon.v||_guidZero):_guidZero;
 const earthAimP=moon?[0,1,2].map(k=>
  earth.p[k]*(1-moonW)+moon.p[k]*moonW):earth.p;
 const earthAimV=moon?[0,1,2].map(k=>
  earthV[k]*(1-moonW)+moonV[k]*moonW):earthV;
 const moonRelP=moon?_subInto(moon.p,earth.p,[0,0,0]):null;
 const moonRelV=moon?_subInto(moonV,earthV,[0,0,0]):null;
 /* Lambert candidate against the Earth entry aim point.
  * Two passes: nominal 3 km/s aim offset, then the offset
  * for the solved arrival v-infinity, perpendicular to the
  * arrival asymptote (the B-plane), not the ship-Earth line. */
 const tryTof=(best,fromP,fromV,delayD,tofD,shiftD,boundCtx,dvOnly)=>{
  const tof=tofD*86400;if(tof<17280)return best;
  /* Aim at predicted Earth centre via Earth-Moon
   * barycentre plus Moon wobble: Kepler-propagating the
   * Earth centre state directly carries the Moon-induced
   * 12 m/s wobble velocity into a ~1.2 Gm aim error over
   * the cruise and corrections chased it at ~100 m/s
   * every ten days (proof). Barycentre prediction error
   * is tens of Mm, shrinking as arrival approaches. */
  const arr=keplerPropagateInto(earthAimP,earthAimV,muS,
   (delayD+tofD)*86400,_marsArr);
  if(arr.keplerFailed)return best;
  if(moon){
   const rel=keplerPropagateInto(moonRelP,moonRelV,
    muE+bodies.moon[1],(delayD+tofD)*86400,_retMoonArr);
   if(!rel.keplerFailed)for(let k=0;k<3;k++){
    arr.p[k]-=moonW*rel.p[k];arr.v[k]-=moonW*rel.v[k];}
  }
  /* deep-local-91 corridor audit: near Earth the Lambert
   * sol.v2-arr.v is NOT the arrival v-infinity. The Sun-only
   * arc must connect a state already inside Earth's gravity
   * well to the aim point, and its arrival speed inflated
   * 3.57 -> 5.25 km/s over the final day (proof), shrinking
   * the B-plane aim offset d(vinf) by ~9% and delivering
   * angular momentum 1.9-3.1% low every epoch (gamma would
   * fly -12..-16 deg untrimmed). The osculating Earth-relative
   * energy gives the true v-infinity there (Sun/Moon tide
   * perturbs it ~1 m/s at 500 Mm); far from Earth the Lambert
   * asymptote speed is the honest estimate and stays. */
  let nearVinf=0,nearBHat=null;
  {const dx=fromP[0]-earth.p[0],dy=fromP[1]-earth.p[1],
    dz=fromP[2]-earth.p[2],rr=Math.sqrt(dx*dx+dy*dy+dz*dz);
   if(rr<5e8){
    const vx=fromV[0]-earthV[0],vy=fromV[1]-earthV[1],
     vz=fromV[2]-earthV[2];
    const eps=(vx*vx+vy*vy+vz*vz)/2-muE/Math.max(1,rr);
    if(eps>0){nearVinf=Math.sqrt(2*eps);
     /* Aim offset direction must be perpendicular to the
      * true arrival asymptote, in the flown orbital plane:
      * the B-plane direction B-hat = v_inf_dir x h-hat of
      * the osculating Earth hyperbola, with incoming
      * asymptote direction (P+sqrt(e^2-1)Q)/e in perifocal
      * axes P=e-hat, Q=h-hat x P. The old offDir was
      * perpendicular to the Lambert sol.v2 chord direction,
      * rotated ~8 deg from the asymptote at the final
      * correction (ship on the asymptote line offset
      * B~21 Mm, aim point offset d~8.5 Mm, chord angled
      * inward), which put the aim point ~1.2 Mm along-track
      * from the true B-plane crossing and delivered angular
      * momentum +3.6% high once the v-infinity inflation
      * above stopped masking it (proof: 136 km graze, no
      * entry). Far from Earth the Lambert direction stays:
      * the osculating Earth hyperbola is meaningless there. */
     const hx=dy*vz-dz*vy,hy=dz*vx-dx*vz,hz=dx*vy-dy*vx;
     const hn=Math.sqrt(hx*hx+hy*hy+hz*hz);
     if(hn>0){
      const ex=(vy*hz-vz*hy)/muE-dx/rr,
       ey=(vz*hx-vx*hz)/muE-dy/rr,
       ez=(vx*hy-vy*hx)/muE-dz/rr;
      const e=Math.sqrt(ex*ex+ey*ey+ez*ez);
      if(e>1){
       const px=ex/e,py=ey/e,pz=ez/e;
       const hux=hx/hn,huy=hy/hn,huz=hz/hn;
       const qx=huy*pz-huz*py,qy=huz*px-hux*pz,
        qz=hux*py-huy*px;
       const k=Math.sqrt(e*e-1);
       const ax=(px+k*qx)/e,ay=(py+k*qy)/e,az=(pz+k*qz)/e;
       const bx=ay*huz-az*huy,by=az*hux-ax*huz,
        bz=ax*huy-ay*hux;
       const bn=Math.sqrt(bx*bx+by*by+bz*bz);
       if(bn>0.5)nearBHat=[bx/bn,by/bn,bz/bn];
      }}}}}
  let sol=null,vinfArr=nearVinf||3000;
  for(let pass=0;pass<2;pass++){
   /* Aim offset is the B-plane crossing distance for the
    * entry perigee, not the asymptote impact parameter B:
    * at B-plane crossing Earth gravity has already bent
    * and accelerated the ship inside its asymptote, and
    * targeting the asymptote intersection point (offset B
    * ~21 Mm) flew a 9,300 km perigee (proof). For arrival
    * hyperbola e=1+rp*vinf^2/mu, crossing offset
    * d=p/(1+e*sin(nu_inf)), p=rp(1+e). */
   /* Perigee aim from entry flight-path angle, not a fixed
    * altitude: 65 km perigee at 3.53 km/s v-infinity flies
    * gamma -10.1 deg at the 120 km interface and breaks up
    * at 70 g (proof). Target gamma -6.3 deg at interface
    * speed (entry sweep at 11.69 km/s: gamma -6.0..-6.5
    * splashes, peak ~6.5 g, shield ~40% left; -5.5 skips
    * out, -7.5 peaks 12 g). */
   const vinfAim=Math.max(500,vinfArr);
   const vEntry=Math.sqrt(vinfAim*vinfAim+
    2*muE/(bodies.earth[0]+120000));
   const hAim=(bodies.earth[0]+120000)*vEntry*
    Math.cos(6.3*Math.PI/180);
   const bAim=hAim/vinfAim;
   const rpAim=-muE/(vinfAim*vinfAim)+Math.sqrt(
    (muE/(vinfAim*vinfAim))**2+bAim*bAim);
   const eHyp=1+rpAim*vinfAim*vinfAim/muE;
   const aimOffset=rpAim*(1+eHyp)/
    (1+eHyp*Math.sqrt(Math.max(0,1-1/(eHyp*eHyp))));
   let offDir;
   if(nearBHat)offDir=nearBHat;
   else if(pass&&sol){
    const va=_subInto(sol.v2,arr.v,_guidTmp);
    offDir=_unitInto(_crossInto(_guidY,va,_guidTmp3),_guidTmp3);
    if(norm(offDir)<0.5)offDir=_unitInto(_crossInto(
     _unitInto(_subInto(fromP,arr.p,_guidTmp),_guidTmp2),_guidY,
     _guidTmp3),_guidTmp3);
   }else offDir=_unitInto(_crossInto(
    _unitInto(_subInto(fromP,arr.p,_guidTmp),_guidTmp2),_guidY,
    _guidTmp3),_guidTmp3);
   const aim=_marsAim;
   aim[0]=arr.p[0]+offDir[0]*aimOffset;
   aim[1]=arr.p[1]+offDir[1]*aimOffset;
   aim[2]=arr.p[2]+offDir[2]*aimOffset;
   sol=lambertTransferInto(fromP,aim,tof,muS,_marsSol);
   if(!sol)return best;
   vinfArr=nearVinf||norm(_subInto(sol.v2,arr.v,_guidTmp));
  }
  const dvVec=_subInto(sol.v1,fromV,_marsDv);
  /* Delay and cruise time are priced, not free: without a
   * delay term the search deferred departure ~700 days for
   * a marginal delta-v saving, every re-search (proof). */
  /* Bound at Mars, dvVec is the departure v-infinity
   * vector: price what the ship actually pays — periapsis
   * escape burn to the alignment-scaled v-infinity plus
   * the heliocentric correction for the direction error.
   * Pricing v-infinity magnitude alone chose a window the
   * capture orbit's periapsis direction could not serve
   * and the correction cost 2.36 km/s (proof). */
  /* deep-local-93: dvCost is the honest flown total
   * (escape arc + gate correction + chain/trim/maint),
   * not the impulsive v-infinity error. Heliocentric
   * candidates price the same correction chain on the
   * departure burn. Two preference terms are capped by
   * physics: delay/tof preference (3 / 0.5 m/s per day)
   * must not steer into a window the tank cannot fly —
   * priced excess over available delta-v is weighted 8x
   * so an affordable later window beats an unaffordable
   * sooner one (2031-01-01 chose dep0 priced 4.28 km/s
   * over dep760 priced 2.46 km/s and missed Earth by
   * 47 Gm, proof) — and arrival v-infinity over
   * ~4.6 km/s is weighted harder: entry sweep at gamma
   * -6.3, lunar shield, 15 t entry mass leaves 6% shield
   * at 5.0 km/s and skips out at 5.5 km/s (proof), so a
   * hot arrival is not a cheap arrival. Warn-and-allow:
   * if every window exceeds the tank or arrives hot, the
   * least-bad still flies; physics decides. */
  let dvCost,plan=null;
  const accel=(Number.isFinite(prop.thrustN)&&prop.thrustN>0?prop.thrustN:1600)/
   Math.max(1,(prop.dryKg||0)+(prop.fuelKg||0));
  if(boundCtx){plan=escapePlan(boundCtx,dvVec,delayD);
   dvCost=plan.cost;}
  else dvCost=norm(dvVec)*(1+chainFrac(accel))+30;
  const availDv=(Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0*Math.log(
   Math.max(1,((prop.dryKg||0)+(prop.fuelKg||0))/
    Math.max(1,prop.dryKg||1)));
  /* Physics cost excludes the delay/tof/shift time
   * preference; refinement (dvOnly) optimises this, so
   * it cannot walk to a hotter arrival for a dv saving
   * the entry penalty already priced out. */
  const physCost=dvCost+
   0.5*Math.max(0,vinfArr-3500)+2*Math.max(0,vinfArr-4600)+
   8*Math.max(0,dvCost-availDv);
  const cost=physCost+Math.abs(shiftD)*15+delayD*3+tofD*0.5;
  if(best&&(dvOnly?physCost>=best.physCost:cost>=best.cost))
   return best;
  return {dvVec:[dvVec[0],dvVec[1],dvVec[2]],cost,dvCost,physCost,
   plan,
   delayD,tofD,
   aim:[_marsAim[0],_marsAim[1],_marsAim[2]],
   arrivalAt:s.elapsed+(delayD+tofD)*86400,vinfArrMps:vinfArr};
 };
 /* Departure-window search from a heliocentric state (ship,
  * or Mars centre while bound): leaving Mars distance at
  * the wrong phase prices multi-km/s transfers with
  * >10 km/s Earth v-infinity; waiting for the window is
  * the real plan, as outbound. Planets propagated two-body
  * for pricing; the flown coast integrates real points. */
 const priceWindow=(fromP,fromV,boundCtx)=>{
  let best=null;
  for(let delayD=0;delayD<=760;delayD+=20){
   const dep=delayD===0?null:
    keplerPropagateInto(fromP,fromV,muS,delayD*86400,_marsEsc);
   if(dep&&dep.keplerFailed)continue;
   for(let tofD=140;tofD<=400;tofD+=20)
    best=tryTof(best,dep?dep.p:fromP,dep?dep.v:fromV,delayD,tofD,0,boundCtx);
  }
  /* deep-local-93 refinement: the 20-day grid straddles
   * the alignment/tof tradeoff (fine grid priced the
   * 2027 window ~90 m/s cheaper at dep405/tof345 than
   * dep400/tof340, proof). Refine +-15 d at 5-day steps
   * around the coarse winner, accepting only physics-cost
   * (dv + entry hotness + tank excess) improvements: the
   * coarse grid already applied the
   * delay/tof preference, and refinement trading dv for
   * that preference again moved 2030-07-01 to a window
   * with entry peak 12.5 g vs 6.4 g (proof). */
  if(best){
   const cD=best.delayD,cT=best.tofD;
   for(let delayD=Math.max(0,cD-15);delayD<=Math.min(760,cD+15);
       delayD+=5){
    const dep=delayD===0?null:
     keplerPropagateInto(fromP,fromV,muS,delayD*86400,_marsEsc);
    if(dep&&dep.keplerFailed)continue;
    for(let tofD=Math.max(140,cT-15);tofD<=Math.min(400,cT+15);
        tofD+=5)
     best=tryTof(best,dep?dep.p:fromP,dep?dep.v:fromV,delayD,tofD,0,boundCtx,true);
   }
  }
  if(best){
   prop._retMarsArrivalAt=best.arrivalAt;
   prop._retMarsDepartAt=s.elapsed+best.delayD*86400;
   prop._retMarsVinfArrMps=best.vinfArrMps;
   /* dvVec from Mars centre is the departure v-infinity
    * vector; from the ship it is the heliocentric burn. */
   prop._retMarsVinfDepVec=best.dvVec.slice();
   prop._retMarsVinfDepMps=norm(best.dvVec);
   /* Honest priced total and its parts, latched so the
    * flown plan is the priced plan (escape target below)
    * and any panel/warning reads the same numbers. */
   prop._retMarsPricedDvMps=best.dvCost;
   if(best.plan){
    prop._retMarsVinfTargetMps=best.plan.vinfTarget;
    prop._retMarsPricedEscDvMps=best.plan.escBurn;
    prop._retMarsPricedCorrDvMps=best.plan.corr;
    prop._retMarsPricedChainDvMps=best.plan.chain;
   }
  }
  return best;
 };
 if(mars){
  const marsV=mars.v||_guidZero,muMars=bodies.mars[1];
  const rMVec=_subInto(s.p,mars.p,_guidRM),
   vMVec=_subInto(s.v,marsV,_guidVM);
  const rMars=norm(rMVec),vMars=norm(vMVec);
  const epsMars=vMars*vMars/2-muMars/Math.max(1,rMars);
  /* Bound, or still in the periapsis escape arc. Once
   * hyperbolic and receding, heliocentric guidance owns
   * the ship: re-entering this regime during/after the
   * correction burn interleaved prograde Mars-relative
   * burns that fought the correction (proof). */
  if(rMars<8e8&&(epsMars<0||rMars<2e7)){
   if(epsMars<0&&prop._retMarsDepartAt!==undefined&&
      s.elapsed>prop._retMarsDepartAt+180*86400){
    prop._retMarsArrivalAt=undefined;prop._retMarsDepartAt=undefined;
    prop._retMarsVinfDepVec=undefined;prop._retMarsCorrAt=undefined;
    prop._retMarsPricedDvMps=undefined;
    prop._retMarsVinfTargetMps=undefined;}
   const hM=_crossInto(rMVec,vMVec,_guidHM);
   const eMVec=_eccInto(vMVec,hM,muMars,rMars,rMVec,_guidEM);
   const eM=norm(eMVec);
   const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rMars):1;
   const rpOrb=dot(hM,hM)/(muMars*(1+eM)),vpOrb=norm(hM)/rpOrb;
   /* Periapsis velocity direction is h-hat x e-hat (Q in
    * perifocal axes). deep-local-93 audit: this was
    * e x h = -Q, mirroring the escape asymptote across
    * the periapsis radial line in escapePlan — alignment
    * pricing and the live v-infinity target both rotated
    * the wrong way as escape v-infinity grew, hiding
    * aligned windows and underpricing the correction
    * chain 22-55% on some epochs (proof). */
   const periVelDir=eM>0.05?
    _unitInto(_crossInto(hM,eMVec,_guidTmp),_retMarsPeriVel):
    _unitInto(vMVec,_retMarsPeriVel);
   const periRadDir=eM>0.05?_unitInto(eMVec,_retMarsPeriRad):
    _unitInto(rMVec,_retMarsPeriRad);
   const boundCtx={periVelDir,periRadDir,rpM:rpOrb,vpM:vpOrb,
    muMars,eM,accel:(Number.isFinite(prop.thrustN)&&prop.thrustN>0?prop.thrustN:1600)/
     Math.max(1,(prop.dryKg||0)+(prop.fuelKg||0))};
   if(prop._retMarsDepartAt===undefined){
    if(prop._retMarsCorrAt!==undefined&&
       s.elapsed-prop._retMarsCorrAt<10*86400)return _cmdZero();
    prop._retMarsCorrAt=s.elapsed;
    if(!priceWindow(mars.p,marsV,boundCtx))return _cmdZero();
   }
   /* Escape target: priced departure v-infinity, scaled by
    * periapsis-velocity alignment. A capture orbit whose
    * periapsis velocity points away from the departure
    * asymptote escapes with little v-infinity and pays the
    * heliocentric correction instead of escaping the wrong
    * way at full v-infinity; physics decides the rest. */
   /* deep-local-93: fly the priced target latched at
    * window pricing (finite-arc achievable), not a live
    * re-plan against the oscillating periapsis altitude;
    * live escapePlan only for a plan latched before the
    * priced fields existed. */
   const vinfTarget=Number.isFinite(prop._retMarsVinfTargetMps)?
    prop._retMarsVinfTargetMps:
    prop._retMarsVinfDepVec?
     escapePlan(boundCtx,prop._retMarsVinfDepVec,0).vinfTarget:0;
   const targetEps=vinfTarget*vinfTarget/2;
   if(epsMars<targetEps||epsMars<0){
    /* Wait in Mars orbit for the window: escaping on return
     * press and waiting heliocentric threw away the Oberth
     * burn and the orbit's free phasing (proof). Lead covers
     * one orbit period (periapsis sampling) or the finite
     * burn duration, whichever is longer, capped 45 days. */
    const aM=epsMars<0?-muMars/(2*epsMars):0;
    const periodS=aM>0?2*Math.PI*Math.sqrt(aM**3/muMars):0;
    const rpM=dot(hM,hM)/(muMars*(1+eM)),vpM=norm(hM)/rpM;
    const dvNeed=Math.max(0,Math.sqrt(2*muMars/rpM+
     vinfTarget*vinfTarget)-vpM);
    const accel=(Number.isFinite(prop.thrustN)&&prop.thrustN>0?prop.thrustN:1600)/
     Math.max(1,prop.dryKg+prop.fuelKg);
    const leadS=Math.min(45*86400,Math.max(2*86400,periodS,
     dvNeed/Math.max(1e-6,accel)));
    if(s.elapsed<prop._retMarsDepartAt-leadS){
     /* Periapsis maintenance while waiting: solar tide on
      * the elliptical capture orbit (apoapsis ~200 Mm)
      * decayed periapsis 400 -> 232 -> 92 km in two orbits
      * and impacted Mars on the escape pass (proof).
      * Prograde at apoapsis, where a few m/s restores
      * periapsis, until osculating periapsis is back above
      * 350 km altitude; self-limiting, physics decides. */
     const apoM=aM>0?aM*(1+eM):0;
     if(apoM>0&&rMars<0.5*apoM){
      prop._retMarsMaintBurned=undefined;
      prop._retMarsMaintActive=false;}
     if(prop.fuelKg>0&&apoM>0&&rpM-bodies.mars[0]<350000&&
        rMars>0.92*apoM&&cosNuM<-Math.cos(0.5)){
      if(prop._retMarsMaintBurned===undefined)
       startBurn(prop,'_retMarsMaint');
      /* Cap per apoapsis pass: uncapped, one 60 s step at
       * service-module thrust burned 35 m/s and raised
       * periapsis to 2,178 km altitude (proof). Exact cap
       * via burnRemain. */
      if(trackBurn(prop,'_retMarsMaint')<12){
       prop._retMarsMaintActive=true;
       return _cmdUnitScaled(vMVec,1e6);}
     }
     prop._retMarsMaintActive=false;
     return _cmdZero();}
    if(!(prop.fuelKg>0))return _cmdZero();
    /* Near-circular orbit: periapsis is wherever the burn
     * starts, so start it when the velocity direction aligns
     * with the departure asymptote (recurs every orbit)
     * instead of escaping in an arbitrary direction. */
    if(eM<0.05&&prop._retMarsVinfDepVec&&
       s.elapsed<prop._retMarsDepartAt&&
       dot(vMVec,prop._retMarsVinfDepVec)/
        Math.max(1e-20,vMars*norm(prop._retMarsVinfDepVec))<
        Math.cos(0.7))
     return _cmdZero();
    /* Escape burn at periapsis only (circular capture orbit:
     * every point is periapsis, burn prograde continuously).
     * Low thrust escapes with whatever v-infinity one
     * periapsis arc affords; the heliocentric correction
     * pays the remainder. */
    if(eM<0.05||cosNuM>Math.cos(0.7))
     return _cmdUnitScaled(vMVec,1e6);
    if(epsMars<0)return _cmdZero();
    /* Hyperbolic and past the burn arc: heliocentric. */
   }
  }
 }
 if(prop._retMarsCorrBurning){
  if(trackBurn(prop,'_retMarsCorr')>=
     norm(prop._retMarsCorrDvVec||_guidZero)-0.001||
     !(prop.fuelKg>0)){
   prop._retMarsCorrBurning=false;return _cmdZero();}
  return _cmdUnitScaled(prop._retMarsCorrDvVec,1e6);
 }
 if(!(prop.fuelKg>0))return _cmdZero();
 /* Coast clear of Mars gravity before heliocentric
  * correction: Lambert pricing treats current heliocentric
  * velocity as free-space velocity, but inside the Mars
  * well the ship still trades ~2 km/s of Mars-relative
  * speed for asymptote direction climbing out, and a
  * correction burned there missed Earth by 87 Gm (proof). */
 if(mars){
  const rMarsNow=_dist(s.p,mars.p);
  if(rMarsNow<3e8)return _cmdZero();
 }
 if(prop._retMarsArrivalAt===undefined){
  if(prop._retMarsCorrAt!==undefined&&
     s.elapsed-prop._retMarsCorrAt<10*86400)return _cmdZero();
  prop._retMarsCorrAt=s.elapsed;
  if(!priceWindow(s.p,s.v))return _cmdZero();
  prop._retMarsCorrAt=undefined; /* departure burn may be due now */
 }
 /* Committed window: coast to departure, never re-search
  * it into a later window. */
 if(s.elapsed<prop._retMarsDepartAt-5*86400)return _cmdZero();
 const arrivalAt=prop._retMarsArrivalAt;
 const tofS=arrivalAt-s.elapsed;
 if(tofS<21600)return _cmdZero(); /* final hours: Earth regime next */
 const cadenceS=tofS<86400?3600:tofS<3*86400?21600:
  tofS<30*86400?2*86400:10*86400;
 if(prop._retMarsCorrAt!==undefined&&
    s.elapsed-prop._retMarsCorrAt<cadenceS)return _cmdZero();
 prop._retMarsCorrAt=s.elapsed;
 const availDv=(Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0*
  Math.log((prop.dryKg+prop.fuelKg)/prop.dryKg);
 let best=null;
 const shiftMax=tofS<2*86400?0:10;
 for(let shiftD=-shiftMax;shiftD<=shiftMax;shiftD+=5)
  best=tryTof(best,s.p,s.v,0,tofS/86400+shiftD,shiftD);
 if(!best)return _cmdZero();
 /* Closed-loop refinement inside 150 days: Lambert is
  * Sun-only, but the flown ship feels Earth/Moon/Mars
  * gravity, and raw Lambert corrections in final approach
  * fought Earth gravity at tens of m/s every cadence and
  * still missed entry perigee by 467 km (proof). Propagate
  * the ship under Sun+Earth+Moon+Mars gravity (planets
  * two-body from current states, Earth via barycentre +
  * wobble) and iterate the correction to zero predicted
  * miss at the aim point, as outbound Mars cruise does. */
 if(tofS<=150*86400&&best.aim){
  const tofR=best.arrivalAt-s.elapsed,nodeH=21600;
  const nodes=Math.max(1,Math.ceil(tofR/nodeH));
  /* deep-local-91 corridor audit: the planet grid was
   * linearly interpolated between 6 h nodes. Earth's
   * heliocentric acceleration makes that chord sag
   * a*h^2/8 ~ 346 km at node midpoints (Moon ~157 km), so
   * the predictor's gravity sources sat hundreds of km
   * from their Kepler positions and the iteration chased
   * model error: predicted aim miss never fell below
   * 43-189 km in final approach (proof). Cubic Hermite
   * interpolation on the same nodes (position + velocity,
   * as the ephemeris tables do) cuts that to metres. */
  const eGrid={p:[],v:[]},mGrid={p:[],v:[]},
   marsGrid={p:[],v:[]};
  const baryScr={p:[0,0,0],v:[0,0,0]},
   relScr={p:[0,0,0],v:[0,0,0]},marsScr={p:[0,0,0],v:[0,0,0]};
  for(let i=0;i<=nodes;i++){
   keplerPropagateInto(earthAimP,earthAimV,muS,i*nodeH,baryScr);
   if(moon)keplerPropagateInto(moonRelP,moonRelV,
    muE+bodies.moon[1],i*nodeH,relScr);
   const ep=[0,1,2].map(k=>baryScr.p[k]-moonW*relScr.p[k]);
   const ev=[0,1,2].map(k=>baryScr.v[k]-moonW*relScr.v[k]);
   eGrid.p.push(ep);eGrid.v.push(ev);
   mGrid.p.push([0,1,2].map(k=>ep[k]+relScr.p[k]));
   mGrid.v.push([0,1,2].map(k=>ev[k]+relScr.v[k]));
   if(mars){keplerPropagateInto(mars.p,mars.v||_guidZero,muS,
     i*nodeH,marsScr);marsGrid.p.push(marsScr.p.slice());
    marsGrid.v.push(marsScr.v.slice());}
  }
  const gridAt=(grid,tt,out)=>{
   const x=Math.max(0,Math.min(nodes-1e-9,tt/nodeH)),
    i=Math.floor(x),f=x-i,a=grid.p[i],b=grid.p[i+1],
    av=grid.v[i],bv=grid.v[i+1];
   const h00=2*f*f*f-3*f*f+1,h10=f*f*f-2*f*f+f,
    h01=-2*f*f*f+3*f*f,h11=f*f*f-f*f;
   for(let k=0;k<3;k++)out[k]=h00*a[k]+h10*nodeH*av[k]+
    h01*b[k]+h11*nodeH*bv[k];
   return out;};
  const _ep=[0,0,0],_mp=[0,0,0],_xp=[0,0,0];
  const predict=(dv)=>{
   let px=s.p[0],py=s.p[1],pz=s.p[2];
   let vx=s.v[0]+dv[0],vy=s.v[1]+dv[1],vz=s.v[2]+dv[2];
   const grav=(tt,out)=>{
    const ep=gridAt(eGrid,tt,_ep),mp=gridAt(mGrid,tt,_mp);
    const r2=px*px+py*py+pz*pz,ks=-muS/(r2*Math.sqrt(r2));
    const dex=ep[0]-px,dey=ep[1]-py,dez=ep[2]-pz;
    const de2=dex*dex+dey*dey+dez*dez,
     ke=muE/(de2*Math.sqrt(de2));
    const dmx=mp[0]-px,dmy=mp[1]-py,dmz=mp[2]-pz;
    const dm2=dmx*dmx+dmy*dmy+dmz*dmz,
     km=bodies.moon[1]/(dm2*Math.sqrt(dm2));
    out[0]=px*ks+dex*ke+dmx*km;out[1]=py*ks+dey*ke+dmy*km;
    out[2]=pz*ks+dez*ke+dmz*km;
    if(marsGrid.p.length){
     const xp=gridAt(marsGrid,tt,_xp);
     const dxx=xp[0]-px,dyy=xp[1]-py,dzz=xp[2]-pz;
     const dx2=dxx*dxx+dyy*dyy+dzz*dzz,
      kx=bodies.mars[1]/(dx2*Math.sqrt(dx2));
     out[0]+=dxx*kx;out[1]+=dyy*kx;out[2]+=dzz*kx;
    }
    return out;};
   const a1=[0,0,0],a2=[0,0,0];let tt=0;
   while(tt<tofR){
    const ep=gridAt(eGrid,tt,_ep);
    const rEarth=Math.max(bodies.earth[0],Math.hypot(
     px-ep[0],py-ep[1],pz-ep[2]));
    const h=Math.min(nodeH,tofR-tt,
     phaseErrorStepCapS(muE,rEarth));
    grav(tt,a1);
    px+=vx*h+a1[0]*.5*h*h;py+=vy*h+a1[1]*.5*h*h;
    pz+=vz*h+a1[2]*.5*h*h;tt+=h;
    grav(tt,a2);
    vx+=(a1[0]+a2[0])*.5*h;vy+=(a1[1]+a2[1])*.5*h;
    vz+=(a1[2]+a2[2])*.5*h;
   }
   return [px,py,pz];};
  /* deep-local-91: fixed 0.5/tof damping stalled at
   * 43-189 km predicted miss in final approach — gravity
   * focusing makes the along-track miss sensitivity exceed
   * tof (the ship accelerates into the well, so a dv now
   * moves the fixed-epoch position by more than dv*tof),
   * and the fixed step oscillated around the solution
   * instead of converging. Backtrack: halve the gain
   * whenever a step worsens the miss and retry from the
   * best dv seen. Convergence target 1 km at the aim
   * point: cross-track, 1 km of the ~8.5 Mm B-plane offset
   * is 0.012% of angular momentum, ~0.06 deg of entry
   * gamma; the old 20 km break alone allowed ~1.2 deg. */
  let dvVec=best.dvVec.slice(),bestDv=dvVec.slice(),
   bestMiss=Infinity;
  for(let iter=0;iter<16;iter++){
   const pred=predict(dvVec);
   const miss=[pred[0]-best.aim[0],pred[1]-best.aim[1],
    pred[2]-best.aim[2]];
   const missNorm=norm(miss);
   if(missNorm<bestMiss){bestMiss=missNorm;bestDv=dvVec.slice();}
   if(missNorm<20000)break;
   const mk=0.5/tofR;
   dvVec=[dvVec[0]-miss[0]*mk,dvVec[1]-miss[1]*mk,
    dvVec[2]-miss[2]*mk];
  }
  best.dvVec=bestDv;
  prop._retMarsAimMissM=bestMiss;
  prop._retMarsAimDebug={aim:best.aim.slice(),arrivalAt:best.arrivalAt,vinfArrMps:best.vinfArrMps};
 }
 prop._retMarsVinfArrMps=best.vinfArrMps;
 /* Hold a small reserve for later corrections; warn-and-
  * allow beyond it, physics decides. */
 const reserve=tofS>30*86400?100:20;
 const dvMag=Math.min(norm(best.dvVec),Math.max(0,availDv-reserve));
 prop._retMarsCorrDv=dvMag;
 /* Arrival epoch moves only when a burn flies or the ship
  * is already on the priced trajectory; an unaffordable
  * correction otherwise pushed arrival +10 days at every
  * search while the ship coasted past (proof).
  * deep-local-91: the 2 m/s burn threshold is corridor-
  * hostile in final approach — 2 m/s cross-track one day
  * out is ~170 km at the aim point, ~2% of angular
  * momentum, degrees of entry gamma left uncorrected.
  * Inside 3 days fly corrections down to 0.2 m/s (exact-dv
  * burn cap handles sub-step burns). */
 const dvThresh=tofS<3*86400?0.2:2;
 if(dvMag>dvThresh||norm(best.dvVec)<=dvThresh)
  prop._retMarsArrivalAt=best.arrivalAt;
 if(dvMag>dvThresh){
  prop._retMarsCorrDvVec=prop._retMarsCorrDvVec||[0,0,0];
  _unitInto(best.dvVec,prop._retMarsCorrDvVec);
  prop._retMarsCorrDvVec[0]*=dvMag;
  prop._retMarsCorrDvVec[1]*=dvMag;
  prop._retMarsCorrDvVec[2]*=dvMag;
  startBurn(prop,'_retMarsCorr');prop._retMarsCorrLast=undefined;
  prop._retMarsCorrBurning=true;
  return _cmdUnitScaled(best.dvVec,1e6);
 }
 return _cmdZero();
}

/* moon204 upper-stage TLI (browser flight path): S2 retained
 * through parking orbit (prop.upperStage attached, fuel is the
 * measured SECO residual handed over from the Falcon model).
 * Wait in parking for a burn geometry one MVac burn can use:
 * plane angle <=35 deg (same bound as Dragon-alone departure
 * plane-wait; phasing apoapsis plane change then costs what
 * it costs, honestly) and a Moon-plane node crossing on the
 * perigee side, so the phasing ellipse apsidal line lies in
 * the Moon plane. Then one finite prograde MVac burn to S2
 * exhaustion (physics debits S2 fuel at MVac thrust/Isp and
 * stack mass; Dragon fuel untouched), momentum separation,
 * and guidancePhase=null re-derives phasing/final/transfer/
 * arrival/capture from the actual state — the exact chain
 * tli204.mjs proved headless (burn at parking apoapsis,
 * plane aligned: capture 1,191x25,520 km, Dragon 540 m/s).
 * No capture is asserted here; if geometry/fuel fall short,
 * phasing/capture guidance and physics decide. Return or a
 * non-Moon destination separates S2 first (discarded, its
 * residual is lost, never converted to Dragon fuel). */
function separateUpperStage(s,reason){
 const prop=s.propulsion,us=prop?.upperStage;
 if(!us||!us.attached)return false;
 const earthV=prop._tliEarthV||[0,0,0];
 const rel=[s.v[0]-earthV[0],s.v[1]-earthV[1],s.v[2]-earthV[2]];
 const rv=norm(rel),mD=(prop.dryKg||0)+(prop.fuelKg||0);
 const mS=(us.dryKg||3900)+Math.max(0,us.fuelKg||0);
 if(rv>0&&mD>0){ /* 0.5 m/s relative, momentum split (falcon convention) */
  const fwd=0.5*mS/(mD+mS);
  s.v=[s.v[0]+rel[0]/rv*fwd,s.v[1]+rel[1]/rv*fwd,s.v[2]+rel[2]/rv*fwd];
  us.sepDvMps=fwd;
 }
 us.attached=false;us.separatedAtS=s.elapsed;us.separationReason=reason;
 prop._tliBurning=false;
 if(s.attachedStage2MassKg!==undefined)s.attachedStage2MassKg=0;
 prop.massKg=(prop.dryKg||0)+(prop.fuelKg||0);
 return true;
}
function upperStageTliCmd(s,earth,moon){
 const prop=s.propulsion,us=prop.upperStage,mu=bodies.earth[1];
 const rVec=sub(s.p,earth.p),vVec=sub(s.v,earth.v||[0,0,0]);
 const r=norm(rVec),v=norm(vVec);
 if(!(r>0)||!(v>0)||!Number.isFinite(r+v))return _cmdZero();
 prop._tliEarthV=earth.v?[earth.v[0],earth.v[1],earth.v[2]]:[0,0,0];
 const h=cross(rVec,vVec),eVec=sub(mul(cross(vVec,h),1/mu),mul(rVec,1/r));
 const e=norm(eVec),eps=v*v/2-mu/r;
 const rPeri=eps<0?(-mu/(2*eps))*(1-e):r;
 const rApo=eps<0?(-mu/(2*eps))*(1+e):Infinity;
 const moonVec=sub(moon.p,earth.p);
 const moonVel=sub(moon.v||[0,0,0],earth.v||[0,0,0]);
 let planeDeg=0,nodeArc=true;
 if(norm(moonVel)>1&&norm(h)>0){
  const mn=unit(cross(moonVec,moonVel)),sn=unit(h);
  const d=Math.max(-1,Math.min(1,dot(sn,mn)));
  planeDeg=Math.acos(d)*180/Math.PI;
  nodeArc=planeDeg<=3||Math.abs(dot(unit(rVec),mn))<0.15;
 }
 prop._planeAngleDeg=planeDeg;
 us.planeDeg=planeDeg;us.parkingPeriAltKm=(rPeri-bodies.earth[0])/1000;
 us.parkingApoAltKm=Number.isFinite(rApo)?(rApo-bodies.earth[0])/1000:null;
 if(prop.guidancePhase==='upper-stage-tli'){
  if(!(us.fuelKg>0.5)){ /* MVac cutoff: separate, guidance re-derives */
   separateUpperStage(s,'tli-cutoff');
   prop._apsisDir=null;
   prop._phaseChecked=false;prop._alignChecked=false;
   /* root291 direct departure: phase-gated ignition (below)
    * already timed the Moon intercept, so Dragon continues
    * prograde in 'final' on this same outbound leg instead of
    * re-deriving 'phasing' and sampling Moon phase for weeks.
    * Non-direct (inclined-plane) cutoff keeps the proven
    * phasing/alignment chain bit-identical. */
   if(prop._directTli){prop.guidancePhase='final';
    prop._directFinal=true;prop._directFinalStartS=s.elapsed;
    startBurn(prop,'_directFinal');}
   else prop.guidancePhase=null;
   return _cmdZero();
  }
  prop._tliBurning=true;
  return _cmdUnitScaled(vVec,1e6); /* prograde, physics caps at MVac */
 }
 prop.guidancePhase='upper-stage-tli-wait';prop._tliBurning=false;
 /* moon229 daylight/duration diagnostic: a daylight launch
  * at plane 53.5deg waited ~10 d in parking for plane<=35,
  * then phasing stalled (moon220) — that wait/stall was
  * silent in guidance. Price it: plane-wait est at the
  * solver's 1.8 deg/day, phasing align dv at apoapsis
  * speed ~530 m/s. No burn/gate change; warn-and-allow. */
 if(planeDeg>5){
  const _waitD=planeDeg>35?(planeDeg-35)/1.8:0;
  const _alignDv=2*530*Math.sin(Math.min(planeDeg,35)*Math.PI/360);
  prop._tliWaitWarning='Moon plane '+planeDeg.toFixed(1)+'° > 5° feasible — '+
   (_waitD>0?'TLI waits ~'+_waitD.toFixed(0)+' d in parking for plane ≤35° (est), then ':'')+
   'phasing alignment ~'+Math.round(_alignDv)+' m/s may stall at the apoapsis '+
   'off-plane floor; no proven capture from this plane (daylight does not '+
   'make it feasible; physics decides)';
  us.waitWarning=prop._tliWaitWarning;us.tliWaitDaysEst=_waitD;
 }else{prop._tliWaitWarning=null;us.waitWarning=null;us.tliWaitDaysEst=0;}
 const perigeeSide=e<0.1||dot(rVec,eVec)>0;
 const vr=dot(rVec,vVec)/r;
 /* root291 root cause of the weeks-long Earth loop: S2
  * ignition gated only on plane/node/perigee-side, never on
  * Moon PHASE. It fired at the first node geometry whatever
  * the Moon's angular position, dumped the ship into a
  * ~123,000 km phasing ellipse (S2 dv 2,943 of the ~3,170
  * direct need), and the Dragon-alone phasing/final chain
  * then sampled Moon phase for ~27 d + 10 d of split perigee
  * burns (root290 probe: capture d42). The 2D map drew the
  * direct transfer; the flight never flew it. Direct
  * architecture when the plane is already inside the final
  * gate (<=2.9 deg, owner 1.1 / fixture 1.0): wait in parking
  * (<1 orbit, ship laps the Moon lead every ~90 min) until
  * the Moon lead angle equals pi - nMoon*tTransfer (Moon
  * arrives at the apoapsis direction as the ship does), then
  * S2 + continuous Dragon final burn on one outbound leg.
  * Inclined planes keep the proven node ignition + phasing
  * alignment (plane change is only cheap at phasing
  * apoapsis); a direct leg that falls short of transfer
  * energy by apoapsis falls back to that same phasing chain. */
 const _moonDist291=norm(moonVec);
 let _direct291=false,_lead291=null,_leadTarget291=null;
 if(planeDeg<=2.9&&_moonDist291>0&&norm(h)>0){
  const _sn291=unit(h),_rh291=unit(rVec),_mh291=unit(moonVec);
  let _lead=Math.atan2(dot(cross(_rh291,_mh291),_sn291),
   dot(_rh291,_mh291));if(_lead<0)_lead+=2*Math.PI;
  const _a291=(Math.max(rPeri,bodies.earth[0]+100000)+
   0.98*_moonDist291)/2;
  const _tTr291=Math.PI*Math.sqrt(_a291*_a291*_a291/mu);
  const _nMoon291=Math.sqrt((mu+bodies.moon[1])/
   (_moonDist291*_moonDist291*_moonDist291));
  _leadTarget291=Math.PI-_nMoon291*_tTr291+
   (Number.isFinite(prop._directLeadBiasDeg)?
    prop._directLeadBiasDeg*Math.PI/180:0);
  _lead291=_lead;
  const _prev291=prop._directPrevLeadRad;
  _direct291=Math.abs(_lead-_leadTarget291)<0.02||
   (Number.isFinite(_prev291)&&_prev291>_leadTarget291&&
    _lead<=_leadTarget291&&_prev291-_lead<0.1);
  prop._directPrevLeadRad=_lead;
  prop._directLeadDeg=_lead*180/Math.PI;
  prop._directLeadTargetDeg=_leadTarget291*180/Math.PI;
  us.directLeadDeg=prop._directLeadDeg;
  us.directLeadTargetDeg=prop._directLeadTargetDeg;
 }
 const _directWait291=planeDeg<=2.9&&!_direct291;
 if(planeDeg<=35&&nodeArc&&perigeeSide&&Math.abs(vr)<600&&
    rPeri>bodies.earth[0]+100000&&us.fuelKg>0.5&&!_directWait291){
  prop.guidancePhase='upper-stage-tli';us.ignitionAtS=s.elapsed;
  prop._directTli=_direct291;us.directTli=_direct291;
  if(_direct291){us.ignitionLeadDeg=_lead291*180/Math.PI;
   us.ignitionLeadTargetDeg=_leadTarget291*180/Math.PI;}
  /* moon229: keep _tliWaitWarning latched through phasing —
   * ignition at plane<=35 does not make capture proven. */
  us.ignitionPlaneDeg=planeDeg;prop._tliBurning=true;
  return _cmdUnitScaled(vVec,1e6);
 }
 /* Parking wait: station-keep mean perigee on Dragon fuel
  * (small, honest) exactly as departure plane-wait does. */
 if(rPeri<bodies.earth[0]+260000&&prop.fuelKg>250)
  return parkingMaintenanceCmd(s,earth);
 return _cmdZero();
}
/* root278 ocean-targeted splash: guidance owns no DEM and no
 * Earth orientation (points carry p/v/pole/omega only; the DEM
 * and canonical orientation live app-side), so the surface
 * classifier is injected. Contract: fn(ctx) with ctx=
 * {direction:[x,y,z] inertial unit vector from Earth centre to
 * the predicted splash point, elapsedS, splashElapsedS (state
 * elapsed at predicted splash; the app orients Earth at
 * epoch+splashElapsedS), arcS, sunDot, aheadDeg, marginDeg}
 * returns {kind:'water'|'land'|'unknown',water,lat,lon} (the
 * UniverseRealism.surfaceClass shape plus lat/lon) or null.
 * Must be cheap and pure: it is called up to 3x per guidance
 * step while waiting. No classifier / unknown / throw fails
 * open to the root275 daylight-only wait, named in the wait
 * state; it never blocks Return. */
let _splashSurfaceClassifier278=null;
function setSplashSurfaceClassifier278(fn){
 _splashSurfaceClassifier278=typeof fn==='function'?fn:null;
 return !!_splashSurfaceClassifier278;}
function getSplashSurfaceClassifier278(){
 return _splashSurfaceClassifier278;}
/* Flown sep->splash arc calibration (headless, immediate sep,
 * circular equatorial, fuel 2,562 kg): ahead angle and arc
 * duration grow strongly with parking altitude — root275's
 * fixed 160 deg was the 197 km point only (400 km flies
 * 199.8 deg, 800 km 238.3 deg), which would feed an ocean
 * classifier a point tens of degrees from the real splash.
 * [semi-major axis km, ahead deg, arc s], linear between,
 * clamped outside. Inclination adds ahead/arc empirically
 * (28.5 deg: +2..+7 deg; 51.6 deg: +5..+22 deg over start
 * phase, co-rotating atmosphere/J2): +0.22 deg and +4 s per
 * degree of inclination, capped. Residual prediction error
 * is degrees, not metres — the wait therefore also requires
 * water 7 deg along-track either side of the predicted
 * centre (coast margin), and the cap still fails open. */
const _SPLASH_ARC278=[[6501,131.9,2354],[6568,161.8,2808],
 [6671,185.0,3188],[6771,199.8,3448],[6921,216.5,3768],
 [7071,230.2,4052],[7271,246.0,4406],[7471,260.2,4748]];
function predictSplashArc278(aM,incDeg){
 const aKm=Number.isFinite(aM)&&aM>0?aM/1000:6568;
 const T=_SPLASH_ARC278;let aheadDeg,arcS;
 if(aKm<=T[0][0]){aheadDeg=T[0][1];arcS=T[0][2];}
 else if(aKm>=T[T.length-1][0]){
  aheadDeg=T[T.length-1][1];arcS=T[T.length-1][2];}
 else for(let i=1;i<T.length;i++)if(aKm<=T[i][0]){
  const f=(aKm-T[i-1][0])/(T[i][0]-T[i-1][0]);
  aheadDeg=T[i-1][1]+f*(T[i][1]-T[i-1][1]);
  arcS=T[i-1][2]+f*(T[i][2]-T[i-1][2]);break;}
 const inc=Number.isFinite(incDeg)?
  Math.max(0,Math.min(90,incDeg)):0;
 return{aheadDeg:aheadDeg+Math.min(14,0.22*inc),
  arcS:arcS+Math.min(240,4*inc)};}
function _classifySplash278(ctx){
 if(!_splashSurfaceClassifier278)return null;
 let out=null;
 try{out=_splashSurfaceClassifier278(ctx);}catch(e){return null;}
 if(!out||typeof out!=='object')return null;
 const kind=out.kind==='water'||out.kind==='land'||
  out.kind==='unknown'?out.kind:
  out.water===true?'water':out.water===false?'land':'unknown';
 return{kind,water:kind==='water',
  lat:Number.isFinite(out.lat)?out.lat:null,
  lon:Number.isFinite(out.lon)?out.lon:null};}

/* root291 exact flight detail (root290 field list): guidance
 * owns every priced/latched value; provider forwards
 * prop._flight291 verbatim and recorder null-trims it.
 * availDvMps is rocket-equation ALWAYS (was _retDiag-only, so
 * phasing/transfer logs had no avail). Earth/Moon peri/apo are
 * body-labelled and computed live here — _departureProgress
 * froze plane/apo at capture through TEI/entry/splash, and
 * mission periKm silently switched body at return. Priced
 * diagnostics carry as-of stamps; stale ones are moved to
 * *Stale* fields, never shown as live. Burn start/end are
 * latched per phase segment (snapshot cadence skips burns). */
function _elem291(rVec,vVec,mu,radM){
 const r=norm(rVec),v=norm(vVec);if(!(r>0)||!(v>0))return null;
 const h=cross(rVec,vVec),eVec=sub(mul(cross(vVec,h),1/mu),
  mul(rVec,1/r)),e=norm(eVec),eps=v*v/2-mu/r;
 const a=eps<0?-mu/(2*eps):Infinity;
 const peri=eps<0?a*(1-e):norm(h)*norm(h)/(mu*(1+e));
 const apo=eps<0?a*(1+e):Infinity;
 return {altKm:(r-radM)/1000,periAltKm:(peri-radM)/1000,
  apoAltKm:Number.isFinite(apo)?(apo-radM)/1000:null,
  periodH:Number.isFinite(a)?2*Math.PI*Math.sqrt(a*a*a/mu)/3600:null,
  speedKmh:v*3.6,
  periSpeedKmh:peri>0&&Number.isFinite(a)?
   Math.sqrt(Math.max(0,mu*(2/peri-1/a)))*3.6:null,
  apoSpeedKmh:Number.isFinite(apo)&&apo>0?
   Math.sqrt(Math.max(0,mu*(2/apo-1/a)))*3.6:null};}
function _r291(x,d){return Number.isFinite(x)?
 Math.round(x*Math.pow(10,d||0))/Math.pow(10,d||0):null;}
function updateFlightDetail291(s,earth,moon,cmd){
 const prop=s&&s.propulsion;if(!prop||!earth||!moon)return null;
 const phase=prop.guidancePhase||null,el=s.elapsed;
 const burning=!!(cmd&&norm(cmd)>0);
 /* burn segment latch */
 const us=prop.upperStage||null;
 const usedDv=prop.usedDeltaVMps||0,usDv=us?us.usedDvMps||0:0;
 const moonDistKm=_dist(s.p,moon.p)/1000;
 let act=prop._burnActive291||null;
 if(act&&( !burning||act.phase!==phase)){
  prop._lastBurn291={startS:_r291(act.startS),endS:_r291(el),
   phase:act.phase,dvMps:_r291((usedDv-act.startUsedDv)+
    (usDv-act.startUsDv),1),
   fuelStartKg:_r291(act.fuelStartKg),
   fuelEndKg:_r291(prop.fuelKg),
   usFuelStartKg:act.usFuelStartKg,usFuelEndKg:us?_r291(us.fuelKg):null,
   moonDistKm:act.moonDistKm};
  prop._burnCount291=(prop._burnCount291||0)+1;
  prop._lastBurnEndS291=el;act=null;prop._burnActive291=null;}
 if(burning&&!act){act={startS:el,phase,startUsedDv:usedDv,
   startUsDv:usDv,fuelStartKg:prop.fuelKg,
   usFuelStartKg:us?_r291(us.fuelKg):null,
   moonDistKm:_r291(moonDistKm)};
  prop._burnActive291=act;}
 if(phase==='return-tei-armed'&&
    prop._prevPhase291!=='return-tei-armed')
  prop._teiArmedAt291=el;
 prop._prevPhase291=phase;
 const eEl=_elem291(sub(s.p,earth.p),
  sub(s.v,earth.v||[0,0,0]),bodies.earth[1],bodies.earth[0]);
 const mEl=_elem291(sub(s.p,moon.p),
  sub(s.v,moon.v||[0,0,0]),bodies.moon[1],bodies.moon[0]);
 const live=prop._lunarOrbitLive||null;
 const price=prop._captureTeiPrice||null;
 const rd=prop._retDiag||null;
 const predMiss=Number.isFinite(prop._phaseAdjustMissKm)?
  prop._phaseAdjustMissKm:(Number.isFinite(prop._finalMissKm)?
  prop._finalMissKm:(Number.isFinite(prop._phaseMissKm)?
  prop._phaseMissKm:null));
 const predAsOf=Number.isFinite(prop._phaseAdjustAsOfS)?
  prop._phaseAdjustAsOfS:(Number.isFinite(prop._finalMissAsOfS)?
  prop._finalMissAsOfS:(Number.isFinite(prop._phaseMissAsOfS)?
  prop._phaseMissAsOfS:null));
 const predStale=predMiss!==null&&
  !(phase==='phasing'||phase==='final'||phase==='departure');
 const d={phase,elapsedS:_r291(el),fuelKg:_r291(prop.fuelKg),
  usedDvMps:_r291(usedDv,1),
  availDvMps:_r291(availDvMps(prop,prop.fuelKg),1),
  planeDeg:_r291(prop._planeAngleDeg,2),planeAsOfPhase:phase,
  moonDistKm:_r291(moonDistKm),earthAltKm:eEl?_r291(eEl.altKm):null,
  burning,burnPhase:burning?phase:null,
  lastBurnAgoS:burning?0:(Number.isFinite(prop._lastBurnEndS291)?
   _r291(el-prop._lastBurnEndS291):null),
  burnCount:prop._burnCount291||0,
  activeBurn:act?{startS:_r291(act.startS),phase:act.phase,
   moonDistKm:act.moonDistKm}:null,
  lastBurn:prop._lastBurn291||null,
  usAttached:us?!!us.attached:null,
  usFuelKg:us?_r291(us.fuelKg):null,
  usUsedDvMps:us?_r291(us.usedDvMps,1):null,
  tliIgnitionPlaneDeg:us?_r291(us.ignitionPlaneDeg,2):null,
  tliIgnitionLeadDeg:us?_r291(us.ignitionLeadDeg,1):null,
  directTli:prop._directTli!=null?!!prop._directTli:null,
  directLeadDeg:_r291(prop._directLeadDeg,1),
  directLeadTargetDeg:_r291(prop._directLeadTargetDeg,1),
  directFinal:prop._directFinal?true:null,
  directFinalBurnedMps:_r291(prop._directFinalBurned,1),
  directFinalFailedS:_r291(prop._directFinalFailedS),
  tliWaitWarning:prop._tliWaitWarning||null,
  parkingPeriAltKm:us?_r291(us.parkingPeriAltKm):null,
  parkingApoAltKm:us?_r291(us.parkingApoAltKm):null,
  earthPeriAltKm:eEl?_r291(eEl.periAltKm):null,
  earthApoAltKm:eEl?_r291(eEl.apoAltKm):null,
  earthPeriodH:eEl?_r291(eEl.periodH,2):null,
  moonPeriAltKm:mEl?_r291(mEl.periAltKm):null,
  moonApoAltKm:mEl?_r291(mEl.apoAltKm):null,
  missionPeriBody:(moonDistKm<120000||phase==='lunar-orbit'||
   phase==='arrival'||(phase&&phase.indexOf('return-')===0))?
   'moon':'earth',
  predMissKm:predStale?null:_r291(predMiss),
  predMissStaleKm:predStale?_r291(predMiss):null,
  predMissAsOfS:_r291(predAsOf),
  predMissAsOfPhase:prop._phaseAdjustAsOfPhase||null,
  predCaptureAvailMps:_r291(Number.isFinite(
   prop._phaseAdjustCaptureAvailMps)?
   prop._phaseAdjustCaptureAvailMps:prop._predCaptureAvailMps,1),
  predPeriluneAltKm:predMiss!==null?
   _r291(predMiss-bodies.moon[0]/1000):null,
  phaseAdjustOrbits:prop._phaseAdjustOrbits!=null?
   prop._phaseAdjustOrbits:null,
  phasingSinceS:_r291(prop._phasingSince),
  phasingWarning:prop._phasingWarning||null,
  corrTotalDvMps:_r291(prop._corrTotalDv,1),
  corrBaseMissKm:_r291(prop._corrBaseKm),
  lastCorrDvMps:_r291(prop._lastCorrDvMps,1),
  capturePeriAltKm:price?_r291(price.periAltKm):
   (live?_r291(live.periAltKm):null),
  captureApoAltKm:live?_r291(live.apoAltKm):null,
  captureIncDeg:price?_r291(price.incDeg,2):
   _r291(prop._retIncDeg,2),
  captureDvMps:price?_r291(price.captureDvMps,1):null,
  teiNeedMps:price?_r291(price.teiNeedMps,1):
   (rd?_r291(rd.teiNeedMps,1):null),
  teiMarginMps:price?_r291(price.marginMps,1):null,
  lunarTarget:live?live.target:
   (prop._lunarOrbitsTarget!=null?prop._lunarOrbitsTarget:null),
  lunarCompleted:live?live.completed:
   (prop._lunarOrbitsCompleted!=null?
    prop._lunarOrbitsCompleted:null),
  lunarRemaining:live?live.remaining:null,
  lunarPeriodH:live&&live.periodS?_r291(live.periodS/3600,2):
   (mEl?_r291(mEl.periodH,2):null),
  lunarPeriAltKm:live?_r291(live.periAltKm):
   (mEl?_r291(mEl.periAltKm):null),
  lunarApoAltKm:live?_r291(live.apoAltKm):
   (mEl?_r291(mEl.apoAltKm):null),
  lunarAltKm:live?_r291(live.altKm):(mEl?_r291(mEl.altKm):null),
  lunarSpeedKmh:live?_r291(live.speedKmh):
   (mEl?_r291(mEl.speedKmh):null),
  lunarPeriSpeedKmh:live?_r291(live.periSpeedKmh):
   (mEl?_r291(mEl.periSpeedKmh):null),
  lunarApoSpeedKmh:live?_r291(live.apoSpeedKmh):
   (mEl?_r291(mEl.apoSpeedKmh):null),
  lunarMaintBurnedMps:_r291(prop._lunarMaintBurned,1),
  /* root304 self-debug: circular target vs best achievable */
  lunarCircTargetKm:prop.lunarOrbitAltKm>0?
   lunarOrbitTargetKm(prop):null,
  lunarCircDegraded:prop._lunarDegraded304?true:null,
  lunarCircPeriAltKm:prop._lunarDegraded304?
   prop._lunarDegraded304.periAltKm:null,
  lunarCircApoAltKm:prop._lunarDegraded304?
   prop._lunarDegraded304.apoAltKm:null,
  lunarCircMarginMps:_r291(prop._lunarCircMarginMps304,1),
  lunarCircTeiNeedMps:_r291(prop._lunarCircTeiNeedMps304,1),
  returnArmedBy:prop._lunarReturnArmedByAutopilot?'autopilot':
   (lunarOrbitManual(prop)?'manual':
   (prop.returnToEarth?'press':null)),
  retWaitSinceS:_r291(Number.isFinite(prop._retFirstWait)?
   prop._retFirstWait:prop._retWaitSince),
  teiArmedS:_r291(prop._teiArmedAt291),
  teiDvMps:_r291(prop._teiDv,1),
  teiBurnedMps:_r291(prop._teiBurned,1),
  retMaintBurnedMps:_r291((prop._retMaintBurned||0)+
   (prop._retApoMaintBurned||0),1),
  bestPerigeeKm:rd?_r291(rd.bestPerigeeKm):null,
  reservePerigeeKm:rd?_r291(rd.reservePerigeeKm):null,
  entryGammaDeg:_r291(prop._retBest?prop._retBest.gammaDeg:
   (prop._teiPred?prop._teiPred.coastGamma:null),2),
  corrBurnedMps:_r291(prop._retCorrBurned,1)};
 prop._flight291=d;return d;}

/* root291 mission planner: pre-launch/departure plan that
 * MATCHES flown guidance because it flies it — a cloned state
 * is integrated with the same UniversePhysics.step + this
 * guidance (direct/phasing/final/transfer/capture/lunar-count/
 * TEI/entry), never a parallel fake model. Moon comes from the
 * caller's ephemeris callback when supplied (browser SPICE
 * points / headless fixture), else the same Kepler moonPredictor
 * the guidance searches use, labelled in the plan. Warnings
 * only: feasible=false never blocks a launch (warn-and-allow,
 * physics decides). Cost is a full mission integration; callers
 * run it in a worker/idle slice, not per frame. */
function planMoonMission291(input,opts){
 opts=opts||{};
 if(!input||!input.state||!input.earth||!input.moon)
  return {ok:false,warnings:['planner needs state+earth+moon']};
 const P=root.UniversePhysics;
 if(!P||typeof P.step!=='function'||typeof P.start!=='function')
  return {ok:false,warnings:['physics step unavailable']};
 const src=input.state;
 const s=P.start([src.p[0],src.p[1],src.p[2]],
  [src.v[0],src.v[1],src.v[2]]);
 s.elapsed=Number.isFinite(src.elapsed)?src.elapsed:0;
 s.propulsion=JSON.parse(JSON.stringify(src.propulsion||{}));
 const prop=s.propulsion,epochMs=input.epochMs||null;
 /* root303: planner clone only — flown propulsion never
  * carries this flag, so predictor sampling coarsening below
  * cannot change flown guidance decisions. */
 prop._planner303=1;
 const moonAtFn=typeof input.moonAt==='function'?input.moonAt:null;
 const pred=moonAtFn?null:moonPredictor(input.earth,input.moon);
 const earth={id:'earth',p:input.earth.p.slice(),
  v:(input.earth.v||[0,0,0]).slice(),mu:bodies.earth[1],
  radius:bodies.earth[0],pole:input.earth.pole,
  omega:input.earth.omega};
 const moonAt=(t)=>{if(moonAtFn){const m=moonAtFn(t);
   return {id:'moon',p:m.p,v:m.v,mu:bodies.moon[1],
    radius:bodies.moon[0]};}
  const st=pred.at(t);
  return {id:'moon',p:[st.p[0]+earth.p[0],st.p[1]+earth.p[1],
   st.p[2]+earth.p[2]],v:[st.v[0]+earth.v[0],st.v[1]+earth.v[1],
   st.v[2]+earth.v[2]],mu:bodies.moon[1],radius:bodies.moon[0]};};
 const horizonS=(opts.horizonDays||90)*86400;
 /* root293 planner speed: the old blanket dt (10 s within
  * 80 Mm of the Moon, 5 s within 30 Mm of Earth, 240 s coast)
  * polled guidance ~600k times on a hold-class plan whose
  * TEI window waited 20.7 d in return-wait — 179k planner
  * steps / 67 s of an 86 s wall in that phase alone, while
  * the elapsed-gated guidance searches were only ~13 s.
  * Physics substep caps (phase-error, return 5 s, entry)
  * meant a larger planner dt alone could not cut guidance
  * calls. So: adaptive guidance-poll dt by dynamical
  * timescale (1% of sqrt(r^3/mu) to the nearer body, so
  * perilune/perigee/entry polls stay seconds-scale while
  * lunar-apoapsis/far-coast polls reach 600 s), and between
  * polls a pure-coast stretch is flown with P.coast (same
  * Verlet integrator + phase-error substep cap, bodies
  * advanced the same way) instead of re-polling guidance
  * that can only return zero. A poll step runs first every
  * iteration: if guidance starts a burn, no coast-skip that
  * iteration and burn polls stay <=10 s. Known search
  * timers cap the skip so searches fire at their cadence
  * epoch. Warnings only, same guidance decisions. */
 const maxCoastDt=opts.coastDtS||600;
 let t=s.elapsed;const t0=t;
 let lastPhase=null;const phases=[],burns=[],burnSeen={};
 let minMoon=Infinity,minMoonT=null,capture=null,entry=null,
  splash=null,tei=null,ignition=null,parkingWaitS=0;
 const startFuel=prop.fuelKg,startUsFuel=prop.upperStage?
  prop.upperStage.fuelKg:null;
 let steps=0,polls=0,coastSkips=0,wallBudgetHit=false;
 /* root303 profile: search fires per timer + polls per phase
  * (load-independent cost measure; wall is device/load). */
 const _fires303={},_phasePolls303={};
 const wall0=Date.now();
 const _searchTimers=[['_retCheckAt',7200],['_retFreeAt',21600],
  ['_corrAt',10800],['_retCorrAt',10800]];
 /* root294 planner closure speed: profiled root293-proof
  * run2 class (hold/direct, capture ~d6, TEI window starved)
  * and a headless starved-TEI geometry (capture d7.3, TEI
  * d35, splash d86): guidance SEARCHES are ~79% of planner
  * wall (_retCheckAt 48 fires, _corrAt 29, _retCorrAt 104,
  * _retFreeAt 71), plain polling/coast the rest. Search
  * count x predictor-candidate cost is guidance-internal;
  * no planner poll law that preserves exact guidance
  * decisions can cut it (root293 already removed polling
  * waste). So the planner is anytime: exact flight-rate
  * search sampling first, and only when wall time passes
  * fractions of the caller's budget does it stretch the
  * search cadences in its OWN cloned propulsion (x2 at
  * 10% of budget, x4 at 25%, x8 at 45%) by pushing the
  * timer fields guidance reads, trading search sampling
  * for closure instead of returning an incomplete plan at
  * the wall budget. Flown guidance is untouched; a plan
  * that closes inside 10% of budget (plan-3 SPICE ~6 s,
  * direct synth ~3-6 s headless vs 100 s worker budget)
  * is bit-identical to root293. Coarsening is warned in
  * the plan, never silent. No budget (opts.maxWallMs
  * unset) = exact sampling always, as before. */
 /* Field caps (root294 bisect): _corrAt stretches only
  * x2 and only past 25% of budget — transfer correction
  * sampling is capture-sensitive (x2 from day 1 shifted
  * starved-geometry capture d7.30->7.07, peri 263->308
  * km, the root293 cadence sensitivity again), but its
  * full-grid searches are the dominant cost when the
  * predicted miss sits outside the deadband (~410 ms vs
  * ~100 ms in-deadband, B-plane-bad geometry class).
  * _retCorrAt is NEVER stretched: x2+ return-correction
  * sampling lost the marginal entry corridor entirely
  * (no splash in horizon) while TEI day held, and its
  * exact cost is bounded (~104 fires, ~2.9 s starved). _retCheckAt/_retFreeAt take full x2/4/8:
  * TEI day moved 34.996->34.984 under x8. */
 const _stretchCadence={_retCheckAt:10800,_retFreeAt:21600,
  _corrAt:10800};
 const _stretchCap={_retCheckAt:16,_retFreeAt:16,_corrAt:2};
 const _stretchMinFrac={_corrAt:0.25};
 const _stretchSeen={};
 let searchStretch=1,searchStretchDay=null;
 /*root302 deterministic stretch: wall-clock coarsening made the
  * same epoch close on one device and not another (root301
  * planner audit). Factor is now a pure function of sim time
  * since capture and the caller's budget class: exact through
  * capture and the first TEI window, then x2/x4/x8 in
  * return-wait. Budget only aborts/reports incomplete; device
  * speed never changes the trajectory flown up to abort.
  * _corrAt never stretches (capture-sensitive, audit A). */
 const _stretchFactor=()=>{
  if(!(opts.maxWallMs>0)||!capture)return 1;
  const ageD=(t-capture.atS)/86400,scale=opts.maxWallMs/1000;
  /* root303 event-gated return-wait: x16 cap = 48 h cadence,
   * about one TEI search per capture-orbit perilune passage
   * instead of every 3 h inbound; _corrAt/_retCorrAt never
   * stretched (bisect-proven, root294/302). */
  return ageD>scale*0.32?16:ageD>scale*0.16?8:
   ageD>scale*0.08?4:ageD>scale*0.05?2:1;};
 while(t-t0<horizonS&&!splash&&steps<(opts.maxSteps||400000)){
  if(opts.maxWallMs>0&&Date.now()-wall0>opts.maxWallMs){
   wallBudgetHit=true;break;}
  const moon=moonAt(t);
  const md=_dist(s.p,moon.p),rE=_dist(s.p,earth.p),
   eAlt=rE-bodies.earth[0];
  if(md<minMoon){minMoon=md;minMoonT=t;}
  const ph0=prop.guidancePhase;
  const burning=prop.actualThrustN>0||!!prop._tliBurning;
  const tau=Math.min(Math.sqrt(rE*rE*rE/bodies.earth[1]),
   Math.sqrt(md*md*md/bodies.moon[1]));
  let dt;
  if(!capture){
   /* Pre-capture cadence is guidance-sensitive (root293
    * bisect: final-burn poll 10 s vs 5 s flipped the
    * synthetic direct geometry capture day 4.64 -> 6.40
    * via correction-search thresholds; transfer/arrival
    * poll 240 s flipped SPICE capture inc 2.2 -> 21 deg).
    * Keep the proven root291 dt law until capture; the
    * waste was post-capture (return-wait/lunar/return
    * coast polling), which is where adaptive dt applies. */
   dt=md<8e7?10:rE<3e7?5:240;
   if(eAlt<300000&&ph0==='earth-entry')dt=0.5;
   if(eAlt<20000)dt=0.5;
  }
  else if(eAlt<20000||(eAlt<300000&&ph0==='earth-entry'))dt=0.5;
  else if(burning)dt=Math.max(2,Math.min(10,0.01*tau));
  else{
   /* root294: once search sampling is coarsened x4+ to
    * close inside budget, plain polls coarsen with it
    * (3% of tau, cap 1800 s); perilune/interface/search-
    * epoch caps below and the poll-first burn check still
    * bound every skip. Exact plans keep the root293 law. */
   const _coarse=searchStretch>=4&&
    (ph0==='return-wait'||ph0==='lunar-orbit');
   dt=Math.max(5,Math.min(_coarse?1800:maxCoastDt,
    (_coarse?0.03:0.01)*tau));
   if(ph0==='upper-stage-tli-wait'||ph0==='parking')
    dt=Math.min(dt,20); /* ignition lead window */
   else if(ph0==='return-tei-armed')dt=Math.min(dt,120);
   else if(ph0==='arrival'||ph0==='transfer')dt=Math.min(dt,60);
   else if(ph0==='lunar-circularise')dt=Math.min(dt,60);
   else if(ph0==='lunar-orbit')dt=Math.min(dt,120);
   /* inbound interface/perilune approach: poll before the
    * crossing, never coast-skip through it */
   const vrE=((s.p[0]-earth.p[0])*(s.v[0]-earth.v[0])+
    (s.p[1]-earth.p[1])*(s.v[1]-earth.v[1])+
    (s.p[2]-earth.p[2])*(s.v[2]-earth.v[2]))/Math.max(1,rE);
   if(vrE<0&&eAlt<3e6)
    dt=Math.min(dt,Math.max(0.5,eAlt/(4*-vrE)));
   const vrM=((s.p[0]-moon.p[0])*(s.v[0]-moon.v[0])+
    (s.p[1]-moon.p[1])*(s.v[1]-moon.v[1])+
    (s.p[2]-moon.p[2])*(s.v[2]-moon.v[2]))/Math.max(1,md);
   if(vrM<0&&md<3e6)
    dt=Math.min(dt,Math.max(2,(md-bodies.moon[0])/(4*-vrM)));
   for(const [field,cadence] of _searchTimers){
    const last=prop[field];
    if(Number.isFinite(last)){
     const due=last+cadence-t;
     if(due>0&&due<dt)dt=Math.max(10,due);}}
  }
  if(ph0==='upper-stage-tli-wait'||ph0==='parking')
   parkingWaitS+=dt;
  if(capture&&dt>20&&typeof P.coast==='function'){
   /* guidance poll first (10 s): searches/burn starts/arm
    * decisions happen at this epoch; coast-skip only the
    * remainder guidance just priced as zero-thrust */
   P.step(s,10,{p:moon.p,v:moon.v},[earth,moon],G0,30000);
   polls++;
   if(!(prop.actualThrustN>0||prop._tliBurning)&&
      prop.guidancePhase!=='earth-entry'){
    const moon2=moonAt(t+10);
    P.coast(s,dt-10,[earth,moon2]);coastSkips++;
   }else{
    const moon2=moonAt(t+10);
    P.step(s,dt-10,{p:moon2.p,v:moon2.v},[earth,moon2],
     G0,30000);polls++;
   }
  }else{
   P.step(s,dt,{p:moon.p,v:moon.v},[earth,moon],G0,30000);
   polls++;
  }
  t+=dt;steps++;
  /* root294 anytime stretch: a search timer that guidance
   * just rewrote to a finite epoch is a search that just
   * fired (or deferred); push its next fire out by
   * cadence*(factor-1) in the planner's clone only. */
  {const _rc=prop._retCorrAt;
   if(Number.isFinite(_rc)&&_rc!==_stretchSeen._retCorrAt&&
      _stretchSeen._retCorrAt!==undefined)
    _fires303._retCorrAt=(_fires303._retCorrAt||0)+1;
   _stretchSeen._retCorrAt=_rc;
   const _f=_stretchFactor();
   for(const _field in _stretchCadence){
    const _v=prop[_field];
    if(Number.isFinite(_v)&&_v!==_stretchSeen[_field]&&
       _stretchSeen[_field]!==undefined)
     _fires303[_field]=(_fires303[_field]||0)+1;
    const _ff=Math.min(_f,_stretchCap[_field]);
    if(_ff>1&&_field!=='_corrAt'&&Number.isFinite(_v)&&
       _v!==_stretchSeen[_field]){ /*root302 corr never coarsened*/
     prop[_field]=_v+_stretchCadence[_field]*(_ff-1);
     if(_ff>searchStretch){searchStretch=_ff;
      if(searchStretchDay===null)
       searchStretchDay=_r291((t-t0)/86400,2);}}
    _stretchSeen[_field]=prop[_field];}}
  const ph=prop.guidancePhase,d=prop._flight291||{};
  _phasePolls303[ph||'none']=(_phasePolls303[ph||'none']||0)+1;
  if(ph!==lastPhase){
   phases.push({phase:ph,day:_r291((t-t0)/86400,3),
    fuelKg:_r291(prop.fuelKg),usedDvMps:_r291(prop.usedDeltaVMps,1),
    availDvMps:d.availDvMps!=null?d.availDvMps:null,
    planeDeg:d.planeDeg!=null?d.planeDeg:null,
    moonDistKm:_r291(md/1000),earthApoAltKm:d.earthApoAltKm,
    predMissKm:d.predMissKm,predMissAsOfS:d.predMissAsOfS,
    predCaptureAvailMps:d.predCaptureAvailMps});
   if(ph==='upper-stage-tli'&&!ignition)ignition={atS:t,
    parkingPeriodH:d.earthPeriodH,
    parkingPeriAltKm:d.parkingPeriAltKm,parkingApoAltKm:d.parkingApoAltKm,
    planeDeg:d.planeDeg,leadDeg:d.directLeadDeg,
    leadTargetDeg:d.directLeadTargetDeg,directTli:d.directTli};
   if(ph==='lunar-orbit'&&!capture)capture={atS:t,
    day:_r291((t-t0)/86400,3),periAltKm:d.lunarPeriAltKm,
    apoAltKm:d.lunarApoAltKm,periodH:d.lunarPeriodH,
    periSpeedKmh:d.lunarPeriSpeedKmh,
    apoSpeedKmh:d.lunarApoSpeedKmh,fuelKg:_r291(prop.fuelKg),
    availDvMps:d.availDvMps,teiNeedMps:d.teiNeedMps,
    teiMarginMps:d.teiMarginMps,captureIncDeg:d.captureIncDeg};
   if(ph==='return-tei'&&!tei)tei={atS:t,
    day:_r291((t-t0)/86400,3),dvMps:d.teiDvMps,
    armedS:d.teiArmedS};
   lastPhase=ph;}
  const lb=d.lastBurn;
  if(lb&&lb.startS!=null&&!burnSeen[lb.startS+':'+lb.phase]){
   burnSeen[lb.startS+':'+lb.phase]=1;burns.push(lb);}
  if(!entry&&capture&&eAlt<130000&&ph==='earth-entry')
   entry={atS:t,day:_r291((t-t0)/86400,3),
    speedMps:_r291(norm(sub(s.v,earth.v)))};
  const rv=s.returnVehicle;
  if(rv&&rv.surfaceContact)splash={atS:t,
   day:_r291((t-t0)/86400,3),speedMps:_r291(rv.contactSpeedMps,1),
   fuelKg:_r291(prop.fuelKg),usedDvMps:_r291(prop.usedDeltaVMps,1),
   shieldPct:_r291(rv.shieldRemaining*100),failure:rv.failure||null};
 }
 const d=prop._flight291||{};
 const warnings=[];
 if(prop._tliWaitWarning)warnings.push(prop._tliWaitWarning);
 if(d.phasingWarning)warnings.push(d.phasingWarning);
 const phasing=phases.find(x=>x.phase==='phasing');
 const final=phases.find(x=>x.phase==='final');
 if(phasing&&final&&final.day-phasing.day>7)
  warnings.push('phasing '+(final.day-phasing.day).toFixed(1)+
   ' d before final burn (plane/lead geometry; direct '+
   'departure needs plane <=2.9 deg)');
 if(d.directFinalFailedS!=null)
  warnings.push('direct final burn fell short of transfer '+
   'energy; plan fell back to phasing');
 if(capture&&capture.teiMarginMps!=null&&capture.teiMarginMps<0)
  warnings.push('capture TEI margin '+capture.teiMarginMps+
   ' m/s (return may not close; physics decides)');
 /* root304: honest degraded-circular warning, never blocks */
 if(prop._lunarDegraded304)warnings.push(
  'circular lunar orbit '+prop._lunarDegraded304.targetKm+
  ' km round trip infeasible on remaining delta-v — best '+
  'achievable orbit accepted (peri '+
  prop._lunarDegraded304.periAltKm+'/apo '+
  prop._lunarDegraded304.apoAltKm+' km, TEI need '+
  prop._lunarDegraded304.teiNeedMps+' m/s, margin '+
  prop._lunarDegraded304.marginMps+
  ' m/s preserved'+(prop._lunarDegraded304.shaped304?
   '; periapsis shaped at apoapsis to <=300 km, Earth '+
   'perturbation swings actual perilune lower, '+
   'maintenance floor 250 km osculating, lunar terrain '+
   'rises ~10.8 km':'')+
  '); warn-and-allow, physics decides');
 if(!capture&&!wallBudgetHit)warnings.push(
  'no lunar capture within '+(opts.horizonDays||90)+' d horizon');
 if(capture&&!tei&&!wallBudgetHit)warnings.push(
  'no TEI window within horizon '+
  '(lunar orbit count / geometry pushes return out)');
 if(splash&&splash.fuelKg<100)
  warnings.push('splash fuel margin thin: '+splash.fuelKg+' kg');
 if(splash&&splash.failure)
  warnings.push('planned splash failure: '+splash.failure);
 if(searchStretch>1)warnings.push('planner search sampling '+
  'coarsened x'+searchStretch+' from day '+searchStretchDay+
  ' to close within wall budget — capture/TEI/splash are '+
  'estimates at reduced search cadence, warnings only');
 warnings.push('planner predictor coast sampling x2 '+
  '(planner clone only; flown guidance sampling unchanged) — '+
  'capture/TEI/splash are estimates, warnings only');
 if(wallBudgetHit)warnings.push('planner wall budget '+
  Math.round(opts.maxWallMs/1000)+' s reached at day '+
  ((t-t0)/86400).toFixed(1)+' — plan incomplete, warnings '+
  'only (geometry/search cost, choice unaffected)');
 const epoch=(atS)=>epochMs!=null&&atS!=null?
  new Date(epochMs+(atS-t0)*1000).toISOString():null;
 return {ok:true,moonModel:moonAtFn?(input.moonModelLabel||
   'ephemeris-callback'):
   'kepler-predictor (same as guidance search)',
  wallMs:Date.now()-wall0,steps,polls,coastSkips,
  profile303:{searchFires:_fires303,phasePolls:_phasePolls303},
  wallBudgetHit,searchStretch,searchStretchDay,
  parking:{waitS:_r291(parkingWaitS),
   orbits:ignition&&ignition.parkingPeriodH?_r291(parkingWaitS/3600/ignition.parkingPeriodH,2):null,
   periodH:ignition?ignition.parkingPeriodH:null,
   periAltKm:ignition?ignition.parkingPeriAltKm:d.parkingPeriAltKm,
   apoAltKm:ignition?ignition.parkingApoAltKm:d.parkingApoAltKm},
  tli:ignition?{atS:_r291(ignition.atS),epoch:epoch(ignition.atS),
   planeDeg:ignition.planeDeg,leadDeg:ignition.leadDeg,
   leadTargetDeg:ignition.leadTargetDeg,
   directTli:ignition.directTli,
   usFuelStartKg:startUsFuel,usUsedDvMps:d.usUsedDvMps}:null,
  transfer:{daysToCapture:capture&&ignition?
    _r291((capture.atS-ignition.atS)/86400,2):null,
   predMissKm:d.predMissStaleKm!=null?d.predMissStaleKm:
    (d.predMissKm!=null?d.predMissKm:d.corrBaseMissKm),
   predMissAsOfS:d.predMissAsOfS,
   predPeriluneAltKm:d.predPeriluneAltKm!=null?d.predPeriluneAltKm:
    (d.corrBaseMissKm!=null?_r291(d.corrBaseMissKm-bodies.moon[0]/1000):null),
   minMoonDistKm:_r291(minMoon/1000),
   minMoonDay:_r291((minMoonT-t0)/86400,2),
   corrTotalDvMps:d.corrTotalDvMps},
  capture,lunarCircular:{targetKm:prop.lunarOrbitAltKm>0?
   lunarOrbitTargetKm(prop):null,
   achieved:!!prop._lunarOrbitAchieved,
   degraded:prop._lunarDegraded304||null},
  lunarOrbits:{chosen:d.lunarTarget,
   completed:d.lunarCompleted,remaining:d.lunarRemaining,
   periodH:d.lunarPeriodH,returnArmedBy:d.returnArmedBy},
  tei:tei?{...tei,epoch:epoch(tei.atS)}:null,
  entry,splash:splash?{...splash,epoch:epoch(splash.atS)}:null,
  margins:{startFuelKg:_r291(startFuel),
   splashFuelKg:splash?splash.fuelKg:null,
   totalUsedDvMps:_r291(prop.usedDeltaVMps,1),
   availAtCaptureMps:capture?capture.availDvMps:null,
   teiMarginAtCaptureMps:capture?capture.teiMarginMps:null},
  phases,burns:burns.filter(b=>b.dvMps>=2),
  maintBurnSegments:burns.filter(b=>b.dvMps<2).length,
  maintBurnedMps:_r291(burns.filter(b=>b.dvMps<2)
   .reduce((a,b)=>a+(b.dvMps||0),0),1),warnings,
  /* root302 verdict semantics: a wall-budget-truncated plan is
   * INCOMPLETE (closure unproven), never proven does-not-close —
   * root301 planner hit budget at day 48.3 and the panel said
   * does NOT close for a window that flew closed to splash. */
  verdict:(capture&&tei&&splash&&!splash.failure)?'closes':
   wallBudgetHit?'incomplete-budget':'does-not-close',
  feasible:!!(capture&&tei&&splash&&!splash.failure)};}
function finitePropulsionCmd(s,target,points){
 const cmd=_finitePropulsionCmdInner291(s,target,points);
 try{let earth=null,moon=null;
  for(const b of points||[]){
   if(!earth&&b.id==='earth')earth=b;
   else if(!moon&&b.id==='moon')moon=b;}
  if(earth&&moon)updateFlightDetail291(s,earth,moon,cmd);
 }catch(e){/* detail never breaks guidance */}
 return cmd;}
function _finitePropulsionCmdInner291(s,target,points){
 const prop=s.propulsion;if(!prop)return null;
 /* Fuel-exhausted return phases still need guidance calls
  * to transition tei/correction -> coast -> earth-entry;
  * returning null here stuck the phase machine through
  * entry with no parachutes (proof). */
 prop.noFuel=!(prop.fuelKg>0); /* batch54: dry ship still runs phase machine (thrust cap is 0), labels/transitions stay honest */
 let earth=null,moon=null,mars=null;
 for(const b of points){
  if(!earth&&b.id==='earth')earth=b;
  else if(!moon&&b.id==='moon')moon=b;
  else if(!mars&&b.id==='mars')mars=b;}
 if(!earth||!moon)return null;
 const shipMoonDist0=_dist(s.p,moon.p);
 const targetEarthDist=_dist(target.p,earth.p);
 /* deep-local-88 coast-dry recovery: running dry parked the
  * phase at 'coast-dry', and fuel declared/added afterwards
  * never cleared it — Moon guidance fell through every phase
  * to return null, so the caller's generic pursuit autopilot
  * burned toward the target point instead of departure/
  * transfer guidance. With fuel aboard again, re-enter the
  * real phase machine from the current state: near the Moon
  * arrival/capture, otherwise phase re-derived below from
  * energy/apoapsis (departure/phasing/transfer); Mars re-plans
  * departure while still Earth-bound (a stale plan fell into
  * cruise corrections in parking orbit) and resumes cruise
  * only once escaped; a return already armed resumes return.
  * Stale pre-dry burn latches are cleared — they were priced
  * for geometry the coast has moved. Other destinations keep
  * generic pursuit, which is their guidance by design, under
  * the honest 'departure' label. Dry coast-dry is unchanged. */
 if(prop.guidancePhase==='coast-dry'&&prop.fuelKg>0){
  if(prop.returnToEarth||prop.destinationId==='earth'){
   prop.returnToEarth=true;
   /* deep-local-89: a dry Mars-cruise ship that gets fuel back
    * resumes the Mars return, not an Earth deorbit burn. */
   prop.guidancePhase=prop.destinationId==='mars'||
    _dist(s.p,earth.p)>1e9?'return-mars':
    shipMoonDist0<1.2e8?'return-wait':'return-deorbit';
  }else if(prop.destinationId==='mars'){
   const dx=s.p[0]-earth.p[0],dy=s.p[1]-earth.p[1],dz=s.p[2]-earth.p[2];
   const vx=s.v[0]-(earth.v?earth.v[0]:0),vy=s.v[1]-(earth.v?earth.v[1]:0),
    vz=s.v[2]-(earth.v?earth.v[2]:0);
   const rE=Math.sqrt(dx*dx+dy*dy+dz*dz);
   const epsE=(vx*vx+vy*vy+vz*vz)/2-bodies.earth[1]/Math.max(1,rE);
   if(prop._marsPlan&&(epsE>0||rE>5e7))prop.guidancePhase='mars-cruise';
   else{prop._marsPlan=undefined;prop._marsPlanAt=undefined;
    prop.guidancePhase=null;}
  }else if(!prop.destinationId||prop.destinationId==='moon'){
   prop._corrDv=0;prop._corrVec=null;prop._corrAt=undefined;
   prop._phaseAdjustDv=0;prop._alignDir=null;prop._transferAt=undefined;
   prop._apsisDir=null;prop._phaseChecked=false;prop._alignChecked=false;
   prop.guidancePhase=shipMoonDist0<1e8?'arrival':null;
  }else prop.guidancePhase='departure';
 }
 const returnMode=prop.returnToEarth||
  (prop.guidancePhase&&prop.guidancePhase.indexOf('return-')===0)||
  prop.guidancePhase==='earth-entry'||
  (targetEarthDist<2e7&&
   (prop.guidancePhase==='lunar-orbit'||prop.guidancePhase==='arrival'||
    prop.guidancePhase==='lunar-circularise')&&
   shipMoonDist0<1.2e8);
 /* moon204: retained S2 flies TLI before any Dragon phase;
  * return / retarget separates it first, residual discarded. */
 if(prop.upperStage?.attached){
  if(returnMode||(prop.destinationId&&prop.destinationId!=='moon')){
   separateUpperStage(s,returnMode?'return-commanded':'retargeted');
   if(prop.guidancePhase==='upper-stage-tli'||
      prop.guidancePhase==='upper-stage-tli-wait')
    prop.guidancePhase=returnMode?'return-deorbit':null;
  }else return upperStageTliCmd(s,earth,moon);
 }
 if(targetEarthDist<2e7&&!returnMode)return parkingMaintenanceCmd(s,earth); /* deep-local-119 station-keeping, never generic pursuit/coast decay */
 /* batch98 dry guidance escape: burning phases never stick dry */
 if(prop.noFuel){
  if(prop.guidancePhase==='return-deorbit')prop.guidancePhase='return-coast';
  else if(prop.guidancePhase==='departure'||prop.guidancePhase==='phasing'||prop.guidancePhase==='final'||prop.guidancePhase==='rephase'||prop.guidancePhase==='transfer'||prop.guidancePhase==='arrival'||prop.guidancePhase==='lunar-circularise')prop.guidancePhase='coast-dry';
  if(prop.guidancePhase==='coast-dry')return _cmdZero();
 }
 /* Destination dispatch: the target point orbits the chosen
  * destination, so the body centre nearest the target names
  * it. Mars gets interplanetary guidance, not the Moon's. */
 /* batch93 explicit destination dispatch: Jupiter/Venus/etc never
    fly Moon/Mars guidance; generic pursuit autopilot instead. */
 if(prop.destinationId&&!returnMode&&prop.destinationId!=='moon'&&prop.destinationId!=='mars'&&prop.destinationId!=='earth')return null;
 /* deep-local-89 self-arming: return commanded by any caller
  * (button, Earth re-click, stale phase) arms the phase that
  * matches where the ship actually is. */
 if(returnMode&&(prop.guidancePhase==='transfer'||
    prop.guidancePhase==='mars-cruise'||
    prop.guidancePhase==='mars-arrival'||
    prop.guidancePhase==='mars-orbit'))
  prop.guidancePhase=returnPhaseFor(prop.guidancePhase,
   prop.destinationId);
 if(returnMode&&prop.guidancePhase==='return-mars')
  return marsReturnCmd(s,earth,mars,moon);
 if(prop.destinationId==='mars'&&mars&&!returnMode)return marsGuidanceCmd(s,earth,mars);
 if(!prop.destinationId&&mars){const targetMarsDist=_dist(target.p,mars.p);
  if(targetMarsDist<_dist(target.p,moon.p)&&targetMarsDist<targetEarthDist)
   return marsGuidanceCmd(s,earth,mars);}
 const mu=bodies.earth[1],rVec=_subInto(s.p,earth.p,_guidR),
  vVec=_subInto(s.v,earth.v||_guidZero,_guidV);
 const r=norm(rVec),v=norm(vVec),
  moonVec=_subInto(moon.p,earth.p,_guidMoonVec),moonDist=norm(moonVec);
 const shipMoonDist=shipMoonDist0;
 const h=_crossInto(rVec,vVec,_guidH),
  eVec=_eccInto(vVec,h,mu,r,rVec,_guidE),e=norm(eVec);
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
  const muM=bodies.moon[1],rMVec=_subInto(s.p,moon.p,_guidRM),
   vMVec=_subInto(s.v,moon.v||_guidZero,_guidVM);
  const rM=norm(rMVec),vM=norm(vMVec),vrM=dot(rMVec,vMVec)/Math.max(1,rM);
  const epsM=vM*vM/2-muM/rM;
  if(!prop.guidancePhase||prop.guidancePhase==='lunar-orbit'||
     prop.guidancePhase==='arrival'||
     prop.guidancePhase==='lunar-circularise')prop.guidancePhase='return-wait';
  if(prop.guidancePhase==='return-transfer'){
   /* deep-local-89 transfer abort: outbound on the Moon ellipse
    * (or inbound after apoapsis). The old return-deorbit burn
    * fired retrograde whenever vr<200 m/s — the whole inbound
    * leg — steepening entry and wasting reserve far from the
    * cheap apoapsis point. Here: near the Moon, hand to the
    * TEI/free-return wait; perigee already in the corridor,
    * coast to entry; otherwise burn only near apoapsis, where
    * perigee drop per m/s is greatest. Physics decides. */
   const periAlt=rPeri-bodies.earth[0];
   if(shipMoonDist<1.2e8&&(epsM<0||vrM<0)){
    prop.guidancePhase='return-wait';return _cmdZero();}
   if(periAlt<40000&&vr<0){prop.guidancePhase='return-coast';
    prop._teiDv=prop._teiDv||1;prop._retCorrAt=undefined;
    return _cmdZero();}
   /* moon218 anytime abort: price the corridor from here.
    * Outbound on a bound ellipse with apoapsis ahead, a
    * large priced burn waits for the cheap apoapsis point
    * (plan stored, warning priced); inbound, hyperbolic,
    * near apoapsis, or a cheap plan burns the vector now.
    * Free return (dv=0 corridor) coasts. Never the old
    * blind retrograde burn, which steepened entry and
    * spent reserve far from any cheap point. */
   if(shipMoonDist>5e7&&
      (prop._retCorrAt===undefined||s.elapsed-prop._retCorrAt>10800)){
    prop._retCorrAt=s.elapsed;
    const plan=returnCorrectionPlan(s,earth,moon,
     moonPredictor(earth,moon));
    prop._returnPlan=plan;
    if(plan.mode==='free-return'){
     prop.guidancePhase='return-coast';prop._retCorrAt=undefined;
     return _cmdZero();}
    const cheapPointAhead=eps<0&&vr>0&&r<0.85*rApo;
    if(plan.dvMps>=0.5&&prop.fuelKg>3&&
       (plan.mode==='correction-corridor'||plan.perigeeKm<3000||
        plan.dvMps<=40||Math.abs(plan.perigeeKm-65)<
        Math.abs(plan.basePerigeeKm-65))&& /*240 improves-any tranche: hyperbolic/far-miss partial no longer deferred whole; 25 m/s tranche + cumulative cap guard the tank*/
       (!cheapPointAhead||plan.dvMps<=60))
     return startReturnCorrection(s,plan);
    if(!plan.affordable)
     prop._returnWarning='Return correction needs '+
      Math.round(plan.neededMps)+' m/s, available '+
      Math.round(plan.availMps)+' m/s — physics decides.';
   }
   if(eps>=0&&shipMoonDist<=5e7)
    return _cmdUnitScaled(vVec,-1e6);
   if(r>0.85*rApo&&Math.abs(vr)<300&&periAlt>40000)
    return _cmdUnitScaled(vVec,-1e6);
   return _cmdZero();
  }
  if(prop.guidancePhase==='return-deorbit'){
   /* Abort return from Earth departure/phasing/parking: retrograde
      burn near apoapsis (most perigee drop per m/s) until perigee
      is inside the entry corridor, then coast to entry. */
   const periAlt=rPeri-bodies.earth[0];
   if(eps>=0){if(vr<0&&periAlt<70000){prop.guidancePhase='return-coast';return _cmdZero();}
    /* moon218 hyperbolic abort: vector corridor plan clear
     * of the Moon; blind retrograde only as near-Moon
     * fallback. Never coast forever, never block. */
    if(shipMoonDist>5e7&&
       (prop._retCorrAt===undefined||s.elapsed-prop._retCorrAt>10800)){
     prop._retCorrAt=s.elapsed;
     const plan=returnCorrectionPlan(s,earth,moon,
      moonPredictor(earth,moon));
     prop._returnPlan=plan;
     if(plan.mode==='free-return'){
      prop.guidancePhase='return-coast';prop._retCorrAt=undefined;
      return _cmdZero();}
     if(plan.dvMps>=0.5&&prop.fuelKg>3&&
        (plan.mode==='correction-corridor'||
         plan.perigeeKm<3000||plan.dvMps<=40||
         Math.abs(plan.perigeeKm-65)<
         Math.abs(plan.basePerigeeKm-65))) /*240 improves-any*/
      return startReturnCorrection(s,plan);}
    if(shipMoonDist>5e7)return _cmdZero();
    return _cmdUnitScaled(vVec,-1e6);}
   if(periAlt<40000){if(s.returnVehicle&&!s.returnVehicle.trunkJettisoned&&!s.returnVehicle.kitAttached)jettisonTrunk(s);prop._returnWarning=null;prop.guidancePhase='return-coast';return _cmdZero();} /* deep-local-45 steeper deorbit: shallow gamma heat-soaked shield to 90% capacity */
   /* moon229 G5: deorbit short-fuel was silent. Price the
    * apoapsis perigee-drop (vis-viva, target perigee 40 km
    * alt) against avail; warn-and-allow, burn unchanged. */
   {const _ra=Math.max(r,rApo),_rpT=bodies.earth[0]+40000,
     _vApo=Math.sqrt(Math.max(0,mu*(2/_ra-1/Math.max(1,a)))),
     _vTgt=Math.sqrt(Math.max(0,mu*(2/_ra-2/(_ra+_rpT)))),
     _need=Math.max(0,_vApo-_vTgt),_avail=availDvMps(prop,prop.fuelKg);
    prop._returnWarning=_need>_avail?
     'Return deorbit needs ~'+Math.round(_need)+' m/s at apoapsis, available '+
     Math.round(_avail)+' m/s — burning what is aboard; physics decides.':null;}
   if(vr<200){
    /* root275 daylight splash + root278 ocean target: a
     * planned Crew Dragon splashdown is targeted in daylight
     * ocean (real recovery practice). From a stable
     * near-circular Earth parking orbit the flown
     * sep->drift->burn->entry->splash arc lands ahead of the
     * separation point by the calibrated angle for the orbit
     * size/inclination (predictSplashArc278; 161.8 deg at
     * 197 km), so an immediate Return can splash at night
     * (owner/root274 night-black splash) or on land
     * (root277: daylight contact lat 27.477 lon -113.310,
     * Baja land, floating=false). Wait in orbit, trunk still
     * attached, until the predicted splash point is BOTH
     * sunlit (sun-dot >0.25, Sun >14 deg up) AND ocean by
     * the injected DEM surface classifier (centre and
     * +/-7 deg along-track coast margin), capped at 6000
     * sim-s (about one orbit). Fail-open, warn-never-block:
     * decaying (peri<=120 km), eccentric (apo-peri>=150 km;
     * prediction is calibrated near-circular only — at
     * 197x397 km the flown ahead angle swings 146..220 deg
     * with sep phase), high apoapsis, kit, non-Dragon,
     * no-sun-data, no/unknown/throwing classifier (daylight
     * only then, ocean named unverified), or cap reached
     * all burn now and physics decides. Return stays
     * commanded, phase stays return-deorbit (fast warp
     * honoured); the wait and its reason are named in the
     * HUD warning and _daylightWait275, never a silent
     * freeze, no teleport/premade outcome. */
    if(s.returnVehicle&&prop.spacecraft==='crew-dragon'&&
       !s.returnVehicle.trunkJettisoned&&!s.returnVehicle.kitAttached&&
       periAlt>120000&&(rApo-bodies.earth[0])<1200000&&
       (rApo-rPeri)<150000){
     const _sun275=Array.isArray(points)?
      points.find(b=>b?.id==='sun'&&b.p):null;
     if(_sun275&&earth){
      const _sd=[_sun275.p[0]-earth.p[0],_sun275.p[1]-earth.p[1],
       _sun275.p[2]-earth.p[2]];
      const _sl=Math.hypot(_sd[0],_sd[1],_sd[2])||1;
      const _hx=rVec[1]*vVec[2]-rVec[2]*vVec[1],
       _hy=rVec[2]*vVec[0]-rVec[0]*vVec[2],
       _hz=rVec[0]*vVec[1]-rVec[1]*vVec[0];
      const _hl=Math.hypot(_hx,_hy,_hz)||1;
      const _ux=rVec[0]/r,_uy=rVec[1]/r,_uz=rVec[2]/r;
      /* Rodrigues basis: splash up = rHat rotated aheadDeg
       * about hHat; _c* is hHat x rHat. */
      const _cx=(_hy*_uz-_hz*_uy)/_hl,_cy=(_hz*_ux-_hx*_uz)/_hl,
       _cz=(_hx*_uy-_hy*_ux)/_hl;
      const _pole=earth.pole&&Math.hypot(earth.pole[0],
       earth.pole[1],earth.pole[2])>0.5?earth.pole:null;
      const _incDeg=_pole?Math.acos(Math.max(-1,Math.min(1,
       (_hx*_pole[0]+_hy*_pole[1]+_hz*_pole[2])/
       (_hl*Math.hypot(_pole[0],_pole[1],_pole[2])))))*180/Math.PI
       :0;
      const _arc278=predictSplashArc278(a,_incDeg);
      const _dirAt=deg=>{const t=deg*Math.PI/180,c=Math.cos(t),
       sn=Math.sin(t);return[_ux*c+_cx*sn,_uy*c+_cy*sn,
       _uz*c+_cz*sn];};
      const _pDir=_dirAt(_arc278.aheadDeg);
      const _pred=(_pDir[0]*_sd[0]+_pDir[1]*_sd[1]+
       _pDir[2]*_sd[2])/_sl;
      const _n278=a>0?Math.sqrt(mu/(a*a*a)):0.0012;
      const _classifyAt=marginDeg=>_classifySplash278({
       direction:_dirAt(_arc278.aheadDeg+marginDeg),
       elapsedS:s.elapsed||0,
       splashElapsedS:(s.elapsed||0)+_arc278.arcS+
        marginDeg*Math.PI/180/_n278,
       arcS:_arc278.arcS,sunDot:_pred,
       aheadDeg:_arc278.aheadDeg,marginDeg});
      const _surf=_classifyAt(0);
      const _marginLand=_surf?.kind==='water'&&
       [_classifyAt(-7),_classifyAt(7)]
        .some(q=>q?.kind==='land');
      const _oceanTargeted=!!_surf&&_surf.kind!=='unknown';
      const _night=_pred<0.25;
      const _land=_surf?.kind==='land'||_marginLand;
      const _wait=prop._daylightWait275;
      const _since=_wait?.waiting&&_wait.since<=(s.elapsed||0)?
       _wait.since:(s.elapsed||0);
      const _waited=Math.max(0,(s.elapsed||0)-_since);
      const _reason=_night&&_land?'night+land':
       _night?'night':_surf?.kind==='land'?'land':
       _marginLand?'coast-margin':null;
      const _state278={since:_since,
       predictedSunDot:+_pred.toFixed(3),
       waitedS:Math.round(_waited),
       predictedSurfaceKind:_surf?_surf.kind:null,
       predictedLat:_surf?_surf.lat:null,
       predictedLon:_surf?_surf.lon:null,
       oceanTargeted:_oceanTargeted,marginLand:!!_marginLand,
       aheadDeg:+_arc278.aheadDeg.toFixed(1),
       arcS:Math.round(_arc278.arcS),reason:_reason};
      if(_reason&&_waited<6000){
       prop._daylightWait275={waiting:true,..._state278};
       prop._returnWarning='waiting for daylight '+
        (_oceanTargeted?'ocean ':'')+'splash window '+
        '(predicted splash Sun '+
        Math.round(Math.asin(Math.max(-1,Math.min(1,_pred)))*
         180/Math.PI)+' deg'+
        (_surf&&_surf.lat!==null?', surface '+_surf.kind+
         ' at '+_surf.lat.toFixed(1)+', '+_surf.lon.toFixed(1):
         _oceanTargeted?', surface '+_surf.kind:
         ', ocean unverified: no surface classifier')+
        (_marginLand?', coast within 7 deg':'')+
        ', trunk attached, deorbit when daylight'+
        (_oceanTargeted?' ocean':'')+')';
       return _cmdZero();
      }
      prop._daylightWait275={waiting:false,..._state278,
       releasedReason:_reason?'cap':
        _oceanTargeted?'daylight-ocean':'daylight-only'};
      if(_reason)prop._returnWarning=
       'daylight ocean splash window cap (6000 s) reached — '+
       'deorbiting anyway; predicted splash '+_reason+
       ', physics decides.';
     }
    }
    /* root261 real sequence: claw/trunk separation first, short
     * drift, then forward-Draco deorbit burn nose-prograde. */
    if(s.returnVehicle&&prop.spacecraft==='crew-dragon'&&
       !s.returnVehicle.trunkJettisoned&&!s.returnVehicle.kitAttached){
     jettisonTrunk(s);
     prop._deorbitBurnAfter261=(s.elapsed||0)+300;
     return _cmdZero();
    }
    if(Number.isFinite(prop._deorbitBurnAfter261)&&
       s.elapsed<prop._deorbitBurnAfter261)return _cmdZero();
    if(!Number.isFinite(prop._deorbitBurnStarted261))
     prop._deorbitBurnStarted261=s.elapsed;
    return _cmdUnitScaled(vVec,-1e6);
   }
   return _cmdZero();
  }
  if(prop.guidancePhase==='return-wait'&&epsM>0&&vrM>0&&rM>2e7){prop.guidancePhase='return-coast';prop._teiDv=prop._teiDv||1;prop._retCorrAt=undefined;return _cmdZero();} /* batch54: hyperbolic perilune pass will not recur */
  if(prop.guidancePhase==='return-wait'||prop.guidancePhase==='return-tei-armed'){
   /* Orbit maintenance while waiting for the window: keep
    * apoapsis inside the stable capture band. */
   if(epsM<0){
    const hM=_crossInto(rMVec,vMVec,_guidHM),
     eMVec=_eccInto(vMVec,hM,muM,rM,rMVec,_guidEM),eM=norm(eMVec);
    const aM=-muM/(2*epsM),apoM=aM*(1+eM);
    const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;
    /* Orbit maintenance is load-bearing: the elliptical
     * capture orbit (apoapsis ~35 Mm) decays perilune into
     * the Moon within ~3 days under Earth perturbation if
     * apoapsis is not tightened while waiting for the TEI
     * window. It burns real reserve, which is why the TEI
     * candidate grid includes near-available delta-v. */
    if(prop.guidancePhase==='return-wait'&&apoM>3.5e7&&cosNuM>Math.cos(1.2)&&prop.fuelKg>Math.max(400,((prop.dryKg||10000)+prop.fuelKg)*(1-Math.exp(-320/((prop.ispS||300)*G0))))){if(prop._retApoMaintBurned===undefined)startBurn(prop,'_retApoMaint');if(trackBurn(prop,'_retApoMaint')<250)return /* deep-local-150 load-bearing maintenance, reserve floor is guard */ _cmdUnitScaled(vMVec,-1e6);} /* deep-local-138 TEI reserve floor + cap */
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
     * is back above 1,200 km altitude: at capture apoapsis
     * ~29 Mm the decay is ~500-1,000 km per orbit, so the
     * old 150 km target was reached, the burn stopped, and
     * the ship still impacted next perilune (moon222
     * geometry proof: peri 1,571 km alt, impact 4.2 d into
     * return-wait after only ~8 m/s of maintenance, TEI
     * predictor reporting moonImpact on half its candidates;
     * browser moon222 perilune sampled 524 km alt and
     * falling at T+98 with the window still shut). Actual
     * perilune also runs below the osculating value at
     * apoapsis. Capped at 70 m/s cumulative so maintenance
     * cannot eat the whole TEI reserve; warn-and-allow
     * beyond the cap, physics decides. */
    const periM=aM*(1-eM);
    if(prop.guidancePhase==='return-wait'&&
       periM<bodies.moon[0]+(lunarShape304(prop)?
        LUNAR_SHAPE_PERI_FLOOR304_M:1.2e6)&&rM>0.92*apoM&&
       /* root304 A2: shaped orbit is maintained at its
        * 250 km floor, not raised back to the elliptical
        * 1,200 km ceiling (that undid the shaping and
        * spent up to 70 m/s of TEI reserve) */
       cosNuM<-Math.cos(0.5)&&prop.fuelKg>250){
     if(prop._retMaintBurned===undefined){
      startBurn(prop,'_retMaint');}
     if(trackBurn(prop,'_retMaint')<70)
      return _cmdUnitScaled(vMVec,1e6);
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
    const _hShip=_crossInto(rMVec,vMVec,_guidTmp),
     _hMoon=_crossInto(moonVec,
      _subInto(moon.v||_guidZero,earth.v||_guidZero,_guidTmp2),_guidTmp3);
    const _incCos=_dotUnitUnit(_hShip,_hMoon);
    prop._retIncDeg=Math.acos(Math.max(-1,Math.min(1,_incCos)))*180/Math.PI;
    /* +240 audit: blind resonance burns on a near-polar capture
     * (inc 108 deg) destroyed the natural Kozai alignment,
     * delaying TEI 28 d and costing 164 kg vs coasting.
     * Shape burns only help planar resonance; inclined
     * geometry-wait coasts and preserves reserve. */
    if(s.elapsed-prop._retWaitSince>12*86400&&prop.fuelKg>500&&(prop._retShapeTotal||0)<30&&prop._retIncDeg<25){ /* cumulative cap: resonance burns must not drain TEI reserve while geometry stays locked (+240 deg proof: 174 kg/150 d) */
     /* deep-local-54 audit (+240 deg epoch): this gate used to
      * return [0,0,0] unconditionally once the wait passed
      * 12 days, so if perilune stayed outside the rM<4 Mm
      * burn arc (perturbed capture periapsis ~5 Mm) the shape
      * burn never fired AND the TEI window search below never
      * ran again — return-wait forever with full tanks
      * (proof: +240 deg epoch, diag frozen day 42, fuel
      * untouched to day 150). Burn only near perilune
      * (widened arc); otherwise fall through to the search. */
     if(vrM>=0&&rM<6e6){
      if(prop._retShapeBurned===undefined){
       startBurn(prop,'_retShape');}
      if(trackBurn(prop,'_retShape')>=14.999){
       prop._retShapeBurned=undefined;prop._retShapeTotal=(prop._retShapeTotal||0)+15;prop._retWaitSince=s.elapsed;
       return _cmdZero();}
      return _cmdUnitScaled(vMVec,-1e6);
     }
    }
   }
   /* moon218 free return: coast prediction already in the
    * entry corridor (flyby geometry / perturbed escape) —
    * no TEI burn at all. Checked 6-hourly, only when escape
    * is energetically plausible. */
   if(prop.guidancePhase==='return-wait'&&
      (epsM>0||rM>1.8e7)&&
      (prop._retFreeAt===undefined||s.elapsed-prop._retFreeAt>21600)){
    prop._retFreeAt=s.elapsed;
    const coastPred=predictEarthReturnInto(s,earth,moon,0,
     {horizonS:18*86400},_retPredBase,moonPredictor(earth,moon));
    if(coastPred.entry&&coastPred.entry.gammaDeg>-8.5&&
       coastPred.entry.gammaDeg<-3.5){
     prop._returnPlan={mode:'free-return',dvMps:0,neededMps:0,
      vec:[0,0,0],affordable:true,
      perigeeKm:coastPred.perigeeAltM/1000,
      gammaDeg:coastPred.entry.gammaDeg,etaS:coastPred.t};
     prop._returnWarning=null;
     prop.guidancePhase='return-coast';prop._retCorrAt=undefined;
     return _cmdZero();}
   }
   if(prop.guidancePhase==='return-tei-armed'){
    /* Flown TEI starts half a burn before perilune, matching
     * the predictor's centred arc; armed after perilune it
     * starts at once, as before. */
    if(rM<1.6e7&&(vrM>=0||timeToPeriluneS(rMVec,vMVec,muM)<=
       (prop._teiDv||0)/2/(effectiveThrustN(prop)/ /* moon213 flown lead parity */
       (prop.dryKg+prop.fuelKg)))){prop.guidancePhase='return-tei';
     startBurn(prop,'_tei');prop._teiLast=undefined;
     prop._teiCheckAt=undefined;prop._teiExtendedMps=0;
     prop._teiCutoff=undefined;}
    else return _cmdZero();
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
    const hMw=_crossInto(rMVec,vMVec,_guidHM),
     eMw=norm(_eccInto(vMVec,hMw,muM,rM,rMVec,_guidEM));
    const circularWait=epsM<0&&eMw<0.08&&rM<4e6;
    const gammaTarget=circularWait?-6.6:-4.6;
    if((circularWait||(vrM<0&&rM<2e7))&&
        (prop._retCheckAt===undefined||
        s.elapsed-prop._retCheckAt>(circularWait?7200:10800))){ /* window geometry rotates ~13 deg/day and the capture orbit period (~39 h) steps Moon phase ~21 deg per perilune: 6 h cadence on a narrow inbound arc sampled one geometry per orbit and missed the window for 150 days (proof). 3 h cadence over the wider inbound arc samples several. */
     prop._retCheckAt=s.elapsed;
     const avail=(Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0*
      Math.log((prop.dryKg+prop.fuelKg)/prop.dryKg);
     let best=null;const loByAng={},hiByAng={};const _moonPred=moonPredictor(earth,moon);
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
      const pred=predictEarthReturnInto(s,earth,moon,dv,
       {toPerilune:!circularWait,burnAngle:ang},_retPredScr,_moonPred);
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
       /* Elliptical TEI selection prices delta-v in m/s
        * equivalents (dv + 25 m/s per degree off target
        * gamma + 15 m/s per radian of burn angle). The old
        * score weighted dv at 0.003/m/s, so a gamma-perfect
        * 302.0 m/s candidate at +0.15 rad beat a 293.6 m/s
        * candidate at angle 0 on the polish26 flagship —
        * 8.4 m/s of real fuel for 0.26 deg of predicted
        * gamma. Circular-orbit TEI keeps its proven score. */
       const score=circularWait?Math.abs(pred.entry.gammaDeg-gammaTarget)+dv*0.0002+Math.abs(ang)*0.7:dv+25*Math.abs(pred.entry.gammaDeg-gammaTarget)+15*Math.abs(ang);
       if(!best||score<best.score)best={dv,gammaDeg:pred.entry.gammaDeg,speedMps:pred.entry.speedMps,score,ang};
       if(!hiByAng[ang]||dv<hiByAng[ang].dv)hiByAng[ang]={dv};
      }else if(!pred.moonImpact&&
       (!loByAng[ang]||dv>loByAng[ang].dv))loByAng[ang]={dv};
     }
     /* Entry corridor is only ~2 m/s wide in TEI delta-v:
      * bisect between the highest non-entry and lowest entry
      * candidate for the target flight-path angle. Bisect
      * EVERY angle with a bracket, not only the grid winner's:
      * the grid steps over the corridor at most angles (300
      * m/s reads steep, 260 reads no-entry), so winner-only
      * bisection never priced the cheaper corridor at the
      * neighbouring angle (polish26 flagship: 293.6 m/s at
      * angle 0 vs the armed 302.0 at +0.15 rad). */
     for(const ang of angles){
      const lo=loByAng[ang],hi=hiByAng[ang];
      if(!lo||!hi||!(hi.dv>lo.dv))continue;
      let a=lo.dv,b=hi.dv;
      for(let i=0;i<(circularWait?14:9);i++){
       const dv=(a+b)/2;
       const pred=predictEarthReturnInto(s,earth,moon,dv,
        {toPerilune:!circularWait,burnAngle:ang},_retPredScr,_moonPred);
       if(pred.entry){
        const score=circularWait?Math.abs(pred.entry.gammaDeg-gammaTarget)+dv*0.0002+Math.abs(ang)*0.7:dv+25*Math.abs(pred.entry.gammaDeg-gammaTarget)+15*Math.abs(ang);
        if(!best||score<best.score)best={dv,gammaDeg:pred.entry.gammaDeg,speedMps:pred.entry.speedMps,score,ang};
        if(pred.entry.gammaDeg<gammaTarget)b=dv;else a=dv;
       }else a=dv;
      }
     }
     prop._retBest=best?{dv:best.dv,gammaDeg:best.gammaDeg,
      entrySpeedMps:best.speedMps,ang:best.ang||0}:null;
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
     /* But waiting is not free (lunar-shield deep-local-53):
      * the only window in 90 days was dv302/avail309, score
      * 1.03 at wait 4.6 d; the reserve gate rejected it, the
      * window closed by day 8, resonance/maintenance burns
      * then drained fuel 1,109->709 kg and shrank the orbit
      * a14.2->7.4 Mm, and no candidate ever armed. Before
      * waiting for a cheaper window, predict that one
      * exists: TEI at future perilunes (skip 2..10) at
      * avail-60. Arm the gated candidate now only when no
      * cheaper future entry is predicted; Stage E's early
      * 411/424 candidate still waits because its cheaper
      * window is real. Checked at most daily.
      * That probe was too weak to see a cheaper window: it
      * skipped the NEXT perilune (skip started at 2) and
      * tested one delta-v (avail-60) against a ~2 m/s-wide
      * entry corridor, so it reported "no cheaper future"
      * and armed 302 m/s while the next perilune priced
      * ~272-293 m/s. Probe skip 1..6 at best.dv-12 instead:
      * predicted perigee under 800 km there means the
      * corridor at that perilune sits at least ~7 m/s
      * cheaper (perigee moves ~160 km per m/s), worth one
      * orbit of waiting; anything higher is not evidence. */
     let noCheaperFuture=false;
     const teiGood=best?(circularWait?best.score<1.3:
      Math.abs(best.gammaDeg-gammaTarget)+
      Math.abs(best.ang||0)*0.7<0.6):false;
     /* moon218 arm quality vs priced need: browser moon217
      * armed the first corridor candidate at 434 m/s against
      * a ~250 m/s vis-viva TEI need (poor asymptote geometry
      * that perilune) and flew past Earth. A candidate more
      * than 110 m/s over need is geometry, not necessity:
      * probe future perilunes for a cheaper window before
      * arming it, exactly as for near-available candidates.
      * Bounded: after 14 days, or with no cheaper future
      * predicted, it arms anyway (warn-and-allow). */
     let teiNeedMps=null;
     if(best&&!circularWait&&epsM<0){
      const _aM=-muM/(2*epsM);
      const _hM=_crossInto(rMVec,vMVec,_guidHM);
      const _eM=norm(_eccInto(vMVec,_hM,muM,rM,rMVec,_guidEM));
      const _price=teiCapturePriceInto(
       {err:rMVec,vRelMoon:vMVec,dist:_aM*(1-_eM),
        moonDir:unit(moonVec),
        moonVelDir:unit(_subInto(moon.v||_guidZero,earth.v||_guidZero,_guidTmp2)),
        moonDist,moonVel:_subInto(moon.v||_guidZero,earth.v||_guidZero,_guidTmp3)},
       prop,0,{alreadyCaptured:true,periM:_aM*(1-_eM),
        apoM:_aM*(1+_eM)},_teiPriceScr);
      if(_price)teiNeedMps=_price.teiNeedMps;}
     const teiExpensive=best&&teiNeedMps!==null&&
      best.dv>teiNeedMps+110;
     if(prop._retDiag)prop._retDiag.teiNeedMps=teiNeedMps;
     if(best&&teiGood&&(best.dv>=avail-60||teiExpensive)&&
        s.elapsed-prop._retFirstWait<=14*86400){
      if(prop._retFutureCheckedAt===undefined||
         s.elapsed-prop._retFutureCheckedAt>86400){
       prop._retFutureCheckedAt=s.elapsed;
       prop._retNoCheaperFuture=true;
       const periodM=epsM<0?2*Math.PI*Math.sqrt(
        Math.pow(-muM/(2*epsM),3)/muM):42*3600;
       for(const skip of[1,2,3,4,6]){
        for(const ang of[best.ang||0,-0.15,0,0.15]){
         const pred=predictEarthReturnInto(s,earth,moon,best.dv-12,
          {toPerilune:true,burnAngle:ang,periluneSkip:skip,
           horizonS:skip*periodM+14*86400},_retPredScr,_moonPred);
         if(!pred.moonImpact&&pred.perigeeAltM<8e5){
          prop._retNoCheaperFuture=false;break;}
        }
        if(!prop._retNoCheaperFuture)break;
       }
      }
      noCheaperFuture=!!prop._retNoCheaperFuture;
     }
     if(best&&best.gammaDeg>-9.5&&best.gammaDeg<-3.5&&
        ((teiGood&&((best.dv<avail-60&&!teiExpensive)||
          noCheaperFuture))||
         s.elapsed-prop._retFirstWait>14*86400)){
      prop._teiDv=best.dv;prop._teiAngle=best.ang||0;
      if(circularWait){prop.guidancePhase='return-tei';
       startBurn(prop,'_tei');prop._teiLast=undefined;
       return _cmdUnitScaled(vMVec,1e6);}
      prop.guidancePhase='return-tei-armed';
      return _cmdZero();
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
      return _cmdZero();
     }
    }
    return _cmdZero();
   }
  }
  if(prop.guidancePhase==='return-tei'){
   const teiBurned=trackBurn(prop,'_tei');
   if(teiBurned>=(prop._teiDv||0)-0.001||prop.fuelKg<=0){ /* batch65 dry escape like return-correction: phase machine + entry bank still run dry */
    prop.guidancePhase='return-coast';prop._retCorrAt=undefined;
    return _cmdZero();
   }
   /* moon218 closed-loop TEI cutoff: the armed dv is a
    * prediction made hours earlier at apoapsis; flown
    * geometry drifts (browser moon217 armed 434 m/s and
    * flew past Earth onto a ~1 Mm ellipse). Re-predict
    * every 120 s: coast-from-now already in the entry
    * corridor -> cut off and keep the fuel for MCC;
    * remaining burn predicted far too steep -> cut off;
    * remaining burn predicted to miss high late in the
    * burn -> extend, bounded by a 40 m/s correction
    * reserve and 60 m/s total extension. */
   if(prop._teiCheckAt===undefined||
      s.elapsed-prop._teiCheckAt>120){
    prop._teiCheckAt=s.elapsed;
    const _mp=moonPredictor(earth,moon);
    const remain=Math.max(0,(prop._teiDv||0)-teiBurned);
    const coastNow=predictEarthReturnInto(s,earth,moon,0,
     {horizonS:18*86400},_retPredBase,_mp);
    const coastGamma=coastNow.entry?coastNow.entry.gammaDeg:null;
    /* Cutoff only once a real fraction has burned: at burn
     * start the 18-day coast prediction from a bound capture
     * orbit can read a perturbed-escape entry that the flown
     * ship never makes (synthetic capture probe: TEI cut at
     * dv=0, ship stayed at the Moon). */
    /* No corridor cutoff: saving the last ~2 m/s raised
     * perigee into a -4.37 deg skip-out (moon210); the
     * armed dv is the priced candidate, fly it. Only the
     * steep guard below may cut, late and confirmed. */
    const withRemain=predictEarthReturnInto(s,earth,moon,remain,
     {burnAngle:prop._teiAngle||0,horizonS:18*86400},
     _retPredScr,_mp);
    const remGamma=withRemain.entry?withRemain.entry.gammaDeg:null;
    if(teiBurned>0.7*(prop._teiDv||0)&&epsM>0&&
       remGamma!==null&&remGamma<-9.5&&
       withRemain.perigeeAltM<-2e5&&
       coastNow.perigeeAltM>-5e5){
     prop._teiCutoff='steep';
     prop.guidancePhase='return-coast';prop._retCorrAt=undefined;
     return _cmdZero();}
    prop._teiPred={coastGamma,
     remainGamma:remGamma,
     remainPerigeeKm:withRemain.perigeeAltM/1000};
   }
   const hTei=_crossInto(rMVec,vMVec,_guidHM);
   return _cmdUnitScaled(
    _rotateAxisInto(vMVec,hTei,prop._teiAngle||0,_guidTmp),1e6);
  }
  if(prop.guidancePhase==='return-coast'||prop.guidancePhase==='return-correction'){
   const earthAlt=r-bodies.earth[0];
   /* moon218: still bound in lunar orbit (false free-return
    * / early cutoff) — hand back to the TEI window search
    * instead of coasting at the Moon forever. */
   if(prop.guidancePhase==='return-coast'&&epsM<0&&
      shipMoonDist<4e7&&r>2e8){
    prop.guidancePhase='return-wait';return _cmdZero();}
   /* deep-local-93: inbound inside 20 Mm the entry is
    * committed and corrections are done (their gate is
    * r>50 Mm); shed entry mass above the parachute
    * envelope before the interface. No-op at nominal mass. */
   if(r<2e7&&vr<0)maybeVentForEntry(s);
   /* deep-local-41 owner deep-local-39 log: return from 174 km parking
    * entered 'earth-entry' immediately (alt<250 km, descending half of
    * every orbit), then never exited (exit needed alt>250 km) — ship
    * orbited 35 h sim in entry phase at applied warp ~20, frozen/
    * floating, chute buttons dead. Entry begins at the real entry
    * interface (~130 km) descending; above it this is return-coast. */
   if(earthAlt<130000&&vr<0){
    if(!s.returnVehicle)beginEarthReturn(s,1,prop.heatShield||'leo');
    if(s.returnVehicle){s.returnVehicle.massKg=prop.dryKg+prop.fuelKg;jettisonTrunk(s);}
    prop.guidancePhase='earth-entry';return _cmdZero();
   }
   if(prop.guidancePhase==='return-correction'){
    if(trackBurn(prop,'_retCorr')>=Math.abs(prop._retCorrDv||0)-0.001||
       prop.fuelKg<=0){
     prop.guidancePhase='return-coast';return _cmdZero();
    }
    if(prop._retCorrVec&&norm(prop._retCorrVec)>1e-9)
     return _cmdUnitScaled(prop._retCorrVec,1e6);
    return _cmdUnitScaled(vVec,Math.sign(prop._retCorrDv)*1e6);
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
   /* moon218 vector MCC solver (see returnCorrectionPlan):
    * any return coast — post-TEI, flyby, abort — re-prices
    * the corridor every 3 h once clear of lunar gravity
    * (50 Mm; Artemis MCC-1 flies ~8 h after TEI, leverage
    * is highest early and the burn is prediction-verified,
    * unlike the coarse unverified burns that wrecked a good
    * TEI in 2026-12-13). Burns when the priced vector lands
    * in the corridor, or moves perigee at least 25% of the
    * way there, or is the affordable partial of an
    * unaffordable plan (warn-and-allow, never block, never
    * coast unbounded with fuel aboard). */
   if(shipMoonDist>5e7&&r>2.5e7&&
      (prop._retCorrAt===undefined||s.elapsed-prop._retCorrAt>10800)){
    prop._retCorrAt=s.elapsed;
    const plan=returnCorrectionPlan(s,earth,moon,
     moonPredictor(earth,moon));
    prop._returnPlan=plan;
    prop._retPred=plan.baseGammaDeg!==null?
     {gammaDeg:plan.baseGammaDeg}:{perigeeAltM:plan.basePerigeeKm*1000};
    if(plan.mode==='free-return')prop._returnWarning=null;
    const baseErr=Math.abs(plan.basePerigeeKm-65);
    const planErr=Math.abs(plan.perigeeKm-65);
    const improves=planErr<baseErr*0.75||
     (vr<0&&planErr<baseErr); /*240 inbound far-miss partial burns its tranche now — deferring 12 h can pass perigee; cumulative cap below still guards*/
    /* No huge partial burn that still misses by tens of Mm:
     * leverage improves toward apoapsis/inbound, so defer
     * and re-price (overshoot probe burned 211 m/s to a
     * 15.8 Mm perigee and exhausted the tank). */
    if(plan.dvMps>=0.5&&prop.fuelKg>3&&
       (plan.mode==='correction-corridor'||
        (improves&&(plan.perigeeKm<3000||plan.dvMps<=40||
         (prop._retCorrTotalMps||0)<90)))&&
       !(plan.trim&&(prop._retTrimTotalMps||0)>=2.4)&&
       /* Hard cumulative cap: replans that keep pricing the
        * same 60 m/s after tranches mean predictor/flown
        * mismatch, not a corridor — stop spending (moon210
        * synthetic Moon: 200 m/s of tranches steepened a
        * good TEI entry to -74 deg). Small corridor trims
        * still allowed. Far-miss exception (browser
        * moon222): TEI left perigee ~7,400 km alt, three
        * 25 m/s tranches verifiably lowered it to ~3,400 km
        * (75 m/s total, 618 kg / ~168 m/s still aboard),
        * then this cap stranded the ship on an 11.7 d
        * ellipse with no entry at all — there is no good
        * entry to steepen when base perigee is thousands
        * of km high. While base perigee >1,000 km and each
        * priced tranche still improves it toward <3,000 km,
        * allow spending to 150 m/s cumulative. */
       !((prop._retCorrTotalMps||0)>=60&&
         !(plan.mode==='correction-corridor'&&
           plan.dvMps<=10)&&
         !(plan.basePerigeeKm>1000&&improves&&
           (plan.perigeeKm<6000||planErr<baseErr*0.6)&&
           (prop._retCorrTotalMps||0)<150)))
     return startReturnCorrection(s,plan);
    if(!plan.affordable&&plan.neededMps>0)
     prop._returnWarning='Return correction needs '+
      Math.round(plan.neededMps)+' m/s, available '+
      Math.round(plan.availMps)+
      ' m/s — physics decides.';
    prop._retCorrAt=s.elapsed+32400; /* deferred: 12 h re-price */
   }
   return _cmdZero();
  }
  if(prop.guidancePhase==='earth-entry'){
   if(r-bodies.earth[0]>150000&&vr>0){prop.guidancePhase='return-coast';
    /* Flight-route audit: entryBankDeg latched from the first
     * entry's gamma flew the second entry too — a skip-out
     * re-enters at a different gamma and needs its own latch.
     * Shield damage/heat correctly persist; only the bank
     * latch resets. Manual bank is the owner's, untouched. */
    if(s.returnVehicle)s.returnVehicle.entryBankDeg=undefined;
    return _cmdZero();} /* deep-local-41 skip-out/still-orbiting: re-arm return, never orbit in entry phase */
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
    if(rv.entryBankDeg===undefined&&v>9000&&altM<122000){
     rv.entryBankDeg=Math.max(0,Math.min(105,65+(gammaDeg+6.3)*65));
     rv.entryGammaDeg302=Math.round(gammaDeg*100)/100; /*root302 peakG corridor truth*/
     rv.entryAltM302=Math.round(altM);rv.entrySpeedMps302=Math.round(v);}
    if(v<3500)rv.bankCommandRad=0;
    else{
     let bankDeg=rv.entryBankDeg===undefined?(v>9000?65:30):rv.entryBankDeg; /* deep-local-137 LEO bank class, not lunar default */
     if(rv.fromMars&&v>7400&&gammaDeg>-4)bankDeg=Math.max(bankDeg,100);
     if(s.load>5.8)bankDeg=Math.max(0,bankDeg-(s.load-5.8)*60);
     if(gammaDeg>-1.5&&v>6500&&altM>55000)
      bankDeg=Math.min(120,bankDeg+50);
     rv.bankCommandRad=bankDeg*Math.PI/180;
    }
   }
   return _cmdZero();
  }
  return _cmdZero();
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
  * the planes. Phasing apoapsis is ~100,000 km altitude (Stage E remeasured: 140k capture fuel 970 kg/TEI never armed, 100k capture 1,472 kg) —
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
 const _moonVelVec=_subInto(moon.v||_guidZero,earth.v||_guidZero,_guidMoonVel);
 const _moonNormal=norm(_moonVelVec)>1?
  _unitInto(_crossInto(moonVec,_moonVelVec,_guidTmp),_guidMoonNormal):null;
 const _shipNormal=_unitInto(h,_guidShipNormal);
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
 if(!prop.guidancePhase||(prop.guidancePhase==='parking'&&prop.destinationId==='moon')){prop.guidancePhase= /* deep-local-200: recover a parking phase carried into Moon guidance */
   eps>=epsTarget?'transfer':rApo>bodies.earth[0]+(prop.lunarOrbitAltKm>0?1.15e8:1e8)?'phasing':'departure'; /* Stage E circular capture needs 115k phasing apo */
  if(prop.guidancePhase==='phasing')prop._phasingSince=s.elapsed;} /* deep-local-88 phasing timer resets on every entry (below) */
 if(prop._departureProgress){const _dp=prop._departureProgress;
  _dp.phase=prop.guidancePhase;
  _dp.apoAltKm=Number.isFinite(rApo)?Math.max(0,(rApo-bodies.earth[0])/1000):null;
  _dp.targetApoKm=100000;_dp.planeDeg=_planeAngle*180/Math.PI;
  _dp.usedDvMps=prop.usedDeltaVMps||0;}
 else prop._departureProgress={phase:prop.guidancePhase,apoAltKm:Number.isFinite(rApo)?Math.max(0,(rApo-bodies.earth[0])/1000):null,targetApoKm:100000,planeDeg:_planeAngle*180/Math.PI,usedDvMps:prop.usedDeltaVMps||0};
 if(prop.guidancePhase==='departure'){
  /* Enter phasing at the 140,000 km apoapsis (see optimum
   * note above; 20,000 kg proof at higher apoapsis: perigee
   * decayed into Earth at 246,000 km with 495 kg left). */
  if(rApo>bodies.earth[0]+(prop.lunarOrbitAltKm>0?1.15e8:1e8)){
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
      prop.fuelKg>250)return maintenanceCmd(prop,s,vVec)||_cmdZero();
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
   if(_planeAngle>0.61&&rApo<bodies.earth[0]+2e7){prop._planeWait=true;if(prop._planeWaitSince===undefined)prop._planeWaitSince=s.elapsed;prop._planeWaitS=s.elapsed-prop._planeWaitSince;prop._planeWaitInfeasible=prop._planeWaitS>2*86400; /* deep-local-135 bounded wait, declared infeasible, parking maintained */ if(rPeri<bodies.earth[0]+260000&&prop.fuelKg>250)return parkingMaintenanceCmd(s,earth);return _cmdZero();} prop._planeWait=false;prop._planeWaitSince=undefined;prop._planeWaitInfeasible=false;
   const nodeArc=!_moonNormal||_planeAngle<=0.05||
    Math.abs(_dotUnit(rVec,_moonNormal))<0.15; /* takeover-8 */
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
     const nodeDir=_unitInto(
      _crossInto(_shipNormal,_moonNormal,_guidTmp),_guidTmp);
     const _sgn=dot(nodeDir,rVec)<0?-1:1; /* retained: fresh copy */
     prop._apsisDir=[nodeDir[0]*_sgn,nodeDir[1]*_sgn,nodeDir[2]*_sgn];
    }else prop._apsisDir=unit(rVec); /* retained: fresh */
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
   if(e>(_planeAngle>0.05?0.01:0.03)){
    if(prop._apsisDir)_unitInto(eVec,prop._apsisDir);
    else prop._apsisDir=unit(eVec);}
   const apsisArc=e>=0.1||
    _dotUnit(rVec,prop._apsisDir)>Math.cos(0.8);
   if(nodeArc&&perigeeSide&&apsisArc&&
      (perigeeBurnNow(e,cosNu,rPeri,vr)||
       (_planeAngle>0.05&&e>=0.1&&r<3e7&&cosNu>0.5))){
    prop._depLastBurnAt=s.elapsed;
    return _cmdUnitScaled(vVec,1e6); // perigee/node burn, prograde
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
   if(prop._depWatchdogUntil!==undefined&&s.elapsed<prop._depWatchdogUntil&&(_planeAngle<=0.61||(nodeArc&&apsisArc&&perigeeSide))&& /* deep-local-110 watchdog node-gated: off-node spiral wasted 624m/s plane52.9 */
      prop.fuelKg>0&&rApo<bodies.earth[0]+1.4e8&&r<3e7&&vr>=-200&&cosNu>0.5){ /* deep-local-46 watchdog perigee-only: off-perigee sustained burns spiralled circularly and drained Moon fuel (owner apo50k dry) */
    prop._depLastBurnAt=s.elapsed;
    return _cmdUnitScaled(vVec,1e6);
   }
   if(s.elapsed-prop._depLastBurnAt>10000&&(_planeAngle<=0.61||(nodeArc&&apsisArc&&perigeeSide))&&prop.fuelKg>0&& /* deep-local-51/110 watchdog node+apsis gated */
      rApo<bodies.earth[0]+1.4e8&&r<3e7&&vr>=-200&&cosNu>0.5){
    prop._depWatchdogUntil=s.elapsed+600;
    prop._depLastBurnAt=s.elapsed;
    return _cmdUnitScaled(vVec,1e6);
   }
   return _cmdZero();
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
     prop._phaseAdjustLast=undefined;return _cmdZero();}
    prop._phaseAdjustLast=s.elapsed;
    if(trackBurn(prop,'_phaseAdjust')>=Math.abs(prop._phaseAdjustDv)-0.001)
     prop._phaseAdjustDv=0;
    else return _cmdUnitScaled(vVec,Math.sign(prop._phaseAdjustDv)*1e6);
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
    if(trackBurn(prop,'_align')>=(prop._alignDv||60)-0.001)prop._alignDir=null; /* deep-local-47 align cap = geometric need, no 60m/s overshoot */
    else return _cmdMul(prop._alignDir,1e6);
   }
   const _rOff=moonNormal?Math.asin(Math.min(1,Math.abs(_dotUnit(rVec,moonNormal)))):0; /* deep-local-52 apo align futility floor: plane cannot go below radius off-plane angle */
   /* moon202 per-pass align budget: the single-point futility
    * floor is beaten by distributing the burn over the
    * apoapsis arc (radius direction rotates during the burn;
    * proof: aligned-plane run plane 5.1->2.18 deg with repeated
    * chunks, stuck 2.95 deg with one capped burn). So re-search
    * in 60 m/s chunks within the pass, bounded by a geometric
    * budget (need + 60, max 300) instead of the old unbounded
    * re-arm that stacked ~321 m/s in <1 h (moon201). Budget
    * resets after leaving the apoapsis region (below). */
   if(moonNormal&&planeAngle>0.05&&r>0.9*rApo&&
      cosNu<-Math.cos(0.15)&&prop.fuelKg>700&&eps<0&& /* moon201: 2,000 kg reserve gate deadlocked phasing forever (plane 6-7 deg > 2.86 deg final gate, fuel 1,806-1,928 kg, no align/final/capture ever); reserve is moot if final never opens, same 700 kg floor as perigee maintenance below */
      !prop._alignChecked){
    /* moon202: no _rOff futility pre-gate — it blocked every
     * later apoapsis pass once plane reached the floor, even as
     * lunar perturbation swung geometry back into reach. The
     * candidate score threshold below is the futility test. */
    if(!(prop._alignPassBudget>0))prop._alignPassBudget=
     Math.min(300,Math.max(120,2*norm(vVec)*Math.sin(planeAngle/2)+60));
    /* moon202 chunk sized to geometric need: a fixed 60 m/s
     * chunk at apoapsis speed overshoots a ~3 deg residual
     * plane (rotation 60/470 rad = 7.3 deg) and the score
     * rejects every candidate, deadlocking at 2.95 deg. */
    const alignChunk=Math.min(60,Math.max(15,
     2*norm(vVec)*Math.sin(planeAngle/2)));
    const score=(dvVec)=>{
     /* Osculating elements immediately after the candidate
      * burn: scoring one period later drowned the burn's
      * effect in lunar-perturbation swing (proof: no candidate
      * ever beat base by the threshold, alignment never fired). */
     const vv=_guidTmp4,hh=_guidTmp5,ev=_guidTmp6;
     vv[0]=vVec[0]+dvVec[0];vv[1]=vVec[1]+dvVec[1];
     vv[2]=vVec[2]+dvVec[2];
     _crossInto(rVec,vv,hh);
     _eccInto(vv,hh,mu,r,rVec,ev);
     const d=Math.max(-1,Math.min(1,_dotUnit(hh,moonNormal)));
     const apoOff=norm(ev)>1e-6?
      Math.abs(_dotUnit(ev,moonNormal)):0;
     return Math.acos(d)+0.05*apoOff; /* batch55: apoOff weight stalled alignment at 4.35deg residual, mutually unreachable with final gate */
    };
    const base=score(_guidZero);
    let bestDir=null,bestScore=base,bestBasis=null;
    const cands=_guidCand; /* pooled; winner copied fresh below */
    cands[0][0]=shipNormal[0];cands[0][1]=shipNormal[1];
    cands[0][2]=shipNormal[2];
    cands[1][0]=shipNormal[0]*-1;cands[1][1]=shipNormal[1]*-1;
    cands[1][2]=shipNormal[2]*-1;
    _unitInto(rVec,cands[2]);
    cands[3][0]=cands[2][0]*-1;cands[3][1]=cands[2][1]*-1;
    cands[3][2]=cands[2][2]*-1;
    _unitInto(vVec,cands[4]);
    cands[5][0]=cands[4][0]*-1;cands[5][1]=cands[4][1]*-1;
    cands[5][2]=cands[4][2]*-1;
    for(let idx=0;idx<6;idx++){const dir=cands[idx];
     const _sd=_guidTmp; /* mul(dir,chunk), consumed by score */
     _sd[0]=dir[0]*alignChunk;_sd[1]=dir[1]*alignChunk;_sd[2]=dir[2]*alignChunk;
     const sc=score(_sd);
     if(sc<bestScore-0.002){bestScore=sc;bestDir=dir;bestBasis=idx;} /* batch55 */
    }
    prop._alignScore=bestScore;prop._alignBase=base;
    /* moon220 stall diagnostic: candidate search rejecting every
     * burn at plane>final gate is the apoapsis off-plane futility
     * floor (plane cannot go below _rOff by rotating velocity
     * around the radius; radial/prograde candidates score ~base
     * at the floor). Price it instead of coasting silent for
     * weeks: floor, final gate, align dv still needed, avail.
     * No burn change — physics/warn-and-allow unchanged. */
    if(!bestDir&&planeAngle>0.05){
     prop._phasingWarning='plane '+(planeAngle*180/Math.PI).toFixed(1)+
      '° stuck at apoapsis off-plane floor '+(_rOff*180/Math.PI).toFixed(1)+
      '° — apoapsis alignment cannot close it, final gate 2.9° '+
      'never opens, node alignment unaffordable at this radius/fuel; '+
      'avail '+Math.round(availDvMps(prop,prop.fuelKg))+
      ' m/s, no proven capture from this plane (return or wait '+
      'for geometry; physics decides)';
     if(prop._departureProgress)
      prop._departureProgress.warning=prop._phasingWarning;
    }
    if(bestDir){prop._alignDir=[bestDir[0],bestDir[1],bestDir[2]];
     prop._alignDv=Math.min(alignChunk,prop._alignPassBudget);
     prop._alignPassBudget-=prop._alignDv;
     if(prop._alignPassBudget<=0)prop._alignChecked=true;
     startBurn(prop,'_align');
     prop._alignLast=undefined;return _cmdMul(bestDir,1e6);}
    prop._alignChecked=true;prop._alignPassBudget=0;
   }
   /* moon202 re-arm bug: resetting the apoapsis latch on
    * _rOff>0.05 re-armed the search repeatedly inside the same
    * apoapsis pass exactly when apoapsis sat off-plane
    * (rOff 6.8 deg > 0.05 rad), stacking 60 m/s burns to
    * ~321 m/s in <1 h. Apoapsis latch now resets only after
    * leaving the apoapsis region; node latch resets only after
    * leaving the node crossing. */
   if(planeAngle<=0.05){prop._phasingWarning=null;
    if(prop._departureProgress)prop._departureProgress.warning=null;}
   if(r<0.75*rApo){prop._alignChecked=false;prop._alignPassBudget=0;}
   if(_rOff>0.05)prop._forcedAlignChecked=false;
   /* deep-local-29 phasing anti-stall: owner deep-local-28 plane
    * 5.0deg, apo 210k, dv 3304, last burn 1.74M s ago, T+34d loop.
    * Candidate search can reject every 60 m/s burn (score threshold)
    * forever. After 5 d in phasing with plane >2.9deg, force the
    * geometric plane rotation at apoapsis: steer velocity toward
    * its Moon-plane projection, 60 m/s per pass, real fuel. */
   /* moon202 node-crossing align: apoapsis align cannot rotate
    * the plane below the apoapsis radius off-plane angle
    * (futility floor, moon201 plane stuck 6.8 deg > 2.86 deg
    * final gate). At a node crossing the radius lies IN the
    * Moon plane, so rotating velocity to its Moon-plane
    * projection (same speed, same energy) can close the whole
    * plane angle. Cost is 2*v*sin(plane/2): only affordable at
    * large radius / low speed, so gate on affordability — a low
    * node crossing at ~7 km/s would need ~860 m/s for 6.8 deg
    * and must NOT burn capture fuel trying. Residual-plane
    * crossings at v~4,000 m/s are the proven gate-opener
    * (plane 2.95->2.15 deg for 60 m/s, moon201 aligned run;
    * apoapsis search score-rejects at its futility floor).
    * Cap sized to reach 2.0 deg plane, max 240 m/s per
    * crossing, latched per crossing above. */
   if(moonNormal&&_rOff<0.02&&r>2e7){prop._nodeGateSeen=(prop._nodeGateSeen||0)+1;
    prop._nodeGateV=Math.round(norm(vVec));prop._nodeGatePlaneDeg=Math.round(planeAngle*180/Math.PI*100)/100;
    prop._nodeGateForced=!!prop._forcedAlignChecked;}
   if(moonNormal&&planeAngle>0.05&&_rOff<0.02&&r>2e7&&
      /* affordability: cheap geometry (v<=2,500) or the cap to
       * reach 2.0 deg plane is <=100 m/s (residual gate-opener
       * at v~5,300, plane 3 deg: ~94 m/s; plane 6.8 at v~7,300
       * prices ~611 and stays blocked) */
      (norm(vVec)<=2500||2*norm(vVec)*
       Math.sin(Math.max(0,planeAngle-0.035)/2)<=100||
       prop.fuelKg>2500)&& /* surplus fuel: 60 m/s node chunks
       below; plane 3.77 deg stuck at futility floor with
       4,128 kg aboard in the 20 deg chain proof */
      /* moon202 order: apoapsis align first (lowest speed);
       * node align owns the residual under the futility floor.
       * Firing node align at plane 20.9 deg before apoapsis
       * cost 323 m/s where apoapsis-first + node residual
       * prices ~220. Stuck geometry (>5 d phasing, apoapsis
       * search rejecting) still gets node align at any plane. */
      (planeAngle<=0.15||s.elapsed-(prop._phasingSince??s.elapsed)>5*86400)&&
      prop.fuelKg>700&&eps<0&&!prop._alignDir&&!prop._forcedAlignChecked){ /* moon201 forced-align same anti-deadlock floor */
    const vMag=norm(vVec),
     proj=_awayInto(vVec,moonNormal,1,_guidTmp); /* dot/(1*1) == dot */
    prop._forcedAlignChecked=true;if(norm(proj)>1){
     const desired=_guidTmp2,dv=_guidTmp3,_pk=1/Math.max(1e-20,norm(proj));
     desired[0]=(proj[0]*_pk)*vMag;desired[1]=(proj[1]*_pk)*vMag;
     desired[2]=(proj[2]*_pk)*vMag;
     _subInto(desired,vVec,dv);
     if(norm(dv)>1){prop._alignDir=unit(dv);
      prop._alignDv=Math.min(240,norm(dv),Math.max(60,
       2*vMag*Math.sin(Math.max(0,planeAngle-0.035)/2)));
      if(vMag>2500&&prop._alignDv>100)prop._alignDv=60;
      prop._nodeAlignRkm=Math.round(r/1000);prop._nodeAlignVMps=Math.round(vMag);
      prop._nodeAlignPlannedDv=(prop._nodeAlignPlannedDv||0)+prop._alignDv;
      startBurn(prop,'_align');prop._alignLast=undefined;prop._depLastBurnAt=s.elapsed;return _cmdMul(prop._alignDir,1e6);}}
   }
   /* Perigee maintenance: lunar perturbation decays perigee
    * over successive phasing orbits; a prograde burn at
    * apoapsis raises it cheaply. Keep final-burn fuel.
    * deep-local-52 raised this gate to fuel>2000 to protect
    * the capture reserve, but maintenance is the anti-impact
    * burn, not discretionary alignment: on the 20,000 kg
    * departure proof fuel was 1,156 kg in phasing, the gate
    * blocked maintenance and perigee decayed to 98 km
    * altitude. A capture reserve is moot if the ship grazes
    * the atmosphere first. Restored to the proven 700 kg
    * floor (perigee held at the 200 km parking altitude,
    * same total delta-v); alignment burns kept their
    * 2,000 kg reserve gate until moon201 (see above). */
   if(r<0.75*rApo)prop._apoMaintArc=false; /* moon217 */
   if(rPeri<bodies.earth[0]+350000&&cosNu<-Math.cos(0.5)&&
      prop.fuelKg>700){const _mc=apoMaintCmd(prop,vVec,shipMoonDist);
    if(_mc)return _mc;}
   if(r<2e7&&vr<0&&!prop._phaseChecked){
    prop._phaseChecked=true;
    const _moonPred=moonPredictor(earth,moon);
    /* moon213: same 24 d horizon the adjust search prices
     * with — the multi-pass final burn (~10 d) plus transfer
     * leg (~5 d) overran the 16 d default, so the arming
     * sample could be a horizon-truncated approach. */
    const pred=predictMoonApproachInto(s,earth,moon,true,0,
     {horizonS:24*86400},_moonBestBase,_moonPred);
    prop._phaseMissKm=pred.dist/1000;
    prop._phaseMissAsOfS=s.elapsed; /* root291 stamp */
    const periAngle=(pred.err&&pred.moonDir&&pred.dist>0)?
     Math.acos(Math.max(-1,Math.min(1,
      -_dotUnit(pred.err,pred.moonDir)))):0;
    prop._phasePeriAngleDeg=periAngle*180/Math.PI;
    /* moon217 margin-priced arming: miss distance alone armed
     * windows that captured under the return burn (190 m/s).
     * Arm only when the priced capture avail clears the floor,
     * unless avail itself is under ~500 (floor unreachable). */
    prop._predCaptureAvailMps=predCaptureAvailMps(prop,pred,
     pred.fuelUsedKg);
    const _marginOk=!captureMarginFloorApplies(prop)||
     prop._predCaptureAvailMps>=CAPTURE_MARGIN_FLOOR_MPS||
     availDvMps(prop,prop.fuelKg)<500;
    if(pred.dist<3e7&&planeAngle<=0.05&&_marginOk) /* deep-local-51 tighter final window */prop.guidancePhase='final'; /* deep-local-30: owner plane11.9 apo386k dv3882 fuel0 — final perigee burns spent all fuel raising apoapsis while plane never aligned. No final until plane <=2.9deg; phasing alignment owns fuel first. */
    else if(prop._phaseAdjustFinalAt!==undefined&&
     s.elapsed>prop._phaseAdjustFinalAt+
      2*Math.PI*Math.sqrt(a*a*a/mu)){
     prop._phaseAdjustFinalAt=undefined; /* moon211: verified
      * window passed unentered (pred drifted >50 Mm); a stale
      * arm must not fire final on a later unrelated sample */
    }
    else if(prop._phaseAdjustFinalAt!==undefined&&
     s.elapsed>=prop._phaseAdjustFinalAt-0.6*2*Math.PI*Math.sqrt(a*a*a/mu)&&
     pred.dist<5e7&&planeAngle<=0.05&&_marginOk){ /* moon217 */
     /* moon211 plan-armed final: the adjust search priced this
      * exact final start by full propagation (miss<30 Mm);
      * re-gating entry on a fresh <30 Mm sample discarded
      * verified windows when predictor/flown drift (Moon
      * Kepler vs ephemeris) moved the sample to 30-50 Mm,
      * and phasing sampled on for months. Enter final on
      * the verified plan inside 50 Mm; transfer correction
      * prices the residual, physics decides. */
     prop.guidancePhase='final';prop._phaseAdjustFinalAt=undefined;
    }
    else if(prop.fuelKg>1750&&planeAngle<=0.05&&eps<0&& /* deep-local-52 phase-adjust only inside final plane gate, reserve preserved */
     /* Period-adjust when stuck, not after 60 days (M14):
      * 30 days in phasing without a final-burn window is
      * stuck (passive Moon-phase sampling steps ~32 deg/
      * orbit and is not closing); search at most once per
      * period thereafter. Earlier triggers burned ~1 t in
      * proof to save two days — a closing geometry should
      * be left alone. */
     s.elapsed-(prop._phasingSince??s.elapsed)>(planeAngle>0.05?5:pred.dist>5e7?2:5)*86400 /* deep-local-51 early period-adjust burned capture fuel; proven timing restored */&& /* deep-local-35: owner plane1.0 apo138866 dv3222 lastBurn163715 — aligned phasing waited 30 d before period-adjust, infinite Earth loop. Search after 2 d when miss is large, 5 d otherwise; burn only if prediction improves (below). */
     s.elapsed-(prop._phaseAdjustSearchAt??-Infinity)>
      2*Math.PI*Math.sqrt(a*a*a/mu)){
     prop._phaseAdjustSearchAt=s.elapsed;
     const period=2*Math.PI*Math.sqrt(a*a*a/mu);
     let bestDv=0,bestDist=pred.dist,bestScore=Infinity,
      bestTotalKg=Infinity,bestOrbits=1,bestCaptureAvail=-Infinity;
     /* A positive adjust must not itself reach final-burn
      * energy: that crosses phasing->transfer at once,
      * bypassing the final window, while the search priced
      * a final burn 1-2 orbits later (deep-local-53 proof:
      * adjust burns entered transfer at 242/260 Mm predicted
      * miss). Cap prograde adjust 10 m/s under final energy
      * at perigee, where the flown adjust burn applies
      * (moon211: was priced at the inbound check radius). */
     const vPeri=Math.sqrt(Math.max(0,mu*(2/rPeri-1/a)));
     const dvFinalCap=Math.sqrt(Math.max(0,
      2*(epsTarget+mu/rPeri)))-vPeri-10;
     /* moon211: candidates fly the finite perigee adjust
      * burn + maintenance + final burns in the predictor
      * (adjustDv), so fuelUsedKg prices the whole plan.
      * Coarse grid then refine around the best: miss moves
      * ~900 km per 1 m/s of perigee adjust, so the old
      * 15-25 m/s grid steps jumped over the <30 Mm window. */
     const tryAdjust=(dv,orbits)=>{
      if(dv>dvFinalCap||dv===0)return;
      const m=predictMoonApproachInto(s,earth,moon,true,0,
       {finalDelayS:Math.max(0,orbits*period-3600),
        horizonS:24*86400,adjustDv:dv},_moonBestCand,_moonPred);
      /* Price adjust + final together (deep-local-53):
       * miss-only scoring chose retrograde adjusts that
       * cost fuel AND lowered phasing apoapsis, raising the
       * final burn; capture avail fell under TEI need. Among
       * closing candidates pick cheapest total fuel, miss as
       * a small penalty. */
      const totalKg=m.fuelUsedKg||0;
      const score=totalKg+m.dist/2e4; /* moon211: miss penalty was 1 kg per 100 km; a 17.6 Mm window scored cheap, flew, and capture failed at 18.7 Mm perilune */
      if(m.dist<3e7&&score<bestScore){
       bestScore=score;bestDist=m.dist;bestDv=dv;
       bestTotalKg=totalKg;bestOrbits=orbits;
       bestCaptureAvail=predCaptureAvailMps(prop,m,totalKg);}
     };
     for(const dv of(prop.fuelKg>1400?
       [-80,-64,-48,-40,-32,-24,-16,-8,-4,4,8,16,24,32,40,48,64,80]:
       [-15,-8,-4,4,8,15]))
      for(const orbits of[1,2])tryAdjust(dv,orbits);
     if(bestDv!==0)
      for(const off of[-12,-8,-4,-2,2,4,8,12])
       tryAdjust(bestDv+off,bestOrbits);
     prop._phaseAdjustMissKm=bestDist/1000;
     prop._phaseAdjustTotalKg=bestTotalKg;
     prop._phaseAdjustCaptureAvailMps=bestCaptureAvail; /* moon217 */
     /* root291: stamp priced diagnostics with as-of phase/
      * elapsed; they freeze at final arming and must never
      * read as live miss beside a real perilune. */
     prop._phaseAdjustAsOfS=s.elapsed;
     prop._phaseAdjustAsOfPhase=prop.guidancePhase;
     /* Gate: only fly adjust that actually closes intercept,
      * priced against the capture+TEI reserve it must leave
      * (~2,100 kg: capture, TEI, correction at this mass),
      * not against the no-adjust prediction — at the real
      * epoch that prediction impacts Earth in-model, its
      * partial fuelUsedKg underpriced waiting, and closing
      * candidates were rejected for months (moon211). */
     /* moon222: the 15 Mm adjust gate was inconsistent with
      * the 30 Mm direct-final arm below it. Browser moon222
      * (feasible night window, plane 1.1 deg) phased 54 d at
      * dvUsed 25, direct-armed final, aborted on re-verify
      * after 76 m/s, then phased another 27 d: adjust
      * candidates in the 15-30 Mm band with priced capture
      * avail 386-459 m/s were rejected solely for exceeding
      * 15 Mm (headless browser-geometry ellipse apo r121,130
      * km/peri 600 km/plane 1.1: candidates 23.4 Mm/323,
      * 26.5 Mm/459, 21.7 Mm/453 all rejected, direct final
      * armed at 25.1 Mm on d50). A priced adjust plan is at
      * least as verified as the direct arm, so the light-kit
      * branch accepts the 15-30 Mm band when predicted
      * capture avail clears the 300 m/s floor by 75 m/s of
      * predictor-drift buffer. Heavy Dragon-alone geometry
      * keeps the proven 15 Mm gate bit-identical. */
     if(bestDv!==0&&(bestDist<1.5e7||
        (captureMarginFloorApplies(prop)&&bestDist<3e7&&
         bestCaptureAvail>=CAPTURE_MARGIN_FLOOR_MPS+75))&&
        bestDist<pred.dist*0.8&& /* moon211 capture-feasible window only; wider windows wait for a better sample */
        bestTotalKg<prop.fuelKg-2100&&
        (!captureMarginFloorApplies(prop)|| /* moon217 */
         bestCaptureAvail>=CAPTURE_MARGIN_FLOOR_MPS||
         availDvMps(prop,prop.fuelKg)<500)){
      prop._phaseAdjustDv=bestDv;startBurn(prop,'_phaseAdjust');
      prop._phaseAdjustLast=undefined;
      prop._phaseAdjustFinalAt=s.elapsed+bestOrbits*period-3600;
      prop._phaseAdjustOrbits=bestOrbits;
     }
    }
   }
   if(r>3e7)prop._phaseChecked=false;
   if(prop.guidancePhase==='phasing')return _cmdZero();
  }
 }
 if(prop.guidancePhase==='final'){
  /* moon211: plane abort is a perigee decision, not an
   * apoapsis one. Plane drifts during the multi-pass final
   * burn (Moon-plane motion + perturbation: 1.67->2.87 deg
   * on the 20 deg chain); aborting at r=338 Mm kicked the
   * ship to phasing/arrival/rephase and drained capture
   * fuel. Once transfer energy is reached go transfer;
   * abort to phasing only near perigee, where final was
   * entered and alignment can still own the fuel. */
  if(eps<epsTarget&&_planeAngle>0.05&&r<3e7){prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;return _cmdZero();} /* deep-local-30 plane gate */
  /* moon213 closed-loop final: arming was a single inbound
   * sample, then final burned every perigee arc to transfer
   * energy with no re-check — any predictor/flown divergence
   * (thrust cap, cadence, other-body gravity, pass-count
   * flip) slipped arrival by ~a period, transfer correction
   * cannot close a >100 Mm miss, and the ship paid the full
   * final burn + missed intercept + rephase (browser
   * moon212 capture d68.2). Re-verify at each inbound check
   * (same cadence/latch as phasing) with the same predictor
   * that armed it: predicted miss beyond the 50 Mm plan-arm
   * bound aborts back to phasing before the next perigee
   * burn, _phasingSince kept so the period-adjust search is
   * immediately eligible at the next check. Fixture final
   * probes stay 5.6-12.2 Mm, far inside the bound. */
  if(eps<epsTarget&&r<2e7&&vr<0&&!prop._phaseChecked){
   prop._phaseChecked=true;
   const _finalPred=predictMoonApproachInto(s,earth,moon,true,0,
    {horizonS:24*86400},_moonBestBase,moonPredictor(earth,moon));
   prop._finalMissKm=_finalPred.dist/1000;
   prop._finalMissAsOfS=s.elapsed; /* root291 stamp */
   /* moon217 margin re-verify: a window whose priced capture
    * avail is under the floor is aborted before the next
    * perigee burn, same as a missed intercept — committing to
    * it is how run 3 captured at 190 m/s. Escape when avail
    * itself is under ~500 (floor unreachable, best effort). */
   prop._predCaptureAvailMps=predCaptureAvailMps(prop,_finalPred,
    _finalPred.fuelUsedKg);
   if(_finalPred.dist>5e7||
      (captureMarginFloorApplies(prop)&&
       prop._predCaptureAvailMps<CAPTURE_MARGIN_FLOOR_MPS&&
       availDvMps(prop,prop.fuelKg)>=500)){
    prop.guidancePhase='phasing';
    prop._phaseAdjustFinalAt=undefined;
    prop._finalAborts=(prop._finalAborts||0)+1;
    if(prop._phasingSince===undefined)prop._phasingSince=s.elapsed;
    return _cmdZero();
   }
  }
  if(r>3e7)prop._phaseChecked=false;
  if(r<0.75*rApo)prop._apoMaintArc=false; /* moon217 */
  if(rPeri<bodies.earth[0]+350000&&r>0.9*rApo&&cosNu<-0.877){
   const _mc=apoMaintCmd(prop,vVec,shipMoonDist); /* moon217 budget+Moon guard; batch65 apoapsis arc only; moon211: the old r<6e7 cap made this unreachable at phasing apoapsis (~131 Mm > 60 Mm cap, 0.9*rApo alone exceeds it), so final-burn perigee decayed into Earth (clone impact d12.4) while phasing maintenance (no r cap) had held it */
   if(_mc)return _mc;}
  /* moon217 encounter-leg handoff: apoapsis in the Moon's
   * distance band outbound is the transfer leg whether or not
   * the pass-count-quantised final burn reached epsTarget to
   * the last few m/s. Staying in 'final' there meant no
   * transfer corrections and maintenance burns through the
   * approach (moon216 run 3 capture 190 vs 453 m/s). Transfer
   * corrections aim the perilune; missed-intercept rephase
   * still protects a leg that does not meet the Moon. */
  if(eps>=epsTarget||(captureMarginFloorApplies(prop)&&
      eps<0&&rApo>=0.9*moonDist&&vr>0&&shipMoonDist<1.8e8)){
   prop.guidancePhase='transfer';prop._directFinal=false;}
  else if(prop._directFinal){
   /* root291: 1.6 kN Dragon cannot add the ~210 m/s S2
    * shortfall inside one perigee arc (arc cap ~85 m/s/pass,
    * passes days apart as period grows — that split IS the
    * weeks loop). Burn continuously prograde outbound;
    * Oberth loss vs perigee-only is priced by physics and
    * the transfer correction search aims the perilune.
    * Caps: 450 m/s or apoapsis passage short of energy ->
    * fall back to proven phasing, never strand the ship. */
   if(vr>0&&r<1.8e8&&trackBurn(prop,'_directFinal')<450)
    return _cmdUnitScaled(vVec,1e6);
   prop._directFinal=false;prop._directFinalFailedS=s.elapsed;
   prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;
   return _cmdZero();
  }
  else if(perigeeBurnNow(e,cosNu,rPeri,vr))
    return _cmdUnitScaled(vVec,1e6);
  else return _cmdZero();
 }
 if(prop.guidancePhase==='transfer'){
  if(prop._transferAt===undefined){prop._transferAt=s.elapsed;
   prop._corrTotalDv=0; /* moon217 per-transfer correction ledger */}
  if(shipMoonDist<1e8)prop.guidancePhase='arrival';
  else if(eps>=0&&vr>0){return _cmdUnitScaled(vVec,-1e6);} /* batch54: overshoot past Moon recaptures Earth energy, fuel decides; was coast forever at 5.99M km */
  else{
   /* Periapsis guard on a perturbed return leg. */
   if(rPeri<bodies.earth[0]+170000&&r<6e7&&vr<0)
     return _cmdUnitScaled(vVec,1e6);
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
    const _moonPred=moonPredictor(earth,moon);
    const base=predictMoonApproachInto(s,earth,moon,false,0,null,_moonBestBase,_moonPred);
    prop._corrBaseKm=base.dist/1000;
    /* Aim perilune for the chosen lunar orbit: elliptical
     * capture aims a 3,000 km centre miss; a circular target aims
     * perilune near that altitude (capture/circularisation
     * burns then work at the right radius, Oberth-cheap). */
    const aimDist=prop.lunarOrbitAltKm>0?
     bodies.moon[0]+lunarOrbitTargetKm(prop)*1000+600000
     :3000000;
    /* root291 B-plane deadband hole: direct departure arrived
     * with scalar miss 2,979 km (inside the 2.7-3.3 Mm deadband)
     * but the miss vector almost entirely OUT of the Moon plane
     * -> capture inclination 95.8 deg, TEI margin -47 m/s, no
     * TEI window. Scalar miss is not the aim; the B-plane vector
     * is. A priced TEI-infeasible-in-kind base (inc 25-155 deg
     * or |out-of-plane|>750 km, same bounds as stage-2 below)
     * enters the correction search even inside the deadband.
     * Feasible geometry is bit-identical (never triggers). */
    const _basePrice291=base.dist<4.5e6?teiCapturePriceInto(
     base,prop,0,{apoM:2.8e7},{}):null; /* root304: capture ellipse + TEI, circularisation is surplus-only */
    const _bPlaneBad291=!!(_basePrice291&&
     ((_basePrice291.incDeg>=25&&_basePrice291.incDeg<=155)||
      Math.abs(_basePrice291.outPlaneM)>7.5e5));
    if(base.err&&(_bPlaneBad291||(prop.lunarOrbitAltKm>0?
        (base.dist>aimDist*1.1||base.dist<aimDist*0.9): /* root304: +-10% like elliptical; +-15/20% accepted pred 2,853 vs aim 2,387 and flew peri 1,419 km */
        (base.dist>3300000||base.dist<2700000) /* aim 3,000 km centre (1,263 km altitude): lower perilune is Oberth-cheaper for capture and TEI; 6,000 km aim accepted perilune 1,563 km alt and TEI need exceeded remaining delta-v, and 3,400-3,800 km aims re-proved worse on the lunar-shield mass in takeover-orbital probes (capture avail 222-247 m/s vs 290) */))){
     /* Perilune direction in the score (root304: all targets):
      * distance-only corrections rotated the miss vector
      * to a far-side perilune (135 deg from Earth-facing)
      * where no TEI window opens at available delta-v,
      * while the phasing prediction had it at 46 deg.
      * Small weight: pick the correction that fixes the
      * miss distance without wrecking return geometry. */
     const periAngleOf=(m)=>(m.err&&m.moonDir&&m.dist>0)?
      Math.acos(Math.max(-1,Math.min(1,
       -_dotUnit(m.err,m.moonDir)))):0;
     /* deep-local-55 TEI B-plane/total-mission targeting.
      * Stage 1 is the proven miss-distance search, unchanged.
      * Its winner (and the uncorrected base) are then priced
      * correction + capture + TEI + reserve against remaining
      * delta-v (teiCapturePrice). Only if that geometry is
      * TEI-infeasible in kind -- capture inclination 25-155
      * deg (the resonance-inhibition band: TEI asymptote
      * stays in the capture plane while Earth entry lies in
      * the Moon plane), B-plane offset >750 km out of the
      * Moon plane, or total-mission shortfall >80 m/s --
      * does stage 2 re-run the same grid/refinement with the
      * priced score: out-of-plane offset at twice magnitude
      * (pushing the miss vector normal to the Moon plane can
      * never again "fix" a short perilune by buying a polar
      * capture, +240 deg proof), shortfall at 3x the
      * correction-dv weight (an expensive planar correction
      * that drains the TEI reserve loses to a cheaper
      * feasible geometry; plane penalty alone re-proved
      * insufficient: planar capture, ~800 kg left, no TEI).
      * Pricing every candidate from the start was measured
      * worse: it re-rolled proven feasible geometry at five
      * epochs (capture fuel -15..-53 kg) chasing predictor
      * margin the flown capture did not realise, so feasible
      * stage-1 geometry is left exactly as proven. Price
      * only capturable geometry (<4.5 Mm): at a far perilune
      * capture+TEI vis-viva is not the plan yet, and
      * penalising the base for it let a miss-worsening normal
      * burn pass the improvement gate (+60 deg probe).
      * Warn-and-allow: if every candidate is infeasible the
      * least-infeasible still burns; nothing is refused. */
     const priceOf=(m,vec,wide,out)=>m.dist<(wide?8e6:4.5e6)?teiCapturePriceInto(m,prop,
      vec?norm(vec):0,{apoM:2.8e7},out||{}):null; /* root304 capture-ellipse pricing */
     /* root304: perilune direction priced for circular too.
      * Omitting it aimed only scalar miss at 2,387 km and
      * bought a 105 deg capture plane (TEI need 455 m/s,
      * margin 30, no TEI window) where elliptical geometry
      * on the same epoch captures at inc 1.9 deg. The stay
      * orbit plane decides TEI whether circular or degraded
      * elliptical, so direction is part of the aim. */
     const scoreOld=(m,vec)=>Math.abs(m.dist-aimDist)+
      5e5*periAngleOf(m)+(vec?5e4*norm(vec):0);
     const scorePriced=(m,vec)=>{
      let score=scoreOld(m,vec);
      if(m.dist<8e6){
       const price=priceOf(m,vec,true,_teiPriceScr);
       if(price)score+=2*Math.abs(price.outPlaneM)+
        1.5e5*price.shortfallMps;
       else score+=1.5e5*300; /* impact / below capture floor */
      }
      return score;};
     const axes=_guidAxis; /* unit(v), unit(r), unit(h) pooled */
     _unitInto(vVec,axes[0]);_unitInto(rVec,axes[1]);
     _unitInto(h,axes[2]);
     const search=(scoreOf,wide)=>{
      let best={vec:null,score:scoreOf(base,null),miss:base.dist,
       price:null};
      const grid=[];
      const tryVec=(vec,collect)=>{const m=predictMoonApproachInto(s,earth,moon,
        false,0,{dvVec:vec},_moonBestCand,_moonPred);const score=scoreOf(m,vec);
        const cand={vec,score,miss:m.dist,price:priceOf(m,vec)};
        if(collect)grid.push(cand);
        if(score<best.score)best=cand;};
      /* Stage 2 (wide) explores finer corrections and refines
       * the top grid candidates, not only the winner: the
       * feasible retrograde correction at +240 deg is a
       * ~3 m/s rotated vector the winner-only refinement
       * around a 16 m/s planar grid winner never evaluates. */
      for(const ax of axes)for(const dv of(wide?
        [-45,-28,-16,-12,-8,-5,-3,-1.5,1.5,3,5,8,12,16,28,45]:
        [-45,-28,-16,-8,-3,3,8,16,28,45]))
       tryVec(mul(ax,dv),wide);
      if(best.vec){const dir=_unitInto(best.vec,_guidTmp),mag=norm(best.vec);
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
      if(wide){
       grid.sort((a,b)=>a.score-b.score);
       for(const cand of grid.slice(0,4))
        for(const ax of axes)for(const dv of[-3,3])
         tryVec([cand.vec[0]+ax[0]*dv,cand.vec[1]+ax[1]*dv,
          cand.vec[2]+ax[2]*dv]); /* fresh: retained in grid/best */
      }else if(best.vec)for(const ax of axes)for(const dv of[-3,3])
       tryVec([best.vec[0]+ax[0]*dv,best.vec[1]+ax[1]*dv,
        best.vec[2]+ax[2]*dv]);
      return best;};
     prop._teiPriceBase=priceOf(base,null);
     let best=search(scoreOld);
     const teiInfeasible=(price)=>!!price&&
      ((price.incDeg>=25&&price.incDeg<=155)||
       Math.abs(price.outPlaneM)>7.5e5||price.shortfallMps>80);
     let baseScore=scoreOld(base,null);
     /* A feasible winner with a large B-plane offset is the
      * seed of the polar capture: at +240 deg the first
      * correction's -3 m/s normal refinement component left
      * perilune 199 km out of plane at inc 174 deg, and the
      * next correction amplified it to inc 107 deg. Re-target
      * that too, but adopt only a feasible candidate that
      * at least halves the offset, so proven geometry is
      * not re-rolled for a marginal price gain. */
     const bPlaneOff=best.price&&
      Math.abs(best.price.outPlaneM)>1.5e5;
     /* Margin destruction: a correction that turns a
      * TEI-feasible uncorrected perilune infeasible while
      * destroying >80 m/s of priced margin (+240 deg:
      * margin 105 -> -11 m/s for a 16 m/s planar burn
      * fixing the scalar miss) is total-mission negative
      * even when its own shortfall is small. Proven epochs
      * destroy <=75 m/s and stay feasible, so they are
      * untouched. */
     const marginDestruction=prop._teiPriceBase&&
      prop._teiPriceBase.feasible&&best.price&&
      !best.price.feasible&&
      prop._teiPriceBase.marginMps-best.price.marginMps>80;
     if(teiInfeasible(best.price)||bPlaneOff||marginDestruction||
        (teiInfeasible(prop._teiPriceBase)&&
         !(best.price&&best.price.feasible))){
      const priced=search(scorePriced,true);
      /* Adopt the re-targeted correction only if it actually
       * buys TEI feasibility (or a materially smaller
       * shortfall); otherwise keep the proven stage-1 burn. */
      if((teiInfeasible(best.price)||marginDestruction)&&
          prop._teiPriceBase&&prop._teiPriceBase.feasible&&
          !(priced.price&&priced.price.feasible)){
       /* No correction is the total-mission optimum: the
        * uncorrected perilune already prices TEI-feasible
        * (+240 deg: 115 km retrograde perilune, margin
        * 105 m/s) while every correction that fixes the
        * scalar miss buys an infeasible capture (polar
        * 11 m/s normal, or planar 16 m/s draining the
        * reserve). Burn nothing; capture/TEI guidance and
        * physics decide from the feasible geometry. */
       best={vec:null,score:baseScore,miss:base.dist,
        price:prop._teiPriceBase};
       prop._corrTeiRetargeted=true;
      }else if(priced.vec&&priced.price&&
         ((teiInfeasible(best.price)||marginDestruction)?
          (priced.price.feasible||
           priced.price.shortfallMps<
            (best.price?best.price.shortfallMps:Infinity)-10):
          (priced.price.feasible&&
           (!best.price||Math.abs(priced.price.outPlaneM)<
            0.5*Math.abs(best.price.outPlaneM))))){ /* moon201: best.price is null when stage-1 miss >=4.5 Mm (unpriceable) while base was TEI-infeasible; dereferencing it crashed transfer correction. Null price = no feasible offset to halve, feasible priced candidate wins. Only the previously-crashing path changes. */
       best=priced;baseScore=scorePriced(base,null);
       prop._corrTeiRetargeted=true;
      }
     }
     /* root306 cadence divergence: flown ds60 (app PT_FAST)
      * vs planner dt240 flipped circ-50 capture peri296/inc1.0
      * to peri547/inc73 (browser C peri729/inc87.7, same first
      * correction 25.2 m/s). Predictor knew: base inc81 deg,
      * out-of-plane -1,230 km, margin +48 -- but the priced
      * candidate (3.4 m/s, inc58, margin +84) only improved
      * the priced score 6.7%, so the 0.9 score gate below
      * rejected it every 3 h for 2.5 days and the polar
      * capture was bought. Score is dominated by the
      * 2*|outPlane| term a small correction only partly
      * removes; plane fixing is iterative. A candidate that
      * materially improves a TEI-infeasible-in-kind base
      * (inc 25-155 or |out|>750 km: >=20 m/s margin gain and
      * >=10 deg toward planar, capturable miss; deep-polar
      * base >=40 deg from planar: >=10 m/s / >=5 deg, since
      * each 3 h step gains less as the plane comes down)
      * therefore burns without the 10% score improvement.
      * Planner240 circ/elliptical searches never meet all
      * three (their blocked candidate is base inc29.9,
      * gains 10.7 m/s / 7.4 deg), so the proven planner
      * trajectory is bit-identical. The plane-fix candidate
      * also satisfies the miss-direction gate below when
      * the base is deep-polar (>=70 deg from planar: fixing
      * the plane moves scalar miss off aim -- elliptical
      * flown60 base 2,783 km inside its deadband, inc106,
      * never corrected -- and capturable miss (<4.5 Mm) plus
      * material plane/margin gain is the honest criterion.
      * Below 70 deg the miss-direction gate stands for
      * elliptical capture: planner elliptical base inc58.6
      * candidate was correctly rejected there and its
      * trajectory stays bit-identical (unrestricted bypass
      * re-rolled it peri1191/inc1.91 to peri1199/inc4.5).
      * A chosen circular target keeps the bypass at any
      * infeasible-in-kind base: its stay-orbit plane decides
      * TEI and shaping affordability, and planner circ-50
      * searches either pass the miss gate already or fail
      * the plane-fix thresholds, so it stays bit-identical
      * too (verified both cadences, root306 report). */
     const _planeDist306=inc=>Math.min(inc,180-inc);
     const _deepPolar306=prop._teiPriceBase&&
      _planeDist306(prop._teiPriceBase.incDeg)>=40;
     const _planeFix306=!!(best.vec&&best.price&&
      prop._teiPriceBase&&teiInfeasible(prop._teiPriceBase)&&
      best.miss<4.5e6&&
      best.price.marginMps-prop._teiPriceBase.marginMps>=
       (_deepPolar306?10:20)&&
      _planeDist306(prop._teiPriceBase.incDeg)-
       _planeDist306(best.price.incDeg)>=
       (_deepPolar306?5:10));
     const _planeFixMiss306=_planeFix306&&
      (prop.lunarOrbitAltKm>0||
       _planeDist306(prop._teiPriceBase.incDeg)>=70);
     /* Only burn a correction that actually closes to a
      * capturable miss: deep-local-53 proof burned 56.8 m/s
      * improving 269 Mm to 70 Mm, still no intercept. The
      * candidate must also move the miss toward aim (or
      * turn a priced-infeasible capture feasible): score
      * alone once let a normal burn worsen the miss while
      * "improving" a shortfall-inflated base score. */
     if(best.vec&&best.miss<2e7&&(best.score<baseScore*0.9||
        _planeFix306)&&
        (Math.abs(best.miss-aimDist)<Math.abs(base.dist-aimDist)||
         _planeFixMiss306||
         (best.price&&best.price.feasible&&prop._teiPriceBase&&
          !prop._teiPriceBase.feasible))){
      /* moon217 correction margin floor: repeated 3 h
       * corrections had no cumulative budget and could spend
       * the capture reserve chasing a large miss (run 3 final/
       * approach burns left 190 m/s at capture). Price the
       * capture from the base encounter energy; a correction
       * may spend only the avail above floor + capture + 20
       * reserve, scaled down to that budget when partial
       * correction still closes toward aim. Re-checked every
       * search against current avail, so the cap is cumulative
       * in effect. A correction that turns a priced-infeasible
       * capture feasible is exempt (it buys margin back). */
      const _capEst=best.price&&Number.isFinite(best.price.captureDvMps)?
       best.price.captureDvMps:captureDvEstMps(prop,base);
      const _corrBudget=availDvMps(prop,prop.fuelKg)-
       CAPTURE_MARGIN_FLOOR_MPS-_capEst-45;
      prop._corrBudgetMps=_corrBudget;
      prop._predCaptureAvailMps=availDvMps(prop,prop.fuelKg)-
       norm(best.vec)-_capEst-45;
      const _buysFeasibility=best.price&&best.price.feasible&&
       prop._teiPriceBase&&!prop._teiPriceBase.feasible;
      if(!captureMarginFloorApplies(prop)||_buysFeasibility||
         norm(best.vec)<=_corrBudget||_corrBudget>=5){
       if(captureMarginFloorApplies(prop)&&!_buysFeasibility&&
          norm(best.vec)>_corrBudget){
        const _k=_corrBudget/norm(best.vec);
        best.vec=[best.vec[0]*_k,best.vec[1]*_k,best.vec[2]*_k];
       }
       prop._corrVec=best.vec;prop._corrDv=norm(best.vec);
       prop._lastCorrDvMps=prop._corrDv; /* root291 latch */
       prop._corrTotalDv=(prop._corrTotalDv||0)+prop._corrDv;
       prop._corrTeiPrice=best.price;
       startBurn(prop,'_corr');prop._corrLast=undefined;
      }
     }
    }
   }
   if(prop._corrDv){
    prop._corrLast=s.elapsed;
    if(trackBurn(prop,'_corr')>=Math.abs(prop._corrDv)-0.001){
     prop._corrDv=0;prop._corrVec=null;}
    else return _cmdUnitScaled(prop._corrVec||vVec,1e6);
   }
   /* Missed intercept: falling back with the Moon far away —
    * drop apoapsis at perigee and re-phase rather than coast
    * into a perturbed perigee. */
   if(r<1.6e8&&vr<0&&shipMoonDist>1.2e8&&s.elapsed-prop._transferAt>3*86400){
    prop.guidancePhase=rApo>bodies.earth[0]+3.2e8?'rephase':'phasing';
    prop._phasingSince=s.elapsed; /* deep-local-88 re-entry: stale timer fired align/adjust searches immediately */
    prop._transferAt=undefined;
    return _cmdZero();
   }
   return _cmdZero();
  }
 }
 if(prop.guidancePhase==='rephase'){
  if(rPeri<bodies.earth[0]+170000){
   prop.guidancePhase='phasing';prop._phasingSince=s.elapsed; /* deep-local-88 */
   if(vr<0&&r<6e7)return _cmdUnitScaled(vVec,1e6);
  }else if(rApo<=bodies.earth[0]+2.9e8){prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;} /* deep-local-88 */
  else if(cosNu>Math.cos(0.2))return _cmdUnitScaled(vVec,-1e6);
  return _cmdZero();
 }
 if(prop.guidancePhase==='arrival'||prop.guidancePhase==='lunar-orbit'||
    prop.guidancePhase==='lunar-circularise'){
  const muM=bodies.moon[1],rMVec=_subInto(s.p,moon.p,_guidRM),
   vMVec=_subInto(s.v,moon.v||_guidZero,_guidVM);
  const rM=norm(rMVec),vM=norm(vMVec),epsM=vM*vM/2-muM/rM;
  const hM=_crossInto(rMVec,vMVec,_guidHM),
   eMVec=_eccInto(vMVec,hM,muM,rM,rMVec,_guidEM),eM=norm(eMVec);
  /*242 laneE: count completed lunar orbits (periapsis
   * passages) in the stay orbit, publish live orbit state for
   * the walkthrough labels, and arm TEI/return only when the
   * chosen 1/3/6/custom count completes. Return/manual
   * override inside the counter; capture/circularise phases
   * do not count (the stay starts at lunar-orbit). */
  if(prop.guidancePhase==='lunar-orbit'&&epsM<0){
   const _aM=-muM/(2*epsM);
   const _live=updateLunarOrbitCounter(prop,{elapsed:s.elapsed,
    rM,vrM:dot(rMVec,vMVec)/Math.max(1,rM),vM,epsM,
    periM:_aM*(1-eM),apoM:_aM*(1+eM),eM});
   if(_live&&_live.armed)return _cmdZero();}
  /* Missed intercept must not stick in 'arrival' forever
   * (headless incl-10 case: closest approach 52,827 km, then
   * months labelled arrival). Receding, unbound and far from
   * the Moon means the intercept failed — re-phase honestly. */
  if(prop.guidancePhase==='arrival'&&epsM>0&&rM>1.2e8&&
     dot(rMVec,vMVec)>0){
   prop.guidancePhase=rApo>bodies.earth[0]+3.2e8?'rephase':'phasing';
   prop._phasingSince=s.elapsed; /* deep-local-88 */
   prop._transferAt=undefined;prop._phaseChecked=false;
   return _cmdZero();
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
   * fuel-optimal elliptical capture, unchanged.
   * root304: circularisation is surplus-only. Capture
   * first completes as the proven ellipse (apo<28 Mm,
   * fall-through below while apo is still high); the
   * spiral then spends only delta-v above the TEI price
   * of the CURRENT orbit + 130 m/s margin floor (the
   * elliptical capture margin at the preset is ~163 and
   * flown TEI+return corrections consume ~100 of it, so
   * the floor preserves a return, not just a TEI burn).
   * At the floor guidance accepts the best achievable
   * orbit, records prop._lunarDegraded304 (target, peri/
   * apo, avail, TEI need, margin) for recorder/UI, and
   * falls through to the elliptical stay-orbit handling
   * (orbit counting, perilune guard, TEI arming). No fake
   * circular success; a declaration with real surplus
   * still spirals to the target exactly as before. */
  if(prop.lunarOrbitAltKm>0&&epsM<0&&
     !prop._lunarDegraded304){
   const rtM=bodies.moon[0]+
    lunarOrbitTargetKm(prop)*1000;
   const aM=-muM/(2*epsM),apoM=aM*(1+eM),periM=aM*(1-eM);
   /* Once achieved, coast: osculating periapsis swings
    * under Earth perturbation and chasing it burned
    * ~294 kg/day of station-keeping in proof. */
   if(prop._lunarOrbitAchieved&&prop.guidancePhase==='lunar-orbit')
    return _cmdZero();
   if(Math.abs(periM-rtM)<40000&&Math.abs(apoM-rtM)<80000&&eM<0.04){
    prop._lunarOrbitAchieved=true;
    prop.guidancePhase='lunar-orbit';return _cmdZero();}
   if(apoM<2.8e7){
   const _circPrice304=teiCapturePrice(
    {err:rMVec,dist:rM,vRelMoon:vMVec,
     moonDir:_unitInto(moonVec,_guidTmp),
     moonVelDir:_unitInto(_moonVelVec,_guidTmp2),
     moonVel:_moonVelVec,moonDist},
    prop,0,{alreadyCaptured:true,periM,apoM});
   const _avail304=availDvMps(prop,prop.fuelKg);
   const _teiNeed304=_circPrice304?_circPrice304.teiNeedMps:
    Math.max(0,Math.sqrt(840*840+2*muM/Math.max(1,periM))-
     Math.sqrt(Math.max(0,muM*(2/Math.max(1,periM)-1/aM))));
   const _margin304=_circPrice304?_circPrice304.marginMps:
    _avail304-_teiNeed304-20;
   prop._lunarCircMarginMps304=_margin304;
   prop._lunarCircTeiNeedMps304=_teiNeed304;
   if(_margin304<=130){ /* root304 floor: elliptical margin ~163 closes; 100 left TEI need 315 with no window in 20 d. A2: floor unchanged -- shaping cost is offset by TEI saving at the lower perilune, and raising the floor to 160 re-rolled the circ-300 TEI window into a non-closing return in proof */
    prop._lunarDegraded304={
     targetKm:lunarOrbitTargetKm(prop),
     periAltKm:Math.round((periM-bodies.moon[0])/1000),
     apoAltKm:Math.round((apoM-bodies.moon[0])/1000),
     availDvMps:Math.round(_avail304*10)/10,
     teiNeedMps:Math.round(_teiNeed304*10)/10,
     marginMps:Math.round(_margin304*10)/10,
     elapsedS:Math.round(s.elapsed),
     reason:'circular target round trip infeasible on '+
      'remaining delta-v; best achievable orbit accepted, '+
      'TEI margin preserved'};
    /* Peri above the acceptance ceiling is not accepted
     * as the stay orbit: stay in arrival shaping so the
     * apoapsis peri-drop below flies and capture
     * acceptance sets lunar-orbit. Ceiling is the 1,200 km
     * TEI-Oberth bound generally, 300 km for a degraded
     * low-circular target (root304 A2 shaping); peri at or
     * under the 200 km floor also stays in arrival so the
     * apoapsis raise burn can lift it into the band. */
    prop.guidancePhase=(periM>bodies.moon[0]+2e5&&
     periM<=bodies.moon[0]+(lunarOrbitTargetKm(prop)<=300?
      LUNAR_SHAPE_PERI_CEIL304_M:1.2e6))?
     'lunar-orbit':'arrival';
    /* fall through to elliptical stay-orbit handling */ }
   else{
   prop.guidancePhase='lunar-circularise';
   /* Perilune guard (anticipate-4 audit P2-4): velocity-target
    * feedback alone spiralled periapsis 104 km BELOW the surface
    * in proof after the Kepler-predictor correction. If periapsis
    * is under target and we are still far out, raise perilune
    * first (thrust away, perpendicular to velocity). */
   if(periM<rtM-20000&&rM>rtM+300000){
    const away=_awayInto(rMVec,vMVec,vM,_guidTmp);
    if(norm(away)>1)return _cmdUnitScaled(away,1e6);
   }
   /* Velocity-target feedback: thrust toward local circular
    * velocity plus a bounded radial correction toward the
    * target radius. Robust across ship mass in proof
    * (element-arc burns escaped under Earth perturbation
    * at high apoapsis); the cost is honest low-thrust
    * spiral delta-v, repriced in the panel. */
   const tHat=_unitInto(_crossInto(_unitInto(hM,_guidTmp2),
    _unitInto(rMVec,_guidTmp3),_guidTmp),_guidTmp);
   const vDes=_guidTmp2,_vc=Math.sqrt(muM/rM),
    _rad=Math.max(-30,Math.min(30,(rtM-rM)/3000)),
    _rk=1/Math.max(1e-20,norm(rMVec));
   vDes[0]=tHat[0]*_vc+(rMVec[0]*_rk)*_rad;
   vDes[1]=tHat[1]*_vc+(rMVec[1]*_rk)*_rad;
   vDes[2]=tHat[2]*_vc+(rMVec[2]*_rk)*_rad;
   const dvVec=_subInto(vDes,vMVec,_guidTmp3);
   if(norm(dvVec)<3||rM>5e6)return _cmdZero();
   return _cmdUnitScaled(dvVec,1e6);
   }}}
  if(epsM<0){
   const aM=-muM/(2*epsM),apoM=aM*(1+eM),periM=aM*(1-eM);
   /* Perilune ceiling too: accepting periapsis at 1,563 km
    * altitude left TEI need above the 295 m/s remaining and
    * return-wait never found a window (proof). TEI Oberth
    * needs a low perilune; above ~1,200 km, burn retrograde
    * at apoapsis to drop perilune first. */
   /* Capture apoapsis acceptance 26 -> 28 Mm: stopping the
    * capture burn at the larger apoapsis saves ~9 m/s of
    * capture delta-v (vis-viva at the flown perilune) and
    * the longer period re-samples TEI geometry no worse.
    * Measured across six departure epochs at 27,500 kg
    * declared: capture fuel rose at every epoch, no
    * return-wait maintenance burn fired, 5/6 round trips
    * splash (the +240 deg epoch captures with 1,204 kg but
    * finds no TEI window in 90 days — a geometry limit,
    * disclosed). 30-32 Mm acceptance impacted the Moon
    * under Earth perturbation in the polish26 audit, so
    * 28 Mm keeps a stability margin under that. */
   /* root304 A2 shaping affordability: shaping must not
    * spend the return. Price the impulsive apoapsis
    * peri-drop (x1.8 for the flown arc) plus TEI from the
    * shaped orbit; if the margin after shaping would fall
    * under 50 m/s, accept the unshaped orbit as the best
    * achievable instead (recorded, warn-and-allow). */
   if(lunarShape304(prop)&&apoM<2.8e7&&
      periM>bodies.moon[0]+LUNAR_SHAPE_PERI_CEIL304_M&&
      periM<bodies.moon[0]+1.2e6&&
      prop._lunarShapeBurned304===undefined){
    const _rpS=bodies.moon[0]+LUNAR_SHAPE_PERI_CEIL304_M;
    const _vApo=Math.sqrt(Math.max(0,muM*(2/apoM-1/aM)));
    const _vApoS=Math.sqrt(Math.max(0,
     muM*(2/apoM-2/(apoM+_rpS))));
    const _shapeDv=Math.max(0,_vApo-_vApoS)*1.8;
    const _teiS=teiCapturePrice(
     {err:rMVec,dist:rM,vRelMoon:vMVec,
      moonDir:_unitInto(moonVec,_guidTmp),
      moonVelDir:_unitInto(_moonVelVec,_guidTmp2),
      moonVel:_moonVelVec,moonDist},
     prop,0,{alreadyCaptured:true,periM:_rpS,apoM});
    if(_teiS&&availDvMps(prop,prop.fuelKg)-_shapeDv-
       _teiS.teiNeedMps-20<50){
     prop._lunarShapeSkipped304=true;
     prop._lunarDegraded304.shaped304=false;
     prop._lunarDegraded304.reason+='; periapsis shaping '+
      'skipped, margin after shaping would fall under '+
      '50 m/s';}}
   if(apoM<2.8e7&&periM>bodies.moon[0]+2e5&&
      periM<bodies.moon[0]+(lunarShape304(prop)?
       LUNAR_SHAPE_PERI_CEIL304_M:1.2e6)){
    /* deep-local-55 capture selection prices TEI before the
     * orbit is accepted as the stay orbit: inclination,
     * TEI need and margin vs remaining delta-v are recorded
     * on prop._captureTeiPrice at selection, not discovered
     * after days of return-wait search. Warn-and-allow: an
     * infeasible price still captures (the transfer
     * correction above is where geometry is chosen; by
     * capture the plane is already bought) and physics
     * decides whether a window opens. */
    prop._captureTeiPrice=teiCapturePrice(
     {err:rMVec,dist:rM,vRelMoon:vMVec,
      moonDir:_unitInto(moonVec,_guidTmp),
      moonVelDir:_unitInto(_moonVelVec,_guidTmp2),
      moonVel:_moonVelVec,moonDist},
     prop,0,{alreadyCaptured:true,periM,apoM}); /* teiCapturePrice retains no vectors */
    /* root304: degraded record refreshed at acceptance —
     * shaping (peri-drop) after the degrade decision moves
     * peri/apo/margin, and the recorder must show the orbit
     * actually accepted, not the shaping-entry snapshot.
     * A2: latch at first acceptance; refreshing on every
     * poll chased the osculating periapsis swing and froze
     * the record at 200 km alt, an orbit never accepted. */
    if(prop._lunarDegraded304&&prop._captureTeiPrice&&
       !prop._lunarDegradedAccepted304){
     prop._lunarDegradedAccepted304=true;
     prop._lunarDegraded304.shaped304=
      lunarShape304(prop)&&periM<=
       bodies.moon[0]+LUNAR_SHAPE_PERI_CEIL304_M;
     prop._lunarCircMarginMps304=
      prop._captureTeiPrice.marginMps;
     prop._lunarCircTeiNeedMps304=
      prop._captureTeiPrice.teiNeedMps;
     prop._lunarDegraded304.periAltKm=
      Math.round((periM-bodies.moon[0])/1000);
     prop._lunarDegraded304.apoAltKm=
      Math.round((apoM-bodies.moon[0])/1000);
     prop._lunarDegraded304.availDvMps=
      Math.round(prop._captureTeiPrice.availDvMps*10)/10;
     prop._lunarDegraded304.teiNeedMps=
      Math.round(prop._captureTeiPrice.teiNeedMps*10)/10;
     prop._lunarDegraded304.marginMps=
      Math.round(prop._captureTeiPrice.marginMps*10)/10;}
    prop.guidancePhase='lunar-orbit';return _cmdZero();}
   /* In lunar orbit, coast: Earth perturbation swings
    * osculating peri/apo and chasing the capture band burned
    * 57 kg during a one-orbit stay, dropping available TEI
    * delta-v below the 283 m/s window need (proof). Only
    * impact-risk perilune is corrected. */
   /*242 laneE multi-orbit stay: perilune decays ~500-1,000 km
    * per elliptical orbit (return-wait proof), so a chosen
    * 3/6/custom stay needs the same apoapsis perilune guard
    * return-wait flies, capped at the priced allowance
    * (15 m/s per chosen orbit) so it cannot eat TEI reserve.
    * One-orbit stays with a healthy perilune never burn. */
   if(prop.guidancePhase==='lunar-orbit'&&
      periM<bodies.moon[0]+9e5&&rM>0.85*apoM&&
      (eM<=1e-6||dot(eMVec,rMVec)/(eM*rM)<-Math.cos(0.5))&&
      prop.fuelKg>250){
    if(prop._lunarMaintBurned===undefined)
     startBurn(prop,'_lunarMaint');
    if(trackBurn(prop,'_lunarMaint')<
       LUNAR_ORBIT_MAINT_MPS*lunarOrbitsTarget(prop).count)
     return _cmdUnitScaled(vMVec,1e6);}
   if(prop.guidancePhase==='lunar-orbit'&&
      periM>bodies.moon[0]+1e5)return _cmdZero();
   const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;
   if(apoM>=2.8e7&&(eM<0.03||cosNuM>Math.cos(1.2)))
    return _cmdUnitScaled(vMVec,-1e6);
   /* Periapsis-adjust burns only near apoapsis, where they
    * are cheap: the cos(1.2) arc alone fired at true anomaly
    * 113 deg (r=12.6 Mm of a 25.9 Mm apoapsis) and burned
    * 193 m/s outbound dropping perilune, vs ~40 m/s at
    * apoapsis where speed is ~0.26 km/s (proof). */
   if(periM>=(lunarShape304(prop)?
      bodies.moon[0]+LUNAR_SHAPE_PERI_CEIL304_M:
      bodies.moon[0]+1.2e6)&&
      rM>(lunarShape304(prop)?0.85:0.75)*apoM&&
      cosNuM<-Math.cos(lunarShape304(prop)?0.45:0.5)){
    /* root304 A2: shaped peri-drop burns on a tighter
     * apoapsis arc (0.85 apo / 0.45 rad): the elliptical
     * 0.75 arc fired early, cost 69 m/s and lowered apo
     * as much as peri; 0.85 costs 54.5, 0.92 re-rolled the
     * TEI window and did not close. Elliptical arc is
     * unchanged. */
    if(lunarShape304(prop))
     prop._lunarShapeBurned304=
      (prop._lunarShapeBurned304||0)+1;
    return _cmdUnitScaled(vMVec,-1e6);}
   if(periM<=bodies.moon[0]+2e5&&rM>0.75*apoM&&
      cosNuM<-Math.cos(0.5))
    return _cmdUnitScaled(vMVec,1e6);
   return _cmdZero();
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
   const away=_awayInto(rMVec,vMVec,vM,_guidTmp);
   if(norm(away)>1)return _cmdUnitScaled(away,1e6);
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
  /* moon213 capped-thrust capture arc: the proven arc
   * delivers ~2,700 s of burn; at capped thrust (800 N)
   * capture needs ~5,100 s, delivered 161 m/s and epsM
   * stayed +9.4k — escape by a whisker, then rephase. When
   * thrust is capped below rated and the priced capture
   * burn (hyperbolic perilune speed down to the 28 Mm-
   * apoapsis ellipse, at effective thrust) needs >3,600 s,
   * widen the arc moderately. Rated-thrust ships keep the
   * proven gate exactly, heavy declarations included:
   * widening there re-rolled capture geometry and TEI
   * margin went negative (lunar-shield proof). */
  const _capAccel=effectiveThrustN(prop)/
   ((prop.dryKg||10487)+(prop.fuelKg||0));
  const _capDvNeed=Math.max(0,
   Math.sqrt(Math.max(0,2*epsM+2*muM/periM))-
   Math.sqrt(muM*(2/periM-2/(periM+2.8e7))));
  const _wideArc=_capAccel>0&&_capDvNeed/_capAccel>3600&&
   Number.isFinite(prop.availableThrustN)&&
   prop.availableThrustN<(Number.isFinite(prop.thrustN)&&
    prop.thrustN>0?prop.thrustN:1600);
  if(rM<(_wideArc?2e7:12000000)&&
     Math.abs(vrM)<(_wideArc?0.5:0.35)*vM)
    return _cmdUnitScaled(vMVec,-1e6); // capture near perilune
  return _cmdZero();
 }
 return null;
}

/* moon210 surface contact (condition-driven, no premade
 * animation/teleport): headless guidance had no surface
 * restraint, so a nominal 7.3 m/s splashdown passed through
 * the reference sphere, canopy collapse removed the drag,
 * and the capsule accelerated underground to impact-
 * destruction with canopyCollapse reset to 0 (probe
 * 2026-12-25). The browser app masked this with its own
 * bisection contact + stop pin. Now the physics itself
 * latches contact when the Earth-relative altitude reaches
 * the reference surface: penetration (<= one 0.5 s canopy
 * step) is projected out, the surface normal/buoyancy
 * cancels gravity, and the capsule moves with the surface
 * (air.wind = body velocity + rotation). Contact speed
 * decides the outcome honestly: <=15 m/s splash/landing
 * (sea-level reference = water contact unless the app has
 * already classified terrain), >15 m/s impact-destruction
 * staying on the surface. Canopy collapse/floating then
 * evolve from the latched contact in components. */
function surfaceContactStep(s,rv,points){
 if(!s||!rv||s.lander)return false;
 const air=s.air;
 if(!air||air.id!=='earth'||!(air.h<=0)||!Number.isFinite(air.speed))return false;
 const earth=Array.isArray(points)?points.find(b=>b&&b.id==='earth'&&b.p):null;
 if(earth){
  const rel=sub(s.p,earth.p),r=norm(rel);
  const refR=earth.referenceRadius||earth.radius||bodies.earth[0];
  if(r>0&&r<refR)s.p=add(earth.p,mul(rel,refR/r));
 }
 if(!rv.surfaceContact){
  rv.surfaceContact=true;rv.contactSpeedMps=air.speed; /*root285 pre-latch impact truth, before s.v=wind restraint below*/
  rv.contactElapsedS=s.elapsed;
  if(Array.isArray(air.relative)&&Array.isArray(air.up)){
   rv.impactVerticalMps=Math.abs(dot(air.relative,air.up));
   rv.impactHorizontalMps=Math.sqrt(Math.max(0,
    air.speed*air.speed-rv.impactVerticalMps**2));}
  rv.contactLowSpeed=air.speed<=15;
  /*root302 splash anywhere: classify the actual contact point
   * through the injected DEM classifier before components latch
   * floating. Land never floats; unknown keeps the sea-level
   * assumption only as unverified, named on the vehicle. */
  if(rv.waterContact===undefined){
   let _cls302=null;
   if(earth){const _rel302=sub(s.p,earth.p),_r302=norm(_rel302);
    if(_r302>0)_cls302=_classifySplash278({
     direction:mul(_rel302,1/_r302),elapsedS:s.elapsed,
     splashElapsedS:s.elapsed});}
   if(_cls302&&_cls302.kind!=='unknown'){
    rv.surfaceClass=_cls302;rv.waterUnverified=false;
    rv.waterContact=!!(rv.contactLowSpeed&&_cls302.water);
   }else{
    rv.surfaceClass=_cls302||{kind:'unknown',water:false};
    rv.waterUnverified=true;
    rv.waterContact=rv.contactLowSpeed;
   }
  }
  /*root302 flotation draft from the same hull model the abort
   * solver uses, when that module is loaded; diagnostic only,
   * never a survival claim. */
  try{const _fl302=root.UniverseDragonReturn?.
    flotationEquilibrium?.(rv.massKg||dragonReturn.massKg);
   if(_fl302)rv.flotation302=_fl302;}catch(e){}
  if(air.speed>15&&!rv.failure){
   rv.failure='impact-destruction';rv.failedAt=s.elapsed;
   rv.phase='impact';rv.destroyed=true;
   rv.impactSpeedMps=air.speed;
  }
 }
 if(Array.isArray(air.wind))s.v=air.wind.slice();
 s.air={...air,h:0,speed:0,q:0,heat:0,relative:[0,0,0]};
 return true;
}
return {hooks:{
 finiteCmd:finitePropulsionCmd,
 advanceAux(s,dt,points){
  maybeSeparateTrunkForEntry261(s,points);
  stepCapsuleAttitude261(s,dt,points);
  /*153 committed-entry venting is condition-driven, not Return-gated:
   * a failed orbit whose periapsis is inside the atmosphere sheds
   * excess propellant before entry even if Return was never pressed. */
  if(s.propulsion&&Array.isArray(points)){
   const earth=points.find(b=>b?.id==='earth'&&b.p);
   if(earth){
    const rVec=sub(s.p,earth.p),vVec=sub(s.v,earth.v||[0,0,0]);
    const r=norm(rVec),v=norm(vVec),mu=bodies.earth[1];
    const eps=v*v/2-mu/Math.max(1,r);
    if(eps<0&&r>bodies.earth[0]+130000){
     const h=cross(rVec,vVec),eVec=sub(mul(cross(vVec,h),1/mu),mul(rVec,1/Math.max(1,r)));
     const a=-mu/(2*eps),peri=a*(1-norm(eVec)),apo=a*(1+norm(eVec));
     const phase=s.propulsion.guidancePhase||'';
     if(!/^mars-/.test(phase)&&(peri<bodies.earth[0]||/return|entry/.test(phase))&&peri<bodies.earth[0]+130000&&
      (apo<bodies.earth[0]+1000000||/return|entry/.test(phase))) /*153 impact trajectory or committed return only; parking/departure keeps its fuel*/
      maybeVentForEntry(s);
    }
   }
  }
  advanceSeparatedKit(s,dt,points);
  advanceSeparatedComponentBodies(s,dt,points);
  if(s.returnVehicle?.separatedKit?.assembly&&Components){
   const k=s.returnVehicle.separatedKit,flow=_makeFlowScratch();
   const air=atmosphericFlowInto(k.positionM,k.velocityMps,points,k.massKg/12,flow);
   Components.stepAssembly(k.assembly,{altitudeM:air?.h??1e9,
    densityKgM3:air?.rho||0,speedMps:air?.speed||0,qPa:air?.q||0,
    heatWm2:air?.heat||0,loadG:0,aoaDeg:62,orientation:'tumbling'},dt);
  }
  if(s.returnVehicle?.debris)advanceDebris(s.returnVehicle.debris,dt,points);
  if(s.lander?.debris)advanceDebris(s.lander.debris,dt,points);},
 armEntry(s,points,_ctlFlow){ensureComponentAssemblies(s);
  if(!s.returnVehicle&&s.propulsion&&!s.lander){
   const flow0=atmosphericFlowInto(s.p,s.v,points,350,_ctlFlow);
   if(flow0&&flow0.id==='earth'&&flow0.h<130000&&flow0.speed>2500&&dot(flow0.relative,flow0.up)<0){
    beginEarthReturn(s,1,s.propulsion.heatShield||'leo');
    s.returnVehicle.massKg=(s.propulsion.dryKg||dragonReturn.massKg)+(s.propulsion.fuelKg||0);jettisonTrunk(s);
    s.returnVehicle.autoArmedEntry=true;}}
  {const _f0=atmosphericFlowInto(s.p,s.v,points,350,_ctlFlow);if(_f0&&_f0.id==='earth'&&_f0.h<130000&&dot(_f0.relative,_f0.up)<0)jettisonTrunk(s);}},
 aeroBeta(s,air,dt,out){const aero=returnAerodynamicsInto(s,air,dt,out);return aero?aero.beta:shipBeta(s);}, /* deep-local-119 beta every phase */
 bankStep(s,dt,rv){if((rv?.phase==='drogue'||rv?.phase==='main')&&Number.isFinite(dt)&&dt>=0){if(!Number.isFinite(rv.bankRad))rv.bankRad=0;const cap=dt*dragonReturn.maxBankRateRadS;rv.bankRad+=Math.max(-cap,Math.min(cap,-rv.bankRad));rv.bankCommandRad=rv.bankRad;return;} /*151*/
  if(rv?.phase==='capsule'&&Number.isFinite(dt)&&dt>=0){ /* deep-local-101 */
  if(!Number.isFinite(rv.bankRad))rv.bankRad=0;
  if(!Number.isFinite(rv.bankCommandRad))rv.bankCommandRad=rv.bankRad;
  if(s.propulsion?.spacecraft==='crew-dragon'&&globalThis.UniverseDraco){
   globalThis.UniverseDraco.steer(s.propulsion,rv,dt,dragonReturn.maxBankRateRadS);
  }else{const delta=rv.bankCommandRad-rv.bankRad,cap=dt*dragonReturn.maxBankRateRadS;
   rv.bankRad+=Math.max(-cap,Math.min(cap,delta));}}},
 applyLift(rv,air,scale,_ctlRel,_ctlDir){
  if(rv?.phase==='capsule'&&air&&air.id==='earth'&&Number.isFinite(air.speed)&&air.speed>500&&Number.isFinite(scale)&&scale>0&&scale<=1&&Number.isFinite(rv.bankRad)){ /* deep-local-101: scale 0/NaN angle Infinity/NaN */
   liftDirectionInto(air,rv.bankRad,_ctlDir);
   const fade=Math.min(1,(air.speed-500)/1000),
    angle=dragonReturn.liftToDrag*fade*Math.log(1/scale);
   if(norm(_ctlDir)>.5){const relNorm=norm(_ctlRel),cb=Math.cos(angle),
     sb=relNorm*Math.sin(angle);
    _ctlRel[0]=_ctlRel[0]*cb+_ctlDir[0]*sb;
    _ctlRel[1]=_ctlRel[1]*cb+_ctlDir[1]*sb;
    _ctlRel[2]=_ctlRel[2]*cb+_ctlDir[2]*sb;}}},
 controlledPost(s,dt,rv,points){surfaceContactStep(s,rv,points);stepComponentAssemblies(s,dt);
  if(rv){if(Number.isFinite(s.load)&&s.load>(Number.isFinite(rv.peakG)?rv.peakG:0)){rv.peakBankDeg302=rv.bankCommandRad!=null?Math.round(rv.bankCommandRad*180/Math.PI*10)/10:null;rv.peakLoadAltM302=s.air&&Number.isFinite(s.air.h)?Math.round(s.air.h):null;} /*root302 load-at-peak truth*/rv.peakG=Math.max(Number.isFinite(rv.peakG)?rv.peakG:0,Number.isFinite(s.load)?s.load:0);const heat=s.air?.id==='earth'&&Number.isFinite(s.air.heat)&&s.air.heat>0?s.air.heat:0;const doseHeat=(s.air&&s.air.h<130000)||heat>10000?heat:0;if(!Number.isFinite(rv.heatLoadJm2))rv.heatLoadJm2=0;rv.heatLoadJm2+=doseHeat*(Number.isFinite(dt)&&dt>0?dt:0);rv.peakHeatWm2=Math.max(Number.isFinite(rv.peakHeatWm2)?rv.peakHeatWm2:0,heat);returnThermal(rv,doseHeat,s.air?.speed||0,s.load,dt,s.elapsed,s.air);if(rv.kitAttached&&rv.kitThermal){for(const k of _KIT_THERMAL_KEYS)rv.kitThermal[k]=rv[k];} /* deep-local-101 */
   if(rv.failure&&rv.failure!=='impact-destruction'&&!rv.debris)rv.debris=breakupDebris(s.p,s.v,rv.massKg||dragonReturn.massKg,s.elapsed);
   /* moon210: impact-destruction now decided in surfaceContactStep from pre-restraint contact speed */}
  updateDragonXThermal(s,dt);
  if(s.lander?.tps?.failure&&!s.lander.debris)s.lander.debris=breakupDebris(s.p,s.v,s.lander.massKg,s.elapsed);},
 stepCapExtra(s){const _gp=typeof s?.propulsion?.guidancePhase==='string'?s.propulsion.guidancePhase:null; /* deep-local-101 */
  if(_gp==='upper-stage-tli')return 0.5; /* moon204 MVac finite burn cadence */
  if(_gp==='upper-stage-tli-wait')return 20; /* node window ~130 s wide */
  const _canopy=!!(s.returnVehicle&&(s.returnVehicle.phase==='drogue'||s.returnVehicle.phase==='main'));
  const _attCap=s.capsuleAttitude261?.errorRad>0.02?2:Infinity;
  /* root261 separation must paint at the event: a 20 s solver
   * substep lumped jettison+20 s drift into one frame (trunk
   * first seen 21.8 m away, age exactly 20). Cap solver step
   * while trunk attached in return phases. */
  const _sepCap=s.returnVehicle&&!s.returnVehicle.trunkJettisoned&&
   !s.returnVehicle.kitAttached&&(_gp==='return-deorbit'||
   _gp==='return-coast'||_gp==='earth-entry')?2:Infinity;
  return Math.min(_attCap,_sepCap,entryStepCapS({phase:_gp,altM:s.air&&Number.isFinite(s.air.h)?s.air.h:null,canopy:_canopy}));}, /* deep-local-123 shared entry step law */
 burnRemain(prop){if(!prop)return Infinity;const gp=prop.guidancePhase;let remain=Infinity; /* deep-local-101 */
  if(gp==='return-tei'&&prop._teiDv)remain=prop._teiDv-(Number.isFinite(prop._teiBurned)?prop._teiBurned:0);
  else if(gp==='return-correction'&&prop._retCorrDv)remain=Math.abs(prop._retCorrDv)-(Number.isFinite(prop._retCorrBurned)?prop._retCorrBurned:0);
  else if(gp==='mars-cruise'&&prop._marsCorrBurning){const _mdv=prop._marsCorrDvVec;remain=(_mdv?norm(_mdv):0)-(Number.isFinite(prop._marsCorrBurned)?prop._marsCorrBurned:0);}
  else if(gp==='return-mars'&&prop._retMarsCorrBurning){const _rdv=prop._retMarsCorrDvVec;remain=(_rdv?norm(_rdv):0)-(Number.isFinite(prop._retMarsCorrBurned)?prop._retMarsCorrBurned:0);}
  else if(gp==='return-mars'&&prop._retMarsMaintActive)remain=12-(Number.isFinite(prop._retMarsMaintBurned)?prop._retMarsMaintBurned:0); /* deep-local-90 exact maintenance cap */
  else if(gp==='return-mars'&&prop._retMarsPeriBurning)remain=Math.abs(prop._retMarsPeriDv||0)-(Number.isFinite(prop._retMarsPeriBurned)?prop._retMarsPeriBurned:0); /* deep-local-90 exact perigee trim */
  else if(gp==='transfer'&&prop._corrDv)remain=Math.abs(prop._corrDv)-(Number.isFinite(prop._corrBurned)?prop._corrBurned:0);
  else if(gp==='phasing'&&prop._phaseAdjustDv)remain=Math.abs(prop._phaseAdjustDv)-(Number.isFinite(prop._phaseAdjustBurned)?prop._phaseAdjustBurned:0);
  return remain;},
 propulsionSync(s,prop,thrust,dv,points,dt=0){
  ensureComponentAssemblies(s);
  if(prop.spacecraft==='crew-dragon'){
   globalThis.UniverseDraco?.sync(prop);
   prop.thrustUnit=dv>0?unit(thrust):null;
   let ref=null;if(Array.isArray(points))for(const b of points)if(b&&b.id==='earth'){ref=b;break;}
   prop.jetMode=dv>0&&(prop.guidancePhase==='return-deorbit'||(!prop.returnToEarth&&ref?.v&&thrust[0]*(s.v[0]-ref.v[0])+thrust[1]*(s.v[1]-ref.v[1])+thrust[2]*(s.v[2]-ref.v[2])<0))?'fore':'aft'; /*root261 forward Draco deorbit*/
   const alt=ref?norm(sub(s.p,ref.p))-bodies.earth[0]:1e9;
   const ambient=Components?Components.ambient(alt).pressurePa:0;
   if(globalThis.UniverseDraco?.allocate){
    const power=dv>0?Math.max(0,Math.min(1,(prop.actualThrustN||0)/1600)):0;
    prop.dracoAllocation=globalThis.UniverseDraco.allocate({
     prop,mode:power>0?prop.jetMode:'off',power,dt,
     altitudeM:alt,ambientPressurePa:ambient,debit:false});
    prop.availableThrustN=globalThis.UniverseDraco.capability(
     prop,'aft',ambient).actualThrustN;
   }
   if(s.returnVehicle&&!s.returnVehicle.kitAttached){const _capDry=(prop.spacecraft==='dragon-sm'||prop.spacecraft==='orion-esm')?Math.max(dragonReturn.massKg,(prop.dryKg||0)-6185):dragonReturn.massKg;s.returnVehicle.massKg=s.returnVehicle.trunkJettisoned?_capDry+prop.fuelKg:prop.massKg;}}}
},exports:{ensureComponentAssemblies,stepComponentAssemblies,componentSummaries,addSeparatedComponentBody,advanceSeparatedComponentBodies,SEPARATED_BODY258,separatedCdA258,stepSeparatedRotation258,liftDirectionInto,returnAerodynamicsInto,landingFrameInto,landingTargetInto,planeChangeCommandInto,beginEarthReturn,beginDragonXReturn,jettisonTrunk,ensureCapsuleAttitude261,stepCapsuleAttitude261,maybeSeparateTrunkForEntry261,entryVentPlan,ventExcessPropellant,VENT_TRIGGER_ENTRY_MASS_KG,VENT_RESERVE_FUEL_KG,heatShields,heatShield,entryHeatPrice,commandDragonReturn,returnThermal,breakupDebris,advanceDebris,ABLATION_THRESHOLD_WM2,STRUCTURAL_LIMIT_G,commandReturnBank,liftDirection,returnAerodynamics,dragonReturn,dragonVehicle,landerProfiles,landingProfile,dragonKitMass,beginPoweredLanding,commandDragonX,previewDragonXLanding,dragonXBrakingVertical,landingFrame,landingTarget,poweredLandingStep,dragonXThermalState,dragonXInterlock,updateDragonXThermal,beginPlaneChange,planeChangeCommand,predictPoweredFootprint,planLandingWindow,rotateAxis,retrogradeDeltaV,predictEarthReturn,returnCorrectionPlan,lunarOrbitTargetKm,parseLunarOrbitsBeforeReturn,lunarOrbitsTarget,updateLunarOrbitCounter,LUNAR_ORBITS_MIN,LUNAR_ORBITS_MAX,LUNAR_ORBIT_MAINT_MPS,predictMoonApproach,teiCapturePrice,moonPredictor,keplerPropagate,lambertTransfer,planMarsTransfer,marsCaptureDv,marsDepartureDv,marsTransferPrice,MARS_CAPTURE,returnPhaseFor,shipBeta,parkingMaintenanceCmd,entryStepCapS,surfaceContactStep,setSplashSurfaceClassifier278,getSplashSurfaceClassifier278,predictSplashArc278,updateFlightDetail291,planMoonMission291}};
});
})(typeof window==='undefined'?globalThis:window);
