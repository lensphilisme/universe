/* deep-local-94 perf/residency audit batch (local only, no stamp bump):
 * allocation/refresh elimination with bit-identical decisions.
 *  - scene-LOD: shared ancestors refresh once per scan (was once per
 *    descendant record), pooled wantShow, scalar classify key,
 *    single-loop coldRoots.
 *  - env: scalar shadowCanReach/pointShadowFactor (factor-only form
 *    of eclipseShadow), cached sky tau + 50-degree reference,
 *    inherited body ids no longer throw / NaN.
 *  - env-observation: occluder potentials computed once, stable
 *    insertion sort, no slice.
 *  - orbital-env: cache-hit dot products computed once, no closure.
 *  - labels: labelFade fully-faded early-out before the rect loop.
 *  - surface-passes: module-level addTo, unrolled surface roots.
 *  - lod: boolean hero opts, hero-by-id cached per body state.
 *  - scenery-lod: scratch projection, scalar scan identity,
 *    allocation-free vehicle revision check, scalar pose throttle,
 *    pooled evaluation maps.
 * No quality/threshold/band change anywhere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-env.js';
import '../universe-env-observation.js';
import '../universe-lod.js';

const E = globalThis.UniverseEnv;
const LOD = globalThis.UniverseLOD;
const Labels = createRequire(import.meta.url)('../universe-labels.js');
const SurfacePasses = createRequire(import.meta.url)('../universe-surface-passes.js');
const AU = 149597870.7, RS = 695700;

/* ---------------- env: point shadow factor ---------------- */

function oracleFactor(pointKm, bodies, excludeId) {
  let factor = 1;
  const probe = { centreKm: pointKm, radiusKm: 0 };
  for (const b of bodies) {
    if (b.id === excludeId) continue;
    if (!E.shadowCanReach(b, probe)) continue;
    const f = E.eclipseShadow({
      sunPosition: [0, 0, 0], bodyPosition: b.centreKm,
      spacecraftPosition: pointKm,
      bodyRadius: b.radiusKm, sunRadius: RS,
    }).factor;
    if (f < factor) factor = f;
    if (factor <= 0) break;
  }
  return factor;
}

test('94 env: pointShadowFactor bit-identical to eclipseShadow oracle', () => {
  const earth = { id: 'earth', centreKm: [AU, 0, 0], radiusKm: 6371 };
  const moon = { id: 'moon', centreKm: [AU + 384400, 1000, -2000], radiusKm: 1737 };
  const jupiter = { id: 'jupiter', centreKm: [5.2 * AU, 100000, 0], radiusKm: 69911 };
  const bodies = [earth, moon, jupiter];
  const points = [
    [AU + 6771, 0, 0],            // deep umbra
    [AU + 6771, 6370, 0],         // penumbra edge
    [AU + 6771, 6000, 3000],      // partial
    [AU - 6771, 0, 0],            // sunward: full sun
    [AU, 6771, 0],                // beside the body
    [AU + 100, 0, 0],             // inside the body
    [AU + 384400 + 2000, 1000, -2000], // lunar umbra
    [0, 0, 0],                    // at the Sun
    [AU * 2, AU, -AU / 3],        // far away
  ];
  for (const p of points) {
    assert.equal(E.pointShadowFactor(p, bodies, null),
      oracleFactor(p, bodies, null), `point ${p}`);
    assert.equal(E.pointShadowFactor(p, bodies, 'earth'),
      oracleFactor(p, bodies, 'earth'), `excluded point ${p}`);
  }
  assert.equal(E.pointShadowFactor(points[0], bodies, null), 0);
  assert.equal(E.pointShadowFactor(points[3], bodies, null), 1);
  /* NaN radius: shadowCanReach uses the raw value, eclipseShadow
     falls back via num() — both behaviours preserved exactly. */
  const nanBody = [{ id: 'x', centreKm: [AU, 0, 0], radiusKm: NaN }];
  assert.equal(E.pointShadowFactor([AU + 6771, 0, 0], nanBody, null),
    oracleFactor([AU + 6771, 0, 0], nanBody, null));
  assert.equal(E.pointShadowFactor([AU, 0, 0], [], null), 1);
});

