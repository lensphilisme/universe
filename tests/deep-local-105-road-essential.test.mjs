/* deep-local-105 (local only, headless != fixed): road maps are
 * essential texture uploads with a settle path. Before this,
 * universe-road-materials.js load() awaited
 * `new Promise(done=>window.UniverseQueueTextureUpload(t,done))`
 * with no opts: a handler-less job. At the upload queue's hard
 * ceiling (deep-local-104, 256) such a job sheds with no handler
 * the queue can settle, so the await hung forever,
 * s.roadMaterialPromise never settled (and stayed cached), and
 * the decoded map leaked. Now each road map enqueues
 * essential:true, tag road:<k>, with onError/onSettle that reject
 * the await and dispose the decoded texture exactly once;
 * already-uploaded earlier maps are disposed if a later map
 * fails; the failed promise is cleared (identity-checked) so a
 * later apply() can retry, while success stays cached. These
 * tests run the real app.js queue segment and the real
 * universe-road-materials.js apply() in one vm against a fake
 * THREE surface — no simulated queue logic. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const road = read('universe-road-materials.js');

function harness() {
  const start = app.indexOf('var pendingTextureUploads=[];');
  const end = app.indexOf('function queuePlanetTexture');
  assert.ok(start > 0 && end > start, 'texture-upload segment found');
  const warns = [], textures = [], materials = [], uploadCalls = [];
  const window = { UniverseRuntime: null,
    UniverseFlightRecorder: { event() {} } };
  const ctx = vm.createContext({
    console: { warn: (...a) => warns.push(a), log() {} },
    window, performance: { now: () => 0 },
  });
  vm.runInContext(app.slice(start, end), ctx);
  vm.runInContext(road, ctx);
  /* Record every road enqueue (opts shape) while delegating to the
   * real queue; tests may install onUpload to act mid-sequence. */
  const realQueue = window.UniverseQueueTextureUpload;
  const h = { ctx, window, warns, textures, materials, uploadCalls,
    onUpload: null,
    status: () => window.__textureUploadQueue(),
    apply: (s) => window.UniverseRoadMaterials.apply(h.T, null, null, h.obj, s),
    fillEssential(n) {
      for (let i = 0; i < n; i++)
        ctx.queueTextureUpload(
          { image: { width: 10, height: 10 }, generateMipmaps: false },
          () => {}, { essential: true, tag: 'filler:' + i, onError() {} });
    },
  };
  window.UniverseQueueTextureUpload = (t, onLoad, opts) => {
    uploadCalls.push({ t, opts });
    if (h.onUpload) h.onUpload(t, opts);
    return realQueue(t, onLoad, opts);
  };
  class TextureLoader {
    load(url, ok) {
      const t = { url, image: { width: 100, height: 100 },
        generateMipmaps: false, disposeCount: 0,
        dispose() { this.disposeCount++; } };
      textures.push(t);
      ok(t);
    }
  }
  class MeshStandardMaterial {
    constructor(o) { Object.assign(this, o); materials.push(this); }
  }
  class Vector2 { constructor(x, y) { this.x = x; this.y = y; } }
  class Vector3 {
    constructor() { this.x = 0; this.z = 0; }
    fromBufferAttribute() { return this; }
    applyMatrix4() { return this; }
  }
  class Float32BufferAttribute {
    constructor(a, n) { this.array = a; this.itemSize = n; }
    setXY() {}
  }
  class Mesh {
    constructor(g, m) {
      this.geometry = g; this.material = m;
      this.position = { set() {} };
    }
  }
  class BoxGeometry {
    constructor(w, hh, d) { this.parameters = { width: w, height: hh, depth: d }; }
  }
  h.T = { TextureLoader, MeshStandardMaterial, Vector2, Vector3,
    Float32BufferAttribute, Mesh, BoxGeometry,
    RepeatWrapping: 'repeat', SRGBColorSpace: 'srgb' };
  h.obj = { children: [] };
  h.site = () => ({
    road: {
      isMesh: true, name: 'service road',
      material: { name: '', transparent: false },
      geometry: { parameters: { depth: 20 },
        attributes: { position: { count: 2 } },
        clone() { return { parameters: { depth: 20 },
          attributes: { position: { count: 2 } }, setAttribute() {} }; } },
      /* Already dressed: dressRoad canvas work is out of scope here. */
      userData: { dressed: true },
      children: [], add(m) { this.children.push(m); },
    },
  });
  return h;
}

