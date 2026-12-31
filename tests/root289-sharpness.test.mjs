import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const ce=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
// root289 Lane B daylight sharpness at 193.5 km (root287 coast03 Angola).
// Measured offline (root289-sharpness/analyze.py on real assets + probe):
// screen footprint 0.373 km/px (960x540 fov55); atlas4K/cloud4K texel
// 9.68 km = 25.9 px/texel; EOX z8 texel 0.605 km = 1.62 px/texel.
// Root287 probe tile URLs: no EOX tile at z>=5 within 1 tile of the
// Angola centre was ever fetched (deep fetches all near launch, last
// z>=6 at wall 597 s vs coast03 1157 s), so drawn centre land was the
// atlas-textured parent tile -- 26x upscale blur is data residency
// (tiles lane root288), not haze/mip/shader blur in this file:
// aerial257 strength is exactly 0 above 60 km, orbitSky197 land
// additive is a constant (0.0006,0.0045,0.015) linear (lifts blue,
// cannot blur), no textureLod/mip-bias anywhere in the shader.
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
test('footprint vs texel: atlas/cloud are the softness floor, z8 imagery is not',()=>{
 const fp=2*193.5*Math.tan(55*Math.PI/360)/540;
 assert.ok(Math.abs(fp-0.373)<0.002,'footprint '+fp);
 const circ=2*Math.PI*6371*Math.cos(7.993*Math.PI/180);
 assert.ok(circ/4096/fp>25,'atlas/cloud 4K px/texel '+(circ/4096/fp));
 assert.ok(circ/256/256/fp<1.7,'z8 px/texel '+(circ/256/256/fp));
 assert.ok(circ/512/256/fp<0.85,'z9 subpixel texel');
});
test('cloud thickness term was 2K-encoding thresholds saturated on hires deck',()=>{
 // Measured G distributions: 2K median .212, frac>=.75 is .053;
 // hires 4K median .886, frac>=.75 is .644 (Angola frame box .999).
 // smoothstep(.4,.75,cov) is therefore constant 1.12 over the visible
 // hires deck. Ramp-normalised thickness: Angola visible-texel boost
 // std .027->.054, p10-p90 spread .064->.129, mean -1.8%, ceiling same.
 const boostOld=cov=>(1+.12*smooth(.4,.75,cov))*(0.92+0.10*smooth(.86,.98,cov));
 const boostNew=cov=>(1+.12*smooth(.86,.98,cov))*(0.92+0.10*smooth(.86,.98,cov));
 // Angola box G p10/p50/p90 measured .906/.961/.973
 assert.ok(boostOld(.973)-boostOld(.906)<0.08,'old spread compressed');
 assert.ok(boostNew(.973)-boostNew(.906)>0.12,'new spread restored');
 assert.ok(Math.abs(boostNew(.98)-1.12*1.02)<1e-9,'core ceiling unchanged (root286 de-clip)');
 assert.ok(Math.abs(boostNew(.86)-0.92)<1e-9,'thin edge unchanged');
 assert.match(ce,/1\.\+0?\.12\*smoothstep\(uCloudRamp202\.x,uCloudRamp202\.y,cov198\)/);
 assert.doesNotMatch(ce,/1\.\+0?\.12\*smoothstep\(\.4,\.75,cov198\)/);
 // alpha ramp / mean coverage untouched
 assert.match(ce,/diffuseColor\.a=\.98\*smoothstep\(uCloudRamp202\.x,uCloudRamp202\.y,edge245\)/);
});
test('promoted 4K atlas anisotropy no longer capped at 8',()=>{
 assert.match(ce,/const wantAniso=Math\.min\(16,root\.UniverseRuntime\?\.quality\?\.\(\)\.anisotropy\|\|16\)/);
 assert.doesNotMatch(ce,/wantAniso=Math\.min\(8,/);
});
test('haze terms cannot blur orbit land: aerial257 off, no mip bias in shader',()=>{
 assert.equal(1-smooth(25000,60000,193500),0,'aerial257 strength at orbit');
 assert.match(ce,/1\.-smoothstep\(25000\.,60000\.,camAlt257\)/);
 assert.doesNotMatch(ce,/textureLod|texture2DLod|bias/);
 assert.match(ce,/earth-photo-root289/);
 // root286 gamma-space contrast + ocean gate preserved
 assert.match(ce,/gam286=pow\(max\(diffuseColor\.rgb,vec3\(0\.\)\),vec3\(\.4545\)\)/);
 assert.match(ce,/uOrbitSky197\*\(1\.-oc241\)/);
});
