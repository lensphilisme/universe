import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-fluid.js';

const F = globalThis.UniverseFluid;
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol,
    `${msg || 'value'}: got ${actual}, expected ${expected} +/- ${tol}`);
/* Deterministic pseudo-random in [-1, 1) so fields are reproducible. */
const rng = (seed) => {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 * 2 - 1; };
};

test('module publishes UniverseFluid with the full API', () => {
  assert.ok(F);
  for (const key of [
    'createFluidSolver', 'solverMemoryBytes', 'ambientPressurePa',
    'prandtlMeyerDeg', 'areaMachRatio', 'plumeExpansion',
    'shockDiamondSpacing', 'shockCellSpacingM', 'plumeRadiusAt',
    'delugeSteamRate', 'opticalDepthAlongRay', 'lightTransmittance',
    'FLUID_WGSL', 'FLUID_GL_VERTEX', 'FLUID_GL_FRAGMENT',
    'FLUID_SHADER_META', 'selectFluidBackend', 'FLUID_QUALITY_TIERS',
    'createAdaptiveQualityController', 'createGpuMemoryBudget',
    'fluidBufferBytes', 'CONTEXT_LOSS_TRANSITIONS',
    'createContextLossStateMachine',
  ]) assert.ok(F[key] !== undefined, `missing ${key}`);
});

/* ---------- pressure projection ---------- */

test('projection: Jacobi reduces divergence RMS >90% (2D random field)', () => {
  const r = rng(42);
  const sol = F.createFluidSolver({ nx: 24, ny: 24 });
  sol.setVelocityField(() => [r() * 2, r() * 2, 0]);
  const before = sol.divergenceStats();
  assert.ok(before.rms > 1, `seeded field should be divergent, rms=${before.rms}`);
  const result = sol.project(100);
  assert.ok(result.divergenceAfter.rms < before.rms * 0.1,
    `rms ${before.rms} -> ${result.divergenceAfter.rms}`);
  assert.ok(result.divergenceAfter.maxAbs < before.maxAbs * 0.1,
    `maxAbs ${before.maxAbs} -> ${result.divergenceAfter.maxAbs}`);
  assert.ok(result.rmsReduction > 0.9);
  /* Walls: normal boundary faces stay zero after projection. */
  for (let j = 0; j < 24; j++) {
    assert.equal(sol.u[sol.uIndex(0, j, 0)], 0);
    assert.equal(sol.u[sol.uIndex(24, j, 0)], 0);
  }
});

test('projection: more Jacobi iterations, less divergence (monotone)', () => {
  const reductions = [20, 60, 200].map((iters) => {
    const r = rng(7);
    const sol = F.createFluidSolver({ nx: 24, ny: 24 });
    sol.setVelocityField(() => [r() * 2, r() * 2, 0]);
    return sol.project(iters).divergenceAfter.rms;
  });
  assert.ok(reductions[0] > reductions[1] && reductions[1] > reductions[2],
    `rms by iterations: ${reductions}`);
});

test('projection: 3D grid (16^3) reduces divergence RMS >95%', () => {
  const r = rng(123);
  const sol = F.createFluidSolver({ nx: 16, ny: 16, nz: 16 });
  assert.equal(sol.dimension, 3);
  sol.setVelocityField(() => [r() * 2, r() * 2, r() * 2]);
  const result = sol.project(60);
  assert.ok(result.rmsReduction > 0.95,
    `3D rms ${result.divergenceBefore.rms} -> ${result.divergenceAfter.rms}`);
});

test('projection: smooth low-frequency divergence is Jacobi-hard (documented)', () => {
  /* Measured behaviour, locked in so the limitation stays visible:
   * a smooth sinusoidal source field on 32x32 loses only ~20% of its
   * divergence RMS in 100 Jacobi iterations. If a future solver
   * (multigrid etc.) beats this, update the bound deliberately. */
  const sol = F.createFluidSolver({ nx: 32, ny: 32 });
  sol.setVelocityField((x, y) => [
    Math.sin(x / 32 * Math.PI) * 2, Math.sin(y / 32 * Math.PI) * 2, 0]);
  const result = sol.project(100);
  assert.ok(result.rmsReduction > 0.05 && result.rmsReduction < 0.5,
    `smooth-field reduction ${result.rmsReduction}`);
});

