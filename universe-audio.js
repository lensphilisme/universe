/* universe-audio.js — physics-driven flight audio (polish35).
 *
 * Classic script, no dependencies. In the browser it publishes
 * window.UniverseAudio; under Node it also sets module.exports,
 * matching universe-env.js. Construction touches
 * no browser API: the Web Audio graph is built lazily by
 * engine.start() from a user gesture (ignition / sound toggle /
 * return start), never at page load, so Observation and the entry
 * shell carry zero audio residency.
 *
 * What production played before this module (audit, polish35.md):
 * one looped brown-noise buffer through one lowpass, gain
 * 0.14 + 0.3*throttle and a sine thump at fixed 0.5 gain for
 * separation/MECO/SECO/touchdown — the same level in vacuum as on
 * the pad, the same in the cabin as 10 km away on the ground, no
 * propagation delay, no density, no Doppler, no warp behaviour, and
 * the AudioContext + buffer stayed resident after mode exit. The
 * spatial/sound maths in universe-env.js existed but were never
 * wired to production.
 *
 * Model (all quantities SI; named CALIBRATION constants are feel /
 * hearing-safety choices, disclosed in polish35.md, not measured
 * acoustics):
 *  - Source strength: acoustic amplitude ~ sqrt(thrust), normalised
 *    to a full-throttle Falcon 9 first stage (9 x 845 kN Merlin sea
 *    level, universe-falcon.js). Heavy (27 engines) is therefore
 *    sqrt(3) louder, one MVac sqrt(981/7605) = 0.36, a single
 *    landing Merlin 1/3 — from live thrust, never a script.
 *  - Airborne coupling: amplitude ~ sqrt(rho_source / rho_Earth_SL).
 *    Jet-noise radiated power scales with ambient density
 *    (Lighthill); amplitude takes the square root. In vacuum
 *    (rho = 0, Moon / orbit) the external gain is exactly 0.
 *  - Spreading: pressure ~ 1/r from a 300 m reference (the chase
 *    camera distance, so full-throttle chase level matches the
 *    pre-polish35 level of 0.44).
 *  - Air absorption: the universe-env.js fit, ~5 dB/km at 1 kHz
 *    rising as f^1.3, applied as a broadband loss at 250 Hz plus a
 *    lowpass ceiling where absorption over the path reaches 12 dB.
 *  - Delay: parameter changes are retarded by range / c (c from
 *    sqrt(gamma R T) for the body's gas), divided by warp. A ground
 *    listener hears ignition, MECO and touchdown when the wavefront
 *    arrives, not when the event fires.
 *  - Doppler: playbackRate x c / (c + rangeRate) for a receding
 *    source (stationary listener), clamped; co-moving cameras and
 *    the cabin have zero range rate by construction.
 *  - Cabin: structure-borne coupling, independent of outside
 *    density — the crew hears separation clunks and the MVac in
 *    vacuum, at a calibrated fraction of the external reference.
 *  - Aero / wind roar: ~ sqrt(q) from live dynamic pressure, only
 *    for co-moving listeners (chase/orbit/cabin). A ground listener
 *    does not hear the vehicle's local airflow. q already carries
 *    density, so this channel dies in vacuum by itself. This is
 *    also the Max-Q and reentry channel: it peaks when q peaks.
 *  - Warp: time-compressed audio. Rate ~ sqrt(warp) capped at 2,
 *    gain ~ sqrt(2/warp) above 2x, so at 10,000x the rumble is
 *    ~1.4% and event transients are effectively gone rather than a
 *    machine-gun of thumps. Slow motion (<1x) pitches down.
 *  - Sonic boom: downward Mach-1 crossing of a descending vehicle,
 *    ground listener only, delayed by range / c. Cone geometry is
 *    not modelled (disclosed); this is the arrival of the shock
 *    when the vehicle itself goes subsonic.
 *
 * Bounded resources: one shared 2 s mono noise buffer
 * (2 * sampleRate * 4 bytes = 0.37 MiB at 48 kHz), 8 persistent
 * nodes, at most 4 transient event voices, a coalesced parameter
 * queue capped at 900 entries. No audio files, nothing to decode,
 * so no admission gate is needed; release() stops the sources and
 * closes the context on mode exit / orbit handoff.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseAudio = api;
})(typeof window !== 'undefined' ? window
    : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* ---------------- named constants ---------------- */
  var RHO_EARTH_SL = 1.225;              // kg/m^3, US76 sea level
  var REF_DISTANCE_M = 300;              // chase-camera distance
  /* deep-local-159 spine constant (audio loads after spine in Simulation). */
  var SPINE_C = (typeof globalThis !== 'undefined' && globalThis.UniverseSpine)
    ? globalThis.UniverseSpine.CONSTANTS
    : (typeof require === 'function' ? require('./universe-spine.js').CONSTANTS : null);
  var REF_THRUST_N = 9 * SPINE_C.merlinSeaLevelN; // Falcon 9 stage 1, sea level
  var ENGINE_GAIN_AT_REF = 0.44;         // CALIBRATION: pre-polish35
                                         // full-throttle level, kept
  var MAX_GAIN = 0.85;                   // CALIBRATION: hearing cap
  var CABIN_COUPLING = 0.8;              // CALIBRATION: structure-borne
                                         // fraction of reference level
  var WIND_GAIN_AT_QREF = 0.30;          // CALIBRATION
  var Q_REF_PA = 30000;                  // order of Falcon max-Q
  var MAX_WIND_GAIN = 0.45;              // CALIBRATION
  var HEAT_GAIN_AT_REF = 0.22;           // CALIBRATION audio206: plasma/roar
  var HEAT_REF_WM2 = 500000;             // order of LEO entry peak heat flux
  var MAX_HEAT_GAIN = 0.35;              // CALIBRATION
  var VACUUM_RHO = 1e-7;                 // kg/m^3: below this, no
                                         // collisional coupling
  var MAX_DELAY_REAL_S = 60;             // queue horizon; beyond this
                                         // range the gain is inaudible
  var MAX_QUEUE = 900;
  var MAX_VOICES = 4;
  var MIN_AUDIBLE_GAIN = 0.004;          // below this, spawn no voice

  /* Per-body atmosphere: rho0 / scale height match universe-physics.js
   * and universe-sim.js exactly; gamma / R / mean T match
   * universe-env.js GAS_PROPERTIES + BODY_WEATHER. */
  var BODIES = {
    earth:   { rho0: 1.225, scaleHeightM: 8500,  gamma: 1.4,  gasR: 287.05, tempMeanK: 288 },
    venus:   { rho0: 65,    scaleHeightM: 15900, gamma: 1.2,  gasR: 188.92, tempMeanK: 737 },
    mars:    { rho0: 0.015, scaleHeightM: 11000, gamma: 1.29, gasR: 188.92, tempMeanK: 210 },
    titan:   { rho0: 5.3,   scaleHeightM: 40000, gamma: 1.4,  gasR: 296.8,  tempMeanK: 94 },
    jupiter: { rho0: 0.16,  scaleHeightM: 27000, gamma: 1.4,  gasR: 3700,   tempMeanK: 165 },
    saturn:  { rho0: 0.19,  scaleHeightM: 59500, gamma: 1.4,  gasR: 3700,   tempMeanK: 134 },
    uranus:  { rho0: 0.42,  scaleHeightM: 27700, gamma: 1.4,  gasR: 3700,   tempMeanK: 76 },
    neptune: { rho0: 0.45,  scaleHeightM: 19700, gamma: 1.4,  gasR: 3700,   tempMeanK: 72 },
    pluto:   { rho0: 0.00001, scaleHeightM: 50000, gamma: 1.4, gasR: 296.8, tempMeanK: 44 },
    moon:    { rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 220 },
    mercury: { rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 440 },
    io:      { rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 110 },
    europa:  { rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 102 },
    ganymede:{ rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 110 },
    callisto:{ rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 134 },
    enceladus:{ rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 75 },
    triton:  { rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 38 },
    charon:  { rho0: 0, scaleHeightM: 0, gamma: 1.4, gasR: 287.05, tempMeanK: 53 }
  };
  /* US Standard Atmosphere 1976 density table — identical values to
   * universe-physics.js / universe-sim.js, log-interpolated. */
  var EARTH_DENSITY = [[0,1.225],[10000,.4135],[20000,.08891],
    [30000,.01841],[40000,.003996],[50000,.001027],[60000,.0003097],
    [70000,.00008283],[80000,.00001846],[90000,.000003416],
    [100000,5.604e-7],[120000,2.222e-8],[150000,2.076e-9],
    [200000,2.541e-10],[300000,1.916e-11],[400000,2.803e-12],
    [600000,1.137e-13],[1000000,3.019e-15]];

  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function clamp01(x) { return clamp(x, 0, 1); }
  function num(v, fallback) {
    var n = (v === undefined || v === null) ? NaN : Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function opts(o) { return (o && typeof o === 'object') ? o : {}; }
  /* deep-local-93: body ids arrive as lowercase literals on the hot
   * path; String()+toLowerCase() allocated a fresh string per
   * density/temperature lookup (~5 per source per engineParams).
   * Fast path returns the caller's string itself; anything else
   * normalises exactly as before. hasOwnProperty, not BODIES[id]
   * truthiness: BODIES['toString'] is inherited, not a body. */
  function bodyIdOf(id) {
    if (typeof id === 'string' &&
        Object.prototype.hasOwnProperty.call(BODIES, id)) return id;
    return String(id || 'earth').toLowerCase();
  }
  function bodyOf(id) {
    return BODIES[bodyIdOf(id)] || BODIES.earth;
  }

  function densityKgM3(bodyId, altitudeM) {
    var id = bodyIdOf(bodyId);
    var b = bodyOf(id);
    if (!b.rho0) return 0;
    var h = Math.max(0, num(altitudeM, 0));
    if (id === 'earth') {
      for (var i = 1; i < EARTH_DENSITY.length; i++) {
        var a = EARTH_DENSITY[i - 1], z = EARTH_DENSITY[i];
        if (h <= z[0]) {
          return a[1] * Math.exp(Math.log(z[1] / a[1]) * (h - a[0]) / (z[0] - a[0]));
        }
      }
      return EARTH_DENSITY[EARTH_DENSITY.length - 1][1] *
        Math.exp(-(h - 1000000) / 120000);
    }
    return b.rho0 * Math.exp(-h / b.scaleHeightM);
  }

  /* Earth temperature: ISA lapse rate to the tropopause, isothermal
   * above (stratospheric warming ignored — c within ~3% to 50 km).
   * Other bodies: mean temperature, disclosed approximation. */
  function temperatureK(bodyId, altitudeM) {
    var id = bodyIdOf(bodyId);
    if (id !== 'earth') return bodyOf(id).tempMeanK;
    var h = Math.max(0, num(altitudeM, 0));
    return Math.max(216.65, 288.15 - 0.0065 * Math.min(h, 11000));
  }

  /* c = sqrt(gamma R T). Zero where there is no collisional medium. */
  function speedOfSoundMs(bodyId, altitudeM) {
    var b = bodyOf(bodyId);
    if (!b.rho0) return 0;
    if (densityKgM3(bodyId, altitudeM) < VACUUM_RHO) return 0;
    return Math.sqrt(b.gamma * b.gasR * temperatureK(bodyId, altitudeM));
  }

  /* Air-absorption loss in dB at frequency f over distance d —
   * the universe-env.js fit (5 dB/km at 1 kHz, f^1.3). */
  function absorptionDb(distanceM, frequencyHz) {
    var dKm = Math.max(0, num(distanceM, 0)) / 1000;
    var f = Math.max(0, num(frequencyHz, 250));
    return 5 * Math.pow(f / 1000, 1.3) * dKm;
  }
  /* Frequency at which absorption over the path reaches 12 dB:
   * the lowpass ceiling the path imposes. */
  function absorptionCutoffHz(distanceM) {
    var dKm = Math.max(0, num(distanceM, 0)) / 1000;
    if (dKm <= 0) return 20000;
    return clamp(1000 * Math.pow(12 / (5 * dKm), 1 / 1.3), 40, 20000);
  }

  function warpGain(warp) {
    var w = num(warp, 1);
    if (!(w > 0)) return 0;                    // paused / reverse
    if (w <= 2) return 1;
    return Math.sqrt(2 / w);
  }
  function warpRate(warp) {
    var w = num(warp, 1);
    if (!(w > 0)) return 1;
    if (w < 1) return Math.max(0.25, w);       // slow motion pitches down
    return Math.min(2, Math.sqrt(w));
  }

  /* Propagation factors for one source -> listener path.
   * listener: 'cabin' (structure-borne) or anything else (airborne).
   * Returns relative factors; calibration lives in engineParams. */
  /* deep-local-93: optional `out` (pooled caller scratch, consumed
   * before the next call) — default stays a fresh object, which
   * eventParams retains in its result. Fields variant lets
   * engineParams skip the per-source input literal too. */
  function propagation(input, out) {
    var o = opts(input);
    return propagationFields(o.body, o.listener, o.sourceAltM,
      o.listenerAltM, o.distanceM, out);
  }
  function propagationFields(bodyIn, listenerIn, sourceAltIn,
      listenerAltIn, distanceIn, out) {
    var body = bodyIn || 'earth';
    var sourceAltM = Math.max(0, num(sourceAltIn, 0));
    var listenerAltM = Math.max(0, num(listenerAltIn, 0));
    var distanceM = Math.max(1, num(distanceIn, REF_DISTANCE_M));
    var rhoSource = densityKgM3(body, sourceAltM);
    var rhoListener = densityKgM3(body, listenerAltM);
    var cabin = String(listenerIn || 'external') === 'cabin';
    var vacuumSource = rhoSource < VACUUM_RHO;
    var vacuumListener = rhoListener < VACUUM_RHO;
    var densityFactor = vacuumSource ? 0
      : clamp(Math.sqrt(rhoSource / RHO_EARTH_SL), 0, 2.5);
    var spreading = REF_DISTANCE_M / distanceM;
    var absDb = absorptionDb(distanceM, 250);
    var absorptionGain = Math.pow(10, -absDb / 20);
    var airborne = (vacuumSource || vacuumListener) ? 0
      : spreading * densityFactor * absorptionGain;
    var c = speedOfSoundMs(body, (sourceAltM + listenerAltM) / 2);
    var delayS = cabin ? distanceM / 5000        // structure-borne, ~steel
      : (c > 0 ? distanceM / c : Infinity);
    var r = (out && typeof out === 'object') ? out : {};
    r.cabin = cabin;
    r.rhoSource = rhoSource;
    r.rhoListener = rhoListener;
    r.vacuumSource = vacuumSource;
    r.vacuumListener = vacuumListener;
    r.densityFactor = densityFactor;
    r.spreading = spreading;
    r.absorptionDb = absDb;
    r.absorptionGain = absorptionGain;
    r.absorptionCutoffHz = absorptionCutoffHz(distanceM);
    r.airborneFactor = airborne;
    r.structureFactor = cabin ? CABIN_COUPLING * Math.sqrt(60 / (30 + distanceM)) : 0; /* normalised at 30 m cabin-to-engine; distant booster far quieter in cabin */
    r.speedOfSoundMs = c;
    r.delayS = delayS;
    r.distanceM = distanceM;
    return r;
  }
  /* Module scratch for engineParams' per-source propagation: every
   * field is read into locals before the next source overwrites it,
   * and nothing here calls back out, so one scratch is safe. */
  var _propScratch = {};

  function sourceAmplitude(source) {
    var s = opts(source);
    var thrustN = num(s.thrustN, NaN);
    if (!Number.isFinite(thrustN)) {
      /* Fallback from throttle x engines lit (spine Merlin rating). */
      thrustN = clamp01(num(s.throttle, 0)) *
        Math.max(0, num(s.engines, 0)) * SPINE_C.merlinSeaLevelN;
    }
    if (!(thrustN > 0)) return 0;
    return Math.sqrt(thrustN / REF_THRUST_N);
  }

  /* Full parameter set for the continuous channels.
   * input: { body, listener, listenerAltM, warp,
   *          sources: [{ thrustN|throttle+engines, altM, distanceM,
   *                      qPa, rangeRateMs }] }
   * rangeRateMs > 0 = source receding from listener.
   * Gains of simultaneous sources sum (capped); cutoff, Doppler and
   * delay follow the dominant (loudest) source — one delay line is
   * the disclosed approximation. */
  /* deep-local-93: optional `out` pooled result. Default remains a
   * fresh object (callers/tests retain it). A pooled `out` is safe
   * to hand to engine.update(): the queue copies params into its
   * own pooled entries, so the delay line never aliases the
   * caller's scratch. Dominant-source state is scalars, not a
   * per-improvement object; propagation reuses _propScratch. */
  function engineParams(input, out) {
    var o = opts(input);
    var listener = String(o.listener || 'external');
    var cabin = listener === 'cabin';
    var warp = num(o.warp, 1);
    var wGain = warpGain(warp);
    var sources = Array.isArray(o.sources) ? o.sources : [];
    var engineGain = 0, windGain = 0, heatGain = 0, waterGain = 0, shadow = 0;
    var hasDom = false, domGain = 0, domAmp = 0, domRangeRateMs = 0,
      domQPa = 0, domAbsCutoffHz = 0, domSpeedOfSoundMs = 0,
      domDelayS = 0, domDensityFactor = 0;
    for (var i = 0; i < sources.length; i++) {
      var s = opts(sources[i]);
      /* audio206: per-source body + listener altitude. Before, one
       * listenerAltM (the main vehicle's) gated every source: with
       * S2 in orbit (vacuum listener) the separated booster's entry/
       * landing burn was silenced for an external camera, and a
       * transfer source near the Moon inherited Earth's density. */
      var prop = propagationFields(s.body || o.body, listener, s.altM,
        Number.isFinite(Number(s.listenerAltM)) && s.listenerAltM != null
          ? s.listenerAltM : o.listenerAltM, s.distanceM, _propScratch);
      var amp = sourceAmplitude(s);
      var gain = ENGINE_GAIN_AT_REF * amp *
        (cabin ? prop.structureFactor : prop.airborneFactor);
      /* audio206: cabin small-thruster coupling. sqrt(thrust/F9)
       * makes a full 1.6 kN Draco 0.005 in the cabin (inaudible)
       * and a 568 kN SuperDraco abort 0.096; structure-borne
       * vibration at the capsule wall is not F9-normalised. A
       * source may declare its own cabin reference thrust/gain
       * (capped); external airborne gain stays sqrt(thrust). */
      if (cabin && num(s.cabinRefThrustN, 0) > 0 &&
          num(s.thrustN, 0) > 0) {
        var cg = num(s.cabinGainAtRef, 0.16) *
          Math.sqrt(num(s.thrustN, 0) / num(s.cabinRefThrustN, 1)) *
          (prop.structureFactor / CABIN_COUPLING);
        gain = Math.min(num(s.cabinGainCap, MAX_GAIN), cg);
      }
      // The hull blocks the direct high-frequency path. A detached stage
      // has no solid acoustic path into the cabin.
      var occlusion = cabin ? 0 : clamp01(num(s.occlusion,0));
      if (cabin && s.detached) continue;
      gain *= 1 - 0.68 * occlusion;
      // Extended sources do not follow a point-source singularity at
      // nozzle range. Preserve throttle contrast inside the near field.
      if(!cabin && prop.distanceM < 300 && amp > 0){
        var nearLimit = MAX_GAIN * Math.min(1,amp) * (1-.5*occlusion);
        var crossfade = clamp01((300-prop.distanceM)/175);
        gain = crossfade===1 ? Math.min(gain,nearLimit) : gain + crossfade * (Math.min(gain,nearLimit)-gain);
      }
      engineGain += gain;
      /* Aero roar: co-moving listeners only. The ground listener's
       * local wind is not the vehicle's q, so ground gets none. */
      var q = Math.max(0, num(s.qPa, 0));
      /* audio206: wind/heat are local airflow. A separated booster
       * (local:false, or far from the cabin) must not roar inside
       * the capsule; the followed vehicle (local) does. External
       * density exponent 1/4 not 1/2: q already carries rho, the
       * old factor double-counted it and silenced entry roar for a
       * chase camera at 60 km (rho^1/2 = 0.016). */
      var near = cabin ? 1 : Math.min(1, 250 / prop.distanceM);
      if (s.water && !prop.vacuumSource && !prop.vacuumListener)
        waterGain = Math.max(waterGain, near * (cabin ? .12 : .28) * clamp01(num(s.water,1)));
      var localAir = !prop.vacuumSource && !prop.vacuumListener && s.local !== false &&
        (!cabin || num(s.separationM, 0) < 100);
      if (listener !== 'ground' && q > 0 && localAir) {
        var w = WIND_GAIN_AT_QREF * Math.sqrt(q / Q_REF_PA) *
          (cabin ? 1 : clamp(Math.pow(prop.rhoSource / RHO_EARTH_SL, 0.25), 0, 1));
        windGain = Math.max(windGain, w * near);
      }
      /* audio206: reentry heat/plasma channel from live heat flux,
       * independent of thrust (capsule entry has thrust 0). */
      var heat = Math.max(0, num(s.heatWm2, 0));
      if (listener !== 'ground' && heat > 0 && localAir) {
        var hg = HEAT_GAIN_AT_REF * Math.sqrt(heat / HEAT_REF_WM2) *
          (cabin ? 1 : clamp(Math.pow(prop.rhoSource / RHO_EARTH_SL, 0.25), 0, 1));
        heatGain = Math.max(heatGain, hg * near);
      }
      if (!hasDom || gain > domGain) {
        shadow = occlusion; hasDom = true; domGain = gain; domAmp = amp;
        domRangeRateMs = num(s.rangeRateMs, 0); domQPa = q;
        domAbsCutoffHz = prop.absorptionCutoffHz;
        domSpeedOfSoundMs = prop.speedOfSoundMs;
        domDelayS = prop.delayS;
        domDensityFactor = prop.densityFactor;
      }
    }
    engineGain = Math.min(MAX_GAIN, engineGain) * wGain;
    windGain = Math.min(MAX_WIND_GAIN, windGain) * wGain;
    heatGain = Math.min(MAX_HEAT_GAIN, heatGain) * wGain;
    var cutoff = 420, doppler = 1, delayS = 0;
    if (hasDom) {
      var baseCutoff = (cabin ? 132 : 320) + (cabin ? 182 : 240)*Math.min(1,domAmp);
      cutoff = cabin ? baseCutoff
        : clamp(Math.min(baseCutoff, domAbsCutoffHz), 60, 20000);
      var c = domSpeedOfSoundMs;
      if (!cabin && c > 0 && domRangeRateMs !== 0) {
        doppler = clamp(c / (c + domRangeRateMs), 0.5, 2);
      }
      delayS = domDelayS;
    }
    var delayRealS = !hasDom ? 0
      : Number.isFinite(delayS)
        ? Math.min(MAX_DELAY_REAL_S, delayS / Math.max(warp, 0.01))
        : MAX_DELAY_REAL_S;
    var crackleGain = hasDom ? Math.min(0.35, engineGain * 0.55 * (1-.78*shadow) * (cabin ? 0.25 : domDensityFactor)) : 0;
    var r = (out && typeof out === 'object') ? out : {};
    r.engineGain = engineGain;
    r.crackleGain = crackleGain; /* shock-associated crackle: thrust x air density, zero in vacuum outside */
    r.engineCutoffHz = cutoff * (1 - .63 * shadow);
    r.waterGain = waterGain * wGain;
    r.windGain = windGain;
    r.heatGain = heatGain; /* audio206 */
    r.windCutoffHz = clamp(350 + 450 * Math.sqrt(
      (hasDom ? domQPa : 0) / Q_REF_PA), 200, 1600);
    r.playbackRate = warpRate(warp) * doppler;
    r.dopplerFactor = doppler;
    r.delayS = delayS;
    r.delayRealS = delayRealS;
    r.warpGain = wGain;
    r.dominantGain = hasDom ? domGain : 0;
    /* batch44 stereo placement from listener bearing */
    r.pan = clamp(num(o.pan, 0), -1, 1);
    return r;
  }

  /* Event transient parameters. Base peaks are CALIBRATION (the old
   * fixed thump was 0.5 for everything); the propagation factor is
   * physics: at the 300 m reference in sea-level air the factor is
   * 1 and the old level is reproduced; in vacuum outside it is 0;
   * in the cabin it is the structure-borne clunk at any altitude. */
  var EVENT_PEAK = {
    liftoff: 0.5, ignition: 0.5, meco: 0.35, 'centre-meco': 0.35,
    seco: 0.3, 'seco-failed': 0.3, sep: 0.5, 'centre-separation': 0.5,
    'side-booster-separation': 0.5, dragonsep: 0.4,
    boostback: 0.3, entryburn: 0.3, landingburn: 0.3,
    touchdown: 0.6, impact: 0.8, drogue: 0.4, main: 0.45,
    splashdown: 0.55, boom: 0.7, 'thermal-breakup': 0.6,
    'parachute-failure': 0.4, 'structural-breakup': 0.65, 'impact-destruction': 0.85,
    /* audio206: events the solvers emit that had no peak (silent
     * or generic-default): SuperDraco escape, trunk/kit sep,
     * deorbit/entry, vent, breakups, tumble. */
    'dragon-escape': 0.65, 'trunk-sep': 0.4, 'kit-sep': 0.4,
    deorbit: 0.25, entry: 0.3, 'deorbit-burn-complete': 0.2,
    'deorbit-fuel-exhausted': 0.25, 'propellant-vent': 0.25,
    'stage2-breakup': 0.6, 'capsule-breakup': 0.65, tumble: 0.3,
    'water-entry': 0.55, 'draco-puff': 0.19, alarm: 0.22
  };
  var EVENT_TONE = {
    alarm:{start:820,end:810,dur:.38}, 'draco-puff':{start:260,end:92,dur:.115},
    boom:{start:55,end:22,dur:0.9}, touchdown:{start:70,end:30,dur:0.5},
    impact:{start:60,end:24,dur:0.7}, sep:{start:140,end:60,dur:0.3},
    'side-booster-separation':{start:140,end:60,dur:0.3}, dragonsep:{start:160,end:70,dur:0.3},
    drogue:{start:220,end:110,dur:0.25}, main:{start:180,end:90,dur:0.35},
    splashdown:{start:80,end:36,dur:0.6}, 'dragon-escape':{start:110,end:42,dur:0.7},
    'trunk-sep':{start:150,end:65,dur:0.3}, 'kit-sep':{start:150,end:65,dur:0.3},
    'stage2-breakup':{start:200,end:40,dur:0.8}, 'capsule-breakup':{start:220,end:38,dur:0.9}, 'thermal-breakup':{start:200,end:40,dur:0.8}, 'structural-breakup':{start:240,end:36,dur:0.9}, 'impact-destruction':{start:55,end:20,dur:1.0} };
  /* deep-local-93: optional pooled `out` (its .propagation scratch
   * is reused too); default fresh, as playEvent/tests retain it.
   * hasOwnProperty: EVENT_PEAK['constructor'] used to return the
   * inherited constructor and poison gain to NaN. */
  function eventParams(type, input, out) {
    var o = opts(input);
    var base = Object.prototype.hasOwnProperty.call(EVENT_PEAK, type)
      ? EVENT_PEAK[type] : 0.4;
    var r = (out && typeof out === 'object') ? out : {};
    var prop = propagation(o,
      (r.propagation && typeof r.propagation === 'object')
        ? r.propagation : null);
    var warp = num(o.warp, 1);
    var factor = prop.cabin ? 0.9 * (prop.structureFactor / CABIN_COUPLING) : prop.airborneFactor;
    /* Transients compress in duration as well as rate under warp,
     * so their gain falls as warpGain^2: at 10,000x no thump spam. */
    var wg = warpGain(warp);
    if (type === 'alarm' && (!prop.cabin || o.fault !== true)) factor = 0;
    if (o.detached && prop.cabin) factor = 0;
    var gain = Math.min(MAX_GAIN, base * factor * clamp(num(o.strength,1),0,1.8)) * wg * wg;
    var c = prop.speedOfSoundMs;
    var rangeRate = num(o.rangeRateMs, 0);
    var doppler = (!prop.cabin && c > 0 && rangeRate !== 0)
      ? clamp(c / (c + rangeRate), 0.5, 2) : 1;
    var tone = Object.prototype.hasOwnProperty.call(EVENT_TONE, type)
      ? EVENT_TONE[type] : null;
    r.type = type;
    r.gain = gain;
    r.audible = gain >= MIN_AUDIBLE_GAIN;
    r.delayRealS = Number.isFinite(prop.delayS)
      ? Math.min(MAX_DELAY_REAL_S, prop.delayS / Math.max(warp, 0.01))
      : MAX_DELAY_REAL_S;
    if (type === 'boom' && o.received) r.delayRealS = 0;
    r.cutoffHz = prop.cabin ? 900
      : clamp(Math.min(900, prop.absorptionCutoffHz), 60, 20000);
    r.startHz = (tone ? tone.start : 90) * doppler * warpRate(warp);
    r.endHz = (tone ? tone.end : 34) * doppler * warpRate(warp);
    r.durationS = tone ? tone.dur : 0.4;
    r.pan = prop.cabin ? 0 : clamp(num(o.pan, 0), -1, 1); /* batch127 event stereo */
    r.propagation = prop;
    return r;
  }

  /* Sonic-boom detector: fires once on a downward Mach-1 crossing
   * while descending, re-arms above Mach 1.05. Ascent crossings do
   * not fire (the boom carpet geometry is not modelled). */
  function createBoomDetector() {
    var prevMach = null, armed = false;
    return {
      step: function (mach, descending) {
        var m = num(mach, NaN);
        if (!Number.isFinite(m)) return false;
        if (m > 1.05) armed = true;
        var fire = armed && descending && prevMach !== null &&
          prevMach >= 1 && m < 1;
        if (fire) armed = false;
        prevMach = m;
        return fire;
      },
      reset: function () { prevMach = null; armed = false; }
    };
  }

  /* ---------------- Web Audio engine (bounded) ---------------- */
  // Point receiver at the camera. Signed metres behind the instantaneous
  // Mach cone in the downrange/vertical plane, positive inside. No boom
  // just for decelerating through Mach one or starting inside the cone.
  function coneCrossing(history, x, h, mach, crossRange, simT) {
    var dx = x - history.x, dh = h - history.h, dt = simT - history.t;
    if (dt === 0) return false;
    history.x = x; history.h = h; history.t = simT;
    var step = Math.hypot(dx,dh);
    if (!(mach > 1 && dt > 0 && dt < 4 && step > 0)) {
      history.margin = null;
      return false;
    }
    var behind = (x*dx+h*dh)/step;
    var lateral = Math.hypot((h*dx-x*dh)/step,crossRange);
    var margin = behind - lateral*Math.sqrt(mach*mach-1);
    var arrival = history.margin < 0 && margin >= 0 && behind > 0;
    history.margin = margin;
    return arrival;
  }

  function createEngine(options) {
    var o = opts(options);
    var ctx = null, master = null, compressor = null, hiss = null, wash = null;
    var transients = new Set();
    function stopEvents(){
      transients.forEach(function(src){ try { src.stop(); } catch(e){} });
      transients.clear();
    }
    var engineSrc = null, engineFilter = null, engineGainNode = null;
    var windSrc = null, windFilter = null, windGainNode = null;
    var crackleSrc = null, crackleFilter = null, crackleGainNode = null;
    var enginePan = null, windPan = null, cracklePan = null;
    var buffer = null, voices = 0, bufferBytesTotal = 0; /* batch129 */
    var queue = [];                 // [{at, params}] retarded params
    /* deep-local-93: queue entries + their params are pooled
     * (free-list, bounded by MAX_QUEUE). update() COPIES the
     * caller's params in, so a pooled engineParams scratch can be
     * reused next frame without aliasing every queued wavefront
     * to the latest values — the delay line keeps its history.
     * Copying also sanitises: a hand-built NaN field used to reach
     * setTargetAtTime(NaN), which throws in Web Audio. */
    var queuePool = [];
    var lastPushAt = -Infinity, lastParams = null;
    function copyParams(dst, src) {
      var p = (src && typeof src === 'object') ? src : {};
      dst.engineGain = Math.max(0, num(p.engineGain, 0));
      dst.crackleGain = Math.max(0, num(p.crackleGain, 0));
      dst.engineCutoffHz = num(p.engineCutoffHz, 420);
      dst.waterGain = Math.max(0, num(p.waterGain, 0));
      dst.windGain = Math.max(0, num(p.windGain, 0));
      dst.heatGain = Math.max(0, num(p.heatGain, 0)); /* audio206 */
      dst.windCutoffHz = num(p.windCutoffHz, 350);
      dst.playbackRate = num(p.playbackRate, 1);
      dst.dopplerFactor = num(p.dopplerFactor, 1);
      /* Infinity delayS is meaningful (vacuum: never arrives);
       * delayRealS above is the capped, queueable form. */
      dst.delayS = p.delayS === Infinity ? Infinity : num(p.delayS, 0);
      dst.delayRealS = Math.max(0, num(p.delayRealS, 0));
      dst.warpGain = num(p.warpGain, 1);
      dst.dominantGain = Math.max(0, num(p.dominantGain, 0));
      dst.pan = clamp(num(p.pan, 0), -1, 1);
      return dst;
    }
    function recycleEntry(entry) {
      if (queuePool.length < MAX_QUEUE) queuePool.push(entry);
    }
    function flushQueue() {
      for (var i = 0; i < queue.length; i++) recycleEntry(queue[i]);
      queue.length = 0;
    }
    var listenerKey = null;

    function ctor() {
      if (typeof o.audioContextFactory === 'function') {
        return o.audioContextFactory;
      }
      if (typeof window !== 'undefined') {
        return window.AudioContext || window.webkitAudioContext || null;
      }
      return null;
    }
    function len0(c) { return 4 * c.sampleRate; } /* batch129 4s loops */
    function makePan() { /* batch162 HRTF spatial */
      if (ctx.createPanner) { var n = ctx.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 1; n.maxDistance = 10; n.rolloffFactor = 0; return n; }
      return ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    }
    function setPan(node, pan, t) {
      if (!node) return;
      if (node.positionX) { var a = pan * Math.PI / 2; node.positionX.setTargetAtTime(Math.sin(a), t, 0.15); node.positionZ.setTargetAtTime(-Math.cos(a), t, 0.15); }
      else if (node.pan) node.pan.setTargetAtTime(pan, t, 0.15);
    }
    function makeBuffer() { /* batch129 seamless loop: tail crossfaded into head */
      var len = 4 * ctx.sampleRate, fade = Math.floor(ctx.sampleRate * 0.25);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0), last = 0, tail = new Float32Array(fade);
      for (var i = 0; i < len + fade; i++) {
        var w = Math.random() * 2 - 1;
        last = (last + 0.03 * w) / 1.03;   // brown-ish rumble
        if (i < len) d[i] = last * 3.2; else tail[i - len] = last * 3.2;
      }
      for (var j = 0; j < fade; j++) { var a = j * Math.PI / (2 * fade); d[j] = d[j] * Math.sin(a) + tail[j] * Math.cos(a); }
      bufferBytesTotal += len * 4;
      return buf;
    }
    function start() {
      if (ctx) { resume(); return true; }
      var Ctor = ctor();
      if (!Ctor) return false;
      try {
        ctx = (typeof o.audioContextFactory === 'function')
          ? Ctor() : new Ctor();
      } catch (e) { ctx = null; return false; }
      if (!ctx || typeof ctx.createGain !== 'function') {
        ctx = null; return false;
      }
      /* deep-local-91: build atomically. A throw part-way (buffer
       * allocation / node creation on a pressured iPhone) used to
       * leave ctx non-null with missing nodes: every later start()
       * reported success and update() threw on the null gain node
       * per frame. On failure release() closes the half-built
       * context so the next gesture retries cleanly. */
      try {
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 8;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.25;
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(compressor);
      if (ctx.createWaveShaper) {
        // Last stage peak ceiling, including simultaneous separation and ignition.
        var ceiling=ctx.createWaveShaper(), curve=new Float32Array(2049);
        for (var k=0;k<curve.length;k++) curve[k]=.96*Math.tanh(1.1*(k/1024-1));
        ceiling.curve=curve; compressor.connect(ceiling); ceiling.connect(ctx.destination);
      } else compressor.connect(ctx.destination);
      buffer = makeBuffer();
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGainNode = ctx.createGain();
      engineGainNode.gain.value = 0;
      engineSrc = ctx.createBufferSource();
      engineSrc.buffer = buffer; engineSrc.loop = true;
      engineSrc.connect(engineFilter);
      engineFilter.connect(engineGainNode);
      enginePan = makePan();
      if(enginePan){engineGainNode.connect(enginePan);enginePan.connect(master);}else engineGainNode.connect(master);
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 500;
      windFilter.Q.value = 0.7;
      windGainNode = ctx.createGain();
      windGainNode.gain.value = 0;
      windSrc = ctx.createBufferSource();
      windSrc.buffer = makeBuffer(); windSrc.loop = true; /* batch129 decorrelated wind */
      windSrc.playbackRate.value = 2.7;   // decorrelate from rumble
      windSrc.connect(windFilter);
      windFilter.connect(windGainNode);
      windPan = makePan();
      if(windPan){windGainNode.connect(windPan);windPan.connect(master);}else windGainNode.connect(master);
      /* Crackle: baked random-impulse noise through a highpass —
       * shock-associated noise, gain driven by crackleGain. */
      var cbuf = ctx.createBuffer(1, len0(ctx), ctx.sampleRate);
      var cd = cbuf.getChannelData(0);
      for (var ci = 0; ci < cd.length; ci++) {
        cd[ci] = Math.random() < 0.02 ? (Math.random() * 2 - 1) : (Math.random() * 2 - 1) * 0.08;
      }
      bufferBytesTotal += cd.length * 4; /* batch129 crackle counted */
      // The impulses are independent. Blend the seam into a fresh
      // continuation at constant power so the crackle never ducks on loop.
      var seam = Math.floor(ctx.sampleRate * .05);
      for (var cj = 0; cj < seam; cj++) {
        var theta = cj * Math.PI / (2 * seam);
        var sample = (Math.random() * 2 - 1) * (Math.random() < .02 ? 1 : .08);
        cd[cj] = cd[cj] * Math.sin(theta) + sample * Math.cos(theta);
      }
      crackleFilter = ctx.createBiquadFilter();
      crackleFilter.type = 'highpass'; crackleFilter.frequency.value = 1800;
      crackleGainNode = ctx.createGain(); crackleGainNode.gain.value = 0;
      crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = cbuf; crackleSrc.loop = true;
      crackleSrc.connect(crackleFilter); crackleFilter.connect(crackleGainNode);
      cracklePan = makePan();
      if(cracklePan){crackleGainNode.connect(cracklePan);cracklePan.connect(master);}else crackleGainNode.connect(master);
      // Two additional spectral bands share the seamless wind buffer.
      function noiseBand(frequency, rate) {
        var f=ctx.createBiquadFilter(), g=ctx.createGain(), src=ctx.createBufferSource();
        src.buffer=windSrc.buffer; src.loop=true; src.playbackRate.value=rate;
        f.type='bandpass'; f.frequency.value=frequency; f.Q.value=.56;
        g.gain.value=0; src.connect(f); f.connect(g); g.connect(windPan||master);
        src.start(); return {source:src,gain:g.gain};
      }
      hiss=noiseBand(3550,3.83); wash=noiseBand(790,1.37);
      engineSrc.start();
      windSrc.start();
      crackleSrc.start();
      resume();
      return true;
      } catch (e) { release(); return false; }
    }
    function resume() {
      /* iOS: 'suspended' after creation without a gesture, and
       * 'interrupted' after calls / Siri / backgrounding. */
      if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted') &&
          typeof ctx.resume === 'function') {
        var p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    }
    function suspend() {
      /* Polish37: an interruption (hidden tab, call, Siri) must not
       * replay stale retarded wavefronts on resume — the queue held
       * pre-interruption engine params whose acoustic delay would
       * land after the owner returns, sounding like thrust that is
       * no longer happening. Drop the queue and silence gains;
       * live params re-queue from the next frame after resume. */
      flushQueue();
      lastPushAt = -Infinity;
      if (ctx && engineGainNode) {
        var t = ctx.currentTime;
        engineGainNode.gain.setTargetAtTime(0, t, 0.05);
        stopEvents();
        if(hiss)hiss.gain.setTargetAtTime(0,t,.025);
        if(wash)wash.gain.setTargetAtTime(0,t,.05);
        windGainNode.gain.setTargetAtTime(0, t, 0.05);
        if (crackleGainNode) crackleGainNode.gain.setTargetAtTime(0, t, 0.05);
      }
      if (ctx && ctx.state === 'running' && typeof ctx.suspend === 'function') {
        var p = ctx.suspend();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    }
    function applyParams(p, atTime) {
      var t = atTime;
      /* p is a pooled queue copy (already sanitised by copyParams);
       * num() again is cheap insurance — setTargetAtTime(NaN)
       * throws, and a throw here kills the flight frame. */
      engineGainNode.gain.setTargetAtTime(Math.max(0, num(p.engineGain, 0)), t, 0.12);
      engineFilter.frequency.setTargetAtTime(num(p.engineCutoffHz, 420), t, 0.2);
      // Filter the crackle with the arriving wavefront too. The old
      // fixed 1.8 kHz high pass left a bright hiss behind obstacles.
      if(crackleSrc?.playbackRate?.setTargetAtTime)
        crackleSrc.playbackRate.setTargetAtTime(clamp(num(p.playbackRate,1),.35,2.5),t,.09);
      if(crackleFilter?.frequency?.setTargetAtTime)
        crackleFilter.frequency.setTargetAtTime(clamp(num(p.engineCutoffHz,420)*1.2,320,1800),t,.12);
      windGainNode.gain.setTargetAtTime(Math.max(0, num(p.windGain, 0)), t, 0.15);
      if (crackleGainNode) crackleGainNode.gain.setTargetAtTime(Math.min(0.5, Math.max(0, num(p.crackleGain, 0)) + Math.max(0, num(p.heatGain, 0))), t, 0.1); /* audio206 heat drives plasma crackle */
      hiss.gain.setTargetAtTime(num(p.heatGain,0)*1.7,t,.08);
      wash.gain.setTargetAtTime(num(p.waterGain,0),t,.25);
      var _pan=clamp(num(p.pan,0),-1,1)*0.8;
      setPan(enginePan,_pan,t);
      setPan(cracklePan,_pan,t);
      setPan(windPan,_pan*0.4,t);
      windFilter.frequency.setTargetAtTime(num(p.windCutoffHz, 350), t, 0.2);
      engineSrc.playbackRate.setTargetAtTime(
        clamp(num(p.playbackRate, 1), 0.1, 4), t, 0.1);
      /* Dedicated object: the queue entry it came from is recycled
       * and overwritten, so lastParams must not alias it. Null
       * until the first wavefront actually applies. */
      if (!lastParams) lastParams = {};
      copyParams(lastParams, p);
    }
    /* Feed live physics params. They take effect after the acoustic
     * delay (params.delayRealS), coalesced to at most one queue
     * entry per 50 ms and capped — a 30 s ground delay at 60 fps
     * would otherwise queue 1,800 entries. */
    function update(params) {
      if (!ctx) return false;
      if (!params || typeof params !== 'object') return false;
      var now = ctx.currentTime;
      /* A NaN clock would poison every comparison below: entries
       * never due, queue pinned at the cap forever. */
      if (!Number.isFinite(now)) return false;
      if (params.warpGain === 0) { silence(); return true; }
      if (now - lastPushAt >= 0.05 || queue.length === 0) {
        var entry = queuePool.pop() || { at: 0, params: {} };
        entry.at = now + Math.max(0, num(params.delayRealS, 0));
        copyParams(entry.params, params);
        queue.push(entry);
        if (queue.length > MAX_QUEUE) {
          /* Drop oldest (was splice, which allocated the removed
           * array); recycle them into the pool instead. */
          var excess = queue.length - MAX_QUEUE;
          for (var d = 0; d < excess; d++) recycleEntry(queue[d]);
          for (var m = excess; m < queue.length; m++) {
            queue[m - excess] = queue[m];
          }
          queue.length = MAX_QUEUE;
        }
        lastPushAt = now;
      } else if (queue.length) {
        copyParams(queue[queue.length - 1].params, params);
      }
      /* Apply everything whose wavefront has arrived; the latest
       * due entry wins. Entries are not assumed sorted: a long-delay
       * ground entry must never block a short-delay one queued
       * behind it (listener switch / warp change). */
      /* deep-local-91: compact in place — a fresh pending array
       * (up to MAX_QUEUE refs) was allocated every frame while a
       * long acoustic delay kept the queue full. deep-local-93:
       * due entries recycle to the pool (winner after applying). */
      var due = null, keep = 0;
      for (var i = 0; i < queue.length; i++) {
        if (queue[i].at <= now) {
          if (!due || queue[i].at >= due.at) {
            if (due) recycleEntry(due);
            due = queue[i];
          } else recycleEntry(queue[i]);
        } else queue[keep++] = queue[i];
      }
      queue.length = keep;
      if (due) { applyParams(due.params, now); recycleEntry(due); }
      return true;
    }
    /* Switching viewpoint switches ears instantly: wavefronts queued
     * for the old listener position are discarded. */
    function setListenerKey(key) {
      if (key !== listenerKey) {
        if (listenerKey != null) silence();
        listenerKey = key;
        flushQueue();
        lastPushAt = -Infinity;
      }
    }
    function silence() {
      flushQueue();
      lastPushAt = -Infinity;
      if (ctx && engineGainNode) {
        var t = ctx.currentTime;
        engineGainNode.gain.setTargetAtTime(0, t, 0.15);
        stopEvents();
        if(hiss)hiss.gain.setTargetAtTime(0,t,.025);
        if(wash)wash.gain.setTargetAtTime(0,t,.05);
        windGainNode.gain.setTargetAtTime(0, t, 0.15);
        if (crackleGainNode) crackleGainNode.gain.setTargetAtTime(0, t, 0.15);
      }
    }
    /* One bounded transient voice. Inaudible events (vacuum outside,
     * 50 km away, 10,000x warp) spawn nothing. */
    function playEvent(type, input) {
      var p = eventParams(type, input);
      if (!ctx || !p.audible || voices >= MAX_VOICES) return p;
      if (!Number.isFinite(ctx.currentTime)) return p;
      var t = ctx.currentTime + p.delayRealS;
      var osc = ctx.createOscillator();
      var filter = ctx.createBiquadFilter();
      var gain = ctx.createGain();
      osc.type = type==='alarm'?'triangle':'sine';
      osc.frequency.setValueAtTime(p.startHz, t);
      osc.frequency.exponentialRampToValueAtTime(p.endHz, t + (p.durationS || 0.4) * 0.9);
      filter.type = 'lowpass';
      filter.frequency.value = p.cutoffHz;
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(p.gain, t+.004);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (p.durationS || 0.4));
      var panNode = makePan(); setPan(panNode, clamp(num(p.pan,0),-1,1) * 0.8, t); /* batch170 event HRTF */
      osc.connect(filter); filter.connect(gain); if (panNode) { gain.connect(panNode); panNode.connect(master); } else gain.connect(master);
      var owner=ctx; transients.add(osc); voices++;
      osc.onended = function () {
        transients.delete(osc); if (ctx && owner === ctx) voices = Math.max(0,voices-1);
        try { osc.disconnect(); filter.disconnect(); gain.disconnect(); if (panNode) panNode.disconnect(); }
        catch (e) { /* already gone */ }
      };
      osc.start(t);
      osc.stop(t + (p.durationS || 0.4) + 0.05);
      /* batch58 filtered-noise burst: breakup/impact/separation are */
      if (buffer && /breakup|impact|sep|splash|touchdown|boom|escape|trunk|kit|drogue|main|draco-puff|parachute/.test(type)) {
        var ns = ctx.createBufferSource(); ns.buffer = buffer;
        ns.playbackRate.value = 3.1;
        var nf = ctx.createBiquadFilter(); nf.type = 'bandpass';
        nf.frequency.value = Math.max(120, p.cutoffHz * (/draco|drogue|main/.test(type)?3.7:type==='boom'?.32:1.45)); nf.Q.value = 0.6;
        var ng = ctx.createGain();
        ng.gain.setValueAtTime(p.gain * 0.8, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + (p.durationS || 0.4));
        ns.connect(nf); nf.connect(ng); if (panNode) ng.connect(panNode); else ng.connect(master);
        transients.add(ns); ns.onended = function () { transients.delete(ns); try { ns.disconnect(); nf.disconnect(); ng.disconnect(); } catch (e) {} };
        ns.start(t); ns.stop(t + (p.durationS || 0.4) + 0.05);
      }
      return p;
    }
    function release() {
      silence();
      for(var band of [hiss,wash])if(band)try{band.source.stop();}catch(e){}
      hiss=wash=null;
      if (engineSrc) { try { engineSrc.stop(); } catch (e) {} }
      if (windSrc) { try { windSrc.stop(); } catch (e) {} }
      if (crackleSrc) { try { crackleSrc.stop(); } catch (e) {} }
      if (ctx && typeof ctx.close === 'function') {
        var p = ctx.close();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      ctx = null; master = null; compressor = null;
      engineSrc = null; engineFilter = null; engineGainNode = null;
      windSrc = null; windFilter = null; windGainNode = null;
      crackleSrc = null; crackleFilter = null; crackleGainNode = null;
      buffer = null; voices = 0; bufferBytesTotal = 0; lastParams = null; listenerKey = null;
      queuePool.length = 0; /* pooled entries freed on mode exit */
    }
    return {
      start: start,
      resume: resume,
      suspend: suspend,
      update: update,
      setListenerKey: setListenerKey,
      silence: silence,
      playEvent: playEvent,
      release: release,
      isStarted: function () { return !!ctx; },
      state: function () { return ctx ? ctx.state : 'closed'; },
      queueLength: function () { return queue.length; },
      voiceCount: function () { return voices; },
      bufferBytes: function () {
        return bufferBytesTotal; /* batch129 all buffers */
      },
      lastParams: function () { return lastParams; }
    };
  }

  return {
    BODIES: BODIES,
    EVENT_PEAK: EVENT_PEAK,
    constants: {
      RHO_EARTH_SL: RHO_EARTH_SL,
      REF_DISTANCE_M: REF_DISTANCE_M,
      REF_THRUST_N: REF_THRUST_N,
      ENGINE_GAIN_AT_REF: ENGINE_GAIN_AT_REF,
      MAX_GAIN: MAX_GAIN,
      CABIN_COUPLING: CABIN_COUPLING,
      WIND_GAIN_AT_QREF: WIND_GAIN_AT_QREF,
      HEAT_GAIN_AT_REF: HEAT_GAIN_AT_REF, HEAT_REF_WM2: HEAT_REF_WM2,
      Q_REF_PA: Q_REF_PA,
      VACUUM_RHO: VACUUM_RHO,
      MAX_QUEUE: MAX_QUEUE,
      MAX_VOICES: MAX_VOICES
    },
    densityKgM3: densityKgM3,
    temperatureK: temperatureK,
    speedOfSoundMs: speedOfSoundMs,
    absorptionDb: absorptionDb,
    absorptionCutoffHz: absorptionCutoffHz,
    warpGain: warpGain,
    warpRate: warpRate,
    propagation: propagation,
    sourceAmplitude: sourceAmplitude,
    engineParams: engineParams,
    eventParams: eventParams,
    createBoomDetector: createBoomDetector, coneCrossing: coneCrossing,
    createEngine: createEngine
  };
});
