import * as T from '../lib/three-r180/build/three.module.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Cam from '../universe-launch-cam.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const near = (a, e, tol, msg) => assert.ok(Math.abs(a - e) <= tol, `${msg || ''} ${a} !~= ${e}`);
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1,
  (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) /
  (Math.hypot(...a) * Math.hypot(...b)))));

/* ---------- all stops preserved at handoff ---------- */

test('114 handoffStops: every stop crosses with its own yaw/pitch/dist/fov', () => {
  const views = {
    top: { yaw: 1.1, pitch: 1.35, dist: 170, fov: 50 },
    bottom: { yaw: -0.4, pitch: -1.35, dist: 130, fov: 62 },
    chase: { yaw: 3.0, pitch: 0.18, dist: 300, fov: 60 },
    orbit: { yaw: 0.7, pitch: 0.42, dist: 320, fov: 44 },
    booster: { yaw: -1.2, pitch: 0.3, dist: 125, fov: 58 },
    dragon: { yaw: 0.2, pitch: 0.1, dist: 7, fov: 66 },
    cutaway: { yaw: 0.7, pitch: 0.18, dist: 110, fov: 60 }, /*162*/
    cabin: { yaw: 0.3, pitch: -0.2, dist: 0, fov: 35 },
    screens: { yaw: -0.1, pitch: 0.05, dist: 0, fov: 55 },
    'window-fwd': { yaw: 0.9, pitch: 0.4, dist: 0, fov: 70 },
    'window-side': { yaw: -0.9, pitch: -0.4, dist: 0, fov: 28 },
  };
  for (const mode of ['ground', ...Object.keys(views)]) {
    const hv = Cam.handoffStops(mode, views, { yaw: 0.5, pitch: 0.12, fov: 74 });
    assert.equal(hv.eyeStop, mode === 'ground' ? 'observer' : mode, mode + ' stays current');
    for (const m of Cam.DESTINATION_EXTERNAL_VIEWS) {
      const o = hv.eyeOrbits[m];
      near(o.yaw, views[m].yaw, 1e-12, m + ' yaw');
      near(o.pitch, views[m].pitch, 1e-12, m + ' pitch');
      near(o.zoom * 24.25, views[m].dist, 1e-9, m + ' distance metres preserved');
      near(o.fov, views[m].fov, 1e-12, m + ' fov preserved');
    }
    for (const m of Cam.CABIN_VIEWS) {
      const o = hv.cabinOrbits[m];
      near(o.yaw, views[m].yaw, 1e-12, m + ' head yaw');
      near(o.pitch, views[m].pitch, 1e-12, m + ' head pitch');
      near(o.zoom * Cam.DEFAULTS[m].fov, views[m].fov, 1e-9, m + ' fov preserved');
    }
    near(hv.lookOrbit.yaw, 0.5, 1e-12, 'observer yaw');
    near(hv.lookOrbit.zoom * 60, 74, 1e-9, 'observer fov preserved');
    // Aliases are the current stop's own objects: eye/drag/render
    // share one state object, stops are distinct objects.
    if (Cam.isDestinationExternal(mode)) assert.equal(hv.cameraOrbit, hv.eyeOrbits[mode]);
    if (Cam.CABIN_VIEWS.includes(mode)) assert.equal(hv.cabinOrbit, hv.cabinOrbits[mode]);
    assert.notEqual(hv.eyeOrbits.top, hv.eyeOrbits.dragon);
    assert.notEqual(hv.cabinOrbits.cabin, hv.cabinOrbits.screens);
    assert.equal(hv.chase, mode !== 'ground', mode + ' chase flag');
    assert.equal(hv.cabinView, Cam.CABIN_VIEWS.includes(mode), mode + ' cabin flag');
  }
  // Non-finite / missing stop state falls back to defaults, never NaN.
  const bad = Cam.handoffStops('dragon', { dragon: { yaw: Infinity, pitch: NaN, dist: -5, fov: 0 } }, {});
  assert.ok(Number.isFinite(bad.cameraOrbit.yaw + bad.cameraOrbit.pitch + bad.cameraOrbit.zoom + bad.cameraOrbit.fov));
});

