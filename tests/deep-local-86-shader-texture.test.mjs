import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');

/* deep-local-86: shader warmup timeout/cancel + texture queue
 * cancel/dedupe. Bounded timeout/cancel, dedupe identity,
 * poison/reentrancy isolation, no quality cut (same programs,
 * same textures, same gate/priority admission). */

const sleep = ms => new Promise(r => setTimeout(r, ms));
const deferred = () => { let resolve, reject; const promise = new Promise((res, rej) => { resolve = res; reject = rej; }); return { promise, resolve, reject }; };
const plainObj = i => ({
  isMesh: true, children: [], geometry: { attributes: { position: {}, uv: {} }, morphAttributes: {} },
  material: { type: 'MeshStandardMaterial', side: 0, alphaTest: i / 1000 },
  clone() { return { ...this, material: this.material }; },
});
const parallelRenderer = compileAsync => ({
  compile() {}, compileAsync,
  getContext: () => ({ getExtension: () => ({}) }),
});

/* ---------- shader warmup ---------- */

test('86 warmup: hung compileAsync times out bounded, queue drains, late settle ignored', async () => {
  const hang = deferred();
  let calls = 0;
  const renderer = parallelRenderer(() => (++calls === 1 ? hang.promise : Promise.resolve()));
  const objs = [plainObj(1), plainObj(2)];
  const w = R.createShaderWarmup(renderer, {}, {}, objs, () => true, { timeoutMs: 250 });
  assert.equal(w.report().timeoutMs, 250);
  w.pump();
  assert.equal(w.report().active, true);
  assert.equal(w.report().complete, false, 'active compile is not complete');
  assert.equal(w.enqueue(objs, { force: true }), 0, 'force never duplicates queued or in-flight compile');
  await sleep(320);
  const rep = w.report();
  assert.equal(rep.timedOut, 1); assert.equal(rep.failed, 1);
  assert.equal(rep.active, false, 'timeout releases the active slot');
  assert.equal(rep.queued, 1);
  w.pump();
  await sleep(10);
  assert.equal(w.report().compiled, 1, 'next program compiles after timeout');
  assert.equal(w.report().complete, true);
  hang.resolve(); /* late settle of the timed-out compile */
  await sleep(10);
  assert.equal(w.report().compiled, 1, 'late settle never double-counts');
  assert.equal(w.report().failed, 1);
  /* Force requeue after timeout is allowed (context-restore path). */
  assert.equal(w.enqueue([objs[0]], { force: true }), 1);
  w.pump(); await sleep(10);
  assert.equal(w.report().compiled, 2);
});

test('86 warmup: cancel drops queued + abandons in-flight, terminal, releases refs', async () => {
  const hang = deferred();
  const w = R.createShaderWarmup(parallelRenderer(() => hang.promise), {}, {},
    [plainObj(1), plainObj(2), plainObj(3)], () => true, { timeoutMs: 60000 });
  w.pump();
  assert.equal(w.report().active, true);
  w.cancel(); w.cancel(); /* idempotent */
  const rep = w.report();
  assert.equal(rep.cancelled, 3, '2 queued + 1 in-flight');
  assert.equal(rep.queued, 0); assert.equal(rep.active, false);
  assert.equal(rep.complete, true);
  assert.equal(w.enqueue([plainObj(9)], { force: true }), 0, 'enqueue after cancel is a no-op');
  w.pump();
  hang.resolve(); await sleep(10);
  assert.equal(w.report().compiled, 0, 'abandoned compile late settle ignored');
});

