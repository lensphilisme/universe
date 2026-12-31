



(function(root){'use strict';
root.UniversePhysics._registerGuidance(function(core){
const {G0,C,AU,bodies,add,sub,mul,norm,unit,dot,cross,gravity,density,atmosphere,field,fieldInto,atmosphericFlowInto,_makeFlowScratch,J2,j2AccelInto,phaseErrorStepCapS,stepCapS,advancePoints,advanceTarget,start,controlled,orbitVelocity,_ZERO_THRUST}=core;
const _KIT_THERMAL_KEYS=['condition','shieldRemaining','temperatureK','peakTemperatureK','damage','stain','glow','heatLoadJm2','peakHeatWm2','peakG','failure','failedAt'];






















const dragonVehicle=Object.freeze({
 massKg:9500,diameterM:3.7,referenceAreaM2:Math.PI*1.85*1.85,
 capsuleCd:1.3,capsuleCdA:14.0,liftToDrag:.24,
 drogueCdA:62,mainCdA:3400,drogueCount:2,mainCount:4,
 drogueDeployAltM:5486,drogueMaxSpeedMps:180,drogueMaxQM2:12000,
 mainDeployAltM:1829,mainMaxSpeedMps:80,mainMaxQM2:3500,
 drogueReefS:5,mainReefS:12,maxBankRateRadS:Math.PI/12,
 betaKgM2:9500/14.0,splashSpeedMps:Math.sqrt(2*9500*9.80665/(1.225*3400))});
const dragonReturn=dragonVehicle;




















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



function heatShield(id){return Object.prototype.hasOwnProperty.call(heatShields,id)?heatShields[id]:heatShields.leo;}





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





const Components=root.UniverseComponents||
 (typeof require==='function'?require('./universe-components.js'):null);
const EntryAero=root.UniverseEntryAero||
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




 const contact=!!(rv?.surfaceContact||(air&&air.id==='earth'&&air.h<=0&&air.speed<=15));
 const capsuleOrientation=rv?.phase==='drogue'||rv?.phase==='main'?'axial':
  air&&air.speed>500&&descending?'shield':'axial';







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
   qPa:air?.q,speedMps:air?.speed,  canopyCollapse:rv.canopyCollapse,floating:rv.floating,
   contactAgeS:rv.contactAgeS,contact,elapsedS:s.elapsed,
   destroyed:rv.drogueDestroyed&&rv.mainDestroyed});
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


   const h=Math.min(remaining,(airCopy?.q||0)>1000?0.25:1);
   const pts=advancePoints(points,offset,6);
   const ptsEnd=advancePoints(points,offset+h,7);
   const rot=stepSeparatedRotation258(b,airCopy,h);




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
 const r=s&&s.returnVehicle;if(!r||r.type!=='dragon-earth'||!out)return null;



 if(!Number.isFinite(dt)||dt<0)dt=0;
 if(!Number.isFinite(r.phaseTime)||r.phaseTime<0)r.phaseTime=0;
 const mass=Number.isFinite(r.massKg)&&r.massKg>0?r.massKg:dragonReturn.massKg,baseArea=r.kitAttached?20:dragonReturn.capsuleCdA;







 if(!air){out.beta=mass/baseArea;out.phase=r.phase;return out;}



 if(r.failure){out.beta=r.debris?.largestBeta||mass/baseArea;out.phase=r.phase;return out;}
 const down=(air.up&&air.relative?dot(air.relative,air.up):0)<0;





 const airOk=Number.isFinite(air.speed)&&air.speed>=0&&Number.isFinite(air.q)&&air.q>=0;
 const clearance=air.h-(r.fromMars&&Number.isFinite(r.terrainElevationM)?Math.max(0,r.terrainElevationM):0);
 const aboveGround=!Number.isFinite(air.h)||clearance>=0;















 if(r.phase==='main')r.drogueSpent=true;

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
  r.chuteStatus='failed';
  r.chuteFailure='main canopy destroyed over its envelope ('+
   Math.round(air.speed)+' m/s, '+Math.round(air.q/100)/10+
   ' kPa; cap 80 m/s, 3.5 kPa)';
  r.chuteEvent302={kind:'main-destroyed',speedMps:air.speed,
   qPa:air.q,altM:air.h,phaseTimeS:r.phaseTime};}
 if(air.id==='earth'&&r.phase==='capsule'&&r.drogueDestroyed&&!r.mainDestroyed&&down&&airOk&&aboveGround&&air.h<=6000&&(r.mainRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&clearance<=dragonReturn.mainDeployAltM))){r.phase='main';r.phaseTime=0;r.drogueSpent=true;r.mainStartCdA=baseArea;}
 if(air.id==='earth'&&r.phase==='capsule'&&!r.drogueDestroyed&&!r.drogueSpent&&down&&airOk&&aboveGround&&air.speed<=dragonReturn.drogueMaxSpeedMps&&air.q<=dragonReturn.drogueMaxQM2&&air.h<=12000&&(r.drogueRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&clearance<=dragonReturn.drogueDeployAltM))){r.phase='drogue';r.phaseTime=0;}






 if(air.id==='earth'&&r.phase==='drogue'&&!r.mainDestroyed&&down&&airOk&&aboveGround&&air.speed<=dragonReturn.mainMaxSpeedMps&&air.q<=dragonReturn.mainMaxQM2&&air.h<=6000&&r.phaseTime>=dragonReturn.drogueReefS&&(r.mainRequested||(r.chutesArmed!==false&&r.autoChutes!==false&&clearance<=dragonReturn.mainDeployAltM))){r.mainStartCdA=baseArea+(dragonReturn.drogueCdA-baseArea)*_smooth01(r.phaseTime/dragonReturn.drogueReefS);r.phase='main';r.phaseTime=0;r.drogueSpent=true;}
 r.phaseTime+=dt;
 const _mainStart=Number.isFinite(r.mainStartCdA)&&r.mainStartCdA>0?r.mainStartCdA:dragonReturn.drogueCdA;
 const _collapse=Math.max(0,Math.min(1,Number.isFinite(r.canopyCollapse)?r.canopyCollapse:0));
 const _reefArea2=r.phase==='main'?_mainStart+(dragonReturn.mainCdA-_mainStart)*_smooth01(r.phaseTime/dragonReturn.mainReefS):r.phase==='drogue'?baseArea+(dragonReturn.drogueCdA-baseArea)*_smooth01(r.phaseTime/dragonReturn.drogueReefS):baseArea;
 const area=baseArea+(_reefArea2-baseArea)*(1-_collapse);
 r.cdA=area;out.beta=mass/area;out.phase=r.phase;return out;
}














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
 if(!prop.destinationId||prop.destinationId==='earth')prop.guidancePhase='parking';
 if(!(prop.fuelKg>0))return _cmdZero();
 if(eps>=0)return _cmdUnitScaled(vVec,-1e6);
 const aSma=-mu/(2*eps);
 const rApo=aSma*(1+e);
 const periFloor=Math.max(bodies.earth[0]+140000,Math.min(prop._parkingPeriTarget-15000,bodies.earth[0]+165000));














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
 if(rPeri<bodies.earth[0]+140000&&r>0.9*rApo)
  return _cmdUnitScaled(vVec,1e6);
 if(prop._parkingMaintDvCap>0){
  if(trackBurn(prop,'_parkingMaint')>=prop._parkingMaintDvCap-0.001){
   prop._parkingMaintDvCap=0;
   prop._parkingMaintCooldownUntil=s.elapsed+0.75*periodS;
   return _cmdZero();
  }
  return _cmdUnitScaled(vVec,1e6);
 }
 const meanFloor=periFloor+5000;
 if((prop._parkingMeanSpan||0)>=periodS&&meanPeri<meanFloor&&
    s.elapsed>=(prop._parkingMaintCooldownUntil||0)&&
    (meanE<1e-4||_dotUnitUnit(rVec,prop._parkingMeanE)<-0.7)){

  const vTest=[vVec[0]+vVec[0]/v,vVec[1]+vVec[1]/v,vVec[2]+vVec[2]/v];
  const epsTest=norm(vTest)*norm(vTest)/2-mu/r;
  const hTest=_crossInto(rVec,vTest,_guidTmp);
  const eTest=_eccInto(vTest,hTest,mu,r,rVec,_guidTmp2);
  const periTest=epsTest<0?(-mu/(2*epsTest))*(1-norm(eTest)):rPeri;
  const dPeriDdv=Math.max(500,periTest-rPeri);
  prop._parkingMaintDvCap=Math.max(0.5,Math.min(20,
   (meanFloor+3000-meanPeri)/dPeriDdv));
  startBurn(prop,'_parkingMaint');
  return _cmdUnitScaled(vVec,1e6);
 }
 return _cmdZero();
}



