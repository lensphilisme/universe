/* deep-local-93 queue-shed (local only, headless != fixed):
 * texture-queue queued set and runStaged queue were unbounded.
 * Policy under test, both queues: bounded queued set; under the
 * cap behaviour unchanged (texture priority/FIFO, staged FIFO);
 * at the cap a request displaces only a strictly lower-priority
 * queued job (lowest priority, oldest within it), otherwise a
 * non-essential request sheds itself; essential/gate-awaited
 * work (texture priority<=0; staged essential/priority<=0/
 * 'gate-to-pad') is never shed — it displaces non-essential
 * work or is admitted above the cap counted as overflow.
 * Every shed settles explicitly (QueueShedError rejection /
 * onAbort + shed handle), never starts, never reports success,
 * and is counted with its reason. Stamp stays deep-local-93. */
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

/* ---------- texture queue ---------- */

test('shed texture: under cap unchanged, default cap 64, poison cap sanitised', async () => {
  const q = R.createTextureQueue(1);
  assert.equal(q.report().maxQueued, 64);
  assert.equal(q.report().shed, 0);
  assert.equal(q.report().lastShed, null);
  assert.equal(R.createTextureQueue(1, () => true, { maxQueued: NaN }).report().maxQueued, 64);
  assert.equal(R.createTextureQueue(1, () => true, { maxQueued: Infinity }).report().maxQueued, 64);
  assert.equal(R.createTextureQueue(1, () => true, { maxQueued: 0 }).report().maxQueued, 64);
  assert.equal(R.createTextureQueue(1, () => true, { maxQueued: 2.9 }).report().maxQueued, 2);
  let allowed = false;
  const gated = R.createTextureQueue(1, () => allowed);
  const order = [];
  const ps = [30, 10, 30, 1].map((p, i) =>
    gated.request(() => { order.push(i); return i; }, p));
  allowed = true; gated.pump();
  assert.deepEqual(await Promise.all(ps), [0, 1, 2, 3]);
  assert.deepEqual(order, [3, 1, 0, 2], 'priority then FIFO, as before');
  assert.equal(gated.report().shed, 0);
  assert.equal(gated.report().completed, 4);
});

test('shed texture: overflow equal priority sheds incoming, key clean after drain', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxQueued: 3 });
  const started = [];
  const mk = (n) => q.request(() => { started.push(n); return n; }, P.hires, { key: n });
  const a = mk('a'), b = mk('b'), c = mk('c');
  const d = mk('d'); /* 4th at cap, nothing strictly lower priority */
  await assert.rejects(d, isShed('queue-full'));
  const rep = q.report();
  assert.equal(rep.queued, 3, 'queued set stays at cap');
  assert.equal(rep.shed, 1); assert.equal(rep.shedIncoming, 1);
  assert.equal(rep.shedQueued, 0); assert.equal(rep.shedWaiters, 1);
  assert.deepEqual(rep.lastShed, { priority: P.hires, reason: 'queue-full', queued: 3 });
  assert.equal(rep.failed, 0, 'shed is not a decode failure');
  assert.equal(rep.cancelled, 0);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all([a, b, c]), ['a', 'b', 'c']);
  assert.deepEqual(started, ['a', 'b', 'c'], 'shed job never started, FIFO kept');
  assert.equal(await mk('d'), 'd', 'shed key was never registered/poisoned');
});

test('shed texture: higher priority displaces lowest-priority oldest, never equal', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxQueued: 3 });
  const started = [];
  const mk = (n, p) => q.request(() => { started.push(n); return n; }, p, { key: n });
  const idle = mk('idle', P.idle);
  const hires1 = mk('hires1', P.hires);
  const planet = mk('planet', P.planet);
  const approach = mk('approach', P.approach); /* displaces hires1 (lowest), not idle (older) */
  await assert.rejects(hires1, isShed('priority-displaced'));
  const planet2 = mk('planet2', P.planet); /* displaces idle (strictly lower) */
  await assert.rejects(idle, isShed('priority-displaced'));
  const hires2 = mk('hires2', P.hires); /* nothing strictly lower: sheds itself */
  await assert.rejects(hires2, isShed('queue-full'));
  const rep = q.report();
  assert.equal(rep.queued, 3);
  assert.equal(rep.shed, 3); assert.equal(rep.shedQueued, 2);
  assert.equal(rep.shedIncoming, 1); assert.equal(rep.shedWaiters, 3);
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all([approach, planet, planet2]),
    ['approach', 'planet', 'planet2']);
  assert.deepEqual(started, ['approach', 'planet', 'planet2'],
    'displaced jobs never started');

  /* Tie at lowest priority: oldest goes first. */
  let allowed2 = false;
  const q2 = R.createTextureQueue(1, () => allowed2, { maxQueued: 2 });
  const first = q2.request(() => 'first', P.hires, { key: 'first' });
  const second = q2.request(() => 'second', P.hires, { key: 'second' });
  const urgent = q2.request(() => 'urgent', P.approach, { key: 'urgent' });
  await assert.rejects(first, isShed('priority-displaced'));
  allowed2 = true; q2.pump();
  assert.deepEqual(await Promise.all([urgent, second]), ['urgent', 'second']);
});

