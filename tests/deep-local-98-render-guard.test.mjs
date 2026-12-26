/* deep-local-98 tranche (local only, no stamp bump, worlds not
 * regenerated): render cycle guard. The *98 walks bound app-code
 * traversal, but renderer.render/compile recurse inside THREE
 * (matrix update, projectObject, shadow map, compile light gather):
 * a cyclic graph hangs them, a shared graph re-projects
 * exponentially, a deep chain overflows the stack, and stock
 * Object3D.add creates the cycle (a.add(b); b.add(a)).
 * Proof shape: (1) sane tree rendering/structure bit-identical and
 * add/remove/attach semantics preserved, (2) add/attach cycle and
 * depth refusal, (3) pre-render/compile repair of direct-surgery
 * cycle/shared/duplicate/invalid/deep graphs with honest counters
 * and recorder events, (4) epoch cache makes repeat passes O(1),
 * mutation and the 5 s window revalidate, (5) unrepairable graph
 * skips render/compile instead of hanging, (6) source wiring:
 * guard installed in app.js, the one renderer wrapped, recorder
 * snapshot carries renderGraph, stamp unbumped. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const T = req('../lib/three-r180/build/three.cjs');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

const segStart = app.indexOf('var MAX_RENDER_DEPTH98=1024;'); /* integrate231: opening comment trimmed for shell budget; guard code intact */
const segEnd = app.indexOf('/* /deep-local-98 render cycle guard */');
assert.ok(segStart >= 0 && segEnd > segStart, 'guard segment present');
const seg = app.slice(segStart, segEnd);

const events = [];
const attachCalls = [];
const ctx = vm.createContext({
  console,
  window: {
    UniverseFlightRecorder: {
      event: (type, data) => events.push({ type, data }),
    },
  },
  /* Stand-in for the app-scope attach98 helper the guard wraps. */
  attach98: (parent, object) => {
    attachCalls.push([parent, object]);
    object.removeFromParent();
    object.parent = parent;
    parent.children.push(object);
    return parent;
  },
});
vm.runInContext(seg, ctx);
const G = ctx.UniverseRenderGuard98;
assert.ok(G && G.stats && typeof G.validate === 'function');
assert.equal(ctx.window.UniverseRenderGuard98, G);
assert.equal(G.install(T), true, 'guard installs on THREE r180');
assert.equal(G.install(T), false, 'install is idempotent');

const stats = () => ({ ...G.stats });
const grp = (name) => { const g = new T.Group(); g.name = name; return g; };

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
/* Recursive stand-in for THREE-internal render traversal: hangs or
 * overflows on a corrupt graph exactly like projectObject does. */
function fakeRenderer() {
  const calls = [];
  return {
    calls,
    render(scene, camera) {
      calls.push(['render', scene && scene.name]);
      scene.updateMatrixWorld();
      if (camera && camera.parent === null) camera.updateMatrixWorld();
      const names = [];
      scene.traverse((o) => names.push(o.name));
      return names;
    },
    compile(scene, camera, targetScene) {
      calls.push(['compile', scene && scene.name]);
      (targetScene || scene).traverseVisible(() => {});
      scene.traverseVisible(() => {});
      return new Set(['mat']);
    },
    compileAsync(scene, camera, targetScene) {
      return Promise.resolve(this.compile(scene, camera, targetScene))
        .then(() => scene);
    },
  };
}
const structure = (root) => {
  const out = [];
  root.traverse((o) => out.push([
    o.name,
    o.parent ? o.parent.name : null,
    o.children.map((k) => k.name),
    [...o.matrixWorld.elements],
  ]));
  return out;
};

