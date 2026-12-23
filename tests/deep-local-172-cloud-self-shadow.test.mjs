/* deep-local-172 cloud self-shadowing inside Simulation
 * (headless, narrower than device; never fixed/live/fps).
 * Audit first: (1) destination MS guard -- JS replica of the
 * 171 shader integral, overhead view, gives MS share of shell
 * radiance <=0.6% for Venus/Titan (re-scatter uses br*den.x
 * only, aerosol bm excluded), so 171 did not overbrighten
 * thick worlds; the real flaw is the opposite (aerosol MS
 * missing) and fixing it is a large destination re-calibration
 * needing device proof, not a guard. (2) terrain virtual
 * texture: tile residency already capped/admitted (167);
 * a VT rewrite risks the Earth route for no first-order cue.
 * (3) spacecraft PBR/char/glow: component char/glow already
 * drive lazy material clones (153) + cutaway colour (162).
 * Chosen: cloud self-shadowing, the named 170 gap on the
 * owner's Earth-orbit route. Same archived map, one shared GPU
 * copy, excess up-sun coverage only (uniform deck never
 * shadows its own top), representative +2.5 km cloud-top
 * shell, inside earth-photo family (key earth-photo-172),
 * pad-settle precompiled, uniforms only in flight. No second
 * deck invented: one snapshot has no measured second layer. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const E=require('../universe-continuous-earth.js');
const MiB=1048576;

test('172 self-shadow transmittance: excess only, caps, fail-open',()=>{
 assert.equal(E.CLOUD_THICK172,2500,'representative thickness');
 /* Uniform deck: up-sun = own, no self-shadow at any sun. */
 for(const c of [0,0.2,0.5,0.8,1])
  assert.equal(E.cloudSelfShadow172(c,c,1,1),1,'uniform '+c);
 /* Tower beside thin deck at low sun: strong but bounded cut,
  * indirect skylight untouched so never black. */
 const tower=E.cloudSelfShadow172(1,0.2,0.17,1);
 assert.ok(tower>0.3&&tower<0.45,'tower/thin '+tower);
 assert.ok(Math.abs(E.cloudSelfShadow172(1,0,1,1)-0.2)<1e-12,
  'max excess leaves 20% direct beam (disclosed calibration)');
 assert.ok(E.cloudSelfShadow172(0.6,0.2,1,1)>
  E.cloudSelfShadow172(0.9,0.2,1,1),'monotonic in excess');
 assert.equal(E.cloudSelfShadow172(0.2,0.9,1,1),1,
  'thinner up-sun never brightens');
 assert.equal(E.cloudSelfShadow172(1,0,-0.2,1),1,
  'no direct beam below horizon');
 assert.ok(E.cloudSelfShadow172(1,0,0.025,1)>
  E.cloudSelfShadow172(1,0,0.5,1),'terminator gate ramps in');
 assert.equal(E.cloudSelfShadow172(1,0,1,0),1,'strength 0 = off');
 assert.equal(E.cloudSelfShadow172(NaN,0,1,1),1,'fail open');
 assert.equal(E.cloudSelfShadow172(1,NaN,1,1),1);
 assert.equal(E.cloudSelfShadow172(1,0,NaN,1),1);
 assert.equal(E.cloudSelfShadow172(5,-1,1,1),
  E.cloudSelfShadow172(1,0,1,1),'coverage clamped');
});

