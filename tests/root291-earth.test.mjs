/* root291 centre tile residency / census honesty.
 * Probe289 verdict tilesPass=false: land1 centre level3, land2
 * level5, wider335.4 complete census, stats.level8 at parking
 * while centre later 3-5. Pixel read: land1 blurred tan blocks,
 * land2 flat Gulf ocean + soft cloud, Dragon whole.
 * Root causes: (1) demand floor warp<=10 only, warp1000 coast ran
 * admission cap1; (2) serial hierarchy -- children requested only
 * of resident parents, all-4 siblings before any shows, centre
 * latency = sum z3..z7 load latencies (probe 36-58 s each);
 * (3) stats.level is max visible anywhere, not centre;
 * (4) continuous-earth promotion gate trusted any __census191
 * wider, partial/stale included, reserve uncounted on steal.
 * Fix: measured-ground-speed demand at any warp (ascent excluded),
 * virtual centre/ahead chain traversal in parallel, set-level
 * gate-first priority, partial sibling display over parent,
 * conc/admission 12 (DEM worker pending cap), latency-adaptive
 * lookahead, centreLevel291/centreImagery291, census-complete gate.
 * Sim (root291-earth/sim.mjs, LAT50=40 s): before land centre>=7
 * imagery 61/300 first tick216; after 181/300 first tick96,
 * committed max84=ceiling. LAT25: 168->235. LAT85 (68 s, beyond
 * probe latency): 0 -- honest throughput limit conc12/85 ticks. */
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

test('root291 warp1000 coast then warp1 land: centre level>=7 imagery', async () => {
  let camLat = 0, camLon = 0, tickN = 0, warp = 1, latency = 0;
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
  globalThis.UniverseSpeed = { get: () => warp };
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
      const job = { due: tickN + latency, resolve }; pending.push(job);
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
  performance.now = () => fakeNow; Date.now = () => fakeNow;
  const tiles = EarthTiles.mount(T, E, { add() {} }, { x: 0, y: 0, z: 0 }, {}, null);
  const camera = (lat, lon, h) => {
    camLat = lat; camLon = lon; const r = R + h;
    const q = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    return {
      position: { x: dot(q, e) * r, y: dot(q, u) * r - R, z: dot(q, s) * r },
      userData: { renderViewportHeight: 540 },
      projectionMatrix: {}, matrixWorldInverse: {},
    };
  };
  const settle = async () => { for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r)); };
  const tick = async (lat, lon) => {
    fakeNow += 800; tickN++;
    for (let i = pending.length - 1; i >= 0; i--) {
      if (pending[i].due <= tickN) {
        const j = pending.splice(i, 1)[0];
        j.resolve({ ok: true, blob: async () => ({ size: 1000 }) });
      }
    }
    tiles.update(camera(lat, lon, 197000)); await settle();
  };
  const centre = (lat, lon) => {
    let best = -1, img = 0;
    for (const mesh of meshes) {
      if (!mesh.visible || mesh.removed) continue;
      const m = /Earth DEM (-?\d+):(\d+):(\d+)/.exec(mesh.name || '');
      if (!m) continue; const z = +m[1]; if (z < 0) continue;
      const b = EarthTiles.bounds(z, +m[2], +m[3]);
      if (lat >= b.south && lat <= b.north && lon >= b.west && lon <= b.east && z > best) {
        best = z; img = mesh.material?.map instanceof Texture ? 1 : 0;
      }
    }
    return { level: best, imagery: img };
  };
  try {
    let lat = 25.4 * PI / 180, lon = -54.9 * PI / 180;
    latency = 0; warp = 1;
    for (let i = 0; i < 60; i++) await tick(lat, lon); /* warm parking */
    assert.equal(centre(lat, lon).level, 8, 'parking centre level8');
    assert.equal(tiles.stats.centreLevel291, 8, 'centre stats honest at parking');
    assert.equal(tiles.stats.centreImagery291, 1);
    latency = LAT; warp = 1000; /* probe coast */
    let comMax = 0;
    for (let i = 0; i < 400; i++) {
      lon += 32 / (6371 * Math.cos(lat)); lat += i < 200 ? 0.00004 : -0.00004;
      await tick(lat, lon);
      comMax = Math.max(comMax, tiles.stats.committed);
      assert.ok(tiles.stats.committed <= 84, 'ceiling coast tick ' + i);
    }
    assert.equal(tiles.stats.demand289, 1, 'demand at warp1000 (was 0, cap1)');
    assert.equal(tiles.stats.admissionCap288, 12, 'admission floor at warp1000');
    assert.equal(tiles.stats.effectiveConcurrency, 12);
    assert.ok(tiles.stats.lookaheadKm >= 1000, 'coast lookahead ' + tiles.stats.lookaheadKm);
    assert.ok(tiles.stats.chainRequested291 > 0, 'chain traversal active');
    warp = 1; /* land */
    let centre7 = 0, first = -1;
    for (let i = 0; i < 300; i++) {
      lon += 6.24 / (6371 * Math.cos(lat)); await tick(lat, lon);
      const c = centre(lat, lon);
      assert.equal(tiles.stats.centreLevel291, c.level,
        'centreLevel291 matches drawn centre tile tick ' + i);
      assert.equal(tiles.stats.centreImagery291, c.imagery);
      if (c.level >= 7 && c.imagery) { centre7++; if (first < 0) first = i; }
      comMax = Math.max(comMax, tiles.stats.committed);
      assert.ok(tiles.stats.committed <= 84, 'ceiling land tick ' + i);
      assert.ok(tiles.stats.resident <= 112, 'resident cap tick ' + i);
    }
    assert.ok(centre7 >= 120, 'land centre>=7 imagery ticks ' + centre7 + '/300 (before 61)');
    assert.ok(first >= 0 && first <= 120, 'first centre>=7 tick ' + first + ' (before 216)');
    assert.ok(comMax <= 84, 'committed max ' + comMax);
  } finally {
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
  }
});

test('root291 census gate and probe wider scope honesty', () => {
  const ce = readFileSync(new URL('../universe-continuous-earth.js', import.meta.url), 'utf8');
  assert.match(ce, /censusPartial\|\|c291\.censusDeferred\|\|c291\.censusStale227/);
  assert.match(ce, /censusPartialLowerBound\|\|c291\.censusTruncated/);
  assert.match(ce, /censusSeq291/);
  assert.match(ce, /wider\+reserved291\+deltaMiB>=500/);
  assert.match(ce, /gateA264==='census'/);
  const probe = JSON.parse(readFileSync(
    new URL('../root289-context/probe.json', import.meta.url), 'utf8'));
  assert.equal(probe.verdict.tilesPass, false);
  assert.equal(probe.verdict.censusPass, true);
  for (const shot of probe.shots) {
    assert.ok(shot.before.widerMiB < 500, 'wider<500 ' + shot.file);
    assert.equal(shot.before.census.partial, false);
    assert.equal(shot.before.census.deferred, false);
    assert.equal(shot.before.census.stale227, false);
  }
  const land = probe.shots.filter(s2 => s2.file.includes('land'));
  assert.ok(land.every(s2 => s2.before.tiles.level < 7),
    'probe land centre levels were 3 and 5, not stats.level8 parking');
});
