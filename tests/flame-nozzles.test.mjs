import {test} from 'node:test';
import assert from 'node:assert/strict';
import flame from '../universe-flame.js';
test('nine individually positioned nozzle streams use a bounded GPU parcel pool',()=>{
 const d=flame.nozzleParticleData('s1');assert.equal(d.count,576);assert.equal(d.jets,9);
 for(let i=0;i<9;i++){const k=i*d.perJet;assert.equal(d.attributes[k*4],i);assert.ok(Math.abs(Math.hypot(d.positions[k*3],d.positions[k*3+2])-(i?0.95:0) /* polish29: authored V60 Merlin ring radius, was 1.35 */)<1e-6);}
 assert.equal(flame.nozzleParticleData('s2').count,64);
});
test('engine selection respects shutdown, landing, entry and full thrust',()=>{
 assert.deepEqual(flame.activeNozzles(0),[]);assert.deepEqual(flame.activeNozzles(1),[0]);
 assert.deepEqual(flame.activeNozzles(3),[0,1,5]);assert.equal(flame.activeNozzles(9).length,9);
});
test('nozzle gas advects downstream and fades as it mixes',()=>{
 assert.match(flame.nozzleVertexShader,/uDrop-downstream/);assert.match(flame.nozzleVertexShader,/uAdvect/);
 assert.match(flame.nozzleVertexShader,/1\.0-0\.63\*merge/);assert.match(flame.nozzleFragmentShader,/r2>1\.0/);
});
