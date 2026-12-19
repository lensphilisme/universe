/* Spacecraft catalog (owner directive 2026-12-16: pick vehicle via
 * dropdown). Real parameters; Dragon+SM is a modelled kit, labelled
 * as such, never a real SpaceX vehicle. Sources in proof file. */
(function(root){
'use strict';
var V={
 'crew-dragon':{id:'crew-dragon',name:'Crew Dragon (real)',dryFloorKg:9500,ispS:300,thrustN:1600,thrusterCount:4,thrustPerThrusterN:400,propellantCapacityKg:2562,engine:'4x400 N Draco (model axial)',modelled:false,note:'Real Dragon: small Draco thrusters, Moon departure takes simulated weeks of perigee burns.'},
 'dragon-sm':{id:'dragon-sm',name:'Dragon + service module (modelled kit)',dryFloorKg:9500+6185,ispS:310,thrustN:26600,thrusterCount:1,thrustPerThrusterN:26600,propellantCapacityKg:8600,engine:'AJ10-class 26.6 kN (ESM-class module)',modelled:true,note:'Modelled kit, not a real SpaceX vehicle: Dragon capsule on an ESM-class service module.'},
 'orion-esm':{id:'orion-esm',name:'Orion + ESM (real)',dryFloorKg:15483,ispS:310,thrustN:26600,thrusterCount:1,thrustPerThrusterN:26600,propellantCapacityKg:8600,engine:'AJ10 main 26.6 kN',modelled:false,note:'Real Orion+ESM. ESM alone cannot do full TLI from parking orbit; real TLI is the upper stage.'}
};
function get(id){return V[id]||V['crew-dragon'];}
function plan(declaredFuelKg,capsuleMassKg,destination,shieldId,spacecraftId){
 /* Heat-shield variant mass is dry mass, accounted honestly:
  * the lunar-return shield carries 850 kg ablative vs the LEO
  * shield's 320 kg (+530 kg dry floor). Default LEO, lighter. */
 const shield=root.UniversePhysics.heatShield(shieldId);
 const craft=get(spacecraftId);
 const dryFloor=craft.dryFloorKg+shield.extraDryKg,ispS=craft.ispS,g0=9.80665;
 const declaredKg=Math.max(0,Number.isFinite(declaredFuelKg)?declaredFuelKg:0);
 const capsuleKg=Number.isFinite(capsuleMassKg)&&capsuleMassKg>0?capsuleMassKg:12519;
 const crew=(craft.id||'crew-dragon')==='crew-dragon';
 // Crew Dragon carries the shared tank within its wet mass. Fuel
 // entered in the kit field always adds to the launch payload.
 const tank=crew?root.UniverseDraco.inventory(capsuleKg,declaredKg,shield.extraDryKg):null;
 const fuelKg=tank?tank.fuelKg:declaredKg;
 const flownMassKg=tank?tank.flownMassKg:Math.max(capsuleKg,dryFloor+fuelKg);
 const dryKg=flownMassKg-fuelKg;
 const dvMps=ispS*g0*Math.log((dryKg+fuelKg)/dryKg);
 let requiredDvMps=0;
 if(destination&&destination!=='earth'&&destination!=='manual'){
  const mu=3.986004418e14,r=6571000,vc=Math.sqrt(mu/r);
  requiredDvMps=destination==='moon'?Math.sqrt(Math.max(0,2*mu*(1/r-1/(r+384400000))))-vc:(Math.sqrt(2)-1)*vc;
 }
 // Invert the rocket equation for additional kit fuel only.
 let requiredFuelKg=0;
 if(requiredDvMps>0){
  const ratio=Math.exp(requiredDvMps/(ispS*g0));
  requiredFuelKg=tank?Math.ceil(Math.max(0,dryKg*(ratio-1)-tank.onboardKg)):Math.ceil(ratio<=capsuleKg/dryFloor?capsuleKg*(1-1/ratio):dryFloor*(ratio-1));
 }
 return{spacecraft:craft.id||'crew-dragon',declaredKg,onboardKg:tank?.onboardKg||0,thrustN:craft.thrustN,ispS,fuelKg,dryKg,dryFloorKg:dryFloor,shield:shield.id,shieldAblativeKg:shield.ablativeKg,shieldExtraDryKg:shield.extraDryKg,flownMassKg,kitKg:tank?tank.kitKg:Math.max(0,flownMassKg-capsuleKg),dvMps,requiredDvMps,requiredFuelKg,sufficient:dvMps>=requiredDvMps};
}
root.UniverseVehicles={catalog:V,get:get,ids:Object.keys(V),plan};
if(typeof module!=='undefined')module.exports=root.UniverseVehicles;
})(typeof window!=='undefined'?window:globalThis);
