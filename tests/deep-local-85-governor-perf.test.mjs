import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const B = require('../universe-benchmark.js');
const A = require('../universe-anticipate.js');

/* deep-local-85 governor/perf audit regressions. */

function drive(g, frames) {
  let now = 0;
  for (const [ms, n] of frames) for (let i = 0; i < n; i++) { now += ms; g.frame(ms, now, 'pad'); }
  return g;
}
const phone = () => R.createGovernor({ mobile: true, weak: true, maxTextureSize: 4096, dpr: 3 }, null);

test('85 governor: a short hitch burst no longer costs urgent steps after recovery', () => {
  const g = drive(phone(), [[16, 60], [60, 5], [16, 240]]);
  assert.equal(g.get().step, 2, 'burst ended, median 16ms: no step down (was step 4)');
});

test('85 governor: one 100ms hitch/sec at 16ms median does not spiral to the floor', () => {
  const g = phone(); let now = 0;
  for (let k = 0; k < 30; k++) {
    for (let i = 0; i < 60; i++) { now += 16; g.frame(16, now, 'pad'); }
    now += 100; g.frame(100, now, 'pad');
  }
  assert.equal(g.get().step, 2, 'was step 9');
});

test('85 governor: sustained slow frames still shed, urgent slideshow still sheds two', () => {
  const slow = drive(R.createGovernor({ mobile: false, weak: true }, null), [[20, 300]]);
  assert.ok(slow.get().step > 2, 'sustained 50fps still steps down: ' + slow.get().step);
  const urgent = drive(R.createGovernor({ mobile: false }, null), [[16, 30], [50, 20]]);
  assert.equal(urgent.get().step, 2, 'sustained 50ms frames: urgent two steps');
});

test('85 governor: unknown preset ignored, NaN clocks cannot poison state', () => {
  const g = phone();
  const before = g.get();
  assert.equal(g.setPreset('ultra'), before);
  assert.equal(g.get().preset, 'auto');
  g.frame(16, NaN, 'pad'); g.raf(NaN);
  drive(g, [[16, 60]]);
  assert.equal(g.get().step, 2);
  assert.ok(Number.isFinite(g.report().emaFps));
});

test('85 benchmark: route gate needs every stage, real frame times, sane target', () => {
  const route = ['pad', 'eye-cycle', 'ascent', 'separation', 'seco'];
  const full = route.flatMap(stage => [0, 1, 2].map(() => ({ stage, fps: 62, frameMs: 16 })));
  assert.equal(B.score(full).pass, true);
  assert.equal(B.score([{ stage: 'pad', fps: 120, frameMs: 8 }]).pass, false, 'one sample, one stage');
  assert.deepEqual(B.score(full.filter(s => s.stage !== 'seco')).missingStages, ['seco']);
  const noFrame = route.flatMap(stage => [0, 1, 2].map(() => ({ stage, fps: 120 })));
  assert.equal(B.score(noFrame).pass, false, 'fps without frameMs cannot pass');
  const negFrame = route.flatMap(stage => [0, 1, 2].map(() => ({ stage, fps: 120, frameMs: -5 })));
  assert.equal(B.score(negFrame).pass, false);
  assert.equal(B.score(full, { targetFps: -1 }).targetFps, 60);
  assert.doesNotThrow(() => B.score([{ stage: '__proto__', fps: 120, frameMs: 8 }]));
  assert.equal(B.score('nope').pass, false);
});

test('85 texture queue: NaN priority is hires (never essential), bad limit/gate cannot strand jobs', async () => {
  const order = [];
  const q = R.createTextureQueue(() => NaN, p => { if (p === 30) throw Error('gate'); return true; });
  const held = q.request(() => { order.push('held'); return 'held'; }, NaN);
  const essential = q.request(() => { order.push('essential'); return 'essential'; }, 0);
  assert.equal(await essential, 'essential', 'limit NaN falls back to 1, essential runs');
  assert.deepEqual(order, ['essential']);
  assert.equal(q.report().queued, 1, 'throwing gate holds, does not strand or crash pump');
  void held;
});

test('85 shared textures: adopt cannot orphan an in-flight load', async () => {
  const reg = R.createSharedTextureRegistry();
  let resolveLoad;
  const pending = reg.acquire('assets/tex/x.jpg', 'a', () => new Promise(r => { resolveLoad = r; }));
  assert.equal(reg.adopt({ dispose() {} }, 'assets/tex/x.jpg', 'b'), false);
  const tex = { dispose() {} };
  await Promise.resolve(); /* load starts on a microtask */
  resolveLoad(tex);
  assert.equal(await pending, tex);
  assert.equal(reg.peek('assets/tex/x.jpg'), tex);
});

