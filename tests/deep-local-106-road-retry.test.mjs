/* deep-local-106 (local only, headless != fixed): bounded road
 * auto-retry. The only caller (universe-site-grade install)
 * calls UniverseRoadMaterials.apply() once, so after
 * deep-local-105 a shed/decode failure cleared the promise for
 * a caller retry that never comes — the plain authored road
 * stayed forever (reproduced: shed, 3.5 s idle, still 1 upload,
 * roadMaterials 0; NaN anisotropy also reached the texture).
 * Now apply() schedules its own retry: at most 3 attempts per
 * chain, 1000 ms then 3000 ms backoff, same three real maps at
 * the same tier (no fake material, no quality cut), then it
 * stops until an explicit apply() starts a fresh chain.
 * Explicit cancel (cancelRoadRetry / upload cancelled by tag)
 * and deterministic faults (missing road, NaN road length,
 * nothing dressable) are never auto-retried. NaN audit of the
 * same file: anisotropy, decoded dimensions, vertex count /
 * world position, dressRoad length, grass sort/LOD/span all
 * fail closed. Fake timers + a controllable upload stub run
 * the real universe-road-materials.js in a vm. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const road = readFileSync(
  new URL('../universe-road-materials.js', import.meta.url), 'utf8');
const flush = () => new Promise((r) => setImmediate(r));

function harness(opts = {}) {
  const warns = [], textures = [], materials = [], uploads = [];
  const timers = new Map();
  let timerSeq = 0;
  const h = { warns, textures, materials, uploads, timers,
    uploadMode: opts.uploadMode || 'ok', // ok | shed | cancel | hold
    anisotropy: opts.anisotropy,
    decode: opts.decode || null, // fn(url, ok, bad, make) override
    vertex: opts.vertex || null, // {x, z} world position per vertex
  };
  const window = {
    UniverseRuntime: {
      constrained: false,
      effects: () => ({ anisotropy: h.anisotropy }),
      BASE_TEX_PRIORITY: { essential: 0 },
      queueTexture: async (run) => run(),
    },
    UniverseQueueTextureUpload(t, onLoad, o) {
      const job = { t, onLoad, opts: o };
      uploads.push(job);
      if (h.uploadMode === 'shed') {
        const e = new Error('Texture upload queue shed (upload-essential-cap)');
        e.code = 'TEXTURE_QUEUE_SHED';
        o.onError(e);
      } else if (h.uploadMode === 'cancel') {
        o.onSettle(false);
      } else if (h.uploadMode === 'ok') {
        onLoad(); o.onSettle(true);
      } // hold: test settles via h.uploads / cancel stub
    },
    UniverseCancelTextureUpload(match) {
      let n = 0;
      for (const job of uploads) {
        if (job.settled) continue;
        if (typeof match === 'function' ? match(job.opts) : job.opts.tag === match) {
          job.settled = true; n++; job.opts.onSettle(false);
        }
      }
      return n;
    },
  };
  const sandbox = {
    console: { warn: (...a) => warns.push(a), log() {} },
    window,
    UniverseRuntime: window.UniverseRuntime,
  };
  if (!opts.noTimers) {
    sandbox.setTimeout = (fn, ms) => {
      const id = ++timerSeq;
      timers.set(id, { fn, ms });
      return { id, unref() {} };
    };
    sandbox.clearTimeout = (handle) => {
      if (handle && typeof handle === 'object') timers.delete(handle.id);
    };
  }
  h.ctx = vm.createContext(sandbox);
  vm.runInContext(road, h.ctx);
  h.api = window.UniverseRoadMaterials;
  h.fireTimers = async () => {
    const pending = [...timers.values()];
    timers.clear();
    for (const t of pending) t.fn();
    await flush(); await flush();
  };
  h.timerDelays = () => [...timers.values()].map((t) => t.ms);

  class TextureLoader {
    load(url, ok, _progress, bad) {
      const make = (image) => {
        const t = { url, image, disposeCount: 0,
          dispose() { this.disposeCount++; } };
        textures.push(t);
        return t;
      };
      if (h.decode) return h.decode(url, ok, bad, make);
      ok(make({ width: 100, height: 100 }));
    }
  }
  class MeshStandardMaterial {
    constructor(o) { Object.assign(this, o); this.disposeCount = 0; materials.push(this); }
    dispose() { this.disposeCount++; }
  }
  class Vector2 { constructor(x, y) { this.x = x; this.y = y; } }
  class Vector3 {
    constructor() { this.x = 0; this.z = 0; }
    fromBufferAttribute() {
      if (h.vertex) { this.x = h.vertex.x; this.z = h.vertex.z; }
      return this;
    }
    applyMatrix4() { return this; }
  }
  class Float32BufferAttribute {
    constructor(a, n) { this.array = a; this.itemSize = n; }
    setXY() {}
  }
  class Mesh {
    constructor(g, m) { this.geometry = g; this.material = m; this.position = { set() {} }; }
  }
  class BoxGeometry {
    constructor(w, hh, d) { this.parameters = { width: w, height: hh, depth: d }; }
  }
  h.T = { TextureLoader, MeshStandardMaterial, Vector2, Vector3,
    Float32BufferAttribute, Mesh, BoxGeometry,
    RepeatWrapping: 'repeat', SRGBColorSpace: 'srgb' };
  h.obj = { children: [] };
  h.site = (depth = 20) => ({
    road: {
      isMesh: true, name: 'service road',
      material: { name: '', transparent: false },
      geometry: { parameters: { depth },
        attributes: { position: { count: 2 } },
        clone() { return { parameters: { depth },
          attributes: { position: { count: 2 } }, setAttribute() {},
          disposeCount: 0, dispose() { this.disposeCount++; } }; } },
      userData: { dressed: true },
      children: [], add(m) { this.children.push(m); },
    },
  });
  h.apply = (s) => h.api.apply(h.T, null, null, h.obj, s);
  return h;
}

test('road retry: shed auto-retries after 1000 ms, no caller re-call, same maps', async () => {
  const h = harness({ uploadMode: 'shed' });
  const s = h.site();
  await h.apply(s);
  assert.equal(s.roadMaterials, 0);
  assert.equal(s.roadMaterialPromise, null, 'failed promise cleared as in 105');
  assert.equal(h.textures.length, 1);
  assert.equal(h.textures[0].disposeCount, 1, 'shed map disposed once');
  assert.deepEqual(h.timerDelays(), [1000], 'one bounded backoff timer');
  assert.deepEqual({ ...h.api.roadRetryReport(s) },
    { attempts: 1, maxAttempts: 3, pending: true, delayMs: 1000,
      cancelled: false, exhausted: false });
  assert.equal(s.road.children.length, 0, 'no fake material/markings while waiting');
  h.uploadMode = 'ok';
  await h.fireTimers();
  assert.equal(s.roadMaterials, 1, 'retry dressed the road without a caller call');
  assert.deepEqual(h.textures.slice(1).map((t) => t.url),
    ['assets/terrain/road-albedo.jpg', 'assets/terrain/road-normal.jpg',
     'assets/terrain/road-roughness.jpg'], 'same three real maps, same order');
  assert.ok(h.textures.slice(1).every((t) => t.disposeCount === 0));
  assert.equal(s.road.children.length, 4, 'markings added once, on success');
  assert.equal(h.timers.size, 0);
  assert.equal(h.api.roadRetryReport(s).attempts, 0, 'budget reset on success');
  assert.ok(s.roadMaterialPromise, 'success cached as before');
});

test('road retry: bounded — 3 attempts, 1000/3000 ms backoff, then stops', async () => {
  const h = harness({ uploadMode: 'shed' });
  const s = h.site();
  await h.apply(s);
  assert.deepEqual(h.timerDelays(), [1000]);
  await h.fireTimers();
  assert.deepEqual(h.timerDelays(), [3000], 'backoff grows');
  await h.fireTimers();
  assert.equal(h.textures.length, 3, 'exactly 3 attempts, one map each');
  assert.ok(h.textures.every((t) => t.disposeCount === 1));
  assert.equal(h.timers.size, 0, 'no fourth attempt scheduled');
  const report = h.api.roadRetryReport(s);
  assert.equal(report.attempts, 3);
  assert.equal(report.exhausted, true);
  assert.equal(s.roadMaterials, 0);
  assert.equal(h.warns.length, 3, 'each failure warned, none swallowed as success');
  /* An explicit apply() after exhaustion starts a fresh chain. */
  h.uploadMode = 'ok';
  await h.apply(s);
  assert.equal(s.roadMaterials, 1);
  assert.equal(h.api.roadRetryReport(s).exhausted, false);
});

