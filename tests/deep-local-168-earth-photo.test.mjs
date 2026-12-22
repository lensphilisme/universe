/* deep-local-168 Earth photorealism inside Simulation (headless,
 * narrower than device; never fixed/live/fps). One earth-photo-168
 * shader family on tile/globe/far-globe/cloud materials: terminator
 * Rayleigh/Mie direct-beam reddening, ocean glint gated by a mask
 * generated from the real Terrarium DEM, shared real night-lights
 * map admitted by angular size, cloud forward-scatter silver
 * lining. Atmosphere shell scattering pre-exists (integrated
 * Rayleigh/Mie); 168 wires sun/altitude/pose uniforms + pad-settle
 * precompile and honest residency accounting. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const stat=f=>fs.statSync(new URL('../'+f,import.meta.url)).size;
const E=require('../universe-continuous-earth.js');
const MiB=1048576;

test('168 terminator/night math: tint reddens, night gates',()=>{
 assert.equal(E.nightFactor168(1),0,'no city lights at noon');
 assert.equal(E.nightFactor168(-1),1,'full night side');
 const tw=E.nightFactor168(0);
 assert.ok(tw>0.2&&tw<0.5,'twilight ramp, not a hard edge');
 assert.equal(E.nightFactor168(NaN),0,'fail closed');
 assert.deepEqual(E.terminatorTint168(1),[1,1,1],'noon unchanged');
 const sunset=E.terminatorTint168(0.02);
 assert.ok(sunset[0]>sunset[1]&&sunset[1]>sunset[2],
  'blue extinguished first at sunset');
 assert.ok(sunset[2]<0.01&&sunset[0]>0.1,'deep red terminator');
 const mid=E.terminatorTint168(0.2);
 assert.ok(mid[2]>sunset[2]&&mid[2]<1,'monotonic with sun height');
 /* tau pins = env tauTotal + ozone Chappuis (171) */
 const env=require('../universe-env.js');
 const tau=env.scatteringCoefficients({}).tauTotal
  .map((t,i)=>t+env.OZONE171.tau[i]);
 E.TAU168.forEach((t,i)=>assert.ok(Math.abs(t-tau[i])<0.005,
  'tau168['+i+'] matches env scattering'));
});

test('168 ocean glint: mask, geometry, fresnel, caps',()=>{
 const aligned={mu:0.7,ndh:1,ndv:0.7,vdh:0.7,mask:1};
 const g=E.oceanGlint168(aligned);
 assert.ok(g>0.03&&g<0.3,'normal-incidence water ~2% fresnel, subtle');
 assert.equal(E.oceanGlint168({...aligned,mask:0}),0,
  'land never glints');
 assert.equal(E.oceanGlint168({...aligned,mu:-0.2}),0,
  'no glint below horizon');
 const grazing=E.oceanGlint168({mu:0.15,ndh:0.99,ndv:0.15,
  vdh:0.15,mask:1});
 assert.ok(grazing>g,'grazing fresnel glint stronger');
 assert.ok(E.oceanGlint168({mu:1,ndh:1,ndv:0.001,vdh:0,mask:1})<=2.5,
  'capped, no blowout');
 assert.equal(E.oceanGlint168({mu:NaN,ndh:1,ndv:1,vdh:1}),0);
 assert.equal(E.oceanGlint168(null),0);
});

test('168 cloud scatter + angular LOD strengths',()=>{
 assert.ok(E.cloudScatter168(1,0.5)>E.cloudScatter168(0,0.5),
  'forward scatter brighter than side scatter');
 assert.ok(E.cloudScatter168(0,0.5)>E.cloudScatter168(-1,0.5),
  'back scatter dimmest');
 assert.ok(E.cloudScatter168(1,1)<=1.2,'silver lining capped');
 assert.equal(E.cloudScatter168(1,-0.5),0,'no scatter at night');
 const pad=E.photoState168(0),orbit=E.photoState168(200000),
  moon=E.photoState168(384400000);
 assert.equal(pad.projectedPx,2000);
 assert.ok(orbit.projectedPx>1900&&orbit.glintStrength===1,
  'close orbit full detail, same Earth');
 assert.ok(moon.projectedPx<40&&moon.glintStrength<0.2&&
  moon.nightStrength<0.4,'far disc fades detail (distance LOD)');
 assert.equal(E.photoState168(NaN).altitudeM,0,'fail closed');
});

