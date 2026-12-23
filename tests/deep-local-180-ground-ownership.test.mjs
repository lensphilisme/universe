import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

// Wiring: ownership has no T-2 cutoff and tracks through liftoff
const rsf = app.slice(app.indexOf('function renderSurfaceFrame'));
assert.match(rsf, /deep-local-180[\s\S]{0,1200}lcCamGround\(\)&&!lcPadUserLook\)\{/,
  'ground ownership every frame, no t<=-2 cutoff');
assert.doesNotMatch(rsf.slice(0, 4000), /launchState\.t<=-2/,
  '179 cutoff gone from ownership');
assert.match(rsf, /launchState\.t>-2&&launchState\.trackPos/,
  'trackPos framing after T-2');
assert.match(rsf, /L9\.padPos\.y\+16/, 'pad framing pitch targets pad+16');
// Drag latch: substantial drag only
assert.match(app, /Math\.hypot\(e\.clientX-\(lookDrag\.ox\?\?e\.clientX\),e\.clientY-\(lookDrag\.oy\?\?e\.clientY\)\)>28/,
  'tap jitter cannot latch pad ownership off');
// Re-arm at ignition and on ground return
assert.match(app, /deep-local-180 ignition re-arms[\s\S]{0,200}lcPadUserLook=false;lcUserLookT=0;/);
assert.match(app, /if\(view==='ground'\)\{lcPadUserLook=false;lcUserLookT=0;\}/);
// Viewpoint always the intended 55 m stand
assert.match(app, /surfPos\.set\(L\.padPos\.x-0\.42\*55,0,L\.padPos\.z\+0\.91\*55\);/);
assert.doesNotMatch(app, /Math\.sqrt\(dx\*dx\+dz\*dz\)>90/,
  '>90m relocation condition that never fired from spawn is gone');
// Pass isolation: atmosphere/celestial throws cannot skip surface
assert.match(app, /try\{draw\('atmosphere'\);\}catch\(_pe\)\{window\.__passErrors/);
assert.match(app, /try\{draw\('celestial'\);\}catch\(_pe\)\{window\.__passErrors/);
assert.match(app, /worldCamera\.layers\.set\(0\);draw\('surface'\);/);
// Recorder discriminators
assert.match(app, /pad180:\{userLook:/);
assert.match(app, /passErrors:window\.__passErrors/);
assert.match(app, /passes:typeof lastSurfaceRenderStats/);

// Geometry model: eye at 55 m viewpoint, pad (16,-34), ground datum 0,
// eye y=1.7, padPos.y=4.43 (booster base), stack top y=70.8, tower
// centre x=2 top y=70.5. Portrait 375/640, FOV 74.
const pad = { x: 16, y: 4.43, z: -34 };
const eye = { x: pad.x - 0.42 * 55, y: 1.7, z: pad.z + 0.91 * 55 };
const yaw = Math.atan2(eye.x - pad.x, eye.z - pad.z);
const pitch = Math.atan2((pad.y + 16) - eye.y,
  Math.hypot(pad.x - eye.x, pad.z - eye.z));
function ndc(p) {
  const f = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch)];
  const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2],
    r[0] * f[1] - r[1] * f[0]];
  const t = [p.x - eye.x, p.y - eye.y, p.z - eye.z];
  const z = t[0] * f[0] + t[1] * f[1] + t[2] * f[2];
  const x = t[0] * r[0] + t[1] * r[1] + t[2] * r[2];
  const y = t[0] * u[0] + t[1] * u[1] + t[2] * u[2];
  const tanV = Math.tan(37 * Math.PI / 180), tanH = tanV * 375 / 640;
  return [x / (z * tanH), y / (z * tanV), z];
}
for (const [name, p] of [
  ['ground at pad', { x: 16, y: 0, z: -34 }],
  ['booster base', { x: 16, y: 4.43, z: -34 }],
  ['mid-stack', { x: 16, y: 34.43, z: -34 }],
  ['capsule top', { x: 16, y: 70.8, z: -34 }],
  ['tower mid', { x: 2, y: 35, z: -34 }],
  ['tower top', { x: 2, y: 70.5, z: -34 }],
]) {
  const [nx, ny, z] = ndc(p);
  assert.ok(z > 0 && Math.abs(nx) < 1 && Math.abs(ny) < 1,
    `${name} in frame ndc=${nx.toFixed(2)},${ny.toFixed(2)}`);
}
// Sensitivity: 179 pose (eye origin, pitch .14) really cut the top
{
  const eye179 = { x: 0, y: 1.7, z: 0 };
  const yaw179 = Math.atan2(eye179.x - pad.x, eye179.z - pad.z);
  const pitch179 = 0.14;
  const f = [-Math.sin(yaw179) * Math.cos(pitch179), Math.sin(pitch179),
    -Math.cos(yaw179) * Math.cos(pitch179)];
  const t = [16 - eye179.x, 70.8 - eye179.y, -34 - eye179.z];
  const z = t[0] * f[0] + t[1] * f[1] + t[2] * f[2];
  const elev = Math.atan2(t[1], Math.hypot(t[0], t[2]));
  assert.ok(elev - pitch179 > 37 * Math.PI / 180,
    '179 framing really cut capsule top');
  assert.ok(z > 0);
}
// Drag latch model: tap jitter <28px keeps ownership, real drag releases
const latch = (dx, dy) => Math.hypot(dx, dy) > 28;
assert.equal(latch(3, 4), false);
assert.equal(latch(20, 20), true);
assert.equal(latch(0, 60), true);
console.log('deep-local-180 ground ownership ok');