test('172 self-shadow geometry: low-sun offset, advection',()=>{
 /* Sun overhead: sample = own point (excess 0 by construction). */
 assert.deepEqual(E.cloudSelfShadowUv172([1,0,0],[1,0,0],0),
  [0.5,0.5]);
 const off=deg=>{const z=deg*Math.PI/180;
  const uv=E.cloudSelfShadowUv172([1,0,0],
   [Math.cos(z),Math.sin(z),0],0);
  return (uv[0]-0.5)*360*Math.PI/180*6371;}; /* km at equator */
 /* Offset = thickness*tan(zenith): negligible vs 19 km 2K texel
  * at noon/60 deg, texel-scale at 80-85 deg (low sun). */
 assert.ok(Math.abs(off(60)-4.33)<0.15,'60deg km '+off(60));
 assert.ok(Math.abs(off(80)-14.2)<0.4,'80deg km '+off(80));
 assert.ok(Math.abs(off(85)-28.6)<0.8,'85deg km '+off(85));
 assert.ok(off(60)<19/3,'noon self-shadow unresolved, by design');
 /* Grazing cap asin(sqrt(e)) = 1.60 deg, never far-side wrap. */
 const graze=E.cloudSelfShadowUv172([1,0,0],[0.001,0.9999995,0],0);
 assert.ok((graze[0]-0.5)*360<1.65&&(graze[0]-0.5)*360>1.4,
  'grazing offset capped by shell geometry');
 assert.equal(E.cloudSelfShadowUv172([1,0,0],[-1,0,0],0),null);
 assert.equal(E.cloudSelfShadowUv172(null,[1,0,0],0),null);
 assert.equal(E.cloudSelfShadowUv172([0,0,0],[1,0,0],0),null);
 /* Advection identity, same contract as 170. */
 const ang=0.7,d0=[Math.cos(0.4)*Math.cos(1.1),
  Math.cos(0.4)*Math.sin(1.1),Math.sin(0.4)];
 const n=[Math.cos(ang)*d0[0]-Math.sin(ang)*d0[1],
  Math.sin(ang)*d0[0]+Math.cos(ang)*d0[1],d0[2]];
 const suv=E.cloudSelfShadowUv172(n,n,ang),duv=E.geoUv168(d0);
 assert.ok(Math.abs(suv[0]-duv[0])<1e-12&&
  Math.abs(suv[1]-duv[1])<1e-12,'tracks advected deck');
 /* GLSL epsilon = ((R+9000)^2-(R+6500)^2)/(R+6500)^2. */
 const eps=((6371000+9000)**2-(6371000+6500)**2)/(6371000+6500)**2;
 assert.ok(Math.abs(eps-0.00078416)<1e-8,'eps '+eps);
 /* Distance LOD reuses 170 shadow strength (same deck). */
 assert.equal(E.photoState168(200000).shadowStrength,1);
 assert.equal(E.photoState168(384400000).shadowStrength,0.3);
});

