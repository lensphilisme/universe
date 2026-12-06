import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-gfx.js';

const G = globalThis.UniverseGfx;
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol,
    `${msg || 'value'}: got ${actual}, expected ${expected} +/- ${tol}`);
const luminance = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

test('module publishes UniverseGfx with the full API', () => {
  assert.ok(G);
  for (const key of [
    'QUALITY_MODES', 'autoSelectQuality', 'createAdaptiveResolution',
    'attachContextLossRecovery', 'atmosphereColor', 'cloudDensityAt',
    'acesTonemap', 'adaptExposure', 'createExposureAdapter',
    'gerstnerSample', 'fresnelSchlick', 'oceanSunGlint', 'PBR_PRESETS',
    'makePbrMaterial', 'halton', 'taaJitter', 'createAssetLoader',
    'ATMOSPHERE_GLSL', 'CLOUD_GLSL', 'TONEMAP_GLSL', 'OCEAN_GLSL', 'FXAA_GLSL',
  ]) assert.ok(G[key] !== undefined, `missing ${key}`);
  assert.equal(G.contextLoss.attach, G.attachContextLossRecovery);
});

/* ---------- quality modes ---------- */

test('quality table: five tiers, complete rows, monotonic budgets', () => {
  assert.deepEqual(G.QUALITY_ORDER,
    ['compatibility', 'mobile', 'balanced', 'ultra', 'cinematic']);
  let prev = null;
  for (const id of G.QUALITY_ORDER) {
    const q = G.QUALITY_MODES[id];
    assert.equal(q.id, id);
    for (const field of ['name', 'pixelRatioCap', 'pixelRatioMin', 'cloudSteps',
      'fluidGrid', 'shadowMapSize', 'aaMode', 'anisotropy', 'starCountFactor']) {
      assert.ok(q[field] !== undefined, `${id} missing ${field}`);
    }
    assert.ok(q.pixelRatioMin < q.pixelRatioCap, `${id} ratio bounds`);
    if (prev) {
      assert.ok(q.pixelRatioCap >= prev.pixelRatioCap, `${id} cap order`);
      assert.ok(q.cloudSteps > prev.cloudSteps, `${id} cloud order`);
      assert.ok(q.fluidGrid > prev.fluidGrid, `${id} fluid order`);
      assert.ok(q.shadowMapSize > prev.shadowMapSize, `${id} shadow order`);
      assert.ok(q.starCountFactor > prev.starCountFactor, `${id} star order`);
    }
    prev = q;
  }
  assert.equal(G.QUALITY_MODES.compatibility.aaMode, 'none');
  assert.equal(G.QUALITY_MODES.mobile.aaMode, 'fxaa');
  assert.equal(G.QUALITY_MODES.cinematic.aaMode, 'taa');
  assert.equal(G.getQualityMode('Ultra').id, 'ultra');
  assert.equal(G.getQualityMode('nonsense').id, 'balanced');
});

test('autoSelectQuality: deterministic cases across the range', () => {
  const cases = [
    // High-end desktop with WebGPU -> Cinematic.
    [{ webgpu: true, deviceMemory: 8, hardwareConcurrency: 16, screenPixels: 1920 * 1080 }, 'cinematic'],
    // Strong desktop, no WebGPU signal -> Ultra.
    [{ deviceMemory: 8, hardwareConcurrency: 12, screenPixels: 2560 * 1440 }, 'ultra'],
    // Mid desktop -> Balanced.
    [{ deviceMemory: 4, hardwareConcurrency: 8, screenPixels: 1920 * 1080 }, 'balanced'],
    // No signals at all: neutral defaults, not punished -> Balanced.
    [{}, 'balanced'],
    // Weak desktop driving 4K -> Compatibility.
    [{ deviceMemory: 2, hardwareConcurrency: 2, screenPixels: 3840 * 2160 }, 'compatibility'],
    // Ordinary phone -> Mobile.
    [{ mobile: true, deviceMemory: 4, hardwareConcurrency: 8, screenPixels: 1170 * 2532 }, 'mobile'],
    // Weak phone -> Compatibility.
    [{ mobile: true, deviceMemory: 2, hardwareConcurrency: 8 }, 'compatibility'],
    // Flagship phone is capped at Balanced (thermals, not peak GPU).
    [{ mobile: true, webgpu: true, deviceMemory: 8, hardwareConcurrency: 8 }, 'balanced'],
  ];
  for (const [signals, expected] of cases) {
    assert.equal(G.autoSelectQuality(signals), expected, JSON.stringify(signals));
    // Deterministic: identical signals, identical answer.
    assert.equal(G.autoSelectQuality(signals), G.autoSelectQuality({ ...signals }));
  }
});

