/* deep-local-82 batch B — globe/DEM dedupe.
 *
 * 1. universe-earth-tiles.js: one cached index BufferAttribute per
 *    (N,winding) shared by every resident tile (112 mobile / 224
 *    desktop), one cached unit-square imagery-UV attribute per N
 *    shared by every EOX imagery tile. Index = 6,912 Uint16 =
 *    13,824 B; imagery UV = 1,217x2 Float32 = 9,736 B; each was a
 *    per-tile CPU + GPU copy. At the mobile cap that is up to
 *    111 x 13,824 = 1.46 MiB index + ~99 x 9,736 = 0.92 MiB UV saved
 *    per side (CPU and GPU separately); desktop cap 2.94 + ~1.85 MiB.
 * 2. universe-terrain.js: same shared index for DEM-shell tiles
 *    (96 mobile / 180 desktop per shell, shells co-resident), in its
 *    own cache — earth-tiles is excluded from Observation, so terrain
 *    stands alone. Backdrop rings are not shared: unique index per
 *    spec, <=4 resident, caching would pin 0.14-1.97 MiB CPU.
 * 3. universe-lod.js: st.low is released when the high tier applies
 *    (~10.7 MiB GPU per upgraded body while near, when sole-held;
 *    the injected disposeTexture is the shared-registry release, so
 *    a low still held by continuous/surface consumers only drops the
 *    globe ref and retreat re-acquires the identical object).
 *
 * Dispose semantics (lib/three-r180, verified in source):
 * onGeometryDispose removes every attribute buffer of the disposed
 * geometry, shared ones included (gl.deleteBuffer + WeakMap delete).
 * Survivors keep correct pixels: a VAO-referenced deleted buffer
 * keeps its immutable contents until the VAO dies, and the next
 * draw's attributes.update() re-creates the buffer from the retained
 * CPU array (one 13.5 KiB re-upload). Both modules' own dispose
 * paths detach the shared attributes first, so routine prune/shed
 * churn never deletes the shared buffer; only generic whole-group
 * eviction can, and re-upload covers it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const T = require('../lib/three-r180/build/three.cjs'); /* real THREE r180 */
const Tiles = require('../universe-earth-tiles.js');
const LOD = require('../universe-lod.js');

/* The pre-81 per-tile index construction, verbatim, as oracle. */
function oldTileIndex(N) {
  const idx = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const edge = [];
  for (let i = 0; i < N; i++) edge.push([i, 0]);
  for (let j = 0; j < N; j++) edge.push([N, j]);
  for (let i = N; i > 0; i--) edge.push([i, N]);
  for (let j = N; j > 0; j--) edge.push([0, j]);
  const start = (N + 1) * (N + 1);
  for (let k = 0; k < edge.length; k++) {
    const [i, j] = edge[k], [ii, jj] = edge[(k + 1) % edge.length];
    const a = j * (N + 1) + i, b = jj * (N + 1) + ii, c = start + k, d = start + (k + 1) % edge.length;
    idx.push(a, c, b, b, c, d);
  }
  return idx;
}
function oldImageryUv(N) {
  const uv = [];
  const vertex = (i, j) => uv.push(i / N, 1 - j / N);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) vertex(i, j);
  const edge = [];
  for (let i = 0; i < N; i++) edge.push([i, 0]);
  for (let j = 0; j < N; j++) edge.push([N, j]);
  for (let i = N; i > 0; i--) edge.push([i, N]);
  for (let j = N; j > 0; j--) edge.push([0, j]);
  edge.forEach(([i, j]) => vertex(i, j));
  return uv;
}

