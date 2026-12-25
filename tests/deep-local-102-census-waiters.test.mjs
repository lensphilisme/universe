/* deep-local-102 tranche B (local only, no stamp bump, headless
 * != fixed): census/visited Set pooling + texture waiter bound.
 * - universe-surface-passes.js: visitedCount/census/layeredPaths
 *   and hideList's ancestor walk reuse one clear-and-reuse
 *   scratch bundle (busy/reentrant or throwing walks fall back /
 *   release in finally); counts bit-identical across repeats,
 *   interleavings, truncation and reentrancy.
 * - app.js flight census: the nine job Sets + queued/seenRT/
 *   stack are one pooled bundle, cleared on publish, deferral
 *   drop, expiry and new-job creation; chunked == unchunked;
 *   a reentrant call defers instead of corrupting the job.
 * - universe-runtime.js texture queue: waiters bounded per job
 *   (default 32) and total (default 512) — legit callers are
 *   single-flight (1 waiter/job), so this is headroom only.
 *   Non-essential excess sheds itself with QueueShedError
 *   (waiter-cap / waiter-total-cap), essential admitted above
 *   the cap counted as waiterOverflow; abort/cancel/timeout
 *   accounting returns report().waiters to 0.
 * No quality/threshold/admission change under the caps. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const SP = require('../universe-surface-passes.js');
const R = require('../universe-runtime.js');
const P = R.BASE_TEX_PRIORITY;
const isShed = (reason) => (e) => e.name === 'QueueShedError' &&
  e.code === 'TEXTURE_QUEUE_SHED' && e.reason === reason;

/* ---------------- surface-passes pooled walks ---------------- */

const node = (mask, kids = [], extra = {}) =>
  ({ children: kids, visible: true, layers: { mask }, ...extra });
function sampleTree() {
  const shared = node(2, [node(1, [], { isMesh: true })], { isMesh: true, name: 'shared' });
  const hidden = node(1, [node(4, [], { isMesh: true, name: 'halo' })], { visible: false });
  const root = node(1, [
    node(1, [shared, node(1, [], { isLight: true, matrixAutoUpdate: true })], { name: 'group' }),
    shared, /* shared subtree: counted once, skipped once */
    hidden,
    node(6, [], { isMesh: true, name: 'both', castShadow: true }),
    null, 'junk',
  ], { name: 'scene' });
  root.children[0].children.push(root); /* cycle back to root */
  return root;
}

test('102 surface: repeated/interleaved census+visited+layered identical, no cross-talk', () => {
  const a = sampleTree(), b = node(1, [node(2, [], { isMesh: true, name: 'x' })]);
  const c1 = SP.census(a), v1 = SP.visitedCount(a, {}), l1 = SP.layeredPaths(a, {});
  const cb = SP.census(b);
  assert.equal(cb.nodes, 2);
  assert.deepEqual(SP.census(a), c1, 'census after another tree: scratch cleared');
  assert.equal(SP.visitedCount(a, {}), v1);
  assert.deepEqual(SP.layeredPaths(a, {}), l1);
  assert.deepEqual(SP.census(a), c1, 'third run still identical');
  assert.ok(c1.sharedSkipped >= 2, 'shared+cycle counted: ' + c1.sharedSkipped);
  assert.equal(c1.invalidSkipped, 2);
  /* Truncation break must not leave scratch seeded for next walk. */
  const trunc = SP.census(a, 2);
  assert.equal(trunc.nodes, 2); assert.ok(trunc.truncated > 0);
  assert.deepEqual(SP.census(a), c1, 'full census exact after truncated one');
});

test('102 surface: reentrant walk (poison getter) and throwing getter leave outer counts exact', () => {
  const other = node(1, [node(1, [], { isMesh: true }), node(1, [], { isMesh: true })]);
  let inner = null, fired = false;
  const trap = node(1, [node(1, [], { isMesh: true })]);
  Object.defineProperty(trap, 'visible', {
    get() {
      if (!fired) { fired = true; inner = SP.census(other); SP.visitedCount(other, {}); }
      return true;
    },
  });
  const root = node(1, [trap, node(1, [], { isMesh: true })]);
  const c = SP.census(root);
  assert.equal(inner.nodes, 3, 'inner reentrant census exact on fresh fallback');
  assert.equal(c.nodes, 4, 'outer census uncorrupted by reentrancy');
  assert.equal(c.drawables[1], 2);
  assert.deepEqual(SP.census(root), c, 'scratch reusable after reentrancy');

  const bomb = node(1, []);
  Object.defineProperty(bomb, 'children', { get() { throw new Error('poison'); } });
  assert.throws(() => SP.census(node(1, [bomb])), /poison/);
  assert.equal(SP.census(other).nodes, 3, 'busy released in finally after throw');
  assert.equal(SP.visitedCount(other, {}), 3);
});

