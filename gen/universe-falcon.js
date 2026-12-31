




















































































































































(function (root, factory) {
  'use strict';
  var Sim = null, Components = null, Spine = null, Plumes = null, EntryAero = null, Physics258 = null;
  if (typeof module !== 'undefined' && module.exports &&
      typeof require === 'function') {
    Sim = require('./universe-sim.js');
    Components = require('./universe-components.js');
    Spine = require('./universe-spine.js');
    Plumes = require('./universe-plumes.js');
    EntryAero = require('./universe-entry-aero.js');
    try { require('./universe-physics.js');
      Physics258 = globalThis.UniversePhysics || null;
    } catch (e) { Physics258 = null; }
  } else if (root) {
    Sim = root.UniverseSim;
    Components = root.UniverseComponents;
    Spine = root.UniverseSpine;
    Plumes = root.UniversePlumes;
    EntryAero = root.UniverseEntryAero;
    Physics258 = root.UniversePhysics || null;
  }
  if (!Sim) throw new Error('UniverseFalcon: universe-sim.js must load first');
  var api = factory(Sim, Components, Spine, Plumes, EntryAero, Physics258);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseFalcon = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (Sim, Components, Spine, Plumes, EntryAero, Physics258) {
  'use strict';

  var EARTH = Sim.BODIES.earth;
  var MU = EARTH.mu;
  var R_EARTH = EARTH.radius;
  var OMEGA = 7.2921159e-5;
  var DEG = Math.PI / 180;

  var LAUNCH_LAT_DEG = 28.6084, LAUNCH_LON_DEG = -80.6043;
  var LAUNCH_LAT = LAUNCH_LAT_DEG * DEG;
  var ROTATION_CREDIT_MPS = OMEGA * R_EARTH * Math.cos(LAUNCH_LAT);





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
    quotedGrossMassKg: 549054,
    stage1: {
      dryMassKg: 25600, propellantKg: 395700, engines: 9,
      thrustSeaLevelPerEngineN: Spine.CONSTANTS.merlinSeaLevelN, thrustVacuumPerEngineN: Spine.CONSTANTS.merlinVacuumN,
      ispSeaLevelS: 282, ispVacuumS: 311
    },
    stage2: {
      dryMassKg: 3900, propellantKg: 92670, engines: 1,
      thrustVacuumN: Spine.CONSTANTS.mvacVacuumN, ispVacuumS: 348
    },
    dragonMassKg: Spine.CONSTANTS.dragonPresetMassKg,





    dimensions: {
      diameterM: 3.7, stage1LengthM: 42.6, stage2LengthM: 13.8,
      dragonLengthM: 8.1, fairingConfigHeightM: 70
    },

    stage1ReserveKg: 60000
  };
  VEHICLE.modelLiftoffMassKg = VEHICLE.stage1.dryMassKg + VEHICLE.stage1.propellantKg +
    VEHICLE.stage2.dryMassKg + VEHICLE.stage2.propellantKg + VEHICLE.dragonMassKg;




  var HEAVY = {
    name: 'Falcon Heavy + Crew Dragon (model)',
    cores: 3,
    engines: 27,
    quotedGrossMassKg: 1420788,







    centreThrottleFactor: 0.60,
    centreThrottleMinFactor: 0.40,






    s2VrDesDivisor: 75,
    s2MinPitchDeg: 0,
    centreThrottleFloor: 0.55,









    centreRecoveryMinPropellantKg: 18000,











    sideLandingSiteDownrangeM: { 'side-left': -150, 'side-right': 150 },
    sideLandingSiteName: { 'side-left': 'LZ-1', 'side-right': 'LZ-2' },

    attachedReferenceAreaM2: 3 * VEHICLE.referenceAreaM2
  };
  HEAVY.modelLiftoffMassKg = 3 * (VEHICLE.stage1.dryMassKg + VEHICLE.stage1.propellantKg) +
    VEHICLE.stage2.dryMassKg + VEHICLE.stage2.propellantKg + VEHICLE.dragonMassKg;
  VEHICLE.falconHeavy = HEAVY;

  var DEFAULTS = {
    vehicle: 'falcon9',
    dt: 0.1,
    maxTime: 1500,
    maxSteps: 200000,
    targetAltitudeM: 200000,
    targetInclinationDeg: LAUNCH_LAT_DEG,
    guidance: 'autopilot',
    manualPitchDeg: null,
    manualThrottle: null,
    manualYawDeg: 0,
    manualRollDeg: 0,
    stage1ReserveKg: VEHICLE.stage1ReserveKg,
    landingSiteRadiusM: 12,
    landingSiteDownrangeM: 0,
    thrustScale: 1,
    dragonMassKg: VEHICLE.dragonMassKg,
    towerClearAltitudeM: 150,
    sepCoastS: 3,
    sesDelayS: 4,
    dragonSepDelayS: 120,
    retainUpperStage: false
  };
  var G0 = 9.80665;









  var BOOSTER_LENGTH_M = 42.6, BOOSTER_RADIUS_M = 1.85;
  var RCS_MAX_TORQUE_NM = [5e5, 4e6, 4e6];
  var TVC_GIMBAL_MAX_RAD = 6 * DEG;
  var TVC_LEVER_M = BOOSTER_LENGTH_M / 2;
  var AERO_MOMENT_COEFF = 0.20;
  var FIN_MOMENT_COEFF = 0.10, FIN_MAX_TORQUE_NM = 1.5e6;
  var ATT_WN = 1.5, ATT_ZETA = 1.2;




  var TUMBLE_OMEGA_RAD_S = 0.5;
  var BOOSTER_HEAT_COEFF = 1.7415e-4;
  var BOOSTER_DAMAGE_SCALE = 1.5e7;
  var BOOSTER_TEMP_LIMIT_K = 900;



  function boosterHeatFlux(rho, speed, alphaDeg) {



    var r = Number.isFinite(rho) ? Math.max(0, rho) : 0;
    var v = Number.isFinite(speed) ? Math.max(0, speed) : 0;
    var al = Number.isFinite(alphaDeg) ? alphaDeg : 0;
    var f = 1 + 2 * Math.pow(Math.sin(al * DEG), 2);
    return BOOSTER_HEAT_COEFF * Math.sqrt(r / 1.8) *
      Math.pow(v, 3) * f;
  }




  function boosterLandingReserveKg(massKg) {
    if (!(massKg > 0) || !Number.isFinite(massKg)) return 0;
    var vTerm = Math.sqrt(2 * massKg * 9.80665 /
      (1.225 * 1.5 * VEHICLE.referenceAreaM2));
    var dv = vTerm + 200;
    return massKg * (1 - Math.exp(-dv / (282 * G0)));
  }













  function recoveryFloorKg(separationSpeedRelMps) {
    var landingKg = boosterLandingReserveKg(
      VEHICLE.stage1.dryMassKg + 5500);
    var entryDvMps = clamp(
      0.32 * ((Number.isFinite(separationSpeedRelMps) ?
        separationSpeedRelMps : 0) - 1300), 140, 480);
    var floorMassKg = VEHICLE.stage1.dryMassKg + landingKg;
    var entryKg = floorMassKg *
      (1 - Math.exp(-entryDvMps / (VEHICLE.stage1.ispVacuumS * G0)));
    return landingKg + entryKg;
  }












  function centreThrottleFactorForReserve(reserveKg) {
    if (!Number.isFinite(reserveKg)) reserveKg = 60000;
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
    var ratio = (Number.isFinite(separationSpeedRelMps) &&
      separationSpeedRelMps > 0 ? separationSpeedRelMps : 3900) / 3900;
    return clamp(HEAVY.centreRecoveryMinPropellantKg * ratio * ratio,
      10000, 30000);
  }




  function boosterInertia(massKg) {
    var iz = 0.5 * massKg * BOOSTER_RADIUS_M * BOOSTER_RADIUS_M;
    var ix = massKg * (3 * BOOSTER_RADIUS_M * BOOSTER_RADIUS_M +
      BOOSTER_LENGTH_M * BOOSTER_LENGTH_M) / 12;
    return [iz, ix, ix];
  }
  function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm3(a) { return Math.hypot(a[0], a[1], a[2]); }

  function unitInto(out, a) {
    var n = norm3(a);
    if (n > 0) { var s = 1 / n; out[0] = a[0] * s; out[1] = a[1] * s; out[2] = a[2] * s; }
    else { out[0] = 0; out[1] = 0; out[2] = 0; }
    return out;
  }
  function quatRotateInto(out, q, v) {
    var t0 = (q[1] * v[2] - q[2] * v[1]) * 2;
    var t1 = (q[2] * v[0] - q[0] * v[2]) * 2;
    var t2 = (q[0] * v[1] - q[1] * v[0]) * 2;
    out[0] = v[0] + (t0 * q[3] + (q[1] * t2 - q[2] * t1));
    out[1] = v[1] + (t1 * q[3] + (q[2] * t0 - q[0] * t2));
    out[2] = v[2] + (t2 * q[3] + (q[0] * t1 - q[1] * t0));
    return out;
  }
  function quatMultiplyInto(out, a, b) {
    var a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3];
    var b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
    out[0] = a3 * b0 + a0 * b3 + a1 * b2 - a2 * b1;
    out[1] = a3 * b1 - a0 * b2 + a1 * b3 + a2 * b0;
    out[2] = a3 * b2 + a0 * b1 - a1 * b0 + a2 * b3;
    out[3] = a3 * b3 - a0 * b0 - a1 * b1 - a2 * b2;
    return out;
  }
  function quatConjugateInto(out, q) {
    out[0] = -q[0]; out[1] = -q[1]; out[2] = -q[2]; out[3] = q[3]; return out;
  }
  function quatNormalizeInto(out, q) {
    var n = Math.hypot(q[0], q[1], q[2], q[3]);
    if (n > 0) { out[0] = q[0] / n; out[1] = q[1] / n; out[2] = q[2] / n; out[3] = q[3] / n; }
    else { out[0] = 0; out[1] = 0; out[2] = 0; out[3] = 1; }
    return out;
  }
  var _quatAxis = [0, 0, 0];
  var X_AXIS = [1, 0, 0], Y_AXIS = [0, 1, 0], Z_AXIS = [0, 0, 1], ZERO_DIR = [0, 0, 0];
  function quatFromAxisAngleInto(out, axis, angle) {
    unitInto(_quatAxis, axis);
    var s = Math.sin(angle / 2);
    out[0] = _quatAxis[0] * s; out[1] = _quatAxis[1] * s;
    out[2] = _quatAxis[2] * s; out[3] = Math.cos(angle / 2);
    return out;
  }
  function enginesLitFor(corePhase, coreThrottle) {
    if (!(coreThrottle > 0.01)) return 0;
    if (corePhase === 'attached') return 9;
    if (corePhase === 'boostback' || corePhase === 'entryburn') return 3;
    if (corePhase === 'landingburn') return 1;
    return 0;
  }


  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function wrapPi(a) {






    if (!Number.isFinite(a)) return NaN;
    if (a > 8 * Math.PI || a < -8 * Math.PI) a %= 2 * Math.PI;
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a <= -Math.PI) a += 2 * Math.PI;
    return a;
  }
  function smoothstep(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }


  function localFrameInto(out, pos) {
    var up = out.up, east = out.east, north = out.north;
    unitInto(up, pos);
    var horizontal = Math.hypot(up[0], up[1]);
    if (horizontal > 1e-12) {
      east[0] = -up[1] / horizontal; east[1] = up[0] / horizontal; east[2] = 0;
    } else { east[0] = 0; east[1] = 1; east[2] = 0; }
    var nx = up[1] * east[2] - up[2] * east[1];
    var ny = up[2] * east[0] - up[0] * east[2];
    var nz = up[0] * east[1] - up[1] * east[0];
    var nn = Math.hypot(nx, ny, nz);
    if (nn > 0) { var s = 1 / nn; north[0] = nx * s; north[1] = ny * s; north[2] = nz * s; }
    else { north[0] = 0; north[1] = 0; north[2] = 0; }
    return out;
  }
  function localFrame(pos) {
    return localFrameInto({ up: [0, 0, 0], east: [0, 0, 0], north: [0, 0, 0] }, pos);
  }
  function altitudeOf(pos) { var a = norm3(pos) - R_EARTH; return Math.abs(a) < 1e-6 ? 0 : a; }



  var PAD_UP0 = [Math.cos(LAUNCH_LAT), 0, Math.sin(LAUNCH_LAT)];
  var PAD_EAST0 = [0, 1, 0];
  var PAD_NORTH0 = [-Math.sin(LAUNCH_LAT), 0, Math.cos(LAUNCH_LAT)];
  function rotateZ(v, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
  }
  function sitePositionAt(t, downrangeM) {
    var d = (downrangeM || 0) / R_EARTH;
    var cd = Math.cos(d), sd = Math.sin(d);
    var x = (PAD_UP0[0] * cd + PAD_EAST0[0] * sd) * R_EARTH;
    var y = (PAD_UP0[1] * cd + PAD_EAST0[1] * sd) * R_EARTH;
    var z = (PAD_UP0[2] * cd + PAD_EAST0[2] * sd) * R_EARTH;
    var a = OMEGA * t, c = Math.cos(a), s = Math.sin(a);
    return [c * x - s * y, s * x + c * y, z];
  }


  function downrangeOf(pos, t) {
    var n = norm3(pos), hs = n > 0 ? 1 / n : 0;
    var hx = n > 0 ? pos[0] * hs : 0, hy = n > 0 ? pos[1] * hs : 0,
        hz = n > 0 ? pos[2] * hs : 0;
    var a = OMEGA * t, c = Math.cos(a), s = Math.sin(a);
    var px = c * PAD_UP0[0] - s * PAD_UP0[1], py = s * PAD_UP0[0] + c * PAD_UP0[1];
    var ex = c * PAD_EAST0[0] - s * PAD_EAST0[1], ey = s * PAD_EAST0[0] + c * PAD_EAST0[1];
    return Math.atan2(hx * ex + hy * ey + hz * PAD_EAST0[2],
      hx * px + hy * py + hz * PAD_UP0[2]) * R_EARTH;
  }
  function arcErrorTo(pos, t, siteDownrangeM) {
    return wrapPi((siteDownrangeM - downrangeOf(pos, t)) / R_EARTH) *
      R_EARTH;
  }





  function siteHat0FromDownrange(downrangeM) {
    return unitInto([0, 0, 0], sitePositionAt(0, downrangeM || 0));
  }
  function sitePositionFromHatInto(out, t, hat0) {
    var a = OMEGA * t, c = Math.cos(a), s = Math.sin(a);
    out[0] = (c * hat0[0] - s * hat0[1]) * R_EARTH;
    out[1] = (s * hat0[0] + c * hat0[1]) * R_EARTH;
    out[2] = hat0[2] * R_EARTH;
    return out;
  }
  function sitePositionFromHat(t, hat0) {
    return sitePositionFromHatInto([0, 0, 0], t, hat0);
  }

  function airRelativeVelocity(pos, vel) {
    return [vel[0] + OMEGA * pos[1], vel[1] - OMEGA * pos[0], vel[2]];
  }
  function dynamicPressure(pos, vel) {
    if (!pos || !vel) return 0;
    var rho = Sim.airDensity(EARTH, Math.max(0, altitudeOf(pos) || 0));
    var v = Math.hypot(vel[0] + OMEGA * pos[1], vel[1] - OMEGA * pos[0], vel[2]);
    return 0.5 * rho * v * v;
  }


  function merlinInto(out, altitude, engines) {
    var altM = Number.isFinite(altitude) ? Math.max(0, altitude) : 0;
    var pRatio = clamp(Sim.airPressureRatio ? Sim.airPressureRatio(EARTH, altM) : Sim.airDensity(EARTH, altM) / EARTH.rho0, 0, 1);
    if (!Number.isFinite(pRatio)) pRatio = 1;
    if (!Number.isFinite(engines) || engines < 0) engines = 0;
    var s1 = VEHICLE.stage1;
    out.thrustN = engines * (s1.thrustVacuumPerEngineN -
      (s1.thrustVacuumPerEngineN - s1.thrustSeaLevelPerEngineN) * pRatio);
    out.ispS = s1.ispVacuumS - (s1.ispVacuumS - s1.ispSeaLevelS) * pRatio;
    return out;
  }
  function merlinAt(altitude, engines) {
    return merlinInto({ thrustN: 0, ispS: 0 }, altitude, engines);
  }




















  var PITCH_TABLE = [
    [0, 0], [150, 5], [300, 14], [500, 26], [750, 38], [1050, 49],
    [1400, 58], [1750, 65], [2100, 71], [2500, 76], [3000, 80],
    [3800, 88], [4800, 92]
  ];
  function pitchProgrammeDeg(speed) {
    if (!Number.isFinite(speed)) speed = 0;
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




  function throttleBucket(q, qRate, altitude) {
    if (altitude > 30000) return 1;


    var qq = Number.isFinite(q) ? q : 0;
    var qr = Number.isFinite(qRate) ? Math.max(0, qRate) : 0;
    var qPredicted = Math.max(qq, qq + qr * 4);
    return 1 - 0.38 * smoothstep((qPredicted - 14000) / 14000);
  }































  function stage1EffectiveIspS(altitudeM) {



    var alt = Math.max(0, altitudeM || 0);
    var frac = clamp(alt / 70000, 0, 1);
    return 300 + 11 * frac * frac;
  }














  function heavyFirstStageDv(sideKg, centreKg, upperKg, ispB, f, reserveKg) {
    var s1DryKg = VEHICLE.stage1.dryMassKg;
    var sideUsable = Math.max(0, sideKg - reserveKg);
    var centreUsable = Math.max(0, centreKg - reserveKg);
    var massNow = 3 * s1DryKg + 2 * sideKg + centreKg + upperKg;
    var centreBurnA = Math.min(centreUsable, f * sideUsable);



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
  function heavyCorePhase(cores, id) {
    if (!cores) return null;
    for (var i = 0; i < cores.length; i++) {
      if (cores[i].id === id) return cores[i].phase;
    }
    return null;
  }
  function heavyDeltaVFromSnapshot(snap, dragonKg, s2Kg, reserveKg) {
    var s1DryKg = VEHICLE.stage1.dryMassKg;
    var s1CapKg = VEHICLE.stage1.propellantKg;
    var s2DryKg = VEHICLE.stage2.dryMassKg;
    var s2CapKg = VEHICLE.stage2.propellantKg;
    var isp1 = stage1EffectiveIspS(snap.altitude), isp2 = VEHICLE.stage2.ispVacuumS;
    var f = centreThrottleFactorForReserve(reserveKg);
    var dryUpperKg = dragonKg + s2DryKg;
    var budget = isp2 * G0 * Math.log((dryUpperKg + s2CapKg) / dryUpperKg) +
      heavyFirstStageDv(s1CapKg, s1CapKg, dryUpperKg + s2CapKg,
        stage1EffectiveIspS(0), f, reserveKg);
    var remaining = snap.phase === 'dragon-coast' || snap.spentUpper ? 0
      : isp2 * G0 * Math.log((dryUpperKg + s2Kg) / dryUpperKg);
    var cores = Array.isArray(snap.cores) ? snap.cores : null;
    var centreAttached = cores ? heavyCorePhase(cores, 'centre') === 'attached'
      : !!(snap.booster && snap.booster.phase === 'attached');
    var sidesAttached = cores ? heavyCorePhase(cores, 'side-left') === 'attached'
      : typeof snap.propellant.sideKg === 'number' &&
        snap.propellant.sideKg > reserveKg && centreAttached;
    if (centreAttached && sidesAttached) {
      var sideKg = snap.propellant.sideKg;
      var centreKg = typeof snap.propellant.centreKg === 'number'
        ? snap.propellant.centreKg : snap.propellant.stage1Kg;
      if (!(sideKg >= 0) || !(centreKg >= 0)) return null;
      remaining += heavyFirstStageDv(sideKg, centreKg, dryUpperKg + s2Kg, isp1, f, reserveKg);
    } else if (centreAttached) {
      var centreOnlyKg = typeof snap.propellant.centreKg === 'number'
        ? snap.propellant.centreKg : snap.propellant.stage1Kg;
      if (!(centreOnlyKg >= 0)) return null;
      var massCentre = s1DryKg + centreOnlyKg + dryUpperKg + s2Kg;
      var usableCentre = Math.max(0, centreOnlyKg - reserveKg);
      if (usableCentre > 0) {



        remaining += VEHICLE.stage1.ispVacuumS * G0 *
          Math.log(massCentre / (massCentre - usableCentre));
      }
    }
    return { remainingMps: remaining, budgetMps: budget, usedMps: budget - remaining };
  }
  function deltaVFromSnapshot(snap) {
    if (!snap || !snap.propellant) return null;
    var dragonKg = Number.isFinite(snap.dragonMassKg) && snap.dragonMassKg > 0
      ? snap.dragonMassKg : VEHICLE.dragonMassKg;
    var s2DryKg = VEHICLE.stage2.dryMassKg;
    var s2CapKg = VEHICLE.stage2.propellantKg;
    var s2Kg = snap.propellant.stage2Kg;
    if (!(s2Kg >= 0) || !Number.isFinite(s2Kg)) return null;
    if (snap.vehicle === 'falcon-heavy') {
      return heavyDeltaVFromSnapshot(snap, dragonKg, s2Kg,
        Number.isFinite(snap.stage1ReserveKg)
          ? snap.stage1ReserveKg : VEHICLE.stage1ReserveKg);
    }
    var dryUpperKg = dragonKg + s2DryKg;
    var isp2 = VEHICLE.stage2.ispVacuumS;
    var remaining = snap.phase === 'dragon-coast' || snap.spentUpper ? 0 : isp2 * G0 * Math.log((dryUpperKg + s2Kg) / dryUpperKg);


    var budget = isp2 * G0 * Math.log((dryUpperKg + s2CapKg) / dryUpperKg);
    var s1DryKg = VEHICLE.stage1.dryMassKg;
    var s1CapKg = VEHICLE.stage1.propellantKg;
    var isp1 = stage1EffectiveIspS(snap.altitude);
    var reserveKg = Number.isFinite(snap.stage1ReserveKg)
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
    if (!snap || !snap.target || !Number.isFinite(snap.target.altitudeM)) return null;
    var rt = R_EARTH + snap.target.altitudeM;
    var r = R_EARTH + Math.max(0, snap.altitude || 0);
    if (snap.phase === 'dragon-coast' || snap.spentUpper) return 0;
    var vCirc = Sim.circularVelocity(MU, rt);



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





    var pos = snap.position, vel = snap.velocity;
    var vgo;
    if (pos && vel) {
      var frame = localFrame(pos);
      var az = launchAzimuthDeg(incTarget) * DEG;
      var sinAz = Math.sin(az), cosAz = Math.cos(az);
      var h00 = PAD_EAST0[0] * sinAz + PAD_NORTH0[0] * cosAz;
      var h01 = PAD_EAST0[1] * sinAz + PAD_NORTH0[1] * cosAz;
      var h02 = PAD_EAST0[2] * sinAz + PAD_NORTH0[2] * cosAz;
      var nx = PAD_UP0[1] * h02 - PAD_UP0[2] * h01;
      var ny = PAD_UP0[2] * h00 - PAD_UP0[0] * h02;
      var nz = PAD_UP0[0] * h01 - PAD_UP0[1] * h00;
      var nn = Math.hypot(nx, ny, nz), ns = nn > 0 ? 1 / nn : 0;
      var nm0 = nn > 0 ? nx * ns : 0, nm1 = nn > 0 ? ny * ns : 0,
          nm2 = nn > 0 ? nz * ns : 0;
      var hr0 = nm1 * frame.up[2] - nm2 * frame.up[1];
      var hr1 = nm2 * frame.up[0] - nm0 * frame.up[2];
      var hr2 = nm0 * frame.up[1] - nm1 * frame.up[0];
      var hNorm = Math.hypot(hr0, hr1, hr2);
      var hp0, hp1, hp2;
      if (hNorm > 1e-9) {
        var hS = 1 / Math.hypot(hr0, hr1, hr2);
        hp0 = hr0 * hS; hp1 = hr1 * hS; hp2 = hr2 * hS;
      } else { hp0 = frame.east[0]; hp1 = frame.east[1]; hp2 = frame.east[2]; }
      var vhDes = rt * vCirc / r;
      var vrDes = clamp((snap.target.altitudeM -
        (snap.altitude || 0)) / 90, 0, 550);
      vgo = Math.hypot(
        (hp0 * vhDes + frame.up[0] * vrDes) - vel[0],
        (hp1 * vhDes + frame.up[1] * vrDes) - vel[1],
        (hp2 * vhDes + frame.up[2] * vrDes) - vel[2]);
    } else {
      var epsTarget = -MU / (2 * rt);
      var vNeed = Math.sqrt(Math.max(0, 2 * (epsTarget + MU / r)));
      vgo = Math.max(0, vNeed - (snap.speed || 0));
    }

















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



  function separationVelocities(v,axis,forwardMass,aftMass,relativeSpeed){
    if(!(forwardMass>0&&aftMass>0&&relativeSpeed>=0)||
       !Number.isFinite(forwardMass+aftMass+relativeSpeed)||!v||!axis)
      throw Error('Invalid separation mass or speed');
    var total=forwardMass+aftMass,dir=unitInto([0,0,0],axis);
    var fS=relativeSpeed*aftMass/total,aS=-relativeSpeed*forwardMass/total;
    return {forward:[v[0]+dir[0]*fS,v[1]+dir[1]*fS,v[2]+dir[2]*fS],
      aft:[v[0]+dir[0]*aS,v[1]+dir[1]*aS,v[2]+dir[2]*aS],
      inherited:v.slice(),forwardMass:forwardMass,aftMass:aftMass,relativeSpeed:relativeSpeed};
  }





  function assessTouchdown(state,model) {
    if (!state || !state.position || !state.axis ||
        !state.relativeVelocity || !state.angularVelocityRadS ||
        !Number.isFinite(state.massKg) || state.massKg < 0)
      return { status: 'outside-assumed-support', tiltDeg: NaN,
        angularRateDegS: NaN, verticalSpeedMps: NaN, lateralSpeedMps: NaN,
        translationalEnergyJ: NaN, verticalImpactEnergyJ: NaN,
        assumedFootRadiusM: 9, assumedComHeightM: 20,
        conservativeSupportMarginM: null,
        geometrySource: 'provisional four-foot flat-plane model',
        surfaceSlopeVerified: false, individualLegContactVerified: false,
        dynamicSurvivalVerified: false };
    model=model||{};
    var radius=Number.isFinite(model.footRadiusM)&&model.footRadiusM>0?model.footRadiusM:9;
    var com=Number.isFinite(model.comHeightM)&&model.comHeightM>0?model.comHeightM:20;
    var up=unitInto([0,0,0],state.position),axis=unitInto([0,0,0],state.axis);
    var cos=clamp(dot3(up,axis),-1,1),tilt=Math.acos(cos);
    var normalSpeed=dot3(state.relativeVelocity,up);
    var rv=state.relativeVelocity;
    var lateralSpeed=Math.hypot(rv[0]-up[0]*normalSpeed,
      rv[1]-up[1]*normalSpeed,rv[2]-up[2]*normalSpeed);
    var omega=norm3(state.angularVelocityRadS);
    var margin=cos>0?radius/Math.sqrt(2)-com*Math.tan(tilt):null;
    var energy=0.5*state.massKg*dot3(state.relativeVelocity,state.relativeVelocity);
    var verticalEnergy=0.5*state.massKg*Math.min(0,normalSpeed)**2;
    var unstable=margin===null||margin<0;
    return {status:unstable?'outside-assumed-support':'within-assumed-support-unverified',
      tiltDeg:tilt/DEG,angularRateDegS:omega/DEG,verticalSpeedMps:normalSpeed,lateralSpeedMps:lateralSpeed,
      translationalEnergyJ:energy,verticalImpactEnergyJ:verticalEnergy,
      assumedFootRadiusM:radius,assumedComHeightM:com,conservativeSupportMarginM:margin,
      geometrySource:'provisional four-foot flat-plane model',surfaceSlopeVerified:false,
      individualLegContactVerified:false,dynamicSurvivalVerified:false};
  }




  function createFootContact(state,model) {
    model=model||{};
    function positive(x,fallback){return Number.isFinite(x)&&x>0?x:fallback;}
    var radius=positive(model.footRadiusM,9),com=positive(model.comHeightM,20);
    var k=positive(model.springNPerM,1200000),c=positive(model.dampingNsPerM,110000);
    var stroke=positive(model.strokeM,.5),mu=Number.isFinite(model.frictionCoefficient)?clamp(model.frictionCoefficient,0,2):.55;
    var up=unitInto([0,0,0],state.position);
    var normal=unitInto([0,0,0],state.surfaceNormal||up);
    var gS=-Sim.gravityAtAltitude(EARTH,Math.max(0,altitudeOf(state.position)));
    var gravity=[up[0]*gS,up[1]*gS,up[2]*gS];
    var q=quatNormalizeInto([0,0,0,0],state.quaternion),mass=state.massKg;
    var feet=[];
    for(var fi=0;fi<4;fi++){var fa=fi*Math.PI/2;feet.push([-com,radius*Math.cos(fa),radius*Math.sin(fa)]);}

    var rotScratch=[0,0,0],minFoot=Infinity;
    for(var fj=0;fj<4;fj++){
      var footDot=dot3(quatRotateInto(rotScratch,q,feet[fj]),normal);
      if(footDot<minFoot)minFoot=footDot;
    }
    var offset=-minFoot;
    var body=Sim.createRigidBody({mass:mass,position:[normal[0]*offset,normal[1]*offset,normal[2]*offset],velocity:state.relativeVelocity,
      quaternion:q,angularVelocity:state.angularVelocityRadS,inertia:boosterInertia(mass)});
    var stats=[],initialGaps=[];
    for(var fk=0;fk<4;fk++){
      stats.push({leg:fk+1,firstContactS:null,peakCompressionM:0,peakNormalLoadN:0,peakFrictionN:0,strokeExceeded:false});
      quatRotateInto(rotScratch,q,feet[fk]);
      initialGaps.push(Math.max(0,
        (body.position[0]+rotScratch[0])*normal[0]+
        (body.position[1]+rotScratch[1])*normal[1]+
        (body.position[2]+rotScratch[2])*normal[2]));
    }
    var dt=.002,duration=2,maxTilt=0,maxLoad=0,everContact=false,maxActive=0,stopReason=null;
    var step=0,acc=0;
    var frame=localFrame(state.position);
    function enu(v){return [dot3(v,frame.east),dot3(v,frame.north),dot3(v,frame.up)];}
    var baseScratch=[0,0,0],comAxis=[com,0,0];
    function baseInto(out){
      quatRotateInto(rotScratch,body.quaternion,comAxis);
      out[0]=body.position[0]-rotScratch[0];
      out[1]=body.position[1]-rotScratch[1];
      out[2]=body.position[2]-rotScratch[2];
      return out;
    }
    var initialBase=baseInto([0,0,0]);
    var initialPosition=state.position.slice();
    var forceArr=[0,0,0],torqueArr=[0,0,0],torqueBodyArr=[0,0,0];
    var omegaScratch=[0,0,0],rScratch=[0,0,0],qConjScratch=[0,0,0,0];
    var rigidInput={gravityAccel:gravity,forceWorld:forceArr,torqueBody:torqueBodyArr};
    function finished(){return !!stopReason||step>=duration/dt;}
    function contactStatus(){return stopReason||(!finished()?'integrating-contact':everContact?'modeled-loads-unverified':'no-foot-load-in-window');}
    function advance(seconds){
      if(!(seconds>0)||finished())return;
      acc+=seconds;
      while(acc+1e-10>=dt&&!finished()){
      acc=Math.max(0,acc-dt);
      forceArr[0]=0;forceArr[1]=0;forceArr[2]=0;
      torqueArr[0]=0;torqueArr[1]=0;torqueArr[2]=0;
      var active=0;
      quatRotateInto(omegaScratch,body.quaternion,body.angularVelocity);
      for(var i=0;i<4;i++){
        quatRotateInto(rScratch,body.quaternion,feet[i]);
        var gap=(body.position[0]+rScratch[0])*normal[0]+
          (body.position[1]+rScratch[1])*normal[1]+
          (body.position[2]+rScratch[2])*normal[2];
        var compression=Math.max(0,-gap);
        var vel0=body.velocity[0]+(omegaScratch[1]*rScratch[2]-omegaScratch[2]*rScratch[1]);
        var vel1=body.velocity[1]+(omegaScratch[2]*rScratch[0]-omegaScratch[0]*rScratch[2]);
        var vel2=body.velocity[2]+(omegaScratch[0]*rScratch[1]-omegaScratch[1]*rScratch[0]);
        var vn=vel0*normal[0]+vel1*normal[1]+vel2*normal[2];
        if(gap>1e-8)continue;
        var record=stats[i];
        if(compression>stroke)record.strokeExceeded=true;
        var fn=Math.max(0,k*compression-c*vn);
        if(fn<=0)continue;
        active++;everContact=true;
        var tan0=vel0-normal[0]*vn,tan1=vel1-normal[1]*vn,tan2=vel2-normal[2]*vn;
        var speed=Math.hypot(tan0,tan1,tan2);
        var ft=Math.min(mu*fn,mu*fn*speed/.1);
        var tanN=speed>0?1/speed:0;
        var f0=normal[0]*fn+(speed>0?tan0*tanN:0)*-ft;
        var f1=normal[1]*fn+(speed>0?tan1*tanN:0)*-ft;
        var f2=normal[2]*fn+(speed>0?tan2*tanN:0)*-ft;
        forceArr[0]+=f0;forceArr[1]+=f1;forceArr[2]+=f2;
        torqueArr[0]+=rScratch[1]*f2-rScratch[2]*f1;
        torqueArr[1]+=rScratch[2]*f0-rScratch[0]*f2;
        torqueArr[2]+=rScratch[0]*f1-rScratch[1]*f0;
        if(record.firstContactS===null)record.firstContactS=step*dt;
        record.peakCompressionM=Math.max(record.peakCompressionM,compression);
        record.peakNormalLoadN=Math.max(record.peakNormalLoadN,fn);
        record.peakFrictionN=Math.max(record.peakFrictionN,ft);
      }
      maxActive=Math.max(maxActive,active);
      maxLoad=Math.max(maxLoad,dot3(forceArr,normal));
      quatRotateInto(rotScratch,body.quaternion,X_AXIS);
      var tilt=Math.acos(clamp(dot3(rotScratch,up),-1,1))/DEG;
      maxTilt=Math.max(maxTilt,tilt);
      var anyStroke=false;
      for(var si=0;si<4;si++)if(stats[si].strokeExceeded)anyStroke=true;
      if(anyStroke){stopReason='assumed-stroke-exceeded';break;}
      if(tilt>=60){stopReason='large-tilt-model-limit';break;}
      quatConjugateInto(qConjScratch,body.quaternion);
      quatRotateInto(torqueBodyArr,qConjScratch,torqueArr);
      Sim.stepRigidBody(body,dt,rigidInput);
      step++;
      if(!(Number.isFinite(body.position[0])&&Number.isFinite(body.position[1])&&
          Number.isFinite(body.position[2])&&Number.isFinite(body.velocity[0])&&
          Number.isFinite(body.velocity[1])&&Number.isFinite(body.velocity[2])&&
          Number.isFinite(body.quaternion[0])&&Number.isFinite(body.quaternion[1])&&
          Number.isFinite(body.quaternion[2])&&Number.isFinite(body.quaternion[3])&&
          Number.isFinite(body.angularVelocity[0])&&
          Number.isFinite(body.angularVelocity[1])&&
          Number.isFinite(body.angularVelocity[2]))){stopReason='numerical-limit';break;}
      }
    }
    function report(){var legs=[];
      for(var i=0;i<stats.length;i++)legs.push(Object.assign({},stats[i]));
      return {status:contactStatus(),elapsedS:step*dt,
      initialFootGapsM:initialGaps.slice(),legs:legs,maxSimultaneousLoadedFeet:maxActive,peakCombinedNormalLoadN:maxLoad,
      peakTiltDeg:maxTilt,finalSpeedMps:norm3(body.velocity),finalAngularRateDegS:norm3(body.angularVelocity)/DEG,
      assumedSurfaceSlopeDeg:Math.acos(clamp(dot3(normal,up),-1,1))/DEG,
      assumedSpringNPerM:k,assumedDampingNsPerM:c,assumedStrokeM:stroke,assumedFrictionCoefficient:mu,
      diagnosticOnly:true,individualGeometryVerified:false,dynamicSurvivalVerified:false};}
    var poseAxis=[0,0,0],poseOmega=[0,0,0],poseScratch=[0,0,0],poseQuatScratch=[0,0,0,0];
    function pose(){
      if(stopReason==='numerical-limit')return null;
      quatRotateInto(poseAxis,body.quaternion,X_AXIS);
      quatRotateInto(poseOmega,body.quaternion,body.angularVelocity);
      var bv0=body.velocity[0]-(poseOmega[1]*(poseAxis[2]*com)-poseOmega[2]*(poseAxis[1]*com));
      var bv1=body.velocity[1]-(poseOmega[2]*(poseAxis[0]*com)-poseOmega[0]*(poseAxis[2]*com));
      var bv2=body.velocity[2]-(poseOmega[0]*(poseAxis[1]*com)-poseOmega[1]*(poseAxis[0]*com));
      baseInto(baseScratch);
      poseScratch[0]=baseScratch[0]-initialBase[0];
      poseScratch[1]=baseScratch[1]-initialBase[1];
      poseScratch[2]=baseScratch[2]-initialBase[2];
      var baseOffsetENU=enu(poseScratch),axisENU=enu(poseAxis);
      quatRotateInto(poseScratch,body.quaternion,Y_AXIS);
      var bodyYENU=enu(poseScratch);
      quatRotateInto(poseScratch,body.quaternion,Z_AXIS);
      var bodyZENU=enu(poseScratch);
      poseScratch[0]=bv0;poseScratch[1]=bv1;poseScratch[2]=bv2;
      return {elapsedS:step*dt,active:!finished(),baseOffsetENU:baseOffsetENU,
        axisENU:axisENU,bodyYENU:bodyYENU,bodyZENU:bodyZENU,
        relativeVelocityENU:enu(poseScratch),comVelocityENU:enu(body.velocity),angularRateDegS:norm3(body.angularVelocity)/DEG,
        status:contactStatus(),provisional:true};
    }
    function worldState(seconds,referencePosition){
      var local=pose();if(!local)return null;
      var spin=OMEGA*seconds,cs=Math.cos(spin),sn=Math.sin(spin);
      baseInto(baseScratch);
      var od0=baseScratch[0]-initialBase[0],od1=baseScratch[1]-initialBase[1],
          od2=baseScratch[2]-initialBase[2];
      var offset=[cs*od0-sn*od1,sn*od0+cs*od1,od2];
      var reference=referencePosition||
        [cs*initialPosition[0]-sn*initialPosition[1],
         sn*initialPosition[0]+cs*initialPosition[1],initialPosition[2]];
      var p=[reference[0]+offset[0],reference[1]+offset[1],reference[2]+offset[2]];


      quatRotateInto(poseOmega,body.quaternion,body.angularVelocity);
      quatRotateInto(rotScratch,body.quaternion,comAxis);
      var rd0=body.velocity[0]-(poseOmega[1]*rotScratch[2]-poseOmega[2]*rotScratch[1]);
      var rd1=body.velocity[1]-(poseOmega[2]*rotScratch[0]-poseOmega[0]*rotScratch[2]);
      var rd2=body.velocity[2]-(poseOmega[0]*rotScratch[1]-poseOmega[1]*rotScratch[0]);
      var relative=[cs*rd0-sn*rd1,sn*rd0+cs*rd1,rd2];
      quatFromAxisAngleInto(qConjScratch,Z_AXIS,spin);
      var q=quatNormalizeInto([0,0,0,0],
        quatMultiplyInto(poseQuatScratch,qConjScratch,body.quaternion));
      var velocity=[relative[0]+-OMEGA*p[1],relative[1]+OMEGA*p[0],relative[2]+0];
      return {positionM:p,velocityMps:velocity,relativeVelocityMps:relative,quaternion:q,
        angularVelocityBodyRadS:body.angularVelocity.slice(),referencePositionM:reference.slice(),offsetM:offset,
        altitudeM:altitudeOf(p),speedRelativeMps:norm3(relative),sampleElapsedS:local.elapsedS,
        active:local.active,terminalSample:!local.active,provisional:true};
    }
    return {advance:advance,report:report,pose:pose,worldState:worldState,get done(){return finished();}};
  }
  function simulateFootLoads(state,model){
    var session=createFootContact(state,model);
    session.advance(2);return session.report();
  }


  function createMission(options) {
    var opts = Object.assign({}, DEFAULTS, options || {});








    (function sanitizeOpts() {
      var fin = function (v, d) { return Number.isFinite(v) ? v : d; };
      opts.dt = Math.min(5, Math.max(1e-4, fin(opts.dt, DEFAULTS.dt)));
      if (!(opts.dt > 0)) opts.dt = DEFAULTS.dt;
      opts.maxTime = Math.min(86400 * 30,
        Math.max(1, fin(opts.maxTime, DEFAULTS.maxTime)));
      opts.maxSteps = Math.min(400000, Math.max(1,
        Math.floor(fin(opts.maxSteps, DEFAULTS.maxSteps))));
      opts.targetAltitudeM = clamp(fin(opts.targetAltitudeM,
        DEFAULTS.targetAltitudeM), 1000, 100000000);
      opts.targetInclinationDeg = clamp(fin(opts.targetInclinationDeg,
        DEFAULTS.targetInclinationDeg), 0, 180);
      if (opts.manualPitchDeg != null)
        opts.manualPitchDeg = clamp(fin(opts.manualPitchDeg, 0), -30, 120);
      if (opts.manualThrottle != null)
        opts.manualThrottle = clamp(fin(opts.manualThrottle, 1), 0, 1);
      opts.manualYawDeg = clamp(fin(opts.manualYawDeg, 0), -90, 90);
      opts.manualRollDeg = clamp(fin(opts.manualRollDeg, 0), -180, 180);
      opts.stage1ReserveKg = clamp(fin(opts.stage1ReserveKg,
        DEFAULTS.stage1ReserveKg), 0, VEHICLE.stage1.propellantKg);
      if (opts.landingSiteDownrangeM != null)
        opts.landingSiteDownrangeM = clamp(
          fin(opts.landingSiteDownrangeM, 0), -1000000, 1000000);
      opts.landingSiteRadiusM = clamp(fin(opts.landingSiteRadiusM,
        DEFAULTS.landingSiteRadiusM), 1, 100000);
      opts.thrustScale = clamp(fin(opts.thrustScale, 1), 0, 100);
      opts.dragonMassKg = Number.isFinite(opts.dragonMassKg) &&
        opts.dragonMassKg > 0
        ? Math.min(opts.dragonMassKg, 10000000) : VEHICLE.dragonMassKg;
      if (opts.dragonFuelKg != null)
        opts.dragonFuelKg = clamp(fin(opts.dragonFuelKg, 0), 0, 10000000);


      if (opts.dragonOnboardKg != null)
        opts.dragonOnboardKg = clamp(fin(opts.dragonOnboardKg, 0), 0, 10000000);
      if (opts.dragonKitKg != null)
        opts.dragonKitKg = clamp(fin(opts.dragonKitKg, 0), 0, 10000000);
      opts.towerClearAltitudeM = clamp(fin(opts.towerClearAltitudeM,
        DEFAULTS.towerClearAltitudeM), 0, 100000);
      opts.sepCoastS = clamp(fin(opts.sepCoastS, DEFAULTS.sepCoastS), 0, 86400);
      opts.sesDelayS = clamp(fin(opts.sesDelayS, DEFAULTS.sesDelayS), 0, 86400);
      opts.dragonSepDelayS = clamp(fin(opts.dragonSepDelayS,
        DEFAULTS.dragonSepDelayS), 0, 86400);
      opts.retainUpperStage = opts.retainUpperStage === true;
    })();


    var surface=opts.surface||null;
    var geoApi=(surface||opts.weather?.enabled)?(typeof module!=='undefined'&&module.exports?require('./universe-dragon-return.js'):globalThis.UniverseDragonReturn):null;
    var weather=opts.weather?.enabled&&geoApi?.createAtmosphericWeather?geoApi.createAtmosphericWeather(Object.assign({},opts.weather,{rotationRateRadS:OMEGA,frame:surface?.frame?Object.assign({},surface.frame,{rotationRateRadS:OMEGA,referenceElevationM:surface.referenceElevationM}):null})):null;



    var weatherOut={windMps:[0,0,0]},geoOut={latitudeDeg:0,longitudeDeg:0};
    var airScratch={ground:[0,0,0],relative:[0,0,0],weather:null};
    function weatherAt(pos,at){return weather?weather.sample(pos,at):null;}
    function weatherInto(pos,at){return weather?weather.sampleInto(weatherOut,pos,at):null;}
    function airStateInto(out,pos,vel,at){
      out.ground[0]=vel[0]+OMEGA*pos[1];
      out.ground[1]=vel[1]-OMEGA*pos[0];
      out.ground[2]=vel[2];
      var w=weatherInto(pos,at);out.weather=w;
      if(w){
        out.relative[0]=out.ground[0]-w.windMps[0];
        out.relative[1]=out.ground[1]-w.windMps[1];
        out.relative[2]=out.ground[2]-w.windMps[2];
      }else{
        out.relative[0]=out.ground[0];
        out.relative[1]=out.ground[1];
        out.relative[2]=out.ground[2];
      }
      return out;
    }
    function missionPressure(pos,vel,at){
      if(!weather)return dynamicPressure(pos,vel);
      var w=weatherInto(pos,at);
      var speed=Math.hypot(
        (vel[0]+OMEGA*pos[1])-w.windMps[0],
        (vel[1]-OMEGA*pos[0])-w.windMps[1],
        vel[2]-w.windMps[2]);
      return .5*Sim.airDensity(EARTH,Math.max(0,altitudeOf(pos)))*w.densityMultiplier*speed*speed;
    }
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
    function terrainElevationAt(pos,at){
      if(!geoApi||!surface)return null;
      var geo=geoApi.projectedGeographyInto
        ?geoApi.projectedGeographyInto(geoOut,pos,at,geoFrame)
        :geoApi.projectedGeography(pos,at,geoFrame);
      return geoApi.terrainAt(surface.dem,geo);
    }
    function groundHeight(pos,at){
      var elevationM=terrainElevationAt(pos,at);
      return elevationM===null?0:elevationM-datum;
    }
    function groundClearance(pos,at){return altitudeOf(pos)-groundHeight(pos,at);}

    var gradPos=[0,0,0];
    function coarseNormal(pos,at){
      if(!surface?.dem||!Number.isFinite(surface.dem.spacingDegrees)||surface.dem.spacingDegrees<=0)return null;
      var f=localFrame(pos),delta=Math.max(1000,surface.dem.spacingDegrees*DEG*R_EARTH*.5);
      function gradient(dir){
        gradPos[0]=pos[0]+dir[0]*delta;gradPos[1]=pos[1]+dir[1]*delta;gradPos[2]=pos[2]+dir[2]*delta;
        var a=terrainElevationAt(gradPos,at);
        gradPos[0]=pos[0]-dir[0]*delta;gradPos[1]=pos[1]-dir[1]*delta;gradPos[2]=pos[2]-dir[2]*delta;
        var b=terrainElevationAt(gradPos,at);
        return a===null||b===null?null:(a-b)/(2*delta);
      }
      var e=gradient(f.east),n=gradient(f.north);
      if(e===null||n===null)return null;
      return unitInto([0,0,0],[
        (f.up[0]-f.east[0]*e)-f.north[0]*n,
        (f.up[1]-f.east[1]*e)-f.north[1]*n,
        (f.up[2]-f.east[2]*e)-f.north[2]*n]);
    }
    function targetGroundPosition(at,downrange,hat0){
      var p=hat0?sitePositionFromHat(at,hat0):sitePositionAt(at,downrange);
      var s=(R_EARTH+groundHeight(p,at))/R_EARTH;
      p[0]*=s;p[1]*=s;p[2]*=s;
      return p;
    }
    var targetRadius = R_EARTH + opts.targetAltitudeM;
    var vCircTarget = Sim.circularVelocity(MU, targetRadius);

    var t = 0;
    var events = [];
    var phase = 'prelaunch';
    var boosterPhase = 'attached';
    var contactSession=null,contactNormalSource=null,contactEpoch=null;
    var done = false;
    var aborted = false, escape = null;

    const jets=globalThis.UniverseDraco||(typeof require==='function'?require('./universe-draco.js'):null);

    var main = {
      actualThrustN:0, massFlowKgS:0, feltG:1, forceSource:'pad support',
      pos: sitePositionAt(0, 0),
      vel: [0, ROTATION_CREDIT_MPS, 0],
      pitch: Math.PI / 2,
      throttle: 0,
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







    var vehicle = opts.vehicle === 'falcon-heavy' ? 'falcon-heavy' : 'falcon9';
    function isHeavy() { return vehicle === 'falcon-heavy'; }
    var sideProp = VEHICLE.stage1.propellantKg;
    var sidesAttached = false;
    var forceSideSep = false, forceCentreMeco = false;
    var centreThrottle = 0, sideThrottle = 0;
    var lastMdotSide = 0, lastMdotCentre = 0;







    var centreSiteExplicit = !!(options &&
      Object.prototype.hasOwnProperty.call(options, 'landingSiteDownrangeM') &&
      options.landingSiteDownrangeM !== 0);
    var centreSiteDownrangeM = (isHeavy() && !centreSiteExplicit)
      ? null : opts.landingSiteDownrangeM;
    var centreSiteHat0 = Number.isFinite(centreSiteDownrangeM)
      ? siteHat0FromDownrange(centreSiteDownrangeM) : null;
    var centreRecoveryMode = null;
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


        var expectedKg = Math.min(s1Prop, opts.stage1ReserveKg);
        centreRecoveryMode = expectedKg >= HEAVY.centreRecoveryMinPropellantKg
          ? 'droneship' : 'expendable';
      }
      return centreRecoveryMode;
    }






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
      forceSideSep = false; forceCentreMeco = false;
    }
    initSideCores();
    refreshCentreRecoveryMode();



    var assemblies=null, debrisBodies=[], componentFailure=null, lastImpingement=null;
    function resetAssemblies(){
      debrisBodies=[];componentFailure=null;
      if(!Components){assemblies=null;return;}
      assemblies={
        centre:Components.createAssembly('core','centre'),
        sideLeft:Components.createAssembly('core','side-left'),
        sideRight:Components.createAssembly('core','side-right'),
        stage2:Components.createAssembly('stage2','stage2'),
        trunk:Components.createAssembly('trunk','trunk'),
        capsule:Components.createAssembly('capsule','capsule',{
          shieldKg:opts.heatShield==='lunar'?850:320,
          shieldCapacityJm2:opts.heatShield==='lunar'?790e6:300e6})
      };

      if(jets?.ensureState)jets.ensureState({capsuleAssembly:assemblies.capsule});
    }
    resetAssemblies();
    var dragonSeparated = false, spentUpper = null;
    var secoTime = null, sepTime = null, mecoTime = null;
    var secoSuccess = null, secoFailureReason = null;
    var s2ThrustDvMps = 0, s2UsefulDvMps = 0, s2StartVelocity = null;
    var ascentThrustDvMps = 0;
    var boostbackIgnited = false, entryIgnited = false, landingIgnited = false;
    var maxQ = { q: 0, t: 0, altitude: 0, velocity: 0 };
    var maxQEmitted = false;
    var prevQ = 0;


    var guidanceMode = opts.guidance === 'manual' ? 'manual' : 'autopilot';
    var manualPitchDeg = opts.manualPitchDeg;
    var manualThrottle = opts.manualThrottle;
    var manualYawDeg = opts.manualYawDeg || 0;
    var manualRollDeg = opts.manualRollDeg || 0;
    var throttleOverride = null;
    var burnEnabled = true;
    var lastMdotS1 = 0;
    var lastIgniteAltM = null;
    var commandWarnings = [];
    var controlBooster = 'centre';
    var controlBoosterExplicit = false;
    function manualFor(id) {
      return guidanceMode === 'manual' && controlBooster === id;
    }
    function copy3(dst, src) { dst[0]=src[0];dst[1]=src[1];dst[2]=src[2]; }
    function sideCoresDone() {
      for (var i = 0; i < sideCores.length; i++) {
        var phase = sideCores[i].phase;
        if (phase !== 'landed' && phase !== 'crashed' && phase !== 'aborted') {
          return false;
        }
      }
      return true;
    }

    function warn(text) {
      commandWarnings.push({ t: t, text: text });
      if (commandWarnings.length > 20) commandWarnings.shift();
    }


    var boosterBody = null;
    var boosterAtt = {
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
    var boosterReturnShortfall = null;
    var boosterReturnFloorKg = null;
    var boosterCorrectionDvMps = 0, boosterCorrectionStartVt = null;
    var boosterCorrectionDvNorthMps = 0, boosterCorrectionStartVn = null;
    var boosterDesiredYawDeg = 0;
    var boosterLandingDirLag = null;
    var boosterImpactCache = { t: -1, errorM: null, tGoS: null };
    var boosterGridBiasMps = 0, boosterGridBiasNorthMps = 0, boosterDescentPredictT = -1;
    var boosterDescentCorrDvMps = 0, boosterDescentCorrStartVt = null;
    var boosterDescentCorrDvNorthMps = 0, boosterDescentCorrStartVn = null;






    var boosterEntryCutoffMps = 900, boosterEntryPredictT = -1;
    var boosterLandingEngines = null;
    var boosterEntryUpBlend = 0;
    var prevDesiredQuat = null, prevDesiredOmega = [0, 0, 0];
    var lastPredictT = -1, lastIgniteAltPredictM = null;
    var lastTimeToIgniteS = null;
    var boosterDesiredPitch = Math.PI / 2;


    var quatScratchA=[0,0,0,0],quatScratchB=[0,0,0,0],dirScratch=[0,0,0],axisScratch=[0,0,0];
    function quatFromThrustDirInto(out, dir) {
      var c = clamp(1 * dir[0] + 0 * dir[1] + 0 * dir[2], -1, 1);
      if (c > 0.999999) { out[0]=0;out[1]=0;out[2]=0;out[3]=1;return out; }
      if (c < -0.999999) return quatFromAxisAngleInto(out, Z_AXIS, Math.PI);
      unitInto(axisScratch, [0 * dir[2] - 0 * dir[1],
        0 * dir[0] - 1 * dir[2], 1 * dir[1] - 0 * dir[0]]);
      return quatFromAxisAngleInto(out, axisScratch, Math.acos(c));
    }
    function desiredBoosterQuatInto(out, desiredPitch, frame, yawDeg, rollDeg) {
      var dir = unitInto(dirScratch, dirOfPitch(desiredPitch, frame));
      quatFromThrustDirInto(out, dir);
      if (rollDeg) {
        quatFromAxisAngleInto(quatScratchA, X_AXIS, rollDeg * DEG);
        quatMultiplyInto(quatScratchB, out, quatScratchA);
        out[0]=quatScratchB[0];out[1]=quatScratchB[1];
        out[2]=quatScratchB[2];out[3]=quatScratchB[3];
      }
      if (yawDeg) {


        var yawAxis = unitInto(axisScratch, [
          dir[1] * frame.north[2] - dir[2] * frame.north[1],
          dir[2] * frame.north[0] - dir[0] * frame.north[2],
          dir[0] * frame.north[1] - dir[1] * frame.north[0]]);
        quatFromAxisAngleInto(quatScratchA, yawAxis, yawDeg * DEG);
        quatMultiplyInto(quatScratchB, quatScratchA, out);
        out[0]=quatScratchB[0];out[1]=quatScratchB[1];
        out[2]=quatScratchB[2];out[3]=quatScratchB[3];
      }
      return quatNormalizeInto(out, out);
    }
    function quatAngleAxisInto(out, q) {
      var sign = q[3] < 0 ? -1 : 1;
      var w = clamp(sign * q[3], -1, 1);
      var angle = 2 * Math.acos(w);
      var s = Math.sqrt(Math.max(0, 1 - w * w));
      if (s < 1e-9) { out.axis[0]=1;out.axis[1]=0;out.axis[2]=0;out.angle=0;return out; }
      out.axis[0] = sign * q[0] / s;
      out.axis[1] = sign * q[1] / s;
      out.axis[2] = sign * q[2] / s;
      out.angle = angle;
      return out;
    }






    function command(cmd) {
      var applied = {};
      var notes = [];
      if (!cmd || typeof cmd !== 'object') return { applied: applied, warnings: notes };
      if (cmd.vehicle === 'falcon9' || cmd.vehicle === 'falcon-heavy') {
        if (phase === 'prelaunch') {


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
          resetAssemblies();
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
      if (typeof cmd.retainUpperStage === 'boolean' && !dragonSeparated) {
        opts.retainUpperStage = cmd.retainUpperStage;
        applied.retainUpperStage = opts.retainUpperStage;
      }
      if (typeof cmd.burn === 'boolean') {
        burnEnabled = cmd.burn;
        applied.burn = burnEnabled;
      }
      if (cmd.stage) {
        if (phase === 'ascent-s1' && isHeavy() && sidesAttached) {


          forceSideSep = true;
          applied.stage = true;
          notes.push('Side-booster separation commanded.');
        } else if (phase === 'ascent-s1' && isHeavy()) {


          forceCentreMeco = true;
          applied.stage = true;
          notes.push('Centre MECO commanded.');
        } else if (phase === 'ascent-s1') {

          s1Prop = Math.min(s1Prop, opts.stage1ReserveKg);
          applied.stage = true;
        } else if (phase === 'ascent-s2') {

          phase = 'orbit'; secoTime = t; secoSuccess = false; main.throttle = 0;
          applied.stage = true;
          notes.push('Manual SECO commanded — Dragon separation follows if orbit allows.');
        } else if (phase === 'orbit' && !dragonSeparated) {
          opts.retainUpperStage = false;
          secoTime = Math.min(secoTime, t - opts.dragonSepDelayS);
          applied.stage = true;
          notes.push('Dragon separation commanded.');
        } else if (phase === 'sep-coast') {





          mecoTime = Math.min(mecoTime, t - opts.sepCoastS);
          applied.stage = true;
          notes.push('Manual staging — stage separation now.');
        } else if (phase === 'ses-coast') {


          sepTime = Math.min(sepTime, t - opts.sepCoastS - opts.sesDelayS);
          applied.stage = true;
          notes.push('Manual staging — stage 2 ignition now.');
        } else {
          notes.push('Stage command ignored — not in first-stage ascent (phase ' + phase + ')');
        }
      }
      if (typeof cmd.targetAltitudeM === 'number' && isFinite(cmd.targetAltitudeM)) {
        opts.targetAltitudeM = clamp(cmd.targetAltitudeM, 100000, 100000000);
        targetRadius = R_EARTH + opts.targetAltitudeM;
        vCircTarget = Sim.circularVelocity(MU, targetRadius);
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
      if(Number.isFinite(cmd.dragonOnboardKg)&&!escape)opts.dragonOnboardKg=Math.max(0,cmd.dragonOnboardKg);
      if(Number.isFinite(cmd.dragonKitKg)&&!escape)opts.dragonKitKg=Math.max(0,cmd.dragonKitKg);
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






        const kitKg=Math.min(opts.dragonMassKg,Math.max(0,opts.dragonKitKg??Math.max(0,(opts.dragonFuelKg??0)-jets.CAPACITY)));
        const onboardKg=Math.min(jets.CAPACITY,Math.max(0,opts.dragonOnboardKg??Math.min(opts.dragonFuelKg??jets.CAPACITY,jets.CAPACITY)));
        const tank=Math.min(onboardKg,Math.max(0,opts.dragonMassKg-kitKg));
        const capsuleMassKg=Math.max(0,opts.dragonMassKg-kitKg);
        const stackMass=mainMass()-opts.dragonMassKg;
        escape={mode:'off',power:0,initialKg:tank,fuelKg:tank,spentKg:0,elapsed:0,
          onPad,stackMass,thrustN:0,onboardKg,kitKg,kitSeparated:kitKg>0,
          capsuleMassKg,fuelRemainingKg:tank};
        if(boosterPhase==='attached'){
          copy3(booster.pos,main.pos);copy3(booster.vel,main.vel);booster.pitch=main.pitch;
          booster.propellantKg=s1Prop;
          boosterPhase='aborted';
        }







        if(!spentUpper){const _ax=dirOfPitchPlane(main.pitch,derived(main.pos,main.vel).frame),_um=VEHICLE.stage2.dryMassKg+s2Prop+kitKg,_rel=separationVelocities(main.vel,_ax,capsuleMassKg,_um,0.5);spentUpper={pos:main.pos.slice(),vel:_rel.aft.slice(),mass:_um,propellantKg:s2Prop,kitKg};main.vel=_rel.forward;}
        for(const c of sideCores)if(c.phase==='attached'){copy3(c.pos,main.pos);copy3(c.vel,main.vel);c.propellantKg=sideProp;c.phase='aborted';}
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
        } else if ((cmd.dragonReturn || cmd.dragonEscape) && !dragonSeparated &&
            (phase === 'orbit' || phase === 'ascent-s2' || phase === 'ses-coast')) {










          var axisR = dirOfPitchPlane(main.pitch, derived(main.pos, main.vel).frame);
          var discardedR = VEHICLE.stage2.dryMassKg + s2Prop;
          var releaseR = separationVelocities(main.vel, axisR, opts.dragonMassKg, discardedR, 0.5);
          main.vel = releaseR.forward;
          spentUpper = { pos: main.pos.slice(), vel: releaseR.aft.slice(), mass: discardedR, propellantKg: s2Prop };
          dragonSeparated = true; phase = 'dragon-coast'; secoTime = t; secoSuccess = false;
          emit('dragonsep', main.pos, main.vel, { separation: releaseR, abortReturn: true });
          notes.push('Dragon return commanded — Dragon separated from stage 2; entry and parachutes follow physics.');
        } else if (phase === 'orbit' || phase === 'dragon-coast') {


        } else if (phase === 'ascent-s2') {
          phase = 'orbit'; secoTime = t; secoSuccess = false;
        } else if (phase !== 'aborted') {
          phase = 'aborted';
        }
        applied.abort = true;
        notes.push('Abort commanded — thrust cut; the vehicle falls ballistically.');
      }
      for (var ni = 0; ni < notes.length; ni++) warn(notes[ni]);
      return { applied: applied, warnings: notes };
    }

    function mainMass() {
      if(escape)return escape.capsuleMassKg-escape.spentKg;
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
        velocity: norm3(vel)
      };
      if (extra) Object.assign(ev, extra);
      events.push(ev);
      return ev;
    }
    function derivedInto(out, pos, vel, at, freshWeather) {
      var frame = localFrameInto(out.frame, pos);
      var g0 = vel[0] + OMEGA * pos[1], g1 = vel[1] - OMEGA * pos[0], g2 = vel[2];
      var w = freshWeather ? weatherAt(pos, at) : weatherInto(pos, at);
      var vRel = out.vRel;
      if (w) {
        vRel[0] = g0 - w.windMps[0]; vRel[1] = g1 - w.windMps[1]; vRel[2] = g2 - w.windMps[2];
      } else { vRel[0] = g0; vRel[1] = g1; vRel[2] = g2; }
      var altRaw = norm3(pos) - R_EARTH;
      out.altitude = Math.abs(altRaw) < 1e-6 ? 0 : altRaw;
      out.vr = dot3(vel, frame.up); out.vt = dot3(vel, frame.east);
      out.vn = dot3(vel, frame.north);
      out.vrRel = g0 * frame.up[0] + g1 * frame.up[1] + g2 * frame.up[2];
      out.vtRel = g0 * frame.east[0] + g1 * frame.east[1] + g2 * frame.east[2];
      out.vnRel = g0 * frame.north[0] + g1 * frame.north[1] + g2 * frame.north[2];
      out.vrAir = dot3(vRel, frame.up); out.vtAir = dot3(vRel, frame.east);
      out.groundSpeed = Math.hypot(g0, g1, g2); out.weather = w;
      out.speedRel = norm3(vRel);
      out.angle = Math.atan2(pos[1], pos[0]);
      return out;
    }
    function newDerived() {
      return { frame: { up: [0,0,0], east: [0,0,0], north: [0,0,0] },
        altitude: 0, vr: 0, vt: 0, vn: 0, vrRel: 0, vtRel: 0, vnRel: 0,
        vrAir: 0, vtAir: 0, groundSpeed: 0, weather: null, speedRel: 0,
        vRel: [0,0,0], angle: 0 };
    }
    function derived(pos, vel, at=t) {
      return derivedInto(newDerived(), pos, vel, at, true);
    }
    var predictDerived = newDerived();
    function pitchOfDir(dir, frame) {
      return Math.atan2(dot3(dir, frame.up), dot3(dir, frame.east));
    }
    function dirOfPitch(pitch, frame) {
      var c = Math.cos(pitch), s = Math.sin(pitch);
      return [frame.east[0] * c + frame.up[0] * s,
              frame.east[1] * c + frame.up[1] * s,
              frame.east[2] * c + frame.up[2] * s];
    }



    var ascentNormalCache = null, ascentNormalInc = null;
    function ascentPlaneNormal() {
      if (ascentNormalCache && ascentNormalInc === opts.targetInclinationDeg) {
        return ascentNormalCache;
      }
      var az = launchAzimuthDeg(opts.targetInclinationDeg) * DEG;
      var sinAz = Math.sin(az), cosAz = Math.cos(az);
      var h0 = PAD_EAST0[0] * sinAz + PAD_NORTH0[0] * cosAz;
      var h1 = PAD_EAST0[1] * sinAz + PAD_NORTH0[1] * cosAz;
      var h2 = PAD_EAST0[2] * sinAz + PAD_NORTH0[2] * cosAz;
      ascentNormalCache = unitInto([0, 0, 0], [
        PAD_UP0[1] * h2 - PAD_UP0[2] * h1,
        PAD_UP0[2] * h0 - PAD_UP0[0] * h2,
        PAD_UP0[0] * h1 - PAD_UP0[1] * h0]);
      ascentNormalInc = opts.targetInclinationDeg;
      return ascentNormalCache;
    }
    function hPlaneOf(frame) {
      var normal = ascentPlaneNormal();
      var h0 = normal[1] * frame.up[2] - normal[2] * frame.up[1];
      var h1 = normal[2] * frame.up[0] - normal[0] * frame.up[2];
      var h2 = normal[0] * frame.up[1] - normal[1] * frame.up[0];
      var n = Math.hypot(h0, h1, h2);
      return n > 1e-9 ? [h0 * (1 / n), h1 * (1 / n), h2 * (1 / n)] : frame.east;
    }
    function dirOfPitchPlane(pitch, frame) {
      var hp = hPlaneOf(frame), c = Math.cos(pitch), s = Math.sin(pitch);
      var dir = [hp[0] * c + frame.up[0] * s,
                 hp[1] * c + frame.up[1] * s,
                 hp[2] * c + frame.up[2] * s];






      var normal = ascentPlaneNormal();
      var vNormal = dot3(main.vel, normal);
      var yaw = clamp(-vNormal / 1500, -0.259, 0.259);
      if (Math.abs(yaw) > 1e-6) {
        dir = unitInto(dir, [dir[0] + normal[0] * yaw,
          dir[1] + normal[1] * yaw, dir[2] + normal[2] * yaw]);
      }
      return dir;
    }
    function slewPitch(current, desired, maxRateDegS, dt) {
      var diff = wrapPi(desired - current);
      var maxStep = maxRateDegS * DEG * dt;
      return wrapPi(current + clamp(diff, -maxStep, maxStep));
    }











    var rkP=[0,0,0],rkV=[0,0,0],rkA=[0,0,0];
    var k1p=[0,0,0],k1v=[0,0,0],k2p=[0,0,0],k2v=[0,0,0];
    var k3p=[0,0,0],k3v=[0,0,0],k4p=[0,0,0],k4v=[0,0,0];
    function nonGravityInto(out,pos,vel,tau,cfg,mass0,at){
      var mass=Math.max(cfg.dryMassFloor,mass0-cfg.mdot*tau);
      var a0=0,a1=0,a2=0;
      if(cfg.thrustN>0){
        var tS=cfg.thrustN/mass;
        a0=0+cfg.thrustDir[0]*tS;a1=0+cfg.thrustDir[1]*tS;a2=0+cfg.thrustDir[2]*tS;
      }
      if(cfg.extraForce){
        var eS=1/mass;
        a0=a0+cfg.extraForce[0]*eS;a1=a1+cfg.extraForce[1]*eS;a2=a2+cfg.extraForce[2]*eS;
      }
      var alt=Math.max(0,altitudeOf(pos));
      var w=weatherInto(pos,at+tau);
      var vr0=vel[0]+OMEGA*pos[1],vr1=vel[1]-OMEGA*pos[0],vr2=vel[2];
      if(w){vr0-=w.windMps[0];vr1-=w.windMps[1];vr2-=w.windMps[2];}
      var speed=Math.hypot(vr0,vr1,vr2);
      if(speed>0){
        var rho=Sim.airDensity(EARTH,alt);
        var qDyn=0.5*rho*speed*speed;
        var area=cfg.referenceAreaM2||VEHICLE.referenceAreaM2;
        var cd=cfg.cd!=null?cfg.cd:0;
        var drag=rho===0?0:qDyn*area*cd;
        if(drag>0){
          var dS=-drag*(w?w.densityMultiplier:1)/(mass*speed);
          a0=a0+vr0*dS;a1=a1+vr1*dS;a2=a2+vr2*dS;
        }
      }
      out[0]=a0;out[1]=a1;out[2]=a2;
      return out;
    }
    function rkStage(kp,kv,pos,vel,tau,cfg,mass0,at){
      nonGravityInto(rkA,pos,vel,tau,cfg,mass0,at);
      var r=norm3(pos),gS=r>0?-MU/(r*r*r):0;
      kp[0]=vel[0];kp[1]=vel[1];kp[2]=vel[2];
      kv[0]=(r>0?pos[0]*gS:0)+rkA[0];
      kv[1]=(r>0?pos[1]*gS:0)+rkA[1];
      kv[2]=(r>0?pos[2]*gS:0)+rkA[2];
    }
    function integrate(veh, dt, cfg, at=t) {
      var mass0 = cfg.mass;
      var p0=veh.pos[0],p1=veh.pos[1],p2=veh.pos[2];
      var v0=veh.vel[0],v1=veh.vel[1],v2=veh.vel[2];
      rkStage(k1p,k1v,veh.pos,veh.vel,0,cfg,mass0,at);
      rkP[0]=p0+k1p[0]*(dt/2);rkP[1]=p1+k1p[1]*(dt/2);rkP[2]=p2+k1p[2]*(dt/2);
      rkV[0]=v0+k1v[0]*(dt/2);rkV[1]=v1+k1v[1]*(dt/2);rkV[2]=v2+k1v[2]*(dt/2);
      rkStage(k2p,k2v,rkP,rkV,dt/2,cfg,mass0,at);
      rkP[0]=p0+k2p[0]*(dt/2);rkP[1]=p1+k2p[1]*(dt/2);rkP[2]=p2+k2p[2]*(dt/2);
      rkV[0]=v0+k2v[0]*(dt/2);rkV[1]=v1+k2v[1]*(dt/2);rkV[2]=v2+k2v[2]*(dt/2);
      rkStage(k3p,k3v,rkP,rkV,dt/2,cfg,mass0,at);
      rkP[0]=p0+k3p[0]*dt;rkP[1]=p1+k3p[1]*dt;rkP[2]=p2+k3p[2]*dt;
      rkV[0]=v0+k3v[0]*dt;rkV[1]=v1+k3v[1]*dt;rkV[2]=v2+k3v[2]*dt;
      rkStage(k4p,k4v,rkP,rkV,dt,cfg,mass0,at);
      veh.pos=[
        p0+dt/6*(k1p[0]+2*k2p[0]+2*k3p[0]+k4p[0]),
        p1+dt/6*(k1p[1]+2*k2p[1]+2*k3p[1]+k4p[1]),
        p2+dt/6*(k1p[2]+2*k2p[2]+2*k3p[2]+k4p[2])];
      veh.vel=[
        v0+dt/6*(k1v[0]+2*k2v[0]+2*k3v[0]+k4v[0]),
        v1+dt/6*(k1v[1]+2*k2v[1]+2*k3v[1]+k4v[1]),
        v2+dt/6*(k1v[2]+2*k2v[2]+2*k3v[2]+k4v[2])];
      veh.actualThrustN=cfg.thrustN;veh.massFlowKgS=cfg.mdot;
      veh.feltG=norm3(nonGravityInto(rkA,veh.pos,veh.vel,dt,cfg,mass0,at))/G0;
      veh.forceSource='integrated thrust and aerodynamic force';
    }






    function newCfg(){return {thrustDir:null,thrustN:0,mdot:0,mass:0,
      dryMassFloor:0,cd:0,extraForce:null,landingDirLag:null,
      referenceAreaM2:undefined};}
    var cfgOut=newCfg();



    var cfgPredict=newCfg(),cfgIgnite=newCfg();
    var extraForceArr=[0,0,0];
    var extraForcePredict=[0,0,0];
    function thrustConfigInto(out, dir, thrustN, ispS, propAvailable, dt, mass, dryFloor, cd) {
      var mdot = thrustN > 0 ? Sim.propellantFlowRate(thrustN, ispS) : 0;
      if (mdot * dt > propAvailable) {
        var scale = propAvailable > 0 ? propAvailable / (mdot * dt) : 0;
        thrustN *= scale; mdot *= scale;
      }
      out.thrustDir=dir;out.thrustN=thrustN;out.mdot=mdot;
      out.mass=mass;out.dryMassFloor=dryFloor;out.cd=cd;
      out.extraForce=null;out.landingDirLag=null;
      out.referenceAreaM2=undefined;
      return out;
    }
    function thrustConfig(dir, thrustN, ispS, propAvailable, dt, mass, dryFloor, cd) {
      return thrustConfigInto(cfgOut,dir,thrustN,ispS,propAvailable,dt,mass,dryFloor,cd);
    }




    function integrateAbortedStack(dt,axis,includeUpper=true){
      const fall=(veh,mass,cd,kind)=>{if(altitudeOf(veh.pos)>0)integrateSeparated258(veh,dt,mass,cd,kind,axis);
        if(altitudeOf(veh.pos)<=0){const r=norm3(veh.pos)||1;veh.pos=[veh.pos[0]/r*R_EARTH,veh.pos[1]/r*R_EARTH,veh.pos[2]/r*R_EARTH];return true;}return false;};
      if(boosterPhase==='aborted'&&fall(booster,VEHICLE.stage1.dryMassKg+(booster.propellantKg||0),.35,'core'))boosterPhase='crashed';
      for(const c of sideCores)if(c.phase==='aborted'&&fall(c,VEHICLE.stage1.dryMassKg+(c.propellantKg||0),.35,'core'))c.phase='crashed';
      if(includeUpper&&spentUpper)fall(spentUpper,spentUpper.mass,.3,'stage2');
    }

    function envFor(pos,vel,orientation,aoaDeg,loadG,propellantKg){
      var d=derived(pos,vel),rho=Sim.airDensity(EARTH,Math.max(0,d.altitude));
      var q=.5*rho*d.speedRel*d.speedRel;
      return {altitudeM:d.altitude,densityKgM3:rho,speedMps:d.speedRel,
        qPa:q,heatWm2:Components?Components.heatFluxWm2(rho,d.speedRel,1.85):0,
        loadG:loadG||0,aoaDeg:aoaDeg||0,orientation:orientation||'tumbling',
        propellantKg:propellantKg||0,verticalSpeedMps:d.radialSpeed,
        contact:d.altitude<=0,waterContact:false};
    }
    function engineFactor(assembly){
      if(!assembly)return 1;
      var feed=assembly.byId.feed;
      var feedF=feed?(feed.destroyed?0:feed.ruptured?.18:feed.health>.75?1:Math.max(0,feed.health/.75)):1;
      var sum=0,count=0;
      for(var ci=0;ci<assembly.components.length;ci++){var c=assembly.components[ci];
        if(c.kind!=='engine'&&c.kind!=='mvac')continue;count++;
        sum+=c.shutdown?0:c.health>.75?1:Math.max(0,Math.min(1,c.health/.75));}
      return count?feedF*sum/count:1;
    }





    function activeEngineIds(corePhase){
      if(corePhase==='landingburn')return ['merlin-1'];
      if(corePhase==='boostback'||corePhase==='entryburn')
        return ['merlin-1','merlin-2','merlin-6'];
      return null;
    }
    function stepEngineComponents(assembly,throttle,ratedEach,ispS,dt,altitudeM,propellantKg,gimbalDeg,corePhase){
      if(!assembly||!Components)return;
      var feed=assembly.byId.feed;
      var feedF=feed?(feed.destroyed?0:feed.ruptured?.18:feed.health>.75?1:Math.max(0,feed.health/.75)):1;
      var activeIds=activeEngineIds(corePhase);
      for(var c of assembly.components){
        if(c.kind!=='engine'&&c.kind!=='mvac')continue;
        var lit=!activeIds||activeIds.indexOf(c.id)>=0;
        Components.stepEngine(c,{throttle:lit?(throttle||0):0,dt,
          ratedThrustN:ratedEach,ispS,feedFactor:feedF,
          propellantKg:propellantKg>0?Infinity:0,gimbalDeg:gimbalDeg||0,
          environment:{altitudeM:altitudeM||0}});
      }
    }





    function seedBodyRotation258(body,kind,axis,omega){
      body.kind258=kind;
      body.axisM=axis?unitInto([0,0,0],axis):[0,1,0];
      body.angularVelocityRadS=omega?omega.slice():[0,0,0];
      body.quaternion=[0,0,0,1];body.aoaDeg=62;body.loadG=0;
      body.cdA258=null;body.air258=null;
      return body;
    }
    function stepBodyRotation258(body,dt){
      if(!body.kind258)seedBodyRotation258(body,'debris',null,null);
      var d=derived(body.pos,body.vel);
      var env=envFor(body.pos,body.vel,'tumbling',62,0,0);
      var air={h:d.altitude,rho:env.densityKgM3,speed:d.speedRel,
        q:env.qPa,heat:env.heatWm2,relative:d.vRel.slice()};
      var adapter={kind:body.kind258,massKg:body.massKg||body.mass||1,
        axisM:body.axisM,angularVelocityRadS:body.angularVelocityRadS,
        quaternion:body.quaternion,aoaDeg:body.aoaDeg,loadG:body.loadG,
        cdA:body.cdA258,beta:body.beta,preserveBeta258:!!body.preserveBeta258};
      var rot=Physics258&&Physics258.stepSeparatedRotation258?
        Physics258.stepSeparatedRotation258(adapter,air,dt):
        {aoaDeg:62,cdA:body.cdA258||10.75,loadG:0,heatWm2:env.heatWm2};
      body.axisM=adapter.axisM;
      body.angularVelocityRadS=adapter.angularVelocityRadS;
      body.quaternion=adapter.quaternion;
      body.aoaDeg=rot.aoaDeg;body.loadG=rot.loadG;
      body.cdA258=rot.cdA;body.beta=adapter.beta;
      body.air258=adapter.air;
      return rot;
    }
    function integrateSeparated258(veh,dt,mass,cd,kind,axis){
      if(!veh.kind258)seedBodyRotation258(veh,kind,axis||veh.vel,[0,0,0]);
      veh.massKg=mass;
      var rot=stepBodyRotation258(veh,dt);
      var cfg=thrustConfig(ZERO_DIR,0,300,0,dt,mass,mass,cd);
      cfg.referenceAreaM2=(veh.cdA258||10.75)/cd;
      integrate(veh,dt,cfg);
      return rot;
    }
    function spawnDebrisFrom(assembly,pos,vel,massKg,count){
      if(!Components||debrisBodies.length>=24)return;
      var n=Math.min(count||6,24-debrisBodies.length);
      for(var i=0;i<n;i++){
        var frac=[.34,.22,.16,.11,.08,.05,.04][i]||.03;
        var a=Components.createAssembly('debris',
          assembly.id+'-fragment-'+(debrisBodies.length+1));

        var src=assembly.byId.tank||assembly.byId.shell||assembly.byId.structure;
        if(src){a.byId.fragment.damage=src.damage;a.byId.fragment.health=src.health;
          a.byId.fragment.temperatureK=src.temperatureK;
          a.byId.fragment.heatDoseJm2=src.heatDoseJm2;}
        var spread=2+3*i,ang=i*2.399963;
        var fragMass=Math.max(20,massKg*frac);
        var fragBeta=Math.max(80,Math.min(900,massKg*frac/8));
        var frag={assembly:a,pos:pos.slice(),
          vel:[vel[0]+Math.cos(ang)*spread,vel[1]+Math.sin(ang)*spread,
            vel[2]+(i%3-1)*spread],
          massKg:fragMass,phase:'falling',beta:fragBeta,
          preserveBeta258:true,cdA258:fragMass/fragBeta};
        seedBodyRotation258(frag,'debris',
          [Math.cos(ang),Math.sin(ang),(i%3-1)*.5],
          [Math.sin(ang)*.4,Math.cos(ang)*.3,(i%2?-.35:.35)]);
        frag.cdA258=fragMass/fragBeta;
        debrisBodies.push(frag);
      }
    }
    function stepDebrisBodies(dt){
      for(var body of debrisBodies){
        if(body.phase!=='falling')continue;
        var rot=stepBodyRotation258(body,dt);
        if(altitudeOf(body.pos)>0){
          var cfg=thrustConfig(ZERO_DIR,0,300,0,dt,
            body.massKg,body.massKg,.8);
          cfg.referenceAreaM2=(body.cdA258||body.massKg/body.beta)/.8;
          integrate(body,dt,cfg);
        }
        var env=envFor(body.pos,body.vel,
          rot.aoaDeg<20||rot.aoaDeg>160?'axial':'tumbling',
          rot.aoaDeg,body.feltG||rot.loadG,0);
        env.heatWm2=rot.heatWm2;
        Components.stepAssembly(body.assembly,env,dt);
        if(body.assembly.byId.fragment.destroyed&&env.altitudeM>3000)
          body.phase='burned';
        else if(altitudeOf(body.pos)<=0){
          var r=norm3(body.pos)||1;
          body.pos=[body.pos[0]/r*R_EARTH,body.pos[1]/r*R_EARTH,
            body.pos[2]/r*R_EARTH];
          body.phase='impacted';
          body.impactSpeedMps=derived(body.pos,body.vel).speedRel;
        }
      }
    }
    function leakPropellant(assembly,availableKg,dt){
      if(!assembly)return availableKg;
      var leak=0;
      for(var c of assembly.components)leak+=c.leakKgS||0;
      return Math.max(0,availableKg-leak*dt);
    }









    function impingementHeat(thrustN,mdotKgS,distanceM,plumeLengthM,kind){
      if(!Plumes)return 0;
      var s=Plumes.impingementState({thrustN:thrustN,mdotKgS:mdotKgS,
        distanceM:distanceM,plumeLengthM:plumeLengthM});
      if(s.active)lastImpingement={kind:kind,heatWm2:s.heatWm2,
        glow:s.glow,distanceM:distanceM,claimKind:s.claimKind};
      return s.heatWm2;
    }
    function stepComponents(dt){
      lastImpingement=null;
      if(!assemblies||!Components)return;
      var mainD=derived(main.pos,main.vel);
      var descending=mainD.vr<0;
      var mainOrientation=phase==='dragon-coast'||phase==='dragon-escape'?
        (descending&&mainD.altitude<140000?'shield':'axial'):
        dragonSeparated?'axial':
        (descending&&mainD.altitude<140000&&phase!=='ascent-s1'&&phase!=='ascent-s2'?
          'tumbling':'axial');
      var mainAoa=mainOrientation==='tumbling'?62:
        mainOrientation==='shield'?12:8;
      var loadG=Math.abs(main.feltG||0);
      if(boosterPhase==='attached'){
        var centreEnv=envFor(main.pos,main.vel,mainOrientation,mainAoa,loadG,s1Prop);
        if(Plumes&&mainD.altitude<120){
          var _pad=Plumes.padRecirculation({thrustN:9*(centreThrottle||main.throttle||0)*Spine.CONSTANTS.merlinSeaLevelN,altitudeM:mainD.altitude});
          if(_pad.active){centreEnv.heatWm2+=_pad.baseHeatWm2;
            lastImpingement={kind:'pad-recirculation',heatWm2:_pad.baseHeatWm2,glow:Math.min(1,_pad.drive),distanceM:mainD.altitude,claimKind:_pad.claimKind};}
        }
        Components.stepAssembly(assemblies.centre,centreEnv,dt);
        s1Prop=leakPropellant(assemblies.centre,s1Prop,dt);
        stepEngineComponents(assemblies.centre,
          phase==='prelaunch'||phase==='ascent-s1'?centreThrottle||main.throttle:0,
          merlinInto(engScratchA,mainD.altitude,1).thrustN,311,dt,mainD.altitude,s1Prop);
      }else{
        var bD=derived(booster.pos,booster.vel);
        var bEnv=envFor(booster.pos,booster.vel,
          boosterAtt.tumble?'tumbling':'axial',
          Math.abs(boosterAtt.alphaDeg||0),booster.feltG||0,booster.propellantKg);
        var _mvac=assemblies.stage2.byId.mvac;
        if(_mvac&&_mvac.actualThrustN>0&&_mvac.plume){
          var _sepDist=Math.hypot(main.pos[0]-booster.pos[0],main.pos[1]-booster.pos[1],main.pos[2]-booster.pos[2]);
          bEnv.heatWm2+=impingementHeat(_mvac.actualThrustN,_mvac.plume.mdotKgS,_sepDist,_mvac.plume.lengthM,'mvac-on-booster');
        }
        Components.stepAssembly(assemblies.centre,bEnv,dt);
        booster.propellantKg=leakPropellant(assemblies.centre,booster.propellantKg,dt);
        stepEngineComponents(assemblies.centre,booster.throttle||0,
          merlinInto(engScratchA,bD.altitude,1).thrustN,311,dt,bD.altitude,booster.propellantKg,boosterAtt.gimbalDeg||0,boosterPhase);

        var tank=assemblies.centre.byId.tank;
        boosterThermal.heatWm2=bEnv.heatWm2;
        boosterThermal.peakHeatWm2=Math.max(boosterThermal.peakHeatWm2,bEnv.heatWm2);
        boosterThermal.heatLoadJm2=Math.max(boosterThermal.heatLoadJm2||0,tank.heatDoseJm2);
        boosterThermal.temperatureK=tank.temperatureK;
        boosterThermal.peakTemperatureK=tank.peakTemperatureK;
        boosterThermal.damage=Math.max(boosterThermal.damage,tank.damage);
        boosterThermal.thermalRemaining=Math.max(0,Math.min(1,1-boosterThermal.damage));
      }
      var sideAssemblies=[assemblies.sideLeft,assemblies.sideRight];
      for(var sci=0;sci<sideCores.length;sci++){(function(core,i){
        var a=sideAssemblies[i];if(!a)return;
        if(core.phase==='attached'){
          Components.stepAssembly(a,envFor(main.pos,main.vel,mainOrientation,mainAoa,loadG,sideProp),dt);
          stepEngineComponents(a,sideThrottle,
            merlinInto(engScratchA,mainD.altitude,1).thrustN,311,dt,mainD.altitude,sideProp);
        }else{
          var cD=derived(core.pos,core.vel);


          var cAlpha=Math.abs(wrapPi((core.pitch||0)-
            Math.atan2(cD.vrRel,cD.vtRel)))/DEG;
          if(cAlpha>90)cAlpha=180-cAlpha;
          Components.stepAssembly(a,envFor(core.pos,core.vel,
            cAlpha<20?'axial':'tumbling',
            cAlpha,core.feltG||0,core.propellantKg),dt);
          core.propellantKg=leakPropellant(a,core.propellantKg,dt);
          stepEngineComponents(a,core.throttle||0,
            merlinInto(engScratchA,cD.altitude,1).thrustN,311,dt,cD.altitude,core.propellantKg,0,core.phase);
          core.thermalRemaining=Math.max(0,Math.min(1,1-a.byId.tank.damage));
          core.heatLoadJm2=a.byId.tank.heatDoseJm2;
          core.peakHeatWm2=Math.max(core.peakHeatWm2,a.peakHeatWm2);
          if(a.failed&&core.phase!=='landed'&&core.phase!=='crashed'){
            core.phase='crashed';core.failureReason='Core '+a.failure+' under entry heating/load.';
            spawnDebrisFrom(a,core.pos,core.vel,VEHICLE.stage1.dryMassKg+core.propellantKg,6);
          }
        }
      })(sideCores[sci],sci);}
      if(sidesAttached)sideProp=leakPropellant(assemblies.sideLeft,sideProp,dt);
      if(!dragonSeparated){
        var upperEnv=envFor(main.pos,main.vel,mainOrientation,mainAoa,loadG,s2Prop);
        Components.stepAssembly(assemblies.stage2,upperEnv,dt);
        Components.stepAssembly(assemblies.trunk,upperEnv,dt);
        Components.stepAssembly(assemblies.capsule,upperEnv,dt);
        s2Prop=leakPropellant(assemblies.stage2,s2Prop,dt);
        stepEngineComponents(assemblies.stage2,
          phase==='ascent-s2'?main.throttle:0,
          VEHICLE.stage2.thrustVacuumN,VEHICLE.stage2.ispVacuumS,dt,
          mainD.altitude,s2Prop);





        if(assemblies.stage2.failed&&phase!=='prelaunch'&&
           mainD.altitude<150000&&descending){
          var axisB=dirOfPitchPlane(main.pitch,mainD.frame);
          var discardedB=VEHICLE.stage2.dryMassKg+s2Prop;
          var relB=separationVelocities(main.vel,axisB,opts.dragonMassKg,discardedB,1.5);
          spentUpper={pos:main.pos.slice(),vel:relB.aft.slice(),
            mass:discardedB,propellantKg:s2Prop,breakup:true};
          main.vel=relB.forward;dragonSeparated=true;phase='dragon-coast';
          componentFailure='stage2-'+assemblies.stage2.failure;
          spawnDebrisFrom(assemblies.stage2,spentUpper.pos,spentUpper.vel,discardedB,7);
          emit('stage2-breakup',main.pos,main.vel,{failure:componentFailure,
            altitudeM:mainD.altitude,speedRel:mainD.speedRel});
          warn('Second stage ruptured/broke up under entry heating and load at '+
            Math.round(mainD.altitude/1000)+' km; capsule continues under its own shield physics.');
        }
      }else{
        var capEnv=envFor(main.pos,main.vel,mainOrientation,mainAoa,loadG,
          escape?escape.fuelKg:(opts.dragonFuelKg||0));
        Components.stepAssembly(assemblies.capsule,capEnv,dt);
        if(spentUpper){
          var upD=derived(spentUpper.pos,spentUpper.vel);
          if(!spentUpper.kind258)seedBodyRotation258(spentUpper,'stage2',spentUpper.vel,[0,0,0]);
          spentUpper.massKg=spentUpper.mass;
          var upRot=stepBodyRotation258(spentUpper,0);
          var upEnv=envFor(spentUpper.pos,spentUpper.vel,
            upRot.aoaDeg<20||upRot.aoaDeg>160?'axial':'tumbling',
            upRot.aoaDeg,spentUpper.feltG||upRot.loadG,
            spentUpper.propellantKg||0);
          upEnv.heatWm2=upRot.heatWm2;
          if(escape&&escape.thrustN>0){
            var _escDist=Math.hypot(main.pos[0]-spentUpper.pos[0],main.pos[1]-spentUpper.pos[1],main.pos[2]-spentUpper.pos[2]);
            upEnv.heatWm2+=impingementHeat(escape.thrustN,escape.thrustN/(235*9.80665),_escDist,9.5,'superdraco-on-stage');
          }
          Components.stepAssembly(assemblies.stage2,upEnv,dt);
          Components.stepAssembly(assemblies.trunk,upEnv,dt);
          spentUpper.propellantKg=leakPropellant(assemblies.stage2,spentUpper.propellantKg||0,dt);
          spentUpper.mass=Math.max(VEHICLE.stage2.dryMassKg,
            spentUpper.mass-(spentUpper.propellantKg||0)*0);
          stepEngineComponents(assemblies.stage2,0,
            VEHICLE.stage2.thrustVacuumN,VEHICLE.stage2.ispVacuumS,dt,upD.altitude,0);
          if(assemblies.stage2.failed&&!spentUpper.debrisSpawned){
            spentUpper.debrisSpawned=true;spentUpper.breakup=true;
            spawnDebrisFrom(assemblies.stage2,spentUpper.pos,spentUpper.vel,spentUpper.mass,7);
            emit('stage2-breakup',spentUpper.pos,spentUpper.vel,
              {failure:'stage2-'+assemblies.stage2.failure,altitudeM:upD.altitude});
          }
          if(altitudeOf(spentUpper.pos)<=0&&!spentUpper.impacted){
            spentUpper.impacted=true;
            var rr=norm3(spentUpper.pos)||1;
            spentUpper.pos=[spentUpper.pos[0]/rr*R_EARTH,
              spentUpper.pos[1]/rr*R_EARTH,spentUpper.pos[2]/rr*R_EARTH];
            spawnDebrisFrom(assemblies.stage2,spentUpper.pos,spentUpper.vel,spentUpper.mass,5);
          }
        }
      }
      if(assemblies.capsule.failed&&!componentFailure){
        componentFailure='capsule-'+assemblies.capsule.failure;
        spawnDebrisFrom(assemblies.capsule,main.pos,main.vel,opts.dragonMassKg,8);
        emit('capsule-breakup',main.pos,main.vel,{failure:componentFailure});
      }
      stepDebrisBodies(dt);
    }
    function step(dt) {
      if (done) return snapshot();




      if (!Number.isFinite(dt) || !(dt > 0)) dt = opts.dt;
      else if (dt > 5) dt = 5;
      var d = derived(main.pos, main.vel);
      var mass = mainMass();
      var cfg = null;

      if(phase==='dragon-escape'){


        const burn=jets.abortStep(6-escape.elapsed,dt,escape.fuelKg,{prop:{fuelKg:escape.fuelKg,capsuleAssembly:assemblies?.capsule},ambientPressurePa:Components?Components.ambient(altitudeOf(main.pos)).pressurePa:101325,altitudeM:altitudeOf(main.pos)});
        const h=burn.power*dt,axis=dirOfPitchPlane(main.pitch,d.frame);
        const remaining=Math.max(0,escape.fuelKg-burn.spent);
        if(h>0)integrate(main,h,{thrustDir:axis,thrustN:burn.thrustN/burn.power,mdot:burn.spent/h,
          mass,dryMassFloor:mass-escape.fuelKg,cd:.54,referenceAreaM2:10.75});
        if(dt>h+1e-9)integrate(main,dt-h,thrustConfig(axis,0,300,0,dt-h,mass-burn.spent,mass-burn.spent,.54),t+h);
        escape.elapsed+=dt;escape.fuelKg=remaining;escape.fuelRemainingKg=remaining;escape.spentKg=escape.initialKg-remaining;
        escape.thrustN=burn.thrustN;escape.power=burn.power;escape.mode=burn.mode;escape.ports=burn.ports;escape.allocation=burn.allocation;escape.force=burn.force;escape.torque=burn.torque;
        if(!escape.onPad)integrateAbortedStack(dt,axis);
        t+=dt;
        if(altitudeOf(main.pos)<0){phase='crashed';done=true;emit('impact',main.pos,main.vel);}
        else if(escape.elapsed>=6-1e-8||remaining<=1e-8){
          escape.mode='off';escape.thrustN=escape.power=0;





          phase='dragon-coast';dragonSeparated=true;
          emit('dragonsep',main.pos,main.vel,{abortReturn:true,spentKg:escape.spentKg});
        }
        stepComponents(dt);
        return snapshot();
      }

      if (phase === 'ascent-s1' && isHeavy() && sidesAttached &&
          (sideProp <= opts.stage1ReserveKg + 1e-6 || forceSideSep ||
           s1Prop <= opts.stage1ReserveKg + 1e-6)) {



        sidesAttached = false; forceSideSep = false;




        var sepAxis = dirOfPitchPlane(main.pitch, d.frame);
        var sideMassKg = VEHICLE.stage1.dryMassKg + sideProp;
        var centreStackMassKg = mainMass();
        var reaction = [0, 0, 0];
        for (var sci = 0; sci < sideCores.length; sci++) {
          var core = sideCores[sci], a = core.asymmetry;
          core.phase = 'flip';
          core.pos = main.pos.slice();
          core.vel = [
            main.vel[0] + (sepAxis[0] * -a.sepAftImpulseMps +
              d.frame.north[0] * a.sepNorthImpulseMps),
            main.vel[1] + (sepAxis[1] * -a.sepAftImpulseMps +
              d.frame.north[1] * a.sepNorthImpulseMps),
            main.vel[2] + (sepAxis[2] * -a.sepAftImpulseMps +
              d.frame.north[2] * a.sepNorthImpulseMps)];
          var reactS = -sideMassKg / centreStackMassKg;
          reaction[0] += (core.vel[0] - main.vel[0]) * reactS;
          reaction[1] += (core.vel[1] - main.vel[1]) * reactS;
          reaction[2] += (core.vel[2] - main.vel[2]) * reactS;
          core.pitch = main.pitch + a.attitudeOffsetDeg * DEG;
          core.desiredPitch = core.pitch;
          core.propellantKg = sideProp; core.throttle = 0;
          core.sepTime = t;
          core.returnFloorKg = recoveryFloorKg(d.speedRel);
        }
        main.vel = [main.vel[0] + reaction[0], main.vel[1] + reaction[1],
          main.vel[2] + reaction[2]];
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
          quaternion: quatFromThrustDirInto([0,0,0,1], axis)
        });
        boosterDesiredPitch = main.pitch;
        prevDesiredQuat = null; prevDesiredOmega = [0, 0, 0];
        boosterPhase = 'flip';
        sepTime = t; phase = 'ses-coast';
        if (isHeavy()) {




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






        var el = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
        var targetAlt = opts.targetAltitudeM;
        var incErrDeg = Math.abs(el.inclination / DEG -
          flownInclinationDeg(opts.targetInclinationDeg));





























        var elementsOnTarget =
          el.periapsisAltitude > targetAlt - 25000 &&
          el.apoapsisAltitude < targetAlt +
            (isHeavy() ? 80000 : 25000) &&
          (isHeavy() || (Math.abs(d.altitude - targetAlt) < 30000 &&
            Math.abs(d.vr) < 60)) &&
          incErrDeg < 1.5;
        var orbitGood = elementsOnTarget;


















        var overshootCutoff = !elementsOnTarget &&
          el.periapsisAltitude > 60000 &&
          el.apoapsisAltitude > targetAlt + 80000 &&
          (el.apoapsisAltitude > targetAlt + 180000 ||
           el.periapsisAltitude > targetAlt - 25000);
        if (elementsOnTarget || overshootCutoff || s2Prop <= 0) {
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
            secoFailureReason = 'SECO failed — ' +
              (overshootCutoff
                ? 'apoapsis overshoot cutoff at '
                : 'second-stage propellant exhausted at ') +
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
      if (phase === 'orbit' && !dragonSeparated && !opts.retainUpperStage && t - secoTime >= opts.dragonSepDelayS) {
        var el2 = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
        if (el2.periapsisAltitude > 0) {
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


      main.q = missionPressure(main.pos, main.vel,t);
      main.qRate = dt > 0 ? (main.q - prevQ) / dt : 0;
      prevQ = main.q;

      if (phase === 'prelaunch') {




        var padTarget = !burnEnabled ? 0 :
          (guidanceMode === 'manual' && manualThrottle !== null &&
           manualThrottle !== undefined ? manualThrottle : 1);
        main.throttle += clamp(padTarget - main.throttle, -0.8 * dt, 0.8 * dt);
        main.throttle = clamp(main.throttle, 0, 1);
        var eng = merlinInto(engScratchA,0, isHeavy() ? HEAVY.engines : VEHICLE.stage1.engines);
        var thrustN = eng.thrustN * main.throttle * opts.thrustScale;
        var weightN = mass * Sim.gravityAtAltitude(EARTH, 0);
        var mdotPad = Sim.propellantFlowRate(thrustN, eng.ispS);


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
        main.vel = [-siteVel[0], -siteVel[1], 0];
        t += dt;
        if (thrustN > weightN) {
          phase = 'ascent-s1';
          emit('liftoff', main.pos, main.vel, { thrustN: thrustN, weightN: weightN });
        } else if (t > 12 && burnEnabled) {
          phase = 'aborted'; boosterPhase = 'aborted'; aborted = true; done = true;
          main.throttle = 0;main.actualThrustN=0;main.massFlowKgS=0;
          for (var abi = 0; abi < sideCores.length; abi++) { sideCores[abi].phase = 'aborted'; sideCores[abi].throttle = 0; }
        }
        copy3(booster.pos, main.pos); copy3(booster.vel, main.vel);
        if (isHeavy()) {
          booster.throttle = centreThrottle;
          booster.propellantKg = s1Prop;
        }
        for (var ati = 0; ati < sideCores.length; ati++) {
          var atCore = sideCores[ati];
          if (atCore.phase === 'attached') {
            copy3(atCore.pos, main.pos); copy3(atCore.vel, main.vel);
            atCore.pitch = main.pitch; atCore.throttle = sideThrottle;
            atCore.propellantKg = sideProp;
          }
        }
        stepComponents(dt);
        return snapshot();
      }

      if (phase === 'ascent-s1') {
        var desiredPitch;
        var throttleTarget;
        if (guidanceMode === 'manual') {


          desiredPitch = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
          throttleTarget = burnEnabled ?
            (manualThrottle !== null && manualThrottle !== undefined ?
              manualThrottle : 1) : 0;
        } else {
          if (d.altitude < opts.towerClearAltitudeM) {
            desiredPitch = Math.PI / 2;
          } else {
            desiredPitch = Math.PI / 2 - pitchProgrammeDeg(d.speedRel) * DEG;
          }
          var bucket = throttleBucket(main.q, main.qRate, d.altitude);


          var eng1b = merlinInto(engScratchA,d.altitude,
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
        var eng1 = merlinInto(engScratchA,d.altitude, VEHICLE.stage1.engines);
        main.throttle += clamp(throttleTarget - main.throttle, -2 * dt, 2 * dt);
        main.throttle = clamp(main.throttle, 0, 1);

        var axis1 = dirOfPitchPlane(main.pitch, d.frame);
        var cosAlpha = d.speedRel > 1 ?
          clamp(dot3(axis1, d.vRel) / d.speedRel, -1, 1) : 1;
        var cd1 = 0.28 + 1.4 * (1 - cosAlpha * cosAlpha);
        if (isHeavy()) {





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
            (centreThrottle*engineFactor(assemblies?.centre) + (sidesAttached ? sideThrottle*(engineFactor(assemblies?.sideLeft)+engineFactor(assemblies?.sideRight)) : 0));
          var usableH = Math.max(0, s1Prop - opts.stage1ReserveKg) +
            (sidesAttached
              ? 2 * Math.max(0, sideProp - opts.stage1ReserveKg) : 0);
          cfg = thrustConfig(axis1, thrust1H, eng1.ispS, usableH, dt, mass,
            mass - s1Prop - (sidesAttached ? 2 * sideProp : 0), cd1);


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
          var thrust1 = eng1.thrustN * main.throttle * opts.thrustScale * engineFactor(assemblies?.centre);
          cfg = thrustConfig(axis1, thrust1, eng1.ispS,
            Math.max(0, s1Prop - opts.stage1ReserveKg), dt, mass,
            mass - s1Prop, cd1);
          s1Prop = Math.max(0, s1Prop - cfg.mdot * dt);
          lastMdotS1 = cfg.mdot;
          centreThrottle = main.throttle; sideThrottle = 0;
          lastMdotCentre = cfg.mdot; lastMdotSide = 0;
        }
      } else if (phase === 'ascent-s2') {














        var thrustMax2 = VEHICLE.stage2.thrustVacuumN * opts.thrustScale * engineFactor(assemblies?.stage2);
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
          var vh = dot3(main.vel, hPlane);









          var elNow = Sim.orbitalElements(main.pos, main.vel, MU,
            R_EARTH);
          var apoErr = opts.targetAltitudeM -
            Math.min(elNow.apoapsisAltitude, 2000000);







          var vhDes = Math.min(targetRadius * vCircTarget / rNow,
            Math.sqrt(Math.max(0, MU * (2 / rNow - 1 / targetRadius))));
          var vrDes = clamp((opts.targetAltitudeM - d.altitude) /
            (isHeavy() ? (opts.targetAltitudeM>250000?220:HEAVY.s2VrDesDivisor) : 90)  , 0, 550) *
            clamp((vCircTarget - vh) / 2500, 0.12, 1);
          if (apoErr > 20000 && d.altitude < opts.targetAltitudeM) {
            vrDes = Math.max(vrDes, clamp(apoErr / 220, 0, 700));
          }
          if (apoErr < -10000) {


            vrDes = Math.min(vrDes, clamp(apoErr / 400, -250, 0));
          }

















          var gRadial = Sim.gravityAtAltitude(EARTH,
            Math.max(0, d.altitude)) - vh * vh / rNow;



          var aDesH = clamp(0.004 * (vhDes - vh),
            apoErr < -10000 ? -20 : 1, 60);
          var aDesR = clamp(0.08 * (vrDes - d.vr) + gRadial, -40, 40);







          var desiredPitch2 = clamp(Math.atan2(aDesR, aDesH),
            ((isHeavy() ? HEAVY.s2MinPitchDeg : -10) -
              (!isHeavy() && apoErr < -10000 ? 15 : 0)) * DEG, 42 * DEG);
          main.pitch = slewPitch(main.pitch, desiredPitch2, 5.0, dt);
          throttle2 = clamp(55 * mass / thrustMax2, 0.39, 1);









          var vgH = vhDes - vh;
          if (isHeavy() && vgH < 1200) throttle2 = Math.min(throttle2,
            clamp((2 + 0.02 * Math.max(0, vgH)) * mass / thrustMax2,
              0.39, 1));
          if (apoErr < 5000 &&






              elNow.periapsisAltitude > 0 &&
              vh > 0.85 * vhDes &&
              elNow.periapsisAltitude < opts.targetAltitudeM - 50000 &&
              d.altitude < elNow.apoapsisAltitude - 5000 && d.vr > 0) {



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
          s2StartVelocity = main.vel.slice();
        }
        s2ThrustDvMps += cfg.thrustN / Math.max(1, mass) * dt;
        var speedNow2 = norm3(main.vel);
        if (speedNow2 > 1) {
          s2UsefulDvMps += cfg.thrustN / Math.max(1, mass) * dt *
            dot3(cfg.thrustDir, main.vel) / speedNow2;
        }
        ascentThrustDvMps += cfg.thrustN / Math.max(1, mass) * dt;
        s2Prop = Math.max(0, s2Prop - cfg.mdot * dt);
      } else {
        main.throttle = 0;
        cfg = thrustConfig(dirOfPitchPlane(main.pitch, d.frame), 0, 300, 0, dt,
          mass, mass, escape?0.54:0.3);
        if(escape)cfg.referenceAreaM2=10.75;
      }
      if (phase === 'ascent-s1' && cfg) {
        ascentThrustDvMps += cfg.thrustN / Math.max(1, mass) * dt;
      }
      integrate(main, dt, cfg);
      if(spentUpper)integrateSeparated258(spentUpper,dt,spentUpper.mass,.3,'stage2');






      if ((phase === 'ascent-s1' || phase === 'ascent-s2' ||
           phase === 'sep-coast' || phase === 'ses-coast' ||
           phase === 'orbit' || phase === 'aborted' || phase === 'dragon-coast') &&
          altitudeOf(main.pos) <= 0) {
        var impactSpeed = Math.hypot(main.vel[0] + OMEGA * main.pos[1],
          main.vel[1] - OMEGA * main.pos[0], main.vel[2]);











        var _r=norm3(main.pos)||1;
        main.pos=[main.pos[0]/_r*R_EARTH,main.pos[1]/_r*R_EARTH,main.pos[2]/_r*R_EARTH];
        if(boosterPhase==='attached'){copy3(booster.pos,main.pos);copy3(booster.vel,main.vel);}
        for(var ici=0;ici<sideCores.length;ici++){var icCore=sideCores[ici];if(icCore.phase==='attached'){copy3(icCore.pos,main.pos);copy3(icCore.vel,main.vel);}}
        emit('impact', main.pos, main.vel, { speed: impactSpeed });
        phase = 'crashed';
        done = true;
        if (boosterPhase === 'attached') boosterPhase = 'crashed';
        for (var cri = 0; cri < sideCores.length; cri++) {
          if (sideCores[cri].phase === 'attached') sideCores[cri].phase = 'crashed';
        }
        stepComponents(dt);
        t += dt;
        return snapshot();
      }

      if(escape&&phase==='dragon-coast')integrateAbortedStack(dt,ZERO_DIR,false);

      if (boosterPhase !== 'attached' && boosterPhase !== 'landed' &&
          boosterPhase !== 'crashed' && boosterPhase !== 'aborted') {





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
        copy3(booster.pos, main.pos); copy3(booster.vel, main.vel);
        booster.pitch = main.pitch;
        booster.throttle = isHeavy() ? centreThrottle : main.throttle;
        booster.propellantKg = s1Prop;
      } else if(boosterPhase==='landed'||boosterPhase==='crashed') {

        advanceGroundedBooster(dt);
      }


      for (var sdi = 0; sdi < sideCores.length; sdi++) {
        var core = sideCores[sdi];
        if (core.phase === 'attached') {
          copy3(core.pos, main.pos); copy3(core.vel, main.vel);
          core.pitch = main.pitch; core.throttle = sideThrottle;
          core.propellantKg = sideProp;
          core.q = main.q;
        } else if (core.phase === 'landed' || core.phase === 'crashed') {
          advanceGroundedCore(core, dt);
        } else if (core.phase !== 'aborted') {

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
      }

      stepComponents(dt);
      t += dt;


      var qNow = missionPressure(main.pos, main.vel,t);
      if (phase === 'ascent-s1' || phase === 'sep-coast') {
        if (qNow > maxQ.q) {
          maxQ = { q: qNow, t: t, altitude: altitudeOf(main.pos),
                   velocity: norm3(main.vel) };
        } else if (!maxQEmitted && maxQ.q > 5000 && qNow < 0.85 * maxQ.q) {
          maxQEmitted = true;
          events.push({
            type: 'maxq', t: maxQ.t, altitude: maxQ.altitude,
            velocity: maxQ.velocity, q: maxQ.q
          });
        }
      }

      var capsuleResolved=phase==='crashed'||altitudeOf(main.pos)<=0||
        Sim.orbitalElements(main.pos,main.vel,MU,R_EARTH).periapsisAltitude>0;
      if ((dragonSeparated || phase === 'crashed') && capsuleResolved &&
          (boosterPhase === 'landed' || boosterPhase === 'crashed' ||
           boosterPhase === 'aborted') && (!contactSession||contactSession.done) &&
          sideCoresDone() && (!escape || phase === 'crashed')) {
        done = true;
      }
      if (t >= opts.maxTime && (guidanceMode==='manual'||phase==='prelaunch'||phase==='crashed'||dragonSeparated)) done = true;
      return snapshot();
    }









    var attQDes=[0,0,0,0],attDq=[0,0,0,0],attQErr=[0,0,0,0],attQConj=[0,0,0,0];
    var attDaa={axis:[0,0,0],angle:0},attErrAA={axis:[0,0,0],angle:0};
    var attOmegaDesWorld=[0,0,0],attOmegaDesBody=[0,0,0];
    var attVBody=[0,0,0],attVHat=[0,0,0],attTiltAxis=[0,0,0];
    var attTauDemand=[0,0,0],attTauTotal=[0,0,0];
    var attRigidInput={torqueBody:attTauTotal};
    function stepBoosterAttitude(dt, desiredPitch, frame, thrustN, controlEnabled, guidanceYawDeg) {
      if (!boosterBody) return dirOfPitch(desiredPitch, frame);
      var bMass = VEHICLE.stage1.dryMassKg + booster.propellantKg;
      var inertia = boosterInertia(bMass);
      boosterBody.inertia[0]=inertia[0];
      boosterBody.inertia[1]=inertia[1];
      boosterBody.inertia[2]=inertia[2];
      boosterBody.dryMass = VEHICLE.stage1.dryMassKg;
      boosterBody.propellantMass = booster.propellantKg;
      boosterBody.mass = bMass;
      var yawDeg = manualFor('centre') ? (manualYawDeg || 0) : (guidanceYawDeg || 0);
      var rollDeg = manualFor('centre') ? (manualRollDeg || 0) : 0;
      var qDes = desiredBoosterQuatInto(attQDes, desiredPitch, frame, yawDeg, rollDeg);








      var omegaDesWorld = attOmegaDesWorld;
      omegaDesWorld[0]=0;omegaDesWorld[1]=0;omegaDesWorld[2]=0;
      if (prevDesiredQuat) {
        quatConjugateInto(attQConj, prevDesiredQuat);
        quatMultiplyInto(attDq, qDes, attQConj);
        quatAngleAxisInto(attDaa, attDq);
        var daaS = attDaa.angle / dt;
        omegaDesWorld[0]=attDaa.axis[0]*daaS;
        omegaDesWorld[1]=attDaa.axis[1]*daaS;
        omegaDesWorld[2]=attDaa.axis[2]*daaS;
        var omMag = norm3(omegaDesWorld);
        if (omMag > 0.5) {
          var omS = 0.5 / omMag;
          omegaDesWorld[0]*=omS;omegaDesWorld[1]*=omS;omegaDesWorld[2]*=omS;
        }
      }
      if (!prevDesiredQuat) prevDesiredQuat = [0,0,0,0];
      prevDesiredQuat[0]=qDes[0];prevDesiredQuat[1]=qDes[1];
      prevDesiredQuat[2]=qDes[2];prevDesiredQuat[3]=qDes[3];
      var smoothK = 1 - Math.exp(-dt / 0.3);
      prevDesiredOmega[0] = prevDesiredOmega[0] + (omegaDesWorld[0] - prevDesiredOmega[0]) * smoothK;
      prevDesiredOmega[1] = prevDesiredOmega[1] + (omegaDesWorld[1] - prevDesiredOmega[1]) * smoothK;
      prevDesiredOmega[2] = prevDesiredOmega[2] + (omegaDesWorld[2] - prevDesiredOmega[2]) * smoothK;
      omegaDesWorld[0]=prevDesiredOmega[0];
      omegaDesWorld[1]=prevDesiredOmega[1];
      omegaDesWorld[2]=prevDesiredOmega[2];
      var q = boosterBody.quaternion;
      var omega = boosterBody.angularVelocity;
      quatConjugateInto(attQConj, q);
      quatMultiplyInto(attQErr, attQConj, qDes);
      quatAngleAxisInto(attErrAA, attQErr);
      var err0 = attErrAA.axis[0] * attErrAA.angle;
      var err1 = attErrAA.axis[1] * attErrAA.angle;
      var err2 = attErrAA.axis[2] * attErrAA.angle;
      quatRotateInto(attOmegaDesBody, attQConj, omegaDesWorld);
      var I = boosterBody.inertia;



      attTauDemand[0] = (I[2] - I[1]) * omega[1] * omega[2] +
        (I[0] * ATT_WN * ATT_WN * err0 +
          2 * ATT_ZETA * ATT_WN * I[0] * (attOmegaDesBody[0] - omega[0]));
      attTauDemand[1] = (I[0] - I[2]) * omega[2] * omega[0] +
        (I[1] * ATT_WN * ATT_WN * err1 +
          2 * ATT_ZETA * ATT_WN * I[1] * (attOmegaDesBody[1] - omega[1]));
      attTauDemand[2] = (I[1] - I[0]) * omega[0] * omega[1] +
        (I[2] * ATT_WN * ATT_WN * err2 +
          2 * ATT_ZETA * ATT_WN * I[2] * (attOmegaDesBody[2] - omega[2]));






      var vRel = airStateInto(airScratch, booster.pos, booster.vel, t).relative;
      quatRotateInto(attVBody, attQConj, vRel);
      unitInto(attVHat, attVBody);

      var cr0 = 0 * attVHat[2] - 0 * attVHat[1];
      var cr1 = 0 * attVHat[0] - -1 * attVHat[2];
      var cr2 = -1 * attVHat[1] - 0 * attVHat[0];
      var crossMag = Math.hypot(cr0, cr1, cr2);
      var sinTilt = clamp(crossMag, 0, 1);
      if (crossMag > 1e-9) {
        var taS = 1 / crossMag;
        attTiltAxis[0]=cr0*taS;attTiltAxis[1]=cr1*taS;attTiltAxis[2]=cr2*taS;
      } else { attTiltAxis[0]=0;attTiltAxis[1]=1;attTiltAxis[2]=0; }
      var tiltDeg = Math.acos(clamp(
        -1 * attVHat[0] + 0 * attVHat[1] + 0 * attVHat[2], -1, 1)) / DEG;

      var rhoA = Sim.airDensity(EARTH, Math.max(0, altitudeOf(booster.pos)));
      var speedBody = norm3(attVBody);
      var qDyn = 0.5 * rhoA * speedBody * speedBody;
      var betaRad = speedBody > 0
        ? Math.asin(clamp(attVBody[1] / speedBody, -1, 1)) : 0;
      var at0 = 0, at1 = 0, at2 = 0;
      if (qDyn > 0 && sinTilt > 0) {
        var mScale = qDyn * VEHICLE.referenceAreaM2 * BOOSTER_LENGTH_M;



        var aeroS = -mScale * AERO_MOMENT_COEFF * sinTilt;
        at0 = attTiltAxis[0] * aeroS;
        at1 = attTiltAxis[1] * aeroS;
        at2 = attTiltAxis[2] * aeroS;
        if (altitudeOf(booster.pos) < 45000 &&
            (boosterPhase === 'coast' || boosterPhase === 'descent')) {
          var finMag = Math.min(FIN_MAX_TORQUE_NM,
            mScale * FIN_MOMENT_COEFF * sinTilt);
          at0 = at0 + attTiltAxis[0] * finMag;
          at1 = at1 + attTiltAxis[1] * finMag;
          at2 = at2 + attTiltAxis[2] * finMag;
        }
      }
      var ta0 = 0, ta1 = 0, ta2 = 0, saturated = false, gimbalDeg = 0;
      if (controlEnabled) {



        var tv0 = 0, tv1 = 0, tv2 = 0;
        if (thrustN > 0) {
          var tvcMax = thrustN * Math.sin(TVC_GIMBAL_MAX_RAD) * TVC_LEVER_M;
          tv1 = clamp(attTauDemand[1], -tvcMax, tvcMax);
          if (tv1 !== attTauDemand[1]) saturated = true;
          tv2 = clamp(attTauDemand[2], -tvcMax, tvcMax);
          if (tv2 !== attTauDemand[2]) saturated = true;
          var g = Math.max(Math.abs(tv1), Math.abs(tv2)) /
            Math.max(1, thrustN * TVC_LEVER_M);
          gimbalDeg = Math.asin(clamp(g, 0, Math.sin(TVC_GIMBAL_MAX_RAD))) / DEG;
        }

        var rem0 = attTauDemand[0] - tv0;
        var rem1 = attTauDemand[1] - tv1;
        var rem2 = attTauDemand[2] - tv2;
        var rc0 = Math.max(-RCS_MAX_TORQUE_NM[0], Math.min(RCS_MAX_TORQUE_NM[0], rem0));
        var rc1 = Math.max(-RCS_MAX_TORQUE_NM[1], Math.min(RCS_MAX_TORQUE_NM[1], rem1));
        var rc2 = Math.max(-RCS_MAX_TORQUE_NM[2], Math.min(RCS_MAX_TORQUE_NM[2], rem2));
        if (rc0 !== rem0 || rc1 !== rem1 || rc2 !== rem2) saturated = true;
        ta0 = tv0 + rc0; ta1 = tv1 + rc1; ta2 = tv2 + rc2;
      }
      attTauTotal[0] = ta0 + at0;
      attTauTotal[1] = ta1 + at1;
      attTauTotal[2] = ta2 + at2;
      Sim.stepRigidBody(boosterBody, dt, attRigidInput);
      boosterAtt.quaternion[0]=boosterBody.quaternion[0];
      boosterAtt.quaternion[1]=boosterBody.quaternion[1];
      boosterAtt.quaternion[2]=boosterBody.quaternion[2];
      boosterAtt.quaternion[3]=boosterBody.quaternion[3];
      boosterAtt.angularVelocity[0]=boosterBody.angularVelocity[0];
      boosterAtt.angularVelocity[1]=boosterBody.angularVelocity[1];
      boosterAtt.angularVelocity[2]=boosterBody.angularVelocity[2];
      boosterAtt.alphaDeg = tiltDeg;
      boosterAtt.betaDeg = betaRad / DEG;
      boosterAtt.attitudeErrorDeg = attErrAA.angle / DEG;
      boosterAtt.controlSaturated = saturated;
      boosterAtt.gimbalDeg = gimbalDeg;
      boosterAtt.desiredPitchDeg = (Math.PI / 2 - desiredPitch) / DEG;
      return quatRotateInto([0,0,0], boosterBody.quaternion, X_AXIS);
    }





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











    var engScratchA={thrustN:0,ispS:0},engScratchB={thrustN:0,ispS:0};


    var engScratchC={thrustN:0,ispS:0},engScratchD={thrustN:0,ispS:0};
    var igniteVeh={pos:null,vel:null},predictVeh={pos:null,vel:null};
    var sitePosScratch=[0,0,0],cmdScratch=[0,0,0],thrustAccelArr=[0,0,0];
    var frameScratch={up:[0,0,0],east:[0,0,0],north:[0,0,0]};
    var predictDirState=[0,0,0],predictDirValid=false;


    function lagDir(cmd, rateDegS, dtStep) {
      if (!predictDirValid) {
        predictDirState[0]=cmd[0];predictDirState[1]=cmd[1];predictDirState[2]=cmd[2];
        predictDirValid=true;return predictDirState;
      }
      var cosA = clamp(dot3(predictDirState, cmd), -1, 1);
      var angDeg = Math.acos(cosA) / DEG;
      if (angDeg < 1e-6) return predictDirState;
      var f = Math.min(1, rateDegS * dtStep / angDeg);
      var x=predictDirState[0]*(1-f)+cmd[0]*f;
      var y=predictDirState[1]*(1-f)+cmd[1]*f;
      var z=predictDirState[2]*(1-f)+cmd[2]*f;
      var n=Math.hypot(x,y,z);
      if(n>0){var s=1/n;predictDirState[0]=x*s;predictDirState[1]=y*s;predictDirState[2]=z*s;}
      else{predictDirState[0]=0;predictDirState[1]=0;predictDirState[2]=0;}
      return predictDirState;
    }
    function predictedIgniteAltFor(pos0, vel0, propellantKg, cache) {
      if (t - cache.t < 0.5 && cache.alt !== null) return cache.alt;
      cache.t = t;
      var pos = pos0.slice(), vel = vel0.slice();
      var mass = VEHICLE.stage1.dryMassKg + propellantKg;
      var lastSafe = null, timeToIgnite = null;
      for (var i = 0; i < 150; i++) {
        var alt = altitudeOf(pos);
        var clearance=groundClearance(pos,t+i);
        if (clearance <= 0) break;
        var air=airStateInto(airScratch,pos,vel,t+i),vRel=air.relative;
        var speed = norm3(vRel);
        var rho = Sim.airDensity(EARTH, Math.max(0, alt))*(air.weather?.densityMultiplier??1);
        var qq = 0.5 * rho * speed * speed;
        var aDrag = qq * 1.5 * VEHICLE.referenceAreaM2 / mass;
        var posN=norm3(pos),posS=posN>0?1/posN:0;
        var vr = posN>0?vRel[0]*(pos[0]*posS)+vRel[1]*(pos[1]*posS)+vRel[2]*(pos[2]*posS):0;
        var aMax1 = merlinInto(engScratchC,alt, 1).thrustN * opts.thrustScale / mass;
        var aMax = aMax1 < 1.6 *
          Sim.gravityAtAltitude(EARTH, Math.max(0, alt))
          ? 3 * aMax1 : aMax1;
        var brake = Math.max(3, 0.8 * aMax -
          Sim.gravityAtAltitude(EARTH, Math.max(0, alt)) +
          0.45 * aDrag * Math.max(0, -vr / Math.max(1, speed)));
        var stopDist = (vr * vr) / (2 * brake) * 0.98 + 20;







        if (stopDist <= clearance) { lastSafe = alt; timeToIgnite = i; }
        igniteVeh.pos=pos;igniteVeh.vel=vel;
        integrate(igniteVeh, 1, thrustConfigInto(cfgIgnite,X_AXIS, 0, 300, 0, 1, mass, mass, 1.5),t+i);
        pos = igniteVeh.pos; vel = igniteVeh.vel;
      }
      cache.alt = lastSafe !== null ? lastSafe + 300 : null;
      cache.timeToIgnite = timeToIgnite;
      return cache.alt;
    }
    var igniteCache={t:-1,alt:null,timeToIgnite:null};
    function predictedIgniteAlt() {
      var cache = igniteCache;
      cache.t=lastPredictT;cache.alt=lastIgniteAltPredictM;
      cache.timeToIgnite=lastTimeToIgniteS;
      var alt = predictedIgniteAltFor(booster.pos, booster.vel,
        booster.propellantKg, cache);
      lastPredictT = cache.t;
      lastIgniteAltPredictM = cache.alt;
      lastTimeToIgniteS = cache.timeToIgnite;
      return alt;
    }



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

















    function predictReturnTouchdown(pos0, vel0, prop0, siteDownrangeM,
        mode, cd, gridGain, gridBiasMps, entryCutoffMps, entryUpBlend,
        siteHat0, gridBiasNorthMps, isCentre) {
      var hat0 = siteHat0 || siteHat0FromDownrange(siteDownrangeM);
      var pos = pos0.slice(), vel = vel0.slice(), prop = prop0;
      var phaseP = 'coast', entryDone = false, tau = 0;
      predictDirValid = false;
      var droneship = mode === 'droneship';
      var igniteAltPred = null, igniteTimePred = null;
      var landingEnginesPred = null;
      for (var i = 0; i < 12000; i++) {
        var alt = altitudeOf(pos);
        if (alt <= 0) break;




        var dtP = phaseP === 'coast' && alt > 90000 ? 0.5 : 0.05;
        var d = derivedInto(predictDerived, pos, vel, t + tau, false);
        var mass = VEHICLE.stage1.dryMassKg + prop;
        var arcError = arcErrorTo(pos, t + tau, siteDownrangeM);
        var sitePosP = sitePositionFromHatInto(sitePosScratch, t + tau, hat0);
        var northErr = (sitePosP[0]-pos[0])*d.frame.north[0]+
          (sitePosP[1]-pos[1])*d.frame.north[1]+
          (sitePosP[2]-pos[2])*d.frame.north[2];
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
            var rdS = -1 / Math.max(1, d.speedRel);
            if (droneship) {
              var upW = entryUpBlend || 0, rdW = 1 - (entryUpBlend || 0);
              cmdScratch[0]=d.frame.up[0]*upW+(d.vRel[0]*rdS)*rdW;
              cmdScratch[1]=d.frame.up[1]*upW+(d.vRel[1]*rdS)*rdW;
              cmdScratch[2]=d.frame.up[2]*upW+(d.vRel[2]*rdS)*rdW;
            } else {
              var vrS = -0.35 / Math.max(1, d.speedRel);
              cmdScratch[0]=d.frame.up[0]*0.9+d.vRel[0]*vrS;
              cmdScratch[1]=d.frame.up[1]*0.9+d.vRel[1]*vrS;
              cmdScratch[2]=d.frame.up[2]*0.9+d.vRel[2]*vrS;
            }
            var retro = unitInto(cmdScratch, cmdScratch);
            var engP = merlinInto(engScratchC, alt, 3);
            cfg = thrustConfigInto(cfgPredict,lagDir(retro, 8, dtP),
              engP.thrustN * opts.thrustScale,
              engP.ispS, prop, dtP, mass,
              VEHICLE.stage1.dryMassKg, cd);
          }
        }
        if (phaseP === 'descent' || phaseP === 'landingburn') {
          var engL1 = merlinInto(engScratchC, alt, 1);
          if (phaseP === 'landingburn' &&
              landingEnginesPred === null) {
            landingEnginesPred =
              engL1.thrustN * opts.thrustScale / mass < 1.6 * gLocal
                ? 3 : 1;
          }
          var engL = merlinInto(engScratchD, alt, landingEnginesPred !== null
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







            if (igniteAltPred === null) {
              var scanPos = pos.slice(), scanVel = vel.slice();
              var lastSafe = null;
              for (var si = 0; si < 150; si++) {
                var sAlt = altitudeOf(scanPos);
                if (sAlt <= 0) break;
                var sAir = airStateInto(airScratch, scanPos, scanVel, t + tau + si);
                var sSpeed = norm3(sAir.relative);
                var sRho = Sim.airDensity(EARTH, Math.max(0, sAlt)) *
                  (sAir.weather?.densityMultiplier ?? 1);
                var sDrag = 0.5 * sRho * sSpeed * sSpeed * 1.5 *
                  VEHICLE.referenceAreaM2 / mass;
                var scanN=norm3(scanPos),scanS=scanN>0?1/scanN:0;
                var sVr = scanN>0?sAir.relative[0]*(scanPos[0]*scanS)+
                  sAir.relative[1]*(scanPos[1]*scanS)+
                  sAir.relative[2]*(scanPos[2]*scanS):0;
                var sBrake = Math.max(3, 0.8 * aMax -
                  Sim.gravityAtAltitude(EARTH, Math.max(0, sAlt)) +
                  0.45 * sDrag * Math.max(0, -sVr / Math.max(1, sSpeed)));
                if ((sVr * sVr) / (2 * sBrake) * 0.98 + 20 <= sAlt) {
                  lastSafe = sAlt; igniteTimePred = tau + si;
                }
                predictVeh.pos=scanPos;predictVeh.vel=scanVel;
                integrate(predictVeh, 1,
                  thrustConfigInto(cfgPredict,X_AXIS, 0, 300, 0, 1, mass, mass, cd),
                  t + tau + si);
                scanPos = predictVeh.pos; scanVel = predictVeh.vel;
              }
              igniteAltPred = lastSafe !== null
                ? (lastSafe + 300) * (droneship ? 1.35 : (isCentre ? 1.15 : 1)) : alt;
            }
            if (alt <= igniteAltPred) {
              phaseP = 'landingburn';
              predictDirState[0]=d.frame.up[0];
              predictDirState[1]=d.frame.up[1];
              predictDirState[2]=d.frame.up[2];
              predictDirValid=true;
            }
          }
          if (phaseP === 'landingburn') {
            var vrDes = -Math.sqrt(2 * profileBrake *
              Math.max(0, alt - 2)) - 2;
            var tGoLand = Math.max(1,
              Math.abs(d.vrRel) / Math.max(5, profileBrake));
            var vtCap = Math.min(45, 2.4 * tGoLand);
            var vtDes = clamp(clamp(isCentre
                ? arcError / Math.max(5, tGoLand * 0.25)
                : arcError * 0.4, -45, 45),
              -vtCap, vtCap);
            var aDesUp = clamp(profileBrake +
              1.1 * (vrDes - d.vrRel), -2, aMax);
            var aDesEast = clamp((vtDes - d.vtRel) * 1.0, -9, 9);
            var tiltLimit = (droneship ? 0.55 : (isCentre ? 0.5 : 0.6)) *
              Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax);
            aDesEast = clamp(aDesEast, -tiltLimit, tiltLimit);
            var vnDes = clamp(clamp(isCentre
                ? northErr / Math.max(5, tGoLand * 0.25)
                : northErr * 0.4, -45, 45),
              -vtCap, vtCap);
            var aDragNorth = d.speedRel > 1
              ? aDrag * (-d.vnRel / d.speedRel) : 0;
            var aDesNorth = clamp(clamp((vnDes - d.vnRel) * 1.0, -9, 9),
              -tiltLimit, tiltLimit);
            var upAcc = Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax);
            var eastAcc = aDesEast - aDragEast, northAcc = aDesNorth - aDragNorth;
            thrustAccelArr[0]=(d.frame.up[0]*upAcc+d.frame.east[0]*eastAcc)+d.frame.north[0]*northAcc;
            thrustAccelArr[1]=(d.frame.up[1]*upAcc+d.frame.east[1]*eastAcc)+d.frame.north[1]*northAcc;
            thrustAccelArr[2]=(d.frame.up[2]*upAcc+d.frame.east[2]*eastAcc)+d.frame.north[2]*northAcc;
            var aThrust = norm3(thrustAccelArr);
            var aCmd = aDesUp <= 0 ? 0
              : clamp(aThrust, 0.4 * aMax / (engL.thrustN / engL1.thrustN), aMax);
            var dirP;
            if (aThrust > 0) {
              var dirS = 1 / aThrust;
              cmdScratch[0]=thrustAccelArr[0]*dirS;
              cmdScratch[1]=thrustAccelArr[1]*dirS;
              cmdScratch[2]=thrustAccelArr[2]*dirS;
              dirP = cmdScratch;
            } else dirP = d.frame.up;
            cfg = thrustConfigInto(cfgPredict,lagDir(dirP, 12, dtP), aCmd * mass,
              engL.ispS, prop,
              dtP, mass, VEHICLE.stage1.dryMassKg, cd);
          }
        }
        if (!cfg) {
          cfg = thrustConfigInto(cfgPredict,X_AXIS, 0, 300, 0, dtP, mass, mass, cd);
          if ((phaseP === 'descent' || phaseP === 'coast') &&
              alt < 45000 && d.vrRel < 0) {
            var aGridMax = Math.min(10,
              missionPressure(pos, vel, t + tau) * 12 * 1.2 / mass);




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
            extraForcePredict[0]=d.frame.east[0]*(aGrid*mass)+d.frame.north[0]*(aGridNorth*mass);
            extraForcePredict[1]=d.frame.east[1]*(aGrid*mass)+d.frame.north[1]*(aGridNorth*mass);
            extraForcePredict[2]=d.frame.east[2]*(aGrid*mass)+d.frame.north[2]*(aGridNorth*mass);
            cfg.extraForce = extraForcePredict;
          }
        }
        predictVeh.pos=pos;predictVeh.vel=vel;
        integrate(predictVeh, dtP, cfg, t + tau);
        pos = predictVeh.pos; vel = predictVeh.vel;
        prop = Math.max(0, prop - cfg.mdot * dtP);
        tau += dtP;
      }
      var downrangeM = downrangeOf(pos, t + tau);
      var siteFinal = sitePositionFromHatInto(sitePosScratch, t + tau, hat0);
      var frameFinal = localFrameInto(frameScratch, pos);
      var unitPos = unitInto(cmdScratch, pos);
      return {
        downrangeM: downrangeM,
        errorM: downrangeM - siteDownrangeM,
        northErrorM: (pos[0]-siteFinal[0])*frameFinal.north[0]+
          (pos[1]-siteFinal[1])*frameFinal.north[1]+
          (pos[2]-siteFinal[2])*frameFinal.north[2],
        touchdownHat0: rotateZ(unitPos, -OMEGA * (t + tau)),
        tGoS: tau,
        propellantLeftKg: prop,
        touchdownSpeedMps: Math.hypot(vel[0]+OMEGA*pos[1],
          vel[1]-OMEGA*pos[0], vel[2])
      };
    }







    function predictCentreTouchdownDownrange(pos0, vel0, propellantKg) {
      var d0 = derivedInto(predictDerived, pos0, vel0, t, false);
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








    function stepSideCore(core, dt) {
      var b = derived(core.pos, core.vel);
      var clearance = groundClearance(core.pos, t);
      var bMass = VEHICLE.stage1.dryMassKg + core.propellantKg;
      core.q = missionPressure(core.pos, core.vel, t);
      var arcError = arcErrorTo(core.pos, t, core.landingSiteDownrangeM);
      var gLocal = Sim.gravityAtAltitude(EARTH, Math.max(0, b.altitude));
      var tFall = (b.vrRel + Math.sqrt(Math.max(0,
        b.vrRel * b.vrRel + 2 * gLocal * Math.max(0, clearance)))) / gLocal;
      var vtDesRel = clamp(1.15 * arcError / Math.max(30, tFall), -650, 650);
      var cd = core.asymmetry.cd;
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



      var sitePosNow = targetGroundPosition(t, core.landingSiteDownrangeM);
      var northErr = (sitePosNow[0]-core.pos[0])*b.frame.north[0]+
        (sitePosNow[1]-core.pos[1])*b.frame.north[1]+
        (sitePosNow[2]-core.pos[2])*b.frame.north[2];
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
            var engB = merlinInto(engScratchA,b.altitude, 3);
            core.throttle = core.asymmetry.boostbackThrottle *
              manualThrottleScale;
            thrustN = engB.thrustN * core.throttle * opts.thrustScale;
            thrustIsp = engB.ispS;





            var boostYaw = Math.atan2(vnDesRel - vnRel,
              Math.max(50, b.vtRel - vtDesRel));
            var boostDir = dirOfPitch(desiredPitch, b.frame);
            var tanYaw = Math.tan(boostYaw);
            landingDir = unitInto(boostDir, [
              boostDir[0] + b.frame.north[0] * tanYaw,
              boostDir[1] + b.frame.north[1] * tanYaw,
              boostDir[2] + b.frame.north[2] * tanYaw]);
          }
        }
      }
      if (core.phase === 'coast' || core.phase === 'descent') {
        var coastTarget = manual ? manualPitch : Math.PI / 2;
        desiredPitch = slewPitch(core.desiredPitch, coastTarget, 6, dt);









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
              core.impactCache.t = t;
            } else {
              var corrTarget = core.correctionDvMps > 0 ? 0 : Math.PI;
              desiredPitch = slewPitch(core.desiredPitch, corrTarget,
                10, dt);
              if (Math.abs(wrapPi(corrTarget - core.pitch)) <
                  25 * DEG) {
                var engCorr = merlinInto(engScratchA,b.altitude, 3);
                core.throttle = core.asymmetry.boostbackThrottle;
                thrustN = engCorr.thrustN * core.throttle *
                  opts.thrustScale;
                thrustIsp = engCorr.ispS;
                landingDir = unitInto([0,0,0], [
                  b.frame.east[0] * core.correctionDvMps +
                    b.frame.north[0] * core.correctionDvNorthMps,
                  b.frame.east[1] * core.correctionDvMps +
                    b.frame.north[1] * core.correctionDvNorthMps,
                  b.frame.east[2] * core.correctionDvMps +
                    b.frame.north[2] * core.correctionDvNorthMps]);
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
        var retroS = -0.35 / Math.max(1, b.speedRel);
        var retro = unitInto([0,0,0], [
          b.frame.up[0] * 0.9 + b.vRel[0] * retroS,
          b.frame.up[1] * 0.9 + b.vRel[1] * retroS,
          b.frame.up[2] * 0.9 + b.vRel[2] * retroS]);
        var entryTarget = manual
          ? manualPitch : pitchOfDir(retro, b.frame);
        desiredPitch = slewPitch(core.desiredPitch, entryTarget, 10, dt);
        if (b.vrRel >= -600 || b.altitude <= 12000 ||
            core.propellantKg <= boosterLandingReserveKg(bMass)) {
          core.phase = 'descent';
        } else {
          var engE = merlinInto(engScratchA,b.altitude, 3);
          core.throttle = core.asymmetry.entryThrottle *
            manualThrottleScale;
          thrustN = engE.thrustN * core.throttle * opts.thrustScale;
          thrustIsp = engE.ispS;
          if (!manual) landingDir = retro;
        }
      }
      if (core.phase === 'descent' || core.phase === 'landingburn') {
        var engL1 = merlinInto(engScratchA,b.altitude, 1);
        if (core.phase === 'landingburn' &&
            core.landingEngines == null) {
          core.landingEngines =
            engL1.thrustN * opts.thrustScale / bMass < 1.6 * gLocal
              ? 3 : 1;
        }
        var engL = merlinInto(engScratchB,b.altitude, core.landingEngines != null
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
            ? aDrag * (-dot3(b.vRel, b.frame.north) / b.speedRel) : 0;
          var upAccS = Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax);
          thrustAccelArr[0]=(b.frame.up[0]*upAccS+b.frame.east[0]*(aDesEast-aDragEast))+b.frame.north[0]*(aDesNorth-aDragNorth);
          thrustAccelArr[1]=(b.frame.up[1]*upAccS+b.frame.east[1]*(aDesEast-aDragEast))+b.frame.north[1]*(aDesNorth-aDragNorth);
          thrustAccelArr[2]=(b.frame.up[2]*upAccS+b.frame.east[2]*(aDesEast-aDragEast))+b.frame.north[2]*(aDesNorth-aDragNorth);
          var aThrust = norm3(thrustAccelArr);
          var aCmd = clamp(aThrust, 0.4 * aMax / (engL.thrustN / engL1.thrustN), aMax);
          var dir = aThrust > 0
            ? [thrustAccelArr[0] * (1 / aThrust),
               thrustAccelArr[1] * (1 / aThrust),
               thrustAccelArr[2] * (1 / aThrust)]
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


        var tanManualYaw = Math.tan(manualYawDeg * DEG);
        thrustDir = unitInto(thrustDir, [
          thrustDir[0] + b.frame.north[0] * tanManualYaw,
          thrustDir[1] + b.frame.north[1] * tanManualYaw,
          thrustDir[2] + b.frame.north[2] * tanManualYaw]);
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



        var aGrid = clamp(core.asymmetry.gridGain *
          (vtDesGrid - b.vtRel), -aGridMax, aGridMax);
        var vtDesGridNorth = clamp(northErr / tGoGrid, -100, 100);
        var aGridNorth = clamp(core.asymmetry.gridGain *
          (vtDesGridNorth - vnRel), -aGridMax, aGridMax);
        extraForceArr[0]=b.frame.east[0]*(aGrid*bMass)+b.frame.north[0]*(aGridNorth*bMass);
        extraForceArr[1]=b.frame.east[1]*(aGrid*bMass)+b.frame.north[1]*(aGridNorth*bMass);
        extraForceArr[2]=b.frame.east[2]*(aGrid*bMass)+b.frame.north[2]*(aGridNorth*bMass);
        cfg.extraForce = extraForceArr;
      }
      core.propellantKg = Math.max(0, core.propellantKg - cfg.mdot * dt);
      integrate(core, dt, cfg);


      var thermalAir = airStateInto(airScratch, core.pos, core.vel, t + dt);
      var rhoNow = Sim.airDensity(EARTH,
        Math.max(0, altitudeOf(core.pos))) *
        (thermalAir.weather?.densityMultiplier ?? 1);
      var speedNow = norm3(thermalAir.relative);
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

      if (groundClearance(core.pos, t + dt) <= 0 &&
          core.phase !== 'attached') {
        var bt = derived(core.pos, core.vel, t + dt);
        var vTouch = airRelativeVelocity(core.pos, core.vel);
        var speedTouch = norm3(vTouch);
        core.touchdownVelocity = vTouch.slice();
        core.touchdownSpeed = speedTouch;
        core.touchdownDownrangeErrorM =
          arcErrorTo(core.pos, t + dt, core.landingSiteDownrangeM);
        var sitePos = targetGroundPosition(t + dt,
          core.landingSiteDownrangeM);
        core.touchdownMissM = Math.hypot(core.pos[0]-sitePos[0],
          core.pos[1]-sitePos[1],core.pos[2]-sitePos[2]);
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
        var rHat = unitInto([0,0,0], core.pos);
        var restR = R_EARTH + groundHeight(core.pos, t + dt);
        core.pos = [rHat[0]*restR, rHat[1]*restR, rHat[2]*restR];
        var airVel = airRelativeVelocity(core.pos, [0, 0, 0]);
        core.vel = [-airVel[0], -airVel[1], 0];
        core.actualThrustN = 0; core.massFlowKgS = 0;
        events.push({
          type: 'touchdown', t: t + dt, core: core.id,
          altitude: altitudeOf(core.pos),
          velocity: norm3(core.vel),
          touchdownSpeed: speedTouch, success: success,
          downrangeErrorM: core.touchdownDownrangeErrorM,
          missDistanceM: core.touchdownMissM,
          failureReason: core.failureReason
        });
      }
    }

    function stepBooster(dt) {
      var b = derived(booster.pos, booster.vel);
      var clearance=groundClearance(booster.pos,t);
      var bMass = VEHICLE.stage1.dryMassKg + booster.propellantKg;
      booster.q = missionPressure(booster.pos, booster.vel,t);

      var targeted=Number.isFinite(centreSiteDownrangeM);
      var arcError = targeted ? arcErrorTo(booster.pos, t, centreSiteDownrangeM) : 0;
      var centreSitePos = targeted
        ? targetGroundPosition(t, centreSiteDownrangeM, centreSiteHat0) : null;
      var northErrC = centreSitePos
        ? (centreSitePos[0]-booster.pos[0])*b.frame.north[0]+
          (centreSitePos[1]-booster.pos[1])*b.frame.north[1]+
          (centreSitePos[2]-booster.pos[2])*b.frame.north[2] : 0;
      var gLocal = Sim.gravityAtAltitude(EARTH, Math.max(0, b.altitude));
      var tFall = (b.vrRel + Math.sqrt(Math.max(0,
        b.vrRel * b.vrRel + 2 * gLocal * Math.max(0, clearance)))) / gLocal;
      var vtDesRel = clamp(1.15 * arcError / Math.max(30, tFall), -650, 650);
      var vnDesRel = clamp(1.15 * northErrC / Math.max(30, tFall), -650, 650);
      var desiredYawDeg = 0;

      var cfg = null;
      var cd = 1.5;
      booster.throttle = 0;


      var desiredPitch = boosterDesiredPitch;
      var thrustN = 0, thrustIsp = 300;


      var uncontrolled = boosterPhase === 'uncontrolled' ||
        boosterPhase === 'expendable';
      var droneshipRecovery = isHeavy() &&
        centreRecoveryMode === 'droneship';


      var manual = manualFor('centre');
      var manualThrottleScale = manual &&
        (isHeavy() || controlBoosterExplicit) &&
        manualThrottle !== null && manualThrottle !== undefined
        ? manualThrottle : 1;

      if (uncontrolled) {


        desiredPitch = boosterDesiredPitch;
      } else if (boosterPhase === 'flip' || boosterPhase === 'boostback') {
        var upAngleDeg = clamp(28 - b.vrRel / 50, 8, 28);
        var targetPitch = Math.PI - upAngleDeg * DEG;



        if (droneshipRecovery) targetPitch = Math.PI / 2;
        if (manual) {
          targetPitch = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
        }



        var separationGapM = Math.hypot(main.pos[0]-booster.pos[0],
          main.pos[1]-booster.pos[1],main.pos[2]-booster.pos[2]);
        var clearForFlip = boosterPhase !== 'flip' || separationGapM >= 12;
        desiredPitch = clearForFlip ? slewPitch(boosterDesiredPitch, targetPitch, 8, dt) : boosterDesiredPitch;
        var aligned = Math.abs(wrapPi(targetPitch - booster.pitch)) < 20 * DEG;
        if (boosterPhase === 'flip' && clearForFlip && aligned && t - sepTime > 4) {
          if (droneshipRecovery) {
            boosterPhase = 'coast';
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


              boosterReturnShortfall = 'Boostback propellant exhausted with ' +
                Math.round(Math.hypot(Math.max(0, b.vtRel - vtDesRel),
                  b.vnRel - vnDesRel)) +
                ' m/s of return velocity still to kill — the booster cannot reach the landing site.';
              warn(boosterReturnShortfall);
            }
            boosterPhase = 'coast';
          } else {
            var engB = merlinInto(engScratchA,b.altitude, 3);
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








          var alignW = clamp((b.speedRel - 120) / 280, 0, 1);
          var alignS = -alignW / b.speedRel;
          var alignDir = unitInto(cmdScratch, [
            b.frame.up[0] * (1 - alignW) + b.vRel[0] * alignS,
            b.frame.up[1] * (1 - alignW) + b.vRel[1] * alignS,
            b.frame.up[2] * (1 - alignW) + b.vRel[2] * alignS]);
          coastTarget = pitchOfDir(alignDir, b.frame);
          desiredYawDeg = Math.asin(clamp(
            dot3(alignDir, b.frame.north), -1, 1)) / DEG;
        }
        if (manual) {
          coastTarget = Math.PI / 2 - (manualPitchDeg || 0) * DEG;
        }
        desiredPitch = slewPitch(boosterDesiredPitch, coastTarget, 6, dt);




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
                var engCorrC = merlinInto(engScratchA,b.altitude, 3);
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







          if (boosterDescentCorrDvMps === 0 &&
              boosterDescentCorrDvNorthMps === 0 && droneshipRecovery &&
              booster.propellantKg < 8000 &&
              Math.hypot(predD.errorM, predD.northErrorM) > 15 &&
              b.altitude > 12000 &&
              booster.propellantKg >
                boosterLandingReserveKg(bMass) - 900) {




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





            var corrS = -1 / Math.max(1, b.speedRel);
            var corrNorthW = clamp(boosterDescentCorrDvNorthMps / 20, -1, 1);
            var corrDirD = unitInto(cmdScratch, [
              b.vRel[0] * corrS + b.frame.north[0] * corrNorthW,
              b.vRel[1] * corrS + b.frame.north[1] * corrNorthW,
              b.vRel[2] * corrS + b.frame.north[2] * corrNorthW]);
            var corrTargetD = pitchOfDir(corrDirD, b.frame);
            desiredYawDeg = Math.asin(clamp(
              dot3(corrDirD, b.frame.north), -1, 1)) / DEG;
            desiredPitch = slewPitch(boosterDesiredPitch, corrTargetD,
              10, dt);
            if (Math.abs(wrapPi(corrTargetD - booster.pitch)) <
                25 * DEG) {
              var engCorrD = merlinInto(engScratchA,b.altitude, 1);
              booster.throttle = 1;
              thrustN = engCorrD.thrustN * opts.thrustScale;
              thrustIsp = engCorrD.ispS;
              cfg = thrustConfig(null, thrustN, thrustIsp,
                booster.propellantKg, dt, bMass,
                VEHICLE.stage1.dryMassKg, cd);
            }
          }
        }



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





          boosterEntryUpBlend = clamp(boosterEntryUpBlend -
            predE.errorM / 8000, 0, 0.85);
        }



        if (droneshipRecovery) {
          var retroBlendS = -(1 - boosterEntryUpBlend) / Math.max(1, b.speedRel);
          cmdScratch[0]=b.frame.up[0]*boosterEntryUpBlend+b.vRel[0]*retroBlendS;
          cmdScratch[1]=b.frame.up[1]*boosterEntryUpBlend+b.vRel[1]*retroBlendS;
          cmdScratch[2]=b.frame.up[2]*boosterEntryUpBlend+b.vRel[2]*retroBlendS;
        } else {
          var retroS2 = -0.35 / Math.max(1, b.speedRel);
          cmdScratch[0]=b.frame.up[0]*0.9+b.vRel[0]*retroS2;
          cmdScratch[1]=b.frame.up[1]*0.9+b.vRel[1]*retroS2;
          cmdScratch[2]=b.frame.up[2]*0.9+b.vRel[2]*retroS2;
        }
        var retro = unitInto(cmdScratch, cmdScratch);
        var entryTarget = pitchOfDir(retro, b.frame);
        desiredYawDeg = Math.asin(clamp(
          dot3(retro, b.frame.north), -1, 1)) / DEG;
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
          var engE = merlinInto(engScratchA,b.altitude, 3);
          booster.throttle = manualThrottleScale;
          thrustN = engE.thrustN * booster.throttle * opts.thrustScale;
          thrustIsp = engE.ispS;
          cfg = thrustConfig(null, thrustN, thrustIsp,
            booster.propellantKg, dt, bMass,
            VEHICLE.stage1.dryMassKg, cd);
        }
      }
      if (boosterPhase === 'descent' || boosterPhase === 'landingburn') {






        var engL1 = merlinInto(engScratchA,b.altitude, 1);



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
        var engL = merlinInto(engScratchB,b.altitude, landingEngines);
        var aMax = engL.thrustN * opts.thrustScale / bMass;




        var aDrag = booster.q * cd * VEHICLE.referenceAreaM2 / bMass;
        var aDragUp = b.speedRel > 1 ? aDrag * (-b.vrAir / b.speedRel) : 0;
        var aDragEast = b.speedRel > 1 ? aDrag * (-b.vtAir / b.speedRel) : 0;
        var profileBrake = Math.min(15, Math.max(3, 0.75 * (aMax - gLocal) + 0.2 * aDragUp));
        var igniteAlt = predictedIgniteAlt();
        lastIgniteAltM = igniteAlt;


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



          var vrDes = -Math.sqrt(2 * profileBrake * Math.max(0, clearance - 2)) - 2;








          var tGoLand = Math.max(1,
            Math.abs(b.vrRel) / Math.max(5, profileBrake));
          var vtCap = Math.min(45, 2.4 * tGoLand);












          var vtDes = clamp(clamp(
              arcError / Math.max(5, tGoLand * 0.25), -45, 45),
            -vtCap, vtCap);


          var aDesUp = clamp(profileBrake + 1.1 * (vrDes - b.vrRel),
            -2, aMax);
          var aDesEast = clamp((vtDes - b.vtRel) * 1.0, -9, 9);






          var tiltLimit = (droneshipRecovery ? 0.55 : 0.5) *
            Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax);
          aDesEast = clamp(aDesEast, -tiltLimit, tiltLimit);
          var vnDes = clamp(clamp(
              northErrC / Math.max(5, tGoLand * 0.25), -45, 45),
            -vtCap, vtCap);
          var aDragNorth = b.speedRel > 1
            ? aDrag * (-b.vnRel / b.speedRel) : 0;
          var aDesNorth = clamp(clamp((vnDes - b.vnRel) * 1.0, -9, 9),
            -tiltLimit, tiltLimit);
          var upAccS = Math.max(aDesUp + gLocal - Math.min(aDragUp, profileBrake), 0.25 * aMax);
          thrustAccelArr[0]=(b.frame.up[0]*upAccS+b.frame.east[0]*(aDesEast-aDragEast))+b.frame.north[0]*(aDesNorth-aDragNorth);
          thrustAccelArr[1]=(b.frame.up[1]*upAccS+b.frame.east[1]*(aDesEast-aDragEast))+b.frame.north[1]*(aDesNorth-aDragNorth);
          thrustAccelArr[2]=(b.frame.up[2]*upAccS+b.frame.east[2]*(aDesEast-aDragEast))+b.frame.north[2]*(aDesNorth-aDragNorth);
          var aThrust = norm3(thrustAccelArr);
          var aCmd = clamp(aThrust, 0.4 * aMax / (engL.thrustN / engL1.thrustN), aMax);
          var dir = aThrust > 0
            ? [thrustAccelArr[0] * (1 / aThrust),
               thrustAccelArr[1] * (1 / aThrust),
               thrustAccelArr[2] * (1 / aThrust)]
            : b.frame.up;









          if (aDesUp <= 0) {
            aCmd = 0;
            desiredPitch = boosterDesiredPitch;
          } else {



            desiredPitch = slewPitch(boosterDesiredPitch,
              pitchOfDir(dir, b.frame), 10, dt);
            desiredYawDeg = Math.asin(clamp(
              dot3(dir, b.frame.north), -1, 1)) / DEG;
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






            if (!boosterLandingDirLag) {
              boosterLandingDirLag = dir.slice();
            } else {
              var cosLag = clamp(dot3(boosterLandingDirLag, dir), -1, 1);
              var angLag = Math.acos(cosLag);
              var fLag = angLag > 1e-6
                ? Math.min(1, 12 * DEG * dt / angLag) : 1;
              var lagX=boosterLandingDirLag[0]*(1-fLag)+dir[0]*fLag;
              var lagY=boosterLandingDirLag[1]*(1-fLag)+dir[1]*fLag;
              var lagZ=boosterLandingDirLag[2]*(1-fLag)+dir[2]*fLag;
              var lagN=Math.hypot(lagX,lagY,lagZ);
              if(lagN>0){var lagS=1/lagN;
                boosterLandingDirLag[0]=lagX*lagS;
                boosterLandingDirLag[1]=lagY*lagS;
                boosterLandingDirLag[2]=lagZ*lagS;
              }else{boosterLandingDirLag[0]=0;boosterLandingDirLag[1]=0;boosterLandingDirLag[2]=0;}
            }
            cfg.landingDirLag = boosterLandingDirLag;
          }
        }
      }
      boosterDesiredPitch = desiredPitch;
      boosterDesiredYawDeg += clamp(
        clamp(desiredYawDeg, -60, 60) - boosterDesiredYawDeg,
        -6 * dt, 6 * dt);


      var thrustDir = stepBoosterAttitude(dt, desiredPitch, b.frame,
        thrustN, !uncontrolled, boosterDesiredYawDeg);
      if (cfg) {
        cfg.thrustDir = cfg.landingDirLag &&
          boosterAtt.attitudeErrorDeg < 25
          ? cfg.landingDirLag : thrustDir;
      } else {
        cfg = thrustConfig(thrustDir, 0, 300, 0, dt,
          bMass, VEHICLE.stage1.dryMassKg, cd);


        if ((boosterPhase === 'descent' || boosterPhase === 'coast') &&
            b.altitude < 45000 && b.vrRel < 0) {
          var finAreaM2 = 12, finCl = 1.2;
          var aGridMax = Math.min(10, booster.q * finAreaM2 * finCl / bMass);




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
          extraForceArr[0]=b.frame.east[0]*(aGrid*bMass)+b.frame.north[0]*(aGridNorth*bMass);
          extraForceArr[1]=b.frame.east[1]*(aGrid*bMass)+b.frame.north[1]*(aGridNorth*bMass);
          extraForceArr[2]=b.frame.east[2]*(aGrid*bMass)+b.frame.north[2]*(aGridNorth*bMass);
          cfg.extraForce = extraForceArr;
        }
      }
      var beforeContactPos=booster.pos,beforeContactVel=booster.vel;
      booster.propellantKg = Math.max(0, booster.propellantKg - cfg.mdot * dt);
      integrate(booster, dt, cfg);

      booster.pitch = pitchOfDir(thrustDir, b.frame);

      var thermalAir=airStateInto(airScratch,booster.pos,booster.vel,t+dt);
      var rhoNow = Sim.airDensity(EARTH, Math.max(0, altitudeOf(booster.pos)))*(thermalAir.weather?.densityMultiplier??1);
      var speedNow = norm3(thermalAir.relative);
      stepBoosterThermal(dt, rhoNow, speedNow, boosterAtt.alphaDeg);




      if (!uncontrolled &&
          (boosterPhase === 'coast' || boosterPhase === 'descent' ||
           boosterPhase === 'entryburn' || boosterPhase === 'landingburn' ||
           boosterPhase === 'expendable')) {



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
        var omegaMag = norm3(boosterAtt.angularVelocity);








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


      if (groundClearance(booster.pos,t+dt) <= 0 && boosterPhase !== 'attached') {



        var impactLo=0,impactHi=dt,impactPos=null,impactVel=null;
        for(var j=0;j<20;j++){
          var tau=(impactLo+impactHi)/2;
          predictVeh.pos=beforeContactPos;predictVeh.vel=beforeContactVel;
          integrate(predictVeh,tau,cfg);
          if(groundClearance(predictVeh.pos,t+tau)>0)impactLo=tau;
          else{impactHi=tau;impactPos=predictVeh.pos;impactVel=predictVeh.vel;}
        }
        var contactDt=impactHi;
        if(impactPos){booster.pos=impactPos;booster.vel=impactVel;}
        booster.propellantKg+=cfg.mdot*(dt-contactDt);
        var site=ground(booster.pos,t+contactDt);
        var bt = derived(booster.pos, booster.vel,t+contactDt);
        var vTouch = airRelativeVelocity(booster.pos,booster.vel);
        var speedTouch = norm3(vTouch);
        booster.touchdownVelocity = vTouch.slice();
        booster.touchdownSpeed = speedTouch;
        booster.touchdownDownrangeErrorM = targeted ? arcErrorTo(booster.pos, t + contactDt, centreSiteDownrangeM) : null;
        var sitePos = targeted?targetGroundPosition(t + contactDt, centreSiteDownrangeM, centreSiteHat0):null;
        booster.touchdownMissM = sitePos?Math.hypot(booster.pos[0]-sitePos[0],
          booster.pos[1]-sitePos[1],booster.pos[2]-sitePos[2]):null;
        booster.contact={positionM:booster.pos.slice(),velocityMps:booster.vel.slice(),downrangeM:downrangeOf(booster.pos,t+contactDt),targeted:targeted,terrainUnverified:true,projectedGeography:site.geo,terrainElevationM:site.elevationM,terrainSource:site.elevationM===null?null:surface.dem.source||'provided elevation grid',referenceElevationM:datum,contactAltitudeM:site.heightM,terrainCollisionMode:site.elevationM===null?'reference-sphere':'coarse-geographic-elevation'};



        var stability=assessTouchdown({position:booster.pos,axis:quatRotateInto([0,0,0],boosterAtt.quaternion,X_AXIS),
          relativeVelocity:vTouch,angularVelocityRadS:boosterAtt.angularVelocity,massKg:VEHICLE.stage1.dryMassKg+booster.propellantKg},opts.touchdownModel);
        booster.contact.stability=stability;
        var localNormal=coarseNormal(booster.pos,t+contactDt);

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

        var rHat = unitInto([0,0,0], booster.pos);
        var restRB = R_EARTH+site.heightM;
        booster.pos = [rHat[0]*restRB, rHat[1]*restRB, rHat[2]*restRB];
        var airVel = airRelativeVelocity(booster.pos, [0, 0, 0]);
        booster.vel = [-airVel[0], -airVel[1], 0];
        booster.actualThrustN=0;booster.massFlowKgS=0;
        events.push({
          type: 'touchdown', t: t + contactDt, altitude: site.heightM,
          velocity: norm3(booster.vel),
          touchdownSpeed: speedTouch, success: success,
          downrangeErrorM: booster.touchdownDownrangeErrorM,
          missDistanceM: booster.touchdownMissM,
          contact:booster.contact,
          failureReason: boosterFailureReason
        });


        advanceGroundedBooster(dt-contactDt);
      }
    }

    function snapshot() {
      var d = derived(main.pos, main.vel);
      var b = derived(booster.pos, booster.vel);
      var el = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
      var qMain = missionPressure(main.pos, main.vel, t);
      var snap = {
        t: t, phase: phase, done: done, aborted: aborted,
        vehicle: vehicle,
        controlBooster: controlBooster,
        centreRecoveryMode: refreshCentreRecoveryMode(),
        centreThrottleFactor: isHeavy()
          ? centreThrottleFactorForReserve(opts.stage1ReserveKg) : null,
        position: main.pos.slice(), velocity: main.vel.slice(),
        altitude: d.altitude, speed: norm3(main.vel),
        speedRel: d.speedRel, groundSpeedMps:d.groundSpeed,weather:d.weather, vr: d.vr, vt: d.vt,
        flightPathAngleDeg: Math.atan2(d.vr, d.vt) / DEG,
        downrangeM: downrangeOf(main.pos, t),
        pitchRad: main.pitch, pitchDeg: main.pitch / DEG,
        throttle: main.throttle,
        actualThrustN:main.actualThrustN,massFlowKgS:main.massFlowKgS,feltG:main.feltG,forceSource:main.forceSource,
        q: qMain,
        dynamicPressure: qMain,
        mach:Components?d.speedRel/Components.ambient(d.altitude).soundMps:null,
        humidity01:Number.isFinite(d.weather?.humidity01)?d.weather.humidity01:null,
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
        upperStageRetained: !!opts.retainUpperStage && !dragonSeparated,
        dragonMassKg: escape?escape.capsuleMassKg-escape.spentKg:opts.dragonMassKg,
        escape:escape?{...escape}:null,
        spentUpper:spentUpper?{position:spentUpper.pos.slice(),velocity:spentUpper.vel.slice(),massKg:spentUpper.mass,propellantKg:spentUpper.propellantKg,breakup:!!spentUpper.breakup,impacted:!!spentUpper.impacted,axisM:spentUpper.axisM?.slice()||null,angularVelocityRadS:spentUpper.angularVelocityRadS?.slice()||null,quaternion:spentUpper.quaternion?.slice()||null,aoaDeg:spentUpper.aoaDeg??null,loadG:spentUpper.loadG??null,cdA:spentUpper.cdA258??null,air:spentUpper.air258?{...spentUpper.air258}:null,components:assemblies?Components.summary(assemblies.stage2):null}:null,
        propellant: {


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

        propellantCapacities: {
          stage1Kg: VEHICLE.stage1.propellantKg,
          stage2Kg: VEHICLE.stage2.propellantKg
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
          altitude: b.altitude, clearanceM:Math.max(0,groundClearance(booster.pos,t)), speed: norm3(booster.vel),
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


          contactMotion:contactSession?contactSession.pose():null,
          physicalState:contactSession?contactSession.worldState(Math.max(0,t-contactEpoch),booster.pos):null,
          landingSiteDownrangeM: centreSiteDownrangeM,
          landingSiteRadiusM: opts.landingSiteRadiusM,
          attitude: {
            quaternion: boosterAtt.quaternion.slice(),
            angularVelocityDegS: [boosterAtt.angularVelocity[0] / DEG,
              boosterAtt.angularVelocity[1] / DEG,
              boosterAtt.angularVelocity[2] / DEG],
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
        altitude: snap.booster.altitude, speed: snap.booster.speed, speedRel: snap.booster.speedRel,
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
      if (isHeavy()) {
        snap.cores = [];
        for (var coreIdx = 0; coreIdx < 3; coreIdx++) {
          var core = coreIdx === 1 ? null : sideCores[coreIdx === 0 ? 0 : 1];
          if (!core) { snap.cores.push(centreCore); continue; }
          var cd2 = derivedInto(predictDerived, core.pos, core.vel, t, false);
          snap.cores.push({
              id: core.id, phase: core.phase,
              position: core.pos.slice(), velocity: core.vel.slice(),
              pitchDeg: core.pitch / DEG,
              attitudeDegFromVertical: 90 - core.pitch / DEG,
              yawDeg: manualFor(core.id) ? manualYawDeg : 0,
              rollDeg: manualFor(core.id) ? manualRollDeg : 0,
              throttle: core.throttle,
              enginesLit: enginesLitFor(core.phase, core.throttle),
              propellantKg: core.propellantKg,
              altitude: cd2.altitude, speed: norm3(core.vel), speedRel: cd2.speedRel, q: missionPressure(core.pos, core.vel, t),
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
          });
        }
      } else snap.cores = [centreCore];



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
      var warns = [];
      for (var wi = 0; wi < commandWarnings.length; wi++) {
        warns.push(commandWarnings[wi].text);
      }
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



        s2SteeringLossMps: s2ThrustDvMps - s2UsefulDvMps
      };



      var s1RemainingKg = Math.max(0, s1Prop - opts.stage1ReserveKg);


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
             norm3(boosterAtt.angularVelocity) > 15 * DEG),
          secondsToWindow: null,
          label: 'Booster attitude — angle of attack / rotation approaching loss of control'
        }
      };
      snap.components=assemblies?{
        centre:Components.summary(assemblies.centre),center:Components.summary(assemblies.centre),
        sideLeft:isHeavy()?Components.summary(assemblies.sideLeft):null,
        sideRight:isHeavy()?Components.summary(assemblies.sideRight):null,
        stage2:Components.summary(assemblies.stage2),
        trunk:Components.summary(assemblies.trunk),
        capsule:Components.summary(assemblies.capsule),
        failure:componentFailure
      }:null;
      snap.impingement=lastImpingement;



      snap.entryAero=EntryAero&&snap.components?{byAssembly:
        EntryAero.assemblyEntryStates(snap.components),
        vapourCone:EntryAero.vapourConeState({mach:snap.mach,
          qPa:snap.dynamicPressure,aoaDeg:boosterAtt?boosterAtt.alphaDeg:0,
          humidity01:snap.humidity01}),
        gridFinVortex:EntryAero.vortexState({qPa:snap.dynamicPressure,
          mach:snap.mach,aoaDeg:boosterAtt?boosterAtt.alphaDeg:0,
          deployed:['descent','entryburn','landingburn','landed'].includes(boosterPhase),
          damage:snap.components.centre?.components?.find(c=>c.id==='grid-fins')?.damage})}:null;
      snap.debris=[];for(var dbi=0;dbi<debrisBodies.length;dbi++){var b=debrisBodies[dbi];
        snap.debris.push({id:b.assembly.id,position:b.pos.slice(),velocity:b.vel.slice(),
        massKg:b.massKg,phase:b.phase,beta:b.beta,cdA:b.cdA258??null,
        axisM:b.axisM?.slice()||null,
        angularVelocityRadS:b.angularVelocityRadS?.slice()||null,
        quaternion:b.quaternion?.slice()||null,
        aoaDeg:b.aoaDeg??null,loadG:b.loadG??null,
        air:b.air258?{...b.air258}:null,
        altitudeM:Math.max(0,altitudeOf(b.pos)),
        impactSpeedMps:b.impactSpeedMps||null,
        components:Components.summary(b.assembly)});}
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






    if (!Number.isFinite(opts.maxSteps)) opts.maxSteps = DEFAULTS.maxSteps;
    opts.maxSteps = Math.min(400000, Math.max(1, Math.floor(opts.maxSteps)));
    var script = Array.isArray(opts.script)
      ? opts.script.slice(0, 10000).sort(function (a, b) {
          return (a && a.t || 0) - (b && b.t || 0); }) : [];
    var scriptIdx = 0;
    while (!mission.done && steps < opts.maxSteps) {
      while (scriptIdx < script.length && script[scriptIdx] &&
             mission.t >= script[scriptIdx].t) {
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
    for (var ei = 0; ei < events.length; ei++) {
      if (!byType[events[ei].type]) byType[events[ei].type] = events[ei];
    }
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
