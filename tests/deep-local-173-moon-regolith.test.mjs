/* deep-local-173 Moon surface photorealism (headless, narrower
 * than device; never fixed/live/fps). Audit first: LRO data was
 * already in tree (LROC globe same source 2K->4K/8K hires,
 * LOLA global DEM, Apollo 11 NAC DTM 2 m + orthophoto 50 cm);
 * the flaw was lighting -- Lambert limb darkening, opposition
 * only, no earthshine -- plus the destination hires clone
 * dropping onBeforeCompile/cache key (three clone does not
 * copy them), so the close-up Moon lost disc/opposition/shadow
 * exactly where detail lands. Hapke-style LS+H correction +
 * phase earthshine inside the one body-material family
 * (cache key body-regolith-173), uniforms only, no new
 * texture/program/script. w/strength/earthshine peak are
 * labelled estimates, not fitted Hapke parameters. */
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const r=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const E=require('../universe-env.js');
const MiB=1048576;

test('173 Hapke factor: flat full disc, terminator, clamp, fail-closed',()=>{
 assert.deepEqual(E.REGOLITH173.moon,{w:0.30,strength:1,earthshine:0.008});
 /* Disc centre preserved: exposure calibration unchanged. */
 assert.ok(Math.abs(E.hapkeFactor173(1,1,0.30,1)-1)<1e-12);
 /* Full Moon limb: Lambert brightness rel centre = mu (0.1);
  * Hapke-style = mu*factor ~0.84 -- the flat disc real full
  * Moon shows, not a dark-rimmed ball. */
 const limb=0.1*E.hapkeFactor173(0.1,0.1,0.30,1);
 assert.ok(limb>0.78&&limb<0.90,'full limb rel centre '+limb);
 assert.ok(0.5*E.hapkeFactor173(0.5,0.5,0.30,1)>0.90);
 /* Extreme limb rolls off via clamp 12 (roughness proxy),
  * never diverges. */
 assert.equal(E.hapkeFactor173(0.001,0.02,0.30,1),12);
 /* Quarter terminator brighter than Lambert, still ->0 at
  * the terminator itself (mu0 factor outside). */
 assert.ok(E.hapkeFactor173(0.1,0.995,0.30,1)>1.5);
 assert.ok(E.hapkeFactor173(0,1,0.30,1)>1.4&&
  E.hapkeFactor173(0,1,0.30,1)<1.9);
 /* Strength blends to Lambert; 0 = exactly old behaviour. */
 assert.equal(E.hapkeFactor173(0.1,0.1,0.30,0),1);
 assert.ok(E.hapkeFactor173(0.1,0.1,0.35,0.7)<
  E.hapkeFactor173(0.1,0.1,0.35,1));
 /* Darker regolith (low w) flatter than bright (high w). */
 assert.ok(E.hapkeFactor173(0.1,0.1,0.2,1)>
  E.hapkeFactor173(0.1,0.1,0.4,1));
 assert.equal(E.hapkeFactor173(NaN,1,0.3,1),1,'fail closed');
 assert.equal(E.hapkeFactor173(1,NaN,0.3,1),1);
 assert.equal(E.hapkeFactor173(1,1,NaN,1),1);
 assert.equal(E.hapkeFactor173(1,1,0.3,NaN),1);
});

