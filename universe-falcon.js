/*
 * universe-falcon.js — physics-driven Falcon 9 Block 5 / Crew Dragon mission.
 *
 * Classic script, no dependencies beyond universe-sim.js. In the browser it
 * attaches window.UniverseFalcon and reads window.UniverseSim; in Node it
 * require()s ./universe-sim.js and sets module.exports.
 *
 * This replaces scripted launch profiles: every event (liftoff, Max-Q,
 * MECO, separation, boostback, entry burn, SECO, Dragon separation,
 * landing burn, touchdown) is emitted when the integrated physical state
 * crosses its criterion, never from a timeline.
 *
 * Frame / units: Earth-centred inertial (ECI), SI throughout (m, s, kg, N,
 * rad unless a name says Deg). Axes: +Z is the north polar axis, +X the
 * equator point on the LC-39A meridian at t = 0, +Y east of it. The pad
 * sits at LC-39A latitude 28.6084 deg (longitude -80.6043 deg in the
 * geographic frame) and rotates with the Earth (omega about +Z), so the
 * vehicle starts with the site's inertial velocity (omega R cos(lat)
 * ~ 408 m/s east) and the atmosphere co-rotates for drag / dynamic
 * pressure. The ascent flies the inertial plane fixed by the launch
 * azimuth for the commanded inclination (cos i = cos(lat) sin(azimuth));
 * booster return guidance is local east/north/up about the rotating
 * sites. Position/velocity are full 3-vectors throughout.
 *
 * Vehicle data (published figures; stage dry/propellant masses are the
 * commonly published estimates, not SpaceX-confirmed):
 *   - SpaceX Falcon 9 page: gross liftoff mass 549,054 kg, height 70 m,
 *     diameter 3.7 m, Merlin sea-level thrust 845 kN, MVac thrust 981 kN.
 *   - Merlin 1D: 845 kN sea level / ~914 kN vacuum per engine on the
 *     first stage (9 engines, 7.61 MN sea level / 8.23 MN vacuum total),
 *     Isp 282 s sea level / 311 s vacuum.
 *   - Merlin Vacuum (MVac): 981 kN, Isp 348 s.
 *   - First stage estimate: dry 25,600 kg, propellant 395,700 kg.
 *   - Second stage estimate: dry 3,900 kg, propellant 92,670 kg.
 *   - Crew Dragon launch mass (capsule + trunk): 12,519 kg.
 * Honest approximation: those component estimates sum to ~530 t, below
 * SpaceX's quoted 549 t gross (the difference is unaccounted residuals /
 * adapter / estimate error in the published stage figures). The model
 * flies the component masses as stated rather than inventing ballast.
 * Other approximations: US76 atmosphere (same table as the capsule
 * solver), point-mass gravity (no J2), constant drag
 * coefficients per configuration, grid fins as a q-limited lateral force.
 * The booster attitude is a full 6DOF rigid body (universe-sim.js
 * stepRigidBody / thrustVectorControl / rcsTorque): a quaternion plus
 * angular velocity, driven by a PD servo with feedforward, cold-gas RCS
 * authority, Merlin gimbal (TVC) while burning, a destabilising
 * base-first aerodynamic moment, and restoring grid-fin torque in the
 * atmosphere. The main stack keeps a single pitch angle; the booster
 * thrust direction comes from its quaternion, so a bad rotation can
 * genuinely tumble it. The booster also carries a reentry heating model
 * (Sutton-Graves heat flux, accumulated dose, one-node temperature
 * proxy, thermal damage — same structure as universe-dragon-return.js;
 * the damage calibration is a simulator parameter, not Falcon material
 * data). Exceeding it, or losing attitude control, ends the return
 * uncontrolled: the booster falls ballistically and is lost on impact.
 * Landing-burn ignition uses a drag-only forward prediction of the
 * descent, so the ignition altitude adapts to the vehicle mass instead
 * of a fixed 5 km cap.
 *
 * User control (Package 1): the mission accepts live commands through
 * mission.command(cmd) at any time — before launch and during flight.
 * Commands never refuse: they clamp to finite ranges, warn through the
 * snapshot warnings list, and let the physics decide the outcome,
 * including a failed orbit, an uncontrolled reentry, or a crash.
 *   guidance 'autopilot'|'manual' — autopilot keeps the pitch programme,
 *     Max-Q throttle bucket and S2 velocity-target guidance; manual drives
 *     thrustConfig directly from the user's pitch/throttle.
 *   pitchDeg — manual pitch, degrees from local vertical toward downrange
 *     (0 = straight up, 90 = horizontal). Null = hold current attitude.
 *   throttle — manual throttle 0..1 (manual mode). Null = hold.
 *   throttleOverride — autopilot mode: force throttle to this value;
 *     null clears the override.
 *   stage — command MECO/separation now (only meaningful in ascent-s1).
 *   burn true|false — engine burn start/stop for the main stack.
 *   abort — cut thrust and end the mission; the stack then falls
 *     ballistically to whatever outcome the physics produces.
 *   targetAltitudeM / targetInclinationDeg — retarget the orbit live.
 *     Inclination is flown by launch azimuth from LC-39A latitude
 *     (minimum direct inclination = latitude, due east); a target
 *     below the latitude (or above 180-latitude) cannot be reached
 *     directly and the remainder is charged as plane-change delta-v.
 *   dragonMassKg, stage1ReserveKg, landingSiteDownrangeM,
 *     landingSiteRadiusM — live vehicle/target edits.
 *   yawDeg / rollDeg — manual-mode booster attitude offsets (deg):
 *     yaw tilts the booster out of the flight plane, roll spins it
 *     about its thrust axis. Autopilot ignores them; manual mode drives
 *     the booster's 6DOF attitude with them (and with pitchDeg), so a
 *     bad rotation during the return can tumble the booster or burn it
 *     up — the physics decides, nothing is refused.
 * Cue hooks for the later cue package: snapshot.cues reports, for each
 * of staging / MECO / SECO / landing-burn, whether its window is open
 * now and the estimated seconds until it opens. Nothing here renders
 * prompts; the data is the hook. Package 3 adds boosterHeat (thermal
 * protection degrading) and boosterAttitude (angle of attack / angular
 * rate approaching loss of control) hooks in the same shape.
 *
 * Falcon Heavy (opts.vehicle = 'falcon-heavy'): three first-stage cores, each
 * with the stage-1 masses above, 27 Merlin engines total. The centre
 * core is the legacy booster (snapshot.booster, snapshot.cores centre
 * entry); the two side boosters are independent state machines running
 * the same return guidance equations in the flight plane (flip,
 * boostback, coast, entry burn, descent, landing burn, RTLS sites
 * either side of the pad). Centre-core throttle profile (autopilot):
 * full with the sides on the pad, throttled after liftoff to a
 * fraction of the side throttle chosen from the recovery reserve
 * (centreThrottleFactorForReserve: ~60% at the 60 t/core default,
 * deepening to the model's 40% Merlin minimum throttle at a 35 t/core
 * reserve, where the side boosters must separate at low enough energy
 * to return to LZ-1/LZ-2 and the centre core's propellant is worth
 * more burned late, after the side cores are dropped), throttling
 * back up to full at side-booster separation. Recovery guidance is
 * budgeted from the actual state, not fixed targets: the boostback
 * burn may spend down to an entry+landing floor sized from the
 * separation speed (recoveryFloorKg), a forward prediction of the
 * whole return (entry burn, grid fins, landing burn) stations the
 * droneship and drives small coast correction burns when the
 * predicted touchdown misses the site, and the landing burn caps
 * its horizontal correction by thrust tilt and time-to-go so it
 * never commands downward thrust or arrives with horizontal speed
 * it cannot kill. Side separation is physics-driven: it fires when side
 * propellant reaches the recovery reserve (stage1ReserveKg per core),
 * not on a timer — with the model's masses that lands near T+150 s.
 * Centre MECO follows when centre propellant reaches its reserve;
 * then the existing S2/Dragon flow runs unchanged. The centre core
 * recovers droneship-style at a downrange site stationed at the
 * forward-predicted touchdown point (entry burn included in the
 * prediction), or flies expendable when its remaining propellant is
 * below the entry+landing threshold; snapshot.centreRecoveryMode
 * states which. Manual stage command in Heavy: the first stage
 * command separates the side boosters (with whatever propellant they
 * hold), the second commands centre MECO. Drag: while the three
 * cores are attached the reference area is 3x the single-core frontal
 * area (three 3.7 m cores side by side), dropping to 1x at side
 * separation. Model liftoff mass (default Dragon) is 1,372,989 kg against
 * SpaceX's quoted 1,420,788 kg — the same component-estimate shortfall
 * as the Falcon 9 model, stated rather than ballasted away.
 * Landing sites: side boosters target LZ-1 and LZ-2 (~300 m apart;
 * planar model represents the lateral separation as downrange
 * offsets), centre targets the droneship or is expended.
 * snapshot.cores[].landingSite.name is 'LZ-1'|'LZ-2'|'droneship'|
 * 'expended'. No core is a copy of another: side boosters have
 * distinct separation impulses, attitude offsets, drag, guidance
 * gains and burn throttles, so trajectories and throttle histories
 * diverge measurably while staying near-synchronized.
 * command({controlBooster:'side-left'|'centre'|'side-right'})
 * selects which booster manual pitch/throttle/yaw/roll fly during
 * the return; the others stay guided. Autopilot guides all three.
 * snapshot.controlBooster exposes the selection.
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
  if (!Sim) throw new Error('UniverseFalcon: universe-sim.js must load first');
  var api = factory(Sim);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseFalcon = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (Sim) {
  'use strict';

  var EARTH = Sim.BODIES.earth;
  var MU = EARTH.mu;
  var R_EARTH = EARTH.radius;
  var OMEGA = 7.2921159e-5; // Earth rotation rate, rad/s
  var DEG = Math.PI / 180;
  // LC-39A, Kennedy Space Center.
  var LAUNCH_LAT_DEG = 28.6084, LAUNCH_LON_DEG = -80.6043;
  var LAUNCH_LAT = LAUNCH_LAT_DEG * DEG;
  var ROTATION_CREDIT_MPS = OMEGA * R_EARTH * Math.cos(LAUNCH_LAT);
  // Launch azimuth (deg from north) that flies inclination incDeg
  // directly from the pad latitude: cos(i) = cos(lat) sin(azimuth).
  // Targets outside [lat, 180-lat] clamp to due east / due west and
  // the flown inclination is the clamp value; the remainder is a
  // plane change the delta-v model charges honestly.
  function launchAzimuthDeg(incDeg) {
    var sinAz = clamp(Math.cos(incDeg * DEG) / Math.cos(LAUNCH_LAT), -1, 1);
    var az = Math.atan2(sinAz, Math.sqrt(Math.max(0, 1 - sinAz * sinAz))) / DEG;
    return az < 0 ? az + 360 : az;
  }
  function flownInclinationDeg(incDeg) {
    var sinAz = clamp(Math.cos(incDeg * DEG) / Math.cos(LAUNCH_LAT), -1, 1);
    return Math.acos(clamp(Math.cos(LAUNCH_LAT) * sinAz, -1, 1)) / DEG;
  }

  var VEHICLE = {
    name: 'Falcon 9 Block 5 + Crew Dragon (model)',
    diameterM: 3.7,
    referenceAreaM2: Math.PI * 1.85 * 1.85,
    quotedGrossMassKg: 549054, // SpaceX published gross liftoff mass
    stage1: {
      dryMassKg: 25600, propellantKg: 395700, engines: 9,
      thrustSeaLevelPerEngineN: 845000, thrustVacuumPerEngineN: 914000,
      ispSeaLevelS: 282, ispVacuumS: 311
    },
    stage2: {
      dryMassKg: 3900, propellantKg: 92670, engines: 1,
      thrustVacuumN: 981000, ispVacuumS: 348
    },
    dragonMassKg: 12519,
    // Published dimensions (polish29 audit; SpaceX Falcon 9 /
    // Crew Dragon pages + commonly published stage lengths). The
    // 70 m height is the fairing configuration; with Crew Dragon
    // the stack is ~65 m (42.6 + 13.8 + 8.1 minus overlaps). The
    // authored V60 geometry differs — measured in polish29.md.
    dimensions: {
      diameterM: 3.7, stage1LengthM: 42.6, stage2LengthM: 13.8,
      dragonLengthM: 8.1, fairingConfigHeightM: 70
    },
    // Propellant held back at MECO for boostback + entry + landing burns.
    stage1ReserveKg: 60000
  };
  VEHICLE.modelLiftoffMassKg = VEHICLE.stage1.dryMassKg + VEHICLE.stage1.propellantKg +
    VEHICLE.stage2.dryMassKg + VEHICLE.stage2.propellantKg + VEHICLE.dragonMassKg;

  /* Falcon Heavy: three stage-1 cores (side-left, centre, side-right),
   * same upper stage and Dragon. Quoted gross 1,420,788 kg (SpaceX);
   * the component model sums lower, exactly as for Falcon 9 above. */
  var HEAVY = {
    name: 'Falcon Heavy + Crew Dragon (model)',
    cores: 3,
    engines: 27,
    quotedGrossMassKg: 1420788,
    // Centre throttle as a fraction of side throttle after liftoff
    // (autopilot) at the default 60 t/core reserve, floored at
    // centreThrottleFloor through Max-Q. At lower reserves the
    // autopilot deepens the throttle-down toward
    // centreThrottleMinFactor (the model's 40% Merlin minimum
    // throttle, the same floor the landing burn uses): see
    // centreThrottleFactorForReserve.
    centreThrottleFactor: 0.60,
    centreThrottleMinFactor: 0.40,
    // Upper-stage guidance for the heavy stack: the Falcon 9
    // velocity-target law pitches down hard when the lofted centre
    // core hands over with large radial velocity, wasting delta-v
    // fighting radial motion gravity would remove. Heavy clamps
    // the commanded pitch at the horizon and asks for a gentler
    // radial-velocity profile.
    s2VrDesDivisor: 75,
    s2MinPitchDeg: 0,
    centreThrottleFloor: 0.55,
    // Centre propellant below the recovery minimum at separation
    // cannot fund an entry burn that keeps reentry heating inside
    // the thermal protection plus a landing burn: the core is
    // expended instead of recovered. The minimum scales with
    // separation speed (centreRecoveryMinKg); this is its value at
    // a 3.9 km/s separation, measured in the headless matrix —
    // 18 t aboard landed, 17 t survived with 2% thermal margin,
    // 16 t broke up. The old flat 30 t expended cores that could
    // have been recovered.
    centreRecoveryMinPropellantKg: 18000,
    // Droneship stationing: the ship stations at the touchdown
    // point of a forward prediction that includes the entry burn,
    // grid-fin descent and landing burn (predictReturnTouchdown),
    // iterated so the guidance in the prediction targets the
    // stationed site. No calibrated bias: the prediction flies the
    // same guidance laws as the real return.
    // Side-booster RTLS pads LZ-1 / LZ-2, ~300 m apart as at Cape
    // Canaveral. The flight model is planar, so the lateral pad
    // separation is represented as distinct downrange offsets
    // 300 m apart (documented simplification); each booster still
    // flies its own 3D state and corrects crossrange error.
    sideLandingSiteDownrangeM: { 'side-left': -150, 'side-right': 150 },
    sideLandingSiteName: { 'side-left': 'LZ-1', 'side-right': 'LZ-2' },
    // Frontal reference area while all three cores are attached.
    attachedReferenceAreaM2: 3 * VEHICLE.referenceAreaM2
  };
  HEAVY.modelLiftoffMassKg = 3 * (VEHICLE.stage1.dryMassKg + VEHICLE.stage1.propellantKg) +
    VEHICLE.stage2.dryMassKg + VEHICLE.stage2.propellantKg + VEHICLE.dragonMassKg;
  VEHICLE.falconHeavy = HEAVY;

  var DEFAULTS = {
    vehicle: 'falcon9',         // 'falcon9' | 'falcon-heavy'
    dt: 0.1,                    // fixed integration step, s
    maxTime: 1500,              // mission clock cap, s
    maxSteps: 200000,
    targetAltitudeM: 200000,    // circular-orbit target altitude
    targetInclinationDeg: LAUNCH_LAT_DEG, // due-east minimum from LC-39A
    guidance: 'autopilot',      // 'autopilot' | 'manual'
    manualPitchDeg: null,       // null = hold current attitude on engaging manual
    manualThrottle: null,       // null = hold current throttle on engaging manual
    manualYawDeg: 0,            // manual-mode booster yaw offset, deg (0 = in-plane)
    manualRollDeg: 0,           // manual-mode booster roll about thrust axis, deg
    stage1ReserveKg: VEHICLE.stage1ReserveKg,
    landingSiteRadiusM: 12,     // usable landing-disc radius; no success outside it
    landingSiteDownrangeM: 0,   // arc distance east of launch site; 0 = RTLS
    thrustScale: 1,             // scales every engine (test / what-if)
    dragonMassKg: VEHICLE.dragonMassKg,
    towerClearAltitudeM: 150,
    sepCoastS: 3,               // MECO -> stage separation coast
    sesDelayS: 4,               // separation -> MVac ignition
    dragonSepDelayS: 120         // SECO -> Dragon separation coast
  };
  var G0 = 9.80665;

  /* ---------------- booster 6DOF attitude + heating (Package 3) --------
   * All authority / moment / damage numbers below are simulator
   * calibrations, not measured Falcon data. They are chosen so the
   * nominal return tracks its guidance within a few degrees and stays
   * thermally safe, while a commanded bad rotation or a steep, fast,
   * broadside reentry can genuinely exceed them. */
  // Published first-stage length incl. interstage 42.6 m (polish29
  // audit: was 41 m, -3.8%, understating inertia and the TVC lever).
  var BOOSTER_LENGTH_M = 42.6, BOOSTER_RADIUS_M = 1.85;
  var RCS_MAX_TORQUE_NM = [5e5, 4e6, 4e6]; // per-axis: [roll(X), yaw(Y), pitch(Z)]
  var TVC_GIMBAL_MAX_RAD = 6 * DEG;        // Merlin gimbal limit
  var TVC_LEVER_M = BOOSTER_LENGTH_M / 2;   // engine station from the CG
  var AERO_MOMENT_COEFF = 0.20;  // destabilising base-first moment
  var FIN_MOMENT_COEFF = 0.10, FIN_MAX_TORQUE_NM = 1.5e6; // grid-fin restore
  var ATT_WN = 1.5, ATT_ZETA = 1.2;         // attitude servo bandwidth/damping
  // (ωn 3.0 saturated the servo on the heavy booster: Kp = I·ωn² is
  // 108 MN·m/rad at 90 t reserve against ~5 MN·m of authority, so any
  // error over ~2.5° banged the actuators and rang the vehicle into a
  // spin. ωn 1.5 keeps the servo linear to ~10° of error.)
  var TUMBLE_OMEGA_RAD_S = 0.5; // loss-of-control spin rate (rad/s)
  var BOOSTER_HEAT_COEFF = 1.7415e-4; // Sutton-Graves Earth coefficient (NASA), R_n=1.8 m
  var BOOSTER_DAMAGE_SCALE = 1.5e7; // J/m^2 per unit thermal damage
  var BOOSTER_TEMP_LIMIT_K = 900;   // aluminium-structure temperature proxy

  // Sutton-Graves heat flux; broadside flight exposes the tank side,
  // so the flux grows with sin^2(alpha). Simulator calibration.
  function boosterHeatFlux(rho, speed, alphaDeg) {
    var f = 1 + 2 * Math.pow(Math.sin(alphaDeg * DEG), 2);
    return BOOSTER_HEAT_COEFF * Math.sqrt(Math.max(0, rho) / 1.8) *
      Math.pow(Math.max(0, speed), 3) * f;
  }
  // Propellant the landing burn needs from the drag-limited terminal
  // velocity at sea level, plus a margin for gravity losses and the
  // horizontal correction. Used to keep the entry burn from spending
  // the landing reserve.
  function boosterLandingReserveKg(massKg) {
    var vTerm = Math.sqrt(2 * massKg * 9.80665 /
      (1.225 * 1.5 * VEHICLE.referenceAreaM2));
    var dv = vTerm + 200;
    return massKg * (1 - Math.exp(-dv / (282 * G0)));
  }
  /* Recovery propellant floor for the boostback burn: what must
   * still be aboard when boostback ends so the entry burn and the
   * landing burn can both be funded. The landing share is the
   * terminal-velocity reserve above; the entry share is a delta-v
   * allocation that grows with the separation speed (a hotter
   * separation arrives at entry faster and needs more shedding
   * before drag can take over), converted to propellant at the
   * floor mass. The old fixed 14 t floor starved boostback on
   * low-reserve missions: at a 40 t Falcon 9 reserve it stopped the
   * burn ~200 m/s short of the return velocity while holding
   * propellant the entry burn then spent shedding speed drag would
   * have shed for free. Sized from the actual state instead, the
   * floor lands near 5.5-6 t across the mission matrix. */
  function recoveryFloorKg(separationSpeedRelMps) {
    var landingKg = boosterLandingReserveKg(
      VEHICLE.stage1.dryMassKg + 5500);
    var entryDvMps = clamp(
      0.32 * ((separationSpeedRelMps || 0) - 1300), 140, 480);
    var floorMassKg = VEHICLE.stage1.dryMassKg + landingKg;
    var entryKg = floorMassKg *
      (1 - Math.exp(-entryDvMps / (VEHICLE.stage1.ispVacuumS * G0)));
    return landingKg + entryKg;
  }
  /* Centre-core throttle-down depth from the recovery reserve.
   * A high reserve means the side boosters separate early and slow
   * whatever the centre does, so the nominal ~60% profile stands.
   * A low reserve (a heavy Moon ship that must burn the cores down
   * to ~35 t to reach orbit at all) separates the sides hot unless
   * the centre throttles deep: the sides then reach their reserve
   * at a speed their boostback budget can actually reverse, and
   * the centre propellant saved early is burned after the side
   * cores are dropped, which is also the more efficient staging.
   * Linear in reserve between the 40% Merlin minimum throttle at
   * 35 t/core and the nominal 60% at 60 t/core; the Max-Q floor
   * tracks 5 points under the factor, capped at the nominal 55%. */
  function centreThrottleFactorForReserve(reserveKg) {
    var f = HEAVY.centreThrottleMinFactor +
      (reserveKg - 35000) / 25000 *
      (HEAVY.centreThrottleFactor - HEAVY.centreThrottleMinFactor);
    return clamp(f, HEAVY.centreThrottleMinFactor,
      HEAVY.centreThrottleFactor);
  }
  function centreThrottleFloorForReserve(reserveKg) {
    var f = centreThrottleFactorForReserve(reserveKg);
    if (f >= HEAVY.centreThrottleFactor) {
      return HEAVY.centreThrottleFloor;
    }
    return clamp(f - 0.05, HEAVY.centreThrottleMinFactor,
      HEAVY.centreThrottleFloor);
  }
  function centreRecoveryMinKg(separationSpeedRelMps) {
    var ratio = (separationSpeedRelMps || 3900) / 3900;
    return clamp(HEAVY.centreRecoveryMinPropellantKg * ratio * ratio,
      10000, 30000);
  }
  // Booster inertia: a cylinder whose long axis is body X (the thrust
  // axis), so the roll inertia (about X) is the small axial value and
  // pitch/yaw (about Y/Z) are the large transverse values.
  // Sim.inertiaCylinder assumes the axis is body Z; permute it.
  function boosterInertia(massKg) {
    var c = Sim.inertiaCylinder(massKg, BOOSTER_RADIUS_M, BOOSTER_LENGTH_M);
    return [c[2], c[0], c[1]];
  }

  /* ---------------- small helpers ---------------- */
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function wrapPi(a) {
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a <= -Math.PI) a += 2 * Math.PI;
    return a;
  }
  function smoothstep(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  // Local frame at an inertial position: up = radial out, east = prograde
  // horizontal (direction of Earth rotation / downrange).
  function localFrame(pos) {
    var up = Sim.vUnit(pos);
    var horizontal=Math.hypot(up[0],up[1]);
    var east=horizontal>1e-12?[-up[1]/horizontal,up[0]/horizontal,0]:[0,1,0];
    return { up: up, east: east, north: Sim.vUnit(Sim.vCross(up,east)) };
  }
  function altitudeOf(pos) { var a = Sim.vNorm(pos) - R_EARTH; return Math.abs(a) < 1e-6 ? 0 : a; }
  // Geographic site at arc distance downrangeM east of the pad along
  // the pad's east great circle, rotating with the Earth. At t=0 the
  // pad is R*[cos(lat), 0, sin(lat)]; east is +Y.
  var PAD_UP0 = [Math.cos(LAUNCH_LAT), 0, Math.sin(LAUNCH_LAT)];
  var PAD_EAST0 = [0, 1, 0];
  var PAD_NORTH0 = [-Math.sin(LAUNCH_LAT), 0, Math.cos(LAUNCH_LAT)];
  function rotateZ(v, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
  }
  function sitePositionAt(t, downrangeM) {
    var d = (downrangeM || 0) / R_EARTH;
    var p0 = Sim.vScale(Sim.vAdd(Sim.vScale(PAD_UP0, Math.cos(d)),
      Sim.vScale(PAD_EAST0, Math.sin(d))), R_EARTH);
    return rotateZ(p0, OMEGA * t);
  }
  // Signed arc distance east of the pad along its east great circle:
  // decompose the position direction on the rotating pad/east basis.
  function downrangeOf(pos, t) {
    var hat = Sim.vUnit(pos);
    var padHat = rotateZ(PAD_UP0, OMEGA * t);
    var eastHat = rotateZ(PAD_EAST0, OMEGA * t);
    return Math.atan2(Sim.vDot(hat, eastHat),
      Sim.vDot(hat, padHat)) * R_EARTH;
  }
  function arcErrorTo(pos, t, siteDownrangeM) {
    return wrapPi((siteDownrangeM - downrangeOf(pos, t)) / R_EARTH) *
      R_EARTH;
  }
  // A landing site is a fixed geographic point: its unit direction at
  // t=0, rotating about +Z. Downrange alone cannot place the
  // droneship under a touchdown point off the pad's east great
  // circle (the ascent plane at latitude 28.6 deg leaves it), so
  // stationing iterates on the full direction.
  function siteHat0FromDownrange(downrangeM) {
    return Sim.vUnit(sitePositionAt(0, downrangeM || 0));
  }
  function sitePositionFromHat(t, hat0) {
    return Sim.vScale(rotateZ(hat0, OMEGA * t), R_EARTH);
  }
  // Air-relative velocity: atmosphere co-rotates with the Earth.
  function airRelativeVelocity(pos, vel) {
    return [vel[0] + OMEGA * pos[1], vel[1] - OMEGA * pos[0], vel[2]];
  }
  function dynamicPressure(pos, vel) {
    var rho = Sim.airDensity(EARTH, Math.max(0, altitudeOf(pos)));
    var v = Sim.vNorm(airRelativeVelocity(pos, vel));
    return 0.5 * rho * v * v;
  }
  // Merlin thrust/Isp interpolate sea-level -> vacuum with ambient
  // pressure ratio (US76 pressure table, anticipate-4 math audit).
  function merlinAt(altitude, engines) {
    var pRatio = clamp(Sim.airPressureRatio ? Sim.airPressureRatio(EARTH, Math.max(0, altitude)) : Sim.airDensity(EARTH, Math.max(0, altitude)) / EARTH.rho0, 0, 1);
    var s1 = VEHICLE.stage1;
    return {
      thrustN: engines * (s1.thrustVacuumPerEngineN -
        (s1.thrustVacuumPerEngineN - s1.thrustSeaLevelPerEngineN) * pRatio),
      ispS: s1.ispVacuumS - (s1.ispVacuumS - s1.ispSeaLevelS) * pRatio
    };
  }

  /* ---------------- guidance programmes (pure, exported) ----------------
   * Gravity-turn pitch programme: desired thrust-axis angle from local
   * vertical (deg, toward downrange) as a function of air-relative speed.
   * Vertical until tower clear is enforced by the caller. */
  var PITCH_TABLE = [ // [speed m/s, deg from vertical]
    [0, 0], [150, 5], [300, 14], [500, 26], [750, 38], [1050, 49],
    [1400, 58], [1750, 65], [2100, 71], [2500, 76], [3200, 80]
  ];
  function pitchProgrammeDeg(speed) {
    if (speed <= PITCH_TABLE[0][0]) return PITCH_TABLE[0][1];
    for (var i = 1; i < PITCH_TABLE.length; i++) {
      if (speed <= PITCH_TABLE[i][0]) {
        var a = PITCH_TABLE[i - 1], b = PITCH_TABLE[i];
        var f = (speed - a[0]) / (b[0] - a[0]);
        return a[1] + f * (b[1] - a[1]);
      }
    }
    return PITCH_TABLE[PITCH_TABLE.length - 1][1];
  }
  /* Throttle bucket around predicted Max-Q: q is dynamic pressure
   * 1/2 rho v^2; qPredicted extrapolates it a few seconds ahead with the
   * measured q rate. Throttle eases to 0.62 as predicted q crosses the
   * bucket band, and returns to 1 as q falls past the peak. */
  function throttleBucket(q, qRate, altitude) {
    if (altitude > 30000) return 1;
    var qPredicted = Math.max(q, q + Math.max(0, qRate) * 4);
    return 1 - 0.38 * smoothstep((qPredicted - 14000) / 14000);
  }

  /* ---------------- delta-v telemetry (pure, exported) ----------------
   * One honest model, used by the launch panel, walkthrough and
   * cockpit integration alike (no duplicate calculation anywhere).
   * deltaVFromSnapshot: Tsiolkovsky capability from live propellant
   * and published dry masses. Stage 1 uses a burn-weighted effective
   * Isp, not vacuum Isp throughout: Merlin Isp interpolates 282 s
   * (sea level) to 311 s (vacuum) with US76 pressure ratio, and most
   * first-stage propellant burns in the first minute, so the
   * effective value is ~300 s from the pad, rising toward vacuum
   * for the propellant that remains at altitude. The budget is the
   * liftoff-total capability (both stages full), stable across the
   * flight unless payload or reserve changes.
   * deltaVRequiredFromSnapshot: velocity-to-be-gained to the
   * commanded target orbit as a vector (direction counts: radial
   * velocity to shed is not free), plus estimated gravity, drag
   * and steering losses for the remaining ascent, plus the
   * plane-change cost of any inclination the launch azimuth
   * cannot fly directly from LC-39A latitude. At the pad it reads
   * ~9.17 km/s for a Heavy Moon-mass ship and ~9.23 km/s for a
   * default Falcon 9 to a 200 km target — what the vehicle
   * actually flies (polish27 loss audit: flown thrust delta-v
   * 9,178 / 9,285 m/s) — not the 7.6 km/s energy-only figure.
   * The loss coefficients are calibrated against flown ascent
   * integrals so the pad affordable/shortfall sign matches the
   * flown matrix: at 37,530 kg flown, reserve 30/32 t/core reads
   * affordable and orbits, 34/35/36 reads shortfall and misses
   * (periapsis 100/4/-82 km). Before polish27 the model read
   * 9,007 m/s required for every vehicle and called the failing
   * 34-36 t/core cells affordable. A shortfall is a warning,
   * never a refusal. */
  function stage1EffectiveIspS(altitudeM) {
    // Burn-weighted Merlin Isp for the propellant still to burn
    // from this altitude: pressure-ratio interpolation averaged
    // over the remaining first-stage burn profile.
    var alt = Math.max(0, altitudeM || 0);
    var frac = clamp(alt / 70000, 0, 1);
    return 300 + 11 * frac * frac;
  }
  /* Falcon Heavy delta-v: two first-stage burns. Burn A: all three
   * cores burn until the side boosters reach their recovery reserve;
   * the centre, throttled to centreThrottleFactorForReserve of the side
   * throttle, consumes that fraction of the side usable propellant in
   * the same interval (Max-Q bucket scales all cores together and
   * cancels in this approximation; the 55% bucket floor is ignored).
   * The side cores (dry + reserve) are then dropped and burn B spends
   * the centre usable propellant alone under the upper stack. Burn B
   * runs above ~56 km, so it is priced at vacuum Isp (311 s); burn A
   * at the burn-weighted effective Isp. Pricing both at 300 s
   * understated Heavy capability by ~90 m/s (polish27 audit).
   * The remaining figure is continuous at side separation by construction:
   * with side usable = 0, burn A vanishes and burn B is exactly the
   * post-separation centre-only figure. */
  function heavyDeltaVFromSnapshot(snap, dragonKg, s2Kg, reserveKg) {
    var s1DryKg = VEHICLE.stage1.dryMassKg;
    var s1CapKg = VEHICLE.stage1.propellantKg;
    var s2DryKg = VEHICLE.stage2.dryMassKg;
    var s2CapKg = VEHICLE.stage2.propellantKg;
    var isp1 = stage1EffectiveIspS(snap.altitude), isp2 = VEHICLE.stage2.ispVacuumS;
    var f = centreThrottleFactorForReserve(reserveKg);
    var dryUpperKg = dragonKg + s2DryKg;
    function firstStageDv(sideKg, centreKg, upperKg, ispUse) {
      var ispB = ispUse || isp1;
      var sideUsable = Math.max(0, sideKg - reserveKg);
      var centreUsable = Math.max(0, centreKg - reserveKg);
      var massNow = 3 * s1DryKg + 2 * sideKg + centreKg + upperKg;
      var centreBurnA = Math.min(centreUsable, f * sideUsable);
      // If the centre would hit its reserve first (manual equal
      // throttling), burn A is centre-limited and the sides keep the
      // rest; approximate by scaling the side burn to match.
      var sideBurnA = centreBurnA < f * sideUsable && f > 0
        ? centreBurnA / f : sideUsable;
      var massAEnd = massNow - (2 * sideBurnA + centreBurnA);
      var dv = ispB * G0 * Math.log(massNow / massAEnd);
      var massBStart = massAEnd - 2 * (s1DryKg + (sideKg - sideBurnA));
      var centreBurnB = centreUsable - centreBurnA;
      if (centreBurnB > 0 && massBStart - centreBurnB > 0) {
        dv += VEHICLE.stage1.ispVacuumS * G0 *
          Math.log(massBStart / (massBStart - centreBurnB));
      }
      return dv;
    }
    var budget = isp2 * G0 * Math.log((dryUpperKg + s2CapKg) / dryUpperKg) +
      firstStageDv(s1CapKg, s1CapKg, dryUpperKg + s2CapKg,
        stage1EffectiveIspS(0));
    var remaining = snap.phase === 'dragon-coast' || snap.spentUpper ? 0
      : isp2 * G0 * Math.log((dryUpperKg + s2Kg) / dryUpperKg);
    var cores = Array.isArray(snap.cores) ? snap.cores : null;
    function corePhase(id) {
      if (!cores) return null;
      for (var i = 0; i < cores.length; i++) {
        if (cores[i].id === id) return cores[i].phase;
      }
      return null;
    }
    var centreAttached = cores ? corePhase('centre') === 'attached'
      : !!(snap.booster && snap.booster.phase === 'attached');
    var sidesAttached = cores ? corePhase('side-left') === 'attached'
      : typeof snap.propellant.sideKg === 'number' &&
        snap.propellant.sideKg > reserveKg && centreAttached;
    if (centreAttached && sidesAttached) {
      var sideKg = snap.propellant.sideKg;
      var centreKg = typeof snap.propellant.centreKg === 'number'
        ? snap.propellant.centreKg : snap.propellant.stage1Kg;
      if (!(sideKg >= 0) || !(centreKg >= 0)) return null;
      remaining += firstStageDv(sideKg, centreKg, dryUpperKg + s2Kg);
    } else if (centreAttached) {
      var centreOnlyKg = typeof snap.propellant.centreKg === 'number'
        ? snap.propellant.centreKg : snap.propellant.stage1Kg;
      if (!(centreOnlyKg >= 0)) return null;
      var massCentre = s1DryKg + centreOnlyKg + dryUpperKg + s2Kg;
      var usableCentre = Math.max(0, centreOnlyKg - reserveKg);
      if (usableCentre > 0) {
        // Centre alone above side-separation altitude: vacuum Isp,
        // matching burn B above so remaining is continuous at
        // separation.
        remaining += VEHICLE.stage1.ispVacuumS * G0 *
          Math.log(massCentre / (massCentre - usableCentre));
      }
    }
    return { remainingMps: remaining, budgetMps: budget, usedMps: budget - remaining };
  }
  function deltaVFromSnapshot(snap) {
    if (!snap || !snap.propellant) return null;
    var dragonKg = typeof snap.dragonMassKg === 'number'
      ? snap.dragonMassKg : VEHICLE.dragonMassKg;
    var s2DryKg = VEHICLE.stage2.dryMassKg;
    var s2CapKg = VEHICLE.stage2.propellantKg;
    var s2Kg = snap.propellant.stage2Kg;
    if (!(s2Kg >= 0)) return null;
    if (snap.vehicle === 'falcon-heavy') {
      return heavyDeltaVFromSnapshot(snap, dragonKg, s2Kg,
        typeof snap.stage1ReserveKg === 'number'
          ? snap.stage1ReserveKg : VEHICLE.stage1ReserveKg);
    }
    var dryUpperKg = dragonKg + s2DryKg;
    var isp2 = VEHICLE.stage2.ispVacuumS;
    var remaining = snap.phase === 'dragon-coast' || snap.spentUpper ? 0 : isp2 * G0 * Math.log((dryUpperKg + s2Kg) / dryUpperKg);
    /* Budget: liftoff-total capability, both stages full — stable across
     * the flight so the UI can show remaining against one fixed number. */
    var budget = isp2 * G0 * Math.log((dryUpperKg + s2CapKg) / dryUpperKg);
    var s1DryKg = VEHICLE.stage1.dryMassKg;
    var s1CapKg = VEHICLE.stage1.propellantKg;
    var isp1 = stage1EffectiveIspS(snap.altitude);
    var reserveKg = typeof snap.stage1ReserveKg === 'number'
      ? snap.stage1ReserveKg : VEHICLE.stage1ReserveKg;
    var massFullKg = s1DryKg + s1CapKg + dryUpperKg + s2CapKg;
    var usableFullKg = Math.max(0, s1CapKg - reserveKg);
    budget += stage1EffectiveIspS(0) * G0 *
      Math.log(massFullKg / (massFullKg - usableFullKg));
    var attached = !!(snap.booster && snap.booster.phase === 'attached');
    if (attached) {
      var s1Kg = snap.propellant.stage1Kg;
      if (!(s1Kg >= 0)) return null;
      var massNowKg = s1DryKg + s1Kg + dryUpperKg + s2Kg;
      var usableKg = Math.max(0, s1Kg - reserveKg);
      if (usableKg > 0 && massNowKg - usableKg > 0) {
        remaining += isp1 * G0 * Math.log(massNowKg / (massNowKg - usableKg));
      }
    }
    return { remainingMps: remaining, budgetMps: budget, usedMps: budget - remaining };
  }
  function deltaVRequiredFromSnapshot(snap) {
    if (!snap || !snap.target || typeof snap.target.altitudeM !== 'number') return null;
    var rt = R_EARTH + snap.target.altitudeM;
    var r = R_EARTH + Math.max(0, snap.altitude || 0);
    if (snap.phase === 'dragon-coast' || snap.spentUpper) return 0;
    var vCirc = Sim.circularVelocity(MU, rt);
    // Plane change still owed: target inclination minus what the
    // launch azimuth flies directly (or minus the current orbit
    // inclination once in orbit).
    var incTarget = snap.target.inclinationDeg || 0;
    var incFlown = typeof snap.target.flownInclinationDeg === 'number'
      ? snap.target.flownInclinationDeg
      : flownInclinationDeg(incTarget);
    var incOwedDeg = snap.phase === 'orbit' && snap.orbit &&
        typeof snap.orbit.inclinationDeg === 'number'
      ? Math.abs(incTarget - snap.orbit.inclinationDeg)
      : Math.abs(incTarget - incFlown);
    var planeChange = incOwedDeg > 0.01
      ? Sim.planeChangeDeltaV(vCirc, incOwedDeg * DEG) : 0;
    if (snap.phase === 'orbit' &&
        snap.orbit && snap.orbit.periapsisAltitude > 0) {
      return Sim.hohmannTransfer(MU, r, rt).totalDeltaV + planeChange;
    }
    // Vector velocity-to-be-gained: target angular momentum
    // transported to this radius in the ascent plane, plus a
    // radial profile closing the altitude error. Direction
    // counts — radial velocity that must be shed, and the
    // rotation credit already in the state, are both in here.
    var pos = snap.position, vel = snap.velocity;
    var vgo;
    if (pos && vel) {
      var frame = localFrame(pos);
      var az = launchAzimuthDeg(incTarget) * DEG;
      var horiz0 = Sim.vAdd(Sim.vScale(PAD_EAST0, Math.sin(az)),
        Sim.vScale(PAD_NORTH0, Math.cos(az)));
      var normal = Sim.vUnit(Sim.vCross(PAD_UP0, horiz0));
      var hRaw = Sim.vCross(normal, frame.up);
      var hPlane = Sim.vNorm(hRaw) > 1e-9
        ? Sim.vUnit(hRaw) : frame.east;
      var vhDes = rt * vCirc / r;
      var vrDes = clamp((snap.target.altitudeM -
        (snap.altitude || 0)) / 90, 0, 550);
      var vDes = Sim.vAdd(Sim.vScale(hPlane, vhDes),
        Sim.vScale(frame.up, vrDes));
      vgo = Sim.vNorm(Sim.vSub(vDes, vel));
    } else {
      var epsTarget = -MU / (2 * rt);
      var vNeed = Math.sqrt(Math.max(0, 2 * (epsTarget + MU / r)));
      vgo = Math.max(0, vNeed - (snap.speed || 0));
    }
    // Remaining ascent losses, calibrated against flown ascent
    // integrals (polish27: Heavy Moon mass gravity ~1,011 m/s,
    // drag ~14 m/s, steering/turning ~788 m/s of 9,178 m/s thrust
    // delta-v; Falcon 9 default 1,045 / 39 / 850 of 9,285).
    // Losses scale with the speed fraction still to gain, not
    // vgo: early ascent gains mostly vertical speed while the
    // vgo vector barely shrinks, so a vgo-scaled model understated
    // the pad requirement by ~170-280 m/s and overstated it
    // mid-ascent (a false 229 m/s shortfall warning on the proven
    // Heavy flight). Gravity: relieved by centrifugal
    // acceleration as horizontal velocity builds and by altitude.
    // Drag: only in the lower atmosphere, and small — the old
    // 150 m/s term was ~10x the flown Heavy drag loss. Steering:
    // vehicle- and payload-dependent; a heavier ship burns longer
    // at lower acceleration and turns its velocity vector over a
    // longer arc (~5.6 m/s per tonne of flown capsule mass), and
    // the single-core Falcon 9 profile steers more than Heavy's.
    var alt = Math.max(0, snap.altitude || 0);
    var vhNow = typeof snap.vt === 'number' ? snap.vt : 0;
    var fracLeft = clamp(vgo / 8000, 0, 1);
    var speedNow = typeof snap.speed === 'number' ? snap.speed : 0;
    var fracSpeed = clamp((vCirc - speedNow) / vCirc, 0, 1);
    var gravityLoss = 1359 * Math.pow(fracSpeed, 0.7) *
      clamp(1 - 0.35 * Math.max(0, vhNow) / vCirc, 0.45, 1) *
      Math.exp(-alt / 6000);
    if (snap.phase === 'ascent-s2') gravityLoss *= 0.42;
    var dragLoss = alt < 60000
      ? 40 * (1 - alt / 60000) * fracLeft : 0;
    var payloadT = (typeof snap.dragonMassKg === 'number'
      ? snap.dragonMassKg : VEHICLE.dragonMassKg) / 1000;
    var steeringLoss = ((snap.vehicle === 'falcon-heavy' ? 8 : 210) +
      5.6 * payloadT) * fracSpeed;
    return vgo + gravityLoss + dragLoss + steeringLoss + planeChange;
  }

  // Two bodies share one pre-release velocity. Their relative speed
  // is prescribed by the mechanism model; momentum is conserved.
  function separationVelocities(v,axis,forwardMass,aftMass,relativeSpeed){
    if(!(forwardMass>0&&aftMass>0&&relativeSpeed>=0))throw Error('Invalid separation mass or speed');
    var total=forwardMass+aftMass,dir=Sim.vUnit(axis);
    return {forward:Sim.vAdd(v,Sim.vScale(dir,relativeSpeed*aftMass/total)),
      aft:Sim.vAdd(v,Sim.vScale(dir,-relativeSpeed*forwardMass/total)),
      inherited:v.slice(),forwardMass:forwardMass,aftMass:aftMass,relativeSpeed:relativeSpeed};
  }

  // Educational rigid-body touchdown screen, not a landing-leg dynamics
  // solver. The support polygon and COM height are explicitly provisional.
  // Four equally spaced feet on a flat plane form a square; the conservative
  // incircle is used because foot clocking and local relief are unverified.
  function assessTouchdown(state,model) {
    model=model||{};
    var radius=Number.isFinite(model.footRadiusM)&&model.footRadiusM>0?model.footRadiusM:9;
    var com=Number.isFinite(model.comHeightM)&&model.comHeightM>0?model.comHeightM:20;
    var up=Sim.vUnit(state.position),axis=Sim.vUnit(state.axis);
    var cos=clamp(Sim.vDot(up,axis),-1,1),tilt=Math.acos(cos);
    var normalSpeed=Sim.vDot(state.relativeVelocity,up);
    var lateral=Sim.vSub(state.relativeVelocity,Sim.vScale(up,normalSpeed));
    var lateralSpeed=Sim.vNorm(lateral),omega=Sim.vNorm(state.angularVelocityRadS);
    var margin=cos>0?radius/Math.sqrt(2)-com*Math.tan(tilt):null;
    var energy=0.5*state.massKg*Sim.vDot(state.relativeVelocity,state.relativeVelocity);
    var verticalEnergy=0.5*state.massKg*Math.min(0,normalSpeed)**2;
    var unstable=margin===null||margin<0;
    return {status:unstable?'outside-assumed-support':'within-assumed-support-unverified',
      tiltDeg:tilt/DEG,angularRateDegS:omega/DEG,verticalSpeedMps:normalSpeed,lateralSpeedMps:lateralSpeed,
      translationalEnergyJ:energy,verticalImpactEnergyJ:verticalEnergy,
      assumedFootRadiusM:radius,assumedComHeightM:com,conservativeSupportMarginM:margin,
      geometrySource:'provisional four-foot flat-plane model',surfaceSlopeVerified:false,
      individualLegContactVerified:false,dynamicSurvivalVerified:false};
  }

  // Local 6DOF contact solver advanced by the mission clock after touchdown.
  // The original GLB feet, stroke and mass distribution are provisional;
  // keep the first-contact trajectory reference separate from the local pose.
  function createFootContact(state,model) {
    model=model||{};
    function positive(x,fallback){return Number.isFinite(x)&&x>0?x:fallback;}
    var radius=positive(model.footRadiusM,9),com=positive(model.comHeightM,20);
    var k=positive(model.springNPerM,1200000),c=positive(model.dampingNsPerM,110000);
    var stroke=positive(model.strokeM,.5),mu=Number.isFinite(model.frictionCoefficient)?clamp(model.frictionCoefficient,0,2):.55;
    var up=Sim.vUnit(state.position),normal=Sim.vUnit(state.surfaceNormal||up);
    var gravity=Sim.vScale(up,-Sim.gravityAtAltitude(EARTH,Math.max(0,altitudeOf(state.position))));
    var q=Sim.quatNormalize(state.quaternion),mass=state.massKg;
    var feet=Array.from({length:4},function(_,i){var a=i*Math.PI/2;return [-com,radius*Math.cos(a),radius*Math.sin(a)];});
    // Anchor earliest hypothetical foot to tangent plane, diagnostic only.
    var offset=-Math.min.apply(null,feet.map(function(f){return Sim.vDot(Sim.quatRotate(q,f),normal);}));
    var body=Sim.createRigidBody({mass:mass,position:Sim.vScale(normal,offset),velocity:state.relativeVelocity,
      quaternion:q,angularVelocity:state.angularVelocityRadS,inertia:boosterInertia(mass)});
    var stats=feet.map(function(_,i){return {leg:i+1,firstContactS:null,peakCompressionM:0,peakNormalLoadN:0,peakFrictionN:0,strokeExceeded:false};});
    var initialGaps=feet.map(function(f){return Math.max(0,Sim.vDot(Sim.vAdd(body.position,Sim.quatRotate(q,f)),normal));});
    var dt=.002,duration=2,maxTilt=0,maxLoad=0,everContact=false,maxActive=0,stopReason=null;
    var step=0,acc=0;
    var frame=localFrame(state.position);
    function enu(v){return [Sim.vDot(v,frame.east),Sim.vDot(v,frame.north),Sim.vDot(v,frame.up)];}
    function base(){return Sim.vSub(body.position,Sim.quatRotate(body.quaternion,[com,0,0]));}
    var initialBase=base();
    var initialPosition=state.position.slice();
    function finished(){return !!stopReason||step>=duration/dt;}
    function advance(seconds){
      if(!(seconds>0)||finished())return;
      acc+=seconds;
      while(acc+1e-10>=dt&&!finished()){
      acc=Math.max(0,acc-dt);
      var force=[0,0,0],torque=[0,0,0],active=0,omega=Sim.quatRotate(body.quaternion,body.angularVelocity);
      feet.forEach(function(foot,i){
        var r=Sim.quatRotate(body.quaternion,foot),point=Sim.vAdd(body.position,r);
        var gap=Sim.vDot(point,normal),compression=Math.max(0,-gap);
        var vel=Sim.vAdd(body.velocity,Sim.vCross(omega,r)),vn=Sim.vDot(vel,normal);
        if(gap>1e-8)return;
        var record=stats[i];
        if(compression>stroke)record.strokeExceeded=true;
        var fn=Math.max(0,k*compression-c*vn);
        if(fn<=0)return;
        active++;everContact=true;
        var tangent=Sim.vSub(vel,Sim.vScale(normal,vn)),speed=Sim.vNorm(tangent);
        var ft=Math.min(mu*fn,mu*fn*speed/.1);
        var f=Sim.vAdd(Sim.vScale(normal,fn),Sim.vScale(Sim.vUnit(tangent),-ft));
        force=Sim.vAdd(force,f);torque=Sim.vAdd(torque,Sim.vCross(r,f));
        if(record.firstContactS===null)record.firstContactS=step*dt;
        record.peakCompressionM=Math.max(record.peakCompressionM,compression);
        record.peakNormalLoadN=Math.max(record.peakNormalLoadN,fn);
        record.peakFrictionN=Math.max(record.peakFrictionN,ft);
      });
      maxActive=Math.max(maxActive,active);maxLoad=Math.max(maxLoad,Sim.vDot(force,normal));
      var tilt=Math.acos(clamp(Sim.vDot(Sim.quatRotate(body.quaternion,[1,0,0]),up),-1,1))/DEG;
      maxTilt=Math.max(maxTilt,tilt);
      if(stats.some(function(x){return x.strokeExceeded;})){stopReason='assumed-stroke-exceeded';break;}
      if(tilt>=60){stopReason='large-tilt-model-limit';break;}
      Sim.stepRigidBody(body,dt,{gravityAccel:gravity,forceWorld:force,torqueBody:Sim.quatRotate(Sim.quatConjugate(body.quaternion),torque)});
      step++;
      if(!body.position.concat(body.velocity,body.quaternion,body.angularVelocity).every(Number.isFinite)){stopReason='numerical-limit';break;}
      }
    }
    function report(){return {status:stopReason||(!finished()?'integrating-contact':everContact?'modeled-loads-unverified':'no-foot-load-in-window'),elapsedS:step*dt,
      initialFootGapsM:initialGaps.slice(),legs:stats.map(function(x){return Object.assign({},x);}),maxSimultaneousLoadedFeet:maxActive,peakCombinedNormalLoadN:maxLoad,
      peakTiltDeg:maxTilt,finalSpeedMps:Sim.vNorm(body.velocity),finalAngularRateDegS:Sim.vNorm(body.angularVelocity)/DEG,
      assumedSurfaceSlopeDeg:Math.acos(clamp(Sim.vDot(normal,up),-1,1))/DEG,
      assumedSpringNPerM:k,assumedDampingNsPerM:c,assumedStrokeM:stroke,assumedFrictionCoefficient:mu,
      diagnosticOnly:true,individualGeometryVerified:false,dynamicSurvivalVerified:false};}
    function pose(){
      if(stopReason==='numerical-limit')return null;
      var axis=Sim.quatRotate(body.quaternion,[1,0,0]);
      var omega=Sim.quatRotate(body.quaternion,body.angularVelocity);
      var baseVelocity=Sim.vSub(body.velocity,Sim.vCross(omega,Sim.vScale(axis,com)));
      return {elapsedS:step*dt,active:!finished(),baseOffsetENU:enu(Sim.vSub(base(),initialBase)),
        axisENU:enu(axis),bodyYENU:enu(Sim.quatRotate(body.quaternion,[0,1,0])),bodyZENU:enu(Sim.quatRotate(body.quaternion,[0,0,1])),
        relativeVelocityENU:enu(baseVelocity),comVelocityENU:enu(body.velocity),angularRateDegS:Sim.vNorm(body.angularVelocity)/DEG,
        status:report().status,provisional:true};
    }
    function worldState(seconds,referencePosition){
      var local=pose();if(!local)return null;
      var spin=OMEGA*seconds,cs=Math.cos(spin),sn=Math.sin(spin);
      function rotate(v){return [cs*v[0]-sn*v[1],sn*v[0]+cs*v[1],v[2]];}
      var offset=rotate(Sim.vSub(base(),initialBase));
      var reference=referencePosition||rotate(initialPosition);
      var p=Sim.vAdd(reference,offset);
      // When the bounded contact model stops, the stored motion remains a
      // terminal sample; its velocity is not extrapolated past that window.
      var relative=rotate(Sim.vSub(body.velocity,Sim.vCross(Sim.quatRotate(body.quaternion,body.angularVelocity),Sim.quatRotate(body.quaternion,[com,0,0]))));
      var q=Sim.quatNormalize(Sim.quatMultiply(Sim.quatFromAxisAngle([0,0,1],spin),body.quaternion));
      var velocity=Sim.vAdd(relative,[-OMEGA*p[1],OMEGA*p[0],0]);
      return {positionM:p,velocityMps:velocity,relativeVelocityMps:relative,quaternion:q,
        angularVelocityBodyRadS:body.angularVelocity.slice(),referencePositionM:reference.slice(),offsetM:offset,
        altitudeM:altitudeOf(p),speedRelativeMps:Sim.vNorm(relative),sampleElapsedS:local.elapsedS,
        active:local.active,terminalSample:!local.active,provisional:true};
    }
    return {advance:advance,report:report,pose:pose,worldState:worldState,get done(){return finished();}};
  }
  function simulateFootLoads(state,model){
    var session=createFootContact(state,model);
    session.advance(2);return session.report();
  }

  /* ---------------- mission ---------------- */
  function createMission(options) {
    var opts = Object.assign({}, DEFAULTS, options || {});
    // Use the same geographic grid sampler as the Dragon solver; resolve
    // lazily because browsers load the Falcon script before Dragon.
    var surface=opts.surface||null;
    var geoApi=(surface||opts.weather?.enabled)?(typeof module!=='undefined'&&module.exports?require('./universe-dragon-return.js'):globalThis.UniverseDragonReturn):null;
    var weather=opts.weather?.enabled&&geoApi?.createAtmosphericWeather?geoApi.createAtmosphericWeather(Object.assign({},opts.weather,{rotationRateRadS:OMEGA,frame:surface?.frame?Object.assign({},surface.frame,{rotationRateRadS:OMEGA,referenceElevationM:surface.referenceElevationM}):null})):null;
    function weatherAt(pos,at){return weather?weather.sample(pos,at):null;}
    function airState(pos,vel,at){var ground=airRelativeVelocity(pos,vel),w=weatherAt(pos,at);return {ground:ground,relative:w?Sim.vSub(ground,w.windMps):ground,weather:w};}
    function missionPressure(pos,vel,at){if(!weather)return dynamicPressure(pos,vel);var a=airState(pos,vel,at),speed=Sim.vNorm(a.relative);return .5*Sim.airDensity(EARTH,Math.max(0,altitudeOf(pos)))*a.weather.densityMultiplier*speed*speed;}
    var geoFrame=surface&&surface.frame?Object.assign({},surface.frame,{rotationRateRadS:OMEGA}):null;
    function sampleTerrain(pos,at){
      var geo=geoApi&&geoApi.projectedGeography(pos,at,geoFrame);
      var elevation=geoApi&&surface?geoApi.terrainAt(surface.dem,geo):null;
      return {geo:geo||null,elevationM:elevation};
    }
    var origin=sampleTerrain(sitePositionAt(0,0),0);
    var datum=Number.isFinite(surface?.referenceElevationM)?surface.referenceElevationM:(origin.elevationM??0);
    function ground(pos,at){
      var sample=sampleTerrain(pos,at);
      sample.heightM=sample.elevationM===null?0:sample.elevationM-datum;
      sample.clearanceM=altitudeOf(pos)-sample.heightM;
      return sample;
    }
    // Grid-scale slope, NOT a pad/foot-scale measurement.
    function coarseNormal(pos,at){
      if(!surface?.dem||!Number.isFinite(surface.dem.spacingDegrees)||surface.dem.spacingDegrees<=0)return null;
      var f=localFrame(pos),delta=Math.max(1000,surface.dem.spacingDegrees*DEG*R_EARTH*.5);
      function gradient(dir){
        var a=sampleTerrain(Sim.vAdd(pos,Sim.vScale(dir,delta)),at).elevationM;
        var b=sampleTerrain(Sim.vSub(pos,Sim.vScale(dir,delta)),at).elevationM;
        return a===null||b===null?null:(a-b)/(2*delta);
      }
      var e=gradient(f.east),n=gradient(f.north);
      if(e===null||n===null)return null;
      return Sim.vUnit(Sim.vSub(Sim.vSub(f.up,Sim.vScale(f.east,e)),Sim.vScale(f.north,n)));
    }
    function targetGroundPosition(at,downrange,hat0){
      var p=hat0?sitePositionFromHat(at,hat0):sitePositionAt(at,downrange);
      return Sim.vScale(p,(R_EARTH+ground(p,at).heightM)/R_EARTH);
    }
    var targetRadius = R_EARTH + opts.targetAltitudeM;
    var vCircTarget = Sim.circularVelocity(MU, targetRadius);
    var targetEnergy = -MU / (2 * targetRadius);

    var t = 0;
    var events = [];
    var phase = 'prelaunch';        // main vehicle phase
    var boosterPhase = 'attached';  // booster phase
    var contactSession=null,contactNormalSource=null,contactEpoch=null;
    var done = false;
    var aborted = false, escape = null;
    // The same solver runs locally, in the primary worker and during replay.
    const jets=globalThis.UniverseDraco||(typeof require==='function'?require('./universe-draco.js'):null);

    var main = {
      actualThrustN:0, massFlowKgS:0, feltG:1, forceSource:'pad support',
      pos: sitePositionAt(0, 0),
      vel: [0, ROTATION_CREDIT_MPS, 0],
      pitch: Math.PI / 2,           // thrust axis above local horizontal
      throttle: 0,                  // actual (ramped) throttle 0..1
      q: 0, qRate: 0
    };
    var booster = {
      pos: main.pos.slice(), vel: main.vel.slice(),
      pitch: Math.PI / 2, throttle: 0, q: 0,
      propellantKg: VEHICLE.stage1.propellantKg,
      touchdownVelocity: null, touchdownDownrangeErrorM: null
    };
    var s1Prop = VEHICLE.stage1.propellantKg; // centre core (legacy booster)
    var s2Prop = VEHICLE.stage2.propellantKg;

    /* ---- Falcon Heavy state ----
     * vehicle is switchable pre-launch via command({vehicle}); the
     * centre core reuses every legacy booster variable above, the side
     * boosters carry their own state objects. sideProp is per side
     * core (the two sides burn symmetrically while attached, then each
     * core's propellantKg is authoritative). */
    var vehicle = opts.vehicle === 'falcon-heavy' ? 'falcon-heavy' : 'falcon9';
    function isHeavy() { return vehicle === 'falcon-heavy'; }
    var sideProp = VEHICLE.stage1.propellantKg;
    var sidesAttached = false;
    var sideSepTime = null;
    var forceSideSep = false, forceCentreMeco = false;
    var centreThrottle = 0, sideThrottle = 0;
    var lastMdotSide = 0, lastMdotCentre = 0;
    // Centre landing site: Falcon 9 uses opts.landingSiteDownrangeM as
    // before. Heavy defaults to an auto-stationed droneship (null until
    // centre separation predicts the touchdown point) unless the user
    // explicitly set a site in options or by command.
    // A site of exactly 0 is the Falcon 9 RTLS default and also what
    // runMission's merged defaults carry, so in Heavy it means "auto
    // droneship" unless set by command after creation.
    var centreSiteExplicit = !!(options &&
      Object.prototype.hasOwnProperty.call(options, 'landingSiteDownrangeM') &&
      options.landingSiteDownrangeM !== 0);
    var centreSiteDownrangeM = (isHeavy() && !centreSiteExplicit)
      ? null : opts.landingSiteDownrangeM;
    var centreSiteHat0 = Number.isFinite(centreSiteDownrangeM)
      ? siteHat0FromDownrange(centreSiteDownrangeM) : null;
    var centreRecoveryMode = null; // set by refreshCentreRecoveryMode()
    function refreshCentreRecoveryMode() {
      if (!isHeavy()) {
        centreRecoveryMode = Number.isFinite(centreSiteDownrangeM) &&
          Math.abs(centreSiteDownrangeM) > 50000 ? 'droneship' : 'rtls';
      } else if (boosterPhase === 'expendable') {
        centreRecoveryMode = 'expendable';
      } else if (centreSiteExplicit && Number.isFinite(centreSiteDownrangeM)) {
        centreRecoveryMode = Math.abs(centreSiteDownrangeM) > 50000
          ? 'droneship' : 'rtls';
      } else if (boosterPhase === 'attached') {
        // Predicted from the reserve the centre will hold at MECO;
        // confirmed against actual propellant at separation, then held.
        var expectedKg = Math.min(s1Prop, opts.stage1ReserveKg);
        centreRecoveryMode = expectedKg >= HEAVY.centreRecoveryMinPropellantKg
          ? 'droneship' : 'expendable';
      }
      return centreRecoveryMode;
    }
    // Per-booster asymmetry: no two cores are copy-paste. Each side
    // booster has its own separation impulse (aft + crossrange),
    // initial attitude offset, drag coefficient, guidance gains,
    // flip rate and burn throttles, so their trajectories, attitudes
    // and throttle histories diverge measurably while staying
    // near-synchronized. Values are simulator calibrations.
    var SIDE_CORE_ASYMMETRY = {
      'side-left': { sepAftImpulseMps: 0.8, sepNorthImpulseMps: -0.35,
        attitudeOffsetDeg: -1.5, cd: 1.48, gridGain: 0.55,
        flipSlewDegS: 7.5, boostbackThrottle: 0.97, entryThrottle: 0.96 },
      'side-right': { sepAftImpulseMps: 1.15, sepNorthImpulseMps: 0.30,
        attitudeOffsetDeg: 1.2, cd: 1.52, gridGain: 0.65,
        flipSlewDegS: 8.5, boostbackThrottle: 1.0, entryThrottle: 1.0 }
    };
    function makeSideCore(id) {
      return {
        asymmetry: SIDE_CORE_ASYMMETRY[id],
        id: id, phase: 'attached',
        pos: main.pos.slice(), vel: main.vel.slice(),
        pitch: Math.PI / 2, desiredPitch: Math.PI / 2,
        throttle: 0, q: 0,
        propellantKg: VEHICLE.stage1.propellantKg,
        landingSiteDownrangeM: HEAVY.sideLandingSiteDownrangeM[id],
        sepTime: null, boostbackIgnited: false, entryIgnited: false,
        landingIgnited: false, failureReason: null, returnShortfall: null,
        returnFloorKg: null, correctionDvMps: 0, correctionStartVt: null,
        correctionDvNorthMps: 0, correctionStartVn: null,
        impactCache: { t: -1, errorM: null, tGoS: null },
        touchdownSpeed: null, touchdownVelocity: null,
        touchdownDownrangeErrorM: null, touchdownMissM: null,
        thermalRemaining: 1, heatLoadJm2: 0, peakHeatWm2: 0,
        predictCache: { t: -1, alt: null, timeToIgnite: null },
        actualThrustN: 0, massFlowKgS: 0, feltG: 1
      };
    }
    var sideCores = [];
    function initSideCores() {
      sideCores = isHeavy()
        ? [makeSideCore('side-left'), makeSideCore('side-right')] : [];
      sidesAttached = isHeavy();
      sideProp = VEHICLE.stage1.propellantKg;
      sideSepTime = null;
      forceSideSep = false; forceCentreMeco = false;
    }
    initSideCores();
    refreshCentreRecoveryMode();
    var dragonSeparated = false, spentUpper = null;
    var secoTime = null, sepTime = null, mecoTime = null;
    var secoSuccess = null, secoFailureReason = null;
    var s2ThrustDvMps = 0, s2UsefulDvMps = 0, s2StartVelocity = null, s2StartTime = null;
    var ascentThrustDvMps = 0; // integral of thrust accel, whole ascent
    var boostbackIgnited = false, entryIgnited = false, landingIgnited = false;
    var maxQ = { q: 0, t: 0, altitude: 0, velocity: 0 };
    var maxQEmitted = false;
    var prevQ = 0;

    /* ---- live user-command state (Package 1) ---- */
    var guidanceMode = opts.guidance === 'manual' ? 'manual' : 'autopilot';
    var manualPitchDeg = opts.manualPitchDeg;   // deg from vertical, null = hold
    var manualThrottle = opts.manualThrottle;   // 0..1, null = hold
    var manualYawDeg = opts.manualYawDeg || 0;  // deg out of plane, manual only
    var manualRollDeg = opts.manualRollDeg || 0;// deg about thrust axis, manual only
    var throttleOverride = null;                // autopilot throttle override
    var burnEnabled = true;                     // main-stack burn start/stop
    var lastMdotS1 = 0;                         // kg/s, for cue timing estimates
    var lastIgniteAltM = null;                  // booster landing-burn ignition altitude
    var commandWarnings = [];                   // {t, text}, capped; surfaced in snapshot
    var controlBooster = 'centre';              // booster the user flies in manual return
    var controlBoosterExplicit = false;         // user named a booster to fly
    function manualFor(id) {
      return guidanceMode === 'manual' && controlBooster === id;
    }

    function warn(text) {
      commandWarnings.push({ t: t, text: text });
      if (commandWarnings.length > 20) commandWarnings.shift();
    }

    /* ---- booster 6DOF attitude + heating state (Package 3) ---- */
    var boosterBody = null; // Sim rigid body — attitude only; translation
    var boosterAtt = {       // stays in integrate(), as before.
      quaternion: [0, 0, 0, 1], angularVelocity: [0, 0, 0],
      alphaDeg: 0, betaDeg: 0, tumble: false, controlSaturated: false,
      desiredPitchDeg: 90, attitudeErrorDeg: 0, gimbalDeg: 0
    };
    var boosterThermal = {
      heatWm2: 0, peakHeatWm2: 0, heatLoadJm2: 0,
      temperatureK: 290, peakTemperatureK: 290,
      damage: 0, thermalRemaining: 1, hotSeconds: 0, damageRate: 0
    };
    var boosterFailureReason = null;
    var boosterTumbleTimerS = 0;
    var boosterReturnShortfall = null; // boostback propellant shortfall, if any
    var boosterReturnFloorKg = null; // entry+landing floor, sized at sep
    var boosterCorrectionDvMps = 0, boosterCorrectionStartVt = null;
    var boosterCorrectionDvNorthMps = 0, boosterCorrectionStartVn = null;
    var boosterDesiredYawDeg = 0; // guidance yaw toward north, slew-limited
    var boosterLandingDirLag = null; // lagged landing thrust direction
    var boosterImpactCache = { t: -1, errorM: null, tGoS: null };
    var boosterGridBiasMps = 0, boosterGridBiasNorthMps = 0, boosterDescentPredictT = -1;
    var boosterDescentCorrDvMps = 0, boosterDescentCorrStartVt = null;
    var boosterDescentCorrDvNorthMps = 0, boosterDescentCorrStartVn = null;
    // Droneship entry-burn cutoff speed: 900 m/s sheds enough
    // downrange velocity for the grid fins and landing burn to
    // place the core on the ship across the reserve matrix (the
    // old 1000 m/s arrived with more horizontal speed than the
    // landing burn could kill at the site). Adjusted in flight
    // by predicted touchdown error, bounded 750-1350 m/s.
    var boosterEntryCutoffMps = 900, boosterEntryPredictT = -1;
    var boosterLandingEngines = null; // latched at landing ignition
    var boosterEntryUpBlend = 0; // 0 = fully retrograde (droneship)
    var prevDesiredQuat = null, prevDesiredOmega = [0, 0, 0];
    var lastPredictT = -1, lastIgniteAltPredictM = null;
    var lastTimeToIgniteS = null; // drag-only sim: seconds to ignition
    var boosterDesiredPitch = Math.PI / 2; // slew-limited desired pitch (rad)

    // Rotation taking body +X (thrust axis) onto a world direction.
    function quatFromThrustDir(dir) {
      var c = clamp(Sim.vDot([1, 0, 0], dir), -1, 1);
      if (c > 0.999999) return [0, 0, 0, 1];
      if (c < -0.999999) return Sim.quatFromAxisAngle([0, 0, 1], Math.PI);
      return Sim.quatFromAxisAngle(
        Sim.vUnit(Sim.vCross([1, 0, 0], dir)), Math.acos(c));
    }
    function desiredBoosterQuat(desiredPitch, frame, yawDeg, rollDeg) {
      var dir=Sim.vUnit(dirOfPitch(desiredPitch, frame));
      var q = quatFromThrustDir(dir);
      if (rollDeg) {
        q = Sim.quatMultiply(q, Sim.quatFromAxisAngle([1, 0, 0], rollDeg * DEG));
      }
      if (yawDeg) {
        // Rotate toward local north, perpendicular to the radial/east plane.
        // The old global-Z axis only changed in-plane pitch on equatorial flights.
        var yawAxis=Sim.vUnit(Sim.vCross(dir,frame.north));
        q = Sim.quatMultiply(Sim.quatFromAxisAngle(yawAxis, yawDeg * DEG), q);
      }
      return Sim.quatNormalize(q);
    }
    function quatAngleAxis(q) {
      if (q[3] < 0) q = [-q[0], -q[1], -q[2], -q[3]]; // shortest arc, no unwinding
      var w = clamp(q[3], -1, 1);
      var angle = 2 * Math.acos(w);
      var s = Math.sqrt(Math.max(0, 1 - w * w));
      if (s < 1e-9) return { axis: [1, 0, 0], angle: 0 };
      return { axis: [q[0] / s, q[1] / s, q[2] / s], angle: angle };
    }

    /* Live command API. Every field is optional; unknown fields are
     * ignored. Inputs are clamped to finite ranges and recorded, never
     * refused: a command the physics cannot afford warns (via the
     * snapshot delta-v shortfall) and the flight proceeds. Returns a
     * receipt {applied, warnings} for the UI / tests. */
    function command(cmd) {
      var applied = {};
      var notes = [];
      if (!cmd || typeof cmd !== 'object') return { applied: applied, warnings: notes };
      if (cmd.vehicle === 'falcon9' || cmd.vehicle === 'falcon-heavy') {
        if (phase === 'prelaunch') {
          // Pre-launch vehicle switch: fresh cores, full propellant,
          // throttle back to zero; the pad clock keeps running.
          vehicle = cmd.vehicle;
          opts.vehicle = vehicle;
          s1Prop = VEHICLE.stage1.propellantKg;
          s2Prop = VEHICLE.stage2.propellantKg;
          main.throttle = 0; centreThrottle = 0; sideThrottle = 0;
          booster.propellantKg = s1Prop; booster.throttle = 0;
          if (isHeavy() && !centreSiteExplicit) { centreSiteDownrangeM = null; centreSiteHat0 = null; }
          if (!isHeavy() && !centreSiteExplicit) {
            centreSiteDownrangeM = opts.landingSiteDownrangeM;
            centreSiteHat0 = siteHat0FromDownrange(centreSiteDownrangeM);
          }
          initSideCores();
          refreshCentreRecoveryMode();
          applied.vehicle = vehicle;
        } else {
          notes.push('Vehicle switch ignored — only available before launch (phase ' + phase + ')');
        }
      }
      if (cmd.controlBooster === 'side-left' ||
          cmd.controlBooster === 'centre' ||
          cmd.controlBooster === 'side-right') {
        controlBooster = cmd.controlBooster;
        controlBoosterExplicit = true;
        applied.controlBooster = controlBooster;
        if (!isHeavy() && controlBooster !== 'centre') {
          notes.push('Falcon 9 has one booster — controlBooster ' +
            controlBooster + ' has no core to fly; centre remains guided.');
        }
      }
      if (cmd.guidance === 'manual' || cmd.guidance === 'autopilot') {
        if (cmd.guidance !== guidanceMode) {
          guidanceMode = cmd.guidance;
          if (guidanceMode === 'manual') {
            // Hold current attitude and throttle until the user moves them.
            if (manualPitchDeg === null || manualPitchDeg === undefined) {
              manualPitchDeg = (Math.PI / 2 - main.pitch) / DEG;
            }
            if (manualThrottle === null || manualThrottle === undefined) {
              manualThrottle = main.throttle;
            }
          }
        }
        applied.guidance = guidanceMode;
      }
      if (typeof cmd.pitchDeg === 'number' && isFinite(cmd.pitchDeg)) {
        manualPitchDeg = clamp(cmd.pitchDeg, -30, 120);
        applied.pitchDeg = manualPitchDeg;
      }
      if (typeof cmd.yawDeg === 'number' && isFinite(cmd.yawDeg)) {
        manualYawDeg = clamp(cmd.yawDeg, -90, 90);
        applied.yawDeg = manualYawDeg;
        if (guidanceMode !== 'manual') {
          notes.push('Yaw offset is manual-mode only — autopilot holds the flight plane.');
        }
      }
      if (typeof cmd.rollDeg === 'number' && isFinite(cmd.rollDeg)) {
        manualRollDeg = clamp(cmd.rollDeg, -180, 180);
        applied.rollDeg = manualRollDeg;
        if (guidanceMode !== 'manual') {
          notes.push('Roll offset is manual-mode only — autopilot holds the flight plane.');
        }
      }
      if (typeof cmd.throttle === 'number' && isFinite(cmd.throttle)) {
        manualThrottle = clamp(cmd.throttle, 0, 1);
        applied.throttle = manualThrottle;
      }
      if (cmd.throttleOverride === null) {
        throttleOverride = null;
        applied.throttleOverride = null;
      } else if (typeof cmd.throttleOverride === 'number' &&
                 isFinite(cmd.throttleOverride)) {
        throttleOverride = clamp(cmd.throttleOverride, 0, 1);
        applied.throttleOverride = throttleOverride;
      }
      if (typeof cmd.burn === 'boolean') {
        burnEnabled = cmd.burn;
        applied.burn = burnEnabled;
      }
      if (cmd.stage) {
        if (phase === 'ascent-s1' && isHeavy() && sidesAttached) {
          // Heavy, first stage command: separate the side boosters now,
          // with whatever propellant they hold for their return.
          forceSideSep = true;
          applied.stage = true;
          notes.push('Side-booster separation commanded.');
        } else if (phase === 'ascent-s1' && isHeavy()) {
          // Heavy, second stage command: centre MECO now; the centre
          // core keeps its remaining propellant for recovery.
          forceCentreMeco = true;
          applied.stage = true;
          notes.push('Centre MECO commanded.');
        } else if (phase === 'ascent-s1') {
          // Force MECO on the next step: burn down to the reserve now.
          s1Prop = Math.min(s1Prop, opts.stage1ReserveKg);
          applied.stage = true;
        } else if (phase === 'ascent-s2') {
          /* batch96 manual SECO: user cuts S2, separation physics decides */
          phase = 'orbit'; secoTime = t; secoSuccess = false; main.throttle = 0;
          applied.stage = true;
          notes.push('Manual SECO commanded — Dragon separation follows if orbit allows.');
        } else if (phase === 'orbit' && !dragonSeparated) {
          secoTime = Math.min(secoTime, t - opts.dragonSepDelayS); /* batch96 separate now */
          applied.stage = true;
          notes.push('Dragon separation commanded.');
        } else {
          notes.push('Stage command ignored — not in first-stage ascent (phase ' + phase + ')');
        }
      }
      if (typeof cmd.targetAltitudeM === 'number' && isFinite(cmd.targetAltitudeM)) {
        opts.targetAltitudeM = clamp(cmd.targetAltitudeM, 100000, 100000000);
        targetRadius = R_EARTH + opts.targetAltitudeM;
        vCircTarget = Sim.circularVelocity(MU, targetRadius);
        targetEnergy = -MU / (2 * targetRadius);
        applied.targetAltitudeM = opts.targetAltitudeM;
      }
      if (typeof cmd.targetInclinationDeg === 'number' &&
          isFinite(cmd.targetInclinationDeg)) {
        opts.targetInclinationDeg = clamp(cmd.targetInclinationDeg, 0, 180);
        applied.targetInclinationDeg = opts.targetInclinationDeg;
        var flownInc = flownInclinationDeg(opts.targetInclinationDeg);
        if (Math.abs(flownInc - opts.targetInclinationDeg) > 0.01) {
          notes.push('Inclination ' + opts.targetInclinationDeg +
            '° cannot be reached directly from LC-39A latitude ' +
            LAUNCH_LAT_DEG + '°; flying azimuth ' +
            launchAzimuthDeg(opts.targetInclinationDeg).toFixed(1) +
            '° to ' + flownInc.toFixed(1) +
            '° and charging the remainder as plane-change delta-v.');
        } else {
          notes.push('Inclination ' + opts.targetInclinationDeg +
            '° flown by launch azimuth ' +
            launchAzimuthDeg(opts.targetInclinationDeg).toFixed(1) +
            '° from LC-39A.');
        }
      }
      if(Number.isFinite(cmd.dragonFuelKg)&&!escape)opts.dragonFuelKg=Math.max(0,cmd.dragonFuelKg);
      if (!escape && typeof cmd.dragonMassKg === 'number' && isFinite(cmd.dragonMassKg)) {
        opts.dragonMassKg = clamp(cmd.dragonMassKg, 1000,
          isHeavy() ? 100000 : 50000);
        applied.dragonMassKg = opts.dragonMassKg;
      }
      if (typeof cmd.stage1ReserveKg === 'number' && isFinite(cmd.stage1ReserveKg)) {
        opts.stage1ReserveKg = clamp(cmd.stage1ReserveKg, 0, VEHICLE.stage1.propellantKg);
        applied.stage1ReserveKg = opts.stage1ReserveKg;
      }
      if (cmd.landingSiteDownrangeM===null){opts.landingSiteDownrangeM=null;centreSiteDownrangeM=null;centreSiteHat0=null;centreSiteExplicit=true;applied.landingSiteDownrangeM=null;}
      if (typeof cmd.landingSiteDownrangeM === 'number' &&
          isFinite(cmd.landingSiteDownrangeM)) {
        opts.landingSiteDownrangeM = clamp(cmd.landingSiteDownrangeM, -1000000, 1000000);
        centreSiteDownrangeM = opts.landingSiteDownrangeM;
        centreSiteHat0 = siteHat0FromDownrange(centreSiteDownrangeM);
        centreSiteExplicit = true;
        applied.landingSiteDownrangeM = opts.landingSiteDownrangeM;
      }
      if (typeof cmd.landingSiteRadiusM === 'number' &&
          isFinite(cmd.landingSiteRadiusM)) {
        opts.landingSiteRadiusM = clamp(cmd.landingSiteRadiusM, 1, 100000);
        applied.landingSiteRadiusM = opts.landingSiteRadiusM;
      }
      if(cmd.abort&&escape)return {applied:applied,warnings:['Escape already commanded.']};
      if(cmd.abort&&cmd.dragonEscape&&jets&&!dragonSeparated&&
         (opts.spacecraftId||'crew-dragon')==='crew-dragon'&&
         ['prelaunch','ascent-s1','sep-coast','ses-coast','ascent-s2'].includes(phase)){
        const onPad=phase==='prelaunch';
        aborted=true;burnEnabled=false;main.throttle=0;booster.throttle=0;
        const tank=Math.min(opts.dragonMassKg,Math.max(0,opts.dragonFuelKg??jets.CAPACITY));
        const stackMass=mainMass()-opts.dragonMassKg;
        escape={mode:'off',power:0,initialKg:tank,fuelKg:tank,spentKg:0,elapsed:0,
          onPad,stackMass,thrustN:0};
        if(boosterPhase==='attached'){
          booster.pos=main.pos.slice();booster.vel=main.vel.slice();booster.pitch=main.pitch;
          boosterPhase='aborted';
        }
        for(const c of sideCores)if(c.phase==='attached')c.phase='aborted';
        if(onPad)main.pitch=Math.PI/2;
        phase='dragon-escape';applied.abort=true;applied.dragonEscape=true;
        emit('dragon-escape',main.pos,main.vel,{onPad});
        return {applied:applied,warnings:notes};
      }
      if (cmd.abort) {
        aborted = true;
        burnEnabled = false;
        main.throttle = 0;
        if (phase === 'prelaunch') {
          phase = 'aborted'; boosterPhase = 'aborted'; done = true;
        } else if (cmd.dragonReturn && !dragonSeparated &&
            (phase === 'orbit' || phase === 'ascent-s2' || phase === 'ses-coast')) {
          /* deep-local-38: Dragon return commanded above the atmosphere
             after SECO failed (periapsis below ground). The uncommanded
             path keeps Dragon attached on an impact trajectory and the
             stack crashes; a commanded return is a real abort — Dragon
             separates from stage 2 now, handoff arms Earth return, and
             entry/chute physics decides survival. */
          var axisR = dirOfPitchPlane(main.pitch, derived(main.pos, main.vel).frame);
          var discardedR = VEHICLE.stage2.dryMassKg + s2Prop;
          var releaseR = separationVelocities(main.vel, axisR, opts.dragonMassKg, discardedR, 0.5);
          main.vel = releaseR.forward;
          spentUpper = { pos: main.pos.slice(), vel: releaseR.aft.slice(), mass: discardedR, propellantKg: s2Prop };
          dragonSeparated = true; phase = 'dragon-coast'; secoTime = t; secoSuccess = false;
          emit('dragonsep', main.pos, main.vel, { separation: releaseR, abortReturn: true });
          notes.push('Dragon return commanded — Dragon separated from stage 2; entry and parachutes follow physics.');
        } else if (phase === 'orbit' || phase === 'dragon-coast') {
          /* batch95 abort in orbit: flag only — Dragon separation,
             handoff and return proceed; never a dead-end phase */
        } else if (phase === 'ascent-s2') {
          phase = 'orbit'; secoTime = t; secoSuccess = false; /* batch95 abort = manual SECO, separation physics decides */
        } else if (phase !== 'aborted') {
          phase = 'aborted';
        }
        applied.abort = true;
        notes.push('Abort commanded — thrust cut; the vehicle falls ballistically.');
      }
      notes.forEach(function (n) { warn(n); });
      return { applied: applied, warnings: notes };
    }

    function mainMass() {
      if(escape)return opts.dragonMassKg-escape.spentKg;
      var m = opts.dragonMassKg + (dragonSeparated ? 0 : VEHICLE.stage2.dryMassKg + s2Prop);
      if (boosterPhase === 'attached') m += VEHICLE.stage1.dryMassKg + s1Prop;
      if (isHeavy() && sidesAttached) {
        m += 2 * (VEHICLE.stage1.dryMassKg + sideProp);
      }
      return m;
    }
    function emit(type, pos, vel, extra) {
      var ev = {
        type: type, t: t,
        altitude: altitudeOf(pos),
        velocity: Sim.vNorm(vel)
      };
      if (extra) Object.assign(ev, extra);
      events.push(ev);
      return ev;
    }
    function derived(pos, vel, at=t) {
      var frame = localFrame(pos),a=airState(pos,vel,at);
      var vRel = a.relative;
      return {
        frame: frame, altitude: altitudeOf(pos),
        vr: Sim.vDot(vel, frame.up), vt: Sim.vDot(vel, frame.east),
        vn: Sim.vDot(vel, frame.north),
        vrRel: Sim.vDot(a.ground, frame.up), vtRel: Sim.vDot(a.ground, frame.east),
        vnRel: Sim.vDot(a.ground, frame.north),
        vrAir:Sim.vDot(vRel,frame.up),vtAir:Sim.vDot(vRel,frame.east),groundSpeed:Sim.vNorm(a.ground),weather:a.weather,
        speedRel: Sim.vNorm(vRel), vRel: vRel,
        angle: Math.atan2(pos[1], pos[0])
      };
    }
    function pitchOfDir(dir, frame) {
      return Math.atan2(Sim.vDot(dir, frame.up), Sim.vDot(dir, frame.east));
    }
    function dirOfPitch(pitch, frame) {
      return Sim.vAdd(Sim.vScale(frame.east, Math.cos(pitch)),
                      Sim.vScale(frame.up, Math.sin(pitch)));
    }
    // Inertial ascent plane fixed by pad position and launch-azimuth
    // horizontal direction. hPlane is its horizontal direction at the
    // current position; pitch is measured from it, not from east.
    function ascentPlaneNormal() {
      var az = launchAzimuthDeg(opts.targetInclinationDeg) * DEG;
      var horiz0 = Sim.vAdd(Sim.vScale(PAD_EAST0, Math.sin(az)),
        Sim.vScale(PAD_NORTH0, Math.cos(az)));
      return Sim.vUnit(Sim.vCross(PAD_UP0, horiz0));
    }
    function hPlaneOf(frame) {
      var h = Sim.vCross(ascentPlaneNormal(), frame.up);
      var n = Sim.vNorm(h);
      return n > 1e-9 ? Sim.vScale(h, 1 / n) : frame.east;
    }
    function dirOfPitchPlane(pitch, frame) {
      var dir = Sim.vAdd(Sim.vScale(hPlaneOf(frame), Math.cos(pitch)),
                      Sim.vScale(frame.up, Math.sin(pitch)));
      /* deep-local-40 audit P0: Earth-rotation credit (408 m/s east)
         is out of the ascent plane for any non-east/west target and
         1-DOF pitch steering never removed it — inc 51.6 missed by
         2 deg and S2 burned dry. Add cross-track (yaw) steering:
         thrust component along -planeNormal proportional to the
         out-of-plane velocity, capped at sin(15 deg). */
      var normal = ascentPlaneNormal();
      var vNormal = Sim.vDot(main.vel, normal);
      var yaw = clamp(-vNormal / 1500, -0.259, 0.259);
      if (Math.abs(yaw) > 1e-6) {
        dir = Sim.vUnit(Sim.vAdd(dir, Sim.vScale(normal, yaw)));
      }
      return dir;
    }
    function slewPitch(current, desired, maxRateDegS, dt) {
      var diff = wrapPi(desired - current);
      var maxStep = maxRateDegS * DEG * dt;
      return wrapPi(current + clamp(diff, -maxStep, maxStep));
    }

    /* RK4 integration of one vehicle for one fixed step. Thrust force and
     * direction and any grid-fin force are held constant across the step
     * (sampled guidance); gravity and drag are re-evaluated at each RK4
     * substage; mass decreases linearly at mdot. */
    function integrate(veh, dt, cfg, at=t) {
      var mass0 = cfg.mass;
      function nonGravityAccel(pos, vel, tau) {
        var mass = Math.max(cfg.dryMassFloor, mass0 - cfg.mdot * tau);
        var a = [0,0,0];
        if (cfg.thrustN > 0) {
          a = Sim.vAdd(a, Sim.vScale(cfg.thrustDir, cfg.thrustN / mass));
        }
        if (cfg.extraForce) a = Sim.vAdd(a, Sim.vScale(cfg.extraForce, 1 / mass));
        var alt = Math.max(0, altitudeOf(pos));
        var air=airState(pos,vel,at+tau),vRel=air.relative;
        var speed = Sim.vNorm(vRel);
        if (speed > 0) {
          var aero = Sim.aeroForces({
            body: EARTH, altitude: alt, velocityBody: [speed, 0, 0],
            referenceArea: cfg.referenceAreaM2 || VEHICLE.referenceAreaM2, cd: cfg.cd
          });
          if (aero.drag > 0) {
            a = Sim.vAdd(a, Sim.vScale(vRel, -aero.drag * (air.weather?.densityMultiplier??1) / (mass * speed)));
          }
        }
        return a;
      }
      function accel(pos,vel,tau){return Sim.vAdd(Sim.gravityAccel(pos,MU),nonGravityAccel(pos,vel,tau));}
      function deriv(state, tau) {
        return state.vel.concat(accel(state.pos, state.vel, tau));
      }
      var y0 = { pos: veh.pos.slice(), vel: veh.vel.slice() };
      var flat = y0.pos.concat(y0.vel);
      function stateAt(k, f) {
        var s = flat.map(function (v, i) { return v + k[i] * f; });
        return { pos: s.slice(0, 3), vel: s.slice(3, 6) };
      }
      var k1 = deriv(y0, 0);
      var k2 = deriv(stateAt(k1, dt / 2), dt / 2);
      var k3 = deriv(stateAt(k2, dt / 2), dt / 2);
      var k4 = deriv(stateAt(k3, dt), dt);
      var out = flat.map(function (v, i) {
        return v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
      });
      veh.pos = out.slice(0, 3);
      veh.vel = out.slice(3, 6);
      veh.actualThrustN=cfg.thrustN;veh.massFlowKgS=cfg.mdot;
      veh.feltG=Sim.vNorm(nonGravityAccel(veh.pos,veh.vel,dt))/G0;
      veh.forceSource='integrated thrust and aerodynamic force';
    }

    // Build a thrust config, clamping the burn so propellant (above any
    // floor) is never overdrawn in one step.
    function thrustConfig(dir, thrustN, ispS, propAvailable, dt, mass, dryFloor, cd) {
      var mdot = thrustN > 0 ? Sim.propellantFlowRate(thrustN, ispS) : 0;
      if (mdot * dt > propAvailable) {
        var scale = propAvailable > 0 ? propAvailable / (mdot * dt) : 0;
        thrustN *= scale; mdot *= scale;
      }
      return {
        thrustDir: dir, thrustN: thrustN, mdot: mdot, mass: mass,
        dryMassFloor: dryFloor, cd: cd, extraForce: null
      };
    }

    function step(dt) {
      if (done) return snapshot();
      if (!(dt > 0)) dt = opts.dt;
      var d = derived(main.pos, main.vel);
      var mass = mainMass();
      var cfg = null;

      if(phase==='dragon-escape'){
        // Camera-independent simultaneous escape from all four quads.
        // Integrate the actual cut-off inside the last caller interval.
        const burn=jets.abortStep(6-escape.elapsed,dt,escape.fuelKg);
        const h=burn.power*dt,axis=dirOfPitchPlane(main.pitch,d.frame);
        const remaining=Math.max(0,escape.fuelKg-burn.spent);
        if(h>0)integrate(main,h,{thrustDir:axis,thrustN:burn.thrustN/burn.power,mdot:burn.spent/h,
          mass,dryMassFloor:mass-escape.fuelKg,cd:.54,referenceAreaM2:10.75});
        if(dt>h+1e-9)integrate(main,dt-h,thrustConfig(axis,0,300,0,dt-h,mass-burn.spent,mass-burn.spent,.54),t+h);
        escape.elapsed+=dt;escape.fuelKg=remaining;escape.spentKg=escape.initialKg-remaining;
        escape.thrustN=burn.thrustN;escape.power=burn.power;escape.mode=burn.mode;
        if(boosterPhase==='aborted'&&!escape.onPad&&altitudeOf(booster.pos)>0){
          integrate(booster,dt,thrustConfig(axis,0,300,0,dt,escape.stackMass,escape.stackMass,.35));
        }
        t+=dt;
        if(altitudeOf(main.pos)<0){phase='crashed';done=true;emit('impact',main.pos,main.vel);}
        else if(escape.elapsed>=6-1e-8||remaining<=1e-8){
          escape.mode='off';escape.thrustN=escape.power=0;
          phase='dragon-coast';dragonSeparated=true;done=true;
          emit('dragonsep',main.pos,main.vel,{abortReturn:true,spentKg:escape.spentKg});
        }
        return snapshot();
      }
      /* ----- phase transitions from physical state ----- */
      if (phase === 'ascent-s1' && isHeavy() && sidesAttached &&
          (sideProp <= opts.stage1ReserveKg + 1e-6 || forceSideSep ||
           s1Prop <= opts.stage1ReserveKg + 1e-6)) {
        // Side-booster separation: physics-driven criterion — side
        // propellant has reached the recovery reserve (or the user
        // commanded staging).
        sidesAttached = false; sideSepTime = t; forceSideSep = false;
        // Each side booster gets its own separation impulse (aft and
        // crossrange, slightly different per core) and attitude
        // offset; the centre stack takes the momentum-conserving
        // reaction. No two cores leave identically.
        var sepAxis = dirOfPitchPlane(main.pitch, d.frame);
        var sideMassKg = VEHICLE.stage1.dryMassKg + sideProp;
        var centreStackMassKg = mainMass();
        var reaction = [0, 0, 0];
        sideCores.forEach(function (core) {
          var a = core.asymmetry;
          core.phase = 'flip';
          core.pos = main.pos.slice();
          core.vel = Sim.vAdd(main.vel, Sim.vAdd(
            Sim.vScale(sepAxis, -a.sepAftImpulseMps),
            Sim.vScale(d.frame.north, a.sepNorthImpulseMps)));
          reaction = Sim.vAdd(reaction, Sim.vScale(
            Sim.vSub(core.vel, main.vel), -sideMassKg / centreStackMassKg));
          core.pitch = main.pitch + a.attitudeOffsetDeg * DEG;
          core.desiredPitch = core.pitch;
          core.propellantKg = sideProp; core.throttle = 0;
          core.sepTime = t;
          core.returnFloorKg = recoveryFloorKg(d.speedRel);
        });
        main.vel = Sim.vAdd(main.vel, reaction);
        emit('side-booster-separation', main.pos, main.vel, {
          core: 'side-left+side-right',
          sidePropellantKg: sideProp, centrePropellantKg: s1Prop
        });
        d = derived(main.pos, main.vel); mass = mainMass();
      }
      if (phase === 'ascent-s1' && (!isHeavy() || !sidesAttached) &&
          (s1Prop <= opts.stage1ReserveKg + 1e-6 || forceCentreMeco)) {
        phase = 'sep-coast'; mecoTime = t; main.throttle = 0;
        centreThrottle = 0; sideThrottle = 0; forceCentreMeco = false;
        emit('meco', main.pos, main.vel, isHeavy()
          ? { propellantKg: s1Prop, core: 'centre' }
          : { propellantKg: s1Prop });
        if (isHeavy()) {
          emit('centre-meco', main.pos, main.vel,
            { propellantKg: s1Prop, core: 'centre' });
        }
      }
      if (phase === 'sep-coast' && t - mecoTime >= opts.sepCoastS) {
        // Internal separation impulse: equal and opposite momentum.
        // 2.5 m/s is the existing assumed relative release speed, not
        // a measured Falcon pneumatic-separation qualification value.
        var axis = dirOfPitchPlane(main.pitch, d.frame);
        var inheritedV=main.vel.slice();
        var upperMass=opts.dragonMassKg+VEHICLE.stage2.dryMassKg+s2Prop;
        var lowerMass=VEHICLE.stage1.dryMassKg+s1Prop;
        var release=separationVelocities(inheritedV,axis,upperMass,lowerMass,2.5);
        main.vel=release.forward;
        booster.pos=main.pos.slice();
        booster.vel=release.aft;
        booster.pitch = main.pitch;
        booster.propellantKg = s1Prop;
        boosterReturnFloorKg = recoveryFloorKg(d.speedRel);
        boosterBody = Sim.createRigidBody({
          dryMass: VEHICLE.stage1.dryMassKg,
          propellantMass: s1Prop,
          inertia: boosterInertia(VEHICLE.stage1.dryMassKg + s1Prop),
          position: booster.pos.slice(), velocity: booster.vel.slice(),
          quaternion: quatFromThrustDir(axis)
        });
        boosterDesiredPitch = main.pitch;
        prevDesiredQuat = null; prevDesiredOmega = [0, 0, 0];
        boosterPhase = 'flip';
        sepTime = t; phase = 'ses-coast';
        if (isHeavy()) {
          // Centre recovery decision from actual propellant aboard:
          // enough for entry + landing burns -> droneship stationed at
          // the forward-predicted touchdown point (unless the user set
          // a site); too little -> expendable, ballistic impact.
          var centreMinKg = centreRecoveryMinKg(d.speedRel);
          if (!centreSiteExplicit && s1Prop >= centreMinKg) {
            var stationed = predictCentreTouchdownDownrange(
              booster.pos, booster.vel, s1Prop);
            centreSiteDownrangeM = stationed.downrangeM;
            centreSiteHat0 = stationed.hat0;
            centreRecoveryMode = 'droneship';
          } else if (centreSiteExplicit && s1Prop >= centreMinKg) {
            centreRecoveryMode =
              Math.abs(centreSiteDownrangeM || 0) > 50000
                ? 'droneship' : 'rtls';
          } else {
            centreRecoveryMode = 'expendable';
            boosterPhase = 'expendable';
            boosterFailureReason = 'Centre core expended — ' +
              Math.round(s1Prop) + ' kg of propellant at separation is ' +
              'below the ' + Math.round(centreMinKg) +
              ' kg needed for entry and landing burns; it falls ballistically.';
            warn(boosterFailureReason);
          }
        }
        emit('sep', main.pos, main.vel, isHeavy()
          ? { separation: release, core: 'centre',
              centreRecoveryMode: centreRecoveryMode,
              landingSiteDownrangeM: centreSiteDownrangeM }
          : { separation: release });
        if (isHeavy()) {
          emit('centre-separation', main.pos, main.vel, {
            core: 'centre', centreRecoveryMode: centreRecoveryMode,
            landingSiteDownrangeM: centreSiteDownrangeM
          });
        }
        d = derived(main.pos, main.vel); mass = mainMass();
      }
      if (phase === 'ses-coast' && t - sepTime >= opts.sepCoastS + opts.sesDelayS) {
        phase = 'ascent-s2';
      }
      if (phase === 'ascent-s2') {
        // Predicted-element cutoff: SECO only when the elements the
        // current state actually describes match the commanded
        // target orbit (altitude and flown inclination), not a
        // hard-coded box. Propellant exhaustion short of the
        // target is a failure, reported as such — never a
        // successful SECO.
        var el = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
        var targetAlt = opts.targetAltitudeM;
        var incErrDeg = Math.abs(el.inclination / DEG -
          flownInclinationDeg(opts.targetInclinationDeg));
        /* deep-local-39: owner light F9 reserve 15t — altitude
           pinned ~174 km, periapsis rose to altitude at T+464
           (174 x 265 km, vr -1) then apoapsis exploded past the
           old +-25 km window in seconds and stage 2 burned dry
           at 152 x 5,414 km labelled SECO failed. Predictive
           cutoff at the circularisation point is real guidance:
           periapsis near target with apoapsis still bounded. */
        var elementsOnTarget =
          el.periapsisAltitude > targetAlt - 35000 &&
          el.apoapsisAltitude < targetAlt + 90000 &&
          Math.abs(d.altitude - targetAlt) < 45000 &&
          Math.abs(d.vr) < 80 && incErrDeg < 1.5;
        var orbitGood = elementsOnTarget;
        if (elementsOnTarget || s2Prop <= 0) {
          phase = 'orbit'; secoTime = t; main.throttle = 0;
          secoSuccess = elementsOnTarget;
          if (elementsOnTarget) {
            emit('seco', main.pos, main.vel, {
              apoapsisAltitude: el.apoapsisAltitude,
              periapsisAltitude: el.periapsisAltitude,
              inclinationDeg: el.inclination / DEG,
              orbitGood: true, success: true
            });
          } else {
            secoFailureReason = 'SECO failed — second-stage ' +
              'propellant exhausted at ' +
              Math.round(el.periapsisAltitude / 1000) + ' x ' +
              Math.round(el.apoapsisAltitude / 1000) +
              ' km, short of the ' + Math.round(targetAlt / 1000) +
              ' km target orbit.';
            warn(secoFailureReason);
            emit('seco-failed', main.pos, main.vel, {
              apoapsisAltitude: el.apoapsisAltitude,
              periapsisAltitude: el.periapsisAltitude,
              inclinationDeg: el.inclination / DEG,
              orbitGood: false, success: false,
              reason: secoFailureReason
            });
          }
        }
      }
      if (phase === 'orbit' && !dragonSeparated && t - secoTime >= opts.dragonSepDelayS) {
        var el2 = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
        if (el2.periapsisAltitude > 0) { // separate after SECO on any non-impact orbit: decaying warns, entry physics decides; impact trajectory stays attached and crashes honestly
          if (el2.periapsisAltitude <= 140000) warn('Dragon separated in a decaying orbit — periapsis '+Math.round(el2.periapsisAltitude/1000)+' km; entry physics decides.');
          dragonSeparated = true; phase = 'dragon-coast';
          var axis2 = dirOfPitchPlane(main.pitch, d.frame);
          var discardedMass=VEHICLE.stage2.dryMassKg+s2Prop;
          var dragonRelease=separationVelocities(main.vel,axis2,opts.dragonMassKg,discardedMass,0.5);
          main.vel=dragonRelease.forward;
          spentUpper={pos:main.pos.slice(),vel:dragonRelease.aft.slice(),mass:discardedMass,propellantKg:s2Prop};
          mass=mainMass();
          emit('dragonsep', main.pos, main.vel, {
            separation:dragonRelease,
            apoapsisAltitude: el2.apoapsisAltitude,
            periapsisAltitude: el2.periapsisAltitude
          });
        }
      }

      /* ----- main vehicle thrust / guidance ----- */
      main.q = missionPressure(main.pos, main.vel,t);
      main.qRate = dt > 0 ? (main.q - prevQ) / dt : 0;
      prevQ = main.q;

      if (phase === 'prelaunch') {
        // Ignition ramp on the pad; release only when thrust > weight.
        // Manual throttle holds the ramp at the commanded value; a held
        // burn (burnEnabled false) holds on the pad without tripping
        // the failed-ignition abort.
        var padTarget = !burnEnabled ? 0 :
          (guidanceMode === 'manual' && manualThrottle !== null &&
           manualThrottle !== undefined ? manualThrottle : 1);
        main.throttle += clamp(padTarget - main.throttle, -0.8 * dt, 0.8 * dt);
        main.throttle = clamp(main.throttle, 0, 1);
        var eng = merlinAt(0, isHeavy() ? HEAVY.engines : VEHICLE.stage1.engines);
        var thrustN = eng.thrustN * main.throttle * opts.thrustScale;
        var weightN = mass * Sim.gravityAtAltitude(EARTH, 0);
        var mdotPad = Sim.propellantFlowRate(thrustN, eng.ispS);
        // All cores ramp together on the pad; the centre throttles
        // down only after liftoff. Propellant draws per core.
        centreThrottle = main.throttle; sideThrottle = main.throttle;
        const actualMdotPad = isHeavy()
          ? Math.min(mdotPad, 3 * Math.min(s1Prop, sideProp) / dt)
          : Math.min(mdotPad, s1Prop / dt);
        if (isHeavy()) {
          s1Prop = Math.max(0, s1Prop - actualMdotPad / 3 * dt);
          sideProp = Math.max(0, sideProp - actualMdotPad / 3 * dt);
        } else {
          s1Prop = Math.max(0, s1Prop - actualMdotPad * dt);
        }
        main.massFlowKgS=actualMdotPad;main.actualThrustN=actualMdotPad*eng.ispS*G0;
        main.feltG=Sim.gravityAtAltitude(EARTH,0)/G0;main.forceSource='pad support';
        main.pos = sitePositionAt(t + dt, 0);
        main.vel = [0, 0, 0];
        var siteVel = airRelativeVelocity(main.pos, [0, 0, 0]);
        main.vel = [-siteVel[0], -siteVel[1], 0]; // co-rotating with pad
        t += dt;
        if (thrustN > weightN) {
          phase = 'ascent-s1';
          emit('liftoff', main.pos, main.vel, { thrustN: thrustN, weightN: weightN });
        } else if (t > 12 && burnEnabled) {
          phase = 'aborted'; boosterPhase = 'aborted'; aborted = true; done = true;
          main.throttle = 0;main.actualThrustN=0;main.massFlowKgS=0;
          sideCores.forEach(function (core) { core.phase = 'aborted'; core.throttle = 0; });
        }
        booster.pos = main.pos.slice(); booster.vel = main.vel.slice();
        if (isHeavy()) {
          booster.throttle = centreThrottle;
          booster.propellantKg = s1Prop;
        }
        sideCores.forEach(function (core) {
          if (core.phase === 'attached') {
            core.pos = main.pos.slice(); core.vel = main.vel.slice();
            core.pitch = main.pitch; core.throttle = sideThrottle;
            core.propellantKg = sideProp;
          }
        });
        return snapshot();
      }

      if (phase === 'ascent-s1') {
        var desiredPitch;
        var throttleTarget;
        if (guidanceMode === 'manual') {
          // Manual: the user's pitch (deg from vertical) and throttle
          // drive the thrust directly; no tower-clear vertical rule.
          desiredPitch = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
          throttleTarget = burnEnabled ?
            (manualThrottle !== null && manualThrottle !== undefined ?
              manualThrottle : 1) : 0;
        } else {
          if (d.altitude < opts.towerClearAltitudeM) {
            desiredPitch = Math.PI / 2; // vertical rise until tower clear
          } else {
            desiredPitch = Math.PI / 2 - pitchProgrammeDeg(d.speedRel) * DEG;
          }
          var bucket = throttleBucket(main.q, main.qRate, d.altitude);
          // G-limit against the effective engine count: with the
          // centre throttled, Heavy thrust is (2 + factor) cores' worth.
          var eng1b = merlinAt(d.altitude,
            isHeavy() && sidesAttached
              ? VEHICLE.stage1.engines *
                (2 + centreThrottleFactorForReserve(opts.stage1ReserveKg))
              : VEHICLE.stage1.engines);
          var gLimit = clamp(45 * mass / (eng1b.thrustN * opts.thrustScale), 0.4, 1);
          throttleTarget = Math.min(bucket, gLimit, 1);
          if (throttleOverride !== null && throttleOverride !== undefined) {
            throttleTarget = throttleOverride;
          }
          if (!burnEnabled) throttleTarget = 0;
        }
        main.pitch = slewPitch(main.pitch, desiredPitch, 2.0, dt);
        var eng1 = merlinAt(d.altitude, VEHICLE.stage1.engines);
        main.throttle += clamp(throttleTarget - main.throttle, -2 * dt, 2 * dt);
        main.throttle = clamp(main.throttle, 0, 1);
        // Angle of attack between thrust axis and air-relative velocity.
        var axis1 = dirOfPitchPlane(main.pitch, d.frame);
        var cosAlpha = d.speedRel > 1 ?
          clamp(Sim.vDot(axis1, d.vRel) / d.speedRel, -1, 1) : 1;
        var cd1 = 0.28 + 1.4 * (1 - cosAlpha * cosAlpha);
        if (isHeavy()) {
          // main.throttle is the side-booster throttle. Autopilot
          // throttles the centre to the reserve-chosen fraction of
          // it while the sides are attached, then back to full at
          // side separation. Manual throttle and throttle override
          // drive every core equally — user control wins.
          sideThrottle = main.throttle;
          var centreProfiled = guidanceMode !== 'manual' &&
            (throttleOverride === null || throttleOverride === undefined);
          centreThrottle = sidesAttached && centreProfiled
            ? Math.min(main.throttle, Math.max(
                centreThrottleFloorForReserve(opts.stage1ReserveKg),
                centreThrottleFactorForReserve(opts.stage1ReserveKg) *
                  main.throttle))
            : main.throttle;
          var thrust1H = eng1.thrustN * opts.thrustScale *
            (centreThrottle + (sidesAttached ? 2 * sideThrottle : 0));
          var usableH = Math.max(0, s1Prop - opts.stage1ReserveKg) +
            (sidesAttached
              ? 2 * Math.max(0, sideProp - opts.stage1ReserveKg) : 0);
          cfg = thrustConfig(axis1, thrust1H, eng1.ispS, usableH, dt, mass,
            mass - s1Prop - (sidesAttached ? 2 * sideProp : 0), cd1);
          // Three cores side by side: 3x frontal reference area while
          // attached, 1x for the centre alone after side separation.
          if (sidesAttached) cfg.referenceAreaM2 = HEAVY.attachedReferenceAreaM2;
          var mdotCentreRaw = Sim.propellantFlowRate(
            eng1.thrustN * centreThrottle * opts.thrustScale, eng1.ispS);
          var mdotSideRaw = sidesAttached ? Sim.propellantFlowRate(
            eng1.thrustN * sideThrottle * opts.thrustScale, eng1.ispS) : 0;
          var mdotRawTotal = mdotCentreRaw + 2 * mdotSideRaw;
          var mdotScale = mdotRawTotal > 0 ? cfg.mdot / mdotRawTotal : 0;
          lastMdotCentre = mdotCentreRaw * mdotScale;
          lastMdotSide = mdotSideRaw * mdotScale;
          s1Prop = Math.max(0, s1Prop - lastMdotCentre * dt);
          if (sidesAttached) {
            sideProp = Math.max(0, sideProp - lastMdotSide * dt);
          }
          lastMdotS1 = cfg.mdot;
        } else {
          var thrust1 = eng1.thrustN * main.throttle * opts.thrustScale;
          cfg = thrustConfig(axis1, thrust1, eng1.ispS,
            Math.max(0, s1Prop - opts.stage1ReserveKg), dt, mass,
            mass - s1Prop, cd1);
          s1Prop = Math.max(0, s1Prop - cfg.mdot * dt);
          lastMdotS1 = cfg.mdot;
          centreThrottle = main.throttle; sideThrottle = 0;
          lastMdotCentre = cfg.mdot; lastMdotSide = 0;
        }
      } else if (phase === 'ascent-s2') {
        /* Upper-stage steering: velocity-to-be-gained guidance
         * (PEG-style). The desired velocity is the target circular
         * orbit's velocity transported to the current position:
         * in-plane horizontal component from the target specific
         * angular momentum (h_t = r_t v_t, so vh_des = h_t / r),
         * radial component a profile that closes the altitude
         * error over the estimated time-to-go and vanishes at the
         * target. Thrust points along v_des - v (plus a gravity
         * compensation term scaled by time-to-go), so the burn
         * never fights radial velocity gravity would remove for
         * free — the old velocity-target law pitched down against
         * lofted radial velocity and wasted ~245 m/s steering.
         * Manual mode replaces all of that with the user's pitch
         * (deg from vertical) and throttle, slewed at the same rate. */
        var thrustMax2 = VEHICLE.stage2.thrustVacuumN * opts.thrustScale;
        var throttle2;
        if (guidanceMode === 'manual') {
          var desiredPitchM = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
          main.pitch = slewPitch(main.pitch, desiredPitchM, 5.0, dt);
          throttle2 = burnEnabled ?
            (manualThrottle !== null && manualThrottle !== undefined ?
              manualThrottle : 1) : 0;
          main.throttle += clamp(throttle2 - main.throttle, -2 * dt, 2 * dt);
          main.throttle = clamp(main.throttle, 0, 1);
          throttle2 = main.throttle;
        } else {
          var rNow = R_EARTH + d.altitude;
          var hPlane = hPlaneOf(d.frame);
          var vh = Sim.vDot(main.vel, hPlane);
          // Predicted-element steering: the desired velocity is
          // the target orbit's angular momentum transported to
          // this radius, plus a radial profile that raises the
          // predicted apoapsis to the target and then vanishes
          // for circularisation. Thrust along the resulting
          // velocity-to-be-gained, blended with the radial
          // acceleration needed to hold the profile against
          // gravity — never pitching down against lofted radial
          // velocity the way the old law did.
          var elNow = Sim.orbitalElements(main.pos, main.vel, MU,
            R_EARTH);
          var apoErr = opts.targetAltitudeM -
            Math.min(elNow.apoapsisAltitude, 2000000);
          /* deep-local-39: owner light F9 reserve 15t log — SECO
             failed at 152 x 5,414 km, stage 2 burned dry. Angular-
             momentum transport (rT*vCircT/r) demands MORE than
             circular speed below target altitude, so orbital energy
             overshot and apoapsis ran away while periapsis lagged.
             Cap desired speed by vis-viva energy of the target
             circular orbit at this radius: v = sqrt(mu(2/r-1/aT)). */
          var vhDes = Math.min(targetRadius * vCircTarget / rNow,
            Math.sqrt(Math.max(0, MU * (2 / rNow - 1 / targetRadius))));
          var accel2 = thrustMax2 / Math.max(1, mass);
          var vgoEst = Math.hypot(Math.max(0, vhDes - vh), d.vr);
          var tGo2 = clamp(vgoEst / Math.max(2, accel2 * 0.8), 5, 600);
          var vrDes = clamp((opts.targetAltitudeM - d.altitude) /
            (isHeavy() ? (opts.targetAltitudeM>250000?220:HEAVY.s2VrDesDivisor) : 90) /* deep-local-28: high target loft wasted s2 prop, peri<0 crash T+24 */, 0, 550) *
            clamp((vCircTarget - vh) / 2500, 0.12, 1);
          if (apoErr > 20000 && d.altitude < opts.targetAltitudeM) {
            vrDes = Math.max(vrDes, clamp(apoErr / 220, 0, 700));
          }
          if (apoErr < -10000) {
            // Apoapsis already above target: stop lofting, burn
            // horizontal/down to raise periapsis instead.
            vrDes = Math.min(vrDes, clamp(apoErr / 400, -250, 0));
          }
          /* deep-local-38: owner light F9 (12,519 kg, reserve 30 t)
             SECO-failed at periapsis -508 km / apoapsis 196 km while
             headless inserted — guidance margin too thin on device.
             When periapsis is still below ground and apoapsis is near
             target, or stage-2 propellant is running low, stop
             lofting entirely: every remaining m/s goes horizontal to
             raise periapsis, which is what makes an orbit. */
          if ((elNow.periapsisAltitude < 0 && apoErr < 30000) || s2Prop < 8000) {
            vrDes = Math.min(vrDes, 0);
          }
          var gRadial = Sim.gravityAtAltitude(EARTH,
            Math.max(0, d.altitude)) - vh * vh / rNow;
          /* deep-local-40 audit: use vis-viva vhDes (was dead) and
             allow retrograde demand when apoapsis overshot — the
             +1 floor could never brake an overshoot. */
          var aDesH = clamp(0.004 * (vhDes - vh),
            apoErr < -10000 ? -20 : 1, 60);
          var aDesR = clamp(0.08 * (vrDes - d.vr) + gRadial, -40, 40);
          var desiredPitch2 = clamp(Math.atan2(aDesR, aDesH),
            ((isHeavy() ? HEAVY.s2MinPitchDeg : -10) - (apoErr < -10000 ? 15 : 0)) * DEG, 42 * DEG);
          main.pitch = slewPitch(main.pitch, desiredPitch2, 5.0, dt);
          throttle2 = clamp(55 * mass / thrustMax2, 0.39, 1); // g-limit
          if (apoErr < 5000 &&
              /* deep-local-40 audit P0: apoapsis-on-target alone is
                 not a circularisation setup. Heavy Moon-mass at SES:
                 periapsis -5,397 km, vh half circular — coasting
                 wasted the burn and SECO failed -286x193 km. Only
                 coast when periapsis is above ground and horizontal
                 speed is near circularisation speed. */
              elNow.periapsisAltitude > 0 &&
              vh > 0.85 * vhDes &&
              elNow.periapsisAltitude < opts.targetAltitudeM - 50000 &&
              d.altitude < elNow.apoapsisAltitude - 5000 && d.vr > 0) {
            // Apoapsis on target, periapsis low: coast to apoapsis
            // and circularise there instead of lofting apoapsis
            // ever higher while burning continuously.
            throttle2 = 0;
          }
          if (throttleOverride !== null && throttleOverride !== undefined) {
            throttle2 = throttleOverride;
          }
          if (!burnEnabled) throttle2 = 0;
          main.throttle = throttle2;
        }
        cfg = thrustConfig(dirOfPitchPlane(main.pitch, d.frame),
          thrustMax2 * throttle2, VEHICLE.stage2.ispVacuumS,
          s2Prop, dt, mass, mass - s2Prop, 0.3);
        if (!s2StartVelocity) {
          s2StartVelocity = main.vel.slice(); s2StartTime = t;
        }
        s2ThrustDvMps += cfg.thrustN / Math.max(1, mass) * dt;
        var speedNow2 = Sim.vNorm(main.vel);
        if (speedNow2 > 1) {
          s2UsefulDvMps += cfg.thrustN / Math.max(1, mass) * dt *
            Sim.vDot(cfg.thrustDir, main.vel) / speedNow2;
        }
        ascentThrustDvMps += cfg.thrustN / Math.max(1, mass) * dt;
        s2Prop = Math.max(0, s2Prop - cfg.mdot * dt);
      } else {
        main.throttle = 0;
        cfg = thrustConfig(dirOfPitchPlane(main.pitch, d.frame), 0, 300, 0, dt,
          mass, mass, 0.3);
      }
      if (phase === 'ascent-s1' && cfg) {
        ascentThrustDvMps += cfg.thrustN / Math.max(1, mass) * dt;
      }
      integrate(main, dt, cfg);
      if(spentUpper)integrate(spentUpper,dt,thrustConfig([0,0,0],0,300,0,dt,spentUpper.mass,spentUpper.mass,.3));

      /* Uncontrolled return to terrain: a stack that never reaches orbit
       * (manual burn cut short, a retarget the propellant cannot afford,
       * an abort) falls back and is lost on impact. This is the physical
       * failure the no-refusal rule requires — never blocked, only
       * reported. */
      if ((phase === 'ascent-s1' || phase === 'ascent-s2' ||
           phase === 'sep-coast' || phase === 'ses-coast' ||
           phase === 'orbit' || phase === 'aborted') &&
          altitudeOf(main.pos) <= 0) {
        var impactSpeed = Sim.vNorm(airRelativeVelocity(main.pos, main.vel));
        /* deep-local-37: owner Earth-orbit F9 37,530kg T+13:24
         * capsule inside stretched terrain alt0. Impact step had
         * penetrated below surface (warp dt x ~7km/s); wreck must
         * rest ON surface, camera never inside Earth. */
        var _r=Sim.vNorm(main.pos)||1;
        main.pos=main.pos.map(function(x){return x/_r*R_EARTH;});
        main.vel=[0,0,0];
        if(boosterPhase==='attached'){booster.pos=main.pos.slice();booster.vel=[0,0,0];}
        sideCores.forEach(function(core){if(core.phase==='attached'){core.pos=main.pos.slice();core.vel=[0,0,0];}});
        emit('impact', main.pos, main.vel, { speed: impactSpeed });
        phase = 'crashed';
        done = true;
        if (boosterPhase === 'attached') boosterPhase = 'crashed';
        sideCores.forEach(function (core) {
          if (core.phase === 'attached') core.phase = 'crashed';
        });
        t += dt;
        return snapshot();
      }

      /* ----- booster ----- */
      if (boosterPhase !== 'attached' && boosterPhase !== 'landed' &&
          boosterPhase !== 'crashed' && boosterPhase !== 'aborted') {
        // Entry and terminal guidance contain engine cutoff, reserve and
        // ignition transitions. Bound the physical control interval to
        // 50 ms independently of the caller's outer integration step.
        // Preserve the common clock and advance the grounded remainder
        // without further engine burns if contact occurs mid-step.
        if(boosterPhase==='entryburn'||boosterPhase==='descent'||boosterPhase==='landingburn'){
          var outerT=t,substeps=Math.max(1,Math.ceil(dt/.05-1e-9)),h=dt/substeps;
          try{
            for(var k=0;k<substeps;k++){
              t=outerT+k*h;
              if(boosterPhase==='landed'||boosterPhase==='crashed'){
                advanceGroundedBooster(h);
              }else stepBooster(h);
            }
          }finally{t=outerT;}
        }else stepBooster(dt);
      } else if (boosterPhase === 'attached') {
        booster.pos = main.pos.slice(); booster.vel = main.vel.slice();
        booster.pitch = main.pitch;
        booster.throttle = isHeavy() ? centreThrottle : main.throttle;
        booster.propellantKg = s1Prop;
      } else if(boosterPhase==='landed'||boosterPhase==='crashed') {
        // A stationary vehicle remains fixed in the rotating Earth frame.
        advanceGroundedBooster(dt);
      }

      /* ----- side boosters (Heavy): independent state machines ----- */
      sideCores.forEach(function (core) {
        if (core.phase === 'attached') {
          core.pos = main.pos.slice(); core.vel = main.vel.slice();
          core.pitch = main.pitch; core.throttle = sideThrottle;
          core.propellantKg = sideProp;
          core.q = main.q;
        } else if (core.phase === 'landed' || core.phase === 'crashed') {
          advanceGroundedCore(core, dt);
        } else if (core.phase !== 'aborted') {
          // Same 50 ms control bound as the centre return.
          if (core.phase === 'entryburn' || core.phase === 'descent' ||
              core.phase === 'landingburn') {
            var outerT2 = t, sub2 = Math.max(1, Math.ceil(dt / 0.05 - 1e-9));
            var h2 = dt / sub2;
            try {
              for (var k2 = 0; k2 < sub2; k2++) {
                t = outerT2 + k2 * h2;
                if (core.phase === 'landed' || core.phase === 'crashed') {
                  advanceGroundedCore(core, h2);
                } else stepSideCore(core, h2);
              }
            } finally { t = outerT2; }
          } else stepSideCore(core, dt);
        }
      });

      t += dt;

      /* ----- Max-Q peak detection (physical q history) ----- */
      var qNow = missionPressure(main.pos, main.vel,t);
      if (phase === 'ascent-s1' || phase === 'sep-coast') {
        if (qNow > maxQ.q) {
          maxQ = { q: qNow, t: t, altitude: altitudeOf(main.pos),
                   velocity: Sim.vNorm(main.vel) };
        } else if (!maxQEmitted && maxQ.q > 5000 && qNow < 0.85 * maxQ.q) {
          maxQEmitted = true;
          events.push({
            type: 'maxq', t: maxQ.t, altitude: maxQ.altitude,
            velocity: maxQ.velocity, q: maxQ.q
          });
        }
      }

      if ((dragonSeparated || phase === 'crashed') && /* batch79 abort in orbit: capsule unresolved, never freeze */
          (boosterPhase === 'landed' || boosterPhase === 'crashed' ||
           boosterPhase === 'aborted') && (!contactSession||contactSession.done) &&
          sideCores.every(function (core) {
            return core.phase === 'landed' || core.phase === 'crashed' ||
              core.phase === 'aborted';
          })) {
        done = true;
      }
      if (t >= opts.maxTime && (guidanceMode==='manual'||phase==='prelaunch'||phase==='crashed'||dragonSeparated)) done = true; /* bounded mission clock (manual watchdog); batch79 autopilot clock must not freeze ascent/orbit */
      return snapshot();
    }

    /* ---- booster 6DOF attitude step (Package 3) ----
     * Drives the booster's rigid-body attitude toward the desired pitch
     * (plus manual yaw/roll offsets) with a PD servo and feedforward,
     * clamps the demanded torque to the available authority (RCS, plus
     * Merlin gimbal/TVC while burning), adds the destabilising
     * base-first aerodynamic moment and the restoring grid-fin torque,
     * and integrates the attitude with Sim.stepRigidBody. Returns the
     * world thrust direction (body +X rotated by the quaternion). */
    function stepBoosterAttitude(dt, desiredPitch, frame, thrustN, controlEnabled, guidanceYawDeg) {
      if (!boosterBody) return dirOfPitch(desiredPitch, frame);
      var bMass = VEHICLE.stage1.dryMassKg + booster.propellantKg;
      boosterBody.inertia = boosterInertia(bMass);
      boosterBody.dryMass = VEHICLE.stage1.dryMassKg;
      boosterBody.propellantMass = booster.propellantKg;
      boosterBody.mass = bMass;
      var yawDeg = manualFor('centre') ? (manualYawDeg || 0) : (guidanceYawDeg || 0);
      var rollDeg = manualFor('centre') ? (manualRollDeg || 0) : 0;
      var qDes = desiredBoosterQuat(desiredPitch, frame, yawDeg, rollDeg);
      // Desired angular velocity from the change in the desired
      // quaternion, low-pass filtered so a step in the commanded
      // attitude does not spike the feedforward. (An acceleration
      // feedforward was tried and removed: with the booster inertia it
      // demands tens of MN·m on every command change, saturates the
      // servo and rings it into a spin. The velocity feedforward in
      // the PD damping term already gives zero steady-state lag for a
      // constant-rate slew.)
      var omegaDesWorld = [0, 0, 0];
      if (prevDesiredQuat) {
        var dq = Sim.quatMultiply(qDes, Sim.quatConjugate(prevDesiredQuat));
        var daa = quatAngleAxis(dq);
        omegaDesWorld = Sim.vScale(daa.axis, daa.angle / dt);
        var omMag = Sim.vNorm(omegaDesWorld);
        if (omMag > 0.5) omegaDesWorld = Sim.vScale(omegaDesWorld, 0.5 / omMag);
      }
      prevDesiredQuat = qDes.slice();
      var smoothK = 1 - Math.exp(-dt / 0.3);
      prevDesiredOmega = [
        prevDesiredOmega[0] + (omegaDesWorld[0] - prevDesiredOmega[0]) * smoothK,
        prevDesiredOmega[1] + (omegaDesWorld[1] - prevDesiredOmega[1]) * smoothK,
        prevDesiredOmega[2] + (omegaDesWorld[2] - prevDesiredOmega[2]) * smoothK
      ];
      omegaDesWorld = prevDesiredOmega.slice();
      var q = boosterBody.quaternion.slice();
      var omega = boosterBody.angularVelocity.slice();
      var qErr = Sim.quatMultiply(Sim.quatConjugate(q), qDes);
      var errAA = quatAngleAxis(qErr);
      var errBody = Sim.vScale(errAA.axis, errAA.angle);
      var omegaDesBody = Sim.quatRotate(Sim.quatConjugate(q), omegaDesWorld);
      var I = boosterBody.inertia;
      // Feedforward torque: gyroscopic term only (see the note above
      // on the removed acceleration feedforward).
      var tauFF = [
        (I[2] - I[1]) * omega[1] * omega[2],
        (I[0] - I[2]) * omega[2] * omega[0],
        (I[1] - I[0]) * omega[0] * omega[1]
      ];
      // PD torque on the attitude error.
      var tauPD = [
        I[0] * ATT_WN * ATT_WN * errBody[0] +
          2 * ATT_ZETA * ATT_WN * I[0] * (omegaDesBody[0] - omega[0]),
        I[1] * ATT_WN * ATT_WN * errBody[1] +
          2 * ATT_ZETA * ATT_WN * I[1] * (omegaDesBody[1] - omega[1]),
        I[2] * ATT_WN * ATT_WN * errBody[2] +
          2 * ATT_ZETA * ATT_WN * I[2] * (omegaDesBody[2] - omega[2])
      ];
      var tauDemand = [tauFF[0] + tauPD[0], tauFF[1] + tauPD[1], tauFF[2] + tauPD[2]];
      // Aerodynamic state: deviation of the falling direction from the
      // air-relative velocity (0 = falling engines-first along the
      // velocity, 90 = broadside). The falling direction is body -X:
      // the thrust axis points up while the vehicle falls, so the
      // deviation is measured from -X, not +X — measuring from +X
      // would make the fins drive the vehicle nose-first into a flip.
      var vRel = airState(booster.pos,booster.vel,t).relative;
      var vBody = Sim.quatRotate(Sim.quatConjugate(q), vRel);
      var vHat = Sim.vUnit(vBody);
      var fwd = [-1, 0, 0]; // falling direction in the body frame
      var cross = Sim.vCross(fwd, vHat);
      var crossMag = Sim.vNorm(cross);
      var sinTilt = clamp(crossMag, 0, 1);
      var tiltAxis = crossMag > 1e-9 ? Sim.vScale(cross, 1 / crossMag) : [0, 1, 0];
      var tiltDeg = Math.acos(clamp(Sim.vDot(fwd, vHat), -1, 1)) / DEG; // [0,180]: nose-first is 180, not 0
      var aero = Sim.aeroForces({
        body: EARTH, altitude: Math.max(0, altitudeOf(booster.pos)),
        velocityBody: vBody, referenceArea: VEHICLE.referenceAreaM2, cd: 1.5
      });
      var qDyn = aero.dynamicPressure;
      var aeroTorque = [0, 0, 0];
      if (qDyn > 0 && sinTilt > 0) {
        var mScale = qDyn * VEHICLE.referenceAreaM2 * BOOSTER_LENGTH_M;
        // Destabilising base-first moment: rotates the falling
        // direction away from the velocity. Grid fins restore toward
        // it, in the air. A torque along fwd x v rotates fwd toward v.
        aeroTorque = Sim.vScale(tiltAxis, -mScale * AERO_MOMENT_COEFF * sinTilt);
        if (altitudeOf(booster.pos) < 45000 &&
            (boosterPhase === 'coast' || boosterPhase === 'descent')) {
          var finMag = Math.min(FIN_MAX_TORQUE_NM,
            mScale * FIN_MOMENT_COEFF * sinTilt);
          aeroTorque = Sim.vAdd(aeroTorque, Sim.vScale(tiltAxis, finMag));
        }
      }
      var tauApplied = [0, 0, 0], saturated = false, gimbalDeg = 0;
      if (controlEnabled) {
        // TVC: gimbal supplies the transverse part of the demand while
        // the engines burn; the remainder (and all of it when unpowered)
        // comes from the RCS, clamped to its authority.
        var tauTvc = [0, 0, 0];
        if (thrustN > 0) {
          var tvcMax = thrustN * Math.sin(TVC_GIMBAL_MAX_RAD) * TVC_LEVER_M;
          for (var ax = 1; ax < 3; ax++) {
            tauTvc[ax] = clamp(tauDemand[ax], -tvcMax, tvcMax);
            if (tauTvc[ax] !== tauDemand[ax]) saturated = true;
          }
          var g = Math.max(Math.abs(tauTvc[1]), Math.abs(tauTvc[2])) /
            Math.max(1, thrustN * TVC_LEVER_M);
          gimbalDeg = Math.asin(clamp(g, 0, Math.sin(TVC_GIMBAL_MAX_RAD))) / DEG;
        }
        var tauRem = Sim.vSub(tauDemand, tauTvc);
        var rcs = Sim.rcsTorque(tauRem, RCS_MAX_TORQUE_NM);
        if (rcs.saturated) saturated = true;
        tauApplied = Sim.vAdd(tauTvc, rcs.torque);
      }
      var tauTotal = Sim.vAdd(tauApplied, aeroTorque);
      Sim.stepRigidBody(boosterBody, dt, { torqueBody: tauTotal });
      boosterAtt.quaternion = boosterBody.quaternion.slice();
      boosterAtt.angularVelocity = boosterBody.angularVelocity.slice();
      boosterAtt.alphaDeg = tiltDeg;
      boosterAtt.betaDeg = aero.beta / DEG;
      boosterAtt.attitudeErrorDeg = errAA.angle / DEG;
      boosterAtt.controlSaturated = saturated;
      boosterAtt.gimbalDeg = gimbalDeg;
      boosterAtt.desiredPitchDeg = (Math.PI / 2 - desiredPitch) / DEG;
      return Sim.quatRotate(boosterBody.quaternion, [1, 0, 0]);
    }

    /* Booster reentry heating: Sutton-Graves flux, one-node temperature
     * proxy and thermal damage — the same structure as the Dragon
     * return, with booster damage calibration (see the header). Dose
     * and damage accumulate below the 120 km entry interface. */
    function stepBoosterThermal(dt, rho, speed, tiltDeg) {
      var heat = boosterHeatFlux(rho, speed, tiltDeg);
      var th = boosterThermal;
      th.heatWm2 = heat;
      th.peakHeatWm2 = Math.max(th.peakHeatWm2, heat);
      var absorbed = heat * 0.72;
      var radiated = 0.82 * 5.670374419e-8 *
        (Math.pow(th.temperatureK, 4) - Math.pow(290, 4));
      var conducted = 14 * (th.temperatureK - 290);
      th.temperatureK = clamp(th.temperatureK +
        (absorbed - radiated - conducted) * dt / 26000, 180, 3500);
      th.peakTemperatureK = Math.max(th.peakTemperatureK, th.temperatureK);
      if (altitudeOf(booster.pos) < 120000) {
        th.heatLoadJm2 += heat * dt;
        if (heat > 15000) th.hotSeconds += dt;
        th.damageRate = heat / BOOSTER_DAMAGE_SCALE +
          Math.max(0, th.temperatureK - BOOSTER_TEMP_LIMIT_K) / 50000;
        th.damage += dt * th.damageRate;
        th.thermalRemaining = clamp(1 - th.damage, 0, 1);
      } else {
        th.damageRate = 0;
      }
    }

    /* Drag-only forward prediction of the descent: the altitude at
     * which the landing burn must ignite so the vehicle can still stop.
     * The stopping distance is evaluated along the predicted descent
     * (where the drag will actually be), not at the current altitude —
     * so the ignition altitude adapts to the vehicle mass instead of a
     * fixed 5 km cap. Returns null when the vehicle is already past
     * the last safe altitude: ignite immediately, best effort. */
    // Generalised for the Heavy side cores: same prediction, any
    // core state, per-core cache. The legacy wrapper below keeps the
    // centre/Falcon 9 path (and its cache globals) exactly as before.
    function predictedIgniteAltFor(pos0, vel0, propellantKg, cache) {
      if (t - cache.t < 0.5 && cache.alt !== null) return cache.alt;
      cache.t = t;
      var pos = pos0.slice(), vel = vel0.slice();
      var mass = VEHICLE.stage1.dryMassKg + propellantKg;
      var lastSafe = null, timeToIgnite = null;
      for (var i = 0; i < 150; i++) {
        var alt = altitudeOf(pos);
        var clearance=ground(pos,t+i).clearanceM;
        if (clearance <= 0) break;
        var air=airState(pos,vel,t+i),vRel=air.relative;
        var speed = Sim.vNorm(vRel);
        var rho = Sim.airDensity(EARTH, Math.max(0, alt))*(air.weather?.densityMultiplier??1);
        var qq = 0.5 * rho * speed * speed;
        var aDrag = qq * 1.5 * VEHICLE.referenceAreaM2 / mass;
        var vr = Sim.vDot(vRel, Sim.vUnit(pos));
        var aMax1 = merlinAt(alt, 1).thrustN * opts.thrustScale / mass;
        var aMax = aMax1 < 1.6 *
          Sim.gravityAtAltitude(EARTH, Math.max(0, alt))
          ? 3 * aMax1 : aMax1;
        var brake = Math.max(3, 0.8 * aMax -
          Sim.gravityAtAltitude(EARTH, Math.max(0, alt)) +
          0.45 * aDrag * Math.max(0, -vr / Math.max(1, speed)));
        var stopDist = (vr * vr) / (2 * brake) * 0.98 + 20;
        // Continue through any unsatisfying stretch: drag sheds
        // vr as the vehicle falls into denser air and can restore
        // the stopping margin, so the last safe altitude is the
        // final satisfying point of the whole scan, not the
        // first crossing. Breaking early returned a ~46 km
        // "ignite altitude" in US76 air and lit the landing
        // burn in the stratosphere.
        if (stopDist <= clearance) { lastSafe = alt; timeToIgnite = i; }
        var veh = { pos: pos, vel: vel };
        integrate(veh, 1, thrustConfig([1, 0, 0], 0, 300, 0, 1, mass, mass, 1.5),t+i);
        pos = veh.pos; vel = veh.vel;
      }
      cache.alt = lastSafe !== null ? lastSafe + 300 : null;
      cache.timeToIgnite = timeToIgnite;
      return cache.alt;
    }
    function predictedIgniteAlt() {
      var cache = { t: lastPredictT, alt: lastIgniteAltPredictM,
        timeToIgnite: lastTimeToIgniteS };
      var alt = predictedIgniteAltFor(booster.pos, booster.vel,
        booster.propellantKg, cache);
      lastPredictT = cache.t;
      lastIgniteAltPredictM = cache.alt;
      lastTimeToIgniteS = cache.timeToIgnite;
      return alt;
    }

    // Keep all three contact coordinates fixed in the rotating Earth frame.
    // In particular, a crossrange impact must not teleport to the equator.
    function advanceGroundedBooster(dt) {
      if(contactSession&&!contactSession.done){
        contactSession.advance(dt);
        booster.contact=Object.assign({},booster.contact,{footLoads:Object.assign(contactSession.report(),{surfaceNormalSource:contactNormalSource})});
      }
      var x=booster.pos[0],y=booster.pos[1],z=booster.pos[2];
      var c=Math.cos(OMEGA*dt),s=Math.sin(OMEGA*dt);
      booster.pos=[c*x-s*y,s*x+c*y,z];
      booster.vel=[-OMEGA*booster.pos[1],OMEGA*booster.pos[0],0];
    }

    /* Forward prediction of a core's whole return from its actual
     * state: coast, entry burn on the same ignition/cutoff criteria
     * the guidance uses, grid-fin descent, and the landing burn
     * under the same velocity-profile law. Used to station the
     * droneship at the predicted touchdown point and to drive small
     * coast correction burns when the predicted touchdown misses an
     * RTLS site — the boostback target alone cannot account for the
     * entry burn, drag and landing-burn travel that follow it, and
     * those residuals are ~1 km on low-reserve missions. Steps match
     * the real 50 ms control substep through entry/descent/landing
     * (0.5 s steps misplaced the touchdown by hundreds of metres in
     * US76 air through guidance sampling lag alone); callers cache
     * it (stationing once at
     * separation, correction checks every 10-15 s of coast/descent),
     * keeping it off the per-frame path. Terrain height is not modelled in
     * the prediction (sites are the pad area or open ocean). */
    function predictReturnTouchdown(pos0, vel0, prop0, siteDownrangeM,
        mode, cd, gridGain, gridBiasMps, entryCutoffMps, entryUpBlend,
        siteHat0, gridBiasNorthMps, isCentre) {
      var hat0 = siteHat0 || siteHat0FromDownrange(siteDownrangeM);
      var pos = pos0.slice(), vel = vel0.slice(), prop = prop0;
      var phaseP = 'coast', entryDone = false, tau = 0;
      var dirState = null;
      // Thrust-direction lag: the real core slews its attitude
      // (desired-pitch slew plus servo tracking), so thrust never
      // points exactly where the guidance law asks. Modelling the
      // lag keeps the prediction from crediting correction
      // authority the vehicle does not have.
      function lagDir(cmd, rateDegS, dtStep) {
        if (!dirState) { dirState = cmd.slice(); return dirState; }
        var cosA = clamp(Sim.vDot(dirState, cmd), -1, 1);
        var angDeg = Math.acos(cosA) / DEG;
        if (angDeg < 1e-6) return dirState;
        var f = Math.min(1, rateDegS * dtStep / angDeg);
        dirState = Sim.vUnit(Sim.vAdd(
          Sim.vScale(dirState, 1 - f), Sim.vScale(cmd, f)));
        return dirState;
      }
      var droneship = mode === 'droneship';
      var igniteAltPred = null, igniteTimePred = null; // forward scan, below
      var landingEnginesPred = null;
      for (var i = 0; i < 12000; i++) {
        var alt = altitudeOf(pos);
        if (alt <= 0) break;
        // Match the real 50 ms control substep through entry,
        // descent and landing (guidance sampling lag is part of
        // the trajectory); coast above the entry interface is
        // smooth ballistic flight and steps coarser.
        var dtP = phaseP === 'coast' && alt > 90000 ? 0.5 : 0.05;
        var d = derived(pos, vel, t + tau);
        var mass = VEHICLE.stage1.dryMassKg + prop;
        var arcError = arcErrorTo(pos, t + tau, siteDownrangeM);
        var sitePosP = sitePositionFromHat(t + tau, hat0);
        var northErr = Sim.vDot(Sim.vSub(sitePosP, pos), d.frame.north);
        var gLocal = Sim.gravityAtAltitude(EARTH, Math.max(0, alt));
        var cfg = null;
        if (phaseP === 'coast' || phaseP === 'descent') {
          var entryAlt = droneship ? 80000 : 52000;
          if (!entryDone && d.vrRel < 0 && alt < entryAlt &&
              d.speedRel > 700) {
            phaseP = 'entryburn';
          } else if (alt < 45000) {
            phaseP = 'descent';
          }
        }
        if (phaseP === 'entryburn') {
          if ((droneship
                ? d.speedRel <= (entryCutoffMps || 900)
                : d.vrRel >= -600) ||
              alt <= 12000 || prop <= boosterLandingReserveKg(mass) * (droneship ? 1.35 : 1)) {
            phaseP = 'descent'; entryDone = true;
          } else {
            var retroDir = Sim.vScale(d.vRel,
              -1 / Math.max(1, d.speedRel));
            var retro = droneship
              ? Sim.vUnit(Sim.vAdd(
                  Sim.vScale(d.frame.up, entryUpBlend || 0),
                  Sim.vScale(retroDir, 1 - (entryUpBlend || 0))))
              : Sim.vUnit(Sim.vAdd(Sim.vScale(d.frame.up, 0.9),
                  Sim.vScale(d.vRel, -0.35 / Math.max(1, d.speedRel))));
            var engP = merlinAt(alt, 3);
            cfg = thrustConfig(lagDir(retro, 8, dtP),
              engP.thrustN * opts.thrustScale,
              engP.ispS, prop, dtP, mass,
              VEHICLE.stage1.dryMassKg, cd);
          }
        }
        if (phaseP === 'descent' || phaseP === 'landingburn') {
          var engL1 = merlinAt(alt, 1);
          if (phaseP === 'landingburn' &&
              landingEnginesPred === null) {
            landingEnginesPred =
              engL1.thrustN * opts.thrustScale / mass < 1.6 * gLocal
                ? 3 : 1;
          }
          var engL = merlinAt(alt, landingEnginesPred !== null
            ? landingEnginesPred
            : (engL1.thrustN * opts.thrustScale / mass < 1.6 * gLocal
                ? 3 : 1));
          var aMax = engL.thrustN * opts.thrustScale / mass;
          var qP = missionPressure(pos, vel, t + tau);
          var aDrag = qP * cd * VEHICLE.referenceAreaM2 / mass;
          var aDragUp = d.speedRel > 1
            ? aDrag * (-d.vrAir / d.speedRel) : 0;
          var aDragEast = d.speedRel > 1
            ? aDrag * (-d.vtAir / d.speedRel) : 0;
          var profileBrake = Math.min(15, Math.max(3, 0.75 * (aMax - gLocal) +
            0.2 * aDragUp));
          if (phaseP === 'descent' && d.vrRel < -20) {
            // Fly the same ignition law as the real guidance: a
            // drag-only forward scan for the last altitude from
            // which the burn can still stop the descent (+300 m,
            // x1.6 droneship). The old instantaneous stopping
            // distance ignited the predicted burn far higher
            // than the vehicle flies it in US76 air, biasing
            // stationing/targeting decisions by kilometres.
            if (igniteAltPred === null) {
              var scanPos = pos.slice(), scanVel = vel.slice();
              var lastSafe = null;
              for (var si = 0; si < 150; si++) {
                var sAlt = altitudeOf(scanPos);
                if (sAlt <= 0) break;
                var sAir = airState(scanPos, scanVel, t + tau + si);
                var sSpeed = Sim.vNorm(sAir.relative);
                var sRho = Sim.airDensity(EARTH, Math.max(0, sAlt)) *
                  (sAir.weather?.densityMultiplier ?? 1);
                var sDrag = 0.5 * sRho * sSpeed * sSpeed * 1.5 *
                  VEHICLE.referenceAreaM2 / mass;
                var sVr = Sim.vDot(sAir.relative, Sim.vUnit(scanPos));
                var sBrake = Math.max(3, 0.8 * aMax -
                  Sim.gravityAtAltitude(EARTH, Math.max(0, sAlt)) +
                  0.45 * sDrag * Math.max(0, -sVr / Math.max(1, sSpeed)));
                if ((sVr * sVr) / (2 * sBrake) * 0.98 + 20 <= sAlt) {
                  lastSafe = sAlt; igniteTimePred = tau + si;
                }
                var scanVeh = { pos: scanPos, vel: scanVel };
                integrate(scanVeh, 1,
                  thrustConfig([1, 0, 0], 0, 300, 0, 1, mass, mass, cd),
                  t + tau + si);
                scanPos = scanVeh.pos; scanVel = scanVeh.vel;
              }
              igniteAltPred = lastSafe !== null
                ? (lastSafe + 300) * (droneship ? 1.35 : (isCentre ? 1.15 : 1)) : alt;
            }
            if (alt <= igniteAltPred) {
              phaseP = 'landingburn';
              dirState = d.frame.up.slice();
            }
          }
          if (phaseP === 'landingburn') {
            var vrDes = -Math.sqrt(2 * profileBrake *
              Math.max(0, alt - 2)) - 2;
            var tGoLand = Math.max(1,
              Math.abs(d.vrRel) / Math.max(5, profileBrake));
            var vtCap = Math.min(45, 2.4 * tGoLand);
            var vtDes = clamp(clamp(isCentre
                ? arcError / Math.max(6, tGoLand * 0.25)
                : arcError * 0.4, -45, 45),
              -vtCap, vtCap);
            var aDesUp = clamp(profileBrake +
              1.1 * (vrDes - d.vrRel), -2, aMax);
            var aDesEast = clamp((vtDes - d.vtRel) * 1.0, -9, 9);
            var tiltLimit = (droneship ? 0.55 : (isCentre ? 0.5 : 0.6)) *
              Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax);
            aDesEast = clamp(aDesEast, -tiltLimit, tiltLimit);
            var vnDes = clamp(clamp(isCentre
                ? northErr / Math.max(6, tGoLand * 0.25)
                : northErr * 0.4, -45, 45),
              -vtCap, vtCap);
            var aDragNorth = d.speedRel > 1
              ? aDrag * (-d.vnRel / d.speedRel) : 0;
            var aDesNorth = clamp(clamp((vnDes - d.vnRel) * 1.0, -9, 9),
              -tiltLimit, tiltLimit);
            var thrustAccel = Sim.vAdd(Sim.vAdd(
              Sim.vScale(d.frame.up,
                Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax)),
              Sim.vScale(d.frame.east, aDesEast - aDragEast)),
              Sim.vScale(d.frame.north, aDesNorth - aDragNorth));
            var aThrust = Sim.vNorm(thrustAccel);
            var aCmd = aDesUp <= 0 ? 0
              : clamp(aThrust, 0.4 * aMax / (engL.thrustN / engL1.thrustN), aMax);
            var dirP = aThrust > 0
              ? Sim.vScale(thrustAccel, 1 / aThrust) : d.frame.up;
            cfg = thrustConfig(lagDir(dirP, 12, dtP), aCmd * mass,
              engL.ispS, prop,
              dtP, mass, VEHICLE.stage1.dryMassKg, cd);
          }
        }
        if (!cfg) {
          cfg = thrustConfig([1, 0, 0], 0, 300, 0, dtP, mass, mass, cd);
          if ((phaseP === 'descent' || phaseP === 'coast') &&
              alt < 45000 && d.vrRel < 0) {
            var aGridMax = Math.min(10,
              missionPressure(pos, vel, t + tau) * 12 * 1.2 / mass);
            // Same time-to-ignition the real grid guidance uses
            // (forward scan), not an altitude/vr estimate: the
            // estimate overstates tGo, understates the desired
            // grid velocity and overstates fin braking.
            var tGoGrid = igniteTimePred !== null
              ? Math.max(8, igniteTimePred - tau)
              : Math.max(10, alt / Math.max(50, -d.vrRel) * 1.4);
            var vtDesGrid = clamp(arcError / tGoGrid, -100, 100) +
              (gridBiasMps || 0);
            var aGrid = clamp(gridGain * (vtDesGrid - d.vtRel),
              -aGridMax, aGridMax);
            var vnDesGrid = clamp(northErr / tGoGrid, -100, 100) +
              (gridBiasNorthMps || 0);
            var aGridNorth = clamp(gridGain * (vnDesGrid - d.vnRel),
              -aGridMax, aGridMax);
            cfg.extraForce = Sim.vAdd(
              Sim.vScale(d.frame.east, aGrid * mass),
              Sim.vScale(d.frame.north, aGridNorth * mass));
          }
        }
        var veh = { pos: pos, vel: vel };
        integrate(veh, dtP, cfg, t + tau);
        pos = veh.pos; vel = veh.vel;
        prop = Math.max(0, prop - cfg.mdot * dtP);
        tau += dtP;
      }
      var downrangeM = downrangeOf(pos, t + tau);
      var siteFinal = sitePositionFromHat(t + tau, hat0);
      var frameFinal = localFrame(pos);
      return {
        downrangeM: downrangeM,
        errorM: downrangeM - siteDownrangeM,
        northErrorM: Sim.vDot(Sim.vSub(pos, siteFinal),
          frameFinal.north),
        touchdownHat0: rotateZ(Sim.vUnit(pos), -OMEGA * (t + tau)),
        tGoS: tau,
        propellantLeftKg: prop,
        touchdownSpeedMps: Sim.vNorm(airRelativeVelocity(pos, vel))
      };
    }

    /* Droneship stationing from the predicted touchdown point.
     * The guidance inside the prediction targets the site, so
     * iterate: guess from the ballistic fall, predict, re-station
     * at the predicted touchdown, predict again. Converges in two
     * passes because the grid/landing correction authority is small
     * against the downrange distance. */
    function predictCentreTouchdownDownrange(pos0, vel0, propellantKg) {
      var d0 = derived(pos0, vel0);
      var gLocal = Sim.gravityAtAltitude(EARTH,
        Math.max(0, d0.altitude));
      var tFall = (d0.vrRel + Math.sqrt(Math.max(0,
        d0.vrRel * d0.vrRel + 2 * gLocal *
        Math.max(0, d0.altitude)))) / gLocal;
      var site = downrangeOf(pos0, t) + d0.vtRel * tFall;
      var hat0 = siteHat0FromDownrange(site);
      for (var pass = 0; pass < 6; pass++) {
        var pred = predictReturnTouchdown(pos0, vel0, propellantKg,
          site, 'droneship', 1.5, 0.5, 0, null, 0, hat0);
        site = clamp(pred.downrangeM, -3000000, 3000000);
        hat0 = pred.touchdownHat0;
        if (Math.abs(pred.errorM) < 50 &&
            Math.abs(pred.northErrorM) < 50) break;
      }
      return { downrangeM: site, hat0: hat0 };
    }

    function advanceGroundedCore(core, dt) {
      var x = core.pos[0], y = core.pos[1], z = core.pos[2];
      var c = Math.cos(OMEGA * dt), s = Math.sin(OMEGA * dt);
      core.pos = [c * x - s * y, s * x + c * y, z];
      core.vel = [-OMEGA * core.pos[1], OMEGA * core.pos[0], 0];
    }

    /* Side-booster return: the same guidance equations as the centre
     * core's stepBooster (flip, boostback to the RTLS site, coast,
     * entry burn, grid-fin descent, suicide-burn landing), in the
     * flight plane with a slew-limited pitch instead of the centre's
     * 6DOF attitude servo. Manual pitch drives it like the centre;
     * manual yaw/roll remain centre-only. Landing outcome is from
     * the integrated state at contact, never scripted. */
    function stepSideCore(core, dt) {
      var b = derived(core.pos, core.vel);
      var clearance = ground(core.pos, t).clearanceM;
      var bMass = VEHICLE.stage1.dryMassKg + core.propellantKg;
      core.q = missionPressure(core.pos, core.vel, t);
      var arcError = arcErrorTo(core.pos, t, core.landingSiteDownrangeM);
      var gLocal = Sim.gravityAtAltitude(EARTH, Math.max(0, b.altitude));
      var tFall = (b.vrRel + Math.sqrt(Math.max(0,
        b.vrRel * b.vrRel + 2 * gLocal * Math.max(0, clearance)))) / gLocal;
      var vtDesRel = clamp(1.15 * arcError / Math.max(30, tFall), -650, 650);
      var cd = core.asymmetry.cd; // per-core drag (wind response differs)
      core.throttle = 0;
      var desiredPitch = core.desiredPitch;
      var thrustN = 0, thrustIsp = 300, landingDir = null;
      var uncontrolled = core.phase === 'uncontrolled';
      var manualPitch = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
      var manual = manualFor(core.id);
      var manualThrottleScale = manual &&
        (isHeavy() || controlBoosterExplicit) &&
        manualThrottle !== null && manualThrottle !== undefined
        ? manualThrottle : 1;
      // Crossrange (north) error/velocity against this core's pad:
      // the separation impulse and wind push it out of plane, its
      // own fins and landing burn correct it back.
      var sitePosNow = targetGroundPosition(t, core.landingSiteDownrangeM);
      var northErr = Sim.vDot(Sim.vSub(sitePosNow, core.pos), b.frame.north);
      var vnRel = b.vnRel;
      var vnDesRel = clamp(1.15 * northErr / Math.max(30, tFall), -650, 650);

      if (uncontrolled) {
        desiredPitch = core.desiredPitch;
      } else if (core.phase === 'flip' || core.phase === 'boostback') {
        var upAngleDeg = clamp(28 - b.vrRel / 50, 8, 28);
        var targetPitch = Math.PI - upAngleDeg * DEG;
        if (manual) targetPitch = manualPitch;
        desiredPitch = slewPitch(core.desiredPitch, targetPitch,
          core.asymmetry.flipSlewDegS, dt);
        var aligned = Math.abs(wrapPi(targetPitch - core.pitch)) < 20 * DEG;
        if (core.phase === 'flip' && aligned && t - core.sepTime > 4) {
          core.phase = 'boostback';
          if (!core.boostbackIgnited) {
            core.boostbackIgnited = true;
            emit('boostback', core.pos, core.vel, { core: core.id });
          }
        }
        if (core.phase === 'boostback') {
          var floorKg = core.returnFloorKg !== null
            ? core.returnFloorKg : recoveryFloorKg(b.speedRel);
          if ((b.vtRel <= vtDesRel + 20 &&
                Math.abs(vnRel - vnDesRel) <= 25) ||
              core.propellantKg <= floorKg) {
            if (core.propellantKg <= floorKg &&
                Math.hypot(Math.max(0, b.vtRel - vtDesRel),
                  vnRel - vnDesRel) > 100 && !core.returnShortfall) {
              core.returnShortfall = core.id + ' boostback propellant ' +
                'exhausted with ' + Math.round(Math.hypot(
                  Math.max(0, b.vtRel - vtDesRel), vnRel - vnDesRel)) +
                ' m/s of return velocity still to kill — it cannot reach ' +
                'the landing site.';
              core.failureReason = core.returnShortfall;
              warn(core.returnShortfall);
            }
            core.phase = 'coast';
          } else {
            var engB = merlinAt(b.altitude, 3);
            core.throttle = core.asymmetry.boostbackThrottle *
              manualThrottleScale;
            thrustN = engB.thrustN * core.throttle * opts.thrustScale;
            thrustIsp = engB.ispS;
            // Steer the boostback thrust toward the desired
            // horizontal velocity vector, not just west: from
            // LC-39A latitude the pad is north-west of the
            // separation point, so return velocity has a real
            // north component the old planar law never flew.
            var boostYaw = Math.atan2(vnDesRel - vnRel,
              Math.max(50, b.vtRel - vtDesRel));
            landingDir = Sim.vUnit(Sim.vAdd(
              dirOfPitch(desiredPitch, b.frame),
              Sim.vScale(b.frame.north, Math.tan(boostYaw))));
          }
        }
      }
      if (core.phase === 'coast' || core.phase === 'descent') {
        var coastTarget = manual ? manualPitch : Math.PI / 2;
        desiredPitch = slewPitch(core.desiredPitch, coastTarget, 6, dt);
        /* Coast correction burn: every 15 s above the entry
         * interface, predict the whole return from the actual
         * state; if the predicted touchdown misses the pad by
         * more than 250 m and propellant above the entry+landing
         * floor can fund it, burn horizontally to shift the
         * impact point. A few m/s early is worth ~1 km at
         * touchdown — this closes the residual the boostback
         * target cannot see (entry burn, drag, landing travel).
         * Manual flight is never corrected. */
        if (core.phase === 'coast' && !manual && !uncontrolled &&
            b.altitude > 55000) {
          var floorKgCoast = core.returnFloorKg !== null
            ? core.returnFloorKg : recoveryFloorKg(b.speedRel);
          if (core.correctionDvMps === 0 &&
              core.correctionDvNorthMps === 0 &&
              core.propellantKg > floorKgCoast - 1000 &&
              t - core.impactCache.t >= 15) {
            var pred = predictReturnTouchdown(core.pos, core.vel,
              core.propellantKg, core.landingSiteDownrangeM, 'rtls',
              cd, core.asymmetry.gridGain);
            core.impactCache = { t: t, errorM: pred.errorM,
              tGoS: pred.tGoS };
            if (Math.abs(pred.errorM) > 60 ||
                Math.abs(pred.northErrorM) > 60) {
              core.correctionDvMps = clamp(
                -pred.errorM / Math.max(60, pred.tGoS), -40, 40);
              core.correctionDvNorthMps = clamp(
                -pred.northErrorM / Math.max(60, pred.tGoS), -40, 40);
              core.correctionStartVt = b.vtRel;
              core.correctionStartVn = vnRel;
            }
          }
          if (core.correctionDvMps !== 0 ||
              core.correctionDvNorthMps !== 0) {
            var achieved = b.vtRel - core.correctionStartVt;
            var achievedN = vnRel - core.correctionStartVn;
            var dvMag = Math.hypot(core.correctionDvMps,
              core.correctionDvNorthMps);
            var achievedMag = dvMag > 0
              ? (achieved * core.correctionDvMps +
                 achievedN * core.correctionDvNorthMps) / dvMag : 0;
            if (achievedMag >= dvMag ||
                core.propellantKg <= floorKgCoast - 1500) {
              core.correctionDvMps = 0;
              core.correctionDvNorthMps = 0;
              core.correctionStartVt = null;
              core.correctionStartVn = null;
              core.impactCache.t = t; // re-predict after settling
            } else {
              var corrTarget = core.correctionDvMps > 0 ? 0 : Math.PI;
              desiredPitch = slewPitch(core.desiredPitch, corrTarget,
                10, dt);
              if (Math.abs(wrapPi(corrTarget - core.pitch)) <
                  25 * DEG) {
                var engCorr = merlinAt(b.altitude, 3);
                core.throttle = core.asymmetry.boostbackThrottle;
                thrustN = engCorr.thrustN * core.throttle *
                  opts.thrustScale;
                thrustIsp = engCorr.ispS;
                landingDir = Sim.vUnit(Sim.vAdd(
                  Sim.vScale(b.frame.east, core.correctionDvMps),
                  Sim.vScale(b.frame.north, core.correctionDvNorthMps)));
              }
            }
          }
        }
        if (b.vrRel < 0 && b.altitude < 52000 && b.speedRel > 700 &&
            !core.entryIgnited) {
          core.phase = 'entryburn'; core.entryIgnited = true;
          emit('entryburn', core.pos, core.vel, { core: core.id });
        } else if (b.altitude < 45000) {
          core.phase = 'descent';
        }
      }
      if (core.phase === 'entryburn') {
        var retro = Sim.vUnit(Sim.vAdd(Sim.vScale(b.frame.up, 0.9),
          Sim.vScale(b.vRel, -0.35 / Math.max(1, b.speedRel))));
        var entryTarget = manual
          ? manualPitch : pitchOfDir(retro, b.frame);
        desiredPitch = slewPitch(core.desiredPitch, entryTarget, 10, dt);
        if (b.vrRel >= -600 || b.altitude <= 12000 ||
            core.propellantKg <= boosterLandingReserveKg(bMass)) {
          core.phase = 'descent';
        } else {
          var engE = merlinAt(b.altitude, 3);
          core.throttle = core.asymmetry.entryThrottle *
            manualThrottleScale;
          thrustN = engE.thrustN * core.throttle * opts.thrustScale;
          thrustIsp = engE.ispS;
          if (!manual) landingDir = retro;
        }
      }
      if (core.phase === 'descent' || core.phase === 'landingburn') {
        var engL1 = merlinAt(b.altitude, 1);
        if (core.phase === 'landingburn' &&
            core.landingEngines == null) {
          core.landingEngines =
            engL1.thrustN * opts.thrustScale / bMass < 1.6 * gLocal
              ? 3 : 1;
        }
        var engL = merlinAt(b.altitude, core.landingEngines != null
          ? core.landingEngines
          : (engL1.thrustN * opts.thrustScale / bMass < 1.6 * gLocal
              ? 3 : 1));
        var aMax = engL.thrustN * opts.thrustScale / bMass;
        var aDrag = core.q * cd * VEHICLE.referenceAreaM2 / bMass;
        var aDragUp = b.speedRel > 1 ? aDrag * (-b.vrAir / b.speedRel) : 0;
        var aDragEast = b.speedRel > 1 ? aDrag * (-b.vtAir / b.speedRel) : 0;
        var profileBrake = Math.min(15, Math.max(3, 0.75 * (aMax - gLocal) + 0.2 * aDragUp));
        var igniteAlt = predictedIgniteAltFor(core.pos, core.vel,
          core.propellantKg, core.predictCache);
        // Landing-burn ignition follows the stopping-distance
        // prediction (which credits drag shedding vr during the
        // fall): a heavy core whose stopping distance exceeds
        // 12 km ignites above 12 km, because waiting for an
        // altitude gate left it physically unable to stop.
        if (core.phase === 'descent' && b.vrRel < -20 &&
            (igniteAlt === null ? b.altitude <= 12000
              : b.altitude <= igniteAlt)) {
          core.phase = 'landingburn';
          if (!core.landingIgnited) {
            core.landingIgnited = true;
            emit('landingburn', core.pos, core.vel, { core: core.id });
          }
        }
        if (core.phase === 'landingburn') {
          var vrDes = -Math.sqrt(2 * profileBrake *
            Math.max(0, clearance - 2)) - 2;
          // Desired horizontal velocity toward the site, capped by
          // what the remaining descent time can still kill: the old
          // altitude fade held -45 m/s to 30 m and touched down at
          // 35 m/s horizontal whenever the site was far away.
          var tGoLand = Math.max(1,
            Math.abs(b.vrRel) / Math.max(5, profileBrake));
          var vtCap = Math.min(45, 2.4 * tGoLand);
          var vtDes = clamp(clamp(arcError * 0.4, -45, 45),
            -vtCap, vtCap);
          var aDesUp = clamp(profileBrake + 1.1 * (vrDes - b.vrRel),
            -2, aMax);
          var aDesEast = clamp((vtDes - b.vtRel) * 1.0, -9, 9);
          var tiltLimitS = 0.6 *
            Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax);
          aDesEast = clamp(aDesEast, -tiltLimitS, tiltLimitS);
          var vtDesNorth = clamp(clamp(northErr * 0.4, -45, 45),
            -vtCap, vtCap);
          var aDesNorth = clamp((vtDesNorth - vnRel) * 1.0, -9, 9);
          aDesNorth = clamp(aDesNorth, -tiltLimitS, tiltLimitS);
          var aDragNorth = b.speedRel > 1
            ? aDrag * (-Sim.vDot(b.vRel, b.frame.north) / b.speedRel) : 0;
          var thrustAccel = Sim.vAdd(Sim.vAdd(
            Sim.vScale(b.frame.up,
              Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax)),
            Sim.vScale(b.frame.east, aDesEast - aDragEast)),
            Sim.vScale(b.frame.north, aDesNorth - aDragNorth));
          var aThrust = Sim.vNorm(thrustAccel);
          var aCmd = clamp(aThrust, 0.4 * aMax / (engL.thrustN / engL1.thrustN), aMax);
          var dir = aThrust > 0 ? Sim.vScale(thrustAccel, 1 / aThrust)
                                : b.frame.up;
          if (aDesUp <= 0) {
            aCmd = 0;
            desiredPitch = core.desiredPitch;
          } else {
            desiredPitch = slewPitch(core.desiredPitch,
              pitchOfDir(dir, b.frame), 30, dt);
          }
          if (manual) desiredPitch = manualPitch;
          aCmd *= manualThrottleScale;
          core.throttle = aMax > 0 ? aCmd / aMax : 0;
          thrustN = aCmd * bMass;
          if (!manual && aCmd > 0) landingDir = dir;
          thrustIsp = engL.ispS;
        }
      }
      core.desiredPitch = desiredPitch;
      core.pitch = desiredPitch;
      var thrustDir = landingDir || dirOfPitch(desiredPitch, b.frame);
      if (manual && manualYawDeg) {
        // Manual yaw tilts the thrust out of plane (roll about the
        // thrust axis has no translational effect in this model).
        thrustDir = Sim.vUnit(Sim.vAdd(thrustDir,
          Sim.vScale(b.frame.north, Math.tan(manualYawDeg * DEG))));
      }
      var cfg = thrustConfig(thrustDir, thrustN, thrustIsp,
        core.propellantKg, dt, bMass, VEHICLE.stage1.dryMassKg, cd);
      if (!thrustN &&
          (core.phase === 'descent' || core.phase === 'coast') &&
          b.altitude < 45000 && b.vrRel < 0) {
        var finAreaM2 = 12, finCl = 1.2;
        var aGridMax = Math.min(10, core.q * finAreaM2 * finCl / bMass);
        var tGoGrid = core.predictCache.timeToIgnite !== null
          ? Math.max(8, core.predictCache.timeToIgnite)
          : Math.max(10, b.altitude / Math.max(50, -b.vrRel) * 1.4);
        var vtDesGrid = clamp(arcError / tGoGrid, -100, 100);
        // Higher fin-guidance gain than the centre core: the side
        // cores have no 6DOF attitude lag to destabilise. Gain is
        // per-core (asymmetry), east and north alike.
        var aGrid = clamp(core.asymmetry.gridGain *
          (vtDesGrid - b.vtRel), -aGridMax, aGridMax);
        var vtDesGridNorth = clamp(northErr / tGoGrid, -100, 100);
        var aGridNorth = clamp(core.asymmetry.gridGain *
          (vtDesGridNorth - vnRel), -aGridMax, aGridMax);
        cfg.extraForce = Sim.vAdd(
          Sim.vScale(b.frame.east, aGrid * bMass),
          Sim.vScale(b.frame.north, aGridNorth * bMass));
      }
      core.propellantKg = Math.max(0, core.propellantKg - cfg.mdot * dt);
      integrate(core, dt, cfg);
      // Reentry heating, same Sutton-Graves model as the centre core;
      // planar attitude, so alpha is the pitch/velocity deviation.
      var thermalAir = airState(core.pos, core.vel, t + dt);
      var rhoNow = Sim.airDensity(EARTH,
        Math.max(0, altitudeOf(core.pos))) *
        (thermalAir.weather?.densityMultiplier ?? 1);
      var speedNow = Sim.vNorm(thermalAir.relative);
      var heat = boosterHeatFlux(rhoNow, speedNow, 0);
      core.peakHeatWm2 = Math.max(core.peakHeatWm2, heat);
      if (altitudeOf(core.pos) < 120000) {
        core.heatLoadJm2 += heat * dt;
        core.thermalRemaining = clamp(
          1 - core.heatLoadJm2 / BOOSTER_DAMAGE_SCALE, 0, 1);
      }
      if (!uncontrolled && core.thermalRemaining <= 0 &&
          (core.phase === 'coast' || core.phase === 'descent' ||
           core.phase === 'entryburn' || core.phase === 'landingburn')) {
        core.phase = 'uncontrolled';
        core.failureReason = core.id + ' thermal breakup — reentry ' +
          'heating exceeded the thermal protection (peak ' +
          Math.round(core.peakHeatWm2 / 1000) + ' kW/m²).';
        emit('thermal-breakup', core.pos, core.vel,
          { core: core.id, reason: core.failureReason });
        warn(core.failureReason);
      }
      // Contact: same success criteria as the centre core.
      if (ground(core.pos, t + dt).clearanceM <= 0 &&
          core.phase !== 'attached') {
        var bt = derived(core.pos, core.vel, t + dt);
        var vTouch = airRelativeVelocity(core.pos, core.vel);
        var speedTouch = Sim.vNorm(vTouch);
        core.touchdownVelocity = vTouch.slice();
        core.touchdownSpeed = speedTouch;
        core.touchdownDownrangeErrorM =
          arcErrorTo(core.pos, t + dt, core.landingSiteDownrangeM);
        var sitePos = targetGroundPosition(t + dt,
          core.landingSiteDownrangeM);
        core.touchdownMissM = Sim.vNorm(Sim.vSub(core.pos, sitePos));
        var success = core.phase !== 'uncontrolled' && speedTouch < 5 &&
          core.touchdownMissM <= opts.landingSiteRadiusM;
        if (!success && !core.failureReason) {
          core.failureReason = speedTouch >= 5
            ? core.id + ' touchdown at ' + speedTouch.toFixed(1) +
              ' m/s exceeded the 5 m/s limit.'
            : core.id + ' landing error ' +
              core.touchdownMissM.toFixed(0) + ' m exceeded the ' +
              opts.landingSiteRadiusM + ' m landing radius.';
        }
        core.phase = success ? 'landed' : 'crashed';
        core.throttle = 0;
        var rHat = Sim.vUnit(core.pos);
        core.pos = Sim.vScale(rHat, R_EARTH +
          ground(core.pos, t + dt).heightM);
        var airVel = airRelativeVelocity(core.pos, [0, 0, 0]);
        core.vel = [-airVel[0], -airVel[1], 0];
        core.actualThrustN = 0; core.massFlowKgS = 0;
        events.push({
          type: 'touchdown', t: t + dt, core: core.id,
          altitude: altitudeOf(core.pos),
          velocity: Sim.vNorm(core.vel),
          touchdownSpeed: speedTouch, success: success,
          downrangeErrorM: core.touchdownDownrangeErrorM,
          missDistanceM: core.touchdownMissM,
          failureReason: core.failureReason
        });
      }
    }

    function stepBooster(dt) {
      var b = derived(booster.pos, booster.vel);
      var clearance=ground(booster.pos,t).clearanceM;
      var bMass = VEHICLE.stage1.dryMassKg + booster.propellantKg;
      booster.q = missionPressure(booster.pos, booster.vel,t);
      // Landing-site geometry in the rotating frame.
      var targeted=Number.isFinite(centreSiteDownrangeM);
      var arcError = targeted ? arcErrorTo(booster.pos, t, centreSiteDownrangeM) : 0; // No target: arrest lateral velocity, not position.
      var centreSitePos = targeted
        ? targetGroundPosition(t, centreSiteDownrangeM, centreSiteHat0) : null;
      var northErrC = centreSitePos
        ? Sim.vDot(Sim.vSub(centreSitePos, booster.pos), b.frame.north) : 0;
      var gLocal = Sim.gravityAtAltitude(EARTH, Math.max(0, b.altitude));
      var tFall = (b.vrRel + Math.sqrt(Math.max(0,
        b.vrRel * b.vrRel + 2 * gLocal * Math.max(0, clearance)))) / gLocal;
      var vtDesRel = clamp(1.15 * arcError / Math.max(30, tFall), -650, 650);
      var vnDesRel = clamp(1.15 * northErrC / Math.max(30, tFall), -650, 650);
      var desiredYawDeg = 0;

      var cfg = null;
      var cd = 1.5; // base-first descent + grid fins, frontal-area Cd
      booster.throttle = 0;
      // Desired pitch for this step (slew-limited); the 6DOF servo
      // tracks it. Manual mode drives it from the user's pitch command.
      var desiredPitch = boosterDesiredPitch;
      var thrustN = 0, thrustIsp = 300;
      // Expendable centre core (Heavy, insufficient reserve): no
      // control burns at all, ballistic fall to impact.
      var uncontrolled = boosterPhase === 'uncontrolled' ||
        boosterPhase === 'expendable';
      var droneshipRecovery = isHeavy() &&
        centreRecoveryMode === 'droneship';
      // Manual return control applies only to the selected booster;
      // the others stay guided.
      var manual = manualFor('centre');
      var manualThrottleScale = manual &&
        (isHeavy() || controlBoosterExplicit) &&
        manualThrottle !== null && manualThrottle !== undefined
        ? manualThrottle : 1;

      if (uncontrolled) {
        // No control, no thrust: the vehicle falls ballistically with
        // drag only, still tumbling under the aerodynamic moment.
        desiredPitch = boosterDesiredPitch;
      } else if (boosterPhase === 'flip' || boosterPhase === 'boostback') {
        var upAngleDeg = clamp(28 - b.vrRel / 50, 8, 28);
        var targetPitch = Math.PI - upAngleDeg * DEG; // thrust west + up
        // Heavy droneship recovery: no boostback — the ship is
        // stationed downrange, so the centre core keeps its downrange
        // velocity, orients engines-first, and coasts to entry.
        if (droneshipRecovery) targetPitch = Math.PI / 2;
        if (manual) {
          targetPitch = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
        }
        // Keep the inherited separation attitude until the independent
        // reference points have diverged enough for the interstage/nozzle.
        // This works for manual or automatic staging at any mission time.
        var separationGapM = Sim.vNorm(Sim.vSub(main.pos, booster.pos));
        var clearForFlip = boosterPhase !== 'flip' || separationGapM >= 12;
        desiredPitch = clearForFlip ? slewPitch(boosterDesiredPitch, targetPitch, 8, dt) : boosterDesiredPitch;
        var aligned = Math.abs(wrapPi(targetPitch - booster.pitch)) < 20 * DEG;
        if (boosterPhase === 'flip' && clearForFlip && aligned && t - sepTime > 4) {
          if (droneshipRecovery) {
            boosterPhase = 'coast'; // no boostback burn, see above
          } else {
            boosterPhase = 'boostback';
            if (!boostbackIgnited) {
              boostbackIgnited = true;
              emit('boostback', booster.pos, booster.vel,
                isHeavy() ? { core: 'centre' } : {});
            }
          }
        }
        if (boosterPhase === 'boostback') {
          var floorKgC = boosterReturnFloorKg !== null
            ? boosterReturnFloorKg : recoveryFloorKg(b.speedRel);
          desiredYawDeg = Math.atan2(vnDesRel - b.vnRel,
            Math.max(50, b.vtRel - vtDesRel)) / DEG;
          if ((b.vtRel <= vtDesRel + 20 &&
                Math.abs(b.vnRel - vnDesRel) <= 25) ||
              booster.propellantKg <= floorKgC) {
            if (booster.propellantKg <= floorKgC &&
                Math.hypot(Math.max(0, b.vtRel - vtDesRel),
                  b.vnRel - vnDesRel) > 100 && !boosterReturnShortfall) {
              // Boostback ran dry before the return velocity was killed:
              // the booster cannot reach the site. Recorded, not hidden.
              boosterReturnShortfall = 'Boostback propellant exhausted with ' +
                Math.round(Math.hypot(Math.max(0, b.vtRel - vtDesRel),
                  b.vnRel - vnDesRel)) +
                ' m/s of return velocity still to kill — the booster cannot reach the landing site.';
              warn(boosterReturnShortfall);
            }
            boosterPhase = 'coast';
          } else {
            var engB = merlinAt(b.altitude, 3);
            booster.throttle = manualThrottleScale;
            thrustN = engB.thrustN * booster.throttle * opts.thrustScale;
            thrustIsp = engB.ispS;
            cfg = thrustConfig(null, thrustN, thrustIsp,
              booster.propellantKg, dt, bMass,
              VEHICLE.stage1.dryMassKg, cd);
          }
        }
      }
      if (boosterPhase === 'coast' || boosterPhase === 'descent') {
        var coastTarget = Math.PI / 2;
        if (b.speedRel > 120 && (b.vrRel < 0 || b.altitude < 45000)) {
          // Engines-first along the velocity vector in sensible
          // air, blending to vertical as speed falls. Holding the
          // axis vertical while the velocity is still strongly
          // horizontal flies broadside: in US76 air the descent
          // speed is higher and the destabilising aero moment at
          // large alpha exceeds fin+RCS authority (the 40 t RTLS
          // tumble), and Sutton-Graves heating grows with sin^2
          // alpha. Real grid-fin descent is velocity-aligned.
          var alignW = clamp((b.speedRel - 120) / 280, 0, 1);
          var alignDir = Sim.vUnit(Sim.vAdd(
            Sim.vScale(b.frame.up, 1 - alignW),
            Sim.vScale(b.vRel, -alignW / b.speedRel)));
          coastTarget = pitchOfDir(alignDir, b.frame);
          desiredYawDeg = Math.asin(clamp(
            Sim.vDot(alignDir, b.frame.north), -1, 1)) / DEG;
        }
        if (manual) {
          coastTarget = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
        }
        desiredPitch = slewPitch(boosterDesiredPitch, coastTarget, 6, dt);
        /* Coast correction burn (RTLS centre / Falcon 9): same
         * predicted-impact targeting as the side cores. The
         * droneship centre needs none — the ship stations at the
         * predicted touchdown point instead. */
        if (boosterPhase === 'coast' && !manual && !uncontrolled &&
            !droneshipRecovery && targeted && b.altitude > 55000) {
          var floorKgCoastC = boosterReturnFloorKg !== null
            ? boosterReturnFloorKg : recoveryFloorKg(b.speedRel);
          if (boosterCorrectionDvMps === 0 &&
              booster.propellantKg > floorKgCoastC - 1000 &&
              t - boosterImpactCache.t >= 15) {
            var predC = predictReturnTouchdown(booster.pos,
              booster.vel, booster.propellantKg,
              centreSiteDownrangeM, 'rtls', cd, 0.5, 0, null, 0,
              centreSiteHat0, 0, true);
            boosterImpactCache = { t: t, errorM: predC.errorM,
              tGoS: predC.tGoS };
            if (Math.abs(predC.errorM) > 60 ||
                Math.abs(predC.northErrorM) > 60) {
              boosterCorrectionDvMps = clamp(
                -predC.errorM / Math.max(60, predC.tGoS), -40, 40);
              boosterCorrectionDvNorthMps = clamp(
                -predC.northErrorM / Math.max(60, predC.tGoS), -40, 40);
              boosterCorrectionStartVt = b.vtRel;
              boosterCorrectionStartVn = b.vnRel;
            }
          }
          if (boosterCorrectionDvMps !== 0 ||
              boosterCorrectionDvNorthMps !== 0) {
            var achievedC = b.vtRel - boosterCorrectionStartVt;
            var achievedCN = b.vnRel - boosterCorrectionStartVn;
            var dvMagC = Math.hypot(boosterCorrectionDvMps,
              boosterCorrectionDvNorthMps);
            var achievedMagC = dvMagC > 0
              ? (achievedC * boosterCorrectionDvMps +
                 achievedCN * boosterCorrectionDvNorthMps) / dvMagC : 0;
            if (achievedMagC >= dvMagC ||
                booster.propellantKg <= floorKgCoastC - 1500) {
              boosterCorrectionDvMps = 0;
              boosterCorrectionDvNorthMps = 0;
              boosterCorrectionStartVt = null;
              boosterCorrectionStartVn = null;
              boosterImpactCache.t = t;
            } else {
              var corrTargetC = boosterCorrectionDvMps > 0
                ? 0 : Math.PI;
              desiredYawDeg = Math.atan2(boosterCorrectionDvNorthMps,
                Math.abs(boosterCorrectionDvMps)) / DEG *
                (boosterCorrectionDvMps > 0 ? 1 : -1);
              desiredPitch = slewPitch(boosterDesiredPitch,
                corrTargetC, 10, dt);
              if (Math.abs(wrapPi(corrTargetC - booster.pitch)) <
                  25 * DEG) {
                var engCorrC = merlinAt(b.altitude, 3);
                booster.throttle = 1;
                thrustN = engCorrC.thrustN * opts.thrustScale;
                thrustIsp = engCorrC.ispS;
                cfg = thrustConfig(null, thrustN, thrustIsp,
                  booster.propellantKg, dt, bMass,
                  VEHICLE.stage1.dryMassKg, cd);
              }
            }
          }
        }
        /* Descent grid-fin bias: the stationing/coast prediction
         * cannot perfectly model entry-burn attitude lag and the
         * landing burn, so once in descent re-predict from the
         * actual state every 10 s and bias the grid-fin velocity
         * target by the predicted miss over the time remaining.
         * The fins then brake more or less to walk the touchdown
         * point onto the site while they still have authority. */
        if (boosterPhase === 'descent' && !manual && !uncontrolled &&
            targeted && b.altitude > 15000 && b.altitude < 45000 &&
            t - boosterDescentPredictT >= 5) {
          boosterDescentPredictT = t;
          var predD = predictReturnTouchdown(booster.pos, booster.vel,
            booster.propellantKg, centreSiteDownrangeM,
            droneshipRecovery ? 'droneship' : 'rtls', cd, 0.5,
            boosterGridBiasMps, null, 0, centreSiteHat0,
            boosterGridBiasNorthMps, true);
          boosterGridBiasMps = clamp(boosterGridBiasMps -
            predD.errorM / Math.max(15, predD.tGoS * 0.5), -80, 80);
          boosterGridBiasNorthMps = clamp(boosterGridBiasNorthMps -
            predD.northErrorM / Math.max(15, predD.tGoS * 0.5), -80, 80);
          /* Grid fins saturate braking a fast centre core, so a
           * predicted miss in descent cannot always be finned
           * away. A short horizontal correction burn (the entry
           * burn's targeting extension) shifts the impact point;
           * it may spend into the landing-reserve margin, which
           * the landing burn does not fully need, but never below
           * reserve minus 1.2 t. */
          if (boosterDescentCorrDvMps === 0 &&
              boosterDescentCorrDvNorthMps === 0 && droneshipRecovery &&
              booster.propellantKg < 8000 &&
              Math.hypot(predD.errorM, predD.northErrorM) > 15 &&
              b.altitude > 12000 &&
              booster.propellantKg >
                boosterLandingReserveKg(bMass) - 900) {
            // Only a retrograde correction is flyable in descent:
            // accelerating downrange would flip the core nose-first
            // into the flow and tumble it. Predicted-short is
            // handled by entry-cutoff targeting and the fins.
            boosterDescentCorrDvMps = Math.min(0, clamp(
              -2.5 * predD.errorM / Math.max(30, predD.tGoS), -20, 20));
            boosterDescentCorrDvNorthMps = clamp(
              -2.5 * predD.northErrorM / Math.max(30, predD.tGoS), -20, 20);
            boosterDescentCorrStartVt = b.vtRel;
            boosterDescentCorrStartVn = b.vnRel;
          }
        }
        if (boosterPhase === 'descent' && !manual && !uncontrolled &&
            (boosterDescentCorrDvMps !== 0 ||
             boosterDescentCorrDvNorthMps !== 0)) {
          var achievedD = b.vtRel - boosterDescentCorrStartVt;
          var achievedDN = b.vnRel - boosterDescentCorrStartVn;
          var dvMagD = Math.hypot(boosterDescentCorrDvMps,
            boosterDescentCorrDvNorthMps);
          var achievedMagD = dvMagD > 0
            ? (achievedD * boosterDescentCorrDvMps +
               achievedDN * boosterDescentCorrDvNorthMps) / dvMagD : 0;
          if (achievedMagD >= dvMagD ||
              b.altitude < 15000 ||
              booster.propellantKg <=
                boosterLandingReserveKg(bMass) - 1200) {
            boosterDescentCorrDvMps = 0;
            boosterDescentCorrDvNorthMps = 0;
            boosterDescentCorrStartVt = null;
            boosterDescentCorrStartVn = null;
            boosterDescentPredictT = t;
          } else {
            // Burn along/against the velocity vector: the core is
            // already engines-first, so thrust acts immediately
            // instead of waiting for a slew to horizontal, and a
            // single engine stretches the burn over the attitude
            // servo's response time.
            var corrDirD = Sim.vUnit(Sim.vAdd(
              Sim.vScale(b.vRel, -1 / Math.max(1, b.speedRel)),
              Sim.vScale(b.frame.north, clamp(
                boosterDescentCorrDvNorthMps / 20, -1, 1))));
            var corrTargetD = pitchOfDir(corrDirD, b.frame);
            desiredYawDeg = Math.asin(clamp(
              Sim.vDot(corrDirD, b.frame.north), -1, 1)) / DEG;
            desiredPitch = slewPitch(boosterDesiredPitch, corrTargetD,
              10, dt);
            if (Math.abs(wrapPi(corrTargetD - booster.pitch)) <
                25 * DEG) {
              var engCorrD = merlinAt(b.altitude, 1);
              booster.throttle = 1;
              thrustN = engCorrD.thrustN * opts.thrustScale;
              thrustIsp = engCorrD.ispS;
              cfg = thrustConfig(null, thrustN, thrustIsp,
                booster.propellantKg, dt, bMass,
                VEHICLE.stage1.dryMassKg, cd);
            }
          }
        }
        // The centre core enters far faster than an RTLS booster, so
        // its entry burn ignites higher (80 km) to shed speed before
        // peak heating.
        var entryIgniteAltM = droneshipRecovery ? 80000 : 52000;
        if (b.vrRel < 0 && b.altitude < entryIgniteAltM && b.speedRel > 700 &&
            !entryIgnited) {
          boosterPhase = 'entryburn'; entryIgnited = true;
          emit('entryburn', booster.pos, booster.vel,
            isHeavy() ? { core: 'centre' } : {});
        } else if (b.altitude < 45000) {
          boosterPhase = 'descent';
        }
      }
      if (boosterPhase === 'entryburn') {
        /* Droneship entry-burn targeting: the entry burn is the
         * strongest targeting actuator left — shedding more or less
         * speed moves the touchdown point kilometres. Re-predict
         * the return every 10 s of the burn and shift the cutoff
         * speed so the predicted touchdown walks onto the ship:
         * predicted short (west) raises the cutoff (burn less,
         * keep downrange velocity), predicted long lowers it.
         * Bounded 750-1350 m/s so thermal protection still gets a
         * real entry burn. */
        if (droneshipRecovery && !manual && !uncontrolled &&
            targeted && t - boosterEntryPredictT >= 10) {
          boosterEntryPredictT = t;
          var predE = predictReturnTouchdown(booster.pos, booster.vel,
            booster.propellantKg, centreSiteDownrangeM, 'droneship',
            cd, 0.5, boosterGridBiasMps, boosterEntryCutoffMps,
            boosterEntryUpBlend, centreSiteHat0,
            boosterGridBiasNorthMps, true);
          boosterEntryCutoffMps = clamp(boosterEntryCutoffMps -
            2 * predE.errorM / Math.max(30, predE.tGoS),
            bMass > 60000 ? 520 : 750, 1350);
          // Direction targeting for the propellant-limited case,
          // where the burn ends on the landing-reserve floor and
          // the cutoff never binds: predicted short blends the
          // thrust upward (shed vertical speed, preserve downrange
          // velocity), predicted long returns to fully retrograde.
          boosterEntryUpBlend = clamp(boosterEntryUpBlend -
            predE.errorM / 8000, 0, 0.85);
        }
        // Entry burn: thrust mostly up / retrograde blend, so vertical
        // speed is killed without erasing the return horizontal velocity.
        // Droneship centre: fully retrograde, shedding total speed.
        var retro = droneshipRecovery
          ? Sim.vUnit(Sim.vAdd(
              Sim.vScale(b.frame.up, boosterEntryUpBlend),
              Sim.vScale(b.vRel,
                -(1 - boosterEntryUpBlend) / Math.max(1, b.speedRel))))
          : Sim.vUnit(Sim.vAdd(Sim.vScale(b.frame.up, 0.9),
              Sim.vScale(b.vRel, -0.35 / Math.max(1, b.speedRel))));
        var entryTarget = pitchOfDir(retro, b.frame);
        desiredYawDeg = Math.asin(clamp(
          Sim.vDot(retro, b.frame.north), -1, 1)) / DEG;
        if (manual) {
          entryTarget = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
        }
        desiredPitch = slewPitch(boosterDesiredPitch, entryTarget, 10, dt);
        if ((droneshipRecovery
              ? b.speedRel <= boosterEntryCutoffMps
              : b.vrRel >= -600) ||
            b.altitude <= 12000 ||
            booster.propellantKg <= boosterLandingReserveKg(bMass) * (droneshipRecovery ? 1.35 : 1)) {
          boosterPhase = 'descent';
        } else {
          var engE = merlinAt(b.altitude, 3);
          booster.throttle = manualThrottleScale;
          thrustN = engE.thrustN * booster.throttle * opts.thrustScale;
          thrustIsp = engE.ispS;
          cfg = thrustConfig(null, thrustN, thrustIsp,
            booster.propellantKg, dt, bMass,
            VEHICLE.stage1.dryMassKg, cd);
        }
      }
      if (boosterPhase === 'descent' || boosterPhase === 'landingburn') {
        // Suicide-burn ignition: ignite when altitude reaches the
        // stopping distance at ~80% thrust. A core still heavy
        // with reserve propellant cannot even hover on one Merlin
        // (90 t aboard: aMax 7.3 m/s^2 < g), so the landing burn
        // lights three engines when one cannot brake the mass —
        // the same 3-engine option real Falcon landing burns use.
        var engL1 = merlinAt(b.altitude, 1);
        // Latch the engine count at ignition: recomputing it as
        // propellant burns flipped a heavy core 3->1 engines
        // mid-burn and collapsed its braking authority.
        if (boosterPhase === 'landingburn' &&
            boosterLandingEngines === null) {
          boosterLandingEngines =
            engL1.thrustN * opts.thrustScale / bMass < 1.6 * gLocal
              ? 3 : 1;
        }
        var landingEngines = boosterLandingEngines !== null
          ? boosterLandingEngines
          : (engL1.thrustN * opts.thrustScale / bMass < 1.6 * gLocal
              ? 3 : 1);
        var engL = merlinAt(b.altitude, landingEngines);
        var aMax = engL.thrustN * opts.thrustScale / bMass;
        // Drag is a major brake at descent speeds; ignition timing and
        // the descent profile must credit it (discounted, as it fades
        // as speed drops) or the booster stops above the ground, where
        // minimum engine thrust exceeds weight and it climbs away.
        var aDrag = booster.q * cd * VEHICLE.referenceAreaM2 / bMass;
        var aDragUp = b.speedRel > 1 ? aDrag * (-b.vrAir / b.speedRel) : 0;
        var aDragEast = b.speedRel > 1 ? aDrag * (-b.vtAir / b.speedRel) : 0;
        var brakeAccel = Math.max(3, 0.8 * aMax - gLocal + 0.45 * aDragUp);
        var profileBrake = Math.min(15, Math.max(3, 0.75 * (aMax - gLocal) + 0.2 * aDragUp));
        var igniteAlt = predictedIgniteAlt();
        lastIgniteAltM = igniteAlt; // cue hook: landing-burn window
        // Droneship centre ignites higher: it still carries large
        // horizontal velocity the landing burn must kill as well.
        var igniteAtM = igniteAlt === null ? null
          : igniteAlt * (droneshipRecovery ? 1.35 : 1.15);
        if (boosterPhase === 'descent' && b.vrRel < -20 &&
            (igniteAtM === null ? b.altitude <= 12000
              : b.altitude <= igniteAtM)) {
          boosterPhase = 'landingburn';
          if (!landingIgnited) {
            landingIgnited = true;
            emit('landingburn', booster.pos, booster.vel,
              isHeavy() ? { core: 'centre' } : {});
          }
        }
        if (boosterPhase === 'landingburn') {
          /* Powered-descent guidance: desired velocity profile
           * vrDes(h) = -sqrt(2 a_brake h) (zero at the ground), plus
           * horizontal PD toward the site; thrust vector = m(aDes - g). */
          var vrDes = -Math.sqrt(2 * profileBrake * Math.max(0, clearance - 2)) - 2;
          // Horizontal target stays active low (fade only below 30 m):
          // killing horizontal velocity matters, but so does the last
          // position error — the old 50 m fade left the booster drifting
          // at touchdown on retargeted sites.
          // Desired horizontal velocity toward the site, capped by
          // what the remaining descent time can still kill: the old
          // altitude fade held -45 m/s to 30 m and touched down at
          // 35 m/s horizontal whenever the site was far away.
          var tGoLand = Math.max(1,
            Math.abs(b.vrRel) / Math.max(5, profileBrake));
          var vtCap = Math.min(45, 2.4 * tGoLand);
          var vtDes = clamp(clamp(
              arcError / Math.max(6, tGoLand * 0.25), -45, 45),
            -vtCap, vtCap);
          // Feedforward brakeAccel tracks the suicide-burn profile;
          // PD term corrects profile error.
          var aDesUp = clamp(profileBrake + 1.1 * (vrDes - b.vrRel),
            -2, aMax);
          var aDesEast = clamp((vtDes - b.vtRel) * 1.0, -9, 9);
          // Tilt cap: horizontal correction is limited to ~20 deg
          // of thrust tilt against the actual vertical thrust
          // component. Uncapped, a large horizontal error at high
          // drag (where the vertical component collapses) commanded
          // a near-horizontal thrust the attitude servo could not
          // track, and the centre core tumbled in the landing burn.
          var tiltLimit = (droneshipRecovery ? 0.55 : 0.5) *
            Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax);
          aDesEast = clamp(aDesEast, -tiltLimit, tiltLimit);
          var vnDes = clamp(clamp(
              northErrC / Math.max(6, tGoLand * 0.25), -45, 45),
            -vtCap, vtCap);
          var aDragNorth = b.speedRel > 1
            ? aDrag * (-b.vnRel / b.speedRel) : 0;
          var aDesNorth = clamp(clamp((vnDes - b.vnRel) * 1.0, -9, 9),
            -tiltLimit, tiltLimit);
          var thrustAccel = Sim.vAdd(Sim.vAdd(
            Sim.vScale(b.frame.up,
              Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax)),
            Sim.vScale(b.frame.east, aDesEast - aDragEast)),
            Sim.vScale(b.frame.north, aDesNorth - aDragNorth));
          var aThrust = Sim.vNorm(thrustAccel);
          var aCmd = clamp(aThrust, 0.4 * aMax / (engL.thrustN / engL1.thrustN), aMax);
          var dir = aThrust > 0 ? Sim.vScale(thrustAccel, 1 / aThrust)
                                : b.frame.up;
          // Never command a downward thrust: when the vehicle is
          // slower than the profile (drag already braking harder than
          // the profile wants) the engine cuts and the vehicle falls
          // on drag until it is faster than the profile again. A
          // downward thrust command would swing the attitude through
          // 180° and tumble the booster. While cut, HOLD the attitude
          // instead of slewing to straight up — the engine is off so
          // the thrust direction does not matter, and slewing up and
          // back on every reignition jerks the vehicle into a spin.
          if (aDesUp <= 0) {
            aCmd = 0;
            desiredPitch = boosterDesiredPitch;
          } else {
            // Slew-limit the commanded attitude so the 6DOF servo can
            // track it; an unslewed command swings faster than the
            // vehicle can rotate and the thrust goes the wrong way.
            desiredPitch = slewPitch(boosterDesiredPitch,
              pitchOfDir(dir, b.frame), 10, dt);
            desiredYawDeg = Math.asin(clamp(
              Sim.vDot(dir, b.frame.north), -1, 1)) / DEG;
          }
          if (manual) {
            desiredPitch = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
          }
          aCmd *= manualThrottleScale;
          booster.throttle = aMax > 0 ? aCmd / aMax : 0;
          thrustN = aCmd * bMass;
          thrustIsp = engL.ispS;
          cfg = thrustConfig(null, thrustN, thrustIsp,
            booster.propellantKg, dt, bMass,
            VEHICLE.stage1.dryMassKg, cd);
          if (!manual && aCmd > 0) {
            // Lag the commanded thrust direction at the rate the
            // attitude servo can actually slew (the prediction
            // models the same lag). While the servo tracks within
            // 25 deg the burn flies this direction; beyond that
            // the quaternion direction takes over and a real loss
            // of attitude control has real consequences.
            if (!boosterLandingDirLag) {
              boosterLandingDirLag = dir.slice();
            } else {
              var cosLag = clamp(Sim.vDot(boosterLandingDirLag, dir), -1, 1);
              var angLag = Math.acos(cosLag);
              var fLag = angLag > 1e-6
                ? Math.min(1, 12 * DEG * dt / angLag) : 1;
              boosterLandingDirLag = Sim.vUnit(Sim.vAdd(
                Sim.vScale(boosterLandingDirLag, 1 - fLag),
                Sim.vScale(dir, fLag)));
            }
            cfg.landingDirLag = boosterLandingDirLag;
          }
        }
      }
      boosterDesiredPitch = desiredPitch;
      boosterDesiredYawDeg += clamp(
        clamp(desiredYawDeg, -60, 60) - boosterDesiredYawDeg,
        -6 * dt, 6 * dt);
      // The 6DOF attitude servo runs every booster step; the thrust
      // direction comes from its quaternion, not from the desired pitch.
      var thrustDir = stepBoosterAttitude(dt, desiredPitch, b.frame,
        thrustN, !uncontrolled, boosterDesiredYawDeg);
      if (cfg) {
        cfg.thrustDir = cfg.landingDirLag &&
          boosterAtt.attitudeErrorDeg < 25
          ? cfg.landingDirLag : thrustDir;
      } else {
        cfg = thrustConfig(thrustDir, 0, 300, 0, dt,
          bMass, VEHICLE.stage1.dryMassKg, cd);
        // Grid-fin aero control authority during descent: lateral force
        // toward the site, limited by dynamic pressure.
        if ((boosterPhase === 'descent' || boosterPhase === 'coast') &&
            b.altitude < 45000 && b.vrRel < 0) {
          var finAreaM2 = 12, finCl = 1.2;
          var aGridMax = Math.min(10, booster.q * finAreaM2 * finCl / bMass);
          // Time to landing-burn ignition from the drag-only predictor
          // (the fins must deliver the state at ignition, not at the
          // ground — using the time to ground overestimates the time
          // available and leaves a sideways drift for the burn).
          var tGoGrid = lastTimeToIgniteS !== null
            ? Math.max(8, lastTimeToIgniteS)
            : Math.max(10, b.altitude / Math.max(50, -b.vrRel) * 1.4);
          var vtDesGrid = clamp(arcError / tGoGrid, -100, 100) +
            boosterGridBiasMps;
          var aGrid = clamp(0.5 * (vtDesGrid - b.vtRel), -aGridMax, aGridMax);
          var vnDesGrid = clamp(northErrC / tGoGrid, -100, 100) +
            boosterGridBiasNorthMps;
          var aGridNorth = clamp(0.5 * (vnDesGrid - b.vnRel),
            -aGridMax, aGridMax);
          cfg.extraForce = Sim.vAdd(
            Sim.vScale(b.frame.east, aGrid * bMass),
            Sim.vScale(b.frame.north, aGridNorth * bMass));
        }
      }
      var beforeContact={pos:booster.pos.slice(),vel:booster.vel.slice()};
      booster.propellantKg = Math.max(0, booster.propellantKg - cfg.mdot * dt);
      integrate(booster, dt, cfg);
      // Booster pitch is the actual attitude now, read from the quaternion.
      booster.pitch = pitchOfDir(thrustDir, b.frame);
      // Reentry heating from the live state and attitude.
      var thermalAir=airState(booster.pos,booster.vel,t+dt);
      var rhoNow = Sim.airDensity(EARTH, Math.max(0, altitudeOf(booster.pos)))*(thermalAir.weather?.densityMultiplier??1);
      var speedNow = Sim.vNorm(thermalAir.relative);
      stepBoosterThermal(dt, rhoNow, speedNow, boosterAtt.alphaDeg);

      // Loss of control / thermal failure: the return is over, the
      // booster falls ballistically. Both are physical outcomes of the
      // state, never a refusal.
      if (!uncontrolled &&
          (boosterPhase === 'coast' || boosterPhase === 'descent' ||
           boosterPhase === 'entryburn' || boosterPhase === 'landingburn' ||
           boosterPhase === 'expendable')) {
        // Thermal destruction takes precedence: when the heating has
        // consumed the thermal protection the structure is gone, and a
        // tumble that follows is a consequence, not the cause.
        if (boosterThermal.thermalRemaining <= 0) {
          boosterPhase = 'uncontrolled';
          boosterFailureReason = 'Thermal breakup — reentry heating exceeded the booster thermal protection (peak ' +
            Math.round(boosterThermal.peakHeatWm2 / 1000) +
            ' kW/m², dose ' +
            (boosterThermal.heatLoadJm2 / 1e6).toFixed(0) +
            ' MJ/m²).';
          emit('thermal-breakup', booster.pos, booster.vel, {
            reason: boosterFailureReason,
            peakHeatWm2: boosterThermal.peakHeatWm2,
            heatLoadJm2: boosterThermal.heatLoadJm2
          });
          warn(boosterFailureReason);
        }
        var omegaMag = Sim.vNorm(boosterAtt.angularVelocity);
        // A tumble is an aerodynamic loss of control: it only counts
        // where there is air to tumble in. Above the atmosphere the
        // axis legitimately rotates through 90° to the flow (the flip).
        // The trigger is the vehicle spinning: a sustained angular
        // rate the actuators cannot arrest. (An attitude-error
        // criterion was tried and removed: a servo lagging a
        // fast-moving target by 30°+ is normal tracking, not a loss
        // of control.)
        if (boosterPhase !== 'uncontrolled' && booster.q > 1000 && b.altitude < 100000 &&
            omegaMag > TUMBLE_OMEGA_RAD_S) {
          boosterTumbleTimerS += dt;
          if (boosterTumbleTimerS > 1) {
            boosterPhase = 'uncontrolled';
            boosterAtt.tumble = true;
            boosterFailureReason = 'Tumble — angular rate ' +
              (omegaMag / DEG).toFixed(0) + '°/s, angle of attack ' +
              boosterAtt.alphaDeg.toFixed(0) +
              '°: attitude control authority exceeded, the booster is no longer steerable.';
            emit('tumble', booster.pos, booster.vel, {
              reason: boosterFailureReason,
              omegaDegS: omegaMag / DEG, alphaDeg: boosterAtt.alphaDeg
            });
            warn(boosterFailureReason);
          }
        } else {
          boosterTumbleTimerS = 0;
        }
      }

      // Resolve contact against the same elevation used for burn prediction.
      if (ground(booster.pos,t+dt).clearanceM <= 0 && boosterPhase !== 'attached') {
        // Resolve surface crossing inside the final integrator interval.
        // The endpoint may already be below ground; evaluating that
        // endpoint overstates impact and misses the actual contact time.
        var impactLo=0,impactHi=dt,impactState;
        for(var j=0;j<20;j++){
          var tau=(impactLo+impactHi)/2;
          var sample={pos:beforeContact.pos.slice(),vel:beforeContact.vel.slice()};
          integrate(sample,tau,cfg);
          if(ground(sample.pos,t+tau).clearanceM>0)impactLo=tau;else{impactHi=tau;impactState=sample;}
        }
        var contactDt=impactHi;
        if(impactState){booster.pos=impactState.pos;booster.vel=impactState.vel;}
        booster.propellantKg+=cfg.mdot*(dt-contactDt);
        var site=ground(booster.pos,t+contactDt);
        var bt = derived(booster.pos, booster.vel,t+contactDt);
        var vTouch = airRelativeVelocity(booster.pos,booster.vel); // ground-relative velocity, excludes wind
        var speedTouch = Sim.vNorm(vTouch);
        booster.touchdownVelocity = vTouch.slice();
        booster.touchdownSpeed = speedTouch;
        booster.touchdownDownrangeErrorM = targeted ? arcErrorTo(booster.pos, t + contactDt, centreSiteDownrangeM) : null;
        var sitePos = targeted?targetGroundPosition(t + contactDt, centreSiteDownrangeM, centreSiteHat0):null;
        booster.touchdownMissM = sitePos?Sim.vNorm(Sim.vSub(booster.pos, sitePos)):null;
        booster.contact={positionM:booster.pos.slice(),velocityMps:booster.vel.slice(),downrangeM:downrangeOf(booster.pos,t+contactDt),targeted:targeted,terrainUnverified:true,projectedGeography:site.geo,terrainElevationM:site.elevationM,terrainSource:site.elevationM===null?null:surface.dem.source||'provided elevation grid',referenceElevationM:datum,contactAltitudeM:site.heightM,terrainCollisionMode:site.elevationM===null?'reference-sphere':'coarse-geographic-elevation'};
        // Position is judged by the 3D miss distance from the site
        // (downrange error plus any out-of-plane drift from a yawed
        // attitude); in-plane it equals the downrange error.
        var stability=assessTouchdown({position:booster.pos,axis:Sim.quatRotate(boosterAtt.quaternion,[1,0,0]),
          relativeVelocity:vTouch,angularVelocityRadS:boosterAtt.angularVelocity,massKg:VEHICLE.stage1.dryMassKg+booster.propellantKg},opts.touchdownModel);
        booster.contact.stability=stability;
        var localNormal=coarseNormal(booster.pos,t+contactDt);
        // Avoid a costly diagnostic on high-speed destructive impacts.
        if(speedTouch<15&&stability.tiltDeg<60){
          contactSession=createFootContact({position:booster.pos,quaternion:boosterAtt.quaternion,
            relativeVelocity:vTouch,angularVelocityRadS:boosterAtt.angularVelocity,
            massKg:VEHICLE.stage1.dryMassKg+booster.propellantKg,surfaceNormal:localNormal},opts.touchdownModel);
          contactEpoch=t+contactDt;
          contactNormalSource=localNormal?'coarse DEM gradient':'assumed radial plane';
          booster.contact.footLoads=Object.assign(contactSession.report(),{surfaceNormalSource:contactNormalSource});
        }else booster.contact.footLoads={status:'outside-diagnostic-envelope',diagnosticOnly:true,dynamicSurvivalVerified:false};
        var kinematicSuccess = boosterPhase !== 'uncontrolled' && boosterPhase !== 'expendable' && speedTouch < 5 && (!targeted||booster.touchdownMissM <= opts.landingSiteRadiusM);
        var success = kinematicSuccess && stability.status!=='outside-assumed-support';
        booster.contact.kinematicSuccess=kinematicSuccess;
        // The legacy success flag means only the modeled kinematic criteria.
        // Neither target selection nor low contact speed verifies actual terrain.
        booster.contact.outcome=success?(targeted?'target-contact-unverified':'low-speed-contact-unverified'):'impact';
        booster.contact.surfaceVerified=false;
        if (!success && !boosterFailureReason) {
          if (kinematicSuccess && stability.status==='outside-assumed-support') {
            boosterFailureReason='Touchdown attitude is outside the provisional flat-plane support polygon.';
          } else if (boosterReturnShortfall) {
            boosterFailureReason = boosterReturnShortfall;
          } else if (speedTouch >= 5) {
            boosterFailureReason = 'Touchdown at ' + speedTouch.toFixed(1) +
              ' m/s exceeded the 5 m/s limit (vertical ' +
              bt.vrRel.toFixed(1) + ' m/s, horizontal ' +
              bt.vtRel.toFixed(1) + ' m/s) — the landing burn could not stop the descent in time.';
          } else {
            boosterFailureReason = 'Landing error ' +
              booster.touchdownMissM.toFixed(0) +
              ' m exceeded the ' + opts.landingSiteRadiusM +
              ' m landing radius — the return guidance could not correct the horizontal error.';
          }
        }
        boosterPhase = success ? 'landed' : 'crashed';
        booster.throttle = 0;
        // Rest on the surface, co-rotating.
        var rHat = Sim.vUnit(booster.pos);
        booster.pos = Sim.vScale(rHat, R_EARTH+site.heightM);
        var airVel = airRelativeVelocity(booster.pos, [0, 0, 0]);
        booster.vel = [-airVel[0], -airVel[1], 0];
        booster.actualThrustN=0;booster.massFlowKgS=0;
        events.push({
          type: 'touchdown', t: t + contactDt, altitude: site.heightM,
          velocity: Sim.vNorm(booster.vel),
          touchdownSpeed: speedTouch, success: success,
          downrangeErrorM: booster.touchdownDownrangeErrorM,
          missDistanceM: booster.touchdownMissM,
          contact:booster.contact,
          failureReason: boosterFailureReason
        });
        // Complete the unused fraction on the rotating surface so all
        // subsequent snapshots retain a common physical epoch.
        advanceGroundedBooster(dt-contactDt);
      }
    }

    function snapshot() {
      var d = derived(main.pos, main.vel);
      var b = derived(booster.pos, booster.vel);
      var el = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
      var snap = {
        t: t, phase: phase, done: done, aborted: aborted,
        vehicle: vehicle,
        controlBooster: controlBooster,
        centreRecoveryMode: refreshCentreRecoveryMode(),
        centreThrottleFactor: isHeavy()
          ? centreThrottleFactorForReserve(opts.stage1ReserveKg) : null,
        position: main.pos.slice(), velocity: main.vel.slice(),
        altitude: d.altitude, speed: Sim.vNorm(main.vel),
        speedRel: d.speedRel, groundSpeedMps:d.groundSpeed,weather:d.weather, vr: d.vr, vt: d.vt,
        flightPathAngleDeg: Math.atan2(d.vr, d.vt) / DEG,
        downrangeM: downrangeOf(main.pos, t),
        pitchRad: main.pitch, pitchDeg: main.pitch / DEG,
        throttle: main.throttle,
        actualThrustN:main.actualThrustN,massFlowKgS:main.massFlowKgS,feltG:main.feltG,forceSource:main.forceSource,
        q: missionPressure(main.pos, main.vel,t),
        dynamicPressure: missionPressure(main.pos, main.vel,t),
        massKg: mainMass(),
        guidance: guidanceMode,
        manual: {
          pitchDeg: manualPitchDeg,
          throttle: manualThrottle,
          yawDeg: manualYawDeg,
          rollDeg: manualRollDeg
        },
        throttleOverride: throttleOverride,
        burnEnabled: burnEnabled,
        target: {
          altitudeM: opts.targetAltitudeM,
          inclinationDeg: opts.targetInclinationDeg,
          flownInclinationDeg: flownInclinationDeg(opts.targetInclinationDeg),
          launchAzimuthDeg: launchAzimuthDeg(opts.targetInclinationDeg),
          launchLatitudeDeg: LAUNCH_LAT_DEG,
          launchLongitudeDeg: LAUNCH_LON_DEG,
          rotationCreditMps: ROTATION_CREDIT_MPS
        },
        stage1ReserveKg: opts.stage1ReserveKg,
        dragonMassKg: opts.dragonMassKg-(escape?.spentKg||0),
        escape:escape?{...escape}:null,
        spentUpper:spentUpper?{position:spentUpper.pos.slice(),velocity:spentUpper.vel.slice(),massKg:spentUpper.mass,propellantKg:spentUpper.propellantKg}:null,
        propellant: {
          // stage1Kg is the centre core, kept for compatibility;
          // sideKg is per side booster (sideTotalKg both together).
          stage1Kg: boosterPhase === 'attached' ? s1Prop : booster.propellantKg,
          centreKg: boosterPhase === 'attached' ? s1Prop : booster.propellantKg,
          sideKg: isHeavy()
            ? (sidesAttached ? sideProp : sideCores[0].propellantKg) : 0,
          sideLeftKg: isHeavy() ? sideCores[0].propellantKg : 0,
          sideRightKg: isHeavy() ? sideCores[1].propellantKg : 0,
          sideTotalKg: isHeavy()
            ? sideCores[0].propellantKg + sideCores[1].propellantKg : 0,
          stage2Kg: s2Prop,
          stage1Fraction: (boosterPhase === 'attached' ? s1Prop : booster.propellantKg) /
            VEHICLE.stage1.propellantKg,
          stage2Fraction: s2Prop / VEHICLE.stage2.propellantKg
        },
        orbit: {
          apoapsisAltitude: el.apoapsisAltitude,
          periapsisAltitude: el.periapsisAltitude,
          a: el.a, e: el.e, period: el.period,
          inclinationDeg: el.inclination / DEG
        },
        booster: {
          phase: boosterPhase,
          position: booster.pos.slice(), velocity: booster.vel.slice(),
          altitude: b.altitude, clearanceM:Math.max(0,ground(booster.pos,t).clearanceM), speed: Sim.vNorm(booster.vel),
          speedRel: b.speedRel, groundSpeedMps:b.groundSpeed,weather:b.weather, vrRel: b.vrRel, vtRel: b.vtRel, vnRel: b.vnRel,
          downrangeM: downrangeOf(booster.pos, t),
          pitchRad: booster.pitch, pitchDeg: booster.pitch / DEG,
          throttle: booster.throttle,
          q: missionPressure(booster.pos, booster.vel,t),
          propellantKg: booster.propellantKg,
          propellantFraction: booster.propellantKg / VEHICLE.stage1.propellantKg,
          touchdownSpeed: booster.touchdownSpeed != null ? booster.touchdownSpeed : null,
          touchdownVelocity: booster.touchdownVelocity,
          downrangeErrorM: booster.touchdownDownrangeErrorM,
          missDistanceM: booster.touchdownMissM != null ? booster.touchdownMissM : null,
          failureReason: boosterFailureReason,
          contact:booster.contact||null,
          // Legacy position/velocity denote the rotating first-contact reference.
          // physicalState is the live modeled base state, not an additional offset.
          contactMotion:contactSession?contactSession.pose():null,
          physicalState:contactSession?contactSession.worldState(Math.max(0,t-contactEpoch),booster.pos):null,
          landingSiteDownrangeM: centreSiteDownrangeM,
          landingSiteRadiusM: opts.landingSiteRadiusM,
          attitude: {
            quaternion: boosterAtt.quaternion.slice(),
            angularVelocityDegS: boosterAtt.angularVelocity.map(function (w) { return w / DEG; }),
            alphaDeg: boosterAtt.alphaDeg,
            betaDeg: boosterAtt.betaDeg,
            tumble: boosterAtt.tumble,
            controlSaturated: boosterAtt.controlSaturated,
            attitudeErrorDeg: boosterAtt.attitudeErrorDeg,
            desiredPitchDeg: boosterAtt.desiredPitchDeg,
            gimbalDeg: boosterAtt.gimbalDeg
          },
          thermal: {
            heatWm2: boosterThermal.heatWm2,
            peakHeatWm2: boosterThermal.peakHeatWm2,
            heatLoadJm2: boosterThermal.heatLoadJm2,
            temperatureK: boosterThermal.temperatureK,
            peakTemperatureK: boosterThermal.peakTemperatureK,
            thermalRemaining: boosterThermal.thermalRemaining,
            damage: boosterThermal.damage,
            damageRate: boosterThermal.damageRate,
            hotSeconds: boosterThermal.hotSeconds
          }
        },
        events: events.slice()
      };
      /* Per-core state. Falcon 9: cores = [centre], mirroring the
       * legacy booster. Heavy: [side-left, centre, side-right], each
       * an independent state machine. pitchDeg follows the legacy
       * convention (degrees above local horizontal; 90 = vertical).
       * landingSite.name: 'LZ-1' | 'LZ-2' | 'droneship' | 'expended'. */
      function enginesLitFor(corePhase, coreThrottle) {
        if (!(coreThrottle > 0.01)) return 0;
        if (corePhase === 'attached') return 9;
        if (corePhase === 'boostback' || corePhase === 'entryburn') return 3;
        if (corePhase === 'landingburn') return 1;
        return 0;
      }
      var centreSiteName = centreRecoveryMode === 'droneship'
        ? 'droneship'
        : centreRecoveryMode === 'expendable' ? 'expended' : 'LZ-1';
      var centreCore = {
        id: 'centre', phase: boosterPhase,
        position: snap.booster.position, velocity: snap.booster.velocity,
        pitchDeg: snap.booster.pitchDeg,
        attitudeDegFromVertical: 90 - snap.booster.pitchDeg,
        yawDeg: manualFor('centre') ? manualYawDeg : 0,
        rollDeg: manualFor('centre') ? manualRollDeg : 0,
        throttle: snap.booster.throttle,
        enginesLit: enginesLitFor(boosterPhase, snap.booster.throttle),
        propellantKg: snap.propellant.centreKg,
        altitude: snap.booster.altitude, speed: snap.booster.speed, speedRel: snap.booster.speedRel, /* batch104 per-core airspeed */
        downrangeM: snap.booster.downrangeM,
        landed: boosterPhase === 'landed',
        landingSite: {
          name: centreSiteName,
          downrangeM: centreSiteDownrangeM,
          radiusM: opts.landingSiteRadiusM,
          mode: centreRecoveryMode
        },
        landingSiteDownrangeM: centreSiteDownrangeM,
        touchdownSpeed: snap.booster.touchdownSpeed,
        missDistanceM: snap.booster.missDistanceM,
        failureReason: boosterFailureReason
      };
      snap.cores = isHeavy()
        ? [sideCores[0], null, sideCores[1]].map(function (core) {
            if (!core) return centreCore;
            var cd2 = derived(core.pos, core.vel);
            return {
              id: core.id, phase: core.phase,
              position: core.pos.slice(), velocity: core.vel.slice(),
              pitchDeg: core.pitch / DEG,
              attitudeDegFromVertical: 90 - core.pitch / DEG,
              yawDeg: manualFor(core.id) ? manualYawDeg : 0,
              rollDeg: manualFor(core.id) ? manualRollDeg : 0,
              throttle: core.throttle,
              enginesLit: enginesLitFor(core.phase, core.throttle),
              propellantKg: core.propellantKg,
              altitude: cd2.altitude, speed: Sim.vNorm(core.vel), speedRel: cd2.speedRel, q: missionPressure(core.pos, core.vel, t), /* batch63 side-core q for audio wind; batch104 airspeed */
              downrangeM: downrangeOf(core.pos, t),
              landed: core.phase === 'landed',
              landingSite: {
                name: HEAVY.sideLandingSiteName[core.id],
                downrangeM: core.landingSiteDownrangeM,
                radiusM: opts.landingSiteRadiusM,
                mode: 'rtls'
              },
              landingSiteDownrangeM: core.landingSiteDownrangeM,
              touchdownSpeed: core.touchdownSpeed,
              missDistanceM: core.touchdownMissM,
              failureReason: core.failureReason,
              thermalRemaining: core.thermalRemaining
            };
          })
        : [centreCore];
      /* Delta-v telemetry + warnings (live, every step). A shortfall is
       * a warning, never a refusal: the flight proceeds to whatever
       * physical outcome follows. */
      var dv = deltaVFromSnapshot(snap);
      var required = deltaVRequiredFromSnapshot(snap);
      var shortfall = (dv && required !== null)
        ? Math.max(0, required - dv.remainingMps) : 0;
      snap.deltaV = dv ? {
        remainingMps: dv.remainingMps,
        budgetMps: dv.budgetMps,
        usedMps: dv.usedMps,
        requiredMps: required,
        shortfallMps: shortfall,
        affordable: shortfall <= 0
      } : null;
      var warns = commandWarnings.map(function (w) { return w.text; });
      if (dv && shortfall > 0) {
        warns.push('Delta-v shortfall ' + Math.round(shortfall) +
          ' m/s — target needs at least ' + Math.round(required) +
          ' m/s, ' + Math.round(dv.remainingMps) +
          ' m/s remain. Flight continues; physics decides.');
      }
      if (!burnEnabled &&
          (phase === 'ascent-s1' || phase === 'ascent-s2' || phase === 'prelaunch')) {
        warns.push('Engines held — burn is off.');
      }
      /* Booster failure honesty (Package 3): say why it failed, in the
       * telemetry, while it is still flying — never silently wrong. */
      if (boosterFailureReason) warns.push(boosterFailureReason);
      if (boosterPhase === 'uncontrolled') {
        warns.push('Booster uncontrolled — attitude/thermal limit exceeded; falling ballistically.');
      } else if (boosterThermal.thermalRemaining < 0.7 &&
          (boosterPhase === 'coast' || boosterPhase === 'descent' ||
           boosterPhase === 'entryburn' || boosterPhase === 'landingburn' ||
           boosterPhase === 'expendable')) {
        warns.push('Booster thermal protection at ' +
          Math.round(boosterThermal.thermalRemaining * 100) +
          '% — peak heat ' + Math.round(boosterThermal.peakHeatWm2 / 1000) +
          ' kW/m². Slow the reentry or fly nose-first to cool it.');
      }
      if (boosterAtt.controlSaturated &&
          (boosterPhase === 'coast' || boosterPhase === 'descent' ||
           boosterPhase === 'entryburn' || boosterPhase === 'landingburn' ||
           boosterPhase === 'expendable')) {
        warns.push('Booster attitude control saturated — insufficient control authority for the commanded attitude.');
      }
      snap.warnings = warns;
      snap.seco = {
        success: secoSuccess, failureReason: secoFailureReason,
        timeS: secoTime
      };
      snap.guidanceMetrics = {
        ascentThrustDvMps: ascentThrustDvMps,
        s2ThrustDvMps: s2ThrustDvMps,
        // Steering loss on the second stage: thrust delta-v
        // flown minus the component along the velocity vector
        // (the part that raised speed/energy).
        s2SteeringLossMps: s2ThrustDvMps - s2UsefulDvMps
      };
      /* Cue hooks for the later cue package: window-open flags and
       * estimated seconds-to-window for each critical moment. The cue
       * UI itself reads these; nothing here renders prompts. */
      var s1RemainingKg = Math.max(0, s1Prop - opts.stage1ReserveKg);
      // Heavy: the next staging event is side separation while the
      // sides are attached, centre MECO after that.
      var sideRemainingKg = Math.max(0, sideProp - opts.stage1ReserveKg);
      var stagingRemainingKg = isHeavy() && sidesAttached
        ? sideRemainingKg : s1RemainingKg;
      var stagingMdot = isHeavy() && sidesAttached
        ? lastMdotSide : (isHeavy() ? lastMdotCentre : lastMdotS1);
      snap.cues = {
        staging: {
          windowOpen: phase === 'ascent-s1' && stagingRemainingKg < 20000,
          secondsToWindow: phase === 'ascent-s1' && stagingMdot > 0
            ? Math.max(0, (stagingRemainingKg - 20000) / stagingMdot) : null,
          label: isHeavy() && sidesAttached
            ? 'Manual staging window — side-booster separation approaches'
            : 'Manual staging window — MECO approaches'
        },
        meco: {
          windowOpen: phase === 'ascent-s1' && s1RemainingKg < 20000,
          secondsToWindow: phase === 'ascent-s1' &&
            (isHeavy() ? lastMdotCentre : lastMdotS1) > 0
            ? Math.max(0, s1RemainingKg /
                (isHeavy() ? lastMdotCentre : lastMdotS1)) : null,
          label: 'MECO — stage 1 propellant reserve reached'
        },
        sideSep: {
          windowOpen: isHeavy() && sidesAttached &&
            phase === 'ascent-s1' && sideRemainingKg < 20000,
          secondsToWindow: isHeavy() && sidesAttached &&
            phase === 'ascent-s1' && lastMdotSide > 0
            ? Math.max(0, sideRemainingKg / lastMdotSide) : null,
          label: 'Side-booster separation — side propellant reserve reached'
        },
        centreMeco: {
          windowOpen: isHeavy() && !sidesAttached &&
            phase === 'ascent-s1' && s1RemainingKg < 20000,
          // While the sides are attached the centre burns throttled,
          // then at full (side) rate after separation.
          secondsToWindow: isHeavy() && phase === 'ascent-s1' &&
            lastMdotCentre > 0
            ? (sidesAttached && lastMdotSide > 0
              ? sideRemainingKg / lastMdotSide + Math.max(0,
                  s1RemainingKg - sideRemainingKg *
                    lastMdotCentre / lastMdotSide) / lastMdotSide
              : Math.max(0, s1RemainingKg / lastMdotCentre)) : null,
          label: 'Centre MECO — centre propellant reserve reached'
        },
        centreRecovery: {
          windowOpen: isHeavy() && centreRecoveryMode === 'expendable',
          secondsToWindow: null,
          mode: centreRecoveryMode,
          label: centreRecoveryMode === 'expendable'
            ? 'Centre core expended — reserve cannot fund recovery'
            : centreRecoveryMode === 'droneship'
              ? 'Centre core recovery — droneship downrange'
              : 'Centre core recovery — return to launch site'
        },
        seco: {
          windowOpen: phase === 'ascent-s2' &&
            (Math.abs(d.vt - vCircTarget) < 600 ||
             el.periapsisAltitude > 140000),
          secondsToWindow: null,
          label: 'SECO — orbit insertion window'
        },
        landingBurn: {
          windowOpen: (boosterPhase === 'descent' || boosterPhase === 'landingburn') &&
            lastIgniteAltM !== null && b.altitude <= lastIgniteAltM * 2,
          secondsToWindow: (boosterPhase === 'descent' && lastIgniteAltM !== null &&
            b.vrRel < -1)
            ? Math.max(0, (b.altitude - lastIgniteAltM) / -b.vrRel) : null,
          label: 'Landing burn — suicide-burn ignition altitude'
        },
        /* Package 3 cue hooks (data only; the cue engine reads them):
         * boosterHeat opens while the thermal protection degrades,
         * boosterAttitude while the angle of attack / angular rate
         * approaches loss of control. Both follow the same shape as
         * the landing-burn hook above. */
        boosterHeat: {
          windowOpen: (boosterPhase === 'coast' || boosterPhase === 'descent' ||
              boosterPhase === 'entryburn' || boosterPhase === 'landingburn' ||
              boosterPhase === 'expendable') &&
            boosterThermal.thermalRemaining < 0.7,
          secondsToWindow: (boosterThermal.damageRate > 0 &&
              (boosterPhase === 'coast' || boosterPhase === 'descent' ||
               boosterPhase === 'entryburn' || boosterPhase === 'landingburn'))
            ? Math.max(0, boosterThermal.thermalRemaining / boosterThermal.damageRate)
            : null,
          label: 'Booster heating — thermal protection degrading'
        },
        boosterAttitude: {
          windowOpen: (boosterPhase === 'coast' || boosterPhase === 'descent' ||
              boosterPhase === 'entryburn' || boosterPhase === 'landingburn' ||
              boosterPhase === 'expendable') &&
            (Math.abs(boosterAtt.alphaDeg) > 30 ||
             Sim.vNorm(boosterAtt.angularVelocity) > 15 * DEG),
          secondsToWindow: null,
          label: 'Booster attitude — angle of attack / rotation approaching loss of control'
        }
      };
      return snap;
    }

    return {
      step: step,
      snapshot: snapshot,
      command: command,
      get events() { return events.slice(); },
      get done() { return done; },
      get t() { return t; },
      options: opts
    };
  }

  function runMission(options) {
    var opts = Object.assign({}, DEFAULTS, options || {});
    var mission = createMission(opts);
    var steps = 0;
    var snap = mission.snapshot();
    var minPropellantKg = Infinity;
    /* Timed live commands: script = [{t, cmd}] applied when the
     * mission clock reaches t. Lets headless tests drive the same
     * command API the UI uses, mid-flight. */
    var script = Array.isArray(opts.script)
      ? opts.script.slice().sort(function (a, b) { return a.t - b.t; }) : [];
    var scriptIdx = 0;
    while (!mission.done && steps < opts.maxSteps) {
      while (scriptIdx < script.length && mission.t >= script[scriptIdx].t) {
        mission.command(script[scriptIdx].cmd);
        scriptIdx++;
      }
      snap = mission.step(opts.dt);
      steps++;
      minPropellantKg = Math.min(minPropellantKg,
        snap.propellant.stage1Kg, snap.propellant.stage2Kg);
    }
    var events = mission.events;
    var byType = {};
    events.forEach(function (e) { if (!byType[e.type]) byType[e.type] = e; });
    var orbitGood = snap.orbit.periapsisAltitude > 150000 &&
      snap.orbit.apoapsisAltitude < 400000;
    var boosterOk = snap.booster.phase === 'landed';
    return {
      events: events,
      finalState: snap,
      vehicle: snap.vehicle,
      cores: snap.cores,
      boosterState: snap.booster,
      orbit: {
        // apoapsis/periapsis are altitudes above the surface, m.
        apoapsis: snap.orbit.apoapsisAltitude,
        periapsis: snap.orbit.periapsisAltitude,
        apoapsisAltitude: snap.orbit.apoapsisAltitude,
        periapsisAltitude: snap.orbit.periapsisAltitude,
        apoapsisRadius: snap.orbit.apoapsisAltitude + R_EARTH,
        periapsisRadius: snap.orbit.periapsisAltitude + R_EARTH,
        a: snap.orbit.a, e: snap.orbit.e, period: snap.orbit.period
      },
      maxQ: byType.maxq ? { q: byType.maxq.q, t: byType.maxq.t,
                            altitude: byType.maxq.altitude,
                            velocity: byType.maxq.velocity } : null,
      success: {
        orbit: orbitGood,
        boosterLanding: boosterOk,
        dragonSeparated: !!byType.dragonsep,
        overall: orbitGood && boosterOk && !!byType.dragonsep
      },
      steps: steps, dt: opts.dt, duration: snap.t,
      minPropellantKg: minPropellantKg === Infinity ? 0 : minPropellantKg
    };
  }

  return {
    VEHICLE: VEHICLE,
    HEAVY_VEHICLE: HEAVY,
    DEFAULTS: DEFAULTS,
    createMission: createMission,
    separationVelocities: separationVelocities,
    runMission: runMission,
    pitchProgrammeDeg: pitchProgrammeDeg,
    throttleBucket: throttleBucket,
    deltaVFromSnapshot: deltaVFromSnapshot,
    deltaVRequiredFromSnapshot: deltaVRequiredFromSnapshot,
    boosterHeatFlux: boosterHeatFlux,
    boosterLandingReserveKg: boosterLandingReserveKg,
    recoveryFloorKg: recoveryFloorKg,
    centreThrottleFactorForReserve: centreThrottleFactorForReserve,
    centreRecoveryMinKg: centreRecoveryMinKg,
    dynamicPressure: dynamicPressure,
    merlinAt: merlinAt,
    BOOSTER_LENGTH_M: BOOSTER_LENGTH_M,
    assessTouchdown: assessTouchdown,
    simulateFootLoads: simulateFootLoads,
    createFootContact: createFootContact
  };
});