const flush = () => new Promise((r) => setImmediate(r));
/* Pump the real queue until apply() settles; fail (not hang the
 * suite) if it never does — that is the bug under test. */
async function drive(h, p) {
  let settled = false, error = null;
  p.then(() => { settled = true; }, (e) => { settled = true; error = e; });
  for (let i = 0; i < 50 && !settled; i++) {
    await flush();
    h.ctx.pumpTextureUploads();
  }
  assert.ok(settled, 'apply() settled instead of hanging');
  if (error) throw error;
}
async function settlesWithin(p, ms = 1000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('did not settle (hang)')), ms);
  });
  try { return await Promise.race([p, timeout]); }
  finally { clearTimeout(timer); }
}

test('road essential: source annotation, old handler-less await gone, app tiers updated', () => {
  assert.match(road,
    /window\.UniverseQueueTextureUpload\(t,ok,\{essential:true,tag:'road:'\+k,onError:bad,onSettle:/,
    'essential + road:<k> tag + onError/onSettle settle handlers');
  assert.doesNotMatch(road, /UniverseQueueTextureUpload\(t,done\)/,
    'handler-less await removed');
  assert.match(road, /if\(s\.roadMaterialPromise===roadP\)s\.roadMaterialPromise=null;/,
    'failed promise cleared identity-checked for retry');
  assert.match(app, /deep-local-105 — road maps, now\s*\n \* essential:true tag road:<k> with onError\/onSettle/,
    'app.js queue comment: road is essential with settle');
  assert.doesNotMatch(app, /LOD loop, road maps awaited via onLoad/,
    'app.js queue comment: road no longer protected handler-less');
});

test('road essential: success unchanged — sequential maps, material, caching, no dispose', async () => {
  const h = harness();
  const s = h.site();
  const p = h.apply(s);
  const cached = s.roadMaterialPromise;
  assert.ok(cached && typeof cached.then === 'function');
  await drive(h, p);
  assert.deepEqual(h.textures.map((t) => t.url),
    ['assets/terrain/road-albedo.jpg',
     'assets/terrain/road-normal.jpg',
     'assets/terrain/road-roughness.jpg'], 'sequential load order as before');
  assert.deepEqual(h.uploadCalls.map((c) => [c.opts.essential, c.opts.tag]),
    [[true, 'road:albedo'], [true, 'road:normal'], [true, 'road:roughness']]);
  for (const c of h.uploadCalls) {
    assert.equal(typeof c.opts.onError, 'function');
    assert.equal(typeof c.opts.onSettle, 'function');
  }
  assert.ok(h.textures.every((t) => t.disposeCount === 0),
    'success path never disposes');
  const [albedo, normal, roughness] = h.textures;
  assert.equal(albedo.wrapS, 'repeat');
  assert.equal(albedo.wrapT, 'repeat');
  assert.equal(albedo.colorSpace, 'srgb', 'albedo sRGB as before');
  assert.equal(normal.colorSpace, undefined, 'normal linear as before');
  const mat = h.materials.find((m) => m.map === albedo);
  assert.ok(mat, 'road material created from the uploaded maps');
  /* fix242 laneG: normal/roughness KTX2 samples read black on the
   * served route (ring/roads pitch black); albedo-only fallback. */
  assert.equal(mat.normalMap, undefined);
  assert.equal(mat.roughnessMap, undefined);
  assert.equal(s.road.material, mat, 'material assigned to the road');
  assert.equal(s.road.receiveShadow, true);
  assert.equal(s.roadMaterials, 1);
  assert.equal(s.road.children.length, 4, 'edge strips + centreline dashes as before');
  assert.equal(h.warns.length, 0);
  /* Duplicate/late settle after success is a no-op (exactly once):
   * pump already fired onLoad + onSettle(true). */
  for (const c of h.uploadCalls) { c.opts.onSettle(false); c.opts.onError(new Error('late')); }
  assert.ok(h.textures.every((t) => t.disposeCount === 0),
    'late failure settle cannot dispose a live map');
  /* Success stays cached: a second apply() loads nothing new. */
  await drive(h, h.apply(s));
  assert.equal(s.roadMaterialPromise, cached, 'same cached promise');
  assert.equal(h.textures.length, 3, 'no reload on cached success');
});

test('road essential: hard-ceiling shed rejects (not hangs), disposes once, retry succeeds', async () => {
  const h = harness();
  const s = h.site();
  h.fillEssential(256);
  assert.equal(h.status().queued, 256, 'queue at hard ceiling, no cancellable victim');
  await settlesWithin(h.apply(s));
  assert.equal(h.textures.length, 1, 'albedo decoded, normal never attempted');
  assert.equal(h.textures[0].disposeCount, 1, 'shed decoded map disposed exactly once');
  const st = h.status();
  assert.equal(st.shed, 1);
  assert.equal(st.essentialShed, 1);
  assert.equal(st.lastShed.tag, 'road:albedo');
  assert.equal(st.lastShed.reason, 'upload-essential-cap');
  assert.equal(st.lastShed.essential, true);
  assert.equal(s.roadMaterials, 0);
  assert.equal(s.roadMaterialPromise, null, 'failed promise cleared for retry');
  assert.equal(h.warns.length, 1);
  assert.equal(h.warns[0][0], 'Asphalt PBR unavailable');
  assert.match(String(h.warns[0][1]), /Texture upload queue shed \(upload-essential-cap\)/,
    'shed error reaches the existing catch, not swallowed as success');
  /* Duplicate settle after shed still disposes only once. */
  const call = h.uploadCalls[0];
  call.opts.onSettle(false);
  call.opts.onError(new Error('again'));
  assert.equal(h.textures[0].disposeCount, 1);
  /* Retry after drain: clean success, fresh maps, strips added once. */
  h.ctx.pumpTextureUploads();
  assert.equal(h.status().queued, 0);
  await drive(h, h.apply(s));
  assert.equal(h.textures.length, 4, 'retry reloaded all three maps');
  assert.ok(h.textures.slice(1).every((t) => t.disposeCount === 0));
  assert.equal(s.roadMaterials, 1);
  assert.equal(s.road.children.length, 4, 'markings added once, on the successful retry');
  assert.ok(s.roadMaterialPromise, 'successful retry cached');
});

test('road essential: mid-sequence shed disposes earlier uploaded maps exactly once', async () => {
  const h = harness();
  const s = h.site();
  /* Albedo uploads normally; flood the queue to the ceiling just
   * before the normal map enqueues, so only normal sheds. */
  h.onUpload = (t, opts) => {
    if (opts.tag === 'road:normal') { h.onUpload = null; h.fillEssential(256); }
  };
  await drive(h, h.apply(s));
  assert.deepEqual(h.textures.map((t) => t.url),
    ['assets/terrain/road-albedo.jpg', 'assets/terrain/road-normal.jpg'],
    'roughness never attempted after normal shed');
  assert.equal(h.textures[0].disposeCount, 1,
    'already-uploaded albedo disposed instead of leaking');
  assert.equal(h.textures[1].disposeCount, 1,
    'shed normal disposed by its settle handler, not twice');
  assert.equal(h.status().lastShed.tag, 'road:normal');
  assert.equal(s.roadMaterialPromise, null, 'cleared for retry');
  assert.equal(s.roadMaterials, 0);
  assert.equal(s.road.children.length, 0, 'no markings from the failed attempt');
  h.ctx.pumpTextureUploads();
  await drive(h, h.apply(s));
  assert.equal(s.roadMaterials, 1, 'retry succeeds after mid-sequence shed');
  assert.equal(s.road.children.length, 4);
});

test('road essential: cancel by tag settles via onSettle(false), disposes once, retryable', async () => {
  const h = harness();
  const s = h.site();
  const p = h.apply(s);
  await flush(); await flush();
  assert.equal(h.uploadCalls.length, 1, 'albedo enqueued and awaiting pump');
  assert.equal(h.ctx.cancelTextureUploads('road:albedo'), 1);
  await settlesWithin(p);
  assert.equal(h.textures[0].disposeCount, 1);
  assert.equal(s.roadMaterialPromise, null);
  assert.equal(s.roadMaterials, 0);
  assert.match(String(h.warns[0][1]), /Road texture upload cancelled: road:albedo/);
  await drive(h, h.apply(s));
  assert.equal(s.roadMaterials, 1, 'retry after cancel succeeds');
});

test('road essential: failure clearing is race-safe — replacement promise never clobbered', async () => {
  const h = harness();
  const s = h.site();
  h.fillEssential(256);
  const p = h.apply(s);
  /* A newer attempt/owner replaced the cached promise before the
   * shed settles; the old failure must not clear the replacement. */
  const sentinel = Promise.resolve('replacement');
  s.roadMaterialPromise = sentinel;
  await settlesWithin(p);
  assert.equal(s.roadMaterialPromise, sentinel, 'replacement preserved');
  assert.equal(h.textures[0].disposeCount, 1, 'shed map still disposed once');
});
