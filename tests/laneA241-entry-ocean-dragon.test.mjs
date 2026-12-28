// laneA241 ENTRY/OCEAN/FIRE/DRAGON FRAMING + cracked-after-separation.
// Root-cause pins from day240 product pixels (129 km checker ocean +
// split-looking Dragon, orbit black-slab trunk + ghost rings, 59 km
// solid orange wake over black Earth) and capsule241 gradient proof.
// Owner gradient exact: no colour transform added anywhere here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const rv = read('universe-return-visual.js');
const ce = read('universe-continuous-earth.js');
const ea = read('universe-entry-aero.js');
const cam = read('universe-launch-cam.js');
const vd = read('universe-vehicle-detail.js');

test('cracked shell: lining behind shell, no burn entry, smooth char', () => {
  assert.match(rv, /section inner lining[\s\S]{0,500}polygonOffsetFactor=2;mat\.polygonOffsetUnits=6/);
  assert.ok(!/drFlake/.test(rv), 'flake stipple removed');
  assert.ok(!/vec3\(145\.0,35\.0,145\.0\)/.test(rv), '145x grain removed');
  assert.match(rv, /drBroad=drNoise\(drP\*vec3\(3\.0,2\.0,3\.0\)\)/);
  assert.match(rv, /m\.side=T\.DoubleSide/, 'open shell faces do not vanish at seams');
});

test('trunk interface rim exists, jettison-gated, precompiled', () => {
  assert.match(rv, /V60_return_trunk_interface_rim/);
  assert.match(rv, /V60_return_detached_interface_rim/);
  assert.match(rv, /interfaceRim\.visible=trunkJettisoned/);
  assert.match(rv, /interfaceRim\?\[interfaceRim,detachedRim\]/);
});

test('detached trunk clone includes below-plane shell halves', () => {
  assert.match(rv, /clipVisualGeometry\(T,a\.original,a\.matrix,y\+\.008,true\)/);
  assert.match(rv, /detSources=\[\.\.\.hidden/);
});

test('wake: downstream translucent, bow density kept', () => {
  assert.match(rv, /float downstream=exp\(-max\(0\.,y-\.85\)\*\.85\)/);
  assert.match(rv, /fill\*tail\*\.34\*downstream\+wakeCore\*tail\*\.20\*downstream\+bowFill\*\.9/);
  assert.match(rv, /strength\*strength\*2\.3\*opticalStep/);
});

test('entry physics: no fire at 129 km flux, continuous rise, wake trimmed', async () => {
  const m = await import('../universe-entry-aero.js').catch(() => null);
  const api = m?.default || globalThis.UniverseEntryAero;
  assert.ok(api, 'entry aero api loads');
  // day240-entry: 129.4 km, 7,420 m/s, heat 5,452 W/m2 -> no visible plasma
  const cold = api.entryState({ heatWm2: 5452, speedMps: 7420, altitudeM: 129400 });
  assert.equal(cold.shockGlow, 0);
  assert.equal(cold.visible, false);
  // day240-final: 59.1 km, heat 812,350 W/m2 -> strong but bounded wake
  const hot = api.entryState({ heatWm2: 812350, speedMps: 6957, altitudeM: 59089 });
  assert.ok(hot.shockGlow > .6, `hot glow ${hot.shockGlow}`);
  assert.ok(hot.wakeLengthM > 10 && hot.wakeLengthM < 22, `hot wake ${hot.wakeLengthM} m`);
  // monotonic continuous rise with flux (no fake step fire)
  let prev = -1;
  for (const flux of [1e3, 1e4, 3e4, 1e5, 3e5, 1e6]) {
    const s = api.entryState({ heatWm2: flux, speedMps: 7400, altitudeM: 90000 });
    assert.ok(s.shockGlow >= prev, `glow monotonic at ${flux}`);
    prev = s.shockGlow;
  }
});

test('ocean checker root removed: continuous BRDF, no hash cells', () => {
  assert.match(ce, /uOrbitSky197\*\(1\.-oc241\)/);
  assert.ok(!/gh198|ghFade241|24000\.,12000\./.test(ce), 'procedural glitter cells deleted, not faded');
  assert.match(ce, /D198\*2\.6\*\.9833/, 'broad lobe keeps former mean energy');
  assert.match(ce, /1\.-smoothstep\(\.004,\.02,length\(fwidth\(guv198\)\)\)/);
  assert.match(ce, /earth-photo-root257/);
});

test('authored Dragon shell is not blanket-recoloured black', () => {
  assert.ok(!/kind==='ceramic'&&part==='dragon'&&region!=='trunk'[^\n]*0x17191b/.test(vd));
  assert.match(vd, /root242: no blanket black ceramic override/);
  assert.match(vd, /authoredDragonPaint/);
});

test('dragon default framing closer, zoom base untouched', () => {
  assert.match(cam, /'dragon': \{ yaw: 0\.7, pitch: 0\.18, dist: 17, fov: 60 \}/);
  assert.match(cam, /clamp\(dist \/ 24/, 'destination zoom base stays 24 m');
});
