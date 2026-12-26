/* deep-local-97 tranche A (local only): cyclic-graph bounds for
 * diagnostic/report/census walks. Every walk below was plain
 * recursion (THREE traverse/getObjectByName or hand-rolled) or a
 * raw parent-chain loop, so a cyclic graph hung it, a shared
 * graph re-walked exponentially, and a deep chain overflowed the
 * stack. All are now iterative preorder, each node once, capped,
 * with truncation/shared skips counted in the report.
 * Proof shape per path: (1) sane-tree values bit-identical to a
 * recursive oracle implementing the old semantics, (2) cycle /
 * self-loop / shared-diamond termination with honest counters,
 * (3) deep-chain termination, (4) cap truncation counted. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const P = req('../universe-surface-passes.js');
const Heavy = req('../universe-heavy.js');
const Runtime = req('../universe-runtime.js');
const SceneLOD = req('../universe-scene-lod.js');
const SceneryLOD = req('../universe-scenery-lod.js');
const LaunchCam = req('../universe-launch-cam.js');

/* Deterministic sane tree builder (parents set, mixed visibility). */
let seq = 0;
function node(name, opts = {}) {
  const o = {
    id: ++seq, name, type: opts.type || 'Group',
    visible: opts.visible !== false, children: [], parent: null,
    layers: { mask: opts.mask ?? 1 },
    isMesh: !!opts.mesh, isLight: !!opts.light, isSprite: !!opts.sprite,
    isPoints: !!opts.points, isLine: !!opts.line,
    matrixAutoUpdate: opts.matrixAuto !== false, castShadow: !!opts.castShadow,
    userData: opts.userData || {},
  };
  o.add = (...kids) => { for (const k of kids) { k.parent = o; o.children.push(k); } return o; };
  return o;
}
function chain(n, make) {
  const root = make(0); let cur = root;
  for (let i = 1; i < n; i++) { const c = make(i); c.parent = cur; cur.children.push(c); cur = c; }
  return { root, tail: cur };
}

/* ---------------- surface-passes census/report ---------------- */

function oracleCensus(root) {
  const c = { nodes: 0, visited: 0, matrixAuto: 0, castShadow: 0,
    drawables: {}, visibleDrawables: {}, lights: {}, layerNodes: {} };
  const drawable = (o) => !!(o.isMesh || o.isLine || o.isPoints || o.isSprite);
  (function walk(o, visAnc) {
    c.nodes++;
    if (o.matrixAutoUpdate) c.matrixAuto++;
    if (o.castShadow) c.castShadow++;
    const m = (o.layers && o.layers.mask) || 0;
    c.layerNodes[m] = (c.layerNodes[m] || 0) + 1;
    if (drawable(o)) c.drawables[m] = (c.drawables[m] || 0) + 1;
    if (o.isLight) c.lights[m] = (c.lights[m] || 0) + 1;
    if (visAnc) c.visited++;
    const vis = visAnc && o.visible !== false;
    if (vis && drawable(o)) c.visibleDrawables[m] = (c.visibleDrawables[m] || 0) + 1;
    if (o.visible === false) return;
    for (const k of o.children || []) walk(k, vis);
  })(root, true);
  return c;
}
function oracleVisited(root) {
  if (!root) return 0;
  let n = 1;
  if (root.visible === false) return n;
  for (const k of root.children || []) n += oracleVisited(k);
  return n;
}
function oracleLayered(scene) {
  const out = [];
  (function walk(o, path) {
    const m = (o.layers && o.layers.mask) || 0;
    const here = path ? path + ' > ' + (o.name || o.type || '?') : (o.name || o.type || 'scene');
    if (m & 6) out.push({ path: here, mask: m, visible: o.visible !== false,
      drawable: !!(o.isMesh || o.isLine || o.isPoints || o.isSprite), light: !!o.isLight });
    for (const k of o.children || []) walk(k, here);
  })(scene, '');
  return out;
}
function surfaceFixture() {
  const dome = node('dome', { mesh: true, mask: 4 });
  const stars = node('stars', { mask: 4 }).add(
    node('bin0', { points: true, mask: 4 }), node('milkyway', { mesh: true, mask: 4 }));
  const halo = node('halo', { sprite: true, mask: 4 });
  const atmo = node('atmosphere', { mesh: true, mask: 4 });
  const globeSun = node('globeSun', { light: true, mask: 2 });
  const hidden = node('hidden', { visible: false }).add(node('hiddenMesh', { mesh: true }));
  const group = node('earthGroup').add(
    node('hemi', { light: true }), node('ground', { mesh: true, castShadow: true }),
    hidden, stars, dome, globeSun, halo, atmo);
  const sun = node('sun', { mesh: true, mask: 2 }).add(node('sunChild', { mesh: true, mask: 2 }));
  const scene = node('scene', { type: 'Scene' }).add(group, sun);
  return { scene, group, ctx: { scene, group,
    sky: { dome, stars, sunHalo: halo, globeSun }, atmosphereMesh: atmo, borrowed: [sun] } };
}

