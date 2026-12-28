import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;
const read = n => readFileSync(new URL('../' + n, import.meta.url), 'utf8');

test('240 batch1: no fetch of unshipped GPU approval marker', () => {
  const src = read('lunx-assets.js');
  assert.doesNotMatch(src, /fetch\(base\+'v60-gpu-release-approved\.json'/);
  assert.match(src, /pinned in-tree packages/);
  assert.match(src, /function validateGPURelease/); /* kept for a future shipped marker */
});

test('240 batch4: lunar orbit clamp explicit, 50 km floor offered', () => {
  const prop = { lunarOrbitAltKm: 10 };
  assert.equal(P.lunarOrbitTargetKm(prop), 50);
  assert.deepEqual(prop._lunarOrbitClamped,
    { requestedKm: 10, flownKm: 50,
      reason: 'guidance circular range 50-2000 km' });
  const ok = { lunarOrbitAltKm: 100 };
  assert.equal(P.lunarOrbitTargetKm(ok), 100);
  assert.equal(ok._lunarOrbitClamped, null);
  const hi = { lunarOrbitAltKm: 5000 };
  assert.equal(P.lunarOrbitTargetKm(hi), 2000);
  assert.equal(hi._lunarOrbitClamped.flownKm, 2000);
  assert.equal(P.lunarOrbitTargetKm({ lunarOrbitAltKm: 0 }), 0);
  assert.match(read('tools/shell.html'),
    /<option value="50">Circular 50 km \(lowest guidance orbit\)<\/option>/);
  assert.doesNotMatch(read('universe-guidance.js'),
    /Math\.max\(50,Math\.min\(2000,prop\.lunarOrbitAltKm\)\)/);
});

test('240 fault batch: gate/dispose/warmup/cabin/shake guards', () => {
  const app = read('app.js'), lunx = read('lunx-model.js'),
    cam = read('universe-launch-cam.js'), lod = read('universe-scene-lod.js');
  assert.match(app, /240 hidden tab: rAF pauses on iOS/);
  assert.doesNotMatch(app, /launchState\.t>75&&launchState\.t<90/);
  assert.match(lunx, /enqueueCap240/);
  /* fix242 laneG: laneC240 intentionally replaced the 240 cabinCap
   * expression (chosen cabin keeps its reveal floor); pin current. */
  assert.match(lod, /cabinCap = cabinVisible \? Math\.max\(Math\.min\(cabinCap, 12\), 0\)/);
  assert.match(cam, /240 shake: dtSim is quantized/);
  assert.match(cam, /240 cabin shake/);
});

test('240 shake metric / root243 anchor: camera tracks desired exactly, shake owned by source pose smoothing', () => {
  const cam = read('universe-launch-cam.js');
  const ctx = { window: {}, console, setTimeout, clearTimeout };
  ctx.globalThis = ctx;
  const vm = require('node:vm');
  vm.runInNewContext(cam, ctx);
  const LC = ctx.window.UniverseLaunchCam;
  assert.ok(LC?.sepFollow229, 'sepFollow exported');
  /* Desired target steps every 0.1 s (mission step) at 300 m/s;
   * render frames variable 30-70 ms (phone fps ~21). Measure
   * displayed velocity jerk (frame-to-frame velocity change). */
  const s = { x: [0,0,0], xV: [0,0,0], VF: [0,0,0],
    prevDes: [0,0,0], seededVel: false };
  let t = 0, prevX = 0, prevV = null, maxJerk = 0, dts = [0.033,0.071,0.041,0.058,0.037,0.066];
  for (let i = 0; i < 240; i++) {
    const dt = dts[i % dts.length]; t += dt;
    const desired = [Math.floor(t / 0.1) * 30, 0, 0];
    LC.sepFollow229(s, desired, dt, dt, dt, 24);
    const v = (s.x[0] - prevX) / dt; prevX = s.x[0];
    if (prevV !== null && i > 30)
      maxJerk = Math.max(maxJerk, Math.abs(v - prevV));
    prevV = v;
  }
  /* root243: the camera no longer smooths ship motion (that lagged
   * the ship by hundreds of metres in ascent); it is anchored to
   * the desired target exactly. Shake smoothing lives at the
   * source (_poseSmooth240 on falcon/s1/s2, pinned below), so the
   * desired target the camera receives is already smooth. */
  assert.ok(Math.abs(s.x[0] - Math.floor(t / 0.1) * 30) < 1e-9,
    'anchored follow tracks desired target exactly, zero lag');
});

test('240 spacecraft pose jitter: stepped snapshot smoothed, no random motion', () => {
  const app = read('app.js');
  assert.match(app, /root253 full-flight smoothness/);
  assert.match(app, /_poseSmooth240\(L\.falcon,snap\.t\)/);
  assert.match(app, /_poseSmooth240\(L\.s1,snap\.t\);_poseSmooth240\(L\.s2,snap\.t\)/);
  /* Metric: desired pose steps 30 m every 0.1 s (mission step at
   * 300 m/s); raw displayed velocity alternates 0 / ~900 m/s.
   * The spring (same equations as _poseSmooth240) must keep
   * frame-to-frame velocity change bounded and track the mean. */
  let pos = 0, vel = 0, prevDes = 0, seeded = false, t = 0;
  let prevX = 0, prevV = null, maxJerk = 0, rawMaxJerk = 0, prevRawV = null, prevRawX = 0;
  const dts = [0.033,0.071,0.041,0.058,0.037,0.066];
  for (let i = 0; i < 240; i++) {
    const dt = dts[i % dts.length]; t += dt;
    const des = Math.floor(t / 0.1) * 30;
    const velDes = (des - prevDes) / dt; prevDes = des;
    if (!seeded) { vel = velDes; seeded = true; }
    else vel += (velDes - vel) * (1 - Math.exp(-dt / 0.12));
    const tau = 0.09, u = dt / tau, E = Math.exp(-u);
    const xPred = pos + vel * dt;
    pos = xPred + (des - xPred) * (1 - E * (1 + u));
    const v = (pos - prevX) / dt; prevX = pos;
    const rawV = (des - prevRawX) / dt; prevRawX = des;
    if (prevV !== null && i > 30) {
      maxJerk = Math.max(maxJerk, Math.abs(v - prevV));
      rawMaxJerk = Math.max(rawMaxJerk, Math.abs(rawV - prevRawV));
    }
    prevV = v; prevRawV = rawV;
  }
  assert.ok(rawMaxJerk > 400, `raw stepped jerk ${rawMaxJerk.toFixed(0)}`);
  assert.ok(maxJerk < rawMaxJerk / 3,
    `smoothed jerk ${maxJerk.toFixed(1)} vs raw ${rawMaxJerk.toFixed(0)}`);
  assert.ok(Math.abs(pos - Math.floor(t / 0.1) * 30) < 60, 'tracks mean pose');
});

test('240 batch5: atlas/night not blocked by fps quality tier, ship-altitude anticipation', () => {
  const ce = read('universe-continuous-earth.js');
  assert.doesNotMatch(ce, /promoteAtlas[\s\S]{0,400}quality\(\)\?\.name==='low'/);
  assert.match(ce, /admitH=Math\.max\(h,Number\.isFinite\(shipH\)\?shipH:0\)/);
  assert.match(read('app.js'), /updateAltitude\(_h,S\.clock\.simMs,st\?\.snap\?\.altitude\)/);
});
