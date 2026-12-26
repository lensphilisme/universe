// moon226: Moon disc in the default frame at realistic capture
// distance. Owner asked where the Moon was in the capture
// screenshot: capture is ~21,309 km from the Moon (moon225 diag,
// peri alt 1,176 km / apo alt 25,354 km), so the disc's angular
// radius is only 4.68deg. capsule225's 48.6deg base look-vs-body
// angle (38.3 with dragon pitch .18) put the disc entirely below
// the portrait frame (centre NDC y -1.96 / -1.37); only the TEI
// limb showed. The untouched default after the app.js handoff
// sightline solve is yaw0/pitch0 on the returnChase base, so both
// that and the dragon stop default yaw.7/pitch.18 are pinned here.
import test from 'node:test';
import assert from 'node:assert/strict';
import Cam from '../universe-launch-cam.js';

const len = a => Math.hypot(a[0], a[1], a[2]);
const deg = r => r * 180 / Math.PI;
const MOON_R_KM = 1737.4;
// Clean-chase geometry as app.js feeds it: nose prograde +Y,
// up radial +Z (Moon at -Z), side = nose x up = +X, flow nose*7000.
function frame(yaw, pitch, zoom = 1) {
  const base = Cam.returnChaseOffsetInto([0, 7000, 0], [0, 0, 1], [1, 0, 0], 24, [0, 0, 0]);
  const orbit = { yaw, pitch, zoom };
  const pos = [0, 0, 0], up = [0, 0, 0];
  Cam.orbitPoseInto(orbit, base, [0, 0, 1], yaw, pitch, zoom, pos, up);
  return { base, pos, up, orbit };
}
// Moon centre NDC (portrait or landscape share vertical FOV 60;
// centre projects on the vertical centreline because camera up is
// radial) + disc radius in NDC-y units.
function moonNdc(pos, rangeKm) {
  const ang = Math.acos(Math.min(1, Math.max(-1, pos[2] / len(pos))));
  const centreY = -Math.tan(ang) / Math.tan(Math.PI / 6);
  const discR = Math.tan(Math.asin(MOON_R_KM / rangeKm)) / Math.tan(Math.PI / 6);
  return { angDeg: deg(ang), centreY, discR, top: centreY + discR, bottom: centreY - discR };
}

test('capture 21,309 km: whole Moon disc in frame, untouched + dragon default', () => {
  for (const [label, yaw, pitch] of [['untouched 0/0', 0, 0], ['dragon .7/.18', 0.7, 0.18]]) {
    const { pos } = frame(yaw, pitch);
    const m = moonNdc(pos, 21309);
    assert.ok(Math.abs(deg(Math.asin(MOON_R_KM / 21309)) - 4.68) < 0.01, 'capture disc radius 4.68deg');
    assert.ok(m.bottom > -1, `${label}: disc bottom NDC ${m.bottom.toFixed(3)} inside frame (225: -2.10/-1.51)`);
    assert.ok(m.top < -0.2, `${label}: disc top NDC ${m.top.toFixed(3)} below capsule centre, not hidden behind it`);
    assert.ok(m.centreY > -0.85 && m.centreY < -0.35, `${label}: centre NDC ${m.centreY.toFixed(3)} in lower frame`);
  }
  const untouched = moonNdc(frame(0, 0).pos, 21309);
  assert.ok(Math.abs(untouched.angDeg - 24.2) < 0.3, `untouched look-vs-body ${untouched.angDeg.toFixed(1)}deg (225: 48.6)`);
  const dragon = moonNdc(frame(0.7, 0.18).pos, 21309);
  assert.ok(Math.abs(dragon.angDeg - 13.9) < 0.3, `dragon look-vs-body ${dragon.angDeg.toFixed(1)}deg (225: 38.3)`);
});

test('apoapsis 27,091 km disc in frame; TEI 2,627 km limb fills lower frame', () => {
  const apo = moonNdc(frame(0, 0).pos, 27091);
  assert.ok(apo.bottom > -1 && apo.top < 0, `apoapsis disc NDC ${apo.bottom.toFixed(3)}..${apo.top.toFixed(3)}`);
  const tei = moonNdc(frame(0, 0).pos, 2627);
  assert.ok(Math.abs(deg(Math.asin(MOON_R_KM / 2627)) - 41.4) < 0.1, 'TEI disc radius 41.4deg');
  assert.ok(tei.top > 0.2 && tei.top < 0.9, `TEI limb top NDC ${tei.top.toFixed(3)} rises behind capsule, Moon fills lower frame`);
  assert.ok(tei.bottom < -1, 'TEI disc extends past frame bottom (limb, not whole disc)');
});

test('chosen drag/eye view still wins exactly on the new base', () => {
  const orbit = { yaw: 1.1, pitch: -0.4, zoom: 1.7 };
  const base = Cam.returnChaseOffsetInto([0, 7000, 0], [0, 0, 1], [1, 0, 0], 24, [0, 0, 0]);
  const pos = [0, 0, 0], up = [0, 0, 0];
  Cam.orbitPoseInto(orbit, base, [0, 0, 1], orbit.yaw, orbit.pitch, orbit.zoom, pos, up);
  assert.ok(Math.abs(len(pos) - 24 * 1.7) < 1e-6, 'zoom distance exact');
  assert.deepEqual(orbit, { yaw: 1.1, pitch: -0.4, zoom: 1.7 }, 'orbit object untouched');
  // A chosen view may legitimately look away from the Moon; the fix
  // only moves the default base it is applied on top of.
  assert.ok(moonNdc(pos, 21309).centreY < -1, 'chosen drag away still looks away');
});

test('canopy/contact framing unchanged from 225; blend continuous, never below', () => {
  // w=0 coefficients are exactly side 1 + up .92.
  const contact = Cam.returnChaseOffsetInto([0, 0, 0], [0, 0, 1], [1, 0, 0], 24, [0, 0, 0]);
  const expectLen = Math.hypot(1, 0.92);
  assert.ok(Math.abs(contact[0] - 24 / expectLen) < 1e-9, 'contact side coefficient 1');
  assert.ok(Math.abs(contact[2] - 24 * 0.92 / expectLen) < 1e-9, 'contact up coefficient .92');
  let prev = null;
  for (let s = 0; s <= 11000; s += 50) {
    // Descent profile: flow rotates from horizontal to straight down.
    const down = Math.min(1, Math.max(0, (600 - s) / 600));
    const flow = [0, s * Math.sqrt(1 - down * down), -s * down];
    const out = Cam.returnChaseOffsetInto(flow, [0, 0, 1], [1, 0, 0], 24, [0, 0, 0]);
    assert.ok(Math.abs(len(out) - 24) < 1e-9, 'distance exact');
    assert.ok(out[2] > 0, `speed ${s} above capsule plane`);
    // Max measured step 1.45 m per 50 m/s in the blend band.
    if (prev) assert.ok(len(out.map((v, i) => v - prev[i])) < 1.5, `continuous at speed ${s}`);
    prev = out;
  }
  // Every flow direction at speed: dot(offset, up) > 0.
  for (let a = 0; a < Math.PI * 2; a += 0.31) {
    const out = Cam.returnChaseOffsetInto([7000 * Math.sin(a), 0, 7000 * Math.cos(a)], [0, 0, 1], [1, 0, 0], 24, [0, 0, 0]);
    assert.ok(out[2] > 0, 'never below at any flow direction');
  }
});
