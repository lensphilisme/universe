/* sep229c — camera continuity around separations.
 * Owner: stall teleport, module separation unseen, all stages
 * smooth continuous, no sudden direction. These tests extract the
 * real universe-launch-cam.js (imported, not copied) and drive
 * apply() through side-core, stage, Dragon and trunk separations,
 * a forced ground->chase switch, a stall, and plain eye taps.
 * Exact numbers/limits are asserted, not just "moves". */
import * as T from '../lib/three-r180/build/three.module.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import Cam from '../universe-launch-cam.js';

const near = (a, e, tol, msg) =>
  assert.ok(Math.abs(a - e) <= tol, `${msg || ''} ${a} !~= ${e} (tol ${tol})`);

function makeL() {
  const falcon = new T.Group();
  const s2 = new T.Group(); s2.position.set(0, 44.5, 0); falcon.add(s2);
  const left = new T.Group(); left.position.set(-3.66, 0, 0); falcon.add(left);
  const right = new T.Group(); right.position.set(3.66, 0, 0); falcon.add(right);
  return { falcon, s1: falcon, s2, padPos: new T.Vector3(0, 0, 0),
    heavyAnchors: { 'side-left': left, 'side-right': right } };
}
function makeCam() { return new T.PerspectiveCamera(60, 390 / 844, 0.3, 12000); }
const tgtOf = () => new T.Vector3(...Cam.debug().lastTarget);

/* ---------- pure damped follow ---------- */

test('sep229c follow: 26 m target-redefinition step glides, never teleports', () => {
  const s = { x: [0, 0, 0], xV: [0, 0, 0], VF: [0, 0, 0], prevDes: [0, 0, 0], seededVel: false };
  const dt = 1 / 60;
  Cam.sepFollow229(s, [0, 0, 0], dt, dt, dt, 300); // seed velocity at rest
  let prev = 0, maxMove = 0, maxX = 0, firstMove = null;
  for (let i = 0; i < 180; i++) {
    Cam.sepFollow229(s, [26, 0, 0], dt, dt, dt, 300, i === 0 ? { redefine: true } : undefined); // root243: caller signals redefinition
    if (firstMove === null) firstMove = s.x[0] - prev;
    maxMove = Math.max(maxMove, Math.abs(s.x[0] - prev));
    maxX = Math.max(maxX, s.x[0]);
    prev = s.x[0];
  }
  assert.ok(firstMove < 0.15, `first-frame move ${firstMove} m (rigid was 26 m)`);
  assert.ok(maxMove < 1.6, `max per-frame move ${maxMove} m (0.3 deg/frame at 300 m)`);
  assert.ok(maxX < 27.5, `overshoot ${maxX} m`);
  near(s.x[0], 26, 0.05, 'settled on the new target by 3 s');
});

test('sep229c follow: steady 2000 m/s flight tracks with zero lag; 30 m/s^2 anchored, zero lag (root243)', () => {
  const dt = 1 / 60;
  const ramp = { x: [0, 0, 0], xV: [0, 0, 0], VF: [0, 0, 0], prevDes: [0, 0, 0], seededVel: false };
  for (let i = 1; i <= 300; i++)
    Cam.sepFollow229(ramp, [2000 * i * dt, 0, 0], dt, dt, dt, 300);
  near(2000 * 300 * dt - ramp.x[0], 0, 0.01, 'ramp lag (prediction, no trailing ship)');
  const acc = { x: [0, 0, 0], xV: [0, 0, 0], VF: [0, 0, 0], prevDes: [0, 0, 0], seededVel: false };
  for (let i = 1; i <= 600; i++) {
    const t = i * dt;
    Cam.sepFollow229(acc, [15 * t * t, 0, 0], dt, dt, dt, 24);
  }
  const lag = 15 * 100 - acc.x[0];
  assert.ok(Math.abs(lag) < 0.01, `sustained-accel lag ${lag} m (anchored: ship motion never smoothed)`);
});

