/* deep-local-104 (local only, headless != fixed): app.js
 * texture-upload queue own cap. The decode queue
 * (universe-runtime.js, deep-local-93/102/103) and staged queue
 * (universe-anticipate.js) were bounded, but pendingTextureUploads
 * was not: reproduced 10,000 decoded jobs retained while the pump
 * is held (heavy-window hold / background-tab rAF pause /
 * critical-window oversize hold), each pinning its decoded image.
 * Policy under test mirrors the sibling queues: soft cap 64,
 * essential hard ceiling 256 (4x). Tiers inferred from the
 * existing opts shape: essential/gate-awaited = opts.essential,
 * finite priority<=0, or onSettle/onError awaiter; cancellable
 * upgrade = onCancel only (hires promotion/restore, already
 * tag-cancellable, standard map stays bound); protected = no
 * handlers (never a victim: no settle path, shedding could hang
 * an onLoad-awaited road map or leak a shared ref). At the soft
 * cap cancellable work sheds itself; essential/protected work
 * displaces the oldest cancellable job, else overflows counted;
 * at the hard ceiling with no victim excess sheds itself. Every
 * shed settles exactly once, never as success (onError
 * QueueShedError/TEXTURE_QUEUE_SHED, else onCancel(err), else
 * onSettle(false)), counted + lastShed + throttled recorder.
 * Admitted jobs drain FIFO unchanged; clean retry after drain. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

function harness() {
  const start = app.indexOf('var pendingTextureUploads=[];');
  const end = app.indexOf('function queuePlanetTexture');
  assert.ok(start > 0 && end > start, 'texture-upload segment found');
  const events = [], warns = [];
  const window = { UniverseRuntime: null,
    UniverseFlightRecorder: { event: (type, data, critical) => events.push({ type, data, critical }) } };
  const ctx = vm.createContext({
    console: { warn: (...a) => warns.push(a), log() {} },
    window, performance: { now: () => 0 },
  });
  vm.runInContext(app.slice(start, end), ctx);
  const tex = (w = 100) => ({ image: { width: w, height: w }, generateMipmaps: false });
  return { ctx, window, events, warns, tex,
    status: () => window.__textureUploadQueue() };
}
const isShed = (reason) => (e) => e && e.name === 'QueueShedError' &&
  e.code === 'TEXTURE_QUEUE_SHED' && e.reason === reason;

test('upload cap: under soft cap unchanged FIFO, status fields, corrupt bytes', () => {
  const h = harness();
  const order = [];
  for (let i = 0; i < 10; i++)
    h.ctx.queueTextureUpload(h.tex(), () => order.push(i), { tag: 'globe:b' + i, onCancel: () => order.push('x' + i) });
  h.ctx.queueTextureUpload({ image: { width: NaN, height: Infinity } }, () => order.push('corrupt'));
  const s = h.status();
  assert.equal(s.queued, 11);
  assert.equal(s.queuedBytes, 10 * 100 * 100 * 4, 'corrupt dimensions add 0, never NaN');
  assert.equal(s.maxQueued, 64);
  assert.equal(s.maxEssentialQueued, 256);
  assert.equal(s.shed, 0);
  assert.equal(s.lastShed, null);
  h.ctx.pumpTextureUploads();
  assert.deepEqual(order, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 'corrupt'], 'FIFO as before');
  assert.equal(h.status().queued, 0);
  assert.equal(h.status().queuedBytes, 0);
});

test('upload cap: cancellable flood bounded at soft cap, sheds itself, clean retry', () => {
  const h = harness();
  const ran = [], shedErrs = [];
  for (let i = 0; i < 5000; i++)
    h.ctx.queueTextureUpload(h.tex(), () => ran.push(i),
      { tag: 'globe:x' + i, onCancel: (e) => shedErrs.push(e) });
  const s = h.status();
  assert.equal(s.queued, 64, 'queue bounded at soft cap under flood');
  assert.equal(s.shed, 4936);
  assert.equal(s.shedIncoming, 4936);
  assert.equal(s.shedQueued, 0);
  assert.equal(s.essentialShed, 0);
  assert.equal(shedErrs.length, 4936, 'every shed settled its onCancel exactly once');
  assert.ok(shedErrs.every(isShed('upload-queue-full')));
  assert.equal(s.lastShed.reason, 'upload-queue-full');
  assert.equal(s.queuedBytes, 64 * 100 * 100 * 4);
  /* Recorder throttled: first + every 256th shed, not 4,936 events. */
  assert.ok(h.events.length <= 1 + Math.floor(4936 / 256), 'recorder throttled: ' + h.events.length);
  assert.equal(h.events[0].type, 'texture-upload-shed');
  assert.equal(h.events[0].critical, true);
  h.ctx.pumpTextureUploads();
  assert.deepEqual(ran, Array.from({ length: 64 }, (_, i) => i), 'admitted jobs untouched, FIFO');
  /* Clean retry after drain: the same upgrade re-queues and runs. */
  let retried = false;
  const job = h.ctx.queueTextureUpload(h.tex(), () => { retried = true; },
    { tag: 'globe:x4999', onCancel: () => assert.fail('retry must not shed') });
  assert.equal(job.shed, false);
  h.ctx.pumpTextureUploads();
  assert.equal(retried, true);
});