/* ---------- adaptive resolution ---------- */

function feed(controller, frameMs, frames) {
  let last = null;
  for (let i = 0; i < frames; i++) last = controller.update(frameMs);
  return last;
}

test('adaptive resolution: steps down under sustained low FPS, bounded by mode min', () => {
  const c = G.createAdaptiveResolution({ mode: 'balanced' });
  assert.equal(c.getPixelRatio(), G.QUALITY_MODES.balanced.pixelRatioCap);
  feed(c, 33, 300); // ~30 fps for ~10 s of simulated time
  assert.ok(c.getPixelRatio() < G.QUALITY_MODES.balanced.pixelRatioCap,
    `ratio should drop, got ${c.getPixelRatio()}`);
  feed(c, 50, 3000); // 20 fps for a long time: floor, never below
  assert.equal(c.getPixelRatio(), G.QUALITY_MODES.balanced.pixelRatioMin);
  assert.ok(c.getFpsEma() < 30);
});

test('adaptive resolution: hysteresis band holds, cooldown blocks instant reversal', () => {
  // ~55 fps sits between the low (~50) and high (~58) thresholds: no change.
  const held = G.createAdaptiveResolution({ mode: 'balanced', initialPixelRatio: 1.2 });
  feed(held, 18, 400);
  assert.equal(held.getPixelRatio(), 1.2);

  // Drive one step down, then go fast: cooldown must block an instant step up.
  const c = G.createAdaptiveResolution({ mode: 'balanced' });
  let result = null;
  for (let i = 0; i < 200 && !(result && result.changed); i++) result = c.update(33);
  assert.ok(result.changed && result.direction === -1, 'expected a step down');
  const afterDown = c.getPixelRatio();
  feed(c, 8, 100); // 800 ms of fast frames, inside the 2000 ms cooldown
  assert.equal(c.getPixelRatio(), afterDown, 'cooldown must hold the ratio');
  feed(c, 8, 400); // now past cooldown + sustain: recovery steps up
  assert.ok(c.getPixelRatio() > afterDown,
    `ratio should recover, got ${c.getPixelRatio()} vs ${afterDown}`);
});

test('adaptive resolution: recovers to mode cap and never past it; bad frames ignored', () => {
  const c = G.createAdaptiveResolution({ mode: 'mobile', initialPixelRatio: 0.6 });
  feed(c, 8, 6000); // sustained fast frames
  assert.equal(c.getPixelRatio(), G.QUALITY_MODES.mobile.pixelRatioCap);
  const before = c.getPixelRatio();
  assert.equal(c.update(0).changed, false);
  assert.equal(c.update(NaN).changed, false);
  assert.equal(c.getPixelRatio(), before);
  // Mode switch re-bounds and clamps.
  c.setMode('compatibility');
  assert.ok(c.getPixelRatio() <= G.QUALITY_MODES.compatibility.pixelRatioCap);
});

/* ---------- context loss ---------- */

function fakeCanvas() {
  const listeners = {};
  return {
    addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
    removeEventListener: (type, fn) => {
      listeners[type] = (listeners[type] || []).filter((f) => f !== fn);
    },
    dispatch: (type, event) => (listeners[type] || []).slice().forEach((f) => f(event)),
  };
}