test('sep229c follow: >8x warp is rigid-exact; far re-anchor reseeds exact', () => {
  const s = { x: [0, 0, 0], xV: [0, 0, 0], VF: [0, 0, 0], prevDes: [0, 0, 0], seededVel: true };
  Cam.sepFollow229(s, [1667, 0, 0], 0.5, 100 / 60, 1 / 60, 24); // 100x warp frame
  assert.equal(s.x[0], 1667, 'warp frame: exact framing, no km glide');
  Cam.sepFollow229(s, [1667 + 5000, 0, 0], 1 / 60, 1 / 60, 1 / 60, 24);
  assert.equal(s.x[0], 6667, 'far re-anchor: exact, ship never lost in a glide');
});

test('sep229c envelope + framing multiplier exact values', () => {
  assert.equal(Cam.sepEnvelope229(0), 0);
  assert.equal(Cam.sepEnvelope229(1), 0);
  near(Cam.sepEnvelope229(0.3), 1, 1e-12, 'plateau');
  assert.ok(Cam.sepEnvelope229(0.05) < Cam.sepEnvelope229(0.1), 'smooth rise');
  assert.ok(Cam.sepEnvelope229(0.9) < Cam.sepEnvelope229(0.7), 'smooth fall');
  // Dragon 24 m, portrait aspect, radius 34 m: needed ~127.5 m.
  near(Cam.sepNeededDist229(60, 390 / 844, 34), 127.5, 1.0, 'needed distance');
  near(Cam.sepFrameMult229(24, 60, 390 / 844, 34, 1000), 5.31, 0.05, 'widening multiplier');
  assert.equal(Cam.sepFrameMult229(24, 60, 390 / 844, 5, 1000), 1, 'already fits: no widening');
  assert.equal(Cam.sepFrameMult229(24, 60, 390 / 844, 500, 1000), 1,
    'cannot frame both within limit: no zoom pulse');
});

/* ---------- apply(): stage separation ---------- */

test('sep229c stage sep in chase: trackPos redefinition (+30 -> s2+12) does not teleport', () => {
  Cam.reset(); Cam.set('chase'); Cam.drag(120, -40); // owner's chosen drag
  const chosen = Cam.debug();
  const L = makeL(), cam = makeCam();
  let prevPos = null, prevTgt = null, maxExtraCam = 0, maxExtraTgt = 0, sawBlend = false;
  for (let i = 0; i <= 480; i++) {
    const t = i / 60, sep = t >= 2;
    const baseY = 80000 + 1500 * t;
    const s1y = baseY - (sep ? 25 * (t - 2) + 10 * (t - 2) ** 2 : 0);
    const s2y = baseY + (sep ? 15 * (t - 2) ** 2 : 0);
    L.falcon.position.set(0, s1y, 0);
    L.s2.position.set(0, s2y - s1y, 0); // s2 world y = s2y
    L.falcon.updateMatrixWorld(true);
    // App's trackPos definition switch at separation (the audited step).
    const track = new T.Vector3(0, sep ? s2y + 12 : baseY + 30, 0);
    Cam.apply(T, L, cam, { trackPos: track, t, sep, camNowMs: i * 1000 / 60, followCore: 'centre' });
    if (Cam.sepDebug229().blendKind === 'stage') sawBlend = true;
    const tgt = tgtOf();
    if (prevPos && t > 1.9 && t < 4) {
      maxExtraCam = Math.max(maxExtraCam, cam.position.distanceTo(prevPos) - 1500 / 60);
      maxExtraTgt = Math.max(maxExtraTgt, tgt.distanceTo(prevTgt) - 1500 / 60);
    }
    prevPos = cam.position.clone(); prevTgt = tgt;
  }
  assert.ok(sawBlend, 'stage blend ran');
  assert.ok(maxExtraTgt < 1.5, `extra target step ${maxExtraTgt} m/frame (rigid step was ~26 m)`);
  assert.ok(maxExtraCam < 2.0, `extra camera step ${maxExtraCam} m/frame`);
  // Chosen drag/eye state untouched by separation.
  assert.equal(Cam.debug().yaw, chosen.yaw);
  assert.equal(Cam.debug().pitch, chosen.pitch);
  assert.equal(Cam.debug().dist, chosen.dist);
  assert.equal(Cam.mode(), 'chase');
  Cam.reset();
});

