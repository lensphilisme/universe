import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-human.js';

const H = globalThis.UniverseHuman;
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol,
    `${msg || 'value'}: got ${actual}, expected ${expected} +/- ${tol}`);

test('module publishes UniverseHuman with cited constants', () => {
  assert.ok(H);
  assert.equal(H.constants.G0, 9.80665);
  assert.equal(H.constants.C_LIGHT, 299792458);
  assert.equal(H.SURFACE_GRAVITY_MS2.moon, 1.62);
  assert.equal(H.SURFACE_GRAVITY_MS2.mars, 3.71);
  assert.equal(H.SUTTON_GRAVES_K.earth, 1.7415e-4);
});

test('load factor: rest is 1 g, free fall is 0 g, thrust adds', () => {
  const g0 = H.constants.G0;
  // At rest on Earth (z-up, gravity vector pointing down).
  near(H.loadFactor({ acceleration: [0, 0, 0], gravity: [0, 0, -g0] }),
       1, 1e-12, 'rest load');
  // Free fall: coordinate acceleration equals gravity.
  near(H.loadFactor({ acceleration: [0, 0, -g0], gravity: [0, 0, -g0] }),
       0, 1e-12, 'free-fall load');
  // Vector form: 2 g upward coordinate acceleration in Earth gravity
  // is felt as 3 g.
  near(H.loadFactor([0, 0, 2 * g0], [0, 0, -g0]), 3, 1e-12, 'thrust load');
  const model = H.gForceModel(
    { acceleration: [0, 0, 3 * g0], gravity: [0, 0, -g0] });
  near(model.gz, 4, 1e-12, 'signed +Gz');
  near(model.loadFactorG, 4, 1e-12, 'load factor');
  assert.equal(model.weightlessnessFactor, 0);
  near(H.weightlessnessFactor(0), 1, 1e-12, 'weightless at 0 g');
  near(H.weightlessnessFactor(0.25), 0.75, 1e-12, 'partial weightlessness');
  near(H.weightlessnessFactor(
    { acceleration: [0, 0, -g0], gravity: [0, 0, -g0] }),
    1, 1e-12, 'free fall is weightless');
});

test('G thresholds: greyout/blackout/G-LOC/redout regimes', () => {
  assert.equal(H.gRegime(1), 'normal');
  assert.equal(H.gRegime(3.9), 'normal');
  assert.equal(H.gRegime(4), 'greyout-risk');
  assert.equal(H.gRegime(4.9), 'greyout-risk');
  assert.equal(H.gRegime(5), 'blackout-risk');
  assert.equal(H.gRegime(6), 'g-loc-risk');
  assert.equal(H.gRegime(-2.5), 'redout-risk');
  assert.equal(H.constants.GREYOUT_ONSET_G, 4);
  assert.equal(H.constants.BLACKOUT_ONSET_G, 5);
});

test('greyout exposure integrates over time and recovers', () => {
  // Sustained sub-threshold load never accumulates dose.
  const calm = H.createGExposureState();
  let r = H.stepGExposure(calm, 3, 60);
  assert.equal(r.greyoutDose, 0);
  assert.equal(r.visionFactor, 1);
  // A brief 6 g spike greys vision partially but does not black out.
  const spike = H.createGExposureState();
  r = H.stepGExposure(spike, 6, 0.2);
  near(r.greyoutFactor, 0.2, 1e-12, 'spike greyout dose');
  assert.ok(r.blackoutFactor < 0.2 && !r.blackout);
  assert.ok(r.visionFactor < 1 && r.visionFactor > 0.5);
  // Sustained 6 g saturates greyout then blackout.
  const sustained = H.createGExposureState();
  r = H.stepGExposure(sustained, 6, 1);
  assert.ok(r.greyout && !r.blackout,
    `after 1 s at 6 g: grey ${r.greyoutFactor}, black ${r.blackoutFactor}`);
  r = H.stepGExposure(sustained, 6, 2);
  assert.ok(r.greyout && r.blackout);
  assert.equal(r.visionFactor, 0);
  // Recovery at 1 g decays the dose exponentially.
  const before = sustained.blackoutDose;
  r = H.stepGExposure(sustained, 1, 3);
  near(r.blackoutDose, before * Math.exp(-1), 1e-9, 'recovery decay');
  assert.ok(r.visionFactor > 0);
});