test('86 warmup: timeoutMs sanitised/clamped, poison renderer/gate/context isolated', () => {
  const sync = { compile() {}, getContext() { throw Error('ctx'); } };
  assert.equal(R.createShaderWarmup(sync, {}, {}, [], () => true, { timeoutMs: NaN }).report().timeoutMs, 10000);
  assert.equal(R.createShaderWarmup(sync, {}, {}, [], () => true, { timeoutMs: 1 }).report().timeoutMs, 250);
  assert.equal(R.createShaderWarmup(sync, {}, {}, [], () => true, { timeoutMs: 1e9 }).report().timeoutMs, 60000);
  assert.equal(R.createShaderWarmup(sync, {}, {}, [], () => true, { timeoutMs: Symbol('x') }).report().timeoutMs, 10000);
  const dead = R.createShaderWarmup(null, {}, {}, [plainObj(1)], () => true);
  assert.equal(dead.report().unsupported, true);
  assert.doesNotThrow(() => { dead.pump(); dead.cancel(); });
  assert.equal(dead.enqueue([plainObj(2)]), 0);

  /* Throwing getContext falls back to sync compile (iOS path). */
  let compiled = 0, gateThrows = true;
  const w = R.createShaderWarmup({ compile() { compiled++; }, getContext() { throw Error('ctx'); } },
    {}, {}, [plainObj(1)], () => { if (gateThrows) throw Error('gate'); return true; });
  assert.equal(w.report().parallel, false);
  assert.doesNotThrow(() => w.pump(), 'throwing gate never escapes into the frame loop');
  assert.equal(w.report().gateErrors, 1);
  assert.equal(w.report().queued, 1, 'job held, not lost');
  gateThrows = false; w.pump();
  assert.equal(compiled, 1);
});

test('86 warmup: poison object/clone cannot abort batch or poison dedupe; cap drops stay enqueueable', () => {
  const poisonMat = { side: 0, get type() { throw Error('poison'); } };
  const poison = { isMesh: true, children: [], geometry: { attributes: {} }, material: poisonMat };
  let cloneThrows = true;
  const flipMat = { type: 'ShaderMaterial', isShaderMaterial: true, side: 0, vertexShader: 'v', fragmentShader: 'f',
    userData: { sideFlip: true }, clone() { if (cloneThrows) throw Error('clone'); return { ...this, userData: this.userData, clone: this.clone }; } };
  const flip = { isMesh: true, children: [], geometry: { attributes: { position: {} }, morphAttributes: {} },
    material: flipMat, clone() { return { ...this, material: this.material }; } };
  const w = R.createShaderWarmup({ compile() {} }, {}, {}, [plainObj(1), poison, flip, plainObj(2)], () => true);
  assert.equal(w.report().queued, 3, 'good objects around the poison still queue (flip main, no back variant)');
  assert.ok(w.report().droppedCandidates >= 2, 'poison + failed clone counted');
  cloneThrows = false;
  assert.equal(w.enqueue([flip], { force: true }), 1, 'failed back-variant was not marked unique: retry queues it');
  assert.equal(w.report().backSideVariants, 1);

  /* Reentrant allowed(): pump + duplicate enqueue inside the gate. */
  let compiles = 0, reentered = false;
  const obj = plainObj(7);
  const w2 = R.createShaderWarmup({ compile() { compiles++; } }, {}, {}, [obj], () => {
    if (!reentered) { reentered = true; w2.pump(); w2.enqueue([obj], { force: true }); }
    return true;
  });
  w2.pump();
  assert.equal(compiles, 1, 'reentrancy cannot double-compile');

  /* 512 cap: dropped candidates are not deduped away. */
  const many = Array.from({ length: 600 }, (_, i) => plainObj(i + 1));
  const w3 = R.createShaderWarmup({ compile() {} }, {}, {}, many, () => true);
  assert.equal(w3.report().queued, 512);
  assert.equal(w3.report().droppedCandidates, 88);
  while (w3.report().queued) w3.pump();
  assert.equal(w3.report().compiled, 512);
  assert.equal(w3.enqueue(many.slice(512)), 88, 'dropped tail enqueueable after drain, no force needed');
});

/* ---------- texture queue ---------- */

test('86 texture: dedupe identity — same key joins once, released after settle, no-key never dedupes', async () => {
  const q = R.createTextureQueue(1);
  let starts = 0; const gate = deferred();
  const start = () => { starts++; return gate.promise; };
  const a = q.request(start, 30, { key: '__proto__' });
  const b = q.request(() => { starts += 100; return 'wrong'; }, 30, { key: '__proto__' });
  assert.equal(q.report().deduped, 1);
  const tex = { image: { width: 4, height: 4 } };
  gate.resolve(tex);
  assert.equal(await a, tex); assert.equal(await b, tex, 'both waiters get the identical texture');
  assert.equal(starts, 1, 'start ran once');
  assert.equal(await q.request(() => { starts++; return 'again'; }, 30, { key: '__proto__' }), 'again',
    'key released after settle: retry runs');
  assert.equal(starts, 2);

  /* Object identity: same object dedupes, equal-shaped does not. */
  const id = { url: 'x.jpg' }; let n = 0;
  const hold = deferred();
  const p1 = q.request(() => { n++; return hold.promise; }, 30, { key: id });
  const p2 = q.request(() => { n++; return hold.promise; }, 30, { key: id });
  const p3 = q.request(() => { n++; return 'other'; }, 30, { key: { url: 'x.jpg' } });
  hold.resolve('shared');
  assert.deepEqual(await Promise.all([p1, p2, p3]), ['shared', 'shared', 'other']);
  assert.equal(n, 2);

  /* Same start function without a key still runs per request. */
  let runs = 0; const run = () => ++runs;
  assert.deepEqual(await Promise.all([q.request(run), q.request(run)]), [1, 2]);
});

