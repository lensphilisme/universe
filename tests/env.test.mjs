import test from 'node:test';
import assert from 'node:assert/strict';
import '../universe-env.js';

const E = globalThis.UniverseEnv;
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol,
    `${msg || 'value'}: got ${actual}, expected ${expected} +/- ${tol}`);

test('module publishes UniverseEnv', () => {
  assert.ok(E);
  assert.equal(E.constants.SOLAR_CONSTANT_WM2, 1361);
});

test('Rayleigh coefficient: known magnitude and lambda^-4 law', () => {
  // Sea-level beta_R at 550 nm is about 1.3e-5 /m.
  near(E.rayleighCoefficient(550), 1.29e-5, 0.2e-5, 'betaR 550nm');
  const ratio = E.rayleighCoefficient(440) / E.rayleighCoefficient(680);
  near(ratio, Math.pow(680 / 440, 4), 0.05, 'blue/red Rayleigh ratio');
  assert.ok(E.rayleighCoefficient(440) > E.rayleighCoefficient(550));
  assert.ok(E.rayleighCoefficient(550) > E.rayleighCoefficient(680));
  // Thinner air aloft scatters less.
  assert.ok(E.rayleighCoefficient(550, { altitudeM: 8000 }) <
            E.rayleighCoefficient(550) * 0.5);
});

test('Mie coefficient: turbidity anchor and gentler wavelength slope', () => {
  // Turbidity 2 -> tau_M(550) = 0.03 over 1.2 km scale height.
  near(E.mieCoefficient(550, { turbidity: 2 }), 2.5e-5, 1e-9, 'betaM 550nm');
  assert.ok(E.mieCoefficient(550, { turbidity: 10 }) >
            E.mieCoefficient(550, { turbidity: 2 }));
  const mieRatio = E.mieCoefficient(440) / E.mieCoefficient(680);
  const rayRatio = E.rayleighCoefficient(440) / E.rayleighCoefficient(680);
  assert.ok(mieRatio > 1 && mieRatio < rayRatio);
  const sc = E.scatteringCoefficients({});
  near(sc.tauRayleigh[1], 0.103, 0.01, 'Rayleigh optical depth 550nm');
  assert.ok(sc.tauTotal[2] > sc.tauTotal[0]); // blue extinguished most
});

test('airmass: 1 at zenith, ~5.6 at 10 deg, infinite below horizon', () => {
  near(E.airmass(90), 1, 0.01, 'zenith airmass');
  near(E.airmass(30), 2.0, 0.05, '30 deg airmass');
  near(E.airmass(10), 5.6, 0.2, '10 deg airmass');
  assert.ok(E.airmass(1) > 20 && E.airmass(1) < 32);
  assert.equal(E.airmass(0), Infinity);
  assert.equal(E.airmass(-5), Infinity);
});

test('sky colour: blue noon, red sunset, dark night, black at altitude', () => {
  const noon = E.skyColor({ sunElevationDeg: 45 });
  assert.ok(noon.rgb[2] > noon.rgb[1] && noon.rgb[1] > noon.rgb[0],
    `noon sky should be blue-dominant, got ${noon.rgb}`);
  const sunset = E.skyColor({ sunElevationDeg: 0 });
  assert.ok(sunset.rgb[0] > sunset.rgb[2], 'sunset zenith reddens');
  assert.ok(sunset.horizonRgb[0] > sunset.horizonRgb[2] * 3,
    'sunset horizon is strongly orange/red');
  assert.ok(sunset.brightness < noon.brightness);
  assert.ok(sunset.sunTransmittance[2] < sunset.sunTransmittance[0]);
  const night = E.skyColor({ sunElevationDeg: -18 });
  assert.ok(night.brightness < 0.01, 'astronomical night is dark');
  const space = E.skyColor({ sunElevationDeg: 45, altitudeM: 100000 });
  assert.ok(space.brightness < noon.brightness * 0.1,
    'sky fades to black above the atmosphere');
  const hazy = E.skyColor({ sunElevationDeg: 5, turbidity: 10 });
  const clear = E.skyColor({ sunElevationDeg: 5, turbidity: 2 });
  assert.ok(hazy.sunTransmittance[1] < clear.sunTransmittance[1]);
});

