/* Polish5 — fps/crash batch: passAudit submitMs CPU, atmosphere /
 * vehicle fragment cost, per-frame allocations, recorder overhead.
 * No quality cut: same passes, same quadrature, same noise
 * frequencies/amplitudes, same retention policy. Behavioural tests
 * where the module is loadable headless; source pins for shader
 * strings and app wiring that only run in the browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as T from '../lib/three-r180/build/three.module.js';

const require = createRequire(import.meta.url);
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/* ---------- flight recorder overhead ---------- */
const { createFlightRecorder } = require('../universe-flight-recorder.js');
function harness(opts = {}) {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  let now = 0;
  const rec = createFlightRecorder({
    storage, now: () => now, wallNow: () => 1765570000000 + now,
    setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {},
    ...opts,
  });
  return { rec, store, advance: (ms) => { now += ms; } };
}

test('recorder frame ring wraps without shift and stats cover only the last 300', () => {
  const { rec } = harness();
  rec.start('simulation', {});
  for (let i = 0; i < 100; i++) rec.frame(100); // evicted by the ring
  for (let i = 0; i < 300; i++) rec.frame(16);
  const f = rec.report().frame;
  assert.equal(f.samples, 300);
  assert.equal(f.medianMs, 16);
  assert.equal(f.maxMs, 16, 'stale 100 ms samples rotated out');
  assert.equal(f.frames, 400);
  assert.equal(f.longFrames, 100, 'long-frame count is cumulative, not ring-scoped');
});

test('recorder byte cap trims current session first, keeps both tails, one stored record', () => {
  const { rec, store, advance } = harness({ maxEvents: 500, maxBytes: 12000, eventRatePerSec: 100000 });
  rec.start('simulation', {});
  for (let i = 0; i < 30; i++) { rec.event('snapshot', { i, blob: 'x'.repeat(150) }); advance(10); }
  rec.flush();
  const prevTail = rec.current().events.at(-1).data.i;
  rec.start('simulation', {}); // previous session now previousUnclean evidence
  for (let i = 0; i < 60; i++) { rec.event('snapshot', { i: 100 + i, blob: 'y'.repeat(150) }); advance(10); }
  rec.flush();
  const stored = [...store.values()][0];
  assert.ok(stored.length <= 12000, 'stored payload within cap, got ' + stored.length);
  const payload = JSON.parse(stored);
  assert.equal(payload.current.events.at(-1).data.i, 159, 'newest current event retained');
  assert.ok(payload.current.events.length >= 20, 'current keeps its newest 20');
  assert.equal(payload.previousUnclean.events.at(-1).data.i, prevTail,
    'previous evidence tail (seconds before the kill) preserved');
  assert.ok(payload.previousUnclean.events.length >= 20, 'previous keeps its newest 20');
});

test('recorder flush under cap stores the exact payload (no trim, no loss)', () => {
  const { rec, store } = harness({ maxBytes: 200000 });
  rec.start('simulation', {});
  rec.event('gate', { state: 'ready' }, true);
  const stored = JSON.parse([...store.values()][0]);
  assert.equal(stored.current.events.length, rec.current().events.length);
  assert.equal(stored.current.events.at(-1).type, 'gate');
});

/* ---------- surface pass pruning (lean hideList/prune) ---------- */
function loadPasses() {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('universe-surface-passes.js'), sandbox);
  return sandbox.UniverseSurfacePasses;
}
test('prune restores visible roots, leaves already-hidden and null borrowed alone', () => {
  const P = loadPasses();
  const node = (name, mask = 1, visible = true) => ({ name, visible, layers: { mask }, children: [] });
  const dome = node('dome', 4), globeSun = node('globeSun', 2);
  const pad = node('pad'), hidden = node('hidden', 1, false);
  const group = node('group'); group.children = [pad, hidden, dome, globeSun];
  const moon = node('moon', 2);
  const scene = node('scene'); scene.children = [group, moon];
  const ctx = { scene, group, sky: { dome, globeSun }, atmosphereMesh: null, borrowed: [moon, null] };
  const p = P.prune('surface', ctx);
  assert.equal(dome.visible, false); assert.equal(globeSun.visible, false);
  assert.equal(moon.visible, false); assert.equal(pad.visible, true);
  assert.equal(hidden.visible, false);
  p.restore(); p.restore();
  assert.equal(dome.visible, true); assert.equal(moon.visible, true);
  assert.equal(hidden.visible, false, 'already-hidden root never touched');
  const a = P.prune('atmosphere', ctx);
  assert.equal(pad.visible, false); assert.equal(dome.visible, true);
  a.restore(); assert.equal(pad.visible, true);
});

