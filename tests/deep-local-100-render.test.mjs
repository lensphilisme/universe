/* deep-local-101 tranche B (local only; coordinator finish bumped
 * stamp, regenerated worlds, folded guard100 stats into app.js
 * recorder/UniverseStatus): render residuals left by the
 * deep-local-98/99 guard.
 *  (1) Direct children-array surgery after a validation rendered
 *      cyclic/shared graphs until the 5 s revalidation, because the
 *      98 epoch only moves on add/remove/attach.
 *  (2) A cycle created inside a render callback (onBeforeRender /
 *      onAfterRender / onBeforeShadow / material onBeforeRender,
 *      scene onBeforeRender before projection) hung the in-flight or
 *      next-pass THREE traversal before any next validation.
 *  (3) Pre-bootstrap WebGPU-prototype objects (and WebGL-prototype
 *      objects created before app.js loads) had no add/attach
 *      prevention; validation repaired, prevention did not exist.
 * Fix under test: universe-runtime.js UniverseRenderGuard100 —
 * guarded children-array mutators bump a mutation epoch, renderer
 * prototypes validate roots first (O(1) epoch-cache hit sane),
 * render callbacks force-validate if the epoch moved during the
 * callback, add/attach refuse cycles on both THREE prototypes
 * (runtime installs on WebGL THREE at load, renderer-bootstrap.js
 * installs on the WebGPU module before starting the world app).
 * Residual pinned honestly below: index assignment / length /
 * whole-array replacement do not bump the epoch and are repaired at
 * the 5 s revalidation, not immediately. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
/* Runtime first, with no THREE global: auto-install must no-op in
 * Node, exactly as it must not throw on a page without THREE. */
const R = req('../universe-runtime.js');
const G = R.renderGuard100;
assert.ok(G && G.stats && typeof G.install === 'function');
assert.equal(globalThis.UniverseRenderGuard100, G);
assert.equal(G.stats.installs, 0, 'no THREE global, no install');

const T = req('../lib/three-r180/build/three.cjs');
const grp = (name) => { const g = new T.Group(); g.name = name; return g; };
const stats = () => ({ ...G.stats });

/* Recursive stand-in for THREE-internal render traversal: recurses
 * children and fires render callbacks like projectObject/renderObject
 * (scene onBeforeRender fires before projection in WebGLRenderer),
 * so an unrepaired cycle hangs/overflows it exactly like THREE. */
class FakeRenderer {
  constructor() { this.calls = []; }
  render(scene, camera) {
    this.calls.push(['render', scene && scene.name]);
    if (scene && scene.isScene) scene.onBeforeRender(this, scene, camera, null);
    const names = [];
    const walk = (o) => {
      names.push(o.name);
      o.onBeforeRender(this, scene, camera);
      if (o.material) o.material.onBeforeRender(this, scene, camera, o.geometry, o, null);
      for (const k of o.children) walk(k);
      o.onAfterRender(this, scene, camera);
    };
    walk(scene);
    if (scene && scene.isScene) scene.onAfterRender(this, scene, camera);
    return names;
  }
  compile(scene, camera, targetScene) {
    this.calls.push(['compile', scene && scene.name]);
    (targetScene || scene).traverseVisible(() => {});
    return new Set(['mat']);
  }
  compileAsync(scene, camera, targetScene) {
    return Promise.resolve(this.compile(scene, camera, targetScene)).then(() => scene);
  }
}

/* Objects created BEFORE install, on the then-unguarded prototype:
 * stock add happily builds the cycle (the pre-bootstrap residual). */
const preScene = new T.Scene(); preScene.name = 'pre-scene';
const preA = grp('pre-a'), preB = grp('pre-b');
preScene.add(preA); preA.add(preB); preB.add(preScene);
assert.equal(preB.children.length, 1, 'pre-install cycle exists');

test('100 render: install patches prototypes retroactively, idempotent', () => {
  assert.equal(G.install({ Object3D: T.Object3D, Material: T.Material, BatchedMesh: T.BatchedMesh, WebGLRenderer: FakeRenderer }), true);
  assert.equal(G.install({ Object3D: T.Object3D, Material: T.Material, BatchedMesh: T.BatchedMesh, WebGLRenderer: FakeRenderer }), false, 'second install no-op');
  assert.equal(G.install(null), false);
  assert.equal(G.install({}), false);
  /* Pre-existing objects: prevention now applies to them... */
  const before = stats();
  preB.add(preScene);
  assert.equal(preB.children.length, 1, 'cycle add refused, existing edge untouched');
  assert.equal(stats().addRejected, before.addRejected + 1);
  /* ...and the first render repairs the pre-existing cycle before
   * the recursive traversal runs. */
  const renderer = new FakeRenderer();
  const cam = new T.PerspectiveCamera(); cam.name = 'cam';
  assert.deepEqual(renderer.render(preScene, cam), ['pre-scene', 'pre-a', 'pre-b']);
  assert.equal(preB.children.length, 0);
  assert.equal(stats().cyclesPruned, before.cyclesPruned + 1);
});

