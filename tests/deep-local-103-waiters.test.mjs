/* deep-local-103 waiters (local only, no stamp bump, headless
 * != fixed): essential texture waiter soft cap + adjacent
 * queue/waiter bounds.
 * Reproduced before fix (gate held): 5,000 essential joins on
 * one key admitted (waiters 5000, soft cap 32); 5,000 distinct
 * essential jobs admitted (queued/waiters 5000, soft caps
 * 64/512); 5,000 staged 'gate-to-pad' jobs queued (soft cap 8).
 * Call-site audit: legit essential concurrency is a handful
 * (upfront Sun/Earth/Moon single-flight, continuous-Earth and
 * road maps sequential, shared joins 1 waiter/job, one
 * gate-to-pad staged activation) — far under the soft caps.
 * Fix: hard ceilings at 4x each soft cap (texture defaults
 * 128 waiters/job, 2,048 total, 256 queued; staged 32;
 * configurable, sanitised, never below soft, absolute-clamped).
 * Never-shed is preserved for every real caller and whenever a
 * non-essential victim can be displaced (net totals flat);
 * only flood excess past the ceiling sheds itself explicitly
 * (essential-*-cap reasons, counted essentialShed), admitted
 * essential work untouched, shed keys never registered.
 * Adjacent audit: terrain worker queue (hard maxWorkerPending),
 * main-decode pending, cache-write pending, budget queue
 * (16,384 refuse), GPU frame gate, base-scheduler entries
 * (4,096) already hard-bounded with no essential bypass;
 * shared-texture registry entries were capped but refs/owners
 * per entry were not — capped at 1,024 distinct owners here.
 * Texture upload queue (app.js, generated worlds) has no own
 * cap; its producers are texture-queue completions, now
 * bounded incl. essential — left for a regen tranche. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const A = require('../universe-anticipate.js');
const P = R.BASE_TEX_PRIORITY;
const tick = () => new Promise((r) => setImmediate(r));
const isShed = (reason) => (e) => e.name === 'QueueShedError' &&
  e.code === 'TEXTURE_QUEUE_SHED' && e.reason === reason;

/* ---------------- texture: ceilings & config ---------------- */

test('103 waiters: hard-ceiling defaults, poison/below-soft config sanitised', () => {
  const r = R.createTextureQueue(1).report();
  assert.equal(r.maxEssentialWaitersPerJob, 128);
  assert.equal(r.maxEssentialWaiters, 2048);
  assert.equal(r.maxEssentialQueued, 256);
  assert.equal(r.essentialShed, 0);
  for (const bad of [NaN, Infinity, 0, -3, 'x']) {
    const b = R.createTextureQueue(1, () => true, {
      maxEssentialWaitersPerJob: bad, maxEssentialWaiters: bad,
      maxEssentialQueued: bad }).report();
    assert.equal(b.maxEssentialWaitersPerJob, 128, 'bad per-job hard ' + bad);
    assert.equal(b.maxEssentialWaiters, 2048, 'bad total hard ' + bad);
    assert.equal(b.maxEssentialQueued, 256, 'bad queued hard ' + bad);
  }
  const small = R.createTextureQueue(1, () => true, {
    maxEssentialWaitersPerJob: 1, maxEssentialWaiters: 2,
    maxEssentialQueued: 3 }).report();
  assert.equal(small.maxEssentialWaitersPerJob, 32, 'never below soft per-job');
  assert.equal(small.maxEssentialWaiters, 512, 'never below soft total');
  assert.equal(small.maxEssentialQueued, 64, 'never below soft queued');
  const huge = R.createTextureQueue(1, () => true, {
    maxEssentialWaitersPerJob: 1e9, maxEssentialWaiters: 1e9,
    maxEssentialQueued: 1e9 }).report();
  assert.equal(huge.maxEssentialWaitersPerJob, 16384, 'absolute clamp');
  assert.equal(huge.maxEssentialWaiters, 65536, 'absolute clamp');
  assert.equal(huge.maxEssentialQueued, 16384, 'absolute clamp');
  const derived = R.createTextureQueue(1, () => true,
    { maxWaitersPerJob: 2, maxWaiters: 3, maxQueued: 2 }).report();
  assert.equal(derived.maxEssentialWaitersPerJob, 8, '4x soft');
  assert.equal(derived.maxEssentialWaiters, 12, '4x soft');
  assert.equal(derived.maxEssentialQueued, 8, '4x soft');
});

