import assert from 'node:assert/strict';
import '../universe-vehicle-detail.js';
const {classify,FINISH}=globalThis.UniverseVehicleDetail;
const cases=[
 ['Dragon_heat_shield','PICA','Dragon','dragon','ablator'],
 ['Ceramic_skin','White','Dragon','dragon','ceramic'],
 ['Window_glass','Glass','Dragon','dragon','glass'],
 ['Side_hatch','White','Dragon','dragon','hatch'],
 ['Draco_nozzle','Steel','Dragon / Draco','dragon','draco'],
 ['Solar_cell','PV','Dragon / trunk','dragon','solar'],
 ['Radiator_panel','White','Dragon / trunk','dragon','radiator'],
 ['Tank_shell','Paint','Booster','stage1','tank'],
 ['Weld_seam','Metal','Booster','stage1','weld'],
 ['Grid_fin','Metal','Booster','stage1','fin'],
 ['Landing_leg_shell','Paint','Booster','stage1','leg'],
 ['Insulation_blanket','Foil','Second_stage','stage2','insulation'],
 ['Feedline_tube','Metal','Second_stage','stage2','pipe'],
 ['Merlin_turbopump','Metal','Booster','stage1','engine'],
 ['Merlin_bell','Alloy','Booster','stage1','bell'],
 ['Vacuum_nozzle','Alloy','Second_stage','stage2','vacuum'],
 ['Capsule_skin','White','DragonCabin_Interior','dragon',null],
 ['Dragon_logo','White','Dragon','dragon',null],
 ['Engine_exhaust','Glow','Booster','stage1',null]
];
for(const [name,mat,path,part,expected] of cases){assert.equal(classify(name,mat,path,part),expected,name);if(expected){assert.ok(FINISH[expected]);for(const v of FINISH[expected].slice(1))assert.ok(v>=0&&v<=1);}}
console.log(cases.length+' material classification / preservation cases passed');
