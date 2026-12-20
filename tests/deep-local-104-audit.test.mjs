// deep-local-104 audit tranche (local only): fluid solver/perf
// helpers, earth-tiles prune walks, cinematic vehicle-mesh scan,
// vehicle-detail finish/photo registry. Each fault reproduced
// before fixing; sane-path goldens bit-identical (captured
// pre-edit from deep-local-103 code).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-fluid.js';
import '../universe-vehicle-detail.js';

const F = globalThis.UniverseFluid;
const V = globalThis.UniverseVehicleDetail;
const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/* ---------- fluid: unbounded allocation / hangs ---------- */

test('fluid grid: huge dimensions throw before allocating, sane grids exact', () => {
  assert.throws(() => F.createFluidSolver({ nx: 100000, ny: 100000 }),
    /Fluid grid too large/);
  assert.throws(() => F.createFluidSolver({ nx: 513, ny: 4 }), RangeError);
  assert.throws(() => F.createFluidSolver({ nx: 128, ny: 128, nz: 128 }),
    RangeError, 'cells cap 2^20');
  const s = F.createFluidSolver({ nx: 16, ny: 16, nz: 16 });
  assert.equal(s.density.length, 4096);
});

test('fluid jacobi iterations capped at 512 (was unbounded hang)', () => {
  const s = F.createFluidSolver({ nx: 8, ny: 8, jacobiIterations: 1e9 });
  assert.equal(s.params.jacobiIterations, 512);
  assert.equal(s.project(1e9).iterations, 512);
  assert.equal(s.project(24).iterations, 24, 'sane count untouched');
});

test('fluid step: negative maxDt idles, string sources do not scan', () => {
  const s = F.createFluidSolver({ nx: 8, ny: 8 });
  assert.equal(s.step(0.05, { maxDt: -1 }).dt, 0, 'was dt=-1 backwards step');
  const r = s.step(0.05, { sources: 'x'.repeat(20000), jacobiIterations: 1 });
  assert.equal(r.dt, 0.05);
  assert.equal(r.totalDensity, 0, 'non-array sources inject nothing');
  const many = Array.from({ length: 500 }, () => ({
    center: [4, 4, 4], radius: 2, densityRate: 1,
  }));
  const capped = F.createFluidSolver({ nx: 8, ny: 8 });
  capped.step(0.05, { sources: many, jacobiIterations: 1 });
  const sixtyFour = F.createFluidSolver({ nx: 8, ny: 8 });
  sixtyFour.step(0.05, { sources: many.slice(0, 64), jacobiIterations: 1 });
  assert.equal(capped.totalDensity(), sixtyFour.totalDensity(),
    'sources beyond 64 shed, first 64 identical');
});

/* ---------- fluid: NaN / fail-open ---------- */

test('fluid sampling: NaN coordinates and NaN cells read 0, not NaN', () => {
  const s = F.createFluidSolver({ nx: 8, ny: 8 });
  assert.deepEqual(s.sampleVelocity(NaN, 0, 0), [0, 0, 0]);
  assert.equal(s.sampleDensity(NaN, NaN, NaN), 0);
  s.density.fill(NaN);
  assert.equal(s.sampleDensity(4, 4, 4), 0);
});

test('optical depth: NaN/negative/mismatched density never poisons tau', () => {
  const ray = (density, nx = 4, ny = 4, nz = 4) => F.opticalDepthAlongRay({
    density, nx, ny, nz, origin: [0, 2, 2], direction: [1, 0, 0],
  });
  assert.equal(ray(new Float32Array(64).fill(NaN)), 0);
  assert.equal(ray(new Float32Array(64).fill(-5)), 0,
    'negative density was tau<0, transmittance ~5e8');
  assert.equal(F.lightTransmittance({
    density: new Float32Array(64).fill(-5), nx: 4, ny: 4, nz: 4,
    origin: [0, 2, 2], direction: [1, 0, 0],
  }), 1);
  assert.equal(ray(new Float32Array(4).fill(1), 100, 100, 100), 0,
    'dims beyond field length was NaN');
  // Sane golden (pre-edit): uniform 0.5, extinction 0.3, path 8 m.
  assert.equal(F.opticalDepthAlongRay({
    density: new Float32Array(64).fill(0.5), nx: 4, ny: 4, nz: 4,
    cellSize: 2, origin: [-1, 4, 4], direction: [1, 0, 0], extinction: 0.3,
  }), 1.2);
});

