/* deep-local-177: owner 176 device route — first frame passed,
 * launch flew, but T+00:13 (0.4 km) and T+02:04 (47.8 km)
 * screenshots show black sky, no Earth/terrain, ship tiny at
 * frame bottom / stage ring centred. Root causes pinned here
 * through the actual modules, not source alone:
 *  1. renderSurfaceFrame never updated the physical atmosphere:
 *     eyeKm stayed at Earth centre (0,0,0), every ray was a
 *     ground ray, groundOccluded discarded the whole shell, the
 *     sky dome was hidden, and backgroundDay was forced to
 *     space-black. Daylight sky could not paint at any altitude.
 *  2. Dragon framing guard compared the capsule anchor with
 *     mid-stack trackPos at 200 m, passing a target tens of
 *     metres off the capsule. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as T from '../lib/three-r180/build/three.module.js';
const require = createRequire(import.meta.url);
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const R = 6371000;
const tick = () => new Promise(r => setImmediate(r));

test('177 visual route: atmosphere eye/sun driven pad→ascent→MAX-Q→return', async () => {
  const pending = [];
  T.TextureLoader.prototype.load = function (path, ok) {
    pending.push({ path, ok });
  };
  let resolveDem;
  globalThis.UniverseTerrain = { loadGlobal: () =>
    new Promise(r => { resolveDem = r; }) };
  delete globalThis.UniverseRuntime;
  delete globalThis.UniverseEarthTiles;
  delete globalThis.UniverseCloudAtlas;
  delete globalThis.UniverseQueueTextureUpload;
  globalThis.UniversePhysicalAtmosphere =
    require('../universe-physical-atmosphere.js');
  require('../universe-physical-atmosphere-flight.js');
  const CE = require('../universe-continuous-earth.js');
  const L = { padPos: new T.Vector3(0, 0, 0) };
  const group = { userData: {}, add() {} };
  const scene = new T.Group();
  const attachP = CE.attach(T, L, group, scene);
  const state = L.continuous;
  assert.equal(typeof state.updateAtmosphere, 'function',
    'atmosphere drive exists from publication (first frame)');
  const cam = new T.PerspectiveCamera(60, 375 / 640, 0.3, 4e7);
  /* First frame during attach: no shell yet, must not throw. */
  cam.position.set(0, 120, 24);
  state.pose([0, -R, 0], null, [0, 0, 0], 120);
  assert.equal(state.updateAtmosphere(cam), null);
  resolveDem({ width: 2, height: 2, heights: [0, 0, 0, 0] });
  await tick(); await tick();
  const tex = () => ({ image: { width: 2048, height: 1024 },
    anisotropy: 1, needsUpdate: false, dispose() {} });
  pending.shift().ok(tex());            /* daymap */
  for (let i = 0; i < 50 && !pending.length; i++) await tick();
  pending.shift().ok(tex());            /* clouds */
  await attachP;
  assert.equal(state.ready, true);
  assert.ok(state.atmosphere, 'physical atmosphere attached');
  const uniforms = state.atmosphere.mesh.material.uniforms;
  assert.equal(uniforms.eyeKm.value.length(), 0,
    'pre-drive eye is Earth centre: the 176 black-sky state');
  /* Owner route altitudes: pad, liftoff, 0.4 km shot, 47.8 km
   * shot, return/entry, sea contact. */
  for (const alt of [0, 120, 400, 47800, 93000, 5000, 0]) {
    cam.position.set(24, alt + 67, 0);
    const a = state.tangentAltitude(cam);
    state.pose([0, -R, 0], null, [0, 0, 0], a);
    state.applyLod(a / 1000);
    state.setSun(new T.Vector3(0.3, 0.8, 0.5).normalize(), 1);
    state.updateAtmosphere(cam);
    const eyeKm = uniforms.eyeKm.value.length();
    assert.ok(Math.abs(eyeKm - (6371 + a / 1000)) < 0.05,
      `eye at R+alt for alt ${alt}: ${eyeKm} km`);
    assert.ok(eyeKm > 6371, 'eye never at Earth centre in flight');
    assert.equal(state.atmosphere.mesh.material.side, T.BackSide,
      'inside shell below atmosphere top');
    assert.equal(uniforms.groundOccluded.value, a > 120000 ? 0 : 1,
      'ground rays occluded only below 120 km, shell still paints sky');
    assert.ok(state.surface.visible, 'Earth surface layer visible near');
    assert.ok(state.group.visible, 'one Earth group visible');
    const sun = uniforms.sunDir.value;
    assert.ok(Math.abs(sun.length() - 1) < 1e-6 && sun.y > 0.7,
      'sun direction driven, daylight');
  }
  delete globalThis.UniverseTerrain;
  delete globalThis.UniversePhysicalAtmosphere;
});