test('94 env: shadowCanReach hand cases unchanged', () => {
  const earth = { id: 'earth', centreKm: [AU, 0, 0], radiusKm: 6371 };
  const behind = { centreKm: [AU + 6771, 0, 0], radiusKm: 0 };
  const sunward = { centreKm: [AU - 6771, 0, 0], radiusKm: 0 };
  const farSide = { centreKm: [AU + 6771, 100000, 0], radiusKm: 0 };
  assert.equal(E.shadowCanReach(earth, behind), true);
  assert.equal(E.shadowCanReach(earth, sunward), false);
  assert.equal(E.shadowCanReach(earth, farSide), false);
  assert.equal(E.shadowCanReach({ centreKm: [0, 0, 0], radiusKm: 1 }, behind), false);
});

/* ---------------- env: sky tint cache ---------------- */

function oracleTint(hDeg, bodyId) {
  const h = Number.isFinite(hDeg) ? hDeg : 45;
  const ref = E.sunTransmittanceRgb(50, bodyId);
  const cur = E.sunTransmittanceRgb(Math.max(h, 0.05), bodyId);
  const ratio = cur.map((c, i) => (ref[i] > 0 ? c / ref[i] : 0));
  const twilight = h >= 0 ? 1 : Math.exp(h / 3.5);
  const mx = Math.max(ratio[0], ratio[1], ratio[2], 1e-9);
  const cl = x => Math.min(1, Math.max(0, x));
  return {
    sun: ratio.map(r => cl(r / mx)),
    sunBrightness: cl(mx * twilight),
    zen: ratio.map(r => cl((0.25 + 0.75 * Math.pow(r, 0.25)) * twilight)),
    hor: ratio.map(r => cl((0.30 + 0.70 * Math.sqrt(r)) * twilight)),
  };
}

test('94 env: skyTintFactors bit-identical, cached ref cannot be poisoned', () => {
  for (const body of ['earth', 'mars', 'titan', 'venus', undefined]) {
    for (const h of [-5, -0.1, 0, 0.05, 2, 10, 20, 50, 90]) {
      assert.deepEqual(E.skyTintFactors(h, body), oracleTint(h, body),
        `${body} @ ${h}`);
    }
  }
  /* Inherited-property ids used to throw (tau.map on the Object
     constructor); they now read as the default atmosphere. */
  assert.deepEqual(E.skyTintFactors(20, 'constructor'),
    E.skyTintFactors(20, 'earth'));
  assert.deepEqual(E.sunTransmittanceRgb(20, 'toString'),
    E.sunTransmittanceRgb(20, 'earth'));
  /* Fresh results: mutating a returned graph/array changes nothing. */
  const a = E.skyTintFactors(20, 'earth');
  a.sun[0] = -99; a.zen.length = 0;
  assert.deepEqual(E.skyTintFactors(20, 'earth'), oracleTint(20, 'earth'));
  const t1 = E.sunTransmittanceRgb(20, 'earth');
  t1[0] = -99;
  assert.notEqual(E.sunTransmittanceRgb(20, 'earth')[0], -99);
  assert.deepEqual(E.sunTransmittanceRgb(-1, 'earth'), [0, 0, 0]);
});

/* ---------------- env-observation: occluder order ---------------- */

test('94 env-obs: occluders sorted by potential, stable ties, capped', () => {
  const target = { id: 'earth', centreKm: [AU, 0, 0], radiusKm: 6371 };
  const mk = (id, dx, dy, r) =>
    ({ id, centreKm: [AU + dx, dy, 0], radiusKm: r });
  /* All sunward of the target so their shadows can reach it. */
  const big = mk('big', -384400, 0, 1737);
  const small = mk('small', -384400, 500, 200);
  const twinA = mk('twinA', -200000, -300, 500);
  const twinB = mk('twinB', -200000, 300, 500);
  const host = mk('host', 0, 0, 6371); // same centre: Infinity potential
  const far = mk('far', 1000000, 900000, 100); // cannot reach
  const out = E.shadowOccludersFor(target,
    [small, far, twinB, big, twinA, host, target], 4);
  assert.deepEqual(out.map(o => o.id), ['host', 'big', 'twinB', 'twinA'],
    'host first, then angular area, ties keep input order, cap 4');
  const all = E.shadowOccludersFor(target, [small, big], 4);
  assert.deepEqual(all.map(o => o.id), ['big', 'small']);
  assert.deepEqual(E.shadowOccludersFor(target, [big, small], 0), []);
  assert.deepEqual(E.shadowOccludersFor(target, [], 4), []);
});

