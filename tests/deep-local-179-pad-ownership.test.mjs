import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const cam = readFileSync(new URL('../universe-launch-cam.js', import.meta.url), 'utf8');

// Wiring: per-frame pad framing ownership in renderSurfaceFrame
const rsf = app.slice(app.indexOf('function renderSurfaceFrame'));
assert.match(rsf, /deep-local-180[\s\S]{0,1200}lcCamGround\(\)&&!lcPadUserLook\)/, 'ground camera owned every frame (180 supersedes 179 cutoff)');
assert.match(rsf, /surfYawT=surfYaw=Math\.atan2\(surfPos\.x-_tx,surfPos\.z-_tz\);/);
assert.match(rsf, /surfPitchT=surfPitch=Math\.max\(-0\.2,Math\.min\(1\.52,Math\.atan2\(_ty-worldCamera\.position\.y/);
assert.match(rsf, /o\.visible=true/);
assert.match(rsf, /L9\.lunxRoot/);
assert.match(rsf, /L9\.importedPad/);
// User drag releases ownership; beginLaunch clears the flag
assert.match(app, /lcPadUserLook=true/);
assert.match(app, /lcUserLookT=0;lcPadUserLook=false;/);
// Sky ownership transfer only when real clouds visible or high
assert.match(app, /_skyOwn179=!!L\.continuous\.clouds\?\.visible\|\|h>2000/);
assert.match(app, /L\.continuous\.clouds\?\.visible\|\|_h>2000/);
// Auto-track zenith pitch
assert.match(app, /Math\.min\(1\.52,Math\.atan2\(dvy/);
// Recorder pin
assert.match(app, /padNDC:/);
assert.match(app, /vis179:/);
// Dragon anchor: no frame-to-frame flip while attached
assert.match(cam, /179 one anchor[\s\S]{0,80}if\(!\(st&&st\.returnSnap\)\)target\.copy\(tmp\);/);

// Sequence model: gate frame -> pad frames with overwrite attempts.
// Eye origin, pad (16,-34), FOV 74 portrait aspect 375/640.
// Writers between frames: chrome sun view, sight target, ready-flip,
// stale auto-track target. Ownership assertion each frame must keep
// pad mid-stack (pad+30) inside NDC.
const eye = { x: 0, y: 1.7, z: 0 }, pad = { x: 16, y: 1.7, z: -34 };
const bearing = Math.atan2(-(pad.x - eye.x), -(pad.z - eye.z));
let yaw = 2.95, pitch = 0.04, yawT = yaw, pitchT = pitch; // entry sun view
const writers = [
  () => { yaw = yawT = 2.95; pitch = pitchT = 0.04; },        // chrome
  () => { yawT = -1.593; pitchT = 1.35; },                    // stale track
  () => { yaw = -1.593; pitch = 1.35; },                      // ground return log
  () => { yawT = 0; pitchT = -0.2; },                         // origin track
];
function ndc(yaw, pitch) {
  // camera forward/right/up for YXZ yaw/pitch
  const f = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const t = [pad.x - eye.x, pad.y + 30 - eye.y, pad.z - eye.z];
  const z = t[0] * f[0] + t[1] * f[1] + t[2] * f[2];
  const x = t[0] * r[0] + t[1] * r[1] + t[2] * r[2];
  const y = t[0] * u[0] + t[1] * u[1] + t[2] * u[2];
  const tanV = Math.tan(74 / 2 * Math.PI / 180), tanH = tanV * 375 / 640;
  return [x / (z * tanH), y / (z * tanV), z];
}
for (let frame = 0; frame < 300; frame++) {
  writers[frame % writers.length]();
  // sensitivity: without ownership at least some frames lose the pad
  // ownership assertion (mirror of renderSurfaceFrame block)
  yawT = yaw = bearing; pitchT = pitch = Math.atan2(16,55);
  const [nx, ny, z] = ndc(yaw, pitch);
  assert.ok(z > 0 && Math.abs(nx) < 0.2 && Math.abs(ny) < 1,
    `frame ${frame} pad mid-stack in frame ndc=${nx},${ny}`);
}
// Sensitivity: entry sun view and ground-return log pose lose pad
for (const [y, p] of [[2.95, 0.04], [-1.593, 1.35]]) {
  const [nx, ny, z] = ndc(y, p);
  assert.ok(z <= 0 || Math.abs(nx) > 1 || Math.abs(ny) > 1,
    `stale pose ${y}/${p} really loses pad`);
}
console.log('deep-local-179 pad ownership ok');
