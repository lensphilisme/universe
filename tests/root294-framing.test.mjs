/* root294 — Dragon framing after Dragon separation (root293 Heavy
 * Earth T+10:40: dragon view 17 m, Dragon absent, only the cropped
 * stage cylinder top-right).
 *
 * Root cause: the dragon-view target was forced to the stack anchor
 * s2+20.3 m whenever there was no returnSnap (179 one-anchor guard).
 * After dragonsep (SECO+120 s) the authored V26_Dragon_separation
 * clip translates the Crew_Dragon node (+6,+20,0) m over 6 s
 * (verified in the falcon-v60 GLB animation channels) while s2Sep
 * drifts stage 2 away, so the anchor stayed with the departing
 * stage and the capsule centre ended ~21 m from the framed target
 * at a chosen distance of 17 m — out of frame entirely.
 *
 * Fix (universe-launch-cam.js): from st.dragonSepT the dragon target
 * is the real capsule centre (returnVisual body = Exterior node
 * under the clip's Crew_Dragon node), bounded to 60 m of the stack
 * anchor so a stale anchor still falls back. Attached framing,
 * returnSnap framing, chosen yaw/pitch/dist/fov and the root281
 * no-widening-pulse rule are unchanged; the stage leaves the frame
 * by its own separation motion. */
import * as T from '../lib/three-r180/build/three.module.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import Cam from '../universe-launch-cam.js';

const near = (a, e, tol, msg) =>
  assert.ok(Math.abs(a - e) <= tol, `${msg || ''} ${a} !~= ${e} (tol ${tol})`);

/* s2 anchor at (0,1000,0), axis +Y. Attached capsule centre is the
 * stack anchor s2+(0,20.3,0). The separation clip then displaces
 * the capsule centre by (6f,20f,0), f = clip fraction. */
const S2 = new T.Vector3(0, 1000, 0);
const ANCHOR = new T.Vector3(0, 1020.3, 0);
function makeScene(clipF) {
  const falcon = new T.Group();
  const s2 = new T.Group(); s2.position.copy(S2); falcon.add(s2);
  const body = new T.Group();
  body.position.set(6 * clipF, 1020.3 + 20 * clipF, 0);
  falcon.add(body); falcon.updateMatrixWorld(true);
  const L = { falcon, s1: falcon, s2, padPos: new T.Vector3(0, 0, 0),
    model: { returnVisual: { body, capsuleCenter: new T.Vector3(0, 0, 0) } } };
  return { L, body };
}
function makeCam() { return new T.PerspectiveCamera(60, 375 / 640, 0.3, 12000); }
const tgtOf = () => new T.Vector3(...Cam.debug().lastTarget);
function settle(L, cam, st, frames = 40) {
  for (let i = 0; i < frames; i++) {
    st.camNowMs += 50;
    assert.equal(Cam.apply(T, L, cam, st), true);
  }
}
function ndc(cam, p) {
  cam.updateMatrixWorld(true);
  return p.clone().project(cam);
}

test('root294 attached / pre-separation: stack anchor still wins (179 pin preserved)', () => {
  Cam.reset(); Cam.set('dragon');
  const cam = makeCam();
  // Clip displacement already present in the body but separation has
  // not begun (t < dragonSepT): framing must not change.
  const { L } = makeScene(1);
  const st = { trackPos: ANCHOR.clone(), t: 633.9, sep: true,
    followCore: 'dragon', dragonSepT: 634, camNowMs: 1000 };
  settle(L, cam, st);
  near(tgtOf().distanceTo(ANCHOR), 0, 0.01, 'pre-sep target is s2+20.3 anchor');
  // No dragonSepT at all (ascent/SECO): same anchor.
  Cam.reset(); Cam.set('dragon');
  const st2 = { trackPos: ANCHOR.clone(), t: 538, sep: true,
    followCore: 'dragon', camNowMs: 1000 };
  settle(L, cam, st2);
  near(tgtOf().distanceTo(ANCHOR), 0, 0.01, 'no dragonSepT: anchor wins');
  Cam.reset();
});