test('root281 stage sep in dragon view: chosen 17 m exact, capsule never shrinks/disappears', () => {
  Cam.reset(); Cam.set('dragon');
  const L = makeL(), cam = makeCam();
  let maxMult = 0, framedAt1p5 = null, distAt = {};
  for (let i = 0; i <= 600; i++) {
    const t = i / 60, sep = t >= 2;
    const baseY = 100000 + 1500 * t;
    const s1y = baseY - (sep ? 18 * (t - 2) + 6 * (t - 2) ** 2 : 0);
    const s2y = baseY + (sep ? 8 * (t - 2) ** 2 : 0);
    L.falcon.position.set(0, s1y, 0);
    L.s2.position.set(0, s2y - s1y, 0);
    L.falcon.updateMatrixWorld(true);
    Cam.apply(T, L, cam, { trackPos: new T.Vector3(0, baseY + 30, 0), t, sep,
      camNowMs: i * 1000 / 60, followCore: 'centre' });
    maxMult = Math.max(maxMult, Cam.sepDebug229().mult);
    if (Math.abs(t - 3.5) < 1 / 120) {
      cam.updateMatrixWorld(true);
      const ndc = p => p.clone().project(cam);
      const cap = ndc(new T.Vector3(0, s2y + 20.3, 0));   // capsule centre
      const bst = ndc(new T.Vector3(0, s1y + 22.25, 0));  // booster centre
      framedAt1p5 = { cap, bst };
    }
    if (Math.abs(t - 1) < 1 / 120) distAt.before = cam.position.distanceTo(tgtOf());
    if (Math.abs(t - 9) < 1 / 120) distAt.after = cam.position.distanceTo(tgtOf());
  }
  assert.ok(maxMult <= 1.001, `no widening pulse, max mult ${maxMult} (owner 275 log: 17->100 m made capsule disappear)`);
  assert.ok(framedAt1p5, 'sampled at sep+1.5 s');
  assert.ok(Math.abs(framedAt1p5.cap.x) < 1 && Math.abs(framedAt1p5.cap.y) < 1 && framedAt1p5.cap.z < 1,
    `capsule inside chosen frame at sep+1.5 s, ndc ${framedAt1p5.cap.toArray()} (booster leaves by physics)`);
  near(distAt.before, 17, 0.01, 'chosen dragon distance before sep');
  near(distAt.after, 17, 0.5, 'back to chosen dragon distance after blend');
  assert.equal(Cam.debug().dist, 17, 'chosen dist never rewritten');
  Cam.reset();
});

/* ---------- apply(): side cores, trunk, follow switch ---------- */

test('sep229c side-core sep in booster view: blend runs, no step, chosen view persists', () => {
  Cam.reset(); Cam.set('booster'); Cam.drag(-80, 30);
  const chosen = Cam.debug();
  const L = makeL(), cam = makeCam(), scene = new T.Group();
  scene.add(L.falcon);
  let prevTgt = null, maxExtra = 0, sawSide = false;
  for (let i = 0; i <= 420; i++) {
    const t = i / 60, sideSep = t >= 2;
    const baseY = 60000 + 1200 * t;
    L.falcon.position.set(0, baseY, 0);
    if (sideSep && L.heavyAnchors['side-left'].parent === L.falcon) {
      for (const id of ['side-left', 'side-right']) {
        const a = L.heavyAnchors[id];
        const wp = a.getWorldPosition(new T.Vector3());
        scene.attach(a); a.position.copy(wp);
      }
    }
    if (sideSep) {
      const d = t - 2;
      L.heavyAnchors['side-left'].position.set(-3.66 - 6 * d, baseY - 10 * d - 4 * d * d, 0);
      L.heavyAnchors['side-right'].position.set(3.66 + 6 * d, baseY - 10 * d - 4 * d * d, 0);
    }
    scene.updateMatrixWorld(true);
    Cam.apply(T, L, cam, { trackPos: new T.Vector3(0, baseY + 30, 0), t, sideSep,
      camNowMs: i * 1000 / 60, followCore: 'side-left' });
    if (Cam.sepDebug229().blendKind === 'side') sawSide = true;
    const tgt = tgtOf();
    if (prevTgt && t > 1.9 && t < 4)
      maxExtra = Math.max(maxExtra, tgt.distanceTo(prevTgt) - 1200 / 60);
    prevTgt = tgt;
  }
  assert.ok(sawSide, 'side blend ran');
  assert.ok(maxExtra < 1.5, `extra target step ${maxExtra} m/frame`);
  assert.equal(Cam.debug().yaw, chosen.yaw);
  assert.equal(Cam.debug().dist, chosen.dist);
  Cam.reset();
});