function saneTree() {
  const scene = new T.Scene(); scene.name = 'scene';
  const a = grp('a'); a.position.set(1, 2, 3); a.rotation.z = 0.3;
  const b = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial());
  b.name = 'b'; b.position.set(0, 4, 0);
  const c = grp('c'); c.position.set(-2, 0, 1); c.scale.set(2, 1, 1);
  const cam = new T.PerspectiveCamera(50, 1, 0.1, 100);
  cam.name = 'cam'; cam.position.set(0, 0, 10);
  a.add(b); scene.add(a, c);
  return { scene, a, b, c, cam };
}
const structure = (root) => {
  const out = [];
  root.traverse((o) => out.push([o.name, o.parent ? o.parent.name : null,
    o.children.map((k) => k.name), [...o.matrixWorld.elements]]));
  return out;
};

test('100 render: sane tree bit-identical, semantics preserved, epoch cache O(1)', () => {
  const x = saneTree();
  const renderer = new FakeRenderer();
  const before = stats();
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  x.scene.updateMatrixWorld(true);
  const snap = structure(x.scene);
  const mid = stats();
  assert.equal(mid.cyclesPruned, before.cyclesPruned);
  assert.equal(mid.sharedPruned, before.sharedPruned);
  assert.equal(mid.invalidPruned, before.invalidPruned);
  /* Repeat renders: cache hits only, no revalidation, same output. */
  for (let i = 0; i < 5; i++) assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  const after = stats();
  assert.equal(after.validations, mid.validations, 'sane repeat renders never revalidate');
  assert.ok(after.cacheHits >= mid.cacheHits + 10, 'scene+camera cache hits');
  x.scene.updateMatrixWorld(true);
  assert.deepEqual(structure(x.scene), snap, 'structure/matrices bit-identical');
  /* Children arrays: still real Arrays, derived arrays plain. */
  assert.ok(Array.isArray(x.a.children));
  assert.equal(x.a.children.slice().constructor, Array);
  assert.deepEqual(x.a.children.map((k) => k.name), ['b']);
  assert.deepEqual([...x.scene.children].map((k) => k.name), ['a', 'c']);
  /* add/remove/clear/attach/clone semantics preserved. */
  const d = grp('d'), e = grp('e');
  x.c.add(d, e);
  assert.deepEqual(x.c.children.map((k) => k.name), ['d', 'e']);
  x.c.remove(d);
  assert.deepEqual(x.c.children.map((k) => k.name), ['e']);
  assert.equal(d.parent, null);
  const clone = x.scene.clone(true);
  assert.deepEqual(clone.children.map((k) => k.name), ['a', 'c']);
  x.a.attach(e);
  assert.equal(e.parent, x.a);
  x.c.add(grp('f'));
  x.c.clear();
  assert.equal(x.c.children.length, 0);
  /* Callback identity: unassigned reads as the prototype default
   * (lunx-model custom-callback detection), assigned differs. */
  assert.equal(x.a.onBeforeRender, Object.getPrototypeOf(x.a).onBeforeRender);
  x.a.onBeforeRender = () => {};
  assert.notEqual(x.a.onBeforeRender, Object.getPrototypeOf(x.a).onBeforeRender);
  delete x.a.onBeforeRender; /* accessor lives on prototype; no own prop */
  assert.equal(x.a.onBeforeRender, Object.getPrototypeOf(x.a).onBeforeRender);
});

