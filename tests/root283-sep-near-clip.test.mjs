/* root283 TASK B — black/absent Dragon at MECO/stage separation,
 * F9 dragon portrait, SwiftShader probes root283-sep-black/.
 * Root cause: depthNear focus was raw trackPos. After stage sep the
 * 229b pose filter lags the upper stack ~1.7 km behind raw s2 at low
 * fps, so camera-to-trackPos ~1.7 km, depthNear rose to its 50 m cap
 * and near-clipped the capsule framed at 17 m (recorder capsuleNDC
 * [0,0,-4.882] => near exactly 50 m; draws 149 -> 37, Earth only).
 * Night/fog/lighting/LOD ruled out by toggle probe (daylight
 * sunAlt ~22 deg, fog near ~37-52 km, identical draws/tris visible).
 * Fix: focus never farther than the framed chosen/effective camera
 * distance in a non-ground view. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import CE from '../universe-continuous-earth.js';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('root283 depthNear focus is capped by framed camera distance', () => {
  assert.match(app, /root283 near-plane clip/);
  assert.match(app, /sepDebug229\?\.\(\)/);
  assert.match(app, /Math\.min\(_td,_fd\)/);
  // The fault arithmetic: 90 km alt, trackPos focus 1700 m -> near 50 m,
  // which clips a capsule framed at 17 m. Framed focus 17 m -> near 1.36 m.
  assert.equal(CE.depthNear(90000, 1700), 50);
  assert.ok(Math.abs(CE.depthNear(90000, 17) - 1.36) < 1e-9);
  assert.ok(CE.depthNear(90000, 17) < 17, 'near must stay inside framed distance');
});

test('root283 ground view keeps trackPos focus (no framed cap)', () => {
  assert.match(app, /camModeNow&&camModeNow!=='ground'/);
});
