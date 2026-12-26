


(function(root){
'use strict';

var SPINE=root.UniverseSpine||(typeof require==='function'?require('./universe-spine.js'):null);
var C=SPINE.CONSTANTS;
var V={
 'crew-dragon':{id:'crew-dragon',name:'Crew Dragon (real)',dryFloorKg:C.dragonDryFloorKg,ispS:300,thrustN:4*C.dracoN,thrusterCount:4,thrustPerThrusterN:C.dracoN,propellantCapacityKg:C.dragonOnboardPropellantKg,engine:'4x400 N Draco (model axial)',modelled:false,note:'Real Dragon: small Draco thrusters, Moon departure takes simulated weeks of perigee burns.'},
 'dragon-sm':{id:'dragon-sm',name:'Dragon + service module (modelled kit)',dryFloorKg:9500+6185,ispS:310,thrustN:26600,thrusterCount:1,thrustPerThrusterN:26600,propellantCapacityKg:8600,engine:'AJ10-class 26.6 kN (ESM-class module)',modelled:true,note:'Modelled kit, not a real SpaceX vehicle: Dragon capsule on an ESM-class service module.'},
 'orion-esm':{id:'orion-esm',name:'Orion + ESM (real)',dryFloorKg:15483,ispS:310,thrustN:26600,thrusterCount:1,thrustPerThrusterN:26600,propellantCapacityKg:8600,engine:'AJ10 main 26.6 kN',modelled:false,note:'Real Orion+ESM. ESM alone cannot do full TLI from parking orbit; real TLI is the upper stage.'}
};











var MOON_CAPTURE_BOUND_MPS=4100, MOON_ALIGN_MPS=265;
function moonArchitecture(){
 const g0=C.g0Mps2, dv=(isp,dry,fuel)=>isp*g0*Math.log1p(fuel/dry);
 const fuelFor=(isp,dry,req)=>dry*(Math.exp(req/(isp*g0))-1);
 const burnH=(thrust,isp,fuel)=>fuel/(thrust/(isp*g0))/3600;
 const baseDry=10487, baseFuel=27500, baseDv=dv(300,baseDry,baseFuel);
 const opt=(id,name,dryKg,fuelKg,dvMps,thrustN,ispS,verdict,extra)=>Object.assign(
  {id,name,dryKg:Math.round(dryKg),fuelKg:Math.round(fuelKg),
   flownKg:Math.round(dryKg+fuelKg),dvMps:Math.round(dvMps),
   shortMps:Math.max(0,Math.round(MOON_CAPTURE_BOUND_MPS-dvMps)),
   burnHoursAllFuel:+(burnH(thrustN,ispS,fuelKg)).toFixed(2),
   captureAffordable:dvMps>=MOON_CAPTURE_BOUND_MPS,verdict},extra||{});
 const sm=V['dragon-sm'], orion=V['orion-esm'];
 const smDry=sm.dryFloorKg+530, orionDry=orion.dryFloorKg+530;



















 const postTliDv=1000, dragonFuel=fuelFor(300,baseDry,postTliDv);
 const dragonWet=baseDry+dragonFuel, s2Dry=3900;
 const s2Fuel=25504;
 const tliDv=348*g0*Math.log((s2Dry+s2Fuel+dragonWet)/(s2Dry+dragonWet));


 const mu=3.986004418e14,r=6561000,n=Math.sqrt(mu/(r*r*r));
 const nodalDegDay=Math.abs(-1.5*1.08263e-3*Math.pow(6371000/r,2)*n*
  Math.cos(28.608*Math.PI/180))*180/Math.PI*86400;
 return {captureBoundMps:MOON_CAPTURE_BOUND_MPS,alignMps:MOON_ALIGN_MPS,
  boundNote:'lower bound to complete capture at owner preset; TEI/return extra',
  baseline:opt('crew-dragon-kit','Crew Dragon + declared kit (owner preset)',
   baseDry,baseFuel,baseDv,1600,300,
   'short of capture; tanks dry before capture completes'),
  options:[
   opt('dragon-sm','(a) Dragon + service module, real ESM-class tank',
    smDry,sm.propellantCapacityKg,dv(sm.ispS,smDry,sm.propellantCapacityKg),
    sm.thrustN,sm.ispS,
    'modelled kit; tank alone cannot do TLI (real Artemis TLI is the upper stage)'),
   opt('orion-esm','(a) Orion + ESM (real), real tank',
    orionDry,orion.propellantCapacityKg,
    dv(orion.ispS,orionDry,orion.propellantCapacityKg),
    orion.thrustN,orion.ispS,
    'real vehicle; ESM alone cannot do full TLI from parking orbit'),
   opt('dragon-sm-kit','(a) Dragon + SM + external kit to capture bound',
    smDry,fuelFor(sm.ispS,smDry,MOON_CAPTURE_BOUND_MPS),MOON_CAPTURE_BOUND_MPS,
    sm.thrustN,sm.ispS,
    'arithmetic only: flown mass far beyond Heavy parking lift proven in sim'),
   {id:'upper-stage-tli',name:'(b) Upper-stage TLI, light Dragon kit',
    s2DryKg:s2Dry,s2FuelKg:Math.round(s2Fuel),s2IspS:348,
    s2ThrustN:C.mvacVacuumN,tliDvMps:Math.round(tliDv),
    s2BurnMinutes:+(burnH(C.mvacVacuumN,348,s2Fuel)*60).toFixed(1),
    dragonDryKg:baseDry,dragonFuelKg:Math.round(dragonFuel),
    dragonKitKg:Math.max(0,Math.round(dragonFuel-C.dragonOnboardPropellantKg)),
    dragonPostTliDvMps:postTliDv,
    stackInParkingKg:Math.round(s2Dry+s2Fuel+dragonWet),
    captureAffordable:true,
    measured:{reserveTPerCore:18,parkingPeriKm:178,parkingApoKm:258,
     coresRecovered:0,capturePeriAltKm:1181,captureApoAltKm:25440,
     captureDays:18.42,dragonUsedDvMps:552,dragonRemainDvMps:448,
     teiIdealMps:284,teiFlownMps:327,correctionMps:8,
     teiMarginMps:113,fuelAtSplashKg:409,splashSpeedMps:7.3,
     entrySpeedMps:10992,entryGammaDeg:-6.61,roundTripDays:29.74,
     planeAlignedWindow:true},
    verdict:'only option that closes with real tankage; headless-proven elliptical capture (moon204) with S2 retained at Reserve 18 t/core, cores expended; full 3,132 m/s S2-only TLI residual is not deliverable by Heavy ascent in the model'},
   opt('dry-floor','(c) Capsule at dry floor (9,500 kg + shield extra)',
    10030,baseFuel,dv(300,10030,baseFuel),1600,300,
    'lighter dry helps (+95 m/s) but still short; below owner capsule mass'),
   opt('extra-kit','(c) More kit fuel to capture bound (owner dry)',
    baseDry,fuelFor(300,baseDry,MOON_CAPTURE_BOUND_MPS),MOON_CAPTURE_BOUND_MPS,
    1600,300,
    'arithmetic only: flown mass beyond proven parking lift; 29,000 kg+ fuel misses parking orbit in sim'),
   opt('plane-wait','(d) Wait for plane window (save align 265 m/s)',
    baseDry,baseFuel,baseDv,1600,300,
    'requirement falls to 3,835 m/s, still >=48 m/s short of capture; wait is days-scale (nodal regression below), parking drag/life-support unmodelled, and it breaks depart-first-orbit',
    {requiredMps:MOON_CAPTURE_BOUND_MPS-MOON_ALIGN_MPS,
     shortAfterWaitMps:Math.round(MOON_CAPTURE_BOUND_MPS-MOON_ALIGN_MPS-baseDv),
     nodalRegressionDegPerDay:+nodalDegDay.toFixed(2)}),
   opt('wait-plus-dry-floor','(d)+(c) Plane wait + dry-floor capsule',
    10030,baseFuel,dv(300,10030,baseFuel),1600,300,
    'clears capture bound only with both; return still unfunded, capsule below owner mass',
    {requiredMps:MOON_CAPTURE_BOUND_MPS-MOON_ALIGN_MPS,
     captureAffordable:dv(300,10030,baseFuel)>=MOON_CAPTURE_BOUND_MPS-MOON_ALIGN_MPS})
  ],
  kitCutNote:'cutting kit fuel alone lowers dv (20,000 kg kit = 3,377 m/s total dv); it only helps lift, never capture, unless the upper stage does TLI'};
}












var UPPER_STAGE_TLI_PRESET=Object.freeze({id:'upper-stage-tli',
 reserveTPerCore:18,kitKg:1683,onboardKg:C.dragonOnboardPropellantKg,
 dragonFuelKg:4245,dragonWetKg:14732,s2DryKg:3900,
 s2ResidualKg:25504,s2ThrustN:C.mvacVacuumN,s2IspS:348,
 tliDvMps:2943,coresExpended:true,
 warning:'Upper-stage TLI: Falcon Heavy second stage is retained through parking orbit and burns for the Moon; Dragon kit 1,683 kg at Reserve 18 t/core — cores are expended at that reserve (moon204 headless: capture 1,181x25,440 km, flown TEI 327 m/s, margin +113 m/s to splashdown (moon210 headless); browser/device unproven). Declare a heavy kit (e.g. 24,938 kg, Reserve 30) for Dragon-alone instead — warned >=313 m/s short of capture.'});
function moonFlightArchitecture(o){
 o=o||{};
 if(o.destination!=='moon')return null;
 const kit=Number.isFinite(o.kitKg)?o.kitKg:0;
 if(o.vehicle==='falcon-heavy'&&
    (!o.spacecraft||o.spacecraft==='crew-dragon')&&kit<=5000)
  return {id:'upper-stage-tli',retainUpperStage:true,
   preset:UPPER_STAGE_TLI_PRESET,warning:UPPER_STAGE_TLI_PRESET.warning};
 return {id:'dragon-alone',retainUpperStage:false,preset:null,
  warning:'Dragon-alone Moon flight: second stage is discarded after parking orbit and Dragon must depart, capture and return on declared kit fuel — headless owner preset (24,938 kg kit, Reserve 30) ran dry >=313 m/s short of capture; no fake capture, physics decides. Light kit (<=5,000 kg) on Falcon Heavy selects upper-stage TLI instead.'};
}
function get(id){return (typeof id==='string'&&Object.prototype.hasOwnProperty.call(V,id))?V[id]:V['crew-dragon'];}
function plan(declaredFuelKg,capsuleMassKg,destination,shieldId,spacecraftId){



 let shield=root.UniversePhysics?.heatShield?.(shieldId)||(shieldId==='lunar'?{id:'lunar',ablativeKg:850,extraDryKg:530}:{id:'leo',ablativeKg:320,extraDryKg:0});


 if(!shield||typeof shield!=='object'||!Number.isFinite(shield.extraDryKg)||shield.extraDryKg<0||!Number.isFinite(shield.ablativeKg)||shield.ablativeKg<0)
  shield=shieldId==='lunar'?{id:'lunar',ablativeKg:850,extraDryKg:530}:{id:'leo',ablativeKg:320,extraDryKg:0};
 const craft=get(spacecraftId);
 const dryFloor=craft.dryFloorKg+shield.extraDryKg,ispS=craft.ispS,g0=C.g0Mps2;
 const declaredKg=Math.max(0,Number.isFinite(declaredFuelKg)?declaredFuelKg:0);










 const capsuleInputKg=Number.isFinite(capsuleMassKg)?capsuleMassKg:C.dragonPresetMassKg;
 const crew=(craft.id||'crew-dragon')==='crew-dragon';
 const capsuleFloorKg=crew?craft.dryFloorKg+C.dragonOnboardPropellantKg:dryFloor;
 const belowDryFloor=capsuleInputKg<capsuleFloorKg;
 const capsuleKg=Math.max(capsuleInputKg,capsuleFloorKg);
 const fmtKg=n=>Math.abs(n)>=1e15?n.toExponential(2):String(Math.round(n));
 const capsuleWarning=belowDryFloor?'capsule '+fmtKg(capsuleInputKg)+' kg is below the '+fmtKg(capsuleFloorKg)+' kg floor for this spacecraft (dry floor '+fmtKg(dryFloor)+' kg) — priced at the floor, physics decides':null;


 const tank=crew&&root.UniverseDraco?root.UniverseDraco.inventory(capsuleKg,declaredKg,shield.extraDryKg):null;
 const fuelKg=tank?tank.fuelKg:declaredKg;










 const capacityKg=craft.propellantCapacityKg;
 const onboardKg=tank?tank.onboardKg:Math.min(fuelKg,capacityKg);
 const capacityExceededKg=Math.max(0,fuelKg-capacityKg);
 const KIT_TANK_FRACTION=0.08;
 const kitTankDryKg=crew?0:capacityExceededKg*KIT_TANK_FRACTION;
 const architecture=capacityExceededKg>0
  ?(crew?'external declared kit beyond onboard tank':'external kit beyond service-module tank (tank dry mass priced)')
  :(crew?'onboard tank':'service-module tank');
 const capacityWarning=capacityExceededKg>0
  ?fmtKg(capacityExceededKg)+' kg of fuel exceeds the '+fmtKg(capacityKg)+' kg '+(crew?'onboard tank':'service-module tank')+' — flown as external kit'+(crew?' (declared kit mass, proven architecture)':', +'+fmtKg(kitTankDryKg)+' kg kit tank dry mass priced')+'; declared fuel honoured, physics decides'
  :null;




 const dryKg=(tank?tank.dryKg:Math.max(dryFloor,capsuleKg-fuelKg))+kitTankDryKg;
 const flownMassKg=Math.min(Number.MAX_VALUE,dryKg+fuelKg);
 const dvMps=fuelKg>0?ispS*g0*Math.log1p(fuelKg/dryKg):0;
 let requiredDvMps=0;
 if(destination&&destination!=='earth'&&destination!=='manual'){
  const mu=3.986004418e14,r=6571000,vc=Math.sqrt(mu/r);
  requiredDvMps=destination==='moon'?Math.sqrt(Math.max(0,2*mu*(1/r-1/384400000)))-vc:(Math.sqrt(2)-1)*vc;
 }

 let requiredFuelKg=0;
 if(requiredDvMps>0){
  const ratio=Math.exp(requiredDvMps/(ispS*g0));



  if(tank)requiredFuelKg=Math.min(Number.MAX_VALUE,Math.ceil(Math.max(0,dryKg*(ratio-1)-tank.onboardKg)));
  else{
   const baseDry=Math.max(dryFloor,capsuleKg-capacityKg);
   const withinCap=baseDry*(ratio-1);
   if(withinCap<=capacityKg)requiredFuelKg=Math.ceil(withinCap);
   else{
    const denom=1+KIT_TANK_FRACTION-KIT_TANK_FRACTION*ratio;
    const excess=denom>0?(ratio*baseDry-baseDry-capacityKg)/denom:Infinity;
    requiredFuelKg=Number.isFinite(excess)?Math.min(Number.MAX_VALUE,Math.ceil(capacityKg+Math.max(0,excess))):Number.MAX_VALUE;
   }
  }
 }
 const kitRaw=tank?tank.kitKg:capacityExceededKg;







 const missionExtraDvMps=destination==='moon'?550:0;
 const requiredMissionDvMps=requiredDvMps+missionExtraDvMps;
 const departureOnly=requiredDvMps>0;
 return{spacecraft:craft.id||'crew-dragon',declaredKg,onboardKg,capacityKg,capacityExceededKg,kitTankDryKg,architecture,capacityWarning,thrustN:craft.thrustN,ispS,fuelKg,dryKg,dryFloorKg:dryFloor,capsuleKg,capsuleInputKg,capsuleFloorKg,belowDryFloor,dryFloorEnforced:belowDryFloor,capsuleWarning,shield:shield.id,shieldAblativeKg:shield.ablativeKg,shieldExtraDryKg:shield.extraDryKg,flownMassKg,kitKg:Number.isFinite(kitRaw)?kitRaw:declaredKg,dvMps,requiredDvMps,requiredFuelKg,sufficient:dvMps>=requiredDvMps,sufficientForDeparture:dvMps>=requiredDvMps,departureOnly,captureIncluded:destination==='moon',requiredMissionDvMps,missionExtraDvMps,sufficientForMission:dvMps>=requiredMissionDvMps,moonCaptureBoundMps:destination==='moon'?MOON_CAPTURE_BOUND_MPS:null,moonCaptureShortMps:destination==='moon'?Math.max(0,Math.round(MOON_CAPTURE_BOUND_MPS-dvMps)):null,moonCaptureAffordable:destination==='moon'?dvMps>=MOON_CAPTURE_BOUND_MPS:null,destination:typeof destination==='string'?destination.slice(0,64):null};
}



Object.keys(V).forEach(function(k){Object.freeze(V[k]);});Object.freeze(V);
root.UniverseVehicles={catalog:V,get:get,ids:Object.freeze(Object.keys(V)),plan,moonArchitecture,moonFlightArchitecture,UPPER_STAGE_TLI_PRESET,MOON_CAPTURE_BOUND_MPS,MOON_ALIGN_MPS};
if(typeof module!=='undefined')module.exports=root.UniverseVehicles;
})(typeof window!=='undefined'?window:globalThis);