test('camera shake: zero at rest, grows with dynamic pressure and thrust', () => {
  assert.equal(H.cameraShake({ dynamicPressurePa: 0, thrustFraction: 0 })
    .amplitude, 0);
  const qOnly = H.cameraShake({ dynamicPressurePa: 35000 });
  near(qOnly.amplitude, 0.7, 1e-12, 'reference-q shake');
  const thrustOnly = H.cameraShake({ thrustN: 5e6, maxThrustN: 1e7 });
  near(thrustOnly.amplitude, 0.25, 1e-12, 'half-thrust shake');
  const both = H.cameraShake(
    { dynamicPressurePa: 35000, thrustFraction: 1 });
  assert.equal(both.amplitude, 1); // clamped
  assert.ok(both.amplitudeM > qOnly.amplitudeM);
  assert.ok(both.frequencyHz > qOnly.frequencyHz);
  assert.ok(H.cameraShake({ dynamicPressurePa: 1000 }).amplitude <
            qOnly.amplitude);
});

test('EVA: RCS delta-v budget depletes and clamps', () => {
  const s = H.createEvaState({ deltaVBudgetMs: 1, oxygenKg: 1 });
  H.stepEva(s, 1, { rcsDeltaV: [0.6, 0, 0] });
  near(s.velocity[0], 0.6, 1e-12, 'velocity after puff');
  near(s.position[0], 0.6, 1e-12, 'position after 1 s drift');
  near(s.lastStep.deltaVRemainingMs, 0.4, 1e-12, 'budget remaining');
  // Requesting more than remains applies only what is left.
  H.stepEva(s, 0, { rcsDeltaV: [10, 0, 0] });
  near(s.velocity[0], 1.0, 1e-12, 'clamped puff velocity');
  near(s.deltaVUsedMs, 1, 1e-12, 'budget fully used');
  assert.equal(s.deltaVDepleted, true);
  H.stepEva(s, 0, { rcsDeltaV: [1, 0, 0] });
  near(s.velocity[0], 1.0, 1e-12, 'no delta-v left to apply');
});

test('EVA: oxygen depletes at the consumption rate, pressure then decays', () => {
  const rate = H.constants.EVA_OXYGEN_RATE_KG_S;
  const s = H.createEvaState({ oxygenKg: rate * 100 });
  near(s.suitPressurePa, 29600, 1e-9, 'EMU nominal suit pressure');
  H.stepEva(s, 50, {});
  near(s.oxygenKg, rate * 50, 1e-15, 'half the oxygen used in 50 s');
  near(s.lastStep.oxygenRemainingSeconds, 50, 1e-9, 'oxygen seconds left');
  assert.equal(s.suitPressurePa, s.nominalSuitPressurePa);
  // Double activity burns twice as fast and empties the tank.
  H.stepEva(s, 25, { activityFactor: 2 });
  assert.equal(s.oxygenKg, 0);
  assert.equal(s.oxygenDepleted, true);
  const pressureBefore = s.suitPressurePa;
  H.stepEva(s, 60, {});
  assert.ok(s.suitPressurePa < pressureBefore,
    'suit pressure decays once oxygen is gone');
});

test('EVA: tether clamps position and removes outward velocity', () => {
  const s = H.createEvaState({
    position: [9, 0, 0], velocity: [2, 0, 0],
    tetherLengthM: 10, oxygenKg: 1
  });
  H.stepEva(s, 1, {});
  near(Math.hypot(...s.position), 10, 1e-12, 'held at tether length');
  near(s.velocity[0], 0, 1e-12, 'outward radial velocity removed');
  assert.equal(s.tetherTaut, true);
});

test('jump comparison: Moon 3 m/s takeoff gives 2.78 m and 3.70 s', () => {
  const moon = H.jumpModel(3, 'moon');
  near(moon.jumpHeightM, 2.78, 0.01, 'Moon jump height');
  near(moon.hangTimeS, 3.70, 0.01, 'Moon hang time');
  near(moon.jumpHeightM, 9 / (2 * 1.62), 1e-12, 'v^2/(2g)');
  const cmp = H.jumpWalkComparison({ takeoffVelocityMs: 3 });
  near(cmp.moon.jumpHeightM, 2.78, 0.01, 'comparison Moon height');
  near(cmp.earth.jumpHeightM, 9 / (2 * 9.80665), 1e-12, 'Earth height');
  near(cmp.mars.jumpHeightM, 9 / (2 * 3.71), 1e-12, 'Mars height');
  assert.ok(cmp.moon.hangTimeS > cmp.mars.hangTimeS);
  assert.ok(cmp.mars.hangTimeS > cmp.earth.hangTimeS);
  // Froude walking-speed ratio and pendulum period scale with g.
  near(cmp.moon.walkSpeedRatioToEarth, Math.sqrt(1.62 / 9.80665), 1e-12,
       'Moon walk speed ratio');
  assert.ok(cmp.moon.pendulumPeriodS > cmp.earth.pendulumPeriodS);
  // Caller-supplied gravity values work too.
  const custom = H.jumpWalkComparison(
    { takeoffVelocityMs: 3, gravityByBody: { ceres: 0.27 } });
  near(custom.ceres.jumpHeightM, 9 / (2 * 0.27), 1e-9, 'custom body jump');
});