/* ---------------- labels: fade early-out ---------------- */

test('94 labels: labelFade identical across grid incl. rects/edges', () => {
  const rects = [{ l: 300, t: 0, r: 390, b: 844 }, { l: 0, t: 700, r: 120, b: 844 }, null];
  function oracle(ax, ay, halfW, halfH, vw, vh, rectsIn, feather, pad) {
    if (!(vw > 0) || !(vh > 0) || !(halfW >= 0) || !(halfH >= 0)) return 0;
    if (!Number.isFinite(ax) || !Number.isFinite(ay)) return 0;
    const f = feather == null ? 24 : feather, p = pad == null ? 2 : pad;
    const cx = vw >= 2 * halfW ? Math.max(halfW, Math.min(vw - halfW, ax)) : vw / 2;
    const cy = vh >= 2 * halfH ? Math.max(halfH, Math.min(vh - halfH, ay)) : vh / 2;
    let d = Math.min(cx - halfW, vw - cx - halfW, cy - halfH, vh - cy - halfH);
    d = Math.min(d, f - Math.abs(ax - cx), f - Math.abs(ay - cy));
    if (rectsIn) for (const r of rectsIn) {
      if (!r) continue;
      const dx = Math.max(r.l - p - (cx + halfW), (cx - halfW) - (r.r + p));
      const dy = Math.max(r.t - p - (cy + halfH), (cy - halfH) - (r.b + p));
      const rd = (dx < 0 && dy < 0) ? Math.max(dx, dy)
        : Math.sqrt(Math.max(dx, 0) ** 2 + Math.max(dy, 0) ** 2);
      if (rd < d) d = rd;
      if (d <= 0) return 0;
    }
    if (!(f > 0)) return d > 0 ? 1 : 0;
    const t = d / f; if (t <= 0) return 0; if (t >= 1) return 1;
    return t * t * (3 - 2 * t);
  }
  for (const ax of [-500, -40, 0, 30, 100, 195, 320, 390, 600]) {
    for (const ay of [-100, 0, 100, 422, 800, 844, 1000]) {
      for (const [f, p] of [[24, 2], [0, 2], [10, 0], [undefined, undefined]]) {
        assert.equal(Labels.labelFade(ax, ay, 40, 11, 390, 844, rects, f, p),
          oracle(ax, ay, 40, 11, 390, 844, rects, f, p),
          `fade ${ax},${ay} f=${f} p=${p}`);
      }
    }
  }
});

/* ---------------- surface-passes ---------------- */

test('94 surface-passes: duplicate roots listed once, restore exact', () => {
  const node = (name, mask) => ({
    name, visible: true, children: [], parent: null,
    layers: { mask },
  });
  const scene = node('scene', 1);
  const group = node('group', 1);
  const dome = node('dome', 4);
  const bulk = node('bulk', 1);
  group.children = [dome, bulk];
  group.parent = scene;
  scene.children = [group];
  const ctx = {
    scene, group, borrowed: [],
    sky: { dome, stars: dome, sunHalo: null, globeSun: null },
    atmosphereMesh: null,
  };
  /* dome assigned to two sky roles: surface pass hides it once. */
  assert.deepEqual(SurfacePasses.hideList('surface', ctx), [dome]);
  assert.deepEqual(SurfacePasses.hideList('atmosphere', ctx), [bulk]);
  const p = SurfacePasses.prune('atmosphere', ctx);
  assert.equal(bulk.visible, false);
  assert.equal(p.hidden, 1);
  p.restore(); p.restore();
  assert.equal(bulk.visible, true);
});

/* ---------------- lod ---------------- */