test('shed texture: essential never shed — displaces, else counted overflow', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxQueued: 2 });
  const idle = q.request(() => 'idle', P.idle, { key: 'idle' });
  const hires = q.request(() => 'hires', P.hires, { key: 'hires' });
  const essential = q.request(() => 'essential', P.essential, { key: 'essential' });
  await assert.rejects(hires, isShed('essential-displaced'));
  assert.equal(q.report().queued, 2);
  assert.equal(q.report().essentialOverflow, 0);
  const upfront = q.request(() => 'upfront', P.upfront, { key: 'upfront' });
  await assert.rejects(idle, isShed('essential-displaced'),
    'upfront displaces the last non-essential job');
  const essential2 = q.request(() => 'essential2', P.essential, { key: 'essential2' });
  assert.equal(q.report().queued, 3, 'all-essential queue: admitted above cap');
  assert.equal(q.report().essentialOverflow, 1, 'overflow counted, not silent');
  const late = q.request(() => 'late', P.approach, { key: 'late' });
  await assert.rejects(late, isShed('queue-full'),
    'non-essential cannot displace essential work');
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all([upfront, essential, essential2]),
    ['upfront', 'essential', 'essential2'], 'no essential job was shed');
});

test('shed texture: deduped join at cap admitted and promotes to essential', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxQueued: 1 });
  let starts = 0;
  const a = q.request(() => { starts++; return 'tex'; }, P.idle, { key: 'k' });
  const b = q.request(() => { starts += 100; return 'wrong'; }, P.essential, { key: 'k' });
  assert.equal(q.report().deduped, 1);
  assert.equal(q.report().queued, 1, 'join adds no queued job');
  assert.equal(q.report().shed, 0);
  const c = q.request(() => 'c', P.hires, { key: 'c' });
  await assert.rejects(c, isShed('queue-full'),
    'promoted-to-essential job is now shed-protected');
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all([a, b]), ['tex', 'tex']);
  assert.equal(starts, 1);
});

test('shed texture: every waiter of a shed job settles, key reusable at once', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxQueued: 2 });
  const v1 = q.request(() => 'v', P.hires, { key: 'v' });
  const v2 = q.request(() => 'wrong', P.hires, { key: 'v' });
  const other = q.request(() => 'other', P.idle, { key: 'other' });
  const approach = q.request(() => 'approach', P.approach, { key: 'approach' });
  await assert.rejects(v1, isShed('priority-displaced'));
  await assert.rejects(v2, isShed('priority-displaced'));
  assert.equal(q.report().shed, 1, 'one job shed');
  assert.equal(q.report().shedWaiters, 2, 'both waiters counted and settled');
  /* Key released before rejection: re-request displaces idle. */
  const retry = q.request(() => 'v-retry', P.approach, { key: 'v' });
  await assert.rejects(other, isShed('priority-displaced'));
  allowed = true; q.pump();
  assert.deepEqual(await Promise.all([approach, retry]), ['approach', 'v-retry']);
  assert.equal(q.report().failed, 0);
  assert.equal(q.report().completed, 2);
});

test('shed texture: base scheduler shed map evicted, no attempt burned, re-trigger loads', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed, { maxQueued: 1 });
  const loads = [];
  const scheduler = R.createBaseTextureScheduler({
    load: (key) => { loads.push(key); return Promise.resolve(key); },
    queue: (start, priority, opts) => q.request(start, priority, opts),
    cancelQueue: (key) => q.cancel(key),
  });
  scheduler.register('mars', { tier: 'planet' }); /* queued at planet, fills cap */
  assert.equal(scheduler.state('mars'), 'queued');
  const approach = q.request(() => 'approach', P.approach, { key: 'approach' });
  await tick(); await tick();
  assert.equal(scheduler.state('mars'), 'evicted',
    'shed base map returns to evicted, not failed/retry');
  assert.deepEqual(loads, [], 'shed map never fetched');
  allowed = true; q.pump();
  assert.equal(await approach, 'approach');
  assert.equal(scheduler.trigger('mars'), true, 'approach re-enqueues after shed');
  await tick(); await tick(); await tick();
  assert.equal(scheduler.state('mars'), 'loaded');
  assert.deepEqual(loads, ['mars'], 'same real map loaded exactly once');
});