test('projection: zero field stays zero, mean divergence ~0 with walls', () => {
  const sol = F.createFluidSolver({ nx: 16, ny: 16 });
  const result = sol.project(50);
  assert.equal(result.divergenceAfter.rms, 0);
  assert.equal(sol.maxSpeed(), 0);
  const r = rng(9);
  sol.setVelocityField(() => [r(), r(), 0]);
  sol.project(50);
  near(sol.divergenceStats().mean, 0, 1e-6, 'mean divergence (walls)');
});

/* ---------- advection / forces / step ---------- */

test('advection: density blob centroid moves with uniform flow', () => {
  const sol = F.createFluidSolver({ nx: 32, ny: 16, densityDissipation: 0 });
  sol.setVelocityField(() => [2, 0, 0]);
  sol.setDensityField((x, y) =>
    Math.exp(-((x - 8) ** 2 + (y - 8) ** 2) / 4));
  const centroidX = () => {
    let m = 0, mx = 0;
    for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) {
      const d = sol.density[sol.cellIndex(i, j, 0)];
      m += d; mx += d * (i + 0.5);
    }
    return mx / m;
  };
  const x0 = centroidX();
  sol.advectScalars(0.5); /* 2 units/s * 0.5 s = 1 cell */
  near(centroidX() - x0, 1, 0.35, 'centroid shift');
});

test('buoyancy: hot cells accelerate up, dense cold smoke sags', () => {
  const hot = F.createFluidSolver({ nx: 16, ny: 16, smokeWeight: 0 });
  hot.setTemperatureField((x, y) => Math.exp(-((x - 8) ** 2 + (y - 8) ** 2) / 8) * 3);
  hot.applyBuoyancy(0.1);
  assert.ok(hot.v[hot.vIndex(8, 9, 0)] > 0.1, 'hot centre rises');
  const cold = F.createFluidSolver({ nx: 16, ny: 16, buoyancy: 0, smokeWeight: 1 });
  cold.setDensityField((x, y) => Math.exp(-((x - 8) ** 2 + (y - 8) ** 2) / 8));
  cold.applyBuoyancy(0.1);
  assert.ok(cold.v[cold.vIndex(8, 9, 0)] < 0, 'dense smoke sinks');
});

test('vorticity confinement: no-op on still air, energises a vortex', () => {
  const sol = F.createFluidSolver({ nx: 24, ny: 24, confinement: 2 });
  sol.applyVorticityConfinement(0.05);
  assert.equal(sol.maxSpeed(), 0);
  sol.setVelocityField((x, y) => {
    const fall = Math.exp(-((x - 12) ** 2 + (y - 12) ** 2) / 30);
    return [-(y - 12) * fall, (x - 12) * fall, 0];
  });
  const ke0 = sol.kineticEnergy();
  sol.applyVorticityConfinement(0.05);
  assert.ok(sol.kineticEnergy() > ke0,
    `KE ${ke0} -> ${sol.kineticEnergy()}`);
});

test('step: exhaust source accumulates smoke, stays finite and projected', () => {
  const sol = F.createFluidSolver({ nx: 32, ny: 32 });
  let stats = null;
  for (let i = 0; i < 30; i++) {
    stats = sol.step(1 / 30, { sources: [{
      center: [16, 26, 16], radius: 3, densityRate: 6,
      temperatureRate: 8, velocity: [0, -8, 0], strength: 8,
    }] });
  }
  assert.ok(stats.totalDensity > 5, `density ${stats.totalDensity}`);
  assert.ok(Number.isFinite(stats.maxSpeed) && stats.maxSpeed > 1);
  assert.ok(stats.divergenceAfter.rms < 0.05,
    `post-step divergence rms ${stats.divergenceAfter.rms}`);
  for (const d of sol.density) assert.ok(Number.isFinite(d) && d >= 0);
});

test('injectExhaust: target velocity follows direction and speed', () => {
  const sol = F.createFluidSolver({ nx: 24, ny: 24 });
  sol.injectExhaust({ center: [12, 18, 12], radius: 3, direction: [0, -1, 0],
    speed: 10, densityRate: 0, temperatureRate: 0, strength: 50 }, 0.1);
  const vel = sol.sampleVelocity(12, 18, 12);
  assert.ok(vel[1] < -5, `downward exhaust velocity ${vel[1]}`);
  near(vel[0], 0, 0.5, 'no sideways exhaust');
});

/* ---------- plume / shock diamonds / steam ---------- */