test('road retry: decode failure is retryable within the same bound', async () => {
  let calls = 0;
  const h = harness({ decode(url, ok, bad, make) {
    calls++;
    if (calls === 1) return bad(new Error('network'));
    ok(make({ width: 100, height: 100 }));
  } });
  const s = h.site();
  await h.apply(s);
  assert.deepEqual(h.timerDelays(), [1000]);
  await h.fireTimers();
  assert.equal(s.roadMaterials, 1);
});

test('road retry: cancelRoadRetry clears pending retry; stale timer no-ops', async () => {
  const h = harness({ uploadMode: 'shed' });
  const s = h.site();
  await h.apply(s);
  const [stale] = [...h.timers.values()];
  assert.equal(h.api.cancelRoadRetry(s), true);
  assert.equal(h.timers.size, 0, 'timer cleared');
  assert.equal(h.api.roadRetryReport(s).cancelled, true);
  h.uploadMode = 'ok';
  stale.fn(); await flush();
  assert.equal(h.textures.length, 1, 'stale timer fire loads nothing');
  assert.equal(s.roadMaterials, 0);
  /* Explicit apply overrides the cancel with a fresh chain. */
  await h.apply(s);
  assert.equal(s.roadMaterials, 1);
});

test('road retry: upload cancelled by tag is never resurrected', async () => {
  const h = harness({ uploadMode: 'cancel' });
  const s = h.site();
  await h.apply(s);
  assert.equal(h.timers.size, 0, 'explicit cancel schedules no retry');
  assert.equal(h.textures[0].disposeCount, 1);
  assert.match(String(h.warns[0][1]), /Road texture upload cancelled: road:albedo/);
  h.uploadMode = 'ok';
  await h.apply(s);
  assert.equal(s.roadMaterials, 1, 'manual retry after cancel still works');
});