test('100 render: direct children surgery repaired at next render, no 5 s wait', () => {
  const x = saneTree();
  const renderer = new FakeRenderer();
  renderer.render(x.scene, x.cam); /* validate + instrument */
  const cases = [
    ['push cycle', () => x.b.children.push(x.scene), 'cyclesPruned'],
    ['push shared', () => x.c.children.push(x.b), 'sharedPruned'],
    ['splice invalid', () => x.a.children.splice(0, 0, { name: 'junk' }, null), 'invalidPruned'],
    ['unshift cycle', () => x.b.children.unshift(x.a), 'cyclesPruned'],
    ['fill cycle', () => { x.c.children.push(grp('tmp')); x.c.children.fill(x.scene); }, 'cyclesPruned'],
  ];
  for (const [label, surgery, counter] of cases) {
    const before = stats();
    const epochBefore = G.epoch;
    surgery();
    assert.ok(G.epoch > epochBefore, label + ': surgery bumps epoch');
    assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c'],
      label + ': repaired before traversal');
    assert.ok(stats()[counter] > before[counter], label + ': counted in ' + counter);
  }
  /* Surgery before any validation (fresh subtree, never rendered):
   * first render validates, so it is repaired too. */
  const y = saneTree();
  y.b.children.push(y.scene);
  assert.deepEqual(renderer.render(y.scene, y.cam), ['scene', 'a', 'b', 'c']);
  /* sort/reverse/pop/shift/copyWithin also bump the epoch. */
  for (const mutate of [
    () => x.scene.children.reverse(),
    () => x.scene.children.sort(() => 0),
    () => x.scene.children.copyWithin(0, 1),
  ]) {
    const epochBefore = G.epoch;
    mutate();
    assert.ok(G.epoch > epochBefore);
    renderer.render(x.scene, x.cam); /* repair whatever it made */
  }
});

test('100 render: cycle inside render callbacks repaired before traversal resumes', () => {
  const x = saneTree();
  const renderer = new FakeRenderer();
  renderer.render(x.scene, x.cam);
  /* Object onBeforeRender: pushes the scene into its own children
   * mid-render. Post-callback validation prunes it before the walk
   * recurses (in THREE: before the next pass/frame traversal). */
  let before = stats();
  let calls = 0;
  x.b.onBeforeRender = function (r, scene) {
    calls++;
    assert.equal(this, x.b, 'callback this preserved');
    if (calls === 1) x.b.children.push(scene);
  };
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  assert.equal(x.b.children.length, 0);
  assert.equal(stats().callbackValidations, before.callbackValidations + 1);
  assert.equal(stats().callbackRepairs, before.callbackRepairs + 1);
  /* Sane callback (no mutation): no callback validation; at most
   * the camera root revalidates once after the earlier mutation,
   * then repeat renders are pure epoch-cache hits. */
  before = stats();
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  assert.equal(stats().callbackValidations, before.callbackValidations);
  assert.ok(stats().validations <= before.validations + 1);
  before = stats();
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  assert.equal(stats().validations, before.validations, 'epoch-cache hit');
  /* Scene onBeforeRender fires before projection: cycle there must
   * not reach projectObject. */
  before = stats();
  x.scene.onBeforeRender = (r, scene) => { x.c.children.push(scene); };
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  assert.equal(x.c.children.length, 0);
  assert.ok(stats().callbackRepairs > before.callbackRepairs);
  x.scene.onBeforeRender = () => {};
  /* Material onBeforeRender gets the scene root too. */
  before = stats();
  x.b.material.onBeforeRender = (r, scene) => { x.b.children.push(scene); };
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  assert.equal(x.b.children.length, 0);
  assert.ok(stats().callbackRepairs > before.callbackRepairs);
  x.b.material.onBeforeRender = () => {};
  /* onAfterRender / onBeforeShadow: no scene argument for shadow,
   * topmost-ancestor validation covers it. */
  before = stats();
  x.c.onAfterRender = () => { x.c.children.push(x.scene); };
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  assert.equal(x.c.children.length, 0);
  assert.ok(stats().callbackRepairs > before.callbackRepairs);
  x.c.onAfterRender = () => {};
  before = stats();
  x.b.onBeforeShadow = () => { x.b.children.push(x.a); };
  x.b.onBeforeShadow(renderer, x.b, x.cam, null, null, null, null);
  assert.equal(x.b.children.length, 0);
  assert.ok(stats().callbackRepairs > before.callbackRepairs);
  /* BatchedMesh overrides onBeforeRender on its own prototype: its
   * internal default survives unassigned, assignment still wraps. */
  const bm = new T.BatchedMesh(1, 10, 10, new T.MeshBasicMaterial());
  bm.name = 'bm';
  assert.equal(typeof bm.onBeforeRender, 'function');
  assert.equal(bm.onBeforeRender, Object.getPrototypeOf(bm).onBeforeRender);
  x.scene.add(bm);
  before = stats();
  /* Assign before rendering: the unassigned internal default needs
   * real renderer state (stock behaviour), identity asserted above
   * is the preservation proof. */
  bm.onBeforeRender = (r, scene) => { bm.children.push(scene); };
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c', 'bm']);
  assert.equal(bm.children.length, 0);
  assert.ok(stats().callbackRepairs > before.callbackRepairs);
});