test('upload cap: essential and protected displace oldest cancellable, never shed while victim exists', () => {
  const h = harness();
  const settled = [];
  for (let i = 0; i < 64; i++)
    h.ctx.queueTextureUpload(h.tex(), () => settled.push('ran' + i),
      { tag: 'globe:u' + i, onCancel: (e) => settled.push(['cancel', i, e.reason]) });
  /* Gate-awaited base map (onError+onCancel shape of loadBaseTex). */
  const essential = h.ctx.queueTextureUpload(h.tex(), () => settled.push('essential-ran'),
    { tag: 'globe:earth', onCancel: () => settled.push('essential-cancel'),
      onError: () => settled.push('essential-error') });
  assert.equal(essential.shed, false);
  assert.equal(h.status().queued, 64, 'displacement keeps queue at soft cap');
  assert.deepEqual(settled, [['cancel', 0, 'upload-displaced']], 'oldest cancellable yielded, settled once');
  /* Handler-less protected job (road map awaited via onLoad) also displaces. */
  const road = h.ctx.queueTextureUpload(h.tex(), () => settled.push('road-ran'));
  assert.equal(road.shed, false);
  assert.deepEqual(settled[1], ['cancel', 1, 'upload-displaced']);
  assert.equal(h.status().shedQueued, 2);
  assert.equal(h.status().essentialShed, 0);
  h.ctx.pumpTextureUploads();
  assert.ok(settled.includes('essential-ran') && settled.includes('road-ran'));
  assert.ok(!settled.includes('ran0') && !settled.includes('ran1'), 'displaced onLoad never ran');
  assert.equal(h.status().queuedBytes, 0);
});

test('upload cap: essential overflow counted above soft cap, hard ceiling sheds excess explicitly', () => {
  const h = harness();
  const ran = [], errs = [], settles = [];
  for (let i = 0; i < 300; i++)
    h.ctx.queueTextureUpload(h.tex(), () => ran.push(i),
      { tag: 'globe:e' + i,
        onError: (e) => errs.push(e),
        onSettle: (ok) => settles.push(ok) });
  const s = h.status();
  assert.equal(s.queued, 256, 'essential bounded at hard ceiling');
  assert.equal(s.overflow, 192, 'admissions above soft cap counted (256-64)');
  assert.equal(s.essentialOverflow, 192);
  assert.equal(s.shed, 44);
  assert.equal(s.essentialShed, 44, 'only flood excess past the ceiling sheds');
  assert.equal(errs.length, 44, 'each excess essential settled via onError, never silent');
  assert.ok(errs.every(isShed('upload-essential-cap')),
    'TEXTURE_QUEUE_SHED code: base scheduler returns map to evicted, clean re-trigger');
  assert.equal(settles.length, 0, 'exactly one settle handler per shed');
  h.ctx.pumpTextureUploads();
  assert.deepEqual(ran, Array.from({ length: 256 }, (_, i) => i),
    'admitted essential work untouched and drains FIFO');
  assert.equal(settles.length, 256);
  assert.ok(settles.every((ok) => ok === true));
});

test('upload cap: protected flood bounded at hard ceiling, handler-less shed counted/recorded/warned', () => {
  const h = harness();
  let ran = 0, lastJob = null;
  for (let i = 0; i < 1000; i++)
    lastJob = h.ctx.queueTextureUpload(h.tex(), () => ran++);
  const s = h.status();
  assert.equal(s.queued, 256);
  assert.equal(s.shed, 744);
  assert.equal(s.lastShed.reason, 'upload-protected-cap');
  assert.equal(lastJob.shed, true, 'returned job marked shed, never silent');
  assert.equal(lastJob.shedReason, 'upload-protected-cap');
  assert.ok(h.events.length >= 1 && h.events.length <= 1 + Math.floor(744 / 256),
    'recorder throttled: ' + h.events.length);
  assert.ok(h.warns.length >= 1 && h.warns.length <= 1 + Math.floor(744 / 256),
    'console warn throttled: ' + h.warns.length);
  h.ctx.pumpTextureUploads();
  assert.equal(ran, 256, 'admitted protected jobs all run');
});