test('103 waiters: legit essential concurrency untouched, zero shed/overflow', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed);
  /* Upfront trio + continuous-Earth/road-style essential jobs. */
  const ps = ['sun', 'earth', 'moon'].map((k) =>
    q.request(() => k, P.upfront, { key: 'base:' + k }));
  ps.push(q.request(() => 'atlas', P.essential, { key: 'shared:atlas' }));
  ps.push(q.request(() => 'road', P.essential, {}));
  assert.equal(q.report().shed, 0);
  assert.equal(q.report().waiterOverflow, 0);
  assert.equal(q.report().essentialOverflow, 0);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all(ps),
    ['sun', 'earth', 'moon', 'atlas', 'road']);
  assert.equal(q.report().waiters, 0);
  assert.equal(q.report().essentialShed, 0);
});

/* ---------------- texture: flood bounds ---------------- */

test('103 waiters: essential join flood bounded at 128, excess sheds itself', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed);
  const admitted = [], shedPs = [];
  for (let i = 0; i < 500; i++) {
    const p = q.request(() => 'A', P.essential, { key: 'a' });
    (i < 128 ? admitted : shedPs).push(p);
  }
  for (const p of shedPs) await assert.rejects(p, isShed('essential-waiter-cap'));
  const rep = q.report();
  assert.equal(rep.waiters, 128, 'waiters bounded at hard ceiling');
  assert.equal(rep.queued, 1);
  assert.equal(rep.deduped, 127, 'shed joins not counted deduped');
  assert.equal(rep.waiterOverflow, 96, 'joins 33..128 counted overflow');
  assert.equal(rep.essentialShed, 372);
  assert.equal(rep.shed, 372); assert.equal(rep.shedIncoming, 372);
  assert.equal(rep.shedWaiters, 372);
  assert.deepEqual(rep.lastShed,
    { priority: P.essential, reason: 'essential-waiter-cap', queued: 1 });
  assert.equal(rep.failed, 0); assert.equal(rep.cancelled, 0);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all(admitted), Array(128).fill('A'),
    'every admitted essential waiter settles with the same texture');
  assert.equal(q.report().waiters, 0, 'accounting drains to 0');
  assert.equal(q.report().completed, 1, 'one decode');
  assert.equal(await q.request(() => 'A2', P.essential, { key: 'a' }), 'A2',
    'key clean after drain');
});

test('103 waiters: distinct essential job flood bounded at 256 queued', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed);
  const admitted = [], shedPs = [];
  for (let i = 0; i < 600; i++) {
    const p = q.request(() => i, P.essential, { key: 'k' + i });
    (i < 256 ? admitted : shedPs).push(p);
  }
  for (const p of shedPs) await assert.rejects(p, isShed('essential-queue-cap'));
  const rep = q.report();
  assert.equal(rep.queued, 256, 'queued bounded at hard ceiling');
  assert.equal(rep.waiters, 256);
  assert.equal(rep.essentialOverflow, 192, 'jobs 65..256 counted overflow');
  assert.equal(rep.essentialShed, 344);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all(admitted),
    Array.from({ length: 256 }, (_, i) => i),
    'admitted essential jobs all run, FIFO');
  assert.equal(q.report().waiters, 0);
  assert.equal(await q.request(() => 'retry', P.essential, { key: 'k599' }),
    'retry', 'shed key never registered, clean retry after drain');
});

test('103 waiters: total hard ceiling sheds essential job and join', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed,
    { maxWaiters: 2, maxWaitersPerJob: 100 }); /* hard total 8 */
  const ps = [];
  for (let i = 0; i < 8; i++) ps.push(q.request(() => i, P.essential, { key: 't' + i }));
  assert.equal(q.report().waiters, 8);
  await assert.rejects(q.request(() => 'x', P.essential, { key: 't8' }),
    isShed('essential-waiter-total-cap'), 'new essential job at total ceiling');
  await assert.rejects(q.request(() => 'x', P.upfront, { key: 't0' }),
    isShed('essential-waiter-total-cap'), 'essential join at total ceiling');
  assert.equal(q.report().essentialShed, 2);
  assert.equal(q.report().waiters, 8, 'admitted waiters untouched');
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all(ps), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(q.report().waiters, 0);
});