test('sunlight inverse square from 1361 W/m2', () => {
  assert.equal(E.sunlightIntensity(1), 1361);
  near(E.sunlightIntensity(2), 340.25, 1e-9, '2 AU');
  near(E.sunlightIntensity(1.524), 586, 2, 'Mars sunlight');
  near(E.sunlightIntensity(30.07), 1.5, 0.05, 'Neptune sunlight');
  near(E.sunlightIntensity(0.387), 9087, 30, 'Mercury sunlight');
  near(E.sunlightIntensityAtDistanceM(E.constants.AU_M), 1361, 1e-6, '1 AU in m');
  near(E.sunlightIlluminanceLux(1), 126573, 10, 'TOA illuminance');
});

test('exposure value from luminance and adaptation', () => {
  near(E.exposureValueFromLuminance(4096, 100), 15, 1e-9, 'EV15 daylight');
  near(E.luminanceFromExposureValue(15, 100), 4096, 1e-6, 'inverse EV');
  near(E.exposureValueFromLuminance(0.01, 100), -3.64, 0.02, 'dim EV');
  const adapted = E.exposureAdaptation(
    { luminanceCdM2: 4096, currentEV: 5, dtSeconds: 60 });
  near(adapted.adaptedEV, 15, 0.01, 'adapted EV');
  near(adapted.toneMappingExposure, 1.15, 0.02, 'daylight exposure anchor');
  const dark = E.exposureAdaptation({ luminanceCdM2: 0.01, dtSeconds: 0 });
  assert.ok(dark.toneMappingExposure > adapted.toneMappingExposure);
  assert.ok(dark.toneMappingExposure <= 12, 'exposure is clamped');
  // Adaptation is gradual, not instant.
  const step = E.exposureAdaptation(
    { luminanceCdM2: 4096, currentEV: 5, dtSeconds: 0.1 });
  assert.ok(step.adaptedEV > 5 && step.adaptedEV < 15);
});

test('eclipse shadow: umbra, penumbra, sunlit, annular', () => {
  const AU = E.constants.AU_M, Rb = E.constants.EARTH_RADIUS_M;
  const base = { sunPosition: [AU, 0, 0], bodyPosition: [0, 0, 0], bodyRadius: Rb };
  const umbra = E.eclipseShadow({ ...base, spacecraftPosition: [-(Rb + 400e3), 0, 0] });
  assert.equal(umbra.state, 'umbra');
  near(umbra.factor, 0, 1e-12, 'umbra factor');
  const sunlit = E.eclipseShadow({ ...base, spacecraftPosition: [0, Rb + 400e3, 0] });
  assert.equal(sunlit.state, 'sunlit');
  near(sunlit.factor, 1, 1e-12, 'sunlit factor');
  const pen = E.eclipseShadow(
    { ...base, spacecraftPosition: [-(Rb + 400e3), Rb, 0] });
  assert.equal(pen.state, 'penumbra');
  assert.ok(pen.factor > 0.2 && pen.factor < 0.8,
    `penumbra factor should be partial, got ${pen.factor}`);
  // Moon shadow from 400,000 km behind the Moon is annular.
  const annular = E.eclipseShadow({
    sunPosition: [AU, 0, 0], bodyPosition: [0, 0, 0],
    bodyRadius: 1737400, spacecraftPosition: [-400e6, 0, 0]
  });
  assert.equal(annular.state, 'annular');
  assert.ok(annular.factor > 0.05 && annular.factor < 0.3);
  // Cone radii: umbra shrinks, penumbra grows behind the body.
  assert.ok(E.umbraRadiusAt(Rb, E.constants.SUN_RADIUS_M, AU, 400e3) < Rb);
  assert.ok(E.penumbraRadiusAt(Rb, E.constants.SUN_RADIUS_M, AU, 400e3) > Rb);
  assert.equal(E.shadowFactor({ ...base, spacecraftPosition: [-(Rb + 400e3), 0, 0] }), 0);
});

test('twilight classification boundaries', () => {
  assert.equal(E.twilightPhase(10).phase, 'day');
  assert.equal(E.twilightPhase(-3).phase, 'civil-twilight');
  assert.equal(E.twilightPhase(-9).phase, 'nautical-twilight');
  assert.equal(E.twilightPhase(-15).phase, 'astronomical-twilight');
  assert.equal(E.twilightPhase(-20).phase, 'night');
  assert.ok(E.twilightPhase(-15).darknessFactor >
            E.twilightPhase(-3).darknessFactor);
  near(E.twilightPhase(-18).darknessFactor, 1, 1e-9, 'full darkness');
});