test('98 render guard: sane tree bit-identical, semantics preserved', () => {
  const x = saneTree(); /* guarded (prototype patched) */
  const before = stats();
  const renderer = G.wrapRenderer(fakeRenderer());
  const names = renderer.render(x.scene, x.cam);
  assert.deepEqual(names, ['scene', 'a', 'b', 'c']);
  const after = stats();
  assert.equal(after.cyclesPruned, before.cyclesPruned);
  assert.equal(after.sharedPruned, before.sharedPruned);
  assert.equal(after.invalidPruned, before.invalidPruned);
  assert.equal(after.deepPruned, before.deepPruned);
  assert.equal(after.parentFixed, before.parentFixed);
  /* Structure + matrices equal a fresh identical tree rendered
   * through the same recursive traversal. */
  const y = saneTree();
  y.scene.updateMatrixWorld();
  assert.deepEqual(structure(x.scene), structure(y.scene));
  /* Multi-add order, reparent, remove, clear, attach: stock. */
  const p = grp('p'), q = grp('q'), r = grp('r'), s = grp('s');
  assert.equal(p.add(q, r), p);
  assert.deepEqual(p.children, [q, r]);
  assert.equal(s.add(r), s); /* reparent */
  assert.deepEqual(p.children, [q]);
  assert.equal(r.parent, s);
  p.remove(q);
  assert.deepEqual(p.children, []);
  assert.equal(q.parent, null);
  s.clear();
  assert.deepEqual(s.children, []);
  assert.equal(r.parent, null);
  const host = grp('host'), guest = grp('guest');
  guest.position.set(5, 0, 0);
  assert.equal(host.attach(guest), host);
  assert.equal(guest.parent, host);
  /* Non-Object3D add still reaches stock THREE (console.error). */
  const origError = console.error; let errors = 0;
  console.error = () => { errors++; };
  try { p.add({ not: 'object3d' }); } finally { console.error = origError; }
  assert.equal(errors, 1);
  assert.deepEqual(p.children, []);
});

test('98 render guard: add/attach refuse cycles, multi-add keeps rest', () => {
  const before = stats();
  const a = grp('a'), b = grp('b'), c = grp('c');
  a.add(b); b.add(c);
  c.add(a); /* would close a->b->c->a */
  assert.deepEqual(c.children, []);
  assert.equal(a.parent, null);
  b.add(b); /* self */
  assert.deepEqual(b.children, [c]);
  const d = grp('d'), e = grp('e');
  c.add(d, a, e); /* ancestor in the middle: neighbours still land */
  assert.deepEqual(c.children, [d, e]);
  assert.equal(stats().addRejected, before.addRejected + 3);
  /* attach + attach98 same refusal. */
  c.attach(a);
  assert.equal(a.parent, null);
  assert.deepEqual(c.children, [d, e]);
  const callsBefore = attachCalls.length;
  ctx.attach98(c, a);
  assert.equal(attachCalls.length, callsBefore, 'attach98 cycle never runs');
  assert.equal(stats().attachRejected, before.attachRejected + 2);
  const free = grp('free');
  ctx.attach98(c, free);
  assert.equal(free.parent, c);
  /* Recorder saw the rejection (throttled, at least the first). */
  assert.ok(events.some((ev) => ev.type === 'render-graph-guard' &&
    (ev.data.kind === 'add-rejected' || ev.data.kind === 'attach-rejected')));
});

test('98 render guard: add refuses past the depth cap, bounded', () => {
  const root = grp('d0');
  let node = root, depth = 0;
  for (;;) {
    const next = grp('d' + (depth + 1));
    node.add(next);
    if (next.parent !== node) break;
    node = next; depth++;
    assert.ok(depth <= G.maxDepth + 1, 'chain never exceeds cap');
  }
  assert.equal(depth, G.maxDepth, 'deepest kept node sits at the cap');
  /* The capped chain still renders recursively without overflow. */
  const renderer = G.wrapRenderer(fakeRenderer());
  const names = renderer.render(root, new T.PerspectiveCamera());
  assert.equal(names.length, G.maxDepth + 1);
});

