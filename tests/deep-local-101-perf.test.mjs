/* deep-local-101 tranche C perf/residency (local only, no stamp bump):
 * - governor raf/frame stats pooled scratch (borderline 89 Hz panel
 *   re-sorted every rAF forever; decisions bit-identical)
 * - texture queue pooled verdicts/snapshot/held set, hoisted admits
 * - shared registry adopt cap + sliced key (acquire parity)
 * - interruption guard active() alloc-free, counts fold bounded
 * - scene-lod refreshWorld pooled chain/seen, scalar classify key
 * - scenery chainVisible pooled seen (both controllers)
 * - terrain shell + flight tiles pooled frustum/matrix; tile
 *   requests Set + node fields, scalar camera basis
 * - regional tiles pooled visit/hide scratch, scalar box check
 * - recorder opts bounds (Infinity caps/timers), frameStats scratch
 * - surface census parallel stacks
 * No quality/threshold/band/admission change anywhere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const R = require('../universe-runtime.js');
const A = require('../universe-anticipate.js');
const SP = require('../universe-surface-passes.js');
const { createFlightRecorder } = require('../universe-flight-recorder.js');

test('101 governor: borderline raf never latches, 90Hz+ still latches, stats exact', () => {
  // 11.2 ms shorts -> median implies 89 Hz: no latch, target stays 60.
  const g = R.createGovernor({ mobile: false }, null);
  let now = 0;
  for (let i = 0; i < 400; i++) { now += i % 2 ? 16.7 : 11.2; g.raf(now); }
  assert.equal(g.report().refreshReliable, false);
  assert.equal(g.report().fastTargetFps, 60);
  // 8.3 ms shorts (120 Hz panel): latches, target capped at 90.
  const g2 = R.createGovernor({ mobile: false }, null);
  now = 0;
  for (let i = 0; i < 200; i++) { now += i % 2 ? 16.7 : 8.3; g2.raf(now); }
  assert.equal(g2.report().refreshReliable, true);
  assert.equal(g2.report().fastTargetFps, 90);
  // Frame stats: p95/hitches from the pooled scratch match the ring.
  const g3 = R.createGovernor({ mobile: true, weak: true }, null);
  now = 0; g3.frame(16, now, 'pad'); now += 300; // past the 250ms settle gate
  for (let i = 0; i < 100; i++) { now += 16; g3.frame(i < 6 ? 80 : 16, now, 'pad'); }
  now += 600; g3.frame(16, now, 'pad'); // stats recompute tick
  const rep = g3.report();
  assert.equal(rep.hitches, 6, 'six 80ms frames in ring');
  assert.ok(rep.p95FrameMs >= 16 && rep.p95FrameMs <= 80);
});

test('101 texture queue: held/admit/re-entrant gate decisions unchanged', async () => {
  let allow = false, gateCalls = 0;
  const q = R.createTextureQueue(() => 1, p => { gateCalls++; return allow; });
  const pending = [];
  for (let i = 0; i < 5; i++)
    pending.push(q.request(() => Promise.resolve(i), 10, { key: 'k' + i }));
  q.pump(); q.pump();
  assert.equal(q.report().queued, 5, 'held while gate closed');
  assert.equal(q.report().running, 0);
  allow = true; q.pump();
  assert.deepEqual(await Promise.all(pending), [0, 1, 2, 3, 4], 'FIFO admission order kept');
  assert.equal(q.report().completed, 5);
  // Re-entrant gate: allowed() requests another job mid-pump.
  let q2, reentered = false;
  q2 = R.createTextureQueue(() => 2, () => {
    if (!reentered) { reentered = true; q2.request(() => Promise.resolve('inner'), 1, { key: 'inner' }); }
    return true;
  });
  const outer = q2.request(() => Promise.resolve('outer'), 10, { key: 'outer' });
  assert.equal(await outer, 'outer');
  await new Promise(r => setImmediate(r));
  assert.equal(q2.report().completed, 2, 'inner job admitted on rescan/pumpAgain');
});

test('101 shared registry: adopt capped, long-url key joins acquire/peek', async () => {
  const reg = R.createSharedTextureRegistry();
  let ok = 0;
  for (let i = 0; i < 6000; i++)
    if (reg.adopt({ image: { src: 'assets/x' + i + '.jpg' } }, 'assets/x' + i + '.jpg', 'o')) ok++;
  assert.equal(ok, 4096, 'adopt stops at the acquire cap');
  assert.equal(reg.report().entries, 4096);
  const reg2 = R.createSharedTextureRegistry();
  const longUrl = 'assets/' + 'a'.repeat(600) + '.jpg';
  const tex = { image: { src: longUrl } };
  assert.equal(reg2.adopt(tex, longUrl, 'globe:x'), true);
  assert.equal(reg2.peek(longUrl), tex, 'peek finds the adopted long-url entry');
  let loads = 0;
  const got = await reg2.acquire(longUrl, 'other', () => { loads++; return Promise.resolve({}); });
  assert.equal(got, tex, 'acquire joins adopted entry, no duplicate load');
  assert.equal(loads, 0);
});

test('101 interruption guard: active exact, counts fold past 64 reasons', () => {
  const ig = A.createInterruptionGuard({ record() {} });
  assert.equal(ig.active(), false);
  ig.begin('hidden');
  assert.equal(ig.active(), true);
  ig.end('hidden');
  assert.equal(ig.active(), false);
  for (let i = 0; i < 200; i++) { ig.begin('r' + i); ig.end('r' + i); }
  const counts = ig.report().counts;
  assert.ok(Object.keys(counts).length <= 65, 'counts bounded: ' + Object.keys(counts).length);
  assert.equal(counts.hidden, 1, 'early reasons keep exact tally');
  assert.ok(counts.other > 100, 'overflow folds into other');
  assert.equal(ig.active(), false, 'held set itself stayed exact');
});

test('101 census: parallel-stack counts match brute oracle incl. shared/cycle', () => {
  function node(name, kids = [], extra = {}) {
    return { name, visible: true, matrixAutoUpdate: false, castShadow: false,
      layers: { mask: 1 }, children: kids, ...extra };
  }
  const shared = node('shared', [], { isMesh: true });
  const hidden = node('hidden', [node('under-hidden', [], { isMesh: true })], { visible: false });
  const root = node('root', [
    node('a', [shared, node('lamp', [], { isLight: true, layers: { mask: 2 } })],
      { isMesh: true, matrixAutoUpdate: true, castShadow: true }),
    hidden, shared, null, 42,
  ]);
  root.children.push(root); // cycle back to root
  const c = SP.census(root);
  assert.equal(c.nodes, 5, 'root,a,shared,lamp,hidden (hidden subtree pruned)');
  assert.equal(c.sharedSkipped, 2, 'second shared + cycle root skipped');
  assert.equal(c.invalidSkipped, 2);
  assert.equal(c.visited, 5);
  assert.equal(c.drawables[1], 2, 'a, shared');
  assert.equal(c.visibleDrawables[1], 2);
  assert.equal(c.lights[2], 1);
  assert.equal(c.matrixAuto, 1);
  assert.equal(c.castShadow, 1);
  const capped = SP.census(root, 3);
  assert.equal(capped.nodes, 3);
  assert.ok(capped.truncated > 0);
});

test('101 recorder: Infinity opts bounded, timers finite, frameStats exact', () => {
  const store = new Map();
  const delays = [], intervals = [];
  const rec = createFlightRecorder({
    storage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    maxEvents: Infinity, maxBytes: Infinity, flushMs: Infinity,
    snapshotMs: Infinity, eventRatePerSec: Infinity, criticalFlushMs: -5,
    setTimeout: (fn, ms) => { delays.push(ms); return 1; }, clearTimeout: () => {},
    setInterval: (fn, ms) => { intervals.push(ms); return 2; }, clearInterval: () => {},
  });
  rec.start('simulation', {});
  for (let i = 0; i < 900; i++) rec.event('queue', { i }, true);
  assert.ok(rec.current().events.length <= 500, 'default event cap applies, got ' + rec.current().events.length);
  assert.ok(delays.every(d => Number.isFinite(d) && d >= 0 && d <= 3600000),
    'flush timers finite: ' + delays.slice(0, 5));
  rec.setProvider(() => ({ phase: 'pad' }));
  for (let i = 0; i < 300; i++) rec.frame(i < 150 ? 10 : 20);
  const st = rec.snapshot('manual');
  assert.equal(st.frame.samples, 300);
  assert.equal(st.frame.medianMs, 20);
  assert.equal(st.frame.maxMs, 20);
  assert.ok(intervals.every(d => Number.isFinite(d) && d >= 250), 'snapshot interval bounded');
  // Legit custom values keep their meaning.
  const rec2 = createFlightRecorder({
    storage: { getItem: () => null, setItem: () => {} },
    maxEvents: 50, maxBytes: 20000, eventRatePerSec: 100000,
    setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {},
  });
  rec2.start('simulation', {});
  for (let i = 0; i < 400; i++) rec2.event('snapshot', { i });
  assert.equal(rec2.current().events.length, 50);
});

test('101 pooled paths pinned: scene/scenery/terrain/tiles/regional', () => {
  const scene = read('universe-scene-lod.js');
  assert.match(scene, /_chainPool/, 'refreshWorld pooled chain');
  assert.match(scene, /_keyLunx/, 'scalar classify identity');
  assert.ok(!/var chain = \[\], seen = new Set\(\), p = o;/.test(scene),
    'no per-record chain/Set allocation left');
  const scenery = read('universe-scenery-lod.js');
  assert.equal((scenery.match(/_chainSeen/g) || []).length >= 4, true,
    'both chainVisible controllers pooled');
  assert.ok(!/let p=o;const seen=new Set\(\);/.test(scenery));
  const terrain = read('universe-terrain.js');
  assert.match(terrain, /_frustumPool\.setFromProjectionMatrix/);
  const tiles = read('universe-earth-tiles-flight.js');
  assert.match(tiles, /const requests=new Set\(\)/);
  assert.match(tiles, /c\._reqGround=groundDistance/);
  assert.ok(!/requests\.set\(c,\{ground:/.test(tiles), 'no per-request value object');
  assert.ok(!/camera\.position\.clone\(\)\.sub\(origin\)/.test(tiles),
    'scalar camera basis, no clone/arrays per tick');
  assert.match(tiles, /_frustumPool\.setFromProjectionMatrix/);
  const regional = read('universe-regional-tiles.js');
  assert.match(regional, /_visitSeen/);
  assert.match(regional, /_hideSeen/);
  assert.ok(!/\[box\[0\],box\[1\],box\[2\]\]\.every/.test(regional),
    'scalar box finite check');
  const runtime = read('universe-runtime.js');
  assert.match(runtime, /rafScratch/);
  assert.ok(!/rafWindow\.slice\(0,rafCount\)/.test(runtime), 'no per-rAF spread/filter');
  assert.ok(!/history\.slice\(0,count\)/.test(runtime));
});