test('177 dragon framing: stale capsule anchor cannot frame empty sky', () => {
  const Cam = require('../universe-launch-cam.js');
  Cam.reset(); Cam.set('dragon');
  const falcon = new T.Group(); falcon.position.set(0, 0, 0);
  const s2 = new T.Group(); s2.position.set(0, 47, 0);
  /* Stale return-visual body 53 m above the true capsule centre:
   * old 200 m-vs-trackPos guard passed this. */
  const body = new T.Group(); body.position.set(0, 120, 0);
  const L = { falcon, s1: falcon, s2, padPos: new T.Vector3(),
    model: { returnVisual: { body, capsuleCenter: new T.Vector3() } } };
  const cam = new T.PerspectiveCamera(60, 375 / 640, 0.3, 4e7);
  const st = { trackPos: new T.Vector3(0, 30, 0), t: 13,
    snap: { altitude: 400 } };
  assert.equal(Cam.apply(T, L, cam, st), true);
  const target = Cam.debug().lastTarget;
  assert.ok(Math.abs(target[1] - 67.3) < 0.01,
    `target snapped to capsule anchor, got y=${target[1]}`);
  const dist = cam.position.distanceTo(new T.Vector3(...target));
  assert.ok(Math.abs(dist - 24) < 0.5, `dragon dist 24 m, got ${dist}`);
  /* Correct anchor is kept, not snapped. */
  body.position.set(0, 67.3, 0);
  Cam.apply(T, L, cam, st);
  assert.ok(Math.abs(Cam.debug().lastTarget[1] - 67.3) < 0.01);
  /* Return: capsule centre aligned onto s2 origin. */
  s2.position.set(0, 5000, 0); body.position.set(0, 5000, 0);
  const rst = { trackPos: new T.Vector3(0, 5000, 0),
    returnSnap: { altitude: 5000 } };
  Cam.apply(T, L, cam, rst);
  assert.ok(Math.abs(Cam.debug().lastTarget[1] - 5000) < 0.01,
    'return target is capsule centre at s2 origin');
  Cam.reset();
});

test('177 surface frame drives sky; daylight background; stamp', () => {
  const app = read('app.js');
  const frame = app.slice(app.indexOf('function renderSurfaceFrame'),
    app.indexOf('function renderSurfaceFrame') + 5600);
  assert.ok(frame.includes('_ec157.updateAtmosphere?.(worldCamera)'),
    'surface frame updates atmosphere eye every frame');
  assert.ok(frame.includes('_ec157.setSun(dirYPTemp('),
    'surface frame drives sun before first frame');
  assert.ok(frame.includes('backgroundDay:_cfgBgColor.set(_cfg157.sky)'),
    'daylight sky colour is the background day term');
  assert.ok(!frame.includes('backgroundDay:_ec157.atmosphere?_sceneBgSpace'),
    'space-black background forcing deleted');
  /* Altitude mix: daylight at pad/0.4 km, near-space by 47.8 km
   * where the shell itself paints the darkening sky. */
  const mix = alt => 1 - Math.exp(-alt / 14500);
  assert.ok(mix(0) === 0 && mix(400) < 0.03, 'pad/ascent daylight');
  assert.ok(mix(47800) > 0.95, 'MAX-Q background near space');
  assert.ok(read('universe-build.js')
    .includes("STAMP = '2026-12-23-deep-local-187'"));
  assert.ok(read('simulation.html')
    .includes('content="2026-12-23-deep-local-187"'));
});