test('context loss: WebGL lost/restored, preventDefault, detach', () => {
  const canvas = fakeCanvas();
  const events = [];
  const detach = G.attachContextLossRecovery(canvas,
    (info) => events.push(['restore', info.type]),
    { onLost: (info) => events.push(['lost', info.type]) });
  let prevented = false;
  canvas.dispatch('webglcontextlost', { preventDefault: () => { prevented = true; } });
  assert.ok(prevented, 'lost handler must preventDefault to allow restore');
  canvas.dispatch('webglcontextrestored', {});
  assert.deepEqual(events, [['lost', 'webgl'], ['restore', 'webgl']]);
  detach();
  canvas.dispatch('webglcontextrestored', {});
  assert.equal(events.length, 2, 'no callbacks after detach');
});

test('context loss: GPUDevice lost promise pattern', async () => {
  const restored = [];
  const device = { lost: Promise.resolve({ reason: 'unknown', message: 'reset' }) };
  G.attachContextLossRecovery(null, (info) => restored.push(info), { device });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(restored.length, 1);
  assert.equal(restored[0].type, 'webgpu');

  // Intentional destroy is not a loss to recover from.
  const ignored = [];
  G.attachContextLossRecovery(null, (info) => ignored.push(info),
    { device: { lost: Promise.resolve({ reason: 'destroyed' }) } });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(ignored.length, 0);

  // Detach before resolution suppresses the callback.
  let resolveLost;
  const pending = new Promise((r) => { resolveLost = r; });
  const suppressed = [];
  const detach = G.attachContextLossRecovery(null,
    (info) => suppressed.push(info), { deviceLostPromise: pending });
  detach();
  resolveLost({ reason: 'unknown' });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(suppressed.length, 0);
});

/* ---------- atmosphere ---------- */

test('atmosphere: noon blue, sunset red, night dark (ordering)', () => {
  const noonZenith = G.atmosphereColor(60, 0, 0);
  const sunsetZenith = G.atmosphereColor(0, 0, 0);
  const sunsetHorizon = G.atmosphereColor(0, 90, 0);
  const nightZenith = G.atmosphereColor(-18, 0, 0);

  // Noon zenith is blue-dominant; sunset horizon is red-dominant:
  // twilight reddening emerges from wavelength-selective extinction.
  assert.ok(noonZenith[2] > noonZenith[1] && noonZenith[1] > noonZenith[0],
    `noon zenith should be blue: ${noonZenith}`);
  assert.ok(sunsetHorizon[0] > sunsetHorizon[1] && sunsetHorizon[1] > sunsetHorizon[2],
    `sunset horizon should be red: ${sunsetHorizon}`);

  // Brightness ordering at the zenith: noon > sunset > night.
  assert.ok(luminance(noonZenith) > luminance(sunsetZenith));
  assert.ok(luminance(sunsetZenith) > luminance(nightZenith));
  assert.ok(Math.max(...nightZenith) < 0.02, `night near black: ${nightZenith}`);

  // Twilight glow persists below the horizon, still red at the horizon.
  const twilight = G.atmosphereColor(-6, 90, 0);
  assert.ok(twilight[0] > twilight[2] && luminance(twilight) > luminance(nightZenith));

  // Altitude thins the column: darker, deeper blue.
  const high = G.atmosphereColor(60, 0, 10000);
  assert.ok(luminance(high) < luminance(noonZenith));
  assert.ok(high[2] > high[0]);

  // All channels bounded, no NaN anywhere in the sweep.
  for (let elev = -20; elev <= 90; elev += 5) {
    for (let zen = 0; zen <= 95; zen += 5) {
      const c = G.atmosphereColor(elev, zen, 0);
      for (const v of c) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1,
        `elev ${elev} zen ${zen}: ${c}`);
    }
  }
});

test('atmosphere: multiple-scattering term contributes at twilight', () => {
  const d = G.atmosphereColorDetailed(-2, 45, 0);
  assert.ok(d.multipleScatter.some((v) => v > 0), 'MS term present');
  // Direct sun is mostly extinguished at twilight, MS carries the sky.
  assert.ok(d.sunTransmittance[2] < d.sunTransmittance[0],
    'blue extinguished more than red');
  near(G.airmass(0), 1, 0.01, 'zenith airmass');
  assert.ok(G.airmass(90) > 10, 'horizon airmass is long');
});