test('173 earthshine: phase, night gate, fail-closed',()=>{
 /* New Moon (cosG=-1): Earth full, peak on Earth-facing
  * night side. Full Moon (cosG=1): Earth new, zero. */
 assert.equal(E.earthshine173(-1,1,-1,0.008),0.008);
 assert.equal(E.earthshine173(-1,1,1,0.008),0);
 /* Quarter: ((1-0)/2)^1.5 = 0.354 of peak. */
 assert.ok(Math.abs(E.earthshine173(-1,1,0,0.008)-
  0.008*Math.pow(0.5,1.5))<1e-15);
 /* Day side gated off; terminator partial. */
 assert.equal(E.earthshine173(1,1,-1,0.008),0);
 const term=E.earthshine173(0,1,-1,0.008);
 assert.ok(term>0&&term<0.008,'terminator earthshine '+term);
 /* Facing away from Earth proxy: none. */
 assert.equal(E.earthshine173(-1,0,-1,0.008),0);
 assert.equal(E.earthshine173(-1,-0.5,-1,0.008),0);
 assert.equal(E.earthshine173(NaN,1,-1,0.008),0,'fail closed');
 assert.equal(E.earthshine173(-1,1,NaN,0.008),0);
 assert.equal(E.earthshine173(-1,1,-1,0),0,'off by default');
 /* Monotonic toward new Moon. */
 assert.ok(E.earthshine173(-1,1,-0.8,0.008)>
  E.earthshine173(-1,1,0,0.008));
});