test('root281 trunk jettison in dragon view: chosen distance exact, target continuous', () => {
  Cam.reset(); Cam.set('dragon');
  const L = makeL(), cam = makeCam();
  let prevTgt = null, maxExtra = 0, sawTrunk = false, maxMult = 0;
  for (let i = 0; i <= 480; i++) {
    const t = i / 60, trunk = t >= 2;
    const baseY = 200000 + 2000 * t;
    L.falcon.position.set(0, baseY, 0);
    L.s2.position.set(0, 44.5, 0);
    L.falcon.updateMatrixWorld(true);
    Cam.apply(T, L, cam, { trackPos: new T.Vector3(0, baseY + 30, 0), t,
      returnSnap: { trunkJettisoned: trunk }, camNowMs: i * 1000 / 60, followCore: 'dragon' });
    if (Cam.sepDebug229().blendKind === 'trunk') sawTrunk = true;
    maxMult = Math.max(maxMult, Cam.sepDebug229().mult);
    const tgt = tgtOf();
    if (prevTgt && t > 1.9 && t < 4)
      maxExtra = Math.max(maxExtra, tgt.distanceTo(prevTgt) - 2000 / 60);
    prevTgt = tgt;
  }
  assert.ok(sawTrunk, 'trunk blend ran');
  assert.ok(maxMult <= 1.001, `no widening pulse for trunk, max mult ${maxMult}`);
  assert.ok(maxExtra < 1.5, `extra target step ${maxExtra} m/frame`);
  Cam.reset();
});

test('sep229c followCore switch (centre -> side-left) blends instead of stepping 3.66 m', () => {
  Cam.reset(); Cam.set('booster');
  const L = makeL(), cam = makeCam();
  let prevTgt = null, maxStep = 0, sawFollow = false;
  for (let i = 0; i <= 480; i++) {
    const t = i / 60;
    L.falcon.position.set(0, 50000, 0);
    L.falcon.updateMatrixWorld(true);
    Cam.apply(T, L, cam, { trackPos: new T.Vector3(0, 50030, 0), t,
      camNowMs: i * 1000 / 60, followCore: t >= 2 ? 'side-left' : 'centre' });
    if (Cam.sepDebug229().blendKind === 'follow') sawFollow = true;
    const tgt = tgtOf();
    if (prevTgt && t > 1.9) maxStep = Math.max(maxStep, tgt.distanceTo(prevTgt));
    prevTgt = tgt;
  }
  assert.ok(sawFollow, 'follow blend ran');
  assert.ok(maxStep < 0.6, `max target step ${maxStep} m/frame (rigid was 3.66 m)`);
  near(tgtOf().x, -3.66, 0.6, 'settled near the side core (midpoint pull faded)');
  Cam.reset();
});

/* ---------- forced switch, stall, eye tap, up ---------- */

test('sep229c forced ground->chase at separation glides from the ground pose', () => {
  Cam.reset();
  const L = makeL(), cam = makeCam();
  // Ground frames: surface camera 900 m from the ship.
  for (let i = 0; i < 60; i++) {
    const t = i / 60, baseY = 80000 + 1500 * t;
    L.falcon.position.set(0, baseY, 0); L.falcon.updateMatrixWorld(true);
    cam.position.set(900, baseY + 30, 0);
    assert.equal(Cam.apply(T, L, cam, { trackPos: new T.Vector3(0, baseY + 30, 0),
      t, camNowMs: i * 1000 / 60 }), false);
  }
  const groundPos = cam.position.clone();
  Cam.set('chase'); // app forces chase at separation
  let firstPos = null, glideSeen = false;
  for (let i = 60; i <= 480; i++) {
    const t = i / 60, baseY = 80000 + 1500 * t;
    L.falcon.position.set(0, baseY, 0);
    L.s2.position.set(0, 44.5 + 10 * (t - 1) ** 2, 0);
    L.falcon.updateMatrixWorld(true);
    Cam.apply(T, L, cam, { trackPos: new T.Vector3(0, baseY + 56, 0), t, sep: true,
      camNowMs: i * 1000 / 60, followCore: 'centre' });
    if (firstPos === null) firstPos = cam.position.clone();
    if (Cam.sepDebug229().glide) glideSeen = true;
  }
  assert.ok(glideSeen, 'glide ran');
  const jump = firstPos.distanceTo(groundPos);
  assert.ok(jump < 220, `first chase frame moved ${jump} m from ground pose (rigid ~600+ m)`);
  near(cam.position.distanceTo(tgtOf()), 215, 20, 'settled at chosen chase distance');
  assert.equal(Cam.sepDebug229().glide, false, 'glide converged');
  Cam.reset();
});