test('aurora: oval latitude and Kp dependence, daylight suppression', () => {
  const oval = E.auroraIntensity({ geomagneticLatitudeDeg: 63, kp: 5 });
  const equator = E.auroraIntensity({ geomagneticLatitudeDeg: 30, kp: 5 });
  assert.ok(oval > 0.5 && oval > equator * 5, `oval ${oval} vs equator ${equator}`);
  const storm = E.auroraIntensity({ geomagneticLatitudeDeg: 47, kp: 9 });
  const quiet = E.auroraIntensity({ geomagneticLatitudeDeg: 47, kp: 0 });
  assert.ok(storm > 0.2 && storm > quiet + 0.2,
    'Kp 9 storm expands the oval to mid-latitudes');
  assert.equal(E.auroraIntensity(
    { geomagneticLatitudeDeg: 65, kp: 9, sunElevationDeg: 20 }), 0);
  const model = E.auroraModel({ geomagneticLatitudeDeg: 65, kp: 0 });
  near(model.ovalEquatorwardDeg, 67, 1e-9, 'quiet oval boundary');
});

test('city lights: night side only', () => {
  assert.equal(E.cityLightsFactor({ sunElevationDeg: 20 }), 0);
  assert.equal(E.cityLightsFactor({ sunElevationDeg: -15 }), 1);
  const dusk = E.cityLightsFactor({ sunElevationDeg: -5 });
  assert.ok(dusk > 0 && dusk < 1);
  assert.equal(E.cityLightsFactor({ cosSolarZenith: -1 }), 1);
  assert.equal(E.cityLightsFactor({ cosSolarZenith: 1 }), 0);
});

test('ocean glint: Fresnel grazing boost and wind spreading', () => {
  near(E.fresnelReflectance(1, 1, 1.33), 0.02, 0.002, 'normal-incidence Fresnel');
  assert.ok(E.fresnelReflectance(0.05, 1, 1.33) > 0.5, 'grazing Fresnel');
  const s80 = Math.sin(80 * Math.PI / 180), c80 = Math.cos(80 * Math.PI / 180);
  const grazing = E.oceanGlintFactor({
    sunDir: [s80, c80, 0], viewDir: [-s80, c80, 0], normal: [0, 1, 0],
    windSpeedMs: 5
  });
  const overhead = E.oceanGlintFactor({
    sunDir: [0, 1, 0], viewDir: [0, 1, 0], normal: [0, 1, 0], windSpeedMs: 5
  });
  assert.ok(grazing > overhead * 3, `grazing ${grazing} vs overhead ${overhead}`);
  // Misaligned view: wind spreads glitter into it.
  const view20 = [Math.sin(20 * Math.PI / 180), Math.cos(20 * Math.PI / 180), 0];
  const calm = E.oceanGlintFactor(
    { sunDir: [0, 1, 0], viewDir: view20, windSpeedMs: 0 });
  const windy = E.oceanGlintFactor(
    { sunDir: [0, 1, 0], viewDir: view20, windSpeedMs: 15 });
  assert.ok(windy > calm, 'wind spreads the glitter path');
  // Sun below horizon: no glint.
  assert.equal(E.oceanGlintFactor(
    { sunDir: [0, -1, 0], viewDir: [0, 1, 0] }), 0);
});

test('clouds: optical depth, overcast transmittance, shadow factor', () => {
  near(E.cloudOpticalDepth({ liquidWaterPathKgM2: 0.1 }), 15, 1e-9, 'tau from LWP');
  near(E.cloudOpticalDepth({ thicknessKm: 1 }), 75, 1e-9, 'tau from 1 km cumulus');
  const overcast = E.cloudModel(
    { coverage: 1, opticalDepth: 15, sunElevationDeg: 90 });
  near(overcast.shadowFactor, 0.372, 0.01, 'overcast diffuse transmittance');
  assert.ok(overcast.directTransmittance < 1e-5, 'direct beam extinguished');
  assert.equal(E.cloudShadowFactor({ coverage: 0, opticalDepth: 15 }), 1);
  const thick = E.cloudShadowFactor(
    { coverage: 1, opticalDepth: 75, sunElevationDeg: 90 });
  assert.ok(thick < overcast.shadowFactor && thick > 0.05);
  const half = E.cloudShadowFactor(
    { coverage: 0.5, opticalDepth: 15, sunElevationDeg: 90 });
  assert.ok(half > overcast.shadowFactor && half < 1);
  const offset = E.cloudModel(
    { coverage: 1, opticalDepth: 10, sunElevationDeg: 45, cloudHeightM: 2000 });
  near(offset.shadowOffsetM, 2000, 1, 'shadow offset at 45 deg');
});

