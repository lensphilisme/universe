/*
 * universe-core.js — unified architecture core for Universe.
 *
 * Classic script, no dependencies. In the browser it attaches
 * window.UniverseCore; in Node it sets module.exports.
 *
 * Units are SI throughout (m, s, rad) unless a name says otherwise.
 * World coordinates are plain JavaScript numbers, which are double
 * precision, held in three-element arrays. Render coordinates are the
 * same arrays after subtracting a floating origin, so values handed to
 * a single-precision renderer stay small even when the world position
 * is interplanetary. Reference frames compose translation and rotation
 * only, never scale. Terrain selection, scene scaling, and altitude
 * bands are all continuous functions of altitude or camera position:
 * nothing here switches scene, so crossing a band boundary never
 * requires a reload or a coordinate reset.
 *
 * Every quantity is computed from the stated formula and the named
 * constants below. Altitude band boundaries and default thresholds are
 * named constants that callers may override; they are conventions for
 * labelling and level-of-detail decisions, not physical discontinuities.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* ---------------- named constants ---------------- */
  var C_M_PER_S = 299792458;              // speed of light, m/s (exact, SI)
  var AU_M = 149597870700;                // astronomical unit, m (exact, IAU)
  var SECONDS_PER_DAY = 86400;            // s
  var DAYS_PER_JULIAN_YEAR = 365.25;      // Julian year definition, days
  var JULIAN_YEAR_S = DAYS_PER_JULIAN_YEAR * SECONDS_PER_DAY;
  var LIGHT_YEAR_M = C_M_PER_S * JULIAN_YEAR_S;
  var DOUBLE_EPSILON = Number.EPSILON || Math.pow(2, -52);
  var SINGLE_EPSILON = Math.pow(2, -23);
  var DOUBLE_MANTISSA_BITS = 52;
  var SINGLE_MANTISSA_BITS = 23;
  var DEFAULT_REBASE_THRESHOLD_M = 10000;
  var DEFAULT_MAX_DEPTH = 16;
  var DEFAULT_ERROR_THRESHOLD = 0.001;
  var DEFAULT_MAX_TILES = 2048;
  var MAX_SUPPORTED_DEPTH = 30;
  var REFERENCE_ALTITUDE_M = 1000;
  var MIN_NEAR_M = 0.1;
  var FAR_RADIUS_FACTOR = 4;
  var FAR_ALTITUDE_FACTOR = 2;
  var DEFAULT_HYSTERESIS_FRACTION = 0.05;

  // Altitude band upper boundaries, m. The last band is unbounded.
  // Boundaries are conventional labels: near-surface, the weather layer,
  // the upper atmosphere up to the edge of space, low spaceflight
  // altitudes, orbital and cislunar altitudes out to roughly the reach
  // of a home planet's gravity, then interplanetary space.
  var BAND_NAMES = ['surface', 'troposphere', 'stratosphere', 'space', 'orbit', 'interplanetary'];
  var BAND_BOUNDARIES_M = [1000, 12000, 100000, 300000, 1500000000];

  /* ---------------- validation helpers ---------------- */
  function isFiniteNumber(v) { return typeof v === 'number' && isFinite(v); }
  function requireFinite(v, name) {
    if (!isFiniteNumber(v)) throw new TypeError('UniverseCore: ' + name + ' must be a finite number');
    return v;
  }
  function requirePositive(v, name) {
    requireFinite(v, name);
    if (v <= 0) throw new RangeError('UniverseCore: ' + name + ' must be positive');
    return v;
  }
  function requireVec3(v, name) {
    if (!v || v.length !== 3 || !isFiniteNumber(v[0]) || !isFiniteNumber(v[1]) || !isFiniteNumber(v[2])) {
      throw new TypeError('UniverseCore: ' + name + ' must be a finite three-element array');
    }
    return v;
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  /* ---------------- double-precision vectors ---------------- */
  // A Vec3 is a plain array of three double-precision numbers. Helpers
  // never mutate their inputs; every result is a fresh array.
  function vec3(x, y, z) {
    return [requireFinite(x, 'x'), requireFinite(y, 'y'), requireFinite(z, 'z')];
  }
  function vClone(a) { requireVec3(a, 'vector'); return [a[0], a[1], a[2]]; }
  function vAdd(a, b) { requireVec3(a, 'a'); requireVec3(b, 'b'); return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vSub(a, b) { requireVec3(a, 'a'); requireVec3(b, 'b'); return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vScale(a, s) { requireVec3(a, 'a'); requireFinite(s, 'scale'); return [a[0] * s, a[1] * s, a[2] * s]; }
  function vNegate(a) { requireVec3(a, 'a'); return [-a[0], -a[1], -a[2]]; }
  function vDot(a, b) { requireVec3(a, 'a'); requireVec3(b, 'b'); return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vCross(a, b) {
    requireVec3(a, 'a'); requireVec3(b, 'b');
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function vLengthSq(a) { return vDot(a, a); }
  function vLength(a) { return Math.sqrt(vLengthSq(a)); }
  function vDistance(a, b) { return vLength(vSub(a, b)); }
  function vNormalize(a) {
    var len = vLength(a);
    if (len === 0) throw new RangeError('UniverseCore: cannot normalize a zero vector');
    return vScale(a, 1 / len);
  }
  function vLerp(a, b, t) {
    requireFinite(t, 't');
    return vAdd(a, vScale(vSub(b, a), t));
  }
  function vEquals(a, b) {
    requireVec3(a, 'a'); requireVec3(b, 'b');
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  }
  function angleBetween(a, b) {
    var denom = vLength(a) * vLength(b);
    if (denom === 0) throw new RangeError('UniverseCore: angle needs non-zero vectors');
    return Math.acos(clamp(vDot(a, b) / denom, -1, 1));
  }

  var Vec3 = {
    create: vec3, clone: vClone, add: vAdd, sub: vSub, scale: vScale,
    negate: vNegate, dot: vDot, cross: vCross, length: vLength,
    lengthSq: vLengthSq, distance: vDistance, normalize: vNormalize,
    lerp: vLerp, equals: vEquals, angleBetween: angleBetween
  };

  /* ---------------- astronomical units and precision ---------------- */
  function metersToAU(m) { return requireFinite(m, 'meters') / AU_M; }
  function auToMeters(au) { return requireFinite(au, 'au') * AU_M; }
  function metersToLightYears(m) { return requireFinite(m, 'meters') / LIGHT_YEAR_M; }
  function lightYearsToMeters(ly) { return requireFinite(ly, 'lightYears') * LIGHT_YEAR_M; }
  function auToLightYears(au) { return metersToLightYears(auToMeters(au)); }
  function lightYearsToAU(ly) { return metersToAU(lightYearsToMeters(ly)); }

  // Spacing between adjacent representable numbers near a magnitude.
  // For a binary floating-point format the spacing doubles at each
  // power of two, so it is set by the exponent of the magnitude and
  // the number of stored mantissa bits.
  function ulpOf(value, mantissaBits) {
    requireFinite(value, 'value');
    var bits = mantissaBits === undefined ? DOUBLE_MANTISSA_BITS : mantissaBits;
    var magnitude = Math.abs(value);
    if (magnitude === 0) return Number.MIN_VALUE;
    var exponent = Math.floor(Math.log2(magnitude));
    return Math.pow(2, exponent - bits);
  }
  function singleUlpOf(value) { return ulpOf(value, SINGLE_MANTISSA_BITS); }

  // Precision available at a distance from the coordinate origin.
  // Absolute error is half the spacing, the worst rounding error when
  // a real value is stored; relative error is half the machine epsilon
  // at any magnitude. The single-precision figures show why world
  // coordinates must be rebased before rendering.
  function precisionAt(distanceM) {
    requireFinite(distanceM, 'distanceM');
    var doubleUlp = ulpOf(distanceM);
    var singleUlp = singleUlpOf(distanceM);
    return {
      distance: distanceM,
      doubleUlp: doubleUlp,
      doubleAbsoluteError: doubleUlp / 2,
      doubleRelativeError: DOUBLE_EPSILON / 2,
      singleUlp: singleUlp,
      singleAbsoluteError: singleUlp / 2,
      singleRelativeError: SINGLE_EPSILON / 2
    };
  }

  // Guard: is double precision at this distance fine enough to resolve
  // the required resolution? Margin above unity means it is.
  function precisionGuard(distanceM, requiredResolutionM) {
    requirePositive(requiredResolutionM, 'requiredResolutionM');
    var p = precisionAt(distanceM);
    p.requiredResolution = requiredResolutionM;
    p.margin = requiredResolutionM / p.doubleUlp;
    p.ok = p.doubleUlp <= requiredResolutionM;
    return p;
  }

  // Spherical coordinates: radius m, latitude and longitude rad, with
  // longitude measured from the positive x axis toward positive y and
  // latitude from the xy plane toward positive z.
  function cartesianToSpherical(p) {
    requireVec3(p, 'position');
    var radius = vLength(p);
    if (radius === 0) return { radius: 0, latitude: 0, longitude: 0 };
    return {
      radius: radius,
      latitude: Math.asin(clamp(p[2] / radius, -1, 1)),
      longitude: Math.atan2(p[1], p[0])
    };
  }
  function sphericalToCartesian(radius, latitude, longitude) {
    requireFinite(radius, 'radius'); requireFinite(latitude, 'latitude'); requireFinite(longitude, 'longitude');
    var cosLat = Math.cos(latitude);
    return [radius * cosLat * Math.cos(longitude), radius * cosLat * Math.sin(longitude), radius * Math.sin(latitude)];
  }

  /* ---------------- floating origin ---------------- */
  // The origin is a double-precision world position. Render positions
  // are world minus origin, so they stay small near the camera however
  // far the camera is from the world origin. Rebasing moves only the
  // origin; world positions themselves are never rewritten, so a
  // rebase cannot change where anything is.
  function FloatingOrigin(origin) {
    this.origin = origin === undefined ? [0, 0, 0] : vClone(requireVec3(origin, 'origin'));
  }
  FloatingOrigin.prototype.toRender = function (worldPos) {
    return vSub(requireVec3(worldPos, 'worldPos'), this.origin);
  };
  FloatingOrigin.prototype.fromRender = function (renderPos) {
    return vAdd(requireVec3(renderPos, 'renderPos'), this.origin);
  };
  FloatingOrigin.prototype.distanceFromOrigin = function (worldPos) {
    return vDistance(requireVec3(worldPos, 'worldPos'), this.origin);
  };
  // Move the origin onto the given world position. Returns the shift
  // that was applied to the origin; render positions shift by the
  // negation of the returned value.
  FloatingOrigin.prototype.rebaseTo = function (newOrigin) {
    requireVec3(newOrigin, 'newOrigin');
    var shift = vSub(newOrigin, this.origin);
    this.origin = vClone(newOrigin);
    return shift;
  };
  // Rebase onto the camera only when it has drifted farther than the
  // threshold from the current origin. Returns the applied shift, or
  // a zero vector when no rebase was needed.
  FloatingOrigin.prototype.rebaseIfNeeded = function (cameraWorldPos, thresholdM) {
    requireVec3(cameraWorldPos, 'cameraWorldPos');
    var threshold = thresholdM === undefined ? DEFAULT_REBASE_THRESHOLD_M : requirePositive(thresholdM, 'thresholdM');
    if (this.distanceFromOrigin(cameraWorldPos) <= threshold) return [0, 0, 0];
    return this.rebaseTo(cameraWorldPos);
  };
  function createFloatingOrigin(origin) { return new FloatingOrigin(origin); }

  /* ---------------- quaternions ---------------- */
  // Quaternions are [x, y, z, w] and rotate local vectors into the
  // parent frame. Multiplication composes so that the right-hand
  // rotation is applied first, matching matrix composition order.
  function quatIdentity() { return [0, 0, 0, 1]; }
  function requireQuat(q, name) {
    if (!q || q.length !== 4 || !isFiniteNumber(q[0]) || !isFiniteNumber(q[1]) ||
        !isFiniteNumber(q[2]) || !isFiniteNumber(q[3])) {
      throw new TypeError('UniverseCore: ' + name + ' must be a finite four-element array');
    }
    return q;
  }
  function quatNormalize(q) {
    requireQuat(q, 'quaternion');
    var len = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
    if (len === 0) throw new RangeError('UniverseCore: cannot normalize a zero quaternion');
    return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
  }
  function quatConjugate(q) { requireQuat(q, 'quaternion'); return [-q[0], -q[1], -q[2], q[3]]; }
  function quatInverse(q) {
    requireQuat(q, 'quaternion');
    var normSq = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3];
    if (normSq === 0) throw new RangeError('UniverseCore: cannot invert a zero quaternion');
    var c = quatConjugate(q);
    return [c[0] / normSq, c[1] / normSq, c[2] / normSq, c[3] / normSq];
  }
  function quatMultiply(a, b) {
    requireQuat(a, 'a'); requireQuat(b, 'b');
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
  }
  function quatFromAxisAngle(axis, angleRad) {
    requireFinite(angleRad, 'angleRad');
    var n = vNormalize(axis);
    var half = angleRad / 2;
    var s = Math.sin(half);
    return [n[0] * s, n[1] * s, n[2] * s, Math.cos(half)];
  }
  function quatRotate(q, v) {
    requireQuat(q, 'quaternion'); requireVec3(v, 'vector');
    var u = [q[0], q[1], q[2]];
    var uv = vCross(u, v);
    var uuv = vCross(u, uv);
    return vAdd(v, vAdd(vScale(uv, 2 * q[3]), vScale(uuv, 2)));
  }

  /* ---------------- hierarchical reference frames ---------------- */
  // A frame's position and velocity are expressed in its parent frame;
  // its quaternion rotates frame-local vectors into the parent frame.
  // Velocity composition assumes orientations are fixed at the instant
  // evaluated, so no rotational transport term is included. A root
  // frame's parent is the world itself.
  function Frame(options) {
    var opts = options || {};
    if (typeof opts === 'string') opts = { name: opts };
    this.name = opts.name === undefined ? '' : String(opts.name);
    this.parent = null;
    this.position = opts.position === undefined ? [0, 0, 0] : vClone(requireVec3(opts.position, 'position'));
    this.velocity = opts.velocity === undefined ? [0, 0, 0] : vClone(requireVec3(opts.velocity, 'velocity'));
    this.quaternion = opts.quaternion === undefined ? quatIdentity() : quatNormalize(opts.quaternion);
    if (opts.parent !== undefined && opts.parent !== null) this.setParent(opts.parent);
  }
  Frame.prototype.setParent = function (parent) {
    if (parent !== null && !(parent instanceof Frame)) {
      throw new TypeError('UniverseCore: parent must be a Frame or null');
    }
    var cursor = parent;
    while (cursor) {
      if (cursor === this) throw new RangeError('UniverseCore: frame parent chain would form a cycle');
      cursor = cursor.parent;
    }
    this.parent = parent;
    return this;
  };
  Frame.prototype.addChild = function (options) {
    var opts = typeof options === 'string' ? { name: options } : (options || {});
    var child = new Frame(opts);
    child.setParent(this);
    return child;
  };
  Frame.prototype.root = function () {
    var cursor = this;
    while (cursor.parent) cursor = cursor.parent;
    return cursor;
  };
  Frame.prototype.depth = function () {
    var d = 0;
    var cursor = this;
    while (cursor.parent) { d += 1; cursor = cursor.parent; }
    return d;
  };
  // Chain from the root down to this frame, inclusive.
  Frame.prototype.chain = function () {
    var out = [];
    var cursor = this;
    while (cursor) { out.push(cursor); cursor = cursor.parent; }
    return out.reverse();
  };
  Frame.prototype.isAncestorOf = function (other) {
    var cursor = other;
    while (cursor) {
      if (cursor === this) return true;
      cursor = cursor.parent;
    }
    return false;
  };
  Frame.prototype.worldQuaternion = function () {
    var q = quatIdentity();
    var chain = this.chain();
    for (var i = 0; i < chain.length; i += 1) q = quatMultiply(q, chain[i].quaternion);
    return quatNormalize(q);
  };
  Frame.prototype.worldPosition = function () {
    if (!this.parent) return vClone(this.position);
    return vAdd(this.parent.worldPosition(), quatRotate(this.parent.worldQuaternion(), this.position));
  };
  Frame.prototype.worldVelocity = function () {
    if (!this.parent) return vClone(this.velocity);
    return vAdd(this.parent.worldVelocity(), quatRotate(this.parent.worldQuaternion(), this.velocity));
  };
  Frame.prototype.localToWorld = function (point) {
    requireVec3(point, 'point');
    return vAdd(this.worldPosition(), quatRotate(this.worldQuaternion(), point));
  };
  Frame.prototype.worldToLocal = function (point) {
    requireVec3(point, 'point');
    return quatRotate(quatInverse(this.worldQuaternion()), vSub(point, this.worldPosition()));
  };
  Frame.prototype.localDirectionToWorld = function (direction) {
    return quatRotate(this.worldQuaternion(), requireVec3(direction, 'direction'));
  };
  Frame.prototype.worldDirectionToLocal = function (direction) {
    return quatRotate(quatInverse(this.worldQuaternion()), requireVec3(direction, 'direction'));
  };

  function commonAncestor(a, b) {
    if (!(a instanceof Frame) || !(b instanceof Frame)) {
      throw new TypeError('UniverseCore: commonAncestor needs two Frames');
    }
    var seen = [];
    var cursor = a;
    while (cursor) { seen.push(cursor); cursor = cursor.parent; }
    cursor = b;
    while (cursor) {
      if (seen.indexOf(cursor) !== -1) return cursor;
      cursor = cursor.parent;
    }
    return null;
  }

  // Express a point given in this frame in an ancestor frame by
  // applying each intervening frame transform on the way up.
  function pointUpTo(frame, ancestor, point) {
    var p = vClone(point);
    var cursor = frame;
    while (cursor !== ancestor) {
      p = vAdd(quatRotate(cursor.quaternion, p), cursor.position);
      cursor = cursor.parent;
    }
    return p;
  }
  // Express a point given in an ancestor frame in a descendant frame
  // by applying inverse transforms on the way down.
  function pointDownFrom(ancestor, frame, point) {
    var path = [];
    var cursor = frame;
    while (cursor !== ancestor) { path.push(cursor); cursor = cursor.parent; }
    var p = vClone(point);
    for (var i = path.length - 1; i >= 0; i -= 1) {
      p = quatRotate(quatInverse(path[i].quaternion), vSub(p, path[i].position));
    }
    return p;
  }
  // Transform a point between frames through their common ancestor, so
  // shared motion above the ancestor cancels instead of being added
  // and subtracted at interplanetary magnitude. Frames in separate
  // trees meet in the world above their roots.
  Frame.prototype.transformPointTo = function (other, point) {
    if (!(other instanceof Frame)) throw new TypeError('UniverseCore: other must be a Frame');
    requireVec3(point, 'point');
    if (other === this) return vClone(point);
    var ancestor = commonAncestor(this, other);
    if (!ancestor) return other.worldToLocal(this.localToWorld(point));
    return pointDownFrom(ancestor, other, pointUpTo(this, ancestor, point));
  };
  // Directions and velocities rotate between frames without translation.
  Frame.prototype.transformDirectionTo = function (other, direction) {
    if (!(other instanceof Frame)) throw new TypeError('UniverseCore: other must be a Frame');
    requireVec3(direction, 'direction');
    var ancestor = commonAncestor(this, other);
    if (!ancestor) return other.worldDirectionToLocal(this.localDirectionToWorld(direction));
    var d = vClone(direction);
    var cursor = this;
    while (cursor !== ancestor) { d = quatRotate(cursor.quaternion, d); cursor = cursor.parent; }
    var path = [];
    cursor = other;
    while (cursor !== ancestor) { path.push(cursor); cursor = cursor.parent; }
    for (var i = path.length - 1; i >= 0; i -= 1) {
      d = quatRotate(quatInverse(path[i].quaternion), d);
    }
    return d;
  };
  function createFrame(options) { return new Frame(options); }

  /* ---------------- spherical terrain quadtree ---------------- */
  // Cube-sphere faces: each face has an outward normal and two tangent
  // axes. A tile at a given level is addressed by integer coordinates
  // within its face grid; its corners and centre are projected onto
  // the sphere, so tiles shrink toward face corners exactly as the
  // cube projection dictates.
  var CUBE_FACES = [
    { name: '+x', normal: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
    { name: '-x', normal: [-1, 0, 0], u: [0, -1, 0], v: [0, 0, 1] },
    { name: '+y', normal: [0, 1, 0], u: [-1, 0, 0], v: [0, 0, 1] },
    { name: '-y', normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { name: '+z', normal: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { name: '-z', normal: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] }
  ];

  function tileUvBounds(level, x, y) {
    var n = Math.pow(2, level);
    return {
      uMin: -1 + (2 * x) / n, uMax: -1 + (2 * (x + 1)) / n,
      vMin: -1 + (2 * y) / n, vMax: -1 + (2 * (y + 1)) / n
    };
  }
  function faceDirection(face, u, v) {
    var f = CUBE_FACES[face];
    return vNormalize(vAdd(f.normal, vAdd(vScale(f.u, u), vScale(f.v, v))));
  }
  function tileCenterDirection(face, level, x, y) {
    var b = tileUvBounds(level, x, y);
    return faceDirection(face, (b.uMin + b.uMax) / 2, (b.vMin + b.vMax) / 2);
  }

  // Build one tile record. Angular size is the tile diameter as seen
  // from the planet centre; geometric error is the sagitta of that
  // arc, the largest gap between a flat tile and the sphere; projected
  // error is that gap relative to the camera distance, an angular
  // estimate of how visible the approximation is.
  function makeTile(face, level, x, y, planetRadius, cameraPosition) {
    var b = tileUvBounds(level, x, y);
    var centerDirection = faceDirection(face, (b.uMin + b.uMax) / 2, (b.vMin + b.vMax) / 2);
    var corners = [
      faceDirection(face, b.uMin, b.vMin), faceDirection(face, b.uMax, b.vMin),
      faceDirection(face, b.uMin, b.vMax), faceDirection(face, b.uMax, b.vMax)
    ];
    var angularRadius = 0;
    for (var i = 0; i < corners.length; i += 1) {
      angularRadius = Math.max(angularRadius, angleBetween(centerDirection, corners[i]));
    }
    var angularSize = 2 * angularRadius;
    var geometricError = planetRadius * (1 - Math.cos(angularRadius));
    var center = vScale(centerDirection, planetRadius);
    var distance = vDistance(cameraPosition, center);
    return {
      face: face,
      faceName: CUBE_FACES[face].name,
      level: level,
      x: x,
      y: y,
      angularSize: angularSize,
      geometricError: geometricError,
      projectedError: distance === 0 ? Infinity : geometricError / distance,
      centerDirection: centerDirection,
      center: center,
      distance: distance
    };
  }

  // Central angle of the visible cap for a camera outside the sphere.
  // A camera at or below the surface sees in every direction, so no
  // horizon culling applies there.
  function horizonAngle(cameraDistance, planetRadius) {
    requireFinite(cameraDistance, 'cameraDistance');
    requirePositive(planetRadius, 'planetRadius');
    if (cameraDistance <= planetRadius) return Math.PI;
    return Math.acos(clamp(planetRadius / cameraDistance, -1, 1));
  }

  function tileBeyondHorizon(tile, cameraDirection, horizon) {
    if (!cameraDirection) return false;
    var centreAngle = angleBetween(tile.centerDirection, cameraDirection);
    return centreAngle > horizon + tile.angularSize / 2;
  }
  function tileOrder(a, b) {
    if (a.face !== b.face) return a.face - b.face;
    if (a.level !== b.level) return a.level - b.level;
    if (a.x !== b.x) return a.x - b.x;
    return a.y - b.y;
  }

  // Select leaf tiles for a camera at a planet-centred position.
  // Refinement is best-first: the visible tile with the largest
  // projected error splits next, so detail concentrates near the
  // sub-camera point, the tile count never exceeds the cap, and the
  // result is deterministic for identical inputs. Tiles beyond the
  // horizon are culled before refinement and never returned.
  function selectTerrainTiles(cameraPosition, planetRadius, options) {
    requireVec3(cameraPosition, 'cameraPosition');
    requirePositive(planetRadius, 'planetRadius');
    var opts = options || {};
    if (typeof opts === 'number') opts = { maxDepth: opts };
    var maxDepth = opts.maxDepth === undefined ? DEFAULT_MAX_DEPTH : opts.maxDepth;
    var errorThreshold = opts.errorThreshold === undefined ? DEFAULT_ERROR_THRESHOLD : opts.errorThreshold;
    var maxTiles = opts.maxTiles === undefined ? DEFAULT_MAX_TILES : opts.maxTiles;
    if (!isFiniteNumber(maxDepth) || Math.floor(maxDepth) !== maxDepth || maxDepth < 0) {
      throw new RangeError('UniverseCore: maxDepth must be a non-negative integer');
    }
    maxDepth = Math.min(maxDepth, MAX_SUPPORTED_DEPTH);
    requirePositive(errorThreshold, 'errorThreshold');
    if (!isFiniteNumber(maxTiles) || Math.floor(maxTiles) !== maxTiles || maxTiles < 1) {
      throw new RangeError('UniverseCore: maxTiles must be a positive integer');
    }

    var cameraDistance = vLength(cameraPosition);
    var cameraDirection = cameraDistance === 0 ? null : vScale(cameraPosition, 1 / cameraDistance);
    var horizon = horizonAngle(cameraDistance, planetRadius);

    var leaves = [];
    var face;
    for (face = 0; face < CUBE_FACES.length; face += 1) {
      var rootTile = makeTile(face, 0, 0, 0, planetRadius, cameraPosition);
      if (!tileBeyondHorizon(rootTile, cameraDirection, horizon)) leaves.push(rootTile);
    }
    if (leaves.length > maxTiles) leaves = leaves.slice(0, maxTiles);

    for (;;) {
      var bestIndex = -1;
      var i;
      for (i = 0; i < leaves.length; i += 1) {
        var candidate = leaves[i];
        if (candidate.level >= maxDepth) continue;
        if (!(candidate.projectedError > errorThreshold)) continue;
        if (bestIndex === -1 ||
            candidate.projectedError > leaves[bestIndex].projectedError ||
            (candidate.projectedError === leaves[bestIndex].projectedError &&
             tileOrder(candidate, leaves[bestIndex]) < 0)) {
          bestIndex = i;
        }
      }
      if (bestIndex === -1) break;
      var parent = leaves[bestIndex];
      var children = [];
      var dx, dy;
      for (dx = 0; dx < 2; dx += 1) {
        for (dy = 0; dy < 2; dy += 1) {
          var child = makeTile(parent.face, parent.level + 1,
            parent.x * 2 + dx, parent.y * 2 + dy, planetRadius, cameraPosition);
          if (!tileBeyondHorizon(child, cameraDirection, horizon)) children.push(child);
        }
      }
      if (leaves.length - 1 + children.length > maxTiles) break;
      leaves.splice.apply(leaves, [bestIndex, 1].concat(children));
    }

    leaves.sort(tileOrder);
    return leaves;
  }

  /* ---------------- continuous scale helpers ---------------- */
  // Logarithmic depth parameters as continuous functions of altitude:
  // the near plane grows gently with altitude while the far plane
  // always covers the planet and the space beyond it, so the pair
  // never jumps as the camera climbs. The coefficient maps view depth
  // into logarithmic depth-buffer space.
  function logDepthParameters(altitudeM, planetRadiusM, options) {
    requireFinite(altitudeM, 'altitudeM');
    requirePositive(planetRadiusM, 'planetRadiusM');
    var opts = options || {};
    var altitude = Math.max(0, altitudeM);
    var minNear = opts.minNear === undefined ? MIN_NEAR_M : requirePositive(opts.minNear, 'minNear');
    var reference = opts.referenceAltitude === undefined ? REFERENCE_ALTITUDE_M
      : requirePositive(opts.referenceAltitude, 'referenceAltitude');
    var near = minNear * (1 + altitude / reference);
    var far = FAR_RADIUS_FACTOR * planetRadiusM + FAR_ALTITUDE_FACTOR * altitude;
    if (!(far > near)) far = near * 2;
    return {
      near: near,
      far: far,
      ratio: far / near,
      coefficient: 1 / Math.log2(far / near)
    };
  }

  // Scene distance for an altitude under a logarithmic compression:
  // near the ground scene units track metres, and each further decade
  // of altitude adds a bounded increment, so ground and interplanetary
  // altitudes share one continuous mapping with a smooth inverse.
  function altitudeToSceneDistance(altitudeM, referenceAltitudeM) {
    requireFinite(altitudeM, 'altitudeM');
    var reference = referenceAltitudeM === undefined ? REFERENCE_ALTITUDE_M
      : requirePositive(referenceAltitudeM, 'referenceAltitudeM');
    var altitude = Math.max(0, altitudeM);
    return reference * Math.log1p(altitude / reference);
  }
  function sceneDistanceToAltitude(sceneDistance, referenceAltitudeM) {
    requireFinite(sceneDistance, 'sceneDistance');
    var reference = referenceAltitudeM === undefined ? REFERENCE_ALTITUDE_M
      : requirePositive(referenceAltitudeM, 'referenceAltitudeM');
    return reference * Math.expm1(Math.max(0, sceneDistance) / reference);
  }
  // Local scene scale, scene units per metre: the derivative of the
  // altitude mapping above, so scale and distance always agree.
  function sceneScaleForAltitude(altitudeM, referenceAltitudeM) {
    requireFinite(altitudeM, 'altitudeM');
    var reference = referenceAltitudeM === undefined ? REFERENCE_ALTITUDE_M
      : requirePositive(referenceAltitudeM, 'referenceAltitudeM');
    var altitude = Math.max(0, altitudeM);
    return 1 / (1 + altitude / reference);
  }

  // Drop of the surface below the tangent plane at a surface distance,
  // in the algebraically stable form that avoids cancellation when the
  // distance is small compared with the radius.
  function curvatureDrop(distanceM, planetRadiusM) {
    requireFinite(distanceM, 'distanceM');
    requirePositive(planetRadiusM, 'planetRadiusM');
    var d = Math.abs(distanceM);
    return (d * d) / (Math.sqrt(planetRadiusM * planetRadiusM + d * d) + planetRadiusM);
  }
  function horizonDistance(altitudeM, planetRadiusM) {
    requireFinite(altitudeM, 'altitudeM');
    requirePositive(planetRadiusM, 'planetRadiusM');
    var altitude = Math.max(0, altitudeM);
    return Math.sqrt(altitude * (2 * planetRadiusM + altitude));
  }
  function horizonDipAngle(altitudeM, planetRadiusM) {
    requireFinite(altitudeM, 'altitudeM');
    requirePositive(planetRadiusM, 'planetRadiusM');
    var altitude = Math.max(0, altitudeM);
    return Math.acos(clamp(planetRadiusM / (planetRadiusM + altitude), -1, 1));
  }

  /* ---------------- seamless altitude bands ---------------- */
  function bandIndexForAltitude(altitudeM, boundaries) {
    requireFinite(altitudeM, 'altitudeM');
    var bounds = boundaries || BAND_BOUNDARIES_M;
    for (var i = 0; i < bounds.length; i += 1) {
      if (altitudeM < bounds[i]) return i;
    }
    return bounds.length;
  }
  function altitudeBand(altitudeM, boundaries) {
    return BAND_NAMES[bandIndexForAltitude(altitudeM, boundaries)];
  }

  // Band state machine with hysteresis: rising past a boundary needs
  // altitude above it by the hysteresis fraction, and falling back
  // needs altitude below it by the same fraction, so hovering near a
  // boundary cannot oscillate the band. Bands only label the regime;
  // coordinates, scale, and terrain are continuous across them, so an
  // update never asks for a scene switch.
  function AltitudeBandMachine(initialAltitudeM, options) {
    var opts = options || {};
    this.boundaries = opts.boundaries ? opts.boundaries.slice() : BAND_BOUNDARIES_M.slice();
    if (this.boundaries.length !== BAND_NAMES.length - 1) {
      throw new RangeError('UniverseCore: boundaries must separate every pair of bands');
    }
    for (var i = 0; i < this.boundaries.length; i += 1) {
      requirePositive(this.boundaries[i], 'boundary');
      if (i > 0 && !(this.boundaries[i] > this.boundaries[i - 1])) {
        throw new RangeError('UniverseCore: boundaries must increase');
      }
    }
    this.hysteresisFraction = opts.hysteresisFraction === undefined
      ? DEFAULT_HYSTERESIS_FRACTION : requireFinite(opts.hysteresisFraction, 'hysteresisFraction');
    if (this.hysteresisFraction < 0 || this.hysteresisFraction >= 1) {
      throw new RangeError('UniverseCore: hysteresisFraction must lie in the unit interval');
    }
    this.index = bandIndexForAltitude(initialAltitudeM === undefined ? 0 : initialAltitudeM, this.boundaries);
  }
  AltitudeBandMachine.prototype.band = function () { return BAND_NAMES[this.index]; };
  AltitudeBandMachine.prototype.reset = function (altitudeM) {
    this.index = bandIndexForAltitude(altitudeM, this.boundaries);
    return this.band();
  };
  AltitudeBandMachine.prototype.update = function (altitudeM) {
    requireFinite(altitudeM, 'altitudeM');
    var previousBand = this.band();
    while (this.index < this.boundaries.length &&
           altitudeM > this.boundaries[this.index] * (1 + this.hysteresisFraction)) {
      this.index += 1;
    }
    while (this.index > 0 &&
           altitudeM < this.boundaries[this.index - 1] * (1 - this.hysteresisFraction)) {
      this.index -= 1;
    }
    var band = this.band();
    return {
      band: band,
      previousBand: previousBand,
      changed: band !== previousBand,
      altitude: altitudeM,
      continuous: true,
      sceneSwitch: false
    };
  };
  function createAltitudeBandMachine(initialAltitudeM, options) {
    return new AltitudeBandMachine(initialAltitudeM, options);
  }

  /* ---------------- public API ---------------- */
  return {
    C_M_PER_S: C_M_PER_S,
    AU_M: AU_M,
    JULIAN_YEAR_S: JULIAN_YEAR_S,
    LIGHT_YEAR_M: LIGHT_YEAR_M,
    DOUBLE_EPSILON: DOUBLE_EPSILON,
    SINGLE_EPSILON: SINGLE_EPSILON,
    DEFAULT_REBASE_THRESHOLD_M: DEFAULT_REBASE_THRESHOLD_M,
    DEFAULT_MAX_DEPTH: DEFAULT_MAX_DEPTH,
    DEFAULT_ERROR_THRESHOLD: DEFAULT_ERROR_THRESHOLD,
    DEFAULT_MAX_TILES: DEFAULT_MAX_TILES,
    REFERENCE_ALTITUDE_M: REFERENCE_ALTITUDE_M,
    BAND_NAMES: BAND_NAMES.slice(),
    BAND_BOUNDARIES_M: BAND_BOUNDARIES_M.slice(),
    CUBE_FACES: CUBE_FACES,

    Vec3: Vec3,
    vec3: vec3, vClone: vClone, vAdd: vAdd, vSub: vSub, vScale: vScale,
    vNegate: vNegate, vDot: vDot, vCross: vCross, vLength: vLength,
    vLengthSq: vLengthSq, vDistance: vDistance, vNormalize: vNormalize,
    vLerp: vLerp, vEquals: vEquals, angleBetween: angleBetween,

    metersToAU: metersToAU, auToMeters: auToMeters,
    metersToLightYears: metersToLightYears, lightYearsToMeters: lightYearsToMeters,
    auToLightYears: auToLightYears, lightYearsToAU: lightYearsToAU,
    ulpOf: ulpOf, singleUlpOf: singleUlpOf,
    precisionAt: precisionAt, precisionGuard: precisionGuard,
    cartesianToSpherical: cartesianToSpherical,
    sphericalToCartesian: sphericalToCartesian,

    FloatingOrigin: FloatingOrigin,
    createFloatingOrigin: createFloatingOrigin,

    quatIdentity: quatIdentity, quatNormalize: quatNormalize,
    quatConjugate: quatConjugate, quatInverse: quatInverse,
    quatMultiply: quatMultiply, quatFromAxisAngle: quatFromAxisAngle,
    quatRotate: quatRotate,

    Frame: Frame, createFrame: createFrame, commonAncestor: commonAncestor,

    tileCenterDirection: tileCenterDirection,
    horizonAngle: horizonAngle,
    selectTerrainTiles: selectTerrainTiles,

    logDepthParameters: logDepthParameters,
    altitudeToSceneDistance: altitudeToSceneDistance,
    sceneDistanceToAltitude: sceneDistanceToAltitude,
    sceneScaleForAltitude: sceneScaleForAltitude,
    curvatureDrop: curvatureDrop,
    horizonDistance: horizonDistance,
    horizonDipAngle: horizonDipAngle,

    bandIndexForAltitude: bandIndexForAltitude,
    altitudeBand: altitudeBand,
    AltitudeBandMachine: AltitudeBandMachine,
    createAltitudeBandMachine: createAltitudeBandMachine
  };
});