test('173 shader: one family, wiring, clone preserves patch',()=>{
 const env=r('universe-env.js'),app=r('app.js');
 assert.match(env,/body-regolith-173/);
 assert.ok(!env.includes('polish28-sky-v1'),'old key gone');
 assert.match(env,/uniform vec2 uRegolith173;/);
 assert.match(env,/uniform float uEarthshine173;/);
 assert.match(env,/uRegolith173: \{ value: new THREE\.Vector2\(0, 0\) \}/,
  'off by default: atmosphere bodies unchanged');
 assert.match(env,/uEarthshine173: \{ value: 0 \}/);
 /* Earthshine before the night-side early return, Hapke
  * after RE_Direct_Physical, opposition still separate. */
 const wrap=env.slice(env.indexOf('SHADOW_GLSL_DISC_WRAPPER'),
  env.indexOf('function makeShadowUniforms'));
 assert.ok(wrap.indexOf('uEarthshine173')<
  wrap.indexOf('if(mu <= -s) return;'),'earthshine on night side');
 assert.ok(wrap.indexOf('RE_Direct_Physical')<
  wrap.indexOf('f173'),'Hapke on direct diffuse');
 assert.ok(wrap.indexOf('f173')<wrap.indexOf('uOpposition > 0.0'),
  'opposition surge separate, not double-counted in H');
 assert.ok(!/directSpecular \*= 1\.0 \+ clamp\(uRegolith173/.test(wrap),
  'diffuse only');
 const bal=t=>[...t].reduce((n,c)=>n+(c==='('?1:c===')'?-1:
  c==='{'?1:c==='}'?-1:0),0);
 assert.equal(bal(wrap),0,'GLSL wrapper balanced');
 /* Wiring: Moon full, Mercury, regolith moons, Titan none. */
 assert.match(app,/uRegolith173\.value\.set\(0\.30,1\);moonShadowUniforms\.uEarthshine173\.value=0\.008/);
 assert.match(app,/uRegolith173\.value\.set\(0\.25,0\.85\)/);
 assert.match(app,/uRegolith173\.value\.set\(0\.35,0\.7\)/);
 assert.match(app,/else if\(mn\.n!=='Titan'\)\{moonShadowUniforms\.uOpposition\.value=0\.6;/,
  'Titan haze excluded from regolith branch');
 /* Destination hires clone keeps the patch (the audit flaw). */
 assert.match(app,/d\.material\.onBeforeCompile=_srcMat173\.onBeforeCompile/);
 assert.match(app,/d\.material\.customProgramCacheKey=_srcMat173\.customProgramCacheKey/);
 /* Real three: patch applies, clone-with-copy keeps family. */
 globalThis.self=globalThis;
 eval(r('lib/three.min.js'));
 const THREE=globalThis.THREE;
 const mat=new THREE.MeshStandardMaterial({roughness:0.95});
 const u=E.patchBodyMaterial(mat,{THREE});
 assert.equal(mat.customProgramCacheKey(),'body-regolith-173');
 u.uRegolith173.value.set(0.30,1);u.uEarthshine173.value=0.008;
 const shader={uniforms:{},
  vertexShader:THREE.ShaderLib.standard.vertexShader,
  fragmentShader:THREE.ShaderLib.standard.fragmentShader};
 mat.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uRegolith173,u.uRegolith173,
  'shared uniform object');
 assert.ok(shader.fragmentShader.includes('f173'));
 assert.ok(shader.fragmentShader.includes('ph173'));
 const clone=mat.clone();
 assert.notEqual(clone.onBeforeCompile,mat.onBeforeCompile,
  'three clone really drops it (audit flaw reproduced)');
 clone.onBeforeCompile=mat.onBeforeCompile;
 clone.customProgramCacheKey=mat.customProgramCacheKey;
 assert.equal(clone.customProgramCacheKey(),'body-regolith-173');
 const Spine=require('../universe-spine.js');
 assert.equal(Spine.PROGRAM_FAMILIES.length,31,'no new family');
 const fam=Spine.PROGRAM_FAMILIES.find(
  x=>x.id==='destination-body-atmosphere-stars');
 assert.match(fam.variants,/body-regolith-173/);
});

test('173 same Moon texture globe=surface, real LRO data in tree',()=>{
 const app=r('app.js');
 assert.match(app,/moon:BASE\+'moon_lroc_2k\.jpg'/,
  'globe LROC 2K');
 const manifest=JSON.parse(r('assets/tex/hires/manifest.json'));
 assert.equal(manifest.moon.source,
  'NASA LRO LROC CGI Moon Kit, SVS 4720');
 assert.deepEqual(manifest.moon.tiers.map(t=>t.width),[8192,4096],
  'same source hires tiers, distance LOD only');
 const globalDem=JSON.parse(r('assets/terrain/moon-global.json'));
 assert.match(globalDem.source,/NASA LRO LOLA GDR/);
 assert.equal(globalDem.width,1440);
 const site=JSON.parse(r('assets/terrain/moon-site-hd.json'));
 assert.match(site.source,/NASA LRO LROC NAC_DTM_APOLLO11/);
 assert.equal(site.nativeSpacingM,2);
 assert.equal(site.albedo,'moon-apollo11-orthophoto-50cm.jpg');
 assert.ok(fs.existsSync(new URL(
  '../assets/terrain/moon-apollo11-orthophoto-50cm.jpg',
  import.meta.url)));
 /* Destination adopts the catalogue Moon mesh/material
  * (same texture), detail only swaps in the same-source
  * hires map. */
 assert.match(app,/destination adopts that exact catalogue mesh/);
});

test('173 separation, stamp, residency unchanged',async()=>{
 const sim=r('simulation.html'),obs=r('observation.html');
 assert.match(sim,/var TOTAL=69,/);assert.match(obs,/var TOTAL=35,/);
 for(const f of ['universe-build.js','index.html','tools/shell.html',
  'simulation.html','observation.html'])
  assert.ok(r(f).includes('2026-12-23-deep-local-187'),f);
 /* Body-material family is shared core (both worlds draw the
  * Moon); no Observation chrome/physics leak either way --
  * builder assertions already ran on regen. */
 assert.ok(sim.includes('universe-env.js'));
 assert.ok(obs.includes('universe-env.js'));
 const auditTool=await import('../tools/audit-residency.mjs');
 const A=auditTool.audit();
 assert.equal(A.stamp,'2026-12-23-deep-local-187');
 assert.equal(A.coldEntry.total,4776382);
 assert.ok(A.coldEntry.total<4.70*MiB-150000,
  `cold margin ${Math.floor(4.70*MiB)-A.coldEntry.total} B`);
 const byName=Object.fromEntries(A.scenarios.map(s=>[s.name,s]));
 assert.equal(byName['orbit-mobile'].totalBytes,483439656,
  'no new texture: 167 budget byte-identical');
 assert.equal(byName['orbit-mobile'].withinTarget,true);
 assert.equal(byName['pad-mobile'].totalBytes,773098930);
});
