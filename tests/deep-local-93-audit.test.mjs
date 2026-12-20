/* deep-local-93 audit gaps (local only, headless != fixed):
 * Infinity/prototype/poison fail-opens across separation/flight/
 * performance paths. Every case below was executed against
 * deep-local-92 first and reproduced:
 *  1. Anticipate: runChunked(Infinity chunk) ran fn zero times
 *     and reported success; runStaged null step / throwing
 *     onDone latched stagedActive forever (later jobs queued,
 *     never ran); interruption guard has('constructor') true at
 *     birth, end('constructor') poisoned totalMs NaN; budget
 *     queue Infinity bounds drained 5,000 jobs in one pump;
 *     heavy-window Infinity TTL/maxHold defeated the deadlock
 *     escape; Infinity resident/evictions/residency read as 0
 *     (calm, idle window open, full tile ceiling admitted).
 *  2. Runtime: controller/resolution-governor NaN `now` banked
 *     NaN and the tier never moved again; hiresTextureFile
 *     ('constructor') threw; shared registry empty key shared
 *     one texture across consumers, non-function load left a
 *     dead entry, hold(tex,null) claimed a hold it never took;
 *     base scheduler maxAttempts NaN retried forever,
 *     retryDelayMs NaN never retried, tick bands:null threw.
 *  3. Walkthrough/state/picker/eye: destinationFor('constructor')
 *     returned the Object constructor; NaN summary read clean;
 *     show(NaN) hid every step and threw; state seed NaN clock;
 *     snapshot(partial) threw; picker NaN progress/parallax;
 *     Infinity yaw carried into the destination camera.
 * Owner preset pinned exact: capsule 12,519 + kit 24,938 +
 * onboard 2,562 = 27,500 total, lunar shield, flown 37,987,
 * Reserve 30 summary clean. Stamp stays deep-local-92. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const A = require('../universe-anticipate.js');
const R = require('../universe-runtime.js');
const W = require('../universe-walkthrough.js');
const S = require('../universe-state.js');
const Cam = require('../universe-launch-cam.js');

/* ---------- 1. anticipate ---------- */
test('93 runChunked: Infinity chunk size still runs every chunk', async () => {
  const calls = [];
  const r = await A.runChunked(100, Infinity, (a, b) => calls.push([a, b]));
  assert.deepEqual(calls, [[0, 100]]);
  assert.equal(r.chunks, 1);
  const calls2 = [];
  await A.runChunked(20000, Infinity, (a, b) => calls2.push([a, b]));
  assert.deepEqual(calls2, [[0, 8192], [8192, 16384], [16384, 20000]]);
});

test('93 runStaged: poison step/callbacks never latch the queue', () => {
  const sched = (f) => f();
  let aborted = 0;
  const bad = A.runStaged([null], { staged: true, schedule: sched,
    onAbort: () => aborted++ });
  assert.equal(bad.done, true);
  assert.equal(aborted, 1);
  let ran = 0;
  A.runStaged([{ name: 'x', run: () => ran++ }], { staged: true, schedule: sched });
  assert.equal(ran, 1, 'job after null step runs (was: queued forever)');

  assert.doesNotThrow(() => A.runStaged([{ name: 'a', run() {} }],
    { staged: true, schedule: sched, onDone() { throw Error('boom'); } }));
  ran = 0;
  A.runStaged([{ name: 'b', run: () => ran++ }], { staged: true, schedule: sched });
  assert.equal(ran, 1, 'job after throwing onDone runs');

  assert.doesNotThrow(() => A.runStaged([{ name: 'a', run: () => false }],
    { staged: true, schedule: sched, onAbort() { throw Error('boom'); } }));
  assert.doesNotThrow(() => A.runStaged([{ name: 'a', run() {} }],
    { staged: true, schedule: sched,
      shouldContinue() { throw Error('boom'); } }));
  ran = 0;
  A.runStaged([{ name: 'c', run: () => ran++ }], { staged: true, schedule: sched });
  assert.equal(ran, 1, 'queue still alive after every poison');
});

