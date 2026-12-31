/* root296 pad-idle Earth preload.
 * Audit: pad-point chain sets already requested to z11, but pad-idle
 * throughput is tileConcurrency1/build1 (root295 probe pad shot:
 * 3 starts, resident20, centreLevel3 at T-10) and the side-sep
 * centre z9 tile (27.861,-80.281; demanded z9 at 85 km, errorPx
 * z8=24.4/z9=12.2 vs threshold12) is never requested at the pad --
 * pad/side-sep share z7 and the z8 sibling set, z9 parents differ.
 * Fix: bounded pad-idle preload of z3..z9 sibling sets along pad +
 * 8 ring points 90 km out (40 unique tiles, +12 over pad-only),
 * conc floor4/build2/admission floor4 (severe 1 never overridden),
 * heavy/eviction/ascent gates and resident ceiling unchanged,
 * complete-census wider>=450 holds floors, flown latch until 90
 * pad-idle ticks. Sim (root296-earth-preload/sim.mjs, tick0.8 s,
 * pressure admission6/target84): latency20 s + 180 s pad idle,
 * side-sep centre 5 -> 9 imagery, ascent starts 0, committed<=84.
 * Before-sim LAT20 s/60 s pad reproduced probe pad counts exactly
 * (starts3 resident20 imagery2 centre3). */
import test from 'node:test';
import assert from 'node:assert/strict';
import EarthTiles from '../universe-earth-tiles.js';
import Anticipate from '../universe-anticipate.js';