test('100 render: add/attach prevention, deep chain, unrepairable skips', async () => {
  const a = grp('a'), b = grp('b'), c = grp('c');
  a.add(b); b.add(c);
  const before = stats();
  c.add(a); c.attach(a); c.add(c);
  assert.equal(c.children.length, 0, 'ancestor/self adds refused');
  assert.ok(stats().addRejected >= before.addRejected + 2);
  assert.equal(stats().attachRejected, before.attachRejected + 1);
  /* Multi-add: refused object skipped, rest land in order. */
  const d = grp('d');
  c.add(a, d);
  assert.deepEqual([...c.children], [d]);
  /* Deep chain by surgery: pruned at the depth cap, iteratively. */
  const root = grp('root');
  let tail = root;
  for (let i = 0; i < 1100; i++) { const n = grp('n' + i); tail.children.push(n); n.parent = tail; tail = n; }
  const res = G.validate(root, { force: true });
  assert.equal(res.ok, true);
  assert.equal(res.nodes, 1025, 'root + 1024 depth cap');
  assert.ok(stats().deepPruned > before.deepPruned);
  /* Frozen children array with a cycle: skip, never hang. */
  const x = saneTree();
  const renderer = new FakeRenderer();
  renderer.render(x.scene, x.cam);
  x.b.children.push(x.scene);
  Object.freeze(x.b.children);
  const callsBefore = renderer.calls.length;
  const skipBefore = stats();
  assert.equal(renderer.render(x.scene, x.cam), undefined);
  assert.equal(renderer.calls.length, callsBefore, 'orig render never ran');
  assert.equal(stats().rendersSkipped, skipBefore.rendersSkipped + 1);
  assert.ok(stats().unrepairable > skipBefore.unrepairable);
  const mats = renderer.compile(x.scene, x.cam, x.scene);
  assert.ok(mats instanceof Set && mats.size === 0);
  assert.equal(await renderer.compileAsync(x.scene, x.cam, x.scene), x.scene);
  /* Invalid roots skip instead of throwing inside THREE. */
  assert.equal(renderer.render(null, x.cam), undefined);
  assert.equal(renderer.render(x.scene, null), undefined);
});

test('100 render: residual pinned — index/length/replacement surgery waits for revalidation', () => {
  const x = saneTree();
  const renderer = new FakeRenderer();
  renderer.render(x.scene, x.cam);
  const epochBefore = G.epoch;
  x.b.children[0] = x.scene; /* index assignment: no epoch bump */
  assert.equal(G.epoch, epochBefore, 'documented residual: epoch unchanged');
  const hit = G.validate(x.scene);
  assert.equal(hit.cached, true, 'cache hit until 5 s window / instrumented mutation');
  /* The 5 s backstop (and any force) still repairs it. */
  const stale = G.validate(x.scene, { now: Date.now() + 5001 });
  assert.equal(stale.cached, false);
  assert.equal(x.b.children.length, 0);
  /* Whole-array replacement likewise, repaired on force. */
  x.b.children = [x.scene];
  assert.equal(G.epoch, epochBefore);
  assert.equal(G.validate(x.scene, { force: true }).ok, true);
  assert.equal(x.b.children.length, 0);
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
});

test('100 render: 10k-node validation bounded, repeat is cache hit', () => {
  const root = grp('big');
  for (let i = 0; i < 100; i++) {
    const branch = grp('branch' + i);
    root.add(branch);
    for (let j = 0; j < 100; j++) branch.add(grp('leaf'));
  }
  const t0 = performance.now();
  const first = G.validate(root, { now: 1000000 });
  const elapsed = performance.now() - t0;
  assert.equal(first.nodes, 10101);
  assert.ok(elapsed < 100, 'one O(n) pass over 10k nodes: ' + elapsed.toFixed(1) + 'ms');
  assert.equal(G.validate(root, { now: 1001000 }).cached, true);
  assert.equal(G.validate(root, { now: 1000000 + 5001 }).cached, false, '5 s backstop');
});