test('102 surface: hideList/prune/report repeat-identical incl. parent cycle', () => {
  const scene = node(1, []); scene.name = 'scene';
  const group = node(1, []); group.parent = scene; scene.children.push(group);
  const dome = node(4, [], { isMesh: true, name: 'dome' });
  const pad = node(1, [node(1, [], { isMesh: true })], { name: 'pad' });
  const sun = node(2, [], { isLight: true, name: 'globeSun' });
  group.children.push(dome, pad, sun);
  dome.parent = pad.parent = sun.parent = group;
  const globe = node(2, [node(2, [], { isMesh: true })], { name: 'globe' });
  globe.parent = scene; scene.children.push(globe);
  const ctx = { scene, group, borrowed: [globe], sky: { dome, globeSun: sun } };
  const h1 = SP.hideList('atmosphere', ctx).slice();
  assert.deepEqual(SP.hideList('atmosphere', ctx), h1, 'hideList repeat identical');
  assert.ok(h1.includes(pad) && h1.includes(globe) && !h1.includes(dome));
  const r1 = SP.report(ctx), r2 = SP.report(ctx);
  assert.deepEqual(r2, r1, 'report repeat identical (breakdown censuses pooled)');
  assert.equal(pad.visible, true, 'prune restored after report');
  /* Parent cycle cannot hang the pooled ancestor walk. */
  const cycGroup = node(1, []); const cycParent = node(1, []);
  cycGroup.parent = cycParent; cycParent.parent = cycGroup;
  assert.deepEqual(SP.hideList('surface', { scene, group: cycGroup, borrowed: [], sky: {} }), []);
  assert.deepEqual(SP.hideList('atmosphere', ctx), h1, 'exact after cycle walk');
  const src = read('universe-surface-passes.js');
  assert.equal((src.match(/new Set/g) || []).length, 2,
    'only scratch init + reentrant fallback allocate Sets');
});

/* ---------------- app.js flight census pooling ---------------- */