test('103 waiters: victims displaced before ceiling, then excess sheds', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxQueued: 2 }); /* hard 8 */
  const idle = q.request(() => 'idle', P.idle, { key: 'idle' });
  const hires = q.request(() => 'hires', P.hires, { key: 'hires' });
  const ess = [];
  for (let i = 0; i < 8; i++) ess.push(q.request(() => 'e' + i, P.essential, { key: 'e' + i }));
  await assert.rejects(hires, isShed('essential-displaced'));
  await assert.rejects(idle, isShed('essential-displaced'));
  assert.equal(q.report().queued, 8, 'filled to hard ceiling, victims displaced first');
  assert.equal(q.report().essentialShed, 0,
    'essential never shed while a victim existed or room remained');
  await assert.rejects(q.request(() => 'x', P.essential, { key: 'x' }),
    isShed('essential-queue-cap'), 'no victim, at ceiling: excess sheds itself');
  assert.equal(q.report().queued, 8);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all(ess),
    ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7']);
  assert.equal(q.report().waiters, 0);
});

test('103 waiters: abort/cancel accounting exact above soft cap', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxWaitersPerJob: 2 });
  const ac = new AbortController();
  const a = q.request(() => 'A', P.essential, { key: 'a' });
  const b = q.request(() => 'never', P.essential, { key: 'a', signal: ac.signal });
  const c = q.request(() => 'never', P.essential, { key: 'a' }); /* overflow join */
  assert.equal(q.report().waiters, 3);
  assert.equal(q.report().waiterOverflow, 1);
  ac.abort();
  await assert.rejects(b, (e) => e.name === 'AbortError');
  assert.equal(q.report().waiters, 2, 'aborted overflow waiter decremented once');
  assert.equal(q.cancel('a'), true);
  await assert.rejects(a, (e) => e.name === 'AbortError');
  await assert.rejects(c, (e) => e.name === 'AbortError');
  assert.equal(q.report().waiters, 0);
  allowed = true;
  assert.equal(await q.request(() => 'A2', P.essential, { key: 'a' }), 'A2');
});

test('103 waiters: upfront base map shed at ceiling evicts, re-trigger loads', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxQueued: 1 }); /* hard 4 */
  const fill = [];
  for (let i = 0; i < 4; i++) fill.push(q.request(() => i, P.essential, { key: 'f' + i }));
  const loads = [];
  const scheduler = R.createBaseTextureScheduler({
    load: (key) => { loads.push(key); return Promise.resolve(key); },
    queue: (start, priority, opts) => q.request(start, priority, opts),
    cancelQueue: (key) => q.cancel(key),
  });
  scheduler.register('earth', { tier: 'upfront' });
  await tick(); await tick();
  assert.equal(scheduler.state('earth'), 'evicted',
    'essential shed is not a load failure: no attempt burned');
  assert.deepEqual(loads, []);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all(fill), [0, 1, 2, 3]);
  assert.equal(scheduler.trigger('earth'), true, 're-trigger after drain');
  await tick(); await tick(); await tick();
  assert.equal(scheduler.state('earth'), 'loaded');
  assert.deepEqual(loads, ['earth'], 'same real map loaded exactly once');
});

/* ---------------- staged queue ---------------- */

function stagedHarness() {
  const pending = [];
  const schedule = (fn) => pending.push(fn);
  const drain = () => { while (pending.length) pending.shift()(); };
  return { pending, schedule, drain };
}
const steps = (ran, name, n = 1) =>
  Array.from({ length: n }, (_, i) => ({ name: name + i, run: () => ran.push(name) }));

test('103 staged: gate-to-pad flood bounded at 32, excess sheds with onAbort', () => {
  const { schedule, drain } = stagedHarness();
  const ran = [];
  const before = A.stagedQueueReport();
  assert.equal(before.maxEssentialQueued, 32);
  A.runStaged(steps(ran, 'active', 2), { staged: true, label: 'active', schedule });
  const handles = [];
  let aborts = 0;
  for (let i = 0; i < 200; i++) {
    handles.push(A.runStaged(steps(ran, 'gate'), {
      staged: true, label: 'gate-to-pad', schedule,
      onAbort: (e) => { aborts++; assert.equal(e.reason, 'essential-queue-cap'); },
    }));
  }
  const rep = A.stagedQueueReport();
  assert.equal(rep.queued, 32, 'queued bounded at hard ceiling');
  assert.equal(rep.essentialOverflow - before.essentialOverflow, 24,
    'jobs 9..32 counted overflow');
  assert.equal(rep.essentialShed - before.essentialShed, 168);
  assert.equal(aborts, 168, 'onAbort fires once per shed job, holders release');
  const shedHandles = handles.filter((h) => h.shed);
  assert.equal(shedHandles.length, 168);
  assert.ok(shedHandles.every((h) => h.done && h.outcome === 'shed' &&
    h.reason === 'essential-queue-cap' && h.error.code === 'STAGED_QUEUE_SHED'));
  drain();
  assert.equal(ran.filter((n) => n === 'gate').length, 32,
    'every admitted essential job ran, shed jobs never ran');
  assert.equal(A.stagedQueueReport().queued, 0);
  assert.equal(A.stagedQueueReport().active, false);
});