test('93 interruption guard: prototype reasons are ordinary reasons', () => {
  let now = 1000;
  const g = A.createInterruptionGuard({ now: () => now });
  assert.equal(g.has('constructor'), false, 'was true at birth');
  assert.equal(g.end('constructor'), null);
  assert.equal(g.begin('__proto__'), true, 'was a silent no-op');
  assert.equal(g.has('__proto__'), true);
  assert.equal(g.active(), true);
  now = 2500;
  assert.equal(g.end('__proto__'), 1500);
  const rep = g.report();
  assert.equal(rep.totalMs, 1500, 'was NaN-poisoned');
  assert.equal(rep.counts['__proto__'], 1);
  assert.deepEqual(rep.held, []);
  /* NaN clock cannot poison durations either. */
  const g2 = A.createInterruptionGuard({ now: () => NaN });
  g2.begin('hidden');
  assert.ok(Number.isFinite(g2.end('hidden')));
  assert.ok(Number.isFinite(g2.report().totalMs));
});

test('93 budget queue: Infinity bounds fall back to finite defaults', () => {
  let ran = 0;
  const q = A.createBudgetQueue({ maxItems: Infinity, maxMs: Infinity, now: () => 0 });
  for (let i = 0; i < 5000; i++) q.enqueue(i, () => ran++);
  const rep = q.pump();
  assert.equal(ran, 48, 'one pump is bounded (was 5,000)');
  assert.equal(rep.maxItems, 48);
  assert.equal(q.enqueueBatch(null), 0, 'null batch is a no-op, not a throw');
  assert.equal(q.enqueueBatch([null, { key: 'k', run() {} }]), 1);
});

test('93 heavy window: Infinity TTL/maxHold cannot defeat expiry', () => {
  let now = 0;
  const hw = A.createHeavyWindow({ ttlMs: Infinity, maxHoldMs: Infinity, now: () => now });
  assert.equal(hw.acquire('capsule'), true);
  assert.equal(hw.acquire('destination-building'), false);
  now = 240001;
  assert.equal(hw.holder(), null, 'default TTL still expires a dead holder');
  assert.equal(hw.acquire('destination-building'), true);
});

test('93 Infinity readings are huge, never calm/empty', () => {
  const tile = A.tileAdmissionDecision({ cap: 112, resident: Infinity,
    evictionPending: Infinity, constrained: true });
  assert.equal(tile.admit, 0, 'was: admit 112 on infinite resident');
  assert.ok(tile.committed > 112);
  assert.equal(A.tileAdmissionDecision({ cap: Infinity, resident: 0 }).ceiling, 112,
    'unknown cap = documented default ceiling, not Infinity');
  assert.equal(A.heavyAdmissionDecision({ mobile: true, priority: 10,
    evictionPending: Infinity }).admit, false);
  const a = A.assess({ mobile: true, constrained: true, totalMiB: Infinity,
    textureMiB: Infinity, programs: Infinity, evictionPending: Infinity });
  assert.equal(a.level, 'critical', 'was calm with score 0');
  assert.equal(A.idleWindow({ mobile: true, constrained: true,
    evictionPending: Infinity, warmComplete: true }).idle, false,
    'was: proven idle window open on infinite evictions');
  assert.ok(A.signals({ tilesCap: 1e308 }).tilesCap <= 100000);
  assert.ok(A.residentTarget({ mobile: true, constrained: true,
    tilesCap: Infinity, evictionPending: 600 }) <= 112);
});

/* ---------- 2. runtime ---------- */
test('93 controllers: NaN now does not freeze the tier', () => {
  const c = R.controller(true);
  c.sample(10, 1000); c.sample(10, NaN); c.sample(10, Infinity);
  const names = [0, 1, 2, 3].map((i) => c.sample(10, 2000 + i * 1000).name);
  assert.equal(names[names.length - 1], 'low',
    'sustained slow still steps down (was balanced forever)');
  const rg = R.createResolutionGovernor();
  rg.sample(10, 1000); rg.sample(10, NaN);
  const scales = [0, 1, 2, 3].map((i) => rg.sample(10, 2000 + i * 1000));
  assert.ok(scales[scales.length - 1] < 1, 'resolution tier still moves');
});