test('plume helpers: negative spacing / NaN radius fail closed', () => {
  assert.equal(F.shockCellSpacingM(1, 3, -2), 0);
  assert.equal(F.shockCellSpacingM(1.2, 3), 3.7335238046649715, 'golden');
  assert.equal(F.plumeRadiusAt(
    { expansionHalfAngleDeg: NaN, exitDiameterM: 2 }, 10), 1);
  assert.ok(F.plumeRadiusAt(
    { expansionHalfAngleDeg: 100, exitDiameterM: 2 }, 10) > 0,
    'was negative radius');
  assert.equal(F.plumeRadiusAt(F.plumeExpansion({}), 25),
    3.384484118639661, 'golden');
});

/* ---------- fluid: perf helpers ---------- */

test('gpu budget: zero-byte id flood capped, resize still allowed', () => {
  const b = F.createGpuMemoryBudget({ budgetBytes: 1000 });
  let last;
  for (let i = 0; i < 100000; i++) last = b.allocate('id' + i, 0);
  assert.equal(b.usage().allocationCount, 4096, 'was 100000 retained');
  assert.equal(last.ok, false);
  assert.equal(last.reason, 'too-many-allocations');
  assert.equal(b.allocate('id0', 10).ok, true, 'existing id resize allowed');
  assert.equal(b.release('id0'), true);
  assert.equal(b.allocate('fresh', 0).ok, true, 'slot frees on release');
});

test('adaptive controller: null tiers do not throw, table frozen', () => {
  assert.equal(F.createAdaptiveQualityController({ tiers: [null] })
    .getTier().id, 'balanced');
  assert.equal(F.createAdaptiveQualityController({ tiers: 'x' })
    .getTier().id, 'balanced');
  assert.ok(Object.isFrozen(F.FLUID_QUALITY_TIERS));
  assert.ok(Object.isFrozen(F.FLUID_QUALITY_TIERS[0]));
  assert.ok(Object.isFrozen(F.FLUID_SHADER_META));
  assert.ok(Object.isFrozen(F.CONTEXT_LOSS_TRANSITIONS));
  assert.ok(Object.isFrozen(F.CONTEXT_LOSS_TRANSITIONS.lost));
  const c = F.createAdaptiveQualityController({ downFrameMs: -5 });
  assert.ok(c.getThresholds().downFrameMs >= 1, 'dead band not inverted');
});

test('selectFluidBackend does not mutate caller signals', () => {
  const sig = { constrained: true, webgpu: true };
  assert.equal(F.selectFluidBackend(sig).gridSize, 64, 'constrained caps');
  assert.deepEqual(sig, { constrained: true, webgpu: true },
    'was gained mobile:true');
});

test('context machine: attempts capped, retained reasons bounded', () => {
  const m = F.createContextLossStateMachine({ maxRebuildAttempts: 1e9 });
  m.onContextLost(0);
  for (let i = 0; i < 150; i++) { m.beginRebuild(i); m.onRebuildFailure(i); }
  assert.equal(m.getState(), 'failed');
  assert.equal(m.getAttempts(), 100);
  assert.ok(m.getHistory().every((h) => h.reason.length <= 128));
});

test('fluid sane-path goldens bit-identical to deep-local-103', () => {
  const s = F.createFluidSolver({
    nx: 16, ny: 16, nz: 16, cellSize: 2, boundary: 'open',
  });
  s.setDensityField((x, y, z) =>
    Math.exp(-((x - 16) ** 2 + (y - 16) ** 2 + (z - 16) ** 2) / 50));
  s.setVelocityField((x, y) => [Math.sin(y / 5), Math.cos(x / 5), 0]);
  const r = s.step(0.05, {
    sources: [{ center: [16, 8, 16], radius: 6, densityRate: 2,
      temperatureRate: 3, velocity: [0, 4, 0], strength: 4 }],
    jacobiIterations: 24,
  });
  assert.equal(r.divergenceAfter.rms, 0.001198474275000895);
  assert.equal(s.totalDensity(), 245.6580719863839);
  assert.equal(s.maxSpeed(), 1.0163182020187378);
  assert.equal(s.kineticEnergy(), 2223.686522960659);
  assert.deepEqual(s.sampleVelocity(10, 12, 14),
    [0.6412672474980354, -0.4019436240196228, -0.009779014624655247]);
  const p = F.plumeExpansion({ exitMach: 3.2, altitudeM: 20000 });
  assert.equal(p.expansionHalfAngleDeg, 42.007813755176215);
  assert.equal(p.shockDiamondSpacingM, 13.283129385603614);
});

/* ---------- earth tiles prune / settle (source-pinned) ---------- */