test('earth tiles: index attribute identity per (N,winding), topology byte-identical to pre-81', () => {
  const a = Tiles.tileIndex(T, 32, 'grid-skirt');
  const b = Tiles.tileIndex(T, 32); /* default winding */
  assert.equal(a, b, 'same (N,winding) is the identical object');
  assert.ok(a.array instanceof Uint16Array, '1,217 verts fit Uint16');
  assert.equal(a.count, 6912);
  assert.equal(a.array.byteLength, 13824);
  assert.deepEqual([...a.array], oldTileIndex(32), 'no triangle changed');
  assert.equal(Math.max(...a.array), 1216, 'last skirt vertex');
  const other = Tiles.tileIndex(T, 16, 'grid-skirt');
  assert.notEqual(other, a, 'different N is a different attribute');
  assert.deepEqual([...other.array], oldTileIndex(16));
  const flipped = Tiles.tileIndex(T, 32, 'grid-skirt-flipped');
  assert.notEqual(flipped, a, 'winding kept separate, never aliased');
  assert.equal(flipped.count, a.count);
  for (let k = 0; k < a.count; k += 3) {
    assert.equal(flipped.array[k], a.array[k]);
    assert.equal(flipped.array[k + 1], a.array[k + 2], 'flipped tri is reversed');
    assert.equal(flipped.array[k + 2], a.array[k + 1]);
  }
  assert.throws(() => Tiles.tileIndex(T, 32, 'sideways'), /Unknown tile winding/);
});

test('earth tiles: imagery UV identity per N, values identical to pre-81 unit square', () => {
  const a = Tiles.tileImageryUv(T, 32);
  assert.equal(a, Tiles.tileImageryUv(T, 32));
  assert.notEqual(a, Tiles.tileImageryUv(T, 16));
  assert.equal(a.count, 1217);
  assert.equal(a.itemSize, 2);
  assert.equal(a.array.byteLength, 9736);
  const oracle = oldImageryUv(32);
  for (let k = 0; k < oracle.length; k++) assert.equal(a.array[k], Math.fround(oracle[k]), `uv[${k}]`);
});

test('earth tiles mount: all 18 roots share one index object; atlas UVs stay per-tile', () => {
  const E = {
    local: (lat, lon, h) => [Math.cos(lat) * Math.sin(lon) * (6371000 + h),
      Math.sin(lat) * (6371000 + h), Math.cos(lat) * Math.cos(lon) * (6371000 + h)],
    sample: () => 0,
  };
  const tiles = Tiles.mount(T, E, new T.Group(), new T.Vector3(), null, null);
  const meshes = tiles.parent.children;
  assert.equal(meshes.length, 18, '16 z2 roots + 2 polar caps');
  const index = meshes[0].geometry.index;
  assert.equal(index, Tiles.tileIndex(T, 32, 'grid-skirt'));
  for (const m of meshes) {
    assert.equal(m.geometry.index, index, 'identical index object on every tile');
    assert.equal(m.geometry.attributes.position.count, 1217);
    assert.ok(m.geometry.attributes.normal, 'computeVertexNormals ran over the shared index');
  }
  assert.equal(tiles.stats.sharedIndexBytes, 13824);
  assert.equal(tiles.stats.sharedImageryUvBytes, 0, 'no imagery tile built yet');
  const uvs = new Set(meshes.map(m => m.geometry.attributes.uv));
  assert.equal(uvs.size, 18, 'lon/lat atlas UVs are not shared');
  /* Shared array untouched by 18 computeVertexNormals passes. */
  assert.deepEqual([...index.array], oldTileIndex(32));
});

test('dispose semantics: sibling dispose + detach never corrupt the shared attributes', () => {
  const index = Tiles.tileIndex(T, 32, 'grid-skirt');
  const iuv = Tiles.tileImageryUv(T, 32);
  const mk = () => {
    const g = new T.BufferGeometry();
    const pos = new Float32Array(1217 * 3);
    for (let i = 0; i < 1217; i++) { pos[i * 3] = i % 33; pos[i * 3 + 1] = (i / 33) | 0; }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', iuv);
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const g1 = mk(), g2 = mk();
  /* Generic whole-group dispose path: no detach. CPU arrays (the
   * re-upload source) and the survivor are untouched. */
  g1.dispose();
  assert.equal(g2.index, index);
  assert.equal(g2.attributes.uv, iuv);
  assert.deepEqual([...index.array], oldTileIndex(32));
  g2.computeVertexNormals(); /* survivor still fully usable */
  assert.ok([...g2.attributes.normal.array].every(Number.isFinite));
  /* Module dispose path: detach first, shared attrs leave the
   * geometry so onGeometryDispose cannot delete their GL buffers. */
  Tiles.detachSharedTileAttrs(g2);
  assert.equal(g2.index, null);
  assert.equal(g2.attributes.uv, undefined);
  assert.ok(g2.attributes.position, 'per-tile attributes still dispose normally');
  g2.dispose();
  assert.equal(Tiles.tileIndex(T, 32, 'grid-skirt'), index, 'cache still serves the same object');
});

function loadTerrain() {
  const sandbox = { console, setTimeout, clearTimeout, performance };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read('universe-terrain.js'), sandbox);
  return sandbox.UniverseTerrain;
}