test('93 governor: NaN settle time cannot poison clocks', () => {
  const gov = R.createGovernor({ mobile: true, weak: false,
    weakDesktop: false, dpr: 2, maxTextureSize: 4096 }, null, 'simulation');
  gov.frame(16, NaN, 'new-view');
  gov.setPreset('balanced', NaN);
  gov.setPreset('auto', NaN);
  const q = gov.frame(16, 100000, 'new-view');
  assert.ok(q && Number.isFinite(q.step));
  assert.doesNotThrow(() => R.configure(null, 'auto'));
});

test('93 hires tier lookup: prototype ids are ordinary bodies', () => {
  assert.equal(R.hiresTextureFile('constructor'), 'constructor.jpg');
  assert.equal(R.hiresTextureFile('__proto__'), '__proto__.jpg');
  assert.equal(R.hiresTextureFile('earth', null), 'earth.jpg');
  assert.ok(Number.isFinite(R.effectiveTextureLimit(null)));
  assert.equal(R.selectTextureTier({ file: 'x.jpg', width: Infinity }, null), null,
    'Infinity-width tier is not a tier');
});

test('93 shared registry: empty key / dead load / false hold refused', async () => {
  const reg = R.createSharedTextureRegistry();
  await assert.rejects(reg.acquire('', 'a', async () => ({})), /url required/);
  await assert.rejects(reg.acquire(null, 'a', async () => ({})), /url required/);
  await assert.rejects(reg.acquire('x.jpg', 'a', null), /load must be a function/);
  assert.equal(reg.report().entries, 0, 'nothing registered by refused acquires');
  const tex = { id: 1, dispose() {} };
  assert.equal(await reg.acquire('x.jpg', 'a', async () => tex), tex,
    'retry after refused load works (was dead entry)');
  assert.equal(reg.hold(tex, null), false, 'ownerless hold claims nothing');
  assert.equal(reg.hold(tex, 'borrower'), true);
  assert.equal(reg.release(tex, 'a', () => {}), 'held');
  assert.equal(reg.release(tex, 'borrower', () => {}), 'disposed');
  const tex2 = { image: { src: 'a.jpg' }, dispose() {} };
  assert.equal(reg.adopt(tex2, 'a.jpg', 'o1'), true);
  assert.equal(reg.adopt(tex2, 'b.jpg', 'o2'), false,
    'same texture cannot claim a second URL');
  assert.equal(reg.peek('b.jpg'), null);
});

