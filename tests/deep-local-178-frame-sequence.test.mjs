import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

// --- Wiring: first-frame snap (original 178) ---
const begin = app.slice(app.indexOf('function beginLaunchAtPad'));
assert.match(begin, /surfYawT=Math\.atan2\(-\(L\.padPos\.x-surfPos\.x\),-\(L\.padPos\.z-surfPos\.z\)\); surfPitchT=Math\.atan2\(16,55\);/);
assert.match(begin, /deep-local-178[\s\S]{0,600}surfYaw=surfYawT; surfPitch=surfPitchT;/,
  'actual camera yaw/pitch snap to pad framing before first live frame');
// Surface frame still renders atmosphere before surface with depth clear.
assert.ok(app.includes("worldCamera.layers.set(2);try{draw('atmosphere');}")); // 180 pass isolation
assert.ok(app.includes('renderer.clearDepth?.();'));
assert.ok(app.includes("worldCamera.layers.set(0);draw('surface');"));

// --- Wiring 1: trackPos initialised at the pad, not the origin ---
// startLaunch creates launchState with trackPos at (0,0,0); the first
// per-frame write is in the t>=0 branch (falcon.position+30). Auto-track
// arms at t>-2, so without an init it aimed at the origin at the
// viewer's feet (yaw 0, pitch clamped -0.2) through liftoff.
const start = app.slice(app.indexOf('function startLaunch()'),
  app.indexOf('function enterLaunchPad()'));
assert.ok(start.indexOf('resetSurfaceFalcon()') <
  start.indexOf('launchState.trackPos.copy'),
  'Falcon homed on the pad before trackPos init reads its position');
assert.match(start,
  /launchState\.trackPos\.copy\(assetL\.falcon\?\.position\|\|assetL\.padPos\);launchState\.trackPos\.y\+=30;/,
  'trackPos starts at falcon/pad position +30 m, matching the t>=0 write');

// --- Wiring 2: one ground auto-track, ascent and return/abort ---
const helper = app.slice(app.indexOf('function lcGroundAutoTrack(st){'),
  app.indexOf('function updateLaunch(dt){'));
assert.match(helper, /performance\.now\(\)-lcUserLookT<=2600\)return;/,
  'user drag suppresses auto-track for 2.6 s');