test('road retry: cancelRoadRetry settles a queued upload as cancelled', async () => {
  const h = harness({ uploadMode: 'hold' });
  const s = h.site();
  const p = h.apply(s);
  await flush(); await flush();
  assert.equal(h.uploads.length, 1, 'albedo upload queued');
  h.api.cancelRoadRetry(s);
  await p;
  assert.equal(h.textures[0].disposeCount, 1, 'cancelled map disposed once');
  assert.equal(h.timers.size, 0, 'no retry after cancel');
  assert.equal(s.roadMaterials, 0);
});

test('road retry: cancel during decode disposes and never enqueues upload', async () => {
  let release;
  const h = harness({ decode(url, ok, bad, make) {
    release = () => ok(make({ width: 100, height: 100 }));
  } });
  const s = h.site();
  const p = h.apply(s);
  await flush();
  h.api.cancelRoadRetry(s);
  release();
  await p;
  assert.equal(h.uploads.length, 0, 'cancelled decode never reaches upload queue');
  assert.equal(h.textures[0].disposeCount, 1);
  assert.equal(h.timers.size, 0);
});

test('road retry: manual apply during backoff runs now, timer cannot duplicate', async () => {
  const h = harness({ uploadMode: 'shed' });
  const s = h.site();
  await h.apply(s);
  const [stale] = [...h.timers.values()];
  h.uploadMode = 'ok';
  await h.apply(s);
  assert.equal(s.roadMaterials, 1, 'manual call did not wait out the backoff');
  assert.equal(h.timers.size, 0, 'pending timer cleared by manual call');
  const loaded = h.textures.length;
  stale.fn(); await flush();
  assert.equal(h.textures.length, loaded, 'stale timer adds no duplicate attempt');
  assert.equal(s.road.children.length, 4, 'markings still added exactly once');
});

test('road retry: replaced promise / replaced road — timer no-ops', async () => {
  const h = harness({ uploadMode: 'shed' });
  const s = h.site();
  const p = h.apply(s);
  s.roadMaterialPromise = Promise.resolve('replacement');
  await p;
  assert.equal(h.timers.size, 0, 'replacement promise: nothing scheduled');
  assert.equal(await s.roadMaterialPromise, 'replacement');

  const h2 = harness({ uploadMode: 'shed' });
  const s2 = h2.site();
  await h2.apply(s2);
  assert.equal(h2.timers.size, 1);
  s2.road = h2.site().road; // site rebuilt during backoff
  h2.uploadMode = 'ok';
  await h2.fireTimers();
  assert.equal(h2.textures.length, 1, 'stale retry does not dress the new road');
  assert.equal(s2.roadMaterials, 0);
});

test('road retry: no timers available fails closed, never throws', async () => {
  const h = harness({ uploadMode: 'shed', noTimers: true });
  const s = h.site();
  await h.apply(s);
  assert.equal(s.roadMaterials, 0);
  assert.equal(h.api.roadRetryReport(s).exhausted, true);
  h.uploadMode = 'ok';
  await h.apply(s);
  assert.equal(s.roadMaterials, 1, 'explicit retry still available');
});

test('road NaN: anisotropy sanitised, sane values unchanged', async () => {
  for (const [given, want] of [[NaN, 16], [Infinity, 16], [-2, 16],
                               [undefined, 16], [4, 4], [64, 16]]) {
    const h = harness({ anisotropy: given });
    const s = h.site();
    await h.apply(s);
    assert.equal(s.roadMaterials, 1);
    assert.ok(h.textures.every((t) => t.anisotropy === want),
      `anisotropy ${given} -> ${want}`);
  }
});

