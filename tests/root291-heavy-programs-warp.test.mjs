/* root291 Heavy programs420/fps/phasing, lane 2.
 * Root290 freeze hunk integrated (app14159). Remaining roots
 * fixed in universe-runtime-flight.js / universe-heavy.js only:
 * (1) census ownership — updateLighting nearest-6 rewrote frozen
 *     lights' visible before render, sync restored after render,
 *     so compile census != render census (two lit-set variants);
 * (2) marked-clone adoption — clone copies userData census282
 *     marker, freeze skipped the clone light entirely;
 * (3) shaderProgramKey under-splits vs three getParameters;
 * (4) phasing warp policy (ds/slicer literals are app-owned;
 *     policy + exact integrator hunk in root291-heavy/REPORT.md).
 * Headless only; SwiftShader/iPhone unproven, no push. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');

const light = (name, visible = true, extra = {}) => ({
  isPointLight: true, name, visible, intensity: 2, children: [],
  position: { x: 0, y: 0, z: 0, set() {} }, userData: {}, parent: null, ...extra });
const rig = () => ({ children: [], add(o) { o.parent = this; this.children.push(o); } });

test('root291 frozen census cannot be rewritten by nearest-6 budget', () => {
  const kept = [light('a'), light('b'), light('c')];
  const culled = light('hidden', false);
  const root = { visible: true, children: [...kept, culled] };
  kept.forEach((l) => { l.parent = root; });
  culled.parent = root;
  const r = R.freezeLightCensus282([root], rig(), {});
  assert.equal(r.kept, 3); assert.equal(r.culled, 1);
  /* updateLighting replica: nearest-6 visible=i<6, arbitrary order */
  const registered = [culled, kept[2], kept[0], kept[1]];
  registered.forEach((o, i) => { o.visible = i < 1; });
  assert.deepEqual(kept.map((l) => l.visible), [true, true, true],
    'kept lights stay in census at render, not only at compile');
  assert.equal(culled.visible, false, 'culled light cannot re-enter census');
  /* sync still gates intensity by ancestor visibility */
  root.visible = false;
  R.syncLightCensus282(r.entries, rig());
  assert.deepEqual(kept.map((l) => l.intensity), [0, 0, 0]);
  root.visible = true;
  R.syncLightCensus282(r.entries, rig());
  assert.deepEqual(kept.map((l) => l.intensity), [2, 2, 2]);
});

test('root291 marked clone light is adopted, not skipped', () => {
  const cloneLight = light('clone', true, { userData: { census282: 'kept' } });
  const root = { visible: true, children: [cloneLight] };
  cloneLight.parent = root;
  const r = R.freezeLightCensus282([root], rig(), {});
  assert.equal(r.kept, 1, 'marker copied by clone does not exempt the new light');
  cloneLight.visible = false;
  assert.equal(cloneLight.visible, true);
  const again = R.freezeLightCensus282([root], rig(), {});
  assert.equal(again.kept + again.culled, 0, 'idempotent for truly frozen lights');
  assert.match(read('universe-heavy.js'), /delete c\.userData\.census282/,
    'cloneBoosterCore strips the copied marker at clone time');
});