test('94 lod: boolean hero opts + hero-by-id cached, flag stays live', () => {
  assert.equal(LOD.bandFor(1000, 1, true), 3);
  assert.equal(LOD.bandFor(1000, 1, false), 0);
  assert.equal(LOD.bandFor(1000, 1, { hero: true }), 3);
  assert.equal(LOD.bandFor(1000, 1, { hero: false }), 0);
  const ctl = LOD.createController({});
  const dragon = { id: 'Dragon', radius: 1, position: { x: 1000, y: 0, z: 0 } };
  const rock = { id: 'rock', radius: 1, position: { x: 1000, y: 0, z: 0 } };
  ctl.update([dragon, rock], { x: 0, y: 0, z: 0 }, 0);
  assert.equal(ctl.state().bodies.Dragon.band, 3, 'hero id, case-insensitive');
  assert.equal(ctl.state().bodies.rock.band, 0);
  rock.hero = true; // live flag still honoured after state exists
  ctl.update([rock], { x: 0, y: 0, z: 0 }, 1000);
  ctl.update([rock], { x: 0, y: 0, z: 0 }, 2000); // hysteresis
  assert.equal(ctl.state().bodies.rock.band, 3);
});

/* ---------------- orbital-env ---------------- */

test('94 orbital-env: cache hit reuses texture, inherited id is null', () => {
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(
    new URL('../universe-orbital-env.js', import.meta.url), 'utf8'), sandbox);
  const api = sandbox.window.UniverseOrbitalEnv;
  let pmremCalls = 0;
  class DataTexture {
    constructor(data, w, h) { this.image = { data, width: w, height: h }; }
  }
  const T = {
    DataTexture, RGBAFormat: 1, UnsignedByteType: 2,
    EquirectangularReflectionMapping: 3, LinearSRGBColorSpace: 4,
    LinearFilter: 5,
    PMREMGenerator: class {
      fromEquirectangular() { pmremCalls++; return { texture: { n: pmremCalls } }; }
    },
  };
  const renderer = {};
  const dir = [0, 0, 1], sun = [0, 0, -1];
  const t1 = api.orbitalEnvironment(T, renderer, 'earth', dir, sun, 0.5, 1);
  assert.ok(t1);
  const t2 = api.orbitalEnvironment(T, renderer, 'earth',
    [0.001, 0, 0.9999995], sun, 0.501, 1.01);
  assert.equal(t2, t1, 'geometry-close hit returns cached texture');
  assert.equal(pmremCalls, 1);
  const t3 = api.orbitalEnvironment(T, renderer, 'earth',
    [1, 0, 0], sun, 0.5, 1);
  assert.notEqual(t3, t1, 'moved geometry regenerates');
  assert.equal(pmremCalls, 2);
  assert.equal(api.orbitalEnvironment(T, renderer, 'constructor', dir, sun, 0.5, 1), null);
  assert.equal(api.orbitalEnvironment(T, renderer, 'earth', dir, sun, 0, 1), null);
});

/* ---------------- scene-LOD ancestor memo ---------------- */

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
  setFromMatrixPosition(m) { const e = m.elements; this.x = e[12]; this.y = e[13]; this.z = e[14]; return this; }
}
/* deep-local-98: bounded *98 helpers compute matrices directly, so fakes
 * carry real matrix/matrixWorld/updateMatrix like THREE objects. */