test('97 surface-passes: sane-tree census/visited/layered/report bit-identical to oracle', () => {
  const { scene, ctx } = surfaceFixture();
  const c = P.census(scene);
  const { truncated, sharedSkipped, invalidSkipped, ...rest } = c;
  assert.deepEqual(rest, oracleCensus(scene));
  assert.equal(truncated + sharedSkipped + invalidSkipped, 0);
  assert.equal(P.visitedCount(scene), oracleVisited(scene));
  assert.deepEqual(P.layeredPaths(scene), oracleLayered(scene));
  const r = P.report(ctx);
  const { truncated: t2, sharedSkipped: s2, invalidSkipped: i2, ...totalRest } = r.total;
  assert.deepEqual(totalRest, oracleCensus(scene));
  assert.equal(r.breakdownTruncated, 0);
  assert.equal(r.layeredTruncated, 0);
  assert.deepEqual(r.layered, oracleLayered(scene));
  for (const pass of ['atmosphere', 'celestial', 'surface']) {
    assert.equal(r.passes[pass].truncated, 0, pass);
    assert.equal(r.passes[pass].sharedSkipped, 0, pass);
  }
  /* Visibility restored exactly after report's simulated prunes. */
  assert.equal(P.visitedCount(scene), oracleVisited(scene));
});

test('97 surface-passes: cycle, self-loop, shared diamond terminate with counters', () => {
  const a = node('a'), b = node('b', { mesh: true, mask: 2 }), c = node('c', { mesh: true });
  a.add(b); b.add(c); c.add(a); /* cycle a->b->c->a */
  const cc = P.census(a);
  assert.equal(cc.nodes, 3);
  assert.equal(cc.sharedSkipped, 1);
  assert.equal(P.visitedCount(a), 3);
  const stats = {};
  P.visitedCount(a, stats);
  assert.equal(stats.sharedSkipped, 1);
  assert.deepEqual(P.layeredPaths(a).map((x) => x.path), ['a > b']);
  const self = node('self', { mesh: true });
  self.add(self);
  assert.equal(P.census(self).nodes, 1);
  assert.equal(P.census(self).sharedSkipped, 1);
  /* Diamond: shared subtree under two parents counted once. */
  const shared = node('shared').add(node('leaf', { mesh: true }));
  const root = node('root').add(node('p1').add(shared), node('p2'));
  root.children[1].children.push(shared);
  const dc = P.census(root);
  assert.equal(dc.nodes, 5, 'root,p1,shared,leaf,p2');
  assert.equal(dc.sharedSkipped, 1);
  /* Report on a cyclic scene terminates and reports the skips. */
  const group = node('g'); const scene = node('scene', { type: 'Scene' }).add(group);
  group.add(scene);
  const r = P.report({ scene, group, sky: {}, borrowed: [] });
  assert.equal(r.total.nodes, 2);
  assert.ok(r.total.sharedSkipped >= 1);
  /* hideList parent cycle cannot hang the per-frame prune. */
  const g2 = node('g2'), s2 = node('s2', { type: 'Scene' });
  g2.parent = g2; /* parent self-cycle, group not in scene */
  assert.deepEqual(P.hideList('surface', { scene: s2, group: g2, sky: {}, borrowed: [] }), []);
});

test('97 surface-passes: deep chain + cap truncation counted', () => {
  const deep = chain(50000, (i) => node('n' + i, { mesh: i % 2 === 0 }));
  assert.equal(P.census(deep.root).nodes, 50000);
  assert.equal(P.visitedCount(deep.root), 50000);
  assert.equal(P.layeredPaths(deep.root).length, 0);
  const over = chain(P.MAX_WALK_NODES + 5, (i) => node('x' + i));
  const c = P.census(over.root);
  assert.equal(c.nodes, P.MAX_WALK_NODES);
  assert.ok(c.truncated >= 1, 'truncation counted (lower bound): ' + c.truncated);
  const stats = {};
  assert.equal(P.visitedCount(over.root, stats), P.MAX_WALK_NODES);
  assert.ok(stats.truncated >= 1);
  /* Invalid roots/children degrade, never throw. */
  assert.equal(P.census(null).nodes, 0);
  assert.equal(P.census(42).invalidSkipped, 1);
  const mixed = node('mixed'); mixed.children.push(null, 'junk', node('ok', { mesh: true }));
  assert.equal(P.census(mixed).nodes, 2);
  assert.equal(P.census(mixed).invalidSkipped, 2);
});

/* ---------------- heavy residency ---------------- */

