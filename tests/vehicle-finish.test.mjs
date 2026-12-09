import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const {visualDisc}=globalThis.UniverseVehicleDetail;
const disc=visualDisc(3,-2,5,1.7,32,5);
assert.equal(disc.positions.length/3,1+5*33);
assert.equal(disc.uv.length/2,disc.positions.length/3);
assert.equal(disc.indices.length/3,32+4*32*2);
let centerVertices=0;
for(let i=0;i<disc.positions.length;i+=3){const [x,y,z]=disc.positions.slice(i,i+3);const r=Math.hypot(x-3,z+2);assert.ok(r<=1.700001);assert.ok(y>=5.004-1e-9&&y<=5.044+1e-9);if(r<1e-8)centerVertices++;}
assert.equal(centerVertices,1);
for(let i=0;i<disc.indices.length;i+=3){
 const [a,b,c]=disc.indices.slice(i,i+3).map(k=>disc.positions.slice(3*k,3*k+3));const u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
 assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8,'Nondegenerate visual shield triangle');
 assert.ok(u[2]*v[0]-u[0]*v[2]<0,'All visual shield triangles face downward');
}
console.log('Visual shield topology passed: one center, no degenerate faces, bounded surface');

const {inSolarRegion}=globalThis.UniverseVehicleDetail;
for(const axis of [0,Math.PI/2,-Math.PI/2,Math.PI]){
 assert.ok(inSolarRegion(axis,axis));assert.ok(inSolarRegion(axis+.9,axis));
 assert.ok(!inSolarRegion(axis+Math.PI/2,axis));assert.ok(!inSolarRegion(axis+Math.PI,axis));
 assert.ok(inSolarRegion(axis+2*Math.PI,axis));
}
console.log('Explicit photovoltaic hemisphere boundary tests passed');

const {shieldTileLayout}=globalThis.UniverseVehicleDetail;
const panel=shieldTileLayout(2,-3,5,1.7);
assert.equal(panel.tiles.length,114);assert.equal(panel.rings,6);
assert.equal(panel.positions.length,panel.normals.length);
assert.equal(panel.positions.length,panel.colors.length);
assert.equal(panel.positions.length/3,panel.uv.length/2);
for(let i=0;i<panel.positions.length;i+=3){
 const [x,y,z]=panel.positions.slice(i,i+3);assert.ok(Math.hypot(x-2,z+3)<1.7);
 assert.ok(y>=4.996&&y<=5.044);
 assert.ok(panel.normals[i+1]<-.99);
}
for(let i=0;i<panel.indices.length;i+=3){
 const [a,b,c]=panel.indices.slice(i,i+3).map(k=>panel.positions.slice(k*3,k*3+3));
 const u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
 assert.ok(u[2]*v[0]-u[0]*v[2]<0,'Tile face must point down');
}
console.log('Reference-inspired tile layer: six rings, 114 segments, valid bounds and downward winding');


const {isStage1PaintSkin,stage1LiveryLayout,LUNX_PAINT,SPACEX_BAND}=globalThis.UniverseVehicleDetail;
assert.ok(isStage1PaintSkin('Booster_skin_panel_01_V38_compact_topology'));
assert.ok(isStage1PaintSkin('Booster_skin_panel_04_V38_compact_topology_1'));
for(const name of ['Falcon_stage_one_primary_cable_tunnel_0','V39_cosmetic_flush_cover_259','Falcon_leg_0','Dragon_outer_surface','Merlin_bell'])assert.ok(!isStage1PaintSkin(name));
assert.equal(LUNX_PAINT.black.length,6);assert.equal(LUNX_PAINT.gold.length,3);assert.equal(LUNX_PAINT.referenceGold,'#ffd500');
// Single LUNX wordmark: stretched and raised (user direction 2026-12-09).
// The 4-letter wordmark is stretched vertically (heightFraction .30) so it
// takes more space than the old 6-letter SPACEX wordmark, and raised
// (centre .38, rect lh .23-.53) so the gold X clears the 4 landing-leg
// fairings (~lh .19). The angular width stays on the .21 basis, so the
// halfAngle/clearance guards are unchanged.
assert.equal(SPACEX_BAND.bottom,.18);assert.equal(SPACEX_BAND.top,.32);
for(const cableAngle of [-Math.PI,-1,0,Math.PI/2,Math.PI]){
 const l=stage1LiveryLayout(1.85,45,cableAngle);
 assert.ok(l&&l.clearanceRadians>.25);assert.ok(l.logoHeight>13&&l.logoHeight<14);
 assert.ok(Math.abs(l.axis-cableAngle-l.offset)<1e-9);
 assert.equal(l.heightFraction,.30);assert.equal(l.centerHeight,.38);
 assert.ok(l.centerHeight-l.heightFraction/2>.22&&l.centerHeight+l.heightFraction/2<.56);
 assert.ok(l.halfAngle>.89&&l.halfAngle<.92);
 assert.ok(l.gapClearanceMeters>.5);
}
assert.equal(stage1LiveryLayout(0,45,0),null);
// SPACEX cleaning must be gateless and wide: the SPACEX albedo is a medium
// blue-grey, so a luminance gate only lightens it and leaves ghost letters
// behind the LUNX wordmark (seen in the 4K proof). Both render paths must
// clean lh 0.08-0.38 near the axis with no luminance factor.
{
 const src=readFileSync(new URL('../universe-vehicle-detail.js',import.meta.url),'utf8');
 const tsl=src.match(/const spacex=([\s\S]*?);\n/)[1];
 assert.ok(tsl.includes('smoothstep(.08,.10,h)')&&tsl.includes('smoothstep(.36,.38,h)'),'TSL SPACEX band must be lh 0.08-0.38');
 assert.ok(!tsl.includes('smoothstep(.32,.52'),'TSL SPACEX cleaning must have no luminance gate');
 const glsl=src.match(/float lsp=([^;]+);/)[1];
 assert.ok(glsl.includes('smoothstep(0.08,0.10,lh)')&&glsl.includes('smoothstep(0.36,0.38,lh)'),'GLSL SPACEX band must be lh 0.08-0.38');
 assert.ok(!glsl.includes('smoothstep(0.32,0.52'),'GLSL SPACEX cleaning must have no luminance gate');
}
console.log('LUNX reference shapes, skin-only targeting and cable clearance passed');