test('ambient pressure: sea level, 11 km, monotone decreasing', () => {
  near(F.ambientPressurePa(0), 101325, 1, 'sea level');
  near(F.ambientPressurePa(11000), 22632, 60, '11 km ISA');
  let prev = Infinity;
  for (const alt of [0, 1000, 5000, 11000, 20000, 50000, 100000]) {
    const p = F.ambientPressurePa(alt);
    assert.ok(p < prev && p >= 0, `pressure at ${alt} m: ${p}`);
    prev = p;
  }
});

test('Prandtl-Meyer and area-Mach known values', () => {
  near(F.prandtlMeyerDeg(1, 1.4), 0, 1e-9, 'nu(1)');
  near(F.prandtlMeyerDeg(2, 1.4), 26.38, 0.05, 'nu(2, gamma 1.4) table value');
  near(F.areaMachRatio(1, 1.4), 1, 1e-9, 'A/A*(1)');
  near(F.areaMachRatio(2, 1.4), 1.6875, 0.001, 'A/A*(2, gamma 1.4) table value');
});

test('plume expansion is monotonic with altitude (sea level to vacuum)', () => {
  let prevAngle = -Infinity, prevRatio = -Infinity, prevDiam = -Infinity;
  for (const alt of [0, 1000, 3000, 5000, 11000, 20000, 35000, 50000, 100000]) {
    const p = F.plumeExpansion({ altitudeM: alt });
    assert.ok(p.expansionHalfAngleDeg >= prevAngle, `angle at ${alt} m`);
    assert.ok(p.expansionRatio >= prevRatio, `ratio at ${alt} m`);
    assert.ok(p.plumeDiameterM >= prevDiam, `diameter at ${alt} m`);
    prevAngle = p.expansionHalfAngleDeg;
    prevRatio = p.expansionRatio;
    prevDiam = p.plumeDiameterM;
  }
  const sea = F.plumeExpansion({ altitudeM: 0 });
  const high = F.plumeExpansion({ altitudeM: 20000 });
  assert.ok(high.expansionHalfAngleDeg > sea.expansionHalfAngleDeg + 10);
  assert.ok(high.expansionRatio > sea.expansionRatio * 3);
  assert.equal(sea.regime, 'overexpanded'); /* default 0.7 atm exit at sea level */
  assert.equal(high.regime, 'underexpanded');
});

test('plume regimes: optimal, separation risk, vacuum caps, no vacuum diamonds', () => {
  const optimal = F.plumeExpansion({ exitPressurePa: 101325, ambientPressurePa: 101325 });
  assert.equal(optimal.regime, 'optimally-expanded');
  near(optimal.expansionRatio, 1, 1e-6, 'optimal expansion ratio');
  near(optimal.expansionHalfAngleDeg, 12, 1e-6, 'optimal half-angle = exit half-angle');
  assert.equal(optimal.shockDiamonds, false);
  assert.equal(optimal.shockDiamondSpacingM, null);

  const separated = F.plumeExpansion({ exitPressurePa: 30000, ambientPressurePa: 101325 });
  assert.equal(separated.regime, 'overexpanded');
  assert.equal(separated.separationRisk, true); /* ratio 0.296 < 0.4 Summerfield */
  assert.ok(separated.expansionRatio < 1, 'overexpanded plume pinches');
  assert.equal(separated.shockDiamonds, true);

  const vacuum = F.plumeExpansion({ ambientPressurePa: 0 });
  assert.equal(vacuum.regime, 'vacuum-expanded');
  assert.equal(vacuum.expansionHalfAngleDeg, 80); /* documented cap */
  assert.equal(vacuum.expansionRatio, 1000);      /* documented cap */
  assert.equal(vacuum.expansionRatioUncapped, Infinity);
  assert.equal(vacuum.shockDiamonds, false);
  assert.equal(vacuum.shockDiamondSpacingM, null);

  /* Near-vacuum (100 km): strength fades out instead of jumping 1 -> 0. */
  const nearVacuum = F.plumeExpansion({ altitudeM: 100000 });
  assert.ok(nearVacuum.shockDiamondStrength < 0.02,
    `100 km strength ${nearVacuum.shockDiamondStrength}`);
});

