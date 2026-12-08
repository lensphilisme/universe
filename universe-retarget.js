/*
 * universe-retarget.js — maneuver planner for the Newtonian ship
 * (Fly a spacecraft mode).
 *
 * Classic script, no dependencies beyond universe-sim.js. In the browser
 * it attaches window.UniverseRetarget and reads window.UniverseSim; in
 * Node it require()s ./universe-sim.js and sets module.exports.
 *
 * The ship's existing autopilot (universe-physics.js step) stays the
 * default: it chases the target with a thrust limit and a cruise speed,
 * and it never tells the user what the trip costs. This planner adds
 * the burn computation and the budget honesty it lacks. It does NOT
 * replace the autopilot: it computes the impulsive Hohmann + plane
 * change for a new destination, shows the cost against the ship's
 * delta-v budget, and — if the user proceeds — applies the departure
 * burn to the ship's velocity. The autopilot then flies the transfer
 * and handles the arrival.
 *
 * Budget boundary (read this before wiring it into the HUD): the
 * budget covers the MANEUVER-PLANNER burns only (the departure burn
 * and the arrival burn of the Hohmann transfer, plus the plane
 * change). It does NOT cover the autopilot's cruise thrust — the
 * autopilot burns continuously at its thrust limit / cruise speed
 * and its propellant is not modelled here. The HUD therefore shows
 * the planner budget as "maneuver delta-v", not as a total
 * propellant gauge.
 *
 * Rules (user, non-negotiable): no refusal. An unaffordable retarget
 * warns and still executes the burn if the user proceeds; the budget
 * goes into overdraft and the shortfall is recorded, never hidden.
 * The plane change is charged at departure as a conservative upper
 * bound (a real plane change is cheapest at the node; charging it at
 * departure overestimates the cost, which is the honest direction).
 *
 * Units are SI throughout (m, s, kg, m/s). States are inertial,
 * centred on the attracting body (the Sun for interplanetary legs):
 * {position: [x,y,z], velocity: [x,y,z]}. The physics state
 * {p, v} is accepted too and converted.
 */