/* ---------- clouds ---------- */

test('cloud density: bounds, determinism, layer and coverage behaviour', () => {
  let meanLow = 0, meanHigh = 0, n = 0;
  for (let x = -12000; x <= 12000; x += 613) {
    for (let z = -12000; z <= 12000; z += 577) {
      const d = G.cloudDensityAt([x, 2700, z], { coverage: 0.5 });
      assert.ok(d >= 0 && d <= 1, `density in bounds: ${d}`);
      // Deterministic: identical input, identical output.
      assert.equal(d, G.cloudDensityAt([x, 2700, z], { coverage: 0.5 }));
      meanLow += G.cloudDensityAt([x, 2700, z], { coverage: 0.2 });
      meanHigh += G.cloudDensityAt([x, 2700, z], { coverage: 0.9 });
      n++;
    }
  }
  assert.ok(meanHigh / n > meanLow / n, 'more coverage -> more density');
  assert.equal(G.cloudDensityAt([0, 500, 0]), 0, 'below cloud base');
  assert.equal(G.cloudDensityAt([0, 9000, 0]), 0, 'above cloud top');
  assert.equal(G.cloudDensityAt([0, 2700, 0], { coverage: 0 }), 0, 'zero coverage');
  // A different seed gives a different field somewhere.
  let differs = false;
  for (let x = -8000; x <= 8000 && !differs; x += 733) {
    if (G.cloudDensityAt([x, 2700, 0], { seed: 7 }) !==
        G.cloudDensityAt([x, 2700, 0], { seed: 1337 })) differs = true;
  }
  assert.ok(differs, 'seed changes the field');
});

/* ---------- tonemapping / exposure ---------- */

test('ACES tonemap: monotonic, anchored, bounded', () => {
  assert.equal(G.acesTonemap(0), 0);
  let prev = -1;
  for (const x of [0, 0.01, 0.05, 0.18, 0.5, 1, 2, 4, 10, 100]) {
    const y = G.acesTonemap(x);
    // Strictly increasing until the fit saturates at 1 (x >= ~8), then flat.
    assert.ok(y >= prev, `monotonic at ${x}`);
    if (x <= 4) assert.ok(y > prev, `strictly increasing at ${x}`);
    assert.ok(y >= 0 && y <= 1, `bounded at ${x}: ${y}`);
    prev = y;
  }
  assert.ok(G.acesTonemap(100) > 0.99, 'highlights roll toward 1');
  assert.equal(G.acesTonemap(-5), 0, 'negative input clamps');
  const rgb = G.acesTonemap([0.18, 0.5, 2]);
  assert.equal(rgb.length, 3);
  assert.ok(rgb[0] < rgb[1] && rgb[1] < rgb[2]);
});

test('exposure adaptation: dark scene opens up, bright scene stops down', () => {
  const dark = G.createExposureAdapter({ initialExposure: 1 });
  let e = 1;
  for (let i = 0; i < 60; i++) e = dark.update(0.01, 1 / 60);
  assert.ok(e > 2, `dark scene exposure rises: ${e}`);

  const bright = G.createExposureAdapter({ initialExposure: 1 });
  for (let i = 0; i < 180; i++) e = bright.update(10, 1 / 60); // 3 s
  assert.ok(e < 0.2, `bright scene exposure falls: ${e}`);

  // Bounded by min/max, and frame-rate independent: one 1 s step equals
  // ten 0.1 s steps at the same luminance.
  const oneStep = G.adaptExposure(1, 0.01, 1);
  let tenSteps = 1;
  for (let i = 0; i < 10; i++) tenSteps = G.adaptExposure(tenSteps, 0.01, 0.1);
  near(oneStep, tenSteps, 1e-9, 'frame-rate independent adaptation');
  assert.ok(G.adaptExposure(1, 1e-9, 100) <= 16, 'max exposure bound');
  assert.ok(G.adaptExposure(1, 1e9, 100) >= 0.05, 'min exposure bound');
});

/* ---------- ocean ---------- */