test('audio delay, Doppler, attenuation, Mach: known values', () => {
  // c at 20 C = sqrt(1.4 * 287.05 * 293.15) = 343.23 m/s.
  near(H.speedOfSoundMs({ temperatureC: 20 }), 343.23, 0.01, 'c at 20 C');
  near(H.speedOfSoundMs(273.15), 331.3, 0.1, 'c at 0 C');
  near(H.delaySeconds(343.23, { temperatureC: 20 }), 1, 0.001,
       'one-second acoustic delay');
  near(H.delaySeconds(686.46, { temperatureC: 20 }), 2, 0.002,
       'delay scales with distance');
  // Closing at c/10 raises pitch by 1/(1 - 0.1) = 1.111...
  const c = H.speedOfSoundMs({ temperatureC: 20 });
  near(H.dopplerFactor({ closingVelocityMs: c / 10, temperatureC: 20 }),
       1.1111, 0.0001, 'approaching Doppler');
  near(H.dopplerFactor({ closingVelocityMs: -c / 10, temperatureC: 20 }),
       1 / 1.1, 0.0001, 'receding Doppler');
  assert.equal(H.dopplerFactor(
    { closingVelocityMs: c, temperatureC: 20 }), null,
    'no ordinary Doppler tone at Mach 1 closing');
  // Spherical spreading: -20 dB per decade of distance.
  near(H.attenuationDb(1), 0, 1e-12, 'reference distance');
  near(H.attenuationDb(10), -20, 1e-12, '10 m attenuation');
  near(H.attenuationDb(100), -40, 1e-12, '100 m attenuation');
  near(H.attenuationDb(100, 10), -20, 1e-12, 'custom reference');
  // Mach with temperature-dependent sound speed.
  near(H.machNumber(c, { temperatureC: 20 }), 1, 1e-12, 'Mach 1 at c');
  assert.ok(H.machNumber(340, { temperatureC: -50 }) >
            H.machNumber(340, { temperatureC: 20 }),
    'same speed is higher Mach in colder air');
  // Comms delay: Earth-Moon mean distance at light speed.
  near(H.commsDelaySeconds(384400000), 1.282, 0.001, 'Earth-Moon comms');
});

test('vacuum silence: exterior silent, interior structure-borne only', () => {
  const exterior = H.spatialAudioModel(
    { mode: 'exterior', vacuum: true, distanceM: 10 });
  assert.equal(exterior.exteriorSilent, true);
  assert.equal(exterior.audible, false);
  assert.equal(exterior.gainLinear, 0);
  assert.equal(exterior.delaySeconds, null);
  // Near-zero ambient pressure is also vacuum for the exterior path.
  assert.equal(H.spatialAudioModel(
    { mode: 'exterior', pressurePa: 0, distanceM: 10 }).audible, false);
  const interior = H.spatialAudioModel(
    { mode: 'interior', vacuum: true, distanceM: 10 });
  assert.equal(interior.exteriorGainLinear, 0);
  assert.ok(interior.structureBorneGainLinear > 0);
  assert.equal(interior.audible, true);
  // In air the exterior path carries sound with delay and attenuation.
  const air = H.spatialAudioModel(
    { mode: 'exterior', pressurePa: 101325, distanceM: 343.23,
      temperatureC: 20, closingVelocityMs: 34.323 });
  assert.equal(air.audible, true);
  near(air.delaySeconds, 1, 0.001, 'airborne delay');
  near(air.dopplerFactor, 1.1111, 0.001, 'airborne Doppler');
  near(air.attenuationDb, -20 * Math.log10(343.23), 1e-9, 'air attenuation');
});

test('sonic boom triggers once on upward Mach-1 crossing', () => {
  assert.equal(H.sonicBoomCrossed(0.9, 1.0), true);
  assert.equal(H.sonicBoomCrossed(1.1, 1.2), false);
  assert.equal(H.sonicBoomCrossed(1.1, 0.9), false);
  const detector = H.createSonicBoomDetector();
  assert.equal(detector.step({ mach: 0.9 }).triggered, false);
  const boom = detector.step(
    { mach: 1.05, distanceM: 343.23, temperatureC: 20, timeS: 10 });
  assert.equal(boom.triggered, true);
  near(boom.arrivalTimeS, 11, 0.001, 'boom arrival after acoustic delay');
  assert.equal(detector.step({ mach: 1.2 }).triggered, false,
    'no retrigger while supersonic');
  detector.step({ mach: 0.8 }); // re-arm below hysteresis
  assert.equal(detector.step({ mach: 1.01 }).triggered, true);
});