test('97 heavy: residencyEstimate sane values, cycle/shared/deep bounded', () => {
  const tex = { isTexture: true, image: { width: 64, height: 64 } };
  const mat = { map: tex, uniforms: { u: { value: tex } } };
  const geo = { attributes: { position: { array: new Float32Array(30) } },
    index: { array: new Uint32Array(12) } };
  const mesh = () => ({ isMesh: true, children: [], geometry: geo, material: mat });
  const root = { children: [mesh(), mesh(), { children: [mesh()] }] };
  const est = Heavy.residencyEstimate([root]);
  assert.equal(est.nodes, 5);
  assert.equal(est.meshes, 3);
  assert.equal(est.geometries, 1);
  assert.equal(est.materials, 1);
  assert.equal(est.textures, 1);
  assert.equal(est.geometryMiB, (120 + 48) / 1048576);
  assert.equal(est.truncated + est.sharedSkipped + est.collectionTruncated, 0);
  /* Overlapping roots still count nodes per root (old semantics),
   * resources once. */
  const twice = Heavy.residencyEstimate([root, root]);
  assert.equal(twice.nodes, 10);
  assert.equal(twice.geometries, 1);
  /* Cycle + shared. */
  const a = mesh(), b = { children: [a] };
  a.children.push(b, a);
  const cyc = Heavy.residencyEstimate([b]);
  assert.equal(cyc.nodes, 2);
  assert.equal(cyc.sharedSkipped, 2);
  /* Deep chain. */
  const deep = chain(50000, () => ({ children: [] }));
  assert.equal(Heavy.residencyEstimate([deep.root]).nodes, 50000);
  /* Corrupt material key flood capped + counted. */
  const floodMat = {};
  for (let i = 0; i < 6000; i++) floodMat['k' + i] = tex;
  const flood = Heavy.residencyEstimate([{ isMesh: true, children: [], geometry: geo, material: floodMat }]);
  assert.ok(flood.collectionTruncated >= 6000 - 4096);
  assert.equal(flood.textures, 1);
});

/* ---------------- runtime shadow-depth collector ---------------- */

test('97 runtime: shadowDepthProxies cycle/shared/deep bounded, sane list unchanged', () => {
  const THREE = { VSMShadowMap: 3,
    MeshDepthMaterial: class { constructor() { this.type = 'MeshDepthMaterial'; } } };
  const mesh = (alphaTest = 0) => {
    const o = { isMesh: true, castShadow: true, receiveShadow: true, visible: true,
      children: [], userData: {},
      geometry: { attributes: { position: {}, normal: {}, uv: {} } },
      material: { type: 'MeshStandardMaterial', side: 0, transparent: false, alphaTest, visible: true },
      clone() { return { ...o, children: [], userData: {} }; } };
    return o;
  };
  const sane = { children: [mesh(), mesh(), mesh(0.5)] };
  const proxies = Runtime.shadowDepthProxies(THREE, sane, 2, new Set());
  assert.equal(proxies.length, 2);
  assert.equal(proxies.sharedSkipped, undefined, 'sane result is a plain array');
  assert.equal(proxies.truncated, undefined);
  const a = mesh(), b = { children: [a] };
  a.children.push(b, a);
  const cyc = Runtime.shadowDepthProxies(THREE, b, 2, new Set());
  assert.equal(cyc.length, 1);
  assert.ok(cyc.sharedSkipped >= 2);
  const deep = chain(50000, () => ({ children: [] }));
  deep.tail.children.push(mesh());
  assert.equal(Runtime.shadowDepthProxies(THREE, deep.root, 2, new Set()).length, 1);
});

/* ---------------- flight-recorder census (app.js segment) ---------------- */

function censusHarness(root) {
  const seg = app.slice(app.indexOf('var _frCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  let clock = 1000, stepMs = 0;
  const window = { __textureUploadQueue: () => ({ queuedBytes: 0 }) };
  const ctx = vm.createContext({
    console,
    performance: { now: () => (clock += stepMs) },
    lcSurf: () => ({ lunxRoot: root, importedPad: null }),
    destinationReturnModel: null,
    scene: { children: [], environment: null },
    surfCache: {},
    window,
  });
  vm.runInContext(seg, ctx);
  return { ctx, advance: (ms) => { clock += ms; }, setStep: (ms) => { stepMs = ms; } };
}
const censusLeaf = () => ({ children: [] });

test('97 flight census: sane totals exact, counters zero', () => {
  const root = { children: Array.from({ length: 10 }, censusLeaf) };
  const h = censusHarness(root);
  const c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusNodesByScope.flight, 11);
  assert.equal(c.censusDuplicateNodesSkipped, 0);
  assert.equal(c.censusInvalidNodesSkipped, 0);
  assert.equal(c.censusCollectionTruncated, 0);
  assert.equal(c.censusTruncated, false);
});

test('97 flight census: cycle/shared/diamond terminate, duplicates counted, stack cannot blow up', () => {
  const shared = { children: [censusLeaf(), censusLeaf()] };
  const a = { children: [shared] }, b = { children: [shared] };
  const root = { children: [a, b] };
  shared.children.push(root); /* cycle back to root */
  /* Diamond tower: each level doubles parent references — the old
   * push-then-dedupe walk grew the stack exponentially. */
  let level = { children: [] };
  for (let i = 0; i < 40; i++) level = { children: [level, level] };
  root.children.push(level);
  const h = censusHarness(root);
  const c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, false);
  /* root,a,shared,2 leaves,b + 41 diamond levels */
  assert.equal(c.censusNodesByScope.flight, 6 + 41);
  assert.ok(c.censusDuplicateNodesSkipped >= 40, 'dup counted: ' + c.censusDuplicateNodesSkipped);
});

