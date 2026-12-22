/* deep-local-171 multiple scattering + ozone inside Simulation
 * (headless, narrower than device; never fixed/live/fps).
 * Audit: shell was single-scattering Rayleigh+Mie (Bruneton
 * clear-air br/bm/be), 168 terminator + 169 extinction used env
 * tauTotal with no ozone anywhere, so twilight zenith stayed
 * grey-green and the terminator limb had no second-order fill.
 * 171: ozone Chappuis (env OZONE171, one coefficient source)
 * in shell optical depth (table B channel), terminator tint
 * and sky extinction; labelled second-order isotropic MS term
 * in the same shell program family, pad-settle precompiled,
 * angular LOD by eye distance, uniforms only in flight. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const Env=require('../universe-env.js');
const A=require('../universe-physical-atmosphere.js');
const E=require('../universe-continuous-earth.js');
const MiB=1048576;

test('171 ozone coefficients: one env source, Chappuis shape',()=>{
 const oz=Env.OZONE171;
 assert.deepEqual(oz.absorptionPerKm,[0.00065,0.00188,0.000085],
  'Bruneton/Hillaire absorption at 680/550/440 nm');
 assert.equal(oz.peakKm,25);assert.equal(oz.widthKm,15);
 /* Tent integral = width, tau = absorption x width. */
 oz.tau.forEach((t,i)=>assert.ok(
  Math.abs(t-oz.absorptionPerKm[i]*oz.widthKm)<1e-12));
 assert.ok(oz.tau[1]>oz.tau[0]&&oz.tau[0]>oz.tau[2],
  'green absorbed most, blue least: deep-blue twilight');
 assert.equal(Env.ozoneDensity171(25),1,'peak density 25 km');
 assert.equal(Env.ozoneDensity171(10),0);
 assert.equal(Env.ozoneDensity171(40),0);
 assert.equal(Env.ozoneDensity171(0),0,'no ozone at surface');
 assert.equal(Env.ozoneDensity171(NaN),0,'fail closed');
 /* Shell profile reads the same env object values. */
 assert.deepEqual(A.profiles.earth.bo,oz.absorptionPerKm);
 assert.equal(A.profiles.earth.ozPeakKm,25);
 assert.equal(A.profiles.mars.bo,undefined,'no invented ozone');
 /* 168 terminator + 169 extinction = env tauTotal + ozone. */
 const tau=Env.scatteringCoefficients({}).tauTotal;
 const ext=tau.map((t,i)=>t+oz.tau[i]);
 E.TAU168.forEach((t,i)=>assert.ok(Math.abs(t-ext[i])<0.005,
  'terminator tau includes ozone ch'+i));
 Env.skyTau169('earth').forEach((t,i)=>assert.ok(
  Math.abs(t-ext[i])<1e-12,'extinction tau includes ozone'));
 assert.deepEqual(Env.skyTau169('mars'),[0.30,0.40,0.55],
  'Mars dust tau untouched');
});

test('171 ozone optical depth: shell column, terminator path',()=>{
 const p=A.profiles.earth;
 const zen=A.lightOpticalDepth171(6371,p,0,1);
 /* 12-sample quadrature: 14.30 of exact 15 km tent integral
  * (-4.7%, named); vertical ozone tau green ~0.027. */
 assert.ok(zen[2]>14&&zen[2]<15,'zenith ozone column '+zen[2]);
 const tauOz=p.bo.map(b=>b*zen[2]);
 assert.ok(tauOz[1]>0.025&&tauOz[1]<0.03,'green tau '+tauOz[1]);
 assert.ok(tauOz[1]>tauOz[0]&&tauOz[0]>tauOz[2]);
 /* Grazing sun: ozone path >> vertical (Chappuis terminator). */
 const graze=A.lightOpticalDepth171(6371,p,0,0);
 assert.ok(graze[2]>10*zen[2],'grazing column '+graze[2]);
 assert.deepEqual(A.lightOpticalDepth171(6371,p,0,-0.1),
  [1e6,1e6,1e6],'planet shadow, no twilight leak');
 /* Old 2-column contract preserved for existing callers. */
 assert.deepEqual(A.lightOpticalDepth(6371,p,0,1),
  [zen[0],zen[1]]);
 /* Table B channel carries ozone; sample agrees with direct. */
 const table=A.opticalDepthTable(6371,p);
 const got=A.sampleOpticalDepth171(table,6371,p,0,1);
 assert.ok(Math.abs(got[2]-zen[2])<0.01,'table ozone '+got[2]);
 assert.deepEqual(A.sampleOpticalDepth171(table,6371,p,1,-1),
  [1e6,1e6,1e6]);
 /* Above the layer the column thins: orbit eye, sun overhead. */
 const orb=A.lightOpticalDepth171(6371,p,200,1);
 assert.ok(orb[2]<0.01,'no ozone above 200 km: '+orb[2]);
});