test('Gerstner waves: height bounded by summed amplitudes, unit normals', () => {
  const ampSum = G.DEFAULT_WAVES.reduce((s, w) => s + w.amplitude, 0);
  for (let x = -200; x <= 200; x += 17.3) {
    for (let z = -200; z <= 200; z += 19.7) {
      for (const t of [0, 1.5, 7.25]) {
        const s = G.gerstnerSample(x, z, t);
        assert.ok(Math.abs(s.height) <= ampSum + 1e-9,
          `height ${s.height} exceeds amplitude sum ${ampSum}`);
        near(Math.hypot(...s.normal), 1, 1e-9, 'unit normal');
        assert.ok(s.normal[1] > 0, 'normal points up');
        assert.equal(s.displacement[1], s.height);
      }
    }
  }
  // Deterministic, and time actually moves the surface.
  assert.equal(G.gerstnerHeight(3, 7, 1.5), G.gerstnerHeight(3, 7, 1.5));
  assert.notEqual(G.gerstnerHeight(3, 7, 0), G.gerstnerHeight(3, 7, 3));
  // A single wave's height is bounded by its own amplitude.
  const one = [{ direction: [1, 0], amplitude: 0.5, wavelength: 20 }];
  for (let x = 0; x < 40; x += 0.7) {
    assert.ok(Math.abs(G.gerstnerHeight(x, 0, 0, one)) <= 0.5 + 1e-9);
  }
});

test('Fresnel and sun glint: grazing reflects, mirror direction glints', () => {
  near(G.fresnelSchlick(1), 0.02, 1e-9, 'water F0 at normal incidence');
  near(G.fresnelSchlick(0), 1, 1e-9, 'total reflection at grazing');
  assert.ok(G.fresnelSchlick(0.2) > G.fresnelSchlick(0.8));

  const n = [0, 1, 0];
  const sunDir = [Math.SQRT1_2, Math.SQRT1_2, 0];
  const mirrorView = [-Math.SQRT1_2, Math.SQRT1_2, 0];
  const awayView = [0, 1, 0];
  const glint = G.oceanSunGlint(n, mirrorView, sunDir);
  const noGlint = G.oceanSunGlint(n, awayView, sunDir);
  assert.ok(glint[0] > noGlint[0] && glint[0] > 0, 'glint peaks at mirror view');
  for (const v of glint) assert.ok(Number.isFinite(v) && v >= 0);
});

/* ---------- PBR presets ---------- */

test('PBR presets: five spacecraft materials with sane values', () => {
  const names = ['paintedAluminium', 'soot', 'titaniumGridFin', 'solarCell', 'heatShield'];
  for (const name of names) {
    const p = G.PBR_PRESETS[name];
    assert.ok(p, `preset ${name}`);
    assert.ok(p.roughness >= 0 && p.roughness <= 1, `${name} roughness`);
    assert.ok(p.metalness >= 0 && p.metalness <= 1, `${name} metalness`);
    assert.ok(typeof p.rationale === 'string' && p.rationale.length > 0);
  }
  // The physics that must hold: bare titanium is the metal, paint/soot/
  // ablative are dielectrics, soot is the roughest, coverglass glossiest.
  assert.ok(G.PBR_PRESETS.titaniumGridFin.metalness > 0.8);
  assert.ok(G.PBR_PRESETS.paintedAluminium.metalness < 0.2);
  assert.ok(G.PBR_PRESETS.soot.roughness > G.PBR_PRESETS.heatShield.roughness);
  assert.ok(G.PBR_PRESETS.solarCell.roughness < G.PBR_PRESETS.paintedAluminium.roughness);

  // THREE absent -> null, never a throw. Fake THREE -> material built.
  assert.equal(G.makePbrMaterial(null, 'soot'), null);
  assert.equal(G.makePbrMaterial({}, 'soot'), null);
  class FakeStandard { constructor(params) { Object.assign(this, params); } }
  class FakePhysical extends FakeStandard {}
  const fakeTHREE = { MeshStandardMaterial: FakeStandard, MeshPhysicalMaterial: FakePhysical };
  const soot = G.makePbrMaterial(fakeTHREE, 'soot');
  assert.ok(soot instanceof FakeStandard && !(soot instanceof FakePhysical));
  assert.equal(soot.roughness, G.PBR_PRESETS.soot.roughness);
  const cell = G.makePbrMaterial(fakeTHREE, 'solarCell', { roughness: 0.2 });
  assert.ok(cell instanceof FakePhysical, 'clearcoat preset uses physical material');
  assert.equal(cell.roughness, 0.2, 'overrides merge last');
  assert.equal(G.makePbrMaterial(fakeTHREE, 'unobtainium'), null);
});