test('98 render guard: pre-render repair of direct-surgery corruption', () => {
  const { scene, a, b, c, cam } = saneTree();
  const shared = grp('shared');
  a.add(shared);
  /* Direct array surgery bypassing add(): cycle, self-loop, shared
   * second edge, duplicate edge, invalid children, wrong parent. */
  b.children.push(scene); scene.parent = b;
  c.children.push(c);
  c.children.push(shared);
  a.children.push(b);
  c.children.push(null, 'junk', { visible: true });
  const orphan = grp('orphan');
  orphan.parent = c; /* parent pointer lies about the kept edge */
  c.children.push(orphan);
  cam.children.push(cam); /* camera root corrupt too */
  const before = stats();
  const renderer = G.wrapRenderer(fakeRenderer());
  const names = renderer.render(scene, cam);
  assert.deepEqual(names, ['scene', 'a', 'b', 'shared', 'c', 'orphan']);
  assert.deepEqual(b.children, []);
  assert.equal(scene.parent, null, 'root parent cycle cleared');
  assert.deepEqual(c.children, [orphan]);
  assert.equal(orphan.parent, c);
  assert.deepEqual(cam.children, []);
  const after = stats();
  assert.ok(after.cyclesPruned >= before.cyclesPruned + 3, 'scene/self/camera cycles');
  assert.ok(after.sharedPruned >= before.sharedPruned + 2, 'shared + duplicate');
  assert.ok(after.invalidPruned >= before.invalidPruned + 3, 'invalid children');
  assert.ok(after.parentFixed > before.parentFixed);
  assert.equal(after.rendersSkipped, before.rendersSkipped);
  /* Second render: epoch unchanged, O(1) cache hit, same output. */
  const mid = stats();
  assert.deepEqual(renderer.render(scene, cam), names);
  assert.ok(stats().cacheHits > mid.cacheHits);
  assert.equal(stats().nodesChecked, mid.nodesChecked);
  /* A graph mutation bumps the epoch and forces revalidation. */
  scene.add(grp('late'));
  const preMut = stats();
  renderer.render(scene, cam);
  assert.ok(stats().validations > preMut.validations);
});

test('98 render guard: deep and shared-exponential graphs stay linear', () => {
  /* 5000-deep direct-surgery chain: pruned at the depth cap. */
  const root = grp('deep0');
  let node = root;
  for (let i = 1; i < 5000; i++) {
    const next = grp('deep' + i);
    next.parent = node;
    node.children.push(next);
    node = next;
  }
  const before = stats();
  const res = G.validate(root, { force: true });
  assert.equal(res.ok, true);
  assert.equal(res.nodes, G.maxDepth + 1);
  assert.equal(stats().deepPruned, before.deepPruned + 1);
  let count = 0;
  root.traverse(() => { count++; }); /* recursion now bounded */
  assert.equal(count, G.maxDepth + 1);
  /* Shared DAG that is 2^40 paths unguarded: each level shares the
   * next node under two parents by direct surgery. */
  const levels = [grp('L0')];
  for (let i = 1; i <= 40; i++) levels.push(grp('L' + i));
  for (let i = 0; i < 40; i++) {
    const left = grp('left' + i), right = grp('right' + i);
    levels[i].children.push(left, right);
    left.parent = levels[i]; right.parent = levels[i];
    left.children.push(levels[i + 1]);
    right.children.push(levels[i + 1]);
    levels[i + 1].parent = left;
  }
  const dagBefore = stats();
  const dag = G.validate(levels[0], { force: true });
  assert.equal(dag.ok, true);
  assert.equal(dag.nodes, 41 + 80);
  assert.equal(stats().sharedPruned, dagBefore.sharedPruned + 40);
  count = 0;
  levels[0].traverse(() => { count++; });
  assert.equal(count, dag.nodes);
  /* Node cap: truncated edges pruned and counted. */
  const wide = grp('wide');
  for (let i = 0; i < 50; i++) { const k = grp('w' + i); k.parent = wide; wide.children.push(k); }
  const capBefore = stats();
  const capped = G.validate(wide, { force: true, maxNodes: 10 });
  assert.equal(capped.nodes, 10);
  assert.equal(stats().truncatedPruned, capBefore.truncatedPruned + 41);
});

