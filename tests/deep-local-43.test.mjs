import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import '../universe-draco.js';
const D=globalThis.UniverseDraco;
const src=fs.readFileSync(new URL('../universe-draco.js',import.meta.url),'utf8');
test('deep-local-43 propulsion real: 2562kg, recessed ports, no central engine',()=>{
 assert.equal(D.CAPACITY,2562);assert.equal(D.ports.length,24);
 for(const p of D.ports){const r=Math.hypot(p.position[0],p.position[1]);assert.ok(r>1.8&&r<2.0,`${p.name} radial ${r}`);}
 assert.ok(!D.ports.some(p=>Math.hypot(p.position[0],p.position[1])<0.5),'no centre/heat-shield engine');
 for(const [mode,ids] of Object.entries(D.sets))if(mode!=='abort')assert.ok(ids.every(i=>!D.ports[i].abort));
 assert.equal(D.wrench('abort').rated,568000);
});
test('deep-local-43 realism: slim sunk pods, turbulent abort plume, pale Draco',()=>{
 assert.match(src,/1\.878\+depth/);assert.match(src,/flatShading:false/);
 /* deep-local-160 shared plume family: turbulent hot flutter +
  * pale Draco cold colour live in universe-plumes.js now. */
 const plumes=fs.readFileSync(new URL('../universe-plumes.js',import.meta.url),'utf8');
 assert.match(plumes,/turb\*flutter/);assert.match(plumes,/vec3\(\.99,\.96,\.90\)/);
 assert.match(src,/createInstancedRig\(T,32/);
 assert.doesNotMatch(src,/2\.045/);
});
