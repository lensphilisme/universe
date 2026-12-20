/* deep-local-92: synchronous return preview (~190 ms main thread at
 * handoff) -> chunked async, time-sliced, cancellable,
 * generation-guarded, numerically identical to the sync oracle.
 * Headless only: proves step-sequence identity and scheduling
 * logic, not device frame times. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Preview from '../universe-return-preview.js';
import '../universe-dragon-return.js';

const D = globalThis.UniverseDragonReturn;
const r = D.R + 200000;
const circular = { position: [r, 0, 0], velocity: [0, Math.sqrt(D.MU / r), 0] };

/* Deterministic fake solver with the create/snapshot/step/done shape
 * predictReturn consumes; finishes after totalSteps steps. */
function fakeSolver(totalSteps, counter = { creates: 0, steps: 0, dts: [] }) {
  return {
    create() {
      counter.creates++;
      let steps = 0;
      const snap = () => ({
        failure: null,
        phase: steps >= totalSteps ? 'sea-level-contact' : 'entry',
        t: steps * 0.5, peakHeatWm2: steps * 1000, heatLoadJm2: steps * 2e6,
        shieldRemaining: 1 - steps / 10000, stain: 0, suborbital: false,
        speedRel: 8, events: [{ type: 'step', steps }],
      });
      return {
        get done() { return steps >= totalSteps; },
        snapshot: snap,
        step(dt) { counter.steps++; counter.dts.push(dt); steps++; return snap(); },
      };
    },
  };
}
const instantYield = () => Promise.resolve();

test('async preview is numerically identical to the sync oracle (real solver)', async () => {
  for (const opts of [{}, { profile: 'steep' }, { condition: 'fragile' }]) {
    const sync = Preview.predictReturn(D, circular, opts);
    /* Default budget/clock/yield (MessageChannel): the shipped path. */
    const asyncPred = await Preview.predictReturnAsync(D, circular, opts);
    assert.deepEqual(asyncPred, sync, JSON.stringify(opts));
    assert.equal(
      Preview.formatPreview(asyncPred, 'from current orbit'),
      Preview.formatPreview(sync, 'from current orbit'));
  }
  const low = { position: [D.R + 50000, 0, 0], velocity: [0, 3000, 0] };
  assert.deepEqual(
    await Preview.predictReturnAsync(D, low, {}),
    Preview.predictReturn(D, low, {}));
});

test('sync oracle still matches the pre-92 manual solver loop exactly', () => {
  /* The old predictReturn body, inlined: guards the shared-stepper
   * refactor against any step-sequence drift. */
  const m = D.create(circular, {});
  let s = m.snapshot(), steps = 0;
  while (!m.done && steps++ < 40000) s = m.step(0.5);
  const pred = Preview.predictReturn(D, circular, {});
  assert.equal(pred.outcome, s.phase);
  assert.equal(pred.failure, s.failure || null);
  assert.equal(pred.done, m.done);
  assert.equal(pred.durationS, s.t);
  assert.equal(pred.peakHeatKwM2, s.peakHeatWm2 / 1000);
  assert.equal(pred.heatLoadMJm2, s.heatLoadJm2 / 1e6);
  assert.equal(pred.shieldRemaining, s.shieldRemaining);
  assert.equal(pred.touchdownSpeedMps, s.speedRel);
  assert.deepEqual(pred.events, s.events);
});

test('chunking: budget 0 yields between every step, same result', async () => {
  const counter = { creates: 0, steps: 0, dts: [] };
  let yields = 0;
  const chunks = [];
  const pred = await Preview.predictReturnAsync(fakeSolver(25, counter), {}, {}, {
    budgetMs: 0,
    yieldTurn: () => { yields++; return instantYield(); },
    onChunk: (info) => chunks.push(info),
  });
  assert.equal(counter.steps, 25);
  assert.ok(counter.dts.every((dt) => dt === Preview.STEP_S), 'step size unchanged');
  assert.equal(chunks.length, 25, 'one step per chunk at zero budget');
  assert.equal(yields, 24, 'a yield between chunks, none after the last');
  assert.deepEqual(chunks.map((c) => c.steps),
    Array.from({ length: 25 }, (_, i) => i + 1));
  assert.equal(chunks.at(-1).done, true);
  assert.deepEqual(pred, Preview.predictReturn(fakeSolver(25), {}, {}));
});