class M4 {
  constructor() { this.elements = [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; }
  copy(m) { this.elements = m.elements.slice(); return this; }
  multiplyMatrices(a, b) {
    const ae = a.elements, be = b.elements, r = new Array(16);
    for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) {
      let s = 0; for (let k = 0; k < 4; k++) s += ae[k*4+row] * be[c*4+k];
      r[c*4+row] = s;
    }
    this.elements = r; return this;
  }
  invert() { /* affine, orthonormal rotation (fakes never rotate/scale) */
    const e = this.elements;
    const r = [e[0],e[4],e[8],0, e[1],e[5],e[9],0, e[2],e[6],e[10],0, 0,0,0,1];
    r[12] = -(r[0]*e[12] + r[4]*e[13] + r[8]*e[14]);
    r[13] = -(r[1]*e[12] + r[5]*e[13] + r[9]*e[14]);
    r[14] = -(r[2]*e[12] + r[6]*e[13] + r[10]*e[14]);
    this.elements = r; return this;
  }
}
class Box3 {
  constructor() { this.min = new V3(Infinity, Infinity, Infinity); this.max = new V3(-Infinity, -Infinity, -Infinity); }
  isEmpty() { return this.max.x < this.min.x; }
  setFromObject(o) {
    const walk = n => {
      if (n._bounds) { this.min.min(n._bounds.min); this.max.max(n._bounds.max); }
      for (const c of n.children || []) walk(c);
    };
    walk(o);
    return this;
  }
  union(b) { this.min.min(b.min); this.max.max(b.max); return this; }
  getCenter(t) { return t.copy(this.min).add(this.max).multiplyScalar(0.5); }
  getSize(t) { return t.copy(this.max).sub(this.min); }
  clone() { const b = new Box3(); b.min.copy(this.min); b.max.copy(this.max); return b; }
  makeEmpty() { this.min = new V3(Infinity, Infinity, Infinity); this.max = new V3(-Infinity, -Infinity, -Infinity); return this; }
  copy(b) { this.min.copy(b.min); this.max.copy(b.max); return this; }
  expandByPoint(p) { this.min.min(p); this.max.max(p); return this; }
  applyMatrix4(m) {
    const mn = this.min.clone(), mx = this.max.clone();
    this.makeEmpty();
    for (const x of [mn.x, mx.x]) for (const y of [mn.y, mx.y]) for (const z of [mn.z, mx.z])
      this.expandByPoint(new V3(x, y, z).applyMatrix4(m));
    return this;
  }
}
let uid = 0;
function obj(name) {
  return {
    uuid: 'u' + (++uid), name, children: [], parent: null,
    visible: true, userData: {}, position: new V3(),
    matrix: new M4(), matrixWorld: new M4(),
    matrixAutoUpdate: true, matrixWorldAutoUpdate: true, matrixWorldNeedsUpdate: false,
    refreshes: 0,
    /* deep-local-98: bounded helpers call updateMatrix per node;
     * refreshes counts those, same once-per-scan assertion. */
    updateMatrix() {
      this.refreshes++;
      this.matrix.elements = [1,0,0,0,0,1,0,0,0,0,1,0,this.position.x,this.position.y,this.position.z,1];
      this.matrixWorldNeedsUpdate = true;
    },
    worldToLocal(v) { return v; },
    localToWorld(v) { return v; },
    traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
    getObjectByName(n) {
      let hit = null;
      this.traverse(x => { if (!hit && x.name === n) hit = x; });
      return hit;
    },
    add(c) { c.parent = this; this.children.push(c); return this; },
  };
}
function detailMesh(name) {
  const m = obj(name);
  m.isMesh = true;
  m.geometry = {
    attributes: { position: { count: 12 } },
    boundingSphere: { center: new V3(0, 0, 0), radius: 0.05 },
  };
  m.material = { name: '' };
  m._bounds = { min: new V3(-0.05, -0.05, -0.05), max: new V3(0.05, 0.05, 0.05) };
  m.geometry.boundingBox = { min: m._bounds.min.clone(), max: m._bounds.max.clone() };
  return m;
}

test('94 scene-lod: ancestors refresh once per scan, decisions unchanged', () => {
  const SceneLOD = createRequire(import.meta.url)('../universe-scene-lod.js');
  const api = SceneLOD.createController({ Vector3: V3, Box3 }, { constrained: false });
  const root = obj('Scene');
  const booster = obj('V26_Booster_visual_ROOT');
  const upper = obj('V26_Upper_stack_visual_ROOT');
  const group = obj('assembly');
  const sub = obj('subassembly');
  root.add(booster); root.add(upper);
  booster.add(group); group.add(sub);
  const meshes = [];
  for (let i = 0; i < 50; i++) { const m = detailMesh('bolt_' + i); sub.add(m); meshes.push(m); }
  const pad = obj('ImportedPad');
  const L = { lunxRoot: root, importedPad: pad };
  api.classify(L);
  const cam = z => ({ position: new V3(0, 0, z), fov: 60 });

  const resetCounts = () => {
    for (const o of [root, booster, group, sub, ...meshes]) o.refreshes = 0;
  };
  resetCounts();
  api.update(cam(300), 'chase', new V3(), 844, 0);
  assert.ok(meshes.every(m => m.visible === false), 'subpixel detail hidden far');
  /* deep-local-98: box98/worldToLocal98 refresh like real
   * setFromObject/worldToLocal (the old fake Box3 did not), so a
   * shared ancestor may refresh twice per scan — never per record. */
  assert.ok(sub.refreshes >= 1 && sub.refreshes <= 2, 'shared parent not refreshed per record: ' + sub.refreshes);
  assert.ok(group.refreshes >= 1 && group.refreshes <= 2);
  assert.ok(booster.refreshes >= 1 && booster.refreshes <= 2);
  assert.ok(meshes.every(m => m.refreshes >= 1 && m.refreshes <= 2), 'each record refreshes itself');

  resetCounts();
  api.update(cam(2), 'chase', new V3(), 844, 1000);
  assert.ok(meshes.every(m => m.visible === true), 'detail returns near');
  assert.ok(sub.refreshes >= 1 && sub.refreshes <= 2, 'memo is per scan, not sticky');

  /* Ancestor moves between scans: the next scan must see the new
     world position (memo generation rolls), hiding detail again. */
  booster.position.z = 10000;
  api.update(cam(2), 'chase', new V3(), 844, 2000);
  assert.ok(meshes.every(m => m.visible === false),
    'moved ancestor re-gates detail at its new distance');
  api.update(cam(10002), 'chase', new V3(), 844, 3000);
  assert.ok(meshes.every(m => m.visible === true));

  /* coldRoots: single-loop predicate/order preserved. */
  booster.position.z = 10000;
  api.update(cam(2), 'chase', new V3(), 844, 4000);
  const cold = api.coldRoots(4000 + 9000, 8000);
  assert.equal(cold.length, 0, 'detail cold roots are constrained-only');
});