test('upload cap: tier inference — NaN priority never essential, explicit essential never victim', () => {
  const h = harness();
  const settled = [];
  /* 63 cancellable + 1 explicit-essential-with-onCancel fills the soft cap. */
  for (let i = 0; i < 63; i++)
    h.ctx.queueTextureUpload(h.tex(), () => settled.push('ran' + i),
      { tag: 'globe:u' + i, onCancel: () => settled.push('cancel' + i) });
  h.ctx.queueTextureUpload(h.tex(), () => settled.push('explicit-ran'),
    { essential: true, onCancel: () => settled.push('explicit-cancel') });
  /* NaN priority + onCancel is cancellable: sheds itself at the cap. */
  const nan = h.ctx.queueTextureUpload(h.tex(), () => settled.push('nan-ran'),
    { priority: NaN, onCancel: (e) => settled.push(['nan-shed', e.reason]) });
  assert.equal(nan.shed, true);
  assert.equal(nan.essential, false);
  /* priority 0 is essential: displaces oldest cancellable, not the explicit job. */
  const prio = h.ctx.queueTextureUpload(h.tex(), () => settled.push('prio-ran'),
    { priority: 0, onCancel: () => settled.push('prio-cancel') });
  assert.equal(prio.shed, false);
  assert.equal(prio.essential, true);
  assert.deepEqual(settled, [['nan-shed', 'upload-queue-full'], 'cancel0']);
  h.ctx.pumpTextureUploads();
  assert.ok(settled.includes('explicit-ran') && settled.includes('prio-ran'));
  assert.ok(!settled.includes('explicit-cancel') && !settled.includes('nan-ran'));
});

test('upload cap: re-entrant enqueue from victim settle keeps bound, settles once', () => {
  const h = harness();
  const settled = [];
  h.ctx.queueTextureUpload(h.tex(), () => settled.push('victim-ran'),
    { tag: 'globe:victim', onCancel: () => {
        settled.push('victim-cancel');
        /* Re-entrant cancellable enqueue while queue is full. */
        const nested = h.ctx.queueTextureUpload(h.tex(), () => settled.push('nested-ran'),
          { tag: 'globe:nested', onCancel: (e) => settled.push(['nested-shed', e.reason]) });
        settled.push(['nested-queued', h.status().queued, nested.shed]);
      } });
  for (let i = 0; i < 63; i++)
    h.ctx.queueTextureUpload(h.tex(), () => settled.push('ran' + i),
      { tag: 'globe:u' + i, onCancel: () => settled.push('cancel' + i) });
  const essential = h.ctx.queueTextureUpload(h.tex(), () => settled.push('essential-ran'),
    { onSettle: (ok) => settled.push(['essential-settle', ok]) });
  assert.equal(essential.shed, false);
  assert.equal(h.status().queued, 64, 'bound holds across re-entrancy');
  assert.deepEqual(settled.slice(0, 3),
    ['victim-cancel', ['nested-shed', 'upload-queue-full'], ['nested-queued', 64, true]],
    'victim settled once; nested shed itself against the full queue');
  h.ctx.pumpTextureUploads();
  assert.ok(settled.includes('essential-ran'));
  assert.ok(!settled.includes('victim-ran') && !settled.includes('nested-ran'));
  assert.equal(h.status().queuedBytes, 0, 'byte accounting exact after displacement + re-entry');
});

test('upload cap: cancel-by-tag and throwing assignment semantics preserved at cap', () => {
  const h = harness();
  const settled = [];
  for (let i = 0; i < 64; i++)
    h.ctx.queueTextureUpload(h.tex(), () => settled.push('ran' + i),
      { tag: i % 2 ? 'globe:odd' : 'globe:even', onCancel: () => settled.push('cancel' + i) });
  assert.equal(h.ctx.cancelTextureUploads('globe:even'), 32);
  assert.equal(h.status().cancelled, 32);
  assert.equal(h.status().shed, 0, 'cancel is not shed');
  assert.equal(h.status().queued, 32);
  /* Room again: a throwing assignment still settles and drains. */
  h.ctx.queueTextureUpload(h.tex(), () => { throw new Error('assign boom'); },
    { onSettle: (ok) => settled.push(['throw-settle', ok]) });
  assert.doesNotThrow(() => h.ctx.pumpTextureUploads());
  assert.equal(h.status().queued, 0);
  assert.equal(h.status().errors, 1);
  assert.ok(settled.some((x) => Array.isArray(x) && x[0] === 'throw-settle' && x[1] === false));
});

test('upload cap: source pins — caps, shed settle order, status surface', () => {
  assert.match(app, /var TEXTURE_UPLOAD_MAX_QUEUED=64,TEXTURE_UPLOAD_MAX_ESSENTIAL_QUEUED=256;/);
  assert.match(app, /err\.name='QueueShedError';err\.code='TEXTURE_QUEUE_SHED'/);
  assert.match(app, /if\(job\.onError\)job\.onError\(err\);else if\(job\.onCancel\)job\.onCancel\(err\);else if\(job\.onSettle\)job\.onSettle\(false\)/);
  assert.match(app, /maxQueued:TEXTURE_UPLOAD_MAX_QUEUED,maxEssentialQueued:TEXTURE_UPLOAD_MAX_ESSENTIAL_QUEUED,shed:textureUploadShed/);
  assert.match(app, /var pendingTextureUploads=\[\];/, 'existing queue declaration kept');
});