test('chunking is time-sliced, not step-counted (injected clock)', async () => {
  /* Clock advances 1 ms per now() call; budget 4 ms. Entry reads
   * t=0, checks after steps read 1,2,3,4 -> chunk breaks at 4 steps.
   * Every full chunk must be exactly 4 steps regardless of solver. */
  let t = 0;
  const chunks = [];
  let yields = 0;
  const pred = await Preview.predictReturnAsync(fakeSolver(25), {}, {}, {
    budgetMs: 4,
    now: () => t++,
    yieldTurn: () => { yields++; return instantYield(); },
    onChunk: (info) => chunks.push(info),
  });
  assert.deepEqual(chunks.map((c) => c.steps), [4, 8, 12, 16, 20, 24, 25]);
  assert.equal(yields, chunks.length - 1);
  assert.equal(pred.outcome, 'sea-level-contact');
  assert.equal(Preview.CHUNK_BUDGET_MS, 4, 'shipped slice budget');
});

test('real solver under a small real budget actually slices', async () => {
  let chunks = 0, yields = 0;
  const pred = await Preview.predictReturnAsync(D, circular, {}, {
    budgetMs: 0.5,
    yieldTurn: () => { yields++; return instantYield(); },
    onChunk: () => { chunks++; },
  });
  assert.ok(chunks >= 10, `chunks ${chunks}`);
  assert.equal(yields, chunks - 1);
  assert.equal(pred.outcome, 'sea-level-contact');
});

test('cancellation: abort mid-run resolves null and stops stepping', async () => {
  const counter = { creates: 0, steps: 0, dts: [] };
  const ctl = new AbortController();
  const pred = await Preview.predictReturnAsync(fakeSolver(1000, counter), {}, {}, {
    budgetMs: 0,
    yieldTurn: instantYield,
    signal: ctl.signal,
    onChunk: ({ chunks }) => { if (chunks === 3) ctl.abort(); },
  });
  assert.equal(pred, null);
  assert.equal(counter.steps, 3, 'no steps after the abort boundary');
});

test('cancellation: already-aborted never creates the solver', async () => {
  const counter = { creates: 0, steps: 0, dts: [] };
  const ctl = new AbortController();
  ctl.abort();
  const pred = await Preview.predictReturnAsync(fakeSolver(10, counter), {}, {}, {
    signal: ctl.signal, yieldTurn: instantYield,
  });
  assert.equal(pred, null);
  assert.equal(counter.creates, 0);
});

test('cancellation during a yield: no further steps after it resolves', async () => {
  const counter = { creates: 0, steps: 0, dts: [] };
  const scheduler = Preview.createPreviewScheduler();
  let releaseYield;
  const handle = scheduler.start(fakeSolver(1000, counter), {}, {}, {
    budgetMs: 0,
    yieldTurn: () => new Promise((res) => { releaseYield = res; }),
  });
  assert.equal(counter.steps, 1, 'first slice ran, then yielded');
  handle.cancel();
  assert.equal(handle.cancelled, true);
  releaseYield();
  assert.equal(await handle.promise, null);
  assert.equal(counter.steps, 1);
});

test('generation guard: newer preview supersedes, stale resolves null', async () => {
  const scheduler = Preview.createPreviewScheduler();
  const counterA = { creates: 0, steps: 0, dts: [] };
  const queue = [];
  const gatedYield = () => new Promise((res) => queue.push(res));
  const a = scheduler.start(fakeSolver(1000, counterA), {}, {}, {
    budgetMs: 0, yieldTurn: gatedYield,
  });
  const b = scheduler.start(fakeSolver(5), {}, {}, {
    budgetMs: 0, yieldTurn: gatedYield,
  });
  assert.equal(b.generation, a.generation + 1);
  assert.equal(a.cancelled, true, 'superseded handle reports cancelled');
  assert.equal(b.cancelled, false);
  /* App write pattern: only a non-null, still-latest result writes. */
  const writes = [];
  const latest = { run: b };
  for (const run of [a, b]) {
    run.promise.then((pred) => {
      if (pred && latest.run === run) writes.push(pred.durationS);
    });
  }
  while (queue.length) { queue.shift()(); await instantYield(); }
  assert.equal(await a.promise, null, 'stale preview delivers nothing');
  const predB = await b.promise;
  assert.equal(predB.outcome, 'sea-level-contact');
  assert.equal(predB.durationS, 2.5);
  assert.deepEqual(writes, [2.5], 'only the newer preview wrote');
  assert.ok(counterA.steps < 1000, `stale run stopped early (${counterA.steps} steps)`);
});