test('terrain DEM shell: roots share one index object, separate cache from earth tiles', () => {
  const UT = loadTerrain();
  const dem = {
    latitude: 18.4, longitude: 77.5, span: 120000, n: 4, offset: 0,
    heights: Float32Array.from({ length: 16 }, (_, k) => k * 10),
  };
  const cfg = { id: 'mars', ground: { low: [0.45, 0.18, 0.07], mid: [0.62, 0.28, 0.11], high: [0.78, 0.45, 0.24] }, realDem: dem };
  const shell = UT.mountTiles(T, cfg, new T.Group());
  assert.equal(shell.roots.length, 4);
  const index = shell.roots[0].mesh.geometry.index;
  for (const r of shell.roots) assert.equal(r.mesh.geometry.index, index, 'identical index object');
  assert.equal(index, UT.tileIndex(T, 32, 'grid-skirt'));
  assert.deepEqual([...index.array], oldTileIndex(32), 'same topology as earth tiles');
  assert.notEqual(index, Tiles.tileIndex(T, 32, 'grid-skirt'),
    'separate module caches (earth-tiles excluded from Observation)');
  assert.equal(shell.stats.sharedIndexBytes, 13824);
  assert.notEqual(UT.tileIndex(T, 32, 'grid-skirt-flipped'), index, 'winding kept separate');
  /* Shell dispose path detaches before dispose. */
  const g = shell.roots[0].mesh.geometry;
  UT.detachSharedTileIndex(g);
  assert.equal(g.index, null);
  assert.equal(shell.roots[1].mesh.geometry.index, index, 'siblings keep the shared index');
});

/* ---- LOD low release ---- */
function mockTex(url) { return { url, disposed: 0, dispose() { this.disposed++; } }; }
function makeCtl(loadTexture) {
  const released = [];
  const ctl = LOD.createController({
    loadTexture: loadTexture || ((url, onLoad) => onLoad(mockTex(url))),
    disposeTexture(tex, body, role) { released.push([tex, body.id, role]); tex.dispose(); },
    fetchJson(url, onOk) { onOk({ earth: { file: 'earth.jpg', width: 8192 } }); },
    now: () => 0,
  });
  return { ctl, released };
}
const earthBody = () => ({
  id: 'earth', name: 'Earth', kind: 'planet', radius: 1.55,
  material: { map: null, needsUpdate: false },
  position: { x: 20, y: 0, z: 0 },
  lowUrl: 'assets/tex/earth_daymap_2k.jpg',
});

test('lod: low released exactly once on high apply, re-acquired on retreat', () => {
  const { ctl, released } = makeCtl();
  const b = earthBody(), cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0); /* band 1 -> low */
  const low1 = b.material.map;
  assert.ok(low1 && low1.url.includes('2k'));
  assert.equal(ctl.state().bodies.earth.lowHeld, true);
  assert.equal(ctl.state().lowHeldCount, 1);

  b.position = { x: 3, y: 0, z: 0 };
  ctl.update([b], cam, 100);
  ctl.update([b], cam, 800); /* band 3 -> high applies */
  const hi = b.material.map;
  assert.ok(hi && hi.url.includes('earth.jpg') && hi !== low1);
  assert.equal(low1.disposed, 1, 'low released once when high applied');
  assert.deepEqual(released.map(r => r[2]), ['low']);
  let st = ctl.state();
  assert.equal(st.bodies.earth.lowHeld, false);
  assert.equal(st.lowHeldCount, 0);
  assert.equal(st.hiHeldCount, 1);

  b.position = { x: 100, y: 0, z: 0 };
  ctl.update([b], cam, 900);
  ctl.update([b], cam, 1600); /* band 0 -> low re-acquired */
  /* Twice by design: released at tier change while still bound, then
   * again in setLow to free the re-upload a disposed-but-bound
   * texture makes while the async low load is in flight. */
  assert.equal(hi.disposed, 2, 'high released on retreat and at low swap');
  const low2 = b.material.map;
  assert.ok(low2 && low2.url.includes('2k') && low2 !== low1, 'low reloaded, not the released object');
  assert.equal(ctl.state().bodies.earth.lowHeld, true);

  b.position = { x: 3, y: 0, z: 0 };
  ctl.update([b], cam, 1700);
  ctl.update([b], cam, 2400); /* high again */
  assert.equal(low2.disposed, 1, 'second low also released exactly once');
  assert.equal(ctl.state().lowHeldCount, 0);
});