/* ---------- vehicle batch prepare (dynamic eligibility + caches) ---------- */
function loadBatch() {
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  for (const f of ['lunx-model.js', 'universe-vehicle-batch.js'])
    vm.runInContext(read(f), sandbox);
  return sandbox.window.UniverseVehicleBatch;
}
function batchFixture() {
  const scene = new T.Scene(), root = new T.Group(), booster = new T.Group();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 100);
  scene.add(root); root.add(booster); booster.name = 'V26_Booster_visual_ROOT';
  const geometry = new T.BoxGeometry(); geometry.clearGroups();
  const material = new T.MeshStandardMaterial();
  const meshes = Array.from({ length: 5 }, (_, i) => {
    const o = new T.Mesh(geometry, material); o.position.set(i - 2, 0, -10); booster.add(o); return o;
  });
  const batch = loadBatch().create(T, scene, root);
  return { scene, root, camera, meshes, batch, geometry, material };
}
test('batch prepare still rejects live material/geometry eligibility flips', () => {
  const { camera, meshes, batch, geometry, material } = batchFixture();
  try {
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 5);
    batch.restore();
    material.transparent = true; // governor transmission gate flips this live
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 0, 'transparent material leaves the batch');
    assert.ok(meshes.every((o) => o.visible));
    batch.restore();
    material.transparent = false; material.wireframe = true;
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 0, 'wireframe leaves the batch');
    batch.restore();
    material.wireframe = false;
    geometry.setDrawRange(0, 12); // partial draw range after scan
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 0, 'partial draw range leaves the batch');
    batch.restore();
    geometry.setDrawRange(0, Infinity);
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 5, 'eligible again when restored');
    batch.restore();
  } finally { batch.dispose(); }
});
test('batch revision cache catches in-place index edits via version bump', () => {
  const { camera, meshes, batch } = batchFixture();
  try {
    for (const o of meshes) o.geometry = o.geometry.clone();
    // Re-scan with cloned geometries.
    batch.dispose();
    const scene2 = meshes[0].parent.parent.parent;
    const batch2 = loadBatch().create(T, scene2, meshes[0].parent.parent);
    try {
      batch2.prepare(camera, true);
      assert.equal(batch2.report().instances, 5);
      batch2.restore();
      const ix = meshes[2].geometry.index;
      ix.array[0] = (ix.array[0] + 1) % 24; ix.needsUpdate = true;
      batch2.prepare(camera, true);
      assert.equal(batch2.report().instances, 4, 'index edit breaks the exact proof');
      assert.equal(meshes[2].visible, true);
      batch2.restore();
    } finally { batch2.dispose(); }
  } finally { /* batch already disposed */ }
});

/* ---------- atmosphere fragment ---------- */
test('atmosphere shader: lookup path has no redundant shadow hit, no pow, constant ds', async () => {
  const { default: A } = await import('../universe-physical-atmosphere.js');
  const group = { add() {} };
  const origin = new T.Vector3(0, -6371000, 0);
  const atmo = A.attach(T, group, origin, { id: 'earth', fastLookup: true });
  assert.ok(atmo && atmo.mesh, 'attach builds the shell');
  const frag = atmo.mesh.material.fragmentShader;
  const lookupAt = frag.indexOf('if(useLookup>.5)');
  const hitAt = frag.indexOf('vec2 h=hit(p,d,top)');
  assert.ok(lookupAt >= 0 && hitAt > lookupAt, 'shadow hit() only in the reference path');
  assert.ok(!frag.includes('pow('), 'Henyey-Greenstein pow(x,1.5) replaced by x*sqrt(x)');
  assert.match(frag, /float ds=\(b-a\)\/viewSamples/, 'sample step hoisted out of the loop');
  assert.match(frag, /eye2\+2\.\*eyeD\*t\+t\*t/, 'altitude from the ray quadratic');
  assert.match(frag, /for\(int i=0;i<32;i\+\+\)/, 'same 32-sample quadrature ceiling');
  // Table still encodes the planet shadow the shader now relies on.
  const table = A.opticalDepthTable(6371, A.profiles.earth);
  assert.equal(A.sampleOpticalDepth(table, 6371, A.profiles.earth, 1, -1)[0], 1e6);
  atmo.mesh.geometry.dispose(); atmo.mesh.material.dispose();
});

/* ---------- shader / wiring source pins ---------- */
test('vehicle finish hash is sin-free, program key bumped, frequencies unchanged', () => {
  const src = read('universe-vehicle-detail.js');
  assert.match(src, /float v60Hash\(vec3 p\)\{vec3 q=fract\(p\*0\.1031\);/);
  const hashBody = src.match(/float v60Hash\(vec3 p\)\{[^}]*\}/)[0];
  assert.ok(!hashBody.includes('sin('), 'no sin() in the finish hash');
  assert.match(src, /'v60-finish-6-'/);
  assert.match(src, /v60Noise\(v60P\*vec3\(9\.0,17\.0,9\.0\)\)\*0\.65\+v60Noise\(v60P\*43\.0\)\*0\.35/,
    'noise frequencies/amplitudes untouched');
});
test('sky dome: exact integer powers, no normalize, sin-free dither', () => {
  const app = read('app.js');
  assert.ok(!app.includes('pow(mu,6.)') && !app.includes('pow(mu,32.)'));
  assert.ok(!app.includes('normalize(uSunDir)'));
  assert.match(app, /mu32=mu6\*mu6\*mu6\*mu6\*mu6\*mu2/);
  assert.match(app, /uMars>\.5\?mu6\*mu6\*mu6:mu6/);
});
test('renderSurfaceFrame reads mobile directly and hoists per-pass lookups', () => {
  const app = read('app.js');
  const start = app.indexOf('function renderSurfaceFrame');
  const slice = app.slice(start, app.indexOf('function skyTopocentric', start));
  assert.match(slice, /const runtimeMobile=!!window\.UniverseRuntime\?\.mobile;/);
  assert.ok(!slice.includes('report().mobile'), 'no per-frame report() object graph for .mobile');
  assert.match(slice, /const vehicleLODAllowed=flags\.get\('vehiclelod'\)!=='0'/);
  assert.equal((slice.match(/lcEl\('lcClip'\)/g) || []).length, 1, 'one lcClip lookup per frame');
  assert.match(app, /var _surfacePassCtx=\{scene:null/, 'scratch pass ctx reused');
});