test('shock-diamond spacing: known value and presence rules', () => {
  /* L = 1.1 * D_jet * sqrt(M_jet^2 - 1); D=2, M=3 -> 1.1*2*sqrt(8). */
  near(F.shockCellSpacingM(2, 3), 1.1 * 2 * Math.sqrt(8), 1e-9, 'cell spacing');
  const over = F.shockDiamondSpacing({ exitPressurePa: 70000, ambientPressurePa: 101325, exitDiameterM: 1 });
  assert.equal(over.present, true);
  assert.ok(over.spacingM > 1 && over.spacingM < 5, `spacing ${over.spacingM} m`);
  assert.equal(F.shockDiamondSpacing({ ambientPressurePa: 0 }).present, false);
  /* Wider nozzle at the same pressures -> proportionally wider spacing. */
  const wide = F.shockDiamondSpacing({ exitPressurePa: 70000, ambientPressurePa: 101325, exitDiameterM: 2 });
  near(wide.spacingM, over.spacingM * 2, 1e-9, 'spacing scales with diameter');
});

test('plume radius grows along the expansion cone', () => {
  const optimal = F.plumeExpansion({ exitPressurePa: 101325, ambientPressurePa: 101325, exitDiameterM: 2 });
  near(F.plumeRadiusAt(optimal, 0), 1, 1e-9, 'radius at exit');
  near(F.plumeRadiusAt(optimal, 10), 1 + Math.tan(12 * Math.PI / 180) * 10, 1e-9,
    'radius 10 m downstream');
  const vacuum = F.plumeExpansion({ ambientPressurePa: 0, exitDiameterM: 2 });
  assert.ok(F.plumeRadiusAt(vacuum, 10) > F.plumeRadiusAt(optimal, 10) * 5);
});

test('deluge steam rate: known values, heat- vs water-limited', () => {
  /* Enthalpy from 20 C: 4186*80 + 2.257e6 = 2,591,880 J/kg, so
   * 2,591,880 W to the water boils exactly 1 kg/s. */
  const heat = F.delugeSteamRate({ waterFlowKgS: 10, heatToWaterW: 2591880, waterTempC: 20 });
  near(heat.enthalpyPerKgJ, 2591880, 1, 'enthalpy per kg');
  near(heat.steamKgS, 1, 1e-9, 'heat-limited steam rate');
  near(heat.unboiledWaterKgS, 9, 1e-9, 'runoff');
  near(heat.steamVolumeRateM3S, 1.673, 1e-9, 'steam volume rate');
  assert.equal(heat.limitingFactor, 'heat');

  const water = F.delugeSteamRate({ waterFlowKgS: 0.5, heatToWaterW: 25918800 });
  near(water.steamKgS, 0.5, 1e-9, 'water-limited steam rate');
  assert.equal(water.limitingFactor, 'water');

  /* Exhaust-power path: 0.5*100*3000^2 = 450 MW; 1% to water = 4.5 MW. */
  const exhaust = F.delugeSteamRate({ waterFlowKgS: 1000,
    exhaustMassFlowKgS: 100, exhaustVelocityMs: 3000, fractionHeatToWater: 0.01 });
  near(exhaust.heatToWaterW, 4.5e6, 1, 'heat to water from exhaust');
  near(exhaust.steamKgS, 4.5e6 / 2591880, 1e-6, 'steam from exhaust heat');

  assert.equal(F.delugeSteamRate({ waterFlowKgS: 0, heatToWaterW: 1e9 }).steamKgS, 0);
  assert.equal(F.delugeSteamRate({ waterFlowKgS: 10 }).steamKgS, 0);
});

/* ---------- self-shadowing ---------- */

test('optical depth: uniform density reproduces Beer-Lambert exactly', () => {
  const density = new Float32Array(10 * 10 * 10).fill(0.5);
  const base = { density, nx: 10, ny: 10, nz: 10, cellSize: 1 };
  near(F.opticalDepthAlongRay({ ...base, origin: [0, 5, 5],
    direction: [1, 0, 0], extinction: 2 }), 2 * 0.5 * 10, 1e-6, 'axial tau');
  near(F.opticalDepthAlongRay({ ...base, origin: [0, 0, 5],
    direction: [1, 1, 0], extinction: 1 }), 0.5 * Math.hypot(10, 10), 1e-5,
    'diagonal tau');
  near(F.lightTransmittance({ ...base, origin: [0, 5, 5],
    direction: [1, 0, 0], extinction: 2 }), Math.exp(-10), 1e-9, 'transmittance');
  assert.equal(F.opticalDepthAlongRay({ ...base, origin: [-5, 20, 5],
    direction: [1, 0, 0] }), 0, 'ray missing the grid');
  assert.equal(F.opticalDepthAlongRay({ ...base, origin: [5, 5, 5],
    direction: [0, 0, 0] }), 0, 'zero direction');
});