test('114 eye cycle: launch order, all 12 stops, kit skips cabin only', () => { /*162 cutaway*/
  assert.deepEqual(Cam.DESTINATION_VIEWS,
    ['observer', 'top', 'bottom', 'chase', 'orbit', 'booster', 'dragon',
     'cutaway', 'cabin', 'screens', 'window-fwd', 'window-side']);
  let cur = 'observer'; const seen = [];
  for (let i = 0; i < 12; i++) { cur = Cam.destinationEyeNext(cur); seen.push(cur); }
  assert.deepEqual(seen, [...Cam.DESTINATION_VIEWS.slice(1), 'observer']);
  // Kit-attached cycle as wired in app.js: cabin stops skipped,
  // every external stop + observer still reachable.
  cur = 'observer'; const kit = [];
  for (let i = 0; i < 8; i++) { /*162 cutaway external reachable with kit*/
    let nxt = Cam.destinationEyeNext(cur), guard = 0;
    while (Cam.CABIN_VIEWS.includes(nxt) && guard++ < 12) nxt = Cam.destinationEyeNext(nxt);
    kit.push(nxt); cur = nxt;
  }
  assert.deepEqual(kit, ['top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway', 'observer']);
  assert.match(app, /while\(LC\?\.CABIN_VIEWS\.includes\(nxt\)/);
});

/* ---------- parallel transport roll / nose-up pole ---------- */

test('114 chaseFrame: seed equals nose x up basis, continuous through nose-up and nose-down', () => {
  const out = { side: [0, 0, 0], up: [0, 0, 0], nose: [0, 0, 0] };
  // Seed equivalence away from the pole.
  Cam.chaseFrameInto({}, [1, 0, 0], [0, 1, 0], out, 'vehicle');
  assert.deepEqual(out.side.map(v => +v.toFixed(12)), [0, 0, 1]); // nose x up
  near(angle(out.up, [0, 1, 0]), 0, 1e-12, 'seed frame up = radial up');
  for (const sgn of [1, -1]) {
    const state = {};
    let prevSide = null, prevUp = null, maxJump = 0;
    for (let i = 0; i <= 720; i++) {
      const a = sgn * i / 720 * Math.PI; // nose sweeps through +up to -up (or reverse)
      const nose = [Math.sin(a), Math.cos(a), 0];
      Cam.chaseFrameInto(state, nose, [0, 1, 0], out, 'vehicle');
      assert.ok(out.side.every(Number.isFinite) && out.up.every(Number.isFinite), 'finite at ' + a);
      near(Math.hypot(...out.side), 1, 1e-12, 'side unit');
      near(out.side[0] * nose[0] + out.side[1] * nose[1] + out.side[2] * nose[2], 0, 1e-12, 'side perp nose');
      if (prevSide) maxJump = Math.max(maxJump, angle(out.side, prevSide), angle(out.up, prevUp));
      prevSide = out.side.slice(); prevUp = out.up.slice();
    }
    // One 0.25-degree nose step moves the frame by at most that
    // step: no 180-degree side flip at the pole (old cross basis).
    assert.ok(maxJump < 0.01, 'max frame jump rad ' + maxJump);
  }
  // Exact pole seed + antipodal jump stay defined and finite.
  const s2 = {};
  Cam.chaseFrameInto(s2, [0, 1, 0], [0, 1, 0], out, 'vehicle');
  assert.ok(out.side.every(Number.isFinite));
  const sideBefore = out.side.slice();
  Cam.chaseFrameInto(s2, [0, -1, 0], [0, 1, 0], out, 'vehicle');
  assert.ok(out.side.every(Number.isFinite) && out.up.every(Number.isFinite));
  near(angle(out.side, sideBefore), 0, 1e-9, 'antipodal nose jump keeps side');
  // Identity is continuity: same object continues, new object reseeds.
  const s3 = {};
  Cam.chaseFrameInto(s3, [1, 0, 0], [0, 1, 0], out, 'vehicle');
  const seeded = out.side.slice();
  Cam.chaseFrameInto(s3, [0, 1, 0], [0, 1, 0], out, 'vehicle');
  near(angle(out.side, seeded), 0, 1e-9, 'transported side through pole');
  Cam.chaseFrameInto({}, [0, 1, 0], [0, 1, 0], out, 'vehicle');
  assert.ok(angle(out.side, seeded) > 0.1, 'fresh state reseeds deterministically');
});

/* ---------- drag pose pole handling ---------- */

test('114 orbitPose: pitch 360 loop continuous, pole yaw rolls, distance exact', () => {
  const base = [20.6, 8, 10], baseLen = Math.hypot(...base);
  const st = {}, pos = [0, 0, 0], up = [0, 0, 0];
  let prev = null, prevUp = null, maxJump = 0, first = null, firstUp = null;
  for (let i = 0; i <= 720; i++) {
    const pitch = i / 720 * Math.PI * 2;
    Cam.orbitPoseInto(st, base, [0, 1, 0], 0.7, pitch, 2.5, pos, up);
    near(Math.hypot(...pos), baseLen * 2.5, 1e-9, 'distance = base * zoom at pitch ' + pitch);
    assert.ok(pos.every(Number.isFinite) && up.every(Number.isFinite));
    // Camera up never parallel to view direction: lookAt pole-free.
    assert.ok(angle(pos, up) > 0.5 && angle(pos, up) < Math.PI - 0.5, 'up not parallel at ' + pitch);
    if (prev) maxJump = Math.max(maxJump, angle(pos, prev), angle(up, prevUp));
    if (!first) { first = pos.slice(); firstUp = up.slice(); }
    prev = pos.slice(); prevUp = up.slice();
  }
  assert.ok(maxJump < 0.01, 'pitch loop max jump ' + maxJump);
  near(angle(pos, first), 0, 1e-9, '360 pitch loop identity (pos)');
  near(angle(up, firstUp), 0, 1e-9, '360 pitch loop identity (up)');
  // At the pitch pole (offset parallel radial up) yaw is roll:
  // position fixed, up rotates with yaw instead of being dropped.
  const polePitch = Math.acos(8 / baseLen); // pitch that puts offset on +up
  const p1 = [0, 0, 0], u1 = [0, 0, 0], p2 = [0, 0, 0], u2 = [0, 0, 0];
  Cam.orbitPoseInto({}, base, [0, 1, 0], 0, polePitch, 1, p1, u1);
  Cam.orbitPoseInto({}, base, [0, 1, 0], 1.0, polePitch, 1, p2, u2);
  near(angle(p1, [0, 1, 0]), 0, 1e-9, 'offset on pole');
  near(angle(p1, p2), 0, 1e-9, 'pole position yaw-invariant');
  assert.ok(angle(u1, u2) > 0.9, 'pole yaw rolls camera up, got ' + angle(u1, u2));
  // Non-finite drag state cannot poison the pose.
  Cam.orbitPoseInto({}, base, [0, 1, 0], NaN, Infinity, -3, pos, up);
  assert.ok(pos.every(Number.isFinite) && up.every(Number.isFinite));
  near(Math.hypot(...pos), baseLen, 1e-9, 'bad zoom falls back to base distance');
});

test('114 orbitSolve: round-trips orbitPose incl pole, prev yaw kept at pole', () => {
  const base = [20.6, 8, 10];
  for (const [yaw, pitch] of [[0, 0], [0.7, 0.3], [-2, 1.4], [1, 1.2], [0.5, -1.2], [2.9, 3.0], [-0.4, Math.PI]]) {
    const st = {}, pos = [0, 0, 0], up = [0, 0, 0];
    Cam.orbitPoseInto(st, base, [0, 1, 0], yaw, pitch, 2, pos, up);
    const sol = {};
    Cam.orbitSolveInto(st, pos, base, [0, 1, 0], yaw, sol);
    const pos2 = [0, 0, 0], up2 = [0, 0, 0];
    Cam.orbitPoseInto(st, base, [0, 1, 0], sol.yaw, sol.pitch, 2, pos2, up2);
    assert.ok(Math.hypot(pos[0] - pos2[0], pos[1] - pos2[1], pos[2] - pos2[2]) < 1e-9,
      `round-trip ${yaw},${pitch}`);
  }
  // Desired exactly on the pole: yaw = previous yaw (roll), finite pitch.
  const sol = {};
  Cam.orbitSolveInto({}, [0, 5, 0], base, [0, 1, 0], 1.23, sol);
  near(sol.yaw, 1.23, 1e-12, 'pole yaw preserved');
  assert.ok(Number.isFinite(sol.pitch));
  const pos = [0, 0, 0], up = [0, 0, 0];
  Cam.orbitPoseInto({}, base, [0, 1, 0], sol.yaw, sol.pitch, 1, pos, up);
  near(angle(pos, [0, 1, 0]), 0, 1e-9, 'pole solution lands on pole');
});

/* ---------- launch apply: preserved stop state, transported up ---------- */

function makeL() {
  const falcon = new T.Group(); falcon.position.set(0, 0, 0);
  const s2 = new T.Group(); s2.position.set(0, 44.5, 0); falcon.add(s2);
  return { falcon, s1: falcon, s2, padPos: new T.Vector3(0, 0, 0) };
}

test('114 launch stops: dist/fov/head preserved cycling, apply uses them', () => {
  Cam.reset();
  Cam.set('dragon'); Cam.setDist(300); Cam.drag(50, 20);
  const dragon = Cam.debug();
  Cam.set('booster'); Cam.setDist(900);
  Cam.set('cabin'); Cam.drag(80, -40); Cam.zoomPinch(1.5);
  const cabin = Cam.debug();
  Cam.set('dragon');
  near(Cam.debug().dist, 300, 1e-12, 'dragon dist not reframed');
  near(Cam.debug().yaw, dragon.yaw, 1e-12, 'dragon yaw preserved');
  Cam.set('booster'); near(Cam.debug().dist, 900, 1e-12, 'booster dist not reframed');
  Cam.set('cabin');
  near(Cam.debug().yaw, cabin.yaw, 1e-12, 'cabin head yaw preserved');
  near(Cam.debug().fov, cabin.fov, 1e-12, 'cabin fov preserved');
  // apply() renders the stop fov and a pole-safe transported up.
  Cam.set('top');
  const cam = new T.PerspectiveCamera(60, 390 / 844, 0.3, 12000);
  const st = { trackPos: new T.Vector3(0, 500, 0), t: 60, snap: { altitude: 500 } };
  assert.equal(Cam.apply(T, makeL(), cam, st), true);
  assert.equal(Cam.apply(T, makeL(), cam, st), true); // transported frame
  const look = new T.Vector3(0, 500, 0).sub(cam.position).normalize();
  assert.ok(Math.abs(look.dot(cam.up.clone().normalize())) < 1e-9, 'up perpendicular to look at top stop');
  assert.ok(cam.position.y > 500, 'top camera above vehicle');
  Cam.reset();
  const snap = Cam.viewsSnapshot();
  for (const m of Cam.DESTINATION_EXTERNAL_VIEWS) assert.ok(Number.isFinite(snap[m].dist + snap[m].fov), m);
});

test('114 transportUp: continuous through vertical look, always perpendicular', () => {
  const state = {}, up = [0, 0, 0];
  let prev = null, maxJump = 0;
  for (let i = 0; i <= 720; i++) {
    const a = i / 720 * Math.PI; // look sweeps through +Y
    const dir = [Math.sin(a), Math.cos(a), 0];
    Cam.transportUpInto(state, dir, [0, 1, 0], up, 'top');
    assert.ok(up.every(Number.isFinite));
    near(up[0] * dir[0] + up[1] * dir[1] + up[2] * dir[2], 0, 1e-12, 'up perp look');
    if (prev) maxJump = Math.max(maxJump, angle(up, prev));
    prev = up.slice();
  }
  assert.ok(maxJump < 0.01, 'transported up max jump ' + maxJump);
});

/* ---------- wiring: eye/drag/render same state ---------- */

test('114 wiring: handoff all stops, aliases, carried by reference, transported pose', () => {
  assert.match(app, /handoffStops\(_lc\.mode\(\),_lc\.viewsSnapshot\(\),\{yaw:\(typeof surfYaw!=='undefined'\?surfYaw:0\)/);
  assert.doesNotMatch(app, /surfYawT:0\),pitch:\(typeof surfPitchT/); // rendered look, not drag target
  assert.match(app, /_tf\.eyeOrbits=_hv\.eyeOrbits/);
  assert.match(app, /_tf\._camFrameKey=_hv\.eyeOrbits/);
  assert.match(app, /syncDestinationStopAliases\(craftView\)/); // render resolves current stop
  assert.match(app, /orbitPoseInto\(cv,_baseArr114,_upArr114,cv\.yaw,cv\.pitch,cv\.zoom/);
  assert.match(app, /worldCamera\.fov=cv\.fov\|\|60/);
  // Carried view: same objects, no spread copies losing transport.
  assert.match(app, /eyeOrbits:_priorView\.eyeOrbits\|\|null/);
  assert.doesNotMatch(app, /cameraOrbit:_priorView\.cameraOrbit\?\{\.\.\._priorView\.cameraOrbit\}/);
  assert.doesNotMatch(app, /_hv\.lookOrbit=\{\.\.\._hv\.lookOrbit\}/);
  assert.doesNotMatch(app, /physicalTransfer\.cameraOrbit=\{\.\.\._hv\.cameraOrbit/);
  // Pose branches: transported frame, no cross(nose,up) basis left.
  assert.ok((app.match(/_chaseFrame114\(/g) || []).length >= 4, 'frame helper + 3 branches');
  assert.doesNotMatch(app, /const side=_poseSide\.crossVectors\(nose,up\)/);
  assert.match(app, /setLength\(24\.256\)\.add\(_destOriginV\)/); // exact chase distance metres, deep-local-155
  // Drag: kind/control resolved once, finite-guarded.
  assert.match(app, /const _kind=worldCameraKind\(\),c=worldCameraControl\(\)/); /* 157 one camera */
  assert.match(app, /if\(!Number\.isFinite\(c\.yaw\)\)c\.yaw=0/);
});