/* ---------- FXAA / TAA ---------- */

test('Halton sequence and TAA jitter values', () => {
  near(G.halton(1, 2), 0.5, 1e-12);
  near(G.halton(2, 2), 0.25, 1e-12);
  near(G.halton(3, 2), 0.75, 1e-12);
  near(G.halton(4, 2), 0.125, 1e-12);
  near(G.halton(1, 3), 1 / 3, 1e-12);
  near(G.halton(2, 3), 2 / 3, 1e-12);
  near(G.halton(3, 3), 1 / 9, 1e-12);
  const seq = G.taaJitterSequence(16);
  assert.equal(seq.length, 16);
  near(seq[0][0], 0, 1e-12, 'first jitter x centred');
  near(seq[0][1], 1 / 3 - 0.5, 1e-12, 'first jitter y');
  for (const [jx, jy] of seq) {
    assert.ok(jx >= -0.5 && jx < 0.5 && jy >= -0.5 && jy < 0.5,
      `jitter inside pixel: ${jx},${jy}`);
  }
  // No repeats in the first 16 frames: every frame samples a new point.
  assert.equal(new Set(seq.map(([x, y]) => `${x},${y}`)).size, 16);
});

/* ---------- shader strings ---------- */

test('shader strings carry their uniforms and entry points', () => {
  const required = [
    [G.ATMOSPHERE_GLSL, ['uniform vec3 uSunDirection', 'uniform float uCameraAltitude',
      'uniform float uTurbidity', 'varying vec3 vWorldDirection', 'void main()',
      'gfxAtmosphereColor']],
    [G.CLOUD_GLSL, ['uniform int uSteps', 'uniform int uLightSteps',
      'uniform float uCoverage', 'uniform vec3 uCameraPosition',
      'uniform vec3 uSunDirection', 'void main()', 'gfxCloudDensity', 'gfxFbm']],
    [G.TONEMAP_GLSL, ['uniform float uExposure', 'gfxAcesTonemap', 'gfxTonemap']],
    [G.OCEAN_GLSL, ['uniform float uTime', 'uniform vec3 uSunDirection',
      'gfxGerstnerWave', 'gfxFresnelSchlick', 'gfxOceanSunGlint']],
    [G.FXAA_GLSL, ['uniform sampler2D tDiffuse', 'uniform vec2 uTexelSize',
      'varying vec2 vUv', 'void main()']],
  ];
  for (const [src, needles] of required) {
    assert.equal(typeof src, 'string');
    assert.ok(src.length > 200, 'shader is substantive');
    for (const needle of needles) {
      assert.ok(src.includes(needle), `shader missing: ${needle}`);
    }
    // Balanced braces: a cheap structural sanity check.
    assert.equal((src.match(/\{/g) || []).length, (src.match(/\}/g) || []).length);
  }
  assert.equal(G.shaders.cloud, G.CLOUD_GLSL);
  assert.equal(G.shaders.fxaa, G.FXAA_GLSL);
});

/* ---------- progressive loader ---------- */

test('loader: priority order with concurrency 1', async () => {
  const order = [];
  const loader = G.createAssetLoader({
    concurrency: 1,
    autoStart: false,
    fetch: async (url) => { order.push(url); return `data:${url}`; },
  });
  const low = loader.add({ id: 'low', url: 'low.bin', priority: 0 });
  const high = loader.add({ id: 'high', url: 'high.bin', priority: 10 });
  const mid = loader.add({ id: 'mid', url: 'mid.bin', priority: 5 });
  const summary = await loader.start();
  assert.deepEqual(order, ['high.bin', 'mid.bin', 'low.bin']);
  assert.equal(await high, 'data:high.bin');
  assert.equal(await mid, 'data:mid.bin');
  assert.equal(await low, 'data:low.bin');
  assert.equal(summary.completed, 3);
  assert.equal(summary.failed, 0);
  assert.equal(summary.results.high, 'data:high.bin');
});

