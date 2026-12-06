import test from 'node:test';
import assert from 'node:assert/strict';
import Stream from '../universe-stream.js';

const tile = (level, x, y, extra) => ({ face: 0, level, x, y, ...(extra || {}) });
const flush = () => new Promise((resolve) => setImmediate(resolve));

// Loader whose completions the test controls one by one.
function deferredLoader() {
  const calls = [];
  const pending = new Map();
  const load = (t, ctx) => {
    const key = Stream.tileKey(t);
    calls.push(key);
    return new Promise((resolve, reject) => {
      pending.set(key, { resolve, reject, signal: ctx && ctx.signal, tile: t });
    });
  };
  return {
    load,
    calls,
    pending,
    complete(key, bytes = 100) {
      const entry = pending.get(key);
      assert.ok(entry, `no pending load for ${key}`);
      pending.delete(key);
      entry.resolve({ data: new Uint8Array(bytes), bytes });
    },
    fail(key, err) {
      const entry = pending.get(key);
      assert.ok(entry, `no pending load for ${key}`);
      pending.delete(key);
      entry.reject(err || new Error('load failed'));
    }
  };
}

test('tile addressing: key roundtrip, parent, children, ancestors', () => {
  const t = { body: 'moon', layer: 'albedo', face: 3, level: 2, x: 3, y: 1 };
  assert.equal(Stream.tileKey(t), 'moon/albedo/3/2/3/1');
  assert.deepEqual(Stream.parseTileKey('moon/albedo/3/2/3/1'), t);
  assert.deepEqual(Stream.parentTile(t),
    { body: 'moon', layer: 'albedo', face: 3, level: 1, x: 1, y: 0 });
  assert.equal(Stream.parentTile(tile(0, 0, 0)), null);
  const children = Stream.childrenTiles(tile(1, 1, 0));
  assert.equal(children.length, 4);
  for (const child of children) {
    assert.deepEqual(Stream.parentTile(child), Stream.normalizeTile(tile(1, 1, 0)));
  }
  assert.deepEqual(Stream.ancestorTiles(tile(3, 5, 2)).map((a) => a.level), [2, 1, 0]);
  assert.equal(Stream.isAncestorTile(tile(1, 1, 0), tile(3, 5, 2)), true);
  assert.equal(Stream.isAncestorTile(tile(1, 0, 0), tile(3, 5, 2)), false);
  assert.equal(Stream.isAncestorTile(tile(3, 5, 2), tile(3, 5, 2)), false);
  assert.equal(
    Stream.bundledTileUrl(t),
    'assets/terrain-tiles/moon/albedo/3/2/3/1.bin');
  assert.throws(() => Stream.normalizeTile({ face: 6, level: 0, x: 0, y: 0 }), /face/);
  assert.throws(() => Stream.normalizeTile(tile(2, 4, 0)), /tile\.x/);
  assert.throws(() => Stream.parseTileKey('bogus'), /malformed/);
});

test('priority: nearer and coarser first; projectedError and explicit win', () => {
  const nearCoarse = Stream.computePriority(tile(0, 0, 0), { distanceM: 100 });
  const nearFine = Stream.computePriority(tile(2, 0, 0), { distanceM: 100 });
  const farCoarse = Stream.computePriority(tile(0, 0, 0), { distanceM: 10000 });
  assert.ok(nearCoarse < nearFine && nearFine < farCoarse);
  assert.equal(Stream.computePriority(tile(0, 0, 0), { priority: 7 }), 7);
  // Larger projected error loads sooner.
  assert.ok(
    Stream.computePriority(tile(5, 0, 0), { projectedError: 0.1 }) <
    Stream.computePriority(tile(5, 0, 0), { projectedError: 0.001 }));
  // selectTerrainTiles tiles carry .distance; it is picked up.
  assert.equal(
    Stream.computePriority({ ...tile(1, 0, 0), distance: 50 }, {}), 100);
});