assert.match(helper, /surfYawT=yw;surfPitchT=Math\.max\(-0\.2,Math\.min\(1\.52,/,
  'helper writes only the ground drag targets (chosen view stays chosen)');
assert.ok(app.includes('if(t>-2)lcGroundAutoTrack(st);'),
  'ascent auto-track arms at T-2 on the now-valid trackPos');
// Return/abort: the st.done branch updates trackPos from the capsule;
// the ground targets must follow in that same branch.
const doneBranch = app.slice(app.indexOf('} else if(st&&st.done){'));
const retTrack = doneBranch.indexOf('st.trackPos.copy(L.s2.position);');
assert.ok(retTrack > 0, 'return branch updates trackPos from capsule');
assert.ok(doneBranch.indexOf('if(st.returnMission){') < retTrack,
  'capsule trackPos write is inside the return mission');
assert.match(doneBranch.slice(retTrack, retTrack + 500), /lcGroundAutoTrack\(st\);/,
  'return/abort ground view tracks the falling capsule, not frozen ascent bearing');

// --- Wiring 3: surface-chrome must not undo the pad snap ---
const chrome = app.slice(app.indexOf("{name:'surface-chrome'"),
  app.indexOf("{name:'surface-finish'"));
assert.match(chrome,
  /if\(!\(S\.flight\?\.launchActive\|\|\(typeof launchState!=='undefined'&&launchState\)\|\|\(typeof lcPending!=='undefined'&&lcPending\)\)\)\{surfYaw=surfYawT=/,
  'chrome entry view guarded while a launch is active/preparing');
assert.match(chrome, /cfg\.startYaw==null\?cfg\.sunYaw\+2\.4:cfg\.startYaw/,
  'normal Observation/surface entry view unchanged');

// --- Geometry model: real trackPos sequence, T-10..T+3 ---
// Owner 177 geometry: camera eye at origin (0,1,0), pad EARTH_PAD
// (16,-34) = 37.6 m away, FOV 74. Falcon base sits on padPos
// (padY+1.7; padY~0 here). trackPos init = falcon+30 at startLaunch,
// untouched during the count, then falcon.position+30 each frame t>=0.
// Auto-track writes targets only when t>-2; actual yaw/pitch damp at
// the real 4.2/s surface rate. This replaces the old model, which
// assumed target pitch from altitude+30 even before liftoff and never
// modelled the origin trackPos that caused the dive.
const eye = { x: 0, y: 1, z: 0 };
const padPos = { x: 16, y: 1.7, z: -34 };
const bearing = Math.atan2(-(padPos.x - eye.x), -(padPos.z - eye.z));
const halfFov = 74 / 2 * Math.PI / 180;
const dampK = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Mirror of lcGroundAutoTrack target math.
const trackTargets = (trackPos, yawT) => {
  const dvx = trackPos.x - eye.x, dvy = trackPos.y - eye.y, dvz = trackPos.z - eye.z;
  const dh = Math.hypot(dvx, dvz);
  let yw = Math.atan2(-dvx, -dvz);
  while (yw - yawT > Math.PI) yw -= Math.PI * 2;
  while (yw - yawT < -Math.PI) yw += Math.PI * 2;
  return { yawT: yw, pitchT: Math.max(-0.2, Math.min(1.35, Math.atan2(dvy, Math.max(0.01, dh)))) };
};

{
  // Sensitivity: the pre-fix origin trackPos really did dive.
  const old = trackTargets({ x: 0, y: 0, z: 0 }, bearing);
  assert.equal(old.pitchT, -0.2, 'old origin trackPos clamped pitch to -0.2 (ground at feet)');
  assert.ok(Math.abs(wrap(old.yawT - bearing)) > 0.4, 'old origin trackPos swung yaw off the pad');
}

{
  const trackPos = { x: padPos.x, y: padPos.y + 30, z: padPos.z }; // startLaunch init
  let yaw = bearing, pitch = 0.14;       // beginLaunchAtPad snap (actual)
  let yawT = bearing, pitchT = 0.14;     // drag targets
  let prevPitch = pitch;
  for (let t = -10; t <= 3; t += 1 / 30) {
    if (t >= 0) { // first per-frame write: falcon.position+30, alt ~1.5t^2 early
      trackPos.x = padPos.x; trackPos.z = padPos.z;
      trackPos.y = padPos.y + 1.5 * t * t + 30;
    }
    if (t > -2) ({ yawT, pitchT } = trackTargets(trackPos, yawT)); // auto-track arms
    const k = dampK(4.2, 1 / 30);
    yaw += wrap(yawT - yaw) * k; pitch += (pitchT - pitch) * k;
    assert.ok(Math.abs(wrap(yaw - bearing)) < 0.01,
      `t=${t.toFixed(2)} pad centred in yaw (no dive to origin)`);
    assert.ok(pitch >= 0.14 - 1e-9 && pitch >= prevPitch - 1e-9,
      `t=${t.toFixed(2)} pitch never dives below pad framing, got ${pitch.toFixed(3)}`);
    prevPitch = pitch;
    if (t < -2) { // count: pad base + mid-stack inside frame, ground visible
      const baseAng = Math.atan2(0 - eye.y, 37.6), midAng = Math.atan2(35 - eye.y, 37.6);
      assert.ok(Math.abs(baseAng - pitch) < halfFov, 'pad base in frame (ground visible)');
      assert.ok(Math.abs(midAng - pitch) < halfFov, 'mid-stack in frame');
    }
  }
  // T+3 (owner liftoff screenshot): whole vehicle in frame, plume base
  // below centre — vehicle cannot be out of frame while plumes draw.
  const alt3 = 13.5;
  const base = Math.atan2(alt3 + padPos.y - eye.y, 37.6);
  const top = Math.atan2(alt3 + 70 - eye.y, 37.6);
  assert.ok(base > pitch - halfFov && top < pitch + halfFov,
    `T+3 vehicle in frame pitch=${pitch.toFixed(3)} base=${base.toFixed(3)} top=${top.toFixed(3)}`);
  assert.ok(base < pitch, 'plume base below frame centre');
}

// --- Geometry model: return/abort ground tracking ---
{
  // Capsule falls from downrange/high to near the pad; trackPos is the
  // capsule position (return branch write), targets follow it.
  let yawT = bearing, pitchT = 0.9; // last ascent bearing (old frozen view)
  let yaw = yawT, pitch = pitchT;
  const frozen = { yawT, pitchT };
  for (let s = 0; s <= 20; s += 1 / 30) {
    const f = s / 20;
    const capsule = { x: 200 - 140 * f, y: 800 - 780 * f, z: -100 + 60 * f };
    ({ yawT, pitchT } = trackTargets(capsule, yawT));
    const k = dampK(4.2, 1 / 30);
    yaw += wrap(yawT - yaw) * k; pitch += (pitchT - pitch) * k;
    if (s > 1) assert.ok(Math.abs(wrap(yaw - yawT)) < 0.15 && Math.abs(pitch - pitchT) < 0.15,
      `return s=${s.toFixed(1)} ground view follows capsule`);
  }
  assert.ok(Math.abs(wrap(yawT - frozen.yawT)) > 0.3 || Math.abs(pitchT - frozen.pitchT) > 0.3,
    'return targets moved off the frozen ascent bearing');
  // Suppression mirror: a drag 1 s ago leaves targets untouched.
  const suppressed = (nowMs, userLookT) => nowMs - userLookT <= 2600;
  assert.ok(suppressed(10000, 9000) && !suppressed(10000, 7000),
    'lcUserLookT suppression window is 2.6 s');
}
console.log('deep-local-178 frame-sequence: pad snap, trackPos pad-init T-10..T+3 no dive, return tracking, chrome guard');
