// capsule225: pitch-aware default framing (Moon/Earth limb in frame)
// + navy-ring material guards (solar FrontSide, shield disc inside rim).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Cam from '../universe-launch-cam.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const len = a => Math.hypot(a[0], a[1], a[2]);
const deg = r => r * 180 / Math.PI;

test('default chase: look direction within body-limb reach of -up', () => {
  for (const flow of [[7000, 0, 0], [7800, -900, 0], [3050 / 3.6, 0, 0]]) {
    const base = Cam.returnChaseOffsetInto(flow, [0, 1, 0], [0, 0, 1], 24, [0, 0, 0]);
    assert.ok(Math.abs(len(base) - 24) < 1e-9, 'distance exact');
    const ang = deg(Math.acos(base[1] / 24)); // look dir vs -up
    // moon226: 24.2deg at coast speed (225: 48.6, pre-225: 62.8) so
    // the capture-distance Moon disc itself is in frame — see
    // tests/moon226-frame.test.mjs for the disc/NDC proof.
    assert.ok(ang < 26, `base angle ${ang.toFixed(1)}deg (was 48.6)`);
    assert.ok(base[2] / 24 > 0.35, 'still above-side quarter, not top-down');
    // With the default dragon pitch .18 / yaw .7 the body centre
    // direction is ~13.9deg off-axis, inside the 60deg FOV itself.
    const pos = [0, 0, 0], up = [0, 0, 0];
    Cam.orbitPoseInto({}, base, [0, 1, 0], 0.7, 0.18, 1, pos, up);
    const ang2 = deg(Math.acos(pos[1] / 24));
    assert.ok(ang2 < 16, `default-pitch angle ${ang2.toFixed(1)}deg (was 38.3)`);
    assert.ok(ang2 < 30, 'body centre inside vertical half-FOV');
  }
});

test('default chase: never below capsule, continuous to contact', () => {
  let prev = null;
  for (let s = 0; s <= 8000; s += 100) {
    const out = Cam.returnChaseOffsetInto([s * 0.8, -s * 0.6, 0], [0, 1, 0], [0, 0, 1], 24, [0, 0, 0]);
    assert.ok(out[1] > 0, `speed ${s} above capsule plane`);
    // moon226 blend moves the base further across 0..600 m/s
    // (max measured step 2.54 m per 100 m/s, 0.025 m per 1 m/s —
    // smooth reframing, no pop).
    if (prev) assert.ok(len(out.map((v, i) => v - prev[i])) < 2.6, 'continuous');
    prev = out;
  }
  const contact = Cam.returnChaseOffsetInto([0, 0, 0], [0, 1, 0], [1, 0, 0], 24, [0, 0, 0]);
  const slow = Cam.returnChaseOffsetInto([0, -1, 0], [0, 1, 0], [1, 0, 0], 24, [0, 0, 0]);
  assert.ok(len(contact.map((v, i) => v - slow[i])) < 0.01, 'no contact pop');
});

test('chosen view persists on new base (drag yaw/pitch/zoom untouched)', () => {
  const orbit = { yaw: 1.1, pitch: -0.4, zoom: 1.7 };
  const base = Cam.returnChaseOffsetInto([7000, 0, 0], [0, 1, 0], [0, 0, 1], 24, [0, 0, 0]);
  const pos = [0, 0, 0], up = [0, 0, 0];
  Cam.orbitPoseInto(orbit, base, [0, 1, 0], orbit.yaw, orbit.pitch, orbit.zoom, pos, up);
  assert.ok(Math.abs(len(pos) - 24 * 1.7) < 1e-6);
  assert.deepEqual(orbit, { yaw: 1.1, pitch: -0.4, zoom: 1.7 });
});

test('navy ring guards: solar FrontSide/matte, shield disc inside rim, lining smooth', () => {
  const src = read('universe-vehicle-detail.js');
  assert.match(src, /photovoltaic laminate'[^}]*side:T\.FrontSide/);
  assert.match(src, /const radius=low\*\.94;/);
  assert.match(src, /section inner lining[\s\S]{0,400}m\.map=null;m\.normalMap=null/);
  assert.ok(!/dpBW=/.test(src), '241 owner gradient exact, no binarisation');
  assert.ok(!/photovoltaic laminate'[^}]*DoubleSide/.test(src), 'no solar backface disc');
});