test('solver self-shadowing: denser smoke, darker interior', () => {
  const sol = F.createFluidSolver({ nx: 16, ny: 16, nz: 16 });
  sol.setDensityField(() => 0.25);
  /* Centre to top face: 8 units * 0.25 density * extinction 1 = tau 2. */
  near(sol.opticalDepthToLight([8, 8, 8], [0, 1, 0]), 2, 1e-5, 'tau to light');
  near(sol.lightTransmittanceAt([8, 8, 8], [0, 1, 0]), Math.exp(-2), 1e-6,
    'transmittance');
  sol.setDensityField(() => 0);
  assert.equal(sol.lightTransmittanceAt([8, 8, 8], [0, 1, 0]), 1);
});

/* ---------- shaders (structural only; compile is browser QA) ---------- */

function assertBalanced(source, label) {
  for (const [open, close] of [['{', '}'], ['(', ')'], ['[', ']']]) {
    let depth = 0;
    for (const ch of source) {
      if (ch === open) depth++;
      if (ch === close) depth--;
      assert.ok(depth >= 0, `${label}: unbalanced ${open}${close}`);
    }
    assert.equal(depth, 0, `${label}: unbalanced ${open}${close}`);
  }
}

test('WGSL shader: entry points, bindings, structure', () => {
  const wgsl = F.FLUID_WGSL;
  assertBalanced(wgsl, 'WGSL');
  assert.equal((wgsl.match(/@compute/g) || []).length, 5, 'five compute passes');
  for (const entry of F.FLUID_SHADER_META.wgslEntryPoints) {
    assert.ok(wgsl.includes(`fn ${entry}(`), `entry point ${entry}`);
    assert.ok(wgsl.includes('@workgroup_size(4, 4, 4)'), 'workgroup size');
  }
  for (const { binding, name } of F.FLUID_SHADER_META.wgslBindings) {
    assert.ok(wgsl.includes(`@binding(${binding})`), `binding ${binding}`);
    assert.ok(wgsl.includes(name), `binding name ${name}`);
  }
  assert.ok(wgsl.includes('struct Params'));
  for (const field of ['dims', 'misc', 'misc2', 'source', 'sourceVel', 'sourceMisc']) {
    assert.ok(wgsl.includes(`${field}: vec4f`), `params field ${field}`);
  }
  /* `sample` is a WGSL reserved word; the helpers must not use it. */
  assert.ok(!/fn sample\(/.test(wgsl), 'no reserved-word function name');
});

test('WebGL2 fallback shaders: version, sampler3D, uniforms, structure', () => {
  assertBalanced(F.FLUID_GL_VERTEX, 'GL vertex');
  assertBalanced(F.FLUID_GL_FRAGMENT, 'GL fragment');
  assert.ok(F.FLUID_GL_VERTEX.startsWith('#version 300 es'));
  assert.ok(F.FLUID_GL_FRAGMENT.startsWith('#version 300 es'));
  assert.ok(F.FLUID_GL_FRAGMENT.includes('sampler3D'));
  assert.ok(F.FLUID_GL_FRAGMENT.includes('void main()'));
  const combined = F.FLUID_GL_VERTEX + F.FLUID_GL_FRAGMENT;
  for (const uniform of F.FLUID_SHADER_META.glUniforms) {
    assert.ok(combined.includes(uniform), `uniform ${uniform}`);
  }
});

test('backend selector: webgpu > webgl2 > webgl1 > cpu, forced wins', () => {
  assert.equal(F.selectFluidBackend({ webgpu: true, webgl2: true }).backend, 'webgpu-compute');
  assert.equal(F.selectFluidBackend({ webgpu: true }).gridSize, 96);
  assert.equal(F.selectFluidBackend({ webgpu: true, mobile: true }).gridSize, 64);
  assert.equal(F.selectFluidBackend({ webgl2: true }).backend, 'webgl2-raymarch');
  assert.equal(F.selectFluidBackend({ webgl2: true, mobile: true }).gridSize, 24);
  assert.equal(F.selectFluidBackend({ webgl: true }).backend, 'sprite-fallback');
  assert.equal(F.selectFluidBackend({}).backend, 'cpu');
  assert.equal(F.selectFluidBackend({ webgpu: true, forceBackend: 'cpu' }).backend, 'cpu');
  /* Deterministic. */
  assert.deepEqual(F.selectFluidBackend({ webgl2: true }),
    F.selectFluidBackend({ webgl2: true }));
});

/* ---------- performance helpers ---------- */

test('adaptive quality: slow frames step down to the floor, fast step up', () => {
  const ctl = F.createAdaptiveQualityController({});
  assert.equal(ctl.getTier().id, 'balanced');
  const down = [];
  for (let i = 0; i < 600; i++) {
    const r = ctl.update(33);
    if (r.changed) down.push([r.tier.id, r.direction]);
  }
  assert.deepEqual(down, [['mobile', -1], ['compatibility', -1]]);
  assert.equal(ctl.getTier().id, 'compatibility', 'floor reached, no further drops');
  const up = [];
  for (let i = 0; i < 3000; i++) {
    const r = ctl.update(8);
    if (r.changed) up.push([r.tier.id, r.direction]);
  }
  assert.deepEqual(up, [['mobile', 1], ['balanced', 1], ['ultra', 1], ['cinematic', 1]]);
});

test('adaptive quality: hysteresis band holds tier at target frame time', () => {
  const ctl = F.createAdaptiveQualityController({});
  const { downFrameMs, upFrameMs } = ctl.getThresholds();
  assert.ok(upFrameMs < 1000 / 60 && downFrameMs > 1000 / 60, 'dead band straddles target');
  let changes = 0;
  for (let i = 0; i < 1000; i++) if (ctl.update(1000 / 60).changed) changes++;
  assert.equal(changes, 0);
  assert.equal(ctl.getTier().id, 'balanced');
  /* Invalid frame times are ignored, not treated as instant frames. */
  assert.equal(ctl.update(0).changed, false);
  assert.equal(ctl.update(NaN).changed, false);
});

test('adaptive quality: sustain + cooldown prevent oscillation', () => {
  const ctl = F.createAdaptiveQualityController({
    sustainDownMs: 100000, cooldownMs: 100000,
  });
  let changes = 0;
  for (let i = 0; i < 300; i++) if (ctl.update(50).changed) changes++;
  assert.equal(changes, 0, 'sustain window not met -> no step down');
  const named = F.createAdaptiveQualityController({ initialTier: 'ultra' });
  assert.equal(named.getTier().id, 'ultra');
  const capped = F.createAdaptiveQualityController({ maxTierIndex: 2 });
  for (let i = 0; i < 3000; i++) capped.update(4);
  assert.equal(capped.getTier().id, 'balanced', 'max tier cap respected');
});

test('GPU memory budget: allocate, reject over-budget, resize, release', () => {
  const budget = F.createGpuMemoryBudget({ budgetBytes: 1000 });
  assert.equal(budget.allocate('vel', 600).ok, true);
  const rejected = budget.allocate('scal', 500);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, 'over-budget');
  assert.equal(budget.usage().usedBytes, 600, 'rejection leaves state unchanged');
  assert.equal(budget.allocate('vel', 900).ok, true, 'resize by delta');
  assert.equal(budget.usage().usedBytes, 900);
  assert.equal(budget.canAllocate(100), true);
  assert.equal(budget.canAllocate(101), false);
  assert.equal(budget.release('vel'), true);
  assert.equal(budget.release('vel'), false, 'double release reported');
  assert.equal(budget.allocate('scal', 500).ok, true);
  near(budget.usage().fractionUsed, 0.5, 1e-9, 'fraction used');
  assert.equal(budget.allocate('huge', 5000, { force: true }).ok, true);
  assert.equal(budget.usage().overBudget, true);
  budget.releaseAll();
  assert.equal(budget.usage().usedBytes, 0);
});

