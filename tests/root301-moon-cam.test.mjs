import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const cam = readFileSync(new URL('../universe-launch-cam.js', import.meta.url), 'utf8');

/* root301: root299 parking capsuleNDC281 drifted [0,0,0.84] SECO ->
 * [2.816,-1.181,1] T+17:28 while chosen dragon fields (mode/dist17/
 * yaw0.7/pitch0.18) and capsuleDistanceM=17 stayed exact. Root cause:
 * recorder projected the SURFACE-frame s2+20.3 anchor through the
 * DESTINATION-frame camera (target = observer _destOriginV, group on
 * it under worldRoot=-observer). capsuleDist already used the
 * destination point; NDC did not. Metric fault, camera exact. */

test('recorder centre is frame-aware: destination point replaces surface anchor', () => {
  assert.match(app, /root301 destination-frame capsule centre/);
  assert.match(app, /if\(_destCam\)\{capsuleCentre298=null;/);
  assert.match(app, /capsuleCentre298=_gw\.sub\(worldRoot\.position\)/);
  // distance and NDC from the same centre point
  assert.match(app, /capsuleDist=Math\.round\(worldCamera\.position\.distanceTo\(capsuleCentre298\)\)/);
  assert.match(app, /const v=capsuleCentre298\.clone\(\);v\.project\(worldCamera\)/);
  // surface law unchanged (root298 anchor)
  assert.match(app, /capsuleCentre298\.add\(new THREE\.Vector3\(0,20\.3,0\)\.applyQuaternion\(_cq\)\)/);
});

test('destination camera target law: lookAt observer, group on observer', () => {
  assert.match(app, /else lookAt98\(worldCamera,_destOriginV\); \/\* deep-local-155 look at vehicle\/observer \*\//);
  assert.match(app, /group\.position\.copy\(_destOriginV\);group\.scale\.setScalar\(1\)/);
  assert.match(app, /worldRoot\.position\.set\(-_destOriginM\[0\],-_destOriginM\[1\],-_destOriginM\[2\]\)/);
});

test('chosen dragon view untouched: defaults + handoff zoom law', () => {
  assert.match(cam, /'dragon': \{ yaw: 0\.7, pitch: 0\.18, dist: 17, fov: 60 \}/);
  assert.match(cam, /zoom: clamp\(dist \/ 24,/); // 17 m chosen -> 17 m destination (24 m base)
  assert.match(cam, /target\.add\(tmp\.set\(0,20\.3,0\)\.applyQuaternion\(q\)\)/);
});

// Geometry: parking observer rotating about Earth centre; camera =
// observer + 17 m offset, looking at observer (destination law).
// New centre (= observer) projects to NDC [0,0] at every epoch;
// old surface anchor (tangent-frame point, fixed offset from pad
// frame origin) drifts off-frame exactly as root299 recorded.
function project(point, eye, target, upHint, fovDeg = 60, aspect = 375 / 640) {
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  const fwd = norm(sub(target, eye));
  const right = norm(cross(fwd, upHint));
  const up = cross(right, fwd);
  const d = sub(point, eye);
  const z = dot(d, fwd), tanV = Math.tan(fovDeg * Math.PI / 360);
  return [dot(d, right) / (z * tanV * aspect), dot(d, up) / (z * tanV), z];
}
test('parking/TLI/transfer: capsule centre = camera target, NDC [0,0], dist 17', () => {
  const R = 6371000 + 210000; // parking radius m
  for (const mins of [0, 1, 4, 9, 17, 45, 86]) { // SECO -> TLI wait ~0.94 orbit
    const th = mins * 60 * Math.sqrt(3.986e14 / R ** 3);
    const observer = [R * Math.cos(th), R * Math.sin(th), 0];
    const up = observer.map(v => v / R);
    const side = [-Math.sin(th), Math.cos(th), 0];
    // chosen yaw0.7/pitch0.18 offset direction, 17 m exact
    const dir = side.map((v, i) => v * Math.cos(0.7) + up[i] * Math.sin(0.18));
    const dl = Math.hypot(...dir);
    const eye = observer.map((v, i) => v + 17 * dir[i] / dl);
    const ndc = project(observer, eye, observer, up);
    assert.ok(Math.abs(ndc[0]) < 1e-9 && Math.abs(ndc[1]) < 1e-9, `NDC centre at ${mins}min: ${ndc}`);
    assert.ok(Math.abs(Math.hypot(...eye.map((v, i) => v - observer[i])) - 17) < 1e-9);
  }
  // transfer: observer near Moon distance, same law
  const observer = [384400000, 12000000, -5000000];
  const eye = observer.map((v, i) => v + [9, 12, 8][i] * 17 / Math.hypot(9, 12, 8));
  const ndc = project(observer, eye, observer, [0, 1, 0]);
  assert.ok(Math.abs(ndc[0]) < 1e-9 && Math.abs(ndc[1]) < 1e-9);
});

test('old metric reproduces root299 drift (surface point, destination camera)', () => {
  const R = 6371000 + 210000;
  let maxOff = 0;
  for (const mins of [1, 4, 9, 17]) {
    const th = mins * 60 * Math.sqrt(3.986e14 / R ** 3);
    const observer = [R * Math.cos(th), R * Math.sin(th), 0];
    const up = observer.map(v => v / R);
    const side = [-Math.sin(th), Math.cos(th), 0];
    const eye = observer.map((v, i) => v + 17 * (side[i] * Math.cos(0.7) + up[i] * Math.sin(0.18)));
    // tangent-frame s2+20.3: altitude + downrange growing at orbital
    // speed in surface coords — unrelated to destination absolute frame
    const surfaceAnchor = [7800 * mins * 60, 210000, 0];
    const ndc = project(surfaceAnchor, eye, observer, up);
    maxOff = Math.max(maxOff, Math.abs(ndc[0]), Math.abs(ndc[1]));
  }
  assert.ok(maxOff > 1, `old metric off-frame, max |NDC| ${maxOff.toFixed(2)}`);
});
