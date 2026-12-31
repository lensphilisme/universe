/* root286 pad/abort pixels (SwiftShader flight a, F9 T+21 Return):
 * pad/liftoff/escape framed in exact chosen dragon view, but
 * (1) HUD clock reset T+00:28 -> R+00:00 at return start;
 * (2) recorder capsuleNDC281 used the +20.3 m stack offset during
 *     standalone return (capsule centre is on the s2 origin), so
 *     NDC y read 2.15-2.75 off-frame while pixels were centred;
 * (3) sep229b pose filter ran on the Falcon ghost snap.t, frozen
 *     once the booster mission resolved, holding the s2 anchor at
 *     a stale pose while the return solver descended — capsule
 *     floated high at contact, then left the frame aged-contact
 *     (capsuleDistanceM 47-79, empty frame);
 * (4) standalone return had no canopy framing: at exact 17 m
 *     drogue/main lines left the frame top, canopies unseen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const launch = fs.readFileSync(new URL('../lunx-launch.js', import.meta.url), 'utf8');

test('286 pose filter clock follows return solver, contact settles fast', () => {
  assert.match(launch, /st\.returnSnap&&Number\.isFinite\(st\.t\)\?st\.t/);
  assert.match(launch, /root286 abort float\/disappear/);
  assert.match(launch, /wn:st\.returnSnap\?\.surfaceContact\?8:2\.2/);
});

test('286 one mission clock, no R+ reset at return start', () => {
  assert.doesNotMatch(app, /'R\+'/);
  assert.match(app, /_lcSetT\('lcClock',st\.t>=3600\?\('T\+'/);
  assert.match(app, /window\.__abort286=/);
});

test('286 recorder NDC offset matches return capsule anchor', () => {
  assert.match(app, /launchState\?\.returnSnap\)\?0:20\.3/);
});

test('286 abort canopy framing, escape keeps exact chosen distance', () => {
  assert.match(app, /root286 abort canopy framing/);
  assert.match(app, /__abort286Canopy/);
  assert.match(app, /frameNeedM\(_geo304\?\.count\?_geo304:/); /*root304 geometry-law subject supersedes root286 guess*/
  /* framing only once fabric is out; no canopy -> no pull-back */
  assert.match(app, /_rs286\.drogueFraction\|\|0\)>0\|\|\(.*?mainFraction/);
});