test('loader: concurrency limit honoured, progress reaches 100%', async () => {
  let active = 0, maxActive = 0;
  const progress = [];
  const loader = G.createAssetLoader({
    concurrency: 2,
    onProgress: (p) => progress.push(p),
    fetch: (url) => new Promise((resolve) => {
      active++;
      maxActive = Math.max(maxActive, active);
      setTimeout(() => { active--; resolve(url); }, 5 + (url.length % 3) * 5);
    }),
  });
  const promises = loader.addAll(
    ['a', 'bb', 'ccc', 'dddd', 'eeeee', 'ffffff'].map((id) => ({ id, url: id })));
  const summary = await loader.drain();
  assert.deepEqual(await Promise.all(promises),
    ['a', 'bb', 'ccc', 'dddd', 'eeeee', 'ffffff']);
  assert.equal(maxActive, 2, 'concurrency limit reached but not exceeded');
  assert.equal(summary.completed, 6);
  const last = progress[progress.length - 1];
  assert.equal(last.fraction, 1);
  assert.equal(last.completed, 6);
  assert.equal(last.total, 6);
});

test('loader: cancellation of queued and active assets, failures do not stall', async () => {
  // Queued cancellation: first asset blocks the single slot.
  let releaseFirst;
  const loader = G.createAssetLoader({
    concurrency: 1,
    fetch: (url) => (url === 'first'
      ? new Promise((r) => { releaseFirst = () => r('first-data'); })
      : Promise.resolve(url)),
  });
  const first = loader.add({ id: 'first', url: 'first' });
  const second = loader.add({ id: 'second', url: 'second' });
  const secondRejected = assert.rejects(second,
    (err) => err.name === 'AbortError');
  assert.equal(loader.cancel('second'), true);
  await secondRejected;
  releaseFirst();
  assert.equal(await first, 'first-data');
  let summary = await loader.drain();
  assert.equal(summary.completed, 1);
  assert.equal(summary.cancelled, 1);

  // Active cancellation frees the slot even if fetch never settles.
  const loader2 = G.createAssetLoader({
    concurrency: 1,
    fetch: (url) => (url === 'hung'
      ? new Promise(() => {})
      : Promise.resolve(url)),
  });
  const hung = loader2.add({ id: 'hung', url: 'hung' });
  const hungRejected = assert.rejects(hung, (err) => err.name === 'AbortError');
  const behind = loader2.add({ id: 'behind', url: 'behind' });
  assert.equal(loader2.cancel('hung'), true);
  await hungRejected;
  assert.equal(await behind, 'behind', 'queue proceeds past cancelled active asset');
  summary = await loader2.drain();
  assert.equal(summary.cancelled, 1);
  assert.equal(summary.completed, 1);

  // A failing asset rejects its own promise; the rest still load.
  const loader3 = G.createAssetLoader({
    concurrency: 2,
    fetch: async (url) => {
      if (url === 'bad') throw new Error('404');
      return url;
    },
  });
  const bad = loader3.add({ id: 'bad', url: 'bad' });
  const good = loader3.add({ id: 'good', url: 'good' });
  await assert.rejects(bad, /404/);
  assert.equal(await good, 'good');
  summary = await loader3.drain();
  assert.equal(summary.failed, 1);
  assert.equal(summary.completed, 1);

  // cancelAll + loadAssets convenience.
  const summary4 = await G.loadAssets(
    [{ id: 'x', url: 'x' }, { id: 'y', url: 'y' }],
    { fetch: async (url) => url.toUpperCase() });
  assert.equal(summary4.completed, 2);
  assert.equal(summary4.results.x, 'X');
});
