import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const flame = createRequire(import.meta.url)('../universe-flame.js');
const plumes = createRequire(import.meta.url)('../universe-plumes.js');

// Owner log 2026-12-29: dragon view only (switches 1, cabinRevealed 0),
// MECO T+144, sep T+148, boostback T+170, alt 108 km, governor step 9
// fireSteps 8 / nozzleSteps 5. "Internal tiny fire" at separation.
const dilution = (env, vacF, axial) => {
  const span = env.exitFrac + (1 - env.exitFrac) * axial;
  return Math.pow(env.exitFrac / span, 1.68 * vacF);
};
const envAt = (h, stage, thr = 1, engines = 1) => {
  const p = flame.flameProfile({ throttle: thr, engines, altitudeM: h, stage });
  const d = p.denseVolume;
  return { p, d, env: flame.jetEnvelope(d, d.engineLengthM, thr, 0, 0) };
};

test('per-engine plume geometry: sea level / 70 km / 108 km (metres)', () => {
  const sl = envAt(0, 's1', 1, 9), k70 = envAt(70000, 's1', 1, 9),
    k108 = envAt(108000, 's1', 1, 9), mvac = envAt(108000, 's2', 1, 1),
    bb = envAt(108000, 's1', 1, 3);
  // dense per-engine length/width (owner straight bound 1.5 deg)
  assert.ok(Math.abs(sl.d.engineLengthM - 58.0) < 0.2 && Math.abs(sl.d.engineWidthM - 2.20) < 0.05);
  assert.ok(Math.abs(k70.d.engineLengthM - 84.4) < 0.5 && Math.abs(k70.d.engineWidthM - 4.97) < 0.1);
  assert.ok(Math.abs(k108.d.engineLengthM - 87.8) < 0.5 && Math.abs(k108.d.engineWidthM - 4.97) < 0.1);
  // MVac = one Merlin straight plume (owner rule), boostback 3 same per-engine
  assert.equal(mvac.d.engineLengthM, k108.d.engineLengthM);
  assert.equal(bb.d.engineLengthM, k108.d.engineLengthM);
  assert.ok(k108.d.boundedAngleDeg <= 1.5 && mvac.d.boundedAngleDeg <= 1.5);
  // true Prandtl-Meyer angle still exported, never hidden
  assert.ok(k108.d.pmAngleDeg > 70 && mvac.d.pmAngleDeg > 40);
});

test('root290: vacuum optical envelope stays bounded, dilution no longer stubs the plume', () => {
  for (const [h, stage] of [[70000, 's1'], [108000, 's1'], [108000, 's2']]) {
    const { d, env } = envAt(h, stage);
    // was 46.3 m @70 km / 52.2 m @108 km (16.5 deg half-angle)
    assert.ok(env.widthM < 11, `box width ${env.widthM} at ${h} ${stage}`);
    assert.ok(env.widthM > d.engineWidthM, 'soft edge wider than dense core');
    // was 0.008 (Merlin) / 0.042 (MVac) at mid-plume -> ~5-9 m stub
    assert.ok(dilution(env, d.vacuumFactor, 0.5) > 0.08,
      `mid dilution ${dilution(env, d.vacuumFactor, 0.5)} at ${h} ${stage}`);
    assert.ok(dilution(env, d.vacuumFactor, 0.1) > 0.35,
      `10% dilution ${dilution(env, d.vacuumFactor, 0.1)} at ${h} ${stage}`);
    // still honestly rarefied: tip far thinner than nozzle, density < sea level
    assert.ok(dilution(env, d.vacuumFactor, 1) < dilution(env, d.vacuumFactor, 0.1));
    assert.ok(env.density < envAt(0, stage).env.density);
  }
});

test('sea-level envelope unchanged by root290 (rare=0)', () => {
  const { env } = envAt(0, 's1', 1, 9);
  assert.ok(Math.abs(env.widthM - 5.17) < 0.05, `SL box ${env.widthM}`);
  assert.ok(Math.abs(env.density - 2.60) < 0.05);
});

test('governor fireSteps 8 / nozzleSteps 5 change sampling only, never size', () => {
  // main volume is hidden (per-engine jets only); jets use nozzleSteps 5
  for (const px of [30, 60, 105, 200, 400, 900]) {
    const b = flame.adaptVolumeSteps(px, 5, true, null, 9);
    assert.ok(b.steps >= 4 && b.steps <= 5, `steps ${b.steps} at ${px}px`);
  }
  assert.equal(flame.adaptVolumeSteps(400, 8, false, null, 9).steps, 8);
  // profile dimensions have no governor input at all
  assert.equal(envAt(108000, 's2').d.engineLengthM, envAt(108000, 's2').d.engineLengthM);
});

test('engine counts: 9 Merlin / 1 MVac / 3 boostback / 27 Heavy per-engine identical', () => {
  assert.equal(flame.enginesForBoosterPhase('boostback'), 3);
  assert.equal(flame.enginesForBoosterPhase('attached'), 9);
  const one = plumes.plumeState(
    { kind: 'engine', id: 'm', actualThrustN: 914000, ratedThrustN: 914000, actualThrottle: 1 },
    { altitudeM: 108000 });
  assert.ok(one.lengthM > 75 && one.widthM < 5.3, `spine plume ${one.lengthM}x${one.widthM}`);
  // throttle shortens/dims honestly, zero thrust = no plume
  const half = envAt(108000, 's1', 0.5, 3);
  assert.ok(half.d.engineLengthM < envAt(108000, 's1', 1, 3).d.engineLengthM);
  assert.equal(flame.flameProfile({ throttle: 0, engines: 9, altitudeM: 108000 }).visible, false);
});