test('172 shader: one family, shared sampler, direct beam only',()=>{
 const src=r('universe-continuous-earth.js');
 assert.match(src,/earth-photo-172/);
 assert.match(src,/sqrt\(gm172\*gm172\+\.00078416\)/,
  'cloud-top shell intersection epsilon');
 assert.match(src,/float ex172=clamp\(clamp\(up172,0\.,1\.\)-own172/,
  'excess coverage only');
 assert.match(src,/own172=clamp\(diffuseColor\.a\/max\(uCloudOp172/,
  'own coverage recovered from alphaMap x opacity');
 assert.match(src,/photoU\.uCloudOp172\.value=clouds\.material\.opacity/,
  'opacity uniform from the drawn material, not a literal');
 assert.match(src,/uCloudTex170,cuv172\)\.g/,
  'same shared cloud map sampler as deck + 170 shadows');
 assert.match(src,/reflectedLight\.directDiffuse\*=sh172/);
 assert.match(src,/reflectedLight\.directSpecular\*=sh172/);
 assert.ok(!/indirectDiffuse\*=sh172/.test(src),
  'skylight untouched');
 /* Self-shadow applies before the 168 silver lining is added,
  * and only inside the cloud kind branch. */
 const frag=src.slice(src.indexOf('const PHOTO_FRAG168'),
  src.indexOf('function patchEarthMaterial'));
 assert.ok(frag.indexOf('sh172')<frag.indexOf('hg168'),
  'shadow before silver lining');
 assert.ok(frag.indexOf('uKind168>.5')<frag.indexOf('sh172')&&
  frag.indexOf('sh172')<frag.indexOf('} else if'),
  'cloud branch only, surface path unchanged');
 const bal=t=>[...t].reduce((n,c)=>n+(c==='('?1:c===')'?-1:
  c==='{'?1:c==='}'?-1:0),0);
 assert.equal(bal(frag),0,'GLSL fragment braces/parens balanced');
 /* Cache key: surface + cloud share the one family key. */
 const T={DataTexture:class{constructor(d,w,h){this.image={width:w};}
   },Vector3:class{constructor(x=0,y=0,z=0){this.x=x;this.y=y;
   this.z=z;}normalize(){return this;}},
  Matrix3:class{set(){return this;}}};
 const u=E.makePhotoUniforms168(T);
 assert.equal(u.uCloudOp172.value,0.9);
 const surf=E.patchEarthMaterial({userData:{}},0,u);
 const cloud=E.patchEarthMaterial({userData:{}},1,u);
 assert.equal(surf.customProgramCacheKey(),'earth-photo-172');
 assert.equal(cloud.customProgramCacheKey(),'earth-photo-172',
  'one program family, pad-settle warmup unchanged');
 assert.match(src,/precompileObjects=\(\)=>\[state\.globeFar,state\.clouds,\s*state\.globe/,
  'clouds already in pad-settle warmup');
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31,'no new family');
 const fam=Spine.PROGRAM_FAMILIES.find(
  x=>x.id==='earth-tiles-globe-clouds');
 assert.equal(fam.route,'pad-settle');
 assert.match(fam.variants,/earth-photo-172/);
 assert.match(fam.variants,/self-shadowing/);
});

test('172 destination MS audit: 171 did not overbrighten thick worlds',()=>{
 /* JS replica of the 171 shell integral (overhead sun, view
  * from top): MS share for Venus/Titan/Mars stays <=1% because
  * re-scatter is br*den.x only. Guard would fix nothing; the
  * aerosol-MS gap is named for a device-calibrated batch. */
 const prof={venus:[15.9,18,[.018,.039,.075],[.16,.13,.09],
   [.21,.19,.16],.78],
  titan:[40,45,[.001,.002,.004],[.018,.010,.004],
   [.025,.018,.012],.7],
  mars:[10.8,11,[.00024,.00056,.0012],[.027,.017,.010],
   [.039,.032,.027],.64]};
 for(const [name,[hr,hm,br,bm,be,g]] of Object.entries(prof)){
  const top=600,N=2000,sR=[0,0,0],sM=[0,0,0],sMS=[0,0,0];
  for(let i=0;i<N;i++){const alt=top*(i+.5)/N,ds=top/N;
   const denR=Math.exp(-alt/hr),denM=Math.exp(-alt/hm);
   for(let c=0;c<3;c++){
    const view=br[c]*hr*(denR-Math.exp(-top/hr))+
     be[c]*hm*(denM-Math.exp(-top/hm));
    const sun=br[c]*hr*denR+be[c]*hm*denM;
    const alb=(br[c]+bm[c])/(br[c]+be[c]);
    const eS=Math.exp(-sun),tV=Math.exp(-view),tr=tV*eS;
    sR[c]+=tr*denR*ds;sM[c]+=tr*denM*ds;
    sMS[c]+=tV*alb*(1-eS)*Math.sqrt(eS)*denR*ds;}}
  const pr=3/(16*Math.PI)*2,
   pm=(1-g*g)/(4*Math.PI*Math.pow(1+g*g-2*g,1.5));
  for(let c=0;c<3;c++){
   const rad=8*(sR[c]*br[c]*pr+sM[c]*bm[c]*pm+
    sMS[c]*br[c]*0.0795775);
   const share=8*sMS[c]*br[c]*0.0795775/rad;
   assert.ok(share<0.01,name+' ch'+c+' MS share '+share);}}
});

test('172 separation, stamp, residency unchanged',async()=>{
 const sim=r('simulation.html'),obs=r('observation.html');
 assert.ok(sim.includes('universe-continuous-earth.js'));
 assert.ok(!obs.includes('universe-continuous-earth.js'),
  'earth-photo family Simulation-only');
 assert.ok(!r('observation-app.js').includes('sh172'));
 assert.ok(!r('observation-app.js').includes('earth-photo-172'));
 assert.match(sim,/var TOTAL=69,/);assert.match(obs,/var TOTAL=35,/);
 for(const f of ['universe-build.js','index.html','tools/shell.html',
  'simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-184'),f);
 const auditTool=await import('../tools/audit-residency.mjs');
 const A=auditTool.audit();
 assert.equal(A.stamp,'2026-12-22-deep-local-184');
 assert.equal(A.coldEntry.total,4776382);
 assert.ok(A.coldEntry.total<4.70*MiB-150000,
  `cold margin ${Math.floor(4.70*MiB)-A.coldEntry.total} B`);
 const byName=Object.fromEntries(A.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['orbit-mobile'].totalBytes,483439656,
  'no new texture: 167 budget byte-identical');
 assert.equal(byName['orbit-mobile'].withinTarget,true);
 assert.equal(byName['pad-mobile'].totalBytes,773098930);
});