test('171 multiple scattering: bounded second-order approx',()=>{
 const alb=[0.90,0.883,0.986];
 /* Clear sun path: nothing scattered, no MS glow. */
 assert.deepEqual(Env.multipleScattering171([0,0,0],alb),
  [0,0,0]);
 assert.deepEqual(Env.multipleScattering171([NaN,1,1],alb)[0],0);
 assert.deepEqual(Env.multipleScattering171(null,alb),[0,0,0]);
 /* Peak at tau=ln3: (2/3)(1/sqrt3)=0.385 x albedo, bounded. */
 const peak=Env.multipleScattering171(
  [Math.log(3),Math.log(3),Math.log(3)],[1,1,1]);
 peak.forEach(v=>assert.ok(Math.abs(v-0.3849)<0.001));
 for(const t of [0.01,0.3,1,3,10,50])
  Env.multipleScattering171([t,t,t],alb).forEach(
   (v,i)=>assert.ok(v>=0&&v<=0.385*alb[i]+1e-9));
 /* Decays slower than direct beam: at tau 3 direct is 0.05,
  * diffuse factor still 0.21 x albedo (terminator fill). */
 const d3=Env.multipleScattering171([3,3,3],[1,1,1])[0];
 assert.ok(d3>4*Math.exp(-3),'MS outlives direct at terminator');
 /* Angular LOD: full near, 0.35 at lunar distance, monotonic. */
 assert.equal(Env.msStrength171(1),1);
 assert.equal(Env.msStrength171(3),1);
 assert.ok(Math.abs(Env.msStrength171(60)-0.35)<1e-9);
 assert.ok(Env.msStrength171(10)>Env.msStrength171(30));
 assert.equal(Env.msStrength171(NaN),1,'fail to full, not off');
});

test('171 terminator/extinction colour: ozone deepens blue',()=>{
 /* Sunset direct beam (168): green now dies faster than the
  * 170 tint, blue still first, noon unchanged. */
 assert.deepEqual(E.terminatorTint168(1),[1,1,1]);
 const sunset=E.terminatorTint168(0.02);
 assert.ok(sunset[2]<sunset[1]&&sunset[1]<sunset[0],
  'blue dies first, then green, red last');
 /* Ratio green/red at sunset lower than pre-ozone tau gave. */
 const old=[0.067,0.133,0.292].map(t=>Math.exp(-t*24));
 assert.ok(sunset[1]/sunset[0]<old[1]/old[0],
  'ozone removes green from terminator beam');
 /* Star extinction horizon: green dimmer than 169, zenith
  * nearly unchanged (tau small), orbit column 0 = clear. */
 const hor=Env.skyExtinction169(0.02,1,'earth');
 const horOld=[0.067,0.133,0.292].map(t=>Math.exp(-t*25));
 assert.ok(hor[1]<horOld[1]*0.6,'horizon green ozone cut');
 const zen=Env.skyExtinction169(1,1,'earth');
 assert.ok(zen[1]>0.83&&zen[1]<0.87,'zenith green '+zen[1]);
 assert.deepEqual(Env.skyExtinction169(0.02,0,'earth'),[1,1,1]);
});

