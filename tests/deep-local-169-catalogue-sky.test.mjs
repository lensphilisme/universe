/* deep-local-169 real catalogue sky inside Simulation (headless,
 * narrower than device; never fixed/live/fps). HYG stars +
 * OpenNGC nebulae/galaxies + NASA SVS 4851 Milky Way in one
 * 'catalogue-sky-169' program family: true J2000 positions,
 * B-V colour, true angular diameter + surface-brightness alpha
 * for extended objects, per-star limiting-magnitude reveal,
 * per-direction atmospheric extinction thinning with altitude.
 * No constellation lines/labels/panels in Simulation; the
 * log-distance deep chart stays Observation-only. Terrain tile
 * streaming already existed (quadtree SSE + budgets), so the
 * sky was the honest gap. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const Env=require('../universe-env.js');
const MiB=1048576;

test('169 catalogue data real, counted, skipped honestly',()=>{
 const stars=JSON.parse(r('assets/data/stars.json'));
 assert.match(stars.license,/HYG Database v4\.1/);
 assert.equal(stars.count,8920);assert.equal(stars.stars.length,8920);
 assert.equal(stars.mag_limit,6.5);
 const sirius=stars.stars[0];
 assert.deepEqual(sirius.slice(0,3),[101.28722,-16.71612,-1.44]);
 const deep=JSON.parse(r('assets/data/deepsky.json'));
 assert.match(deep.license,/OpenNGC/);
 assert.equal(deep.objects.length,496);
 const valid=deep.objects.filter(o=>Number.isFinite(o.mag)
  &&o.size_arcmin>0&&Number.isFinite(o.ra_deg)
  &&Number.isFinite(o.dec_deg));
 assert.equal(valid.length,487,'9 rows lack mag/size: skipped');
 const andromeda=deep.objects.find(o=>o.name==='Andromeda Galaxy');
 assert.equal(andromeda.mag,3.44);
 assert.equal(andromeda.size_arcmin,177.83);
 const mw=JSON.parse(r('assets/tex/sky/nasa-milkyway-2020.json'));
 assert.match(mw.source,/NASA Scientific Visualization Studio/);
 assert.equal(mw.frame,'ICRF J2000');
 assert.equal(mw.brightForegroundExcluded,true,
  'MW map excludes bright stars: no HYG double-count');
});

test('169 surface brightness: extended glow, not point mag',()=>{
 const mu=Env.deepSkySurfaceBrightness169(3.44,177.83);
 assert.ok(Math.abs(mu-14.4277)<0.001,'Andromeda mu mag/arcmin2');
 const a=Env.deepSkyDisplay169(3.44,177.83,1000);
 assert.ok(Math.abs(a.diameterPx-51.73)<0.05,
  'true angular diameter at 1000px focal');
 assert.ok(a.alpha>0.04&&a.alpha<0.06,'faint glow, not a blob');
 assert.ok(a.visMag>6.3,'needs astronomical darkness');
 const orion=Env.deepSkyDisplay169(4.0,90,1000);
 assert.ok(orion.alpha>a.alpha,'higher surface brightness');
 assert.ok(orion.diameterPx<a.diameterPx);
 /* Zoom: diameter grows, alpha (surface brightness) invariant */
 const zoom=Env.deepSkyDisplay169(3.44,177.83,3000);
 assert.ok(Math.abs(zoom.diameterPx-3*a.diameterPx)<0.1);
 assert.equal(zoom.alpha,a.alpha);
 /* Point-size hardware cap disclosed */
 assert.equal(Env.deepSkyDisplay169(2.3,299.92,100000).pointPx,512);
 /* Missing data never fabricated */
 assert.equal(Env.deepSkyDisplay169(null,90,1000),null);
 assert.equal(Env.deepSkyDisplay169(4,0,1000),null);
 assert.equal(Env.deepSkySurfaceBrightness169(NaN,90),null);
});

test('169 star PSF + extinction physics',()=>{
 assert.equal(Env.starPsfPx169(-1.44),5.2,'Sirius PSF');
 assert.equal(Env.starPsfPx169(6.5),1.6,'faint floor');
 assert.ok(Env.starPsfPx169(0)>Env.starPsfPx169(3));
 assert.ok(Env.starPsfPx169(3)>Env.starPsfPx169(5));
 const zen=Env.skyExtinction169(1,1,'earth');
 assert.ok(zen[0]>zen[1]&&zen[1]>zen[2],
  'blue extinguished most even at zenith');
 assert.ok(zen[2]>0.7&&zen[2]<0.8);
 const hor=Env.skyExtinction169(0.02,1,'earth');
 assert.ok(hor[0]>hor[1]&&hor[1]>hor[2],'horizon stars redden');
 assert.ok(hor[2]<0.01,'blue gone at horizon');
 assert.deepEqual(Env.skyExtinction169(0,0,'earth'),[1,1,1],
  'orbit/airless: no extinction, same sky');
 assert.deepEqual(Env.skyTau169('airless'),[0,0,0]);
 /* tau = env scattering + ozone (171), same as 168 terminator */
 const tau=Env.scatteringCoefficients({}).tauTotal
  .map((t,i)=>t+Env.OZONE171.tau[i]);
 Env.skyTau169('earth').forEach((t,i)=>
  assert.ok(Math.abs(t-tau[i])<1e-12));
 assert.equal(Env.skyAirColumn169(0,'earth'),1);
 assert.ok(Env.skyAirColumn169(8500,'earth')>0.36
  &&Env.skyAirColumn169(8500,'earth')<0.38,'one scale height');
 assert.ok(Env.skyAirColumn169(200000,'earth')<1e-9,
  'air column gone in orbit');
 assert.equal(Env.skyAirColumn169(0,'airless'),0);
});

