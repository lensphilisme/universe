/*
 * universe-scene.js — single continuous scene graph for Universe (phase 3).
 *
 * Classic script. In the browser it attaches window.UniverseScene and
 * reads window.UniverseCore; in Node it require()s ./universe-core.js
 * and sets module.exports (same pattern as universe-falcon.js).
 * No DOM and no three.js dependency: plain double-precision math only,
 * so the whole module is node-testable. The renderer consumes the
 * camera-relative transforms this module computes; it never owns state.
 *
 * One scene, no switches. There is exactly one registry of frames,
 * bodies, and objects, in one world coordinate system (SI: m, s, rad).
 * Altitude bands (surface / atmosphere / orbit / deep) are labels with
 * hysteresis, computed from camera altitude; crossing a band boundary
 * changes the label and nothing else — no object is created, destroyed,
 * moved, or re-based, so position and velocity are continuous across
 * every transition by construction. A floating origin (UniverseCore)
 * keeps render coordinates small: render position = world position
 * minus origin, rebased onto the camera whenever the camera strays
 * past a threshold. Rebasing moves only the origin; world positions
 * are never rewritten.
 *
 * Reference frames form a hierarchy. Each body contributes two frames:
 * "<id>:inertial" (non-rotating, centred on the body, positioned in its
 * parent) and "<id>:fixed" (body-fixed, rotating about the body's axis
 * at its rotation rate). Objects attach to any frame — a launch pad to
 * "earth:fixed", a spacecraft to "earth:inertial", later to
 * "moon:inertial" — or to another object. World velocity composition
 * includes the rotational transport term omega x r, so a pad fixed on
 * a rotating Earth correctly carries its inertial surface velocity.
 * reparentObject(..., { preserveWorld: true }) re-expresses an object
 * in a new frame with world position, velocity, and orientation
 * unchanged, which is how a vehicle hands off Earth-fixed -> inertial
 * -> Moon-fixed without a jump.
 *
 * Honest limits: this module is kinematics and bookkeeping, not
 * physics. It does not integrate gravity (universe-sim.js /
 * universe-falcon.js own that); body and object states are either set
 * by the caller each step (ephemeris / physics engine) or advanced
 * linearly by advance(dt) for free-drifting objects and rotating
 * bodies — do not mix both for the same node. Angular velocity is
 * treated as constant between updates. Band boundaries are labelling
 * conventions (1 km, the 100 km Karman line, 1.5 million km — beyond
 * the Moon, near Earth's Hill radius, matching universe-core.js), not
 * physical discontinuities. Rendering, frustum culling, and LOD
 * selection live elsewhere (universe-core.js selectTerrainTiles,
 * universe-stream.js).
 */
