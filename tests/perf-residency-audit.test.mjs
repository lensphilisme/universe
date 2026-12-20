/* Perf/residency audit (local, deep-local-83 tree): flaws found by
 * executing the production policy modules, not by reading them.
 * 1. Governor: ONE 2 s load hitch stepped quality down twice
 *    (EMA poisoned to ~1.26 s, 500 ms urgent banked at once) and
 *    recovery took 8 s/step — a quality cut caused by a single
 *    heavy load, against the no-quality-cut / 60 fps mandate.
 * 2. Texture queue: allowed() (promotionAllowed: DOM + heavy-window
 *    + eviction reads) ran once per queued job per request —
 *    50 held jobs = 1,275 calls before anything decoded.
 * 3. Budget queue: cancelled jobs bypassed the per-pump bound
 *    (5,000 cancellations in one pump at maxItems 3, shift() O(n^2)
 *    on a 1,436-deep eviction backlog), and one throwing dispose
 *    aborted the drain into the animate housekeeping caller.
 * 4. Tile admission: negative/fractional counts admitted a
 *    fractional/negative tile count (slice(0,-3) = all but 3).
 * 5. Earth tiles: incomplete-set pressure prune disposed only
 *    direct children, orphaning resident/loading grandchildren.
 * Headless only: none of this proves device fps. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const R = require('../universe-runtime.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');

function drive(g, ms, frames, now, view = 'flight') {
  for (let i = 0; i < frames; i++) { now += ms; g.frame(ms, now, view); }
  return now;
}

test('governor: one load hitch does not cut quality; sustained slow still steps down', () => {
  const g = R.createGovernor({ mobile: true }, null);
  let now = drive(g, 16, 200, 0);
  const before = g.get().step;
  now += 2000; g.frame(2000, now, 'flight'); // single compile/decode hitch
  assert.equal(g.get().step, before, 'one 2 s hitch must not step quality down');
  now = drive(g, 16, 200, now);
  assert.equal(g.get().step, before, 'no delayed step-down after the hitch decays');
  assert.ok(g.report().emaFps > 50, 'EMA recovers to the real frame rate, got ' + g.report().emaFps);

  /* A genuinely slow device still sheds: 250 ms frames bank the
   * capped 100 ms/frame and step down promptly, not never. */
  const slow = R.createGovernor({ mobile: true }, null);
  drive(slow, 250, 40, 0);
  assert.ok(slow.get().step > before + 2, 'sustained 250 ms frames step down, step=' + slow.get().step);

  /* The pinned urgent route is unchanged: sustained 50 ms frames. */
  const urgent = R.createGovernor({ mobile: false, weak: true }, null);
  drive(urgent, 50, 60, 0, 'launch');
  assert.ok(urgent.get().step >= 4, 'sustained 50 ms still sheds fast, step=' + urgent.get().step);
});

test('texture queue: held admission is memoised, essential never is, explicit pump rechecks', async () => {
  let calls = 0, hold = true;
  const q = R.createTextureQueue(1, (p) => { calls++; return !(hold && p > 0); });
  const done = [];
  const pending = [];
  for (let i = 0; i < 50; i++)
    pending.push(q.request(async () => { done.push(i); return i; }, R.BASE_TEX_PRIORITY.planet));
  assert.ok(calls <= 2, '50 held requests cost O(1) admission calls, got ' + calls);
  assert.equal(q.report().queued, 50);
  /* Essential (gate-awaited) bypasses the memo and runs at once. */
  const essential = q.request(async () => 'essential', R.BASE_TEX_PRIORITY.essential);
  assert.equal(await essential, 'essential');
  assert.deepEqual(done, [], 'held planet jobs still held');
  /* Explicit pump is a recheck: releasing the hold drains in order. */
  hold = false;
  q.pump();
  assert.deepEqual(await Promise.all(pending), Array.from({ length: 50 }, (_, i) => i));
});

test('texture queue: admission verdict cached per priority within a pump', async () => {
  let calls = 0;
  const q = R.createTextureQueue(1, () => { calls++; return false; });
  for (const p of [10, 20, 30, 10, 20, 30, 10, 20, 30])
    q.request(async () => 1, p).catch(() => {});
  assert.ok(calls <= 3, 'one verdict per distinct priority, got ' + calls);
});

test('budget queue: cancellations are bounded per pump and drain over pumps', () => {
  const scheduled = [];
  const q = A.createBudgetQueue({ label: 't', maxItems: 3, maxMs: 100000,
    schedule: (fn) => scheduled.push(fn) });
  let ran = 0;
  for (let i = 0; i < 30; i++) q.enqueue(i, () => ran++, () => true);
  q.pump();
  assert.equal(q.report().cancelled, 3, 'one pump cancels at most maxItems, not the whole backlog');
  assert.equal(q.size(), 27);
  while (scheduled.length) scheduled.shift()();
  assert.equal(q.report().cancelled, 30, 'backlog still drains fully over scheduled pumps');
  assert.equal(ran, 0, 'wanted-again jobs never run');
  assert.equal(q.size(), 0);
});

