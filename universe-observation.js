/* Continuous Observation travel math (pure, kilometres / milliseconds).
 *
 * No rendering, no catalogue, no clock of its own: the caller supplies the
 * target's position as a function of epoch, so a Moon -> Earth style hop can
 * aim at where the target WILL be on arrival, fly a curved rise-and-approach
 * path instead of a straight chord, and descend with a gravity-pull profile
 * that still touches down smoothly. One continuous view, no teleporting:
 * these helpers only produce points along the way.
 *
 * Coordinate convention matches UniverseObserver.bodyFixedDirection:
 *   dir(lat, lon) = [cosLat*cosLon, sinLat, -cosLat*sinLon]   (degrees)
 * so lat = asin(y), lon = atan2(-z, x).
 */
(function (root) {
  'use strict';

  /* ---------- small vector helpers (plain [x, y, z] arrays, km) ---------- */

  function isVec(v) {
    return Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  }
  function vec(v, name) {
    if (!isVec(v)) throw new TypeError(name + ' must be a finite [x, y, z] array');
    return [v[0], v[1], v[2]];
  }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { return Math.hypot(a[0], a[1], a[2]); }
  function dist(a, b) { return norm(sub(a, b)); }
  function unit(a, fallback) {
    const n = norm(a);
    if (n > 0 && Number.isFinite(n)) return scale(a, 1 / n);
    return fallback ? fallback.slice() : null;
  }
  function clamp01(k) {
    if (!Number.isFinite(k)) throw new TypeError('k must be a finite number');
    return Math.min(1, Math.max(0, k));
  }

  /* ---------- predictive intercept of a moving target ---------- */

  /* Resolve the arrival offset (relative to the target centre at arrival).
   * Accepted forms for arrivalOffsetKm:
   *   [x, y, z]                      fixed inertial offset from target centre
   *   number                         distance from target centre, on the side
   *                                  facing the start point (approach side);
   *                                  direction is recomputed against the
   *                                  target's arrival position each iteration
   *   {distanceKm, directionKm}      explicit direction, scaled to distanceKm
   *                                  (distanceKm omitted: directionKm is used
   *                                  as the offset vector itself)
   *   {distanceKm, towardStart:true} same as the plain-number form
   *   function(ctx) -> [x, y, z]     full control; ctx carries startKm,
   *                                  targetKm, targetAtStartKm, arrivalEpochMs,
   *                                  iteration
   *   null / undefined               arrive at the target centre
   */
  function resolveOffset(offset, ctx) {
    if (offset == null) return [0, 0, 0];
    if (typeof offset === 'function') return vec(offset(ctx), 'arrivalOffsetKm() result');
    if (Array.isArray(offset)) return vec(offset, 'arrivalOffsetKm');
    if (typeof offset === 'number' || (typeof offset === 'object' && offset.towardStart)) {
      const distanceKm = typeof offset === 'number' ? offset : offset.distanceKm;
      if (!Number.isFinite(distanceKm)) {
        throw new TypeError('arrivalOffsetKm distance must be a finite number');
      }
      if (distanceKm === 0) return [0, 0, 0];
      if (!ctx.startKm) {
        throw new TypeError('startKm is required when arrivalOffsetKm is a distance toward the start');
      }
      const towardStart = unit(sub(ctx.startKm, ctx.targetKm));
      if (!towardStart) {
        throw new RangeError('startKm coincides with the target; offset direction is undefined');
      }
      return scale(towardStart, distanceKm);
    }
    if (typeof offset === 'object') {
      const direction = offset.directionKm || offset.direction;
      if (direction != null) {
        const d = vec(direction, 'arrivalOffsetKm.directionKm');
        if (offset.distanceKm == null) return d;
        if (!Number.isFinite(offset.distanceKm)) {
          throw new TypeError('arrivalOffsetKm.distanceKm must be a finite number');
        }
        const u = unit(d);
        if (!u) throw new RangeError('arrivalOffsetKm.directionKm must be non-zero');
        return scale(u, offset.distanceKm);
      }
    }
    throw new TypeError('unsupported arrivalOffsetKm form');
  }

  /* Aim at where the target will be, not where it is.
   *
   *   predictiveIntercept({
   *     startKm,          // [x,y,z] km, departure point (inertial)
   *     epochMs,          // departure epoch, ms (any consistent clock)
   *     durationMs,       // transit duration: a number, or a function
   *                       //   ({startKm, arrivalKm, targetKm, distanceKm,
   *                       //     iteration}) -> ms, e.g. distance / speed.
   *                       //   A function makes the fixed-point iteration
   *                       //   real: a longer hop gives the target more
   *                       //   time to move, which changes the hop length.
   *     targetAt,         // (epochMs) -> [x,y,z] km, target centre
   *     arrivalOffsetKm,  // see resolveOffset forms above
   *     toleranceKm,      // convergence residual, default 1e-6 km
   *     maxIterations,    // default 64
   *   })
   *
   * Iterates arrivalKm = targetAt(epochMs + durationMs) + offset until the
   * arrival point stops moving (residualKm <= toleranceKm). The returned
   * arrivalKm always satisfies that equation exactly for the returned
   * durationMs, converged or not; check `converged` / `residualKm`.
   */
  function predictiveIntercept(options) {
    if (!options || typeof options !== 'object') {
      throw new TypeError('predictiveIntercept requires an options object');
    }
    const {
      startKm: startInput,
      epochMs = 0,
      durationMs: durationInput,
      targetAt,
      arrivalOffsetKm = null,
      toleranceKm = 1e-6,
      maxIterations = 64,
    } = options;
    if (typeof targetAt !== 'function') throw new TypeError('targetAt must be a function (epochMs) -> [x, y, z] km');
    if (!Number.isFinite(epochMs)) throw new TypeError('epochMs must be a finite number');
    if (!(toleranceKm >= 0) || !Number.isFinite(toleranceKm)) throw new TypeError('toleranceKm must be a finite number >= 0');
    if (!Number.isInteger(maxIterations) || maxIterations < 1 || maxIterations > 10000) throw new TypeError('maxIterations must be a positive integer <= 10000'); /* deep-local-98 unbounded iteration */
    const startKm = startInput == null ? null : vec(startInput, 'startKm');
    const targetAtStartKm = vec(targetAt(epochMs), 'targetAt(epochMs) result');

    function durationFor(arrivalKm, targetKm, iteration) {
      const value = typeof durationInput === 'function'
        ? durationInput({
            startKm: startKm ? startKm.slice() : null,
            arrivalKm: arrivalKm.slice(),
            targetKm: targetKm.slice(),
            distanceKm: startKm ? dist(startKm, arrivalKm) : null,
            iteration,
          })
        : durationInput;
      /* Polish38: negative duration is valid — reverse timelapse means
         the arrival epoch is EARLIER than departure, and the intercept
         equation arrival = targetAt(epoch + duration) + offset holds
         unchanged. NaN/Infinity still throw. */
      if (!Number.isFinite(value)) {
        throw new RangeError('durationMs must resolve to a finite number');
      }
      return value;
    }

    /* First guess: aim at the target where it is now. */
    let guessTargetKm = targetAtStartKm;
    let guessOffsetKm = resolveOffset(arrivalOffsetKm, {
      startKm, targetKm: guessTargetKm, targetAtStartKm, arrivalEpochMs: epochMs, iteration: 0,
    });
    let previousArrivalKm = add(guessTargetKm, guessOffsetKm);
    let durationMs = durationFor(previousArrivalKm, guessTargetKm, 0);

    let arrivalKm = previousArrivalKm;
    let targetAtArrivalKm = targetAtStartKm;
    let offsetKm = guessOffsetKm;
    let residualKm = Infinity;
    let iterations = 0;
    let converged = false;

    for (let iteration = 1; iteration <= maxIterations; iteration++) {
      iterations = iteration;
      const arrivalEpochMs = epochMs + durationMs;
      targetAtArrivalKm = vec(targetAt(arrivalEpochMs), 'targetAt(arrivalEpochMs) result');
      offsetKm = resolveOffset(arrivalOffsetKm, {
        startKm, targetKm: targetAtArrivalKm, targetAtStartKm, arrivalEpochMs, iteration,
      });
      arrivalKm = add(targetAtArrivalKm, offsetKm);
      residualKm = dist(arrivalKm, previousArrivalKm);
      const nextDurationMs = durationFor(arrivalKm, targetAtArrivalKm, iteration);
      /* Converged when the arrival point has stopped moving and the
       * duration that produced it is the duration it implies. arrivalKm
       * already matches targetAt(epochMs + durationMs) + offset exactly. */
      if (residualKm <= toleranceKm && Math.abs(nextDurationMs - durationMs) <= 1e-3) {
        converged = true;
        break;
      }
      previousArrivalKm = arrivalKm;
      durationMs = nextDurationMs;
    }

    return {
      arrivalKm,
      targetAtArrivalKm,
      targetAtStartKm,
      targetMovedKm: dist(targetAtArrivalKm, targetAtStartKm),
      offsetKm,
      startKm: startKm ? startKm.slice() : null,
      distanceKm: startKm ? dist(startKm, arrivalKm) : null,
      epochMs,
      durationMs,
      arrivalEpochMs: epochMs + durationMs,
      iterations,
      residualKm,
      converged,
    };
  }

  /* ---------- curved transit path: rise away, then approach ---------- */

  function bezierPoint(plan, k) {
    const t = clamp01(k);
    if (t === 0) return plan.startKm.slice();
    if (t === 1) return plan.arrivalKm.slice();
    const u = 1 - t;
    const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
    return [0, 1, 2].map((i) =>
      w0 * plan.startKm[i] + w1 * plan.control1Km[i] +
      w2 * plan.control2Km[i] + w3 * plan.arrivalKm[i]);
  }

  function pointToSegmentKm(p, a, b) {
    const ab = sub(b, a);
    const lengthSq = dot(ab, ab);
    const t = lengthSq > 0 ? Math.min(1, Math.max(0, dot(sub(p, a), ab) / lengthSq)) : 0;
    return dist(p, add(a, scale(ab, t)));
  }

  /* Build a transit plan. Input:
   *   {startKm, arrivalKm, sourceCenterKm, targetCenterArrivalKm, liftKm}
   * sourceCenterKm / targetCenterArrivalKm are the body centres at departure
   * and at arrival (the target centre from predictiveIntercept); they define
   * "away from the source" and "out from the target" for the rise/approach.
   * liftKm defaults to 8% of the hop distance and is capped at 40% of it so
   * progress along the chord stays monotonic (plan.liftKm is the effective
   * lift, plan.requestedLiftKm what was asked for).
   *
   * Cubic Bezier: control points sit 22% along the chord from each end,
   * lifted radially away from their body and bowed sideways by the lift, so
   * the path rises off the source, arcs, and comes down onto the arrival
   * point instead of cutting the straight chord through both bodies' space.
   * The sideways bow guarantees a measurable deviation even when departure
   * and arrival are collinear with both centres (the Moon -> Earth case,
   * where pure radial lift would lie along the chord).
   */
  function createTransitPlan(input) {
    if (!input || typeof input !== 'object') throw new TypeError('createTransitPlan requires a plan object');
    const startKm = vec(input.startKm, 'plan.startKm');
    const arrivalKm = vec(input.arrivalKm, 'plan.arrivalKm');
    const sourceCenterKm = input.sourceCenterKm == null ? null : vec(input.sourceCenterKm, 'plan.sourceCenterKm');
    const targetCenterInput = input.targetCenterArrivalKm != null ? input.targetCenterArrivalKm : input.targetCenterKm;
    const targetCenterArrivalKm = targetCenterInput == null ? null : vec(targetCenterInput, 'plan.targetCenterArrivalKm');

    const chordKm = sub(arrivalKm, startKm);
    const distanceKm = norm(chordKm);
    if (!(distanceKm > 0)) throw new RangeError('transit start and arrival must differ');
    const chordDir = scale(chordKm, 1 / distanceKm);

    const requestedLiftKm = input.liftKm == null ? 0.08 * distanceKm : input.liftKm;
    if (!Number.isFinite(requestedLiftKm) || requestedLiftKm < 0) {
      throw new TypeError('plan.liftKm must be a finite number >= 0');
    }
    const liftKm = Math.min(requestedLiftKm, 0.4 * distanceKm);

    const upSource = sourceCenterKm ? unit(sub(startKm, sourceCenterKm)) : null;
    const upTarget = targetCenterArrivalKm ? unit(sub(arrivalKm, targetCenterArrivalKm)) : null;

    /* Sideways bow direction: the part of the two "up" directions that is
     * perpendicular to the chord; if both ups lie along the chord (or are
     * absent), pick a deterministic perpendicular instead. */
    let side = null;
    const upSum = add(upSource || [0, 0, 0], upTarget || [0, 0, 0]);
    const upPerp = sub(upSum, scale(chordDir, dot(upSum, chordDir)));
    if (norm(upPerp) > 1e-9) side = unit(upPerp);
    if (!side) {
      const axis = Math.abs(chordDir[0]) <= Math.abs(chordDir[1]) && Math.abs(chordDir[0]) <= Math.abs(chordDir[2])
        ? [1, 0, 0]
        : Math.abs(chordDir[1]) <= Math.abs(chordDir[2]) ? [0, 1, 0] : [0, 0, 1];
      side = unit(sub(axis, scale(chordDir, dot(axis, chordDir))));
    }

    const alongKm = 0.22 * distanceKm;
    const radialKm = 0.55 * liftKm;
    const bowKm = 0.85 * liftKm;
    const control1Km = add(add(add(startKm, scale(chordDir, alongKm)),
      scale(upSource || [0, 0, 0], radialKm)), scale(side, bowKm));
    const control2Km = add(add(sub(arrivalKm, scale(chordDir, alongKm)),
      scale(upTarget || [0, 0, 0], radialKm)), scale(side, bowKm));

    const plan = {
      startKm,
      arrivalKm,
      sourceCenterKm,
      targetCenterArrivalKm,
      liftKm,
      requestedLiftKm,
      distanceKm,
      chordDirKm: chordDir,
      sideKm: side,
      control1Km,
      control2Km,
      maxDeviationKm: 0,
    };

    /* Measured, not estimated: farthest sampled point from the chord. */
    const samples = 256;
    let maxDeviationKm = 0;
    for (let i = 0; i <= samples; i++) {
      const deviation = pointToSegmentKm(bezierPoint(plan, i / samples), startKm, arrivalKm);
      if (deviation > maxDeviationKm) maxDeviationKm = deviation;
    }
    plan.maxDeviationKm = maxDeviationKm;
    return plan;
  }

  function ensurePlan(plan) {
    if (!plan || typeof plan !== 'object') throw new TypeError('transit plan must be an object');
    /* deep-local-98: a plan with control points but a NaN/missing
       start or arrival slipped past and produced NaN points. */
    return isVec(plan.control1Km) && isVec(plan.control2Km) &&
      isVec(plan.startKm) && isVec(plan.arrivalKm) ? plan : createTransitPlan(plan);
  }

  /* Point at fraction k (0..1, clamped) along the curved path.
   * k = 0 returns startKm exactly, k = 1 returns arrivalKm exactly.
   * Accepts either a plan from createTransitPlan or the raw input object. */
  function transitPoint(plan, k) {
    return bezierPoint(ensurePlan(plan), k);
  }

  /* Unit direction of travel at fraction k (for camera heading). */
  function transitTangent(planInput, k) {
    const plan = ensurePlan(planInput);
    const t = clamp01(k);
    const u = 1 - t;
    const derivative = [0, 1, 2].map((i) =>
      3 * u * u * (plan.control1Km[i] - plan.startKm[i]) +
      6 * u * t * (plan.control2Km[i] - plan.control1Km[i]) +
      3 * t * t * (plan.arrivalKm[i] - plan.control2Km[i]));
    return unit(derivative, plan.chordDirKm || unit(sub(plan.arrivalKm, plan.startKm)));
  }

  function sampleTransit(planInput, segments) {
    const plan = ensurePlan(planInput);
    const n = segments == null ? 32 : segments;
    if (!Number.isInteger(n) || n < 1 || n > 100000) throw new TypeError('segments must be a positive integer <= 100000'); /* deep-local-98 unbounded points array */
    const points = [];
    for (let i = 0; i <= n; i++) points.push(bezierPoint(plan, i / n));
    return points;
  }

  /* ---------- gravity-pull descent profile ---------- */

  /* Fraction of the starting altitude still remaining at fraction k of the
   * descent: 0.5 * (1 + cos(pi * k)). Derivative is 0 at both ends (gentle
   * departure from orbit altitude, smooth touchdown) and steepest halfway,
   * so the fall gathers speed under gravity mid-descent and eases onto the
   * ground instead of arriving at full rate. */
  function gravityDescentEase(k) {
    return 0.5 * (1 + Math.cos(Math.PI * clamp01(k)));
  }

  /* Descent state at fraction k from fromAltKm above the surface.
   * rateFactor is |d(altitude)/dk| / fromAltKm: 0 at both ends, peaking at
   * pi/2 (~1.571) at k = 0.5. Multiply by fromAltKm / duration to get the
   * instantaneous descent rate in km per unit time. */
  function descentState(k, fromAltKm) {
    const t = clamp01(k);
    const altitude0 = fromAltKm == null ? 1 : fromAltKm;
    if (!Number.isFinite(altitude0) || altitude0 < 0) {
      throw new TypeError('fromAltKm must be a finite number >= 0');
    }
    const fractionRemaining = gravityDescentEase(t);
    return {
      k: t,
      fractionRemaining,
      progress: 1 - fractionRemaining,
      altKm: altitude0 * fractionRemaining,
      rateFactor: (Math.PI / 2) * Math.sin(Math.PI * t),
    };
  }

  /* ---------- body-fixed latitude / longitude ---------- */

  /* Inverse of UniverseObserver.bodyFixedDirection:
   *   dir = [cosLat*cosLon, sinLat, -cosLat*sinLon]
   * Longitude is normalised to [-180, 180), matching UniverseObserver.
   * geographic. Direction need not be unit length. */
  function latLonFromBodyFixed(dir) {
    const d = vec(dir, 'dir');
    const n = norm(d);
    if (!(n > 0)) throw new RangeError('dir must be non-zero');
    const x = d[0] / n, y = d[1] / n, z = d[2] / n;
    const lat = Math.asin(Math.max(-1, Math.min(1, y))) * 180 / Math.PI;
    const lon = ((Math.atan2(-z, x) * 180 / Math.PI + 540) % 360) - 180;
    return { lat, lon, latDeg: lat, lonDeg: lon };
  }

  /* Same convention as UniverseObserver.bodyFixedDirection, re-exported so
   * callers can round-trip without loading the observer module. */
  function bodyFixedDirection(lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new TypeError('lat and lon must be finite numbers (degrees)');
    }
    const a = lat * Math.PI / 180, b = lon * Math.PI / 180, c = Math.cos(a);
    return [Math.cos(b) * c, Math.sin(a), -Math.sin(b) * c];
  }

  /* The surface site directly under an observer whose offset from the body
   * centre (in the body-fixed frame) is offsetDir. Orientation-quaternion
   * handling is deliberately left to the caller: rotate the inertial offset
   * into the body-fixed frame first, then ask for the site. */
  function subObserverSite(offsetDir) {
    return latLonFromBodyFixed(offsetDir);
  }

  /* ---------- body rotation over simulated time ---------- */

  /* Degrees of rotation in elapsedSimS simulated seconds for a body whose
   * sidereal rotation period is rotH hours. Sign follows rotH (a negative
   * period is a retrograde rotator). Not normalised: a full period returns
   * exactly 360, longer spans return more, so callers can accumulate.
   *
   * Note the sidereal/solar distinction: Earth rotH = 23.934 h, so one
   * simulated solar day (86,400 s, e.g. 86.4 s real at 1000x) rotates the
   * body 360 * 24 / 23.934 = 360.99 degrees, not 360. Exactly 360 takes
   * 23.934 simulated hours. */
  function rotationDelta(rotH, elapsedSimS) {
    if (!Number.isFinite(rotH) || rotH === 0) {
      throw new TypeError('rotH must be a finite, non-zero number of hours');
    }
    if (!Number.isFinite(elapsedSimS)) throw new TypeError('elapsedSimS must be a finite number');
    return 360 * elapsedSimS / (rotH * 3600);
  }

  const api = {
    predictiveIntercept,
    createTransitPlan,
    transitPlan: createTransitPlan,
    transitPoint,
    transitTangent,
    sampleTransit,
    gravityDescentEase,
    descentState,
    latLonFromBodyFixed,
    bodyFixedDirection,
    subObserverSite,
    rotationDelta,
  };
  root.UniverseObservation = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
