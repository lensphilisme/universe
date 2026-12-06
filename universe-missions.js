/*
 * universe-missions.js — mission / consequence engine for Universe:
 * objective definitions and evaluation, deterministic failure modes,
 * abort sequence, parachute deployment and splashdown, satellite
 * deployment, and mission recording / replay.
 *
 * Classic script, no dependencies, no DOM. In the browser it attaches
 * window.UniverseMissions; in Node it sets module.exports. Pure JS:
 * every function computes from the state object it is handed.
 *
 * Determinism is a hard rule here: there is no Math.random anywhere in
 * this module. Engine failure, bus failure, overheating and the rest
 * trigger only when the supplied state crosses a stated threshold, so
 * the same recorded state stream always produces the same failures,
 * the same objective results, and the same replay — which is what
 * makes recording/replay below meaningful as a debrief tool.
 *
 * State shape: the engine reads the telemetry the coordinator already
 * produces — universe-falcon.js snapshot() (t, phase, altitude, speed,
 * vr, throttle, dynamicPressure, propellant.*, orbit.*, booster.*,
 * events[]) — plus optional systems blocks a richer simulation may
 * supply: engine / engines[], electrical, thermal, cabin, target.
 * Every field is optional; an absent field simply cannot trigger the
 * check that needs it (nothing is invented). Aliases are accepted
 * where noted (fuel for propellant, timeS for t, ...).
 *
 * Units are SI (m, s, kg, Pa, K, V, A) unless a name says otherwise.
 * Thresholds marked CALIBRATION are model parameters with stated
 * defaults, overridable per call; they are not claimed vehicle limits.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseMissions = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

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
    return isVec(v) ? [Number(v[0]), Number(v[1]), Number(v[2])]
      : (fallback ? fallback.slice() : [0, 0, 0]);
  }
  function vAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function vNorm(a) { return Math.hypot(a[0], a[1], a[2]); }
  function vUnit(a) {
    var n = vNorm(a);
    return n > 0 ? vScale(a, 1 / n) : [0, 0, 0];
  }
  /* Deep clone for plain JSON-shaped state. Numbers (including
   * Infinity/NaN) are preserved as-is; functions and class instances
   * are not state and are dropped to null so a recording can never
   * smuggle behaviour into a replay. */
  function deepClone(value) {
    if (value === null || value === undefined) return value;
    if (typeof value === 'number' || typeof value === 'string' ||
        typeof value === 'boolean') return value;
    if (Array.isArray(value)) return value.map(deepClone);
    if (typeof value === 'object') {
      var out = {};
      Object.keys(value).forEach(function (k) {
        var v = value[k];
        if (typeof v !== 'function') out[k] = deepClone(v);
      });
      return out;
    }
    return null;
  }
  function stateTime(state) {
    var s = opts(state);
    if (Number.isFinite(s.t)) return s.t;
    if (Number.isFinite(s.timeS)) return s.timeS;
    if (Number.isFinite(s.time)) return s.time;
    return null;
  }
  function eventTypesOf(state, context) {
    var types = {};
    var lists = [];
    if (state && Array.isArray(state.events)) lists.push(state.events);
    var c = opts(context);
    if (Array.isArray(c.events)) lists.push(c.events);
    if (Array.isArray(c.eventTypes)) {
      c.eventTypes.forEach(function (t) { types[String(t)] = true; });
    }
    lists.forEach(function (list) {
      list.forEach(function (e) {
        if (e && typeof e === 'object' && e.type) types[String(e.type)] = true;
        else if (typeof e === 'string') types[e] = true;
      });
    });
    return types;
  }

  /* ==================================================================
   * Objectives
   * ==================================================================
   * An objective definition is plain data:
   *   { id, label, kind, required (default true), points (default 1),
   *     ...kind parameters }
   * Kinds and their parameters:
   *   reach-altitude   altitudeM
   *   orbit            minPeriapsisM, maxApoapsisM (either optional)
   *   event            eventType
   *   deploy-satellite (event 'satellite-deployed' or state flag)
   *   splashdown       maxTouchdownSpeedMps (optional)
   *   landing          maxTouchdownSpeedMps (optional; booster or ship)
   *   survive-duration durationS
   *   propellant-remaining  minFraction, stage ('stage1'|'stage2'|'any')
   *   rendezvous       maxDistanceM, maxRelativeSpeedMps (optional)
   *   crew-safe        maxGForce (optional); fails on a critical failure
   *                    in context.failures or g above the limit
   * Evaluation is a pure function of (definition, state, context);
   * latching (once complete, stays complete) lives in the tracker. */

  var OBJECTIVE_KINDS = Object.freeze([
    'reach-altitude', 'orbit', 'event', 'deploy-satellite', 'splashdown',
    'landing', 'survive-duration', 'propellant-remaining', 'rendezvous',
    'crew-safe'
  ]);

  function defineObjective(definition) {
    var d = opts(definition);
    if (!d.id || typeof d.id !== 'string') {
      throw new Error('UniverseMissions: objective needs a string id');
    }
    if (OBJECTIVE_KINDS.indexOf(d.kind) === -1) {
      throw new Error('UniverseMissions: unknown objective kind "' +
        String(d.kind) + '"');
    }
    var out = deepClone(d);
    out.label = typeof d.label === 'string' ? d.label : d.id;
    out.required = d.required !== false;
    out.points = Math.max(0, num(d.points, 1));
    return out;
  }

  function defineObjectives(definitions) {
    if (!Array.isArray(definitions)) {
      throw new Error('UniverseMissions: objectives must be an array');
    }
    var seen = {};
    return definitions.map(function (d) {
      var objective = defineObjective(d);
      if (seen[objective.id]) {
        throw new Error('UniverseMissions: duplicate objective id "' +
          objective.id + '"');
      }
      seen[objective.id] = true;
      return objective;
    });
  }

  /* A sensible default set for the Falcon/Dragon profile the physics
   * already flies. Event types match universe-falcon.js emissions. */
  function falconCrewObjectives() {
    return defineObjectives([
      { id: 'liftoff', label: 'Liftoff', kind: 'event', eventType: 'liftoff' },
      { id: 'space', label: 'Reach 100 km', kind: 'reach-altitude',
        altitudeM: 100000 },
      { id: 'orbit', label: 'Stable orbit', kind: 'orbit',
        minPeriapsisM: 150000, maxApoapsisM: 400000 },
      { id: 'dragon-separated', label: 'Dragon separation', kind: 'event',
        eventType: 'dragonsep' },
      { id: 'booster-landed', label: 'Booster landing', kind: 'landing',
        maxTouchdownSpeedMps: 10, required: false, points: 2 },
      { id: 'crew-safe', label: 'Crew safe', kind: 'crew-safe', points: 2 }
    ]);
  }

  function propellantFraction(state, stage) {
    var s = opts(state);
    var p = opts(s.propellant);
    var fuel = opts(s.fuel);
    if (stage === 'stage1' && Number.isFinite(p.stage1Fraction)) {
      return p.stage1Fraction;
    }
    if (stage === 'stage2' && Number.isFinite(p.stage2Fraction)) {
      return p.stage2Fraction;
    }
    if (Number.isFinite(fuel.fraction)) return fuel.fraction;
    if (Number.isFinite(s.fuelFraction)) return s.fuelFraction;
    var fractions = [p.stage1Fraction, p.stage2Fraction]
      .filter(function (f) { return Number.isFinite(f); });
    if (stage === 'any' && fractions.length) return Math.max.apply(null, fractions);
    return fractions.length ? Math.min.apply(null, fractions) : null;
  }

  function evaluateObjective(objective, state, context) {
    var o = objective, s = opts(state), c = opts(context);
    var result = {
      id: o.id, label: o.label, kind: o.kind, required: o.required,
      points: o.points, status: 'pending', progress: 0, detail: null
    };
    function complete(detail) {
      result.status = 'complete'; result.progress = 1;
      result.detail = detail || null; return result;
    }
    function failed(detail) {
      result.status = 'failed'; result.detail = detail || null; return result;
    }
    var types;
    switch (o.kind) {
      case 'reach-altitude': {
        var target = num(o.altitudeM, 0);
        var altitude = num(s.altitude, null);
        if (altitude === null) { result.detail = 'no altitude in state'; break; }
        result.progress = target > 0 ? clamp01(altitude / target) : 1;
        if (altitude >= target) return complete({ altitudeM: altitude });
        result.detail = { altitudeM: altitude, targetM: target };
        break;
      }
      case 'orbit': {
        var orbit = opts(s.orbit);
        var peri = num(orbit.periapsisAltitude, null);
        var apo = num(orbit.apoapsisAltitude, null);
        if (peri === null && apo === null) {
          result.detail = 'no orbit in state'; break;
        }
        var minPeri = num(o.minPeriapsisM, null);
        var maxApo = num(o.maxApoapsisM, null);
        var periOk = minPeri === null || (peri !== null && peri >= minPeri);
        var apoOk = maxApo === null || (apo !== null && apo <= maxApo);
        var parts = [];
        if (minPeri !== null && peri !== null) {
          parts.push(clamp01(peri / Math.max(1, minPeri)));
        }
        if (maxApo !== null && apo !== null && apo > 0) {
          parts.push(clamp01(maxApo / apo));
        }
        result.progress = parts.length
          ? parts.reduce(function (a, b) { return a + b; }, 0) / parts.length
          : 0;
        result.detail = { periapsisAltitudeM: peri, apoapsisAltitudeM: apo };
        if (periOk && apoOk) return complete(result.detail);
        break;
      }
      case 'event': {
        types = eventTypesOf(s, c);
        if (types[o.eventType]) return complete({ eventType: o.eventType });
        result.detail = { waitingFor: o.eventType };
        break;
      }
      case 'deploy-satellite': {
        types = eventTypesOf(s, c);
        var deployed = types['satellite-deployed'] ||
          s.satelliteDeployed === true ||
          (s.satellite && s.satellite.deployed === true) ||
          (s.deployment && s.deployment.phase === 'deployed');
        if (deployed) return complete({ deployed: true });
        result.detail = { deployed: false };
        break;
      }
      case 'splashdown': {
        types = eventTypesOf(s, c);
        var splashed = types.splashdown || s.phase === 'splashdown' ||
          s.splashedDown === true;
        if (!splashed) { result.detail = { splashedDown: false }; break; }
        var splashSpeed = num(s.touchdownSpeedMps,
          num(s.verticalSpeedMps, num(s.vr, null)));
        var splashLimit = num(o.maxTouchdownSpeedMps, null);
        if (splashLimit !== null && splashSpeed !== null &&
            Math.abs(splashSpeed) > splashLimit) {
          return failed({ touchdownSpeedMps: splashSpeed, limitMps: splashLimit });
        }
        return complete({ touchdownSpeedMps: splashSpeed });
      }
      case 'landing': {
        types = eventTypesOf(s, c);
        var booster = opts(s.booster);
        var landed = types.touchdown || booster.phase === 'landed' ||
          s.phase === 'landed';
        if (!landed) { result.detail = { landed: false }; break; }
        var touchSpeed = num(booster.touchdownSpeed,
          num(s.touchdownSpeedMps, null));
        var limit = num(o.maxTouchdownSpeedMps, null);
        if (limit !== null && touchSpeed !== null &&
            Math.abs(touchSpeed) > limit) {
          return failed({ touchdownSpeedMps: touchSpeed, limitMps: limit });
        }
        return complete({ touchdownSpeedMps: touchSpeed });
      }
      case 'survive-duration': {
        var duration = num(o.durationS, 0);
        var t = stateTime(s);
        if (t === null) { result.detail = 'no clock in state'; break; }
        result.progress = duration > 0 ? clamp01(t / duration) : 1;
        if (t >= duration) return complete({ t: t });
        result.detail = { t: t, durationS: duration };
        break;
      }
      case 'propellant-remaining': {
        var fraction = propellantFraction(s, o.stage || 'any');
        var minFraction = num(o.minFraction, 0);
        if (fraction === null) {
          result.detail = 'no propellant in state'; break;
        }
        result.progress = clamp01(fraction);
        result.detail = { fraction: fraction, minFraction: minFraction };
        /* This objective is judged at mission end; while flying it is
         * pending unless the reserve is already breached. The tracker
         * completes it when context.missionEnded is true. */
        if (fraction < minFraction) return failed(result.detail);
        if (c.missionEnded) return complete(result.detail);
        break;
      }
      case 'rendezvous': {
        var targetState = opts(s.target);
        var distance = num(targetState.distanceM, num(s.targetDistanceM, null));
        var relSpeed = num(targetState.relativeSpeedMps,
          num(s.targetRelativeSpeedMps, null));
        var maxDistance = num(o.maxDistanceM, 100);
        var maxRelSpeed = num(o.maxRelativeSpeedMps, null);
        if (distance === null) { result.detail = 'no target in state'; break; }
        result.progress = distance <= maxDistance ? 1
          : clamp01(maxDistance / distance);
        result.detail = { distanceM: distance, relativeSpeedMps: relSpeed };
        if (distance <= maxDistance &&
            (maxRelSpeed === null || relSpeed === null ||
             relSpeed <= maxRelSpeed)) {
          return complete(result.detail);
        }
        break;
      }
      case 'crew-safe': {
        var failures = Array.isArray(c.failures) ? c.failures : [];
        var critical = failures.filter(function (f) {
          return f && f.active && f.severity === 'critical';
        });
        var g = num(s.gForce, null);
        var maxG = num(o.maxGForce, null);
        if (critical.length) {
          return failed({ criticalFailures: critical.map(function (f) {
            return f.id;
          }) });
        }
        if (maxG !== null && g !== null && g > maxG) {
          return failed({ gForce: g, maxGForce: maxG });
        }
        result.progress = c.missionEnded ? 1 : 0;
        result.detail = { gForce: g };
        if (c.missionEnded) return complete(result.detail);
        break;
      }
      default:
        result.detail = 'unknown kind';
    }
    return result;
  }

  function summariseObjectives(results) {
    var complete = 0, failed = 0, pending = 0;
    var score = 0, maxScore = 0;
    var requiredComplete = true, requiredFailed = false;
    results.forEach(function (r) {
      maxScore += r.points;
      if (r.status === 'complete') { complete++; score += r.points; }
      else if (r.status === 'failed') { failed++; }
      else pending++;
      if (r.required && r.status !== 'complete') requiredComplete = false;
      if (r.required && r.status === 'failed') requiredFailed = true;
    });
    return {
      complete: complete, failed: failed, pending: pending,
      score: score, maxScore: maxScore,
      missionComplete: requiredComplete && results.length > 0,
      missionFailed: requiredFailed
    };
  }

  function evaluateObjectives(objectives, state, context) {
    var defs = defineObjectives(objectives);
    var results = defs.map(function (o) {
      return evaluateObjective(o, state, context);
    });
    return { objectives: results, summary: summariseObjectives(results) };
  }

  /* Latching tracker: a completed objective stays complete (an event
   * that happened cannot un-happen), a failed one stays failed, and
   * the first completion/failure time is recorded. update() returns
   * the full evaluation plus the objectives that changed this tick. */
  function createObjectiveTracker(objectives) {
    var defs = defineObjectives(objectives);
    var latched = {};
    return {
      definitions: defs,
      update: function (state, context) {
        var t = stateTime(state);
        var changed = [];
        var results = defs.map(function (o) {
          var prior = latched[o.id];
          if (prior) return deepClone(prior);
          var r = evaluateObjective(o, state, context);
          if (r.status === 'complete' || r.status === 'failed') {
            r.resolvedAtS = t;
            latched[o.id] = deepClone(r);
            changed.push(deepClone(r));
          }
          return r;
        });
        return {
          objectives: results,
          summary: summariseObjectives(results),
          changed: changed
        };
      },
      reset: function () { latched = {}; }
    };
  }

  /* ==================================================================
   * Deterministic failure modes
   * ==================================================================
   * evaluateFailures(state, options) returns every failure mode with
   * {id, label, severity, active, detail}. Thresholds are options with
   * CALIBRATION defaults; a mode whose inputs are absent is inactive
   * with detail.reason 'no-input', never guessed. */

  var FAILURE_DEFAULTS = Object.freeze({
    /* Engine is failed when commanded above this throttle but
     * delivering less than this fraction of expected thrust. */
    engineCommandedThrottle: 0.1,
    engineThrustFraction: 0.5,
    engineTemperatureLimitK: 3800,     // CALIBRATION chamber/material limit
    busNominalVoltageV: 28,            // CALIBRATION nominal bus
    busLowVoltageFraction: 0.8,
    busHighVoltageFraction: 1.25,
    batteryLowFraction: 0.1,
    thermalLimitK: 420,                // CALIBRATION structure/avionics
    cabinMinPressureKpa: 50,
    maxDynamicPressurePa: 40000,       // CALIBRATION structural q limit
    maxGForce: 8
  });

  function engineList(state) {
    var s = opts(state);
    if (Array.isArray(s.engines)) return s.engines;
    if (s.engine && typeof s.engine === 'object') return [s.engine];
    return [];
  }

  function evaluateFailures(state, options) {
    var s = opts(state);
    var o = Object.assign({}, FAILURE_DEFAULTS, opts(options));
    var failures = [];
    function add(id, label, severity, active, detail) {
      failures.push({
        id: id, label: label, severity: severity,
        active: !!active, detail: detail || null
      });
    }

    /* --- fuel exhaustion: a tank at zero while thrust is commanded,
     * or an explicit empty flag. A spent stage after separation is
     * not a failure, so the powered check matters. --- */
    var propellant = opts(s.propellant);
    var fuel = opts(s.fuel);
    var throttle = num(s.throttle, null);
    var powered = throttle !== null && throttle > 0.01;
    var tanks = [];
    if (Number.isFinite(propellant.stage1Kg)) {
      tanks.push({ name: 'stage1', kg: propellant.stage1Kg });
    }
    if (Number.isFinite(propellant.stage2Kg)) {
      tanks.push({ name: 'stage2', kg: propellant.stage2Kg });
    }
    if (Number.isFinite(fuel.massKg)) tanks.push({ name: 'fuel', kg: fuel.massKg });
    if (Number.isFinite(s.fuelKg)) tanks.push({ name: 'fuel', kg: s.fuelKg });
    var emptyTanks = tanks.filter(function (t) { return t.kg <= 0; });
    var fuelExhausted = (powered && emptyTanks.length > 0) ||
      s.fuelExhausted === true;
    add('fuel-exhaustion', 'Fuel exhaustion', 'critical', fuelExhausted, {
      powered: powered, throttle: throttle,
      emptyTanks: emptyTanks.map(function (t) { return t.name; }),
      reason: tanks.length ? null : 'no-input'
    });

    /* --- engine failure: deterministic state triggers only —
     * commanded-but-not-delivering thrust, chamber pressure collapse,
     * over-temperature, or an explicit fault flag from the sim. --- */
    var engines = engineList(s);
    var failedEngines = [];
    engines.forEach(function (engine, index) {
      var e = opts(engine);
      var id = typeof e.id === 'string' ? e.id : 'engine-' + (index + 1);
      var commanded = num(e.commandedThrottle, num(e.throttle, throttle));
      var expected = num(e.expectedThrustN, null);
      if (expected === null && Number.isFinite(e.ratedThrustN) &&
          commanded !== null) {
        expected = e.ratedThrustN * commanded;
      }
      var thrust = num(e.thrustN, null);
      var reasons = [];
      if (e.failed === true || e.fault === true) reasons.push('fault-flag');
      if (commanded !== null && commanded > o.engineCommandedThrottle &&
          expected !== null && expected > 0 && thrust !== null &&
          thrust < o.engineThrustFraction * expected) {
        reasons.push('thrust-shortfall');
      }
      var chamber = num(e.chamberPressurePa, null);
      var chamberExpected = num(e.expectedChamberPressurePa, null);
      if (commanded !== null && commanded > o.engineCommandedThrottle &&
          chamber !== null && chamberExpected !== null &&
          chamberExpected > 0 &&
          chamber < o.engineThrustFraction * chamberExpected) {
        reasons.push('chamber-pressure-collapse');
      }
      var engineTemp = num(e.temperatureK, null);
      var engineTempLimit = num(e.temperatureLimitK, o.engineTemperatureLimitK);
      if (engineTemp !== null && engineTemp > engineTempLimit) {
        reasons.push('engine-overtemperature');
      }
      if (reasons.length) failedEngines.push({ id: id, reasons: reasons });
    });
    add('engine-failure', 'Engine failure', 'critical',
      failedEngines.length > 0, {
        failedEngines: failedEngines,
        reason: engines.length ? null : 'no-input'
      });

    /* --- electrical bus failure: voltage outside the stated band,
     * a depleted battery with no charging source, or a fault flag. --- */
    var electrical = opts(s.electrical);
    var busVoltage = num(electrical.busVoltageV, num(s.busVoltageV, null));
    var nominal = num(electrical.nominalVoltageV, o.busNominalVoltageV);
    var batteryFraction = num(electrical.batteryFraction, null);
    var busReasons = [];
    if (electrical.busFault === true || s.busFault === true) {
      busReasons.push('fault-flag');
    }
    if (busVoltage !== null && nominal > 0) {
      if (busVoltage < o.busLowVoltageFraction * nominal) {
        busReasons.push('bus-undervoltage');
      }
      if (busVoltage > o.busHighVoltageFraction * nominal) {
        busReasons.push('bus-overvoltage');
      }
    }
    if (batteryFraction !== null &&
        batteryFraction <= o.batteryLowFraction &&
        electrical.charging !== true) {
      busReasons.push('battery-depleted');
    }
    add('electrical-bus-failure', 'Electrical bus failure', 'major',
      busReasons.length > 0, {
        busVoltageV: busVoltage, nominalVoltageV: nominal,
        batteryFraction: batteryFraction, reasons: busReasons,
        reason: (busVoltage === null && batteryFraction === null &&
                 !busReasons.length) ? 'no-input' : null
      });

    /* --- overheating: hottest reported structure/avionics/hull
     * temperature against its limit. --- */
    var thermal = opts(s.thermal);
    var temperatures = [
      ['structure', num(thermal.structureTemperatureK, null)],
      ['hull', num(thermal.hullTemperatureK, null)],
      ['avionics', num(thermal.avionicsTemperatureK, null)],
      ['temperature', num(thermal.temperatureK, num(s.temperatureK, null))]
    ].filter(function (pair) { return pair[1] !== null; });
    var thermalLimit = num(thermal.limitK, o.thermalLimitK);
    var hottest = temperatures.length
      ? temperatures.reduce(function (a, b) { return b[1] > a[1] ? b : a; })
      : null;
    add('overheating', 'Overheating', 'major',
      hottest !== null && hottest[1] > thermalLimit, {
        hottest: hottest ? { sensor: hottest[0], temperatureK: hottest[1] } : null,
        limitK: thermalLimit,
        reason: hottest ? null : 'no-input'
      });

    /* --- cabin depressurisation, structural q, excessive g. --- */
    var cabin = opts(s.cabin);
    var cabinPressure = num(cabin.pressureKpa, num(s.cabinPressureKpa, null));
    add('cabin-depressurisation', 'Cabin depressurisation', 'critical',
      cabinPressure !== null && cabinPressure < o.cabinMinPressureKpa, {
        cabinPressureKpa: cabinPressure,
        minPressureKpa: o.cabinMinPressureKpa,
        reason: cabinPressure === null ? 'no-input' : null
      });

    var q = num(s.dynamicPressure, num(s.q, null));
    add('structural-overload', 'Structural overload (dynamic pressure)',
      'critical', q !== null && q > o.maxDynamicPressurePa, {
        dynamicPressurePa: q, limitPa: o.maxDynamicPressurePa,
        reason: q === null ? 'no-input' : null
      });

    var gForce = num(s.gForce, null);
    add('excessive-g', 'Excessive load factor', 'major',
      gForce !== null && gForce > o.maxGForce, {
        gForce: gForce, limitG: o.maxGForce,
        reason: gForce === null ? 'no-input' : null
      });

    return failures;
  }

  /* Latching monitor: remembers when each failure first activated and
   * whether it is still active, so a transient that cleared is still
   * on the record. */
  function createFailureMonitor(options) {
    var seen = {};
    return {
      update: function (state) {
        var t = stateTime(state);
        var failures = evaluateFailures(state, options);
        var newlyActive = [];
        failures.forEach(function (f) {
          if (f.active && !seen[f.id]) {
            seen[f.id] = { firstSeenAtS: t, activations: 1 };
            newlyActive.push(f.id);
          } else if (f.active && seen[f.id] && !seen[f.id].wasActive) {
            seen[f.id].activations++;
            newlyActive.push(f.id);
          }
          if (seen[f.id]) {
            f.firstSeenAtS = seen[f.id].firstSeenAtS;
            f.activations = seen[f.id].activations;
            seen[f.id].wasActive = f.active;
          } else {
            f.firstSeenAtS = null;
            f.activations = 0;
          }
        });
        return { failures: failures, newlyActive: newlyActive };
      },
      reset: function () { seen = {}; }
    };
  }

  /* ==================================================================
   * Parachutes, splashdown, abort sequence
   * ==================================================================
   * Deployment altitudes/speeds are CALIBRATION model parameters with
   * Dragon-class defaults (drogues in the mid-single-digit km, mains
   * under ~2 km); they are overridable and not claimed as the real
   * vehicle's exact triggers. Conditions are evaluated from state:
   * descending, inside the altitude window, below the speed and
   * dynamic-pressure limits. */

  var PARACHUTE_DEFAULTS = Object.freeze({
    drogueAltitudeM: 5500,
    drogueMaxSpeedMps: 250,
    mainAltitudeM: 1800,
    mainMaxSpeedMps: 90,
    maxDynamicPressurePa: 12000,
    splashdownSafeSpeedMps: 10,
    splashdownHardSpeedMps: 15
  });

  function parachuteConditions(state, options) {
    var s = opts(state);
    var o = Object.assign({}, PARACHUTE_DEFAULTS, opts(options));
    var altitude = num(s.altitude, num(s.altitudeM, null));
    var verticalSpeed = num(s.verticalSpeedMps, num(s.vr, null));
    var speed = num(s.speed, num(s.speedMps,
      verticalSpeed === null ? null : Math.abs(verticalSpeed)));
    var q = num(s.dynamicPressure, num(s.q, null));
    function check(maxAltitudeM, maxSpeedMps, alreadyDeployed) {
      var reasons = [];
      if (alreadyDeployed) reasons.push('already-deployed');
      if (altitude === null) reasons.push('no-altitude');
      else if (altitude > maxAltitudeM) reasons.push('too-high');
      else if (altitude <= 0) reasons.push('on-surface');
      if (verticalSpeed !== null && verticalSpeed >= 0) {
        reasons.push('not-descending');
      }
      if (speed !== null && speed > maxSpeedMps) reasons.push('too-fast');
      if (q !== null && q > o.maxDynamicPressurePa) {
        reasons.push('dynamic-pressure');
      }
      return { ready: reasons.length === 0, reasons: reasons };
    }
    var drogueDeployed = s.drogueDeployed === true ||
      (s.parachutes && s.parachutes.drogue === true);
    var mainDeployed = s.mainDeployed === true ||
      (s.parachutes && s.parachutes.main === true);
    return {
      altitudeM: altitude, verticalSpeedMps: verticalSpeed,
      speedMps: speed, dynamicPressurePa: q,
      drogue: check(o.drogueAltitudeM, o.drogueMaxSpeedMps, drogueDeployed),
      /* Mains normally follow drogues, but the condition check itself
       * does not require the drogue: a drogue failure should not make
       * the mains undeployable in the model. The abort sequence below
       * still orders them. */
      main: check(o.mainAltitudeM, o.mainMaxSpeedMps, mainDeployed)
    };
  }

  function evaluateSplashdown(state, options) {
    var s = opts(state);
    var o = Object.assign({}, PARACHUTE_DEFAULTS, opts(options));
    var vertical = num(s.verticalSpeedMps, num(s.vr, null));
    var horizontal = num(s.horizontalSpeedMps, num(s.vt, null));
    var total = num(s.touchdownSpeedMps, null);
    if (total === null && vertical !== null) {
      total = Math.hypot(vertical, horizontal || 0);
    }
    if (total === null) {
      return { verdict: 'unknown', touchdownSpeedMps: null,
               verticalSpeedMps: vertical, horizontalSpeedMps: horizontal };
    }
    var verdict = total <= o.splashdownSafeSpeedMps ? 'safe'
      : (total <= o.splashdownHardSpeedMps ? 'hard' : 'destructive');
    return {
      verdict: verdict,
      touchdownSpeedMps: total,
      verticalSpeedMps: vertical,
      horizontalSpeedMps: horizontal,
      safeLimitMps: o.splashdownSafeSpeedMps,
      hardLimitMps: o.splashdownHardSpeedMps
    };
  }

  var ABORT_PHASES = Object.freeze([
    'none', 'initiated', 'separation', 'coast', 'drogue',
    'main-parachute', 'splashdown', 'recovery', 'failed'
  ]);

  var ABORT_DEFAULTS = Object.freeze({
    separationDelayS: 1,     // CALIBRATION: initiation -> capsule away
    recoveryDelayS: 60       // CALIBRATION: splashdown -> recovery
  });

  function createAbortState(options) {
    var o = opts(options);
    return {
      kind: 'abort-sequence',
      phase: 'none',
      reason: null,
      initiatedAtS: null,
      phaseElapsedS: 0,
      drogueDeployed: false,
      mainDeployed: false,
      splashdown: null,
      options: Object.assign({}, ABORT_DEFAULTS, PARACHUTE_DEFAULTS,
        opts(o.parachute), opts(o.abort))
    };
  }

  function initiateAbort(state, reason, atS) {
    if (state.phase !== 'none') {
      return { ok: false, phase: state.phase, reason: 'already-initiated' };
    }
    state.phase = 'initiated';
    state.reason = typeof reason === 'string' ? reason : 'manual';
    state.initiatedAtS = Number.isFinite(atS) ? atS : null;
    state.phaseElapsedS = 0;
    return { ok: true, phase: state.phase, reason: null };
  }

  /* Advance the abort sequence. context carries the capsule state:
   * {altitude / altitudeM, verticalSpeedMps / vr, speed, q /
   * dynamicPressure, inWater}. Transitions are condition-driven:
   * timers only for separation and recovery; parachutes deploy when
   * parachuteConditions says ready; splashdown when altitude reaches
   * the surface. A capsule that reaches the surface before mains, or
   * above the destructive speed, ends 'failed' with the splashdown
   * evaluation attached — the consequence is recorded, not hidden. */
  function stepAbort(state, dtSeconds, context) {
    var s = state, c = opts(context);
    var dt = Math.max(0, num(dtSeconds, 0));
    var events = [];
    if (s.phase === 'none' || s.phase === 'recovery' ||
        s.phase === 'failed') {
      return { phase: s.phase, events: events };
    }
    s.phaseElapsedS += dt;
    var altitude = num(c.altitude, num(c.altitudeM, null));
    function transition(phase, eventType) {
      s.phase = phase;
      s.phaseElapsedS = 0;
      events.push({ type: eventType || ('abort-' + phase), phase: phase });
    }
    if (s.phase === 'initiated' &&
        s.phaseElapsedS >= s.options.separationDelayS) {
      transition('separation', 'abort-separation');
    } else if (s.phase === 'separation') {
      transition('coast', 'abort-coast');
    }
    if (s.phase === 'coast' || s.phase === 'drogue') {
      var conditions = parachuteConditions(
        Object.assign({}, c, {
          drogueDeployed: s.drogueDeployed,
          mainDeployed: s.mainDeployed
        }), s.options);
      if (s.phase === 'coast' && conditions.drogue.ready) {
        s.drogueDeployed = true;
        transition('drogue', 'drogue-deployed');
      } else if (conditions.main.ready) {
        /* Mains may deploy straight from coast if the drogue window
         * was skipped (low abort): ordering is preferred, survival
         * is not gated on it. */
        s.mainDeployed = true;
        transition('main-parachute', 'main-parachute-deployed');
      }
    }
    if (altitude !== null && altitude <= 0 &&
        s.phase !== 'splashdown') {
      s.splashdown = evaluateSplashdown(c, s.options);
      if (!s.mainDeployed || s.splashdown.verdict === 'destructive') {
        transition('failed', 'abort-failed');
        events.push({ type: 'splashdown', verdict: s.splashdown.verdict });
      } else {
        transition('splashdown', 'splashdown');
      }
    } else if (s.phase === 'splashdown' &&
               s.phaseElapsedS >= s.options.recoveryDelayS) {
      transition('recovery', 'recovery');
    }
    return { phase: s.phase, events: events };
  }

  /* ==================================================================
   * Satellite deployment
   * ==================================================================
   * Sequence: stowed -> deploying -> deployed (or back to stowed only
   * before release; once released there is no un-deploy). Release is
   * gated on stated conditions: in a stable orbit (periapsis above
   * the floor), fairing/payload-bay clear when the state reports it,
   * and not already deployed. The separation delta-v is applied along
   * a caller-supplied direction (normalised here), deterministically. */

  var DEPLOYMENT_DEFAULTS = Object.freeze({
    minPeriapsisM: 120000,       // CALIBRATION orbit floor for release
    separationDeltaVMps: 1.5,    // CALIBRATION spring separation
    deployDurationS: 5           // CALIBRATION mechanism travel time
  });

  function createDeploymentState(options) {
    var o = opts(options);
    return {
      kind: 'satellite-deployment',
      phase: 'stowed',
      satelliteId: typeof o.satelliteId === 'string' ? o.satelliteId : 'satellite-1',
      satelliteMassKg: Math.max(0, num(o.satelliteMassKg, 0)),
      separationDeltaVMps: Math.max(0,
        num(o.separationDeltaVMps, DEPLOYMENT_DEFAULTS.separationDeltaVMps)),
      deployDurationS: Math.max(0,
        num(o.deployDurationS, DEPLOYMENT_DEFAULTS.deployDurationS)),
      minPeriapsisM: num(o.minPeriapsisM, DEPLOYMENT_DEFAULTS.minPeriapsisM),
      phaseElapsedS: 0,
      releasedAtS: null,
      separationDistanceM: 0,
      relativeVelocityMps: [0, 0, 0],
      satelliteVelocityMps: null,
      lastDenial: null
    };
  }

  function deploymentConditions(state, context) {
    var s = opts(context);
    var orbit = opts(s.orbit);
    var periapsis = num(orbit.periapsisAltitude, null);
    var reasons = [];
    if (state.phase !== 'stowed') reasons.push('not-stowed:' + state.phase);
    if (periapsis !== null && periapsis < state.minPeriapsisM) {
      reasons.push('periapsis-too-low');
    }
    if (s.fairingSeparated === false) reasons.push('fairing-attached');
    if (s.payloadBayOpen === false) reasons.push('payload-bay-closed');
    if (s.aborted === true) reasons.push('vehicle-aborted');
    return { ready: reasons.length === 0, reasons: reasons,
             periapsisAltitudeM: periapsis };
  }

  function requestDeployment(state, context) {
    var check = deploymentConditions(state, context);
    if (!check.ready) {
      state.lastDenial = check.reasons[0];
      return { ok: false, phase: state.phase, reasons: check.reasons };
    }
    state.phase = 'deploying';
    state.phaseElapsedS = 0;
    state.lastDenial = null;
    return { ok: true, phase: state.phase, reasons: [] };
  }

  /* Advance deployment. context may carry direction (separation
   * direction, any frame the caller is consistent about),
   * vehicleVelocityMps, and t. On release the satellite velocity is
   * vehicle velocity + separation delta-v along the direction, and
   * the separation distance then grows at the separation rate. */
  function stepDeployment(state, dtSeconds, context) {
    var s = state, c = opts(context);
    var dt = Math.max(0, num(dtSeconds, 0));
    var events = [];
    if (s.phase === 'deploying') {
      s.phaseElapsedS += dt;
      if (s.phaseElapsedS >= s.deployDurationS) {
        var direction = vUnit(vec(c.direction, [0, 0, 1]));
        if (vNorm(direction) === 0) direction = [0, 0, 1];
        s.relativeVelocityMps = vScale(direction, s.separationDeltaVMps);
        s.satelliteVelocityMps = isVec(c.vehicleVelocityMps)
          ? vAdd(vec(c.vehicleVelocityMps), s.relativeVelocityMps)
          : s.relativeVelocityMps.slice();
        s.releasedAtS = stateTime(c);
        s.phase = 'deployed';
        events.push({
          type: 'satellite-deployed',
          satelliteId: s.satelliteId,
          t: s.releasedAtS,
          separationDeltaVMps: s.separationDeltaVMps,
          relativeVelocityMps: s.relativeVelocityMps.slice(),
          satelliteVelocityMps: s.satelliteVelocityMps.slice()
        });
      }
    } else if (s.phase === 'deployed') {
      s.separationDistanceM += s.separationDeltaVMps * dt;
    }
    return { phase: s.phase, events: events };
  }

  /* One-shot convenience: check conditions and, if ready, release
   * immediately (zero mechanism time). Returns the deployment event
   * or the denial reasons. */
  function deploySatellite(state, context) {
    var request = requestDeployment(state, context);
    if (!request.ok) return { ok: false, reasons: request.reasons, event: null };
    var savedDuration = state.deployDurationS;
    state.deployDurationS = 0;
    var stepped = stepDeployment(state, 0, context);
    state.deployDurationS = savedDuration;
    return { ok: true, reasons: [], event: stepped.events[0] || null };
  }

  /* ==================================================================
   * Recording and replay
   * ==================================================================
   * A recording is {version, snapshots: [{t, state}, ...]} with
   * strictly increasing t. record() deep-clones, so later mutation of
   * the live state cannot rewrite history. Replay interpolates
   * numeric leaves linearly (vectors element-wise), holds
   * non-numeric leaves from the earlier snapshot, and clamps outside
   * the recorded range. Same recording + same t = same state, always. */

  var RECORDING_VERSION = 1;

  function createRecorder(options) {
    var o = opts(options);
    var maxSnapshots = Math.max(1, Math.floor(num(o.maxSnapshots, 100000)));
    var minIntervalS = Math.max(0, num(o.minIntervalS, 0));
    var snapshots = [];
    return {
      record: function (state) {
        var t = stateTime(state);
        if (t === null) return false;
        var last = snapshots[snapshots.length - 1];
        if (last && t <= last.t) return false;
        if (last && t - last.t < minIntervalS) return false;
        snapshots.push({ t: t, state: deepClone(state) });
        while (snapshots.length > maxSnapshots) snapshots.shift();
        return true;
      },
      get length() { return snapshots.length; },
      get durationS() {
        return snapshots.length > 1
          ? snapshots[snapshots.length - 1].t - snapshots[0].t : 0;
      },
      recording: function () {
        return {
          version: RECORDING_VERSION,
          snapshots: deepClone(snapshots)
        };
      },
      clear: function () { snapshots = []; }
    };
  }

  function interpolateValue(a, b, fraction) {
    if (typeof a === 'number' && typeof b === 'number') {
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        return fraction < 1 ? a : b;
      }
      return a + (b - a) * fraction;
    }
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
      return a.map(function (item, i) {
        return interpolateValue(item, b[i], fraction);
      });
    }
    if (a && b && typeof a === 'object' && typeof b === 'object' &&
        !Array.isArray(a) && !Array.isArray(b)) {
      var out = {};
      var keys = {};
      Object.keys(a).forEach(function (k) { keys[k] = true; });
      Object.keys(b).forEach(function (k) { keys[k] = true; });
      Object.keys(keys).forEach(function (k) {
        if (k in a && k in b) out[k] = interpolateValue(a[k], b[k], fraction);
        else if (k in a) out[k] = deepClone(a[k]);
        else if (fraction >= 1) out[k] = deepClone(b[k]);
      });
      return out;
    }
    return fraction < 1 ? deepClone(a) : deepClone(b);
  }

  function validateRecording(recording) {
    if (!recording || typeof recording !== 'object' ||
        !Array.isArray(recording.snapshots)) {
      throw new Error('UniverseMissions: recording needs a snapshots array');
    }
    var snapshots = recording.snapshots;
    for (var i = 0; i < snapshots.length; i++) {
      if (!snapshots[i] || !Number.isFinite(snapshots[i].t) ||
          !snapshots[i].state || typeof snapshots[i].state !== 'object') {
        throw new Error('UniverseMissions: snapshot ' + i + ' is malformed');
      }
      if (i > 0 && snapshots[i].t <= snapshots[i - 1].t) {
        throw new Error('UniverseMissions: snapshot times must increase');
      }
    }
    return snapshots;
  }

  function replayAt(recording, tSeconds) {
    var snapshots = validateRecording(recording);
    if (!snapshots.length) return null;
    var t = num(tSeconds, snapshots[0].t);
    if (t <= snapshots[0].t) return deepClone(snapshots[0].state);
    var last = snapshots[snapshots.length - 1];
    if (t >= last.t) return deepClone(last.state);
    /* Binary search for the bracketing pair. */
    var lo = 0, hi = snapshots.length - 1;
    while (hi - lo > 1) {
      var mid = Math.floor((lo + hi) / 2);
      if (snapshots[mid].t <= t) lo = mid; else hi = mid;
    }
    var a = snapshots[lo], b = snapshots[hi];
    var fraction = (t - a.t) / (b.t - a.t);
    var state = interpolateValue(a.state, b.state, fraction);
    /* The replayed clock is exactly the requested time, not an
     * interpolation artefact. */
    if (Number.isFinite(state.t)) state.t = t;
    return state;
  }

  function createReplay(recording) {
    var snapshots = validateRecording(recording);
    var startS = snapshots.length ? snapshots[0].t : 0;
    var endS = snapshots.length ? snapshots[snapshots.length - 1].t : 0;
    return {
      startS: startS,
      endS: endS,
      durationS: endS - startS,
      snapshotCount: snapshots.length,
      sample: function (tSeconds) { return replayAt(recording, tSeconds); },
      sampleAtFraction: function (fraction) {
        return replayAt(recording,
          startS + clamp01(num(fraction, 0)) * (endS - startS));
      }
    };
  }

  function serializeRecording(recording) {
    validateRecording(recording);
    return JSON.stringify({
      version: RECORDING_VERSION,
      snapshots: recording.snapshots
    });
  }

  function deserializeRecording(json) {
    var parsed = typeof json === 'string' ? JSON.parse(json) : json;
    var snapshots = validateRecording(parsed);
    return { version: RECORDING_VERSION, snapshots: deepClone(snapshots) };
  }

  /* ==================================================================
   * Consequence engine: objectives + failures + abort recommendation
   * in one tick, with newly-changed items surfaced as events.
   * Abort is recommended (never auto-executed here — that decision
   * stays with the crew/coordinator) when a critical failure is
   * active during a powered/ascent phase. */

  function createConsequenceEngine(options) {
    var o = opts(options);
    var tracker = createObjectiveTracker(
      Array.isArray(o.objectives) ? o.objectives : falconCrewObjectives());
    var monitor = createFailureMonitor(o.failureOptions);
    var abort = createAbortState(o);
    return {
      abortState: abort,
      update: function (state, context) {
        var c = opts(context);
        var failureResult = monitor.update(state);
        var objectiveResult = tracker.update(state, Object.assign({}, c, {
          failures: failureResult.failures
        }));
        var activeCritical = failureResult.failures.filter(function (f) {
          return f.active && f.severity === 'critical';
        });
        var phase = typeof opts(state).phase === 'string' ? state.phase : '';
        var ascentLike = /ascent|powered|launch|liftoff|stage/i.test(phase) ||
          num(opts(state).throttle, 0) > 0.01;
        var abortRecommended = activeCritical.length > 0 && ascentLike &&
          abort.phase === 'none';
        var events = [];
        objectiveResult.changed.forEach(function (r) {
          events.push({
            type: r.status === 'complete'
              ? 'objective-complete' : 'objective-failed',
            objectiveId: r.id, t: stateTime(state)
          });
        });
        failureResult.newlyActive.forEach(function (id) {
          events.push({ type: 'failure-active', failureId: id,
                        t: stateTime(state) });
        });
        if (abortRecommended) {
          events.push({
            type: 'abort-recommended',
            failureIds: activeCritical.map(function (f) { return f.id; }),
            t: stateTime(state)
          });
        }
        return {
          objectives: objectiveResult.objectives,
          summary: objectiveResult.summary,
          failures: failureResult.failures,
          abortRecommended: abortRecommended,
          abortPhase: abort.phase,
          events: events
        };
      },
      initiateAbort: function (reason, atS) {
        return initiateAbort(abort, reason, atS);
      },
      stepAbort: function (dtSeconds, context) {
        return stepAbort(abort, dtSeconds, context);
      },
      reset: function () {
        tracker.reset();
        monitor.reset();
        abort = createAbortState(o);
        this.abortState = abort;
      }
    };
  }

  return {
    OBJECTIVE_KINDS: OBJECTIVE_KINDS,
    FAILURE_DEFAULTS: FAILURE_DEFAULTS,
    PARACHUTE_DEFAULTS: PARACHUTE_DEFAULTS,
    ABORT_PHASES: ABORT_PHASES,
    ABORT_DEFAULTS: ABORT_DEFAULTS,
    DEPLOYMENT_DEFAULTS: DEPLOYMENT_DEFAULTS,
    RECORDING_VERSION: RECORDING_VERSION,
    defineObjective: defineObjective,
    defineObjectives: defineObjectives,
    falconCrewObjectives: falconCrewObjectives,
    evaluateObjective: evaluateObjective,
    evaluateObjectives: evaluateObjectives,
    createObjectiveTracker: createObjectiveTracker,
    evaluateFailures: evaluateFailures,
    createFailureMonitor: createFailureMonitor,
    parachuteConditions: parachuteConditions,
    evaluateSplashdown: evaluateSplashdown,
    createAbortState: createAbortState,
    initiateAbort: initiateAbort,
    stepAbort: stepAbort,
    createDeploymentState: createDeploymentState,
    deploymentConditions: deploymentConditions,
    requestDeployment: requestDeployment,
    stepDeployment: stepDeployment,
    deploySatellite: deploySatellite,
    createRecorder: createRecorder,
    replayAt: replayAt,
    createReplay: createReplay,
    serializeRecording: serializeRecording,
    deserializeRecording: deserializeRecording,
    createConsequenceEngine: createConsequenceEngine
  };
});