function censusHarness(state) {
  const app = read('app.js');
  const seg = app.slice(app.indexOf('var _frCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  let clock = 1000, stepMs = 0;
  const window = { __textureUploadQueue: () => ({ queuedBytes: 0 }) };
  const ctx = vm.createContext({
    console,
    performance: { now: () => (clock += stepMs) },
    lcSurf: () => ({ lunxRoot: state.root, importedPad: null }),
    destinationReturnModel: null,
    scene: { children: [], environment: null },
    surfCache: {},
    window,
  });
  vm.runInContext(seg, ctx);
  return { ctx, window, advance: (ms) => { clock += ms; },
    setStep: (ms) => { stepMs = ms; } };
}
function censusTree(n) {
  const tex = { isTexture: true, image: { width: 256, height: 256, src: 'a.jpg' } };
  const mat = { map: tex };
  const geo = { attributes: { position: { array: new Float32Array(30) } }, index: null };
  const leaves = Array.from({ length: n }, () =>
    ({ children: [], geometry: geo, material: mat }));
  const shared = { children: leaves.slice(0, 5) };
  return { root: { children: [...leaves, shared, shared] }, leaves };
}
const censusFields = (c) => JSON.parse(JSON.stringify({ /* vm-realm objects */
  referencedTextures: c.referencedTextures,
  uniqueTextureImages: c.uniqueTextureImages,
  referencedGeometries: c.referencedGeometries,
  referencedMaterials: c.referencedMaterials,
  textureMiBEstimate: c.textureMiBEstimate,
  geometryMiBEstimate: c.geometryMiBEstimate,
  censusNodes: c.censusNodes,
  censusNodesByScope: c.censusNodesByScope,
  censusDuplicateNodesSkipped: c.censusDuplicateNodesSkipped,
  censusInvalidNodesSkipped: c.censusInvalidNodesSkipped,
  residencyTotalMiBEstimate: c.residencyTotalMiBEstimate,
  textureMiBBySize: c.textureMiBBySize,
}));
function runToComplete(h) {
  let c = h.ctx.flightRecorderCensus(), calls = 0;
  while (c.censusPartial && calls < 500) { c = h.ctx.flightRecorderCensus(); calls++; }
  assert.equal(c.censusPartial, false, 'census completed');
  return c;
}

test('102 flight census: chunked equals unchunked bit-identical on counted fields', () => {
  const t1 = censusTree(3000), t2 = censusTree(3000);
  const whole = runToComplete(censusHarness({ root: t1.root }));
  const h = censusHarness({ root: t2.root });
  h.setStep(10); /* budget trips every 512 nodes */
  const chunked = runToComplete(h);
  assert.ok(chunked.censusChunks > 1, 'actually chunked: ' + chunked.censusChunks);
  assert.deepEqual(censusFields(chunked), censusFields(whole));
  assert.equal(whole.referencedTextures, 1, 'shared texture counted once');
  assert.equal(whole.referencedGeometries, 1);
  assert.equal(whole.referencedMaterials, 1);
});

test('102 flight census: no retention across jobs — same nodes recount, smaller tree exact', () => {
  const t = censusTree(100);
  const state = { root: t.root };
  const h = censusHarness(state);
  const c1 = runToComplete(h);
  h.advance(40000); /* cache expiry */
  const c2 = runToComplete(h);
  assert.deepEqual(censusFields(c2), censusFields(c1),
    'same node objects counted again (visited cleared on publish)');
  h.advance(40000);
  state.root = { children: t.leaves.slice(0, 3) }; /* subset of same objects */
  const c3 = runToComplete(h);
  assert.equal(c3.censusNodesByScope.flight, 4, 'subset exact, nothing retained');
  assert.equal(c3.referencedTextures, 1);
});

test('102 flight census: deferral retains job (198perf), 120s idle expiry restart exact', () => {
  const t = censusTree(20000);
  const h = censusHarness({ root: t.root });
  h.setStep(10);
  let c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, true);
  h.window.__anticipateLevel = 'critical';
  c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusDeferred, true); assert.equal(c.censusJobDropped, false); assert.equal(c.censusJobRetained, true); /*198perf owner total0: drop-on-defer restarted forever*/
  h.window.__anticipateLevel = undefined;
  c = runToComplete(h);
  assert.equal(c.censusNodesByScope.flight, 20002, 'exact after defer+resume');
  /* Expiry: partial job older than 120 s is discarded, not resumed. */
  const h2 = censusHarness({ root: censusTree(20000).root });
  h2.setStep(10);
  assert.equal(h2.ctx.flightRecorderCensus().censusPartial, true);
  h2.advance(130000); h2.setStep(0);
  const c2 = runToComplete(h2);
  assert.equal(c2.censusNodesByScope.flight, 20002, 'exact after expiry restart');
  assert.equal(c2.censusChunks, 1, 'fresh job, expired chunks not resumed');
});

test('102 flight census: reentrant call defers, outer job uncorrupted', () => {
  const t = censusTree(50);
  const state = { root: t.root };
  const h = censusHarness(state);
  let inner = null, fired = false;
  const trap = { children: [] };
  Object.defineProperty(trap, 'geometry', {
    get() {
      if (!fired) { fired = true; inner = h.ctx.flightRecorderCensus(); }
      return null;
    },
  });
  t.root.children.push(trap);
  const c = runToComplete(h);
  assert.equal(inner.censusDeferred, true, 'reentrant call deferred honestly');
  assert.equal(inner.censusReentrant, true);
  assert.equal(inner.censusJobDropped, false, 'job untouched by reentrant call');
  assert.equal(c.censusNodesByScope.flight, 53, 'outer totals exact');
  const src = read('app.js');
  const seg = src.slice(src.indexOf('var _frCensus'),
    src.indexOf('if(window.UniverseFlightRecorder){'));
  assert.equal((seg.match(/new Set\(\)/g) || []).length, 10,
    'only the pooled bundle allocates Sets in the census segment');
});