test('103 staged: displacement admits essential at ceiling; legit gate untouched', () => {
  const { schedule, drain } = stagedHarness();
  const ran = [];
  const before = A.stagedQueueReport();
  A.runStaged(steps(ran, 'active', 2), { staged: true, label: 'active', schedule });
  const gate = A.runStaged(steps(ran, 'gate'),
    { staged: true, label: 'gate-to-pad', schedule });
  assert.equal(gate.shed, false, 'single legit gate job admitted');
  drain();
  assert.deepEqual(ran, ['active', 'active', 'gate']);
  assert.equal(A.stagedQueueReport().essentialShed, before.essentialShed);

  /* Fill to the ceiling, then a victim admitted under a larger
   * per-call cap: displacement must admit essential there. */
  const h2 = stagedHarness();
  const ran2 = [];
  A.runStaged(steps(ran2, 'active', 2),
    { staged: true, label: 'active', schedule: h2.schedule });
  for (let i = 0; i < 32; i++) {
    A.runStaged(steps(ran2, 'gate'),
      { staged: true, label: 'gate-to-pad', schedule: h2.schedule });
  }
  assert.equal(A.stagedQueueReport().queued, 32);
  const idle = A.runStaged(steps(ran2, 'idle'),
    { staged: true, label: 'idle', schedule: h2.schedule, maxQueued: 64 });
  assert.equal(A.stagedQueueReport().queued, 33);
  const disp = A.runStaged(steps(ran2, 'gate'),
    { staged: true, label: 'gate-to-pad', schedule: h2.schedule });
  assert.equal(disp.shed, false, 'displacement admits at the ceiling');
  assert.equal(idle.shed, true);
  assert.equal(idle.reason, 'essential-displaced');
  assert.equal(A.stagedQueueReport().queued, 33, 'displacement: net flat from 33');
  const excess = A.runStaged(steps(ran2, 'gate'),
    { staged: true, label: 'gate-to-pad', schedule: h2.schedule });
  assert.equal(excess.shed, true);
  assert.equal(excess.reason, 'essential-queue-cap');
  h2.drain();
  assert.equal(ran2.filter((n) => n === 'gate').length, 33);
  assert.equal(ran2.filter((n) => n === 'idle').length, 0);
  assert.equal(A.stagedQueueReport().queued, 0);
});

/* ---------------- shared registry owners ---------------- */

test('103 registry: distinct owners per texture bounded, existing owners untouched', async () => {
  const reg = R.createSharedTextureRegistry();
  const tex = { dispose() {} };
  let loads = 0;
  const load = () => { loads++; return Promise.resolve(tex); };
  assert.equal(await reg.acquire('assets/tex/earth.jpg', 'owner:0', load), tex);
  for (let i = 1; i < 1024; i++) {
    await reg.acquire('assets/tex/earth.jpg', 'owner:' + i, load);
  }
  assert.equal(loads, 1, 'one load for all owners');
  assert.equal(reg.report().maxRefsPerTexture, 1024);
  assert.equal(reg.refs(tex).length, 1024);
  await assert.rejects(
    reg.acquire('assets/tex/earth.jpg', 'owner:1024', load),
    /owner limit/, 'new owner past cap refused explicitly');
  assert.equal(await reg.acquire('assets/tex/earth.jpg', 'owner:0', load), tex,
    'existing owner re-acquire untouched');
  assert.equal(reg.hold(tex, 'owner:new'), false, 'hold past cap: legacy path');
  assert.equal(reg.hold(tex, 'owner:1'), true, 'existing owner hold untouched');
  assert.equal(reg.adopt(tex, 'assets/tex/earth.jpg', 'owner:new'), false);
  assert.equal(reg.refs(tex).length, 1024, 'refs bounded');
  /* Releasing one owner frees a slot for a new owner. */
  assert.equal(reg.release(tex, 'owner:1023'), 'held');
  assert.equal(await reg.acquire('assets/tex/earth.jpg', 'owner:1024', load), tex);
  assert.equal(reg.refs(tex).length, 1024);
});