test('audio engine is lazy and safe without Web Audio (Node)', () => {
  const engine = H.createSpatialAudioEngine({});
  assert.equal(engine.isInitialised(), false);
  assert.equal(engine.initOnUserGesture(), false);
  assert.equal(engine.isInitialised(), false);
  assert.equal(engine.playSonicBoom({ distanceM: 100 }), false);
  const model = engine.updateEngineRumble(
    { throttle: 1, mode: 'exterior', vacuum: true, distanceM: 10 });
  assert.equal(model.exteriorSilent, true);
  assert.equal(model.gainLinear, 0);
  near(engine.setMasterVolume(0.5), 0.5, 1e-12, 'master volume');
  engine.dispose();
});

test('weather: fake fetch parses to SI, cloud fraction mapped', async () => {
  let requestedUrl = null;
  const fakeFetch = async (url) => {
    requestedUrl = url;
    return {
      ok: true,
      json: async () => ({
        latitude: 30.33,
        longitude: -81.66,
        current: {
          time: '2026-12-06T12:00',
          temperature_2m: 20,
          wind_speed_10m: 36,
          wind_direction_10m: 90,
          cloud_cover: 40,
          pressure_msl: 1013.25
        }
      })
    };
  };
  const w = await H.fetchOpenMeteo(30.33, -81.66, fakeFetch);
  assert.ok(requestedUrl.startsWith(
    'https://api.open-meteo.com/v1/forecast?latitude=30.33&longitude=-81.66'));
  assert.ok(requestedUrl.includes(
    'current=temperature_2m,wind_speed_10m,wind_direction_10m,' +
    'cloud_cover,pressure_msl'));
  near(w.temperatureK, 293.15, 1e-12, 'temperature K');
  near(w.temperatureC, 20, 1e-12, 'temperature C');
  near(w.windSpeedMs, 10, 1e-12, '36 km/h is 10 m/s');
  assert.equal(w.windDirectionDeg, 90);
  near(w.cloudFraction, 0.4, 1e-12, 'cloud fraction');
  near(w.pressurePa, 101325, 1e-9, 'hPa to Pa');
  assert.equal(w.observedAt, '2026-12-06T12:00');
  near(H.cloudCoverToFraction(40), 0.4, 1e-12, 'cover to fraction');
  near(H.cloudCoverToFraction(150), 1, 1e-12, 'cover clamped');
  near(H.cloudFractionToCoverPercent(0.4), 40, 1e-12, 'fraction to cover');
});

test('weather: failure, HTTP error, bad payload and timeout return null',
  async () => {
    assert.equal(await H.fetchOpenMeteo(0, 0,
      async () => { throw new Error('network down'); }), null);
    assert.equal(await H.fetchOpenMeteo(0, 0,
      async () => ({ ok: false, json: async () => ({}) })), null);
    assert.equal(await H.fetchOpenMeteo(0, 0,
      async () => ({ ok: true, json: async () => ({ current: {} }) })),
      null);
    assert.equal(await H.fetchOpenMeteo(0, 0,
      async () => ({ ok: true, json: async () => null })), null);
    // A fetch that never resolves loses to the timeout.
    assert.equal(await H.fetchOpenMeteo(0, 0,
      () => new Promise(() => {}), { timeoutMs: 20 }), null);
    // Invalid coordinates never reach the network.
    let called = false;
    assert.equal(await H.fetchOpenMeteo(91, 0,
      async () => { called = true; }), null);
    assert.equal(called, false);
    assert.equal(H.parseOpenMeteo(null), null);
    assert.equal(H.parseOpenMeteo({ current: { temperature_2m: 20 } }), null);
  });

test('orbital invariants: circular-orbit energy and angular momentum', () => {
  const mu = H.constants.MU_EARTH;
  const r = 6771000; // 400 km altitude over 6,371 km Earth radius
  const v = Math.sqrt(mu / r);
  const inv = H.orbitalInvariants(
    { position: [r, 0, 0], velocity: [0, v, 0] }, mu);
  // Circular orbit: epsilon = -mu/(2r), h = r v along +Z.
  near(inv.specificEnergyJPerKg, -mu / (2 * r), 1e-6, 'circular energy');
  near(inv.angularMomentumMagnitude, r * v, 1e-3, '|h| = r v');
  near(inv.angularMomentum[2], r * v, 1e-3, 'h direction');
  near(inv.semiMajorAxisM, r, 1e-6, 'semi-major axis equals radius');
  near(H.specificOrbitalEnergy([r, 0, 0], [0, v, 0], mu),
       -mu / (2 * r), 1e-6, 'energy from vectors');
  assert.deepEqual(
    H.specificAngularMomentum([r, 0, 0], [0, v, 0]).map(Math.round),
    [0, 0, Math.round(r * v)]);
});

