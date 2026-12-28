/* root243 — ascent camera target ownership.
 * Fault: dragon view at T+1:16 / 15.7 km showed blurred terrain, no
 * spacecraft (root242/r3-flight-t23-dragon.png), while pad and orbit
 * dragon views were whole. The damped follow integrated its own copy
 * of the ship position in wall time with a 120 m/s^2 velocity cap and
 * a correction cap of dist m/s; during ascent the launch clock caps
 * dtSim/dtReal at 4 (never the >8 rigid-warp branch), so at warp the
 * ship's wall-frame acceleration (~rate^2 x sim acceleration) outran
 * the caps and the displayed target lagged the ship by hundreds of
 * metres. The camera must be anchored to the ship's translation every
 * frame; smoothing applies only to a caller-signalled target
 * redefinition (separation / follow switch), never to ship motion. */
import * as T from '../lib/three-r180/build/three.module.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import Cam from '../universe-launch-cam.js';

/* Ascent profile bracketing the drive log (218 m/s at T+26,
 * 472 m/s at T+76): a(t) = 5 + 0.09 t m/s^2. */
function ascentLag(frameWall, dist) {
  /* launchClockStep ascent-s1 caps: dtSim <= min(4*dt, clamp(dt,.25,1))
   * even at warp 10; camera dtReal clamps to [1/240, 0.5]. */
  const dtSim = Math.min(4 * frameWall, Math.max(0.25, Math.min(1, frameWall)));
  const dtReal = Math.min(0.5, Math.max(1 / 240, frameWall));
  const s = { x: [0, 0, 0], xV: [0, 0, 0], VF: [0, 0, 0],
    prevDes: [0, 0, 0], seededVel: false };
  for (let i = 0; i < 10; i++) // pad: dragon view chosen before liftoff
    Cam.sepFollow229(s, [0, 0, 0], dtReal, 0, dtReal, dist);
  let t = 0, y = 0, v = 0, lag23 = null, lag76 = null, maxLag = 0;
  while (t < 90) {
    v += (5 + 0.09 * t) * dtSim; y += v * dtSim; t += dtSim;
    Cam.sepFollow229(s, [0, y, 0], dtReal, dtSim, dtReal, dist);
    const lag = Math.abs(y - s.x[1]);
    maxLag = Math.max(maxLag, lag);
    if (lag23 === null && t >= 23) lag23 = lag;
    if (lag76 === null && t >= 76) lag76 = lag;
  }
  return { lag23, lag76, maxLag, dtSim, rate: dtSim / dtReal };
}

test('root243 follow: ascent target tracks ship at T+23/T+76 at every frame rate', () => {
  for (const frameWall of [1 / 60, 0.05, 0.1, 0.25, 0.5, 1.0]) {
    const r = ascentLag(frameWall, 17); // dragon chosen distance
    assert.ok(r.lag23 < 2,
      `frame ${frameWall}s rate ${r.rate}: T+23 lag ${r.lag23.toFixed(1)} m`);
    assert.ok(r.lag76 < 2,
      `frame ${frameWall}s rate ${r.rate}: T+76 lag ${r.lag76.toFixed(1)} m`);
    assert.ok(r.maxLag < 2,
      `frame ${frameWall}s rate ${r.rate}: max ascent lag ${r.maxLag.toFixed(1)} m`);
  }
});

test('root243 apply: dragon view stays on the capsule through ascent, chosen view/dist unchanged', () => {
  Cam.reset(); Cam.set('dragon');
  const falcon = new T.Group();
  const s2 = new T.Group(); s2.position.set(0, 44.5, 0); falcon.add(s2);
  const L = { falcon, s1: falcon, s2, padPos: new T.Vector3(0, 0, 0),
    heavyAnchors: {} };
  const cam = new T.PerspectiveCamera(60, 1280 / 720, 0.3, 40000000);
  const frameWall = 1 / 60, dtSim = 4 / 60; // warp 10, ascent clock cap rate 4
  let t = -1, y = 0, v = 0, checked = {};
  for (let i = 0; i <= 1400; i++) {
    if (t >= 0) { v += (5 + 0.09 * t) * dtSim; y += v * dtSim; }
    t += dtSim;
    falcon.position.set(0, y, 0);
    falcon.updateMatrixWorld(true);
    Cam.apply(T, L, cam, { trackPos: new T.Vector3(0, y + 30, 0), t,
      camNowMs: i * frameWall * 1000, followCore: 'dragon' });
    for (const mark of [23, 76]) {
      if (!checked[mark] && t >= mark) {
        const capsule = new T.Vector3(0, y + 44.5 + 20.3, 0);
        const tgt = new T.Vector3(...Cam.debug().lastTarget);
        checked[mark] = { lag: tgt.distanceTo(capsule),
          camDist: cam.position.distanceTo(capsule) };
      }
    }
  }
  assert.ok(checked[23] && checked[76], 'sampled T+23 and T+76');
  for (const mark of [23, 76]) {
    assert.ok(checked[mark].lag < 2,
      `T+${mark} target lag ${checked[mark].lag.toFixed(1)} m from capsule centre`);
    assert.ok(Math.abs(checked[mark].camDist - 17) < 2,
      `T+${mark} camera ${checked[mark].camDist.toFixed(1)} m from capsule (chosen 17 m)`);
  }
  assert.equal(Cam.mode(), 'dragon', 'chosen view stays');
  assert.equal(Cam.debug().dist, 17, 'chosen distance never rewritten');
  Cam.reset();
});

test('root243 follow: signalled redefinition still glides while ship motion stays anchored', () => {
  const s = { x: [0, 0, 0], xV: [0, 0, 0], VF: [0, 0, 0],
    prevDes: [0, 0, 0], seededVel: false };
  const dt = 1 / 60;
  // Ship at steady 500 m/s; at frame 60 the target definition steps +26 m.
  let prev = 0, maxExtra = 0;
  for (let i = 1; i <= 360; i++) {
    const desired = 500 * i * dt + (i >= 60 ? 26 : 0);
    Cam.sepFollow229(s, [desired, 0, 0], dt, dt, dt, 215,
      i === 60 ? { redefine: true } : undefined);
    if (i > 1) maxExtra = Math.max(maxExtra, Math.abs(s.x[0] - prev - 500 * dt));
    prev = s.x[0];
  }
  assert.ok(maxExtra < 1.6,
    `max extra move beyond ship motion ${maxExtra.toFixed(2)} m/frame (rigid step was 26 m)`);
  assert.ok(Math.abs(500 * 360 * dt + 26 - s.x[0]) < 0.05,
    'settled exactly on the redefined target, no trailing lag');
});