test('100 render: layers under the 98 app guard without editing app.js', () => {
  /* Browser order: runtime guard100 first, app.js guard98 second,
   * wrapRenderer98 instance wrap on top of the prototype wrap. The
   * 98 epoch cache-hits after surgery; guard100 must still repair. */
  const app = read('app.js');
  const segStart = app.indexOf('/* deep-local-98 render cycle guard');
  const segEnd = app.indexOf('/* /deep-local-98 render cycle guard */');
  assert.ok(segStart >= 0 && segEnd > segStart);
  const ctx = vm.createContext({
    console,
    window: {},
    attach98: (parent, object) => {
      object.removeFromParent();
      object.parent = parent;
      parent.children.push(object);
      return parent;
    },
  });
  vm.runInContext(app.slice(segStart, segEnd), ctx);
  const G98 = ctx.UniverseRenderGuard98;
  assert.equal(G98.install(T), true, '98 installs over 100');
  const x = saneTree();
  const renderer = G98.wrapRenderer(new FakeRenderer());
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c']);
  const before98 = { ...G98.stats };
  x.b.children.push(x.scene); /* surgery: 98 epoch unmoved */
  assert.deepEqual(renderer.render(x.scene, x.cam), ['scene', 'a', 'b', 'c'],
    'guard100 repairs under the 98 cache hit');
  assert.equal(x.b.children.length, 0);
  assert.ok(G98.stats.cacheHits > before98.cacheHits, '98 did cache-hit; 100 caught it');
});

test('100 render: WebGPU prototype objects covered by bootstrap install', async () => {
  const Tgpu = await import('../lib/three-r180/build/three.webgpu.js');
  assert.notEqual(Tgpu.Object3D, T.Object3D, 'separate WebGPU THREE build');
  /* Created pre-bootstrap-install, cycle built by stock add. */
  const scene = new Tgpu.Scene(); scene.name = 'gpu-scene';
  const a = new Tgpu.Group(); a.name = 'gpu-a';
  const b = new Tgpu.Group(); b.name = 'gpu-b';
  scene.add(a); a.add(b); b.add(scene);
  assert.equal(b.children.length, 1);
  assert.equal(G.install(Tgpu), true, 'bootstrap install(T) patches WebGPU prototypes');
  assert.equal(G.install(Tgpu), false, 'idempotent');
  assert.equal(Tgpu.WebGPURenderer.prototype.__renderGuard100, true);
  const before = stats();
  b.add(scene);
  assert.equal(b.children.length, 1, 'pre-existing WebGPU objects now refuse cycle adds');
  assert.equal(stats().addRejected, before.addRejected + 1);
  const res = G.validate(scene, { force: true });
  assert.equal(res.ok, true);
  assert.equal(b.children.length, 0, 'pre-existing WebGPU cycle repaired');
  /* Callback wrap works on the WebGPU prototype too. */
  b.onBeforeRender = (r, s) => { b.children.push(s); };
  b.onBeforeRender(null, scene, null);
  assert.equal(b.children.length, 0);
});

test('100 render: wiring — runtime before bootstrap before app, stamp 100', () => {
  const runtime = read('universe-runtime.js');
  const bootstrap = read('renderer-bootstrap.js');
  assert.match(runtime, /root\.UniverseRenderGuard100=guard/);
  assert.match(runtime, /install\(root\.THREE\)/, 'runtime installs on WebGL THREE at load');
  assert.match(bootstrap, /window\.UniverseRenderGuard100\?\.install\(T\)/);
  assert.ok(bootstrap.indexOf('UniverseRenderGuard100') < bootstrap.indexOf('window.THREE='),
    'WebGPU install before THREE replacement / world app start');
  for (const page of ['simulation.html', 'observation.html']) {
    const html = read(page);
    const threeAt = html.indexOf('lib/three.min.js');
    const runtimeAt = html.indexOf('universe-runtime.js');
    const bootstrapAt = html.indexOf('renderer-bootstrap.js');
    assert.ok(threeAt >= 0 && threeAt < runtimeAt && runtimeAt < bootstrapAt,
      page + ': three -> runtime (guard100) -> bootstrap');
  }
  assert.match(read('universe-build.js'), /STAMP = '2026-12-21-deep-local-153'/,
    'stamp bumped to deep-local-101 by coordinator finish');
});

test('100 render: guard100 stats folded into recorder + UniverseStatus', () => {
  const app = read('app.js');
  const fold = /renderGraph100:window\.UniverseRenderGuard100\?\.stats\?Object\.assign\(\{\},window\.UniverseRenderGuard100\.stats\):null/g;
  assert.equal((app.match(fold) || []).length, 2,
    'recorder snapshot + UniverseStatus both carry a read-only copy');
  assert.match(app, /renderGraph:Object\.assign\(\{\},renderGuardStats98\),[\s\S]{0,200}renderGraph100:/);
  /* Generated worlds carry the fold too (regen, not source-only). */
  for (const bundle of ['simulation-app.js', 'observation-app.js'])
    assert.equal((read(bundle).match(fold) || []).length, 2, bundle);
});