test('86 texture: dedupe join promotes queued job priority; failed key retries clean', async () => {
  const q = R.createTextureQueue(1);
  const blocker = deferred(); const order = [];
  const first = q.request(() => blocker.promise, 0);
  const a = q.request(() => { order.push('a'); return 'a'; }, 5);
  const k1 = q.request(() => { order.push('k'); return 'k'; }, 20, { key: 'k' });
  const k2 = q.request(() => 'wrong', 1, { key: 'k' }); /* approach join promotes idle -> 1 */
  blocker.resolve('first');
  assert.deepEqual(await Promise.all([first, a, k1, k2]), ['first', 'a', 'k', 'k']);
  assert.deepEqual(order, ['k', 'a'], 'promoted ahead of priority-5 job');

  let attempts = 0;
  const fail = () => { attempts++; return Promise.reject(Error('decode')); };
  const f1 = q.request(fail, 30, { key: 'bad' });
  const f2 = q.request(fail, 30, { key: 'bad' });
  await assert.rejects(f1, /decode/); await assert.rejects(f2, /decode/);
  assert.equal(attempts, 1, 'one decode for both waiters');
  assert.equal(await q.request(() => 'recovered', 30, { key: 'bad' }), 'recovered',
    'failure does not poison the key');
});

test('86 texture: cancel queued via signal never starts; already-aborted poisons nothing', async () => {
  const q = R.createTextureQueue(1);
  const blocker = deferred();
  const first = q.request(() => blocker.promise, 0);
  const ac = new AbortController();
  let started = false;
  const victim = q.request(() => { started = true; return 'victim'; }, 30, { key: 'v', signal: ac.signal });
  const survivor = q.request(() => 'survivor', 30);
  ac.abort();
  await assert.rejects(victim, e => e.name === 'AbortError');
  assert.equal(q.report().cancelled, 1);
  blocker.resolve('first');
  assert.deepEqual(await Promise.all([first, survivor]), ['first', 'survivor']);
  assert.equal(started, false, 'cancelled queued job never starts');
  assert.equal(await q.request(() => 'v2', 30, { key: 'v' }), 'v2', 'key reusable after cancel');

  const pre = new AbortController(); pre.abort();
  await assert.rejects(q.request(() => 'x', 30, { key: 'pre', signal: pre.signal }),
    e => e.name === 'AbortError');
  assert.equal(q.report().queued, 0);
  assert.equal(await q.request(() => 'pre-ok', 30, { key: 'pre' }), 'pre-ok');
  assert.equal(q.cancel('missing'), false);
  assert.equal(q.cancel(), false);
});

test('86 texture: one waiter abort leaves deduped job; cancel(key) running holds slot till settle', async () => {
  const q = R.createTextureQueue(1);
  const gate = deferred(); let jobSignal = null;
  const ac = new AbortController();
  const a = q.request(sig => { jobSignal = sig; return gate.promise; }, 30, { key: 'shared', signal: ac.signal });
  const b = q.request(() => 'wrong', 30, { key: 'shared' });
  await sleep(0); /* let start run */
  ac.abort();
  await assert.rejects(a, e => e.name === 'AbortError');
  assert.equal(jobSignal.aborted, false, 'remaining waiter keeps the load alive');
  gate.resolve('tex');
  assert.equal(await b, 'tex');

  /* cancel(key) on a running job: waiters reject, cooperative
   * signal aborts, slot held while decode still resident. */
  const gate2 = deferred(); let sig2 = null, nextStarted = false;
  const running = q.request(sig => { sig2 = sig; return gate2.promise; }, 30, { key: 'run' });
  const next = q.request(() => { nextStarted = true; return 'next'; }, 30);
  await sleep(0);
  assert.equal(q.cancel('run'), true);
  await assert.rejects(running, e => e.name === 'AbortError');
  assert.equal(sig2.aborted, true, 'cooperative cancel reaches start');
  await sleep(10);
  assert.equal(nextStarted, false, 'slot held until cancelled decode settles (no stacking)');
  assert.equal(q.report().running, 1);
  gate2.resolve('discarded');
  assert.equal(await next, 'next');
  assert.equal(q.report().completed, 2, 'discarded result not counted completed (shared + next)');
  assert.equal(await q.request(() => 'run2', 30, { key: 'run' }), 'run2', 'key reusable');
});