test('168 DEM ocean mask: real data, orientation, honesty',()=>{
 const dem=JSON.parse(r('assets/terrain/earth-global.json'));
 assert.match(dem.ocean,/no bathymetry/);
 const m=E.maskFromDem168(dem);
 assert.equal(m.width,720);assert.equal(m.height,361);
 assert.ok(Math.abs(m.oceanFraction-0.6791358879655278)<1e-12,
  'measured sea-level fraction');
 /* Synthetic: north row land, south row ocean -> texture v=1 land */
 const syn=E.maskFromDem168({width:2,height:2,heights:[10,10,0,0]});
 assert.equal(syn.oceanFraction,0.5);
 assert.equal(syn.data[0],255,'bottom row (south) ocean');
 assert.equal(syn.data[(1*2)*4],0,'top row (north) land');
 assert.equal(E.maskFromDem168(null),null,'no DEM, no fake mask');
 assert.equal(E.maskFromDem168({width:2,height:2,heights:[1]}),null);
 assert.deepEqual(E.geoUv168([1,0,0]),[0.5,0.5]);
 assert.deepEqual(E.geoUv168([0,0,1]),[0.5,1]);
 assert.equal(E.geoUv168([0,0,0]),null);
});

test('168 shader patch: one family, shared uniforms, kinds',()=>{
 const V3=class{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;
   this.x/=n;this.y/=n;this.z/=n;return this;}};
 const fakeT={Vector3:V3,
  Matrix3:class{set(){return this;}},
  DataTexture:class{constructor(d,w,h){this.data=d;this.width=w;}}};
 const u=E.makePhotoUniforms168(fakeT);
 assert.equal(u.uNightOn168.value,0,'night off until admitted');
 assert.equal(u.uMaskOn168.value,0,'mask off until DEM bound');
 const mk=()=>({userData:{}});
 const surf=mk(),cloud=mk();
 E.patchEarthMaterial(surf,0,u);E.patchEarthMaterial(cloud,1,u);
 assert.equal(surf.customProgramCacheKey(),'earth-photo-172');
 assert.equal(cloud.customProgramCacheKey(),'earth-photo-172');
 const shader={uniforms:{},
  vertexShader:'#include <common>\n#include <project_vertex>',
  fragmentShader:'#include <common>\n#include <lights_fragment_end>'};
 surf.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uSunW168,u.uSunW168,
  'sun uniform object shared, updated once');
 assert.equal(shader.uniforms.uKind168.value,0);
 assert.match(shader.vertexShader,/vSunV168/);
 assert.match(shader.fragmentShader,/uMask168/);
 assert.match(shader.fragmentShader,/uNight168/);
 assert.match(shader.fragmentShader,/exp\(-vec3\(.077,.161,.294\)/);
 const bal=t=>[...t].reduce((n,c)=>n+(c==='('?1:c===')'?-1:
  c==='{'?1:c==='}'?-1:0),0);
 assert.equal(bal(shader.fragmentShader),0,'GLSL parens/braces balanced');
 assert.equal(bal(shader.vertexShader),0);
 const shader2={uniforms:{},vertexShader:shader.vertexShader,
  fragmentShader:'#include <common>\n#include <lights_fragment_end>'};
 cloud.onBeforeCompile(shader2);
 assert.equal(shader2.uniforms.uKind168.value,1,'cloud kind');
 assert.equal(shader2.uniforms.uSunW168,u.uSunW168);
 /* Idempotent: second patch does not stack injections */
 const before=surf.onBeforeCompile;
 E.patchEarthMaterial(surf,0,u);
 assert.equal(surf.onBeforeCompile,before);
 assert.equal(E.patchEarthMaterial(null,0,u),null);
});