test('97 flight census: chunk budget trip no longer loses the tripping subtree', () => {
  /* Chain of groups, each with a mesh carrying unique geometry:
   * the old budget check consumed a node then returned, losing
   * everything below it. Chunked total must equal unchunked. */
  const N = 3000;
  let tail = null, root = null;
  for (let i = N - 1; i >= 0; i--) {
    const mesh = { children: [], geometry: {
      attributes: { position: { array: new Float32Array(3) } }, index: null } };
    const group = { children: tail ? [mesh, tail] : [mesh] };
    tail = group; root = group;
  }
  const h = censusHarness(root);
  h.setStep(10); /* budget trips every 512 nodes */
  let c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, true);
  let calls = 0;
  while (c.censusPartial && calls < 100) { c = h.ctx.flightRecorderCensus(); calls++; }
  assert.equal(c.censusPartial, false, 'completed in ' + calls + ' chunks');
  assert.equal(c.censusNodesByScope.flight, N * 2, 'every group+mesh counted');
  assert.equal(c.referencedGeometries, N, 'no geometry lost at chunk boundaries');
  assert.ok(c.censusChunks > 1);
});

test('97 flight census: deep chain + invalid children + collection caps', () => {
  const deep = chain(50000, () => ({ children: [] }));
  deep.root.children[0].children.push(null, 'junk', 42);
  const h = censusHarness(deep.root);
  const c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusNodesByScope.flight, 50000);
  assert.equal(c.censusInvalidNodesSkipped, 3);
});

/* ---------------- scene census (app.js segment) ---------------- */

function sceneCensusHarness(surfRoot) {
  const start = app.indexOf('window.UniverseSceneCensus=function(){');
  const end = app.indexOf('\n};', start) + 3;
  const seg = app.slice(start, end);
  const window = {};
  const cam = { position: { toArray: () => [1, 2, 3] } };
  surfRoot.children.forEach(c => { c.userData = c.userData || {}; c.userData.worldKind = 'surface'; });
  const worldRoot = { name: 'worldRoot', children: surfRoot.children, visible: true };
  const ctx = vm.createContext({
    console, window, surfRoot, destRoot: null, scene: null, worldRoot,
    worldScene: { children: [worldRoot] }, worldCamera: cam,
    surfCamera: cam, destinationCamera: cam, camera: cam,
    surfScene: { children: [surfRoot] }, destinationScene: { children: [] },
    renderer: { info: { render: { calls: 1, triangles: 2 }, memory: { geometries: 3, textures: 4 } } },
    perfState: { fps: 60 },
  });
  vm.runInContext(seg, ctx);
  return window.UniverseSceneCensus;
}
function censusMesh(name, tris, opts = {}) {
  const o = node(name, { mesh: true, visible: opts.visible });
  o.geometry = { index: { count: tris * 3 }, attributes: { position: { count: tris * 3 } } };
  if (opts.instanced) { o.isInstancedMesh = true; o.count = opts.instanced; }
  if (opts.finish) o.userData.v60Finish = opts.finish;
  return o;
}
function oracleSceneCensus(sc) {
  const buckets = {}, total = { meshes: 0, tris: 0, visibleMeshes: 0, visibleTris: 0, instancedMeshes: 0 };
  const detail = { bySub: {}, byKind: {}, byRegion: {}, inCabin: { meshes: 0, tris: 0, visibleTris: 0 }, byAssembly: {} };
  const trisOf = (g) => (!g || !g.attributes || !g.attributes.position) ? 0
    : g.index ? Math.round(g.index.count / 3) : Math.round(g.attributes.position.count / 3);
  const topOf = (o) => { let t = o; while (t.parent && t.parent !== sc) t = t.parent; return t; };
  const subOf = (o) => { let t = o; while (t.parent && t.parent !== sc && t.parent.parent !== sc) t = t.parent; return t; };
  const hasAnc = (o, re) => { let p = o.parent; while (p && p !== sc) { if (re.test(p.name || '')) return true; p = p.parent; } return false; };
  const assemblyOf = (o) => { let p = o; while (p && p !== sc) {
    if (/V26_Booster_visual_ROOT/.test(p.name || '')) return 'booster';
    if (/V26_Upper_stack_visual_ROOT/.test(p.name || '')) return 'upper';
    p = p.parent; } return 'other'; };
  const addTo = (map, key, t, vis, mult) => {
    const e = map[key] || (map[key] = { meshes: 0, tris: 0, visibleMeshes: 0, visibleTris: 0 });
    e.meshes++; e.tris += t * mult;
    if (vis) { e.visibleMeshes++; e.visibleTris += t * mult; }
  };
  (function walk(o) {
    if (o.isMesh || o.isInstancedMesh) {
      const top = topOf(o), key = top === sc ? '(scene-root)' : (top.name || top.type || 'unnamed');
      const b = buckets[key] || (buckets[key] = { meshes: 0, tris: 0, visibleMeshes: 0, visibleTris: 0, instancedMeshes: 0, prefixes: {} });
      const t = trisOf(o.geometry), mult = (o.isInstancedMesh && o.count) ? o.count : 1, tt = t * mult;
      let vis = o.visible, p = o.parent;
      while (vis && p && p !== sc) { vis = p.visible; p = p.parent; }
      b.meshes++; b.tris += tt; if (vis) { b.visibleMeshes++; b.visibleTris += tt; }
      if (o.isInstancedMesh) b.instancedMeshes++;
      total.meshes++; total.tris += tt; if (vis) { total.visibleMeshes++; total.visibleTris += tt; }
      if (o.isInstancedMesh) total.instancedMeshes++;
      const pre = String(o.name || 'unnamed').split('_').slice(0, 2).join('_') || 'unnamed';
      const pr = b.prefixes[pre] || (b.prefixes[pre] = { meshes: 0, tris: 0, visibleTris: 0 });
      pr.meshes++; pr.tris += tt; if (vis) pr.visibleTris += tt;
      const sub = subOf(o);
      addTo(detail.bySub, String((top === sc ? '(root)' : (top.name || '?')) + ' / ' + (sub.name || sub.type || '?')), t, vis, mult);
      const fin = o.userData && o.userData.v60Finish;
      if (fin) { if (fin.kind) addTo(detail.byKind, String(fin.kind), t, vis, mult);
        if (fin.region) addTo(detail.byRegion, String(fin.region), t, vis, mult); }
      addTo(detail.byAssembly, assemblyOf(o), t, vis, mult);
      if (hasAnc(o, /DragonCabin_Interior/)) {
        detail.inCabin.meshes++; detail.inCabin.tris += tt; if (vis) detail.inCabin.visibleTris += tt;
      }
    }
    for (const k of o.children) walk(k);
  })(sc);
  return { buckets, total, detail };
}

