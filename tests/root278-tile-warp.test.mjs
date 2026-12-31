/* root278 tile warp turnover.
 * Root causes (root277: warp100 coast level7/imagery32 -> level3/5,
 * resident53->25, evicted28, imageryFailures4-8 with 0 network
 * failures, CPU contention level4 only):
 * 1. Detail was coarsened by warp (errorThreshold x warpBudget
 *    errorScale 1.5 at warp100) instead of distance/screen error.
 * 2. Throughput fell as demand rose: quality tileConcurrency 1 +
 *    warp concurrency cap + mobile 1 build/tick admitted exactly
 *    one tile per 350 ms tick while the subpoint crossed a level-7
 *    tile every ~0.42 s; sibling sets (all 4 children before any
 *    shows) never completed ahead of the ship.
 * 3. Prune/retention expiry evicted/hid deep sets below the
 *    residency cap, draining resident/imagery for no memory gain.
 * 4. No lookahead: sets started only on frustum entry.
 * 5. 'EOX decode busy' backpressure (aborted decode settling)
 *    counted as imageryFailure and built the tile atlas-only.
 * Fix (flight file only): no warp errorScale; bounded warp floors
 * (4 concurrent loads, 4 builds/tick, build-on-completion within
 * the same budget); ground-track lookahead prefetch judged at
 * predicted-arrival distance; near/ahead admission field with
 * started-set completion; prune/retention only under residency
 * pressure; shed anti-thrash (farther-than-request + cooldown +
 * orphan node cleanup); decode-busy waits bounded then defers,
 * counted separately from real imagery failures. Resident cap
 * (112 mobile) and admission caps unchanged. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import EarthTiles from '../universe-earth-tiles.js';

const R = 6371000, PI = Math.PI;
const lat0 = 28.6084 * PI / 180, lon0 = -80.6043 * PI / 180;
const e = [-Math.sin(lon0), Math.cos(lon0), 0];
const u = [Math.cos(lat0) * Math.cos(lon0), Math.cos(lat0) * Math.sin(lon0), Math.sin(lat0)];
const s = [Math.sin(lat0) * Math.cos(lon0), Math.sin(lat0) * Math.sin(lon0), -Math.cos(lat0)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };

function harness({ bitmap } = {}) {
  let camLat = 0, camLon = 0;
  const meshes = [];
  class Material { constructor(o) { Object.assign(this, o); } dispose() {} }
  class Geometry {
    constructor() { this.attributes = {}; }
    setAttribute(k, v) { this.attributes[k] = v; }
    setIndex(i) { this.index = i; }
    computeVertexNormals() {} computeBoundingSphere() {} dispose() {}
  }
  class Attr { constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; } }
  class Mesh {
    constructor(g, m) {
      this.geometry = g; this.material = m;
      this.position = { set() {}, copy() {} };
      this.visible = true; this.children = []; meshes.push(this);
    }
    removeFromParent() { this.removed = true; }
  }
  class Group {
    constructor() { this.position = { set() {}, copy() {} }; this.children = []; }
    add(c) { this.children.push(c); c.parent = this; }
    removeFromParent() {}
  }
  class Texture { constructor(img) { this.image = img; } dispose() {} }
  class Matrix4 { multiplyMatrices() { return this; } }
  class Frustum {
    setFromProjectionMatrix() { return this; }
    intersectsObject(mesh) {
      const m = /Earth DEM (-?\d+):(\d+):(\d+)/.exec(mesh.name || '');
      if (!m) return true;
      const z = +m[1]; if (z < 0) return true;
      const b = EarthTiles.bounds(z, +m[2], +m[3]);
      const clat = (b.north + b.south) / 2, clon = (b.west + b.east) / 2;
      let dLon = clon - camLon; dLon = Math.atan2(Math.sin(dLon), Math.cos(dLon));
      const sep = Math.hypot(clat - camLat, dLon * Math.cos(camLat));
      const halfDiag = Math.hypot((b.north - b.south) / 2, (b.east - b.west) / 2 * Math.cos(clat));
      return sep < 0.21 + halfDiag; /* ~12deg view cone around subpoint */
    }
  }
  const T = {
    MeshStandardMaterial: Material, BufferGeometry: Geometry,
    Float32BufferAttribute: Attr, Uint16BufferAttribute: Attr,
    Uint32BufferAttribute: Attr, Mesh, Group, Texture, Matrix4, Frustum,
    FrontSide: 0, SRGBColorSpace: 'srgb',
  };
  const E = {
    local: (lat, lon, h) => {
      const r = R + (h || 0);
      return [r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
    },
    sample: () => 0,
  };
  const saved = {
    speed: globalThis.UniverseSpeed, runtime: globalThis.UniverseRuntime,
    bitmap: globalThis.createImageBitmap, anticipate: globalThis.UniverseAnticipate,
    admission: globalThis.__anticipateAdmission, now: performance.now,
  };
  globalThis.UniverseSpeed = { get: () => 100 }; /* warp100 coast */
  globalThis.UniverseRuntime = {
    constrained: true, /* mobile/constrained: cap 112, quality concurrency 1 */
    quality: () => ({ tileConcurrency: 1, anisotropy: 4 }),
    terrainFetch: async () => ({ ok: true, blob: async () => ({ size: 1000 }) }),
    decodePixels: async () => new Uint8ClampedArray(256 * 256 * 4).fill(128),
  };
  globalThis.createImageBitmap = bitmap || (async () => ({ width: 256, height: 256, close() {} }));
  delete globalThis.UniverseAnticipate; delete globalThis.__anticipateAdmission;
  let fakeNow = 1e9;
  performance.now = () => fakeNow;
  const tiles = EarthTiles.mount(T, E, { add() {} }, { x: 0, y: 0, z: 0 }, {}, null);
  const camera = (lat, lon, h) => {
    camLat = lat; camLon = lon;
    const r = R + h;
    const q = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    return {
      position: { x: dot(q, e) * r, y: dot(q, u) * r - R, z: dot(q, s) * r },
      userData: { renderViewportHeight: 540 },
      projectionMatrix: {}, matrixWorldInverse: {},
    };
  };
  const tick = async (lat, lon) => {
    fakeNow += 400; /* past the 350 ms update throttle */
    tiles.update(camera(lat, lon, 197000));
    await settle();
  };
  const nearLevel = (lat, lon) => {
    let best = 0;
    for (const mesh of meshes) {
      if (!mesh.visible || mesh.removed) continue;
      const m = /Earth DEM (-?\d+):(\d+):(\d+)/.exec(mesh.name || '');
      if (!m) continue;
      const z = +m[1]; if (z < 0) continue;
      const b = EarthTiles.bounds(z, +m[2], +m[3]);
      const clat = (b.north + b.south) / 2, clon = (b.west + b.east) / 2;
      let dLon = clon - lon; dLon = Math.atan2(Math.sin(dLon), Math.cos(dLon));
      if (Math.hypot(clat - lat, dLon * Math.cos(lat)) < 0.17) best = Math.max(best, z);
    }
    return best;
  };
  const restore = () => {
    tiles.dispose();
    performance.now = saved.now;
    globalThis.UniverseSpeed = saved.speed;
    globalThis.UniverseRuntime = saved.runtime;
    globalThis.createImageBitmap = saved.bitmap;
    if (saved.anticipate === undefined) delete globalThis.UniverseAnticipate;
    else globalThis.UniverseAnticipate = saved.anticipate;
    if (saved.admission === undefined) delete globalThis.__anticipateAdmission;
    else globalThis.__anticipateAdmission = saved.admission;
  };
  return { tiles, tick, nearLevel, restore };
}

