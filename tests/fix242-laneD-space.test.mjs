// fix242 lane D: space/Moon/plumes/lighting + whole shell post-separation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js'), vd = read('universe-vehicle-detail.js'),
  draco = read('universe-draco.js'), env = read('universe-env.js');

test('MVac TLI plume: flown stage2 object, actual burn only', () => {
  assert.match(app, /_mvacPlume242/);
  assert.match(app, /p\._tliBurning&&p\.upperStage\.fuelKg>0\.5/);
  assert.match(app, /throttle:_burn\?1:0/);
  assert.match(app, /thrust2=1; \/\*242 MVac TLI/);
  assert.match(app, /flameProf2=UniverseFlame\.flameProfile\(\{throttle:1,engines:1,altitudeM:Math\.max\(s2Alt,200000\),stage:'s2'\}\)/);
});

test('ship readable night/backlit: bounce floor raised, scalar only', () => {
  assert.match(app, /worldAmbient\.intensity=\.30\+\.45\*_phase\*_solid\*_alb/);
  assert.match(app, /worldAmbient\.intensity=\.14;worldHemi\.intensity=\.09/);
});

test('Moon not washed pale, not black slab', () => {
  assert.match(app, /uOpposition\.value=0\.55/);
  assert.match(app, /uRegolith173\.value\.set\(0\.30,0\.6\)/);
  assert.match(app, /uEarthshine173\.value=0\.045/);
  assert.match(env, /clamp\(f, 0\.3, 2\.4\)/);
  assert.match(env, /clamp\(f173, 0\.3, 2\.4\)/);
});

test('default framing includes body, drag/eye orbit untouched', () => {
  assert.match(app, /addScaledVector\(up,-3\.0\)/);
  assert.match(app, /addScaledVector\(up,-2\.4\)/);
});

test('whole shell post-separation: no seam/stipple/recess breakup', () => {
  const fn = vd.slice(vd.indexOf('function dragonPaintFinish'), vd.indexOf('function dragonGlassFinish'));
  assert.ok(!/onBeforeCompile|m\.color|m\.map\s*=/.test(fn), 'gradient exact, no colour transform');
  assert.match(fn, /normalScale\?\.setScalar\(\.02\)/);
  assert.ok(!/multiplyScalar\(\.96\+\(h%9\)/.test(vd), 'no per-panel albedo step');
  assert.ok(!/roughnessMap=roughnessVariant/.test(vd), 'no per-panel roughness offset');
  assert.match(vd, /if\(skin\)return; \/\*242 no noise diffuse-darkening/);
  assert.match(vd, /roughness:\.42,metalness:\.05,envMapIntensity:\.38/); // solar not black slab
  assert.ok(!/Math\.min\(m\.roughness\?\?\.45,\.42\)/.test(draco), 'draco attach keeps paint finish');
});

test('plume density/brightness: MVac vacuum + Draco readable when firing', () => {
  const Flame = require('../universe-flame.js');
  const mvac = Flame.flameProfile({ throttle: 1, engines: 1, altitudeM: 250000, stage: 's2' });
  assert.equal(mvac.visible, true);
  assert.ok(mvac.denseVolume.density > 0.65, 'MVac vacuum density ' + mvac.denseVolume.density);
  const off = Flame.flameProfile({ throttle: 0, engines: 1, altitudeM: 250000, stage: 's2' });
  assert.equal(off.visible, false, 'no decorative plume');
  const Plumes = require('../universe-plumes.js');
  const d = Plumes.plumeState(
    { id: 'draco_axial_aft', kind: 'port', actualThrustN: 400, ratedThrustN: 400 },
    { ambientPressurePa: 0 });
  assert.ok(d && d.brightness >= 0.75 && d.lengthM > 2, 'Draco jet ' + JSON.stringify(d));
  assert.equal(Plumes.plumeState(
    { id: 'draco_axial_aft', kind: 'port', actualThrustN: 0, ratedThrustN: 400 },
    { ambientPressurePa: 0 }), null, 'zero thrust = no Draco plume');
});
