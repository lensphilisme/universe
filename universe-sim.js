/*
 * universe-sim.js — computed physics / orbital core for Universe.
 *
 * Classic script, no dependencies. In the browser it attaches
 * window.UniverseSim; in Node it sets module.exports.
 *
 * Units are SI throughout (m, s, kg, N, rad) unless a name says otherwise.
 * Frames:
 *   - Orbital state vectors are inertial, centred on the attracting body.
 *   - Body frame is right-handed: +X forward (nose), +Y port (left),
 *     +Z up. Quaternions are [x, y, z, w] and rotate body -> world.
 *   - Angular velocity is expressed in the body frame.
 *   - Clohessy-Wiltshire relative motion: x radial-out, y along-track,
 *     z cross-track (orbit-normal).
 *
 * Every quantity here is computed from the stated formula and the named
 * constants below; nothing is a canned/display value. Body radius / mu /
 * surface density / scale height match universe-physics.js so the two
 * modules agree. J2 values are the standard published zonal harmonics
 * (Earth 1.08262668e-3, Mars 1.96045e-3, Jupiter 1.4736e-2,
 * Saturn 1.629e-2, Moon 2.0327e-4, Sun 2.2e-7 approx.).
 *
 * Limits: Newtonian gravity (point mass + optional J2), US76 Earth
 * atmosphere (exponential for other bodies), diagonal inertia tensor, constant coefficients of
 * lift/drag/side force supplied by the caller. This is an educational
 * simulation core, not certified guidance.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseSim = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* ---------------- named constants ---------------- */
  var G0 = 9.80665;            // standard gravity, m/s^2 (exact, CGPM)
  var C = 299792458;           // speed of light, m/s (exact, SI)
  var AU = 149597870700;       // astronomical unit, m (exact, IAU 2012)
  var DEG = Math.PI / 180;

  // radius m, mu = GM m^3/s^2, rho0 kg/m^3, scaleHeight m, j2 dimensionless
  var BODIES = {
    sun:     { radius: 695700000, mu: 1.32712440018e20, rho0: 0,       scaleHeight: 0,     j2: 2.2e-7 },
    mercury: { radius: 2439700,   mu: 2.2032e13,        rho0: 0,       scaleHeight: 0,     j2: 6.0e-5 },
    venus:   { radius: 6051800,   mu: 3.24859e14,       rho0: 65,      scaleHeight: 15900, j2: -4.458e-6 },
    earth:   { radius: 6371000,   mu: 3.986004418e14,   rho0: 1.225,   scaleHeight: 8500,  j2: 1.08262668e-3 },
    moon:    { radius: 1737400,   mu: 4.902800118e12,     rho0: 0,       scaleHeight: 0,     j2: 2.0327e-4 },
    mars:    { radius: 3389500,   mu: 4.282837e13,      rho0: 0.015,   scaleHeight: 11000, j2: 1.96045e-3 },
    jupiter: { radius: 69911000,  mu: 1.26686534e17,    rho0: 0.16,    scaleHeight: 27000, j2: 1.4736e-2 },
    saturn:  { radius: 58232000,  mu: 3.7931187e16,     rho0: 0.19,    scaleHeight: 59500, j2: 1.629e-2 },
    uranus:  { radius: 25362000,  mu: 5.793939e15,      rho0: 0.42,    scaleHeight: 27700, j2: 3.343e-3 },
    neptune: { radius: 24622000,  mu: 6.836529e15,      rho0: 0.45,    scaleHeight: 19700, j2: 3.411e-3 },
    io:      { radius: 1821600,   mu: 5.959916e12,      rho0: 0,       scaleHeight: 0,     j2: 0 },
    europa:  { radius: 1560800,   mu: 3.202739e12,      rho0: 0,       scaleHeight: 0,     j2: 0 },
    ganymede:{ radius: 2634100,   mu: 9.887834e12,      rho0: 0,       scaleHeight: 0,     j2: 0 },
    callisto:{ radius: 2410300,   mu: 7.179289e12,      rho0: 0,       scaleHeight: 0,     j2: 0 },
    titan:   { radius: 2574730,   mu: 8.978138e12,      rho0: 5.3,     scaleHeight: 40000, j2: 0 },
    enceladus:{ radius: 252100,   mu: 7.21037e9,        rho0: 0,       scaleHeight: 0,     j2: 0 },
    triton:  { radius: 1353400,   mu: 1.4276e12,        rho0: 0,       scaleHeight: 0,     j2: 0 },
    pluto:   { radius: 1188300,   mu: 8.696e11,         rho0: 0.00001, scaleHeight: 50000, j2: 0 },
    charon:  { radius: 606000,    mu: 1.0588e11,        rho0: 0,       scaleHeight: 0,     j2: 0 }
  };

  function bodyOf(body) {
    if (typeof body === 'string') {
      var b = BODIES[body];
      if (!b) throw new Error('UniverseSim: unknown body "' + body + '"');
      return b;
    }
    if (body && typeof body === 'object') return body;
    throw new Error('UniverseSim: body must be an id string or a body object');
  }

  /* ---------------- vector / quaternion helpers ---------------- */
  function vAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function vDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vCross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function vNorm(a) { return Math.hypot(a[0], a[1], a[2]); }
  function vUnit(a) {
    var n = vNorm(a);
    return n > 0 ? vScale(a, 1 / n) : [0, 0, 0];
  }

  function quatNormalize(q) {
    var n = Math.hypot(q[0], q[1], q[2], q[3]);
    return n > 0 ? [q[0] / n, q[1] / n, q[2] / n, q[3] / n] : [0, 0, 0, 1];
  }
  // Hamilton product a (x) b, quaternions [x,y,z,w].
  function quatMultiply(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
  }
  function quatConjugate(q) { return [-q[0], -q[1], -q[2], q[3]]; }
  function quatFromAxisAngle(axis, angle) {
    var u = vUnit(axis), s = Math.sin(angle / 2);
    return [u[0] * s, u[1] * s, u[2] * s, Math.cos(angle / 2)];
  }
  // Rotate vector v by quaternion q (body -> world when q is attitude).
  function quatRotate(q, v) {
    var u = [q[0], q[1], q[2]];
    var t = vScale(vCross(u, v), 2);
    return vAdd(v, vAdd(vScale(t, q[3]), vCross(u, t)));
  }
  // qdot = 1/2 q (x) [omega, 0], omega in body frame.
  function quatDerivative(q, omega) {
    var p = quatMultiply(q, [omega[0], omega[1], omega[2], 0]);
    return [p[0] * 0.5, p[1] * 0.5, p[2] * 0.5, p[3] * 0.5];
  }

  /* ---------------- fixed-step accumulator ----------------
   * Decouples simulation rate from frame rate: advance(frameDt) runs as
   * many whole fixed steps as fit, keeps the remainder, and exposes
   * alpha = remainder / dt for render interpolation. A maxSteps cap
   * prevents the spiral of death after a long frame; dropped time is
   * reported, not silently simulated. */
  function createFixedStepper(options) {
    options = options || {};
    var dt = options.dt || (options.stepHz ? 1 / options.stepHz : 1 / 60);
    if (!(dt > 0)) throw new Error('UniverseSim: fixed dt must be > 0');
    var maxSteps = options.maxSteps || 240;
    var onStep = options.onStep || function () {};
    var accumulator = 0, totalSteps = 0, simTime = 0, droppedTime = 0;
    return {
      dt: dt,
      advance: function (frameDt) {
        if (!(frameDt > 0)) return { steps: 0, alpha: accumulator / dt, dropped: 0 };
        accumulator += frameDt;
        var steps = 0, dropped = 0;
        while (accumulator >= dt && steps < maxSteps) {
          onStep(dt, simTime);
          simTime += dt;
          accumulator -= dt;
          steps++; totalSteps++;
        }
        if (accumulator >= dt) { // frame too long: drop the backlog
          dropped = accumulator;
          droppedTime += dropped;
          accumulator = 0;
        }
        return { steps: steps, alpha: accumulator / dt, dropped: dropped };
      },
      reset: function () { accumulator = 0; totalSteps = 0; simTime = 0; droppedTime = 0; },
      get alpha() { return accumulator / dt; },
      get accumulator() { return accumulator; },
      get totalSteps() { return totalSteps; },
      get simTime() { return simTime; },
      get droppedTime() { return droppedTime; }
    };
  }

  /* ---------------- gravity / atmosphere basics ---------------- */
  // g(h) = mu / (R + h)^2
  function gravityAtAltitude(body, altitude) {
    var b = bodyOf(body);
    var r = b.radius + Math.max(0, altitude || 0);
    return b.mu / (r * r);
  }
  function surfaceGravity(body) { return gravityAtAltitude(body, 0); }
  // Point-mass acceleration at inertial position r: a = -mu r / |r|^3
  function gravityAccel(position, mu) {
    var r = vNorm(position);
    if (!(r > 0)) return [0, 0, 0];
    return vScale(position, -mu / (r * r * r));
  }
  // Earth density: US Standard Atmosphere 1976 samples (kg/m^3,
  // geometric m) — the same table the capsule solver flies
  // (universe-physics.js earthDensity), log-interpolated. Booster,
  // ascent stack and capsule now share one air (anticipate-4 math
  // audit M3: the old single exponential rho0*exp(-h/8500) was
  // 1.95x US76 at 30 km, 17x at 100 km). Other bodies keep their
  // exponential scale-height model (no standard-atmosphere table
  // is claimed for them).
  var EARTH_DENSITY_US76 = [[0,1.225],[10000,.4135],[20000,.08891],[30000,.01841],[40000,.003996],[50000,.001027],[60000,.0003097],[70000,.00008283],[80000,.00001846],[90000,.000003416],[100000,5.604e-7],[120000,2.222e-8],[150000,2.076e-9],[200000,2.541e-10],[300000,1.916e-11],[400000,2.803e-12],[600000,1.137e-13],[1000000,3.019e-15]];
  var EARTH_PRESSURE_RATIO = [[0,1],[10000,.2615],[20000,.05403],[30000,.01170],[40000,.002871],[50000,.0007976],[60000,.0002196],[70000,.00005215],[80000,.00001052],[90000,.000001832],[100000,3.201e-7],[120000,2.538e-8]];
  function logTable(table, h) {
    h = Math.max(0, h || 0);
    for (var i = 1; i < table.length; i++) {
      var a = table[i-1], z = table[i];
      if (h <= z[0]) return a[1] * Math.exp(Math.log(z[1]/a[1]) * (h-a[0])/(z[0]-a[0]));
    }
    var last = table[table.length-1];
    return last[1] * Math.exp(-(h-last[0]) / 120000);
  }
  function airDensity(body, altitude) {
    var b = bodyOf(body);
    if (!b.rho0 || !b.scaleHeight) return 0;
    if (b === BODIES.earth) return logTable(EARTH_DENSITY_US76, altitude);
    return b.rho0 * Math.exp(-Math.max(0, altitude || 0) / b.scaleHeight);
  }
  // Ambient pressure / sea-level pressure (US76), for Merlin
  // thrust/Isp interpolation: pressure ratio, not density ratio.
  function airPressureRatio(body, altitude) {
    var b = bodyOf(body);
    if (!b.rho0) return 0;
    if (b === BODIES.earth) return Math.min(1, logTable(EARTH_PRESSURE_RATIO, altitude));
    return Math.exp(-Math.max(0, altitude || 0) / b.scaleHeight);
  }
  // Ballistic jump from takeoff speed v0 under constant g:
  // height = v0^2 / (2g), hang time = 2 v0 / g.
  function ballisticJump(body, takeoffSpeed) {
    var g = surfaceGravity(body);
    return { g: g, height: takeoffSpeed * takeoffSpeed / (2 * g), hangTime: 2 * takeoffSpeed / g };
  }

  /* J2 perturbation acceleration (z = polar axis), standard form:
   *   f = -3/2 J2 mu Re^2 / r^5
   *   ax = f x (1 - 5 z^2/r^2), ay = f y (1 - 5 z^2/r^2),
   *   az = f z (3 - 5 z^2/r^2)                                        */
  function j2Accel(position, mu, radius, j2) {
    var x = position[0], y = position[1], z = position[2];
    var r2 = x * x + y * y + z * z, r = Math.sqrt(r2);
    if (!(r > 0) || !j2) return [0, 0, 0];
    var f = -1.5 * j2 * mu * radius * radius / Math.pow(r, 5);
    var zr2 = z * z / r2;
    return [f * x * (1 - 5 * zr2), f * y * (1 - 5 * zr2), f * z * (3 - 5 * zr2)];
  }
  function gravityAccelWithJ2(position, body) {
    var b = bodyOf(body);
    return vAdd(gravityAccel(position, b.mu), j2Accel(position, b.mu, b.radius, b.j2 || 0));
  }
  /* Secular nodal regression from J2:
   *   dOmega/dt = -3/2 J2 (Re/p)^2 n cos(i),  p = a(1-e^2), n = sqrt(mu/a^3) */
  function j2NodalRegression(body, a, e, inclination) {
    var b = bodyOf(body);
    var p = a * (1 - e * e), n = Math.sqrt(b.mu / (a * a * a));
    return -1.5 * (b.j2 || 0) * Math.pow(b.radius / p, 2) * n * Math.cos(inclination);
  }

  /* ---------------- propulsion / mass ---------------- */
  // Propellant mass flow: mdot = T / (Isp * g0)
  function propellantFlowRate(thrust, isp) {
    if (!(isp > 0)) throw new Error('UniverseSim: Isp must be > 0');
    return Math.abs(thrust) / (isp * G0);
  }
  // Tsiolkovsky rocket equation: dv = Isp g0 ln(m0 / mf)
  function rocketDeltaV(isp, initialMass, finalMass) {
    if (!(isp > 0) || !(initialMass > 0) || !(finalMass > 0) || finalMass > initialMass) {
      throw new Error('UniverseSim: rocketDeltaV needs Isp>0 and 0<mf<=m0');
    }
    return isp * G0 * Math.log(initialMass / finalMass);
  }
  // Propellant needed for a burn of dv starting at mass m0.
  function propellantForDeltaV(isp, initialMass, deltaV) {
    return initialMass * (1 - Math.exp(-Math.abs(deltaV) / (isp * G0)));
  }

  /* ---------------- inertia helpers (principal axes) ---------------- */
  function inertiaBox(mass, size) { // solid box, full side lengths [x,y,z]
    var x = size[0], y = size[1], z = size[2], k = mass / 12;
    return [k * (y * y + z * z), k * (x * x + z * z), k * (x * x + y * y)];
  }
  function inertiaCylinder(mass, radius, height) { // axis = body Z
    var iz = 0.5 * mass * radius * radius;
    var ix = mass * (3 * radius * radius + height * height) / 12;
    return [ix, ix, iz];
  }
  function inertiaSphere(mass, radius) {
    var i = 0.4 * mass * radius * radius;
    return [i, i, i];
  }

  /* ---------------- 6DOF rigid body ----------------
   * State: position/velocity (world), quaternion (body->world),
   * angularVelocity (body), mass = dryMass + propellantMass.
   * stepRigidBody integrates with RK4:
   *   a = gravity + F/m
   *   omegaDot = I^-1 (tau - omega x (I omega))   (Euler equations)
   *   qdot = 1/2 q (x) [omega, 0]
   *   mdot = -T / (Isp g0) while propellant remains
   * Inputs are sampled once per step and held constant across the RK4
   * stages (forces do not vary inside a step). */
  function createRigidBody(options) {
    options = options || {};
    var dryMass = options.dryMass != null ? options.dryMass : (options.mass || 1000);
    var propellantMass = options.propellantMass || 0;
    return {
      position: (options.position || [0, 0, 0]).slice(),
      velocity: (options.velocity || [0, 0, 0]).slice(),
      quaternion: quatNormalize((options.quaternion || [0, 0, 0, 1]).slice()),
      angularVelocity: (options.angularVelocity || [0, 0, 0]).slice(),
      dryMass: dryMass,
      propellantMass: propellantMass,
      mass: dryMass + propellantMass,
      inertia: (options.inertia || inertiaBox(dryMass + propellantMass, options.size || [2, 2, 2])).slice(),
      cgOffset: (options.cgOffset || [0, 0, 0]).slice(), // body-frame, from geometric origin
      time: 0,
      lastAccel: [0, 0, 0],
      lastAngularAccel: [0, 0, 0]
    };
  }

  // Torque about the CG from a body-frame force applied at a body point:
  // tau = (point - cg) x F. With point omitted the force acts at the
  // origin, so a CG offset alone produces the offset torque.
  function cgOffsetTorque(forceBody, cgOffset, applicationPointBody) {
    var point = applicationPointBody || [0, 0, 0];
    return vCross(vSub(point, cgOffset || [0, 0, 0]), forceBody);
  }
  // Torque from one thruster: tau = (position - cg) x force (body frame).
  function thrusterTorque(positionBody, forceBody, cgOffset) {
    return cgOffsetTorque(forceBody, cgOffset, positionBody);
  }
  /* RCS control torque: clamp a desired torque vector to the available
   * per-axis authority. Returns the applied torque and whether it
   * saturated. */
  function rcsTorque(desiredTorque, maxTorque) {
    var max = Array.isArray(maxTorque) ? maxTorque : [maxTorque, maxTorque, maxTorque];
    var applied = [0, 0, 0], saturated = false;
    for (var i = 0; i < 3; i++) {
      applied[i] = Math.max(-max[i], Math.min(max[i], desiredTorque[i]));
      if (applied[i] !== desiredTorque[i]) saturated = true;
    }
    return { torque: applied, saturated: saturated };
  }
  /* Thrust vector control: engine at enginePositionBody pushes along
   * +X when ungimballed; gimbalPitch rotates thrust about +Y,
   * gimbalYaw about +Z. Returns body force and torque about the CG. */
  function thrustVectorControl(options) {
    var thrust = options.thrust || 0;
    var pitch = options.gimbalPitch || 0, yaw = options.gimbalYaw || 0;
    var dir = [
      Math.cos(pitch) * Math.cos(yaw),
      Math.cos(pitch) * Math.sin(yaw),
      -Math.sin(pitch)
    ];
    var forceBody = vScale(dir, thrust);
    var torqueBody = cgOffsetTorque(forceBody, options.cgOffset, options.enginePositionBody);
    return { directionBody: dir, forceBody: forceBody, torqueBody: torqueBody };
  }

  function stepRigidBody(body, dt, input) {
    input = input || {};
    if (!(dt > 0)) return body;
    var gravity = input.gravityAccel || [0, 0, 0];
    var forceWorld = (input.forceWorld || [0, 0, 0]).slice();
    var forceBody = (input.forceBody || [0, 0, 0]).slice();
    var torqueBody = (input.torqueBody || [0, 0, 0]).slice();

    // Thrust force is scaled down if the tanks cannot sustain the step.
    var thrustForceBody = input.thrustForceBody || null;
    var mdot = 0;
    if (thrustForceBody) {
      var thrustN = input.thrust != null ? Math.abs(input.thrust) : vNorm(thrustForceBody);
      if (input.isp) mdot = propellantFlowRate(thrustN, input.isp);
      var available = mdot > 0 ? Math.min(1, body.propellantMass / (mdot * dt)) : (body.propellantMass > 0 ? 1 : 0);
      if (!input.isp && body.propellantMass <= 0) available = 0;
      var scaled = vScale(thrustForceBody, available);
      forceBody = vAdd(forceBody, scaled);
      if (input.thrustPointBody) {
        torqueBody = vAdd(torqueBody, cgOffsetTorque(scaled, body.cgOffset, input.thrustPointBody));
      }
      mdot *= available;
    }
    if (input.applicationPointBody && input.forceBody) {
      torqueBody = vAdd(torqueBody, cgOffsetTorque(input.forceBody, body.cgOffset, input.applicationPointBody));
    }

    var I = body.inertia;
    function derivative(state) {
      var vel = state.slice(3, 6);
      var q = quatNormalize(state.slice(6, 10));
      var omega = state.slice(10, 13);
      var mass = Math.max(body.dryMass, state[13]);
      var force = vAdd(forceWorld, quatRotate(q, forceBody));
      var accel = vAdd(gravity, vScale(force, 1 / mass));
      var Iw = [I[0] * omega[0], I[1] * omega[1], I[2] * omega[2]];
      var gyro = vCross(omega, Iw);
      var omegaDot = [
        (torqueBody[0] - gyro[0]) / I[0],
        (torqueBody[1] - gyro[1]) / I[1],
        (torqueBody[2] - gyro[2]) / I[2]
      ];
      var qDot = quatDerivative(q, omega);
      return vel.concat(accel, qDot, omegaDot, [-mdot]);
    }

    var y = body.position.concat(body.velocity, body.quaternion, body.angularVelocity, [body.mass]);
    var k1 = derivative(y);
    var y2 = y.map(function (v, i) { return v + k1[i] * dt / 2; });
    var k2 = derivative(y2);
    var y3 = y.map(function (v, i) { return v + k2[i] * dt / 2; });
    var k3 = derivative(y3);
    var y4 = y.map(function (v, i) { return v + k3[i] * dt; });
    var k4 = derivative(y4);
    var out = y.map(function (v, i) { return v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); });

    body.position = out.slice(0, 3);
    body.velocity = out.slice(3, 6);
    body.quaternion = quatNormalize(out.slice(6, 10));
    body.angularVelocity = out.slice(10, 13);
    var burned = Math.min(body.propellantMass, mdot * dt);
    body.propellantMass -= burned;
    body.mass = body.dryMass + body.propellantMass;
    body.time += dt;
    body.lastAccel = k1.slice(3, 6);
    body.lastAngularAccel = k1.slice(10, 13);
    return body;
  }

  /* ---------------- aerodynamics ----------------
   * US76 Earth atmosphere, dynamic pressure q = 1/2 rho v^2.
   * Drag opposes the air-relative velocity; lift acts perpendicular to
   * it toward body +Z; side force perpendicular toward body +Y.
   *   alpha = atan2(-vz, vx)   (nose-up positive)
   *   beta  = asin(vy / v)     (velocity toward port positive)
   *   Cl = cl0 + clAlpha*alpha, Cs = csBeta*beta,
   *   Cd = cd0 + inducedDragFactor*Cl^2   (or fixed cd if supplied)
   * Coefficients are caller model parameters; defaults are placeholders
   * to be replaced per vehicle, not measured data. */
  function aeroForces(options) {
    var b = options.body ? bodyOf(options.body) : null;
    var altitude = options.altitude || 0;
    var rho = options.density != null ? options.density : (b ? airDensity(b, altitude) : 0);
    var velocityBody = options.velocityBody;
    if (!velocityBody && options.velocityWorld) {
      var q = quatNormalize(options.quaternion || [0, 0, 0, 1]);
      velocityBody = quatRotate(quatConjugate(q), vSub(options.velocityWorld, options.windWorld || [0, 0, 0]));
    }
    velocityBody = velocityBody || [0, 0, 0];
    var speed = vNorm(velocityBody);
    var area = options.referenceArea || 1;
    var qDyn = 0.5 * rho * speed * speed;
    var alpha = speed > 0 ? Math.atan2(-velocityBody[2], velocityBody[0]) : 0;
    var beta = speed > 0 ? Math.asin(Math.max(-1, Math.min(1, velocityBody[1] / speed))) : 0;
    var cl = (options.cl0 || 0) + (options.clAlpha != null ? options.clAlpha : 0) * alpha;
    var cs = (options.csBeta != null ? options.csBeta : 0) * beta;
    var cd = options.cd != null ? options.cd
      : (options.cd0 != null ? options.cd0 : 0) + (options.inducedDragFactor || 0) * cl * cl;
    if (speed === 0 || rho === 0) {
      return { density: rho, dynamicPressure: qDyn, speed: speed, alpha: alpha, beta: beta,
               cd: cd, cl: cl, cs: cs, drag: 0, lift: 0, sideForce: 0, forceBody: [0, 0, 0] };
    }
    var vHat = vScale(velocityBody, 1 / speed);
    function perpDir(axis) {
      var d = vSub(axis, vScale(vHat, vDot(axis, vHat)));
      var n = vNorm(d);
      return n > 1e-12 ? vScale(d, 1 / n) : [0, 0, 0];
    }
    var drag = qDyn * area * cd, lift = qDyn * area * cl, side = qDyn * area * cs;
    var forceBody = vAdd(
      vScale(vHat, -drag),
      vAdd(vScale(perpDir([0, 0, 1]), lift), vScale(perpDir([0, 1, 0]), side))
    );
    return { density: rho, dynamicPressure: qDyn, speed: speed, alpha: alpha, beta: beta,
             cd: cd, cl: cl, cs: cs, drag: drag, lift: lift, sideForce: side, forceBody: forceBody };
  }

  /* ---------------- orbital mechanics ---------------- */
  // Circular orbit speed sqrt(mu/r); escape speed sqrt(2 mu/r).
  function circularVelocity(mu, r) { return Math.sqrt(mu / r); }
  function escapeVelocity(mu, r) { return Math.sqrt(2 * mu / r); }
  // Vis-viva: v = sqrt(mu (2/r - 1/a))
  function visViva(mu, r, a) { return Math.sqrt(Math.max(0, mu * (2 / r - 1 / a))); }
  // Kepler period T = 2 pi sqrt(a^3 / mu)
  function orbitalPeriod(mu, a) { return 2 * Math.PI * Math.sqrt(Math.pow(a, 3) / mu); }
  function meanMotion(mu, a) { return Math.sqrt(mu / Math.pow(a, 3)); }

  /* Classical elements from an inertial state vector.
   * h = r x v;  e-vector = (v x h)/mu - r/|r|;  energy = v^2/2 - mu/r;
   * a = -mu/(2E). Apoapsis/periapsis radii a(1+e), a(1-e) (bound only).
   * Angles in radians; RAAN/argPeriapsis are 0 by convention for
   * equatorial/circular orbits. bodyRadius (optional) adds altitudes. */
  function orbitalElements(position, velocity, mu, bodyRadius) {
    var r = vNorm(position), v2 = vDot(velocity, velocity);
    var h = vCross(position, velocity), hNorm = vNorm(h);
    var eVec = vSub(vScale(vCross(velocity, h), 1 / mu), vScale(position, 1 / r));
    var e = vNorm(eVec);
    var energy = v2 / 2 - mu / r;
    var a = energy !== 0 ? -mu / (2 * energy) : Infinity;
    var inclination = hNorm > 0 ? Math.acos(Math.max(-1, Math.min(1, h[2] / hNorm))) : 0;
    var node = [-h[1], h[0], 0], nodeNorm = vNorm(node);
    var raan = 0, argPeriapsis = 0, trueAnomaly = 0;
    if (nodeNorm > 1e-12) {
      raan = Math.acos(Math.max(-1, Math.min(1, node[0] / nodeNorm)));
      if (node[1] < 0) raan = 2 * Math.PI - raan;
    }
    if (e > 1e-10) {
      if (nodeNorm > 1e-12) {
        argPeriapsis = Math.acos(Math.max(-1, Math.min(1, vDot(node, eVec) / (nodeNorm * e))));
        if (eVec[2] < 0) argPeriapsis = 2 * Math.PI - argPeriapsis;
      }
      trueAnomaly = Math.acos(Math.max(-1, Math.min(1, vDot(eVec, position) / (e * r))));
      if (vDot(position, velocity) < 0) trueAnomaly = 2 * Math.PI - trueAnomaly;
    } else if (nodeNorm > 1e-12) {
      trueAnomaly = Math.acos(Math.max(-1, Math.min(1, vDot(node, position) / (nodeNorm * r))));
      if (position[2] < 0) trueAnomaly = 2 * Math.PI - trueAnomaly;
    }
    var bound = energy < 0 && a > 0;
    var apoapsis = bound ? a * (1 + e) : Infinity;
    var periapsis = bound ? a * (1 - e) : (hNorm * hNorm / mu) / (1 + e);
    var result = {
      a: a, e: e, inclination: inclination, raan: raan,
      argPeriapsis: argPeriapsis, trueAnomaly: trueAnomaly,
      apoapsis: apoapsis, periapsis: periapsis,
      period: bound ? orbitalPeriod(mu, a) : Infinity,
      energy: energy, angularMomentum: h, eccentricityVector: eVec,
      radius: r, speed: Math.sqrt(v2), bound: bound,
      escapeVelocity: escapeVelocity(mu, r), circularVelocity: circularVelocity(mu, r)
    };
    if (bodyRadius != null) {
      result.apoapsisAltitude = apoapsis - bodyRadius;
      result.periapsisAltitude = periapsis - bodyRadius;
      result.altitude = r - bodyRadius;
    }
    return result;
  }

  /* Hohmann transfer between coplanar circular orbits r1 -> r2.
   * Transfer ellipse a_t = (r1+r2)/2; burn speeds from vis-viva;
   * transfer time is half the transfer-ellipse period. */
  function hohmannTransfer(mu, r1, r2) {
    var at = (r1 + r2) / 2;
    var dv1 = visViva(mu, r1, at) - circularVelocity(mu, r1);
    var dv2 = circularVelocity(mu, r2) - visViva(mu, r2, at);
    return {
      aTransfer: at, dv1: dv1, dv2: dv2,
      totalDeltaV: Math.abs(dv1) + Math.abs(dv2),
      transferTime: Math.PI * Math.sqrt(Math.pow(at, 3) / mu)
    };
  }
  // Pure plane change: dv = 2 v sin(dI/2)
  function planeChangeDeltaV(speed, deltaInclination) {
    return 2 * speed * Math.sin(Math.abs(deltaInclination) / 2);
  }
  /* Maneuver node: burn components along prograde (velocity direction),
   * normal (orbit-normal h direction) and radial-out (in-plane,
   * perpendicular to prograde). Returns the post-burn state; the input
   * state is not mutated. */
  function applyManeuverNode(state, node) {
    var prograde = vUnit(state.velocity);
    var normal = vUnit(vCross(state.position, state.velocity));
    var radial = vCross(prograde, normal); // outward for a circular orbit
    var dv = vAdd(
      vScale(prograde, node.prograde || 0),
      vAdd(vScale(normal, node.normal || 0), vScale(radial, node.radial || 0))
    );
    return {
      position: state.position.slice(),
      velocity: vAdd(state.velocity, dv),
      deltaV: dv, deltaVMagnitude: vNorm(dv),
      frame: { prograde: prograde, normal: normal, radial: radial }
    };
  }

  /* Two-body propagation by RK4 (optional J2 via options.body).
   * Returns the final state; options.samples > 0 also returns that
   * many evenly spaced {t, position, velocity} samples. */
  function propagate(state, mu, duration, dt, options) {
    options = options || {};
    var step = dt || Math.max(1, Math.abs(duration) / 1000);
    var sign = duration < 0 ? -1 : 1;
    var steps = Math.max(1, Math.ceil(Math.abs(duration) / step));
    var h = duration / steps;
    var body = options.body ? bodyOf(options.body) : null;
    function accel(r) {
      var a = gravityAccel(r, mu);
      if (body && options.j2) a = vAdd(a, j2Accel(r, mu, body.radius, body.j2 || 0));
      return a;
    }
    function deriv(y) {
      var a = accel(y.slice(0, 3));
      return [y[3], y[4], y[5], a[0], a[1], a[2]];
    }
    var y = state.position.concat(state.velocity);
    var samples = options.samples ? [{ t: 0, position: y.slice(0, 3), velocity: y.slice(3, 6) }] : null;
    var sampleEvery = samples ? Math.max(1, Math.floor(steps / options.samples)) : 0;
    for (var i = 1; i <= steps; i++) {
      var k1 = deriv(y);
      var k2 = deriv(y.map(function (v, j) { return v + k1[j] * h / 2; }));
      var k3 = deriv(y.map(function (v, j) { return v + k2[j] * h / 2; }));
      var k4 = deriv(y.map(function (v, j) { return v + k3[j] * h; }));
      y = y.map(function (v, j) { return v + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]); });
      if (samples && (i % sampleEvery === 0 || i === steps)) {
        samples.push({ t: i * h, position: y.slice(0, 3), velocity: y.slice(3, 6) });
      }
    }
    var result = { position: y.slice(0, 3), velocity: y.slice(3, 6), time: duration, steps: steps, dt: h };
    if (samples) result.samples = samples;
    return result;
  }
  // Trajectory prediction: sampled points along the propagated path.
  function predictTrajectory(state, mu, duration, points, options) {
    var opts = Object.assign({}, options || {}, { samples: points || 100 });
    var dt = (options && options.dt) || Math.abs(duration) / Math.max(100, (points || 100) * 10);
    return propagate(state, mu, duration, dt, opts).samples;
  }

  /* Orbital decay, circular orbit in an exponential atmosphere.
   * Drag removes specific energy at dE/dt = -1/2 rho v^3 (CdA/m), so
   *   da/dt = -rho (CdA/m) sqrt(mu a).
   * Lifetime integrates dt = dh / |da/dt| from the current altitude
   * down to endAltitude (default 120 km re-entry interface) by
   * Simpson's rule. Eccentric orbits decay faster at periapsis; this
   * circular estimate is labelled as such. */
  function orbitalDecayEstimate(options) {
    var b = bodyOf(options.body || 'earth');
    var altitude = options.altitude;
    var ballistic = options.cd * options.area / options.mass; // CdA/m, m^2/kg
    function decayRate(h) {
      var a = b.radius + h;
      return -airDensity(b, h) * ballistic * Math.sqrt(b.mu * a); // m/s
    }
    var endAltitude = options.endAltitude != null ? options.endAltitude : 120000;
    var rate = decayRate(altitude);
    var lifetime = Infinity;
    if (altitude > endAltitude && ballistic > 0 && b.rho0 > 0) {
      var n = 2000, lo = endAltitude, hi = altitude, stepH = (hi - lo) / n, sum = 0;
      for (var i = 0; i <= n; i++) {
        var h = lo + i * stepH;
        var integrand = 1 / Math.abs(decayRate(h));
        var weight = (i === 0 || i === n) ? 1 : (i % 2 ? 4 : 2);
        sum += weight * integrand;
      }
      lifetime = sum * stepH / 3;
    }
    return {
      decayRate: rate,               // m/s (negative)
      decayPerDay: rate * 86400,     // m/day
      lifetimeSeconds: lifetime,
      ballisticCoefficient: 1 / ballistic, // m / (Cd A), kg/m^2
      endAltitude: endAltitude
    };
  }

  /* Aerobraking: one periapsis pass through an exponential atmosphere.
   * Numerically integrates gravity + drag
   *   a_drag = -1/2 rho |v| v (CdA/m)
   * from periapsis outward (half the pass) and doubles the specific
   * energy loss by symmetry. Equivalent periapsis dv = |dE| / v_p. */
  function aerobrakingPass(options) {
    var b = bodyOf(options.body || 'earth');
    var periapsisAltitude = options.periapsisAltitude;
    var rp = b.radius + periapsisAltitude;
    var a = options.semiMajorAxis || (rp + (b.radius + (options.apoapsisAltitude || periapsisAltitude))) / 2;
    var vp = visViva(b.mu, rp, a);
    var ballistic = options.cd * options.area / options.mass;
    var y = [rp, 0, 0, 0, vp, 0];
    var dt = options.dt || 1;
    var maxTime = orbitalPeriod(b.mu, a) / 4;
    function deriv(s) {
      var r = vNorm(s.slice(0, 3)), v = s.slice(3, 6), speed = vNorm(v);
      var rho = airDensity(b, r - b.radius);
      var acc = vAdd(gravityAccel(s.slice(0, 3), b.mu),
                     vScale(v, -0.5 * rho * speed * ballistic));
      return [v[0], v[1], v[2], acc[0], acc[1], acc[2]];
    }
    var t = 0;
    while (t < maxTime) {
      var k1 = deriv(y);
      var k2 = deriv(y.map(function (v, j) { return v + k1[j] * dt / 2; }));
      var k3 = deriv(y.map(function (v, j) { return v + k2[j] * dt / 2; }));
      var k4 = deriv(y.map(function (v, j) { return v + k3[j] * dt; }));
      y = y.map(function (v, j) { return v + dt / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]); });
      t += dt;
      if (vNorm(y.slice(0, 3)) - b.radius > periapsisAltitude + 12 * (b.scaleHeight || 0)) break;
    }
    var energyBefore = vp * vp / 2 - b.mu / rp;
    var energyHalf = vDot(y.slice(3, 6), y.slice(3, 6)) / 2 - b.mu / vNorm(y.slice(0, 3));
    var deltaEnergy = 2 * (energyHalf - energyBefore); // full pass, by symmetry
    var aAfter = -b.mu / (2 * (energyBefore + deltaEnergy));
    return {
      periapsisVelocity: vp,
      densityAtPeriapsis: airDensity(b, periapsisAltitude),
      deltaVPerPass: Math.abs(deltaEnergy) / vp,
      deltaEnergy: deltaEnergy,
      semiMajorAxisBefore: a, semiMajorAxisAfter: aAfter,
      apoapsisAltitudeAfter: 2 * aAfter - rp - b.radius
    };
  }

  /* ---------------- rendezvous: Clohessy-Wiltshire ----------------
   * Linearised relative motion about a circular chief orbit with mean
   * motion n. x radial-out, y along-track, z cross-track. Analytic
   * solution of x''-2n y'-3n^2 x=0, y''+2n x'=0, z''+n^2 z=0. */
  function cwRelativeMotion(initial, meanMotion, t) {
    var n = meanMotion, nt = n * t;
    var s = Math.sin(nt), c = Math.cos(nt);
    var x0 = initial.position[0], y0 = initial.position[1], z0 = initial.position[2];
    var vx0 = initial.velocity[0], vy0 = initial.velocity[1], vz0 = initial.velocity[2];
    return {
      position: [
        (4 - 3 * c) * x0 + (s / n) * vx0 + (2 / n) * (1 - c) * vy0,
        6 * (s - nt) * x0 + y0 - (2 / n) * (1 - c) * vx0 + (4 * s - 3 * nt) / n * vy0,
        c * z0 + (s / n) * vz0
      ],
      velocity: [
        3 * n * s * x0 + c * vx0 + 2 * s * vy0,
        6 * n * (c - 1) * x0 - 2 * s * vx0 + (4 * c - 3) * vy0,
        -n * s * z0 + c * vz0
      ]
    };
  }
  // Along-track drift rate for a deputy offset radially by dx with no
  // relative velocity: dy/dt averages -6 n dx * ... per orbit the
  // secular term is -12 pi dx (from the 6(sin nt - nt) x0 term).
  function cwDriftPerOrbit(radialOffset) { return -12 * Math.PI * radialOffset; }

  /* ---------------- Lagrange points (Hill approximation) ----------------
   * Hill radius r_H = a (mu2 / (3 mu1))^(1/3). L1 and L2 sit about one
   * Hill radius from the secondary (toward / away from the primary);
   * L4/L5 form equilateral triangles with the two bodies, so their
   * distance from the secondary equals the separation a. These are
   * approximations, labelled as such; exact collinear points need the
   * quintic solution. */
  function lagrangeDistances(muPrimary, muSecondary, separation) {
    var hill = separation * Math.cbrt(muSecondary / (3 * muPrimary));
    return {
      hillRadius: hill,
      l1FromSecondary: hill, l2FromSecondary: hill,
      l1FromPrimary: separation - hill, l2FromPrimary: separation + hill,
      l4FromSecondary: separation, l5FromSecondary: separation,
      approximation: 'Hill'
    };
  }

  /* ---------------- gravity assist ----------------
   * Hyperbolic flyby: eccentricity e = 1 + rp v_inf^2 / mu, turn angle
   * delta = 2 asin(1/e). The heliocentric velocity change magnitude is
   * at most 2 v_inf sin(delta/2); v_inf magnitude itself is unchanged
   * in the planet frame. */
  function gravityAssist(mu, periapsisRadius, vInfinity) {
    var e = 1 + periapsisRadius * vInfinity * vInfinity / mu;
    var turnAngle = 2 * Math.asin(1 / e);
    return {
      eccentricity: e, turnAngle: turnAngle,
      maxDeltaV: 2 * vInfinity * Math.sin(turnAngle / 2),
      periapsisVelocity: Math.sqrt(vInfinity * vInfinity + 2 * mu / periapsisRadius)
    };
  }

  /* ---------------- launch window ----------------
   * For a Hohmann rendezvous r1 -> r2 the target must lead the
   * departure point by phase = pi - n2 * t_transfer at departure
   * (the spacecraft sweeps pi radians while the target sweeps
   * n2 * t_transfer). Synodic period = 2 pi / |n1 - n2|. */
  function launchWindow(mu, r1, r2) {
    var transfer = hohmannTransfer(mu, r1, r2);
    var n1 = meanMotion(mu, r1), n2 = meanMotion(mu, r2);
    var phase = Math.PI - n2 * transfer.transferTime;
    phase = ((phase % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return {
      phaseAngle: phase,
      transferTime: transfer.transferTime,
      totalDeltaV: transfer.totalDeltaV,
      synodicPeriod: 2 * Math.PI / Math.abs(n1 - n2)
    };
  }

  /* ---------------- escape-craft state (Voyager / New Horizons) ----------------
   * Heliocentric state of a craft on a near-radial escape trajectory,
   * from the same documented reference data the observable scene flies:
   * heliocentric distance at a reference epoch plus a constant radial
   * rate (JPL/NASA mission pages). Direction is ecliptic longitude /
   * latitude in the scene frame (x, z_ecl, -y_ecl) — the same axes
   * keplerAU uses, so this agrees with the rendered position. Velocity
   * is purely radial at the stated rate; the Sun's gravity is not
   * modelled here (beyond 60 AU it changes the rate by <1% over a
   * decade, and the reference rate is itself the measured mean). */
  var AU_YR_MPS = AU / (365.25 * 86400); // 1 AU/yr in m/s (~4740.47)
  function escapeCraftState(refAU, auPerYr, lonDeg, latDeg, refMs, ms) {
    var lon = lonDeg * DEG, lat = latDeg * DEG;
    var dir = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)];
    var years = (ms - refMs) / (365.25 * 86400000);
    var au = refAU + auPerYr * years;
    var speed = auPerYr * AU_YR_MPS;
    return {
      au: au,
      position: vScale(dir, au * AU),
      velocity: vScale(dir, speed),
      speedMps: speed,
      direction: dir
    };
  }

  /* ---------------- relativity ---------------- */
  function betaOf(speed) {
    var beta = Math.abs(speed) / C;
    if (beta >= 1) throw new Error('UniverseSim: speed must be < c');
    return beta;
  }
  // Lorentz factor gamma = 1 / sqrt(1 - beta^2)
  function gamma(speed) {
    var beta = betaOf(speed);
    return 1 / Math.sqrt(1 - beta * beta);
  }
  function gammaFromBeta(beta) {
    if (Math.abs(beta) >= 1) throw new Error('UniverseSim: |beta| must be < 1');
    return 1 / Math.sqrt(1 - beta * beta);
  }
  // Moving clock: proper time elapsed = coordinate time / gamma.
  function properTime(coordinateTime, speed) { return coordinateTime / gamma(speed); }
  function dilatedInterval(properInterval, speed) { return properInterval * gamma(speed); }
  // Length contraction along the direction of motion: L = L0 / gamma.
  function contractedLength(restLength, speed) { return restLength / gamma(speed); }
  /* Longitudinal relativistic Doppler, frequency ratio f'/f for an
   * approaching source sqrt((1+beta)/(1-beta)); receding is its
   * inverse. General angle (theta between observer velocity and the
   * direction to the source): f'/f = 1 / (gamma (1 - beta cos theta)). */
  function dopplerRatio(speed, approaching) {
    var beta = betaOf(speed);
    var ratio = Math.sqrt((1 + beta) / (1 - beta));
    return approaching === false ? 1 / ratio : ratio;
  }
  function dopplerRatioAtAngle(speed, theta) {
    var beta = betaOf(speed);
    return 1 / (gamma(speed) * (1 - beta * Math.cos(theta)));
  }
  /* Relativistic aberration of a photon's propagation direction.
   * Observer moves at beta along +X relative to the frame in which the
   * photon direction (unit vector) is given; Lorentz transform of the
   * photon velocity gives the direction in the observer frame:
   *   u'x = (ux - beta) / (1 - beta ux)
   *   u'perp = uperp / (gamma (1 - beta ux))                        */
  function aberratedDirection(beta, direction) {
    var g = gammaFromBeta(beta);
    var u = vUnit(direction);
    var denom = 1 - beta * u[0];
    return vUnit([(u[0] - beta) / denom, u[1] / (g * denom), u[2] / (g * denom)]);
  }
  // Relativistic kinetic energy (gamma - 1) m c^2.
  function relativisticKineticEnergy(mass, speed) {
    return (gamma(speed) - 1) * mass * C * C;
  }

  return {
    G0: G0, C: C, AU: AU, DEG: DEG, BODIES: BODIES,
    vAdd: vAdd, vSub: vSub, vScale: vScale, vDot: vDot, vCross: vCross,
    vNorm: vNorm, vUnit: vUnit,
    quatNormalize: quatNormalize, quatMultiply: quatMultiply,
    quatConjugate: quatConjugate, quatFromAxisAngle: quatFromAxisAngle,
    quatRotate: quatRotate, quatDerivative: quatDerivative,
    createFixedStepper: createFixedStepper,
    gravityAtAltitude: gravityAtAltitude, surfaceGravity: surfaceGravity,
    gravityAccel: gravityAccel, airDensity: airDensity, airPressureRatio: airPressureRatio,
    ballisticJump: ballisticJump,
    j2Accel: j2Accel, gravityAccelWithJ2: gravityAccelWithJ2,
    j2NodalRegression: j2NodalRegression,
    propellantFlowRate: propellantFlowRate, rocketDeltaV: rocketDeltaV,
    propellantForDeltaV: propellantForDeltaV,
    inertiaBox: inertiaBox, inertiaCylinder: inertiaCylinder, inertiaSphere: inertiaSphere,
    createRigidBody: createRigidBody, stepRigidBody: stepRigidBody,
    cgOffsetTorque: cgOffsetTorque, thrusterTorque: thrusterTorque,
    rcsTorque: rcsTorque, thrustVectorControl: thrustVectorControl,
    aeroForces: aeroForces,
    circularVelocity: circularVelocity, escapeVelocity: escapeVelocity,
    visViva: visViva, orbitalPeriod: orbitalPeriod, meanMotion: meanMotion,
    orbitalElements: orbitalElements, hohmannTransfer: hohmannTransfer,
    planeChangeDeltaV: planeChangeDeltaV, applyManeuverNode: applyManeuverNode,
    propagate: propagate, predictTrajectory: predictTrajectory,
    orbitalDecayEstimate: orbitalDecayEstimate, aerobrakingPass: aerobrakingPass,
    cwRelativeMotion: cwRelativeMotion, cwDriftPerOrbit: cwDriftPerOrbit,
    lagrangeDistances: lagrangeDistances, gravityAssist: gravityAssist,
    launchWindow: launchWindow,
    AU_YR_MPS: AU_YR_MPS, escapeCraftState: escapeCraftState,
    gamma: gamma, gammaFromBeta: gammaFromBeta,
    properTime: properTime, dilatedInterval: dilatedInterval,
    contractedLength: contractedLength,
    dopplerRatio: dopplerRatio, dopplerRatioAtAngle: dopplerRatioAtAngle,
    aberratedDirection: aberratedDirection,
    relativisticKineticEnergy: relativisticKineticEnergy
  };
});