/* ---------------- scenery vehicle revision/pose ---------------- */

test('94 scenery: vehicle revision invalidation + pose throttle intact', async () => {
  const T = await import('../lib/three-r180/build/three.module.js');
  let worker;
  class FakeWorker {
    constructor() { worker = this; }
    postMessage(m) { this.input = m; }
    terminate() { this.terminated = true; }
  }
  const sandbox = {
    window: { UniverseBuild: { versionedUrl: n => n + '?v=test' } },
    console, Worker: FakeWorker, URL,
    location: { href: 'https://example.test/' }, performance,
  };
  vm.createContext(sandbox);
  for (const f of ['lunx-model.js', 'universe-scenery-lod.js']) {
    vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), sandbox);
  }
  const api = sandbox.window.UniverseSceneryLOD;
  const root = new T.Group(), booster = new T.Group();
  const cam = new T.PerspectiveCamera(52, 1, 0.1, 1000);
  booster.name = 'V26_Booster_visual_ROOT';
  root.add(booster);
  const g = new T.SphereGeometry(1, 64, 32); g.clearGroups();
  const o = new T.Mesh(g, new T.MeshStandardMaterial());
  o.position.z = -100;
  booster.add(o);
  /* deep-local-98: evaluation refreshes via bounded helpers, counted
   * in walkStats98.walks instead of booster.updateWorldMatrix calls. */
  const boosterRefreshes = () => api.walkStats98.walks;
  const ctl = api.createVehicle(T, root, true);
  try {
    ctl.prepare(cam, 780, 'auto', 1000);
    assert.equal(ctl.report().pending, true);
    const indices = worker.input.index.slice(0, 3000);
    worker.onmessage({ data: { id: worker.input.id, indices, error: 0.001 } });
    ctl.prepare(cam, 780, 'auto', 1500);
    assert.notEqual(o.geometry, g, 'reduced view applied');
    ctl.restore();
    assert.equal(o.geometry, g);

    /* Pose throttle: same pose inside 300 ms does not re-evaluate. */
    const before = boosterRefreshes();
    ctl.prepare(cam, 780, 'auto', 1600);
    assert.equal(boosterRefreshes(), before, 'static pose skips evaluation');
    cam.position.x = 10; // moved > 1.5 m: re-evaluates
    ctl.prepare(cam, 780, 'auto', 1700);
    assert.ok(boosterRefreshes() > before, 'moved camera re-evaluates');
    ctl.restore();
    cam.position.x = 0;

    /* Attribute version bump invalidates the cached entry: the
       reduced view is dropped and its bytes released. */
    const bytesBefore = ctl.report().bytes;
    assert.ok(bytesBefore > 0);
    g.attributes.position.version++;
    ctl.prepare(cam, 780, 'auto', 3000);
    assert.equal(o.geometry, g, 'stale revision never drawn');
    assert.equal(ctl.report().bytes, 0, 'invalidated entry released');
  } finally {
    ctl.dispose();
  }
});