test('root278 warp100 coast turnover keeps nearest detail resident', async () => {
  const { tiles, tick, nearLevel, restore } = harness();
  try {
    let lat = 12 * PI / 180, lon = -45 * PI / 180;
    for (let i = 0; i < 60; i++) await tick(lat, lon); /* parking settle */
    const settled = { ...tiles.stats };
    assert.ok(settled.level >= 7, 'settled level ' + settled.level);
    assert.ok(settled.resident <= 112 && settled.committed <= 112,
      'ceilings intact at settle: ' + settled.resident + '/' + settled.committed);
    assert.ok(settled.imageryLoaded >= 80, 'settled imagery ' + settled.imageryLoaded);
    /* Stationary stability: demand>cap frontier must not shed/reload
     * forever (anti-thrash). */
    const loadedAtSettle = tiles.stats.loaded;
    for (let i = 0; i < 20; i++) await tick(lat, lon);
    assert.equal(tiles.stats.loaded, loadedAtSettle,
      'no stationary churn: loaded ' + loadedAtSettle + ' -> ' + tiles.stats.loaded);
    assert.equal(tiles.stats.requestsQueued, 0, 'stationary queue drains');

    /* Warp100 coast: 258 km/tick east-southeast for 90 ticks.
     * Before root278 (same sim): near>=7 on 4/90 ticks, resident
     * min 64, imagery min 46, level min 6. */
    let nearGe7 = 0, nearGe6 = 0, resMin = 999, imgMin = 999, levelMin = 99;
    for (let i = 0; i < 90; i++) {
      lon += 2.25 * PI / 180; lat -= 0.35 * PI / 180;
      await tick(lat, lon);
      const nb = nearLevel(lat, lon);
      if (nb >= 7) nearGe7++;
      if (nb >= 6) nearGe6++;
      resMin = Math.min(resMin, tiles.stats.resident);
      imgMin = Math.min(imgMin, tiles.stats.imageryLoaded);
      levelMin = Math.min(levelMin, tiles.stats.level);
      assert.ok(tiles.stats.resident <= 112, 'resident ceiling tick ' + i);
      assert.ok(tiles.stats.committed <= 112, 'committed ceiling tick ' + i);
    }
    assert.ok(nearGe7 >= 50, 'near-subpoint level>=7 ticks ' + nearGe7 + '/90 (before 4)');
    assert.ok(nearGe6 >= 65, 'near-subpoint level>=6 ticks ' + nearGe6 + '/90 (before 14)');
    assert.ok(resMin >= 100, 'resident retained, min ' + resMin + ' (before 64)');
    assert.ok(imgMin >= 85, 'imagery retained, min ' + imgMin + ' (before 46)');
    assert.ok(levelMin >= 7, 'visible level retained, min ' + levelMin);
    assert.equal(tiles.stats.effectiveConcurrency, 12, 'root291 demand concurrency floor (was 4; measured ground speed at any warp, DEM worker pending cap)');
    assert.equal(tiles.stats.buildBudget, 4, 'bounded warp build floor');
    assert.ok(tiles.stats.lookaheadKm > 0, 'ground-track lookahead active');
    assert.equal(tiles.stats.imageryFailures, 0);
  } finally { restore(); }
});

