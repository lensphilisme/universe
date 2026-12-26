/* Spacecraft catalog (owner directive 2026-12-16: pick vehicle via
 * dropdown). Real parameters; Dragon+SM is a modelled kit, labelled
 * as such, never a real SpaceX vehicle. Sources in proof file. */
(function(root){
'use strict';
/* deep-local-159 spine constants single-sourced. */
var SPINE=root.UniverseSpine||(typeof require==='function'?require('./universe-spine.js'):null);
var C=SPINE.CONSTANTS;
var V={
 'crew-dragon':{id:'crew-dragon',name:'Crew Dragon (real)',dryFloorKg:C.dragonDryFloorKg,ispS:300,thrustN:4*C.dracoN,thrusterCount:4,thrustPerThrusterN:C.dracoN,propellantCapacityKg:C.dragonOnboardPropellantKg,engine:'4x400 N Draco (model axial)',modelled:false,note:'Real Dragon: small Draco thrusters, Moon departure takes simulated weeks of perigee burns.'},
 'dragon-sm':{id:'dragon-sm',name:'Dragon + service module (modelled kit)',dryFloorKg:9500+6185,ispS:310,thrustN:26600,thrusterCount:1,thrustPerThrusterN:26600,propellantCapacityKg:8600,engine:'AJ10-class 26.6 kN (ESM-class module)',modelled:true,note:'Modelled kit, not a real SpaceX vehicle: Dragon capsule on an ESM-class service module.'},
 'orion-esm':{id:'orion-esm',name:'Orion + ESM (real)',dryFloorKg:15483,ispS:310,thrustN:26600,thrusterCount:1,thrustPerThrusterN:26600,propellantCapacityKg:8600,engine:'AJ10 main 26.6 kN',modelled:false,note:'Real Orion+ESM. ESM alone cannot do full TLI from parking orbit; real TLI is the upper stage.'}
};

/* moon203 architecture pricing (headless, local only).
 * Prior Moon run at owner preset (capsule 12,519 kg, kit 24,938 +
 * onboard 2,562 = 27,500 kg fuel, lunar shield 850 kg, inc
 * 28.608 deg, elliptical capture, 1,600 N Draco): parking waste
 * cut to ~15 m/s, plane aligned to 2.77 deg, transfer closed
 * 356,850 -> 99,920 km, then tanks ran dry >=313 m/s short of
 * capture. So capture-complete flown-effective requirement is
 * >= baseline tank dv (3,787) + 313 = 4,100 m/s, a LOWER bound:
 * TEI/return is extra. No option below fakes capture; each is
 * priced by the rocket equation and judged against that bound. */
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
 /* (b) upper-stage TLI: Falcon S2 kept through parking.
  * moon204 measured (headless, local): S2 dry 3,900 kg and
  * MVac 981 kN / Isp 348 s are the falcon model values.
  * Heavy ascent cannot deliver the 28,167 kg residual a full
  * 3,132 m/s TLI needs: clean-insertion residual peaks at
  * 25,504 kg (Reserve 18 t/core, cores crashed; Reserve
  * 0/10/15/26 seco-failed apoapsis runaway). That residual
  * buys a 2,943 m/s finite MVac burn to a phasing ellipse;
  * Dragon guidance (final/transfer/capture) then used
  * 552 m/s of its 1,000 m/s post-TLI budget and captured
  * elliptical peri 1,181 x apo 25,440 km with 448 m/s left.
  * moon210 flew the return from that capture: finite-burn
  * TEI 327 m/s (284 m/s is the impulsive perilune price,
  * teiCapturePrice, not the flown burn) plus 8 m/s
  * correction, entry 10,992 m/s at -6.61 deg, drogue
  * 5,421 m/152 m/s, mains 1,805 m/55 m/s, splash 7.3 m/s,
  * 409 kg (113 m/s) left — margin +113, not +156.
  * Recoverable Reserve 32
  * residual 20,216 kg did not capture in 60 d. */
 const postTliDv=1000, dragonFuel=fuelFor(300,baseDry,postTliDv);
 const dragonWet=baseDry+dragonFuel, s2Dry=3900;
 const s2Fuel=25504;
 const tliDv=348*g0*Math.log((s2Dry+s2Fuel+dragonWet)/(s2Dry+dragonWet));
 /* (d) plane-window wait: J2 nodal regression of the 190 km /
  * 28.608 deg parking orbit, computed, not asserted. */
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

/* moon204 flight architecture (browser route, batch1): the
 * upper stage does TLI, Dragon flies light. Selector is the
 * declared kit itself: Moon + Falcon Heavy + Crew Dragon with
 * a light kit (<=5,000 kg) retains S2 through parking and
 * burns MVac for departure; a heavy kit declaration is the
 * Dragon-alone architecture, still selectable, warned short
 * of capture (>=313 m/s at the 24,938 kg preset, moon203).
 * Preset measured headless moon204: Reserve 18 t/core, kit
 * 1,683 kg (fuel 4,245 = kit + 2,562 onboard, wet 14,732),
 * S2 residual ~25,504 kg, MVac TLI ~2,943 m/s, cores
 * expended at that reserve. */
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
function get(id){return (typeof id==='string'&&Object.prototype.hasOwnProperty.call(V,id))?V[id]:V['crew-dragon'];} /* deep-local-93 own-property: get('constructor') returned inherited member */
function plan(declaredFuelKg,capsuleMassKg,destination,shieldId,spacecraftId){
 /* Heat-shield variant mass is dry mass, accounted honestly:
  * the lunar-return shield carries 850 kg ablative vs the LEO
  * shield's 320 kg (+530 kg dry floor). Default LEO, lighter. */
 let shield=root.UniversePhysics?.heatShield?.(shieldId)||(shieldId==='lunar'?{id:'lunar',ablativeKg:850,extraDryKg:530}:{id:'leo',ablativeKg:320,extraDryKg:0}); /* deep-local-54 module-absent guard */
 /* deep-local-101: a poisoned shield record (NaN extra dry)
  * priced a NaN ship; only a finite shield record is priced. */
 if(!shield||typeof shield!=='object'||!Number.isFinite(shield.extraDryKg)||shield.extraDryKg<0||!Number.isFinite(shield.ablativeKg)||shield.ablativeKg<0)
  shield=shieldId==='lunar'?{id:'lunar',ablativeKg:850,extraDryKg:530}:{id:'leo',ablativeKg:320,extraDryKg:0};
 const craft=get(spacecraftId);
 const dryFloor=craft.dryFloorKg+shield.extraDryKg,ispS=craft.ispS,g0=C.g0Mps2;
 const declaredKg=Math.max(0,Number.isFinite(declaredFuelKg)?declaredFuelKg:0);
 /* deep-local-88 capsule dry floor: a finite capsule entry below
  * the floor used to throw (Draco inventory rejects wet mass
  * <=2,562 kg) or price a ship lighter than its own dry floor
  * (capsule 5,000 kg -> dry 2,968 kg, dv 6,851 m/s invented).
  * The floor is now enforced and reported, never thrown and
  * never silent: Crew Dragon wet capsule must cover dry floor
  * plus the 2,562 kg onboard tank inside it (12,062 kg; the
  * shield extra rides on top, so the owner 12,519 kg preset is
  * untouched), other spacecraft at least their dry floor.
  * Missing/non-finite capsule keeps the 12,519 kg default. */
 const capsuleInputKg=Number.isFinite(capsuleMassKg)?capsuleMassKg:C.dragonPresetMassKg;
 const crew=(craft.id||'crew-dragon')==='crew-dragon';
 const capsuleFloorKg=crew?craft.dryFloorKg+C.dragonOnboardPropellantKg:dryFloor;
 const belowDryFloor=capsuleInputKg<capsuleFloorKg;
 const capsuleKg=Math.max(capsuleInputKg,capsuleFloorKg);
 const fmtKg=n=>Math.abs(n)>=1e15?n.toExponential(2):String(Math.round(n)); /* deep-local-101: 309-digit warning wall */
 const capsuleWarning=belowDryFloor?'capsule '+fmtKg(capsuleInputKg)+' kg is below the '+fmtKg(capsuleFloorKg)+' kg floor for this spacecraft (dry floor '+fmtKg(dryFloor)+' kg) — priced at the floor, physics decides':null;
 // Crew Dragon carries the shared tank within its wet mass. Fuel
 // entered in the kit field always adds to the launch payload.
 const tank=crew&&root.UniverseDraco?root.UniverseDraco.inventory(capsuleKg,declaredKg,shield.extraDryKg):null; /* deep-local-54 */
 const fuelKg=tank?tank.fuelKg:declaredKg;
 /* deep-local-118 capacity/architecture pricing: propellantCapacityKg
  * was catalogued but never priced — Dragon+SM/Orion declared
  * 20,000 kg against an 8,600 kg ESM tank and the plan silently
  * priced it as tankage-free fuel (onboardKg even reported 0).
  * Declared fuel is still honoured exactly, never capped: fuel
  * beyond capacity is external kit, and for the SM/Orion
  * architectures that kit carries tank dry mass (8% of excess,
  * modelled) in dry/flown/Δv. Crew Dragon's kit is the proven
  * declared-mass architecture (37,987 kg round trip unchanged):
  * labelled external kit, no new tank mass invented for it. */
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
 /* Dry mass from its own terms, not flown-fuel: at declared
  * 1e308 kg the subtraction cancelled to dry 0 and dv Infinity.
  * log1p(fuel/dry) likewise stays finite for every finite
  * input; flown/required saturate at MAX_VALUE, never throw. */
 const dryKg=(tank?tank.dryKg:Math.max(dryFloor,capsuleKg-fuelKg))+kitTankDryKg;
 const flownMassKg=Math.min(Number.MAX_VALUE,dryKg+fuelKg);
 const dvMps=fuelKg>0?ispS*g0*Math.log1p(fuelKg/dryKg):0;
 let requiredDvMps=0;
 if(destination&&destination!=='earth'&&destination!=='manual'){
  const mu=3.986004418e14,r=6571000,vc=Math.sqrt(mu/r);
  requiredDvMps=destination==='moon'?Math.sqrt(Math.max(0,2*mu*(1/r-1/384400000)))-vc:(Math.sqrt(2)-1)*vc;
 }
 // Invert the rocket equation for additional kit fuel only.
 let requiredFuelKg=0;
 if(requiredDvMps>0){
  const ratio=Math.exp(requiredDvMps/(ispS*g0));
  /* deep-local-118: non-crew required fuel inverts the same
   * capacity architecture (excess kit tank dry mass grows with
   * excess), so requiredFuelKg actually buys requiredDvMps. */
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
 const kitRaw=tank?tank.kitKg:capacityExceededKg; /* deep-local-118 kit = fuel beyond tank capacity, not all fuel */
 /* deep-local-101 pricing honesty: requiredDvMps is the
  * DEPARTURE lower bound only (Moon transfer / Earth escape
  * for Mars and every other body) — capture and return cost
  * more and are priced by the walkthrough totals, never by
  * this field. `sufficient` kept for callers, now labelled
  * by departureOnly/captureIncluded so a Jupiter/Mars plan
  * can never read as a priced orbit. */
 const missionExtraDvMps=destination==='moon'?550:0; /* deep-local-148 capture+TEI+corrections estimate */
 const requiredMissionDvMps=requiredDvMps+missionExtraDvMps;
 const departureOnly=requiredDvMps>0;
 return{spacecraft:craft.id||'crew-dragon',declaredKg,onboardKg,capacityKg,capacityExceededKg,kitTankDryKg,architecture,capacityWarning,thrustN:craft.thrustN,ispS,fuelKg,dryKg,dryFloorKg:dryFloor,capsuleKg,capsuleInputKg,capsuleFloorKg,belowDryFloor,dryFloorEnforced:belowDryFloor,capsuleWarning,shield:shield.id,shieldAblativeKg:shield.ablativeKg,shieldExtraDryKg:shield.extraDryKg,flownMassKg,kitKg:Number.isFinite(kitRaw)?kitRaw:declaredKg,dvMps,requiredDvMps,requiredFuelKg,sufficient:dvMps>=requiredDvMps,sufficientForDeparture:dvMps>=requiredDvMps,departureOnly,captureIncluded:destination==='moon',requiredMissionDvMps,missionExtraDvMps,sufficientForMission:dvMps>=requiredMissionDvMps,moonCaptureBoundMps:destination==='moon'?MOON_CAPTURE_BOUND_MPS:null,moonCaptureShortMps:destination==='moon'?Math.max(0,Math.round(MOON_CAPTURE_BOUND_MPS-dvMps)):null,moonCaptureAffordable:destination==='moon'?dvMps>=MOON_CAPTURE_BOUND_MPS:null,destination:typeof destination==='string'?destination.slice(0,64):null};
}
/* deep-local-98: the exported catalog was mutable — one poisoned
 * entry (thrust/isp) repriced every later plan. Freeze entries,
 * catalog and ids; plan() reads only. */
Object.keys(V).forEach(function(k){Object.freeze(V[k]);});Object.freeze(V);
root.UniverseVehicles={catalog:V,get:get,ids:Object.freeze(Object.keys(V)),plan,moonArchitecture,moonFlightArchitecture,UPPER_STAGE_TLI_PRESET,MOON_CAPTURE_BOUND_MPS,MOON_ALIGN_MPS};
if(typeof module!=='undefined')module.exports=root.UniverseVehicles;
})(typeof window!=='undefined'?window:globalThis);
