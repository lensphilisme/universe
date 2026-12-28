import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import '../universe-vehicle-detail.js';
const sandbox={window:{},console};
vm.createContext(sandbox);
vm.runInContext(readFileSync(new URL('../universe-orbital-env.js',import.meta.url),'utf8'),sandbox); /* deep-local-78 split */
const radiance=sandbox.window.UniverseCinematic.planetRadiance;
const dir=[0,0,1],albedo=[.12,.1,.08];
test('planet reflection follows illuminated solid angle and inverse-square solar scale',()=>{
 const lit=Array.from(radiance(dir,[0,0,-1],.5,dir,albedo,1));
 assert.deepEqual(lit,albedo);
 assert.deepEqual(Array.from(radiance(dir,[0,0,1],.5,dir,albedo,1)),[0,0,0]);
 assert.deepEqual(Array.from(radiance(dir,[0,0,-1],.5,[1,0,0],albedo,1)),[0,0,0]);
 assert.deepEqual(Array.from(radiance(dir,[0,0,-1],.5,dir,albedo,.25)),albedo.map(x=>x*.25));
});
test('shared dielectric glass preserves authored optical data',()=>{
 const map={},normalMap={},color={},m={map,normalMap,color,transparent:true,opacity:.72,transmission:.82,thickness:.042,ior:1.46,roughness:.12,metalness:.8,metalnessMap:{},specularIntensity:.24,clearcoat:.3};
 globalThis.UniverseVehicleDetail.dragonGlassFinish(m);
 assert.equal(m.map,map);assert.equal(m.normalMap,normalMap);assert.equal(m.color,color);
 assert.equal(m.transparent,true);assert.equal(m.opacity,.86); /*root270 exterior tint floor, interior FrontSide-culled*/assert.equal(m.transmission,.82);assert.equal(m.thickness,.042);assert.equal(m.ior,1.46);
 assert.equal(m.metalness,0);assert.equal(m.metalnessMap,null);assert.equal(m.specularIntensity,.6);assert.equal(m.roughness,.15);assert.equal(m.envMapIntensity,.95); /*root270 black-hole window: tinted glass reflects, authored tint kept*/
});

test('authored LUNX paint retains original artwork and avoids metallic reflections',()=>{
 const {dragonPaintFinish,authoredDragonPaint}=globalThis.UniverseVehicleDetail;
 assert.ok(authoredDragonPaint('V44 LunX painted front shell'));assert.ok(authoredDragonPaint('V44 wraparound satin gradient'));assert.equal(authoredDragonPaint('Section inner lining'),false);
 const color={},map={},normalMap={};let normalScale;const m={color,map,normalMap,normalScale:{setScalar:v=>normalScale=v},metalness:1,metalnessMap:{},roughnessMap:{},roughness:1,clearcoat:.3,clearcoatRoughness:.23,specularIntensity:1};
 dragonPaintFinish(m);
 assert.equal(m.color,color);assert.equal(m.map,map);assert.equal(m.normalMap,normalMap);assert.equal(m.metalness,0);assert.equal(m.metalnessMap,null);assert.equal(m.roughness,.72);assert.equal(m.envMapIntensity,.22); /*242 whole readable shell*/assert.equal(m.specularIntensity,.35); /*226 white shell*/assert.equal(m.roughnessMap,null);assert.equal(normalScale,.02); /*242 anti-cracked stipple*/
});
