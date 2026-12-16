/* universe-human.js — human immersion, spatial audio, live Earth weather,
 * and validation helpers for the Universe app.
 *
 * Classic script, no dependencies. In the browser it publishes
 * window.UniverseHuman; under Node it also sets module.exports (and
 * globalThis.UniverseHuman), matching universe-env.js / universe-sim.js.
 * Browser APIs (Web Audio, fetch, AbortController) are guarded and only
 * touched when the caller explicitly asks (audio init is lazy, intended
 * to be called from a user gesture).
 *
 * Units are SI unless a name says otherwise: metres, seconds, m/s,
 * m/s^2, pascals, kelvin, kg, W/m^2. Vectors are [x, y, z] arrays.
 *
 * Honest scope: physiology, camera shake and structure-borne audio gains
 * are named parametric approximations (labelled APPROX / CALIBRATION
 * below), not medical or acoustic certification. Orbital, audio-delay,
 * Doppler, Mach and Sutton-Graves quantities are computed from the
 * stated formulas and cited constants. Live weather is parsed from the
 * Open-Meteo response only; on any failure it returns null rather than
 * fabricating values.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseHuman = api;
})(typeof window !== 'undefined' ? window
    : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* ---------------- named constants (cited) ---------------- */
  var G0 = 9.80665;              // standard gravity, m/s^2 (exact, CGPM)
  var C_LIGHT = 299792458;       // speed of light, m/s (exact, SI)
  var GAMMA_AIR = 1.4;           // ratio of specific heats, dry air approx
  var R_AIR = 287.05;            // specific gas constant dry air, J/(kg K)
  var STEFAN_BOLTZMANN = 5.670374419e-8; // W/(m^2 K^4), exact SI value

  /* Surface gravity, m/s^2. Earth is standard gravity g0; Moon 1.62 and
   * Mars 3.71 are the rounded NASA planetary-fact-sheet values. */
  var SURFACE_GRAVITY_MS2 = { earth: G0, moon: 1.62, mars: 3.71 };

  /* Earth gravitational parameter and radii, matching universe-sim.js /
   * universe-physics.js so modules agree. Mean Earth-Moon distance is
   * the commonly published 384,400 km. */
  var MU_EARTH = 3.986004418e14; // m^3/s^2
  var EARTH_RADIUS_M = 6371000;
  var EARTH_MOON_DISTANCE_M = 384400000;

  /* APPROX physiology: relaxed, untrained, no anti-G suit, sustained
   * +Gz (blood driven head-to-foot). Aerospace-medicine references put
   * greyout onset around 3.5-4.5 g, blackout around 4.5-5.5 g and
   * G-LOC around 5-6 g, with wide individual variation; the midpoints
   * below are a named approximation for immersion, not a medical model.
   * Negative-G redout onset is roughly -2 to -3 g. */
  var GREYOUT_ONSET_G = 4;
  var BLACKOUT_ONSET_G = 5;
  var GLOC_ONSET_G = 6;
  var REDOUT_ONSET_G = -2.5;
  /* CALIBRATION: exposure-dose integration. Dose accrues at
   * (gz - onset) / scale per second, saturates at 1, and recovers
   * exponentially with the time constant below once gz drops under
   * the onset, so a brief spike does not black the pilot out but
   * sustained load does. */
  var GREYOUT_DOSE_SCALE_G = 2;
  var BLACKOUT_DOSE_SCALE_G = 1.5;
  var G_RECOVERY_TAU_S = 3;

  /* CALIBRATION: camera shake. Amplitude is normalised 0..1 against a
   * reference dynamic pressure of the order of a launcher max-Q
   * (tens of kPa) plus a thrust-fraction term; amplitudeM scales that
   * by a display displacement. These are feel parameters, not measured
   * structural response. */
  var SHAKE_Q_REFERENCE_PA = 35000;
  var SHAKE_Q_WEIGHT = 0.7;
  var SHAKE_THRUST_WEIGHT = 0.5;
  var SHAKE_MAX_DISPLACEMENT_M = 0.02;
  var SHAKE_BASE_FREQUENCY_HZ = 8;
  var SHAKE_FREQUENCY_SPAN_HZ = 22;

  /* EVA defaults. Suit pressure: NASA EMU nominal 4.3 psia = 29.6 kPa.
   * RCS budget: NASA SAFER delta-v is about 3 m/s (10 ft/s). Oxygen
   * rate: a moderate EVA metabolic rate of roughly 250 W at about
   * 20.1 kJ per litre of O2 is ~0.75 L/min, i.e. ~1.8e-5 kg/s at
   * 1.429 g/L (APPROX; scales with activityFactor). The default oxygen
   * mass is a caller-overridable budget parameter, not a claimed tank
   * capacity. */
  var EVA_SUIT_PRESSURE_PA = 29600;
  var EVA_RCS_DELTA_V_MS = 3.05;
  var EVA_OXYGEN_RATE_KG_S = 1.8e-5;
  var EVA_DEFAULT_OXYGEN_KG = 0.45;
  /* CALIBRATION: once oxygen is exhausted suit pressure decays toward
   * vacuum with this time constant in the model. */
  var EVA_PRESSURE_DECAY_TAU_S = 120;

  /* APPROX: below this ambient pressure the exterior audio model treats
   * the medium as vacuum (no airborne sound). Structure-borne gain is a
   * CALIBRATION feel parameter for interior/contact listening. */
  var VACUUM_PRESSURE_THRESHOLD_PA = 1;
  var STRUCTURE_BORNE_GAIN = 0.35;
  var SONIC_BOOM_REARM_MACH = 0.95; // CALIBRATION hysteresis

  var WEATHER_TIMEOUT_MS = 8000;    // CALIBRATION network timeout
  var OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

  /* Sutton-Graves stagnation-point heating q = k sqrt(rho/Rn) v^3,
   * k in SI (q W/m^2, rho kg/m^3, Rn m, v m/s). Earth-air 1.7415e-4 and
   * Mars/Venus CO2 1.90e-4, matching universe-env.js. */
  var SUTTON_GRAVES_K = { earth: 1.7415e-4, mars: 1.9027e-4, venus: 1.90e-4 };

  /* ---------------- small helpers ---------------- */
  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function clamp01(x) { return clamp(x, 0, 1); }
  function num(v, fallback) {
    var n = (v === undefined || v === null) ? NaN : Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function opts(o) { return (o && typeof o === 'object') ? o : {}; }
  function isVec(v) {
    return Array.isArray(v) && v.length === 3 &&
      v.every(function (x) { return Number.isFinite(Number(x)); });
  }
  function vec(v, fallback) {
    if (isVec(v)) return [Number(v[0]), Number(v[1]), Number(v[2])];
    if (fallback) return fallback.slice();
    throw new TypeError('expected a finite [x, y, z] vector');
  }
  function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vscale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vcross(a, b) {
    return [a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]];
  }
  function vnorm(a) { return Math.hypot(a[0], a[1], a[2]); }
  function vunit(a) {
    var n = vnorm(a);
    return n > 0 ? vscale(a, 1 / n) : [0, 0, 0];
  }

  /* =====================================================================
   * G-force model
   * ===================================================================== */

  /* Proper (felt) acceleration = coordinate acceleration - gravity
   * vector. At rest on Earth (a = 0, gravity = [0,0,-g0] for z-up) the
   * felt acceleration is +g0 upward; in free fall (a = gravity) it is
   * zero. `gravity` may be a vector, or a scalar magnitude applied
   * along -up. `up` is the body up axis (head direction), default +Z. */
  function properAcceleration(input) {
    var o = opts(input);
    var a = vec(o.acceleration, [0, 0, 0]);
    var up = vunit(vec(o.up, [0, 0, 1]));
    var gravity;
    if (isVec(o.gravity)) gravity = vec(o.gravity);
    else gravity = vscale(up, -num(o.gravityMs2, G0));
    return vsub(a, gravity);
  }

  /* Load factor in g. Accepts either an options object (see
   * properAcceleration) or (accelerationVector, gravityVector). */
  function loadFactor(input, gravityVector) {
    var proper = isVec(input)
      ? properAcceleration({ acceleration: input, gravity: gravityVector })
      : properAcceleration(input);
    return vnorm(proper) / G0;
  }

  /* Full G snapshot: magnitude load factor, signed +Gz along body up,
   * lateral/forward components, weightlessness and instant regime. */
  function gForceModel(input) {
    var o = opts(input);
    var up = vunit(vec(o.up, [0, 0, 1]));
    var proper = properAcceleration(o);
    var gz = vdot(proper, up) / G0;
    var load = vnorm(proper) / G0;
    return {
      properAccelerationMs2: proper,
      loadFactorG: load,
      gz: gz,
      lateralG: vnorm(vsub(proper, vscale(up, vdot(proper, up)))) / G0,
      weightlessnessFactor: weightlessnessFactor(load),
      regime: gRegime(gz)
    };
  }

  /* Instantaneous regime from signed +Gz against the APPROX thresholds
   * above. Sustained effect needs stepGExposure; this is onset only. */
  function gRegime(gz) {
    var g = num(gz, 1);
    if (g <= REDOUT_ONSET_G) return 'redout-risk';
    if (g >= GLOC_ONSET_G) return 'g-loc-risk';
    if (g >= BLACKOUT_ONSET_G) return 'blackout-risk';
    if (g >= GREYOUT_ONSET_G) return 'greyout-risk';
    return 'normal';
  }

  /* 1 in free fall (0 g felt), 0 at or above 1 g felt. Accepts a load
   * factor number or a gForceModel input object. */
  function weightlessnessFactor(loadOrInput) {
    var load = (typeof loadOrInput === 'number')
      ? Math.abs(loadOrInput) : loadFactor(loadOrInput);
    return clamp01(1 - load);
  }

  function createGExposureState() {
    return { greyoutDose: 0, blackoutDose: 0, exposureSeconds: 0 };
  }

  /* Integrate greyout/blackout exposure over dtSeconds at signed +Gz
   * (or a gForceModel input object). Mutates and returns the state
   * plus derived factors: greyoutFactor / blackoutFactor in 0..1,
   * visionFactor (1 = clear, 0 = blacked out) and flags. Dose model
   * is the CALIBRATION described with the constants. */
  function stepGExposure(state, gzOrInput, dtSeconds) {
    var s = state || createGExposureState();
    var gz = (typeof gzOrInput === 'number')
      ? gzOrInput : gForceModel(gzOrInput).gz;
    var dt = Math.max(0, num(dtSeconds, 0));
    s.exposureSeconds = num(s.exposureSeconds, 0) + dt;
    if (gz > GREYOUT_ONSET_G) {
      s.greyoutDose = Math.min(1, num(s.greyoutDose, 0) +
        dt * (gz - GREYOUT_ONSET_G) / GREYOUT_DOSE_SCALE_G);
    } else {
      s.greyoutDose = num(s.greyoutDose, 0) *
        Math.exp(-dt / G_RECOVERY_TAU_S);
    }
    if (gz > BLACKOUT_ONSET_G) {
      s.blackoutDose = Math.min(1, num(s.blackoutDose, 0) +
        dt * (gz - BLACKOUT_ONSET_G) / BLACKOUT_DOSE_SCALE_G);
    } else {
      s.blackoutDose = num(s.blackoutDose, 0) *
        Math.exp(-dt / G_RECOVERY_TAU_S);
    }
    var grey = clamp01(s.greyoutDose);
    var black = clamp01(s.blackoutDose);
    return {
      state: s,
      gz: gz,
      regime: gRegime(gz),
      greyoutDose: s.greyoutDose,
      blackoutDose: s.blackoutDose,
      greyoutFactor: grey,
      blackoutFactor: black,
      greyout: grey >= 1,
      blackout: black >= 1,
      visionFactor: clamp01(1 - 0.6 * grey - black)
    };
  }

  /* Camera shake / vibration from dynamic pressure q (Pa) and thrust.
   * Thrust may be thrustFraction (0..1) or thrustN with maxThrustN.
   * Returns normalised amplitude, a display displacement in metres and
   * a CALIBRATION vibration frequency; zero q and zero thrust give
   * exactly zero amplitude. */
  function cameraShake(input) {
    var o = opts(input);
    var q = Math.max(0, num(o.dynamicPressurePa, 0));
    var thrustFraction = (o.thrustFraction !== undefined)
      ? clamp01(num(o.thrustFraction, 0))
      : (num(o.maxThrustN, 0) > 0
          ? clamp01(Math.max(0, num(o.thrustN, 0)) / num(o.maxThrustN, 0))
          : 0);
    var amplitude = clamp01(
      SHAKE_Q_WEIGHT * Math.sqrt(q / SHAKE_Q_REFERENCE_PA) +
      SHAKE_THRUST_WEIGHT * thrustFraction);
    return {
      amplitude: amplitude,
      amplitudeM: amplitude * SHAKE_MAX_DISPLACEMENT_M,
      frequencyHz: SHAKE_BASE_FREQUENCY_HZ +
        SHAKE_FREQUENCY_SPAN_HZ * amplitude,
      dynamicPressurePa: q,
      thrustFraction: thrustFraction
    };
  }

  /* =====================================================================
   * EVA basics and surface-gravity comparison
   * ===================================================================== */

  /* Tethered free-float state. Position/velocity are relative to the
   * anchor (spacecraft) frame in metres and m/s. tetherLengthM may be
   * null/Infinity for untethered. Oxygen may be given as oxygenKg or
   * oxygenSeconds (converted at the consumption rate). */
  function createEvaState(options) {
    var o = opts(options);
    var rate = Math.max(0, num(o.oxygenRateKgS, EVA_OXYGEN_RATE_KG_S));
    var oxygenKg = (o.oxygenKg !== undefined)
      ? Math.max(0, num(o.oxygenKg, 0))
      : (o.oxygenSeconds !== undefined
          ? Math.max(0, num(o.oxygenSeconds, 0)) * rate
          : EVA_DEFAULT_OXYGEN_KG);
    return {
      position: vec(o.position, [0, 0, 0]),
      velocity: vec(o.velocity, [0, 0, 0]),
      anchorPosition: vec(o.anchorPosition, [0, 0, 0]),
      tetherLengthM: (o.tetherLengthM === undefined ||
                      o.tetherLengthM === null)
        ? null : Math.max(0, num(o.tetherLengthM, 0)),
      deltaVBudgetMs: Math.max(0, num(o.deltaVBudgetMs, EVA_RCS_DELTA_V_MS)),
      deltaVUsedMs: 0,
      oxygenKg: oxygenKg,
      oxygenRateKgS: rate,
      suitPressurePa: Math.max(0, num(o.suitPressurePa, EVA_SUIT_PRESSURE_PA)),
      nominalSuitPressurePa:
        Math.max(0, num(o.suitPressurePa, EVA_SUIT_PRESSURE_PA)),
      elapsedSeconds: 0,
      tetherTaut: false,
      oxygenDepleted: oxygenKg <= 0,
      deltaVDepleted: false
    };
  }

  /* Advance an EVA state by dtSeconds. Input may carry:
   *   rcsDeltaV [m/s]   impulsive RCS puff, charged against the budget
   *                     (scaled down if it exceeds what remains)
   *   acceleration [m/s^2]  continuous external acceleration
   *   activityFactor    multiplies oxygen consumption (default 1)
   * Integration is semi-implicit Euler. An inextensible tether clamps
   * the astronaut to the tether sphere about the anchor and removes
   * outward radial velocity. Suit pressure is held at nominal while
   * oxygen remains, then decays (CALIBRATION tau). Mutates and
   * returns the state; state.lastStep reports what was applied. */
  function stepEva(state, dtSeconds, input) {
    var s = state;
    var o = opts(input);
    var dt = Math.max(0, num(dtSeconds, 0));
    var appliedDeltaV = [0, 0, 0];
    var requestedDeltaVMs = 0;
    if (isVec(o.rcsDeltaV)) {
      var dv = vec(o.rcsDeltaV);
      requestedDeltaVMs = vnorm(dv);
      var remaining = Math.max(0, s.deltaVBudgetMs - s.deltaVUsedMs);
      var scale = requestedDeltaVMs > 0
        ? Math.min(1, remaining / requestedDeltaVMs) : 0;
      appliedDeltaV = vscale(dv, scale);
      s.velocity = vadd(s.velocity, appliedDeltaV);
      s.deltaVUsedMs += vnorm(appliedDeltaV);
    }
    s.deltaVDepleted =
      (s.deltaVBudgetMs - s.deltaVUsedMs) <= 1e-12;
    if (isVec(o.acceleration)) {
      s.velocity = vadd(s.velocity, vscale(vec(o.acceleration), dt));
    }
    s.position = vadd(s.position, vscale(s.velocity, dt));
    s.tetherTaut = false;
    if (s.tetherLengthM !== null && Number.isFinite(s.tetherLengthM)) {
      var rel = vsub(s.position, s.anchorPosition);
      var dist = vnorm(rel);
      if (dist > s.tetherLengthM && dist > 0) {
        var radial = vscale(rel, 1 / dist);
        s.position = vadd(s.anchorPosition,
                          vscale(radial, s.tetherLengthM));
        var outward = vdot(s.velocity, radial);
        if (outward > 0) {
          s.velocity = vsub(s.velocity, vscale(radial, outward));
        }
        s.tetherTaut = true;
      }
    }
    var activity = Math.max(0, num(o.activityFactor, 1));
    var oxygenUsedKg = s.oxygenRateKgS * activity * dt;
    s.oxygenKg = Math.max(0, s.oxygenKg - oxygenUsedKg);
    s.oxygenDepleted = s.oxygenKg <= 0;
    if (!s.oxygenDepleted) {
      s.suitPressurePa = s.nominalSuitPressurePa;
    } else {
      s.suitPressurePa *= Math.exp(-dt / EVA_PRESSURE_DECAY_TAU_S);
    }
    s.elapsedSeconds += dt;
    s.lastStep = {
      dtSeconds: dt,
      requestedDeltaVMs: requestedDeltaVMs,
      appliedDeltaV: appliedDeltaV,
      appliedDeltaVMs: vnorm(appliedDeltaV),
      oxygenUsedKg: oxygenUsedKg,
      deltaVRemainingMs: Math.max(0, s.deltaVBudgetMs - s.deltaVUsedMs),
      oxygenRemainingSeconds: s.oxygenRateKgS > 0
        ? s.oxygenKg / s.oxygenRateKgS : Infinity
    };
    return s;
  }

  function surfaceGravity(bodyOrGravity) {
    if (typeof bodyOrGravity === 'number') return bodyOrGravity;
    var key = String(bodyOrGravity || 'earth').toLowerCase();
    return (SURFACE_GRAVITY_MS2[key] !== undefined)
      ? SURFACE_GRAVITY_MS2[key] : null;
  }

  /* Ballistic jump: height v^2/(2g), hang time 2v/g (same takeoff and
   * landing height, no atmosphere). Gravity may be a body name from
   * SURFACE_GRAVITY_MS2 or a caller-supplied m/s^2 value. */
  function jumpModel(takeoffVelocityMs, bodyOrGravity) {
    var g = surfaceGravity(
      bodyOrGravity === undefined ? 'earth' : bodyOrGravity);
    if (!(g > 0)) return null;
    var v = Math.max(0, num(takeoffVelocityMs, 0));
    return {
      gravityMs2: g,
      takeoffVelocityMs: v,
      jumpHeightM: v * v / (2 * g),
      hangTimeS: 2 * v / g,
      weightRatioToEarth: g / G0
    };
  }

  /* Jump/walk comparison across bodies. gravityByBody may override or
   * extend the Moon/Mars/Earth table with caller-supplied g values.
   * Walking uses Froude similarity (same Froude number and leg length
   * => speed scales as sqrt(g)) and the inverted-pendulum period
   * 2 pi sqrt(L/g); legLengthM is a caller parameter (APPROX default
   * adult leg length) used only for that period. */
  function jumpWalkComparison(options) {
    var o = opts(options);
    var v = num(o.takeoffVelocityMs, 3);
    var legLengthM = Math.max(0.01, num(o.legLengthM, 0.9));
    var table = {};
    Object.keys(SURFACE_GRAVITY_MS2).forEach(function (k) {
      table[k] = SURFACE_GRAVITY_MS2[k];
    });
    if (o.gravityByBody && typeof o.gravityByBody === 'object') {
      Object.keys(o.gravityByBody).forEach(function (k) {
        table[k] = o.gravityByBody[k];
      });
    }
    var bodies = Array.isArray(o.bodies) && o.bodies.length
      ? o.bodies : Object.keys(table);
    var result = {};
    bodies.forEach(function (body) {
      var g = (table[body] !== undefined)
        ? num(table[body], NaN) : surfaceGravity(body);
      if (!(g > 0)) { result[body] = null; return; }
      var jump = jumpModel(v, g);
      jump.body = body;
      jump.walkSpeedRatioToEarth = Math.sqrt(g / G0);
      jump.pendulumPeriodS = 2 * Math.PI * Math.sqrt(legLengthM / g);
      result[body] = jump;
    });
    return result;
  }

  /* =====================================================================
   * Spatial audio: pure-math helpers (exported for tests) + Web Audio
   * ===================================================================== */

  /* Speed of sound in dry air, c = sqrt(gamma R T). Temperature may be
   * given as kelvin number, or {temperatureK} / {temperatureC}. */
  function speedOfSoundMs(temperature) {
    var tK;
    if (typeof temperature === 'number') tK = temperature;
    else {
      var o = opts(temperature);
      tK = (o.temperatureC !== undefined)
        ? num(o.temperatureC, 15) + 273.15
        : num(o.temperatureK, 288.15);
    }
    return Math.sqrt(GAMMA_AIR * R_AIR * Math.max(0, tK));
  }

  function resolveSoundSpeed(options) {
    var o = opts(options);
    if (num(o.speedOfSoundMs, 0) > 0) return num(o.speedOfSoundMs, 0);
    if (num(o.soundSpeedMs, 0) > 0) return num(o.soundSpeedMs, 0);
    return speedOfSoundMs(o);
  }

  /* Acoustic propagation delay distance / c. Options may carry
   * temperatureK / temperatureC / speedOfSoundMs. */
  function delaySeconds(distanceM, options) {
    var c = resolveSoundSpeed(options);
    return Math.max(0, num(distanceM, 0)) / c;
  }

  /* Radio/light comms delay distance / c_light (one way). */
  function commsDelaySeconds(distanceM) {
    return Math.max(0, num(distanceM, 0)) / C_LIGHT;
  }

  /* Doppler frequency factor f' / f for sound.
   * Sign convention: closingVelocityMs > 0 means range is shrinking.
   * Either pass closingVelocityMs (treated as source motion toward a
   * stationary observer: factor = c / (c - v)), or the explicit pair
   * sourceTowardObserverMs / observerTowardSourceMs:
   * factor = (c + vObserver) / (c - vSource).
   * Returns null when the source closes at or above c (no ordinary
   * Doppler-shifted tone ahead of it; that is the shock regime). */
  function dopplerFactor(options) {
    var o = opts(options);
    var c = resolveSoundSpeed(o);
    var vSource = (o.sourceTowardObserverMs !== undefined)
      ? num(o.sourceTowardObserverMs, 0)
      : num(o.closingVelocityMs,
            num(o.relativeVelocityMs, num(o.radialVelocityMs, 0)));
    var vObserver = num(o.observerTowardSourceMs, 0);
    if (vSource >= c) return null;
    return (c + vObserver) / (c - vSource);
  }

  /* Spherical-spreading level change in dB relative to a reference
   * distance (default 1 m): -20 log10(d / dRef). Negative beyond the
   * reference; 100 m from a 1 m reference is -40 dB. Atmospheric
   * absorption is not included. */
  function attenuationDb(distanceM, referenceDistanceM) {
    var d = Math.max(1e-9, num(distanceM, 0));
    var ref = Math.max(1e-9, num(referenceDistanceM, 1));
    return -20 * Math.log10(d / ref);
  }

  /* Mach number with temperature-dependent sound speed. */
  function machNumber(speedMs, temperature) {
    return Math.abs(num(speedMs, 0)) / speedOfSoundMs(temperature);
  }

  /* True when Mach crosses upward through 1 between two samples. */
  function sonicBoomCrossed(previousMach, mach) {
    return num(previousMach, 0) < 1 && num(mach, 0) >= 1;
  }

  /* Stateful sonic-boom trigger with re-arm hysteresis. step() takes
   * {mach} or {speedMs, temperatureK/C}, plus optional distanceM and
   * timeS; on an upward Mach-1 crossing it reports the boom and its
   * acoustic arrival time at the observer (crossing time + d/c). */
  function createSonicBoomDetector() {
    var previousMach = null;
    var armed = true;
    return {
      step: function (input) {
        var o = opts(input);
        var mach = (o.mach !== undefined)
          ? num(o.mach, 0)
          : machNumber(o.speedMs, o);
        var triggered = armed && previousMach !== null &&
          sonicBoomCrossed(previousMach, mach);
        if (mach < SONIC_BOOM_REARM_MACH) armed = true;
        if (triggered) armed = false;
        var distanceM = Math.max(0, num(o.distanceM, 0));
        var delay = delaySeconds(distanceM, o);
        var result = {
          triggered: triggered,
          mach: mach,
          previousMach: previousMach,
          delaySeconds: delay,
          arrivalTimeS: triggered
            ? num(o.timeS, 0) + delay : null
        };
        previousMach = mach;
        return result;
      },
      reset: function () { previousMach = null; armed = true; }
    };
  }

  /* Combined propagation model for one source/observer pair.
   * mode: 'exterior' (airborne) or 'interior' (inside the structure).
   * vacuum: true, or pressurePa at/below the named threshold, makes
   * the exterior airborne path silent; only structure-borne vibration
   * remains, and only for an interior/contact listener. */
  function spatialAudioModel(input) {
    var o = opts(input);
    var mode = String(o.mode || 'exterior').toLowerCase();
    var distanceM = Math.max(0, num(o.distanceM, 0));
    var vacuum = o.vacuum === true ||
      (o.pressurePa !== undefined &&
       num(o.pressurePa, Infinity) <= VACUUM_PRESSURE_THRESHOLD_PA);
    var c = resolveSoundSpeed(o);
    var attDb = attenuationDb(distanceM, o.referenceDistanceM);
    var doppler = dopplerFactor(o);
    var exteriorGain = vacuum ? 0 : Math.pow(10, attDb / 20);
    var structureGain = (mode === 'interior')
      ? clamp01(num(o.structureBorneGain, STRUCTURE_BORNE_GAIN)) : 0;
    var gain = (mode === 'interior')
      ? Math.max(structureGain, vacuum ? 0 : exteriorGain)
      : exteriorGain;
    return {
      mode: mode,
      vacuum: vacuum,
      exteriorSilent: vacuum,
      audible: gain > 0,
      gainLinear: gain,
      exteriorGainLinear: exteriorGain,
      structureBorneGainLinear: structureGain,
      attenuationDb: attDb,
      delaySeconds: vacuum ? null : distanceM / c,
      dopplerFactor: vacuum ? null : doppler,
      speedOfSoundMs: c,
      mach: (o.speedMs !== undefined)
        ? Math.abs(num(o.speedMs, 0)) / c : null,
      commsDelaySeconds: commsDelaySeconds(distanceM),
      commsRoundTripSeconds: 2 * commsDelaySeconds(distanceM)
    };
  }

  /* Web Audio engine. Construction touches no browser API; call
   * initOnUserGesture() from a click/tap handler to create the
   * AudioContext (autoplay policies require a gesture). In Node, or
   * where Web Audio is unavailable, init returns false and every
   * control is a safe no-op reporting false.
   *
   * Graph: looped filtered noise (engine rumble) -> rumble gain ->
   * delay (acoustic propagation, capped) -> master gain -> destination.
   * Doppler is applied as playbackRate on the noise source. */
  function createSpatialAudioEngine(options) {
    var o = opts(options);
    var ctx = null;
    var master = null;
    var rumbleSource = null;
    var rumbleFilter = null;
    var rumbleGain = null;
    var delayNode = null;
    var masterVolume = clamp01(num(o.masterVolume, 0.8));
    var lastModel = null;
    var boomDetector = createSonicBoomDetector();

    function audioContextCtor() {
      if (typeof o.audioContextFactory === 'function') {
        return o.audioContextFactory;
      }
      if (typeof window !== 'undefined') {
        return window.AudioContext || window.webkitAudioContext || null;
      }
      return null;
    }

    function makeNoiseBuffer(seconds) {
      var length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      return buffer;
    }

    function initOnUserGesture() {
      if (ctx) {
        if (typeof ctx.resume === 'function') ctx.resume();
        return true;
      }
      var Ctor = audioContextCtor();
      if (!Ctor) return false;
      try {
        ctx = (typeof o.audioContextFactory === 'function')
          ? Ctor() : new Ctor();
      } catch (e) {
        ctx = null;
        return false;
      }
      if (!ctx || typeof ctx.createGain !== 'function') {
        ctx = null;
        return false;
      }
      master = ctx.createGain();
      master.gain.value = masterVolume;
      master.connect(ctx.destination);
      delayNode = ctx.createDelay(2);
      delayNode.delayTime.value = 0;
      delayNode.connect(master);
      rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.value = 120;
      rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0;
      rumbleSource = ctx.createBufferSource();
      rumbleSource.buffer = makeNoiseBuffer(2);
      rumbleSource.loop = true;
      rumbleSource.connect(rumbleFilter);
      rumbleFilter.connect(rumbleGain);
      rumbleGain.connect(delayNode);
      rumbleSource.start();
      return true;
    }

    function setMasterVolume(volume) {
      masterVolume = clamp01(num(volume, masterVolume));
      if (master) master.gain.value = masterVolume;
      return masterVolume;
    }

    /* Update rumble from throttle (0..1) and a spatialAudioModel
     * input. In vacuum exterior the airborne gain is zero; interior
     * keeps only the structure-borne share. Returns the model used. */
    function updateEngineRumble(input) {
      var u = opts(input);
      var model = spatialAudioModel(u);
      lastModel = model;
      var throttle = clamp01(num(u.throttle, 0));
      if (ctx && rumbleGain) {
        var target = throttle * model.gainLinear;
        var t = ctx.currentTime;
        rumbleGain.gain.setTargetAtTime(target, t, 0.05);
        rumbleFilter.frequency.setTargetAtTime(
          60 + 240 * throttle, t, 0.05);
        if (delayNode && model.delaySeconds !== null) {
          delayNode.delayTime.setTargetAtTime(
            Math.min(2, model.delaySeconds), t, 0.05);
        }
        if (rumbleSource && model.dopplerFactor) {
          rumbleSource.playbackRate.setTargetAtTime(
            clamp(model.dopplerFactor, 0.25, 4), t, 0.05);
        }
      }
      return model;
    }

    /* Synthesised boom: short filtered noise burst with a decaying
     * envelope. Returns false when audio is not initialised or the
     * model says the exterior path is silent (vacuum). */
    function playSonicBoom(input) {
      var model = spatialAudioModel(opts(input));
      if (!ctx || !master || model.exteriorSilent) return false;
      var src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(1);
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;
      var gain = ctx.createGain();
      var t = ctx.currentTime;
      var peak = clamp01(model.gainLinear);
      gain.gain.setValueAtTime(peak, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t);
      src.stop(t + 1);
      return true;
    }

    function dispose() {
      if (rumbleSource) {
        try { rumbleSource.stop(); } catch (e) { /* already stopped */ }
      }
      if (ctx && typeof ctx.close === 'function') ctx.close();
      ctx = null; master = null; rumbleSource = null;
      rumbleFilter = null; rumbleGain = null; delayNode = null;
    }

    return {
      initOnUserGesture: initOnUserGesture,
      isAvailable: function () { return !!audioContextCtor(); },
      isInitialised: function () { return !!ctx; },
      setMasterVolume: setMasterVolume,
      getMasterVolume: function () { return masterVolume; },
      updateEngineRumble: updateEngineRumble,
      playSonicBoom: playSonicBoom,
      checkSonicBoom: function (input) { return boomDetector.step(input); },
      lastModel: function () { return lastModel; },
      dispose: dispose
    };
  }

  /* =====================================================================
   * Live Earth weather (Open-Meteo, free, no API key)
   * ===================================================================== */

  /* Cloud cover percent (0..100, as Open-Meteo reports it) to a
   * 0..1 cloud fraction. */
  function cloudCoverToFraction(cloudCoverPercent) {
    return clamp01(num(cloudCoverPercent, 0) / 100);
  }
  function cloudFractionToCoverPercent(cloudFraction) {
    return clamp01(num(cloudFraction, 0)) * 100;
  }

  /* Parse an Open-Meteo forecast payload to SI. The request sends no
   * unit overrides, so the API defaults apply: temperature_2m in
   * degrees C, wind_speed_10m in km/h, wind_direction_10m in degrees,
   * cloud_cover in percent, pressure_msl in hPa. Returns null if any
   * required field is missing or non-numeric — never fabricates. */
  function parseOpenMeteo(payload) {
    var current = payload && typeof payload === 'object'
      ? payload.current : null;
    if (!current || typeof current !== 'object') return null;
    var fields = ['temperature_2m', 'wind_speed_10m',
                  'wind_direction_10m', 'cloud_cover', 'pressure_msl'];
    for (var i = 0; i < fields.length; i++) {
      if (!Number.isFinite(Number(current[fields[i]])) ||
          current[fields[i]] === null ||
          current[fields[i]] === undefined) return null;
    }
    var temperatureC = Number(current.temperature_2m);
    var cloudCoverPercent = Number(current.cloud_cover);
    return {
      source: 'open-meteo',
      latitude: Number.isFinite(Number(payload.latitude))
        ? Number(payload.latitude) : null,
      longitude: Number.isFinite(Number(payload.longitude))
        ? Number(payload.longitude) : null,
      observedAt: (typeof current.time === 'string') ? current.time : null,
      temperatureC: temperatureC,
      temperatureK: temperatureC + 273.15,
      windSpeedMs: Number(current.wind_speed_10m) / 3.6,
      windDirectionDeg: Number(current.wind_direction_10m),
      cloudCoverPercent: cloudCoverPercent,
      cloudFraction: cloudCoverToFraction(cloudCoverPercent),
      pressurePa: Number(current.pressure_msl) * 100
    };
  }

  /* Fetch current weather for lat/lon. fetchImpl is injectable for
   * tests; it may return a fetch Response or a plain parsed payload.
   * Resolves to the parsed SI object, or null on invalid coordinates,
   * HTTP error, timeout, network failure or malformed payload. */
  function fetchOpenMeteo(lat, lon, fetchImpl, options) {
    var o = opts(options);
    var latitude = Number(lat), longitude = Number(lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180) {
      return Promise.resolve(null);
    }
    var impl = (typeof fetchImpl === 'function') ? fetchImpl
      : (typeof fetch !== 'undefined' ? fetch : null);
    if (!impl) return Promise.resolve(null);
    var url = OPEN_METEO_URL +
      '?latitude=' + encodeURIComponent(latitude) +
      '&longitude=' + encodeURIComponent(longitude) +
      '&current=temperature_2m,wind_speed_10m,wind_direction_10m,' +
      'cloud_cover,pressure_msl';
    var timeoutMs = Math.max(1, num(o.timeoutMs, WEATHER_TIMEOUT_MS));
    var controller = null;
    var signal;
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      signal = controller.signal;
    }
    var timer = null;
    var timeout = new Promise(function (resolve) {
      timer = setTimeout(function () {
        if (controller) {
          try { controller.abort(); } catch (e) { /* ignore */ }
        }
        resolve(null);
      }, timeoutMs);
    });
    var request = Promise.resolve()
      .then(function () { return impl(url, { signal: signal }); })
      .then(function (response) {
        if (!response || typeof response !== 'object') return null;
        if (response.ok === false) return null;
        if (typeof response.json === 'function') return response.json();
        return response;
      })
      .then(function (payload) { return parseOpenMeteo(payload); })
      .catch(function () { return null; });
    return Promise.race([request, timeout]).then(function (result) {
      if (timer !== null) clearTimeout(timer);
      return result;
    });
  }

  /* =====================================================================
   * Validation helpers: orbital invariants, conservation, transfers,
   * reentry heating
   * ===================================================================== */

  function stateVectors(stateOrPosition, velocity) {
    if (isVec(stateOrPosition) && isVec(velocity)) {
      return { position: vec(stateOrPosition), velocity: vec(velocity) };
    }
    var s = opts(stateOrPosition);
    return {
      position: vec(s.position || s.r),
      velocity: vec(s.velocity || s.v)
    };
  }

  /* Specific orbital energy epsilon = v^2/2 - mu/r, J/kg. Negative
   * for a bound orbit; -mu/(2a) for semi-major axis a. */
  function specificOrbitalEnergy(stateOrPosition, velocity, mu) {
    var s = stateVectors(stateOrPosition, velocity);
    var muValue = (mu !== undefined) ? num(mu, NaN)
      : num(velocity, NaN);
    if (!(muValue > 0)) throw new TypeError('mu must be positive');
    var r = vnorm(s.position);
    if (!(r > 0)) throw new TypeError('position must be non-zero');
    return vdot(s.velocity, s.velocity) / 2 - muValue / r;
  }

  /* Specific angular momentum vector h = r x v, m^2/s. */
  function specificAngularMomentum(stateOrPosition, velocity) {
    var s = stateVectors(stateOrPosition, velocity);
    return vcross(s.position, s.velocity);
  }

  function orbitalInvariants(state, mu) {
    var s = stateVectors(state);
    var energy = specificOrbitalEnergy(s.position, s.velocity, mu);
    var h = vcross(s.position, s.velocity);
    return {
      specificEnergyJPerKg: energy,
      angularMomentum: h,
      angularMomentumMagnitude: vnorm(h),
      semiMajorAxisM: energy < 0 ? -num(mu, NaN) / (2 * energy) : null,
      radiusM: vnorm(s.position),
      speedMs: vnorm(s.velocity)
    };
  }

  /* Conservation drift over propagated samples [{position, velocity}]
   * under a fixed mu. Drift is measured against the first sample:
   * max absolute and relative energy drift, max angular-momentum
   * vector drift (absolute and relative to |h0|), and RMS relative
   * energy drift. `conserved` is true only when caller tolerances
   * {energyRelTol, angularMomentumRelTol} are supplied and met;
   * without tolerances it is null (reported, not judged). */
  function conservationDrift(samples, mu, tolerances) {
    if (!Array.isArray(samples) || samples.length === 0) return null;
    var tol = opts(tolerances);
    var first = orbitalInvariants(samples[0], mu);
    var maxEnergyAbs = 0, maxEnergyRel = 0, sumSqRel = 0;
    var maxHAbs = 0, maxHRel = 0;
    samples.forEach(function (sample) {
      var inv = orbitalInvariants(sample, mu);
      var dE = Math.abs(inv.specificEnergyJPerKg -
                        first.specificEnergyJPerKg);
      var relE = first.specificEnergyJPerKg !== 0
        ? dE / Math.abs(first.specificEnergyJPerKg) : dE;
      var dH = vnorm(vsub(inv.angularMomentum, first.angularMomentum));
      var relH = first.angularMomentumMagnitude > 0
        ? dH / first.angularMomentumMagnitude : dH;
      if (dE > maxEnergyAbs) maxEnergyAbs = dE;
      if (relE > maxEnergyRel) maxEnergyRel = relE;
      if (dH > maxHAbs) maxHAbs = dH;
      if (relH > maxHRel) maxHRel = relH;
      sumSqRel += relE * relE;
    });
    var hasTol = tol.energyRelTol !== undefined ||
                 tol.angularMomentumRelTol !== undefined;
    return {
      sampleCount: samples.length,
      initial: first,
      maxEnergyDriftJPerKg: maxEnergyAbs,
      maxEnergyDriftRel: maxEnergyRel,
      rmsEnergyDriftRel: Math.sqrt(sumSqRel / samples.length),
      maxAngularMomentumDrift: maxHAbs,
      maxAngularMomentumDriftRel: maxHRel,
      conserved: hasTol
        ? maxEnergyRel <= num(tol.energyRelTol, Infinity) &&
          maxHRel <= num(tol.angularMomentumRelTol, Infinity)
        : null
    };
  }

  /* Hohmann transfer between coplanar circular orbits r1 -> r2 about
   * mu (same formulas as universe-sim.js): transfer semi-major axis,
   * signed burn delta-v at each end from vis-viva, total |dv|, and
   * transfer time (half the transfer-ellipse period). */
  function hohmannTransfer(mu, r1, r2) {
    var muValue = num(mu, NaN);
    var radius1 = num(r1, NaN), radius2 = num(r2, NaN);
    if (!(muValue > 0) || !(radius1 > 0) || !(radius2 > 0)) {
      throw new TypeError('mu, r1 and r2 must be positive');
    }
    var aTransfer = (radius1 + radius2) / 2;
    function visViva(r, a) {
      return Math.sqrt(muValue * (2 / r - 1 / a));
    }
    var dv1 = visViva(radius1, aTransfer) - Math.sqrt(muValue / radius1);
    var dv2 = Math.sqrt(muValue / radius2) - visViva(radius2, aTransfer);
    return {
      aTransferM: aTransfer,
      dv1Ms: dv1,
      dv2Ms: dv2,
      totalDeltaVMs: Math.abs(dv1) + Math.abs(dv2),
      transferTimeS: Math.PI * Math.sqrt(Math.pow(aTransfer, 3) / muValue)
    };
  }

  /* Earth-Moon Hohmann check values: from a circular Earth orbit
   * (default altitude parameter 400 km over the 6,371 km Earth radius)
   * to a circular orbit at the mean Earth-Moon distance. This is an
   * idealised two-body check value: dv2 circularises at lunar distance
   * about Earth; it is not lunar-orbit insertion and ignores the
   * Moon's gravity and motion. */
  function earthMoonTransferCheck(options) {
    var o = opts(options);
    var mu = num(o.mu, MU_EARTH);
    var r1 = num(o.r1M,
      EARTH_RADIUS_M + Math.max(0, num(o.departureAltitudeM, 400000)));
    var r2 = num(o.r2M, EARTH_MOON_DISTANCE_M);
    var transfer = hohmannTransfer(mu, r1, r2);
    transfer.mu = mu;
    transfer.r1M = r1;
    transfer.r2M = r2;
    transfer.transferTimeDays = transfer.transferTimeS / 86400;
    return transfer;
  }

  /* Sutton-Graves stagnation-point convective heat flux
   * q = k sqrt(rho / Rn) v^3 (constants cited above; matches
   * universe-env.js). Radiative heating and ablation are excluded.
   * Equilibrium temperature assumes radiative balance q = eps sigma T^4
   * with emissivity parameter (default 0.85, APPROX). */
  function suttonGravesHeating(input) {
    var o = opts(input);
    var rho = Math.max(0, num(o.densityKgM3, 0));
    var v = Math.abs(num(o.velocityMs, 0));
    var noseRadiusM = Math.max(1e-6, num(o.noseRadiusM, 0.8));
    var body = String(o.bodyId || o.body || 'earth').toLowerCase();
    var k = (o.coefficient !== undefined)
      ? num(o.coefficient, SUTTON_GRAVES_K.earth)
      : (SUTTON_GRAVES_K[body] !== undefined
          ? SUTTON_GRAVES_K[body] : SUTTON_GRAVES_K.earth);
    var q = rho > 0 ? k * Math.sqrt(rho / noseRadiusM) * Math.pow(v, 3) : 0;
    var emissivity = clamp(num(o.emissivity, 0.85), 0.01, 1);
    return {
      heatFluxWm2: q,
      heatFluxMWm2: q / 1e6,
      coefficient: k,
      equilibriumTempK: q > 0
        ? Math.pow(q / (emissivity * STEFAN_BOLTZMANN), 0.25) : 0
    };
  }

  /* Peak-heating hook: evaluate Sutton-Graves flux over trajectory
   * samples [{densityKgM3, velocityMs, timeS?}] (shared nose radius /
   * body in options) and report the peak sample. */
  function reentryHeatingPeak(samples, options) {
    if (!Array.isArray(samples) || samples.length === 0) return null;
    var o = opts(options);
    var peak = null;
    samples.forEach(function (sample, index) {
      var s = opts(sample);
      var heating = suttonGravesHeating({
        densityKgM3: s.densityKgM3,
        velocityMs: s.velocityMs,
        noseRadiusM: (s.noseRadiusM !== undefined)
          ? s.noseRadiusM : o.noseRadiusM,
        bodyId: o.bodyId,
        coefficient: o.coefficient,
        emissivity: o.emissivity
      });
      if (!peak || heating.heatFluxWm2 > peak.heatFluxWm2) {
        peak = {
          index: index,
          timeS: (s.timeS !== undefined) ? num(s.timeS, null) : null,
          densityKgM3: Math.max(0, num(s.densityKgM3, 0)),
          velocityMs: Math.abs(num(s.velocityMs, 0)),
          heatFluxWm2: heating.heatFluxWm2,
          heatFluxMWm2: heating.heatFluxMWm2,
          equilibriumTempK: heating.equilibriumTempK,
          coefficient: heating.coefficient
        };
      }
    });
    return peak;
  }

  /* ---------------- exports ---------------- */
  return {
    constants: {
      G0: G0,
      C_LIGHT: C_LIGHT,
      GAMMA_AIR: GAMMA_AIR,
      R_AIR: R_AIR,
      SURFACE_GRAVITY_MS2: SURFACE_GRAVITY_MS2,
      MU_EARTH: MU_EARTH,
      EARTH_RADIUS_M: EARTH_RADIUS_M,
      EARTH_MOON_DISTANCE_M: EARTH_MOON_DISTANCE_M,
      GREYOUT_ONSET_G: GREYOUT_ONSET_G,
      BLACKOUT_ONSET_G: BLACKOUT_ONSET_G,
      GLOC_ONSET_G: GLOC_ONSET_G,
      REDOUT_ONSET_G: REDOUT_ONSET_G,
      EVA_SUIT_PRESSURE_PA: EVA_SUIT_PRESSURE_PA,
      EVA_RCS_DELTA_V_MS: EVA_RCS_DELTA_V_MS,
      EVA_OXYGEN_RATE_KG_S: EVA_OXYGEN_RATE_KG_S,
      VACUUM_PRESSURE_THRESHOLD_PA: VACUUM_PRESSURE_THRESHOLD_PA,
      SUTTON_GRAVES_K: SUTTON_GRAVES_K,
      OPEN_METEO_URL: OPEN_METEO_URL
    },
    SURFACE_GRAVITY_MS2: SURFACE_GRAVITY_MS2,
    SUTTON_GRAVES_K: SUTTON_GRAVES_K,
    // G-force / immersion
    properAcceleration: properAcceleration,
    loadFactor: loadFactor,
    gForceModel: gForceModel,
    gRegime: gRegime,
    weightlessnessFactor: weightlessnessFactor,
    createGExposureState: createGExposureState,
    stepGExposure: stepGExposure,
    cameraShake: cameraShake,
    vibrationAmplitude: cameraShake,
    // EVA / surface gravity
    createEvaState: createEvaState,
    stepEva: stepEva,
    surfaceGravity: surfaceGravity,
    jumpModel: jumpModel,
    jumpWalkComparison: jumpWalkComparison,
    // Audio pure math
    speedOfSoundMs: speedOfSoundMs,
    delaySeconds: delaySeconds,
    commsDelaySeconds: commsDelaySeconds,
    dopplerFactor: dopplerFactor,
    attenuationDb: attenuationDb,
    machNumber: machNumber,
    sonicBoomCrossed: sonicBoomCrossed,
    createSonicBoomDetector: createSonicBoomDetector,
    spatialAudioModel: spatialAudioModel,
    createSpatialAudioEngine: createSpatialAudioEngine,
    // Weather
    cloudCoverToFraction: cloudCoverToFraction,
    cloudFractionToCoverPercent: cloudFractionToCoverPercent,
    parseOpenMeteo: parseOpenMeteo,
    fetchOpenMeteo: fetchOpenMeteo,
    // Validation
    specificOrbitalEnergy: specificOrbitalEnergy,
    specificAngularMomentum: specificAngularMomentum,
    orbitalInvariants: orbitalInvariants,
    conservationDrift: conservationDrift,
    hohmannTransfer: hohmannTransfer,
    earthMoonTransferCheck: earthMoonTransferCheck,
    suttonGravesHeating: suttonGravesHeating,
    reentryHeatingPeak: reentryHeatingPeak
  };
});
