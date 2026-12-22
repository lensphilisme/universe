/* deep-local-175 Mars regolith/dust photometry (headless,
 * narrower than device; never fixed/live/fps). Audit: Mars
 * globe wore the shared planet material (roughness 0.85,
 * metalness 0.05 -- a metal sheen regolith does not have),
 * Lambert limb darkening, zero opposition surge, while its
 * data is real (MOLA global DEM, HiRISE Jezero site, CTX
 * albedo; globe map is the labelled representative CC BY
 * map, same source 2K->4K/8K). Fix reuses the 173
 * body-regolith family: estimated w=0.45 strength 0.55
 * (dust atmosphere dilutes limb flattening vs Moon),
 * opposition B0=0.35 (modest, atmosphere-diluted), and
 * roughness 0.95/metalness 0 for Mars+Mercury. No new
 * program/texture/script; uniforms + material scalars. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const E=require('../universe-env.js');
const MiB=1048576;

test('175 Mars photometry numbers: between Lambert and Moon',()=>{
 assert.deepEqual(E.REGOLITH173.mars,
  {w:0.45,strength:0.55,earthshine:0,opposition:0.35});
 /* Centre preserved. */
 assert.ok(Math.abs(E.hapkeFactor173(1,1,0.45,0.55)-1)<1e-12);
 /* Limb mu=0.1 brightness rel centre: Lambert 0.10,
  * Mars ~0.42, Moon ~0.84 -- dust atmosphere + brighter
  * regolith sits between, as labelled estimate. */
 const mars=0.1*E.hapkeFactor173(0.1,0.1,0.45,0.55);
 const moon=0.1*E.hapkeFactor173(0.1,0.1,0.30,1);
 assert.ok(mars>0.35&&mars<0.50,'Mars limb '+mars);
 assert.ok(mars<moon,'Mars less flat than Moon');
 /* Opposition surge at g=0: 1.35x, vs Moon 2.6x. */
 const surge=b0=>1+b0/(1+0/0.07);
 assert.ok(Math.abs(surge(0.35)-1.35)<1e-12);
 assert.ok(surge(0.35)<surge(1.6));
});

test('175 wiring, data honesty, one family',()=>{
 const app=r('app.js');
 assert.match(app,/el\.id==='mars'\)\{shadowUniforms\.uOpposition\.value=0\.35;shadowUniforms\.uRegolith173\.value\.set\(0\.45,0\.55\);mat\.roughness=0\.95;mat\.metalness=0;\}/);
 assert.match(app,/el\.id==='mercury'\)\{[^}]*mat\.roughness=0\.95;mat\.metalness=0;\}/,
  'Mercury regolith scalars too');
 /* Earth/giants keep shared planet scalars: only the two
  * regolith planets override. */
 assert.equal((app.match(/mat\.metalness=0;/g)||[]).length,2);
 const manifest=JSON.parse(r('assets/tex/hires/manifest.json'));
 assert.match(manifest.mars.source,/representative/);
 assert.deepEqual(manifest.mars.tiers.map(t=>t.width),[8192,4096]);
 const dem=JSON.parse(r('assets/terrain/mars-global.json'));
 assert.match(dem.source,/NASA MGS MOLA/);
 const site=JSON.parse(r('assets/terrain/mars-hirise-site.json'));
 assert.match(site.source,/HiRISE/);
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31,'no new family');
});

test('175 stamp, residency, cold entry, separation',async()=>{
 assert.match(r('simulation.html'),/var TOTAL=69,/);
 assert.match(r('observation.html'),/var TOTAL=35,/);
 for(const f of ['universe-build.js','index.html','tools/shell.html',
  'simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-22-deep-local-176'),f);
 const A=(await import('../tools/audit-residency.mjs')).audit();
 assert.equal(A.stamp,'2026-12-22-deep-local-176');
 assert.equal(A.coldEntry.total,4777260);
 assert.ok(A.coldEntry.total<4.70*MiB-150000,
  `cold margin ${Math.floor(4.70*MiB)-A.coldEntry.total} B`);
 const byName=Object.fromEntries(A.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['orbit-mobile'].totalBytes,483439656);
 assert.equal(byName['orbit-mobile'].withinTarget,true);
});