test('dedup and cache hit: one load serves repeat requests', async () => {
  let loads = 0;
  const streamer = Stream.createTileStreamer({
    load: async () => { loads += 1; return { data: new Uint8Array(10), bytes: 10 }; }
  });
  const [a, b] = await Promise.all([
    streamer.request(tile(1, 0, 0)),
    streamer.request(tile(1, 0, 0))
  ]);
  assert.equal(loads, 1);
  assert.equal(a.fromCache, false);
  assert.equal(b.key, a.key);
  const c = await streamer.request(tile(1, 0, 0));
  assert.equal(loads, 1);
  assert.equal(c.fromCache, true);
  const stats = streamer.stats();
  assert.equal(stats.hits, 1);
  assert.equal(stats.misses, 1);
  assert.equal(stats.bytesUsed, 10);
  assert.equal(stats.cacheEntries, 1);
});

test('LRU eviction respects the byte budget and recency', async () => {
  const streamer = Stream.createTileStreamer({
    budgetBytes: 300,
    load: async () => ({ data: new Uint8Array(100), bytes: 100 })
  });
  await streamer.request(tile(2, 0, 0)); // A
  await streamer.request(tile(2, 1, 0)); // B
  await streamer.request(tile(2, 2, 0)); // C — cache full
  await streamer.request(tile(2, 0, 0)); // touch A; B is now LRU
  await streamer.request(tile(2, 3, 0)); // D evicts B
  assert.equal(streamer.has(tile(2, 0, 0)), true);
  assert.equal(streamer.has(tile(2, 1, 0)), false);
  assert.equal(streamer.has(tile(2, 2, 0)), true);
  assert.equal(streamer.has(tile(2, 3, 0)), true);
  const stats = streamer.stats();
  assert.equal(stats.bytesUsed, 300);
  assert.ok(stats.bytesUsed <= stats.budgetBytes);
  assert.equal(stats.evictions, 1);
});

test('pinned tiles are never evicted; uncacheable tiles still delivered', async () => {
  const streamer = Stream.createTileStreamer({
    budgetBytes: 200,
    load: async () => ({ data: new Uint8Array(100), bytes: 100 })
  });
  await streamer.request(tile(2, 0, 0)); // A
  streamer.pin(tile(2, 0, 0));
  await streamer.request(tile(2, 1, 0)); // B — full
  await streamer.request(tile(2, 2, 0)); // C evicts B, not pinned A
  assert.equal(streamer.has(tile(2, 0, 0)), true);
  assert.equal(streamer.has(tile(2, 1, 0)), false);
  assert.equal(streamer.has(tile(2, 2, 0)), true);
  // Pin everything cached: next tile is delivered but not retained.
  streamer.pin(tile(2, 2, 0));
  const d = await streamer.request(tile(2, 3, 0));
  assert.equal(d.cached, false);
  assert.equal(d.data.byteLength, 100);
  assert.equal(streamer.has(tile(2, 3, 0)), false);
  assert.ok(streamer.stats().bytesUsed <= 200);
  assert.equal(streamer.stats().notCached, 1);
});

test('tile larger than the whole budget is delivered, not retained', async () => {
  const streamer = Stream.createTileStreamer({
    budgetBytes: 50,
    load: async () => ({ data: new Uint8Array(100), bytes: 100 })
  });
  const result = await streamer.request(tile(0, 0, 0));
  assert.equal(result.cached, false);
  assert.equal(streamer.stats().bytesUsed, 0);
  assert.equal(streamer.has(tile(0, 0, 0)), false);
});