/* ---------- runStaged queue ---------- */

function stagedHarness() {
  const pending = [];
  const schedule = (fn) => pending.push(fn);
  const drain = () => { while (pending.length) pending.shift()(); };
  return { pending, schedule, drain };
}
const steps = (ran, name, n = 1) =>
  Array.from({ length: n }, (_, i) => ({ name: name + i, run: () => ran.push(name) }));

test('shed staged: under cap FIFO unchanged, outcome settles done', () => {
  const { schedule, drain } = stagedHarness();
  const ran = [];
  const before = A.stagedQueueReport();
  const active = A.runStaged(steps(ran, 'active', 2),
    { staged: true, label: 'active', schedule });
  const q1 = A.runStaged(steps(ran, 'q1'), { staged: true, label: 'q1', schedule });
  const q2 = A.runStaged(steps(ran, 'q2'), { staged: true, label: 'q2', schedule });
  assert.equal(q1.outcome, 'queued');
  assert.equal(A.stagedQueueReport().queued, 2);
  drain();
  assert.deepEqual(ran, ['active', 'active', 'q1', 'q2'], 'FIFO as before');
  assert.equal(active.outcome, 'done');
  assert.equal(q1.done, true); assert.equal(q1.outcome, 'done');
  assert.equal(q2.shed, false);
  const after = A.stagedQueueReport();
  assert.equal(after.shed - before.shed, 0);
  assert.equal(after.queued, 0);
  assert.equal(after.maxQueued, 8, 'default staged cap');
  /* Non-staged stays synchronous even while a staged job is active. */
  const h2 = stagedHarness();
  A.runStaged(steps(ran, 'blocker', 2), { staged: true, label: 'blocker', schedule: h2.schedule });
  const sync = A.runStaged(steps(ran, 'sync'), { staged: false, label: 'sync' });
  assert.equal(sync.done, true);
  assert.equal(ran[ran.length - 1], 'sync');
  h2.drain();
});

test('shed staged: overflow sheds incoming explicitly, onAbort once, never onDone', () => {
  const { schedule, drain } = stagedHarness();
  const ran = [], records = [];
  const before = A.stagedQueueReport();
  A.runStaged(steps(ran, 'active', 2), { staged: true, label: 'active', schedule });
  const opts = (label) => ({ staged: true, label, schedule, maxQueued: 2,
    record: (kind, data) => records.push([kind, data]) });
  const q1 = A.runStaged(steps(ran, 'q1'), opts('q1'));
  const q2 = A.runStaged(steps(ran, 'q2'), opts('q2'));
  let aborts = 0, dones = 0, abortErr = null;
  const q3 = A.runStaged(steps(ran, 'q3'), { ...opts('q3'),
    onAbort: (e) => { aborts++; abortErr = e; }, onDone: () => dones++ });
  assert.equal(q3.done, true);
  assert.equal(q3.shed, true);
  assert.equal(q3.outcome, 'shed');
  assert.equal(q3.reason, 'queue-full');
  assert.equal(aborts, 1, 'holder released exactly once');
  assert.equal(dones, 0, 'shed never reports success');
  assert.equal(abortErr.name, 'QueueShedError');
  assert.equal(abortErr.code, 'STAGED_QUEUE_SHED');
  assert.equal(abortErr.reason, 'queue-full');
  assert.equal(A.stagedQueueReport().queued, 2, 'queue stays at cap');
  assert.ok(records.some(([k, d]) => k === 'anticipation-stage-shed' &&
    d.label === 'q3' && d.reason === 'queue-full'), 'shed recorded with reason');
  drain();
  assert.deepEqual(ran, ['active', 'active', 'q1', 'q2'], 'shed steps never ran');
  assert.equal(q1.outcome, 'done'); assert.equal(q2.outcome, 'done');
  const after = A.stagedQueueReport();
  assert.equal(after.shed - before.shed, 1);
  assert.equal(after.shedIncoming - before.shedIncoming, 1);
  assert.equal(after.shedQueued - before.shedQueued, 0);
  assert.deepEqual(after.lastShed,
    { label: 'q3', priority: 10, reason: 'queue-full', queued: 2 });
});