test('fluid buffer bytes: 76 bytes/cell + params uniform', () => {
  assert.equal(F.fluidBufferBytes(64, 64, 64), 64 ** 3 * 76 + 96);
  assert.equal(F.fluidBufferBytes(32, 32, 32, { textureBytesPerCell: 1 }),
    32 ** 3 * 77 + 96);
  assert.ok(F.solverMemoryBytes(48, 48, 48) > F.solverMemoryBytes(32, 32, 32));
  assert.ok(F.solverMemoryBytes(32, 32, 32) < 4 * 1024 * 1024,
    '32^3 CPU solver under 4 MiB');
});

test('context-loss machine: lost -> rebuilding -> restored -> active', () => {
  const m = F.createContextLossStateMachine({});
  assert.equal(m.getState(), 'active');
  assert.equal(m.isUsable(), true);
  assert.equal(m.beginRebuild(0).changed, false, 'cannot rebuild while active');
  assert.equal(m.onContextLost(10).state, 'lost');
  assert.equal(m.isUsable(), false);
  assert.equal(m.onContextLost(11).changed, false, 'double loss ignored');
  assert.equal(m.beginRebuild(20).state, 'rebuilding');
  assert.equal(m.onRebuildSuccess(30).state, 'restored');
  assert.equal(m.isUsable(), true);
  assert.equal(m.markActive(40).state, 'active');
  assert.deepEqual(m.getCounts(), { lost: 1, restored: 1, attempts: 0 });
  assert.deepEqual(m.getHistory().map((h) => h.to),
    ['lost', 'rebuilding', 'restored', 'active']);
});