test('priority queue order under a single concurrency slot', async () => {
  const fake = deferredLoader();
  const streamer = Stream.createTileStreamer({ load: fake.load, maxConcurrent: 1 });
  const blocker = streamer.request(tile(0, 0, 0), { distanceM: 0 });
  const farCoarse = streamer.request(tile(0, 0, 0, { face: 1 }), { distanceM: 10000 });
  const nearFine = streamer.request(tile(2, 0, 0), { distanceM: 100 });
  const nearCoarse = streamer.request(tile(0, 0, 0, { face: 2 }), { distanceM: 100 });
  assert.deepEqual(fake.calls, ['earth/dem/0/0/0/0']);
  fake.complete('earth/dem/0/0/0/0');
  await blocker; await flush();
  // Near-coarse (100) before near-fine (400) before far-coarse (10000).
  assert.equal(fake.calls[1], 'earth/dem/2/0/0/0');
  fake.complete('earth/dem/2/0/0/0');
  await nearCoarse; await flush();
  assert.equal(fake.calls[2], 'earth/dem/0/2/0/0');
  fake.complete('earth/dem/0/2/0/0');
  await nearFine; await flush();
  assert.equal(fake.calls[3], 'earth/dem/1/0/0/0');
  fake.complete('earth/dem/1/0/0/0');
  await farCoarse;
  await streamer.whenIdle();
});

test('re-requesting a queued tile reprioritizes it', async () => {
  const fake = deferredLoader();
  const streamer = Stream.createTileStreamer({ load: fake.load, maxConcurrent: 1 });
  const blocker = streamer.request(tile(0, 0, 0), { priority: 0 });
  const a = streamer.request(tile(1, 0, 0), { priority: 10 });
  const b = streamer.request(tile(1, 1, 0), { priority: 20 });
  streamer.request(tile(1, 1, 0), { priority: 5 }); // promote B ahead of A
  fake.complete('earth/dem/0/0/0/0');
  await blocker; await flush();
  assert.equal(fake.calls[1], 'earth/dem/0/1/1/0');
  fake.complete('earth/dem/0/1/1/0');
  await b; await flush();
  assert.equal(fake.calls[2], 'earth/dem/0/1/0/0');
  fake.complete('earth/dem/0/1/0/0');
  await a;
});

test('concurrency cap is honoured', async () => {
  const fake = deferredLoader();
  const streamer = Stream.createTileStreamer({ load: fake.load, maxConcurrent: 2 });
  const requests = [0, 1, 2, 3, 4].map((x) =>
    streamer.request(tile(3, x, 0), { priority: x }));
  assert.equal(fake.calls.length, 2);
  assert.equal(streamer.stats().loading, 2);
  assert.equal(streamer.stats().queued, 3);
  for (let i = 0; i < 5; i += 1) {
    fake.complete(Stream.tileKey(tile(3, i, 0)));
    await flush();
    assert.ok(fake.calls.length <= i + 3);
  }
  await Promise.all(requests);
  assert.equal(fake.calls.length, 5);
  await streamer.whenIdle();
});

test('cancel queued: rejects, loader never runs; cancel cached is a no-op', async () => {
  const fake = deferredLoader();
  const streamer = Stream.createTileStreamer({ load: fake.load, maxConcurrent: 1 });
  const blocker = streamer.request(tile(0, 0, 0));
  const queued = streamer.request(tile(1, 0, 0));
  assert.equal(streamer.cancel(tile(1, 0, 0)), true);
  await assert.rejects(queued, (err) => err.code === 'ERR_TILE_CANCELLED');
  fake.complete('earth/dem/0/0/0/0');
  await blocker; await flush();
  assert.deepEqual(fake.calls, ['earth/dem/0/0/0/0']);
  assert.equal(streamer.cancel(tile(0, 0, 0)), false); // cached, not pending
  assert.equal(streamer.has(tile(0, 0, 0)), true);
  assert.equal(streamer.stats().cancelled, 1);
});