test('shed staged: priority displacement and gate-to-pad essential protection', () => {
  const { schedule, drain } = stagedHarness();
  const ran = [];
  const before = A.stagedQueueReport();
  A.runStaged(steps(ran, 'active', 2), { staged: true, label: 'active', schedule });
  const opts = (label, extra = {}) =>
    ({ staged: true, label, schedule, maxQueued: 2, ...extra });
  let lowAborts = 0;
  const low = A.runStaged(steps(ran, 'low'),
    opts('low', { priority: 30, onAbort: () => lowAborts++ }));
  let midAborts = 0;
  const mid = A.runStaged(steps(ran, 'mid'),
    opts('mid', { priority: 10, onAbort: () => midAborts++ }));
  const hi = A.runStaged(steps(ran, 'hi'), opts('hi', { priority: 1 }));
  assert.equal(low.shed, true);
  assert.equal(low.reason, 'priority-displaced');
  assert.equal(lowAborts, 1);
  const equal = A.runStaged(steps(ran, 'equal'), opts('equal', { priority: 10 }));
  assert.equal(equal.shed, true, 'equal priority never displaces');
  assert.equal(equal.reason, 'queue-full');
  const gate = A.runStaged(steps(ran, 'gate'), opts('gate-to-pad'));
  assert.equal(mid.shed, true, 'gate-awaited job displaces lowest non-essential');
  assert.equal(mid.reason, 'essential-displaced');
  assert.equal(midAborts, 1);
  assert.equal(gate.shed, false);
  drain();
  assert.deepEqual(ran, ['active', 'active', 'hi', 'gate'],
    'admitted jobs run FIFO; shed jobs never run');
  assert.equal(hi.outcome, 'done'); assert.equal(gate.outcome, 'done');
  const after = A.stagedQueueReport();
  assert.equal(after.shed - before.shed, 3);
  assert.equal(after.shedQueued - before.shedQueued, 2);
  assert.equal(after.shedIncoming - before.shedIncoming, 1);
});

test('shed staged: essential overflow admitted above cap and counted', () => {
  const { schedule, drain } = stagedHarness();
  const ran = [];
  const before = A.stagedQueueReport();
  A.runStaged(steps(ran, 'active', 2), { staged: true, label: 'active', schedule });
  const opts = (label, extra = {}) =>
    ({ staged: true, label, schedule, maxQueued: 1, ...extra });
  const gate = A.runStaged(steps(ran, 'gate'), opts('gate-to-pad'));
  const essential = A.runStaged(steps(ran, 'essential'),
    opts('essential', { essential: true }));
  assert.equal(gate.shed, false);
  assert.equal(essential.shed, false, 'essential never shed');
  assert.equal(A.stagedQueueReport().queued, 2, 'admitted above cap');
  const late = A.runStaged(steps(ran, 'late'), opts('late', { priority: 1 }));
  assert.equal(late.shed, true, 'non-essential cannot displace essential');
  assert.equal(late.reason, 'queue-full');
  drain();
  assert.deepEqual(ran, ['active', 'active', 'gate', 'essential']);
  const after = A.stagedQueueReport();
  assert.equal(after.essentialOverflow - before.essentialOverflow, 1);
  assert.equal(after.queued, 0);
});

test('shed staged: throwing onAbort/record on shed cannot strand the queue', () => {
  const { schedule, drain } = stagedHarness();
  const ran = [];
  A.runStaged(steps(ran, 'active', 2), { staged: true, label: 'active', schedule });
  const opts = (label, extra = {}) =>
    ({ staged: true, label, schedule, maxQueued: 1, ...extra });
  const q1 = A.runStaged(steps(ran, 'q1'), opts('q1'));
  assert.doesNotThrow(() => A.runStaged(steps(ran, 'q2'), opts('q2', {
    onAbort() { throw Error('abort boom'); },
    record() { throw Error('record boom'); },
  })));
  drain();
  assert.deepEqual(ran, ['active', 'active', 'q1']);
  assert.equal(q1.outcome, 'done');
  assert.equal(A.stagedQueueReport().queued, 0);
  assert.equal(A.stagedQueueReport().active, false);
});