test('per-body weather: published values for all ten bodies', () => {
  const ids = ['earth', 'mars', 'venus', 'titan', 'jupiter',
               'saturn', 'neptune', 'moon', 'io', 'enceladus'];
  assert.deepEqual(E.listWeatherBodies().sort(), ids.slice().sort());
  for (const id of ids) {
    const w = E.weatherFor(id);
    assert.ok(w, id);
    assert.ok(w.tempMinK <= w.tempMeanK && w.tempMeanK <= w.tempMaxK, id);
    assert.ok(Array.isArray(w.phenomena) && w.phenomena.length > 0, id);
    assert.ok(w.sunlightWm2 > 0, id);
  }
  assert.equal(E.weatherFor('earth').referencePressurePa, 101325);
  assert.ok(E.weatherFor('venus').referencePressurePa > 9e6);
  assert.ok(E.weatherFor('mars').referencePressurePa < 1000);
  assert.ok(E.weatherFor('titan').referencePressurePa >
            E.weatherFor('earth').referencePressurePa);
  assert.equal(E.weatherFor('moon').windMaxMs, 0);
  assert.ok(E.weatherFor('neptune').windMaxMs >= 500);
  near(E.weatherFor('mars').sunlightWm2, 586, 2, 'Mars sunlight in weather');
  assert.equal(E.weatherFor('pluto'), null);
  // Returned weather is a copy.
  const w = E.weatherFor('earth');
  w.phenomena.push('mutated');
  assert.ok(!E.weatherFor('earth').phenomena.includes('mutated'));
});

test('Sutton-Graves entry heating: known value and scaling', () => {
  const q = E.suttonGravesHeating(
    { densityKgM3: 0.001, velocityMs: 7800, noseRadiusM: 1 });
  near(q.heatFluxMWm2, 2.61, 0.05, 'orbital-entry heat flux'); /* NASA k=1.7415e-4 */
  const faster = E.suttonGravesHeating(
    { densityKgM3: 0.001, velocityMs: 15600, noseRadiusM: 1 });
  near(faster.heatFluxWm2 / q.heatFluxWm2, 8, 1e-9, 'v^3 scaling');
  const blunter = E.suttonGravesHeating(
    { densityKgM3: 0.001, velocityMs: 7800, noseRadiusM: 4 });
  near(blunter.heatFluxWm2 / q.heatFluxWm2, 0.5, 1e-9, '1/sqrt(Rn) scaling');
  assert.equal(E.suttonGravesHeating(
    { densityKgM3: 0, velocityMs: 7800 }).heatFluxWm2, 0);
  assert.ok(q.equilibriumTempK > 2000 && q.equilibriumTempK < 3200);
});

test('sound: speed, delay, Doppler, attenuation, vacuum silence', () => {
  near(E.speedOfSoundAtTempC(20), 343.2, 0.5, 'speed of sound at 20 C');
  near(E.speedOfSound({ temperatureK: 273.15 }), 331.3, 0.5, 'at 0 C');
  near(E.soundPropagation({ distanceM: 343.2, temperatureC: 20 }).delaySeconds,
       1, 0.01, '343 m delay');
  const approaching = E.dopplerShift(
    { sourceFrequencyHz: 1000, sourceVelocityMs: 34.3, speedMs: 343 });
  near(approaching.observedFrequencyHz, 1111.1, 0.5, 'approaching source');
  const receding = E.dopplerShift(
    { sourceFrequencyHz: 1000, sourceVelocityMs: -34.3, speedMs: 343 });
  assert.ok(receding.observedFrequencyHz < 1000);
  const supersonic = E.dopplerShift(
    { sourceFrequencyHz: 1000, sourceVelocityMs: 400, speedMs: 343 });
  assert.equal(supersonic.observedFrequencyHz, null);
  assert.equal(supersonic.regime, 'supersonic-source-shock');
  near(E.soundAttenuationDb({ distanceM: 100, frequencyHz: 1000 }),
       40.5, 0.1, 'spreading + absorption at 100 m');
  near(E.soundLevelAtDistance(
    { levelDbAtReference: 100, distanceM: 10, frequencyHz: 1000 }),
    80, 0.1, 'level at 10 m');
  // Vacuum: no sound at all.
  const vacuum = E.soundPropagation({ distanceM: 100, pressurePa: 0 });
  assert.equal(vacuum.audible, false);
  assert.equal(vacuum.delaySeconds, null);
  assert.equal(E.speedOfSound({ temperatureK: 300, pressurePa: 0 }), 0);
  assert.equal(E.speedOfSoundForBody('moon').audible, false);
  assert.equal(E.speedOfSoundForBody('enceladus').audible, false);
  near(E.speedOfSoundForBody('mars').speedMs, 226, 5, 'Mars sound speed');
  near(E.speedOfSoundForBody('titan').speedMs, 198, 5, 'Titan sound speed');
  assert.ok(E.speedOfSoundForBody('venus').speedMs > 380);
});

