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
 * rad unless a name says Deg). The launch site sits on the equator at
 * angle 0 at t = 0 and rotates with the Earth (omega about +Z), so the
 * vehicle starts with the site's inertial velocity and the atmosphere
 * co-rotates for drag / dynamic pressure. Flight is planar (the ECI XY
 * plane); position/velocity are still full 3-vectors.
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
 * Other approximations: equatorial launch site, exponential atmosphere
 * (from UniverseSim), point-mass gravity (no J2), constant drag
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
 *     Inclination is charged as a plane-change delta-v against the
 *     budget; the planar model itself always flies equatorial.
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
    // Propellant held back at MECO for boostback + entry + landing burns.
    stage1ReserveKg: 60000
  };
  VEHICLE.modelLiftoffMassKg = VEHICLE.stage1.dryMassKg + VEHICLE.stage1.propellantKg +
    VEHICLE.stage2.dryMassKg + VEHICLE.stage2.propellantKg + VEHICLE.dragonMassKg;

  var DEFAULTS = {
    dt: 0.1,                    // fixed integration step, s
    maxTime: 1500,              // mission clock cap, s
    maxSteps: 200000,
    targetAltitudeM: 200000,    // circular-orbit target altitude
    targetInclinationDeg: 0,    // equatorial plane is 0; planar model flies equatorial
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
  var BOOSTER_LENGTH_M = 41, BOOSTER_RADIUS_M = 1.85;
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
  var BOOSTER_HEAT_COEFF = 1.83e-4; // Sutton-Graves coefficient (Dragon return)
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
  function altitudeOf(pos) { return Sim.vNorm(pos) - R_EARTH; }
  function siteAngleAt(t, downrangeM) { return OMEGA * t + downrangeM / R_EARTH; }
  function sitePositionAt(t, downrangeM) {
    var a = siteAngleAt(t, downrangeM);
    return [R_EARTH * Math.cos(a), R_EARTH * Math.sin(a), 0];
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
  // pressure ratio (approximated by density ratio of the exponential
  // atmosphere).
  function merlinAt(altitude, engines) {
    var pRatio = clamp(Sim.airDensity(EARTH, Math.max(0, altitude)) / EARTH.rho0, 0, 1);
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
   * deltaVFromSnapshot: Tsiolkovsky capability from live propellant,
   * published dry masses and vacuum Isp (stage-1 reserve for booster
   * recovery excluded, so it is continuous at MECO). The budget is the
   * liftoff-total capability (both stages full), so it stays stable
   * across the flight unless the user changes payload or reserve; the
   * cockpit layer in universe-integration.js instead recomputes the
   * budget from the currently attached stages, so the two disagree
   * after separation by design. Kept here so the launch UI and
   * headless tests can read delta-v from a snapshot alone.
   * deltaVRequiredFromSnapshot: a lower bound on the delta-v still
   * needed to reach the commanded target orbit — the energy deficit
   * between the current state and the target circular orbit (Hohmann
   * cost once already in orbit), plus the plane-change cost of any
   * commanded inclination. It ignores gravity/drag losses, so it
   * under-estimates: required <= remaining means "affordable as far as
   * energy alone can tell", never a guarantee. A shortfall is a warning,
   * never a refusal. */
  function deltaVFromSnapshot(snap) {
    if (!snap || !snap.propellant) return null;
    var dragonKg = typeof snap.dragonMassKg === 'number'
      ? snap.dragonMassKg : VEHICLE.dragonMassKg;
    var s2DryKg = VEHICLE.stage2.dryMassKg;
    var s2CapKg = VEHICLE.stage2.propellantKg;
    var s2Kg = snap.propellant.stage2Kg;
    if (!(s2Kg >= 0)) return null;
    var dryUpperKg = dragonKg + s2DryKg;
    var isp2 = VEHICLE.stage2.ispVacuumS;
    var remaining = snap.phase === 'dragon-coast' || snap.spentUpper ? 0 : isp2 * G0 * Math.log((dryUpperKg + s2Kg) / dryUpperKg);
    /* Budget: liftoff-total capability, both stages full — stable across
     * the flight so the UI can show remaining against one fixed number. */
    var budget = isp2 * G0 * Math.log((dryUpperKg + s2CapKg) / dryUpperKg);
    var s1DryKg = VEHICLE.stage1.dryMassKg;
    var s1CapKg = VEHICLE.stage1.propellantKg;
    var isp1 = VEHICLE.stage1.ispVacuumS;
    var reserveKg = typeof snap.stage1ReserveKg === 'number'
      ? snap.stage1ReserveKg : VEHICLE.stage1ReserveKg;
    var massFullKg = s1DryKg + s1CapKg + dryUpperKg + s2CapKg;
    var usableFullKg = Math.max(0, s1CapKg - reserveKg);
    budget += isp1 * G0 * Math.log(massFullKg / (massFullKg - usableFullKg));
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
    var v = typeof snap.speed === 'number' ? snap.speed : 0;
    // The launch insertion requirement ends when the payload separates.
    // An optional circularization maneuver is a new mission, not a
    // remaining Falcon burn. Never reuse discarded upper-stage fuel.
    if (snap.phase === 'dragon-coast' || snap.spentUpper) return 0;
    var required;
    if (snap.phase === 'orbit' &&
        snap.orbit && snap.orbit.periapsisAltitude > 0) {
      required = Sim.hohmannTransfer(MU, r, rt).totalDeltaV;
    } else {
      var epsTarget = -MU / (2 * rt);
      var vNeed = Math.sqrt(Math.max(0, 2 * (epsTarget + MU / r)));
      required = Math.max(0, vNeed - v);
    }
    var incDeg = snap.target.inclinationDeg || 0;
    if (incDeg) {
      required += Sim.planeChangeDeltaV(Sim.circularVelocity(MU, rt), incDeg * DEG);
    }
    return required;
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
    var origin=sampleTerrain([R_EARTH,0,0],0);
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
    function targetGroundPosition(at,downrange){
      var p=sitePositionAt(at,downrange);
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
    var aborted = false;

    var main = {
      actualThrustN:0, massFlowKgS:0, feltG:1, forceSource:'pad support',
      pos: sitePositionAt(0, 0),
      vel: [0, OMEGA * R_EARTH, 0],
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
    var s1Prop = VEHICLE.stage1.propellantKg;
    var s2Prop = VEHICLE.stage2.propellantKg;
    var dragonSeparated = false, spentUpper = null;
    var secoTime = null, sepTime = null, mecoTime = null;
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
        if (phase === 'ascent-s1') {
          // Force MECO on the next step: burn down to the reserve now.
          s1Prop = Math.min(s1Prop, opts.stage1ReserveKg);
          applied.stage = true;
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
        if (opts.targetInclinationDeg > 0) {
          notes.push('Inclination ' + opts.targetInclinationDeg +
            '° is charged as a plane-change delta-v; the planar model flies equatorial.');
        }
      }
      if (typeof cmd.dragonMassKg === 'number' && isFinite(cmd.dragonMassKg)) {
        opts.dragonMassKg = clamp(cmd.dragonMassKg, 1000, 50000);
        applied.dragonMassKg = opts.dragonMassKg;
      }
      if (typeof cmd.stage1ReserveKg === 'number' && isFinite(cmd.stage1ReserveKg)) {
        opts.stage1ReserveKg = clamp(cmd.stage1ReserveKg, 0, VEHICLE.stage1.propellantKg);
        applied.stage1ReserveKg = opts.stage1ReserveKg;
      }
      if (cmd.landingSiteDownrangeM===null){opts.landingSiteDownrangeM=null;applied.landingSiteDownrangeM=null;}
      if (typeof cmd.landingSiteDownrangeM === 'number' &&
          isFinite(cmd.landingSiteDownrangeM)) {
        opts.landingSiteDownrangeM = clamp(cmd.landingSiteDownrangeM, -1000000, 1000000);
        applied.landingSiteDownrangeM = opts.landingSiteDownrangeM;
      }
      if (typeof cmd.landingSiteRadiusM === 'number' &&
          isFinite(cmd.landingSiteRadiusM)) {
        opts.landingSiteRadiusM = clamp(cmd.landingSiteRadiusM, 1, 100000);
        applied.landingSiteRadiusM = opts.landingSiteRadiusM;
      }
      if (cmd.abort) {
        aborted = true;
        burnEnabled = false;
        main.throttle = 0;
        if (phase === 'prelaunch') {
          phase = 'aborted'; boosterPhase = 'aborted'; done = true;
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
      var m = opts.dragonMassKg + (dragonSeparated ? 0 : VEHICLE.stage2.dryMassKg + s2Prop);
      if (boosterPhase === 'attached') m += VEHICLE.stage1.dryMassKg + s1Prop;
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
        vrRel: Sim.vDot(a.ground, frame.up), vtRel: Sim.vDot(a.ground, frame.east),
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
            referenceArea: VEHICLE.referenceAreaM2, cd: cfg.cd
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

      /* ----- phase transitions from physical state ----- */
      if (phase === 'ascent-s1' && s1Prop <= opts.stage1ReserveKg + 1e-6) {
        phase = 'sep-coast'; mecoTime = t; main.throttle = 0;
        emit('meco', main.pos, main.vel, { propellantKg: s1Prop });
      }
      if (phase === 'sep-coast' && t - mecoTime >= opts.sepCoastS) {
        // Internal separation impulse: equal and opposite momentum.
        // 2.5 m/s is the existing assumed relative release speed, not
        // a measured Falcon pneumatic-separation qualification value.
        var axis = dirOfPitch(main.pitch, d.frame);
        var inheritedV=main.vel.slice();
        var upperMass=opts.dragonMassKg+VEHICLE.stage2.dryMassKg+s2Prop;
        var lowerMass=VEHICLE.stage1.dryMassKg+s1Prop;
        var release=separationVelocities(inheritedV,axis,upperMass,lowerMass,2.5);
        main.vel=release.forward;
        booster.pos=main.pos.slice();
        booster.vel=release.aft;
        booster.pitch = main.pitch;
        booster.propellantKg = s1Prop;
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
        emit('sep', main.pos, main.vel, { separation: release });
        d = derived(main.pos, main.vel); mass = mainMass();
      }
      if (phase === 'ses-coast' && t - sepTime >= opts.sepCoastS + opts.sesDelayS) {
        phase = 'ascent-s2';
      }
      if (phase === 'ascent-s2') {
        var el = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
        var energyReached = el.energy >= targetEnergy;
        var orbitGood = el.periapsisAltitude > 150000 && el.apoapsisAltitude < 400000;
        var circular = Math.abs(d.vr) < 40 &&
          Math.abs(d.vt - Sim.circularVelocity(MU, R_EARTH + d.altitude)) < 10 &&
          el.periapsisAltitude > 150000;
        if (circular ||
            (energyReached && el.periapsisAltitude > 165000 &&
             el.apoapsisAltitude < 320000) ||
            (d.vt > Sim.circularVelocity(MU, R_EARTH + d.altitude) + 150 &&
             el.periapsisAltitude > 150000) ||
            s2Prop <= 0) {
          phase = 'orbit'; secoTime = t; main.throttle = 0;
          emit('seco', main.pos, main.vel, {
            apoapsisAltitude: el.apoapsisAltitude,
            periapsisAltitude: el.periapsisAltitude, orbitGood: orbitGood
          });
        }
      }
      if (phase === 'orbit' && !dragonSeparated && t - secoTime >= opts.dragonSepDelayS) {
        var el2 = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
        if (el2.periapsisAltitude > 140000) { // stable orbit: above atmosphere
          dragonSeparated = true; phase = 'dragon-coast';
          var axis2 = dirOfPitch(main.pitch, d.frame);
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
        var eng = merlinAt(0, VEHICLE.stage1.engines);
        var thrustN = eng.thrustN * main.throttle * opts.thrustScale;
        var weightN = mass * Sim.gravityAtAltitude(EARTH, 0);
        var mdotPad = Sim.propellantFlowRate(thrustN, eng.ispS);
        const actualMdotPad=Math.min(mdotPad,s1Prop/dt);
        s1Prop = Math.max(0, s1Prop - actualMdotPad * dt);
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
        }
        booster.pos = main.pos.slice(); booster.vel = main.vel.slice();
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
          var eng1b = merlinAt(d.altitude, VEHICLE.stage1.engines);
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
        var thrust1 = eng1.thrustN * main.throttle * opts.thrustScale;
        // Angle of attack between thrust axis and air-relative velocity.
        var axis1 = dirOfPitch(main.pitch, d.frame);
        var cosAlpha = d.speedRel > 1 ?
          clamp(Sim.vDot(axis1, d.vRel) / d.speedRel, -1, 1) : 1;
        var cd1 = 0.28 + 1.4 * (1 - cosAlpha * cosAlpha);
        cfg = thrustConfig(axis1, thrust1, eng1.ispS,
          Math.max(0, s1Prop - opts.stage1ReserveKg), dt, mass,
          mass - s1Prop, cd1);
        s1Prop = Math.max(0, s1Prop - cfg.mdot * dt);
        lastMdotS1 = cfg.mdot;
      } else if (phase === 'ascent-s2') {
        /* Upper-stage steering: velocity-target guidance. Desired
         * tangential velocity is circular speed at the target radius;
         * desired radial velocity follows the remaining altitude and is
         * driven to zero in the terminal phase so the burn circularises
         * (vr -> 0, vt -> vCirc) instead of lofting into an ellipse.
         * Thrust pitch comes from the desired acceleration vector,
         * including gravity/centrifugal compensation g - vt^2/r.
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
          var vrDesBase = clamp((opts.targetAltitudeM - d.altitude) / 90, 0, 550);
          var terminalFactor = clamp((vCircTarget - d.vt) / 2500, 0.12, 1);
          var vrDes = vrDesBase * terminalFactor;
          var rNow = R_EARTH + d.altitude;
          var aDesEast = clamp(0.004 * (vCircTarget - d.vt), 1, 60);
          var aDesUp = clamp(0.08 * (vrDes - d.vr) +
            (Sim.gravityAtAltitude(EARTH, Math.max(0, d.altitude)) -
             d.vt * d.vt / rNow), -40, 40);
          var desiredPitch2 = clamp(Math.atan2(aDesUp, aDesEast),
            -30 * DEG, 42 * DEG);
          main.pitch = slewPitch(main.pitch, desiredPitch2, 5.0, dt);
          throttle2 = clamp(45 * mass / thrustMax2, 0.39, 1); // g-limit
          if (vCircTarget - d.vt < 500) throttle2 = Math.min(throttle2, 0.55);
          if (throttleOverride !== null && throttleOverride !== undefined) {
            throttle2 = throttleOverride;
          }
          if (!burnEnabled) throttle2 = 0;
          main.throttle = throttle2;
        }
        cfg = thrustConfig(dirOfPitch(main.pitch, d.frame),
          thrustMax2 * throttle2, VEHICLE.stage2.ispVacuumS,
          s2Prop, dt, mass, mass - s2Prop, 0.3);
        s2Prop = Math.max(0, s2Prop - cfg.mdot * dt);
      } else {
        main.throttle = 0;
        cfg = thrustConfig(dirOfPitch(main.pitch, d.frame), 0, 300, 0, dt,
          mass, mass, 0.3);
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
        emit('impact', main.pos, main.vel, { speed: impactSpeed });
        phase = 'crashed';
        done = true;
        if (boosterPhase === 'attached') boosterPhase = 'crashed';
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
        booster.pitch = main.pitch; booster.throttle = main.throttle;
        booster.propellantKg = s1Prop;
      } else if(boosterPhase==='landed'||boosterPhase==='crashed') {
        // A stationary vehicle remains fixed in the rotating Earth frame.
        advanceGroundedBooster(dt);
      }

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

      if ((dragonSeparated || phase === 'aborted') &&
          (boosterPhase === 'landed' || boosterPhase === 'crashed' ||
           boosterPhase === 'aborted') && (!contactSession||contactSession.done)) {
        done = true;
      }
      if (t >= opts.maxTime) done = true;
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
    function stepBoosterAttitude(dt, desiredPitch, frame, thrustN, controlEnabled) {
      if (!boosterBody) return dirOfPitch(desiredPitch, frame);
      var bMass = VEHICLE.stage1.dryMassKg + booster.propellantKg;
      boosterBody.inertia = boosterInertia(bMass);
      boosterBody.dryMass = VEHICLE.stage1.dryMassKg;
      boosterBody.propellantMass = booster.propellantKg;
      boosterBody.mass = bMass;
      var yawDeg = guidanceMode === 'manual' ? (manualYawDeg || 0) : 0;
      var rollDeg = guidanceMode === 'manual' ? (manualRollDeg || 0) : 0;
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
      var tiltDeg = Math.asin(sinTilt) / DEG;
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
    function predictedIgniteAlt() {
      if (t - lastPredictT < 0.5 && lastIgniteAltPredictM !== null) {
        return lastIgniteAltPredictM;
      }
      lastPredictT = t;
      var pos = booster.pos.slice(), vel = booster.vel.slice();
      var mass = VEHICLE.stage1.dryMassKg + booster.propellantKg;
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
        var aMax = merlinAt(alt, 1).thrustN * opts.thrustScale / mass;
        var brake = Math.max(3, 0.8 * aMax -
          Sim.gravityAtAltitude(EARTH, Math.max(0, alt)) +
          0.45 * aDrag * Math.max(0, -vr / Math.max(1, speed)));
        var stopDist = (vr * vr) / (2 * brake) * 0.98 + 20;
        if (stopDist <= clearance) { lastSafe = alt; timeToIgnite = i; }
        else break; // past the last safe altitude
        var veh = { pos: pos, vel: vel };
        integrate(veh, 1, thrustConfig([1, 0, 0], 0, 300, 0, 1, mass, mass, 1.5),t+i);
        pos = veh.pos; vel = veh.vel;
      }
      lastIgniteAltPredictM = lastSafe !== null ? lastSafe + 300 : null;
      lastTimeToIgniteS = timeToIgnite;
      return lastIgniteAltPredictM;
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

    function stepBooster(dt) {
      var b = derived(booster.pos, booster.vel);
      var clearance=ground(booster.pos,t).clearanceM;
      var bMass = VEHICLE.stage1.dryMassKg + booster.propellantKg;
      booster.q = missionPressure(booster.pos, booster.vel,t);
      // Landing-site geometry in the rotating frame.
      var targeted=Number.isFinite(opts.landingSiteDownrangeM);
      var siteAngle = targeted?siteAngleAt(t, opts.landingSiteDownrangeM):b.angle;
      var arcError = targeted?wrapPi(siteAngle - b.angle) * R_EARTH:0; // No target: arrest lateral velocity, not position.
      var gLocal = Sim.gravityAtAltitude(EARTH, Math.max(0, b.altitude));
      var tFall = (b.vrRel + Math.sqrt(Math.max(0,
        b.vrRel * b.vrRel + 2 * gLocal * Math.max(0, clearance)))) / gLocal;
      var vtDesRel = clamp(1.05 * arcError / Math.max(30, tFall), -650, 650);

      var cfg = null;
      var cd = 1.5; // base-first descent + grid fins, frontal-area Cd
      booster.throttle = 0;
      // Desired pitch for this step (slew-limited); the 6DOF servo
      // tracks it. Manual mode drives it from the user's pitch command.
      var desiredPitch = boosterDesiredPitch;
      var thrustN = 0, thrustIsp = 300;
      var uncontrolled = boosterPhase === 'uncontrolled';

      if (uncontrolled) {
        // No control, no thrust: the vehicle falls ballistically with
        // drag only, still tumbling under the aerodynamic moment.
        desiredPitch = boosterDesiredPitch;
      } else if (boosterPhase === 'flip' || boosterPhase === 'boostback') {
        var upAngleDeg = clamp(28 - b.vrRel / 50, 8, 28);
        var targetPitch = Math.PI - upAngleDeg * DEG; // thrust west + up
        if (guidanceMode === 'manual') {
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
          boosterPhase = 'boostback';
          if (!boostbackIgnited) {
            boostbackIgnited = true;
            emit('boostback', booster.pos, booster.vel, {});
          }
        }
        if (boosterPhase === 'boostback') {
          if (b.vtRel <= vtDesRel + 20 || booster.propellantKg <= 14000) {
            if (booster.propellantKg <= 14000 &&
                b.vtRel > vtDesRel + 100 && !boosterReturnShortfall) {
              // Boostback ran dry before the return velocity was killed:
              // the booster cannot reach the site. Recorded, not hidden.
              boosterReturnShortfall = 'Boostback propellant exhausted with ' +
                Math.round(b.vtRel - vtDesRel) +
                ' m/s of return velocity still to kill — the booster cannot reach the landing site.';
              warn(boosterReturnShortfall);
            }
            boosterPhase = 'coast';
          } else {
            var engB = merlinAt(b.altitude, 3);
            booster.throttle = 1;
            thrustN = engB.thrustN * opts.thrustScale;
            thrustIsp = engB.ispS;
            cfg = thrustConfig(null, thrustN, thrustIsp,
              booster.propellantKg, dt, bMass,
              VEHICLE.stage1.dryMassKg, cd);
          }
        }
      }
      if (boosterPhase === 'coast' || boosterPhase === 'descent') {
        var coastTarget = Math.PI / 2;
        if (guidanceMode === 'manual') {
          coastTarget = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
        }
        desiredPitch = slewPitch(boosterDesiredPitch, coastTarget, 6, dt);
        if (b.vrRel < 0 && b.altitude < 52000 && b.speedRel > 700 &&
            !entryIgnited) {
          boosterPhase = 'entryburn'; entryIgnited = true;
          emit('entryburn', booster.pos, booster.vel, {});
        } else if (b.altitude < 45000) {
          boosterPhase = 'descent';
        }
      }
      if (boosterPhase === 'entryburn') {
        // Entry burn: thrust mostly up / retrograde blend, so vertical
        // speed is killed without erasing the return horizontal velocity.
        var retro = Sim.vUnit(Sim.vAdd(Sim.vScale(b.frame.up, 0.9),
          Sim.vScale(b.vRel, -0.35 / Math.max(1, b.speedRel))));
        var entryTarget = pitchOfDir(retro, b.frame);
        if (guidanceMode === 'manual') {
          entryTarget = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
        }
        desiredPitch = slewPitch(boosterDesiredPitch, entryTarget, 10, dt);
        if (b.vrRel >= -420 || b.altitude <= 12000 ||
            booster.propellantKg <= 5000 ||
            booster.propellantKg <= boosterLandingReserveKg(bMass)) {
          boosterPhase = 'descent';
        } else {
          var engE = merlinAt(b.altitude, 3);
          booster.throttle = 1;
          thrustN = engE.thrustN * opts.thrustScale;
          thrustIsp = engE.ispS;
          cfg = thrustConfig(null, thrustN, thrustIsp,
            booster.propellantKg, dt, bMass,
            VEHICLE.stage1.dryMassKg, cd);
        }
      }
      if (boosterPhase === 'descent' || boosterPhase === 'landingburn') {
        // Suicide-burn ignition: ignite when altitude reaches the
        // stopping distance at ~80% single-engine thrust.
        var engL = merlinAt(b.altitude, 1);
        var aMax = engL.thrustN * opts.thrustScale / bMass;
        // Drag is a major brake at descent speeds; ignition timing and
        // the descent profile must credit it (discounted, as it fades
        // as speed drops) or the booster stops above the ground, where
        // minimum engine thrust exceeds weight and it climbs away.
        var aDrag = booster.q * cd * VEHICLE.referenceAreaM2 / bMass;
        var aDragUp = b.speedRel > 1 ? aDrag * (-b.vrAir / b.speedRel) : 0;
        var aDragEast = b.speedRel > 1 ? aDrag * (-b.vtAir / b.speedRel) : 0;
        var brakeAccel = Math.max(3, 0.8 * aMax - gLocal + 0.45 * aDragUp);
        var profileBrake = Math.max(3, 0.8 * aMax - gLocal + 0.2 * aDragUp);
        var igniteAlt = predictedIgniteAlt();
        lastIgniteAltM = igniteAlt; // cue hook: landing-burn window
        if (boosterPhase === 'descent' && b.vrRel < -20 &&
            (igniteAlt === null || b.altitude <= igniteAlt)) {
          boosterPhase = 'landingburn';
          if (!landingIgnited) {
            landingIgnited = true;
            emit('landingburn', booster.pos, booster.vel, {});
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
          var vtDes = clamp(arcError * 0.25, -45, 45) *
            clamp(clearance / 30, 0.2, 1);
          // Feedforward brakeAccel tracks the suicide-burn profile;
          // PD term corrects profile error.
          var aDesUp = clamp(profileBrake + 1.1 * (vrDes - b.vrRel),
            -2, aMax);
          var aDesEast = clamp((vtDes - b.vtRel) * 0.5, -6, 6);
          var thrustAccel = Sim.vAdd(
            Sim.vScale(b.frame.up, aDesUp + gLocal - aDragUp),
            Sim.vScale(b.frame.east, aDesEast - aDragEast));
          var aThrust = Sim.vNorm(thrustAccel);
          var aCmd = clamp(aThrust, 0.4 * aMax, aMax);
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
              pitchOfDir(dir, b.frame), 30, dt);
          }
          if (guidanceMode === 'manual') {
            desiredPitch = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
          }
          booster.throttle = aMax > 0 ? aCmd / aMax : 0;
          thrustN = aCmd * bMass;
          thrustIsp = engL.ispS;
          cfg = thrustConfig(null, thrustN, thrustIsp,
            booster.propellantKg, dt, bMass,
            VEHICLE.stage1.dryMassKg, cd);
        }
      }
      boosterDesiredPitch = desiredPitch;
      // The 6DOF attitude servo runs every booster step; the thrust
      // direction comes from its quaternion, not from the desired pitch.
      var thrustDir = stepBoosterAttitude(dt, desiredPitch, b.frame,
        thrustN, !uncontrolled);
      if (cfg) {
        cfg.thrustDir = thrustDir;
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
          var vtDesGrid = clamp(arcError / tGoGrid, -100, 100);
          var aGrid = clamp(0.2 * (vtDesGrid - b.vtRel), -aGridMax, aGridMax);
          cfg.extraForce = Sim.vScale(b.frame.east, aGrid * bMass);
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
           boosterPhase === 'entryburn' || boosterPhase === 'landingburn')) {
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
        booster.touchdownDownrangeErrorM = targeted?wrapPi(siteAngleAt(t + contactDt, opts.landingSiteDownrangeM) - bt.angle) * R_EARTH:null;
        var sitePos = targeted?targetGroundPosition(t + contactDt, opts.landingSiteDownrangeM):null;
        booster.touchdownMissM = sitePos?Sim.vNorm(Sim.vSub(booster.pos, sitePos)):null;
        booster.contact={positionM:booster.pos.slice(),velocityMps:booster.vel.slice(),downrangeM:wrapPi(bt.angle-OMEGA*(t+contactDt))*R_EARTH,targeted:targeted,terrainUnverified:true,projectedGeography:site.geo,terrainElevationM:site.elevationM,terrainSource:site.elevationM===null?null:surface.dem.source||'provided elevation grid',referenceElevationM:datum,contactAltitudeM:site.heightM,terrainCollisionMode:site.elevationM===null?'reference-sphere':'coarse-geographic-elevation'};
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
        var kinematicSuccess = boosterPhase !== 'uncontrolled' && speedTouch < 5 && (!targeted||booster.touchdownMissM <= opts.landingSiteRadiusM);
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
        position: main.pos.slice(), velocity: main.vel.slice(),
        altitude: d.altitude, speed: Sim.vNorm(main.vel),
        speedRel: d.speedRel, groundSpeedMps:d.groundSpeed,weather:d.weather, vr: d.vr, vt: d.vt,
        flightPathAngleDeg: Math.atan2(d.vr, d.vt) / DEG,
        downrangeM: wrapPi(d.angle - OMEGA * t) * R_EARTH,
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
          inclinationDeg: opts.targetInclinationDeg
        },
        stage1ReserveKg: opts.stage1ReserveKg,
        dragonMassKg: opts.dragonMassKg,
        spentUpper:spentUpper?{position:spentUpper.pos.slice(),velocity:spentUpper.vel.slice(),massKg:spentUpper.mass,propellantKg:spentUpper.propellantKg}:null,
        propellant: {
          stage1Kg: boosterPhase === 'attached' ? s1Prop : booster.propellantKg,
          stage2Kg: s2Prop,
          stage1Fraction: (boosterPhase === 'attached' ? s1Prop : booster.propellantKg) /
            VEHICLE.stage1.propellantKg,
          stage2Fraction: s2Prop / VEHICLE.stage2.propellantKg
        },
        orbit: {
          apoapsisAltitude: el.apoapsisAltitude,
          periapsisAltitude: el.periapsisAltitude,
          a: el.a, e: el.e, period: el.period
        },
        booster: {
          phase: boosterPhase,
          position: booster.pos.slice(), velocity: booster.vel.slice(),
          altitude: b.altitude, clearanceM:Math.max(0,ground(booster.pos,t).clearanceM), speed: Sim.vNorm(booster.vel),
          speedRel: b.speedRel, groundSpeedMps:b.groundSpeed,weather:b.weather, vrRel: b.vrRel, vtRel: b.vtRel,
          downrangeM: wrapPi(b.angle - OMEGA * t) * R_EARTH,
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
          landingSiteDownrangeM: opts.landingSiteDownrangeM,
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
      } else if (boosterThermal.thermalRemaining < 0.6 &&
          (boosterPhase === 'coast' || boosterPhase === 'descent' ||
           boosterPhase === 'entryburn' || boosterPhase === 'landingburn')) {
        warns.push('Booster thermal protection at ' +
          Math.round(boosterThermal.thermalRemaining * 100) +
          '% — peak heat ' + Math.round(boosterThermal.peakHeatWm2 / 1000) +
          ' kW/m². Slow the reentry or fly nose-first to cool it.');
      }
      if (boosterAtt.controlSaturated &&
          (boosterPhase === 'coast' || boosterPhase === 'descent' ||
           boosterPhase === 'entryburn' || boosterPhase === 'landingburn')) {
        warns.push('Booster attitude control saturated — insufficient control authority for the commanded attitude.');
      }
      snap.warnings = warns;
      /* Cue hooks for the later cue package: window-open flags and
       * estimated seconds-to-window for each critical moment. The cue
       * UI itself reads these; nothing here renders prompts. */
      var s1RemainingKg = Math.max(0, s1Prop - opts.stage1ReserveKg);
      snap.cues = {
        staging: {
          windowOpen: phase === 'ascent-s1' && s1RemainingKg < 20000,
          secondsToWindow: phase === 'ascent-s1' && lastMdotS1 > 0
            ? Math.max(0, (s1RemainingKg - 20000) / lastMdotS1) : null,
          label: 'Manual staging window — MECO approaches'
        },
        meco: {
          windowOpen: phase === 'ascent-s1' && s1RemainingKg < 20000,
          secondsToWindow: phase === 'ascent-s1' && lastMdotS1 > 0
            ? Math.max(0, s1RemainingKg / lastMdotS1) : null,
          label: 'MECO — stage 1 propellant reserve reached'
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
              boosterPhase === 'entryburn' || boosterPhase === 'landingburn') &&
            boosterThermal.thermalRemaining < 0.6,
          secondsToWindow: (boosterThermal.damageRate > 0 &&
              (boosterPhase === 'coast' || boosterPhase === 'descent' ||
               boosterPhase === 'entryburn' || boosterPhase === 'landingburn'))
            ? Math.max(0, boosterThermal.thermalRemaining / boosterThermal.damageRate)
            : null,
          label: 'Booster heating — thermal protection degrading'
        },
        boosterAttitude: {
          windowOpen: (boosterPhase === 'coast' || boosterPhase === 'descent' ||
              boosterPhase === 'entryburn' || boosterPhase === 'landingburn') &&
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
    dynamicPressure: dynamicPressure,
    assessTouchdown: assessTouchdown,
    simulateFootLoads: simulateFootLoads,
    createFootContact: createFootContact
  };
});