test('context-loss machine: retries exhaust to failed, timeout, reset', () => {
  const m = F.createContextLossStateMachine({
    maxRebuildAttempts: 2, rebuildTimeoutMs: 1000,
  });
  m.onContextLost(0);
  m.beginRebuild(10);
  assert.equal(m.onRebuildFailure(20).state, 'lost', 'retry available');
  m.beginRebuild(30);
  assert.equal(m.checkTimeout(500).changed, false, 'within deadline');
  assert.equal(m.checkTimeout(2000).state, 'failed', 'rebuild timed out');
  assert.equal(m.beginRebuild(2010).changed, false, 'failed is terminal');
  assert.equal(m.reset(2020).state, 'active');

  const exhaust = F.createContextLossStateMachine({ maxRebuildAttempts: 1 });
  exhaust.onContextLost(0);
  exhaust.beginRebuild(10);
  assert.equal(exhaust.onRebuildFailure(20).state, 'failed',
    'attempts exhausted on failure');
  /* Transition table agrees with the machine. */
  assert.deepEqual(F.CONTEXT_LOSS_TRANSITIONS.rebuilding,
    ['restored', 'lost', 'failed']);
});

// Exercise the real classic worker protocol without a browser/GPU.
test('fluid worker packs density, ignores old epochs and resets all fields',async()=>{
 const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const messages=[];
 const c=vm.createContext({console,self:{postMessage(m){messages.push(m);}}});c.importScripts=()=>vm.runInContext(readFileSync(new URL('../universe-fluid.js',import.meta.url),'utf8'),c);
 vm.runInContext(readFileSync(new URL('../universe-fluid-worker.js',import.meta.url),'utf8'),c);
 const send=data=>c.self.onmessage({data});send({type:'init',options:{nx:8,ny:8,nz:8,cellSize:2,boundary:'open'}});assert.equal(messages.at(-1).type,'ready');
 send({type:'step',id:1,epoch:0,dt:.1,sources:[{center:[8,8,8],radius:5,densityRate:18}]});assert.ok(messages.at(-1).max>0);assert.equal(messages.at(-1).density.byteLength,512);
 send({type:'reset',epoch:1});const n=messages.length;send({type:'step',id:2,epoch:0,dt:.1,sources:[]});assert.equal(messages.length,n);
 send({type:'step',id:3,epoch:1,dt:.1,sources:[]});assert.equal(messages.at(-1).max,0);assert.equal(messages.at(-1).epoch,1);
});

test('density bounds include faint nonzero voxels and interpolation support',async()=>{const vm=await import('node:vm'),{readFileSync}=await import('node:fs');const window={};vm.runInNewContext(readFileSync(new URL('../lunx-launch.js',import.meta.url),'utf8'),{window});const bounds=window.Lunx.densityBounds,n=16,field=new Uint8Array(n**3);assert.equal(bounds(field,n).occupied,0);field[8+n*(7+n*6)]=255;field[10+n*(7+n*6)]=1;const b=bounds(field,n);assert.equal(b.occupied,2);assert.equal(b.peak,255);assert.equal(b.min.join(','),[6/16,5/16,4/16].join(','));assert.equal(b.max.join(','),[13/16,10/16,9/16].join(','));assert.ok(b.fraction<.1);field.fill(1);assert.equal(bounds(field,n).fraction,1);});