test('169 one shader family, uniforms only, GLSL balanced',()=>{
 const app=r('app.js');
 assert.match(app,/catalogue-sky-169/);
 assert.match(app,/catalogue-sky-169-mw/);
 assert.ok(!app.includes('HYG magnitude bin'),
  'five PointsMaterial bins deleted');
 assert.ok(!app.includes('makeCatalogueBins'));
 assert.match(app,/attribute vec3 aSky/);
 assert.match(app,/smoothstep\(-0\.75,0\.75,uLimitMag169-aSky\.x\)/,
  'per-star limiting magnitude in shader');
 assert.match(app,/exp\(-uTau169\*\(am\*uColumn169\)\)/,
  'per-direction extinction in shader');
 assert.match(app,/aSky\.y\/60\.0\*0\.0174532925\*uFocalPx169/,
  'true angular diameter from arcmin + focal');
 assert.match(app,/skyInstances\)walk98\(_skyRoot/,
  'sky family joins pad-settle warmup');
 const bal=t=>[...t].reduce((n,c)=>n+(c==='('?1:c===')'?-1:
  c==='{'?1:c==='}'?-1:0),0);
 for(const name of ['SKY_VERT169','SKY_FRAG169']){
  const seg=app.slice(app.indexOf('var '+name),
   app.indexOf('].join',app.indexOf('var '+name)));
  assert.equal(bal(seg),0,name+' balanced');}
 globalThis.UniversePlumes=require('../universe-plumes.js');
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31,'no new family');
 const fam=Spine.PROGRAM_FAMILIES.find(f=>f.id==='sky-stars-sun');
 assert.equal(fam.route,'pad-settle');
 assert.match(fam.variants,/catalogue-sky-169/);
});

test('169 wiring: both catalogues, extinction callers, one MW',()=>{
 const app=r('app.js');
 assert.match(app,/bootLoad\(function\(\)\{return fetchBounded89\('assets\/data\/stars\.json'\)/);
 assert.match(app,/bootLoad\(function\(\)\{return fetchBounded89\('assets\/data\/deepsky\.json'\)/,
  'OpenNGC now flies in Simulation sky too');
 assert.match(app,/skyDeepGeometry=makeDeepSkyGeometry169\(objs\)/);
 assert.match(app,/if\(isSimulationEntry\(\)\)return;/,
  'log-distance chart shell stays Observation-only');
 assert.match(app,/airColumn:kind==='airless'\?0:1,zenithWorld:\[0,1,0\]/,
  'surface extinction');
 assert.match(app,/skyAirColumn169\(h,'earth'\)/,
  'launch extinction thins with true altitude');
 assert.match(app,/_destSkyOpts\.zenithWorld=view\.offset/,
  'destination extinction from observer zenith');
 assert.ok(!app.includes('p.material.opacity=0.06'),
  'destination MW override deleted: one opacity owner');
 assert.match(app,/catalogue169:\{\.\.\.skyCounts169/,
  'recorder census carries catalogue counts');
 assert.ok(!/constellation/i.test(r('simulation-app.js')),
  'no constellation lines/labels in Simulation');
});

test('169 separation, stamp, residency budget respected',async()=>{
 const sim=r('simulation.html'),obs=r('observation.html');
 assert.match(sim,/var TOTAL=69,/);assert.match(obs,/var TOTAL=35,/);
 for(const f of ['universe-build.js','index.html','tools/shell.html',
  'simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-23-deep-local-186'),f);
 assert.ok(r('simulation-app.js').includes('catalogue-sky-169'));
 assert.ok(r('observation-app.js').includes('catalogue-sky-169'),
  'same real sky both worlds, no leak either way');
 const auditTool=await import('../tools/audit-residency.mjs');
 const A=auditTool.audit();
 assert.equal(A.stamp,'2026-12-23-deep-local-186');
 assert.equal(A.coldEntry.total,4776382);
 assert.ok(A.coldEntry.total<4.70*MiB-150000,
  `cold margin ${Math.floor(4.70*MiB)-A.coldEntry.total} B`);
 assert.deepEqual(A.skyCatalogue169,{stars:8920,deepSky:487,
  geometryBytes:338652,skyDesktopGpuBytes:44739244,
  skyMobileGpuBytes:11184812});
 const byName=Object.fromEntries(A.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['orbit-mobile'].totalBytes,483439656);
 assert.equal(byName['orbit-mobile'].withinTarget,true,
  'orbit-mobile still inside 500MiB with sky counted');
 assert.equal(byName['pad-desktop'].totalBytes,2135548666,
  'desktop 4096 sky honestly counted (was 2048 for all)');
 globalThis.UniverseComponents=require('../universe-components.js');
 const AC=require('../universe-asset-conditioning.js');
 for(const name of Object.keys(byName))
  assert.equal(AC.residencyBudget(name).totalBytes,
   byName[name].totalBytes,name+' runtime budget = audit');
});