test('171 shader: one family, ozone+MS in shell, pad-settle',()=>{
 const flight=r('universe-physical-atmosphere-flight.js');
 assert.match(flight,/bo171:\{value:new T\.Vector3/);
 assert.match(flight,/albedo171:\{value:new T\.Vector3/);
 assert.match(flight,/sumMS171\+=tView171\*albedo171\*\(1\.-eSun171\)\*sqrt\(eSun171\)\*\(br\*den\.x\+bm\*den\.y\)\*ds/, /*174 aerosol*/
  'second-order term mirrors env multipleScattering171');
 assert.match(flight,/ms171\*sumMS171\*0\.0795775/, /*174 coefficient in sum*/
  'isotropic 1/4pi re-scatter, angular LOD uniform');
 assert.match(flight,/bo171\*light\.z/,'ozone in sun path');
 assert.match(flight,/bo171\*mid\.z/,'ozone in view path');
 assert.match(flight,/\.rgb,b=texture2D\(opticalDepth/,
  'lookup table B channel sampled as ozone');
 assert.match(flight,/msStrength171\(uniforms\.eyeKm\.value\.length\(\)\/uniforms\.radius\.value\)/,
  'LOD by eye distance only');
 assert.match(flight,/sideFlip=true/,'both sides precompiled');
 const bal=t=>[...t].reduce((n,c)=>n+(c==='('?1:c===')'?-1:
  c==='{'?1:c==='}'?-1:0),0);
 const frag=flight.slice(flight.indexOf('const fragment='),
  flight.indexOf('const mat=new T.ShaderMaterial'));
 assert.equal(bal(frag),0,'GLSL parens/braces balanced');
 /* Pad-settle: atmosphere mesh joins continuous warmup set. */
 const cont=r('universe-continuous-earth.js');
 assert.match(cont,
  /precompileObjects=\(\)=>\[state\.globeFar,state\.clouds,\s*state\.globe,state\.atmosphere\?\.mesh\]/);
 assert.match(cont,/earth-photo-172/);
 globalThis.UniverseComponents=require('../universe-components.js');
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31,'no new family');
 const fam=Spine.PROGRAM_FAMILIES.find(
  x=>x.id==='physical-atmosphere');
 assert.equal(fam.route,'pad-settle');
 assert.match(fam.variants,/ozone Chappuis/);
 assert.match(fam.variants,/multiple scattering/);
});

test('171 separation, stamp, residency unchanged',async()=>{
 const sim=r('simulation.html'),obs=r('observation.html');
 assert.ok(sim.includes('universe-physical-atmosphere-flight.js'));
 assert.ok(!obs.includes('universe-physical-atmosphere-flight.js'),
  'shell shader Simulation-only');
 assert.ok(!r('observation-app.js').includes('sumMS171'));
 assert.ok(!r('observation-app.js').includes('earth-photo-172'));
 assert.match(sim,/var TOTAL=69,/);assert.match(obs,/var TOTAL=35,/);
 for(const f of ['universe-build.js','index.html','tools/shell.html',
  'simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-179'),f);
 const auditTool=await import('../tools/audit-residency.mjs');
 const A2=auditTool.audit();
 assert.equal(A2.stamp,'2026-12-22-deep-local-179');
 assert.equal(A2.coldEntry.total,4776382);
 assert.ok(A2.coldEntry.total<4.70*MiB-150000,
  `cold margin ${Math.floor(4.70*MiB)-A2.coldEntry.total} B`);
 const byName=Object.fromEntries(A2.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['orbit-mobile'].totalBytes,483439656,
  'no new texture: 167 budget byte-identical');
 assert.equal(byName['orbit-mobile'].withinTarget,true);
 assert.equal(byName['pad-mobile'].totalBytes,773098930);
});
