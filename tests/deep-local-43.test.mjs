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
 assert.match(src,/1\.878\+depth/);assert.match(src,/aHot\*z\*\(\.62\+flutter\)/);
 assert.match(src,/vec3\(\.99,\.96,\.90\)/);assert.match(src,/flatShading:false/);
 assert.doesNotMatch(src,/2\.045/);
});