test('root294 dragon-coast: target follows real capsule centre through the clip, exact 17 m, no pulse', () => {
  Cam.reset(); Cam.set('dragon');
  assert.equal(Cam.debug().dist, 17, 'chosen dragon distance 17 m');
  const cam = makeCam();
  let now = 1000;
  // Attached frame at SECO-like state, then separation age 0..7 s
  // (clip fraction age/6 capped at 1, as clipFractions poses it).
  for (const age of [-1, 0, 1, 2, 3, 4, 5, 6, 7]) {
    const f = Math.min(1, Math.max(0, age / 6));
    const { L, body } = makeScene(f);
    const st = { trackPos: ANCHOR.clone(), t: 634 + age, sep: true,
      followCore: 'dragon', dragonSepT: 634, camNowMs: now };
    settle(L, cam, st, 30); now = st.camNowMs;
    const capsule = body.position.clone();
    if (age < 0) {
      near(tgtOf().distanceTo(ANCHOR), 0, 0.05, 'attached target on anchor');
    } else {
      near(tgtOf().distanceTo(capsule), 0, 0.05,
        `age ${age}s target on capsule centre, not departing stage`);
      const n = ndc(cam, capsule);
      near(n.x, 0, 0.02, `age ${age}s capsule NDC x centred`);
      near(n.y, 0, 0.02, `age ${age}s capsule NDC y centred`);
    }
    near(cam.position.distanceTo(tgtOf()), 17, 1e-6,
      `age ${age}s camera at exact chosen 17 m (no widening pulse)`);
    const sep = Cam.sepDebug229();
    near(sep.effDistM, 17, 1e-9, `age ${age}s effective distance stays chosen`);
    near(sep.chosenDistM, 17, 1e-9, 'chosen distance never rewritten');
  }
  // At clip completion the stage anchor is ~21 m from the framed
  // capsule centre: the departing stage leaves the chosen frame by
  // its own motion, the Dragon does not.
  const { L, body } = makeScene(1);
  const st = { trackPos: ANCHOR.clone(), t: 641, sep: true,
    followCore: 'dragon', dragonSepT: 634, camNowMs: now };
  settle(L, cam, st);
  near(tgtOf().distanceTo(ANCHOR), Math.hypot(6, 20), 0.05,
    'stage anchor displaced full clip offset from framed capsule');
  near(tgtOf().distanceTo(body.position), 0, 0.05, 'capsule centred at T+641 geometry');
  Cam.reset();
});

test('root294 stale capsule anchor after separation still falls back to stack anchor', () => {
  Cam.reset(); Cam.set('dragon');
  const cam = makeCam();
  const { L, body } = makeScene(1);
  body.position.set(5000, 1020.3, 0); // stale/destination body, km away
  L.falcon.updateMatrixWorld(true);
  const st = { trackPos: ANCHOR.clone(), t: 641, sep: true,
    followCore: 'dragon', dragonSepT: 634, camNowMs: 1000 };
  settle(L, cam, st);
  near(tgtOf().distanceTo(ANCHOR), 0, 0.01,
    'capsule centre >60 m from anchor rejected, stack anchor framed');
  Cam.reset();
});

test('root294 returnSnap framing unchanged (root286 canopy path untouched)', () => {
  Cam.reset(); Cam.set('dragon');
  const cam = makeCam();
  const { L, body } = makeScene(0);
  body.position.set(0, 1000, 0); // return visual aligns centre on s2 origin
  L.falcon.updateMatrixWorld(true);
  const st = { trackPos: S2.clone(), t: 900, sep: true, followCore: 'dragon',
    dragonSepT: 634, returnSnap: { phase: 'main' }, camNowMs: 1000 };
  settle(L, cam, st);
  near(tgtOf().distanceTo(S2), 0, 0.05, 'return target stays capsule centre on s2 origin');
  Cam.reset();
});