test('terrain classification by elevation, slope, latitude, body', () => {
  assert.equal(E.classifyTerrain(
    { elevationM: -50, slopeDeg: 2, latitudeDeg: 30 }).material, 'water');
  assert.equal(E.classifyTerrain(
    { elevationM: 500, slopeDeg: 45, latitudeDeg: 30 }).material, 'rock');
  assert.equal(E.classifyTerrain(
    { elevationM: 100, slopeDeg: 2, latitudeDeg: 80 }).material, 'ice');
  assert.equal(E.classifyTerrain(
    { elevationM: 4000, slopeDeg: 10, latitudeDeg: 30 }).material, 'snow');
  assert.equal(E.classifyTerrain(
    { elevationM: 100, slopeDeg: 2, latitudeDeg: 28, moisture: 0.1 }).material, 'sand');
  assert.equal(E.classifyTerrain(
    { elevationM: 100, slopeDeg: 2, latitudeDeg: 0 }).material, 'forest');
  assert.equal(E.classifyTerrain(
    { bodyId: 'moon', elevationM: 0, slopeDeg: 5, latitudeDeg: 0 }).material, 'regolith');
  assert.equal(E.classifyTerrain(
    { bodyId: 'mars', slopeDeg: 5, latitudeDeg: 0 }).material, 'dust');
  assert.equal(E.classifyTerrain(
    { bodyId: 'mars', slopeDeg: 30, latitudeDeg: 0 }).material, 'basalt');
  assert.equal(E.classifyTerrain(
    { bodyId: 'mars', slopeDeg: 5, latitudeDeg: 80 }).material, 'ice');
  assert.equal(E.classifyTerrain(
    { bodyId: 'enceladus', slopeDeg: 5, latitudeDeg: 0 }).material, 'ice');
  assert.equal(E.classifyTerrain(
    { bodyId: 'titan', slopeDeg: 5, latitudeDeg: 0 }).material, 'organic-sand');
  assert.equal(E.classifyTerrain(
    { bodyId: 'jupiter', slopeDeg: 0, latitudeDeg: 0 }).material, 'cloud-deck');
  assert.equal(E.classifyTerrain(
    { bodyId: 'pluto', slopeDeg: 5, latitudeDeg: 0 }).material, 'ice');
  const snow = E.classifyTerrain({ elevationM: 4000, slopeDeg: 10, latitudeDeg: 30 });
  assert.ok(snow.albedo > 0.8 && snow.friction.static > 0);
});

test('surface friction coefficients', () => {
  near(E.frictionCoefficient('ice', 'static'), 0.10, 1e-9, 'ice static');
  assert.ok(E.frictionCoefficient('rock', 'static') >
            E.frictionCoefficient('ice', 'static'));
  assert.ok(E.frictionCoefficient('concrete', 'kinetic') >= 0.7);
  assert.equal(E.frictionCoefficient('water', 'static'), 0);
  assert.equal(E.frictionCoefficient('unobtainium', 'static'), null);
  for (const [material, f] of Object.entries(E.SURFACE_FRICTION)) {
    assert.ok(f.kinetic <= f.static, `${material}: kinetic <= static`);
    assert.ok(f.static >= 0 && f.static <= 1, material);
  }
});