const R = 6371000, PI = Math.PI;
const lat0 = 28.6084 * PI / 180, lon0 = -80.6043 * PI / 180;
const sideLat = 27.861 * PI / 180, sideLon = -80.281 * PI / 180;
const e = [-Math.sin(lon0), Math.cos(lon0), 0];
const u = [Math.cos(lat0) * Math.cos(lon0), Math.cos(lat0) * Math.sin(lon0), Math.sin(lat0)];
const s = [Math.sin(lat0) * Math.cos(lon0), Math.sin(lat0) * Math.sin(lon0), -Math.cos(lat0)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function harness(latency) {
  let camLat = lat0, camLon = lon0, tickN = 0, warp = 1, fakeNow = 1e9;
  const meshes = [], pending = [];
  class Material { constructor(o) { Object.assign(this, o); } dispose() {} }
  class Geometry {
    constructor() { this.attributes = {}; }
    setAttribute(k, v) { this.attributes[k] = v; }
    setIndex(i) { this.index = i; }
    computeVertexNormals() {} computeBoundingSphere() {} dispose() {}
  }
  class Attr { constructor(a, i) { this.array = a; this.itemSize = i; } }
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
      if (!m) return true; const z = +m[1]; if (z < 0) return true;
      const b = EarthTiles.bounds(z, +m[2], +m[3]);
      const clat = (b.north + b.south) / 2, clon = (b.west + b.east) / 2;
      let d = clon - camLon; d = Math.atan2(Math.sin(d), Math.cos(d));
      const sep = Math.hypot(clat - camLat, d * Math.cos(camLat));
      const half = Math.hypot((b.north - b.south) / 2,
        (b.east - b.west) / 2 * Math.cos(clat));
      return sep < 0.21 + half;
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
      return [r * Math.cos(lat) * Math.cos(lon),
        r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
    },
    sample: () => 0,
  };
  const saved = {
    speed: globalThis.UniverseSpeed, runtime: globalThis.UniverseRuntime,
    bitmap: globalThis.createImageBitmap,
    anticipate: globalThis.UniverseAnticipate,
    admission: globalThis.__anticipateAdmission,
    census: globalThis.__census191,
    now: performance.now, dateNow: Date.now,
    heavy: globalThis.__heavyHolderKind, evict: globalThis.__evictionPending,
  };
  globalThis.UniverseSpeed = { get: () => warp };
  globalThis.UniverseAnticipate = Anticipate;
  globalThis.__anticipateAdmission = {
    tileAdmission: 6, residentTarget: 84, level: 'pressure',
    launchWindow: 'other', ascentWindow: false,
  };
  delete globalThis.__census191;
  delete globalThis.__heavyHolderKind; delete globalThis.__evictionPending;
  globalThis.UniverseRuntime = {
    constrained: true,
    quality: () => ({ tileConcurrency: 1, anisotropy: 4 }),
    terrainFetch: (url, init) => new Promise((resolve, reject) => {
      const job = { due: tickN + latency, resolve }; pending.push(job);
      init?.signal?.addEventListener?.('abort', () => {
        const i = pending.indexOf(job);
        if (i >= 0) pending.splice(i, 1);
        reject(Object.assign(Error('Aborted'), { name: 'AbortError' }));
      }, { once: true });
    }),
    decodePixels: async () => new Uint8ClampedArray(256 * 256 * 4).fill(128),
  };
  globalThis.createImageBitmap = async () =>
    ({ width: 256, height: 256, close() {} });
  performance.now = () => fakeNow; Date.now = () => fakeNow;
  const tiles = EarthTiles.mount(T, E, { add() {} },
    { x: 0, y: 0, z: 0 }, {}, null);
  const camera = (lat, lon, h) => {
    camLat = lat; camLon = lon; const r = R + h;
    const q = [Math.cos(lat) * Math.cos(lon),
      Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    return {
      position: { x: dot(q, e) * r, y: dot(q, u) * r - R, z: dot(q, s) * r },
      userData: { renderViewportHeight: 540 },
      projectionMatrix: {}, matrixWorldInverse: {},
    };
  };
  const settle = async () => {
    for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
  };
  const tick = async (lat, lon, h) => {
    fakeNow += 800; tickN++;
    for (let i = pending.length - 1; i >= 0; i--) {
      if (pending[i].due <= tickN) {
        const j = pending.splice(i, 1)[0];
        j.resolve({ ok: true, blob: async () => ({ size: 1000 }) });
      }
    }
    tiles.update(camera(lat, lon, h)); await settle();
  };
  const centre = (lat, lon) => {
    let best = -1, img = 0;
    for (const mesh of meshes) {
      if (!mesh.visible || mesh.removed) continue;
      const m = /Earth DEM (-?\d+):(\d+):(\d+)/.exec(mesh.name || '');
      if (!m) continue; const z = +m[1]; if (z < 0) continue;
      const b = EarthTiles.bounds(z, +m[2], +m[3]);
      if (lat >= b.south && lat <= b.north && lon >= b.west &&
          lon <= b.east && z > best) {
        best = z; img = mesh.material?.map instanceof Texture ? 1 : 0;
      }
    }
    return { level: best, imagery: img };
  };
  const restore = () => {
    tiles.dispose();
    performance.now = saved.now; Date.now = saved.dateNow;
    globalThis.UniverseSpeed = saved.speed;
    globalThis.UniverseRuntime = saved.runtime;
    globalThis.createImageBitmap = saved.bitmap;
    globalThis.UniverseAnticipate = saved.anticipate;
    globalThis.__anticipateAdmission = saved.admission;
    if (saved.census === undefined) delete globalThis.__census191;
    else globalThis.__census191 = saved.census;
    if (saved.heavy === undefined) delete globalThis.__heavyHolderKind;
    else globalThis.__heavyHolderKind = saved.heavy;
    if (saved.evict === undefined) delete globalThis.__evictionPending;
    else globalThis.__evictionPending = saved.evict;
  };
  return { tiles, tick, centre, restore, setWarp: w => { warp = w; } };
}

test('root296 pad idle preload: side-sep centre z9, no ascent starts', async () => {
  const h = harness(25); /* 20 s load latency, probe-like order */
  try {
    let comMax = 0;
    for (let i = 0; i < 225; i++) { /* 180 s pad idle */
      await h.tick(lat0, lon0, 150);
      comMax = Math.max(comMax, h.tiles.stats.committed);
      assert.ok(h.tiles.stats.committed <= 84, 'ceiling pad tick ' + i);
    }
    assert.equal(h.tiles.stats.preload296.active, 1);
    assert.equal(h.tiles.stats.preload296.targets, 40,
      'pad + ring90 z3..z9 unique set tiles');
    assert.ok(h.tiles.stats.preload296.resident >= 28,
      'preload resident ' + h.tiles.stats.preload296.resident);
    const starts = h.tiles.stats.loadsStarted288;
    globalThis.__anticipateAdmission = {
      tileAdmission: 0, residentTarget: 84, level: 'pressure',
      launchWindow: 'ascent', ascentWindow: true, ascentSevere: true,
    };
    h.setWarp(10);
    for (let i = 1; i <= 21; i++) { /* T+166 sim-s at warp10 */
      const f = i / 21;
      await h.tick(lat0 + (sideLat - lat0) * f,
        lon0 + (sideLon - lon0) * f, 85300 * Math.pow(f, 1.3));
      comMax = Math.max(comMax, h.tiles.stats.committed);
    }
    assert.equal(h.tiles.stats.loadsStarted288 - starts, 0,
      'ascent window exclusion untouched: zero starts severe');
    assert.equal(h.tiles.stats.preload296.active, 0);
    assert.equal(h.tiles.stats.preload296.flown, 1);
    const c = h.centre(sideLat, sideLon);
    assert.equal(c.level, 9, 'side-sep centre level9 (before 5)');
    assert.equal(c.imagery, 1);
    assert.equal(h.tiles.stats.centreLevel291, 9);
    assert.ok(comMax <= 84, 'committed max ' + comMax);
    assert.ok(h.tiles.stats.resident <= 84);
  } finally { h.restore(); }
});

test('root296 gates: heavy holder, census wider, flown latch', async () => {
  const h = harness(5);
  try {
    globalThis.__heavyHolderKind = 'capsule-preload';
    for (let i = 0; i < 10; i++) await h.tick(lat0, lon0, 150);
    assert.equal(h.tiles.stats.loadsStarted288, 0,
      'one heavy load at a time: preload starts nothing under holder');
    delete globalThis.__heavyHolderKind;
    globalThis.__census191 = {
      residencyWiderTotalMiBEstimate: 460,
      censusPartial: false, censusDeferred: false,
      censusStale227: false, censusPartialLowerBound: false,
      censusTruncated: false,
    };
    for (let i = 0; i < 5; i++) await h.tick(lat0, lon0, 150);
    assert.equal(h.tiles.stats.preload296.censusHold, 1);
    assert.equal(h.tiles.stats.effectiveConcurrency, 1,
      'complete-census wider>=450 holds concurrency floor');
    delete globalThis.__census191;
    for (let i = 0; i < 5; i++) await h.tick(lat0, lon0, 150);
    assert.equal(h.tiles.stats.effectiveConcurrency, 4,
      'floor resumes when census hold clears');
    assert.equal(h.tiles.stats.buildBudget, 2);
    /* flown latch: ascent, then back at pad */
    globalThis.__anticipateAdmission = {
      tileAdmission: 0, residentTarget: 84, level: 'pressure',
      launchWindow: 'ascent', ascentWindow: true, ascentSevere: true,
    };
    await h.tick(lat0, lon0, 5000);
    globalThis.__anticipateAdmission = {
      tileAdmission: 6, residentTarget: 84, level: 'pressure',
      launchWindow: 'other', ascentWindow: false,
    };
    for (let i = 0; i < 10; i++) await h.tick(lat0, lon0, 150);
    assert.equal(h.tiles.stats.preload296.active, 0,
      'landing-camera pad proximity does not restart preload');
    assert.equal(h.tiles.stats.preload296.flown, 1);
    for (let i = 0; i < 90; i++) await h.tick(lat0, lon0, 150);
    assert.equal(h.tiles.stats.preload296.active, 1,
      'relaunch setup: 90 pad-idle ticks re-arm');
  } finally { h.restore(); }
});