test('98 render guard: compile/compileAsync roots repaired', async () => {
  const { scene, a, cam } = saneTree();
  const node = grp('warm');
  node.children.push(node); /* cyclic warmup subtree */
  a.children.push(scene); /* cyclic target scene */
  const renderer = G.wrapRenderer(fakeRenderer());
  const mats = renderer.compile(node, cam, scene);
  assert.ok(mats instanceof Set && mats.has('mat'));
  assert.deepEqual(node.children, []);
  assert.deepEqual(a.children.map((k) => k.name), ['b']);
  const again = grp('warm2');
  again.children.push(again);
  const resolved = await renderer.compileAsync(again, cam, scene);
  assert.equal(resolved, again);
  assert.deepEqual(again.children, []);
});

test('98 render guard: unrepairable graph skips, never hangs', async () => {
  const scene = new T.Scene(); scene.name = 'frozen-scene';
  const a = grp('fa');
  scene.add(a);
  a.children.push(scene);
  Object.freeze(a.children); /* splice will throw */
  const renderer = G.wrapRenderer(fakeRenderer());
  const cam = new T.PerspectiveCamera();
  const before = stats();
  assert.equal(renderer.render(scene, cam), undefined);
  assert.equal(renderer.calls.length, 0, 'orig render never ran');
  assert.equal(stats().rendersSkipped, before.rendersSkipped + 1);
  assert.ok(stats().unrepairable > before.unrepairable);
  const mats = renderer.compile(scene, cam, scene);
  /* Set from the vm realm: check shape, not host instanceof. */
  assert.ok(mats && typeof mats.has === 'function' && mats.size === 0);
  assert.equal(await renderer.compileAsync(scene, cam, scene), scene);
  assert.ok(stats().compilesSkipped >= before.compilesSkipped + 2);
  /* Invalid roots skip too. */
  assert.equal(renderer.render(null, cam), undefined);
  assert.equal(renderer.render(scene, null), undefined);
  assert.ok(stats().invalidRoots > before.invalidRoots);
});

test('98 render guard: frozen node stamp fallback still repairs', () => {
  const scene = new T.Scene(); scene.name = 'frozen-node-scene';
  const a = grp('fa2'), b = grp('fb2'), frozen = grp('frozen');
  scene.add(a, b);
  a.children.push(frozen); frozen.parent = a;
  b.children.push(frozen); /* shared second edge */
  Object.freeze(frozen); /* refuses the visited stamp + parent fix */
  const before = stats();
  const res = G.validate(scene, { force: true });
  assert.equal(res.ok, true);
  assert.deepEqual(a.children, [frozen]);
  assert.deepEqual(b.children, []);
  assert.equal(stats().sharedPruned, before.sharedPruned + 1);
});

test('98 render guard: cache window and 10k-node cost', () => {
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
  const hit = G.validate(root, { now: 1001000 });
  assert.equal(hit.cached, true);
  const stale = G.validate(root, { now: 1000000 + 5001 });
  assert.equal(stale.cached, false, '5 s window forces revalidation');
  assert.equal(stale.nodes, 10101);
});

test('98 render guard: app wiring, recorder counters, stamp unbumped', () => {
  assert.ok(app.includes('installRenderCycleGuard98(typeof THREE'));
  assert.ok(app.includes('wrapRenderer98(renderer);'));
  /* Recorder snapshot + UniverseStatus both carry the counters. */
  assert.equal(
    (app.match(/renderGraph:Object\.assign\(\{\},renderGuardStats98\)/g) || []).length, 2);
  /* Guard segment sits after the shared *98 helper segment (which
   * stays byte-identical across files) and before scene creation. */
  const helperAt = app.indexOf('function ancestors98');
  const sceneAt = app.indexOf('var scene=isSimulationEntry()');
  assert.ok(segStart > helperAt && segStart < sceneAt);
  /* The wrapped renderer is created before the wrap call, and no
   * second WebGLRenderer in app.js bypasses it. */
  assert.equal((app.match(/new THREE\.WebGLRenderer/g) || []).length, 1);
  assert.ok(app.indexOf('new THREE.WebGLRenderer') <
    app.indexOf('wrapRenderer98(renderer);'));
  assert.match(read('universe-build.js'),
    /STAMP = '2026-12-26-deep-local-229'/);
});
