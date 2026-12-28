import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// root274 pad hatch presented frame: quad pods/saddles/bells are
// InstancedMesh created by UniverseDraco.attach (inside return-
// visual attach) AFTER vehicle-detail apply, so root273's detail-
// apply quad discard never saw them; front pod covered the closed
// hatch panel as a black recess at pad (quad-hide toggle proved
// panel fill underneath: mean 98.6/dark .252 -> 166.3/.001).
const vd = fs.readFileSync(new URL('../universe-vehicle-detail.js', import.meta.url), 'utf8');
const draco = fs.readFileSync(new URL('../universe-draco.js', import.meta.url), 'utf8');
test('hatch shader is instancing-aware (per-instance mount in section coords)', () => {
  assert.match(vd, /#ifdef USE_INSTANCING\\nvHatch273=\(hatchMatrix273\*instanceMatrix\*vec4\(position,1\.0\)\)\.xyz;/);
  assert.match(vd, /#else\\nvHatch273=\(hatchMatrix273\*vec4\(position,1\.0\)\)\.xyz;/);
});
test('draco creator applies hatch discard to quad materials at creation', () => {
  assert.match(draco, /root274 pad hatch/);
  assert.match(draco, /const hm=section\.inv\.clone\(\)\.multiply\(pods\.matrixWorld\);/);
  assert.match(draco, /hatch\(T,pods\.material,hm,true\);hatch\(T,nozzles\.material,hm\.clone\(\),true\);/);
  // discard only, never fill quad hardware; rails share pods material
  assert.match(draco, /const rails=new T\.Mesh\(skirts,pods\.material\);/);
});
test('gen carries root274 hatch discard', () => {
  const genDraco = fs.readFileSync(new URL('../gen/universe-draco.js', import.meta.url), 'utf8');
  const genVd = fs.readFileSync(new URL('../gen/universe-vehicle-detail.js', import.meta.url), 'utf8');
  assert.match(genDraco, /hatch\(T,pods\.material,hm,true\)/);
  assert.match(genVd, /USE_INSTANCING/);
});