test('lod: cached low plus a different material map are each released once', () => {
  const { ctl, released } = makeCtl();
  const b = earthBody(), cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0);
  const low = b.material.map;
  const eager = mockTex('eager-boot-map');
  b.material.map = eager; /* boot loader swapped the material map */
  b.position = { x: 3, y: 0, z: 0 };
  ctl.update([b], cam, 100);
  ctl.update([b], cam, 800);
  assert.equal(low.disposed, 1);
  assert.equal(eager.disposed, 1);
  assert.equal(released.length, 2);
  assert.equal(ctl.state().lowHeldCount, 0);
});

test('lod: low landing after the band went high is released, not cached', () => {
  const pending = new Map();
  const { ctl, released } = makeCtl((url, onLoad) => pending.set(url, onLoad));
  const b = earthBody(), cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0); /* band 1: low load starts, not delivered */
  assert.ok(pending.has(b.lowUrl));
  b.position = { x: 3, y: 0, z: 0 };
  ctl.update([b], cam, 100);
  ctl.update([b], cam, 800); /* band 3: high load starts */
  const hiUrl = [...pending.keys()].find(u => u.includes('earth.jpg'));
  assert.ok(hiUrl);
  pending.get(hiUrl)(mockTex(hiUrl)); /* high applies */
  assert.equal(ctl.state().bodies.earth.tier, 'high');
  const lateLow = mockTex(b.lowUrl);
  pending.get(b.lowUrl)(lateLow); /* low lands late */
  assert.equal(lateLow.disposed, 1, 'late low released instead of cached beside high');
  assert.equal(ctl.state().bodies.earth.lowHeld, false);
  assert.equal(released.filter(r => r[0] === lateLow).length, 1);
});

test('lod: controller dispose releases both tiers', () => {
  const { ctl } = makeCtl();
  const b = earthBody(), cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0);
  const low = b.material.map;
  ctl.dispose();
  assert.equal(low.disposed, 1);
});

test('savings arithmetic pinned', () => {
  assert.equal(6912 * 2, 13824);                 /* index bytes per tile */
  assert.equal(1217 * 2 * 4, 9736);              /* imagery UV bytes per tile */
  assert.equal(111 * 13824, 1534464);            /* mobile earth index, per side */
  assert.ok(Math.abs(111 * 13824 / 1048576 - 1.46) < 0.01);
  assert.equal(223 * 13824, 3082752);            /* desktop earth index */
  assert.equal(95 * 13824, 1313280);             /* mobile DEM shell index */
  assert.equal(2048 * 1024 * 4 * 4 / 3, 11184810.666666666); /* 2K low + mips */
});

test('wiring: shared attrs used at both tile builders, rings keep their own index', () => {
  const tiles = (read('universe-earth-tiles.js')+read('universe-earth-tiles-flight.js'));
  const terrain = read('universe-terrain.js');
  const lod = (read('universe-lod.js')+read('universe-lod-observation.js'));
  assert.match(tiles, /g\.setIndex\(index\)/);
  assert.match(tiles, /tileImageryUv\(T,N\)/);
  assert.match(tiles, /detachSharedTileAttrs\(n\.mesh\.geometry\);n\.mesh\.geometry\.dispose\(\)/);
  assert.match(terrain, /g\.setIndex\(index\);g\.computeVertexNormals\(\)/);
  assert.match(terrain, /detachSharedTileIndex\(f\.n\.mesh\.geometry\);f\.n\.mesh\.geometry\.dispose\(\)/); /* deep-local-98 iterative prune */
  /* makeRing still builds its own unique-spec index. */
  assert.match(terrain, /function makeRing[\s\S]*?g\.setIndex\(idx\)/);
  assert.match(lod, /releaseLow\(st, body, tex\)/);
  assert.match(lod, /lowHeldCount/);
});