(function (root, factory) {
  'use strict';
  var Sim = null;
  if (typeof module !== 'undefined' && module.exports &&
      typeof require === 'function') {
    Sim = require('./universe-sim.js');
  } else if (root) {
    Sim = root.UniverseSim;
  }
  if (!Sim) throw new Error('UniverseRetarget: universe-sim.js must load first');
  var api = factory(Sim);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseRetarget = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (Sim) {
  'use strict';

  var G0 = 9.80665; // standard gravity, m/s^2

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  // Accept a Sim state {position, velocity} or a physics state {p, v}.
  function asSimState(s) {
    if (!s) throw new Error('UniverseRetarget: a state is required');
    var pos = s.position || s.p;
    var vel = s.velocity || s.v;
    if (!pos || !vel) throw new Error('UniverseRetarget: state needs position/p and velocity/v');
    return { position: pos.slice(), velocity: vel.slice() };
  }

  /* Ship delta-v budget from the rocket equation:
   *   budget = Isp * g0 * ln(wet / dry).
   * Defaults: wet 60000 kg, dry 20000 kg, Isp 4500 s (a high-efficiency
   * electric / fusion-class drive, as the ship already cruises at
   * km/s with a thrust limit) -> ~48.5 km/s. The budget is a single
   * number the HUD can show; spending never throws and never refuses,
   * it just goes into overdraft and records the shortfall. */
  function createShipBudget(options) {
    var o = options || {};
    var wet = o.wetMassKg != null ? o.wetMassKg : 60000;
    var dry = o.dryMassKg != null ? o.dryMassKg : 20000;
    var isp = o.ispS != null ? o.ispS : 4500;
    if (!(wet > 0) || !(dry > 0) || dry > wet || !(isp > 0)) {
      throw new Error('UniverseRetarget: budget needs 0 < dry <= wet and Isp > 0');
    }
    var total = Sim.rocketDeltaV(isp, wet, dry);
    return {
      wetMassKg: wet, dryMassKg: dry, ispS: isp,
      totalDeltaVMps: total, remainingMps: total,
      spentMps: 0, overdrawnMps: 0,
      // Spend dv (m/s). Never refuses: the remaining balance goes
      // negative and the overdraft is recorded.
      spend: function (dv) {
        dv = Math.abs(dv) || 0;
        this.spentMps += dv;
        this.remainingMps -= dv;
        if (this.remainingMps < 0) this.overdrawnMps = -this.remainingMps;
        return this.remainingMps;
      },
      reset: function () {
        this.remainingMps = this.totalDeltaVMps;
        this.spentMps = 0;
        this.overdrawnMps = 0;
        return this.remainingMps;
      }
    };
  }

  /* Plan a retarget from one heliocentric state to another.
   *   mu: the central body's GM (m^3/s^2) — the Sun for interplanetary legs.
   *   fromState / toState: {position, velocity} (or {p, v}).
   *   budget: a createShipBudget result, or null (the plan still
   *     computes; affordable is then null).
   * Returns a plan:
   *   { dv1Mps, dv2Mps, planeChangeMps, totalDeltaVMps, transferTimeS,
   *     planeChangeDeg, affordable, shortfallMps, warning,
   *     node1: {prograde, normal, radial, deltaVMagnitude},
   *     arrivalRadiusM, targetRadiusM, arrivalRadiusError,
   *     verified } — verified is true when propagating the post-burn
   *     state for the transfer time lands within 1% of the target
   *     radius. The plane change is charged at departure as a
   *     conservative upper bound (see the header). */
  function planRetarget(mu, fromState, toState, budget) {
    var from = asSimState(fromState);
    var to = asSimState(toState);
    var r1 = Sim.vNorm(from.position);
    var r2 = Sim.vNorm(to.position);
    var speed1 = Sim.vNorm(from.velocity);
    var hoh = Sim.hohmannTransfer(mu, r1, r2);
    // Inclination between the two orbital planes, from the angular
    // momentum vectors. Zero for coplanar transfers.
    var h1 = Sim.vCross(from.position, from.velocity);
    var h2 = Sim.vCross(to.position, to.velocity);
    var h1n = Sim.vNorm(h1), h2n = Sim.vNorm(h2);
    var planeDeg = 0, planeDv = 0;
    if (h1n > 0 && h2n > 0) {
      var cosI = clamp(Sim.vDot(Sim.vScale(h1, 1 / h1n),
        Sim.vScale(h2, 1 / h2n)), -1, 1);
      planeDeg = Math.acos(cosI) * 180 / Math.PI;
      planeDv = Sim.planeChangeDeltaV(speed1, Math.acos(cosI));
    }
    var total = Math.abs(hoh.dv1) + Math.abs(hoh.dv2) + planeDv;
    // Departure node: prograde Hohmann burn plus the plane change as
    // a normal component. The sign rotates the orbit plane toward the
    // target's plane (the sign of the node-crossing term).
    var normalSign = 1;
    if (h1n > 0 && h2n > 0) {
      var nodeDir = Sim.vCross(Sim.vScale(h1, 1 / h1n), Sim.vScale(h2, 1 / h2n));
      normalSign = Sim.vDot(nodeDir, from.position) >= 0 ? 1 : -1;
    }
    var node1 = { prograde: hoh.dv1, normal: normalSign * planeDv, radial: 0 };
    var after = Sim.applyManeuverNode(from, node1);
    // Verify by propagation: after the transfer time the radius should
    // be the target's radius (the Hohmann geometry, not a promise the
    // autopilot will arrive — it still has to chase a moving target).
    var arrival = Sim.propagate(
      { position: after.position, velocity: after.velocity },
      mu, hoh.transferTime, Math.max(60, hoh.transferTime / 2000));
    var arrivalRadius = Sim.vNorm(arrival.position);
    var arrivalErr = r2 > 0 ? Math.abs(arrivalRadius - r2) / r2 : 0;
    var affordable = budget ? total <= budget.remainingMps : null;
    var shortfall = budget ? Math.max(0, total - budget.remainingMps) : 0;
    var warning = null;
    if (affordable === false) {
      warning = 'Retarget needs ' + (total / 1000).toFixed(2) +
        ' km/s of maneuver delta-v but only ' +
        (budget.remainingMps / 1000).toFixed(2) +
        ' km/s remains — proceeding overdraws the budget by ' +
        (shortfall / 1000).toFixed(2) + ' km/s.';
    }
    return {
      dv1Mps: hoh.dv1, dv2Mps: hoh.dv2,
      planeChangeMps: planeDv, planeChangeDeg: planeDeg,
      totalDeltaVMps: total, transferTimeS: hoh.transferTime,
      affordable: affordable, shortfallMps: shortfall, warning: warning,
      node1: node1, node1DeltaVMps: after.deltaVMagnitude,
      arrivalRadiusM: arrivalRadius, targetRadiusM: r2,
      arrivalRadiusError: arrivalErr, verified: arrivalErr <= 0.01
    };
  }

  /* Execute a plan: apply the departure burn to the ship's velocity
   * and spend the full maneuver cost from the budget. Never refuses:
   * an unaffordable plan still burns and the budget overdraws.
   *   shipState: the live physics state {p, v} (mutated in place) or
   *     a Sim state {position, velocity} (mutated in place).
   *   plan: a planRetarget result. budget: a createShipBudget result
   *     (optional; without one the burn still applies and nothing is
   *     spent).
   * Returns {appliedDeltaVMps, remainingMps, overdrawnMps, warning,
   * plan}. The arrival burn (dv2) is charged now as part of the
   * total — the budget is committed to the whole maneuver at
   * departure, and the autopilot handles the arrival. */
  function executeRetarget(shipState, plan, budget) {
    if (!shipState) throw new Error('UniverseRetarget: a ship state is required');
    if (!plan) throw new Error('UniverseRetarget: a plan is required');
    var pos = shipState.position || shipState.p;
    var vel = shipState.velocity || shipState.v;
    if (!pos || !vel) throw new Error('UniverseRetarget: ship state needs position/p and velocity/v');
    var simState = { position: pos.slice(), velocity: vel.slice() };
    var after = Sim.applyManeuverNode(simState, plan.node1);
    // Write the post-burn velocity back into the caller's state.
    for (var i = 0; i < 3; i++) vel[i] = after.velocity[i];
    var remaining = budget ? budget.remainingMps : null;
    var overdrawn = budget ? budget.overdrawnMps : 0;
    if (budget) {
      budget.spend(plan.totalDeltaVMps);
      remaining = budget.remainingMps;
      overdrawn = budget.overdrawnMps;
    }
    return {
      appliedDeltaVMps: after.deltaVMagnitude,
      totalDeltaVMps: plan.totalDeltaVMps,
      remainingMps: remaining, overdrawnMps: overdrawn,
      warning: plan.warning, plan: plan
    };
  }

  return {
    createShipBudget: createShipBudget,
    planRetarget: planRetarget,
    executeRetarget: executeRetarget
  };
});