test('road NaN: corrupt decoded dimensions fail closed, dispose, bounded retry', async () => {
  let calls = 0;
  const h = harness({ decode(url, ok, bad, make) {
    calls++;
    ok(make(calls === 1 ? { width: NaN, height: 100 }
                        : { width: 100, height: 100 }));
  } });
  const s = h.site();
  await h.apply(s);
  assert.equal(s.roadMaterials, 0, 'NaN-dimension map not uploaded/dressed');
  assert.equal(h.uploads.length, 0, 'corrupt map never enqueued');
  assert.equal(h.textures[0].disposeCount, 1);
  assert.match(String(h.warns[0][1]), /decode invalid/);
  assert.deepEqual(h.timerDelays(), [1000], 'bounded retry scheduled');
  await h.fireTimers();
  assert.equal(s.roadMaterials, 1, 'retry with a valid decode succeeds');
});

test('road NaN: non-finite road length is deterministic — no load, no mutation, no retry', async () => {
  for (const depth of [NaN, Infinity, 0, -5, undefined]) {
    const h = harness();
    const s = h.site(depth);
    if (depth === undefined) s.road.geometry.parameters.depth = undefined;
    const before = s.road.material;
    await h.apply(s);
    assert.equal(h.textures.length, 0, `depth ${depth}: nothing loaded`);
    assert.equal(h.timers.size, 0, `depth ${depth}: no retry burned`);
    assert.equal(s.road.material, before, 'road material untouched');
    assert.equal(s.road.children.length, 0, 'no markings on a NaN-length road');
    assert.equal(s.roadMaterials, 0);
  }
});

test('road NaN: NaN vertices skip the mesh; hollow success is not cached', async () => {
  const h = harness({ vertex: { x: NaN, z: 0 } });
  const s = h.site();
  const before = s.road.material;
  await h.apply(s);
  assert.equal(s.road.material, before, 'NaN-UV material never assigned');
  assert.equal(s.road.children.length, 0, 'no markings without a dressed surface');
  assert.equal(s.roadMaterials, 0);
  assert.equal(s.roadMaterialPromise, null, 'hollow success not cached');
  assert.equal(h.timers.size, 0, 'deterministic fault: no auto-retry');
  assert.ok(h.textures.every((t) => t.disposeCount === 1),
    'loaded maps disposed exactly once');
  h.vertex = null;
  await h.apply(s);
  assert.equal(s.roadMaterials, 1, 'explicit retry after the fault clears succeeds');
});

test('road NaN: grass sort/LOD fail closed, sane behaviour unchanged', () => {
  const h = harness();
  const { sortGrassNearFar, updateGrassLOD } = h.api;
  const items = [{ p: { x: 30, z: 0 } }, { p: { x: NaN, z: 0 } },
                 { p: { x: 10, z: 0 } }];
  const sorted = sortGrassNearFar([...items], { x: NaN, z: Infinity });
  assert.deepEqual(sorted.map((v) => v.p.x), [10, 30, NaN],
    'NaN ref treated as origin, NaN item retained last');
  const tile = { bounds: { minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 },
    maxSize: 1, count: 100, mesh: { count: 100 } };
  const badTile = { ...tile, count: NaN, mesh: { count: 7 } };
  const L = { siteGrade: { realism: { grassTiles: [tile, badTile], report: {} } } };
  const camera = { position: { x: 0, y: 0, z: 0 }, fov: NaN };
  assert.equal(updateGrassLOD(L, camera, NaN, 'low'), null,
    'NaN viewport leaves counts untouched');
  assert.equal(tile.mesh.count, 100);
  const report = updateGrassLOD(L, camera, 800, 'low');
  assert.ok(report, 'NaN fov falls back to 60, LOD still runs');
  assert.equal(badTile.mesh.count, 7, 'NaN-count tile skipped, count not poisoned');
  assert.ok(Number.isFinite(tile.mesh.count));
});

test('road retry: first-try success unchanged — no timer, cached, no dispose', async () => {
  const h = harness();
  const s = h.site();
  await h.apply(s);
  assert.equal(s.roadMaterials, 1);
  assert.equal(h.timers.size, 0);
  assert.ok(h.textures.every((t) => t.disposeCount === 0));
  assert.equal(s.road.children.length, 4);
  const cached = s.roadMaterialPromise;
  await h.apply(s);
  assert.equal(s.roadMaterialPromise, cached, 'success stays cached');
  assert.equal(h.textures.length, 3, 'no reload');
  assert.equal(h.warns.length, 0);
});