test('root278 decode-busy defers, real decode failure counts', async () => {
  /* Backpressure: zombies at/over the bound -> bounded wait, then
   * imageryDeferred, never imageryFailures (root277: 4-8 counted
   * failures with 0 network failures). */
  const busy = harness();
  try {
    busy.tiles.stats.imageryDecodeZombies = 99;
    await busy.tick(12 * PI / 180, -45 * PI / 180);
    await new Promise(r => setTimeout(r, 2300)); /* bounded 2 s wait */
    await settle();
    assert.ok(busy.tiles.stats.imageryDeferred > 0,
      'deferred counted: ' + busy.tiles.stats.imageryDeferred);
    assert.equal(busy.tiles.stats.imageryFailures, 0,
      'backpressure is not an imagery failure');
  } finally { busy.restore(); }

  const failing = harness({ bitmap: async () => { throw Error('decode boom'); } });
  try {
    await failing.tick(12 * PI / 180, -45 * PI / 180);
    await settle();
    assert.ok(failing.tiles.stats.imageryFailures > 0,
      'real decode failure still counts: ' + failing.tiles.stats.imageryFailures);
    assert.equal(failing.tiles.stats.imageryDeferred, 0);
  } finally { failing.restore(); }
});

test('root278 detail by distance/screen error, never warp', () => {
  const flight = readFileSync(new URL('../universe-earth-tiles-flight.js', import.meta.url), 'utf8');
  assert.doesNotMatch(flight, /errorThreshold\s*\*\s*wb\.errorScale/,
    'warp errorScale must not coarsen refinement');
  assert.match(flight, /EOX_DECODE_BUSY/);
  assert.match(flight, /stats\.imageryDeferred\+\+/);
  assert.match(flight, /effConc278\(\)/);
  assert.match(flight, /aheadLat278/);
  assert.match(flight, /shedCooldown278/);
});