test('cancel in-flight: abort fires, late result is discarded', async () => {
  const fake = deferredLoader();
  const streamer = Stream.createTileStreamer({ load: fake.load });
  const request = streamer.request(tile(2, 1, 1));
  const entry = fake.pending.get('earth/dem/0/2/1/1');
  assert.ok(entry.signal, 'loader received an AbortSignal');
  assert.equal(entry.signal.aborted, false);
  assert.equal(streamer.cancel(tile(2, 1, 1)), true);
  assert.equal(entry.signal.aborted, true);
  await assert.rejects(request, (err) => err.name === 'TileCancelledError');
  // Loader ignores the abort and resolves anyway: result discarded.
  fake.complete('earth/dem/0/2/1/1');
  await flush();
  assert.equal(streamer.has(tile(2, 1, 1)), false);
  assert.equal(streamer.stats().bytesUsed, 0);
  await streamer.whenIdle();
  // And the tile can be requested afresh.
  const retry = streamer.request(tile(2, 1, 1));
  fake.complete('earth/dem/0/2/1/1');
  const result = await retry;
  assert.equal(result.cached, true);
});

test('setDesired cancels stale work and pins ancestors until children ready', async () => {
  const fake = deferredLoader();
  let now = 1000;
  const streamer = Stream.createTileStreamer({
    load: fake.load, budgetBytes: 300, crossfadeMs: 200, now: () => now
  });
  // Parent tile loads first (coarse coverage).
  const parent = tile(1, 0, 0);
  const parentRequest = streamer.request(parent);
  fake.complete(Stream.tileKey(parent));
  await parentRequest;

  // Camera moves: children desired, an unrelated stale tile pending.
  const stale = streamer.request(tile(4, 9, 9));
  const children = Stream.childrenTiles(parent);
  const summary = streamer.setDesired(children.map((t) => ({ tile: t, distanceM: 500 })));
  assert.equal(summary.desired, 4);
  assert.equal(summary.ready, 0);
  assert.equal(summary.cancelled, 1);
  await assert.rejects(stale, (err) => err.code === 'ERR_TILE_CANCELLED');
  // The cancelled load's slot is held until the loader settles; its
  // late result must be discarded, not cached.
  fake.complete(Stream.tileKey(tile(4, 9, 9)));
  await flush();
  assert.equal(streamer.has(tile(4, 9, 9)), false);

  // While children load, the parent is the render fallback, once.
  let render = streamer.renderSet();
  assert.equal(render.length, 1);
  assert.equal(render[0].state, 'parent-fallback');
  assert.equal(render[0].key, Stream.tileKey(parent));
  assert.equal(render[0].crossfade, 1);

  // Cache pressure cannot evict the pinned parent.
  for (const x of [4, 5, 6]) {
    const filler = streamer.request(tile(3, x, 0));
    fake.complete(Stream.tileKey(tile(3, x, 0)));
    await filler;
  }
  assert.equal(streamer.has(parent), true);
  assert.ok(streamer.stats().bytesUsed <= 300);

  // Children arrive: crossfade from parent over crossfadeMs.
  now = 2000;
  for (const child of children) fake.complete(Stream.tileKey(child), 10);
  await streamer.whenIdle();
  render = streamer.renderSet(undefined, 2000);
  const fadingIn = render.filter((e) => e.state === 'fading-in');
  const fadingOut = render.filter((e) => e.state === 'fading-out');
  assert.equal(fadingIn.length, 4);
  assert.ok(fadingIn.every((e) => e.crossfade === 0));
  assert.equal(fadingOut.length, 1);
  assert.equal(fadingOut[0].key, Stream.tileKey(parent));
  assert.equal(fadingOut[0].crossfade, 1);
  // Halfway through the fade, smoothstep(0.5) = 0.5 both ways.
  near(streamer.crossfadeFactor(children[0], 2100), 0.5, 1e-12);
  render = streamer.renderSet(undefined, 2100);
  near(render.find((e) => e.state === 'fading-out').crossfade, 0.5, 1e-12);
  // Settled: children ready, parent no longer in the render set.
  render = streamer.renderSet(undefined, 2200);
  assert.equal(render.length, 4);
  assert.ok(render.every((e) => e.state === 'ready' && e.crossfade === 1));
});