test('85 anticipate: budget queue survives throwing recorder/scheduler and re-entrant pump', async () => {
  const ran = [];
  const q = A.createBudgetQueue({ maxItems: 2.9, maxMs: 1000,
    schedule: () => { throw Error('sched'); },
    record: () => { throw Error('rec'); } });
  q.enqueue('a', () => { ran.push('a'); q.pump(); });
  q.enqueue('b', () => ran.push('b'));
  q.enqueue('c', () => ran.push('c'));
  q.pump();
  assert.deepEqual(ran, ['a', 'b'], 'floor(maxItems)=2, re-entrant pump cannot exceed bound');
  await new Promise(r => setTimeout(r, 40));
  assert.deepEqual(ran, ['a', 'b', 'c'], 'fallback timer drains remainder');
});

test('85 anticipate: staged survives bad steps/scheduler, chunked guards total', async () => {
  assert.equal(A.runStaged(null, { staged: true }).done, true);
  let aborted = false;
  const r = A.runStaged([{ name: 'a', run() {} }, { name: 'b', run() {} }],
    { staged: true, schedule: () => { throw Error('sched'); }, onAbort: () => { aborted = true; } });
  assert.equal(aborted, true);
  assert.equal(r.done, true);
  const after = A.runStaged([{ name: 'c', run() {} }], { staged: true, schedule: fn => fn() });
  assert.equal(after.done, true, 'stagedActive released after scheduler throw');
  let calls = 0;
  assert.deepEqual(await A.runChunked(-5, 10, () => calls++), { total: 0, chunks: 0 });
  assert.deepEqual(await A.runChunked(NaN, 10, () => calls++), { total: 0, chunks: 0 });
  assert.equal(calls, 0);
  const seen = [];
  assert.deepEqual(await A.runChunked(25, 10, (a, b) => seen.push([a, b])),
    { total: 25, chunks: 3 });
  assert.deepEqual(seen, [[0, 10], [10, 20], [20, 25]]);
});

test('85 anticipate: cache cap, heavy window kind/max-hold, constrained admission', () => {
  const cache = A.createExactCache({ cap: 0.5 });
  let computes = 0;
  cache.get('a', () => ++computes); cache.get('a', () => ++computes);
  assert.equal(computes, 1, 'cap floor with minimum 1 keeps the entry');
  let t = 0;
  const hw = A.createHeavyWindow({ now: () => t, ttlMs: 100, maxHoldMs: 1000 });
  assert.equal(hw.acquire(null), false);
  assert.equal(hw.acquire('capsule'), true);
  t = 2000;
  assert.equal(hw.touch('capsule'), false, 'heartbeat past max hold cannot resurrect');
  assert.equal(hw.holder(), null);
  assert.equal(A.heavyAdmissionDecision({ mobile: false, constrained: true, priority: 10, holder: 'capsule' }).admit, false);
  assert.equal(A.heavyAdmissionDecision({ mobile: false, priority: 10, holder: 'capsule' }).admit, true, 'strong desktop route unchanged');
  const slicer = A.createTimeSlicer({ budgetMs: Infinity, now: () => 100 });
  slicer.begin();
  assert.equal(slicer.report().budgetMs, 8);
});

test('85 runtime-flight: boundedStep/pose/shadow NaN guards, key stability', () => {
  assert.equal(R.boundedStep(10, NaN), 0.1);
  assert.ok(Math.abs(R.boundedStep(10, 48, NaN) - 4.8) < 1e-9);
  assert.equal(R.boundedStep(1, 48), 1);
  const pose = R.createPoseSmoother();
  pose.sample([0], 0, 0.016, 1);
  const v = pose.sample([10], 0.1, 0.016, NaN);
  assert.ok(v.every(Number.isFinite), 'NaN rate cannot NaN the pose');
  const cadence = R.createShadowCadence();
  assert.equal(cadence.sample(1000, { moving: false }), true);
  assert.equal(cadence.sample(1010, { moving: false }), false);
  assert.equal(cadence.sample(NaN, { moving: false }), true, 'NaN now refreshes, never stale-forever');
  const geo = { attributes: { uv: {}, position: {} }, morphAttributes: {} };
  const obj = { isMesh: true, geometry: geo, castShadow: true };
  const mat = { type: 'MeshStandardMaterial', side: 0, map: {} };
  const k1 = R.shaderProgramKey(obj, mat);
  assert.equal(R.shaderProgramKey(obj, mat), k1, 'cached geometry signature: identical key');
  assert.ok(k1.includes('position,uv'));
  /* Deep graph: iterative walk must not overflow. */
  let rootNode = { children: [] }, node = rootNode;
  for (let i = 0; i < 5000; i++) { const next = { children: [] }; node.children.push(next); node = next; }
  const THREE = { MeshDepthMaterial: class {}, VSMShadowMap: 2 };
  assert.deepEqual(R.shadowDepthProxies(THREE, [rootNode], 1, new Set()), []);
});