test('tile prune walks are each-node-once; settle duration capped', () => {
  const tiles = src('universe-earth-tiles-flight.js');
  assert.match(tiles, /const busyMemo=new Map\(\);/); /* deep-local-105: subtreeBusy memoised postorder supersedes the 104 per-child seen-walk shape; same each-node-once bound */
  assert.match(tiles, /const order=\[\],seenOrder=new Set\(\)/);
  assert.match(tiles, /const stack=\[\.\.\.n\.children\],seenPrune=new Set\(\)/);
  assert.match(tiles, /Math\.min\(60000,ms\)/);
  // Extracted walk equivalence: cyclic graph terminates, sane
  // preorder unchanged.
  const walk = (root) => {
    const st = [root], seen = new Set(), order = [];
    while (st.length) {
      const c = st.pop();
      if (!c || typeof c !== 'object' || seen.has(c)) continue;
      seen.add(c); order.push(c.id);
      for (const k of c.children || []) st.push(k);
    }
    return order;
  };
  const a = { id: 'a', children: [] }, b = { id: 'b', children: [] };
  a.children.push(b); b.children.push(a); // cycle: old walk hung
  assert.deepEqual(walk(a), ['a', 'b']);
  const tree = { id: 1, children: [{ id: 2, children: [] },
    { id: 3, children: [{ id: 4, children: [] }] }] };
  assert.deepEqual(walk(tree), [1, 3, 4, 2], 'sane DFS preorder preserved');
});

/* ---------- cinematic vehicle-mesh memo (source-pinned) ---------- */

test('cinematic apply computes vehicle membership once', () => {
  const cine = src('universe-cinematic.js');
  assert.match(cine, /const vehicleMeshes=new Set\(\)/);
  assert.match(cine, /meshes\.sort\(\(a,b\)=>\(vehicleMeshes\.has\(b\)\?1:0\)-\(vehicleMeshes\.has\(a\)\?1:0\)\)/);
  assert.equal((cine.match(/isVehicleMesh\(/g) || []).length, 2,
    'definition + one membership pass; comparator/loops use the Set');
  // Sort equivalence oracle: memoised comparator, stable order.
  const items = ['p1', 'v1', 'p2', 'v2', 'p3'];
  const veh = new Set(['v1', 'v2']);
  assert.deepEqual([...items].sort((a, b) =>
    (veh.has(b) ? 1 : 0) - (veh.has(a) ? 1 : 0)),
  ['v1', 'v2', 'p1', 'p2', 'p3']);
});

/* ---------- vehicle detail ---------- */

test('roughness variants: exactly 16 for any hash sign/finiteness', () => {
  const maps = { roughnessMap: { clone() {
    return { offset: { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; } },
      needsUpdate: false };
  } } };
  const seen = new Set();
  for (let h = -5000; h < 5000; h++) seen.add(V.roughnessVariant(maps, h));
  seen.add(V.roughnessVariant(maps, NaN));
  seen.add(V.roughnessVariant(maps, Infinity));
  assert.equal(seen.size, 16, 'was 31 for negative h');
  // Sane goldens (pre-edit offsets for h = 0, 1, 15, 16, 12345).
  const maps2 = { roughnessMap: { clone() {
    return { offset: { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; } },
      needsUpdate: false };
  } } };
  assert.deepEqual([0, 1, 15, 16, 12345].map((h) => {
    const t = V.roughnessVariant(maps2, h);
    return t.offset.x + ',' + t.offset.y;
  }), ['0,0.1987891019172553', '0.6148445336008024,0.591321897073663',
    '0.2226680040120361,0.08678102926337034', '0,0.1987891019172553',
    '0.5336008024072216,0.7315842583249244']);
});

test('FINISH frozen; classify tolerates null path', () => {
  assert.ok(Object.isFrozen(V.FINISH));
  assert.ok(Object.isFrozen(V.FINISH.tank));
  assert.equal(V.classify('tank', 'mat', null, 'booster'), 'tank');
});

test('stage1 photo targets replace per mesh, never append on recompile', () => {
  const detail = src('universe-vehicle-detail.js');
  assert.match(detail, /const stage1PhotoTargetByMesh=new WeakMap\(\)/);
  assert.match(detail, /registerStage1PhotoTarget\(o,\{photoTex:/);
  assert.match(detail, /registerStage1PhotoTarget\(o,\{uniforms:shader\.uniforms\}\)/);
  assert.ok(!detail.includes('stage1PhotoTargets.push({'),
    'no direct append sites remain');
  assert.deepEqual(V.stage1PhotoUniforms(), [],
    'no skins compiled in Node — registry still empty');
});