const _liftAlong=[0,0,0],_liftRadial=[0,0,0],_liftUp=[0,0,0];
function liftDirectionInto(air,bank,out){
 if(!air||!air.relative||!air.up||!out||!Number.isFinite(bank)||!Number.isFinite(norm(air.relative))||!Number.isFinite(norm(air.up))){if(out){out[0]=0;out[1]=0;out[2]=0;}return out;}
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






function capsuleDryKg(s){
 const craft=s&&s.propulsion?.spacecraft;








 if(craft==='dragon-sm'||craft==='orion-esm')
  return Math.max(dragonReturn.massKg,
   (s.propulsion.dryKg||0)-6185);
 if(craft&&craft!=='crew-dragon')return null;
 const sh=heatShield(s.returnVehicle?.shield||s.propulsion?.shieldId||'leo');return dragonReturn.massKg+(sh.extraDryKg||0);  }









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
function jettisonTrunk(s){const r=s&&s.returnVehicle;if(!r||r.kitAttached)return false;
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
 return true;}





































const VENT_RESERVE_FUEL_KG=1500;
const VENT_TRIGGER_ENTRY_MASS_KG=Math.floor(
 .85*dragonReturn.drogueMaxQM2*dragonReturn.capsuleCdA/G0);
function entryVentPlan(s){
 const prop=s&&s.propulsion,r=s&&s.returnVehicle;
 if(!prop||!Number.isFinite(prop.fuelKg))return null;
 const capsuleDry=capsuleDryKg(s);if(capsuleDry===null)return null;
 const entryMassKg=capsuleDry+Math.max(0,prop.fuelKg);
 const targetFuelKg=Math.min(VENT_RESERVE_FUEL_KG,
  Math.max(0,VENT_TRIGGER_ENTRY_MASS_KG-capsuleDry));
 return {capsuleDryKg:capsuleDry,entryMassKg,
  triggerKg:VENT_TRIGGER_ENTRY_MASS_KG,
  overEnvelope:entryMassKg>VENT_TRIGGER_ENTRY_MASS_KG,
  targetEntryMassKg:capsuleDry+targetFuelKg,


  ventKg:Math.max(0,prop.fuelKg-targetFuelKg)};}
function ventExcessPropellant(s){
 const prop=s&&s.propulsion,r=s&&s.returnVehicle;
 if(!prop||r?.kitAttached||r?.failure)return 0;
 if(r&&r.phase!=='capsule')return 0;
 const plan=entryVentPlan(s);
 if(!plan||!(plan.ventKg>0))return 0;
 prop.fuelKg-=plan.ventKg;
 prop.ventedKg=(Number.isFinite(prop.ventedKg)?prop.ventedKg:0)+plan.ventKg;

 prop.ventRateKgS=plan.ventKg/10;prop.ventUntilElapsed=(Number.isFinite(s.elapsed)?s.elapsed:0)+10;prop.ventThrustReaction='thrustless-unknown';
 prop._entryVentDone=true;
 if(r){r.ventedKg=(Number.isFinite(r.ventedKg)?r.ventedKg:0)+plan.ventKg;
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
 const prop=s&&s.propulsion;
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


 s.returnVehicle=prior&&(prior.heatLoadJm2>0||prior.damage>0||
  prior.failure||prior.phase!=='capsule')?Object.assign(fresh,prior):fresh;
 ensureComponentAssemblies(s);return s;}



function beginDragonXReturn(s,fuelKg=0,condition=1){
 beginEarthReturn(s,condition);const r=s&&s.returnVehicle;if(!r)return s;
 r.kitAttached=true;r.kitFuelKg=Math.max(0,Number.isFinite(fuelKg)?fuelKg:0);
 r.kitDryKg=dragonKitDryKg;r.massKg=dragonReturn.massKg+r.kitDryKg+r.kitFuelKg;
 r.capsuleCondition=r.condition;r.autoChutes=true;r.chutesArmed=true;
 r.kitThermal=dragonXThermalState(condition);return s;
}
function commandDragonReturn(s,action){
 const r=s&&s.returnVehicle;if(!r||r.failure)return false;




 if(action==='vent-hold'){if(!s.propulsion){r.entryMassWarning='No propulsion state — venting cannot be held.';return false;}  s.propulsion.ventHold=true;



  r.entryMassWarning=s.propulsion?._entryVentDone?
   'Already vented '+Math.round(s.propulsion.ventedKg||0)+
   ' kg for entry — holding now cannot restore it.':
   'Venting held by command — entry mass '+
   'stays heavy; parachute envelope and physics decide.';
  return true;}
 if(action==='vent-auto'){if(!s.propulsion){r.entryMassWarning='No propulsion state — auto-vent cannot be armed.';return false;}  s.propulsion.ventHold=false;
  if(!s.propulsion?._entryVentDone)r.entryMassWarning=
   'Auto-vent re-armed — excess propellant vents when entry commits.';
  return true;}
 if(action==='vent-propellant'){
  if(s.air?.id==='earth'&&s.air.h<=130000){r.entryMassWarning='Too late to vent — already in the atmosphere; entry mass and parachute envelope decide.';return false;}
  const vented=ventExcessPropellant(s);
  if(!(vented>0))r.entryMassWarning=s.propulsion?._entryVentDone?
   'Already vented '+Math.round(s.propulsion.ventedKg||0)+
   ' kg for entry — nothing left to vent.':
   'Residual propellant at or below the 1,500 kg entry reserve — nothing to vent.';
  return true;}
 if(action==='chutes-auto'){r.autoChutes=true;r.chutesArmed=true;return true;}
 if(action==='chutes-manual'){r.autoChutes=false;return true;}
 if(action==='chutes-arm'){r.chutesArmed=true;return true;}
 if(action==='chutes-disarm'){if(r.phase!=='capsule')return false;r.chutesArmed=false;return true;}
 if(action==='drogue'||action==='main'){



  const air=s.air;




  if(!air||air.id!=='earth'){r.chutesArmed=true;r.drogueRequested=true;  r.mainRequested=true;r.chuteFailure=null;return true;}
  if(!air.relative||!air.up||!(dot(air.relative,air.up)<0)){  r.chutesArmed=true;r.drogueRequested=true;r.mainRequested=true;r.chuteFailure='Deploy queued — fires when descending in the envelope';return true;}
  r.chutesArmed=true;
  const over=action==='drogue'
   ?(air.speed>dragonReturn.drogueMaxSpeedMps||air.q>dragonReturn.drogueMaxQM2)
   :(air.speed>dragonReturn.mainMaxSpeedMps||air.q>dragonReturn.mainMaxQM2);
  if(r[action+'Destroyed']){r.chuteFailure=action+' canopy already destroyed — it cannot redeploy';return true;}
  if(over){r.drogueRequested=true;r.mainRequested=true;r.chuteFailure='Deploy queued — fires when speed/pressure enter the envelope';return true;}
  r.drogueRequested=true;r.mainRequested=true;return true;
 }
 if(action==='jettison-kit'){
  if(!r.kitAttached||r.phase!=='capsule'||(s.air?.q||0)>100||(s.air?.heat||0)>1000)return false;


  const debrisMass=r.kitDryKg+r.kitFuelKg,capsuleMass=dragonReturn.massKg,total=debrisMass+capsuleMass;
  const axis=norm(s.air?.up||[])>.5?unit(s.air.up):norm(s.v)>1e-8?unit(s.v):[1,0,0];
  const relative=mul(axis,-.5),initialV=s.v.slice();
  r.separatedKit={massKg:debrisMass,thermal:{...r.kitThermal},positionM:s.p.slice(),velocityMps:add(initialV,mul(relative,capsuleMass/total)),elapsed:s.elapsed,ageS:0,phase:'free-flight',assembly:ensureComponentAssemblies(s)?.service||null};if(r.separatedKit.assembly){r.separatedKit.assembly.state='separated';r.separatedKit.assembly.detachedBody=true;}
  s.v=sub(initialV,mul(relative,debrisMass/total));
  r.kitAttached=false;r.massKg=dragonReturn.massKg;r.kitFuelKg=0;


  const pristine=dragonXThermalState(r.capsuleCondition);for(const k of ['condition','shieldRemaining','temperatureK','peakTemperatureK','damage','stain','glow','heatLoadJm2','peakHeatWm2','failure','failedAt'])r[k]=pristine[k];
  r.cdA=dragonReturn.capsuleCdA;return true;
 }
 return false;
}
const ABLATION_THRESHOLD_WM2=9e4,STRUCTURAL_LIMIT_G=28;
function returnThermal(r,heat,speed,g,dt,elapsed,air){
 if(!r)return;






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

 const absorbed=heat*.72,radiated=.82*5.670374419e-8*(temp**4-290**4),conducted=14*(temp-290);
 r.temperatureK=Math.max(180,Math.min(3500,temp+(absorbed-radiated-conducted)*dt/26000));
 r.peakTemperatureK=Math.max(r.peakTemperatureK,r.temperatureK);
 r.stain=clamp(r.stain+(1-r.stain)*(1-Math.exp(-(heat/1.35e8)*dt*(.3+.7*clamp((r.temperatureK-350)/650)))));














 const capacity=r.shieldCapacityJm2||heatShields.leo.capacityJm2;








 const ablative=Math.max(0,heat-ABLATION_THRESHOLD_WM2);
 r.damage+=dt*(ablative+3*Math.max(0,heat-1.2e7))/capacity;
 r.shieldRemaining=clamp(r.condition-r.damage);



 const target=EntryAero?EntryAero.shockGlowFor(heat,speed,1,r.componentGlow)
  :clamp((Math.log10(Math.max(1,heat))-4)/1.9)*clamp((speed-800)/4500);
 r.glow+=(target-r.glow)*(1-Math.exp(-dt/1.8));
 if(r.shieldRemaining<=0&&!r.failure){r.failure='thermal-breakup';r.failedAt=Number.isFinite(elapsed)?elapsed:null;r.phase='breakup';}





 if(Number.isFinite(g)&&g>STRUCTURAL_LIMIT_G&&!r.failure){r.failure='structural-breakup';r.failedAt=Number.isFinite(elapsed)?elapsed:null;r.phase='breakup';}
}








function commandReturnBank(s,degrees){const r=s&&s.returnVehicle;  if(r?.phase!=='capsule')return false;if(degrees===null){r.bankManual=false;return true;}   if(!Number.isFinite(degrees))return false;r.bankManual=true;r.bankCommandRad=Math.max(-120,Math.min(120,degrees))*Math.PI/180  ;return true;}


const _kitV=[0,0,0],_kitField=[0,0,0],_kitFlow=_makeFlowScratch();
function advanceSeparatedKit(s,dt,points){
 const k=s.returnVehicle?.separatedKit;






 if(!k||k.phase!=='free-flight'||!Number.isFinite(dt)||dt<=0||!Array.isArray(points))return;
 let remaining=Math.min(dt,86400),offset=0;
 while(remaining>1e-9){
  const h=Math.min(remaining,1);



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



function _dragInto(p,v,pts,beta,h,flow){
 if(!(beta>0)||!Number.isFinite(beta))beta=350;
 if(!Number.isFinite(h)||h<0)h=0;
 const air=atmosphericFlowInto(p,v,pts,beta,flow);
 if(!air)return null;
 const scale=1/(1+air.rho*air.speed*h/(4*beta));
 v[0]=air.wind[0]+air.relative[0]*scale;
 v[1]=air.wind[1]+air.relative[1]*scale;
 v[2]=air.wind[2]+air.relative[2]*scale;
 return air;}













const DEBRIS_FRACTIONS=[.34,.18,.12,.09,.07,.05,.04,.03,.03,.02,.02,.01];
function breakupDebris(p,v,massKg,elapsed=0){
 if(!p||!v||!Number.isFinite(norm(p))||!Number.isFinite(norm(v)))return null;
 const total=Number.isFinite(massKg)&&massKg>0?Math.max(1,massKg):dragonReturn.massKg;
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




 if(!debris||!Number.isFinite(dt)||dt<=0||!Array.isArray(points))return;
 if(!Array.isArray(debris.fragments)||!debris.fragments.some(f=>f&&f.phase==='falling'&&f.positionM&&f.velocityMps))return;
 let remaining=Math.min(dt,86400),offset=0;
 while(remaining>1e-9){
  const _maxSp=Math.max(1,...debris.fragments.filter(f=>f&&f.phase==='falling'&&f.velocityMps).map(f=>norm(f.velocityMps)));const h=Math.min(remaining,Math.max(.02,Math.min(1,5000/_maxSp))),  pts=advancePoints(points,offset,1),ptsEnd=advancePoints(points,offset+h,2);
  for(const f of debris.fragments){
   if(!f||f.phase!=='falling'||!f.positionM||!f.velocityMps)continue;
   f.ageS+=h;
   fieldInto(f.positionM,pts,_debField);
   _debV[0]=f.velocityMps[0]+_debField[0]*(h/2);
   _debV[1]=f.velocityMps[1]+_debField[1]*(h/2);
   _debV[2]=f.velocityMps[2]+_debField[2]*(h/2);

   const heatScale=Math.sqrt(1.8/Math.max(.05,f.radiusM));
   let air=_dragInto(f.positionM,_debV,pts,f.beta,h,_debFlow);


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
   if(!Number.isFinite(f.heatLoadJm2))f.heatLoadJm2=0;if(!Number.isFinite(f.glow))f.glow=0;
   f.heatLoadJm2+=heat*h;f.peakHeatWm2=Math.max(Number.isFinite(f.peakHeatWm2)?f.peakHeatWm2:0,heat);
   const target=EntryAero?EntryAero.shockGlowFor(heat,speed2,.78,0):Math.max(0,Math.min(1,(Math.log10(Math.max(1,heat))-4)/1.9))*Math.max(0,Math.min(1,(speed2-800)/4500));
   f.glow+=(target-f.glow)*(1-Math.exp(-h/1.8));
   if(f.heatLoadJm2>=f.heatCapacityJm2){f.phase='burned';continue;}
   let hit=null;
   for(const b of ptsEnd){
    if(!b||!b.p||!(b.radius>0))continue;
    const dx=f.positionM[0]-b.p[0],dy=f.positionM[1]-b.p[1],
     dz=f.positionM[2]-b.p[2];
    if(Math.sqrt(dx*dx+dy*dy+dz*dz)<=(b.referenceRadius||b.radius)){hit=b;break;}}
   if(hit){const _rr=Math.hypot(f.positionM[0]-hit.p[0],f.positionM[1]-hit.p[1],f.positionM[2]-hit.p[2])||1,_rad=hit.referenceRadius||hit.radius;f.positionM=[hit.p[0]+(f.positionM[0]-hit.p[0])/_rr*_rad,hit.p[1]+(f.positionM[1]-hit.p[1])/_rr*_rad,hit.p[2]+(f.positionM[2]-hit.p[2])/_rr*_rad];f.phase='impact';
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


const landerProfiles=Object.freeze({moon:Object.freeze({wetKg:20000,dryKg:6000,ispS:350,thrustN:220000,cdA:12}),mars:Object.freeze({wetKg:30000,dryKg:6500,ispS:380,thrustN:420000,cdA:20})});


const dragonKitMass=Object.freeze({capsuleKg:9500,legsKg:420,enginesKg:620,structureKg:690,tpsKg:470});
const dragonKitDryKg=dragonKitMass.legsKg+dragonKitMass.enginesKg+dragonKitMass.structureKg+dragonKitMass.tpsKg;



const _dragonXProfiles={};
function landingProfile(id,vehicle='generic'){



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
 const p=landingProfile(id,vehicle);if(!p||!s||typeof s!=='object')return false;
 s.lander={id,vehicle,phase:'deorbit',burnRemaining:null,massKg:p.wetKg,fuelKg:p.wetKg-p.dryKg,dryKg:p.dryKg,thrustN:0,deltaV:0};
 if(vehicle==='dragon-x')Object.assign(s.lander,{legFraction:0,tps:dragonXThermalState(),kitAttached:true,massBreakdown:dragonKitMass,autoLegs:true,autoPorts:true,engineArmed:true});
 return true;
}
function commandDragonX(s,action){
 const l=s&&s.lander;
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
 const b=Object.prototype.hasOwnProperty.call(bodies,id)?bodies[id]:null;if(!b||!landingProfile(id,'dragon-x')||!r||!v||!Number.isFinite(norm(r))||!Number.isFinite(norm(v))||!(limit>0)||!Number.isFinite(limit))return null;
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
 if(!s||!s.p||!s.v||!body||!body.p||!out||!out.up||!out.relative||!out.horizontal||!out.surfaceV)return out;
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
 out.height=radius-((Number.isFinite(body.surfaceRadius)&&body.surfaceRadius>0?body.surfaceRadius:Number.isFinite(body.referenceRadius)&&body.referenceRadius>0?body.referenceRadius:Number.isFinite(body.radius)&&body.radius>0?body.radius:0));
 out.radius=radius;
 return out;}
function _makeLandingFrame(){
 return {up:[0,0,0],relative:[0,0,0],vertical:0,horizontal:[0,0,0],
  horizontalSpeed:0,height:0,radius:0,surfaceV:[0,0,0]};}
function landingFrame(s,body){
 return landingFrameInto(s,body,_makeLandingFrame());}


const _targetU=[0,0,0],_targetD=[0,0,0];
function landingTargetInto(f,dir,out){
 if(!f||!f.up||!dir||!out||!out.direction||!Number.isFinite(norm(dir))){if(out){out.distanceM=Infinity;if(out.direction){out.direction[0]=0;out.direction[1]=0;out.direction[2]=0;}}return out;}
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




const _planeR=[0,0,0],_planeV=[0,0,0],_planeUp=[0,0,0],_planeN=[0,0,0],
 _planeNormal=[0,0,0],_planeTmp=[0,0,0],_planeTmp2=[0,0,0];
function _unitInto(a,out){
 const k=1/Math.max(1e-20,norm(a));
 out[0]=a[0]*k;out[1]=a[1]*k;out[2]=a[2]*k;return out;}
function planeChangeCommandInto(s,body,l,limit,out){
 if(!s||!s.p||!s.v||!body||!body.p||!l||!l.planeNormal||!out||!out.cmd||!(body.mu>0)||!Number.isFinite(body.mu)){if(out){out.done=false;out.err=Infinity;out.off=0;if(out.cmd){out.cmd[0]=0;out.cmd[1]=0;out.cmd[2]=0;}}return out;}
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
 const l=s&&s.lander;if(!l||!body||!body.p||!s.p||!s.v||!Array.isArray(normal)||!normal.every(Number.isFinite)||norm(normal)<.5||!Number.isFinite(postWaitS)||postWaitS<0||!Number.isFinite(l.massKg)||!(l.massKg>0)||!Number.isFinite(l.fuelKg))return false;
 const r=sub(s.p,body.p),v=sub(s.v,body.v||[0,0,0]),n=unit(normal),current=unit(cross(r,v)),angle=Math.acos(Math.max(-1,Math.min(1,dot(current,n)))),p=landingProfile(l.id,l.vehicle);
 if(angle>Math.PI/6||Math.abs(dot(unit(r),n))>.001||norm(current)<.5||!p)return false;
 const dv=2*norm(v)*Math.sin(angle/2),minimumFuel=l.massKg*(1-Math.exp(-dv/(p.ispS*G0)));
 if(l.fuelKg-minimumFuel<1000)return false;
 Object.assign(l,{phase:'plane-change',planeNormal:n,planeRadiusM:norm(r),postPlaneWaitS:postWaitS,planeStartedAt:s.elapsed,planeAngleDeg:angle*180/Math.PI,idealPlaneDeltaVMps:dv,planeStartFuelKg:l.fuelKg});return true;
}


function dragonXThermalState(condition=1){
 const c=Math.max(.05,Math.min(1,Number.isFinite(condition)?condition:1));
 return {condition:c,shieldRemaining:c,temperatureK:290,peakTemperatureK:290,damage:0,stain:0,glow:0,heatLoadJm2:0,peakHeatWm2:0,peakG:0,failure:null,failedAt:null,phase:'protected',portFraction:0,entryLock:false,engineInhibited:true};
}
function dragonXInterlock(l,air,dt,request){
 if(!l||typeof l!=='object')return dragonXThermalState();
 if(!Number.isFinite(dt)||dt<0)dt=0;
 const t=l.tps||(l.tps=dragonXThermalState());



 const heat=air?(Number.isFinite(air.heat)?air.heat:Infinity):0,q=air?(Number.isFinite(air.q)?air.q:Infinity):0;
 if(heat>35000||q>8000)t.entryLock=true;else if(heat<25000&&q<6000)t.entryLock=false;
 const open=(l.autoPorts===false?!!l.portsCommanded:request)&&!t.entryLock&&!t.failure;
 t.portFraction=Math.max(0,Math.min(1,(Number.isFinite(t.portFraction)?t.portFraction:0)+(open?dt/2:-dt/2)));
 t.engineInhibited=!open||l.engineArmed===false||t.portFraction<1-1e-8;
 t.phase=t.failure?'breakup':t.entryLock?'entry protected':open?(t.engineInhibited?'opening engine ports':'engine ports open'):(t.portFraction>0?'closing engine ports':'protected');
 if(t.entryLock){l.legsCommanded=false;l.legFraction=Math.max(0,(l.legFraction||0)-dt/8);}
 return t;
}
function updateDragonXThermal(s,dt){
 const l=s&&s.lander;if(l?.vehicle!=='dragon-x'||!l.tps||!Number.isFinite(dt)||dt<0)return;
 const t=l.tps,air=s.air,heat=Number.isFinite(air?.heat)&&air.heat>0?air.heat:0;
 if(!Number.isFinite(t.heatLoadJm2))t.heatLoadJm2=0;
 t.heatLoadJm2+=heat*dt;t.peakHeatWm2=Math.max(Number.isFinite(t.peakHeatWm2)?t.peakHeatWm2:0,heat);t.peakG=Math.max(Number.isFinite(t.peakG)?t.peakG:0,Number.isFinite(s.load)?s.load:0);
 returnThermal(t,heat*(1+2*t.portFraction*(t.entryLock?1:0)),air?.speed||0,s.load,dt,s.elapsed);
}




function dragonXBrakingVertical(height,horizontalSpeed,maxAccel,netBraking){
 if(!Number.isFinite(height)||height<0)height=0;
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

  const hold=local&&h<Math.max(30,Math.min(3000,target.distanceM*.3))&&target.distanceM>12;
  const desired=hold?Math.max(0,Math.min(40,(Math.max(30,Math.min(3000,target.distanceM*.3))-h)*.1)):l.phase==='braking'?(l.vehicle==='dragon-x'?dragonXBrakingVertical(h,f.horizontalSpeed,effectiveMax,braking):-Math.min(100,Math.max(0,(h-20000)/100))):-Math.max(.6,Math.min(500,Math.sqrt(2*braking*h)*.8,Math.max(.6,h*.4)));
  const radial=Math.max(-effectiveMax,Math.min(effectiveMax,support+(desired-f.vertical)/Math.max(.7,dt*4)));
  const horizontalCap=Math.sqrt(Math.max(0,effectiveMax**2-radial**2));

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



function rotateAxis(v,axis,angle){
 if(!v||!axis||!Number.isFinite(angle)||!Number.isFinite(norm(v)))return v&&v.slice?v.slice():[0,0,0];
 const u=unit(axis);if(norm(u)<.5)return v.slice();
 return add(add(mul(v,Math.cos(angle)),mul(cross(u,v),Math.sin(angle))),mul(u,dot(u,v)*(1-Math.cos(angle))));
}
function predictPoweredFootprint(id,r,v,omega,limit=G0,vehicle='generic'){
 const b=Object.prototype.hasOwnProperty.call(bodies,id)?bodies[id]:null;if(!landingProfile(id)||!b||!(limit>0)||!Number.isFinite(limit)||!r||!v||!Number.isFinite(norm(r))||!Number.isFinite(norm(v)))return null;
 const point={id,p:[0,0,0],v:[0,0,0],omega,mu:b[1],radius:b[0]},st=start(r,v);beginPoweredLanding(st,id,vehicle);if(vehicle==='dragon-x'){st.lander.vehicle=vehicle;st.lander.legFraction=0;st.lander.tps=dragonXThermalState();}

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
 if(!r||!v||!omega||!target||!Number.isFinite(norm(r))||!Number.isFinite(norm(v))||!Number.isFinite(norm(omega))||!Number.isFinite(norm(target)))return {status:'requires near-circular parking orbit'};
 const b=Object.prototype.hasOwnProperty.call(bodies,id)?bodies[id]:null,radius=norm(r),speed=norm(v),normal=unit(cross(r,v)),rate=Math.sqrt((b?.[1]||0)/radius**3),period=2*Math.PI/rate,spin=norm(omega);
 if(!b||!landingProfile(id)||!(radius>b[0]+40000&&rate>0)||norm(normal)<.5||norm(target)<.5||Math.abs(dot(unit(r),unit(v)))>.02||Math.abs(speed-radius*rate)>radius*rate*.025)return {status:'requires near-circular parking orbit'};
 const base=predictPoweredFootprint(id,r,v,omega,limit,vehicle);if(!base)return {status:'no viable predicted descent'};
 const targetAt=t=>rotateAxis(unit(target),omega,spin*t);


 const approx=t=>Math.acos(Math.max(-1,Math.min(1,dot(rotateAxis(base.direction,normal,rate*t),targetAt(t+base.elapsed)))))*b[0];
 const horizon=period*3,step=period/360,candidates=[];
 for(let t=0;t<=horizon;t+=step)candidates.push({t,error:approx(t)});
 candidates.sort((a,b)=>a.error-b.error);
 const evaluate=t=>{
  t=Math.max(0,Math.min(horizon,t));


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
function retrogradeDeltaV(mu,r,periapsis){if(!(mu>0&&r>periapsis&&periapsis>0)||!Number.isFinite(mu)||!Number.isFinite(r)||!Number.isFinite(periapsis))return null;  return Math.sqrt(mu/r)-Math.sqrt(mu*(2/r-2/(r+periapsis)));}
function perigeeBurnArc(e){return e<0.3?0.8:e<0.7?0.65:0.5;}










const _ttpH=[0,0,0],_ttpE=[0,0,0];
function timeToPeriluneS(rVec,vVec,mu){
 if(!rVec||!vVec||!(mu>0)||!Number.isFinite(mu)||!Number.isFinite(norm(rVec))||!Number.isFinite(norm(vVec))||!(norm(rVec)>0))return Infinity;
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


 if(rPeri<bodies.earth[0]+400000&&vr<0)return false;
 return true;
}













function effectiveThrustN(prop){
 const rated=prop&&Number.isFinite(prop.thrustN)&&prop.thrustN>0?
  prop.thrustN:1600;
 return prop&&Number.isFinite(prop.availableThrustN)?
  Math.max(0,Math.min(rated,prop.availableThrustN)):rated;
}














function startBurn(prop,key){
 if(!prop)return;
 prop[key+'Burned']=0;prop[key+'BaseDv']=Number.isFinite(prop.usedDeltaVMps)?prop.usedDeltaVMps:0;
}
function trackBurn(prop,key){
 if(!prop)return 0;
 const used=Number.isFinite(prop.usedDeltaVMps)?prop.usedDeltaVMps:0;
 if(prop[key+'BaseDv']===undefined)
  prop[key+'BaseDv']=used-(prop[key+'Burned']||0);
 if(!Number.isFinite(prop[key+'BaseDv']))prop[key+'BaseDv']=used;
 prop[key+'Burned']=Math.max(0,used-prop[key+'BaseDv']);
 return prop[key+'Burned'];
}
function maintenanceCmd(prop,s,vVec){
 if(!prop||!s||!vVec||!Number.isFinite(s.elapsed))return null;
 const fresh=prop._maintLast===undefined||!Number.isFinite(prop._maintLast)||
  s.elapsed-prop._maintLast>3600||s.elapsed<prop._maintLast;
 if(fresh)startBurn(prop,'_maint');
 prop._maintLast=s.elapsed;
 if(trackBurn(prop,'_maint')>=9999)return null;
 return _cmdUnitScaled(vVec,1e6);
}








function apoMaintCmd(prop,vVec,shipMoonDist){
 if(!prop)return null;



 if(!captureMarginFloorApplies(prop))
  return _cmdUnitScaled(vVec,1e6);
 if(shipMoonDist<=1.2e8)return null;
 if(!prop._apoMaintArc){prop._apoMaintArc=true;
  startBurn(prop,'_apoMaint');}
 if(trackBurn(prop,'_apoMaint')>=25)return null;
 return _cmdUnitScaled(vVec,1e6);
}




function moonPredictor(earth,moon){






 const mu=bodies.earth[1]+bodies.moon[1];
 const p0=sub(moon.p,earth.p),v0=sub(moon.v||[0,0,0],earth.v||[0,0,0]);
 const dist0=norm(p0),cache=new Map();
 const atHour=(h)=>{let st=cache.get(h);if(!st){st={p:[0,0,0],v:[0,0,0]};if(norm(v0)>1)keplerPropagateInto(p0,v0,mu,h*3600,st);else{st.p[0]=p0[0];st.p[1]=p0[1];st.p[2]=p0[2];st.v[0]=v0[0];st.v[1]=v0[1];st.v[2]=v0[2];}cache.set(h,st);}return st;};
 let lastH=-1,lastA=null,lastB=null;




 let _memoT=null;const _memoP=[0,0,0],_memoV=[0,0,0];




 const atInto=(t,out)=>{
  if(t===_memoT){out.p[0]=_memoP[0];out.p[1]=_memoP[1];
   out.p[2]=_memoP[2];out.v[0]=_memoV[0];out.v[1]=_memoV[1];
   out.v[2]=_memoV[2];return out;}
  const h=Math.floor(t/3600),f=t/3600-h;
  if(h!==lastH){lastH=h;lastA=atHour(h);lastB=atHour(h+1);}
  const a=lastA,b=lastB;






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



const _pmaScr={p:[0,0,0],v:[0,0,0],pNext:[0,0,0],vNext:[0,0,0],pole:[0,0,1],
 moonLoop:{p:[0,0,0],v:[0,0,0]},moonAccel:{p:[0,0,0],v:[0,0,0]},
 h:[0,0,0],vh:[0,0,0],e:[0,0,0],ja:[0,0,0],rk4:null};
const _moonBestBase=_makeMoonBest0(),_moonBestCand=_makeMoonBest0();
function _makeMoonBest0(){return {dist:Infinity,err:null,moonDir:null,moonVelDir:null,moonVel:null,moonDist:0,vRelMoon:null,t:0,fuelUsedKg:0,
 _err:[0,0,0],_moonDir:[0,0,0],_moonVelDir:[0,0,0],_moonVel:[0,0,0],_vRel:[0,0,0]};}
function predictMoonApproachInto(s,earth,moon,finalBurn,dvAlong,opts,out,sharedPred){
 if(!s||!s.p||!s.v||!earth||!earth.p||!moon||!moon.p||!out)return out;
 if(!Number.isFinite(dvAlong))dvAlong=0;
 const mu=bodies.earth[1],muM=bodies.moon[1],prop=s.propulsion;
 const _ev=earth.v||_guidZero;
 const _mdx=moon.p[0]-earth.p[0],_mdy=moon.p[1]-earth.p[1],_mdz=moon.p[2]-earth.p[2];const moonDist=Math.sqrt(_mdx*_mdx+_mdy*_mdy+_mdz*_mdz);
 const moonPred=sharedPred||moonPredictor(earth,moon);







 const finalDelayS=opts&&Number.isFinite(opts.finalDelayS)&&opts.finalDelayS>0?opts.finalDelayS:0;



 let p=_pmaScr.p,v=_pmaScr.v,pNext=_pmaScr.pNext,vNext=_pmaScr.vNext;
 p[0]=s.p[0]-earth.p[0];p[1]=s.p[1]-earth.p[1];p[2]=s.p[2]-earth.p[2];
 v[0]=s.v[0]-_ev[0];v[1]=s.v[1]-_ev[1];v[2]=s.v[2]-_ev[2];
 let fuel=prop&&Number.isFinite(prop.fuelKg)&&prop.fuelKg>0?prop.fuelKg:0,t=0,thrustMag=0;
 const fuel0=fuel;
 if(dvAlong){const k=1/Math.max(1e-20,norm(v));v[0]+=v[0]*k*dvAlong;v[1]+=v[1]*k*dvAlong;v[2]+=v[2]*k*dvAlong;}
 if(opts&&opts.dvVec&&Number.isFinite(norm(opts.dvVec))){v[0]+=opts.dvVec[0];v[1]+=opts.dvVec[1];v[2]+=opts.dvVec[2];}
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
  let ax=pp[0]*ce+dx*cm,ay=pp[1]*ce+dy*cm,az=pp[2]*ce+dz*cm;


  const ja=j2AccelInto(pp,mu,J2.earth.eqRadiusM,J2.earth.j2,pole,jaScr);
  ax+=ja[0];ay+=ja[1];az+=ja[2];
  if(thrustMag){const sp=Math.hypot(vv[0],vv[1],vv[2])||1,
    k=thrustMag/sp;ax+=vv[0]*k;ay+=vv[1]*k;az+=vv[2]*k;}
  outA[0]=ax;outA[1]=ay;outA[2]=az;return outA;};
 const mdot=prop?effectiveThrustN(prop)/((Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0):0;






 let adjustRemaining=opts&&Number.isFinite(opts.adjustDv)?opts.adjustDv:0;
 let maintDvUsed=0;
 let done=!finalBurn,doneAt=0,best=out;
 best.dist=Infinity;best.err=null;best.moonDir=null;best.moonVelDir=null;best.moonVel=null;best.vRelMoon=null;best.t=0;best.moonDist=0;
 const horizonS=opts&&Number.isFinite(opts.horizonS)&&opts.horizonS>0?Math.min(opts.horizonS,64*86400):16*86400;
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








  if(!done&&adjustRemaining===0&&t>=finalDelayS&&
   eps>=-mu/(rPeri+0.98*norm(moonP))){done=true;doneAt=t;}









  const mdx=p[0]-moonP[0],mdy=p[1]-moonP[1],mdz=p[2]-moonP[2];
  const md=Math.sqrt(mdx*mdx+mdy*mdy+mdz*mdz);










  if(done&&t-doneAt>3*86400&&r<1.6e8&&dot(p,v)/r<0&&md>1.2e8)break;
  if(done&&md<best.dist){best.dist=md;best.t=t;best.moonDist=norm(moonP);
    best.err=best._err;best.moonDir=best._moonDir;best.moonVelDir=best._moonVelDir;
    best.moonVel=best._moonVel;best.vRelMoon=best._vRel;
    best._err[0]=mdx;best._err[1]=mdy;best._err[2]=mdz;
    {const k=1/Math.max(1e-20,norm(moonP));best._moonDir[0]=moonP[0]*k;best._moonDir[1]=moonP[1]*k;best._moonDir[2]=moonP[2]*k;}
    {const k=1/Math.max(1e-20,norm(moonState.v));best._moonVelDir[0]=moonState.v[0]*k;best._moonVelDir[1]=moonState.v[1]*k;best._moonVelDir[2]=moonState.v[2]*k;}
    best._moonVel[0]=moonState.v[0];best._moonVel[1]=moonState.v[1];best._moonVel[2]=moonState.v[2];
    best._vRel[0]=v[0]-moonState.v[0];best._vRel[1]=v[1]-moonState.v[1];best._vRel[2]=v[2]-moonState.v[2];}












  if(done&&best.dist<3e8&&md>best.dist+5e7&&t>best.t+86400)break;
  if(!done&&fuel<=0)break;





  const _pf303=(prop&&prop._planner303&&!finalBurn)?2:1;



  const dt=md<8e7?20:r<3e7?2:120*_pf303;
  const cosNu=e>1e-6?dot(eVec,p)/(e*r):1,vr=dot(p,v)/r;















  const rApoPred=eps<0?a*(1+e):Infinity;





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
  thrustMag=burning?effectiveThrustN(prop)/(prop.dryKg+fuel):0;
  if(adjustBurn){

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






 if(done&&Number.isFinite(best.dist)&&t>=horizonS&&
    best.t>horizonS-86400){
  const mEnd=moonPred.atInto(t,moonLoop);
  const approaching=(p[0]-mEnd.p[0])*(v[0]-mEnd.v[0])+
   (p[1]-mEnd.p[1])*(v[1]-mEnd.v[1])+
   (p[2]-mEnd.p[2])*(v[2]-mEnd.v[2])<0;
  if(approaching){best.dist=Infinity;best.err=null;
   best.moonDir=null;best.moonVelDir=null;best.vRelMoon=null;}
 }
 best.fuelUsedKg=fuel0-fuel;
 return best;
}
function predictMoonApproach(s,earth,moon,finalBurn,dvAlong=0,opts){
 const out=predictMoonApproachInto(s,earth,moon,finalBurn,dvAlong,opts,_makeMoonBest0(),null);
 delete out._err;delete out._moonDir;delete out._moonVelDir;delete out._moonVel;delete out._vRel;
 if(!out.err){delete out.moonVel;delete out.moonDist;delete out.vRelMoon;}
 return out;}

































const _teiScrN=[0,0,0],_teiScrH=[0,0,0],_teiPriceScr={};
function _unitCrossInto(a,b,out){const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0];
 const k=1/Math.max(1e-20,Math.sqrt(x*x+y*y+z*z));out[0]=x*k;out[1]=y*k;out[2]=z*k;return out;}
function teiCapturePriceInto(m,prop,corrDv,opts,out){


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
 const apoM=opts&&Number.isFinite(opts.apoM)&&opts.apoM>0?opts.apoM:2.8e7;
 const aEll=apoM>rp?(rp+apoM)/2:rp;
 const vEllPeri=Math.sqrt(muM*(2/rp-1/aEll));
 const vEscPeri=Math.sqrt(2*muM/rp);
 const captureDv=(opts&&opts.alreadyCaptured)?0:
  Math.max(0,norm(m.vRelMoon)-vEllPeri);
 const moonDist=Number.isFinite(m.moonDist)&&m.moonDist>0?m.moonDist:3.844e8;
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






 const lowPeriPenaltyMps=Math.max(0,
  (2e5-(rp-bodies.moon[0]))/2000);
 const totalNeedMps=Math.abs(corrDv||0)+captureDv+
  teiNeedMps+lowPeriPenaltyMps+20;
 const marginMps=availDv-totalNeedMps;
 out.incDeg=incDeg;out.outPlaneM=outPlaneM;out.periAltKm=(rp-bodies.moon[0])/1000;
 out.captureDvMps=captureDv;out.teiIdealMps=teiIdealMps;out.planePenaltyMps=planePenaltyMps;
 out.teiNeedMps=teiNeedMps;out.lowPeriPenaltyMps=lowPeriPenaltyMps;out.availDvMps=availDv;
 out.totalNeedMps=totalNeedMps;out.marginMps=marginMps;
 out.shortfallMps=Math.max(0,-marginMps);out.feasible=marginMps>=0;return out;
}
function teiCapturePrice(m,prop,corrDv=0,opts){return teiCapturePriceInto(m,prop,corrDv,opts,{});}





















const CAPTURE_MARGIN_FLOOR_MPS=300;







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





function lunarOrbitTargetKm(prop){
 const want=prop&&Number.isFinite(prop.lunarOrbitAltKm)?
  prop.lunarOrbitAltKm:0;
 if(!(want>0))return 0;
 const clamped=Math.max(50,Math.min(2000,want));
 if(prop)prop._lunarOrbitClamped=clamped!==want?
  {requestedKm:want,flownKm:clamped,
   reason:'guidance circular range 50-2000 km'}:null;
 return clamped;}



























const LUNAR_SHAPE_PERI_CEIL304_M=3e5;
const LUNAR_SHAPE_PERI_FLOOR304_M=2.5e5;
function lunarShape304(prop){
 return !!(prop&&prop._lunarDegraded304&&
  lunarOrbitTargetKm(prop)<=300&&
  !prop._lunarShapeSkipped304);}












const LUNAR_ORBITS_MIN=1,LUNAR_ORBITS_MAX=30,
 LUNAR_ORBIT_MAINT_MPS=15;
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
  (Number.isFinite(corrAllowanceMps)?corrAllowanceMps:70);
}







const _perScr={p:[0,0,0],v:[0,0,0],pNext:[0,0,0],vNext:[0,0,0],pole:[0,0,1],
 moonLoop:{p:[0,0,0],v:[0,0,0]},moonAccel:{p:[0,0,0],v:[0,0,0]},
 rM:[0,0,0],vM:[0,0,0],ja:[0,0,0],h:[0,0,0],u:[0,0,0],rot:[0,0,0],
 pgH:[0,0,0],pgVH:[0,0,0],pi:[0,0,0],vi:[0,0,0],rk4:null};
function _makeReturnPred(){return {moonImpact:false,perigeeAltM:0,moonAltMinM:0,t:0,entry:null,burnedDv:0,_entry:{speedMps:0,gammaDeg:0}};}
const _retPredScr=_makeReturnPred(),_retPredBase=_makeReturnPred();
function predictEarthReturnInto(s,earth,moon,dv,opts,out,sharedPred){
 const mu=bodies.earth[1],muM=bodies.moon[1],prop=s.propulsion;
 if(!s||!s.p||!s.v||!earth||!earth.p||!moon||!moon.p||!out)return out;
 if(!Number.isFinite(dv))dv=0;
 const moonPred=sharedPred||moonPredictor(earth,moon);
 const _ev=earth.v||_guidZero;
 let p=_perScr.p,v=_perScr.v,pNext=_perScr.pNext,vNext=_perScr.vNext;
 p[0]=s.p[0]-earth.p[0];p[1]=s.p[1]-earth.p[1];p[2]=s.p[2]-earth.p[2];
 v[0]=s.v[0]-_ev[0];v[1]=s.v[1]-_ev[1];v[2]=s.v[2]-_ev[2];
 let fuel=prop?prop.fuelKg:0,t=0,burned=0,thrustMag=0;
 const mdot=prop?effectiveThrustN(prop)/((Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0):0;
 let stage=(opts&&opts.toPerilune)?'perilune':(dv?'burn':'coast');let _periluneSkip=Math.max(0,(opts&&opts.periluneSkip)||0);
 let prevVrM=null,prevVrE=null,minR=Infinity,entry=null,prevP=null,prevV=null,prevR=null;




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
  let ax=pp[0]*ce+dx*cm,ay=pp[1]*ce+dy*cm,az=pp[2]*ce+dz*cm;
  const ja=j2AccelInto(pp,mu,J2.earth.eqRadiusM,J2.earth.j2,pole,jaScr);
  ax+=ja[0];ay+=ja[1];az+=ja[2];
  if(thrustMag){
   let ux,uy,uz;
   if(opts&&opts.burnVec){ux=opts.burnVec[0];uy=opts.burnVec[1];
    uz=opts.burnVec[2];}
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








  if(r<1.2e8)minPerigee=Math.min(minPerigee,perigeeOf(p,v));
  if(rM<bodies.moon[0]){out.moonImpact=true;out.perigeeAltM=minR-bodies.earth[0];out.moonAltMinM=minMoonAlt;out.t=t;out.entry=null;out.burnedDv=burned;return out;}
  if(r<bodies.earth[0]+120000){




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







  if(stage==='coast'&&t>3*86400&&rM>6e7){
   const pg=perigeeOf(p,v);
   if(pg>bodies.earth[0]+2e7){
    minPerigee=Math.min(minPerigee,pg);break;}
  }
  if(stage==='perilune'){



   if(dv&&!(_periluneSkip>0)&&rM<1.6e7&&
      timeToPeriluneS(rMVec,vMVec,muM)<=Math.abs(dv)/2/
      (effectiveThrustN(prop)/(prop.dryKg+fuel)))stage='burn';
   else if(prevVrM!==null&&prevVrM<0&&vrM>=0&&rM<1.6e7){



    if(_periluneSkip>0)_periluneSkip--;
    else stage=dv?'burn':'coast';
   }
   else if(t>6*86400&&!(_periluneSkip>0))
    stage=dv?'burn':'coast';
   prevVrM=vrM;
  }










  const _pf303=(prop&&prop._planner303)?2:1;
  const dt=r<3e7?20:stage==='burn'&&rM<2e7?10:rM<2e7?20*_pf303:rM<8e7?90*_pf303:180*_pf303;
  thrustMag=0;







  if(stage==='burn'&&(fuel>0||(opts&&opts.priceBurn))&&burned<Math.abs(dv)){
   const full=effectiveThrustN(prop)/((Number.isFinite(prop.dryKg)&&prop.dryKg>0?prop.dryKg:10487)+Math.max(0,Number.isFinite(fuel)?fuel:0));
   const use=Math.min(dt,(Math.abs(dv)-burned)/full);
   thrustMag=full*use/dt;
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





















const _retPlanScr=_makeReturnPred(),_retPlanScr2=_makeReturnPred();
function returnCorrectionPlan(s,earth,moon,moonPred){
 const prop=s.propulsion;


 const avail=availDvMps(prop,prop.fuelKg);
 const predOf=(vec,scr)=>{
  const dv=Math.hypot(vec[0],vec[1],vec[2]);
  const opts={horizonS:18*86400,priceBurn:true};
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



 if(plan.trim&&base.gammaDeg>-7.0&&base.gammaDeg<-5.6){
  plan.mode='free-return';return plan;}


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


  plan.neededMps=Math.abs(bestDv);




  const _useDv=plan.neededMps<=avail?bestDv:
   Math.sign(bestDv)*Math.max(0,avail-5);
  const pred=gammaOf(_useDv);
  plan.vec=vHat.map(x=>x*_useDv);
  plan.dvMps=Math.abs(_useDv);
  plan.perigeeKm=pred.perigeeAltM/1000;
  plan.gammaDeg=pred.gammaDeg;plan.etaS=pred.t;
  plan.affordable=plan.neededMps<=avail;
  if(plan.gammaDeg!==null&&plan.gammaDeg>-8.5&&
     plan.gammaDeg<-3.5)plan.mode='correction-corridor';
  return plan;}
 if(inCorridor){plan.mode='free-return';return plan;}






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




 if(plan.trim&&Math.hypot(vec[0],vec[1],vec[2])>0.5){
  const vHat=unit(sub(s.v,earth.v||_guidZero));
  const along=vec[0]*vHat[0]+vec[1]*vHat[1]+vec[2]*vHat[2];
  vec=vHat.map(x=>x*along);pred=predOf(vec,_retPlanScr2);}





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
 plan.affordable=plan.neededMps<=avail;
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

































function keplerPropagateInto(r0,v0,mu,dt,out){



 if(!out||!out.p||!out.v)return out;
 if(!r0||!v0||!(mu>0)||!Number.isFinite(mu)||!Number.isFinite(dt)||
    !Number.isFinite(norm(r0))||!Number.isFinite(norm(v0))||!(norm(r0)>0)){
  out.p[0]=r0&&Number.isFinite(r0[0])?r0[0]:0;out.p[1]=r0&&Number.isFinite(r0[1])?r0[1]:0;out.p[2]=r0&&Number.isFinite(r0[2])?r0[2]:0;
  out.v[0]=v0&&Number.isFinite(v0[0])?v0[0]:0;out.v[1]=v0&&Number.isFinite(v0[1])?v0[1]:0;out.v[2]=v0&&Number.isFinite(v0[2])?v0[2]:0;
  out.keplerFailed=true;return out;}
 const R0=norm(r0),V02=dot(v0,v0),rv0=dot(r0,v0),sqrtMu=Math.sqrt(mu);
 const alpha=2/R0-V02/mu;
 let chi=sqrtMu*Math.abs(alpha)*dt;
 if(chi===0)chi=sqrtMu*dt/R0;
 if(alpha<0){const a=1/alpha;chi=Math.sign(dt||1)*Math.sqrt(-a)*Math.log(Math.max(1e-12,(-2*mu*alpha*dt)/(rv0+Math.sign(dt||1)*Math.sqrt(-mu*a)*(1-R0*alpha))));if(!Number.isFinite(chi))chi=sqrtMu*dt/R0;}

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
    !Number.isFinite(norm(r1))||!Number.isFinite(norm(r2))||!(norm(r1)>0)||!(norm(r2)>0))return null;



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
 if(Math.abs(dt-tof)>60||!(y>0))return null;
 const f=1-y/R1,g=A*Math.sqrt(y/mu),gdot=1-y/R2;
 if(Math.abs(g)<1e-9)return null;
 const invG=1/g;
 out.v1[0]=(r2[0]-r1[0]*f)*invG;out.v1[1]=(r2[1]-r1[1]*f)*invG;out.v1[2]=(r2[2]-r1[2]*f)*invG;
 out.v2[0]=(r2[0]*gdot-r1[0])*invG;out.v2[1]=(r2[1]*gdot-r1[1])*invG;out.v2[2]=(r2[2]*gdot-r1[2])*invG;
 return out;
}
function lambertTransfer(r1,r2,tof,mu,tolerance){return lambertTransferInto(r1,r2,tof,mu,{v1:[0,0,0],v2:[0,0,0]},tolerance);}
const MARS_CAPTURE=Object.freeze({periAltM:400000,apoRadiusM:2e8});
function marsCaptureDv(vinf){



 if(!Number.isFinite(vinf))return null;
 const rp=bodies.mars[0]+MARS_CAPTURE.periAltM,muM=bodies.mars[1];
 const vHyp=Math.hypot(vinf,Math.sqrt(2*muM/rp));
 const a=(rp+MARS_CAPTURE.apoRadiusM)/2;
 return vHyp-Math.sqrt(muM*(2/rp-1/a));
}
function marsDepartureDv(vinf){
 if(!Number.isFinite(vinf))return null;
 const r=6571000,muE=bodies.earth[1];
 return Math.hypot(vinf,Math.sqrt(2*muE/r))-Math.sqrt(muE/r);
}

function marsTransferPrice(vinfDep,vinfArr){
 const d=marsDepartureDv(vinfDep),c=marsCaptureDv(vinfArr);
 return d===null||c===null?null:d+c;
}
function planMarsTransfer(s,earth,mars){
 if(!s||!s.propulsion||!earth||!earth.p||!mars||!mars.p||!Number.isFinite(norm(earth.p))||!Number.isFinite(norm(mars.p)))return null;









 const muS=bodies.sun[1],prop=s.propulsion;
 const earthV=earth.v||[0,0,0],marsV=mars.v||[0,0,0];
 const accel=(Number.isFinite(prop.thrustN)&&prop.thrustN>0?prop.thrustN:1600)/((Number.isFinite(prop.dryKg)&&prop.dryKg>0?prop.dryKg:10487)+(Number.isFinite(prop.fuelKg)&&prop.fuelKg>0?prop.fuelKg:0)*0.7);
 const leadDays=Math.max(8,Math.min(90,(4400/accel)/86400/0.028));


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
   if(total===null||!Number.isFinite(total))continue;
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

















const _guidZero=[0,0,0],_guidX=[1,0,0],_guidY=[0,1,0];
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
 _retMoonArr={p:[0,0,0],v:[0,0,0]},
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

 const cx=v[1]*h[2]-v[2]*h[1],cy=v[2]*h[0]-v[0]*h[2],
  cz=v[0]*h[1]-v[1]*h[0],km=1/mu,kr=1/r;
 out[0]=cx*km-rVec[0]*kr;out[1]=cy*km-rVec[1]*kr;
 out[2]=cz*km-rVec[2]*kr;return out;}
function _awayInto(rVec,vVec,v,out){

 const k=dot(rVec,vVec)/(v*v);
 out[0]=rVec[0]-vVec[0]*k;out[1]=rVec[1]-vVec[1]*k;
 out[2]=rVec[2]-vVec[2]*k;return out;}
function _rotateAxisInto(v,axis,angle,out){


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


 if(rM<8e8||prop.guidancePhase==='mars-arrival'||
    prop.guidancePhase==='mars-orbit'){
  const hM=_crossInto(rMVec,vMVec,_guidHM);
  const eMVec=_eccInto(vMVec,hM,muM,rM,rMVec,_guidEM);
  const eM=norm(eMVec);
  const periM=dot(hM,hM)/(muM*(1+eM));
  const vrM=dot(rMVec,vMVec)/rM;
  if(prop.guidancePhase==='mars-orbit'){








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








   if(periM<bodies.mars[0]+250000){
    const apoM2=aM*(1+eM);
    if(vrM<0&&rM>bodies.mars[0]+600000){
     const away=_awayInto(rMVec,vMVec,vM,_guidTmp);
     if(norm(away)>1)return _cmdUnitScaled(away,1e6);}
    if(rM>0.75*apoM2)return _cmdUnitScaled(vMVec,1e6);
    return _cmdZero();}


   const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;
   if(cosNuM>Math.cos(0.7))return _cmdUnitScaled(vMVec,-1e6);
   return _cmdZero();
  }




  if(periM<bodies.mars[0]+250000&&rM>bodies.mars[0]+600000){
   const away=_awayInto(rMVec,vMVec,vM,_guidTmp);
   if(norm(away)>1)return _cmdUnitScaled(away,1e6);
  }





  if(rM<2.5e8&&Math.abs(vrM)<0.75*vM&&
     periM>bodies.mars[0]+300000)
   return _cmdUnitScaled(vMVec,-1e6);
  if(rM>3e8&&vrM>0){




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





   const epsTarget=-muE/(2*(bodies.earth[0]+230000));
   if(epsE<epsTarget)return _cmdUnitScaled(vVec,1e6);
   return _cmdZero();
  }
 }
 if(prop.guidancePhase==='mars-departure'){



  if(prop._marsPlanAt===undefined||s.elapsed-prop._marsPlanAt>2*86400){
   prop._marsPlanAt=s.elapsed;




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


  if(!prop._marsRp)prop._marsRp=Math.max(rPeri,bodies.earth[0]+150000);
  const rp=prop._marsRp;
  const eHyp=1+rp*vinf*vinf/muE;
  const nuInf=Math.acos(-1/eHyp);
  const vPeriHat=_rotateAxisInto(vinfHat,normal,-(nuInf-Math.PI/2),_guidTmp3);
  const rPeriDir=_unitInto(_crossInto(vPeriHat,normal,_guidTmp4),_guidTmp4);





  if(epsE>0.85*vinf*vinf/2&&r>1.5e7&&vr>0){
   prop.guidancePhase='mars-cruise';
   prop._marsEscapeAt=s.elapsed;
   prop._marsCorrAt=undefined;
   return _cmdZero();
  }




  const align=_dotUnit(rVec,rPeriDir);





  const arc=e<0.3?1.2:e<0.7?1.1:1.15;





  const nearPerigee=e<0.05?align>Math.cos(0.18):
   cosNu>Math.cos(arc);
  if(!nearPerigee)return _cmdZero();
  if(rPeri<bodies.earth[0]+400000&&vr<0&&e>=0.05)return _cmdZero();










  const vHat=_unitInto(vVec,_guidTmp5);
  const perp=_awayInto(vPeriHat,vHat,1,_guidTmp6);
  const steer=vHat;
  steer[0]=vHat[0]+perp[0]*0.35;steer[1]=vHat[1]+perp[1]*0.35;
  steer[2]=vHat[2]+perp[2]*0.35;
  return _cmdUnitScaled(steer,1e6);
 }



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





   const rpT=bodies.mars[0]+MARS_CAPTURE.periAltM;
   const offDir=_unitInto(_crossInto(
    _unitInto(plan.vinfArrVec||_guidX,_guidTmp),_guidY,_guidTmp2),_guidTmp2);
   const aim=_marsAim;
   aim[0]=arr.p[0]+offDir[0]*rpT;aim[1]=arr.p[1]+offDir[1]*rpT;
   aim[2]=arr.p[2]+offDir[2]*rpT;
   const sol=lambertTransferInto(s.p,aim,tof,muS,_marsSol);
   if(!sol)continue;
   let dvVec=_subInto(sol.v1,s.v,_marsDv);




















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
    return _marsPred;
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
    prop._marsCorrDvVec=mul(unit(best.dvVec),dvMag);
    startBurn(prop,'_marsCorr');prop._marsCorrLast=undefined;
    prop._marsCorrBurning=true;
    return _cmdUnitScaled(best.dvVec,1e6);
   }
  }
 }
 return _cmdZero();
}









function returnPhaseFor(phase,destinationId){
 if(typeof phase!=='string')phase='';
 if(phase&&(phase.indexOf('return-')===0||phase==='earth-entry'))
  return phase;
 if(phase==='lunar-orbit'||phase==='arrival'||
    phase==='lunar-circularise')return 'return-wait';
 if(phase==='transfer')return 'return-transfer';
 if(phase==='mars-cruise'||phase==='mars-arrival'||
    phase==='mars-orbit')return 'return-mars';
 if(phase==='coast-dry'&&destinationId==='mars')return 'return-mars';



 return 'return-deorbit';
}
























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
  if(epsE<0){maybeVentForEntry(s);
   prop.guidancePhase='return-deorbit';return _cmdZero();}
  if(vrE<0&&prop.fuelKg>0){

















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
  if(vrE<0&&periAlt<150000){maybeVentForEntry(s);
   prop.guidancePhase='return-coast';
   prop._teiDv=prop._teiDv||1;prop._retCorrAt=undefined;
   return _cmdZero();}



  return prop.fuelKg>0?_cmdUnitScaled(vVec,-1e6):_cmdZero();
 }




 if(prop._retMarsArrivalAt!==undefined&&
    s.elapsed>prop._retMarsArrivalAt+10*86400&&vrE>0){
  prop._retMarsArrivalAt=undefined;prop._retMarsDepartAt=undefined;
  prop._retMarsVinfDepVec=undefined;prop._retMarsCorrAt=undefined;
  prop._retMarsPricedDvMps=undefined;
  prop._retMarsVinfTargetMps=undefined;}

































 const chainFrac=accel=>0.15*Math.max(0.35,Math.min(1,
  0.05/Math.max(1e-6,accel||0.042)));
 const escapePlan=(ctx,vinfDepVec,delayD)=>{
  const vinfDep=norm(vinfDepVec);
  const accel=ctx.accel||0.042;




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
  const gateV2=2*ctx.muMars/3e8;
  const maint=Math.min(40,0.15*Math.max(0,delayD||0));
  let best=null;
  for(let frac=0;frac<=1.0001;frac+=0.05){
   const vinfAct=vinfDep*frac;
   const escImp=Math.sqrt(2*ctx.muMars/ctx.rpM+
    vinfAct*vinfAct)-ctx.vpM;
   if(escImp>arcDv)continue;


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
  if(!best){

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




 const tryTof=(best,fromP,fromV,delayD,tofD,shiftD,boundCtx,dvOnly)=>{
  const tof=tofD*86400;if(tof<17280)return best;







  const arr=keplerPropagateInto(earthAimP,earthAimV,muS,
   (delayD+tofD)*86400,_marsArr);
  if(arr.keplerFailed)return best;
  if(moon){
   const rel=keplerPropagateInto(moonRelP,moonRelV,
    muE+bodies.moon[1],(delayD+tofD)*86400,_retMoonArr);
   if(!rel.keplerFailed)for(let k=0;k<3;k++){
    arr.p[k]-=moonW*rel.p[k];arr.v[k]-=moonW*rel.v[k];}
  }











  let nearVinf=0,nearBHat=null;
  {const dx=fromP[0]-earth.p[0],dy=fromP[1]-earth.p[1],
    dz=fromP[2]-earth.p[2],rr=Math.sqrt(dx*dx+dy*dy+dz*dz);
   if(rr<5e8){
    const vx=fromV[0]-earthV[0],vy=fromV[1]-earthV[1],
     vz=fromV[2]-earthV[2];
    const eps=(vx*vx+vy*vy+vz*vz)/2-muE/Math.max(1,rr);
    if(eps>0){nearVinf=Math.sqrt(2*eps);
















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




























  let dvCost,plan=null;
  const accel=(Number.isFinite(prop.thrustN)&&prop.thrustN>0?prop.thrustN:1600)/
   Math.max(1,(prop.dryKg||0)+(prop.fuelKg||0));
  if(boundCtx){plan=escapePlan(boundCtx,dvVec,delayD);
   dvCost=plan.cost;}
  else dvCost=norm(dvVec)*(1+chainFrac(accel))+30;
  const availDv=(Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0*Math.log(
   Math.max(1,((prop.dryKg||0)+(prop.fuelKg||0))/
    Math.max(1,prop.dryKg||1)));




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






 const priceWindow=(fromP,fromV,boundCtx)=>{
  let best=null;
  for(let delayD=0;delayD<=760;delayD+=20){
   const dep=delayD===0?null:
    keplerPropagateInto(fromP,fromV,muS,delayD*86400,_marsEsc);
   if(dep&&dep.keplerFailed)continue;
   for(let tofD=140;tofD<=400;tofD+=20)
    best=tryTof(best,dep?dep.p:fromP,dep?dep.v:fromV,delayD,tofD,0,boundCtx);
  }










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


   prop._retMarsVinfDepVec=best.dvVec.slice();
   prop._retMarsVinfDepMps=norm(best.dvVec);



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











   const vinfTarget=Number.isFinite(prop._retMarsVinfTargetMps)?
    prop._retMarsVinfTargetMps:
    prop._retMarsVinfDepVec?
     escapePlan(boundCtx,prop._retMarsVinfDepVec,0).vinfTarget:0;
   const targetEps=vinfTarget*vinfTarget/2;
   if(epsMars<targetEps||epsMars<0){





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







     const apoM=aM>0?aM*(1+eM):0;
     if(apoM>0&&rMars<0.5*apoM){
      prop._retMarsMaintBurned=undefined;
      prop._retMarsMaintActive=false;}
     if(prop.fuelKg>0&&apoM>0&&rpM-bodies.mars[0]<350000&&
        rMars>0.92*apoM&&cosNuM<-Math.cos(0.5)){
      if(prop._retMarsMaintBurned===undefined)
       startBurn(prop,'_retMarsMaint');




      if(trackBurn(prop,'_retMarsMaint')<12){
       prop._retMarsMaintActive=true;
       return _cmdUnitScaled(vMVec,1e6);}
     }
     prop._retMarsMaintActive=false;
     return _cmdZero();}
    if(!(prop.fuelKg>0))return _cmdZero();




    if(eM<0.05&&prop._retMarsVinfDepVec&&
       s.elapsed<prop._retMarsDepartAt&&
       dot(vMVec,prop._retMarsVinfDepVec)/
        Math.max(1e-20,vMars*norm(prop._retMarsVinfDepVec))<
        Math.cos(0.7))
     return _cmdZero();





    if(eM<0.05||cosNuM>Math.cos(0.7))
     return _cmdUnitScaled(vMVec,1e6);
    if(epsMars<0)return _cmdZero();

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






 if(mars){
  const rMarsNow=_dist(s.p,mars.p);
  if(rMarsNow<3e8)return _cmdZero();
 }
 if(prop._retMarsArrivalAt===undefined){
  if(prop._retMarsCorrAt!==undefined&&
     s.elapsed-prop._retMarsCorrAt<10*86400)return _cmdZero();
  prop._retMarsCorrAt=s.elapsed;
  if(!priceWindow(s.p,s.v))return _cmdZero();
  prop._retMarsCorrAt=undefined;
 }


 if(s.elapsed<prop._retMarsDepartAt-5*86400)return _cmdZero();
 const arrivalAt=prop._retMarsArrivalAt;
 const tofS=arrivalAt-s.elapsed;
 if(tofS<21600)return _cmdZero();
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









 if(tofS<=150*86400&&best.aim){
  const tofR=best.arrivalAt-s.elapsed,nodeH=21600;
  const nodes=Math.max(1,Math.ceil(tofR/nodeH));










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


 const reserve=tofS>30*86400?100:20;
 const dvMag=Math.min(norm(best.dvVec),Math.max(0,availDv-reserve));
 prop._retMarsCorrDv=dvMag;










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




















function separateUpperStage(s,reason){
 const prop=s.propulsion,us=prop?.upperStage;
 if(!us||!us.attached)return false;
 const earthV=prop._tliEarthV||[0,0,0];
 const rel=[s.v[0]-earthV[0],s.v[1]-earthV[1],s.v[2]-earthV[2]];
 const rv=norm(rel),mD=(prop.dryKg||0)+(prop.fuelKg||0);
 const mS=(us.dryKg||3900)+Math.max(0,us.fuelKg||0);
 if(rv>0&&mD>0){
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
  if(!(us.fuelKg>0.5)){
   separateUpperStage(s,'tli-cutoff');
   prop._apsisDir=null;
   prop._phaseChecked=false;prop._alignChecked=false;






   if(prop._directTli){prop.guidancePhase='final';
    prop._directFinal=true;prop._directFinalStartS=s.elapsed;
    startBurn(prop,'_directFinal');}
   else prop.guidancePhase=null;
   return _cmdZero();
  }
  prop._tliBurning=true;
  return _cmdUnitScaled(vVec,1e6);
 }
 prop.guidancePhase='upper-stage-tli-wait';prop._tliBurning=false;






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


  us.ignitionPlaneDeg=planeDeg;prop._tliBurning=true;
  return _cmdUnitScaled(vVec,1e6);
 }


 if(rPeri<bodies.earth[0]+260000&&prop.fuelKg>250)
  return parkingMaintenanceCmd(s,earth);
 return _cmdZero();
}














let _splashSurfaceClassifier278=null;
function setSplashSurfaceClassifier278(fn){
 _splashSurfaceClassifier278=typeof fn==='function'?fn:null;
 return !!_splashSurfaceClassifier278;}
function getSplashSurfaceClassifier278(){
 return _splashSurfaceClassifier278;}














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




















 const maxCoastDt=opts.coastDtS||600;
 let t=s.elapsed;const t0=t;
 let lastPhase=null;const phases=[],burns=[],burnSeen={};
 let minMoon=Infinity,minMoonT=null,capture=null,entry=null,
  splash=null,tei=null,ignition=null,parkingWaitS=0;
 const startFuel=prop.fuelKg,startUsFuel=prop.upperStage?
  prop.upperStage.fuelKg:null;
 let steps=0,polls=0,coastSkips=0,wallBudgetHit=false;


 const _fires303={},_phasePolls303={};
 const wall0=Date.now();
 const _searchTimers=[['_retCheckAt',7200],['_retFreeAt',21600],
  ['_corrAt',10800],['_retCorrAt',10800]];



































 const _stretchCadence={_retCheckAt:10800,_retFreeAt:21600,
  _corrAt:10800};
 const _stretchCap={_retCheckAt:16,_retFreeAt:16,_corrAt:2};
 const _stretchMinFrac={_corrAt:0.25};
 const _stretchSeen={};
 let searchStretch=1,searchStretchDay=null;








 const _stretchFactor=()=>{
  if(!(opts.maxWallMs>0)||!capture)return 1;
  const ageD=(t-capture.atS)/86400,scale=opts.maxWallMs/1000;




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








   dt=md<8e7?10:rE<3e7?5:240;
   if(eAlt<300000&&ph0==='earth-entry')dt=0.5;
   if(eAlt<20000)dt=0.5;
  }
  else if(eAlt<20000||(eAlt<300000&&ph0==='earth-entry'))dt=0.5;
  else if(burning)dt=Math.max(2,Math.min(10,0.01*tau));
  else{





   const _coarse=searchStretch>=4&&
    (ph0==='return-wait'||ph0==='lunar-orbit');
   dt=Math.max(5,Math.min(_coarse?1800:maxCoastDt,
    (_coarse?0.03:0.01)*tau));
   if(ph0==='upper-stage-tli-wait'||ph0==='parking')
    dt=Math.min(dt,20);
   else if(ph0==='return-tei-armed')dt=Math.min(dt,120);
   else if(ph0==='arrival'||ph0==='transfer')dt=Math.min(dt,60);
   else if(ph0==='lunar-circularise')dt=Math.min(dt,60);
   else if(ph0==='lunar-orbit')dt=Math.min(dt,120);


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
       _v!==_stretchSeen[_field]){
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
 }catch(e){ }
 return cmd;}
function _finitePropulsionCmdInner291(s,target,points){
 const prop=s.propulsion;if(!prop)return null;




 prop.noFuel=!(prop.fuelKg>0);
 let earth=null,moon=null,mars=null;
 for(const b of points){
  if(!earth&&b.id==='earth')earth=b;
  else if(!moon&&b.id==='moon')moon=b;
  else if(!mars&&b.id==='mars')mars=b;}
 if(!earth||!moon)return null;
 const shipMoonDist0=_dist(s.p,moon.p);
 const targetEarthDist=_dist(target.p,earth.p);
















 if(prop.guidancePhase==='coast-dry'&&prop.fuelKg>0){
  if(prop.returnToEarth||prop.destinationId==='earth'){
   prop.returnToEarth=true;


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


 if(prop.upperStage?.attached){
  if(returnMode||(prop.destinationId&&prop.destinationId!=='moon')){
   separateUpperStage(s,returnMode?'return-commanded':'retargeted');
   if(prop.guidancePhase==='upper-stage-tli'||
      prop.guidancePhase==='upper-stage-tli-wait')
    prop.guidancePhase=returnMode?'return-deorbit':null;
  }else return upperStageTliCmd(s,earth,moon);
 }
 if(targetEarthDist<2e7&&!returnMode)return parkingMaintenanceCmd(s,earth);

 if(prop.noFuel){
  if(prop.guidancePhase==='return-deorbit')prop.guidancePhase='return-coast';
  else if(prop.guidancePhase==='departure'||prop.guidancePhase==='phasing'||prop.guidancePhase==='final'||prop.guidancePhase==='rephase'||prop.guidancePhase==='transfer'||prop.guidancePhase==='arrival'||prop.guidancePhase==='lunar-circularise')prop.guidancePhase='coast-dry';
  if(prop.guidancePhase==='coast-dry')return _cmdZero();
 }





 if(prop.destinationId&&!returnMode&&prop.destinationId!=='moon'&&prop.destinationId!=='mars'&&prop.destinationId!=='earth')return null;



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
 const _hN=norm(h),rPeri=eps<0?a*(1-e):_hN*_hN/(mu*(1+e)),rApo=eps<0?a*(1+e):Infinity;
 const epsTarget=-mu/(rPeri+0.98*moonDist);
 const cosNu=e>1e-6?dot(eVec,rVec)/(e*r):1,vr=dot(rVec,vVec)/r;
 if(returnMode){









  const muM=bodies.moon[1],rMVec=_subInto(s.p,moon.p,_guidRM),
   vMVec=_subInto(s.v,moon.v||_guidZero,_guidVM);
  const rM=norm(rMVec),vM=norm(vMVec),vrM=dot(rMVec,vMVec)/Math.max(1,rM);
  const epsM=vM*vM/2-muM/rM;
  if(!prop.guidancePhase||prop.guidancePhase==='lunar-orbit'||
     prop.guidancePhase==='arrival'||
     prop.guidancePhase==='lunar-circularise')prop.guidancePhase='return-wait';
  if(prop.guidancePhase==='return-transfer'){








   const periAlt=rPeri-bodies.earth[0];
   if(shipMoonDist<1.2e8&&(epsM<0||vrM<0)){
    prop.guidancePhase='return-wait';return _cmdZero();}
   if(periAlt<40000&&vr<0){prop.guidancePhase='return-coast';
    prop._teiDv=prop._teiDv||1;prop._retCorrAt=undefined;
    return _cmdZero();}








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
        Math.abs(plan.basePerigeeKm-65))&&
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



   const periAlt=rPeri-bodies.earth[0];
   if(eps>=0){if(vr<0&&periAlt<70000){prop.guidancePhase='return-coast';return _cmdZero();}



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
         Math.abs(plan.basePerigeeKm-65)))
      return startReturnCorrection(s,plan);}
    if(shipMoonDist>5e7)return _cmdZero();
    return _cmdUnitScaled(vVec,-1e6);}
   if(periAlt<40000){if(s.returnVehicle&&!s.returnVehicle.trunkJettisoned&&!s.returnVehicle.kitAttached)jettisonTrunk(s);prop._returnWarning=null;prop.guidancePhase='return-coast';return _cmdZero();}



   {const _ra=Math.max(r,rApo),_rpT=bodies.earth[0]+40000,
     _vApo=Math.sqrt(Math.max(0,mu*(2/_ra-1/Math.max(1,a)))),
     _vTgt=Math.sqrt(Math.max(0,mu*(2/_ra-2/(_ra+_rpT)))),
     _need=Math.max(0,_vApo-_vTgt),_avail=availDvMps(prop,prop.fuelKg);
    prop._returnWarning=_need>_avail?
     'Return deorbit needs ~'+Math.round(_need)+' m/s at apoapsis, available '+
     Math.round(_avail)+' m/s — burning what is aboard; physics decides.':null;}
   if(vr<200){



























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
  if(prop.guidancePhase==='return-wait'&&epsM>0&&vrM>0&&rM>2e7){prop.guidancePhase='return-coast';prop._teiDv=prop._teiDv||1;prop._retCorrAt=undefined;return _cmdZero();}
  if(prop.guidancePhase==='return-wait'||prop.guidancePhase==='return-tei-armed'){


   if(epsM<0){
    const hM=_crossInto(rMVec,vMVec,_guidHM),
     eMVec=_eccInto(vMVec,hM,muM,rM,rMVec,_guidEM),eM=norm(eMVec);
    const aM=-muM/(2*epsM),apoM=aM*(1+eM);
    const cosNuM=eM>1e-6?dot(eMVec,rMVec)/(eM*rM):1;






    if(prop.guidancePhase==='return-wait'&&apoM>3.5e7&&cosNuM>Math.cos(1.2)&&prop.fuelKg>Math.max(400,((prop.dryKg||10000)+prop.fuelKg)*(1-Math.exp(-320/((prop.ispS||300)*G0))))){if(prop._retApoMaintBurned===undefined)startBurn(prop,'_retApoMaint');if(trackBurn(prop,'_retApoMaint')<250)return   _cmdUnitScaled(vMVec,-1e6);}
























    const periM=aM*(1-eM);
    if(prop.guidancePhase==='return-wait'&&
       periM<bodies.moon[0]+(lunarShape304(prop)?
        LUNAR_SHAPE_PERI_FLOOR304_M:1.2e6)&&rM>0.92*apoM&&




       cosNuM<-Math.cos(0.5)&&prop.fuelKg>250){
     if(prop._retMaintBurned===undefined){
      startBurn(prop,'_retMaint');}
     if(trackBurn(prop,'_retMaint')<70)
      return _cmdUnitScaled(vMVec,1e6);
    }
   }






   if(prop.guidancePhase==='return-wait'){
    if(prop._retWaitSince===undefined)prop._retWaitSince=s.elapsed;
    if(prop._retFirstWait===undefined)prop._retFirstWait=s.elapsed;
    const _hShip=_crossInto(rMVec,vMVec,_guidTmp),
     _hMoon=_crossInto(moonVec,
      _subInto(moon.v||_guidZero,earth.v||_guidZero,_guidTmp2),_guidTmp3);
    const _incCos=_dotUnitUnit(_hShip,_hMoon);
    prop._retIncDeg=Math.acos(Math.max(-1,Math.min(1,_incCos)))*180/Math.PI;





    if(s.elapsed-prop._retWaitSince>12*86400&&prop.fuelKg>500&&(prop._retShapeTotal||0)<30&&prop._retIncDeg<25){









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



    if(rM<1.6e7&&(vrM>=0||timeToPeriluneS(rMVec,vMVec,muM)<=
       (prop._teiDv||0)/2/(effectiveThrustN(prop)/
       (prop.dryKg+prop.fuelKg)))){prop.guidancePhase='return-tei';
     startBurn(prop,'_tei');prop._teiLast=undefined;
     prop._teiCheckAt=undefined;prop._teiExtendedMps=0;
     prop._teiCutoff=undefined;}
    else return _cmdZero();
   }else{


















    const hMw=_crossInto(rMVec,vMVec,_guidHM),
     eMw=norm(_eccInto(vMVec,hMw,muM,rM,rMVec,_guidEM));
    const circularWait=epsM<0&&eMw<0.08&&rM<4e6;
    const gammaTarget=circularWait?-6.6:-4.6;
    if((circularWait||(vrM<0&&rM<2e7))&&
        (prop._retCheckAt===undefined||
        s.elapsed-prop._retCheckAt>(circularWait?7200:10800))){
     prop._retCheckAt=s.elapsed;
     const avail=(Number.isFinite(prop.ispS)&&prop.ispS>0?prop.ispS:300)*G0*
      Math.log((prop.dryKg+prop.fuelKg)/prop.dryKg);
     let best=null;const loByAng={},hiByAng={};const _moonPred=moonPredictor(earth,moon);




















     const stuck=!circularWait&&prop._retFirstWait!==undefined&&
      s.elapsed-prop._retFirstWait>8*86400;
     const angles=circularWait?[0]:stuck?
      [0,-0.15,0.15,-0.3,0.3,-0.45,0.45,-0.6,0.6,-0.75,0.75,
       -0.9,0.9,-1.05,1.05,-1.2,1.2]:
      [0,-0.15,0.15,-0.3,0.3,-0.45,0.45,-0.6,0.6,-0.9,0.9];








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








       const score=circularWait?Math.abs(pred.entry.gammaDeg-gammaTarget)+dv*0.0002+Math.abs(ang)*0.7:dv+25*Math.abs(pred.entry.gammaDeg-gammaTarget)+15*Math.abs(ang);
       if(!best||score<best.score)best={dv,gammaDeg:pred.entry.gammaDeg,speedMps:pred.entry.speedMps,score,ang};
       if(!hiByAng[ang]||dv<hiByAng[ang].dv)hiByAng[ang]={dv};
      }else if(!pred.moonImpact&&
       (!loByAng[ang]||dv>loByAng[ang].dv))loByAng[ang]={dv};
     }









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



     prop._retDiag={availDv:avail,impacts:impactCount,
      candidates:candidateCount,
      bestPerigeeKm:bestPerigee?bestPerigee.perigeeAltM/1000:null,
      bestPerigeeDv:bestPerigee?bestPerigee.dv:null,
      bestPerigeeAng:bestPerigee?bestPerigee.ang:null,
      reservePerigeeKm:bestPerigeeReserve?bestPerigeeReserve.perigeeAltM/1000:null,
      reserveDv:bestPerigeeReserve?bestPerigeeReserve.dv:null};





























     let noCheaperFuture=false;
     const teiGood=best?(circularWait?best.score<1.3:
      Math.abs(best.gammaDeg-gammaTarget)+
      Math.abs(best.ang||0)*0.7<0.6):false;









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
   if(teiBurned>=(prop._teiDv||0)-0.001||prop.fuelKg<=0){
    prop.guidancePhase='return-coast';prop._retCorrAt=undefined;
    return _cmdZero();
   }










   if(prop._teiCheckAt===undefined||
      s.elapsed-prop._teiCheckAt>120){
    prop._teiCheckAt=s.elapsed;
    const _mp=moonPredictor(earth,moon);
    const remain=Math.max(0,(prop._teiDv||0)-teiBurned);
    const coastNow=predictEarthReturnInto(s,earth,moon,0,
     {horizonS:18*86400},_retPredBase,_mp);
    const coastGamma=coastNow.entry?coastNow.entry.gammaDeg:null;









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



   if(prop.guidancePhase==='return-coast'&&epsM<0&&
      shipMoonDist<4e7&&r>2e8){
    prop.guidancePhase='return-wait';return _cmdZero();}




   if(r<2e7&&vr<0)maybeVentForEntry(s);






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
     (vr<0&&planErr<baseErr);




    if(plan.dvMps>=0.5&&prop.fuelKg>3&&
       (plan.mode==='correction-corridor'||
        (improves&&(plan.perigeeKm<3000||plan.dvMps<=40||
         (prop._retCorrTotalMps||0)<90)))&&
       !(plan.trim&&(prop._retTrimTotalMps||0)>=2.4)&&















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
    prop._retCorrAt=s.elapsed+32400;
   }
   return _cmdZero();
  }
  if(prop.guidancePhase==='earth-entry'){
   if(r-bodies.earth[0]>150000&&vr>0){prop.guidancePhase='return-coast';





    if(s.returnVehicle)s.returnVehicle.entryBankDeg=undefined;
    return _cmdZero();}


















   const rv=s.returnVehicle;
   if(rv&&rv.phase==='capsule'&&!rv.bankManual){
    const gammaDeg=Math.asin(Math.max(-1,Math.min(1,vr/Math.max(1,v))))*180/Math.PI;
    const altM=r-bodies.earth[0];
    if(rv.entryBankDeg===undefined&&v>9000&&altM<122000){
     rv.entryBankDeg=Math.max(0,Math.min(105,65+(gammaDeg+6.3)*65));
     rv.entryGammaDeg302=Math.round(gammaDeg*100)/100;
     rv.entryAltM302=Math.round(altM);rv.entrySpeedMps302=Math.round(v);}
    if(v<3500)rv.bankCommandRad=0;
    else{
     let bankDeg=rv.entryBankDeg===undefined?(v>9000?65:30):rv.entryBankDeg;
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






















 const _moonVelVec=_subInto(moon.v||_guidZero,earth.v||_guidZero,_guidMoonVel);
 const _moonNormal=norm(_moonVelVec)>1?
  _unitInto(_crossInto(moonVec,_moonVelVec,_guidTmp),_guidMoonNormal):null;
 const _shipNormal=_unitInto(h,_guidShipNormal);
 let _planeAngle=0;
 if(_moonNormal){









  const d=Math.max(-1,Math.min(1,dot(_shipNormal,_moonNormal)));
  _planeAngle=Math.acos(d);
  prop._planeAngleDeg=_planeAngle*180/Math.PI;
  prop._planeRetrograde=d<0;
 }
 if(!prop.guidancePhase||(prop.guidancePhase==='parking'&&prop.destinationId==='moon')){prop.guidancePhase=
   eps>=epsTarget?'transfer':rApo>bodies.earth[0]+(prop.lunarOrbitAltKm>0?1.15e8:1e8)?'phasing':'departure';
  if(prop.guidancePhase==='phasing')prop._phasingSince=s.elapsed;}
 if(prop._departureProgress){const _dp=prop._departureProgress;
  _dp.phase=prop.guidancePhase;
  _dp.apoAltKm=Number.isFinite(rApo)?Math.max(0,(rApo-bodies.earth[0])/1000):null;
  _dp.targetApoKm=100000;_dp.planeDeg=_planeAngle*180/Math.PI;
  _dp.usedDvMps=prop.usedDeltaVMps||0;}
 else prop._departureProgress={phase:prop.guidancePhase,apoAltKm:Number.isFinite(rApo)?Math.max(0,(rApo-bodies.earth[0])/1000):null,targetApoKm:100000,planeDeg:_planeAngle*180/Math.PI,usedDvMps:prop.usedDeltaVMps||0};
 if(prop.guidancePhase==='departure'){



  if(rApo>bodies.earth[0]+(prop.lunarOrbitAltKm>0?1.15e8:1e8)){
   prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;}
















  else if(rApo>bodies.earth[0]+5e7&&
      rPeri<bodies.earth[0]+350000&&cosNu<-Math.cos(0.5)&&
      prop.fuelKg>250)return maintenanceCmd(prop,s,vVec)||_cmdZero();
  else{










   if(_planeAngle>0.61&&rApo<bodies.earth[0]+2e7){prop._planeWait=true;if(prop._planeWaitSince===undefined)prop._planeWaitSince=s.elapsed;prop._planeWaitS=s.elapsed-prop._planeWaitSince;prop._planeWaitInfeasible=prop._planeWaitS>2*86400;   if(rPeri<bodies.earth[0]+260000&&prop.fuelKg>250)return parkingMaintenanceCmd(s,earth);return _cmdZero();} prop._planeWait=false;prop._planeWaitSince=undefined;prop._planeWaitInfeasible=false;
   const nodeArc=!_moonNormal||_planeAngle<=0.05||
    Math.abs(_dotUnit(rVec,_moonNormal))<0.15;
   const perigeeSide=_planeAngle<=0.05||e<0.1||dot(rVec,eVec)>0;









   if(!prop._apsisDir){















    if(_moonNormal&&_planeAngle>0.05){
     const nodeDir=_unitInto(
      _crossInto(_shipNormal,_moonNormal,_guidTmp),_guidTmp);
     const _sgn=dot(nodeDir,rVec)<0?-1:1;
     prop._apsisDir=[nodeDir[0]*_sgn,nodeDir[1]*_sgn,nodeDir[2]*_sgn];
    }else prop._apsisDir=unit(rVec);
   }






















   if(e>(_planeAngle>0.05?0.01:0.03)){
    if(prop._apsisDir)_unitInto(eVec,prop._apsisDir);
    else prop._apsisDir=unit(eVec);}
   const apsisArc=e>=0.1||
    _dotUnit(rVec,prop._apsisDir)>Math.cos(0.8);
   if(nodeArc&&perigeeSide&&apsisArc&&
      (perigeeBurnNow(e,cosNu,rPeri,vr)||
       (_planeAngle>0.05&&e>=0.1&&r<3e7&&cosNu>0.5))){
    prop._depLastBurnAt=s.elapsed;
    return _cmdUnitScaled(vVec,1e6);
   }






   if(prop._depLastBurnAt===undefined)prop._depLastBurnAt=s.elapsed;



   if(prop._depWatchdogUntil!==undefined&&s.elapsed<prop._depWatchdogUntil&&(_planeAngle<=0.61||(nodeArc&&apsisArc&&perigeeSide))&&
      prop.fuelKg>0&&rApo<bodies.earth[0]+1.4e8&&r<3e7&&vr>=-200&&cosNu>0.5){
    prop._depLastBurnAt=s.elapsed;
    return _cmdUnitScaled(vVec,1e6);
   }
   if(s.elapsed-prop._depLastBurnAt>10000&&(_planeAngle<=0.61||(nodeArc&&apsisArc&&perigeeSide))&&prop.fuelKg>0&&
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
















   if(prop._phasingSince===undefined)prop._phasingSince=s.elapsed;
   const moonNormal=_moonNormal,shipNormal=_shipNormal;
   const planeAngle=_planeAngle;
   if(prop._phaseAdjustDv){




    if(!perigeeBurnNow(e,cosNu,rPeri,vr)){
     prop._phaseAdjustLast=undefined;return _cmdZero();}
    prop._phaseAdjustLast=s.elapsed;
    if(trackBurn(prop,'_phaseAdjust')>=Math.abs(prop._phaseAdjustDv)-0.001)
     prop._phaseAdjustDv=0;
    else return _cmdUnitScaled(vVec,Math.sign(prop._phaseAdjustDv)*1e6);
   }












   if(prop._alignDir){
    prop._alignLast=s.elapsed;prop._depLastBurnAt=s.elapsed;
    if(trackBurn(prop,'_align')>=(prop._alignDv||60)-0.001)prop._alignDir=null;
    else return _cmdMul(prop._alignDir,1e6);
   }
   const _rOff=moonNormal?Math.asin(Math.min(1,Math.abs(_dotUnit(rVec,moonNormal)))):0;









   if(moonNormal&&planeAngle>0.05&&r>0.9*rApo&&
      cosNu<-Math.cos(0.15)&&prop.fuelKg>700&&eps<0&&
      !prop._alignChecked){




    if(!(prop._alignPassBudget>0))prop._alignPassBudget=
     Math.min(300,Math.max(120,2*norm(vVec)*Math.sin(planeAngle/2)+60));




    const alignChunk=Math.min(60,Math.max(15,
     2*norm(vVec)*Math.sin(planeAngle/2)));
    const score=(dvVec)=>{




     const vv=_guidTmp4,hh=_guidTmp5,ev=_guidTmp6;
     vv[0]=vVec[0]+dvVec[0];vv[1]=vVec[1]+dvVec[1];
     vv[2]=vVec[2]+dvVec[2];
     _crossInto(rVec,vv,hh);
     _eccInto(vv,hh,mu,r,rVec,ev);
     const d=Math.max(-1,Math.min(1,_dotUnit(hh,moonNormal)));
     const apoOff=norm(ev)>1e-6?
      Math.abs(_dotUnit(ev,moonNormal)):0;
     return Math.acos(d)+0.05*apoOff;
    };
    const base=score(_guidZero);
    let bestDir=null,bestScore=base,bestBasis=null;
    const cands=_guidCand;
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
     const _sd=_guidTmp;
     _sd[0]=dir[0]*alignChunk;_sd[1]=dir[1]*alignChunk;_sd[2]=dir[2]*alignChunk;
     const sc=score(_sd);
     if(sc<bestScore-0.002){bestScore=sc;bestDir=dir;bestBasis=idx;}
    }
    prop._alignScore=bestScore;prop._alignBase=base;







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







   if(planeAngle<=0.05){prop._phasingWarning=null;
    if(prop._departureProgress)prop._departureProgress.warning=null;}
   if(r<0.75*rApo){prop._alignChecked=false;prop._alignPassBudget=0;}
   if(_rOff>0.05)prop._forcedAlignChecked=false;





















   if(moonNormal&&_rOff<0.02&&r>2e7){prop._nodeGateSeen=(prop._nodeGateSeen||0)+1;
    prop._nodeGateV=Math.round(norm(vVec));prop._nodeGatePlaneDeg=Math.round(planeAngle*180/Math.PI*100)/100;
    prop._nodeGateForced=!!prop._forcedAlignChecked;}
   if(moonNormal&&planeAngle>0.05&&_rOff<0.02&&r>2e7&&




      (norm(vVec)<=2500||2*norm(vVec)*
       Math.sin(Math.max(0,planeAngle-0.035)/2)<=100||
       prop.fuelKg>2500)&&








      (planeAngle<=0.15||s.elapsed-(prop._phasingSince??s.elapsed)>5*86400)&&
      prop.fuelKg>700&&eps<0&&!prop._alignDir&&!prop._forcedAlignChecked){
    const vMag=norm(vVec),
     proj=_awayInto(vVec,moonNormal,1,_guidTmp);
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













   if(r<0.75*rApo)prop._apoMaintArc=false;
   if(rPeri<bodies.earth[0]+350000&&cosNu<-Math.cos(0.5)&&
      prop.fuelKg>700){const _mc=apoMaintCmd(prop,vVec,shipMoonDist);
    if(_mc)return _mc;}
   if(r<2e7&&vr<0&&!prop._phaseChecked){
    prop._phaseChecked=true;
    const _moonPred=moonPredictor(earth,moon);




    const pred=predictMoonApproachInto(s,earth,moon,true,0,
     {horizonS:24*86400},_moonBestBase,_moonPred);
    prop._phaseMissKm=pred.dist/1000;
    prop._phaseMissAsOfS=s.elapsed;
    const periAngle=(pred.err&&pred.moonDir&&pred.dist>0)?
     Math.acos(Math.max(-1,Math.min(1,
      -_dotUnit(pred.err,pred.moonDir)))):0;
    prop._phasePeriAngleDeg=periAngle*180/Math.PI;




    prop._predCaptureAvailMps=predCaptureAvailMps(prop,pred,
     pred.fuelUsedKg);
    const _marginOk=!captureMarginFloorApplies(prop)||
     prop._predCaptureAvailMps>=CAPTURE_MARGIN_FLOOR_MPS||
     availDvMps(prop,prop.fuelKg)<500;
    if(pred.dist<3e7&&planeAngle<=0.05&&_marginOk)  prop.guidancePhase='final';
    else if(prop._phaseAdjustFinalAt!==undefined&&
     s.elapsed>prop._phaseAdjustFinalAt+
      2*Math.PI*Math.sqrt(a*a*a/mu)){
     prop._phaseAdjustFinalAt=undefined;


    }
    else if(prop._phaseAdjustFinalAt!==undefined&&
     s.elapsed>=prop._phaseAdjustFinalAt-0.6*2*Math.PI*Math.sqrt(a*a*a/mu)&&
     pred.dist<5e7&&planeAngle<=0.05&&_marginOk){








     prop.guidancePhase='final';prop._phaseAdjustFinalAt=undefined;
    }
    else if(prop.fuelKg>1750&&planeAngle<=0.05&&eps<0&&







     s.elapsed-(prop._phasingSince??s.elapsed)>(planeAngle>0.05?5:pred.dist>5e7?2:5)*86400  &&
     s.elapsed-(prop._phaseAdjustSearchAt??-Infinity)>
      2*Math.PI*Math.sqrt(a*a*a/mu)){
     prop._phaseAdjustSearchAt=s.elapsed;
     const period=2*Math.PI*Math.sqrt(a*a*a/mu);
     let bestDv=0,bestDist=pred.dist,bestScore=Infinity,
      bestTotalKg=Infinity,bestOrbits=1,bestCaptureAvail=-Infinity;








     const vPeri=Math.sqrt(Math.max(0,mu*(2/rPeri-1/a)));
     const dvFinalCap=Math.sqrt(Math.max(0,
      2*(epsTarget+mu/rPeri)))-vPeri-10;






     const tryAdjust=(dv,orbits)=>{
      if(dv>dvFinalCap||dv===0)return;
      const m=predictMoonApproachInto(s,earth,moon,true,0,
       {finalDelayS:Math.max(0,orbits*period-3600),
        horizonS:24*86400,adjustDv:dv},_moonBestCand,_moonPred);






      const totalKg=m.fuelUsedKg||0;
      const score=totalKg+m.dist/2e4;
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
     prop._phaseAdjustCaptureAvailMps=bestCaptureAvail;



     prop._phaseAdjustAsOfS=s.elapsed;
     prop._phaseAdjustAsOfPhase=prop.guidancePhase;























     if(bestDv!==0&&(bestDist<1.5e7||
        (captureMarginFloorApplies(prop)&&bestDist<3e7&&
         bestCaptureAvail>=CAPTURE_MARGIN_FLOOR_MPS+75))&&
        bestDist<pred.dist*0.8&&
        bestTotalKg<prop.fuelKg-2100&&
        (!captureMarginFloorApplies(prop)||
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








  if(eps<epsTarget&&_planeAngle>0.05&&r<3e7){prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;return _cmdZero();}














  if(eps<epsTarget&&r<2e7&&vr<0&&!prop._phaseChecked){
   prop._phaseChecked=true;
   const _finalPred=predictMoonApproachInto(s,earth,moon,true,0,
    {horizonS:24*86400},_moonBestBase,moonPredictor(earth,moon));
   prop._finalMissKm=_finalPred.dist/1000;
   prop._finalMissAsOfS=s.elapsed;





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
  if(r<0.75*rApo)prop._apoMaintArc=false;
  if(rPeri<bodies.earth[0]+350000&&r>0.9*rApo&&cosNu<-0.877){
   const _mc=apoMaintCmd(prop,vVec,shipMoonDist);
   if(_mc)return _mc;}








  if(eps>=epsTarget||(captureMarginFloorApplies(prop)&&
      eps<0&&rApo>=0.9*moonDist&&vr>0&&shipMoonDist<1.8e8)){
   prop.guidancePhase='transfer';prop._directFinal=false;}
  else if(prop._directFinal){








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
   prop._corrTotalDv=0;  }
  if(shipMoonDist<1e8)prop.guidancePhase='arrival';
  else if(eps>=0&&vr>0){return _cmdUnitScaled(vVec,-1e6);}
  else{

   if(rPeri<bodies.earth[0]+170000&&r<6e7&&vr<0)
     return _cmdUnitScaled(vVec,1e6);




























   if(r>8e7&&r<3.6e8&&vr>0&&(prop._corrAt===undefined||
       s.elapsed-prop._corrAt>10800)){
    prop._corrAt=s.elapsed;
    const _moonPred=moonPredictor(earth,moon);
    const base=predictMoonApproachInto(s,earth,moon,false,0,null,_moonBestBase,_moonPred);
    prop._corrBaseKm=base.dist/1000;




    const aimDist=prop.lunarOrbitAltKm>0?
     bodies.moon[0]+lunarOrbitTargetKm(prop)*1000+600000
     :3000000;









    const _basePrice291=base.dist<4.5e6?teiCapturePriceInto(
     base,prop,0,{apoM:2.8e7},{}):null;
    const _bPlaneBad291=!!(_basePrice291&&
     ((_basePrice291.incDeg>=25&&_basePrice291.incDeg<=155)||
      Math.abs(_basePrice291.outPlaneM)>7.5e5));
    if(base.err&&(_bPlaneBad291||(prop.lunarOrbitAltKm>0?
        (base.dist>aimDist*1.1||base.dist<aimDist*0.9):
        (base.dist>3300000||base.dist<2700000)  ))){







     const periAngleOf=(m)=>(m.err&&m.moonDir&&m.dist>0)?
      Math.acos(Math.max(-1,Math.min(1,
       -_dotUnit(m.err,m.moonDir)))):0;






























     const priceOf=(m,vec,wide,out)=>m.dist<(wide?8e6:4.5e6)?teiCapturePriceInto(m,prop,
      vec?norm(vec):0,{apoM:2.8e7},out||{}):null;







     const scoreOld=(m,vec)=>Math.abs(m.dist-aimDist)+
      5e5*periAngleOf(m)+(vec?5e4*norm(vec):0);
     const scorePriced=(m,vec)=>{
      let score=scoreOld(m,vec);
      if(m.dist<8e6){
       const price=priceOf(m,vec,true,_teiPriceScr);
       if(price)score+=2*Math.abs(price.outPlaneM)+
        1.5e5*price.shortfallMps;
       else score+=1.5e5*300;
      }
      return score;};
     const axes=_guidAxis;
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





      for(const ax of axes)for(const dv of(wide?
        [-45,-28,-16,-12,-8,-5,-3,-1.5,1.5,3,5,8,12,16,28,45]:
        [-45,-28,-16,-8,-3,3,8,16,28,45]))
       tryVec(mul(ax,dv),wide);
      if(best.vec){const dir=_unitInto(best.vec,_guidTmp),mag=norm(best.vec);
       for(const dv of[mag-6,mag-3,mag+3,mag+6])
        if(dv>0)tryVec(mul(dir,dv));}











      if(wide){
       grid.sort((a,b)=>a.score-b.score);
       for(const cand of grid.slice(0,4))
        for(const ax of axes)for(const dv of[-3,3])
         tryVec([cand.vec[0]+ax[0]*dv,cand.vec[1]+ax[1]*dv,
          cand.vec[2]+ax[2]*dv]);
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








     const bPlaneOff=best.price&&
      Math.abs(best.price.outPlaneM)>1.5e5;








     const marginDestruction=prop._teiPriceBase&&
      prop._teiPriceBase.feasible&&best.price&&
      !best.price.feasible&&
      prop._teiPriceBase.marginMps-best.price.marginMps>80;
     if(teiInfeasible(best.price)||bPlaneOff||marginDestruction||
        (teiInfeasible(prop._teiPriceBase)&&
         !(best.price&&best.price.feasible))){
      const priced=search(scorePriced,true);



      if((teiInfeasible(best.price)||marginDestruction)&&
          prop._teiPriceBase&&prop._teiPriceBase.feasible&&
          !(priced.price&&priced.price.feasible)){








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
            0.5*Math.abs(best.price.outPlaneM))))){
       best=priced;baseScore=scorePriced(base,null);
       prop._corrTeiRetargeted=true;
      }
     }






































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







     if(best.vec&&best.miss<2e7&&(best.score<baseScore*0.9||
        _planeFix306)&&
        (Math.abs(best.miss-aimDist)<Math.abs(base.dist-aimDist)||
         _planeFixMiss306||
         (best.price&&best.price.feasible&&prop._teiPriceBase&&
          !prop._teiPriceBase.feasible))){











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
       prop._lastCorrDvMps=prop._corrDv;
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



   if(r<1.6e8&&vr<0&&shipMoonDist>1.2e8&&s.elapsed-prop._transferAt>3*86400){
    prop.guidancePhase=rApo>bodies.earth[0]+3.2e8?'rephase':'phasing';
    prop._phasingSince=s.elapsed;
    prop._transferAt=undefined;
    return _cmdZero();
   }
   return _cmdZero();
  }
 }
 if(prop.guidancePhase==='rephase'){
  if(rPeri<bodies.earth[0]+170000){
   prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;
   if(vr<0&&r<6e7)return _cmdUnitScaled(vVec,1e6);
  }else if(rApo<=bodies.earth[0]+2.9e8){prop.guidancePhase='phasing';prop._phasingSince=s.elapsed;}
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






  if(prop.guidancePhase==='lunar-orbit'&&epsM<0){
   const _aM=-muM/(2*epsM);
   const _live=updateLunarOrbitCounter(prop,{elapsed:s.elapsed,
    rM,vrM:dot(rMVec,vMVec)/Math.max(1,rM),vM,epsM,
    periM:_aM*(1-eM),apoM:_aM*(1+eM),eM});
   if(_live&&_live.armed)return _cmdZero();}




  if(prop.guidancePhase==='arrival'&&epsM>0&&rM>1.2e8&&
     dot(rMVec,vMVec)>0){
   prop.guidancePhase=rApo>bodies.earth[0]+3.2e8?'rephase':'phasing';
   prop._phasingSince=s.elapsed;
   prop._transferAt=undefined;prop._phaseChecked=false;
   return _cmdZero();
  }





























  if(prop.lunarOrbitAltKm>0&&epsM<0&&
     !prop._lunarDegraded304){
   const rtM=bodies.moon[0]+
    lunarOrbitTargetKm(prop)*1000;
   const aM=-muM/(2*epsM),apoM=aM*(1+eM),periM=aM*(1-eM);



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
   if(_margin304<=130){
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








    prop.guidancePhase=(periM>bodies.moon[0]+2e5&&
     periM<=bodies.moon[0]+(lunarOrbitTargetKm(prop)<=300?
      LUNAR_SHAPE_PERI_CEIL304_M:1.2e6))?
     'lunar-orbit':'arrival';
      }
   else{
   prop.guidancePhase='lunar-circularise';





   if(periM<rtM-20000&&rM>rtM+300000){
    const away=_awayInto(rMVec,vMVec,vM,_guidTmp);
    if(norm(away)>1)return _cmdUnitScaled(away,1e6);
   }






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









    prop._captureTeiPrice=teiCapturePrice(
     {err:rMVec,dist:rM,vRelMoon:vMVec,
      moonDir:_unitInto(moonVec,_guidTmp),
      moonVelDir:_unitInto(_moonVelVec,_guidTmp2),
      moonVel:_moonVelVec,moonDist},
     prop,0,{alreadyCaptured:true,periM,apoM});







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





   if(periM>=(lunarShape304(prop)?
      bodies.moon[0]+LUNAR_SHAPE_PERI_CEIL304_M:
      bodies.moon[0]+1.2e6)&&
      rM>(lunarShape304(prop)?0.85:0.75)*apoM&&
      cosNuM<-Math.cos(lunarShape304(prop)?0.45:0.5)){






    if(lunarShape304(prop))
     prop._lunarShapeBurned304=
      (prop._lunarShapeBurned304||0)+1;
    return _cmdUnitScaled(vMVec,-1e6);}
   if(periM<=bodies.moon[0]+2e5&&rM>0.75*apoM&&
      cosNuM<-Math.cos(0.5))
    return _cmdUnitScaled(vMVec,1e6);
   return _cmdZero();
  }





  const periM=dot(hM,hM)/(muM*(1+eM));
  const vrMIn=dot(rMVec,vMVec)/rM;






















  if(vrMIn<0&&rM<3.5e7&&periM<bodies.moon[0]+400000&&
     rM>bodies.moon[0]+500000){
   const away=_awayInto(rMVec,vMVec,vM,_guidTmp);
   if(norm(away)>1)return _cmdUnitScaled(away,1e6);
  }
  const vrM=dot(rMVec,vMVec)/rM;





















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
    return _cmdUnitScaled(vMVec,-1e6);
  return _cmdZero();
 }
 return null;
}



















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
  rv.surfaceContact=true;rv.contactSpeedMps=air.speed;
  rv.contactElapsedS=s.elapsed;
  if(Array.isArray(air.relative)&&Array.isArray(air.up)){
   rv.impactVerticalMps=Math.abs(dot(air.relative,air.up));
   rv.impactHorizontalMps=Math.sqrt(Math.max(0,
    air.speed*air.speed-rv.impactVerticalMps**2));}
  rv.contactLowSpeed=air.speed<=15;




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
      (apo<bodies.earth[0]+1000000||/return|entry/.test(phase)))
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
 aeroBeta(s,air,dt,out){const aero=returnAerodynamicsInto(s,air,dt,out);return aero?aero.beta:shipBeta(s);},
 bankStep(s,dt,rv){if((rv?.phase==='drogue'||rv?.phase==='main')&&Number.isFinite(dt)&&dt>=0){if(!Number.isFinite(rv.bankRad))rv.bankRad=0;const cap=dt*dragonReturn.maxBankRateRadS;rv.bankRad+=Math.max(-cap,Math.min(cap,-rv.bankRad));rv.bankCommandRad=rv.bankRad;return;}
  if(rv?.phase==='capsule'&&Number.isFinite(dt)&&dt>=0){
  if(!Number.isFinite(rv.bankRad))rv.bankRad=0;
  if(!Number.isFinite(rv.bankCommandRad))rv.bankCommandRad=rv.bankRad;
  if(s.propulsion?.spacecraft==='crew-dragon'&&globalThis.UniverseDraco){
   globalThis.UniverseDraco.steer(s.propulsion,rv,dt,dragonReturn.maxBankRateRadS);
  }else{const delta=rv.bankCommandRad-rv.bankRad,cap=dt*dragonReturn.maxBankRateRadS;
   rv.bankRad+=Math.max(-cap,Math.min(cap,delta));}}},
 applyLift(rv,air,scale,_ctlRel,_ctlDir){
  if(rv?.phase==='capsule'&&air&&air.id==='earth'&&Number.isFinite(air.speed)&&air.speed>500&&Number.isFinite(scale)&&scale>0&&scale<=1&&Number.isFinite(rv.bankRad)){
   liftDirectionInto(air,rv.bankRad,_ctlDir);
   const fade=Math.min(1,(air.speed-500)/1000),
    angle=dragonReturn.liftToDrag*fade*Math.log(1/scale);
   if(norm(_ctlDir)>.5){const relNorm=norm(_ctlRel),cb=Math.cos(angle),
     sb=relNorm*Math.sin(angle);
    _ctlRel[0]=_ctlRel[0]*cb+_ctlDir[0]*sb;
    _ctlRel[1]=_ctlRel[1]*cb+_ctlDir[1]*sb;
    _ctlRel[2]=_ctlRel[2]*cb+_ctlDir[2]*sb;}}},
 controlledPost(s,dt,rv,points){surfaceContactStep(s,rv,points);stepComponentAssemblies(s,dt);
  if(rv){if(Number.isFinite(s.load)&&s.load>(Number.isFinite(rv.peakG)?rv.peakG:0)){rv.peakBankDeg302=rv.bankCommandRad!=null?Math.round(rv.bankCommandRad*180/Math.PI*10)/10:null;rv.peakLoadAltM302=s.air&&Number.isFinite(s.air.h)?Math.round(s.air.h):null;}  rv.peakG=Math.max(Number.isFinite(rv.peakG)?rv.peakG:0,Number.isFinite(s.load)?s.load:0);const heat=s.air?.id==='earth'&&Number.isFinite(s.air.heat)&&s.air.heat>0?s.air.heat:0;const doseHeat=(s.air&&s.air.h<130000)||heat>10000?heat:0;if(!Number.isFinite(rv.heatLoadJm2))rv.heatLoadJm2=0;rv.heatLoadJm2+=doseHeat*(Number.isFinite(dt)&&dt>0?dt:0);rv.peakHeatWm2=Math.max(Number.isFinite(rv.peakHeatWm2)?rv.peakHeatWm2:0,heat);returnThermal(rv,doseHeat,s.air?.speed||0,s.load,dt,s.elapsed,s.air);if(rv.kitAttached&&rv.kitThermal){for(const k of _KIT_THERMAL_KEYS)rv.kitThermal[k]=rv[k];}
   if(rv.failure&&rv.failure!=='impact-destruction'&&!rv.debris)rv.debris=breakupDebris(s.p,s.v,rv.massKg||dragonReturn.massKg,s.elapsed);
    }
  updateDragonXThermal(s,dt);
  if(s.lander?.tps?.failure&&!s.lander.debris)s.lander.debris=breakupDebris(s.p,s.v,s.lander.massKg,s.elapsed);},
 stepCapExtra(s){const _gp=typeof s?.propulsion?.guidancePhase==='string'?s.propulsion.guidancePhase:null;
  if(_gp==='upper-stage-tli')return 0.5;
  if(_gp==='upper-stage-tli-wait')return 20;
  const _canopy=!!(s.returnVehicle&&(s.returnVehicle.phase==='drogue'||s.returnVehicle.phase==='main'));
  const _attCap=s.capsuleAttitude261?.errorRad>0.02?2:Infinity;




  const _sepCap=s.returnVehicle&&!s.returnVehicle.trunkJettisoned&&
   !s.returnVehicle.kitAttached&&(_gp==='return-deorbit'||
   _gp==='return-coast'||_gp==='earth-entry')?2:Infinity;
  return Math.min(_attCap,_sepCap,entryStepCapS({phase:_gp,altM:s.air&&Number.isFinite(s.air.h)?s.air.h:null,canopy:_canopy}));},
 burnRemain(prop){if(!prop)return Infinity;const gp=prop.guidancePhase;let remain=Infinity;
  if(gp==='return-tei'&&prop._teiDv)remain=prop._teiDv-(Number.isFinite(prop._teiBurned)?prop._teiBurned:0);
  else if(gp==='return-correction'&&prop._retCorrDv)remain=Math.abs(prop._retCorrDv)-(Number.isFinite(prop._retCorrBurned)?prop._retCorrBurned:0);
  else if(gp==='mars-cruise'&&prop._marsCorrBurning){const _mdv=prop._marsCorrDvVec;remain=(_mdv?norm(_mdv):0)-(Number.isFinite(prop._marsCorrBurned)?prop._marsCorrBurned:0);}
  else if(gp==='return-mars'&&prop._retMarsCorrBurning){const _rdv=prop._retMarsCorrDvVec;remain=(_rdv?norm(_rdv):0)-(Number.isFinite(prop._retMarsCorrBurned)?prop._retMarsCorrBurned:0);}
  else if(gp==='return-mars'&&prop._retMarsMaintActive)remain=12-(Number.isFinite(prop._retMarsMaintBurned)?prop._retMarsMaintBurned:0);
  else if(gp==='return-mars'&&prop._retMarsPeriBurning)remain=Math.abs(prop._retMarsPeriDv||0)-(Number.isFinite(prop._retMarsPeriBurned)?prop._retMarsPeriBurned:0);
  else if(gp==='transfer'&&prop._corrDv)remain=Math.abs(prop._corrDv)-(Number.isFinite(prop._corrBurned)?prop._corrBurned:0);
  else if(gp==='phasing'&&prop._phaseAdjustDv)remain=Math.abs(prop._phaseAdjustDv)-(Number.isFinite(prop._phaseAdjustBurned)?prop._phaseAdjustBurned:0);
  return remain;},
 propulsionSync(s,prop,thrust,dv,points,dt=0){
  ensureComponentAssemblies(s);
  if(prop.spacecraft==='crew-dragon'){
   globalThis.UniverseDraco?.sync(prop);
   prop.thrustUnit=dv>0?unit(thrust):null;
   let ref=null;if(Array.isArray(points))for(const b of points)if(b&&b.id==='earth'){ref=b;break;}
   prop.jetMode=dv>0&&(prop.guidancePhase==='return-deorbit'||(!prop.returnToEarth&&ref?.v&&thrust[0]*(s.v[0]-ref.v[0])+thrust[1]*(s.v[1]-ref.v[1])+thrust[2]*(s.v[2]-ref.v[2])<0))?'fore':'aft';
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
