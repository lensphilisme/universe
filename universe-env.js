/* universe-env.js — environment / rendering physics for the Universe app.
 *
 * Classic script, no dependencies. In the browser it publishes
 * window.UniverseEnv; under Node it also sets module.exports (and
 * globalThis.UniverseEnv), so tests can import it for its side effect
 * exactly like universe-physics.js.
 *
 * Units are SI unless a name says otherwise: metres, seconds, pascals,
 * kelvin, W/m^2. Angles are degrees where the name says Deg. Colours are
 * [r,g,b] triples in 0..1, display-ready (sRGB-ish, tone-mapped by the
 * model), plus a 0xRRGGBB hex integer for THREE.Color.
 *
 * Honest scope: these are computed analytic models, not a radiative-
 * transfer / CFD / weather simulation. The sky is a single-scattering
 * Rayleigh+Mie approximation (no multiple scattering, no ozone Chappuis
 * band, no polarisation); aurora, cloud and plume models are calibrated
 * parametric fits; per-body weather is representative published values,
 * not a forecast. Each section notes its approximation where it matters.
 */
(function (root) {
'use strict';

/* ---------- small helpers ---------- */
function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
function clamp01(x) { return clamp(x, 0, 1); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(edge0, edge1, x) {
  var t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
function num(v, fallback) {
  var n = (v === undefined || v === null) ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function opts(o) { return (o && typeof o === 'object') ? o : {}; }
function rgbToHex(rgb) {
  var r = Math.round(clamp01(rgb[0]) * 255);
  var g = Math.round(clamp01(rgb[1]) * 255);
  var b = Math.round(clamp01(rgb[2]) * 255);
  return (r << 16) | (g << 8) | b;
}
var D2R = Math.PI / 180, R2D = 180 / Math.PI;
function vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vnorm(a) { return Math.hypot(a[0], a[1], a[2]); }
function vunit(a) {
  var n = vnorm(a);
  if (!(n > 0)) return [0, 0, 0];
  return [a[0] / n, a[1] / n, a[2] / n];
}
function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }

/* ---------- constants ---------- */
var SOLAR_CONSTANT_WM2 = 1361;          // total solar irradiance at 1 AU
var AU_M = 149597870700;
var AU_KM = 149597870.7;
var SPEED_OF_LIGHT_MS = 299792458;
var SUN_RADIUS_M = 695700000;
var EARTH_RADIUS_M = 6371000;
var STANDARD_PRESSURE_PA = 101325;
var STANDARD_TEMP_K = 288.15;

/* =====================================================================
 * Scattering: Rayleigh (molecules) + Mie (aerosols), airmass, sky colour
 * ===================================================================== */

/* Rayleigh volume scattering coefficient beta_R (1/m) at sea level.
 * beta = 8 pi^3 (n^2-1)^2 F / (3 N lambda^4), with n = 1.000293,
 * N = 2.547e25 molecules/m^3, King depolarisation factor F = 1.06.
 * Scales with air density: beta ~ (P/P0)(T0/T), or exp(-altitude/H). */
function rayleighCoefficient(wavelengthNm, options) {
  var o = opts(options);
  var lambdaM = Math.max(1, num(wavelengthNm, 550)) * 1e-9;
  var n = 1.000293, N = 2.547e25, F = 1.06;
  var beta = 8 * Math.pow(Math.PI, 3) * Math.pow(n * n - 1, 2) * F /
             (3 * N * Math.pow(lambdaM, 4));
  var densityRatio = 1;
  if (o.pressurePa !== undefined || o.temperatureK !== undefined) {
    densityRatio = (num(o.pressurePa, STANDARD_PRESSURE_PA) / STANDARD_PRESSURE_PA) *
                   (STANDARD_TEMP_K / Math.max(1, num(o.temperatureK, STANDARD_TEMP_K)));
  } else if (o.altitudeM !== undefined) {
    densityRatio = Math.exp(-Math.max(0, num(o.altitudeM, 0)) / 8000);
  }
  return beta * densityRatio;
}

/* Mie (aerosol) scattering coefficient beta_M (1/m) at the surface.
 * Angstrom law beta ~ lambda^-alpha (alpha ~ 1.3 continental aerosol),
 * anchored to aerosol optical depth at 550 nm. Turbidity T (Preetham):
 * T=2 is a clear day; tau_M(550) ~ 0.015 T, aerosol scale height 1.2 km,
 * so beta_M(550) = tau / 1200 m. Pass aerosolOpticalDepth550 to override. */
function mieCoefficient(wavelengthNm, options) {
  var o = opts(options);
  var lambda = Math.max(1, num(wavelengthNm, 550));
  var turbidity = Math.max(0, num(o.turbidity, 2));
  var tau550 = (o.aerosolOpticalDepth550 !== undefined)
    ? Math.max(0, num(o.aerosolOpticalDepth550, 0.03))
    : 0.015 * turbidity;
  var alpha = num(o.angstromExponent, 1.3);
  var beta = (tau550 / 1200) * Math.pow(lambda / 550, -alpha);
  if (o.altitudeM !== undefined) {
    beta *= Math.exp(-Math.max(0, num(o.altitudeM, 0)) / 1200);
  }
  return beta;
}

/* Coefficients + vertical optical depths for a set of wavelengths
 * (default RGB primaries 680/550/440 nm). Optical depth tau = beta * H
 * with H_R = 8 km, H_M = 1.2 km, reduced by altitude. */
function scatteringCoefficients(options) {
  var o = opts(options);
  var wavelengths = Array.isArray(o.wavelengthsNm) && o.wavelengthsNm.length
    ? o.wavelengthsNm : [680, 550, 440];
  var altitudeM = Math.max(0, num(o.altitudeM, 0));
  var rayleigh = [], mie = [], tauRayleigh = [], tauMie = [], tauTotal = [];
  wavelengths.forEach(function (lambda) {
    var br = rayleighCoefficient(lambda, o);
    var bm = mieCoefficient(lambda, o);
    rayleigh.push(br); mie.push(bm);
    /* beta already carries the altitude density factor; tau above the
     * observer is beta(altitude) * H for an exponential atmosphere. */
    var tr = br * 8000;
    var tm = bm * 1200;
    tauRayleigh.push(tr); tauMie.push(tm); tauTotal.push(tr + tm);
  });
  return {
    wavelengthsNm: wavelengths.slice(),
    rayleighPerM: rayleigh,
    miePerM: mie,
    tauRayleigh: tauRayleigh,
    tauMie: tauMie,
    tauTotal: tauTotal,
    turbidity: Math.max(0, num(o.turbidity, 2)),
    altitudeM: altitudeM
  };
}

/* Relative optical airmass vs sun elevation (empirical fit, ~1 at zenith,
 * ~5.6 at 10 deg, ~36.5 at the horizon). Infinity at/below the horizon:
 * the direct beam is blocked; twilight is handled in skyColor. */
function airmass(sunElevationDeg) {
  var h = num(sunElevationDeg, 90);
  if (h <= 0) return Infinity;
  if (h >= 90) return 1;
  return 1 / (Math.sin(h * D2R) + 0.15 * Math.pow(h + 3.885, -1.253));
}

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

/* =====================================================================
 * Eclipse / umbra shadow factor for a spacecraft (geometric)
 * ===================================================================== */

/* Umbra and penumbra cone radii at axial distance x behind the body
 * (anti-sunward). Ru shrinks and can vanish (annular geometry);
 * Rp grows. All lengths in the same unit. */
function umbraRadiusAt(bodyRadius, sunRadius, sunDistance, axialDistance) {
  var Rb = num(bodyRadius, 0), Rs = num(sunRadius, SUN_RADIUS_M);
  var D = Math.max(1, num(sunDistance, AU_M)), x = Math.max(0, num(axialDistance, 0));
  return Rb - x * (Rs - Rb) / D;
}
function penumbraRadiusAt(bodyRadius, sunRadius, sunDistance, axialDistance) {
  var Rb = num(bodyRadius, 0), Rs = num(sunRadius, SUN_RADIUS_M);
  var D = Math.max(1, num(sunDistance, AU_M)), x = Math.max(0, num(axialDistance, 0));
  return Rb + x * (Rs + Rb) / D;
}

/* Area of overlap of two circles (radii r0, r1, centre separation d). */
function circleOverlapArea(r0, r1, d) {
  if (d >= r0 + r1) return 0;
  if (d <= Math.abs(r1 - r0)) return Math.PI * Math.min(r0, r1) * Math.min(r0, r1);
  var a0 = r0 * r0 * Math.acos(clamp((d * d + r0 * r0 - r1 * r1) / (2 * d * r0), -1, 1));
  var a1 = r1 * r1 * Math.acos(clamp((d * d + r1 * r1 - r0 * r0) / (2 * d * r1), -1, 1));
  var a2 = 0.5 * Math.sqrt(Math.max(0,
    (-d + r0 + r1) * (d + r0 - r1) * (d - r0 + r1) * (d + r0 + r1)));
  return a0 + a1 - a2;
}

/* Fraction of direct sunlight reaching a spacecraft: 1 = full sun,
 * 0 = total umbra. Computed from the angular discs of Sun and body as
 * seen from the spacecraft (small-angle circle overlap), which yields
 * umbra / penumbra / annular geometry from one formula. Positions are
 * [x,y,z] in any consistent unit; radii in the same unit. Defaults:
 * body at origin with Earth radius, Sun at 1 AU on +X... caller should
 * pass real positions. Atmospheric refraction / limb darkening ignored. */
function eclipseShadow(options) {
  var o = opts(options);
  var sunPos = o.sunPosition || [AU_M, 0, 0];
  var bodyPos = o.bodyPosition || [0, 0, 0];
  var craftPos = o.spacecraftPosition || o.craftPosition || [0, 0, 0];
  var Rb = num(o.bodyRadius, EARTH_RADIUS_M);
  var Rs = num(o.sunRadius, SUN_RADIUS_M);
  var toSun = vsub(sunPos, craftPos);
  var toBody = vsub(bodyPos, craftPos);
  var distSun = vnorm(toSun), distBody = vnorm(toBody);
  var sunBodyDist = vnorm(vsub(sunPos, bodyPos));
  var antiSun = vunit(vsub(bodyPos, sunPos));
  var rel = vsub(craftPos, bodyPos);
  var axial = vdot(rel, antiSun);
  var perp = Math.sqrt(Math.max(0, vdot(rel, rel) - axial * axial));
  var result = {
    factor: 1,
    obscuredFraction: 0,
    state: 'sunlit',
    axialDistance: axial,
    perpendicularDistance: perp,
    umbraRadius: umbraRadiusAt(Rb, Rs, sunBodyDist, axial),
    penumbraRadius: penumbraRadiusAt(Rb, Rs, sunBodyDist, axial)
  };
  if (distBody <= Rb) {           // inside the body: no direct sun
    result.factor = 0; result.obscuredFraction = 1; result.state = 'umbra';
    return result;
  }
  if (!(distSun > 0) || !(distBody > 0)) return result;
  var alphaSun = Math.asin(clamp(Rs / distSun, 0, 1));
  var alphaBody = Math.asin(clamp(Rb / distBody, 0, 1));
  var cosSep = clamp(vdot(vunit(toSun), vunit(toBody)), -1, 1);
  var sep = Math.acos(cosSep);
  var overlap = circleOverlapArea(alphaSun, alphaBody, sep);
  var obscured = clamp01(overlap / (Math.PI * alphaSun * alphaSun));
  result.obscuredFraction = obscured;
  result.factor = 1 - obscured;
  result.sunAngularRadiusDeg = alphaSun * R2D;
  result.bodyAngularRadiusDeg = alphaBody * R2D;
  result.separationDeg = sep * R2D;
  if (obscured <= 0) result.state = 'sunlit';
  else if (obscured >= 1 - 1e-12) result.state = 'umbra';
  else if (sep + alphaBody <= alphaSun) result.state = 'annular';
  else result.state = 'penumbra';
  return result;
}
function shadowFactor(options) { return eclipseShadow(options).factor; }

/* =====================================================================
 * Polish25 — real shadow / eclipse geometry for drawn bodies.
 *
 * One geometry, every scale: shadow factors are computed in true
 * heliocentric kilometres (Sun at the origin) from true body radii,
 * whether the mesh on screen is the observatory's enlarged globe, the
 * simulation's true-LOCAL_K globe, a destination copy sharing the
 * material, or the borrowed globe in a surface sky. A moon's shadow
 * spot therefore covers the same fraction of its planet's disc in
 * every view — the real fraction — even where the disc itself is
 * drawn enlarged for navigation. Nothing here is a painted blob:
 * umbra/penumbra softness comes from the angular discs of Sun and
 * occluder (circleOverlapArea, the same maths eclipseShadow uses),
 * and the terminator softness from integrating a uniform solar disc.
 * ===================================================================== */
var SUN_RADIUS_KM = SUN_RADIUS_M / 1000; /* 695700, IAU nominal */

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
function shadowCanReach(occluder, target) {
  var oc = occluder.centreKm, tc = target.centreKm;
  var dSun = vnorm(oc);
  if (!(dSun > 0)) return false;
  var axis = [oc[0] / dSun, oc[1] / dSun, oc[2] / dSun]; /* anti-sun */
  var rel = vsub(tc, oc);
  var axial = vdot(rel, axis);
  if (axial < -target.radiusKm) return false;   /* target sunward of occluder */
  var perp2 = Math.max(0, vdot(rel, rel) - axial * axial);
  var pen = penumbraRadiusAt(occluder.radiusKm, SUN_RADIUS_KM, dSun,
                             Math.max(0, axial));
  var reach = pen + target.radiusKm;
  return perp2 <= reach * reach;
}

/* Active occluders for one drawn body, from its family candidates
 * (parent, moons, siblings — interplanetary shadows cannot occur:
 * every planet's umbra cone is far shorter than the closest approach
 * to any other planet; Jupiter's 87M km cone vs >=600M km to Saturn,
 * Venus's 0.95M km vs >=38M km to Earth). Sorted by potential
 * obscuration (angular area ratio, capped) and truncated to `max`
 * (the shader array size). Returns the candidate objects themselves. */
function shadowOccludersFor(target, candidates, max) {
  var cap = Math.max(0, Math.floor(num(max, 4)));
  var active = [];
  for (var i = 0; i < candidates.length; i++) {
    var c = candidates[i];
    if (c === target || c.id === target.id) continue;
    if (shadowCanReach(c, target)) active.push(c);
  }
  active.sort(function (a, b) {
    return shadowPotential(b, target) - shadowPotential(a, target);
  });
  return active.slice(0, cap);
}
function shadowPotential(occluder, target) {
  var dOcc = vnorm(vsub(occluder.centreKm, target.centreKm));
  var dSun = vnorm(target.centreKm);
  if (!(dSun > 0)) return 0;
  if (!(dOcc > 0)) return Infinity; /* ring entry: host centre == target centre; host shadow must never be capped out */
  var aOcc = Math.asin(clamp(occluder.radiusKm / dOcc, 0, 1));
  var aSun = Math.asin(clamp(SUN_RADIUS_KM / dSun, 0, 1));
  var ratio = aOcc / aSun;
  return ratio * ratio; /* uncapped: ordering only */
}

/* Shadow factor at one point in km (spacecraft, surface observer):
 * the minimum eclipseShadow factor over every body that can reach
 * the point. `bodies` entries: {id, centreKm, radiusKm}. A point
 * inside a body is the caller's problem (eclipseShadow returns 0). */
function pointShadowFactor(pointKm, bodies, excludeId) {
  var factor = 1;
  var probe = { centreKm: pointKm, radiusKm: 0 };
  for (var i = 0; i < bodies.length; i++) {
    var b = bodies[i];
    if (b.id === excludeId) continue;
    if (!shadowCanReach(b, probe)) continue;
    var f = eclipseShadow({
      sunPosition: [0, 0, 0], bodyPosition: b.centreKm,
      spacecraftPosition: pointKm,
      bodyRadius: b.radiusKm, sunRadius: SUN_RADIUS_KM
    }).factor;
    if (f < factor) factor = f;
    if (factor <= 0) break;
  }
  return factor;
}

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

/* ---- GLSL: one patched variant family for every body material ----
 * Injected at material creation, so the program count is unchanged:
 * each existing MeshStandardMaterial variant (map / no-map /
 * emissive / alphaMap / transparent-double-side ring) compiles the
 * same number of programs as before, with a longer fragment shader.
 * Fragment cost when no shadow can reach the body (the normal case):
 * one uniform branch. When active: per occluder a vec3 subtract,
 * length, dot and compare; asin/acos/circle-overlap only for
 * fragments inside the penumbra cone's angular reach. The ring test
 * runs only on ringed planets (uniform branch) and samples the ring
 * alpha strip only where the sun ray crosses the annulus. */
var SHADOW_MAX_OCCLUDERS = 4;
var SHADOW_GLSL_COMMON = [
  'uniform vec3 uSunDirWorld;',
  'uniform float uSunDiscSin;',
  'uniform float uShadowActive;',
  'uniform vec3 uBodyCentreKm;',
  'uniform mat3 uBodyFrame;',
  'uniform float uKmPerLocalUnit;',
  'uniform vec3 uUmbraGlow;',
  'uniform float uOpposition;',
  'uniform float uNightEmissive;',
  'uniform vec4 uOccluders[' + SHADOW_MAX_OCCLUDERS + '];',
  'uniform vec3 uRingNormal;',
  'uniform float uRingInnerKm;',
  'uniform float uRingOuterKm;',
  'uniform float uRingOpacity;',
  'uniform float uRingAlphaTex;',
  'uniform sampler2D uRingAlphaMap;',
  'varying vec3 vShadowLocalPos;',
  'float shadowCircleOverlap(float r0, float r1, float d){',
  ' if(d >= r0 + r1) return 0.0;',
  ' if(d <= abs(r1 - r0)){ float m = min(r0, r1); return 3.14159265 * m * m; }',
  ' float a0 = r0 * r0 * acos(clamp((d*d + r0*r0 - r1*r1) / (2.0*d*r0), -1.0, 1.0));',
  ' float a1 = r1 * r1 * acos(clamp((d*d + r1*r1 - r0*r0) / (2.0*d*r1), -1.0, 1.0));',
  ' float a2 = 0.5 * sqrt(max(0.0, (-d+r0+r1)*(d+r0-r1)*(d-r0+r1)*(d+r0+r1)));',
  ' return a0 + a1 - a2;',
  '}',
  'float shadowDiscIrradiance(float mu, float s){',
  ' if(s <= 0.0) return max(mu, 0.0);',
  ' if(mu >= s) return mu;',
  ' if(mu <= -s) return 0.0;',
  ' float beta = sqrt(max(0.0, 1.0 - mu*mu));',
  ' float x0 = -mu / beta;',
  ' float a = clamp(x0 / s, -1.0, 1.0);',
  ' float root = sqrt(max(0.0, s*s - x0*x0));',
  ' float segArea = s*s*acos(a) - x0*root;',
  ' float segMoment = 0.6666667 * root*root*root;',
  ' return (mu*segArea + beta*segMoment) / (3.14159265*s*s);',
  '}',
  'vec3 shadowFactorAt(){',
  ' if(uShadowActive < 0.5) return vec3(1.0);',
  ' vec3 pKm = uBodyCentreKm + (uBodyFrame * normalize(vShadowLocalPos))',
  '   * (length(vShadowLocalPos) * uKmPerLocalUnit);',
  ' float distSun = length(pKm);',
  ' vec3 sunDir = -pKm / distSun;',
  ' float sunAng = asin(clamp(' + SUN_RADIUS_KM.toFixed(1) + ' / distSun, 0.0, 1.0));',
  ' float factor = 1.0;',
  ' for(int i = 0; i < ' + SHADOW_MAX_OCCLUDERS + '; i++){',
  '  vec4 occ = uOccluders[i];',
  '  if(occ.w <= 0.0) continue;',
  '  vec3 toOcc = occ.xyz - pKm;',
  '  float distOcc = length(toOcc);',
  '  if(distOcc <= occ.w){ factor = 0.0; continue; }',
  '  float occAng = asin(clamp(occ.w / distOcc, 0.0, 1.0));',
  '  float cosSep = dot(sunDir, toOcc / distOcc);',
  '  if(cosSep < cos(sunAng + occAng)) continue;',
  '  float sep = acos(clamp(cosSep, -1.0, 1.0));',
  '  float overlap = shadowCircleOverlap(sunAng, occAng, sep);',
  '  factor = min(factor, 1.0 - overlap / (3.14159265*sunAng*sunAng));',
  ' }',
  ' if(uRingOuterKm > 0.0 && factor > 0.0){',
  '  float denom = dot(sunDir, uRingNormal);',
  '  if(abs(denom) > 1e-12){',
  '   vec3 rel = uBodyCentreKm - pKm;',
  '   float t = dot(rel, uRingNormal) / denom;',
  '   if(t > 0.0){',
  '    vec3 hit = pKm + sunDir * t;',
  '    float r = length(hit - uBodyCentreKm);',
  '    float w = t * (' + SUN_RADIUS_KM.toFixed(1) + ' / distSun);',
  '    float edge = min(r - uRingInnerKm, uRingOuterKm - r);',
  '    float cover = smoothstep(-w, w, edge);',
  '    if(cover > 0.0){',
  '     float opacity = uRingOpacity;',
  '     if(uRingAlphaTex > 0.5){',
  '      float u = clamp((r - uRingInnerKm) / (uRingOuterKm - uRingInnerKm), 0.0, 1.0);',
  '      opacity *= texture2D(uRingAlphaMap, vec2(u, 0.5)).a;',
  '     }',
  '     factor = min(factor, 1.0 - cover * clamp(opacity, 0.0, 1.0));',
  '    }',
  '   }',
  '  }',
  ' }',
  ' return mix(uUmbraGlow, vec3(1.0), clamp(factor, 0.0, 1.0));',
  '}'
].join('\n');
var SHADOW_GLSL_VERTEX_COMMON = [
  'uniform vec3 uSunDirWorld;',
  'varying vec3 vShadowLocalPos;',
  'varying vec3 vSunDirView;'
].join('\n');
var SHADOW_GLSL_VERTEX_MAIN = [
  'vShadowLocalPos = position;',
  'vSunDirView = normalize((viewMatrix * vec4(uSunDirWorld, 0.0)).xyz);'
].join('\n');
var SHADOW_GLSL_DISC_WRAPPER = [
  'void RE_DirectDisc(const in IncidentLight directLight,',
  '  const in vec3 geometryPosition, const in vec3 geometryNormal,',
  '  const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal,',
  '  const in PhysicalMaterial material, inout ReflectedLight reflectedLight){',
  ' float mu = dot(geometryNormal, directLight.direction);',
  ' float s = uSunDiscSin;',
  ' if(mu <= -s) return;',
  ' vec3 n2 = geometryNormal;',
  ' if(s > 0.0 && mu < s){',
  '  float f = shadowDiscIrradiance(mu, s);',
  '  float theta = acos(clamp(mu, -1.0, 1.0));',
  '  float phi = acos(clamp(f, 0.0, 1.0));',
  '  float tn = tan(theta - phi);',
  '  float t = tn / (sin(theta) - tn * mu);',
  '  n2 = normalize(geometryNormal + directLight.direction * t);',
  ' }',
  ' RE_Direct_Physical(directLight, geometryPosition, n2, geometryViewDir,',
  '   geometryClearcoatNormal, material, reflectedLight);',
  /* Polish28 opposition surge (Hapke shadow-hiding): regolith bodies
   * brighten sharply near zero phase angle, where the phase angle
   * is between the Sun direction and the view direction — the same
   * for every fragment of a distant disc, in every scale/view.
   * uOpposition is B0 (Moon 1.6, Mercury 0.9, regolith moons 0.6,
   * atmosphere bodies 0); branch is uniform per material. */
  ' if(uOpposition > 0.0){',
  '  float cosA = clamp(dot(directLight.direction, geometryViewDir), -1.0, 1.0);',
  '  float tanHalf = sqrt(max(0.0, (1.0 - cosA) / max(1e-6, 1.0 + cosA)));',
  '  reflectedLight.directDiffuse *= 1.0 + uOpposition / (1.0 + tanHalf / 0.07);',
  ' }',
  '}'
].join('\n');

/* Default uniform set for one body material. THREE is passed in so
 * this module stays dependency-free under Node tests. Values are
 * written per frame by the app; identity/zero defaults are safe
 * (shadow inactive) before the first update. */
function makeShadowUniforms(THREE) {
  var occluders = [];
  for (var i = 0; i < SHADOW_MAX_OCCLUDERS; i++) {
    occluders.push(new THREE.Vector4(0, 0, 0, 0));
  }
  return {
    uSunDirWorld: { value: new THREE.Vector3(1, 0, 0) },
    uSunDiscSin: { value: 0 },
    uShadowActive: { value: 0 },
    uBodyCentreKm: { value: new THREE.Vector3() },
    uBodyFrame: { value: new THREE.Matrix3() },
    uKmPerLocalUnit: { value: 1 },
    uUmbraGlow: { value: new THREE.Vector3(0, 0, 0) },
    uOpposition: { value: 0 },
    uNightEmissive: { value: 0 },
    uOccluders: { value: occluders },
    uRingNormal: { value: new THREE.Vector3(0, 1, 0) },
    uRingInnerKm: { value: 0 },
    uRingOuterKm: { value: 0 },
    uRingOpacity: { value: 0 },
    uRingAlphaTex: { value: 0 },
    uRingAlphaMap: { value: null }
  };
}

/* Patch one MeshStandardMaterial for disc terminator + analytic
 * eclipse/transit/ring shadows. opts: {THREE, uniforms} — uniforms
 * may be shared between materials of the same body (globe + clouds).
 * The point-light loop's direction is overridden with the true
 * body-centre sun direction: the scene point light sits at the Sun's
 * centre, but drawn bodies are enlarged, so its raw direction would
 * shift the terminator by asin(drawnRadius / sceneDistance) — 4.4
 * degrees for Earth in the observatory, 2.3 for Jupiter. Parallel
 * rays along the centre direction plus the finite-disc irradiance
 * above give the real terminator in both scales. Directional lights
 * (destination/surface sun) already carry the true direction and
 * only gain the disc softening. If the vendored three chunk text
 * ever changes, the replacements below simply do not fire and the
 * material keeps stock lighting plus the shadow factor — the test
 * suite pins the chunk strings so that cannot happen silently. */
function patchBodyMaterial(material, options) {
  var o = opts(options);
  var THREE = o.THREE;
  var uniforms = o.uniforms || makeShadowUniforms(THREE);
  var chunk = (THREE && THREE.ShaderChunk &&
               THREE.ShaderChunk.lights_fragment_begin) || '';
  material.userData.shadowUniforms = uniforms;
  material.customProgramCacheKey = function () { return 'polish28-sky-v1'; };
  material.onBeforeCompile = function (shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>',
               '#include <common>\n' + SHADOW_GLSL_VERTEX_COMMON)
      .replace('#include <begin_vertex>',
               '#include <begin_vertex>\n' + SHADOW_GLSL_VERTEX_MAIN);
    var lightsBegin = chunk;
    if (lightsBegin) {
      lightsBegin = lightsBegin.replace(
        'getPointLightInfo( pointLight, geometryPosition, directLight );',
        'getPointLightInfo( pointLight, geometryPosition, directLight );\n' +
        '\t\tdirectLight.direction = normalize( vSunDirView );');
      /* RE_Direct -> RE_DirectDisc for the point loop (first
       * occurrence) and the directional loop (after its getter);
       * spot/sun loops keep stock behaviour. */
      var reCall = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
      var reDisc = 'RE_DirectDisc( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
      lightsBegin = lightsBegin.replace(reCall, reDisc);
      var dirAt = lightsBegin.indexOf('getDirectionalLightInfo');
      if (dirAt >= 0) {
        var head = lightsBegin.slice(0, dirAt);
        var tail = lightsBegin.slice(dirAt).replace(reCall, reDisc);
        lightsBegin = head + tail;
      }
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>',
               '#include <common>\n' + SHADOW_GLSL_COMMON +
               '\nvarying vec3 vSunDirView;')
      .replace('#include <lights_physical_pars_fragment>',
               '#include <lights_physical_pars_fragment>\n' +
               SHADOW_GLSL_DISC_WRAPPER)
      /* Polish28 city lights: emissive night-lights texture must not
       * burn on the day side. Gate by the fragment's true solar
       * zenith cosine in the canonical km frame (frame-independent:
       * observatory, sim, destination and borrowed surface-sky Earth
       * all agree), ramping through twilight. uNightEmissive is set
       * only on Earth; every other body has black emissive anyway.
       * The app keeps uBodyFrame fresh for flagged bodies. */
      .replace('#include <emissivemap_fragment>',
               '#include <emissivemap_fragment>\n' +
               'if(uNightEmissive > 0.5){' +
               ' vec3 nKm = uBodyFrame * normalize(vShadowLocalPos);' +
               ' float muKm = dot(nKm, -normalize(uBodyCentreKm));' +
               ' totalEmissiveRadiance *= 1.0 - smoothstep(-0.12, 0.08, muKm); }')
      .replace('#include <lights_fragment_begin>',
               lightsBegin || '#include <lights_fragment_begin>')
      .replace('#include <lights_fragment_end>',
               '#include <lights_fragment_end>\n' +
               '{ vec3 shadowF = shadowFactorAt();\n' +
               '  reflectedLight.directDiffuse *= shadowF;\n' +
               '  reflectedLight.directSpecular *= shadowF;\n' +
               '  reflectedLight.indirectDiffuse *= shadowF;\n' +
               '  reflectedLight.indirectSpecular *= shadowF; }');
  };
  return uniforms;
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

/* Display brightness for a catalogue star. The true Sirius-to-mag-6.5
 * flux ratio is ~1500:1, far beyond an 8-bit additive sprite over a
 * Milky Way background; a flux^0.4 shoulder (disclosed compression,
 * exponent on flux, so the magnitude scale is compressed 2.5x, not
 * the old 3.6x) gives 19:1 with mag 6.5 still visible at 0.10.
 * Normalised so Sirius (mag -1.44 in HYG) renders at 1.9. */
function starDisplayBrightness(magnitude) {
  var m = num(magnitude, 6.5);
  return clamp(1.9 * Math.pow(10, -0.16 * (m + 1.44)), 0.06, 2.4);
}

/* B-V colour index -> RGB via effective temperature (Ballesteros
 * 2012: T = 4600[1/(0.92 BV+1.7) + 1/(0.92 BV+0.62)]) and a
 * Planckian-locus approximation (Helland), normalised to max
 * channel 1. Replaces painted colour stops that clamped at BV 2.0;
 * the catalogue's reddest stars (BV 3.33, T ~2400 K) now render
 * deep red instead of the BV-2 orange. */
function bvTemperatureK(bv) {
  var b = clamp(num(bv, 0.4), -0.4, 3.5);
  return 4600 * (1 / (0.92 * b + 1.7) + 1 / (0.92 * b + 0.62));
}
function bvToRgb(bv) {
  var t = bvTemperatureK(bv) / 100;
  var r = t <= 66 ? 1 : clamp01(1.292936 * Math.pow(t - 60, -0.1332047));
  var g = t <= 66
    ? clamp01((99.470802 * Math.log(t) - 161.119568) / 255)
    : clamp01((288.122169 * Math.pow(t - 60, -0.0755148)) / 255);
  var b = t >= 66 ? 1
    : (t <= 19 ? 0 : clamp01((138.517731 * Math.log(t - 10) - 305.044793) / 255));
  var mx = Math.max(r, g, b, 1e-9);
  return [r / mx, g / mx, b / mx];
}

/* Naked-eye limiting magnitude vs Sun elevation. Earth anchors:
 * sunset ~-2 (no stars), civil twilight end (-6) mag ~1, nautical
 * (-12) mag ~4, astronomical (-18) mag 6.5. Mars dust twilight
 * lasts longer (full dark near -20, as the old dome timing had).
 * Airless: no sky brightness, the limit is eye adaptation against
 * sunlit ground — bright stars only while the Sun is up, full
 * catalogue once it is ~10 deg down. Calibrated approximations,
 * disclosed; the shape (bright stars first) is the real behaviour
 * the old uniform opacity lacked. */
function limitingMagnitude(sunElevationDeg, kind) {
  var h = num(sunElevationDeg, -90);
  if (kind === 'airless') return clamp(6.5 - 0.65 * Math.max(0, h + 10), -2, 6.5);
  var span = kind === 'mars' ? 20 : 18;
  return -2 + 8.5 * Math.pow(clamp01(-h / span), 0.9);
}
function starVisibility(magnitude, limitMag) {
  return smoothstep(-0.75, 0.75, num(limitMag, 6.5) - num(magnitude, 6.5));
}
/* Representative magnitude of each HYG display bin (app.js bins:
 * <0, 0-1.5, 1.5-3, 3-4.5, 4.5-6.5). */
var STAR_BIN_MAG = [-0.5, 0.75, 2.25, 3.75, 5.5];

/* Direct-beam atmospheric transmittance per RGB channel (680/550/
 * 440 nm) at a Sun elevation: exp(-tau * airmass). Earth tau is the
 * Rayleigh+Mie total from scatteringCoefficients; Mars/Titan taus
 * are disclosed dust/haze approximations (blue extinguished most).
 * Below the horizon the beam is gone; twilight brightness is the
 * caller's fade. */
var SKY_TAU_RGB = {
  mars: [0.30, 0.40, 0.55],
  titan: [0.80, 1.00, 1.30]
};
function sunTransmittanceRgb(sunElevationDeg, bodyId) {
  var h = num(sunElevationDeg, 45);
  if (h <= 0) return [0, 0, 0];
  var tau = SKY_TAU_RGB[bodyId] || scatteringCoefficients({}).tauTotal;
  var m = airmass(h);
  return tau.map(function (t) { return Math.exp(-t * m); });
}
/* Colour/brightness factors relative to a high Sun (50 deg), for
 * tinting the surface dome, Sun disc and forward-scatter halo as
 * the Sun sinks: the disc reddens (blue extinguished first), the
 * zenith darkens and deepens, the horizon follows the beam.
 * Factors are <= 1 per channel; sun is normalised to max 1 so it
 * carries colour only, brightness rides sunBrightness. */
function skyTintFactors(sunElevationDeg, bodyId) {
  var h = num(sunElevationDeg, 45);
  var ref = sunTransmittanceRgb(50, bodyId);
  var cur = sunTransmittanceRgb(Math.max(h, 0.05), bodyId);
  var ratio = cur.map(function (c, i) { return ref[i] > 0 ? c / ref[i] : 0; });
  var twilight = h >= 0 ? 1 : Math.exp(h / 3.5);
  var mx = Math.max(ratio[0], ratio[1], ratio[2], 1e-9);
  return {
    sun: ratio.map(function (r) { return clamp01(r / mx); }),
    sunBrightness: clamp01(mx * twilight),
    /* Zenith light is scattered from high, still-sunlit air: it
     * darkens far less than the direct beam and stays blue, hence
     * the weak exponent and floor. The horizon follows the beam
     * more closely but is azimuth-averaged here (the dome's
     * twilight term carries the near-Sun glow), so it too is
     * floored rather than going pure red all around. */
    zen: ratio.map(function (r) { return clamp01((0.25 + 0.75 * Math.pow(r, 0.25)) * twilight); }),
    hor: ratio.map(function (r) { return clamp01((0.30 + 0.70 * Math.sqrt(r)) * twilight); })
  };
}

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

/* ---------- exports ---------- */
var UniverseEnv = {
  version: '1.0.0',
  constants: {
    SOLAR_CONSTANT_WM2: SOLAR_CONSTANT_WM2,
    AU_M: AU_M, AU_KM: AU_KM,
    SPEED_OF_LIGHT_MS: SPEED_OF_LIGHT_MS,
    SUN_RADIUS_M: SUN_RADIUS_M,
    EARTH_RADIUS_M: EARTH_RADIUS_M,
    STANDARD_PRESSURE_PA: STANDARD_PRESSURE_PA,
    STANDARD_TEMP_K: STANDARD_TEMP_K
  },
  /* scattering / sky */
  rayleighCoefficient: rayleighCoefficient,
  mieCoefficient: mieCoefficient,
  scatteringCoefficients: scatteringCoefficients,
  airmass: airmass,
  skyColor: skyColor,
  twilightPhase: twilightPhase,
  sunAngularDiameterDeg: sunAngularDiameterDeg,
  limbDarkening: limbDarkening,
  limbDarkeningRgb: limbDarkeningRgb,
  pogsonFlux: pogsonFlux,
  starDisplayBrightness: starDisplayBrightness,
  bvTemperatureK: bvTemperatureK,
  bvToRgb: bvToRgb,
  limitingMagnitude: limitingMagnitude,
  starVisibility: starVisibility,
  STAR_BIN_MAG: STAR_BIN_MAG,
  sunTransmittanceRgb: sunTransmittanceRgb,
  skyTintFactors: skyTintFactors,
  lambertPhase: lambertPhase,
  oppositionSurge: oppositionSurge,
  phaseBrightness: phaseBrightness,
  /* sunlight / exposure */
  sunlightIntensity: sunlightIntensity,
  sunlightIntensityAtDistanceM: sunlightIntensityAtDistanceM,
  sunlightIlluminanceLux: sunlightIlluminanceLux,
  exposureValueFromLuminance: exposureValueFromLuminance,
  luminanceFromExposureValue: luminanceFromExposureValue,
  exposureAdaptation: exposureAdaptation,
  toneMappingExposureForLuminance: toneMappingExposureForLuminance,
  /* eclipse */
  umbraRadiusAt: umbraRadiusAt,
  penumbraRadiusAt: penumbraRadiusAt,
  eclipseShadow: eclipseShadow,
  shadowFactor: shadowFactor,
  discIrradiance: discIrradiance,
  discTiltT: discTiltT,
  shadowCanReach: shadowCanReach,
  shadowOccludersFor: shadowOccludersFor,
  pointShadowFactor: pointShadowFactor,
  ringShadowFactor: ringShadowFactor,
  surfaceShadowFactor: surfaceShadowFactor,
  makeShadowUniforms: makeShadowUniforms,
  patchBodyMaterial: patchBodyMaterial,
  SHADOW_MAX_OCCLUDERS: SHADOW_MAX_OCCLUDERS,
  /* aurora / city lights / glint / clouds */
  auroraModel: auroraModel,
  auroraIntensity: auroraIntensity,
  cityLightsFactor: cityLightsFactor,
  cityLightsVisibility: cityLightsFactor,
  fresnelReflectance: fresnelReflectance,
  oceanGlint: oceanGlint,
  oceanGlintFactor: oceanGlintFactor,
  cloudOpticalDepth: cloudOpticalDepth,
  cloudModel: cloudModel,
  cloudShadowFactor: cloudShadowFactor,
  /* weather */
  BODY_WEATHER: BODY_WEATHER,
  weatherFor: weatherFor,
  listWeatherBodies: listWeatherBodies,
  /* entry heating */
  SUTTON_GRAVES_K: SUTTON_GRAVES_K,
  suttonGravesHeating: suttonGravesHeating,
  entryHeating: entryHeating,
  /* sound */
  GAS_PROPERTIES: GAS_PROPERTIES,
  speedOfSound: speedOfSound,
  speedOfSoundAtTempC: speedOfSoundAtTempC,
  speedOfSoundForBody: speedOfSoundForBody,
  soundPropagation: soundPropagation,
  soundAttenuationDb: soundAttenuationDb,
  soundLevelAtDistance: soundLevelAtDistance,
  dopplerShift: dopplerShift,
  observedFrequency: observedFrequency,
  /* terrain / friction */
  TERRAIN_MATERIALS: TERRAIN_MATERIALS,
  SURFACE_FRICTION: SURFACE_FRICTION,
  classifyTerrain: classifyTerrain,
  terrainMaterial: classifyTerrain,
  surfaceFriction: surfaceFriction,
  frictionCoefficient: frictionCoefficient,
  /* plume / deluge / atmosphere */
  standardAtmospherePressurePa: standardAtmospherePressurePa,
  standardAtmosphereDensityKgM3: standardAtmosphereDensityKgM3,
  plumeExpansion: plumeExpansion,
  exhaustPlume: plumeExpansion,
  steamDelugeEstimate: steamDelugeEstimate,
  delugeEstimate: steamDelugeEstimate,
  /* combined */
  environmentAt: environmentAt
};

root.UniverseEnv = UniverseEnv;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = UniverseEnv;
}
})(typeof window !== 'undefined' ? window : globalThis);