test('97 scene census: sane-tree buckets/detail bit-identical to oracle', () => {
  const booster = node('V26_Booster_visual_ROOT').add(
    censusMesh('engine_bell', 100, { finish: { kind: 'bell', region: 'vacuum' } }),
    node('octaweb').add(censusMesh('merlin_pipe', 50, { finish: { kind: 'pipe', region: 'merlin' } })));
  const upper = node('V26_Upper_stack_visual_ROOT').add(
    node('DragonCabin_Interior').add(censusMesh('seat_mesh', 20)),
    censusMesh('capsule_shell', 200),
    node('hiddenGroup', { visible: false }).add(censusMesh('hidden_mesh', 10)),
    censusMesh('instanced_bolts', 5, { instanced: 12 }));
  const rootMesh = censusMesh('root_mesh', 7);
  const sc = node('surfRoot').add(booster, upper);
  rootMesh.parent = sc; sc.children.push(rootMesh);
  const census = sceneCensusHarness(sc);
  const got = census().surface;
  const want = oracleSceneCensus(sc);
  const norm = (v) => JSON.parse(JSON.stringify(v));
  assert.deepEqual(norm(got.buckets), want.buckets);
  assert.deepEqual(norm(got.total), want.total);
  assert.deepEqual(norm(got.detail), want.detail);
  assert.equal(got.truncated + got.sharedSkipped + got.invalidSkipped, 0);
  assert.equal(census().rootsTruncated, 0);
});

test('97 scene census: cycle/shared/deep terminate with counters', () => {
  const shared = censusMesh('shared_mesh', 10);
  const g1 = node('g1').add(shared), g2 = node('g2');
  g2.children.push(shared);
  const sc = node('surfRoot').add(g1, g2);
  g1.children.push(sc); /* cycle */
  const got = sceneCensusHarness(sc)().surface;
  assert.equal(got.total.meshes, 1, 'shared mesh counted once');
  assert.ok(got.sharedSkipped >= 2);
  const deep = chain(50000, (i) => node('d' + i));
  const leaf = censusMesh('deep_leaf', 3);
  leaf.parent = deep.tail; deep.tail.children.push(leaf);
  const sc2 = node('surfRoot').add(deep.root);
  const got2 = sceneCensusHarness(sc2)().surface;
  assert.equal(got2.total.meshes, 1);
  assert.equal(got2.nodesVisited, 50002);
  assert.equal(Object.keys(got2.buckets)[0], 'd0', 'top bucket is depth-1 ancestor');
});

/* ---------------- workload inventory (app.js segment) ---------------- */