/* ---------------- texture queue waiter bound ---------------- */

test('102 waiters: defaults, poison caps sanitised', () => {
  const q = R.createTextureQueue(1);
  assert.equal(q.report().maxWaitersPerJob, 32);
  assert.equal(q.report().maxWaiters, 512);
  assert.equal(q.report().waiters, 0);
  assert.equal(q.report().waiterOverflow, 0);
  for (const bad of [NaN, Infinity, 0, -3, 'x']) {
    const r = R.createTextureQueue(1, () => true,
      { maxWaitersPerJob: bad, maxWaiters: bad }).report();
    assert.equal(r.maxWaitersPerJob, 32, 'bad per-job cap ' + bad);
    assert.equal(r.maxWaiters, 512, 'bad total cap ' + bad);
  }
  const r2 = R.createTextureQueue(1, () => true,
    { maxWaitersPerJob: 2.9, maxWaiters: 1e9 }).report();
  assert.equal(r2.maxWaitersPerJob, 2);
  assert.equal(r2.maxWaiters, 65536, 'total cap clamped');
});

test('102 waiters: per-job cap sheds excess join, job/key untouched, no promotion', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxWaitersPerJob: 3 });
  const order = [];
  const a = [0, 1, 2].map(() => q.request(() => { order.push('a'); return 'A'; },
    P.hires, { key: 'a' }));
  const b = q.request(() => { order.push('b'); return 'B'; }, P.planet, { key: 'b' });
  assert.equal(q.report().waiters, 4);
  assert.equal(q.report().deduped, 2, 'two admitted joins');
  const excess = q.request(() => 'never', P.approach, { key: 'a' });
  await assert.rejects(excess, isShed('waiter-cap'));
  const rep = q.report();
  assert.equal(rep.shed, 1); assert.equal(rep.shedIncoming, 1);
  assert.equal(rep.shedWaiters, 1); assert.equal(rep.deduped, 2,
    'shed join is not counted deduped');
  assert.deepEqual(rep.lastShed, { priority: P.approach, reason: 'waiter-cap', queued: 2 });
  assert.equal(rep.failed, 0); assert.equal(rep.cancelled, 0);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all([...a, b]), ['A', 'A', 'A', 'B'],
    'existing waiters settle normally, same value');
  assert.deepEqual(order, ['b', 'a'],
    'shed approach join did not promote the hires job past planet');
  assert.equal(q.report().waiters, 0, 'waiter accounting drains to 0');
  assert.equal(await q.request(() => 'A2', P.hires, { key: 'a' }), 'A2',
    'key clean after drain, retry joins/starts fresh');
});

test('102 waiters: essential join above per-job cap admitted, counted overflow', async () => {
  let allowed = false;
  const events = [];
  globalThis.UniverseFlightRecorder = { event: (n, d) => events.push([n, d]) };
  try {
    const q = R.createTextureQueue(1, () => allowed, { maxWaitersPerJob: 2 });
    const a = q.request(() => 'A', P.hires, { key: 'a' });
    const b = q.request(() => 'never', P.hires, { key: 'a' });
    const shedJoin = q.request(() => 'never', P.hires, { key: 'a' });
    await assert.rejects(shedJoin, isShed('waiter-cap'));
    const essential = q.request(() => 'never', P.essential, { key: 'a' });
    assert.equal(q.report().waiterOverflow, 1, 'essential overflow counted, not silent');
    assert.ok(events.some(([n]) => n === 'queue-shed'), 'shed recorder event');
    assert.ok(events.some(([n]) => n === 'queue-waiter-overflow'),
      'overflow recorder event');
    allowed = true; q.pump();
    assert.deepEqual(await Promise.all([a, b, essential]), ['A', 'A', 'A']);
    assert.equal(q.report().waiters, 0);
  } finally { delete globalThis.UniverseFlightRecorder; }
});

