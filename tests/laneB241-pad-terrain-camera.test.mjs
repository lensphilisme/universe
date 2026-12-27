// laneB241: pad/terrain/horizon/ascent-camera root-cause pins.
// SwiftShader screenshots are in laneB241-proof/; these pin the maths
// and material contracts behind them. Not device proof.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as T from '../lib/three-r180/build/three.module.js';
import Cam from '../universe-launch-cam.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('ground tracking zoom keeps the stack framed at T+23 range', () => {
  // proof240-t23: alt 1.2 km, ship an invisible dot at 74° FOV.
  // Range from the ground camera ~1.4 km: 70 m stack at half frame
  // height needs ~5.7° — a real tracking-camera telephoto.
  const fov = Cam.groundTrackFov(1400, 74);
  assert.ok(fov > 5 && fov < 7, `T+23 fov ${fov}`);
  const fill = 70 / (2 * 1400 * Math.tan(fov * Math.PI / 360));
  assert.ok(Math.abs(fill - 0.5) < 0.02, `stack fill ${fill}`);
});

test('ground zoom is identity at pad range and floored at altitude', () => {
  assert.equal(Cam.groundTrackFov(55, 74), 74); // pad framing untouched
  assert.equal(Cam.groundTrackFov(200000, 74), Cam.GROUND_TRACK.minFov);
  assert.equal(Cam.groundTrackFov(NaN, 74), 74);
  assert.equal(Cam.groundTrackFov(-5, 74), 74);
  // Monotonic: farther ship, narrower FOV, never a jump cut source.
  let prev = 74;
  for (const r of [100, 300, 1000, 3000, 10000, 30000]) {
    const f = Cam.groundTrackFov(r, 74);
    assert.ok(f <= prev && f >= Cam.GROUND_TRACK.minFov, `${r} ${f}`);
    prev = f;
  }
});

test('apply() ground auto-zooms after liftoff, manual zoom wins', () => {
  Cam.reset();
  const cam = new T.PerspectiveCamera(74, 16 / 9, 0.3, 1e7);
  cam.position.set(0, 2, 55);
  const L = { falcon: new T.Group(), padPos: new T.Vector3() };
  globalThis.window = globalThis.window || {};
  window.surfFov = 74;
  // Countdown: surface FOV restored exactly (old contract).
  assert.equal(Cam.apply(T, L, cam, { t: -10, trackPos: new T.Vector3(0, 30, 0) }), false);
  assert.equal(cam.fov, 74);
  // T+23: ship 1.2 km up — telephoto tracking, chosen ground view kept.
  Cam.apply(T, L, cam, { t: 23, trackPos: new T.Vector3(0, 1200, -600) });
  assert.ok(cam.fov < 7, `ascent fov ${cam.fov}`);
  assert.equal(Cam.mode(), 'ground');
  assert.equal(Cam.debug().groundTrack.userZoom, false);
  // Manual wheel zoom after liftoff takes over immediately.
  window.surfFov = 40;
  Cam.apply(T, L, cam, { t: 30, trackPos: new T.Vector3(0, 2000, -900) });
  assert.equal(cam.fov, 40);
  assert.equal(Cam.debug().groundTrack.userZoom, true);
  // Next countdown re-arms auto-zoom.
  window.surfFov = 74;
  Cam.apply(T, L, cam, { t: -10, trackPos: new T.Vector3(0, 30, 0) });
  Cam.apply(T, L, cam, { t: 23, trackPos: new T.Vector3(0, 1200, -600) });
  assert.ok(cam.fov < 7, `re-armed fov ${cam.fov}`);
  delete window.surfFov;
  Cam.reset();
});

test('ground-detail patches fade out instead of hard flower discs', () => {
  const src = read('universe-road-materials.js');
  // Alpha falloff + irregular rim + transparent, not opaque circles.
  assert.match(src, /alphaMap:patchAlphaMap\(T\),transparent:true,opacity:\.88,depthWrite:false/);
  assert.match(src, /'Ground detail '\+name,patchGeometry\(T\)/);
  assert.doesNotMatch(src, /'Ground detail '\+name,new T\.CircleGeometry/);
  // Luminance-only instance tint: per-channel random made purple discs.
  assert.doesNotMatch(src, /setRGB\(\.82\+r\(\)\*\.3,\.82\+r\(\)\*\.3/);
  assert.match(src, /const lum=\.86\+r\(\)\*\.22/);
  // Contact shadows share the soft rim.
  assert.match(src, /'Contact grounding shadows',patchGeometry\(T\)/);
});

test('dressed road/concrete clones cannot keep NaN attributes or stream source', () => {
  const src = read('universe-road-materials.js');
  // Product measurement: env_asphalt_ring uv/normal/colour all NaN,
  // black ring/roads/wedge; emissive still showed.
  assert.match(src, /function sanitizeDressedGeometry\(g\)/);
  assert.match(src, /delete g\.userData\.v60StreamSource/);
  assert.match(src, /g\.deleteAttribute\('color'\)/);
  assert.match(src, /g\.computeVertexNormals\(\)/);
  // Both dressing paths sanitize their clone.
  assert.equal((src.match(/sanitizeDressedGeometry\(g\);/g) || []).length, 2);
});

test('atmosphere sky rays blend by optical opacity, never opaque black', () => {
  const src = read('universe-physical-atmosphere-flight.js');
  assert.doesNotMatch(src, /groundRay\?clamp\(1\.-dot\(trans/);
  assert.match(src, /float alpha=clamp\(1\.-dot\(trans,vec3\(\.2126,\.7152,\.0722\)\),\.0001,1\.\);/);
});