test('97 workload inventory: sane categories exact, cycle/shared/deep bounded', () => {
  const start = app.indexOf(' function surfaceWorkloadInventory(){');
  const end = app.indexOf(' function sampleDeviceBenchmark', start);
  /* deep-local-98: inventory now calls the bounded *98 helpers;
   * include their segment so the extracted function resolves. */
  const hStart = app.indexOf('/* deep-local-98: bounded mutation');
  const hEnd = app.indexOf('/* /deep-local-98 render cycle guard */', hStart);
  const seg = app.slice(hStart, hEnd) + app.slice(start, end);
  const mesh = (name, tris, visible = true) => ({
    name, visible, isMesh: true, children: [], layers: { test: () => true },
    frustumCulled: false,
    geometry: { index: { count: tris * 3 }, attributes: { position: { count: tris * 3 } },
      drawRange: { start: 0, count: Infinity } },
  });
  const booster = { name: 'V26_Booster_visual_ROOT', visible: true, children: [mesh('bell', 100)] };
  const pad = { name: 'pad', visible: true, children: [mesh('padMesh', 50), mesh('hiddenMesh', 999, false)] };
  const lunx = { name: 'lunx', visible: true, children: [booster] };
  const surfScene = { name: 'scene', visible: true, children: [pad, lunx] };
  const ctx = vm.createContext({
    console, surfScene, worldScene: surfScene,
    lcSurf: () => ({ importedPad: pad, lunxRoot: lunx, siteGrade: null }),
    worldCamera: { children: [], visible: true, updateMatrixWorld() {}, projectionMatrix: {}, matrixWorldInverse: {}, layers: {}, coordinateSystem: 0 },
    surfCamera: { updateMatrixWorld() {}, projectionMatrix: {}, matrixWorldInverse: {},
      layers: {}, coordinateSystem: 0 },
    THREE: {
      Frustum: class { setFromProjectionMatrix() { return { intersectsObject: () => true }; } },
      Matrix4: class { multiplyMatrices() { return this; } },
    },
  });
  vm.runInContext(seg, ctx);
  const inv = ctx.surfaceWorkloadInventory();
  assert.deepEqual(JSON.parse(JSON.stringify(inv.categories)), {
    'imported pad': { meshes: 1, triangles: 50 },
    booster: { meshes: 1, triangles: 100 },
  });
  assert.equal(inv.truncated + inv.sharedSkipped, 0);
  /* Cycle + shared + invisible-first shared. */
  const sharedMesh = mesh('shared', 10);
  const hiddenParent = { name: 'hp', visible: false, children: [sharedMesh] };
  const visibleParent = { name: 'vp', visible: true, children: [sharedMesh] };
  surfScene.children = [hiddenParent, visibleParent, surfScene];
  const inv2 = ctx.surfaceWorkloadInventory();
  assert.equal(inv2.categories['other surface'].meshes, 1,
    'shared mesh counts via visible path despite invisible first encounter');
  assert.ok(inv2.sharedSkipped >= 1);
});

/* ---------------- freezeObsTree / cloud atlas (app.js segments) ---------------- */

test('97 freezeObsTree + cloud atlas report: cycle/shared/deep bounded', () => {
  const fStart = app.indexOf('function freezeObsNode');
  const fEnd = app.indexOf('(function freezeObservatory()', fStart);
  const ctx = vm.createContext({ console });
  vm.runInContext(app.slice(fStart, fEnd), ctx);
  const mk = (name) => ({ name, children: [], matrixAutoUpdate: true,
    updateMatrix() {}, isLight: false });
  const a = mk('a'), b = mk('b'), c = mk('c');
  a.children.push(b); b.children.push(c, a, b);
  const stats = { truncated: 0, sharedSkipped: 0 };
  assert.equal(ctx.freezeObsTree(a, null, stats), 2, 'b+c frozen once, root excluded');
  assert.equal(b.matrixAutoUpdate, false);
  assert.ok(stats.sharedSkipped >= 2);
  const deep = chain(50000, () => mk('d'));
  assert.equal(ctx.freezeObsTree(deep.root), 49999);
  /* Excluded node not frozen but its children still are. */
  const x = mk('x'), y = mk('y'), z = mk('z');
  x.children.push(y); y.children.push(z);
  assert.equal(ctx.freezeObsTree(x, new Set([y])), 1);
  assert.equal(y.matrixAutoUpdate, true);
  assert.equal(z.matrixAutoUpdate, false);

  const cStart = app.indexOf('window.UniverseCloudAtlas=');
  const cEnd = app.indexOf('\n', cStart);
  const mat = { alphaMap: { image: { width: 4096 } } };
  const cloudMesh = { isMesh: true, visible: true, material: mat, children: [] };
  const earthMesh = { isMesh: true, visible: true, material: {}, children: [cloudMesh] };
  cloudMesh.children.push(earthMesh, cloudMesh);
  const window2 = {};
  const ctx2 = vm.createContext({
    console, window: window2, prepareEarthCloudAtlas: () => {},
    planetRecs: { earth: { clouds: { material: mat } } },
    destinationMeshes: new Map([['earth', { mesh: earthMesh }]]),
    lcSurf: () => ({ continuous: { clouds: { material: mat, visible: true } } }),
    cloudAtlasState: { status: 'test' },
  });
  vm.runInContext(app.slice(cStart, cEnd), ctx2);
  const rep = window2.UniverseCloudAtlas.report();
  assert.equal(rep.actualWidth, 4096); /* 156 one Earth group cloud shell */
  assert.equal(rep.earthGroupWidth, 4096);
  assert.equal(rep.earthGroupVisible, true);
});

