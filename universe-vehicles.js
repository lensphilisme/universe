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
root.UniverseVehicles={catalog:V,get:get,ids:Object.keys(V)};
if(typeof module!=='undefined')module.exports=root.UniverseVehicles;
})(typeof window!=='undefined'?window:globalThis);
