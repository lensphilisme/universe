import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as T from '../lib/three-r180/build/three.module.js';

const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const geo = { attributes: { position: {}, uv: {}, normal: {} }, morphAttributes: {} };
const mkList = (n) => Array.from({ length: n }, (_, i) => {
  const m = { type: 'M' + i, side: 0 };
  return { isMesh: true, children: [], geometry: geo, material: m, clone() { return this; } };
});

/* perf229: fps219 backoff defeated the log227a behind-gate drain.
 * At 300 ms/sync compile only 14/69 programs finished in the 12 s
 * gate cap; the rest first-used in flight. The gate caller pumps
 * 3x synchronously per frame — that burst now bypasses backoff
 * (900 ms burst-wall cap), reaching the compile-bound optimum. */
test('perf229 gate burst drains to compile-bound optimum, single-pump backoff intact', async () => {
  let now = 0;
  const renderer = { compile() { now += 300; }, getContext: () => ({ getExtension: () => null }) };
  const w = R.createShaderWarmup(renderer, {}, {}, mkList(69), () => true, { now: () => now });
  while (!w.report().complete && now < 12000) {
    for (let i = 0; i < 3; i++) w.pump();
    now += 16.7; await Promise.resolve();
  }
  assert.ok(w.report().compiled >= 38, `gate compiled ${w.report().compiled}/69 (was 14)`);
  assert.ok(w.report().gateBypasses > 0);

  // Visible caller: one pump per throttled frame keeps fps219 duty.
  let now2 = 0;
  const r2 = { compile() { now2 += 300; }, getContext: () => ({ getExtension: () => null }) };
  const w2 = R.createShaderWarmup(r2, {}, {}, mkList(10), () => true, { now: () => now2 });
  w2.pump(); assert.equal(w2.report().compiled, 1);
  await Promise.resolve(); // frame yield: next pump is a new burst
  now2 += 50; w2.pump();
  assert.equal(w2.report().compiled, 1, 'backoff still defers single-pump caller');
  assert.equal(w2.report().backoffSkips, 1);
  // Explicit behind-gate form bypasses immediately.
  w2.pump({ behindGate: true });
  assert.equal(w2.report().compiled, 2);
});

test('perf229 synchronous burst wall cap stops watchdog block', () => {
  let now = 0;
  const renderer = { compile() { now += 300; }, getContext: () => ({ getExtension: () => null }) };
  const w = R.createShaderWarmup(renderer, {}, {}, mkList(20), () => true, { now: () => now });
  for (let i = 0; i < 20; i++) w.pump(); // no yield: one burst
  assert.ok(w.report().compiled <= 4, `burst compiled ${w.report().compiled}`);
  assert.ok(w.report().backoffSkips > 0);
});

test('perf229 parallel compiles overlap up to limit, cancel ignores late settles', async () => {
  let started = 0; const resolvers = [];
  const renderer = {
    compile() {},
    compileAsync() { started++; return new Promise((res) => resolvers.push(res)); },
    getContext: () => ({ getExtension: () => ({}) }),
  };
  const w = R.createShaderWarmup(renderer, {}, {}, mkList(10), () => true, {});
  w.pump();
  await Promise.resolve(); await Promise.resolve();
  assert.equal(started, 4, 'one pump fills 4 parallel slots');
  assert.equal(w.report().activeCount, 4);
  w.cancel();
  assert.equal(w.report().cancelled, 10);
  for (const res of resolvers) res();
  await Promise.resolve(); await Promise.resolve();
  assert.equal(w.report().compiled, 0, 'late settles after cancel never count');
});

test('perf229 depth RT allocated once per warmup, disposed on cancel', () => {
  let allocs = 0, disposed = 0, target = null;
  class FakeRT { constructor() { allocs++; } dispose() { disposed++; } }
  const renderer = {
    compile() {}, getContext: () => ({ getExtension: () => null }),
    getRenderTarget: () => target, setRenderTarget(rt) { target = rt; },
  };
  const list = mkList(3).map((o, i) => ({ ...o, userData: { shadowDepthProxy: true, depthKey: 'depth|' + i } }));
  const w = R.createShaderWarmup(renderer, {}, {}, list, () => true, { THREE: { WebGLRenderTarget: FakeRT } });
  w.pump(); w.pump(); w.pump();
  assert.equal(w.report().depthCompiled, 3);
  assert.equal(allocs, 1, 'one RT reused for every depth compile');
  assert.equal(target, null, 'previous target restored');
  w.cancel(); assert.equal(disposed, 1);
});

test('perf229 program-key hash cache never serves a changed custom key', () => {
  const long = 'x'.repeat(3000);
  let suffix = 'a';
  const m = { type: 'MeshPhysicalMaterial', side: 0, map: {}, customProgramCacheKey: () => long + suffix };
  const o = { isMesh: true, children: [], geometry: geo, material: m };
  const k1 = R.shaderProgramKey(o, m);
  assert.equal(R.shaderProgramKey(o, m), k1);
  suffix = 'b';
  assert.notEqual(R.shaderProgramKey(o, m), k1, 'changed closure result rehashes');
  const sm = { type: 'ShaderMaterial', side: 0, isShaderMaterial: true, vertexShader: long, fragmentShader: 'f1' };
  const so = { isMesh: true, children: [], geometry: geo, material: sm };
  const s1 = R.shaderProgramKey(so, sm);
  sm.fragmentShader = 'f2';
  assert.notEqual(R.shaderProgramKey(so, sm), s1);
});

/* ---- vehicle batch ---- */
function batchFixture() {
  const sandbox = { window: { LunxModel: { batchEligible: (o) => !!(o.isMesh && o.material && !Array.isArray(o.material)) } }, console };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL('../universe-vehicle-batch.js', import.meta.url), 'utf8'), sandbox);
  const scene = new T.Scene(), root = new T.Group(), booster = new T.Group();
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 1000);
  scene.add(root); root.add(booster); booster.name = 'V26_Booster_visual_ROOT';
  camera.position.set(0, 0, 50);
  const geometry = new T.BoxGeometry(); geometry.clearGroups();
  const material = new T.MeshStandardMaterial();
  const meshes = Array.from({ length: 6 }, (_, i) => {
    const o = new T.Mesh(geometry, material); o.position.set(i - 2, 0, -10); booster.add(o); return o;
  });
  const batch = sandbox.window.UniverseVehicleBatch.create(T, scene, root);
  return { scene, root, booster, camera, meshes, batch, material, geometry };
}

test('perf229 batch: reparent, eligibility flip, mirror still exact', () => {
  const { scene, root, camera, meshes, batch, material } = batchFixture();
  try {
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 6);
    batch.restore();
    // Reparent one item under a moved group (separation): fallback
    // propagation must place its instance at the new world pose.
    const g = new T.Group(); g.position.set(0, 7, 0); root.add(g); g.add(meshes[0]);
    batch.prepare(camera, true);
    const inst = scene.children.find((o) => o.isInstancedMesh);
    const m = new T.Matrix4(); let found = false;
    for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, m); if (Math.abs(m.elements[13] - 7) < 1e-6) found = true; }
    assert.ok(found, 'reparented instance at y=7');
    batch.restore();
    // Governor transparency flip lands next frame (memo is per-prepare).
    material.transparent = true;
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 0);
    batch.restore();
    material.transparent = false;
    meshes[1].scale.x = -1; // mirror: determinant sign rejects
    batch.prepare(camera, true);
    assert.equal(batch.report().instances, 5);
    assert.equal(meshes[1].visible, true);
    batch.restore();
  } finally { batch.dispose(); }
});
