import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('one-Earth wrapper: base captured once, null bind never erases, atlas sync',()=>{
 const req=createRequire(import.meta.url);
 const W=req('../universe-simulation-world.js');const w=W.getEarthWrapper();
 const geo={id:'base-geo'},mat={map:{id:'old'}},mesh={geometry:geo,material:mat,userData:{}};
 assert.equal(w.adopt(mesh),mesh);
 const relief={id:'relief'};mesh.geometry=relief;mesh.material={map:null};
 w.adopt(mesh); // second adopt must not recapture relief as base
 assert.equal(w.baseGeometry,geo);assert.equal(w.baseMaterial,mat);
 const cont={atlas:{}};w.bind('continuous',cont);w.bind('continuous',null);
 assert.equal(w.continuous,cont,'null bind erased live continuous binding');
 const tex={id:'atlas'};w.syncAtlas(tex);assert.equal(mat.map,tex);
 const rec={mesh,baseGeometry:geo,baseMaterial:mat};w.bind('destination',rec);
 const id=w.identity();
 assert.deepEqual([id.sameMesh,id.sameGeometry,id.sameMaterial,id.sameAtlas],[true,true,true,true]);
 w.restoreBase();assert.equal(mesh.geometry,geo);assert.equal(mesh.material,mat);
});
test('one-Earth wiring: cached resync, evict restore, promotion sync, recorder identity',()=>{
 const app=read('app.js'),cont=read('universe-continuous-earth.js'),sim=read('simulation-app.js');
 assert.ok(app.includes('cached.mesh.parent!==destRoot'));
 assert.ok(app.includes('_cw.syncAtlas(_cc.atlas.texture)'));
 assert.ok(app.includes('rec.earthWrapper.restoreBase()'));
 assert.ok(app.includes('earthIdentity:'));
 assert.ok(cont.includes('getEarthWrapper().syncAtlas(hi)'));
 assert.ok(sim.includes('earthIdentity:'),'generated Simulation bundle carries identity');
 assert.ok(!app.includes("bind('continuous',_contA||null)"));
 assert.ok(!app.includes("bind('continuous',_cont||null)"));
});
