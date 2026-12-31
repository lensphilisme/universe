/* root289 admission throughput at warp1 orbit.
 * Root cause (root288 probe.json + root288b): warp=1, anticipate
 * pressure tileAdmission=1 (fps-collapse severe deferral), quality
 * tileConcurrency=1, buildBudget=1, reserve=1, lookahead 29 km,
 * resident 63-68 vs ceiling 84, pruneHeld=1, evicted 1, only
 * 8 starts / 5 completions parking->coast01. Headroom was never
 * the limit: three independent 1-caps serialized sibling sets
 * (4 sequential 18-68 s loads) while the subpoint crossed a
 * level-8 tile every ~20 s. root278 floors were warp>10 only.
 * Fix (flight file only): measured ground-track speed >0.5 km/s
 * (not warp/phase, never ascent window) floors admission +
 * concurrency to 8 (two sibling sets in flight), builds 4/tick,
 * turnover reserve 8, lookahead = 45 s of ground track bounded
 * 120-600 km, nearest/ahead-first sort. Committed ceiling
 * min(cap,residentTarget) and heavy/eviction/ascent decision
 * gates unchanged.
 * Sim below: latency 50 ticks (40 s wall), ground 7.8 km/s.
 * Before: 6 completions/1872 km, near>=7 0/300, level 4.
 * After: 44 completions, near>=7 94/300, level 7, committed<=84. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import EarthTiles from '../universe-earth-tiles.js';
import Anticipate from '../universe-anticipate.js';

const R = 6371000, PI = Math.PI, LAT = 50;
const lat0 = 28.6084 * PI / 180, lon0 = -80.6043 * PI / 180;
const e = [-Math.sin(lon0), Math.cos(lon0), 0];
const u = [Math.cos(lat0) * Math.cos(lon0), Math.cos(lat0) * Math.sin(lon0), Math.sin(lat0)];
const s = [Math.sin(lat0) * Math.cos(lon0), Math.sin(lat0) * Math.sin(lon0), -Math.cos(lat0)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function harness() {
  let camLat = 0, camLon = 0, tickN = 0;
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
      if (!m) return true;
      const z = +m[1]; if (z < 0) return true;
      const b = EarthTiles.bounds(z, +m[2], +m[3]);
      const clat = (b.north + b.south) / 2, clon = (b.west + b.east) / 2;
      let d = clon - camLon; d = Math.atan2(Math.sin(d), Math.cos(d));
      const sep = Math.hypot(clat - camLat, d * Math.cos(camLat));
      const half = Math.hypot((b.north - b.south) / 2, (b.east - b.west) / 2 * Math.cos(clat));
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
      return [r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat)];
    },
    sample: () => 0,
  };
  const saved = {
    speed: globalThis.UniverseSpeed, runtime: globalThis.UniverseRuntime,
    bitmap: globalThis.createImageBitmap, anticipate: globalThis.UniverseAnticipate,
    admission: globalThis.__anticipateAdmission, now: performance.now, dateNow: Date.now,
    heavy: globalThis.__heavyHolderKind, evict: globalThis.__evictionPending,
  };
  globalThis.UniverseSpeed = { get: () => 1 }; /* warp1 orbit: root288 */
  globalThis.UniverseAnticipate = Anticipate;
  globalThis.__anticipateAdmission = {
    tileAdmission: 1, residentTarget: 84, level: 'pressure',
    launchWindow: 'other', ascentWindow: false,
  };
  delete globalThis.__heavyHolderKind; delete globalThis.__evictionPending;
  globalThis.UniverseRuntime = {
    constrained: true,
    quality: () => ({ tileConcurrency: 1, anisotropy: 4 }),
    terrainFetch: (url, init) => new Promise((resolve, reject) => {
      const job = { due: tickN + LAT, resolve };
      pending.push(job);
      init?.signal?.addEventListener?.('abort', () => {
        const i = pending.indexOf(job);
        if (i >= 0) pending.splice(i, 1);
        reject(Object.assign(Error('Aborted'), { name: 'AbortError' }));
      }, { once: true });
    }),
    decodePixels: async () => new Uint8ClampedArray(256 * 256 * 4).fill(128),
  };
  globalThis.createImageBitmap = async () => ({ width: 256, height: 256, close() {} });
  let fakeNow = 1e9;
  performance.now = () => fakeNow; Date.now = () => fakeNow; /* root291 load-latency EMA */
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
  const settle = async () => { for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r)); };
  const tick = async (lat, lon) => {
    fakeNow += 800; tickN++; /* 0.8 s wall tick, 6.24 km ground = 7.8 km/s */
    for (let i = pending.length - 1; i >= 0; i--) {
      if (pending[i].due <= tickN) {
        const j = pending.splice(i, 1)[0];
        j.resolve({ ok: true, blob: async () => ({ size: 1000 }) });
      }
    }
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
      let d = clon - lon; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.hypot(clat - lat, d * Math.cos(lat)) < 0.17) best = Math.max(best, z);
    }
    return best;
  };
  const restore = () => {
    tiles.dispose();
    performance.now = saved.now; Date.now = saved.dateNow;
    globalThis.UniverseSpeed = saved.speed;
    globalThis.UniverseRuntime = saved.runtime;
    globalThis.createImageBitmap = saved.bitmap;
    globalThis.UniverseAnticipate = saved.anticipate;
    globalThis.__anticipateAdmission = saved.admission;
    if (saved.heavy === undefined) delete globalThis.__heavyHolderKind;
    else globalThis.__heavyHolderKind = saved.heavy;
    if (saved.evict === undefined) delete globalThis.__evictionPending;
    else globalThis.__evictionPending = saved.evict;
  };
  return { tiles, tick, nearLevel, restore };
}