test('168 wiring: sun/pose/altitude, warmup, shared night',()=>{
 const cont=r('universe-continuous-earth.js');
 assert.match(cont,/state\.setSun=/);
 assert.match(cont,/photoU\.uSunW168\.value\.copy\(direction\)/);
 assert.match(cont,/state\.precompileObjects=/);
 assert.match(cont,/admitNight\(h\)/);
 assert.match(cont,/earth_nightmap_2k\.jpg','continuous-earth-night'/);
 assert.match(cont,/maskFromDem168\(d\)/);
 assert.match(cont,/MeshStandardMaterial\(\{color:0xf7f8fa,roughness:1/,
  'clouds lit Standard, emissive night veil removed');
 assert.ok(!cont.includes('emissive:0x1a2028'));
 const tiles=r('universe-earth-tiles-flight.js');
 assert.equal((tiles.match(/patchEarthMaterial/g)||[]).length,4,
  'tile shared + imagery materials patched, same program');
 const app=r('app.js');
 assert.match(app,/L\.continuous\.setSun\?\.\(dirYPTemp/);
 assert.match(app,/cont\.setSun\?cont\.setSun\(sd,1\)/);
 assert.match(app,/L\.continuous\?\.precompileObjects\?\.\(\)/,
  'earth-photo family in pad-settle warmup');
 assert.match(app,/acquireSharedTexture\(TEX_NIGHT,'globe:earth-night'\)/,
  'one shared night-map GPU copy');
 globalThis.UniversePlumes=require('../universe-plumes.js');
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31,'no new family count');
 const fam=Spine.PROGRAM_FAMILIES.find(
  f=>f.id==='earth-tiles-globe-clouds');
 assert.equal(fam.route,'pad-settle');
 assert.match(fam.variants,/earth-photo-172/);
 /* Atmosphere scattering pre-exists and stays Simulation-only */
 const atmo=r('universe-physical-atmosphere-flight.js');
 assert.match(atmo,/sumR\*br\*pr\+sumM\*bm\*pm/,
  'Rayleigh + Mie phase integration present');
 const prof=require('../universe-physical-atmosphere.js').profiles;
 assert.deepEqual(prof.earth.br,[0.005802,0.013558,0.0331]);
 assert.equal(prof.earth.hr,8);assert.equal(prof.earth.hm,1.2);
});

test('168 separation, stamp, residency budget respected',async()=>{
 const sim=r('simulation.html'),obs=r('observation.html');
 assert.ok(sim.includes('universe-continuous-earth.js'));
 assert.ok(!obs.includes('universe-continuous-earth.js'));
 assert.ok(!r('observation-app.js').includes('patchEarthMaterial'));
 assert.ok(!r('observation-app.js').includes('earth-photo-172'));
 assert.match(sim,/var TOTAL=69,/);assert.match(obs,/var TOTAL=35,/);
 for(const f of ['universe-build.js','index.html','tools/shell.html',
  'simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-177'),f);
 const auditTool=await import('../tools/audit-residency.mjs');
 const A=auditTool.audit();
 assert.equal(A.stamp,'2026-12-22-deep-local-177');
 assert.ok(A.coldEntry.total<4.70*MiB-150000,
  `cold entry ${A.coldEntry.total} B margin `+
  `${Math.floor(4.70*MiB)-A.coldEntry.total} B (pin kept)`);
 const byName=Object.fromEntries(A.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['orbit-mobile'].totalBytes,483439656); /*169 +sky geometry, still within*/
 assert.equal(byName['orbit-mobile'].withinTarget,true,
  'orbit-mobile still inside 500MiB with night+mask counted');
 assert.ok(A.standalone.some(x=>x.id==='night-2k'&&
  x.fileBytes===stat('assets/tex/earth_nightmap_2k.jpg')));
 globalThis.UniverseComponents=require('../universe-components.js');
 const AC=require('../universe-asset-conditioning.js');
 assert.equal(AC.textureCatalogue().length,12);
 assert.equal(AC.residencyBudget('orbit-mobile').totalBytes,
  byName['orbit-mobile'].totalBytes,'runtime budget = audit');
 assert.equal(AC.gpuTextureBytes(720,361)+338652, /*169 sky geo*/
  byName['orbit-mobile'].standaloneTextureGpuBytes-
  AC.textureCatalogue().filter(x=>['clouds-2k','night-2k','sun-2k',
   'moon-2k','sky','earth-hires-4k'].includes(x.id))
   .reduce((t,x)=>t+x.gpuBytes,0),'DEM mask GPU counted');
});
