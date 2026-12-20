/* deep-local-87 (local only): texture call-site wiring, burst
 * phases, hung ImageBitmap bounds, shared-core audit.
 * Ownership rule throughout: dedupe keys only where the shared
 * registry refcount owns the texture (or a proven single-flight
 * singleton); exclusive loads get disposeLate, never a shared key
 * two owners could dispose under each other. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const A = require('../universe-anticipate.js');
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };

test('87 burst: every actual powered-transition label is burst, coasts/waits are not', () => {
  const burst = ['terminal count', 'liftoff-ascent', 'Final departure burn to Moon',
    'Arrival / capture burn at Moon', 'Trans-Earth injection burn',
    'Return to Earth — deorbit burn', 'Return correction burn',
    'Circularising lunar orbit', 'Earth entry', 'Departure burns — apoapsis 1',
    'MECO — main engine cutoff', 'SECO — orbit insertion', 'SECO failed — orbit insertion missed',
    'TOUCHDOWN — landed', 'Dragon escape', 'STAGE SEPARATION', 'SIDE BOOSTERS SEPARATED',
    'Boostback burn', 'Booster entry burn', 'Booster landing burn', 'MAX-Q',
    'launch:Earth entry', 'Capsule separation'];
  for (const b of burst) assert.equal(A.isBurstPhase(b), true, b);
  const calm = ['pad', 'departure', 'Departure — moon', 'Earth parking orbit',
    'Phasing orbit — aligning plane and timing', 'Transfer coast to Moon',
    'Lunar orbit captured', 'Re-phasing for Moon window',
    'Lunar orbit — waiting for Earth return window',
    'Return burn armed — next perilune', 'Return coast to Earth',
    'Out of fuel — coasting, physics decides', 'Physical transfer to Moon',
    'gate:loading', 'surface:earth', 'mode:orbit', '', null, 42, undefined];
  for (const c of calm) assert.equal(A.isBurstPhase(c), false, String(c));
});

test('87 scheduler: keyed job, cancelQueued frees queued observatory map, no attempt burned', async () => {
  const queued = [], cancelled = [];
  let loads = 0;
  const sched = R.createBaseTextureScheduler({
    load: async () => { loads++; },
    queue: (start, priority, opts) => new Promise((resolve, reject) => queued.push({ start, priority, opts, resolve, reject })),
    cancelQueue: key => { cancelled.push(key); const q = queued.find(x => x.opts.key === key); if (q) q.reject(Object.assign(Error('Aborted'), { name: 'AbortError' })); return !!q; },
  });
  sched.register('mars', { tier: 'planet' });
  sched.register('earth', { tier: 'upfront' });
  assert.equal(queued[0].opts.key, 'base:mars', 'scheduler job keyed by body');
  assert.equal(sched.cancelQueued('earth'), false, 'upfront sky set never cancelled');
  assert.equal(sched.cancelQueued('mars'), true);
  assert.deepEqual(cancelled, ['base:mars']);
  assert.equal(sched.state('mars'), 'evicted');
  await flush();
  assert.equal(sched.state('mars'), 'evicted', 'cancel rejection is not a load failure/retry');
  assert.equal(loads, 0, 'cancelled queued job never decoded');
  assert.equal(sched.trigger('mars'), true, 'approach re-triggers the same real map');
  const q = queued[queued.length - 1];
  q.resolve(await q.start());
  await flush();
  assert.equal(sched.state('mars'), 'loaded');
  assert.equal(loads, 1);
});

test('87 queue: timeout zombie caps admission at 2x limit, disposeLate frees late value', async () => {
  const q = R.createTextureQueue(1, () => true);
  const disposed = [];
  let settle1, settle2;
  const p1 = q.request(() => new Promise(r => { settle1 = r; }), 10,
    { timeoutMs: 100, disposeLate: v => disposed.push(v) });
  await assert.rejects(p1, e => e.name === 'TimeoutError');
  assert.equal(q.report().zombies, 1, 'unsettled timed-out decode counted');
  const p2 = q.request(() => new Promise(r => { settle2 = r; }), 10, { timeoutMs: 100 });
  await assert.rejects(p2, e => e.name === 'TimeoutError');
  assert.equal(q.report().zombies, 2);
  let started3 = false;
  const p3 = q.request(async () => { started3 = true; return 'tex3'; }, 10, { timeoutMs: 1000 });
  await flush();
  assert.equal(started3, false, 'third decode held while zombies at limit');
  settle1({ id: 'late1' });
  await flush();
  assert.deepEqual(disposed.map(v => v.id), ['late1'], 'late exclusive texture disposed, not resident');
  assert.equal(await p3, 'tex3', 'admission resumes when a zombie settles');
  settle2({ id: 'late2' });
  await flush();
  assert.equal(q.report().zombies, 0);
});

test('87 queue: shared-key joiners share one job (registry ownership pattern)', async () => {
  const q = R.createTextureQueue(1, () => true);
  let starts = 0;
  const start = async () => { starts++; return { id: 'shared' }; };
  const [a, b] = await Promise.all([
    q.request(start, 30, { key: 'shared:assets/tex/earth.jpg' }),
    q.request(start, 1, { key: 'shared:assets/tex/earth.jpg' }),
  ]);
  assert.equal(starts, 1);
  assert.equal(a, b);
  assert.equal(q.report().deduped, 1);
});

test('87 bitmap: oversized DEM blob rejected before any decode', async () => {
  let decodes = 0;
  globalThis.createImageBitmap = async () => { decodes++; return { width: 256, height: 256, close() {} }; };
  await assert.rejects(R.decodePixels({ size: 3 * 1024 * 1024 }),
    e => e.code === 'TERRAIN_TOO_LARGE');
  assert.equal(decodes, 0);
  delete globalThis.createImageBitmap;
});

test('87 wiring: keys only on registry-owned loads, disposeLate on exclusive loads', () => {
  const app = read('app.js');
  assert.match(app, /key:'shared:'\+\(UniverseRuntime\.sharedTextureKey\?\.\(url\)\?\?url\)/, 'acquireSharedTexture keyed');
  assert.match(app, /cancelQueued\(key\)/, 'evictObservatory cancels queued maps');
  assert.match(app, /key:'cloud-atlas:'\+item\.file,disposeLate/, 'cloud atlas singleton keyed + late dispose');
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false,
    'deep-local-98: transit module deleted, no registry load to key');
  for (const f of ['universe-continuous-earth.js', 'universe-descent-visual.js',
    'universe-integration.js', 'universe-terrain.js']) {
    assert.match(read(f), /shared:'\+\([^\n]*sharedTextureKey/, f + ' registry key');
  }
  for (const f of ['universe-cinematic.js', 'universe-road-materials.js']) {
    assert.match(read(f), /disposeLate/, f + ' exclusive late dispose');
    assert.doesNotMatch(read(f), /key:'shared:/, f + ' never joins a shared job');
  }
});

test('87 bitmap bounds: deadline, zombie caps and late-close at every direct site', () => {
  const runtime = read('universe-runtime.js');
  assert.match(runtime, /withDeadline\(settled,WORKER_TIMEOUT_MS,signal\)/, 'main fallback caller deadline');
  assert.match(runtime, /mainDecodeTimeouts/, 'timeout metric reported');
  const flight = read('universe-earth-tiles-flight.js');
  assert.match(flight, /imageryDecodeZombies/, 'EOX zombie cap');
  assert.match(flight, /bmp\.close\?\.\(\)/, 'late EOX bitmap closed');
  const tiles = read('universe-earth-tiles.js');
  assert.doesNotMatch(tiles, /await createImageBitmap/, 'unbounded no-runtime fallback deleted');
  const lunx = read('lunx-assets.js');
  assert.match(lunx, /IMAGE_DECODE_TIMEOUT/, 'restore decode coded timeout');
  assert.match(lunx, /imageDecodeZombie/, 'restore zombie admission');
  assert.match(read('universe-regional-tiles.js'), /parseZombies/, 'regional parse zombie cap');
  assert.match(read('universe-flame.js'), /rawParse/, 'plume parse deadline race');
});