/* ---------------- scene-lod classify ---------------- */

class V3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new V3(this.x, this.y, this.z); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  min(v) { this.x = Math.min(this.x, v.x); this.y = Math.min(this.y, v.y); this.z = Math.min(this.z, v.z); return this; }
  max(v) { this.x = Math.max(this.x, v.x); this.y = Math.max(this.y, v.y); this.z = Math.max(this.z, v.z); return this; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  applyMatrix4(m) {
    const e = m.elements, x = this.x, y = this.y, z = this.z;
    this.x = e[0] * x + e[4] * y + e[8] * z + e[12];
    this.y = e[1] * x + e[5] * y + e[9] * z + e[13];
    this.z = e[2] * x + e[6] * y + e[10] * z + e[14];
    return this;
  }
}
class Box3 {
  constructor() { this.min = new V3(Infinity, Infinity, Infinity); this.max = new V3(-Infinity, -Infinity, -Infinity); }
  isEmpty() { return this.max.x < this.min.x; }
  setFromObject(o) {
    const walk = (n) => {
      if (n._bounds) { this.min.min(n._bounds.min); this.max.max(n._bounds.max); }
      for (const c of n.children || []) walk(c);
    };
    walk(o); return this;
  }
  union(b) { this.min.min(b.min); this.max.max(b.max); return this; }
  getCenter(t) { return t.copy(this.min).add(this.max).multiplyScalar(0.5); }
  getSize(t) { return t.copy(this.max).sub(this.min); }
  clone() { const b = new Box3(); b.min.copy(this.min); b.max.copy(this.max); return b; }
}
let lodUid = 0;
function lodObj(name, opts = {}) {
  const o = {
    uuid: 'u' + (++lodUid), name, children: [], parent: null, visible: true,
    userData: opts.userData || {}, position: new V3(),
    matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
    updateWorldMatrix(updateParents) {
      if (updateParents && this.parent) this.parent.updateWorldMatrix(true, false);
      const p = this.parent ? this.parent.matrixWorld.elements : null;
      this.matrixWorld.elements[12] = (p ? p[12] : 0) + this.position.x;
      this.matrixWorld.elements[13] = (p ? p[13] : 0) + this.position.y;
      this.matrixWorld.elements[14] = (p ? p[14] : 0) + this.position.z;
    },
    worldToLocal(v) { return v; },
    localToWorld(v) { return v; },
    add(c) { c.parent = this; this.children.push(c); return this; },
  };
  if (opts.mesh) {
    o.isMesh = true;
    o.geometry = { attributes: { position: { count: 12 } },
      boundingSphere: { center: new V3(), radius: opts.radius ?? 0.05 } };
    o.material = { name: opts.materialName || '' };
    o._bounds = { min: new V3(-0.05, -0.05, -0.05), max: new V3(0.05, 0.05, 0.05) };
    if (opts.finish) o.userData.v60Finish = opts.finish;
  }
  return o;
}

test('97 scene-lod: classify sane sets exact; cyclic/deep graph bounded + reported', () => {
  const api = SceneLOD.createController({ Vector3: V3, Box3 }, { constrained: false });
  const root = lodObj('root');
  const booster = lodObj('V26_Booster_visual_ROOT');
  const upper = lodObj('V26_Upper_stack_visual_ROOT');
  root.add(booster); root.add(upper);
  booster.add(lodObj('merlin_pipe', { mesh: true, finish: { kind: 'pipe', region: 'merlin' } }));
  booster.add(lodObj('detail_bolt', { mesh: true }));
  const cabin = lodObj('DragonCabin_Interior');
  cabin.add(lodObj('seat_mesh', { mesh: true }));
  upper.add(cabin);
  upper.add(lodObj('capsule_detail', { mesh: true }));
  root.add(lodObj('tower_detail', { mesh: true }));
  const pad = lodObj('ImportedPad');
  const fence = lodObj('env_dl_fence_1_2');
  fence.add(lodObj('fence_mesh', { mesh: true }));
  pad.add(fence);
  pad.add(lodObj('pad_detail', { mesh: true }));
  const managed = api.classify({ lunxRoot: root, importedPad: pad });
  assert.equal(managed, 7);
  const rep = api.report();
  assert.deepEqual(rep.sets, { cabin: 1, merlin: 1, site: 1, detail: 4 });
  assert.equal(rep.classifyTruncated, 0);
  assert.equal(rep.classifySharedSkipped, 0);

  /* Cyclic graph: classify terminates, skips counted. */
  const api2 = SceneLOD.createController({ Vector3: V3, Box3 }, { constrained: false });
  const root2 = lodObj('root2');
  const booster2 = lodObj('V26_Booster_visual_ROOT');
  const upper2 = lodObj('V26_Upper_stack_visual_ROOT');
  root2.add(booster2); root2.add(upper2);
  const loop = lodObj('loop');
  loop.add(lodObj('loop_mesh', { mesh: true }));
  booster2.add(loop);
  loop.children.push(booster2, loop);
  const managed2 = api2.classify({ lunxRoot: root2, importedPad: lodObj('pad2') });
  assert.ok(managed2 >= 1);
  assert.ok(api2.report().classifySharedSkipped >= 1);

  /* Deep chain under booster. */
  const api3 = SceneLOD.createController({ Vector3: V3, Box3 }, { constrained: false });
  const root3 = lodObj('root3');
  const booster3 = lodObj('V26_Booster_visual_ROOT');
  const upper3 = lodObj('V26_Upper_stack_visual_ROOT');
  root3.add(booster3); root3.add(upper3);
  let cur = booster3;
  for (let i = 0; i < 50000; i++) { const g = lodObj('g' + i); cur.add(g); cur = g; }
  cur.add(lodObj('deep_mesh', { mesh: true }));
  assert.equal(api3.classify({ lunxRoot: root3, importedPad: lodObj('pad3') }), 1);
});