test('standard atmosphere and plume expansion regimes', () => {
  near(E.standardAtmospherePressurePa(0), 101325, 1, 'sea-level pressure');
  near(E.standardAtmospherePressurePa(11000), 22632, 60, '11 km pressure');
  near(E.standardAtmosphereDensityKgM3(0), 1.225, 0.002, 'sea-level density');
  const optimal = E.plumeExpansion(
    { exitPressurePa: 101325, ambientPressurePa: 101325 });
  assert.equal(optimal.regime, 'optimally-expanded');
  assert.equal(optimal.shockDiamonds, false);
  near(optimal.expansionHalfAngleDeg, 14, 0.01, 'optimal plume angle');
  const under = E.plumeExpansion(
    { exitPressurePa: 202650, ambientPressurePa: 101325 });
  assert.equal(under.regime, 'underexpanded');
  assert.ok(under.expansionHalfAngleDeg > optimal.expansionHalfAngleDeg);
  assert.equal(under.shockDiamonds, true);
  const over = E.plumeExpansion(
    { exitPressurePa: 0.3 * 101325, ambientPressurePa: 101325 });
  assert.equal(over.regime, 'overexpanded');
  assert.equal(over.separationRisk, true);
  assert.ok(over.expansionHalfAngleDeg < optimal.expansionHalfAngleDeg);
  const vacuum = E.plumeExpansion({ exitPressurePa: 5000, ambientPressurePa: 0 });
  assert.equal(vacuum.regime, 'vacuum-expanded');
  assert.equal(vacuum.shockDiamonds, false);
  assert.ok(vacuum.expansionHalfAngleDeg > under.expansionHalfAngleDeg);
  // Same sea-level nozzle becomes underexpanded with altitude.
  const aloft = E.plumeExpansion({ exitPressurePa: 101325, altitudeM: 20000 });
  assert.equal(aloft.regime, 'underexpanded');
});

test('steam / deluge estimate: energy balance', () => {
  const est = E.steamDelugeEstimate({
    exhaustMassFlowKgS: 1000, exhaustVelocityMs: 3000,
    durationS: 10, fractionHeatToWater: 0.1, waterTempC: 20
  });
  near(est.exhaustPowerW, 4.5e9, 1e6, 'exhaust kinetic power');
  near(est.heatToWaterJ, 4.5e9, 1e6, 'heat to water');
  // 4.5 GJ / 2.592 MJ/kg ~ 1736 kg of water boiled.
  near(est.waterRequiredKg, 1736, 5, 'water required');
  near(est.steamMassKg * est.enthalpyPerKgJ, est.heatToWaterJ, 1e3,
       'steam enthalpy balances heat');
  assert.ok(est.steamVolumeM3 > 2500 && est.equivalentCloudRadiusM > 5);
  // Limited water supply caps the steam and leaves residual heat.
  const limited = E.steamDelugeEstimate({
    exhaustMassFlowKgS: 1000, exhaustVelocityMs: 3000,
    durationS: 10, fractionHeatToWater: 0.1, waterFlowKgS: 10
  });
  near(limited.steamMassKg, 100, 1e-9, 'steam capped by supply');
  assert.ok(limited.residualHeatJ > 0);
  // Thrust-derived flow: Falcon-9-class liftoff thrust and exhaust speed.
  const falcon = E.steamDelugeEstimate(
    { thrustN: 7.6e6, exhaustVelocityMs: 2820, durationS: 10 });
  near(falcon.exhaustPowerW, 0.5 * 7.6e6 * 2820, 1e7, 'thrust-derived power');
  assert.equal(E.steamDelugeEstimate({ durationS: 0 }).steamMassKg, 0);
});

test('environmentAt snapshot combines models per body', () => {
  const earth = E.environmentAt({
    bodyId: 'earth', sunElevationDeg: 45,
    geomagneticLatitudeDeg: 65, kp: 5, cloudCoverage: 0.5,
    cloudThicknessKm: 0.5
  });
  assert.ok(earth.sky && earth.sky.rgb[2] > earth.sky.rgb[0]);
  assert.equal(earth.sunlightWm2, 1361);
  assert.ok(earth.cloud.shadowFactor > 0 && earth.cloud.shadowFactor < 1);
  assert.ok(Number.isFinite(earth.exposure.toneMappingExposure));
  const mars = E.environmentAt({ bodyId: 'mars', sunElevationDeg: 45 });
  assert.equal(mars.sky, null, 'Mars sky is not Earth-blue model');
  near(mars.sunlightWm2, 586, 2, 'Mars sunlight');
  assert.equal(mars.weather.id, 'mars');
  assert.equal(mars.cityLightsFactor, 0);
});
