/* deep-local-170 cloud shadows inside Simulation (headless,
 * narrower than device; never fixed/live/fps). Audit: no Basis
 * encoder (toktx/basisu) in tree or on PATH and no valid own-code
 * ETC1S/UASTC encoder, so standalone KTX2 stays the 167 named
 * gap; multiple-scattering/ozone deferred. Chosen: surface
 * direct beam darkened by the SAME archived cloud map the cloud
 * shell draws (one shared GPU copy), sampled where the sun ray
 * pierces the representative 6.5 km shell, inside the existing
 * earth-photo family (cache key earth-photo-172), pad-settle
 * precompiled, uniforms only in flight. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const E=require('../universe-continuous-earth.js');
const MiB=1048576;

test('170 shadow transmittance: coverage, terminator gate, caps',()=>{
 assert.equal(E.cloudShadow170(0,1,1),1,'clear sky, full beam');
 assert.ok(Math.abs(E.cloudShadow170(1,1,1)-0.12)<1e-12,
  'thick deck leaves 12% direct beam (disclosed calibration)');
 const thin=E.cloudShadow170(0.2,1,1),mid=E.cloudShadow170(0.5,1,1);
 assert.ok(thin>mid&&mid>E.cloudShadow170(1,1,1),
  'monotonic in coverage');
 assert.ok(thin>0.8,'thin cirrus barely shadows');
 assert.equal(E.cloudShadow170(1,-0.2,1),1,
  'no direct beam below horizon to shadow');
 assert.ok(E.cloudShadow170(1,0.025,1)>E.cloudShadow170(1,0.5,1),
  'terminator gate ramps the shadow in');
 assert.equal(E.cloudShadow170(1,1,0),1,'strength 0 = off');
 assert.equal(E.cloudShadow170(NaN,1,1),1,'fail open, never black');
 assert.equal(E.cloudShadow170(1,NaN,1),1);
 assert.equal(E.cloudShadow170(5,1,1),E.cloudShadow170(1,1,1),
  'coverage clamped');
 /* Measured map stats: mean coverage 0.278, >0.1 on 66% of the
  * globe (real cloud-cover fraction), so mean direct cut at
  * full strength stays a minority of the beam. */
 const meanCut=1-E.cloudShadow170(0.2778,1,1);
 assert.ok(meanCut>0.15&&meanCut<0.3,'mean cut '+meanCut);
});

test('170 shadow geometry: shell intersection, offset, advection',()=>{
 assert.equal(E.CLOUD_H170,6500,'representative shell height');
 /* Sun overhead: shadow sample = the point itself. */
 assert.deepEqual(E.cloudShadowUv170([1,0,0],[1,0,0],0),[0.5,0.5]);
 /* Sun 60 deg from zenith: ground offset h*tan(60) = 11.3 km
  * toward the sun azimuth = 0.101 deg of longitude at equator. */
 const s60=[0.5,Math.sin(Math.PI/3),0];
 const uv=E.cloudShadowUv170([1,0,0],s60,0);
 const offDeg=(uv[0]-0.5)*360;
 assert.ok(Math.abs(offDeg-0.1013)<0.005,'offset deg '+offDeg);
 assert.equal(uv[1],0.5,'offset stays in the sun plane');
 /* Grazing sun: offset bounded by asin(sqrt(2h/R)) = 2.59 deg,
  * never a wrap-around sample from the far side. */
 const graze=E.cloudShadowUv170([1,0,0],[0.001,0.9999995,0],0);
 assert.ok((graze[0]-0.5)*360<2.6&&(graze[0]-0.5)*360>2.4,
  'grazing offset capped by shell geometry');
 assert.equal(E.cloudShadowUv170([1,0,0],[-1,0,0],0),null,
  'sun below horizon: no shadow sample');
 assert.equal(E.cloudShadowUv170(null,[1,0,0],0),null);
 assert.equal(E.cloudShadowUv170([0,0,0],[1,0,0],0),null);
 /* Advection: a cloud drawn rotated by Rz(ang) from geo dir d0
  * sits over n=Rz(ang)d0; overhead-sun shadow there must sample
  * the map at d0, tracking the drawn deck. */
 const ang=0.7,d0=[Math.cos(0.4)*Math.cos(1.1),
  Math.cos(0.4)*Math.sin(1.1),Math.sin(0.4)];
 const n=[Math.cos(ang)*d0[0]-Math.sin(ang)*d0[1],
  Math.sin(ang)*d0[0]+Math.cos(ang)*d0[1],d0[2]];
 const suv=E.cloudShadowUv170(n,n,ang),duv=E.geoUv168(d0);
 assert.ok(Math.abs(suv[0]-duv[0])<1e-12&&
  Math.abs(suv[1]-duv[1])<1e-12,'shadow tracks advected deck');
 /* GLSL epsilon = 2h/R+(h/R)^2 in Earth-radius units. */
 const eps=2*6500/6371000+(6500/6371000)**2;
 assert.ok(Math.abs(eps-0.0020415)<1e-7,'eps '+eps);
 const orbit=E.photoState168(200000),moon=E.photoState168(384400000);
 assert.equal(orbit.shadowStrength,1,'close orbit full shadows');
 assert.equal(moon.shadowStrength,0.3,'far disc fades (distance)');
});

