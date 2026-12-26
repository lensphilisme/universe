


























(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseSim = api;





})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';


  var G0 = 9.80665;
  var C = 299792458;
  var AU = 149597870700;
  var DEG = Math.PI / 180;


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



  Object.keys(BODIES).forEach(function (k) { Object.freeze(BODIES[k]); });
  Object.freeze(BODIES);
  function _finiteVec(v, n) {
    if (!v || v.length !== n) return false;
    for (var i = 0; i < n; i++) if (!Number.isFinite(v[i])) return false;
    return true;
  }
  function _domain(cond, what) {
    if (!cond) throw new RangeError('UniverseSim: ' + what);
  }

  function bodyOf(body) {
    if (typeof body === 'string') {



      var b = Object.prototype.hasOwnProperty.call(BODIES, body)
        ? BODIES[body] : null;
      if (!b) throw new Error('UniverseSim: unknown body "' + body + '"');
      return b;
    }
    if (body && typeof body === 'object') {


      _domain(Number.isFinite(body.radius) && body.radius > 0 &&
              Number.isFinite(body.mu) && body.mu > 0,
              'body object needs finite radius > 0 and mu > 0');
      return body;
    }
    throw new Error('UniverseSim: body must be an id string or a body object');
  }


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
    _domain(_finiteVec(axis, 3) && Number.isFinite(angle),
            'quatFromAxisAngle needs a finite axis and angle');



    if (!(vNorm(axis) > 0)) return [0, 0, 0, 1];
    var n = vNorm(axis), inv = n > 0 ? 1 / n : 0, s = Math.sin(angle / 2);
    var u0 = n > 0 ? axis[0] * inv : 0, u1 = n > 0 ? axis[1] * inv : 0,
        u2 = n > 0 ? axis[2] * inv : 0;
    return [u0 * s, u1 * s, u2 * s, Math.cos(angle / 2)];
  }



  function quatRotate(q, v) {
    var u0 = q[0], u1 = q[1], u2 = q[2];
    var t0 = (u1 * v[2] - u2 * v[1]) * 2,
        t1 = (u2 * v[0] - u0 * v[2]) * 2,
        t2 = (u0 * v[1] - u1 * v[0]) * 2;
    return [
      v[0] + (t0 * q[3] + (u1 * t2 - u2 * t1)),
      v[1] + (t1 * q[3] + (u2 * t0 - u0 * t2)),
      v[2] + (t2 * q[3] + (u0 * t1 - u1 * t0))
    ];
  }



  function quatDerivative(q, omega) {
    var p0 = q[3] * omega[0] + q[0] * 0 + q[1] * omega[2] - q[2] * omega[1];
    var p1 = q[3] * omega[1] - q[0] * omega[2] + q[1] * 0 + q[2] * omega[0];
    var p2 = q[3] * omega[2] + q[0] * omega[1] - q[1] * omega[0] + q[2] * 0;
    var p3 = q[3] * 0 - q[0] * omega[0] - q[1] * omega[1] - q[2] * omega[2];
    return [p0 * 0.5, p1 * 0.5, p2 * 0.5, p3 * 0.5];
  }







  function createFixedStepper(options) {
    options = options || {};
    var dt = options.dt !== undefined ? options.dt
      : (options.stepHz ? 1 / options.stepHz : 1 / 60);




    if (!(dt > 0) || !Number.isFinite(dt))
      throw new Error('UniverseSim: fixed dt must be finite and > 0');
    var maxSteps = Number.isFinite(options.maxSteps)
      ? Math.max(1, Math.min(1000000, Math.floor(options.maxSteps)))
      : 240;
    var onStep = options.onStep || function () {};
    var accumulator = 0, totalSteps = 0, simTime = 0, droppedTime = 0;
    return {
      dt: dt,
      advance: function (frameDt) {


        if (!(frameDt > 0) || !Number.isFinite(frameDt))
          return { steps: 0, alpha: accumulator / dt, dropped: 0 };
        accumulator += frameDt;
        var steps = 0, dropped = 0;
        while (accumulator >= dt && steps < maxSteps) {
          onStep(dt, simTime);
          simTime += dt;
          accumulator -= dt;
          steps++; totalSteps++;
        }
        if (accumulator >= dt) {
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



  function gravityAtAltitude(body, altitude) {
    var b = bodyOf(body);


    var r = b.radius + Math.max(0, altitude == null ? 0 : altitude);
    return b.mu / (r * r);
  }
  function surfaceGravity(body) { return gravityAtAltitude(body, 0); }

  function gravityAccel(position, mu) {
    _domain(_finiteVec(position, 3) && Number.isFinite(mu) && mu > 0,
            'gravityAccel needs a finite position and mu > 0');
    var r = vNorm(position);
    if (!(r > 0)) return [0, 0, 0];
    return vScale(position, -mu / (r * r * r));
  }








  var EARTH_DENSITY_US76 = [[0,1.225],[10000,.4135],[20000,.08891],[30000,.01841],[40000,.003996],[50000,.001027],[60000,.0003097],[70000,.00008283],[80000,.00001846],[90000,.000003416],[100000,5.604e-7],[120000,2.222e-8],[150000,2.076e-9],[200000,2.541e-10],[300000,1.916e-11],[400000,2.803e-12],[600000,1.137e-13],[1000000,3.019e-15]];
  var EARTH_PRESSURE_RATIO = [[0,1],[10000,.2615],[20000,.05403],[30000,.01170],[40000,.002871],[50000,.0007976],[60000,.0002196],[70000,.00005215],[80000,.00001052],[90000,.000001832],[100000,3.201e-7],[120000,2.538e-8]];
  function logTable(table, h) {
    h = Math.max(0, h == null ? 0 : h);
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
    return b.rho0 * Math.exp(-Math.max(0, altitude == null ? 0 : altitude) / b.scaleHeight);
  }


  function airPressureRatio(body, altitude) {
    var b = bodyOf(body);
    if (!b.rho0) return 0;
    if (b === BODIES.earth) return Math.min(1, logTable(EARTH_PRESSURE_RATIO, altitude));
    return Math.exp(-Math.max(0, altitude == null ? 0 : altitude) / b.scaleHeight);
  }


  function ballisticJump(body, takeoffSpeed) {
    _domain(Number.isFinite(takeoffSpeed) && takeoffSpeed >= 0,
            'ballisticJump takeoff speed must be finite and >= 0');
    var g = surfaceGravity(body);
    return { g: g, height: takeoffSpeed * takeoffSpeed / (2 * g), hangTime: 2 * takeoffSpeed / g };
  }





  function j2Accel(position, mu, radius, j2) {
    _domain(_finiteVec(position, 3) && Number.isFinite(mu) && mu > 0 &&
            Number.isFinite(radius) && radius > 0 && Number.isFinite(j2),
            'j2Accel needs finite position/mu/radius/j2');
    var x = position[0], y = position[1], z = position[2];
    var r2 = x * x + y * y + z * z, r = Math.sqrt(r2);
    if (!(r > 0) || !j2) return [0, 0, 0];
    var f = -1.5 * j2 * mu * radius * radius / Math.pow(r, 5);
    var zr2 = z * z / r2;
    return [f * x * (1 - 5 * zr2), f * y * (1 - 5 * zr2), f * z * (3 - 5 * zr2)];
  }
  function gravityAccelWithJ2(position, body) {
    var b = bodyOf(body);

    var g = gravityAccel(position, b.mu), j = j2Accel(position, b.mu, b.radius, b.j2 || 0);
    return [g[0] + j[0], g[1] + j[1], g[2] + j[2]];
  }


  function j2NodalRegression(body, a, e, inclination) {
    _domain(Number.isFinite(a) && a > 0 && Number.isFinite(e) &&
            e >= 0 && e < 1 && Number.isFinite(inclination),
            'j2NodalRegression needs a > 0 and 0 <= e < 1');
    var b = bodyOf(body);
    var p = a * (1 - e * e), n = Math.sqrt(b.mu / (a * a * a));
    return -1.5 * (b.j2 || 0) * Math.pow(b.radius / p, 2) * n * Math.cos(inclination);
  }



  function propellantFlowRate(thrust, isp) {
    if (!(isp > 0) || !Number.isFinite(isp) || !Number.isFinite(thrust))
      throw new Error('UniverseSim: Isp must be finite and > 0, thrust finite');
    return Math.abs(thrust) / (isp * G0);
  }

  function propellantForDeltaV(isp, initialMass, deltaV) {
    _domain(Number.isFinite(isp) && isp > 0 && Number.isFinite(initialMass) &&
            initialMass >= 0 && Number.isFinite(deltaV),
            'propellantForDeltaV needs Isp > 0, mass >= 0, finite dv');
    return initialMass * (1 - Math.exp(-Math.abs(deltaV) / (isp * G0)));
  }


  function inertiaBox(mass, size) {
    _domain(Number.isFinite(mass) && mass >= 0 && _finiteVec(size, 3) &&
            size[0] >= 0 && size[1] >= 0 && size[2] >= 0,
            'inertiaBox needs mass/size >= 0');
    var x = size[0], y = size[1], z = size[2], k = mass / 12;
    return [k * (y * y + z * z), k * (x * x + z * z), k * (x * x + y * y)];
  }
  function inertiaCylinder(mass, radius, height) {
    _domain(Number.isFinite(mass) && mass >= 0 && Number.isFinite(radius) &&
            radius >= 0 && Number.isFinite(height) && height >= 0,
            'inertiaCylinder needs mass/radius/height >= 0');
    var iz = 0.5 * mass * radius * radius;
    var ix = mass * (3 * radius * radius + height * height) / 12;
    return [ix, ix, iz];
  }
  function inertiaSphere(mass, radius) {
    _domain(Number.isFinite(mass) && mass >= 0 && Number.isFinite(radius) &&
            radius >= 0, 'inertiaSphere needs mass/radius >= 0');
    var i = 0.4 * mass * radius * radius;
    return [i, i, i];
  }











  function createRigidBody(options) {
    options = options || {};
    var dryMass = options.dryMass != null ? options.dryMass : (options.mass || 1000);
    var propellantMass = options.propellantMass || 0;


    _domain(Number.isFinite(dryMass) && dryMass > 0 &&
            Number.isFinite(propellantMass) && propellantMass >= 0,
            'createRigidBody needs dryMass > 0 and propellantMass >= 0');
    ['position','velocity','angularVelocity','cgOffset'].forEach(function (k) {
      if (options[k] != null) _domain(_finiteVec(options[k], 3),
        'createRigidBody ' + k + ' must be a finite 3-vector');
    });
    if (options.quaternion != null) _domain(_finiteVec(options.quaternion, 4),
      'createRigidBody quaternion must be a finite 4-vector');
    if (options.inertia != null) _domain(_finiteVec(options.inertia, 3) &&
      options.inertia[0] > 0 && options.inertia[1] > 0 && options.inertia[2] > 0,
      'createRigidBody inertia must be finite and > 0 per axis');
    return {
      position: (options.position || [0, 0, 0]).slice(),
      velocity: (options.velocity || [0, 0, 0]).slice(),
      quaternion: quatNormalize(options.quaternion || [0, 0, 0, 1]),
      angularVelocity: (options.angularVelocity || [0, 0, 0]).slice(),
      dryMass: dryMass,
      propellantMass: propellantMass,
      mass: dryMass + propellantMass,
      inertia: (options.inertia || inertiaBox(dryMass + propellantMass, options.size || [2, 2, 2])).slice(),
      cgOffset: (options.cgOffset || [0, 0, 0]).slice(),
      time: 0,
      lastAccel: [0, 0, 0],
      lastAngularAccel: [0, 0, 0]
    };
  }




  function cgOffsetTorque(forceBody, cgOffset, applicationPointBody) {

    var px = applicationPointBody ? applicationPointBody[0] : 0,
        py = applicationPointBody ? applicationPointBody[1] : 0,
        pz = applicationPointBody ? applicationPointBody[2] : 0;
    var cx = cgOffset ? cgOffset[0] : 0, cy = cgOffset ? cgOffset[1] : 0,
        cz = cgOffset ? cgOffset[2] : 0;
    var dx = px - cx, dy = py - cy, dz = pz - cz;
    return [dy * forceBody[2] - dz * forceBody[1],
            dz * forceBody[0] - dx * forceBody[2],
            dx * forceBody[1] - dy * forceBody[0]];
  }

  function thrusterTorque(positionBody, forceBody, cgOffset) {
    return cgOffsetTorque(forceBody, cgOffset, positionBody);
  }



  function rcsTorque(desiredTorque, maxTorque) {
    _domain(_finiteVec(desiredTorque, 3) &&
            (Array.isArray(maxTorque) ? _finiteVec(maxTorque, 3)
                                      : Number.isFinite(maxTorque)),
            'rcsTorque needs finite desired/max torque');
    if (Array.isArray(maxTorque))
      maxTorque = [Math.abs(maxTorque[0]), Math.abs(maxTorque[1]), Math.abs(maxTorque[2])];
    else maxTorque = Math.abs(maxTorque);

    var isArr = Array.isArray(maxTorque);
    var m0 = isArr ? maxTorque[0] : maxTorque,
        m1 = isArr ? maxTorque[1] : maxTorque,
        m2 = isArr ? maxTorque[2] : maxTorque;
    var a0 = Math.max(-m0, Math.min(m0, desiredTorque[0])),
        a1 = Math.max(-m1, Math.min(m1, desiredTorque[1])),
        a2 = Math.max(-m2, Math.min(m2, desiredTorque[2]));
    return { torque: [a0, a1, a2],
             saturated: a0 !== desiredTorque[0] || a1 !== desiredTorque[1] ||
                        a2 !== desiredTorque[2] };
  }



  function thrustVectorControl(options) {
    options = options || {};
    _domain(options.thrust == null || Number.isFinite(options.thrust),
            'thrustVectorControl thrust must be finite');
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











  var _rbY = new Array(14), _rbY2 = new Array(14), _rbY3 = new Array(14),
      _rbY4 = new Array(14), _rbK1 = new Array(14), _rbK2 = new Array(14),
      _rbK3 = new Array(14), _rbK4 = new Array(14), _rbOut = new Array(14);
  var _rbG = [0, 0, 0], _rbFw = [0, 0, 0], _rbFb = [0, 0, 0],
      _rbTb = [0, 0, 0], _rbI = null, _rbDry = 0, _rbMdot = 0;




  function _rbDerivative(state, out) {
    var qn = Math.hypot(state[6], state[7], state[8], state[9]);
    var q0, q1, q2, q3;
    if (qn > 0) { q0 = state[6] / qn; q1 = state[7] / qn; q2 = state[8] / qn; q3 = state[9] / qn; }
    else { q0 = 0; q1 = 0; q2 = 0; q3 = 1; }
    var w0 = state[10], w1 = state[11], w2 = state[12];
    var mass = Math.max(_rbDry, state[13]);
    var fb0 = _rbFb[0], fb1 = _rbFb[1], fb2 = _rbFb[2];
    var t0 = (q1 * fb2 - q2 * fb1) * 2,
        t1 = (q2 * fb0 - q0 * fb2) * 2,
        t2 = (q0 * fb1 - q1 * fb0) * 2;
    var f0 = _rbFw[0] + (fb0 + (t0 * q3 + (q1 * t2 - q2 * t1))),
        f1 = _rbFw[1] + (fb1 + (t1 * q3 + (q2 * t0 - q0 * t2))),
        f2 = _rbFw[2] + (fb2 + (t2 * q3 + (q0 * t1 - q1 * t0)));
    var invMass = 1 / mass;
    var I = _rbI;
    var iw0 = I[0] * w0, iw1 = I[1] * w1, iw2 = I[2] * w2;
    out[0] = state[3]; out[1] = state[4]; out[2] = state[5];
    out[3] = _rbG[0] + f0 * invMass;
    out[4] = _rbG[1] + f1 * invMass;
    out[5] = _rbG[2] + f2 * invMass;
    out[6] = (q3 * w0 + q0 * 0 + q1 * w2 - q2 * w1) * 0.5;
    out[7] = (q3 * w1 - q0 * w2 + q1 * 0 + q2 * w0) * 0.5;
    out[8] = (q3 * w2 + q0 * w1 - q1 * w0 + q2 * 0) * 0.5;
    out[9] = (q3 * 0 - q0 * w0 - q1 * w1 - q2 * w2) * 0.5;
    out[10] = (_rbTb[0] - (w1 * iw2 - w2 * iw1)) / I[0];
    out[11] = (_rbTb[1] - (w2 * iw0 - w0 * iw2)) / I[1];
    out[12] = (_rbTb[2] - (w0 * iw1 - w1 * iw0)) / I[2];
    out[13] = -_rbMdot;
  }
  function stepRigidBody(body, dt, input) {
    input = input || {};
    if (!body || !(dt > 0) || !Number.isFinite(dt)) return body;
    if (!_finiteVec(body.position, 3) || !_finiteVec(body.velocity, 3) ||
        !_finiteVec(body.quaternion, 4) || !_finiteVec(body.angularVelocity, 3) ||
        !_finiteVec(body.inertia, 3) || !(body.inertia[0] > 0) ||
        !(body.inertia[1] > 0) || !(body.inertia[2] > 0) ||
        !Number.isFinite(body.dryMass) || !(body.dryMass > 0) ||
        !Number.isFinite(body.propellantMass) || body.propellantMass < 0 ||
        !Number.isFinite(body.mass))
      throw new RangeError('UniverseSim.stepRigidBody: finite body state, inertia > 0, dryMass > 0 required');
    var gravity = input.gravityAccel || null;
    var g0 = gravity ? gravity[0] : 0, g1 = gravity ? gravity[1] : 0,
        g2 = gravity ? gravity[2] : 0;
    var fw = input.forceWorld || null;
    var fw0 = fw ? fw[0] : 0, fw1 = fw ? fw[1] : 0, fw2 = fw ? fw[2] : 0;
    var fb = input.forceBody || null;
    var fb0 = fb ? fb[0] : 0, fb1 = fb ? fb[1] : 0, fb2 = fb ? fb[2] : 0;
    var tb = input.torqueBody || null;
    var tb0 = tb ? tb[0] : 0, tb1 = tb ? tb[1] : 0, tb2 = tb ? tb[2] : 0;


    var thrustForceBody = input.thrustForceBody || null;
    var mdot = 0;
    if (thrustForceBody) {
      var thrustN = input.thrust != null ? Math.abs(input.thrust) : vNorm(thrustForceBody);
      if (input.isp) mdot = propellantFlowRate(thrustN, input.isp);
      var available = mdot > 0 ? Math.min(1, body.propellantMass / (mdot * dt)) : (body.propellantMass > 0 ? 1 : 0);
      if (!input.isp && body.propellantMass <= 0) available = 0;
      var sc0 = thrustForceBody[0] * available,
          sc1 = thrustForceBody[1] * available,
          sc2 = thrustForceBody[2] * available;
      fb0 = fb0 + sc0; fb1 = fb1 + sc1; fb2 = fb2 + sc2;
      if (input.thrustPointBody) {
        var tp = input.thrustPointBody, cg = body.cgOffset;
        var dx = tp[0] - (cg ? cg[0] : 0), dy = tp[1] - (cg ? cg[1] : 0),
            dz = tp[2] - (cg ? cg[2] : 0);
        tb0 = tb0 + (dy * sc2 - dz * sc1);
        tb1 = tb1 + (dz * sc0 - dx * sc2);
        tb2 = tb2 + (dx * sc1 - dy * sc0);
      }
      mdot *= available;
    }
    if (input.applicationPointBody && input.forceBody) {
      var ap = input.applicationPointBody, cg2 = body.cgOffset, af = input.forceBody;
      var ax = ap[0] - (cg2 ? cg2[0] : 0), ay = ap[1] - (cg2 ? cg2[1] : 0),
          az = ap[2] - (cg2 ? cg2[2] : 0);
      tb0 = tb0 + (ay * af[2] - az * af[1]);
      tb1 = tb1 + (az * af[0] - ax * af[2]);
      tb2 = tb2 + (ax * af[1] - ay * af[0]);
    }

    _rbG[0] = g0; _rbG[1] = g1; _rbG[2] = g2;
    _rbFw[0] = fw0; _rbFw[1] = fw1; _rbFw[2] = fw2;
    _rbFb[0] = fb0; _rbFb[1] = fb1; _rbFb[2] = fb2;
    _rbTb[0] = tb0; _rbTb[1] = tb1; _rbTb[2] = tb2;
    _rbI = body.inertia; _rbDry = body.dryMass; _rbMdot = mdot;
    var y = _rbY, y2 = _rbY2, y3 = _rbY3, y4 = _rbY4, out = _rbOut;
    var k1 = _rbK1, k2 = _rbK2, k3 = _rbK3, k4 = _rbK4;
    y[0] = body.position[0]; y[1] = body.position[1]; y[2] = body.position[2];
    y[3] = body.velocity[0]; y[4] = body.velocity[1]; y[5] = body.velocity[2];
    y[6] = body.quaternion[0]; y[7] = body.quaternion[1];
    y[8] = body.quaternion[2]; y[9] = body.quaternion[3];
    y[10] = body.angularVelocity[0]; y[11] = body.angularVelocity[1];
    y[12] = body.angularVelocity[2]; y[13] = body.mass;
    _rbDerivative(y, k1);
    for (var i = 0; i < 14; i++) y2[i] = y[i] + k1[i] * dt / 2;
    _rbDerivative(y2, k2);
    for (i = 0; i < 14; i++) y3[i] = y[i] + k2[i] * dt / 2;
    _rbDerivative(y3, k3);
    for (i = 0; i < 14; i++) y4[i] = y[i] + k3[i] * dt;
    _rbDerivative(y4, k4);
    for (i = 0; i < 14; i++)
      out[i] = y[i] + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);

    body.position = [out[0], out[1], out[2]];
    body.velocity = [out[3], out[4], out[5]];
    var qn2 = Math.hypot(out[6], out[7], out[8], out[9]);
    body.quaternion = qn2 > 0
      ? [out[6] / qn2, out[7] / qn2, out[8] / qn2, out[9] / qn2]
      : [0, 0, 0, 1];
    body.angularVelocity = [out[10], out[11], out[12]];
    var burned = Math.min(body.propellantMass, mdot * dt);
    body.propellantMass -= burned;
    body.mass = body.dryMass + body.propellantMass;
    body.time += dt;
    body.lastAccel = [k1[3], k1[4], k1[5]];
    body.lastAngularAccel = [k1[10], k1[11], k1[12]];
    return body;
  }











  function aeroForces(options) {
    options = options || {};
    if (options.density != null)
      _domain(Number.isFinite(options.density) && options.density >= 0,
              'aeroForces density must be finite and >= 0');
    if (options.referenceArea != null)
      _domain(Number.isFinite(options.referenceArea) && options.referenceArea >= 0,
              'aeroForces referenceArea must be finite and >= 0');
    ['cl0','clAlpha','csBeta','cd','cd0','inducedDragFactor'].forEach(function (k) {
      if (options[k] != null) _domain(Number.isFinite(options[k]),
        'aeroForces ' + k + ' must be finite');
    });
    if (options.velocityBody != null)
      _domain(_finiteVec(options.velocityBody, 3), 'aeroForces velocityBody finite');
    if (options.velocityWorld != null)
      _domain(_finiteVec(options.velocityWorld, 3), 'aeroForces velocityWorld finite');
    var b = options.body ? bodyOf(options.body) : null;
    var altitude = options.altitude || 0;
    var rho = options.density != null ? options.density : (b ? airDensity(b, altitude) : 0);
    var velocityBody = options.velocityBody, vb0, vb1, vb2;
    if (!velocityBody && options.velocityWorld) {


      var qq = options.quaternion || null;
      var qn = qq ? Math.hypot(qq[0], qq[1], qq[2], qq[3]) : 1;
      var q0, q1, q2, q3;
      if (qq && qn > 0) { q0 = -qq[0] / qn; q1 = -qq[1] / qn; q2 = -qq[2] / qn; q3 = qq[3] / qn; }
      else if (qq) { q0 = 0; q1 = 0; q2 = 0; q3 = 1; }
      else { q0 = 0; q1 = 0; q2 = 0; q3 = 1; }
      var wind = options.windWorld || null, vw = options.velocityWorld;
      var rv0 = vw[0] - (wind ? wind[0] : 0), rv1 = vw[1] - (wind ? wind[1] : 0),
          rv2 = vw[2] - (wind ? wind[2] : 0);
      var at0 = (q1 * rv2 - q2 * rv1) * 2, at1 = (q2 * rv0 - q0 * rv2) * 2,
          at2 = (q0 * rv1 - q1 * rv0) * 2;
      vb0 = rv0 + (at0 * q3 + (q1 * at2 - q2 * at1));
      vb1 = rv1 + (at1 * q3 + (q2 * at0 - q0 * at2));
      vb2 = rv2 + (at2 * q3 + (q0 * at1 - q1 * at0));
    } else if (velocityBody) {
      vb0 = velocityBody[0]; vb1 = velocityBody[1]; vb2 = velocityBody[2];
    } else { vb0 = 0; vb1 = 0; vb2 = 0; }
    var speed = Math.hypot(vb0, vb1, vb2);
    var area = options.referenceArea || 1;
    var qDyn = 0.5 * rho * speed * speed;
    var alpha = speed > 0 ? Math.atan2(-vb2, vb0) : 0;
    var beta = speed > 0 ? Math.asin(Math.max(-1, Math.min(1, vb1 / speed))) : 0;
    var cl = (options.cl0 || 0) + (options.clAlpha != null ? options.clAlpha : 0) * alpha;
    var cs = (options.csBeta != null ? options.csBeta : 0) * beta;
    var cd = options.cd != null ? options.cd
      : (options.cd0 != null ? options.cd0 : 0) + (options.inducedDragFactor || 0) * cl * cl;
    if (speed === 0 || rho === 0) {
      return { density: rho, dynamicPressure: qDyn, speed: speed, alpha: alpha, beta: beta,
               cd: cd, cl: cl, cs: cs, drag: 0, lift: 0, sideForce: 0, forceBody: [0, 0, 0] };
    }




    var invSpeed = 1 / speed;
    var vh0 = vb0 * invSpeed, vh1 = vb1 * invSpeed, vh2 = vb2 * invSpeed;
    var dotZ = 0 * vh0 + 0 * vh1 + 1 * vh2;
    var dz0 = 0 - vh0 * dotZ, dz1 = 0 - vh1 * dotZ, dz2 = 1 - vh2 * dotZ;
    var nz = Math.hypot(dz0, dz1, dz2), iz = nz > 1e-12 ? 1 / nz : 0;
    var pz0 = nz > 1e-12 ? dz0 * iz : 0, pz1 = nz > 1e-12 ? dz1 * iz : 0,
        pz2 = nz > 1e-12 ? dz2 * iz : 0;
    var dotY = 0 * vh0 + 1 * vh1 + 0 * vh2;
    var dy0 = 0 - vh0 * dotY, dy1 = 1 - vh1 * dotY, dy2 = 0 - vh2 * dotY;
    var ny = Math.hypot(dy0, dy1, dy2), iy = ny > 1e-12 ? 1 / ny : 0;
    var py0 = ny > 1e-12 ? dy0 * iy : 0, py1 = ny > 1e-12 ? dy1 * iy : 0,
        py2 = ny > 1e-12 ? dy2 * iy : 0;
    var drag = qDyn * area * cd, lift = qDyn * area * cl, side = qDyn * area * cs;
    var forceBody = [
      vh0 * -drag + (pz0 * lift + py0 * side),
      vh1 * -drag + (pz1 * lift + py1 * side),
      vh2 * -drag + (pz2 * lift + py2 * side)
    ];
    return { density: rho, dynamicPressure: qDyn, speed: speed, alpha: alpha, beta: beta,
             cd: cd, cl: cl, cs: cs, drag: drag, lift: lift, sideForce: side, forceBody: forceBody };
  }






  function _muR(mu, r, what) {
    _domain(Number.isFinite(mu) && mu > 0 && Number.isFinite(r) && r > 0,
            what + ' needs mu > 0 and r > 0');
  }
  function circularVelocity(mu, r) { _muR(mu, r, 'circularVelocity'); return Math.sqrt(mu / r); }
  function escapeVelocity(mu, r) { _muR(mu, r, 'escapeVelocity'); return Math.sqrt(2 * mu / r); }

  function visViva(mu, r, a) {
    _muR(mu, r, 'visViva');
    _domain(Number.isFinite(a) && a !== 0, 'visViva needs finite a != 0');
    return Math.sqrt(Math.max(0, mu * (2 / r - 1 / a)));
  }

  function orbitalPeriod(mu, a) { _muR(mu, a, 'orbitalPeriod'); return 2 * Math.PI * Math.sqrt(Math.pow(a, 3) / mu); }
  function meanMotion(mu, a) { _muR(mu, a, 'meanMotion'); return Math.sqrt(mu / Math.pow(a, 3)); }






  function orbitalElements(position, velocity, mu, bodyRadius) {
    _domain(_finiteVec(position, 3) && _finiteVec(velocity, 3) &&
            Number.isFinite(mu) && mu > 0 && vNorm(position) > 0 &&
            (bodyRadius == null || (Number.isFinite(bodyRadius) && bodyRadius >= 0)),
            'orbitalElements needs a finite state, mu > 0, r > 0');
    var r = vNorm(position), v2 = vDot(velocity, velocity);


    var h = [position[1] * velocity[2] - position[2] * velocity[1],
             position[2] * velocity[0] - position[0] * velocity[2],
             position[0] * velocity[1] - position[1] * velocity[0]];
    var hNorm = vNorm(h);
    var invMu = 1 / mu, invR = 1 / r;
    var eVec = [(velocity[1] * h[2] - velocity[2] * h[1]) * invMu - position[0] * invR,
                (velocity[2] * h[0] - velocity[0] * h[2]) * invMu - position[1] * invR,
                (velocity[0] * h[1] - velocity[1] * h[0]) * invMu - position[2] * invR];
    var e = vNorm(eVec);
    var energy = v2 / 2 - mu / r;
    var a = energy !== 0 ? -mu / (2 * energy) : Infinity;
    var inclination = hNorm > 0 ? Math.acos(Math.max(-1, Math.min(1, h[2] / hNorm))) : 0;
    var node0 = -h[1], node1 = h[0], nodeNorm = Math.hypot(node0, node1, 0);
    var raan = 0, argPeriapsis = 0, trueAnomaly = 0;
    if (nodeNorm > 1e-12) {
      raan = Math.acos(Math.max(-1, Math.min(1, node0 / nodeNorm)));
      if (node1 < 0) raan = 2 * Math.PI - raan;
    }
    if (e > 1e-10) {
      if (nodeNorm > 1e-12) {
        argPeriapsis = Math.acos(Math.max(-1, Math.min(1, (node0 * eVec[0] + node1 * eVec[1] + 0 * eVec[2]) / (nodeNorm * e))));
        if (eVec[2] < 0) argPeriapsis = 2 * Math.PI - argPeriapsis;
      }
      trueAnomaly = Math.acos(Math.max(-1, Math.min(1, vDot(eVec, position) / (e * r))));
      if (vDot(position, velocity) < 0) trueAnomaly = 2 * Math.PI - trueAnomaly;
    } else if (nodeNorm > 1e-12) {
      trueAnomaly = Math.acos(Math.max(-1, Math.min(1, (node0 * position[0] + node1 * position[1] + 0 * position[2]) / (nodeNorm * r))));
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




  function hohmannTransfer(mu, r1, r2) {
    _muR(mu, r1, 'hohmannTransfer'); _muR(mu, r2, 'hohmannTransfer');
    var at = (r1 + r2) / 2;
    var dv1 = visViva(mu, r1, at) - circularVelocity(mu, r1);
    var dv2 = circularVelocity(mu, r2) - visViva(mu, r2, at);
    return {
      aTransfer: at, dv1: dv1, dv2: dv2,
      totalDeltaV: Math.abs(dv1) + Math.abs(dv2),
      transferTime: Math.PI * Math.sqrt(Math.pow(at, 3) / mu)
    };
  }

  function planeChangeDeltaV(speed, deltaInclination) {
    _domain(Number.isFinite(speed) && Number.isFinite(deltaInclination),
            'planeChangeDeltaV needs finite speed/inclination');
    return 2 * Math.abs(speed) * Math.sin(Math.abs(deltaInclination) / 2);
  }







  var _rkY = new Array(6), _rkY2 = new Array(6), _rkY3 = new Array(6),
      _rkY4 = new Array(6), _rkK1 = new Array(6), _rkK2 = new Array(6),
      _rkK3 = new Array(6), _rkK4 = new Array(6);
  function propagate(state, mu, duration, dt, options) {
    options = options || {};
    return _propagateCore(state, mu, duration, dt,
                          options.body, options.j2, options.samples);
  }
  function _propagateCore(state, mu, duration, dt, bodyOpt, j2Opt, samplesOpt) {






    if (!state || !state.position || !state.velocity ||
        !Number.isFinite(state.position[0]) ||
        !Number.isFinite(state.position[1]) ||
        !Number.isFinite(state.position[2]) ||
        !Number.isFinite(state.velocity[0]) ||
        !Number.isFinite(state.velocity[1]) ||
        !Number.isFinite(state.velocity[2]) ||
        !Number.isFinite(mu) || !(mu > 0) || !Number.isFinite(duration))
      throw new RangeError('UniverseSim.propagate: finite state, mu and duration required');
    var step = (Number.isFinite(dt) && dt > 0)
      ? dt : Math.max(1, Math.abs(duration) / 1000);
    var steps = Math.max(1, Math.ceil(Math.abs(duration) / step));
    if (steps > 1000000) steps = 1000000;
    var h = duration / steps;
    var body = bodyOpt ? bodyOf(bodyOpt) : null;
    var useJ2 = !!(body && j2Opt);
    var j2Radius = useJ2 ? body.radius : 0, j2Val = useJ2 ? (body.j2 || 0) : 0;

    function deriv(y, out) {
      var x = y[0], yy = y[1], z = y[2];
      var rn = Math.hypot(x, yy, z);
      var a0, a1, a2;
      if (!(rn > 0)) { a0 = 0; a1 = 0; a2 = 0; }
      else {
        var gs = -mu / (rn * rn * rn);
        a0 = x * gs; a1 = yy * gs; a2 = z * gs;
      }
      if (useJ2) {
        var r2 = x * x + yy * yy + z * z, r = Math.sqrt(r2);
        if ((r > 0) && j2Val) {
          var f = -1.5 * j2Val * mu * j2Radius * j2Radius / Math.pow(r, 5);
          var zr2 = z * z / r2;
          a0 = a0 + f * x * (1 - 5 * zr2);
          a1 = a1 + f * yy * (1 - 5 * zr2);
          a2 = a2 + f * z * (3 - 5 * zr2);
        }
      }
      out[0] = y[3]; out[1] = y[4]; out[2] = y[5];
      out[3] = a0; out[4] = a1; out[5] = a2;
    }
    var y = _rkY, y2 = _rkY2, y3 = _rkY3, y4 = _rkY4;
    var k1 = _rkK1, k2 = _rkK2, k3 = _rkK3, k4 = _rkK4;
    y[0] = state.position[0]; y[1] = state.position[1]; y[2] = state.position[2];
    y[3] = state.velocity[0]; y[4] = state.velocity[1]; y[5] = state.velocity[2];


    var wantSamples = Number.isFinite(samplesOpt)
      ? Math.max(0, Math.min(100000, Math.floor(samplesOpt))) : 0;
    var samples = wantSamples ? [{ t: 0, position: [y[0], y[1], y[2]], velocity: [y[3], y[4], y[5]] }] : null;
    var sampleEvery = samples ? Math.max(1, Math.floor(steps / wantSamples)) : 0;
    for (var i = 1; i <= steps; i++) {
      deriv(y, k1);
      for (var j = 0; j < 6; j++) y2[j] = y[j] + k1[j] * h / 2;
      deriv(y2, k2);
      for (j = 0; j < 6; j++) y3[j] = y[j] + k2[j] * h / 2;
      deriv(y3, k3);
      for (j = 0; j < 6; j++) y4[j] = y[j] + k3[j] * h;
      deriv(y4, k4);
      for (j = 0; j < 6; j++)
        y[j] = y[j] + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
      if (samples && (i % sampleEvery === 0 || i === steps)) {
        samples.push({ t: i * h, position: [y[0], y[1], y[2]], velocity: [y[3], y[4], y[5]] });
      }
    }
    var result = { position: [y[0], y[1], y[2]], velocity: [y[3], y[4], y[5]], time: duration, steps: steps, dt: h };
    if (samples) result.samples = samples;
    return result;
  }

  function predictTrajectory(state, mu, duration, points, options) {



    var pts = Number.isFinite(points)
      ? Math.max(1, Math.min(100000, Math.floor(points))) : 100;
    var dt = (options && Number.isFinite(options.dt) && options.dt > 0)
      ? options.dt : Math.abs(duration) / Math.max(100, pts * 10);
    return _propagateCore(state, mu, duration, dt,
                          options && options.body, options && options.j2,
                          pts).samples;
  }








  function orbitalDecayEstimate(options) {
    options = options || {};


    if (!Number.isFinite(options.altitude) ||
        !Number.isFinite(options.cd) || !Number.isFinite(options.area) ||
        !(options.mass > 0) || !Number.isFinite(options.mass) ||
        (options.endAltitude != null &&
         !Number.isFinite(options.endAltitude)))
      throw new RangeError('UniverseSim.orbitalDecayEstimate: finite altitude/cd/area and mass > 0 required');
    var b = bodyOf(options.body || 'earth');
    var altitude = options.altitude;
    var ballistic = options.cd * options.area / options.mass;
    function decayRate(h) {
      var a = b.radius + h;
      return -airDensity(b, h) * ballistic * Math.sqrt(b.mu * a);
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
      decayRate: rate,
      decayPerDay: rate * 86400,
      lifetimeSeconds: lifetime,
      ballisticCoefficient: 1 / ballistic,
      endAltitude: endAltitude
    };
  }






  function aerobrakingPass(options) {
    options = options || {};



    if (!Number.isFinite(options.periapsisAltitude) ||
        !Number.isFinite(options.cd) || !Number.isFinite(options.area) ||
        !(options.mass > 0) || !Number.isFinite(options.mass) ||
        (options.apoapsisAltitude != null &&
         !Number.isFinite(options.apoapsisAltitude)) ||
        (options.semiMajorAxis != null &&
         !Number.isFinite(options.semiMajorAxis)))
      throw new RangeError('UniverseSim.aerobrakingPass: finite periapsis/cd/area and mass > 0 required');
    var b = bodyOf(options.body || 'earth');
    var periapsisAltitude = options.periapsisAltitude;
    var rp = b.radius + periapsisAltitude;
    var a = options.semiMajorAxis || (rp + (b.radius + (options.apoapsisAltitude || periapsisAltitude))) / 2;
    if (!(rp > 0) || !(a > 0))
      throw new RangeError('UniverseSim.aerobrakingPass: periapsis and semi-major axis must be positive');
    var vp = visViva(b.mu, rp, a);
    var ballistic = options.cd * options.area / options.mass;


    var y = _rkY, y2 = _rkY2, y3 = _rkY3, y4 = _rkY4;
    var k1 = _rkK1, k2 = _rkK2, k3 = _rkK3, k4 = _rkK4;
    y[0] = rp; y[1] = 0; y[2] = 0; y[3] = 0; y[4] = vp; y[5] = 0;
    var dt = (Number.isFinite(options.dt) && options.dt > 0) ? options.dt : 1;
    var maxTime = orbitalPeriod(b.mu, a) / 4;


    if (maxTime / dt > 200000) dt = maxTime / 200000;
    function deriv(s, out) {
      var r = Math.hypot(s[0], s[1], s[2]);
      var speed = Math.hypot(s[3], s[4], s[5]);
      var rho = airDensity(b, r - b.radius);
      var a0, a1, a2;
      if (!(r > 0)) { a0 = 0; a1 = 0; a2 = 0; }
      else {
        var gs = -b.mu / (r * r * r);
        a0 = s[0] * gs; a1 = s[1] * gs; a2 = s[2] * gs;
      }
      var dragScale = -0.5 * rho * speed * ballistic;
      out[0] = s[3]; out[1] = s[4]; out[2] = s[5];
      out[3] = a0 + s[3] * dragScale;
      out[4] = a1 + s[4] * dragScale;
      out[5] = a2 + s[5] * dragScale;
    }
    var t = 0;
    while (t < maxTime) {
      deriv(y, k1);
      for (var j = 0; j < 6; j++) y2[j] = y[j] + k1[j] * dt / 2;
      deriv(y2, k2);
      for (j = 0; j < 6; j++) y3[j] = y[j] + k2[j] * dt / 2;
      deriv(y3, k3);
      for (j = 0; j < 6; j++) y4[j] = y[j] + k3[j] * dt;
      deriv(y4, k4);
      for (j = 0; j < 6; j++)
        y[j] = y[j] + dt / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
      t += dt;
      if (Math.hypot(y[0], y[1], y[2]) - b.radius > periapsisAltitude + 12 * (b.scaleHeight || 0)) break;
    }
    var energyBefore = vp * vp / 2 - b.mu / rp;
    var energyHalf = (y[3] * y[3] + y[4] * y[4] + y[5] * y[5]) / 2 - b.mu / Math.hypot(y[0], y[1], y[2]);
    var deltaEnergy = 2 * (energyHalf - energyBefore);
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





  function cwRelativeMotion(initial, meanMotion, t) {
    _domain(initial && _finiteVec(initial.position, 3) &&
            _finiteVec(initial.velocity, 3) &&
            Number.isFinite(meanMotion) && meanMotion !== 0 &&
            Number.isFinite(t),
            'cwRelativeMotion needs a finite state, n != 0, finite t');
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



  function cwDriftPerOrbit(radialOffset) { _domain(Number.isFinite(radialOffset), 'cwDriftPerOrbit finite offset'); return -12 * Math.PI * radialOffset; }








  function lagrangeDistances(muPrimary, muSecondary, separation) {
    _domain(Number.isFinite(muPrimary) && muPrimary > 0 &&
            Number.isFinite(muSecondary) && muSecondary > 0 &&
            Number.isFinite(separation) && separation > 0,
            'lagrangeDistances needs mu1/mu2/separation > 0');
    var hill = separation * Math.cbrt(muSecondary / (3 * muPrimary));
    return {
      hillRadius: hill,
      l1FromSecondary: hill, l2FromSecondary: hill,
      l1FromPrimary: separation - hill, l2FromPrimary: separation + hill,
      l4FromSecondary: separation, l5FromSecondary: separation,
      approximation: 'Hill'
    };
  }






  function gravityAssist(mu, periapsisRadius, vInfinity) {
    _domain(Number.isFinite(mu) && mu > 0 &&
            Number.isFinite(periapsisRadius) && periapsisRadius > 0 &&
            Number.isFinite(vInfinity) && vInfinity >= 0,
            'gravityAssist needs mu/periapsis > 0, vInf >= 0');
    var e = 1 + periapsisRadius * vInfinity * vInfinity / mu;
    var turnAngle = 2 * Math.asin(1 / e);
    return {
      eccentricity: e, turnAngle: turnAngle,
      maxDeltaV: 2 * vInfinity * Math.sin(turnAngle / 2),
      periapsisVelocity: Math.sqrt(vInfinity * vInfinity + 2 * mu / periapsisRadius)
    };
  }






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











  var AU_YR_MPS = AU / (365.25 * 86400);
  function escapeCraftState(refAU, auPerYr, lonDeg, latDeg, refMs, ms) {
    _domain([refAU, auPerYr, lonDeg, latDeg, refMs, ms].every(Number.isFinite) &&
            refAU >= 0 && Math.abs(latDeg) <= 90,
            'escapeCraftState needs finite reference data, |lat| <= 90');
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


  function betaOf(speed) {
    if (!Number.isFinite(speed)) throw new Error('UniverseSim: speed must be finite and < c');
    var beta = Math.abs(speed) / C;
    if (beta >= 1) throw new Error('UniverseSim: speed must be < c');
    return beta;
  }

  function gamma(speed) {
    var beta = betaOf(speed);
    return 1 / Math.sqrt(1 - beta * beta);
  }
  function gammaFromBeta(beta) {
    if (!Number.isFinite(beta) || Math.abs(beta) >= 1) throw new Error('UniverseSim: |beta| must be finite and < 1');
    return 1 / Math.sqrt(1 - beta * beta);
  }

  function properTime(coordinateTime, speed) {
    _domain(Number.isFinite(coordinateTime) && coordinateTime >= 0, 'properTime time >= 0');
    return coordinateTime / gamma(speed);
  }
  function dilatedInterval(properInterval, speed) {
    _domain(Number.isFinite(properInterval) && properInterval >= 0, 'dilatedInterval interval >= 0');
    return properInterval * gamma(speed);
  }

  function contractedLength(restLength, speed) {
    _domain(Number.isFinite(restLength) && restLength >= 0, 'contractedLength length >= 0');
    return restLength / gamma(speed);
  }




  function dopplerRatio(speed, approaching) {
    var beta = betaOf(speed);
    var ratio = Math.sqrt((1 + beta) / (1 - beta));
    return approaching === false ? 1 / ratio : ratio;
  }
  function dopplerRatioAtAngle(speed, theta) {
    _domain(Number.isFinite(theta), 'dopplerRatioAtAngle finite theta');
    var beta = betaOf(speed);
    return 1 / (gamma(speed) * (1 - beta * Math.cos(theta)));
  }






  function aberratedDirection(beta, direction) {
    _domain(_finiteVec(direction, 3) && vNorm(direction) > 0,
            'aberratedDirection needs a finite non-zero direction');
    var g = gammaFromBeta(beta);

    var n = vNorm(direction), inv = n > 0 ? 1 / n : 0;
    var u0 = n > 0 ? direction[0] * inv : 0,
        u1 = n > 0 ? direction[1] * inv : 0,
        u2 = n > 0 ? direction[2] * inv : 0;
    var denom = 1 - beta * u0;
    var a0 = (u0 - beta) / denom, a1 = u1 / (g * denom), a2 = u2 / (g * denom);
    var m = Math.hypot(a0, a1, a2), im = m > 0 ? 1 / m : 0;
    return m > 0 ? [a0 * im, a1 * im, a2 * im] : [0, 0, 0];
  }

  function relativisticKineticEnergy(mass, speed) {
    _domain(Number.isFinite(mass) && mass >= 0, 'relativisticKineticEnergy mass >= 0');
    return (gamma(speed) - 1) * mass * C * C;
  }

  var api = {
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
    propellantFlowRate: propellantFlowRate,
    propellantForDeltaV: propellantForDeltaV,
    inertiaBox: inertiaBox, inertiaCylinder: inertiaCylinder, inertiaSphere: inertiaSphere,
    createRigidBody: createRigidBody, stepRigidBody: stepRigidBody,
    cgOffsetTorque: cgOffsetTorque, thrusterTorque: thrusterTorque,
    rcsTorque: rcsTorque, thrustVectorControl: thrustVectorControl,
    aeroForces: aeroForces,
    circularVelocity: circularVelocity, escapeVelocity: escapeVelocity,
    visViva: visViva, orbitalPeriod: orbitalPeriod, meanMotion: meanMotion,
    orbitalElements: orbitalElements, hohmannTransfer: hohmannTransfer,
    planeChangeDeltaV: planeChangeDeltaV,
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
  return api;
});