test('93 base scheduler: bounded attempts, finite retry, poison tick', async () => {
  let loads = 0;
  const sched = R.createBaseTextureScheduler({
    load: async () => { loads++; throw Error('x'); },
    queue: (fn) => fn(), maxAttempts: NaN, retryDelayMs: NaN });
  sched.register('mars', { tier: 'planet' });
  await new Promise((r) => setTimeout(r, 10));
  for (let i = 0; i < 6; i++) {
    sched.tick({ entered: true, queueWaiting: 0, now: Date.now() + 1e9 });
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(sched.state('mars'), 'failed', 'attempts bounded (was retry forever)');
  assert.ok(loads <= 3, `loads ${loads}`);
  assert.doesNotThrow(() => sched.tick({ bands: null, now: NaN }));
  const throwing = R.createBaseTextureScheduler({
    load: async () => ({}), queue: () => { throw Error('queue down'); } });
  assert.doesNotThrow(() => throwing.register('earth', { tier: 'upfront' }));
  assert.notEqual(throwing.state('earth'), 'queued', 'not stuck queued');
  const weird = R.createBaseTextureScheduler({
    load: async () => ({}), queue: (fn) => fn() });
  weird.register('venus', { tier: 'constructor' });
  assert.ok(Object.values(weird.report()).every(Number.isFinite),
    'unknown tier cannot NaN the census');
});

/* ---------- 3. walkthrough / state / picker / eye ---------- */
test('93 walkthrough: prototype destination, NaN summary warns', () => {
  for (const id of ['constructor', '__proto__', 'toString']) {
    const d = W.destinationFor(id);
    assert.equal(typeof d.name, 'string', id);
    assert.equal(typeof d.arrivalTitle, 'string', id);
    assert.equal(typeof d.note, 'string', id);
  }
  const nan = W.summaryText({ dest: 'earth', spacecraft: 'crew-dragon',
    fuel: NaN, dv: NaN, flown: NaN, shield: { id: 'leo' },
    vehicle: 'falcon-heavy', reserveT: 30, req: 0 });
  assert.equal(nan.warn, true, 'was warn=false clean');
  assert.match(nan.line, /could not be priced/);
  assert.equal(W.summaryText().warn, true, 'missing plan warns, never throws');
  const wt = read('universe-walkthrough.js');
  assert.match(wt, /if \(!isFinite\(i\)\) i = cur;/, 'show(NaN) keeps current step');
  assert.match(wt, /ids\.indexOf\(id\)<0\)id='crew-dragon'/,
    'unknown/prototype spacecraft falls back named');
});

test('93 owner preset exact and clean', () => {
  const s = W.summaryText({ dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 27500, onboard: 2562, kit: 24938,
    dv: 3787, req: 3132, reqKg: 17355, flown: 37987,
    vehicle: 'falcon-heavy', reserveT: 30, targetAltKm: 200 });
  assert.equal(24938 + 2562, 27500);
  assert.equal(s.warn, false, s.line);
  assert.match(s.line, /kit 24,938 kg \(27,500 kg total incl\. 2,562 onboard\)/);
  assert.match(s.line, /flown 37,987 kg/);
});

test('93 state: NaN seed clock and partial snapshot cannot poison/throw', () => {
  assert.equal(S.create({ simMs: NaN }).clock.simMs, 0);
  assert.equal(S.create({ simMs: Infinity }).clock.simMs, 0);
  assert.equal(S.create({ mode: 42 }).view.mode, 'solar');
  assert.equal(S.create('junk').clock.simMs, 0);
  assert.equal(S.create({ simMs: 123, mode: 'launch' }).clock.simMs, 123);
  assert.doesNotThrow(() => S.snapshot({}));
  assert.equal(S.snapshot(null), null);
  assert.equal(S.snapshot(S.create()).clock.speed, 86400);
});

test('93 eye: Infinity yaw never reaches the destination camera', () => {
  const h = Cam.handoffView('chase', { yaw: Infinity, pitch: 0.2, dist: 300, fov: 60 });
  assert.ok(Number.isFinite(h.cameraOrbit.yaw));
  const to = { yaw: 0, pitch: 0, zoom: 1 };
  Cam.carryOrbit({ yaw: Infinity, pitch: -Infinity }, to);
  assert.deepEqual(to, { yaw: 0, pitch: 0, zoom: 1 });
  assert.deepEqual(Cam.destinationZoomLimits('constructor'),
    Cam.destinationZoomLimits('chase'));
  /* Same view everywhere: finite chosen view still carries exact. */
  const h2 = Cam.handoffView('cabin', { yaw: 0.7, pitch: -0.3, fov: 70 });
  assert.equal(h2.cabinMode, 'cabin');
  assert.equal(h2.cabinOrbit.yaw, 0.7);
  assert.equal(h2.cabinOrbit.pitch, -0.3);
});

test('93 picker: NaN progress/parallax guarded at source', () => {
  const picker = read('picker.js');
  assert.match(picker, /function entryFrac\(\)/);
  assert.doesNotMatch(picker, /window\.__entryFrac\|\|0/);
  assert.match(picker, /Number\.isFinite\(e\.deltaY\)/);
});