test('170 shader: one family, shared sampler, direct beam only',()=>{
 const V3=class{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;
   this.x/=n;this.y/=n;this.z/=n;return this;}};
 const fakeT={Vector3:V3,
  Matrix3:class{set(){return this;}},
  DataTexture:class{constructor(d,w,h){this.data=d;this.width=w;}}};
 const u=E.makePhotoUniforms168(fakeT);
 assert.equal(u.uCloudOn170.value,0,'shadow off until map bound');
 assert.equal(u.uCloudTex170.value,u.uNight168.value,
  'placeholder sampler, gated off, never drawn');
 const surf={userData:{}},cloud={userData:{}};
 E.patchEarthMaterial(surf,0,u);E.patchEarthMaterial(cloud,1,u);
 assert.equal(surf.customProgramCacheKey(),'earth-photo-172');
 assert.equal(cloud.customProgramCacheKey(),'earth-photo-172',
  'same one family, no new program');
 const shader={uniforms:{},
  vertexShader:'#include <common>\n#include <project_vertex>',
  fragmentShader:'#include <common>\n#include <lights_fragment_end>'};
 surf.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uCloudTex170,u.uCloudTex170,
  'cloud sampler uniform object shared');
 assert.equal(shader.uniforms.uCloudAng170,u.uCloudAng170);
 const f=shader.fragmentShader;
 assert.match(f,/texture2D\(uCloudTex170,cuv170\)\.g/,
  'coverage from the drawn cloud map green channel');
 assert.match(f,/sqrt\(gm170\*gm170\+\.0020415\)/,
  'shell intersection in Earth-radius units');
 assert.match(f,/reflectedLight\.directDiffuse\*=sh170/);
 assert.match(f,/reflectedLight\.directSpecular\*=sh170/);
 assert.match(f,/m168\*sh170\*/,'ocean glint shadowed too');
 assert.ok(!/indirectDiffuse\*=sh170/.test(f),
  'skylight/night lights untouched');
 const bal=t=>[...t].reduce((n,c)=>n+(c==='('?1:c===')'?-1:
  c==='{'?1:c==='}'?-1:0),0);
 assert.equal(bal(f),0,'GLSL parens/braces balanced');
 assert.equal(bal(shader.vertexShader),0);
});

test('170 wiring: same texture, atlas swap, angle, warmup',()=>{
 const cont=r('universe-continuous-earth.js');
 assert.match(cont,
  /photoU\.uCloudTex170\.value=cloudTex;photoU\.uCloudOn170\.value=1/,
  'shadow sampler binds the shared 2K cloud map at attach');
 assert.match(cont,
  /clouds\.material\.alphaMap=tex;clouds\.material\.needsUpdate=true;photoU\.uCloudTex170\.value=tex/,
  'hires atlas swap rebinds shadow sampler to the drawn deck');
 assert.match(cont,/photoU\.uCloudAng170\.value=\(\(ang%/,
  'advection angle wrapped into the uniform each update');
 assert.match(cont,/photoU\.uShadow170\.value=ps\.shadowStrength/);
 assert.match(cont,/shadowOn:state\.photo\.shadowOn/,
  'recorder residency census carries shadow state');
 assert.match(cont,/state\.precompileObjects=/,
  'family still pad-settle precompiled (168 warmup)');
 const app=r('app.js');
 assert.match(app,/L\.continuous\?\.precompileObjects\?\.\(\)/);
 globalThis.UniversePlumes=require('../universe-plumes.js');
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31,'no new family');
 const fam=Spine.PROGRAM_FAMILIES.find(
  x=>x.id==='earth-tiles-globe-clouds');
 assert.equal(fam.route,'pad-settle');
 assert.match(fam.variants,/earth-photo-172/);
 assert.match(fam.variants,/cloud shadows/);
});

test('170 separation, stamp, residency unchanged',async()=>{
 const sim=r('simulation.html'),obs=r('observation.html');
 assert.ok(sim.includes('universe-continuous-earth.js'));
 assert.ok(!obs.includes('universe-continuous-earth.js'));
 assert.ok(!r('observation-app.js').includes('uCloudTex170'),
  'no shadow code in Observation, no glow leak');
 assert.ok(!r('observation-app.js').includes('earth-photo-172'));
 assert.match(sim,/var TOTAL=69,/);assert.match(obs,/var TOTAL=35,/);
 for(const f of ['universe-build.js','index.html','tools/shell.html',
  'simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-177'),f);
 const auditTool=await import('../tools/audit-residency.mjs');
 const A=auditTool.audit();
 assert.equal(A.stamp,'2026-12-22-deep-local-177');
 assert.deepEqual(A.ktx2EncoderTools,[],
  'Basis encoder gap named, not faked (audit option a)');
 assert.equal(A.tree.ktx2Files,0);
 assert.equal(A.coldEntry.total,4777996);
 assert.ok(A.coldEntry.total<4.70*MiB-150000,
  `cold margin ${Math.floor(4.70*MiB)-A.coldEntry.total} B`);
 const byName=Object.fromEntries(A.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['orbit-mobile'].totalBytes,483439656,
  'no new texture: 167 budget byte-identical');
 assert.equal(byName['orbit-mobile'].withinTarget,true);
 assert.equal(byName['pad-mobile'].totalBytes,773098930);
 globalThis.UniverseComponents=require('../universe-components.js');
 const AC=require('../universe-asset-conditioning.js');
 assert.equal(AC.residencyBudget('orbit-mobile').totalBytes,
  byName['orbit-mobile'].totalBytes,'runtime budget = audit');
 assert.equal(AC.textureCatalogue().length,12,'catalogue unchanged');
});