test('sep229c stall during separation: blend does not skip, correction is capped', () => {
  Cam.reset(); Cam.set('dragon');
  const L = makeL(), cam = makeCam();
  let prevTgt = null, stallStep = null, blendAfterStall = null;
  for (let i = 0; i <= 240; i++) {
    const t = i / 60, sep = t >= 2;
    const baseY = 100000 + 1500 * t;
    L.falcon.position.set(0, baseY - (sep ? 20 * (t - 2) : 0), 0);
    L.s2.position.set(0, 44.5 + (sep ? 20 * (t - 2) : 0), 0);
    L.falcon.updateMatrixWorld(true);
    // 5 s stall (real + sim) right at separation frame i=121.
    const nowMs = i * 1000 / 60 + (i >= 121 ? 5000 : 0);
    const simT = t + (i >= 121 ? 5 : 0);
    Cam.apply(T, L, cam, { trackPos: new T.Vector3(0, baseY + 30, 0), t: simT, sep,
      camNowMs: nowMs, followCore: 'centre' });
    const tgt = tgtOf();
    if (i === 121) {
      stallStep = tgt.distanceTo(prevTgt) - 1500 * (1 / 60 + 5); // beyond ship motion
      blendAfterStall = Cam.sepDebug229().blendU;
    }
    prevTgt = tgt;
  }
  assert.ok(stallStep < 13, `stall-frame extra target move ${stallStep} m (capped, not skipped)`);
  assert.ok(blendAfterStall !== null && blendAfterStall < 0.2,
    `blend progressed only ${blendAfterStall} through the stall (not skipped to done)`);
  Cam.reset();
});

test('sep229c plain eye tap still switches exactly; drag/zoom stay immediate', () => {
  Cam.reset(); Cam.set('top');
  const L = makeL(), cam = makeCam();
  const st = { trackPos: new T.Vector3(0, 500, 0), t: 60, camNowMs: 1000 };
  Cam.apply(T, L, cam, st);
  near(cam.position.distanceTo(st.trackPos), 135, 1e-6, 'top exact');
  Cam.cycle(); // bottom, a chosen switch: exact, no glide
  st.camNowMs += 16.7; st.t += 1 / 60;
  Cam.apply(T, L, cam, st);
  assert.equal(Cam.mode(), 'bottom');
  near(cam.position.distanceTo(tgtOf()), 130, 1e-6, 'bottom exact after eye tap');
  assert.equal(Cam.sepDebug229().glide, false);
  Cam.set('chase');
  st.camNowMs += 16.7; st.t += 1 / 60;
  Cam.apply(T, L, cam, st);
  Cam.zoomWheel(-693); // halve distance
  st.camNowMs += 16.7; st.t += 1 / 60;
  Cam.apply(T, L, cam, st);
  near(cam.position.distanceTo(tgtOf()), 107.5, 1.0, 'zoom immediate, not damped');
  Cam.reset();
});

test('sep229c camera up cannot snap roll in one frame (rate limit 3 rad/s)', () => {
  Cam.reset(); Cam.set('chase');
  const L = makeL(), cam = makeCam();
  const st = { trackPos: new T.Vector3(0, 5000, 0), t: 100, camNowMs: 0 };
  Cam.apply(T, L, cam, st);
  const up0 = cam.up.clone().normalize();
  Cam.drag(0, 100000); // pitch to the pole limit in one drag
  st.camNowMs += 1000 / 60; st.t += 1 / 60;
  Cam.apply(T, L, cam, st);
  const ang = up0.angleTo(cam.up.clone().normalize());
  assert.ok(ang <= 3.0 / 60 + 0.002, `up rotated ${ang} rad in one frame (limit 0.05)`);
  assert.ok(cam.up.toArray().every(Number.isFinite), 'up finite at pole');
  Cam.reset();
});
