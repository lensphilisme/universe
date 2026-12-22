import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('body wrapper: base captured once, null bind never erases (156 Earth unwrapped)',()=>{
 const req=createRequire(import.meta.url);
 const W=req('../universe-simulation-world.js');assert.equal(W.getEarthWrapper,undefined);
 const w=W.getBodyWrapper('jupiter');
 const geo={id:'base-geo'},mat={map:{id:'old'}},mesh={geometry:geo,material:mat,userData:{}};
 assert.equal(w.adopt(mesh),mesh);
 const relief={id:'relief'};mesh.geometry=relief;mesh.material={map:null};
 w.adopt(mesh); // second adopt must not recapture relief as base
 assert.equal(w.baseGeometry,geo);assert.equal(w.baseMaterial,mat);
 const cont={};w.bind('continuous',cont);w.bind('continuous',null);
 assert.equal(w.continuous,cont,'null bind erased live binding');
 const rec={mesh,baseGeometry:geo,baseMaterial:mat};w.bind('destination',rec);
 const id=w.identity();
 assert.deepEqual([id.sameMesh,id.sameGeometry,id.sameMaterial],[true,true,true]);
 w.restoreBase();assert.equal(mesh.geometry,geo);assert.equal(mesh.material,mat);
});
test('one-Earth wiring: group identity, LOD, recorder, no adoption',()=>{
 const app=read('app.js'),cont=read('universe-continuous-earth.js'),sim=read('simulation-app.js');
 assert.ok(app.includes("if(id==='earth'&&earthGroupReady())return null;"));
 assert.ok(app.includes("evictDestination('earth')"));
 assert.ok(app.includes('earthIdentity:'));
 assert.ok(cont.includes('state.globeFar.material.map=hi'),'far globe shares promoted atlas');
 assert.ok(sim.includes('earthIdentity:'),'generated Simulation bundle carries identity');
 assert.ok(!app.includes('adoptedEarth'));assert.ok(!cont.includes('syncAtlas'));
});
