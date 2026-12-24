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
function get(id){return (typeof id==='string'&&Object.prototype.hasOwnProperty.call(V,id))?V[id]:V['crew-dragon'];} /* deep-local-93 own-property: get('constructor') returned inherited member */
// Earth-centred two-body lower bound. An instantaneous prograde
// impulse at perigee is optimistic for a finite-thrust spacecraft.
// A full period at maximum thrust bounds available first-orbit Δv.
// Neither quantity advances the live trajectory or authorises capture.
function lunarDeparture(plan,orbit,moonDistanceM=384400000){
 const mu=C.earthMuM3S2,rp=orbit?.periapsisRadius,ra=orbit?.apoapsisRadius;
 const mass=plan?.dryKg+plan?.fuelKg,ve=plan?.ispS*C.g0Mps2,F=plan?.thrustN;
 if(![mu,rp,ra,moonDistanceM,mass,ve,F,plan?.fuelKg,plan?.dryKg].every(Number.isFinite)||
    rp<=C.earthRadiusM||ra<rp||moonDistanceM<=ra||!(ve>0&&F>0&&plan.dryKg>0&&plan.fuelKg>=0))return null;
 const a=(rp+ra)/2,periodS=2*Math.PI*Math.sqrt(a**3/mu);
 const needMps=Math.sqrt(mu*(2/rp-2/(rp+moonDistanceM)))-Math.sqrt(mu*(2/rp-1/a));
 const flowKgS=F/ve,consumed=Math.min(plan.fuelKg,periodS*flowKgS);
 const firstOrbitMps=-ve*Math.log1p(-consumed/mass);
 const burnKg=-mass*Math.expm1(-needMps/ve);
 if(![periodS,needMps,flowKgS,firstOrbitMps,burnKg,burnKg/flowKgS].every(Number.isFinite))return null;
 return {periodS,needMps,firstOrbitMps,burnKg,fullThrustS:burnKg/flowKgS,
  fuelCoversImpulse:burnKg<=plan.fuelKg,firstOrbitExcluded:firstOrbitMps<needMps};
}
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
 return{spacecraft:craft.id||'crew-dragon',declaredKg,onboardKg,capacityKg,capacityExceededKg,kitTankDryKg,architecture,capacityWarning,thrustN:craft.thrustN,ispS,fuelKg,dryKg,dryFloorKg:dryFloor,capsuleKg,capsuleInputKg,capsuleFloorKg,belowDryFloor,dryFloorEnforced:belowDryFloor,capsuleWarning,shield:shield.id,shieldAblativeKg:shield.ablativeKg,shieldExtraDryKg:shield.extraDryKg,flownMassKg,kitKg:Number.isFinite(kitRaw)?kitRaw:declaredKg,dvMps,requiredDvMps,requiredFuelKg,sufficient:dvMps>=requiredDvMps,sufficientForDeparture:dvMps>=requiredDvMps,departureOnly,captureIncluded:destination==='moon',requiredMissionDvMps,missionExtraDvMps,sufficientForMission:dvMps>=requiredMissionDvMps,destination:typeof destination==='string'?destination.slice(0,64):null};
}
/* deep-local-98: the exported catalog was mutable — one poisoned
 * entry (thrust/isp) repriced every later plan. Freeze entries,
 * catalog and ids; plan() reads only. */
Object.keys(V).forEach(function(k){Object.freeze(V[k]);});Object.freeze(V);
root.UniverseVehicles={catalog:V,get:get,ids:Object.freeze(Object.keys(V)),plan,lunarDeparture};
if(typeof module!=='undefined')module.exports=root.UniverseVehicles;
})(typeof window!=='undefined'?window:globalThis);