test('conservation drift is zero on exact circular-orbit samples', () => {
  const mu = H.constants.MU_EARTH;
  const r = 6771000;
  const v = Math.sqrt(mu / r);
  const samples = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * Math.PI;
    samples.push({
      position: [r * Math.cos(a), r * Math.sin(a), 0],
      velocity: [-v * Math.sin(a), v * Math.cos(a), 0]
    });
  }
  const drift = H.conservationDrift(samples, mu,
    { energyRelTol: 1e-9, angularMomentumRelTol: 1e-9 });
  assert.equal(drift.sampleCount, 16);
  assert.ok(drift.maxEnergyDriftRel < 1e-12,
    `energy drift ${drift.maxEnergyDriftRel}`);
  assert.ok(drift.maxAngularMomentumDriftRel < 1e-12,
    `h drift ${drift.maxAngularMomentumDriftRel}`);
  assert.equal(drift.conserved, true);
  // A perturbed sample is caught, and without tolerances drift is
  // reported but not judged.
  const perturbed = samples.concat([{
    position: [r, 0, 0], velocity: [0, v * 1.01, 0]
  }]);
  const bad = H.conservationDrift(perturbed, mu,
    { energyRelTol: 1e-9, angularMomentumRelTol: 1e-9 });
  assert.equal(bad.conserved, false);
  assert.ok(bad.maxEnergyDriftRel > 0.001);
  assert.equal(H.conservationDrift(samples, mu).conserved, null);
  assert.equal(H.conservationDrift([], mu), null);
});

test('Earth-Moon Hohmann check values in expected range', () => {
  const check = H.earthMoonTransferCheck();
  assert.equal(check.r1M, 6371000 + 400000);
  assert.equal(check.r2M, 384400000);
  // Idealised two-body values: dv1 ~3.08 km/s, dv2 ~0.83 km/s,
  // total ~3.91 km/s, transfer ~4.98 days.
  near(check.dv1Ms, 3084, 25, 'departure burn');
  near(check.dv2Ms, 829, 25, 'circularisation burn');
  assert.ok(check.totalDeltaVMs > 3700 && check.totalDeltaVMs < 4100,
    `total dv ${check.totalDeltaVMs} m/s`);
  near(check.transferTimeDays, 4.98, 0.1, 'transfer days');
  // Generic Hohmann agrees and reverses sign going inward.
  const outward = H.hohmannTransfer(H.constants.MU_EARTH,
                                    check.r1M, check.r2M);
  near(outward.totalDeltaVMs, check.totalDeltaVMs, 1e-9, 'generic Hohmann');
  const inward = H.hohmannTransfer(H.constants.MU_EARTH,
                                   check.r2M, check.r1M);
  assert.ok(inward.dv1Ms < 0 && inward.dv2Ms < 0);
  near(inward.totalDeltaVMs, outward.totalDeltaVMs, 1e-6, 'symmetric dv');
});

test('Sutton-Graves heating hook and peak over samples', () => {
  // Matches universe-env.js: rho 0.001, v 7800, Rn 1 -> ~2.75 MW/m^2.
  const q = H.suttonGravesHeating(
    { densityKgM3: 0.001, velocityMs: 7800, noseRadiusM: 1 });
  near(q.heatFluxMWm2, 2.61, 0.05, 'orbital-entry heat flux');
  assert.equal(q.coefficient, 1.7415e-4);
  assert.equal(H.suttonGravesHeating(
    { densityKgM3: 0, velocityMs: 7800 }).heatFluxWm2, 0);
  const peak = H.reentryHeatingPeak([
    { densityKgM3: 0.0001, velocityMs: 7800, timeS: 0 },
    { densityKgM3: 0.001, velocityMs: 7600, timeS: 60 },
    { densityKgM3: 0.01, velocityMs: 5000, timeS: 120 }
  ], { noseRadiusM: 1 });
  assert.equal(peak.index, 1);
  assert.equal(peak.timeS, 60);
  assert.ok(peak.heatFluxWm2 > 0 && peak.equilibriumTempK > 1000);
  assert.equal(H.reentryHeatingPeak([], {}), null);
});