(function (root, factory) {
  'use strict';
  var Core = null;
  if (typeof module !== 'undefined' && module.exports &&
      typeof require === 'function') {
    Core = require('./universe-core.js');
  } else if (root) {
    Core = root.UniverseCore;
  }
  if (!Core) throw new Error('UniverseScene: universe-core.js must load first');
  var api = factory(Core);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseScene = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (Core) {
  'use strict';

  /* ---------------- named constants ---------------- */
  // Band upper boundaries, m of altitude above the focus body. The
  // last band is unbounded. Values match universe-core.js conventions:
  // surface to 1 km, atmosphere to the 100 km Karman line, orbit /
  // cislunar out to 1.5 million km (the Moon at 384,400 km is well
  // inside), deep space beyond.
  var BAND_NAMES = ['surface', 'atmosphere', 'orbit', 'deep'];
  var BAND_BOUNDARIES_M = [1000, 100000, 1500000000];
  var DEFAULT_HYSTERESIS_FRACTION = 0.05;
  var DEFAULT_REBASE_THRESHOLD_M = Core.DEFAULT_REBASE_THRESHOLD_M || 10000;
  var ROOT_FRAME_ID = 'inertial';

  /* ---------------- validation helpers ---------------- */
  function isFiniteNumber(v) { return typeof v === 'number' && isFinite(v); }
  function requireFinite(v, name) {
    if (!isFiniteNumber(v)) throw new TypeError('UniverseScene: ' + name + ' must be a finite number');
    return v;
  }
  function requireVec3(v, name) {
    if (!v || v.length !== 3 || !isFiniteNumber(v[0]) || !isFiniteNumber(v[1]) || !isFiniteNumber(v[2])) {
      throw new TypeError('UniverseScene: ' + name + ' must be a finite three-element array');
    }
    return [v[0], v[1], v[2]];
  }
  function requireId(id, name) {
    if (typeof id !== 'string' || id.length === 0) {
      throw new TypeError('UniverseScene: ' + (name || 'id') + ' must be a non-empty string');
    }
    return id;
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  /* ---------------- altitude bands with hysteresis ---------------- */
  // Same algorithm as UniverseCore.AltitudeBandMachine, with this
  // module's four band names. Hysteresis means the altitude must cross
  // a boundary by the hysteresis fraction before the label flips, so
  // hovering on a boundary cannot flap the band. The band is a label
  // for HUD / LOD policy only; it never switches scene or state.
  function bandIndexForAltitude(altitudeM, boundaries) {
    requireFinite(altitudeM, 'altitudeM');
    var bounds = boundaries || BAND_BOUNDARIES_M;
    var index = 0;
    while (index < bounds.length && altitudeM > bounds[index]) index += 1;
    return index;
  }
  function altitudeBand(altitudeM, boundaries) {
    return BAND_NAMES[bandIndexForAltitude(altitudeM, boundaries)];
  }

  function AltitudeBands(initialAltitudeM, options) {
    var opts = options || {};
    this.boundaries = opts.boundaries === undefined
      ? BAND_BOUNDARIES_M.slice() : opts.boundaries.slice();
    if (this.boundaries.length !== BAND_NAMES.length - 1) {
      throw new RangeError('UniverseScene: boundaries must separate every pair of bands');
    }
    for (var i = 0; i < this.boundaries.length; i += 1) {
      requireFinite(this.boundaries[i], 'boundaries[' + i + ']');
      if (this.boundaries[i] <= 0) throw new RangeError('UniverseScene: boundaries must be positive');
      if (i > 0 && !(this.boundaries[i] > this.boundaries[i - 1])) {
        throw new RangeError('UniverseScene: boundaries must increase');
      }
    }
    this.hysteresisFraction = opts.hysteresisFraction === undefined
      ? DEFAULT_HYSTERESIS_FRACTION : requireFinite(opts.hysteresisFraction, 'hysteresisFraction');
    if (this.hysteresisFraction < 0 || this.hysteresisFraction >= 1) {
      throw new RangeError('UniverseScene: hysteresisFraction must lie in the unit interval');
    }
    this.index = bandIndexForAltitude(
      initialAltitudeM === undefined ? 0 : initialAltitudeM, this.boundaries);
  }
  AltitudeBands.prototype.band = function () { return BAND_NAMES[this.index]; };
  AltitudeBands.prototype.reset = function (altitudeM) {
    this.index = bandIndexForAltitude(altitudeM, this.boundaries);
    return this.band();
  };
  AltitudeBands.prototype.update = function (altitudeM) {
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
      altitudeM: altitudeM,
      continuous: true,
      sceneSwitch: false
    };
  };
  function createAltitudeBands(initialAltitudeM, options) {
    return new AltitudeBands(initialAltitudeM, options);
  }

  /* ---------------- scene manager ---------------- */
  // Node record: { id, kind: 'frame'|'body-inertial'|'body-fixed'|'object',
  //   frame (UniverseCore.Frame), parentId, angularVelocity (rad/s vector
  //   expressed in parent-frame coordinates, rotation relative to parent),
  //   integrate (advance() moves it), body (owning body record or null),
  //   data (caller payload, untouched) }.
  // The core Frame holds local position / velocity / quaternion; local
  // velocity is d(position)/dt as seen in the parent frame.
  function SceneManager(options) {
    var opts = options || {};
    this.time = opts.time === undefined ? 0 : requireFinite(opts.time, 'time');
    this.rebaseThresholdM = opts.rebaseThresholdM === undefined
      ? DEFAULT_REBASE_THRESHOLD_M : requireFinite(opts.rebaseThresholdM, 'rebaseThresholdM');
    if (this.rebaseThresholdM <= 0) {
      throw new RangeError('UniverseScene: rebaseThresholdM must be positive');
    }
    this.origin = Core.createFloatingOrigin(opts.origin);
    this.bands = createAltitudeBands(opts.initialAltitudeM, opts);
    this.nodes = new Map();
    this.bodies = new Map();
    this.focusBodyId = null;
    this.camera = {
      position: [0, 0, 0],          // world, m
      velocity: [0, 0, 0],          // world, m/s
      quaternion: Core.quatIdentity(), // camera-local -> world
      followId: null,
      followOffset: [0, 0, 0]       // in the followed node's frame
    };
    this._addNode({
      id: ROOT_FRAME_ID, kind: 'frame', parentId: null,
      position: [0, 0, 0], velocity: [0, 0, 0],
      quaternion: Core.quatIdentity(), angularVelocity: [0, 0, 0],
      integrate: false, data: null
    });
  }

  SceneManager.prototype._addNode = function (spec) {
    if (this.nodes.has(spec.id)) {
      throw new RangeError('UniverseScene: duplicate id "' + spec.id + '"');
    }
    var parent = null;
    if (spec.parentId !== null && spec.parentId !== undefined) {
      parent = this.nodes.get(spec.parentId);
      if (!parent) throw new RangeError('UniverseScene: unknown parent "' + spec.parentId + '"');
    }
    var frame = Core.createFrame({
      name: spec.id,
      position: spec.position,
      velocity: spec.velocity,
      quaternion: spec.quaternion
    });
    if (parent) frame.setParent(parent.frame);
    var node = {
      id: spec.id,
      kind: spec.kind,
      frame: frame,
      parentId: parent ? parent.id : null,
      angularVelocity: spec.angularVelocity ? requireVec3(spec.angularVelocity, 'angularVelocity') : [0, 0, 0],
      integrate: spec.integrate !== false,
      body: spec.body || null,
      data: spec.data === undefined ? null : spec.data
    };
    this.nodes.set(node.id, node);
    return node;
  };

  SceneManager.prototype._node = function (id) {
    requireId(id);
    var node = this.nodes.get(id);
    if (!node) throw new RangeError('UniverseScene: unknown id "' + id + '"');
    return node;
  };

  // Resolve a parent reference: a node id, or { body: 'earth',
  // frame: 'fixed' | 'inertial' }. Defaults to the root inertial frame.
  SceneManager.prototype._resolveParentId = function (parent) {
    if (parent === undefined || parent === null) return ROOT_FRAME_ID;
    if (typeof parent === 'string') return parent;
    if (typeof parent === 'object' && typeof parent.body === 'string') {
      var which = parent.frame === undefined ? 'inertial' : parent.frame;
      if (which !== 'inertial' && which !== 'fixed') {
        throw new RangeError('UniverseScene: frame must be "inertial" or "fixed"');
      }
      return parent.body + ':' + which;
    }
    throw new TypeError('UniverseScene: parent must be an id or { body, frame }');
  };

  /* ----- registration ----- */

  // A plain reference frame (station-keeping frame, barycentre, ...).
  SceneManager.prototype.registerFrame = function (spec) {
    var s = spec || {};
    var node = this._addNode({
      id: requireId(s.id), kind: 'frame',
      parentId: this._resolveParentId(s.parent),
      position: s.position === undefined ? [0, 0, 0] : requireVec3(s.position, 'position'),
      velocity: s.velocity === undefined ? [0, 0, 0] : requireVec3(s.velocity, 'velocity'),
      quaternion: s.quaternion === undefined ? Core.quatIdentity() : s.quaternion,
      angularVelocity: s.angularVelocity,
      integrate: s.integrate, data: s.data
    });
    return node.id;
  };

  // A body: creates "<id>:inertial" and "<id>:fixed". position /
  // velocity are in the parent frame (root inertial, or a parent body
  // via parent: { body, frame }). rotationAxis is expressed in the
  // inertial frame; rotationRate rad/s about it; epochAngle is the
  // fixed-frame phase at epochTime (default: scene time at
  // registration). radiusM is used for altitude above the focus body.
  SceneManager.prototype.registerBody = function (spec) {
    var s = spec || {};
    var id = requireId(s.id);
    if (this.bodies.has(id)) throw new RangeError('UniverseScene: duplicate body "' + id + '"');
    var radiusM = s.radiusM === undefined ? 0 : requireFinite(s.radiusM, 'radiusM');
    if (radiusM < 0) throw new RangeError('UniverseScene: radiusM must not be negative');
    var axis = s.rotationAxis === undefined ? [0, 0, 1] : Core.vNormalize(requireVec3(s.rotationAxis, 'rotationAxis'));
    var rate = s.rotationRate === undefined ? 0 : requireFinite(s.rotationRate, 'rotationRate');
    var body = {
      id: id,
      radiusM: radiusM,
      rotationAxis: axis,
      rotationRate: rate,
      epochAngle: s.epochAngle === undefined ? 0 : requireFinite(s.epochAngle, 'epochAngle'),
      epochTime: s.epochTime === undefined ? this.time : requireFinite(s.epochTime, 'epochTime'),
      inertialId: id + ':inertial',
      fixedId: id + ':fixed',
      data: s.data === undefined ? null : s.data
    };
    this._addNode({
      id: body.inertialId, kind: 'body-inertial',
      parentId: this._resolveParentId(s.parent),
      position: s.position === undefined ? [0, 0, 0] : requireVec3(s.position, 'position'),
      velocity: s.velocity === undefined ? [0, 0, 0] : requireVec3(s.velocity, 'velocity'),
      quaternion: Core.quatIdentity(), angularVelocity: [0, 0, 0],
      integrate: s.integrate, body: body, data: s.data
    });
    this._addNode({
      id: body.fixedId, kind: 'body-fixed',
      parentId: body.inertialId,
      position: [0, 0, 0], velocity: [0, 0, 0],
      quaternion: this._bodyPhaseQuaternion(body, this.time),
      angularVelocity: Core.vScale(axis, rate),
      integrate: false, body: body, data: s.data
    });
    this.bodies.set(id, body);
    if (this.focusBodyId === null) this.focusBodyId = id;
    return id;
  };

  SceneManager.prototype._bodyPhaseQuaternion = function (body, time) {
    var angle = body.epochAngle + body.rotationRate * (time - body.epochTime);
    return Core.quatFromAxisAngle(body.rotationAxis, angle);
  };

  // An object in any frame. position / velocity / quaternion are local
  // to the parent frame; angularVelocity (parent coordinates) is only
  // used by advance() and world-velocity composition.
  SceneManager.prototype.registerObject = function (spec) {
    var s = spec || {};
    var node = this._addNode({
      id: requireId(s.id), kind: 'object',
      parentId: this._resolveParentId(s.parent),
      position: s.position === undefined ? [0, 0, 0] : requireVec3(s.position, 'position'),
      velocity: s.velocity === undefined ? [0, 0, 0] : requireVec3(s.velocity, 'velocity'),
      quaternion: s.quaternion === undefined ? Core.quatIdentity() : s.quaternion,
      angularVelocity: s.angularVelocity,
      integrate: s.integrate, data: s.data
    });
    return node.id;
  };

  SceneManager.prototype.has = function (id) { return this.nodes.has(id); };
  SceneManager.prototype.hasBody = function (id) { return this.bodies.has(id); };
  SceneManager.prototype.listIds = function () { return Array.from(this.nodes.keys()); };
  SceneManager.prototype.listBodies = function () { return Array.from(this.bodies.keys()); };
  SceneManager.prototype.describe = function (id) {
    var node = this._node(id);
    return {
      id: node.id, kind: node.kind, parentId: node.parentId,
      position: Core.vClone(node.frame.position),
      velocity: Core.vClone(node.frame.velocity),
      quaternion: node.frame.quaternion.slice(),
      angularVelocity: node.angularVelocity.slice(),
      integrate: node.integrate, data: node.data
    };
  };

  SceneManager.prototype.childrenOf = function (id) {
    this._node(id);
    var out = [];
    this.nodes.forEach(function (node) { if (node.parentId === id) out.push(node.id); });
    return out;
  };

  // Remove an object/frame. Refuses while it has children unless
  // cascade is set. Bodies are removed with removeBody.
  SceneManager.prototype.unregister = function (id, options) {
    var node = this._node(id);
    if (id === ROOT_FRAME_ID) throw new RangeError('UniverseScene: cannot remove the root frame');
    if (node.kind === 'body-inertial' || node.kind === 'body-fixed') {
      throw new RangeError('UniverseScene: use removeBody for "' + node.body.id + '"');
    }
    var children = this.childrenOf(id);
    if (children.length > 0) {
      if (!options || options.cascade !== true) {
        throw new RangeError('UniverseScene: "' + id + '" still has children: ' + children.join(', '));
      }
      for (var i = 0; i < children.length; i += 1) this.unregister(children[i], options);
    }
    if (this.camera.followId === id) this.camera.followId = null;
    this.nodes.delete(id);
    return id;
  };

  SceneManager.prototype.removeBody = function (id, options) {
    requireId(id);
    var body = this.bodies.get(id);
    if (!body) throw new RangeError('UniverseScene: unknown body "' + id + '"');
    var cascade = options && options.cascade === true;
    var self = this;
    [body.fixedId, body.inertialId].forEach(function (frameId) {
      self.childrenOf(frameId).forEach(function (childId) {
        if (childId === body.fixedId) return;
        if (!cascade) {
          throw new RangeError('UniverseScene: body "' + id + '" still has child "' + childId + '"');
        }
        self.unregister(childId, { cascade: true });
      });
    });
    this.nodes.delete(body.fixedId);
    this.nodes.delete(body.inertialId);
    this.bodies.delete(id);
    if (this.focusBodyId === id) this.focusBodyId = null;
    return id;
  };

  /* ----- state updates (caller-owned physics / ephemeris) ----- */

  SceneManager.prototype.setObjectState = function (id, state) {
    var node = this._node(id);
    var s = state || {};
    if (s.position !== undefined) node.frame.position = requireVec3(s.position, 'position');
    if (s.velocity !== undefined) node.frame.velocity = requireVec3(s.velocity, 'velocity');
    if (s.quaternion !== undefined) node.frame.quaternion = Core.quatNormalize(s.quaternion);
    if (s.angularVelocity !== undefined) {
      node.angularVelocity = requireVec3(s.angularVelocity, 'angularVelocity');
    }
    return id;
  };

  // Body centre state in its parent frame. Optionally also set scene
  // time (rotation phase follows). Velocity here is the inertial-frame
  // origin velocity as seen in the parent frame.
  SceneManager.prototype.setBodyState = function (id, state) {
    requireId(id);
    var body = this.bodies.get(id);
    if (!body) throw new RangeError('UniverseScene: unknown body "' + id + '"');
    var s = state || {};
    var inertial = this._node(body.inertialId);
    if (s.position !== undefined) inertial.frame.position = requireVec3(s.position, 'position');
    if (s.velocity !== undefined) inertial.frame.velocity = requireVec3(s.velocity, 'velocity');
    if (s.time !== undefined) this.setTime(s.time);
    else this._refreshBodyPhases();
    return id;
  };

  SceneManager.prototype.setTime = function (time) {
    this.time = requireFinite(time, 'time');
    this._refreshBodyPhases();
    return this.time;
  };

  SceneManager.prototype._refreshBodyPhases = function () {
    var self = this;
    this.bodies.forEach(function (body) {
      self._node(body.fixedId).frame.quaternion =
        self._bodyPhaseQuaternion(body, self.time);
    });
  };

  // Linear advance for nodes flagged integrate: position += velocity*dt
  // in parent coordinates, orientation integrated from angularVelocity
  // (parent coordinates). Body-fixed phases follow scene time. Nodes
  // owned by a physics engine / ephemeris should be integrate:false
  // and set explicitly; advance() then only moves the clock.
  SceneManager.prototype.advance = function (dt) {
    requireFinite(dt, 'dt');
    this.time += dt;
    this.nodes.forEach(function (node) {
      if (!node.integrate || node.kind === 'body-fixed') return;
      node.frame.position = Core.vAdd(node.frame.position, Core.vScale(node.frame.velocity, dt));
      var omega = node.angularVelocity;
      var omegaLen = Core.vLength(omega);
      if (omegaLen > 0) {
        // Exact for constant angular velocity (parent coordinates):
        // premultiply the rotation through |omega| * dt about omega.
        var step = Core.quatFromAxisAngle(omega, omegaLen * dt);
        node.frame.quaternion = Core.quatNormalize(
          Core.quatMultiply(step, node.frame.quaternion));
      }
    });
    this._refreshBodyPhases();
    return this.time;
  };

  /* ----- world kinematics ----- */
  // Rigid-frame composition with the rotational transport term:
  //   v_world(node) = v_world(parent)
  //                 + omega_world(parent) x (pos_world(node) - pos_world(parent))
  //                 + R_world(parent) * v_local(node)
  //   omega_world(node) = omega_world(parent)
  //                     + R_world(parent) * omega_local(node)
  // (UniverseCore.Frame.worldVelocity omits the omega x r term; the
  // scene layer adds it because body-fixed frames rotate.)
  SceneManager.prototype._chain = function (node) {
    var chain = [];
    var cursor = node;
    while (cursor) {
      chain.push(cursor);
      cursor = cursor.parentId === null ? null : this.nodes.get(cursor.parentId);
    }
    return chain.reverse();
  };

  SceneManager.prototype.worldPosition = function (id) {
    return this._node(id).frame.worldPosition();
  };
  SceneManager.prototype.worldQuaternion = function (id) {
    return this._node(id).frame.worldQuaternion();
  };
  SceneManager.prototype.worldAngularVelocity = function (id) {
    var chain = this._chain(this._node(id));
    var omega = [0, 0, 0];
    for (var i = 0; i < chain.length; i += 1) {
      var node = chain[i];
      if (node.parentId === null) continue;
      var parentWorldQuat = this.nodes.get(node.parentId).frame.worldQuaternion();
      omega = Core.vAdd(omega, Core.quatRotate(parentWorldQuat, node.angularVelocity));
    }
    return omega;
  };
  SceneManager.prototype.worldVelocity = function (id) {
    var chain = this._chain(this._node(id));
    var velocity = [0, 0, 0];   // world velocity of current chain node
    var omega = [0, 0, 0];      // world angular velocity of current node
    var position = null;        // world position of current node
    for (var i = 0; i < chain.length; i += 1) {
      var node = chain[i];
      var nodePosition = node.frame.worldPosition();
      if (node.parentId === null) {
        velocity = Core.vClone(node.frame.velocity);
        omega = node.angularVelocity.slice();
      } else {
        var parent = this.nodes.get(node.parentId);
        var parentWorldQuat = parent.frame.worldQuaternion();
        velocity = Core.vAdd(velocity, Core.vAdd(
          Core.vCross(omega, Core.vSub(nodePosition, position)),
          Core.quatRotate(parentWorldQuat, node.frame.velocity)));
        omega = Core.vAdd(omega, Core.quatRotate(parentWorldQuat, node.angularVelocity));
      }
      position = nodePosition;
    }
    return velocity;
  };

  // World position / velocity of a point fixed in a node's frame,
  // optionally moving within that frame (localVelocity).
  SceneManager.prototype.pointWorldPosition = function (id, localPoint) {
    return this._node(id).frame.localToWorld(requireVec3(localPoint, 'localPoint'));
  };
  SceneManager.prototype.pointWorldVelocity = function (id, localPoint, localVelocity) {
    var node = this._node(id);
    var point = requireVec3(localPoint, 'localPoint');
    var worldPoint = node.frame.localToWorld(point);
    var velocity = Core.vAdd(this.worldVelocity(id), Core.vCross(
      this.worldAngularVelocity(id), Core.vSub(worldPoint, node.frame.worldPosition())));
    if (localVelocity !== undefined) {
      velocity = Core.vAdd(velocity,
        Core.quatRotate(node.frame.worldQuaternion(), requireVec3(localVelocity, 'localVelocity')));
    }
    return velocity;
  };

  // Express a point from one node's frame in another's (through the
  // common ancestor, so shared interplanetary offsets cancel).
  SceneManager.prototype.transformPoint = function (fromId, toId, point) {
    return this._node(fromId).frame.transformPointTo(
      this._node(toId).frame, requireVec3(point, 'point'));
  };

  /* ----- reparenting with world continuity ----- */
  // Move a node under a new parent. With preserveWorld (default true)
  // the local position / velocity / quaternion are recomputed so the
  // world transform and world velocity are unchanged: the handoff
  // itself introduces no jump, whatever frames are involved.
  SceneManager.prototype.reparentObject = function (id, newParent, options) {
    var node = this._node(id);
    if (node.kind === 'body-inertial' || node.kind === 'body-fixed' || id === ROOT_FRAME_ID) {
      throw new RangeError('UniverseScene: "' + id + '" cannot be reparented');
    }
    var parentId = this._resolveParentId(newParent);
    var parent = this._node(parentId);
    var cursor = parent;
    while (cursor) {
      if (cursor.id === id) throw new RangeError('UniverseScene: reparent would form a cycle');
      cursor = cursor.parentId === null ? null : this.nodes.get(cursor.parentId);
    }
    var preserve = !options || options.preserveWorld !== false;
    if (!preserve) {
      node.frame.setParent(parent.frame);
      node.parentId = parentId;
      return id;
    }
    var worldPos = node.frame.worldPosition();
    var worldVel = this.worldVelocity(id);
    var worldQuat = node.frame.worldQuaternion();
    var worldOmega = this.worldAngularVelocity(id);
    var parentWorldPos = parent.frame.worldPosition();
    var parentWorldVel = this.worldVelocity(parentId);
    var parentWorldOmega = this.worldAngularVelocity(parentId);
    var parentWorldQuat = parent.frame.worldQuaternion();
    var parentWorldQuatInv = Core.quatInverse(parentWorldQuat);
    // Local velocity whose world composition reproduces worldVel:
    // v_local = R_parent^-1 (v_world - v_parent - omega_parent x r).
    var residual = Core.vSub(Core.vSub(worldVel, parentWorldVel),
      Core.vCross(parentWorldOmega, Core.vSub(worldPos, parentWorldPos)));
    var localVelocity = Core.quatRotate(parentWorldQuatInv, residual);
    var localPosition = Core.quatRotate(parentWorldQuatInv, Core.vSub(worldPos, parentWorldPos));
    var localQuaternion = Core.quatNormalize(Core.quatMultiply(parentWorldQuatInv, worldQuat));
    node.frame.setParent(parent.frame);
    node.parentId = parentId;
    node.frame.position = localPosition;
    node.frame.velocity = localVelocity;
    node.frame.quaternion = localQuaternion;
    // Angular velocity is expressed in parent coordinates; re-express
    // the node's world spin relative to the new parent.
    node.angularVelocity = Core.quatRotate(parentWorldQuatInv,
      Core.vSub(worldOmega, parentWorldOmega));
    return id;
  };

  /* ----- camera, floating origin, bands ----- */

  SceneManager.prototype.setFocusBody = function (id) {
    requireId(id);
    if (!this.bodies.has(id)) throw new RangeError('UniverseScene: unknown body "' + id + '"');
    this.focusBodyId = id;
    return id;
  };

  // Altitude of a world position above the focus body surface, m.
  // Negative below the surface. Null when no focus body is set.
  SceneManager.prototype.altitudeOf = function (worldPosition) {
    if (this.focusBodyId === null) return null;
    var body = this.bodies.get(this.focusBodyId);
    var centre = this.worldPosition(body.inertialId);
    return Core.vDistance(requireVec3(worldPosition, 'worldPosition'), centre) - body.radiusM;
  };

  SceneManager.prototype.setCameraState = function (state) {
    var s = state || {};
    if (s.position !== undefined) this.camera.position = requireVec3(s.position, 'position');
    if (s.velocity !== undefined) this.camera.velocity = requireVec3(s.velocity, 'velocity');
    if (s.quaternion !== undefined) this.camera.quaternion = Core.quatNormalize(s.quaternion);
    if (s.followId !== undefined) {
      if (s.followId !== null) this._node(s.followId);
      this.camera.followId = s.followId;
    }
    if (s.followOffset !== undefined) {
      this.camera.followOffset = requireVec3(s.followOffset, 'followOffset');
    }
    return this.cameraState();
  };

  SceneManager.prototype.cameraState = function () {
    return {
      position: this.camera.position.slice(),
      velocity: this.camera.velocity.slice(),
      quaternion: this.camera.quaternion.slice(),
      followId: this.camera.followId,
      followOffset: this.camera.followOffset.slice()
    };
  };

  // One scene step for the renderer: resolve the camera (following a
  // node if set), rebase the floating origin if the camera strayed
  // past the threshold, and update the altitude band. Band changes
  // and rebases touch no registered node. Options: { cameraPosition,
  // cameraVelocity, altitudeM } override the stored camera / derived
  // altitude for this call.
  SceneManager.prototype.update = function (options) {
    var opts = options || {};
    if (opts.cameraPosition !== undefined) {
      this.camera.position = requireVec3(opts.cameraPosition, 'cameraPosition');
    } else if (this.camera.followId !== null) {
      this.camera.position = this.pointWorldPosition(
        this.camera.followId, this.camera.followOffset);
      this.camera.velocity = this.pointWorldVelocity(
        this.camera.followId, this.camera.followOffset);
    }
    if (opts.cameraVelocity !== undefined) {
      this.camera.velocity = requireVec3(opts.cameraVelocity, 'cameraVelocity');
    }
    var shift = this.origin.rebaseIfNeeded(this.camera.position, this.rebaseThresholdM);
    var rebased = shift[0] !== 0 || shift[1] !== 0 || shift[2] !== 0;
    var altitudeM = opts.altitudeM !== undefined
      ? requireFinite(opts.altitudeM, 'altitudeM')
      : this.altitudeOf(this.camera.position);
    var bandResult = altitudeM === null
      ? { band: this.bands.band(), previousBand: this.bands.band(), changed: false, altitudeM: null }
      : this.bands.update(altitudeM);
    return {
      time: this.time,
      band: bandResult.band,
      previousBand: bandResult.previousBand,
      bandChanged: bandResult.changed,
      altitudeM: altitudeM,
      rebased: rebased,
      originShift: shift,
      origin: this.origin.origin.slice(),
      cameraPosition: this.camera.position.slice(),
      cameraRenderPosition: this.origin.toRender(this.camera.position),
      continuous: true,
      sceneSwitch: false
    };
  };

  SceneManager.prototype.band = function () { return this.bands.band(); };

  /* ----- camera-relative render transforms ----- */

  SceneManager.prototype.renderPosition = function (worldPosition) {
    return this.origin.toRender(requireVec3(worldPosition, 'worldPosition'));
  };
  SceneManager.prototype.worldFromRender = function (renderPosition) {
    return this.origin.fromRender(requireVec3(renderPosition, 'renderPosition'));
  };

  // Everything a renderer needs for one node, in render coordinates:
  // origin-relative position (small, single-precision safe),
  // world orientation, world velocity, and camera-space position.
  SceneManager.prototype.renderTransform = function (id) {
    var node = this._node(id);
    var worldPos = node.frame.worldPosition();
    var cameraRelative = Core.vSub(worldPos, this.camera.position);
    return {
      id: id,
      position: this.origin.toRender(worldPos),
      quaternion: node.frame.worldQuaternion(),
      worldPosition: worldPos,
      worldVelocity: this.worldVelocity(id),
      cameraRelativePosition: cameraRelative,
      cameraSpacePosition: Core.quatRotate(
        Core.quatInverse(this.camera.quaternion), cameraRelative)
    };
  };

  SceneManager.prototype.cameraRenderTransform = function () {
    return {
      position: this.origin.toRender(this.camera.position),
      quaternion: this.camera.quaternion.slice(),
      worldPosition: this.camera.position.slice(),
      worldVelocity: this.camera.velocity.slice()
    };
  };

  // Column-major 4x4 model matrix (three.js Matrix4.fromArray layout)
  // from the render transform: rotation from the world quaternion,
  // translation the origin-relative position. No scale, ever.
  SceneManager.prototype.renderMatrix = function (id) {
    var t = this.renderTransform(id);
    var q = t.quaternion;
    var x = q[0], y = q[1], z = q[2], w = q[3];
    var xx = x * x, yy = y * y, zz = z * z;
    var xy = x * y, xz = x * z, yz = y * z;
    var wx = w * x, wy = w * y, wz = w * z;
    return [
      1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy), 0,
      2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx), 0,
      2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy), 0,
      t.position[0], t.position[1], t.position[2], 1
    ];
  };

  function createScene(options) { return new SceneManager(options); }

  /* ---------------- public API ---------------- */
  return {
    BAND_NAMES: BAND_NAMES.slice(),
    BAND_BOUNDARIES_M: BAND_BOUNDARIES_M.slice(),
    DEFAULT_HYSTERESIS_FRACTION: DEFAULT_HYSTERESIS_FRACTION,
    DEFAULT_REBASE_THRESHOLD_M: DEFAULT_REBASE_THRESHOLD_M,
    ROOT_FRAME_ID: ROOT_FRAME_ID,

    bandIndexForAltitude: bandIndexForAltitude,
    altitudeBand: altitudeBand,
    AltitudeBands: AltitudeBands,
    createAltitudeBands: createAltitudeBands,

    SceneManager: SceneManager,
    createScene: createScene
  };
});