function near(actual, expected, tol) {
  assert.ok(Math.abs(actual - expected) <= tol, `${actual} !~= ${expected}`);
}

test('renderSet reports missing when no ancestor is cached', () => {
  const streamer = Stream.createTileStreamer({ load: async () => ({ data: null, bytes: 1 }) });
  const render = streamer.renderSet([tile(3, 2, 2)]);
  assert.equal(render.length, 1);
  assert.equal(render[0].state, 'missing');
  assert.equal(render[0].crossfade, 0);
  assert.equal(streamer.crossfadeFactor(tile(3, 2, 2)), 0);
});

test('failed load rejects, is counted, and can be re-requested', async () => {
  let attempts = 0;
  const streamer = Stream.createTileStreamer({
    load: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('boom');
      return { data: new Uint8Array(4), bytes: 4 };
    }
  });
  await assert.rejects(streamer.request(tile(1, 1, 1)), /boom/);
  assert.equal(streamer.stats().failures, 1);
  assert.equal(streamer.isPending(tile(1, 1, 1)), false);
  const result = await streamer.request(tile(1, 1, 1));
  assert.equal(result.cached, true);
  assert.equal(attempts, 2);
});

test('byte accounting from data when loader omits bytes', async () => {
  const streamer = Stream.createTileStreamer({
    load: async (t) => {
      if (t.level === 0) return { data: new Uint8Array(50) };
      if (t.level === 1) return 'x'.repeat(30); // raw payload
      return { data: { opaque: true } }; // unknown size -> estimate
    }
  });
  assert.equal((await streamer.request(tile(0, 0, 0))).bytes, 50);
  assert.equal((await streamer.request(tile(1, 0, 0))).bytes, 30);
  assert.equal((await streamer.request(tile(2, 0, 0))).bytes, Stream.DEFAULT_TILE_BYTES);
});

test('fetch loader builds bundled URLs and surfaces HTTP failures', async () => {
  const seen = [];
  const okLoader = Stream.createFetchLoader({
    baseUrl: 'assets/terrain-tiles/',
    fetchFn: async (url) => {
      seen.push(url);
      return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) };
    }
  });
  const streamer = Stream.createTileStreamer({ load: okLoader });
  const result = await streamer.request({ body: 'mars', layer: 'dem', face: 1, level: 2, x: 3, y: 0 });
  assert.equal(result.bytes, 8);
  assert.deepEqual(seen, ['assets/terrain-tiles/mars/dem/1/2/3/0.bin']);

  const failLoader = Stream.createFetchLoader({
    fetchFn: async () => ({ ok: false, status: 404 })
  });
  const failing = Stream.createTileStreamer({ load: failLoader });
  await assert.rejects(failing.request(tile(0, 0, 0)), /404/);
});

test('clear cancels pending, empties cache; stats shape is stable', async () => {
  const fake = deferredLoader();
  const streamer = Stream.createTileStreamer({ load: fake.load, maxConcurrent: 1 });
  const done = streamer.request(tile(0, 0, 0));
  fake.complete('earth/dem/0/0/0/0');
  await done;
  const pending = streamer.request(tile(1, 0, 0));
  const summary = streamer.clear();
  assert.equal(summary.evicted, 1);
  assert.equal(summary.cancelled, 1);
  await assert.rejects(pending, (err) => err.code === 'ERR_TILE_CANCELLED');
  fake.complete('earth/dem/0/1/0/0'); // late settle after clear: discarded
  await flush();
  const stats = streamer.stats();
  assert.equal(stats.bytesUsed, 0);
  assert.equal(stats.cacheEntries, 0);
  assert.equal(stats.queued, 0);
  assert.equal(stats.loading, 0);
  await streamer.whenIdle();
  assert.throws(() => Stream.createTileStreamer({}), /loader/);
});