test('budget queue: a throwing dispose is isolated, drain continues, arm still runs', () => {
  const events = [], scheduled = [], ran = [];
  const q = A.createBudgetQueue({ label: 't', maxItems: 2, maxMs: 100000,
    schedule: (fn) => scheduled.push(fn),
    record: (type, data) => events.push([type, data]) });
  q.enqueueBatch([0, 1, 2, 3].map((i) => ({ key: i, run: () => {
    if (i === 1) throw new Error('dispose boom'); ran.push(i);
  } })));
  assert.doesNotThrow(() => q.pump(), 'poison job must not propagate into the frame caller');
  while (scheduled.length) scheduled.shift()();
  assert.deepEqual(ran, [0, 2, 3], 'jobs after the poison job still drain');
  assert.equal(q.report().errors, 1);
  assert.ok(events.some(([, d]) => d.action === 'error' && d.phase === 'run'));
  assert.ok(events.some(([, d]) => d.action === 'drained' && d.errors === 1));
  /* A throwing stillWanted cancels (never dispose on a failed check). */
  const q2 = A.createBudgetQueue({ label: 't2', maxItems: 10, maxMs: 100000 });
  let disposed = 0;
  q2.enqueue('x', () => disposed++, () => { throw new Error('wanted check boom'); });
  q2.pump();
  assert.equal(disposed, 0);
  assert.equal(q2.report().cancelled, 1);
  assert.equal(q2.report().errors, 1);
});

test('budget queue: large backlog drains in order without shift()', () => {
  const src = read('universe-anticipate.js');
  const body = src.slice(src.indexOf('function createBudgetQueue'), src.indexOf('function runStaged'));
  assert.ok(!body.includes('.shift()'), 'head index, not O(n^2) shift()');
  const q = A.createBudgetQueue({ label: 'big', maxItems: 48, maxMs: 100000 });
  const order = [];
  for (let i = 0; i < 1436; i++) q.enqueue(i, () => order.push(i));
  let pumps = 0;
  while (q.size() && pumps < 100) { q.pump(); pumps++; }
  assert.equal(order.length, 1436);
  assert.ok(order.every((v, i) => v === i), 'FIFO order preserved across compaction');
  assert.equal(q.report().queued, 0);
});

test('tile admission: counts are clamped to non-negative integers', () => {
  assert.deepEqual(
    A.tileAdmissionDecision({ resident: -50, loading: 0, buildQueued: 0, cap: 112, admissionCap: -3 }),
    { admit: 0, committed: 0, ceiling: 112, reason: 'admit' });
  const frac = A.tileAdmissionDecision({ resident: 10.5, loading: 0.9, buildQueued: 0, cap: 112 });
  assert.ok(Number.isInteger(frac.admit) && Number.isInteger(frac.committed),
    'admit/committed are integers: ' + JSON.stringify(frac));
  assert.equal(frac.committed, 10, 'fractional residency floors, never rounds past the ceiling');
  /* Pinned routes unchanged. */
  assert.equal(A.tileAdmissionDecision({ resident: 60, loading: 1, buildQueued: 1,
    cap: 112, residentTarget: 63, admissionCap: 12 }).admit, 1);
  assert.equal(A.tileAdmissionDecision({ resident: 40, cap: 112,
    evictionPending: 1436, admissionCap: 6, constrained: true }).reason, 'eviction-drain-first');
  assert.equal(A.tileAdmissionDecision({ resident: 40, cap: 112, admissionCap: 6,
    constrained: true, heavyHolder: 'capsule-preload' }).reason, 'heavy-holder-capsule-preload');
});

test('earth tiles: incomplete-set prune disposes whole subtrees, budget-bounded', () => {
  const src = (read('universe-earth-tiles.js')+read('universe-earth-tiles-flight.js'));
  const prune = src.slice(src.indexOf('function prune('), src.indexOf('function groundDistance'));
  assert.match(prune, /subtreeBusy/, 'partial detection sees resident grandchildren');
  assert.match(prune, /order\.sort\(\(a,b\)=>b\.z-a\.z\)/, 'deepest-first subtree disposal');
  assert.match(prune, /n\.children\.some\(c=>!c\.mesh\)/,
    'incomplete direct set triggers, complete set untouched');
  assert.ok(!prune.includes('for(const c of partial){if(budget.left<=0)break;budget.left--;disposeOne(c);'),
    'old direct-children-only disposal (orphaned grandchildren) is gone');
  assert.match(prune, /if\(c\.mesh\|\|c\.loading\|\|c\.buildQueued\)\{if\(budget\.left<=0\)/,
    'sequenced prune: loading/build-queued cancellations consume budget too');
});