test('root291 shaderProgramKey splits every getParameters term', () => {
  const geo = { attributes: { position: {}, uv: {} }, morphAttributes: {} };
  const mesh = (m, extra = {}) => ({ isMesh: true, geometry: geo, material: m, ...extra });
  const std = (extra = {}) => ({ type: 'MeshStandardMaterial', side: 0,
    transparent: false, blending: 1, customProgramCacheKey: () => 'k', ...extra });
  const base = R.shaderProgramKey(mesh(std()), std());
  const pairs = [
    ['anisotropyMap', std({ anisotropy: 1, anisotropyMap: { channel: 0 } })],
    ['precision', std({ precision: 'mediump' })],
    ['glslVersion', std({ glslVersion: 300 })],
    ['index0', std({ index0AttributeName: 'aPos' })],
    ['clipCull', std({ extensions: { clipCullDistance: true } })],
    ['multiDraw', std({ extensions: { multiDraw: true } })],
    ['videoMap', std({ map: { channel: 0, isVideoTexture: true, colorSpace: 'srgb' } })],
    ['envCubeUVHeight', std({ envMap: { channel: 0, mapping: 306, image: { height: 256 } } })],
  ];
  for (const [name, m] of pairs)
    assert.notEqual(R.shaderProgramKey(mesh(m), m), base, name + ' must split the key');
  const plainMap = std({ map: { channel: 0, colorSpace: 'srgb' } });
  const videoMap = std({ map: { channel: 0, isVideoTexture: true, colorSpace: 'srgb' } });
  assert.notEqual(R.shaderProgramKey(mesh(plainMap), plainMap),
    R.shaderProgramKey(mesh(videoMap), videoMap), 'decodeVideoTexture splits');
  const inst = { isInstancedMesh: true };
  assert.notEqual(
    R.shaderProgramKey(mesh(std(), inst), std()),
    R.shaderProgramKey(mesh(std(), { ...inst, morphTexture: {} }), std()),
    'instancingMorph splits');
  assert.equal(R.shaderProgramKey(mesh(std()), std()), base, 'key deterministic');
});

test('root291 phasing warp policy lifts slicer-bound ceiling safely', () => {
  assert.deepEqual(R.phasingWarpPolicy291('phasing', 86400, {}),
    { dsCapS: 10, slicerMs: 16 }, 'burn-window ds unchanged, slicer doubled');
  assert.deepEqual(R.phasingWarpPolicy291('final', 86400,
    { secondsToApsis: 3600, burnArmed: false }), { dsCapS: 30, slicerMs: 16 });
  assert.deepEqual(R.phasingWarpPolicy291('rephase', 86400,
    { secondsToApsis: 3600, burnArmed: true }), { dsCapS: 10, slicerMs: 16 },
    'armed burn keeps proven ds');
  assert.deepEqual(R.phasingWarpPolicy291('phasing', 10, {}),
    { dsCapS: 10, slicerMs: 8 }, 'low warp keeps fps-first slice');
  assert.equal(R.phasingWarpPolicy291('departure', 86400, {}), null);
  assert.equal(R.phasingWarpPolicy291('return-coast', 86400, {}), null);
  /* root290 desktop step cost 852us: old 8ms/ds10 ~9 steps=90
   * sim-s/frame; policy 16ms/ds30 mid-arc ~18 steps=540 (6x),
   * burn window 18x10=180 (2x). Applied warp @10fps 900->5400
   * mid-arc; 3d coast 4.8min -> ~0.8min wall desktop-cost. */
  const steps = (ms) => Math.floor(ms / 0.852);
  assert.equal(steps(8) * 10, 90);
  assert.equal(steps(16) * 30, 540);
});

test('root291 deferred release audit pins (no unsafe change)', () => {
  assert.deepEqual(R.warmupReleaseFamilies219('pad-idle', true), ['detail', 'depth']);
  assert.deepEqual(R.warmupReleaseFamilies219('sep', true), ['sky', 'earth', 'vent'],
    'return/land/detail/depth held past sep: detail/depth first-use is pad/ascent, ' +
    'sep release would only add cache-hit pumps in coast');
  assert.equal(R.warmupReleaseFamilies219('return', true), null);
  assert.equal(R.warmupReleaseFamilies219('sep', false), null);
  const app = read('app.js');
  assert.match(app, /root290 Heavy-preselected clone lights census-frozen/,
    'root290 freeze hunk integrated at app14159');
  /* order proof for census-ownership root: updateLighting via
   * updateLaunch before render; housekeeping sync after render */
  const launch = read('lunx-launch.js');
  assert.match(launch, /updateLighting\?\.\(cam\)/);
  assert.ok(app.indexOf('updateLaunch(launchDt232); updateSiteTags();') <
    app.indexOf('renderSurfaceFrame();if(L?.firstFramePending)'));
  assert.ok(app.indexOf('animateLaunchHousekeeping(); /* deep-local-71') >
    app.indexOf('renderSurfaceFrame();if(L?.firstFramePending)'),
    'sync/pump after render — guard, not sync timing, must hold census');
});