test('86 texture: bounded run timeout releases slot, late settle discarded; held job not timed', async () => {
  const q = R.createTextureQueue(1);
  const hang = deferred();
  const timed = q.request(() => hang.promise, 30, { key: 'hang', timeoutMs: 100 });
  const next = q.request(() => 'next', 30);
  await assert.rejects(timed, e => e.name === 'TimeoutError');
  assert.equal(await next, 'next', 'hung decode cannot strand the limit-1 queue');
  assert.equal(q.report().timedOut, 1);
  hang.resolve('late'); await sleep(10);
  assert.equal(q.report().completed, 1, 'late settle discarded, not double-counted');
  assert.equal(q.report().running, 0);
  assert.equal(await q.request(() => 'hang2', 30, { key: 'hang' }), 'hang2', 'key reusable after timeout');

  /* Timeout bounds running only: gate-held wait is legitimate. */
  let allowed = false;
  const q2 = R.createTextureQueue(1, () => allowed);
  const held = q2.request(() => 'held-ok', 20, { timeoutMs: 100 });
  await sleep(160);
  allowed = true; q2.pump();
  assert.equal(await held, 'held-ok');
  assert.equal(q2.report().timedOut, 0);
});

test('86 texture: poison start/signal and reentrant gate cannot strand or double-start', async () => {
  const q = R.createTextureQueue(1);
  await assert.rejects(q.request(null, 30, { key: 'poison' }), TypeError);
  assert.equal(await q.request(() => 'clean', 30, { key: 'poison' }), 'clean',
    'non-function start does not poison its key');
  const poisonSignal = { aborted: false, addEventListener() { throw Error('sig'); } };
  assert.equal(await q.request(() => 'sig-ok', 30, { signal: poisonSignal }), 'sig-ok');
  assert.equal(await q.request(() => 'sym-ok', 30, { timeoutMs: Symbol('t') }), 'sym-ok',
    'poison timeout falls back to the bounded default');

  /* Gate re-enters pump + cancel + request during the scan. */
  let fired = false, victimStarted = false;
  const q2 = R.createTextureQueue(1, () => {
    if (!fired) {
      fired = true;
      q2.pump();
      q2.cancel('victim');
      void q2.request(() => 'extra', 0, { key: 'extra' }).catch(() => {});
    }
    return true;
  });
  const victim = q2.request(() => { victimStarted = true; return 'victim'; }, 30, { key: 'victim' });
  await assert.rejects(victim, e => e.name === 'AbortError');
  assert.equal(victimStarted, false);
  assert.equal(await q2.request(() => 'after', 30), 'after', 'queue still drains after reentrant gate');
  await sleep(10);
  assert.equal(q2.report().running, 0);
  assert.equal(q2.report().queued, 0);
});

test('86 texture: queueTexture opts passthrough + cancelTexture API', async () => {
  assert.equal(typeof R.cancelTexture, 'function');
  assert.equal(R.cancelTexture('deep-local-86-missing'), false);
  let starts = 0;
  const key = 'deep-local-86-api';
  const a = R.queueTexture(() => { starts++; return 'api-tex'; }, R.BASE_TEX_PRIORITY.hires, { key });
  const b = R.queueTexture(() => { starts += 100; return 'wrong'; }, R.BASE_TEX_PRIORITY.hires, { key });
  assert.deepEqual(await Promise.all([a, b]), ['api-tex', 'api-tex']);
  assert.equal(starts, 1);
});
