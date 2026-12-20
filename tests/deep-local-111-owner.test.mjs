import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=r('app.js'),cont=r('universe-continuous-earth.js'),rv=r('universe-return-visual.js'),lunx=r('lunx-model.js'),wt=r('universe-walkthrough.js'),cam=r('universe-launch-cam.js');
test('111 earth holder continuity near band globe hidden',()=>{
 assert.match(app,/earthTileHolder/);assert.match(app,/driveEarthTileHolder\(view,unit\)/);
 assert.match(app,/globe hidden near, tiles shown/);assert.match(app,/altKm<3200:altKm<2500/);
 assert.match(cont,/tangentBasisGlobe/);assert.match(cont,/updateDest/);
 assert.match(app,/shed gated holder/);assert.match(app,/returnEarthTileHolder\('exit-launch'\)/);
});
test('111 basis orthonormal',async()=>{
 const {createRequire}=await import('node:module');const req=createRequire(import.meta.url);
 const api=req('../universe-continuous-earth.js');const b=api.tangentBasisGlobe();
 const d=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2];
 for(const v of [b.east,b.up,b.south])assert.ok(Math.abs(Math.hypot(...v)-1)<1e-12);
 assert.ok(Math.abs(d(b.east,b.up))<1e-12&&Math.abs(d(b.east,b.south))<1e-12&&Math.abs(d(b.up,b.south))<1e-12);
});
test('111 HUD no force-close, return bubble, camera zoom',()=>{
 assert.doesNotMatch(app,/phaseNow==='earth-entry'\|\|phaseNow==='departure'\)\{document\.body\.classList\.remove/);
 assert.match(app,/handoff preserves HUD/);assert.match(wt,/return bubble live after Done/);
 assert.match(cam,/2000\/24\.25/);assert.doesNotMatch(app,/cv\.zoom=\.28\*unit/);
 assert.match(app,/cabin pitch clamp, chase 360/);
});
test('111 breakup debris plasma kind, night bounce, disc',()=>{
 assert.match(lunx,/destroyed:!!r\.destroyed,position:s\.p,debris:r\.debris/);
 assert.match(rv,/plasma light while broken/);assert.match(rv,/fragmentEmissive/);assert.match(rv,/debrisBound:_debrisBound/);
 assert.match(app,/destinationBounce=new THREE\.AmbientLight\(0xdfeaff,\.16\)/);
 assert.match(app,/night floor \.16/);assert.match(app,/return view targets Earth/);
 assert.match(cont,/horizon not fogged out/);
});
test('111 kind emissive ordering',async()=>{
 const src=rv;assert.match(src,/shield:\[1\.25/);assert.match(src,/interior:\[\.65/);
});
