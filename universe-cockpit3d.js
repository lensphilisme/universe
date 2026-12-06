/*
 * universe-cockpit3d.js — pure-JS scene description for a 3D cockpit
 * interior, EVA avatar state, and hatch/airlock state machine.
 *
 * Classic script, no dependencies, no DOM, no renderer. In the browser it
 * attaches window.UniverseCockpit3D; in Node it sets module.exports.
 * The coordinator/renderer turns the descriptions returned here into
 * meshes (Three.js or otherwise); this module only computes layout,
 * instrument bindings, navball/horizon math, and state transitions, so
 * every rule below is Node-testable without a GPU.
 *
 * Frames / units (SI throughout: m, s, kg, Pa, rad unless a name says Deg):
 *   - Cockpit frame: origin at the cabin centre, +X forward (toward the
 *     nose / main panel), +Y port (left), +Z up. This matches the body
 *     frame documented in universe-sim.js. Panel rotations are Euler
 *     angles in degrees about [X, Y, Z], applied in that order by the
 *     renderer (intrinsic XYZ); a panel's local +Z is its display normal
 *     before rotation, so an unrotated panel faces the crew member who
 *     sits aft of it looking forward only after a Y rotation — see the
 *     per-panel rotationDeg values, which already account for that.
 *   - Attitude quaternions are [x, y, z, w] and rotate body -> world,
 *     where world is ENU: +X east, +Y north, +Z up. Heading is measured
 *     clockwise from north (aviation convention), pitch is nose-up
 *     positive, roll is right-wing-down positive.
 *   - EVA position/velocity are relative to the spacecraft (anchor)
 *     frame in metres and m/s, matching universe-human.js createEvaState.
 *
 * Instrument bindings name dotted paths into the physics/telemetry state
 * the coordinator already produces: universe-falcon.js snapshot() fields
 * (altitude, speed, propellant.stage1Fraction, orbit.apoapsisAltitude,
 * booster.phase, ...) and universe-cockpit.js cabin fields
 * (cabin.o2Percent, cabin.pressureKpa, ...). A binding whose path is
 * absent reads as null — nothing is invented to fill a gauge.
 *
 * EVA defaults agree with universe-human.js: suit pressure 29.6 kPa
 * (NASA EMU nominal 4.3 psia), SAFER-class delta-v budget 3.05 m/s,
 * oxygen use 1.8e-5 kg/s at activity factor 1 (approx; scales with
 * activity). The default oxygen mass is a caller-overridable budget
 * parameter, not a claimed tank capacity.
 *
 * Limits: this is a layout/state model, not a certified crew system.
 * Airlock equalisation is a first-order exponential approach to the
 * target pressure (time constant is a CALIBRATION parameter); hatch
 * motion is a constant-rate fraction. No structural, thermal, or
 * physiological model is implied.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseCockpit3D = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  var DEG = Math.PI / 180;

  /* ---------------- Falcon texture / PBR table ----------------
   * Paths are the ones app.js already loads (falconMat): the four skins
   * live in assets/tex/. Roughness values match the falconMat calls in
   * app.js (S1 0.62, S2 0.50, Dragon 0.45, trunk 0.60) and metalness
   * matches its MeshStandardMaterial metalness of 0.08, so a renderer
   * that adopts this table renders identically to the current material
   * setup, now with the texture files present instead of the grey
   * fallback. The skins are procedurally generated (see the phase-3
   * workstream notes), not photography. */
  var FALCON_TEXTURES = Object.freeze({
    stage1: Object.freeze({
      part: 'stage1', file: 'assets/tex/falcon_s1.jpg',
      roughness: 0.62, metalness: 0.08
    }),
    stage2: Object.freeze({
      part: 'stage2', file: 'assets/tex/falcon_s2.jpg',
      roughness: 0.5, metalness: 0.08
    }),
    dragon: Object.freeze({
      part: 'dragon', file: 'assets/tex/falcon_dragon.jpg',
      roughness: 0.45, metalness: 0.08
    }),
    trunk: Object.freeze({
      part: 'trunk', file: 'assets/tex/falcon_trunk.jpg',
      roughness: 0.6, metalness: 0.08
    })
  });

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
  function vSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function vDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vCross(a, b) {
    return [a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]];
  }
  function vNorm(a) { return Math.hypot(a[0], a[1], a[2]); }
  function vUnit(a) {
    var n = vNorm(a);
    return n > 0 ? vScale(a, 1 / n) : [0, 0, 0];
  }
  function deepClone(value) {
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(deepClone);
    var out = {};
    Object.keys(value).forEach(function (k) { out[k] = deepClone(value[k]); });
    return out;
  }

  /* Resolve a dotted path ("propellant.stage1Fraction") into a state
   * object. Returns null when any step is absent or the leaf is not a
   * finite number / string / boolean, so gauges render a dash instead
   * of an invented value. */
  function getStatePath(state, path) {
    if (!state || typeof state !== 'object' || typeof path !== 'string') {
      return null;
    }
    var parts = path.split('.');
    var cur = state;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || typeof cur !== 'object' ||
          !Object.prototype.hasOwnProperty.call(cur, parts[i])) {
        return null;
      }
      cur = cur[parts[i]];
    }
    if (typeof cur === 'number') return Number.isFinite(cur) ? cur : null;
    if (typeof cur === 'string' || typeof cur === 'boolean') return cur;
    return null;
  }

  /* ==================================================================
   * Cockpit scene description
   * ==================================================================
   * Geometry is described, not built: each entry carries a primitive
   * type, size in metres, position, and Euler rotation in degrees.
   * A renderer maps {geometry:{type:'box',sizeM:[w,h,d]}} to its own
   * mesh type; materials are named roles ('panel', 'display', ...)
   * with PBR companion values the renderer may adopt or override. */

  var MATERIALS = Object.freeze({
    panel: Object.freeze({ color: 0x2b3138, roughness: 0.85, metalness: 0.15 }),
    console: Object.freeze({ color: 0x23282e, roughness: 0.9, metalness: 0.1 }),
    display: Object.freeze({ color: 0x0a141c, roughness: 0.35, metalness: 0.0 }),
    bezel: Object.freeze({ color: 0x14181d, roughness: 0.6, metalness: 0.3 }),
    seat: Object.freeze({ color: 0x3a4149, roughness: 0.95, metalness: 0.0 }),
    structure: Object.freeze({ color: 0x9aa3ad, roughness: 0.55, metalness: 0.45 }),
    hatch: Object.freeze({ color: 0xb8bfc7, roughness: 0.5, metalness: 0.4 }),
    warning: Object.freeze({ color: 0xb3261e, roughness: 0.6, metalness: 0.05 })
  });

  /* Instrument definitions. binding.path is the physics-state key;
   * min/max define the gauge sweep used for normalisation; warnAbove /
   * warnBelow / alertAbove / alertBelow are display thresholds in the
   * binding's own unit (CALIBRATION display markers, overridable by
   * passing replacement definitions to createCockpitScene). */
  var INSTRUMENTS = [
    { id: 'navball', label: 'Attitude', kind: 'navball', panelId: 'main-panel',
      localPositionM: [0, 0.08, 0.03], sizeM: [0.34, 0.34],
      binding: { path: 'pitchDeg', unit: 'deg', min: -90, max: 90 } },
    { id: 'altitude', label: 'Altitude', kind: 'display', panelId: 'main-panel',
      localPositionM: [-0.52, 0.22, 0.03], sizeM: [0.3, 0.14],
      binding: { path: 'altitude', unit: 'm', min: 0, max: 400000 } },
    { id: 'speed', label: 'Speed', kind: 'display', panelId: 'main-panel',
      localPositionM: [-0.52, 0.02, 0.03], sizeM: [0.3, 0.14],
      binding: { path: 'speed', unit: 'm/s', min: 0, max: 8000 } },
    { id: 'vertical-speed', label: 'Vertical speed', kind: 'gauge',
      panelId: 'main-panel', localPositionM: [-0.52, -0.18, 0.03],
      sizeM: [0.3, 0.14],
      binding: { path: 'vr', unit: 'm/s', min: -500, max: 500 } },
    { id: 'apoapsis', label: 'Apoapsis', kind: 'display', panelId: 'main-panel',
      localPositionM: [0.52, 0.22, 0.03], sizeM: [0.3, 0.14],
      binding: { path: 'orbit.apoapsisAltitude', unit: 'm', min: 0, max: 1000000 } },
    { id: 'periapsis', label: 'Periapsis', kind: 'display', panelId: 'main-panel',
      localPositionM: [0.52, 0.02, 0.03], sizeM: [0.3, 0.14],
      /* Warn-only: periapsis is below the surface for most of a normal
       * ascent, so an alert threshold here would cry wolf. */
      binding: { path: 'orbit.periapsisAltitude', unit: 'm', min: -100000, max: 1000000,
                 warnBelow: 100000 } },
    { id: 'dynamic-pressure', label: 'Dynamic pressure', kind: 'gauge',
      panelId: 'main-panel', localPositionM: [0.52, -0.18, 0.03],
      sizeM: [0.3, 0.14],
      binding: { path: 'dynamicPressure', unit: 'Pa', min: 0, max: 40000,
                 warnAbove: 30000, alertAbove: 38000 } },
    { id: 'throttle', label: 'Throttle', kind: 'gauge', panelId: 'center-pedestal',
      localPositionM: [0, 0.16, 0.03], sizeM: [0.26, 0.12],
      binding: { path: 'throttle', unit: 'fraction', min: 0, max: 1 } },
    { id: 'stage1-propellant', label: 'Stage 1 propellant', kind: 'gauge',
      panelId: 'left-console', localPositionM: [0, 0.14, 0.03],
      sizeM: [0.34, 0.12],
      binding: { path: 'propellant.stage1Fraction', unit: 'fraction',
                 min: 0, max: 1, warnBelow: 0.15, alertBelow: 0.05 } },
    { id: 'stage2-propellant', label: 'Stage 2 propellant', kind: 'gauge',
      panelId: 'left-console', localPositionM: [0, -0.04, 0.03],
      sizeM: [0.34, 0.12],
      binding: { path: 'propellant.stage2Fraction', unit: 'fraction',
                 min: 0, max: 1, warnBelow: 0.15, alertBelow: 0.05 } },
    { id: 'booster-propellant', label: 'Booster propellant', kind: 'gauge',
      panelId: 'left-console', localPositionM: [0, -0.22, 0.03],
      sizeM: [0.34, 0.12],
      binding: { path: 'booster.propellantFraction', unit: 'fraction',
                 min: 0, max: 1, warnBelow: 0.1, alertBelow: 0.03 } },
    { id: 'cabin-o2', label: 'Cabin O2', kind: 'gauge', panelId: 'right-console',
      localPositionM: [0, 0.14, 0.03], sizeM: [0.34, 0.12],
      binding: { path: 'cabin.o2Percent', unit: '%', min: 0, max: 30,
                 warnBelow: 19.5, alertBelow: 16 } },
    { id: 'cabin-pressure', label: 'Cabin pressure', kind: 'gauge',
      panelId: 'right-console', localPositionM: [0, -0.04, 0.03],
      sizeM: [0.34, 0.12],
      binding: { path: 'cabin.pressureKpa', unit: 'kPa', min: 0, max: 120,
                 warnBelow: 70, alertBelow: 50 } },
    { id: 'g-force', label: 'Load factor', kind: 'gauge', panelId: 'right-console',
      localPositionM: [0, -0.22, 0.03], sizeM: [0.34, 0.12],
      binding: { path: 'gForce', unit: 'g', min: 0, max: 8,
                 warnAbove: 3.5, alertAbove: 5 } },
    { id: 'phase', label: 'Flight phase', kind: 'annunciator',
      panelId: 'overhead-panel', localPositionM: [-0.3, 0, 0.03],
      sizeM: [0.44, 0.12],
      binding: { path: 'phase', unit: 'text', min: null, max: null } },
    { id: 'booster-phase', label: 'Booster phase', kind: 'annunciator',
      panelId: 'overhead-panel', localPositionM: [0.3, 0, 0.03],
      sizeM: [0.44, 0.12],
      binding: { path: 'booster.phase', unit: 'text', min: null, max: null } },
    { id: 'mission-clock', label: 'Mission clock', kind: 'display',
      panelId: 'overhead-panel', localPositionM: [0, 0.16, 0.03],
      sizeM: [0.4, 0.12],
      binding: { path: 't', unit: 's', min: 0, max: 3600 } },
    { id: 'abort-switch', label: 'Abort', kind: 'switch',
      panelId: 'center-pedestal', localPositionM: [0, -0.14, 0.03],
      sizeM: [0.16, 0.16],
      binding: { path: 'aborted', unit: 'boolean', min: null, max: null } }
  ];

  /* Panel layout. Positions are cabin-frame metres; the main panel is
   * forward and tilted back toward the crew (rotation about Y in this
   * frame pitches the display normal up/aft). Side consoles angle
   * inward; the overhead panel faces down/aft. Sizes are [width,
   * height, depth] of the panel box in its local frame. */
  var PANELS = [
    { id: 'main-panel', label: 'Main instrument panel', material: 'panel',
      geometry: { type: 'box', sizeM: [1.5, 0.72, 0.06] },
      positionM: [0.95, 0, 0.18], rotationDeg: [0, -18, 0] },
    { id: 'left-console', label: 'Port console', material: 'console',
      geometry: { type: 'box', sizeM: [0.62, 0.52, 0.05] },
      positionM: [0.55, 0.72, -0.12], rotationDeg: [0, -32, -24] },
    { id: 'right-console', label: 'Starboard console', material: 'console',
      geometry: { type: 'box', sizeM: [0.62, 0.52, 0.05] },
      positionM: [0.55, -0.72, -0.12], rotationDeg: [0, -32, 24] },
    { id: 'center-pedestal', label: 'Centre pedestal', material: 'console',
      geometry: { type: 'box', sizeM: [0.42, 0.5, 0.05] },
      positionM: [0.62, 0, -0.34], rotationDeg: [0, -52, 0] },
    { id: 'overhead-panel', label: 'Overhead panel', material: 'panel',
      geometry: { type: 'box', sizeM: [1.1, 0.4, 0.05] },
      positionM: [0.72, 0, 0.78], rotationDeg: [0, 38, 0] }
  ];

  function createCockpitScene(options) {
    var o = opts(options);
    var instruments = deepClone(
      Array.isArray(o.instruments) ? o.instruments : INSTRUMENTS);
    var panels = deepClone(Array.isArray(o.panels) ? o.panels : PANELS);
    panels.forEach(function (p) {
      p.instrumentIds = instruments
        .filter(function (i) { return i.panelId === p.id; })
        .map(function (i) { return i.id; });
    });
    var seatCount = Math.max(1, Math.floor(num(o.seats, 4)));
    var seats = [];
    for (var i = 0; i < seatCount; i++) {
      var row = Math.floor(i / 2), col = i % 2;
      seats.push({
        id: 'seat-' + (i + 1),
        geometry: { type: 'box', sizeM: [0.55, 0.55, 1.05] },
        material: 'seat',
        /* Reclined crew seats aft of the main panel, two abreast. */
        positionM: [-0.15 - row * 0.85, col === 0 ? 0.42 : -0.42, -0.25],
        rotationDeg: [0, -28, 0],
        eyePositionM: [0.18 - row * 0.85, col === 0 ? 0.42 : -0.42, 0.32]
      });
    }
    return {
      kind: 'cockpit-scene',
      units: 'm',
      frame: {
        origin: 'cabin centre',
        axes: { x: 'forward', y: 'port', z: 'up' },
        rotationOrder: 'XYZ intrinsic, degrees'
      },
      materials: deepClone(MATERIALS),
      panels: panels,
      instruments: instruments,
      seats: seats,
      windows: [
        { id: 'window-port', geometry: { type: 'plane', sizeM: [0.5, 0.42] },
          positionM: [1.18, 0.45, 0.55], rotationDeg: [0, -32, -12],
          material: 'display' },
        { id: 'window-starboard', geometry: { type: 'plane', sizeM: [0.5, 0.42] },
          positionM: [1.18, -0.45, 0.55], rotationDeg: [0, -32, 12],
          material: 'display' }
      ],
      hatch: {
        id: 'side-hatch',
        geometry: { type: 'cylinder', radiusM: 0.45, depthM: 0.08 },
        positionM: [0.1, -1.05, 0.05], rotationDeg: [90, 0, 0],
        material: 'hatch',
        airlock: 'see createAirlock'
      },
      falconTextures: deepClone(FALCON_TEXTURES)
    };
  }

  /* Structural check of a scene description: unique ids, instruments
   * mounted on real panels, finite geometry, bindings present. */
  function validateCockpitScene(scene) {
    var errors = [];
    if (!scene || typeof scene !== 'object') {
      return { ok: false, errors: ['scene is not an object'] };
    }
    var panelIds = {};
    (scene.panels || []).forEach(function (p) {
      if (!p.id) errors.push('panel without id');
      else if (panelIds[p.id]) errors.push('duplicate panel id ' + p.id);
      panelIds[p.id] = true;
      if (!isVec(p.positionM)) errors.push('panel ' + p.id + ' positionM not a 3-vector');
      if (!p.geometry || !Array.isArray(p.geometry.sizeM) ||
          p.geometry.sizeM.some(function (s) { return !(Number(s) > 0); })) {
        errors.push('panel ' + p.id + ' geometry sizeM must be positive');
      }
    });
    var instrumentIds = {};
    (scene.instruments || []).forEach(function (inst) {
      if (!inst.id) errors.push('instrument without id');
      else if (instrumentIds[inst.id]) {
        errors.push('duplicate instrument id ' + inst.id);
      }
      instrumentIds[inst.id] = true;
      if (!panelIds[inst.panelId]) {
        errors.push('instrument ' + inst.id + ' on unknown panel ' + inst.panelId);
      }
      if (!inst.binding || typeof inst.binding.path !== 'string' ||
          inst.binding.path === '') {
        errors.push('instrument ' + inst.id + ' has no binding path');
      }
      if (!isVec(inst.localPositionM)) {
        errors.push('instrument ' + inst.id + ' localPositionM not a 3-vector');
      }
    });
    return { ok: errors.length === 0, errors: errors };
  }

  /* Read one instrument against a physics state. normalized is the
   * gauge sweep fraction in [0, 1] (null for text/boolean/absent);
   * status is 'unknown' | 'normal' | 'warn' | 'alert'. */
  function readInstrument(instrument, state) {
    var inst = instrument;
    if (typeof instrument === 'string') {
      inst = null;
      for (var i = 0; i < INSTRUMENTS.length; i++) {
        if (INSTRUMENTS[i].id === instrument) { inst = INSTRUMENTS[i]; break; }
      }
      if (!inst) throw new Error('UniverseCockpit3D: unknown instrument "' + instrument + '"');
    }
    var b = inst.binding || {};
    var value = getStatePath(state, b.path);
    var normalized = null, status = 'unknown';
    if (typeof value === 'number') {
      status = 'normal';
      if (Number.isFinite(b.min) && Number.isFinite(b.max) && b.max > b.min) {
        normalized = clamp01((value - b.min) / (b.max - b.min));
      }
      if ((Number.isFinite(b.alertAbove) && value >= b.alertAbove) ||
          (Number.isFinite(b.alertBelow) && value <= b.alertBelow)) {
        status = 'alert';
      } else if ((Number.isFinite(b.warnAbove) && value >= b.warnAbove) ||
                 (Number.isFinite(b.warnBelow) && value <= b.warnBelow)) {
        status = 'warn';
      }
    } else if (value !== null) {
      status = 'normal';
    }
    return {
      id: inst.id, label: inst.label, kind: inst.kind,
      path: b.path, unit: b.unit || null,
      value: value, normalized: normalized, status: status
    };
  }

  function evaluateInstruments(state, instruments) {
    var list = Array.isArray(instruments) ? instruments : INSTRUMENTS;
    return list.map(function (inst) { return readInstrument(inst, state); });
  }

  /* ==================================================================
   * Navball / horizon math
   * ================================================================== */

  function quatNormalize(q) {
    var n = Math.hypot(q[0], q[1], q[2], q[3]);
    return n > 0 ? [q[0] / n, q[1] / n, q[2] / n, q[3] / n] : [0, 0, 0, 1];
  }
  function quatRotate(q, v) {
    var u = [q[0], q[1], q[2]];
    var t = vScale(vCross(u, v), 2);
    return vAdd(v, vAdd(vScale(t, q[3]), vCross(u, t)));
  }
  function quatConjugate(q) { return [-q[0], -q[1], -q[2], q[3]]; }

  function wrapDeg360(d) {
    var r = d % 360;
    return r < 0 ? r + 360 : r;
  }
  function wrapDeg180(d) {
    var r = wrapDeg360(d);
    return r > 180 ? r - 360 : r;
  }

  /* Body basis (forward, port, up) in world ENU for a heading/pitch/
   * roll triple. Heading clockwise from north, pitch nose-up, roll
   * right-wing-down — all degrees. */
  function attitudeBasis(attitude) {
    var a = opts(attitude);
    var h = num(a.headingDeg, 0) * DEG;
    var p = clamp(num(a.pitchDeg, 0), -90, 90) * DEG;
    var r = num(a.rollDeg, 0) * DEG;
    var forward = [Math.cos(p) * Math.sin(h), Math.cos(p) * Math.cos(h),
                   Math.sin(p)];
    var portLevel = [-Math.cos(h), Math.sin(h), 0];
    var upLevel = vCross(forward, portLevel);
    var port = vAdd(vScale(portLevel, Math.cos(r)), vScale(upLevel, Math.sin(r)));
    var up = vAdd(vScale(portLevel, -Math.sin(r)), vScale(upLevel, Math.cos(r)));
    return { forward: forward, port: port, up: up };
  }

  function quaternionFromAttitude(attitude) {
    var basis = attitudeBasis(attitude);
    /* Rotation matrix columns are the body axes in world coordinates. */
    var m00 = basis.forward[0], m10 = basis.forward[1], m20 = basis.forward[2];
    var m01 = basis.port[0], m11 = basis.port[1], m21 = basis.port[2];
    var m02 = basis.up[0], m12 = basis.up[1], m22 = basis.up[2];
    var trace = m00 + m11 + m22, q;
    if (trace > 0) {
      var s = Math.sqrt(trace + 1) * 2;
      q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s];
    } else if (m00 > m11 && m00 > m22) {
      var s1 = Math.sqrt(1 + m00 - m11 - m22) * 2;
      q = [0.25 * s1, (m01 + m10) / s1, (m02 + m20) / s1, (m21 - m12) / s1];
    } else if (m11 > m22) {
      var s2 = Math.sqrt(1 + m11 - m00 - m22) * 2;
      q = [(m01 + m10) / s2, 0.25 * s2, (m12 + m21) / s2, (m02 - m20) / s2];
    } else {
      var s3 = Math.sqrt(1 + m22 - m00 - m11) * 2;
      q = [(m02 + m20) / s3, (m12 + m21) / s3, 0.25 * s3, (m10 - m01) / s3];
    }
    return quatNormalize(q);
  }

  function attitudeFromQuaternion(quaternion) {
    if (!Array.isArray(quaternion) || quaternion.length !== 4 ||
        !quaternion.every(function (x) { return Number.isFinite(Number(x)); })) {
      throw new Error('UniverseCockpit3D: quaternion must be [x, y, z, w]');
    }
    var q = quatNormalize(quaternion.map(Number));
    var forward = quatRotate(q, [1, 0, 0]);
    var port = quatRotate(q, [0, 1, 0]);
    var up = quatRotate(q, [0, 0, 1]);
    var pitchDeg = Math.asin(clamp(forward[2], -1, 1)) / DEG;
    var headingDeg = wrapDeg360(Math.atan2(forward[0], forward[1]) / DEG);
    var rollDeg = Math.atan2(port[2], up[2]) / DEG;
    return { pitchDeg: pitchDeg, rollDeg: rollDeg, headingDeg: headingDeg };
  }

  /* Pitch ladder lines for a navball: lines every stepDeg from -80 to
   * 80, each with its vertical offset as a fraction of ball radius
   * (positive = above centre). A line at pitch L sits at
   * sin(L - pitch) when the ball is drawn as a sphere projection;
   * lines beyond the visible disc (|offset| > 1) are dropped. */
  function pitchLadder(pitchDeg, stepDeg) {
    var pitch = num(pitchDeg, 0);
    var step = Math.max(1, num(stepDeg, 10));
    var lines = [];
    for (var l = -80; l <= 80; l += step) {
      var offset = Math.sin((l - pitch) * DEG);
      if (Math.abs(offset) <= 1) {
        lines.push({
          pitchDeg: l,
          offsetFraction: offset,
          widthFraction: Math.cos((l - pitch) * DEG),
          hemisphere: l > 0 ? 'sky' : (l < 0 ? 'ground' : 'horizon')
        });
      }
    }
    return lines;
  }

  /* Full navball render state from attitude degrees or a quaternion.
   * horizonOffsetFraction is where the horizon line crosses the ball
   * centre column, as a fraction of radius (positive = above centre):
   * pitch the nose up and the horizon drops, hence -sin(pitch).
   * ballRotationDeg is the rotation to apply to the ball artwork:
   * roll right and the horizon tilts left on the instrument.
   * skyFraction is the fraction of the disc showing sky, from the
   * circular-segment area for a horizon at that offset (roll does not
   * change the area). */
  function navballState(attitude) {
    var a = opts(attitude);
    var att;
    if (Array.isArray(a.quaternion)) {
      att = attitudeFromQuaternion(a.quaternion);
    } else {
      att = {
        pitchDeg: clamp(num(a.pitchDeg, 0), -90, 90),
        rollDeg: wrapDeg180(num(a.rollDeg, 0)),
        headingDeg: wrapDeg360(num(a.headingDeg, 0))
      };
    }
    var offset = -Math.sin(att.pitchDeg * DEG);
    /* Circular segment: area above a chord at height offset (radius 1)
     * is acos(offset) - offset*sqrt(1-offset^2), over pi. */
    var skyFraction = (Math.acos(clamp(offset, -1, 1)) -
      offset * Math.sqrt(Math.max(0, 1 - offset * offset))) / Math.PI;
    return {
      pitchDeg: att.pitchDeg,
      rollDeg: att.rollDeg,
      headingDeg: att.headingDeg,
      horizonOffsetFraction: offset,
      ballRotationDeg: -att.rollDeg,
      skyFraction: skyFraction,
      pitchLadder: pitchLadder(att.pitchDeg, a.ladderStepDeg),
      headingTape: {
        centreDeg: att.headingDeg,
        /* Tape ticks every 10 degrees within +/-60 of centre. */
        ticks: (function () {
          var ticks = [];
          var base = Math.round(att.headingDeg / 10) * 10;
          for (var d = -60; d <= 60; d += 10) {
            ticks.push({
              headingDeg: wrapDeg360(base + d),
              offsetDeg: wrapDeg180(base + d - att.headingDeg)
            });
          }
          return ticks;
        })()
      }
    };
  }

  /* Velocity direction expressed in the body frame, for a prograde
   * marker on the navball. velocityWorld is ENU m/s; quaternion is the
   * body->world attitude. Returns pitch/yaw of the velocity vector
   * relative to the nose (yaw positive toward port/left) plus the
   * marker offset as a fraction of ball radius. Null at zero speed. */
  function progradeMarker(velocityWorld, quaternion) {
    if (!isVec(velocityWorld)) return null;
    var speed = vNorm(velocityWorld);
    if (!(speed > 0)) return null;
    var q = quatNormalize((quaternion || [0, 0, 0, 1]).map(Number));
    var body = quatRotate(quatConjugate(q), vScale(velocityWorld, 1 / speed));
    return {
      speedMps: speed,
      bodyDirection: body,
      pitchDeg: Math.asin(clamp(body[2], -1, 1)) / DEG,
      yawDeg: Math.atan2(body[1], body[0]) / DEG,
      offsetFraction: [body[1], body[2]]
    };
  }

  /* ==================================================================
   * EVA avatar
   * ================================================================== */

  var EVA_DEFAULTS = Object.freeze({
    suitPressurePa: 29600,       // NASA EMU nominal 4.3 psia
    deltaVBudgetMs: 3.05,        // SAFER-class RCS budget, m/s
    oxygenRateKgS: 1.8e-5,       // approx at activity factor 1
    oxygenKg: 0.45,              // budget parameter, not a tank claim
    pressureDecayTauS: 120,      // CALIBRATION once O2 is exhausted
    oxygenWarnSeconds: 1800,
    oxygenAlertSeconds: 600
  });

  function createEvaAvatar(options) {
    var o = opts(options);
    var rate = Math.max(0, num(o.oxygenRateKgS, EVA_DEFAULTS.oxygenRateKgS));
    var oxygenKg = (o.oxygenKg !== undefined)
      ? Math.max(0, num(o.oxygenKg, 0))
      : (o.oxygenSeconds !== undefined
          ? Math.max(0, num(o.oxygenSeconds, 0)) * rate
          : EVA_DEFAULTS.oxygenKg);
    var suitPressurePa = Math.max(0, num(o.suitPressurePa,
      EVA_DEFAULTS.suitPressurePa));
    return {
      kind: 'eva-avatar',
      position: vec(o.position, [0, 0, 0]),
      velocity: vec(o.velocity, [0, 0, 0]),
      anchorPosition: vec(o.anchorPosition, [0, 0, 0]),
      orientation: Array.isArray(o.orientation) && o.orientation.length === 4
        ? quatNormalize(o.orientation.map(Number)) : [0, 0, 0, 1],
      angularVelocityRadS: vec(o.angularVelocityRadS, [0, 0, 0]),
      tether: {
        attached: o.tetherAttached !== false &&
          o.tetherLengthM !== null && o.tetherLengthM !== undefined,
        lengthM: (o.tetherLengthM === undefined || o.tetherLengthM === null)
          ? null : Math.max(0, num(o.tetherLengthM, 0)),
        taut: false
      },
      deltaVBudgetMs: Math.max(0, num(o.deltaVBudgetMs,
        EVA_DEFAULTS.deltaVBudgetMs)),
      deltaVUsedMs: 0,
      oxygenKg: oxygenKg,
      oxygenInitialKg: oxygenKg,
      oxygenRateKgS: rate,
      suitPressurePa: suitPressurePa,
      nominalSuitPressurePa: suitPressurePa,
      elapsedSeconds: 0,
      oxygenDepleted: oxygenKg <= 0,
      deltaVDepleted: false,
      lastStep: null
    };
  }

  /* Advance the avatar by dtSeconds. Input may carry rcsDeltaV [m/s]
   * (charged against the budget, scaled down if it exceeds what
   * remains), acceleration [m/s^2] (external, e.g. gravity gradient —
   * supplied by the caller, never invented here), activityFactor
   * (oxygen multiplier), and tetherAttached to clip/unclip.
   * Semi-implicit Euler; an attached tether clamps the avatar to the
   * tether sphere about the anchor and removes outward radial
   * velocity. Mutates and returns the state. */
  function stepEvaAvatar(state, dtSeconds, input) {
    var s = state;
    var o = opts(input);
    var dt = Math.max(0, num(dtSeconds, 0));
    if (o.tetherAttached !== undefined) {
      s.tether.attached = !!o.tetherAttached && s.tether.lengthM !== null;
    }
    var appliedDeltaV = [0, 0, 0], requestedDeltaVMs = 0;
    if (isVec(o.rcsDeltaV)) {
      var dv = vec(o.rcsDeltaV);
      requestedDeltaVMs = vNorm(dv);
      var remaining = Math.max(0, s.deltaVBudgetMs - s.deltaVUsedMs);
      var scale = requestedDeltaVMs > 0
        ? Math.min(1, remaining / requestedDeltaVMs) : 0;
      appliedDeltaV = vScale(dv, scale);
      s.velocity = vAdd(s.velocity, appliedDeltaV);
      s.deltaVUsedMs += vNorm(appliedDeltaV);
    }
    s.deltaVDepleted = (s.deltaVBudgetMs - s.deltaVUsedMs) <= 1e-12;
    if (isVec(o.acceleration)) {
      s.velocity = vAdd(s.velocity, vScale(vec(o.acceleration), dt));
    }
    s.position = vAdd(s.position, vScale(s.velocity, dt));
    s.tether.taut = false;
    if (s.tether.attached && s.tether.lengthM !== null &&
        Number.isFinite(s.tether.lengthM)) {
      var rel = vSub(s.position, s.anchorPosition);
      var dist = vNorm(rel);
      if (dist > s.tether.lengthM && dist > 0) {
        var radial = vScale(rel, 1 / dist);
        s.position = vAdd(s.anchorPosition, vScale(radial, s.tether.lengthM));
        var outward = vDot(s.velocity, radial);
        if (outward > 0) {
          s.velocity = vSub(s.velocity, vScale(radial, outward));
        }
        s.tether.taut = true;
      }
    }
    /* Orientation: qdot = 1/2 q (x) [omega, 0], omega in body frame. */
    if (isVec(o.angularVelocityRadS)) {
      s.angularVelocityRadS = vec(o.angularVelocityRadS);
    }
    var w = s.angularVelocityRadS;
    if (dt > 0 && vNorm(w) > 0) {
      var q = s.orientation;
      var dq = [
        0.5 * (q[3] * w[0] + q[1] * w[2] - q[2] * w[1]),
        0.5 * (q[3] * w[1] + q[2] * w[0] - q[0] * w[2]),
        0.5 * (q[3] * w[2] + q[0] * w[1] - q[1] * w[0]),
        0.5 * (-q[0] * w[0] - q[1] * w[1] - q[2] * w[2])
      ];
      s.orientation = quatNormalize([
        q[0] + dq[0] * dt, q[1] + dq[1] * dt,
        q[2] + dq[2] * dt, q[3] + dq[3] * dt
      ]);
    }
    var activity = Math.max(0, num(o.activityFactor, 1));
    var oxygenUsedKg = s.oxygenRateKgS * activity * dt;
    s.oxygenKg = Math.max(0, s.oxygenKg - oxygenUsedKg);
    s.oxygenDepleted = s.oxygenKg <= 0;
    if (!s.oxygenDepleted) {
      s.suitPressurePa = s.nominalSuitPressurePa;
    } else {
      s.suitPressurePa *= Math.exp(-dt / EVA_DEFAULTS.pressureDecayTauS);
    }
    s.elapsedSeconds += dt;
    s.lastStep = {
      dtSeconds: dt,
      requestedDeltaVMs: requestedDeltaVMs,
      appliedDeltaV: appliedDeltaV,
      appliedDeltaVMs: vNorm(appliedDeltaV),
      oxygenUsedKg: oxygenUsedKg,
      deltaVRemainingMs: Math.max(0, s.deltaVBudgetMs - s.deltaVUsedMs),
      oxygenRemainingSeconds: s.oxygenRateKgS > 0
        ? s.oxygenKg / s.oxygenRateKgS : Infinity
    };
    return s;
  }

  function evaSummary(state) {
    var s = state;
    var rel = vSub(s.position, s.anchorPosition);
    var distanceM = vNorm(rel);
    var radialVelocityMps = distanceM > 0
      ? vDot(s.velocity, vScale(rel, 1 / distanceM)) : 0;
    var oxygenSeconds = s.oxygenRateKgS > 0
      ? s.oxygenKg / s.oxygenRateKgS : Infinity;
    var deltaVRemainingMs = Math.max(0, s.deltaVBudgetMs - s.deltaVUsedMs);
    /* Delta-v to null the current drift and then close the distance
     * over a caller-chosen return time is a planning figure; the
     * floor is simply cancelling the drift velocity. */
    var deltaVToStopMs = vNorm(s.velocity);
    var warnings = [];
    if (s.oxygenDepleted) warnings.push({ id: 'oxygen-depleted', level: 'alert' });
    else if (oxygenSeconds <= EVA_DEFAULTS.oxygenAlertSeconds) {
      warnings.push({ id: 'oxygen-low', level: 'alert' });
    } else if (oxygenSeconds <= EVA_DEFAULTS.oxygenWarnSeconds) {
      warnings.push({ id: 'oxygen-low', level: 'warn' });
    }
    if (s.deltaVDepleted) warnings.push({ id: 'delta-v-depleted', level: 'alert' });
    else if (deltaVRemainingMs < deltaVToStopMs) {
      warnings.push({ id: 'delta-v-insufficient-to-stop', level: 'warn' });
    }
    if (!s.tether.attached && radialVelocityMps > 0 && distanceM > 0) {
      warnings.push({ id: 'untethered-drifting-away', level: 'warn' });
    }
    if (s.tether.taut) warnings.push({ id: 'tether-taut', level: 'info' });
    return {
      distanceFromAnchorM: distanceM,
      radialVelocityMps: radialVelocityMps,
      speedMps: vNorm(s.velocity),
      oxygenRemainingSeconds: oxygenSeconds,
      oxygenFraction: s.oxygenInitialKg > 0
        ? s.oxygenKg / s.oxygenInitialKg : 0,
      deltaVRemainingMs: deltaVRemainingMs,
      deltaVToStopMs: deltaVToStopMs,
      canStopDrift: deltaVRemainingMs >= deltaVToStopMs,
      suitPressurePa: s.suitPressurePa,
      elapsedSeconds: s.elapsedSeconds,
      warnings: warnings
    };
  }

  /* Avatar body-part scene description in the avatar's local frame
   * (+X forward, +Y port, +Z up, origin at the torso centre). The
   * renderer places this group at state.position with
   * state.orientation. Sizes are approximate suited-crew proportions
   * for display, labelled as such. */
  function createEvaAvatarScene(state) {
    var s = state || createEvaAvatar();
    return {
      kind: 'eva-avatar-scene',
      units: 'm',
      position: s.position.slice(),
      orientation: s.orientation.slice(),
      parts: [
        { id: 'torso', geometry: { type: 'box', sizeM: [0.34, 0.48, 0.62] },
          positionM: [0, 0, 0], rotationDeg: [0, 0, 0], material: 'structure' },
        { id: 'helmet', geometry: { type: 'sphere', radiusM: 0.17 },
          positionM: [0.02, 0, 0.48], rotationDeg: [0, 0, 0], material: 'hatch' },
        { id: 'visor', geometry: { type: 'sphere', radiusM: 0.145 },
          positionM: [0.07, 0, 0.48], rotationDeg: [0, 0, 0], material: 'display' },
        { id: 'backpack', geometry: { type: 'box', sizeM: [0.24, 0.52, 0.72] },
          positionM: [-0.3, 0, 0.05], rotationDeg: [0, 0, 0], material: 'panel' },
        { id: 'arm-port', geometry: { type: 'cylinder', radiusM: 0.07, depthM: 0.58 },
          positionM: [0.05, 0.34, 0.05], rotationDeg: [18, 0, 0], material: 'structure' },
        { id: 'arm-starboard', geometry: { type: 'cylinder', radiusM: 0.07, depthM: 0.58 },
          positionM: [0.05, -0.34, 0.05], rotationDeg: [-18, 0, 0], material: 'structure' },
        { id: 'leg-port', geometry: { type: 'cylinder', radiusM: 0.09, depthM: 0.78 },
          positionM: [0, 0.15, -0.68], rotationDeg: [6, 0, 0], material: 'structure' },
        { id: 'leg-starboard', geometry: { type: 'cylinder', radiusM: 0.09, depthM: 0.78 },
          positionM: [0, -0.15, -0.68], rotationDeg: [-6, 0, 0], material: 'structure' },
        { id: 'chest-pack', geometry: { type: 'box', sizeM: [0.12, 0.3, 0.24] },
          positionM: [0.22, 0, 0.12], rotationDeg: [0, 0, 0], material: 'console' }
      ],
      tether: {
        attached: s.tether.attached,
        lengthM: s.tether.lengthM,
        anchorPosition: s.anchorPosition.slice(),
        /* Straight-line tether segment for rendering; sag/catenary is
         * a renderer concern. */
        segment: s.tether.attached
          ? [s.anchorPosition.slice(), s.position.slice()] : null
      }
    };
  }

  /* ==================================================================
   * Hatch / airlock state machine
   * ==================================================================
   * Phases: closed -> equalizing -> closed (equalizedTo set) ->
   * opening -> open -> closing -> closed. Interlocks:
   *   - The outer hatch opens only when the airlock pressure is within
   *     tolerancePa of the exterior pressure (no blowing the hatch).
   *   - Equalisation runs only with the hatch fully closed.
   *   - Inner and outer hatches are never open together: opening the
   *     outer hatch is denied while state.innerHatchOpen is true.
   *   - Opening to a near-vacuum exterior requires a suited crew
   *     member (context.crewSuited) unless the caller disabled
   *     requireSuitForVacuum at creation.
   * requestAirlock mutates state and returns {ok, phase, reason};
   * a denied request changes nothing. stepAirlock advances pressure
   * equalisation and hatch motion by dt. */

  var AIRLOCK_PHASES = Object.freeze(
    ['closed', 'equalizing', 'opening', 'open', 'closing']);

  function createAirlock(options) {
    var o = opts(options);
    var cabinPressurePa = Math.max(0, num(o.cabinPressurePa, 101325));
    var exteriorPressurePa = Math.max(0, num(o.exteriorPressurePa, 0));
    return {
      kind: 'airlock',
      phase: 'closed',
      hatchOpenFraction: 0,
      airlockPressurePa: Math.max(0, num(o.airlockPressurePa, cabinPressurePa)),
      cabinPressurePa: cabinPressurePa,
      exteriorPressurePa: exteriorPressurePa,
      equalizeTarget: null,        // 'cabin' | 'exterior' while equalizing
      equalizedTo: null,           // last completed equalisation side
      innerHatchOpen: !!o.innerHatchOpen,
      tolerancePa: Math.max(0, num(o.tolerancePa, 100)),
      equalizeTauS: Math.max(0.01, num(o.equalizeTauS, 20)),
      hatchRatePerS: Math.max(0.01, num(o.hatchRatePerS, 0.25)),
      vacuumThresholdPa: Math.max(0, num(o.vacuumThresholdPa, 50000)),
      requireSuitForVacuum: o.requireSuitForVacuum !== false,
      lastDenial: null
    };
  }

  function airlockCanOpen(state, context) {
    var s = state, c = opts(context);
    if (s.phase !== 'closed') {
      return { ok: false, reason: 'hatch-not-closed:' + s.phase };
    }
    if (s.innerHatchOpen) {
      return { ok: false, reason: 'inner-hatch-open' };
    }
    var exterior = Math.max(0, num(c.exteriorPressurePa, s.exteriorPressurePa));
    if (Math.abs(s.airlockPressurePa - exterior) > s.tolerancePa) {
      return { ok: false, reason: 'pressure-differential' };
    }
    if (s.requireSuitForVacuum && exterior < s.vacuumThresholdPa &&
        !c.crewSuited) {
      return { ok: false, reason: 'crew-not-suited' };
    }
    return { ok: true, reason: null };
  }

  function requestAirlock(state, action, context) {
    var s = state, c = opts(context);
    function deny(reason) {
      s.lastDenial = reason;
      return { ok: false, phase: s.phase, reason: reason };
    }
    function accept() {
      s.lastDenial = null;
      return { ok: true, phase: s.phase, reason: null };
    }
    if (c.cabinPressurePa !== undefined) {
      s.cabinPressurePa = Math.max(0, num(c.cabinPressurePa, s.cabinPressurePa));
    }
    if (c.exteriorPressurePa !== undefined) {
      s.exteriorPressurePa = Math.max(0,
        num(c.exteriorPressurePa, s.exteriorPressurePa));
    }
    if (c.innerHatchOpen !== undefined) s.innerHatchOpen = !!c.innerHatchOpen;

    switch (action) {
      case 'equalize-to-exterior':
      case 'equalize-to-cabin': {
        if (s.phase !== 'closed' || s.hatchOpenFraction > 0) {
          return deny('equalize-requires-closed-hatch');
        }
        s.equalizeTarget = action === 'equalize-to-exterior'
          ? 'exterior' : 'cabin';
        s.phase = 'equalizing';
        return accept();
      }
      case 'open': {
        var check = airlockCanOpen(s, c);
        if (!check.ok) return deny(check.reason);
        s.phase = 'opening';
        return accept();
      }
      case 'close': {
        if (s.phase !== 'open' && s.phase !== 'opening') {
          return deny('hatch-not-open');
        }
        s.phase = 'closing';
        return accept();
      }
      case 'abort-equalize': {
        if (s.phase !== 'equalizing') return deny('not-equalizing');
        s.phase = 'closed';
        s.equalizeTarget = null;
        return accept();
      }
      default:
        return deny('unknown-action:' + String(action));
    }
  }

  function stepAirlock(state, dtSeconds, context) {
    var s = state, c = opts(context);
    var dt = Math.max(0, num(dtSeconds, 0));
    if (c.cabinPressurePa !== undefined) {
      s.cabinPressurePa = Math.max(0, num(c.cabinPressurePa, s.cabinPressurePa));
    }
    if (c.exteriorPressurePa !== undefined) {
      s.exteriorPressurePa = Math.max(0,
        num(c.exteriorPressurePa, s.exteriorPressurePa));
    }
    if (c.innerHatchOpen !== undefined) s.innerHatchOpen = !!c.innerHatchOpen;
    var events = [];
    if (s.phase === 'equalizing' && dt > 0) {
      var target = s.equalizeTarget === 'exterior'
        ? s.exteriorPressurePa : s.cabinPressurePa;
      s.airlockPressurePa = target +
        (s.airlockPressurePa - target) * Math.exp(-dt / s.equalizeTauS);
      if (Math.abs(s.airlockPressurePa - target) <= s.tolerancePa) {
        /* Snap inside tolerance so the open interlock is stable, and
         * report which side we equalised to. */
        s.airlockPressurePa = target;
        s.equalizedTo = s.equalizeTarget;
        s.equalizeTarget = null;
        s.phase = 'closed';
        events.push({ type: 'airlock-equalized', to: s.equalizedTo });
      }
    } else if (s.phase === 'opening' && dt > 0) {
      s.hatchOpenFraction = clamp01(
        s.hatchOpenFraction + s.hatchRatePerS * dt);
      if (s.hatchOpenFraction >= 1) {
        s.phase = 'open';
        events.push({ type: 'hatch-open' });
      }
    } else if (s.phase === 'closing' && dt > 0) {
      s.hatchOpenFraction = clamp01(
        s.hatchOpenFraction - s.hatchRatePerS * dt);
      if (s.hatchOpenFraction <= 0) {
        s.phase = 'closed';
        s.equalizedTo = null;
        events.push({ type: 'hatch-closed' });
      }
    }
    if (s.phase === 'open') {
      /* An open hatch means the airlock is at exterior pressure. */
      s.airlockPressurePa = s.exteriorPressurePa;
    }
    return { phase: s.phase, events: events };
  }

  return {
    FALCON_TEXTURES: FALCON_TEXTURES,
    FALCON_PBR: FALCON_TEXTURES,
    MATERIALS: MATERIALS,
    INSTRUMENTS: INSTRUMENTS,
    PANELS: PANELS,
    EVA_DEFAULTS: EVA_DEFAULTS,
    AIRLOCK_PHASES: AIRLOCK_PHASES,
    getStatePath: getStatePath,
    createCockpitScene: createCockpitScene,
    validateCockpitScene: validateCockpitScene,
    readInstrument: readInstrument,
    evaluateInstruments: evaluateInstruments,
    attitudeBasis: attitudeBasis,
    quaternionFromAttitude: quaternionFromAttitude,
    attitudeFromQuaternion: attitudeFromQuaternion,
    pitchLadder: pitchLadder,
    navballState: navballState,
    progradeMarker: progradeMarker,
    createEvaAvatar: createEvaAvatar,
    stepEvaAvatar: stepEvaAvatar,
    evaSummary: evaSummary,
    createEvaAvatarScene: createEvaAvatarScene,
    createAirlock: createAirlock,
    airlockCanOpen: airlockCanOpen,
    requestAirlock: requestAirlock,
    stepAirlock: stepAirlock
  };
});
