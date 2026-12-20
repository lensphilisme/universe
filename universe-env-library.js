/* deep-local-82: UniverseEnv analytic library, verbatim from core.
 * Loaded in NEITHER world (no Simulation/Observation caller); Node
 * auto-loads via universe-env.js so tests keep the full API. */
(function (root) {
  'use strict';
  root.UniverseEnv._registerLibrary(function (core) {
  var clamp = core.clamp, clamp01 = core.clamp01, smoothstep = core.smoothstep,
      num = core.num, opts = core.opts, rgbToHex = core.rgbToHex,
      D2R = core.D2R, R2D = core.R2D, vdot = core.vdot, vnorm = core.vnorm,
      vunit = core.vunit, vsub = core.vsub, vadd = core.vadd,
      SOLAR_CONSTANT_WM2 = core.SOLAR_CONSTANT_WM2, AU_M = core.AU_M,
      AU_KM = core.AU_KM, SPEED_OF_LIGHT_MS = core.SPEED_OF_LIGHT_MS,
      SUN_RADIUS_M = core.SUN_RADIUS_M, EARTH_RADIUS_M = core.EARTH_RADIUS_M,
      STANDARD_PRESSURE_PA = core.STANDARD_PRESSURE_PA,
      STANDARD_TEMP_K = core.STANDARD_TEMP_K, SUN_RADIUS_KM = core.SUN_RADIUS_KM,
      scatteringCoefficients = core.scatteringCoefficients,
      airmass = core.airmass, eclipseShadow = core.eclipseShadow,
      pointShadowFactor = core.pointShadowFactor;

/* Sky colour approximation vs sun elevation.
 * Zenith colour: single-scattered light ~ (tau_R + 0.5 tau_M) weighted by
 * the sun-beam transmittance T = exp(-tau * airmass) along the incoming
 * path (sqrt(T) as a path average), soft tone-mapped. Horizon colour
 * follows the transmitted beam itself (pale at noon, orange/red at
 * sunset). Below the horizon both fade exponentially through twilight.
 * This is a calibrated approximation, not multiple-scattering RT. */
function skyColor(options) {
  var o = (typeof options === 'number') ? { sunElevationDeg: options } : opts(options);
  var h = num(o.sunElevationDeg, 45);
  var sc = scatteringCoefficients(o);
  var m = airmass(Math.max(h, 0.01));
  var transmittance = sc.tauTotal.map(function (tau) { return Math.exp(-tau * m); });
  var daylight = h >= 0 ? 1 : Math.exp(h / 3.5);   // twilight fade
  var zenith = sc.tauTotal.map(function (tau, i) {
    var inscatter = (sc.tauRayleigh[i] + 0.5 * sc.tauMie[i]) *
                    Math.sqrt(transmittance[i]);
    return 1 - Math.exp(-6 * inscatter * daylight);
  });
  var horizon = transmittance.map(function (t) {
    return 1 - Math.exp(-3 * t * daylight);
  });
  var tMax = Math.max(transmittance[0], transmittance[1], transmittance[2], 1e-12);
  var sunRgb = transmittance.map(function (t) { return clamp01(t / tMax); });
  var brightness = clamp01(0.2126 * zenith[0] + 0.7152 * zenith[1] +
                           0.0722 * zenith[2]);
  return {
    rgb: zenith,
    hex: rgbToHex(zenith),
    horizonRgb: horizon,
    horizonHex: rgbToHex(horizon),
    sunRgb: sunRgb,
    sunHex: rgbToHex(sunRgb),
    sunTransmittance: transmittance,
    airmass: h > 0 ? m : Infinity,
    brightness: brightness,
    daylightFactor: daylight,
    sunElevationDeg: h,
    phase: twilightPhase(h).phase
  };
}

/* Twilight classification by sun-centre elevation. Boundaries are the
 * standard civil (-6), nautical (-12) and astronomical (-18) limits;
 * refraction and the solar semi-diameter (~0.83 deg at sunset) are not
 * folded in, so offset the input if you need apparent sunset. */
function twilightPhase(sunElevationDeg) {
  var h = num(sunElevationDeg, 45);
  var phase;
  if (h > 0) phase = 'day';
  else if (h > -6) phase = 'civil-twilight';
  else if (h > -12) phase = 'nautical-twilight';
  else if (h > -18) phase = 'astronomical-twilight';
  else phase = 'night';
  return {
    phase: phase,
    sunElevationDeg: h,
    /* 0 in daylight, 1 at/below astronomical night, smooth between. */
    darknessFactor: smoothstep(0, -18, h),
    isDay: h > 0,
    isNight: h <= -18
  };
}

/* =====================================================================
 * Sunlight vs distance + exposure adaptation
 * ===================================================================== */

/* Solar irradiance (W/m^2) at a distance in AU: inverse square from the
 * 1361 W/m^2 solar constant. Mars (1.524 AU) ~586, Neptune ~1.5. */
function sunlightIntensity(distanceAU) {
  var d = Math.max(1e-9, num(distanceAU, 1));
  return SOLAR_CONSTANT_WM2 / (d * d);
}
function sunlightIntensityAtDistanceM(distanceM) {
  return sunlightIntensity(num(distanceM, AU_M) / AU_M);
}
/* Approximate illuminance (lux). Solar luminous efficacy ~93 lm/W gives
 * ~127,000 lux at 1 AU above the atmosphere; pass transmittance ~0.75
 * for clear-sky surface noon (~95,000 lux). */
function sunlightIlluminanceLux(distanceAU, transmittance) {
  return sunlightIntensity(distanceAU) * 93 * clamp01(num(transmittance, 1));
}

/* Exposure value from scene luminance: EV_S = log2(L * S / K),
 * K = 12.5, S = ISO. At ISO 100, EV100 = log2(8L); bright daylight
 * (L ~ 4096 cd/m^2) is EV 15. */
function exposureValueFromLuminance(luminanceCdM2, iso) {
  var L = num(luminanceCdM2, 0);
  if (!(L > 0)) return -Infinity;
  return Math.log2(L * num(iso, 100) / 12.5);
}
function luminanceFromExposureValue(ev, iso) {
  return Math.pow(2, num(ev, 15)) * 12.5 / num(iso, 100);
}

/* Eye/camera-style adaptation: EV relaxes exponentially toward the
 * target (faster toward bright, slower toward dark — a simplification;
 * full human dark adaptation takes tens of minutes). Returns a suggested
 * THREE renderer.toneMappingExposure anchored so EV 15 -> 1.15, matching
 * the app's current daylight exposure, clamped for display. */
function exposureAdaptation(options) {
  var o = opts(options);
  var targetEV = (o.targetEV !== undefined)
    ? num(o.targetEV, 15)
    : exposureValueFromLuminance(o.luminanceCdM2, o.iso);
  targetEV = clamp(targetEV, -8, 20);
  var currentEV = clamp(num(o.currentEV, targetEV), -8, 20);
  var dt = Math.max(0, num(o.dtSeconds, 0));
  var tau = targetEV > currentEV
    ? num(o.tauBrightSeconds, 1.5)
    : num(o.tauDarkSeconds, 8);
  var adaptedEV = targetEV + (currentEV - targetEV) * Math.exp(-dt / Math.max(1e-6, tau));
  var referenceEV = num(o.referenceEV, 15);
  var baseExposure = num(o.baseExposure, 1.15);
  var exposure = clamp(baseExposure * Math.pow(2, referenceEV - adaptedEV),
                       num(o.minExposure, 0.05), num(o.maxExposure, 12));
  return {
    targetEV: targetEV,
    adaptedEV: adaptedEV,
    toneMappingExposure: exposure,
    tauSeconds: tau
  };
}
function toneMappingExposureForLuminance(luminanceCdM2, options) {
  var o = opts(options);
  o.luminanceCdM2 = luminanceCdM2;
  return exposureAdaptation(o).toneMappingExposure;
}


function shadowFactor(options) { return eclipseShadow(options).factor; }



/* Irradiance from a uniform solar disc of angular radius alpha on a
 * surface whose normal makes dot(normal, sunDir) = mu, normalised so
 * mu = 1 gives 1 and mu >> sin(alpha) gives mu (the point-source
 * Lambert term). Small-angle disc integral, exact in closed form:
 * disc coordinates (x, y), radius s = sin(alpha); the local cosine is
 * mu + beta*x with beta = sqrt(1 - mu^2); integrate the positive part
 * over the disc and divide by pi*s^2. At mu = 0 this gives
 * 2s/(3pi) — half the disc above the horizon, weighted by cosine.
 * Limb darkening is ignored (disclosed): it would narrow the
 * terminator band slightly and deepen penumbrae near totality. */
function discIrradiance(mu, sinAlpha) {
  var s = num(sinAlpha, 0);
  if (!(s > 0)) return Math.max(0, mu);
  if (mu >= s) return mu;
  if (mu <= -s) return 0;
  var beta = Math.sqrt(Math.max(0, 1 - mu * mu));
  var x0 = -mu / beta;                    /* disc x where cosine = 0 */
  var a = clamp(x0 / s, -1, 1);
  var root = Math.sqrt(Math.max(0, s * s - x0 * x0));
  var segArea = s * s * Math.acos(a) - x0 * root;      /* x > x0 area */
  var segMoment = (2 / 3) * root * root * root;        /* integral of x */
  return (mu * segArea + beta * segMoment) / (Math.PI * s * s);
}

/* Normal tilt that makes three's saturate(dot(n', dir)) equal the disc
 * irradiance inside the terminator band: n' = normalize(n + t*dir)
 * rotated from n toward dir by (theta - phi), theta = angle(n, dir),
 * phi = acos(discIrradiance). Outside the band t = 0 (stock lighting).
 * Specular in the band uses the tilted normal — roughness on every
 * body is >= 0.85, so the highlight shift is negligible (disclosed). */
function discTiltT(mu, sinAlpha) {
  var s = num(sinAlpha, 0);
  if (!(s > 0) || mu >= s || mu <= -s) return 0;
  var theta = Math.acos(clamp(mu, -1, 1));
  var phi = Math.acos(clamp(discIrradiance(mu, s), 0, 1));
  var tn = Math.tan(theta - phi);
  return tn / (Math.sin(theta) - tn * mu);
}

/* Can occluder o's shadow cone reach any point of target body t?
 * Axial/perpendicular decomposition about the anti-sun axis through
 * the occluder centre; the penumbra radius at the target's axial
 * distance, plus the target radius, must cover the perpendicular
 * offset. Sun at the origin, centres in km. This is the CPU gate
 * that keeps the fragment loop to occluders that can actually bite:
 * normally zero, during a transit/eclipse one, rarely two. */

/* Ring-annulus shadow factor at one point in km. The ray from the
 * point to the Sun's centre is intersected with the ring plane
 * (centreKm, unit normal); if the crossing radius lies inside
 * [innerKm, outerKm] the direct sun is attenuated by the ring
 * opacity there. Penumbra: the solar disc smears the annulus edges
 * by w = slant distance to the plane * sin(solar angular radius),
 * applied as a smoothstep on the signed edge distance — derived
 * from the disc size, not tuned. opacityAt(radiusKm) supplies the
 * radial profile (the real ring texture alpha for Saturn, a uniform
 * measured opacity where no strip exists). The GLSL twin samples
 * the texture instead of calling opacityAt; the geometry is shared. */
function ringShadowFactor(pointKm, ring, opacityAt) {
  var toSun = vunit(vsub([0, 0, 0], pointKm));
  var denom = vdot(toSun, ring.normal);
  if (Math.abs(denom) < 1e-12) return 1;      /* ray in ring plane */
  var rel = vsub(ring.centreKm, pointKm);
  var t = vdot(rel, ring.normal) / denom;     /* distance to plane */
  if (!(t > 0)) return 1;                     /* ring behind the point */
  var hit = [pointKm[0] + toSun[0] * t,
             pointKm[1] + toSun[1] * t,
             pointKm[2] + toSun[2] * t];
  var r = vnorm(vsub(hit, ring.centreKm));
  var distSun = vnorm(pointKm);
  var w = t * (SUN_RADIUS_KM / Math.max(1, distSun));
  var edge = Math.min(r - ring.innerKm, ring.outerKm - r);
  var cover = smoothstep(-w, w, edge);
  if (cover <= 0) return 1;
  var opacity = clamp01(opacityAt ? opacityAt(r) : ring.opacity);
  return 1 - cover * opacity;
}

/* JS twin of the fragment shadow factor (same maths, for tests and
 * CPU callers): occluders is the active list for the body, ring may
 * be null. Returns 1 = full sun, 0 = total umbra. */
function surfaceShadowFactor(pointKm, occluders, ring, opacityAt) {
  var factor = pointShadowFactor(pointKm, occluders || [], null);
  if (ring && factor > 0) {
    factor = Math.min(factor, ringShadowFactor(pointKm, ring, opacityAt));
  }
  return factor;
}


/* =====================================================================
 * Aurora, city lights, ocean glint, clouds
 * ===================================================================== */

/* Aurora intensity 0..1 from geomagnetic latitude and Kp.
 * Parametric oval: equatorward boundary ~67 - 2.2 Kp degrees geomagnetic
 * latitude (Kp 0: oval near 67-76; Kp 9: expands to ~47), Gaussian falloff
 * around the oval centre, amplitude rising with Kp, suppressed by
 * daylight if sunElevationDeg is given. A calibrated fit to the usual
 * Kp/oval-latitude relation, not a magnetospheric simulation. */
function auroraModel(options) {
  var o = opts(options);
  var kp = clamp(num(o.kp, 2), 0, 9);
  var lat = Math.abs(num(o.geomagneticLatitudeDeg, num(o.latitudeDeg, 65)));
  var equatorward = 67 - 2.2 * kp;
  var poleward = 76 - 1.2 * kp;
  var centre = 0.5 * (equatorward + poleward);
  var sigma = Math.max(2.5, 0.5 * (poleward - equatorward));
  var spatial = Math.exp(-0.5 * Math.pow((lat - centre) / sigma, 2));
  var amplitude = 0.15 + 0.85 * Math.pow(kp / 9, 0.8);
  var darkness = (o.sunElevationDeg !== undefined)
    ? smoothstep(1, -12, num(o.sunElevationDeg, -90)) : 1;
  return {
    intensity: clamp01(amplitude * spatial * darkness),
    kp: kp,
    geomagneticLatitudeDeg: lat,
    ovalEquatorwardDeg: equatorward,
    ovalPolewardDeg: poleward,
    ovalCentreDeg: centre,
    darknessFactor: darkness
  };
}
function auroraIntensity(options) { return auroraModel(options).intensity; }

/* City-lights visibility 0..1 on the night side: 0 in daylight, ramping
 * through twilight, 1 once the sun is ~10 deg below the horizon.
 * Accepts sunElevationDeg or cosSolarZenith = dot(surfaceNormal, sunDir). */
function cityLightsFactor(options) {
  var o = (typeof options === 'number') ? { sunElevationDeg: options } : opts(options);
  var h;
  if (o.cosSolarZenith !== undefined) {
    h = Math.asin(clamp(num(o.cosSolarZenith, 1), -1, 1)) * R2D;
  } else {
    h = num(o.sunElevationDeg, 45);
  }
  return smoothstep(1, -10, h);
}

/* Exact unpolarised Fresnel reflectance at an interface n1 -> n2. */
function fresnelReflectance(cosThetaI, n1, n2) {
  var ci = clamp01(num(cosThetaI, 1));
  var a = num(n1, 1), b = num(n2, 1.33);
  var sin2T = (a / b) * (a / b) * (1 - ci * ci);
  if (sin2T >= 1) return 1;
  var ct = Math.sqrt(1 - sin2T);
  var rs = (a * ci - b * ct) / (a * ci + b * ct);
  var rp = (a * ct - b * ci) / (a * ct + b * ci);
  return clamp01(0.5 * (rs * rs + rp * rp));
}

/* Ocean sun-glint factor 0..1. sunDir points TO the sun, viewDir TO the
 * camera, normal is the mean sea-surface normal. Fresnel reflectance of
 * water (n=1.33) times a Cox-Munk slope distribution: mean-square slope
 * s^2 = 0.003 + 0.00512 * windSpeed (clean surface). Calm water gives a
 * tight, bright glitter path; wind spreads and dims the peak. */
function oceanGlint(options) {
  var o = opts(options);
  var sunDir = vunit(o.sunDir || [0, 1, 0]);
  var viewDir = vunit(o.viewDir || [0, 1, 0]);
  var normal = vunit(o.normal || [0, 1, 0]);
  var wind = Math.max(0, num(o.windSpeedMs, 5));
  var slopeVariance = 0.003 + 0.00512 * wind;
  var half = vunit(vadd(sunDir, viewDir));
  var cosHalf = clamp(vdot(normal, half), -1, 1);
  var fresnel = fresnelReflectance(Math.max(0, vdot(viewDir, half)), 1, 1.33);
  var sunUp = clamp01(vdot(normal, sunDir) * 4);   // no glint below horizon
  var factor = 0;
  if (cosHalf > 0) {
    var tan2 = (1 - cosHalf * cosHalf) / (cosHalf * cosHalf);
    factor = fresnel * Math.exp(-tan2 / (2 * slopeVariance)) /
             (1 + 8 * slopeVariance) * sunUp;
  }
  return {
    factor: clamp01(factor),
    fresnel: fresnel,
    alignment: Math.max(0, cosHalf),
    slopeVariance: slopeVariance,
    windSpeedMs: wind
  };
}
function oceanGlintFactor(options) { return oceanGlint(options).factor; }

/* Cloud optical depth from thickness or liquid-water path.
 * tau = 3 * LWP / (2 * rho_water * r_e), r_e ~ 10 um droplets, so
 * tau ~ 150 * LWP(kg/m^2). Thickness path assumes liquid-water content
 * ~0.5 g/m^3: a 1 km cumulus has LWP ~0.5 kg/m^2, tau ~75 (opaque);
 * thin stratocumulus LWP ~0.05-0.1 gives tau ~8-15. */
function cloudOpticalDepth(options) {
  var o = opts(options);
  if (o.opticalDepth !== undefined) return Math.max(0, num(o.opticalDepth, 0));
  if (o.liquidWaterPathKgM2 !== undefined) {
    return 150 * Math.max(0, num(o.liquidWaterPathKgM2, 0));
  }
  var thicknessKm = Math.max(0, num(o.thicknessKm, num(o.thicknessM, 500) / 1000));
  var lwc = num(o.liquidWaterContentGM3, 0.5);       // g/m^3
  var lwp = thicknessKm * 1000 * lwc / 1000;          // kg/m^2
  return 150 * lwp;
}

/* Cloud coverage/thickness -> albedo, transmittance and the sunlight
 * multiplier (shadow factor) at the ground. Two-stream approximation
 * with asymmetry factor g = 0.85: diffuse transmittance
 * T = 1 / (1 + 0.75 * tau * (1-g) / mu), mu = sin(sun elevation).
 * Overcast tau=15 at noon still passes ~37% diffuse light; the direct
 * beam is extinguished as exp(-tau/mu). */
function cloudModel(options) {
  var o = opts(options);
  var coverage = clamp01(num(o.coverage, 0));
  var tau = cloudOpticalDepth(o);
  var h = num(o.sunElevationDeg, 45);
  var mu = Math.max(0.05, Math.sin(Math.max(0, h) * D2R));
  var g = clamp(num(o.asymmetryFactor, 0.85), 0, 0.99);
  var diffuseT = 1 / (1 + 0.75 * tau * (1 - g) / mu);
  var directT = Math.exp(-tau / mu);
  var cloudT = Math.max(diffuseT, directT);
  var shadowFactor = (1 - coverage) + coverage * cloudT;
  var result = {
    coverage: coverage,
    opticalDepth: tau,
    albedo: clamp01(1 - cloudT),
    transmittance: cloudT,
    directTransmittance: directT,
    diffuseTransmittance: diffuseT,
    shadowFactor: clamp01(shadowFactor),
    sunElevationDeg: h
  };
  if (o.cloudHeightM !== undefined) {
    result.shadowOffsetM = h > 0
      ? num(o.cloudHeightM, 0) / Math.tan(h * D2R) : null;
  }
  return result;
}
function cloudShadowFactor(options) { return cloudModel(options).shadowFactor; }

/* =====================================================================
 * Per-body weather: representative published values (NASA planetary
 * fact sheets and mission results). Pressure for gas giants is at the
 * 1-bar level (no solid surface); temperatures are the representative
 * surface / 1-bar range, not simultaneous global extremes. Winds are
 * the typical and fastest well-documented values at the stated level.
 * ===================================================================== */
var BODY_WEATHER = {
  earth: {
    id: 'earth', name: 'Earth', distanceAU: 1, hasSolidSurface: true,
    referencePressurePa: 101325, pressureLevel: 'sea level',
    tempMinK: 184, tempMeanK: 288, tempMaxK: 330,
    tempNote: 'Recorded surface-air extremes about -89 to +57 C; mean 15 C.',
    windTypicalMs: 5, windMaxMs: 113,
    windNote: 'Fastest measured non-tornadic gust ~113 m/s; tornado winds exceed it.',
    atmosphere: '78% N2, 21% O2, ~1% Ar, water vapour',
    phenomena: ['rain and snow', 'hurricanes', 'thunderstorms', 'jet streams', 'aurora']
  },
  mars: {
    id: 'mars', name: 'Mars', distanceAU: 1.524, hasSolidSurface: true,
    referencePressurePa: 610, pressureLevel: 'mean surface (varies ~30-1155 Pa with elevation/season)',
    tempMinK: 133, tempMeanK: 210, tempMaxK: 303,
    tempNote: 'Mean about -63 C; polar winter to -140 C, equatorial summer afternoons to ~30 C.',
    windTypicalMs: 5, windMaxMs: 30,
    windNote: 'Dust-storm winds ~30 m/s; thin air means low force despite the speed.',
    atmosphere: '95% CO2, 2.7% N2, 1.6% Ar',
    phenomena: ['global dust storms', 'dust devils', 'CO2 frost', 'water-ice clouds', 'polar caps']
  },
  venus: {
    id: 'venus', name: 'Venus', distanceAU: 0.723, hasSolidSurface: true,
    referencePressurePa: 9200000, pressureLevel: 'mean surface (~92 bar)',
    tempMinK: 730, tempMeanK: 737, tempMaxK: 740,
    tempNote: 'About 464 C nearly everywhere at mean radius; highlands are cooler.',
    windTypicalMs: 1, windMaxMs: 100,
    windNote: 'Surface winds ~0.5-2 m/s in dense air; cloud tops super-rotate at ~100 m/s.',
    atmosphere: '96.5% CO2, 3.5% N2, sulphuric-acid clouds',
    phenomena: ['sulphuric-acid rain aloft (evaporates before landing)', 'super-rotating cloud deck', 'lightning (candidate)']
  },
  titan: {
    id: 'titan', name: 'Titan', distanceAU: 9.537, hasSolidSurface: true,
    referencePressurePa: 146700, pressureLevel: 'surface (~1.47 bar)',
    tempMinK: 90, tempMeanK: 94, tempMaxK: 95,
    tempNote: 'About -179 C at the surface.',
    windTypicalMs: 0.5, windMaxMs: 100,
    windNote: 'Surface winds usually under 1 m/s; stratospheric super-rotation reaches ~100 m/s.',
    atmosphere: '95% N2, ~5% CH4, organic haze',
    phenomena: ['methane rain', 'methane/ethane lakes', 'photochemical haze', 'organic sand dunes']
  },
  jupiter: {
    id: 'jupiter', name: 'Jupiter', distanceAU: 5.203, hasSolidSurface: false,
    referencePressurePa: 100000, pressureLevel: '1-bar level (no solid surface)',
    tempMinK: 110, tempMeanK: 165, tempMaxK: 165,
    tempNote: 'About -108 C at 1 bar; tropopause near 110 K; deeper is hotter without limit.',
    windTypicalMs: 40, windMaxMs: 170,
    windNote: 'Zonal jets tens of m/s; Great Red Spot rim winds ~120-170 m/s.',
    atmosphere: '90% H2, 10% He, ammonia clouds',
    phenomena: ['Great Red Spot anticyclone', 'banded zonal jets', 'lightning', 'aurora']
  },
  saturn: {
    id: 'saturn', name: 'Saturn', distanceAU: 9.537, hasSolidSurface: false,
    referencePressurePa: 100000, pressureLevel: '1-bar level (no solid surface)',
    tempMinK: 82, tempMeanK: 134, tempMaxK: 134,
    tempNote: 'About -139 C at 1 bar; tropopause near 82 K.',
    windTypicalMs: 100, windMaxMs: 500,
    windNote: 'Equatorial jet ~450-500 m/s, among the fastest planetary winds.',
    atmosphere: '96% H2, 3% He, ammonia clouds',
    phenomena: ['hexagonal north-polar jet', 'great white spot storms', 'ring shadows on cloud tops', 'aurora']
  },
  neptune: {
    id: 'neptune', name: 'Neptune', distanceAU: 30.07, hasSolidSurface: false,
    referencePressurePa: 100000, pressureLevel: '1-bar level (no solid surface)',
    tempMinK: 55, tempMeanK: 72, tempMaxK: 72,
    tempNote: 'About -201 C at 1 bar; tropopause near 55 K, coldest measured planetary air.',
    windTypicalMs: 200, windMaxMs: 580,
    windNote: 'Fastest winds in the solar system, up to ~580 m/s (2,100 km/h).',
    atmosphere: '80% H2, 19% He, 1% CH4',
    phenomena: ['dark anticyclonic storms', 'methane cirrus', 'supersonic zonal winds']
  },
  moon: {
    id: 'moon', name: 'Moon', distanceAU: 1, hasSolidSurface: true,
    referencePressurePa: 3e-10, pressureLevel: 'surface exosphere (effectively vacuum)',
    tempMinK: 100, tempMeanK: 220, tempMaxK: 400,
    tempNote: 'Equatorial noon ~127 C, night ~-173 C; permanently shadowed polar craters reach ~25 K.',
    windTypicalMs: 0, windMaxMs: 0,
    windNote: 'No collisional atmosphere, so no wind or weather.',
    atmosphere: 'Trace exosphere (He, Ar, Na, K)',
    phenomena: ['micrometeorite impacts', 'electrostatic dust levitation at terminator']
  },
  io: {
    id: 'io', name: 'Io', distanceAU: 5.203, hasSolidSurface: true,
    referencePressurePa: 1e-7, pressureLevel: 'surface SO2 atmosphere (order 0.5-4 nanobar, patchy)',
    tempMinK: 90, tempMeanK: 110, tempMaxK: 130,
    tempNote: 'Ambient surface about -163 C mean; volcanic hotspots exceed 1,300 K.',
    windTypicalMs: null, windMaxMs: null,
    windNote: 'No measured weather wind; SO2 sublimation flow is local and transient.',
    atmosphere: 'SO2 (patchy, collapses on the night side), trace SO, NaCl',
    phenomena: ['sulphur volcanoes', 'plumes up to ~500 km', 'SO2 frost', 'lava lakes']
  },
  enceladus: {
    id: 'enceladus', name: 'Enceladus', distanceAU: 9.537, hasSolidSurface: true,
    referencePressurePa: 0, pressureLevel: 'surface (effectively vacuum; localised plume vapour)',
    tempMinK: 50, tempMeanK: 75, tempMaxK: 180,
    tempNote: 'Mean surface about -198 C; south-polar tiger stripes reach ~180 K.',
    windTypicalMs: 0, windMaxMs: 0,
    windNote: 'No atmosphere or wind; plume grains leave at ~300-500 m/s ballistically.',
    atmosphere: 'Water-vapour plume exosphere over the south pole',
    phenomena: ['cryovolcanic plumes', 'tiger-stripe fractures', 'ice-grain fallout (snow)']
  }
};

function weatherFor(bodyId) {
  var w = BODY_WEATHER[String(bodyId || '').toLowerCase()];
  if (!w) return null;
  var copy = {};
  Object.keys(w).forEach(function (k) {
    copy[k] = Array.isArray(w[k]) ? w[k].slice() : w[k];
  });
  copy.sunlightWm2 = sunlightIntensity(w.distanceAU);
  return copy;
}
function listWeatherBodies() { return Object.keys(BODY_WEATHER); }

/* =====================================================================
 * Atmospheric entry heating (Sutton-Graves)
 * ===================================================================== */

/* Stagnation-point convective heating q = k * sqrt(rho / R_n) * v^3.
 * k for Earth air is 1.7415e-4 in SI (q in W/m^2, rho in kg/m^3, R_n in m,
 * v in m/s) — the same constant universe-physics.js uses with R_n=0.8 m.
 * Mars/Venus CO2 values are the published Sutton-Graves constants;
 * other bodies need an explicit coefficient. Radiative heating, ablation
 * and real-gas chemistry are not included. */
var SUTTON_GRAVES_K = { earth: 1.7415e-4, mars: 1.9027e-4, venus: 1.90e-4 };
function suttonGravesHeating(options) {
  var o = opts(options);
  var rho = Math.max(0, num(o.densityKgM3, 0));
  var v = Math.max(0, num(o.velocityMs, 0));
  var Rn = Math.max(1e-6, num(o.noseRadiusM, 0.8));
  var body = String(o.bodyId || o.body || 'earth').toLowerCase();
  var k = (o.coefficient !== undefined)
    ? num(o.coefficient, SUTTON_GRAVES_K.earth)
    : (SUTTON_GRAVES_K[body] !== undefined ? SUTTON_GRAVES_K[body] : SUTTON_GRAVES_K.earth);
  var q = rho > 0 ? k * Math.sqrt(rho / Rn) * Math.pow(v, 3) : 0;
  var emissivity = clamp(num(o.emissivity, 0.85), 0.01, 1);
  var sigma = 5.670374419e-8;
  return {
    heatFluxWm2: q,
    heatFluxMWm2: q / 1e6,
    /* Blackbody-ish equilibrium wall temperature if the flux were
     * re-radiated: T = (q / (eps sigma))^1/4. */
    equilibriumTempK: q > 0 ? Math.pow(q / (emissivity * sigma), 0.25) : 0,
    coefficient: k,
    bodyId: body,
    densityKgM3: rho,
    velocityMs: v,
    noseRadiusM: Rn
  };
}
function entryHeating(options) { return suttonGravesHeating(options); }

/* =====================================================================
 * Sound: speed, delay, Doppler, attenuation. Vacuum carries no sound.
 * ===================================================================== */
var GAS_PROPERTIES = {
  air: { gamma: 1.4, gasConstant: 287.05 },
  co2: { gamma: 1.29, gasConstant: 188.92 },
  nitrogen: { gamma: 1.4, gasConstant: 296.8 },
  hydrogenHelium: { gamma: 1.4, gasConstant: 3700 }
};
var BODY_GAS = {
  earth: 'air', mars: 'co2', venus: 'co2', titan: 'nitrogen',
  jupiter: 'hydrogenHelium', saturn: 'hydrogenHelium', neptune: 'hydrogenHelium',
  moon: null, io: null, enceladus: null
};

/* c = sqrt(gamma * R * T). Pass {temperatureK} (or temperatureC), and
 * optionally gamma / gasConstant / gas preset. A bare number is kelvin.
 * Returns 0 if pressurePa is 0 (vacuum: nothing to carry the wave). */
function speedOfSound(options) {
  var o = (typeof options === 'number') ? { temperatureK: options } : opts(options);
  if (o.pressurePa !== undefined && num(o.pressurePa, 1) <= 0) return 0;
  var preset = GAS_PROPERTIES[o.gas] || GAS_PROPERTIES.air;
  var gamma = num(o.gamma, preset.gamma);
  var R = num(o.gasConstant, preset.gasConstant);
  var T = (o.temperatureK !== undefined)
    ? num(o.temperatureK, STANDARD_TEMP_K)
    : num(o.temperatureC, 15) + 273.15;
  if (!(T > 0)) return 0;
  return Math.sqrt(gamma * R * T);
}
function speedOfSoundAtTempC(temperatureC) {
  return speedOfSound({ temperatureC: temperatureC });
}
/* Speed of sound in a body's near-surface air at its mean temperature
 * (or a supplied temperatureK). Vacuum bodies return audible:false. */
function speedOfSoundForBody(bodyId, temperatureK) {
  var id = String(bodyId || '').toLowerCase();
  var gas = BODY_GAS[id];
  var weather = BODY_WEATHER[id];
  if (!weather) {
    return { bodyId: id, audible: false, speedMs: 0,
             reason: 'Unknown body: no gas model.' };
  }
  if (!gas || weather.referencePressurePa <= 0) {
    return { bodyId: id, audible: false, speedMs: 0,
             reason: 'No collisional atmosphere: sound does not propagate.' };
  }
  var T = num(temperatureK, weather.tempMeanK);
  /* Hot CO2 (Venus) has a lower gamma from vibrational modes. */
  var gamma = (id === 'venus') ? 1.2 : undefined;
  return {
    bodyId: id, audible: true, gas: gas, temperatureK: T,
    speedMs: speedOfSound({ temperatureK: T, gas: gas, gamma: gamma })
  };
}

/* Propagation delay + spreading/absorption loss over a distance.
 * In vacuum: audible:false, delaySeconds:null (the wave never arrives). */
function soundPropagation(options) {
  var o = opts(options);
  var distanceM = Math.max(0, num(o.distanceM, 0));
  var c = (o.speedMs !== undefined) ? num(o.speedMs, 0) : speedOfSound(o);
  if (!(c > 0) || (o.pressurePa !== undefined && num(o.pressurePa, 1) <= 0)) {
    return { audible: false, speedMs: 0, distanceM: distanceM,
             delaySeconds: null, attenuationDb: null,
             reason: 'Vacuum: no medium, no sound.' };
  }
  return {
    audible: true,
    speedMs: c,
    distanceM: distanceM,
    delaySeconds: distanceM / c,
    attenuationDb: soundAttenuationDb(o)
  };
}

/* Level loss (dB, positive = quieter) from spherical spreading
 * 20 log10(r/r0) plus air absorption. Absorption fit ~5 dB/km at 1 kHz
 * rising as f^1.3 (moderate humidity, ~20 C; ISO 9613 varies with
 * humidity, so treat the absorption term as approximate). */
function soundAttenuationDb(options) {
  var o = opts(options);
  var r = Math.max(1e-9, num(o.distanceM, 1));
  var r0 = Math.max(1e-9, num(o.referenceDistanceM, 1));
  var f = Math.max(0, num(o.frequencyHz, 1000));
  var spreading = 20 * Math.log10(r / r0);
  var absorptionPerKm = 5 * Math.pow(f / 1000, 1.3);
  return spreading + absorptionPerKm * Math.max(0, r - r0) / 1000;
}
function soundLevelAtDistance(options) {
  var o = opts(options);
  if (o.pressurePa !== undefined && num(o.pressurePa, 1) <= 0) return null;
  return num(o.levelDbAtReference, 0) - soundAttenuationDb(o);
}

/* Doppler shift. Velocities are signed toward each other:
 * sourceVelocityMs > 0 means the source moves toward the observer,
 * observerVelocityMs > 0 means the observer moves toward the source.
 * f' = f (c + v_obs) / (c - v_src). A source at/above Mach 1 toward the
 * observer produces a shock, not a shifted tone: observedFrequencyHz
 * is null and regime says so. */
function dopplerShift(options) {
  var o = opts(options);
  var f = num(o.sourceFrequencyHz, 440);
  var c = (o.speedMs !== undefined) ? num(o.speedMs, 0) : speedOfSound(o);
  var vs = num(o.sourceVelocityMs, 0);
  var vo = num(o.observerVelocityMs, 0);
  if (!(c > 0)) {
    return { audible: false, observedFrequencyHz: null, shiftHz: null,
             ratio: null, regime: 'vacuum', speedMs: 0 };
  }
  if (vs >= c) {
    return { audible: false, observedFrequencyHz: null, shiftHz: null,
             ratio: null, regime: 'supersonic-source-shock', speedMs: c };
  }
  var observed = f * (c + vo) / (c - vs);
  return {
    audible: true,
    observedFrequencyHz: observed,
    shiftHz: observed - f,
    ratio: observed / f,
    regime: vs === 0 && vo === 0 ? 'stationary' : 'subsonic',
    speedMs: c
  };
}
function observedFrequency(options) {
  return dopplerShift(options).observedFrequencyHz;
}

/* =====================================================================
 * Terrain material classification + surface friction
 * ===================================================================== */

/* Albedo / PBR roughness / display colour per material. Friction is for
 * a typical boot, tyre or rover wheel on that material (a coefficient
 * belongs to a pair of surfaces, so these are representative values). */
var TERRAIN_MATERIALS = {
  'water':        { albedo: 0.06, roughness: 0.10, rgb: [0.05, 0.23, 0.45] },
  'ice':          { albedo: 0.65, roughness: 0.35, rgb: [0.75, 0.86, 0.95] },
  'fractured-ice':{ albedo: 0.60, roughness: 0.50, rgb: [0.68, 0.80, 0.92] },
  'water-ice':    { albedo: 0.55, roughness: 0.45, rgb: [0.62, 0.72, 0.82] },
  'snow':         { albedo: 0.85, roughness: 0.60, rgb: [0.95, 0.97, 1.00] },
  'sand':         { albedo: 0.40, roughness: 0.95, rgb: [0.76, 0.64, 0.42] },
  'organic-sand': { albedo: 0.20, roughness: 0.95, rgb: [0.42, 0.32, 0.20] },
  'soil':         { albedo: 0.25, roughness: 0.95, rgb: [0.42, 0.32, 0.22] },
  'grass':        { albedo: 0.20, roughness: 0.90, rgb: [0.25, 0.45, 0.20] },
  'forest':       { albedo: 0.12, roughness: 0.90, rgb: [0.10, 0.30, 0.14] },
  'tundra':       { albedo: 0.25, roughness: 0.95, rgb: [0.45, 0.42, 0.30] },
  'rock':         { albedo: 0.30, roughness: 0.95, rgb: [0.45, 0.42, 0.40] },
  'basalt':       { albedo: 0.15, roughness: 0.95, rgb: [0.25, 0.22, 0.20] },
  'dust':         { albedo: 0.25, roughness: 1.00, rgb: [0.65, 0.35, 0.20] },
  'regolith':     { albedo: 0.12, roughness: 1.00, rgb: [0.45, 0.45, 0.47] },
  'sulfur':       { albedo: 0.50, roughness: 0.90, rgb: [0.85, 0.70, 0.25] },
  'concrete':     { albedo: 0.35, roughness: 0.90, rgb: [0.62, 0.63, 0.65] },
  'asphalt':      { albedo: 0.10, roughness: 0.95, rgb: [0.16, 0.16, 0.18] },
  'cloud-deck':   { albedo: 0.50, roughness: 1.00, rgb: [0.80, 0.72, 0.58] }
};
var SURFACE_FRICTION = {
  'water':        { static: 0.00, kinetic: 0.00, note: 'No Coulomb friction; hydrodynamic drag instead.' },
  'ice':          { static: 0.10, kinetic: 0.03, note: 'Smooth ice; rough/cold ice grips more.' },
  'fractured-ice':{ static: 0.30, kinetic: 0.20, note: 'Broken ice blocks interlock.' },
  'water-ice':    { static: 0.15, kinetic: 0.08, note: 'Hard cold ice bedrock.' },
  'snow':         { static: 0.30, kinetic: 0.20, note: 'Packed snow; fresh powder shears easily.' },
  'sand':         { static: 0.50, kinetic: 0.40, note: 'Dry sand near its angle of repose.' },
  'organic-sand': { static: 0.50, kinetic: 0.40, note: 'Titan tholin sand, assumed Earth-sand-like.' },
  'soil':         { static: 0.60, kinetic: 0.45, note: 'Dry soil; wet clay can drop below 0.2.' },
  'grass':        { static: 0.70, kinetic: 0.50, note: 'Dry grass; wet grass is much slicker.' },
  'forest':       { static: 0.70, kinetic: 0.50, note: 'Leaf litter / forest floor.' },
  'tundra':       { static: 0.60, kinetic: 0.45, note: 'Moss/lichen over permafrost.' },
  'rock':         { static: 0.80, kinetic: 0.60, note: 'Dry rough rock.' },
  'basalt':       { static: 0.75, kinetic: 0.60, note: 'Dry basalt; dust cover lowers grip.' },
  'dust':         { static: 0.55, kinetic: 0.42, note: 'Mars-like fine dust over rock.' },
  'regolith':     { static: 0.70, kinetic: 0.55, note: 'Lunar soil, from Apollo / Lunokhod trafficability.' },
  'sulfur':       { static: 0.50, kinetic: 0.40, note: 'Assumed; no in-situ measurement on Io.' },
  'concrete':     { static: 0.90, kinetic: 0.70, note: 'Dry concrete.' },
  'asphalt':      { static: 0.90, kinetic: 0.70, note: 'Dry asphalt; wet drops to ~0.4.' },
  'cloud-deck':   { static: 0.00, kinetic: 0.00, note: 'No solid surface; aerodynamic drag instead.' }
};
function surfaceFriction(material) {
  var f = SURFACE_FRICTION[String(material || '').toLowerCase()];
  return f ? { static: f.static, kinetic: f.kinetic, note: f.note } : null;
}
function frictionCoefficient(material, kind) {
  var f = surfaceFriction(material);
  if (!f) return null;
  return kind === 'kinetic' ? f.kinetic : f.static;
}

/* Classify terrain material from elevation (m, relative to sea level /
 * datum), slope (deg), latitude (deg) and body. Earth uses climate
 * bands; other bodies use their known surface. moisture (0..1) is
 * optional Earth input: without it, latitude alone never forces desert. */
function classifyTerrain(options) {
  var o = opts(options);
  var body = String(o.bodyId || o.body || 'earth').toLowerCase();
  var elev = num(o.elevationM, 0);
  var slope = Math.abs(num(o.slopeDeg, 0));
  var lat = Math.abs(num(o.latitudeDeg, 0));
  var material, basis;
  if (body === 'jupiter' || body === 'saturn' ||
      body === 'uranus' || body === 'neptune') {
    material = 'cloud-deck'; basis = 'Gas/ice giant: no solid surface.';
  } else if (body === 'pluto' || body === 'triton') {
    material = slope >= 35 ? 'fractured-ice' : 'ice';
    basis = 'Nitrogen-ice surface.';
  } else if (body === 'enceladus' || body === 'europa') {
    material = slope >= 35 ? 'fractured-ice' : 'ice';
    basis = 'Water-ice crust.';
  } else if (body === 'io') {
    material = 'sulfur'; basis = 'Sulphur / SO2 frost surface.';
  } else if (body === 'moon' || body === 'mercury') {
    material = slope >= 40 ? 'rock' : 'regolith';
    basis = 'Impact-gardened regolith; steep slopes expose rock.';
  } else if (body === 'mars') {
    if (lat >= 70) { material = 'ice'; basis = 'Polar cap (water ice with seasonal CO2).'; }
    else if (slope >= 20) { material = 'basalt'; basis = 'Steep slope sheds dust, exposing basalt.'; }
    else { material = 'dust'; basis = 'Wind-blown basaltic dust.'; }
  } else if (body === 'venus') {
    material = 'basalt'; basis = 'Basaltic plains and highlands.';
  } else if (body === 'titan') {
    if (slope >= 25) { material = 'water-ice'; basis = 'Steep terrain exposes water-ice bedrock.'; }
    else { material = 'organic-sand'; basis = 'Organic (tholin) sand / lakebed sediment.'; }
  } else {
    /* Earth (default) */
    if (elev < 0 && slope < 20) { material = 'water'; basis = 'Below sea level.'; }
    else if (slope >= 35) { material = 'rock'; basis = 'Slope too steep to hold soil or snow.'; }
    else if (lat >= 75) { material = 'ice'; basis = 'Perennial polar ice.'; }
    else if (elev >= 3500) { material = 'snow'; basis = 'Above the snow line.'; }
    else if (elev >= 2800) {
      material = slope >= 18 ? 'rock' : 'tundra';
      basis = 'Alpine zone.';
    } else if (lat >= 66.5) {
      material = elev >= 1500 ? 'snow' : 'tundra';
      basis = 'Arctic / subarctic.';
    } else if (o.moisture !== undefined && num(o.moisture, 0.5) < 0.2 && lat >= 12 && lat <= 40) {
      material = 'sand'; basis = 'Arid subtropical belt with low moisture.';
    } else if (elev >= 1800) {
      material = lat < 55 && slope < 25 ? 'forest' : 'tundra';
      basis = 'Montane zone.';
    } else if (lat < 23.5) {
      material = (o.moisture !== undefined && num(o.moisture, 0.5) < 0.35) ? 'grass' : 'forest';
      basis = 'Tropical lowland.';
    } else if (lat >= 55) {
      material = 'forest'; basis = 'Boreal forest belt.';
    } else {
      material = (o.moisture !== undefined && num(o.moisture, 0.5) > 0.7) ? 'forest' : 'grass';
      basis = 'Temperate lowland.';
    }
  }
  var props = TERRAIN_MATERIALS[material];
  return {
    material: material,
    basis: basis,
    bodyId: body,
    albedo: props.albedo,
    roughness: props.roughness,
    rgb: props.rgb.slice(),
    hex: rgbToHex(props.rgb),
    friction: surfaceFriction(material)
  };
}

/* =====================================================================
 * Exhaust plume expansion + steam / deluge estimate
 * ===================================================================== */

/* ISA pressure (Pa) vs altitude: troposphere lapse-rate formula to
 * 11 km, isothermal stratosphere above. Sea level 101325 Pa,
 * 11 km ~22632 Pa, 50 km ~76 Pa. */
function standardAtmospherePressurePa(altitudeM) {
  var h = Math.max(0, num(altitudeM, 0));
  if (h <= 11000) {
    var T = STANDARD_TEMP_K - 0.0065 * h;
    return STANDARD_PRESSURE_PA * Math.pow(T / STANDARD_TEMP_K, 5.25588);
  }
  var p11 = STANDARD_PRESSURE_PA * Math.pow(216.65 / STANDARD_TEMP_K, 5.25588);
  return p11 * Math.exp(-9.80665 * (h - 11000) / (287.05 * 216.65));
}
function standardAtmosphereDensityKgM3(altitudeM) {
  var h = Math.max(0, num(altitudeM, 0));
  var T = h <= 11000 ? STANDARD_TEMP_K - 0.0065 * h : 216.65;
  return standardAtmospherePressurePa(h) / (287.05 * T);
}

/* Plume expansion regime from exit pressure vs ambient pressure.
 * ratio = p_exit / p_ambient:
 *   ratio > 1  underexpanded: expansion fans at the lip, plume balloons
 *   ratio ~ 1  optimally expanded: straight plume, minimal shock cells
 *   ratio < 1  overexpanded: oblique shocks pinch the plume, shock
 *              diamonds; below ~0.4 (Summerfield) flow separation risk
 *   ambient 0  vacuum: free expansion, no shock diamonds
 * Expansion half-angle is a calibrated log fit (14 deg at ratio 1,
 * ~34 deg at 10, capped 75 deg in vacuum), not a method-of-
 * characteristics solution. Shock-diamond strength peaks away from
 * ratio 1 and vanishes in vacuum. */
function plumeExpansion(options) {
  var o = opts(options);
  var pa = (o.ambientPressurePa !== undefined)
    ? Math.max(0, num(o.ambientPressurePa, STANDARD_PRESSURE_PA))
    : standardAtmospherePressurePa(num(o.altitudeM, 0));
  var pe = Math.max(0, num(o.exitPressurePa, STANDARD_PRESSURE_PA));
  var exitHalf = num(o.exitHalfAngleDeg, 12);
  if (pa <= 0) {
    return {
      regime: 'vacuum-expanded', pressureRatio: Infinity,
      ambientPressurePa: 0, exitPressurePa: pe,
      expansionHalfAngleDeg: 75, shockDiamonds: false,
      shockDiamondStrength: 0, separationRisk: false,
      relativePlumeWidth: Math.tan(75 * D2R) / Math.tan(exitHalf * D2R)
    };
  }
  var ratio = pe / pa;
  var regime, separationRisk = false;
  if (ratio > 1.15) regime = 'underexpanded';
  else if (ratio < 0.87) {
    regime = 'overexpanded';
    separationRisk = ratio < 0.4;
  } else regime = 'optimally-expanded';
  var angle = clamp(14 + 20 * Math.log10(Math.max(ratio, 1e-6)), 4, 75);
  var strength = clamp01(Math.abs(Math.log10(Math.max(ratio, 1e-6))));
  return {
    regime: regime,
    pressureRatio: ratio,
    ambientPressurePa: pa,
    exitPressurePa: pe,
    expansionHalfAngleDeg: angle,
    shockDiamonds: regime !== 'optimally-expanded',
    shockDiamondStrength: regime === 'optimally-expanded' ? 0 : strength,
    separationRisk: separationRisk,
    relativePlumeWidth: Math.tan(angle * D2R) / Math.tan(exitHalf * D2R)
  };
}

/* Steam / water-deluge estimate for a launch mount.
 * Exhaust kinetic power P = 0.5 * mdot * ve^2 (or thrust^2 / (2 mdot),
 * or 0.5 * thrust * ve). A stated fraction of that power is assumed to
 * reach the deluge water; boiling 1 kg from waterTempC takes
 * cp*(100-T) + L_v ~ 2.59 MJ from 20 C. Reports the water mass that
 * would absorb that heat by boiling, and, if a water flow is given,
 * how much actually flashes to steam and the steam-cloud volume at
 * 100 C / 1 atm (specific volume 1.673 m^3/kg). Most real deluge water
 * is acoustic suppression and runoff, not boiled — the fraction is an
 * explicit assumption, default 0.1. */
function steamDelugeEstimate(options) {
  var o = opts(options);
  var mdot = Math.max(0, num(o.exhaustMassFlowKgS, 0));
  var ve = Math.max(0, num(o.exhaustVelocityMs, 0));
  var thrust = Math.max(0, num(o.thrustN, 0));
  if (mdot > 0 && ve === 0 && thrust > 0) ve = thrust / mdot;
  if (ve > 0 && mdot === 0 && thrust > 0) mdot = thrust / ve;
  var powerW = 0.5 * mdot * ve * ve;
  var durationS = Math.max(0, num(o.durationS, 10));
  var fraction = clamp01(num(o.fractionHeatToWater, 0.1));
  var waterTempC = clamp(num(o.waterTempC, 20), 0, 100);
  var enthalpyPerKg = 4186 * (100 - waterTempC) + 2.257e6;
  var heatJ = fraction * powerW * durationS;
  var waterRequiredKg = heatJ / enthalpyPerKg;
  var waterSuppliedKg = (o.waterFlowKgS !== undefined)
    ? Math.max(0, num(o.waterFlowKgS, 0)) * durationS
    : waterRequiredKg;
  var steamMassKg = Math.min(waterSuppliedKg, waterRequiredKg);
  var steamVolumeM3 = steamMassKg * 1.673;
  return {
    exhaustPowerW: powerW,
    exhaustMassFlowKgS: mdot,
    exhaustVelocityMs: ve,
    durationS: durationS,
    fractionHeatToWater: fraction,
    heatToWaterJ: heatJ,
    enthalpyPerKgJ: enthalpyPerKg,
    waterRequiredKg: waterRequiredKg,
    waterRequiredLiters: waterRequiredKg,   // 1 kg water ~ 1 litre
    waterSuppliedKg: waterSuppliedKg,
    steamMassKg: steamMassKg,
    steamVolumeM3: steamVolumeM3,
    equivalentCloudRadiusM: steamVolumeM3 > 0
      ? Math.pow(3 * steamVolumeM3 / (4 * Math.PI), 1 / 3) : 0,
    residualHeatJ: Math.max(0, heatJ - steamMassKg * enthalpyPerKg)
  };
}

/* =====================================================================
 * Combined snapshot for the renderer / HUD
 * ===================================================================== */

/* One-call environment state. Sky colour uses the Earth scattering
 * model and is only returned for Earth (other bodies report their
 * weather/phenomena; their skies are not Earth-blue). Luminance for
 * exposure is estimated from illuminance * albedo / pi unless supplied. */
function environmentAt(options) {
  var o = opts(options);
  var bodyId = String(o.bodyId || 'earth').toLowerCase();
  var weather = weatherFor(bodyId);
  var distanceAU = num(o.distanceAU, weather ? weather.distanceAU : 1);
  var h = num(o.sunElevationDeg, 45);
  var irradiance = sunlightIntensity(distanceAU);
  var illuminance = sunlightIlluminanceLux(distanceAU, o.transmittance);
  var luminance = (o.luminanceCdM2 !== undefined)
    ? num(o.luminanceCdM2, 0)
    : illuminance * clamp01(num(o.albedo, 0.3)) / Math.PI *
      clamp01(Math.sin(Math.max(0, h) * D2R) + 0.02);
  var cloud = (o.cloudCoverage !== undefined || o.coverage !== undefined)
    ? cloudModel({
        coverage: num(o.cloudCoverage, num(o.coverage, 0)),
        thicknessKm: o.cloudThicknessKm,
        opticalDepth: o.cloudOpticalDepth,
        sunElevationDeg: h
      })
    : null;
  return {
    bodyId: bodyId,
    weather: weather,
    distanceAU: distanceAU,
    sunlightWm2: irradiance,
    illuminanceLux: illuminance,
    twilight: twilightPhase(h),
    sky: bodyId === 'earth' ? skyColor(o) : null,
    aurora: bodyId === 'earth'
      ? auroraModel({ geomagneticLatitudeDeg: o.geomagneticLatitudeDeg,
                      kp: o.kp, sunElevationDeg: h })
      : null,
    cityLightsFactor: bodyId === 'earth' ? cityLightsFactor(o) : 0,
    cloud: cloud,
    exposure: exposureAdaptation({
      luminanceCdM2: luminance,
      currentEV: o.currentEV,
      dtSeconds: o.dtSeconds
    }),
    estimatedLuminanceCdM2: luminance
  };
}


/* =====================================================================
 * Polish28 — sky / Sun / star realism (production maths, wired in app.js)
 *
 * Audit summary (full table in polish28.md): the Sun disc was a uniform
 * textured sphere (no limb darkening: limb/centre = 1.0 vs the real
 * ~0.37 in green light), star brightness compressed the Pogson scale
 * 1500:1 (Sirius to mag 6.5) into 7.7:1, every magnitude appeared at
 * the same twilight moment, B-V colours came from painted stops clamped
 * at B-V 2.0 (catalogue reaches 3.33), the surface dome kept noon
 * colours until a night mix, city lights burned at full emissive
 * intensity on the day side, and regolith phase brightness was pure
 * Lambert (full/quarter Moon ratio 3.14 vs the measured ~11).
 * ===================================================================== */

/* True angular diameter (deg) of the Sun (IAU nominal radius
 * 695,700 km) at a heliocentric distance. Earth 0.533, Mars 0.350,
 * Jupiter 0.102, Neptune 0.018. */
function sunAngularDiameterDeg(distanceKm) {
  var d = Math.max(SUN_RADIUS_KM, num(distanceKm, AU_KM));
  return 2 * Math.asin(SUN_RADIUS_KM / d) * R2D;
}

/* Quadratic limb darkening I(mu)/I(1) = 1 - u1(1-mu) - u2(1-mu)^2,
 * mu = cos(angle from disc centre). Coefficients are representative
 * visible-band values in the Claret/Hestroffer family: blue light
 * darkens most (limb/centre ~0.25 at 450 nm), red least (~0.45 at
 * 650 nm), green ~0.37 — the real disc edge is dimmer and redder
 * than the centre, which a uniform textured sphere cannot show. */
var LIMB_DARKENING_U = [[0.25, 0.30], [0.28, 0.35], [0.34, 0.41]]; /* R,G,B */
function limbDarkening(mu, channel) {
  var m = clamp01(num(mu, 1));
  var u = LIMB_DARKENING_U[channel] || LIMB_DARKENING_U[1];
  var x = 1 - m;
  return clamp01(1 - u[0] * x - u[1] * x * x);
}
function limbDarkeningRgb(mu) {
  return [limbDarkening(mu, 0), limbDarkening(mu, 1), limbDarkening(mu, 2)];
}

/* Pogson flux ratio: 5 magnitudes = 100x exactly. */
function pogsonFlux(magnitude) { return Math.pow(10, -0.4 * num(magnitude, 0)); }


/* Phase brightness. Lambert sphere phase function Phi(alpha) =
 * [sin alpha + (pi-alpha) cos alpha]/pi (alpha = Sun-body-observer
 * angle): full 1, quarter 1/pi. Regolith bodies add the Hapke
 * shadow-hiding opposition surge B(alpha) = B0/(1+tan(alpha/2)/h),
 * h ~ 0.07: the Moon's measured full/quarter ratio is ~11, Lambert
 * alone gives 3.14. B0 = 1.6 for the Moon in the renderer (ratio
 * ~7.4 after the surge; the rest is display headroom, disclosed —
 * full surge B0 ~2.6 would clip the disc against the fixed
 * exposure). Mercury B0 0.9, other regolith moons 0.6 class values;
 * atmosphere bodies 0 (their phase curves are not regolith). */
function lambertPhase(alphaDeg) {
  var a = clamp(num(alphaDeg, 0), 0, 180) * D2R;
  return (Math.sin(a) + (Math.PI - a) * Math.cos(a)) / Math.PI;
}
function oppositionSurge(alphaDeg, b0) {
  var B = Math.max(0, num(b0, 0));
  if (!(B > 0)) return 1;
  var a = clamp(num(alphaDeg, 0), 0, 179.9) * D2R;
  return 1 + B / (1 + Math.tan(a / 2) / 0.07);
}
function phaseBrightness(alphaDeg, b0) {
  return lambertPhase(alphaDeg) * oppositionSurge(alphaDeg, b0);
}



  return {
    skyColor: skyColor, twilightPhase: twilightPhase,
    sunAngularDiameterDeg: sunAngularDiameterDeg,
    limbDarkening: limbDarkening, limbDarkeningRgb: limbDarkeningRgb,
    pogsonFlux: pogsonFlux, lambertPhase: lambertPhase,
    oppositionSurge: oppositionSurge, phaseBrightness: phaseBrightness,
    sunlightIntensity: sunlightIntensity,
    sunlightIntensityAtDistanceM: sunlightIntensityAtDistanceM,
    sunlightIlluminanceLux: sunlightIlluminanceLux,
    exposureValueFromLuminance: exposureValueFromLuminance,
    luminanceFromExposureValue: luminanceFromExposureValue,
    exposureAdaptation: exposureAdaptation,
    toneMappingExposureForLuminance: toneMappingExposureForLuminance,
    shadowFactor: shadowFactor, discIrradiance: discIrradiance,
    discTiltT: discTiltT, ringShadowFactor: ringShadowFactor,
    surfaceShadowFactor: surfaceShadowFactor,
    auroraModel: auroraModel, auroraIntensity: auroraIntensity,
    cityLightsFactor: cityLightsFactor,
    cityLightsVisibility: cityLightsFactor,
    fresnelReflectance: fresnelReflectance, oceanGlint: oceanGlint,
    oceanGlintFactor: oceanGlintFactor,
    cloudOpticalDepth: cloudOpticalDepth, cloudModel: cloudModel,
    cloudShadowFactor: cloudShadowFactor,
    BODY_WEATHER: BODY_WEATHER, weatherFor: weatherFor,
    listWeatherBodies: listWeatherBodies,
    SUTTON_GRAVES_K: SUTTON_GRAVES_K,
    suttonGravesHeating: suttonGravesHeating, entryHeating: entryHeating,
    GAS_PROPERTIES: GAS_PROPERTIES, speedOfSound: speedOfSound,
    speedOfSoundAtTempC: speedOfSoundAtTempC,
    speedOfSoundForBody: speedOfSoundForBody,
    soundPropagation: soundPropagation,
    soundAttenuationDb: soundAttenuationDb,
    soundLevelAtDistance: soundLevelAtDistance,
    dopplerShift: dopplerShift, observedFrequency: observedFrequency,
    TERRAIN_MATERIALS: TERRAIN_MATERIALS,
    SURFACE_FRICTION: SURFACE_FRICTION,
    classifyTerrain: classifyTerrain, terrainMaterial: classifyTerrain,
    surfaceFriction: surfaceFriction,
    frictionCoefficient: frictionCoefficient,
    standardAtmospherePressurePa: standardAtmospherePressurePa,
    standardAtmosphereDensityKgM3: standardAtmosphereDensityKgM3,
    plumeExpansion: plumeExpansion, exhaustPlume: plumeExpansion,
    steamDelugeEstimate: steamDelugeEstimate,
    delugeEstimate: steamDelugeEstimate, environmentAt: environmentAt
  };
  });
})(typeof window !== 'undefined' ? window : globalThis);
