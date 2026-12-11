import {test} from 'node:test';
import assert from 'node:assert/strict';
import flame from '../universe-flame.js';
const ring=()=>[{x:0,y:4,z:0},...Array.from({length:8},(_,i)=>({x:1.35*Math.cos(i*Math.PI/4),y:4,z:1.35*Math.sin(i*Math.PI/4)}))];
test('original nozzle markers require a complete plausible ring',()=>{
 const p=ring(),layout=flame.validatedNozzleLayout(p.reverse(),4);assert.equal(layout.length,9);assert.equal(layout[0].x,0);assert.equal(layout[0].y,0);
 assert.ok(Math.hypot(layout[1].x+layout[5].x,layout[1].z+layout[5].z)<1e-5);
 assert.equal(flame.validatedNozzleLayout(p.slice(1),4),null);
 const bad=ring();bad[1].y=40;assert.equal(flame.validatedNozzleLayout(bad,4),null);
 const overlap=ring();overlap[2]={...overlap[1]};assert.equal(flame.validatedNozzleLayout(overlap,4),null);
});
test('jet front fills on ignition instead of instant full-length particles',()=>{
 assert.match(flame.nozzleVertexShader,/uFill/);assert.match(flame.nozzleVertexShader,/uEnergy/);
});
