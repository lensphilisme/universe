import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// root266 black horizon segments: atmosphere discarded every
// analytic-sphere ground ray (batch123) while the faceted tile
// mesh sags below the datum sphere between vertices, leaving
// limb pixels with neither surface nor atmosphere fragment.
const atmo=fs.readFileSync(new URL('../universe-physical-atmosphere-flight.js',import.meta.url),'utf8');
test('discard radius offset exceeds worst tile chord sag',()=>{
 const sagKm=6371*(1-Math.cos((90/32/2)*Math.PI/180));
 assert.ok(sagKm>1.9&&sagKm<1.95,sagKm); // z2 root, N=32 grid
 const m=atmo.match(/hit\(eyeKm,d,radius-([\d.]+)\)/);
 assert.ok(m,'sag-shrunk discard sphere present');
 // offset covers chord sag + 0.1 km vertex depression
 assert.ok(parseFloat(m[1])>sagKm+0.1,m[1]);
});
test('gap rays integrate to true ground hit, covered rays discard',()=>{
 // integration endpoint stays the true datum-sphere hit
 assert.match(atmo,/vec2 ground=hit\(eyeKm,d,radius\);bool groundRay=ground\.x>a&&ground\.x<b;float shellEnd=b;if\(groundRay\)b=ground\.x;/);
 // discard only when the shrunk sphere is also hit
 assert.match(atmo,/if\(groundOccluded>\.5&&groundRay\)\{vec2 mesh=hit\(eyeKm,d,radius-2\.5\);if\(mesh\.x>a&&mesh\.x<shellEnd\)discard;\}/);
 // old unconditional analytic discard gone
 assert.doesNotMatch(atmo,/groundOccluded>\.5&&groundRay\)discard/);
});
// root266 pad impingement: volume-path jets clip at the deck
// (uGroundDistM=altitude+1.7) and spread/sheet were never built
// in that path, so liftoff showed no flame at the mount.
const flame=fs.readFileSync(new URL('../universe-flame.js',import.meta.url),'utf8');
test('volume plume impingement reconciled with other-AI 266 no-sprite design',()=>{
 // deep-local-266 (other AI, main 097797f) explicitly retired the
 // billboard/ground-disc carrier and pins it in live-effects.test;
 // root266 sprite carrier removed in 275 reconcile, no overwrite.
 assert.doesNotMatch(flame,/spread266/);
 assert.match(flame,/No billboard, ring of sprites or luminous ground disc/);
 // jets still clip at deck (real impingement, not through-ground flame)
 assert.match(flame,/uGroundDistM:Math\.min\(length\+10,\(profile\.altitudeM\|\|0\)\+1\.7\)/);
});
test('base spread profile is thrust/deck driven and fades with altitude',()=>{
 const F=(()=>{const m={exports:{}};const fn=new Function('module','exports','globalThis',flame);fn(m,m.exports,globalThis);return m.exports;})();
 const pad=F.flameProfile({throttle:1,engines:9,altitudeM:0});
 const high=F.flameProfile({throttle:1,engines:9,altitudeM:500});
 assert.ok(pad.baseSpreadM>15&&pad.baseSpreadOpacity>0.5,JSON.stringify(pad.baseSpreadM));
 assert.ok(high.baseSpreadOpacity<pad.baseSpreadOpacity*0.2);
 const off=F.flameProfile({throttle:0,engines:9,altitudeM:0});
 assert.equal(off.visible,false);
});
test('smoke/deluge fed mission-clock delta, not recomputed clock step',()=>{
 const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.match(app,/root266 smoke starvation/);
 assert.match(app,/var simStep=L\._smokeT266==null\|\|ft<L\._smokeT266\?0:Math\.min\(30,ft-L\._smokeT266\);/);
 assert.doesNotMatch(app,/var simStep=window\.UniverseSpeed\?launchClockStep\(dt\):dt;/);
});

test('root266 smoke billboards survive until fluid density is visible', () => {
  const lunx = fs.readFileSync(new URL('../lunx-launch.js', import.meta.url), 'utf8');
  assert.match(lunx, /densitySupport\?\.peak\|\|0\)>48/);
});

test('root267 auto-launch deferred until warmup gate ready', () => {
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /root267 deferred auto-launch/);
  assert.match(app, /lcAutoLaunch&&qaMode/);
  assert.match(app, /!L\.firstFramePending\)\{lcAutoLaunch=false; startLaunch\(\)\}/);
});

test('root267 gate pumps 24 and yield-block is not stall', () => {
  const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /_gp228<24/);
  assert.match(app, /yield blocked by a long render frame is not a compile stall/);
});

test('root268 dragon window is glass, not hatch-black or cabin-skipped', () => {
  const vd = fs.readFileSync(new URL('../universe-vehicle-detail.js', import.meta.url), 'utf8');
  assert.match(vd, /window is glass above, never hatch-black/);
  assert.match(vd, /cabin-owned window pane still gets exterior glass finish/);
  assert.doesNotMatch(vd, /multiplyScalar\(\.45\); \/\*226\*\//);
});

test('root269 window assembly resident exterior, pane dielectric restored', () => {
  const lod = fs.readFileSync(new URL('../universe-scene-lod.js', import.meta.url), 'utf8');
  const hero = fs.readFileSync(new URL('../universe-cabin-hero.js', import.meta.url), 'utf8');
  assert.match(lod, /V34_Window_/);
  assert.match(hero, /opacity:.86/);
  assert.match(hero, /specularIntensity:1\.0/);
});

test('root271 window assembly geometry CPU-resident, never released', () => {
  const assets = fs.readFileSync(new URL('../lunx-assets.js', import.meta.url), 'utf8');
  assert.match(assets, /resident-window-assembly271/);
  assert.match(assets, /spacecraftGlazing/);
});

test('root272 shell hatch window assembly aligned to shell cutout side', () => {
  const vd = fs.readFileSync(new URL('../universe-vehicle-detail.js', import.meta.url), 'utf8');
  assert.match(vd, /alignShellHatchWindow272/);
  assert.match(vd, /shellHatchWindowAligned272/);
  assert.match(vd, /V34_\(\?:Window_\|window_\|hatch_\)/);
});

test('root273 closed side-hatch panel fill + quad discard in hatch rect', () => {
  const vd = fs.readFileSync(new URL('../universe-vehicle-detail.js', import.meta.url), 'utf8');
  assert.match(vd, /hatchPanel273/);
  assert.match(vd, /hp\.x>15\.02&&hp\.x<15\.78&&hp\.y>66\.22&&hp\.y<67\.88/);
  assert.match(vd, /hatchQuadDiscard273/);
  assert.match(vd, /oldKey\+'-hatch-panel273'/);
});
