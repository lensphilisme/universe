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
 * coefficients per configuration, attitude as a single pitch angle with a
 * slew-rate limit (no full 6DOF), grid fins as a q-limited lateral force.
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
    return { up: up, east: [-up[1], up[0], 0] };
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

  /* ---------------- mission ---------------- */
  function createMission(options) {
    var opts = Object.assign({}, DEFAULTS, options || {});
    var targetRadius = R_EARTH + opts.targetAltitudeM;
    var vCircTarget = Sim.circularVelocity(MU, targetRadius);
    var targetEnergy = -MU / (2 * targetRadius);

    var t = 0;
    var events = [];
    var phase = 'prelaunch';        // main vehicle phase
    var boosterPhase = 'attached';  // booster phase
    var done = false;
    var aborted = false;

    var main = {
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
    var dragonSeparated = false;
    var secoTime = null, sepTime = null, mecoTime = null;
    var boostbackIgnited = false, entryIgnited = false, landingIgnited = false;
    var maxQ = { q: 0, t: 0, altitude: 0, velocity: 0 };
    var maxQEmitted = false;
    var prevQ = 0;

    function mainMass() {
      var m = opts.dragonMassKg + VEHICLE.stage2.dryMassKg + s2Prop;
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
    function derived(pos, vel) {
      var frame = localFrame(pos);
      var vRel = airRelativeVelocity(pos, vel);
      return {
        frame: frame, altitude: altitudeOf(pos),
        vr: Sim.vDot(vel, frame.up), vt: Sim.vDot(vel, frame.east),
        vrRel: Sim.vDot(vRel, frame.up), vtRel: Sim.vDot(vRel, frame.east),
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
    function integrate(veh, dt, cfg) {
      var mass0 = cfg.mass;
      function accel(pos, vel, tau) {
        var mass = Math.max(cfg.dryMassFloor, mass0 - cfg.mdot * tau);
        var a = Sim.gravityAccel(pos, MU);
        if (cfg.thrustN > 0) {
          a = Sim.vAdd(a, Sim.vScale(cfg.thrustDir, cfg.thrustN / mass));
        }
        if (cfg.extraForce) a = Sim.vAdd(a, Sim.vScale(cfg.extraForce, 1 / mass));
        var alt = Math.max(0, altitudeOf(pos));
        var vRel = airRelativeVelocity(pos, vel);
        var speed = Sim.vNorm(vRel);
        if (speed > 0) {
          var aero = Sim.aeroForces({
            body: EARTH, altitude: alt, velocityBody: [speed, 0, 0],
            referenceArea: VEHICLE.referenceAreaM2, cd: cfg.cd
          });
          if (aero.drag > 0) {
            a = Sim.vAdd(a, Sim.vScale(vRel, -aero.drag / (mass * speed)));
          }
        }
        return a;
      }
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
        // Stage separation impulse along the thrust axis.
        var axis = dirOfPitch(main.pitch, d.frame);
        main.vel = Sim.vAdd(main.vel, Sim.vScale(axis, 1.5));
        booster.pos = main.pos.slice();
        booster.vel = Sim.vAdd(main.vel, Sim.vScale(axis, -2.5));
        booster.pitch = main.pitch;
        booster.propellantKg = s1Prop;
        boosterPhase = 'flip';
        sepTime = t; phase = 'ses-coast';
        emit('sep', main.pos, main.vel, {});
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
          main.vel = Sim.vAdd(main.vel, Sim.vScale(axis2, 0.5));
          emit('dragonsep', main.pos, main.vel, {
            apoapsisAltitude: el2.apoapsisAltitude,
            periapsisAltitude: el2.periapsisAltitude
          });
        }
      }

      /* ----- main vehicle thrust / guidance ----- */
      main.q = dynamicPressure(main.pos, main.vel);
      main.qRate = dt > 0 ? (main.q - prevQ) / dt : 0;
      prevQ = main.q;

      if (phase === 'prelaunch') {
        // Ignition ramp on the pad; release only when thrust > weight.
        main.throttle = Math.min(1, main.throttle + 0.8 * dt);
        var eng = merlinAt(0, VEHICLE.stage1.engines);
        var thrustN = eng.thrustN * main.throttle * opts.thrustScale;
        var weightN = mass * Sim.gravityAtAltitude(EARTH, 0);
        var mdotPad = Sim.propellantFlowRate(thrustN, eng.ispS);
        s1Prop = Math.max(0, s1Prop - mdotPad * dt);
        main.pos = sitePositionAt(t + dt, 0);
        main.vel = [0, 0, 0];
        var siteVel = airRelativeVelocity(main.pos, [0, 0, 0]);
        main.vel = [-siteVel[0], -siteVel[1], 0]; // co-rotating with pad
        t += dt;
        if (thrustN > weightN) {
          phase = 'ascent-s1';
          emit('liftoff', main.pos, main.vel, { thrustN: thrustN, weightN: weightN });
        } else if (t > 12) {
          phase = 'aborted'; boosterPhase = 'aborted'; aborted = true; done = true;
          main.throttle = 0;
        }
        booster.pos = main.pos.slice(); booster.vel = main.vel.slice();
        return snapshot();
      }

      if (phase === 'ascent-s1') {
        var desiredPitch;
        if (d.altitude < opts.towerClearAltitudeM) {
          desiredPitch = Math.PI / 2; // vertical rise until tower clear
        } else {
          desiredPitch = Math.PI / 2 - pitchProgrammeDeg(d.speedRel) * DEG;
        }
        main.pitch = slewPitch(main.pitch, desiredPitch, 2.0, dt);
        var eng1 = merlinAt(d.altitude, VEHICLE.stage1.engines);
        var bucket = throttleBucket(main.q, main.qRate, d.altitude);
        var gLimit = clamp(45 * mass / (eng1.thrustN * opts.thrustScale), 0.4, 1);
        var throttleCmd = Math.min(bucket, gLimit, 1);
        main.throttle += clamp(throttleCmd - main.throttle, -2 * dt, 2 * dt);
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
      } else if (phase === 'ascent-s2') {
        /* Upper-stage steering: velocity-target guidance. Desired
         * tangential velocity is circular speed at the target radius;
         * desired radial velocity follows the remaining altitude and is
         * driven to zero in the terminal phase so the burn circularises
         * (vr -> 0, vt -> vCirc) instead of lofting into an ellipse.
         * Thrust pitch comes from the desired acceleration vector,
         * including gravity/centrifugal compensation g - vt^2/r. */
        var thrustMax2 = VEHICLE.stage2.thrustVacuumN * opts.thrustScale;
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
        var throttle2 = clamp(45 * mass / thrustMax2, 0.39, 1); // g-limit
        if (vCircTarget - d.vt < 500) throttle2 = Math.min(throttle2, 0.55);
        main.throttle = throttle2;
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

      /* ----- booster ----- */
      if (boosterPhase !== 'attached' && boosterPhase !== 'landed' &&
          boosterPhase !== 'crashed' && boosterPhase !== 'aborted') {
        stepBooster(dt);
      } else if (boosterPhase === 'attached') {
        booster.pos = main.pos.slice(); booster.vel = main.vel.slice();
        booster.pitch = main.pitch; booster.throttle = main.throttle;
        booster.propellantKg = s1Prop;
      } else if(boosterPhase==='landed'||boosterPhase==='crashed') {
        // A stationary vehicle remains fixed in the rotating Earth frame.
        var aa=Math.atan2(booster.pos[1],booster.pos[0])+OMEGA*dt;
        booster.pos=[R_EARTH*Math.cos(aa),R_EARTH*Math.sin(aa),0];
        booster.vel=[-OMEGA*booster.pos[1],OMEGA*booster.pos[0],0];
      }

      t += dt;

      /* ----- Max-Q peak detection (physical q history) ----- */
      var qNow = dynamicPressure(main.pos, main.vel);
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
           boosterPhase === 'aborted')) {
        done = true;
      }
      if (t >= opts.maxTime) done = true;
      return snapshot();
    }

    function stepBooster(dt) {
      var b = derived(booster.pos, booster.vel);
      var bMass = VEHICLE.stage1.dryMassKg + booster.propellantKg;
      booster.q = dynamicPressure(booster.pos, booster.vel);
      // Landing-site geometry in the rotating frame.
      var siteAngle = siteAngleAt(t, opts.landingSiteDownrangeM);
      var arcError = wrapPi(siteAngle - b.angle) * R_EARTH; // +east of booster
      var gLocal = Sim.gravityAtAltitude(EARTH, Math.max(0, b.altitude));
      var tFall = (b.vrRel + Math.sqrt(Math.max(0,
        b.vrRel * b.vrRel + 2 * gLocal * Math.max(0, b.altitude)))) / gLocal;
      var vtDesRel = clamp(1.05 * arcError / Math.max(30, tFall), -650, 650);

      var cfg = null;
      var cd = 1.5; // base-first descent + grid fins, frontal-area Cd
      booster.throttle = 0;

      if (boosterPhase === 'flip' || boosterPhase === 'boostback') {
        var upAngleDeg = clamp(28 - b.vrRel / 50, 8, 28);
        var desiredPitch = Math.PI - upAngleDeg * DEG; // thrust west + up
        booster.pitch = slewPitch(booster.pitch, desiredPitch, 8, dt);
        var aligned = Math.abs(wrapPi(desiredPitch - booster.pitch)) < 20 * DEG;
        if (boosterPhase === 'flip' && aligned && t - sepTime > 4) {
          boosterPhase = 'boostback';
          if (!boostbackIgnited) {
            boostbackIgnited = true;
            emit('boostback', booster.pos, booster.vel, {});
          }
        }
        if (boosterPhase === 'boostback') {
          if (b.vtRel <= vtDesRel + 20 || booster.propellantKg <= 14000) {
            boosterPhase = 'coast';
          } else {
            var engB = merlinAt(b.altitude, 3);
            booster.throttle = 1;
            cfg = thrustConfig(dirOfPitch(booster.pitch, b.frame),
              engB.thrustN * opts.thrustScale, engB.ispS,
              booster.propellantKg, dt, bMass,
              VEHICLE.stage1.dryMassKg, cd);
          }
        }
      }
      if (boosterPhase === 'coast' || boosterPhase === 'descent') {
        booster.pitch = slewPitch(booster.pitch, Math.PI / 2, 6, dt);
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
        booster.pitch = slewPitch(booster.pitch,
          pitchOfDir(retro, b.frame), 10, dt);
        if (b.vrRel >= -420 || b.altitude <= 12000 ||
            booster.propellantKg <= 5000) {
          boosterPhase = 'descent';
        } else {
          var engE = merlinAt(b.altitude, 3);
          booster.throttle = 1;
          cfg = thrustConfig(dirOfPitch(booster.pitch, b.frame),
            engE.thrustN * opts.thrustScale, engE.ispS,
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
        var aDragUp = b.speedRel > 1 ? aDrag * (-b.vrRel / b.speedRel) : 0;
        var aDragEast = b.speedRel > 1 ? aDrag * (-b.vtRel / b.speedRel) : 0;
        var brakeAccel = Math.max(3, 0.8 * aMax - gLocal + 0.45 * aDragUp);
        var profileBrake = Math.max(3, 0.8 * aMax - gLocal + 0.2 * aDragUp);
        var igniteAlt = Math.min(5000,
          (b.vrRel * b.vrRel) / (2 * brakeAccel) * 0.98 + 20);
        if (boosterPhase === 'descent' && b.vrRel < -20 &&
            b.altitude <= igniteAlt) {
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
          var vrDes = -Math.sqrt(2 * profileBrake * Math.max(0, b.altitude - 2)) - 2;
          // Horizontal target fades to zero at the ground: killing
          // horizontal velocity matters more than the last position error.
          var vtDes = clamp(arcError * 0.20, -45, 45) *
            clamp(b.altitude / 50, 0, 1);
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
          booster.pitch = pitchOfDir(dir, b.frame);
          booster.throttle = aMax > 0 ? aCmd / aMax : 0;
          cfg = thrustConfig(dir, aCmd * bMass, engL.ispS,
            booster.propellantKg, dt, bMass,
            VEHICLE.stage1.dryMassKg, cd);
        }
      }
      if (!cfg) {
        cfg = thrustConfig(dirOfPitch(booster.pitch, b.frame), 0, 300, 0, dt,
          bMass, VEHICLE.stage1.dryMassKg, cd);
        // Grid-fin aero control authority during descent: lateral force
        // toward the site, limited by dynamic pressure.
        if ((boosterPhase === 'descent' || boosterPhase === 'coast') &&
            b.altitude < 45000 && b.vrRel < 0) {
          var finAreaM2 = 12, finCl = 1.2;
          var aGridMax = Math.min(8, booster.q * finAreaM2 * finCl / bMass);
          var tGoGrid = Math.max(10, b.altitude / Math.max(50, -b.vrRel) * 1.4);
          var vtDesGrid = clamp(arcError / tGoGrid, -100, 100);
          var aGrid = clamp(0.1 * (vtDesGrid - b.vtRel), -aGridMax, aGridMax);
          cfg.extraForce = Sim.vScale(b.frame.east, aGrid * bMass);
        }
      }
      booster.propellantKg = Math.max(0, booster.propellantKg - cfg.mdot * dt);
      integrate(booster, dt, cfg);

      // Touchdown vs terrain altitude 0.
      if (altitudeOf(booster.pos) <= 0 && boosterPhase !== 'attached') {
        var bt = derived(booster.pos, booster.vel);
        var vTouch = bt.vRel; // ground-relative velocity
        var speedTouch = Sim.vNorm(vTouch);
        booster.touchdownVelocity = vTouch.slice();
        booster.touchdownSpeed = speedTouch;
        booster.touchdownDownrangeErrorM =
          wrapPi(siteAngleAt(t + dt, opts.landingSiteDownrangeM) - bt.angle) * R_EARTH;
        var success = speedTouch < 5 && Math.abs(booster.touchdownDownrangeErrorM) <= opts.landingSiteRadiusM;
        boosterPhase = success ? 'landed' : 'crashed';
        booster.throttle = 0;
        // Rest on the surface, co-rotating.
        var rHat = Sim.vUnit(booster.pos);
        booster.pos = Sim.vScale(rHat, R_EARTH);
        var airVel = airRelativeVelocity(booster.pos, [0, 0, 0]);
        booster.vel = [-airVel[0], -airVel[1], 0];
        events.push({
          type: 'touchdown', t: t + dt, altitude: 0,
          velocity: Sim.vNorm(booster.vel),
          touchdownSpeed: speedTouch, success: success,
          downrangeErrorM: booster.touchdownDownrangeErrorM
        });
      }
    }

    function snapshot() {
      var d = derived(main.pos, main.vel);
      var b = derived(booster.pos, booster.vel);
      var el = Sim.orbitalElements(main.pos, main.vel, MU, R_EARTH);
      return {
        t: t, phase: phase, done: done, aborted: aborted,
        position: main.pos.slice(), velocity: main.vel.slice(),
        altitude: d.altitude, speed: Sim.vNorm(main.vel),
        speedRel: d.speedRel, vr: d.vr, vt: d.vt,
        flightPathAngleDeg: Math.atan2(d.vr, d.vt) / DEG,
        downrangeM: wrapPi(d.angle - OMEGA * t) * R_EARTH,
        pitchRad: main.pitch, pitchDeg: main.pitch / DEG,
        throttle: main.throttle,
        q: dynamicPressure(main.pos, main.vel),
        dynamicPressure: dynamicPressure(main.pos, main.vel),
        massKg: mainMass(),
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
          altitude: b.altitude, speed: Sim.vNorm(booster.vel),
          speedRel: b.speedRel, vrRel: b.vrRel, vtRel: b.vtRel,
          downrangeM: wrapPi(b.angle - OMEGA * t) * R_EARTH,
          pitchRad: booster.pitch, pitchDeg: booster.pitch / DEG,
          throttle: booster.throttle,
          q: dynamicPressure(booster.pos, booster.vel),
          propellantKg: booster.propellantKg,
          propellantFraction: booster.propellantKg / VEHICLE.stage1.propellantKg,
          touchdownSpeed: booster.touchdownSpeed != null ? booster.touchdownSpeed : null,
          touchdownVelocity: booster.touchdownVelocity,
          downrangeErrorM: booster.touchdownDownrangeErrorM,
          landingSiteDownrangeM: opts.landingSiteDownrangeM,
          landingSiteRadiusM: opts.landingSiteRadiusM
        },
        events: events.slice()
      };
    }

    return {
      step: step,
      snapshot: snapshot,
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
    while (!mission.done && steps < opts.maxSteps) {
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
    runMission: runMission,
    pitchProgrammeDeg: pitchProgrammeDeg,
    throttleBucket: throttleBucket,
    dynamicPressure: dynamicPressure
  };
});