test('root289 warp1 orbit admission turns over at ground-track rate', async () => {
  const { tiles, tick, nearLevel, restore } = harness();
  try {
    let lat = 12 * PI / 180, lon = -45 * PI / 180;
    for (let i = 0; i < 30; i++) await tick(lat, lon); /* parking */
    assert.equal(tiles.stats.demand289, 0, 'stationary: no demand floor');
    let near7 = 0, comMax = 0, starts100 = 0, loaded100 = 0;
    for (let i = 0; i < 400; i++) {
      lon += 6.24 / (6371 * Math.cos(lat)); lat -= 0.0002;
      await tick(lat, lon);
      if (i === 99) { starts100 = tiles.stats.loadsStarted288; loaded100 = tiles.stats.loaded; }
      if (i >= 100 && nearLevel(lat, lon) >= 7) near7++;
      comMax = Math.max(comMax, tiles.stats.committed);
      assert.ok(tiles.stats.committed <= 84,
        'committed ceiling min(cap,target) tick ' + i + ': ' + tiles.stats.committed);
      assert.ok(tiles.stats.resident <= 112, 'resident cap tick ' + i);
    }
    const st = tiles.stats;
    assert.equal(st.demand289, 1, 'ground demand detected at warp1');
    assert.ok(st.groundKmS289 > 7 && st.groundKmS289 < 9, 'measured km/s ' + st.groundKmS289);
    assert.equal(st.effectiveConcurrency, 12, 'root291 three-set concurrency floor (was 8)');
    assert.equal(st.buildBudget, 4, 'build floor stays 4 (main thread)');
    assert.equal(st.admissionCap288, 12, 'root291 admission floor over anticipate cap1 (was 8)');
    assert.ok(st.lookaheadKm >= 300 && st.lookaheadKm <= 600,
      'latency lookahead km ' + st.lookaheadKm + ' (was 29)');
    assert.ok(st.loaded - loaded100 >= 35,
      'completions/1872km ' + (st.loaded - loaded100) + ' (before 6)');
    assert.ok(st.loadsStarted288 - starts100 >= 35,
      'starts/1872km ' + (st.loadsStarted288 - starts100) + ' (before 6)');
    assert.ok(near7 >= 60, 'near-subpoint level>=7 ticks ' + near7 + '/300 (before 0)');
    assert.ok(st.level >= 7, 'visible level ' + st.level + ' (before 4)');
    assert.ok(comMax <= 84, 'committed max ' + comMax);
  } finally { restore(); }
});

test('root289 worst-case coincidence: heavy + eviction + ascent still gate', async () => {
  const { tiles, tick, restore } = harness();
  try {
    let lat = 12 * PI / 180, lon = -45 * PI / 180;
    const move = async () => {
      lon += 6.24 / (6371 * Math.cos(lat)); lat -= 0.0002;
      await tick(lat, lon);
    };
    for (let i = 0; i < 30; i++) await tick(lat, lon);
    for (let i = 0; i < 20; i++) await move(); /* demand on */
    assert.equal(tiles.stats.demand289, 1);
    /* Heavy holder + undrained evictions + pressure cap1, all at
     * once: floor must not start anything; sequencing first. */
    globalThis.__heavyHolderKind = 'capsule-parse';
    globalThis.__evictionPending = () => 500;
    let starts = tiles.stats.loadsStarted288;
    for (let i = 0; i < 10; i++) await move();
    assert.equal(tiles.stats.loadsStarted288, starts,
      'no starts under heavy holder + eviction backlog');
    assert.match(tiles.stats.decision288, /heavy-holder/);
    delete globalThis.__heavyHolderKind;
    starts = tiles.stats.loadsStarted288;
    for (let i = 0; i < 10; i++) await move();
    assert.equal(tiles.stats.loadsStarted288, starts,
      'no starts under eviction backlog alone');
    assert.match(tiles.stats.decision288, /eviction-drain-first/);
    delete globalThis.__evictionPending;
    /* Ascent window: demand floor itself must stay off (MAXQ caps),
     * and severe ascent admits zero. */
    globalThis.__anticipateAdmission = {
      tileAdmission: 0, residentTarget: 84, level: 'pressure',
      launchWindow: 'ascent', ascentWindow: true, ascentSevere: true,
    };
    starts = tiles.stats.loadsStarted288;
    for (let i = 0; i < 10; i++) await move();
    assert.equal(tiles.stats.demand289, 0, 'ascent window: no demand floor');
    assert.equal(tiles.stats.loadsStarted288, starts, 'ascent severe: zero starts');
    assert.match(tiles.stats.decision288, /ascent-window/);
    /* Gates clear: turnover resumes without restart. */
    globalThis.__anticipateAdmission = {
      tileAdmission: 1, residentTarget: 84, level: 'pressure',
      launchWindow: 'other', ascentWindow: false,
    };
    starts = tiles.stats.loadsStarted288;
    for (let i = 0; i < 10; i++) await move();
    assert.ok(tiles.stats.loadsStarted288 > starts, 'admission resumes after gates clear');
    assert.ok(tiles.stats.committed <= 84, 'committed ceiling throughout');
  } finally { restore(); }
});

test('root289 demand is ground speed, not warp or phase', () => {
  const flight = readFileSync(new URL('../universe-earth-tiles-flight.js', import.meta.url), 'utf8');
  assert.match(flight, /groundKmS289>0\.5/);
  assert.match(flight, /demand289&&!heavyHolder&&!evictionPending/);
  assert.match(flight, /ascentWindow\|\|adm289\.launchWindow==='ascent'/);
  assert.doesNotMatch(flight, /errorThreshold\s*\*\s*wb\.errorScale/,
    'detail still by distance/screen error, never warp');
});