/* ---------------- scenery-lod scans ---------------- */

test('97 scenery-lod: scan/report bounded on cyclic graph; vehicle scan bounded', () => {
  const T = { Vector3: V3, BufferGeometry: class {}, BufferAttribute: class {} };
  /* eligible() needs a real-shaped geometry; use ineligible meshes
   * so the walk itself is what is proven. */
  const mk = (name) => ({ name, children: [], parent: null, visible: true,
    isMesh: true, userData: {}, geometry: null, material: null });
  const pad = mk('pad'), a = mk('a'), b = mk('b');
  pad.children.push(a); a.parent = pad;
  a.children.push(b); b.parent = a;
  b.children.push(pad, b);
  const lunx = mk('lunx');
  lunx.children.push(lunx);
  const ctl = SceneryLOD.create(T, { importedPad: pad, lunxRoot: lunx });
  ctl.update({ position: new V3(0, 0, 100), fov: 60 }, 844, 'auto', 1000);
  const rep = ctl.report();
  assert.ok(rep.scanSharedSkipped >= 2, 'skips counted: ' + rep.scanSharedSkipped);
  assert.equal(rep.eligible, 0);
  /* Parent cycle in visibility chain. */
  const cyc = mk('cyc'); cyc.parent = cyc;
  assert.equal(SceneryLOD.vehicleEligible({ ...cyc, geometry: null }), false);
});

/* ---------------- launch-cam inspect/anchors ---------------- */

test('97 launch-cam: anchor search + inspect bounded on cyclic graph', () => {
  LaunchCam.reset();
  /* Plain-object graph: cabin anchor inside a cycle. */
  const upper = { name: 'V26_Upper_stack_visual_ROOT', children: [], parent: null, visible: true };
  const cabin = { name: 'Falcon9Crew_DragonCabin_Interior_V4', children: [], parent: upper, visible: true };
  const seatMesh = { name: 'seat', isMesh: true, children: [], parent: cabin, visible: true,
    getWorldPosition(p) { p.x = 1; p.y = 2; p.z = 3; return p; } };
  cabin.children.push(seatMesh);
  upper.children.push(cabin);
  cabin.children.push(upper); /* cycle */
  const root = { name: 'root', children: [upper], parent: null, visible: true };
  upper.parent = root;
  /* cabinAnchors needs THREE boxes; a cyclic cabin subtree must be
   * skipped by boxOf, yielding null anchors instead of hanging. */
  const T = { Vector3: V3, Box3, Matrix4: class { copy() { return this; } invert() { return this; } } };
  const anchors = LaunchCam.cabinAnchors(T, { lunxRoot: root });
  assert.equal(anchors, null, 'cyclic cabin box skipped honestly');
  const dbg = LaunchCam.debug();
  assert.ok(dbg.anchorWalk && dbg.anchorWalk.sharedSkipped >= 1,
    'anchor walk skips reported: ' + JSON.stringify(dbg.anchorWalk));
  LaunchCam.reset();
});

/* ---------------- owner preset untouched ---------------- */

test('97 owner preset exact (untouched by this tranche)', () => {
  assert.match(app, /set\('lcDragonFuel','1683'\)/); /* 219 TLI preset */
  assert.match(app, /kit 1,683 kg \+ 2,562 kg onboard/);
  assert.equal(1683 + 2562, 4245);
  const walk = read('universe-walkthrough.js');
  assert.match(walk, /kit 1,683 kg \(4,245 kg total fuel, 14,732 kg flown\) at Reserve 18/);
  assert.match(walk, /14,732 kg flown/);
  assert.match(app, /lcNumInput\('lcPayload',12519\)/);
});