test('generation guard: superseded during its final chunk still resolves null', async () => {
  const scheduler = Preview.createPreviewScheduler();
  let b = null;
  const a = scheduler.start(fakeSolver(3), {}, {}, {
    budgetMs: 1e9, /* one chunk runs to completion... */
    yieldTurn: instantYield,
    onChunk: ({ done }) => {
      /* ...but a newer preview starts before A delivers. */
      if (done && !b) b = scheduler.start(fakeSolver(2), {}, {}, { yieldTurn: instantYield });
    },
  });
  assert.equal(await a.promise, null);
  assert.equal((await b.promise).durationS, 1);
});

test('scheduler.cancel() and caller isCurrent both void the run', async () => {
  const scheduler = Preview.createPreviewScheduler();
  const queue = [];
  const gatedYield = () => new Promise((res) => queue.push(res));
  const a = scheduler.start(fakeSolver(100), {}, {}, {
    budgetMs: 0, yieldTurn: gatedYield,
  });
  scheduler.cancel();
  while (queue.length) { queue.shift()(); await instantYield(); }
  assert.equal(await a.promise, null);

  let current = true;
  const pred = await Preview.predictReturnAsync(fakeSolver(100), {}, {}, {
    budgetMs: 0,
    yieldTurn: instantYield,
    isCurrent: () => current,
    onChunk: ({ chunks }) => { if (chunks === 2) current = false; },
  });
  assert.equal(pred, null);
});

test('solver errors reject (sync throws), stale rejection is the caller guard', async () => {
  const boom = new Error('solver boom');
  await assert.rejects(
    Preview.predictReturnAsync({ create() { throw boom; } }, {}, {}), boom);
  assert.throws(() => Preview.predictReturn({ create() { throw boom; } }, {}, {}), boom);

  const stepBoom = {
    create() {
      let steps = 0;
      return {
        get done() { return false; },
        snapshot: () => ({ phase: 'entry', events: [] }),
        step() { if (++steps === 3) throw boom; return { phase: 'entry', events: [] }; },
      };
    },
  };
  await assert.rejects(
    Preview.predictReturnAsync(stepBoom, {}, {}, { budgetMs: 0, yieldTurn: instantYield }),
    boom);
});

test('already-done solver and MAX_STEPS cap match sync semantics', async () => {
  const doneSolver = fakeSolver(0);
  assert.deepEqual(
    await Preview.predictReturnAsync(doneSolver, {}, {}, { yieldTurn: instantYield }),
    Preview.predictReturn(fakeSolver(0), {}, {}));
  /* Never-done solver: both drivers stop at exactly MAX_STEPS. */
  const counter = { creates: 0, steps: 0, dts: [] };
  const pred = await Preview.predictReturnAsync(
    fakeSolver(Number.MAX_SAFE_INTEGER, counter), {}, {},
    { budgetMs: 1e9, yieldTurn: instantYield });
  assert.equal(counter.steps, Preview.MAX_STEPS);
  assert.equal(pred.done, false);
});

test('app.js call site uses the generation-guarded async preview', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const start = app.indexOf('var lcReturnPreviewRun=null,lcReturnTargetState='); /* deep-local-115 live target state */
  assert.ok(start > 0, 'preview run handle declared');
  const body = app.slice(start, app.indexOf('/* Polish35 audio', start));
  assert.match(body, /UniverseReturnPreview\.startPreview\(UniverseDragonReturn,initial,opts/);
  assert.match(body, /isCurrent:function\(\)\{return launchState===st;\}/);
  assert.match(body, /if\(!pred\|\|lcReturnPreviewRun!==run\)return;/,
    'stale/cancelled result never writes');
  assert.match(body, /if\(lcReturnPreviewRun!==run\)return;/,
    'stale rejection never writes');
  /* Sync predictReturn survives only as the version-skew fallback. */
  assert.match(body, /if\(!UniverseReturnPreview\.startPreview\)\{/);
  assert.equal(body.match(/predictReturn\(/g).length, 1);
  /* Handoff trigger unchanged: still deferred off the handoff frame. */
  assert.match(app, /setTimeout\(\(\)=>\{if\(launchState===st\)lcReturnPreview\(\);\},300\)/);
});