test('102 waiters: total cap sheds new job and join; essential admitted above', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed,
    { maxWaitersPerJob: 10, maxWaiters: 2 });
  const a = q.request(() => 'A', P.hires, { key: 'a' });
  const b = q.request(() => 'B', P.hires, { key: 'b' });
  await assert.rejects(q.request(() => 'C', P.hires, { key: 'c' }),
    isShed('waiter-total-cap'), 'new non-essential job sheds itself at total cap');
  await assert.rejects(q.request(() => 'never', P.approach, { key: 'a' }),
    isShed('waiter-total-cap'), 'join sheds at total cap even with per-job room');
  const essential = q.request(() => 'E', P.essential, { key: 'e' });
  assert.equal(q.report().waiterOverflow, 1);
  assert.equal(q.report().waiters, 3, 'essential admitted above total cap');
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all([a, b, essential]), ['A', 'B', 'E']);
  assert.equal(q.report().waiters, 0);
  assert.equal(await q.request(() => 'C', P.hires, { key: 'c' }), 'C',
    'shed key never registered, clean retry after drain');
});

test('102 waiters: queue-full displacement needs no waiter check (net total flat)', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed,
    { maxQueued: 2, maxWaiters: 2, maxWaitersPerJob: 10 });
  const idle = q.request(() => 'idle', P.idle, { key: 'idle' });
  const hires = q.request(() => 'hires', P.hires, { key: 'hires' });
  const approach = q.request(() => 'approach', P.approach, { key: 'approach' });
  await assert.rejects(hires, isShed('priority-displaced'));
  assert.equal(q.report().waiters, 2, 'displacement freed the victim waiter');
  assert.equal(q.report().shedQueued, 1);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all([idle, approach]), ['idle', 'approach']);
  assert.equal(q.report().waiters, 0);
});

test('102 waiters: abort/cancel/timeout accounting exact, keys reusable', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxWaitersPerJob: 10 });
  const ac = new AbortController();
  const a = q.request(() => 'A', P.hires, { key: 'a' });
  const b = q.request(() => 'never', P.hires, { key: 'a', signal: ac.signal });
  assert.equal(q.report().waiters, 2);
  ac.abort();
  await assert.rejects(b, (e) => e.name === 'AbortError');
  assert.equal(q.report().waiters, 1, 'aborted waiter decremented once');
  allowed = true; q.pump();
  assert.equal(await a, 'A', 'remaining waiter unaffected');
  assert.equal(q.report().waiters, 0);

  /* Cancel with several waiters: all settle, count to 0. */
  let allowed2 = false;
  const q2 = R.createTextureQueue(1, () => allowed2);
  const ps = [0, 1, 2].map(() => q2.request(() => 'X', P.hires, { key: 'x' }));
  assert.equal(q2.cancel('x'), true);
  for (const p of ps) await assert.rejects(p, (e) => e.name === 'AbortError');
  assert.equal(q2.report().waiters, 0);
  allowed2 = true;
  assert.equal(await q2.request(() => 'X2', P.hires, { key: 'x' }), 'X2');

  /* Timeout of a running job with joined waiters. */
  const q3 = R.createTextureQueue(1);
  const hang = () => new Promise(() => {});
  const t1 = q3.request(hang, P.hires, { key: 't', timeoutMs: 100 });
  const t2 = q3.request(hang, P.hires, { key: 't', timeoutMs: 100 });
  assert.equal(q3.report().waiters, 2);
  await assert.rejects(t1, (e) => e.name === 'TimeoutError');
  await assert.rejects(t2, (e) => e.name === 'TimeoutError');
  assert.equal(q3.report().waiters, 0, 'timeout decrements every waiter');
  assert.equal(q3.report().timedOut, 1);
});

test('102 waiters: default cap bounds a join flood at 32, legit single waiter untouched', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed);
  const admitted = [], shedPs = [];
  for (let i = 0; i < 40; i++) {
    const p = q.request(() => 'A', P.hires, { key: 'flood' });
    (i < 32 ? admitted : shedPs).push(p);
  }
  for (const p of shedPs) await assert.rejects(p, isShed('waiter-cap'));
  assert.equal(q.report().waiters, 32, 'flood bounded at per-job cap');
  assert.equal(q.report().shedWaiters, 8);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all(admitted), Array(32).fill('A'));
  assert.equal(q.report().waiters, 0);
  assert.equal(q.report().completed, 1, 'one decode for all joined waiters');
});
