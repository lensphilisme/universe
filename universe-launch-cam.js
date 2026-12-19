/* Package C — multi-camera system for the live Falcon flight.
 *
 * One eye-icon button (#lcCamEye) cycles the views, like flight
 * simulator games: ground -> top -> bottom -> chase -> orbit ->
 * cabin interior -> instrument screens -> window (forward) ->
 * window (side) -> back to ground. The button is only the eye icon:
 * no text, no view-name label, no details panel, no list of views.
 *
 * There is no zoom button and no rotate button anywhere: the user
 * drags the screen itself to rotate in any direction and pinches (or
 * scrolls) to zoom. Drag and pinch are handled here, on the canvas,
 * and only while a flight camera is active; in ground mode the
 * surface scene keeps its own drag-look / wheel / pinch zoom.
 *
 * Views:
 * - top / bottom / chase / orbit: the camera orbits the tracked
 *   vehicle (st.trackPos when flying, else the Falcon on the pad).
 *   Drag orbits around the vehicle, wheel/pinch changes distance.
 * - cabin: inside the real Dragon cabin — the camera sits between
 *   the original V60 seats and flight console (the same anchors the
 *   QA interior inspection uses), looking at the console. Drag looks
 *   around, wheel/pinch narrows the field of view.
 * - screens: the same cabin seat, closer to the console, with the
 *   #lcCockpit panel shown. The panel reads window.
 *   UniverseLaunchTelemetry — the exact same live source the HUD
 *   renders — so screen and HUD always agree.
 * - window-fwd / window-side: from the cabin, looking out the
 *   forward (nose) / side window direction. Drag orbits the look
 *   direction, wheel/pinch zooms the field of view.
 *
 * If the V60 model (and its cabin) is not loaded, cabin views fall
 * back to the legacy cockpit pose on the Stage 2 stack, so the views
 * still work on the procedural Falcon.
 *
 * Classic script, no dependencies, no DOM at load. In the browser it
 * attaches window.UniverseLaunchCam; in Node it sets module.exports.
 * Every rule below is Node-testable without a GPU.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseLaunchCam = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* The cycle, in the order the user specified. Ground is the start
     state (standing on the pad); the first tap goes to top, and after
     the side window the cycle returns to ground. */
  var VIEWS = ['ground', 'top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cabin', 'screens', 'window-fwd', 'window-side'];
  var ORBIT_VIEWS = ['top', 'bottom', 'chase', 'orbit', 'booster', 'dragon'];
  var CABIN_VIEWS = ['cabin', 'screens', 'window-fwd', 'window-side'];
  /* yaw/pitch in radians, dist in scene metres, fov in degrees.
     Top/bottom pitch stays off the exact vertical so lookAt never
     meets a parallel up vector. */
  var DEFAULTS = {
    'top': { yaw: 0, pitch: 1.35, dist: 170, fov: 60 },
    'bottom': { yaw: 0, pitch: -1.35, dist: 130, fov: 60 },
    /* Chase frames the whole vehicle PLUS the live exhaust: at 300 m
       the 70 m stack (top ~70 m above the track point) and the ~75 m
       full-thrust plume (tip ~105 m below the track point) both fit
       inside the 60° vertical field with margin, so the liftoff plume
       is visible end to end and the booster renders whole — at the old
       210 m the stack top was cut off at the top of the frame (v2 GPU
       wide shot), and at the older 70 m the plume ran past the bottom. */
    'chase': { yaw: 3.5, pitch: 0.18, dist: 300, fov: 60 },
    'orbit': { yaw: 0.7, pitch: 0.42, dist: 320, fov: 60 },
    'booster': { yaw: 0.7, pitch: 0.18, dist: 125, fov: 60 },
    'dragon': { yaw: 0.7, pitch: 0.18, dist: 24, fov: 60 },
    'cabin': { yaw: 0, pitch: 0, dist: 0, fov: 70 },
    'screens': { yaw: 0, pitch: 0, dist: 0, fov: 55 },
    'window-fwd': { yaw: 0, pitch: 0, dist: 0, fov: 70 },
    'window-side': { yaw: 0, pitch: 0, dist: 0, fov: 70 }
  };
  var DIST_LIMITS = { top: [40, 600], bottom: [30, 500], chase: [15, 400], orbit: [60, 1200], booster: [12, 2000], dragon: [7, 1000] };
  var FOV_LIMITS = [24, 100];
  /* Polish39: orbit drag pitch was 1.53 rad = 87.7 deg, past the
     owner's +-83 deg destination-drag limit and close enough to the
     vehicle axis that a close booster/chase camera could sit inside
     the airframe. 1.45 rad = 83.1 deg everywhere an orbit camera is
     dragged; top/bottom defaults (77.3 deg) are unchanged. */
  var ORBIT_PITCH_LIMIT = 1.45, CABIN_PITCH_LIMIT = 1.2;
  /* Destination (post-handoff) eye cycle: every destination view is
     reachable from the one eye icon, in the same relative order as
     the launch cycle — observer (ground equivalent), capsule chase
     (dragon equivalent), then the four cabin stops. */
  var DESTINATION_VIEWS = ['observer', 'dragon', 'cabin', 'screens', 'window-fwd', 'window-side'];
  function destinationEyeNext(current) {
    var i = DESTINATION_VIEWS.indexOf(current);
    return DESTINATION_VIEWS[(i < 0 ? 0 : i + 1) % DESTINATION_VIEWS.length];
  }
  /* Destination zoom semantics, one rule for every view: pinch out /
     wheel up decreases zoom and zooms IN. Chase zoom multiplies the
     camera offset distance, cabin/observer zoom multiplies the
     field of view — so the limits differ per kind, and each kind's
     limits are exactly the range its clamp can express (no dead
     pinch travel past saturation: observer 60*zoom spans the full
     18..90 deg clamp, cabin spans 24..100 at any base fov 55..70). */
  var DESTINATION_ZOOM_LIMITS = { chase: [0.65, 20], cabin: [0.24, 1.82], observer: [0.3, 1.5] };
  function destinationZoomLimits(kind) { return DESTINATION_ZOOM_LIMITS[kind] || DESTINATION_ZOOM_LIMITS.chase; }
  function observerFov(zoom) { return clamp(60 * (zoom > 0 ? zoom : 1), 18, 90); }
  /* Handoff mapping (polish39): the view the owner chose before
     SECO is the view after handoff, translated to the destination
     scene's equivalents — never a forced capsule chase. Cabin stops
     stay cabin stops (same mode, head yaw/pitch carried), external
     orbit stops stay an external capsule chase (drag yaw/pitch
     carried, distance carried as zoom matched on angular size:
     destination chase base offset is 8.57 m at 43 deg fov vs the
     launch orbit camera at 60 deg, so zoom = dist * tan(21.5) /
     tan(30) / 8.57, clamped to the chase zoom limits), and ground
     stays the observer eye at the ship. */
  function handoffView(launchMode, viewState) {
    var v = viewState || {};
    if (isCabin(launchMode)) {
      return { kind: 'cabin', cabinMode: launchMode, chase: true, cabinView: true,
        cabinOrbit: { yaw: v.yaw || 0, pitch: clamp(v.pitch || 0, -CABIN_PITCH_LIMIT, CABIN_PITCH_LIMIT),
          zoom: clamp((v.fov || DEFAULTS[launchMode].fov) / DEFAULTS[launchMode].fov,
            DESTINATION_ZOOM_LIMITS.cabin[0], DESTINATION_ZOOM_LIMITS.cabin[1]) } };
    }
    if (isOrbit(launchMode)) {
      var dist = v.dist > 0 ? v.dist : DEFAULTS[launchMode].dist;
      return { kind: 'dragon', cabinMode: null, chase: true, cabinView: false,
        cameraOrbit: { yaw: v.yaw || 0, pitch: clamp(v.pitch || 0, -ORBIT_PITCH_LIMIT, ORBIT_PITCH_LIMIT),
          zoom: clamp(dist / 24.25, /* deep-local-44 preserve chosen metres: destination chase base is 24.25 m */
            DESTINATION_ZOOM_LIMITS.chase[0], DESTINATION_ZOOM_LIMITS.chase[1]) } };
    }
    /* takeover-8 */
    return { kind: 'dragon', cabinMode: null, chase: true, cabinView: false,
      cameraOrbit: { yaw: 0.7, pitch: 0.18, zoom: 1 } };
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  /* Eye-direction continuity solver. */
  function orbitFromDirection(dir, base) {
    var phi = function (v) { return Math.atan2(v[2], v[0]); };
    var theta = function (v) { var r = Math.hypot(v[0], v[1], v[2]) || 1; return Math.acos(clamp(v[1] / r, -1, 1)); };
    var yaw = phi(base) - phi(dir);
    while (yaw > Math.PI) yaw -= Math.PI * 2;
    while (yaw < -Math.PI) yaw += Math.PI * 2;
    return { yaw: yaw, pitch: clamp(theta(base) - theta(dir), -3, 3) };
  }
  function freshViews() {
    var o = {};
    for (var k in DEFAULTS) o[k] = { yaw: DEFAULTS[k].yaw, pitch: DEFAULTS[k].pitch, dist: DEFAULTS[k].dist, fov: DEFAULTS[k].fov };
    return o;
  }
  var state = { mode: 'ground', views: freshViews(), anchors: null, anchorsFor: null, lastPos: null, lastTarget: null };

  function next(m) { var i = VIEWS.indexOf(m); return VIEWS[(i < 0 ? 0 : i + 1) % VIEWS.length]; }
  function isOrbit(m) { return ORBIT_VIEWS.indexOf(m) > -1; }
  function isCabin(m) { return CABIN_VIEWS.indexOf(m) > -1; }
  function mode() { return state.mode; }
  function setBodyClass() {
    if (typeof document === 'undefined' || !document.body) return;
    for (var i = 0; i < VIEWS.length; i++) document.body.classList.remove('launch-cam-' + VIEWS[i]);
    if (state.mode !== 'ground') document.body.classList.add('launch-cam-' + state.mode);
  }
  function set(m) {
    if (VIEWS.indexOf(m) < 0) m = 'ground';
    state.mode = m;
    state.directReport=null;
    /* Framing reset (owner logs 2026-12-14): a stale zoomed-out
       distance left the 8 m capsule subpixel in dragon view.
       Selecting dragon/booster reframes unless already close. */
    if(m==='dragon'&&state.views.dragon.dist>60)state.views.dragon.dist=DEFAULTS.dragon.dist;
    if(m==='booster'&&state.views.booster.dist>400)state.views.booster.dist=DEFAULTS.booster.dist;
    /* Polish39: cabin head yaw/pitch/fov are the owner's, per view —
       cycling away and back must not snap the head to centre. The
       first entry still starts centred (freshViews defaults). */
    pointers={};pinchLast=0;
    setBodyClass();
    return m;
  }
  function cycle() { return set(next(state.mode)); }
  function reset() {
    state.mode = 'ground';
    state.views = freshViews();
    state.anchors = null;
    state.anchorsFor = null;
    state.anchorInfo = null;
    state._T = null;
    state._L = null;
    state.lastPos = null;
    state.lastTarget = null;
    setBodyClass();
  }
  /* The instrument screens are the #lcCockpit panel: visible only in
     the screens view, never in the other cabin views. */
  function cockpitPanelOn() { return false; }

  /* Drag in screen pixels: orbit views swing the camera around the
     vehicle; cabin views turn the head. Both are live every frame. */
  function drag(dx, dy) {
    var v = state.views[state.mode];
    if (!v) return false;
    if (isOrbit(state.mode)) {
      v.yaw -= dx * 0.009; /* 698px/full 360 */
      v.pitch = clamp(v.pitch + dy * 0.009, -ORBIT_PITCH_LIMIT, ORBIT_PITCH_LIMIT);
    } else if (isCabin(state.mode)) {
      v.yaw -= dx * 0.007;
      v.pitch = clamp(v.pitch - dy * 0.007, -CABIN_PITCH_LIMIT, CABIN_PITCH_LIMIT);
    } else return false;
    return true;
  }
  /* Wheel down (positive deltaY) zooms out: a longer orbit distance,
     or a wider field of view inside the cabin. */
  function zoomWheel(deltaY) {
    var v = state.views[state.mode];
    if (!v) return false;
    if (isOrbit(state.mode)) {
      var lim = DIST_LIMITS[state.mode];
      v.dist = clamp(v.dist * Math.exp(deltaY * 0.001), lim[0], lim[1]);
    } else if (isCabin(state.mode)) {
      v.fov = clamp(v.fov + deltaY * 0.03, FOV_LIMITS[0], FOV_LIMITS[1]);
    } else return false;
    return true;
  }
  /* Pinch scale > 1 (fingers apart) zooms in: a shorter orbit
     distance, or a narrower field of view inside the cabin. */
  function zoomPinch(scale) {
    var v = state.views[state.mode];
    if (!v || !(scale > 0)) return false;
    if (isOrbit(state.mode)) {
      var lim = DIST_LIMITS[state.mode];
      v.dist = clamp(v.dist / scale, lim[0], lim[1]);
    } else if (isCabin(state.mode)) {
      v.fov = clamp(v.fov / scale, FOV_LIMITS[0], FOV_LIMITS[1]);
    } else return false;
    return true;
  }

  /* Set the current orbit view's distance exactly (clamped to its
     limits): the drive uses it for exact close-up (95 m) and wide
     (300 m) framing instead of relative pinch ratios that drift when
     the default changes. Returns the new distance, or false when the
     current view is not an orbit view. */
  function setDist(d) {
    var v = state.views[state.mode];
    if (!v || !isOrbit(state.mode) || !(d > 0)) return false;
    var lim = DIST_LIMITS[state.mode];
    v.dist = clamp(d, lim[0], lim[1]);
    return v.dist;
  }

  /* Spherical offset of the camera from its target: yaw around the
     vertical, pitch above the horizon, distance out. Pure math, so
     the top view is +Y and the bottom view is -Y by construction. */
  function orbitOffset(yaw, pitch, dist) {
    var cp = Math.cos(pitch);
    return [Math.sin(yaw) * cp * dist, Math.sin(pitch) * dist, Math.cos(yaw) * cp * dist];
  }

  /* --- Cabin anchors: the original V60 interior, live ---
     The objects are found once per launch root and cached; their
     world boxes are recomputed every frame from the cached objects,
     so the cabin follows Stage 2 as it climbs. Only the topmost
     matching objects are kept (a seat mesh inside the seat assembly
     does not get its own box — its assembly does).
     The search is restricted to the flying upper stack
     (V26_Upper_stack_visual_ROOT) — the same scope the QA interior
     inspection collects under. Searching the whole launch root can
     pick up a second, static cabin (a ground display), and the
     union of the two boxes puts the camera in empty sky. */
  var CABIN_RE = /DragonCabin_Interior/i, CONSOLE_RE = /Flight_display_console/i, SEAT_RE = /Four_independent_seat_assemblies/i;
  var UPPER_NAME = 'V26_Upper_stack_visual_ROOT';
  function findAnchors(L) {
    if (!L || !L.lunxRoot || typeof L.lunxRoot.traverse !== 'function') return null;
    if (state.anchors && state.anchorsFor === L.lunxRoot) return state.anchors;
    var scope = (typeof L.lunxRoot.getObjectByName === 'function' && L.lunxRoot.getObjectByName(UPPER_NAME)) || L.lunxRoot;
    var found = { cabin: [], console: [], seat: [] };
    scope.traverse(function (o) {
      if (!o || !o.name) return;
      if (CABIN_RE.test(o.name)) found.cabin.push(o);
      else if (CONSOLE_RE.test(o.name)) found.console.push(o);
      else if (SEAT_RE.test(o.name)) found.seat.push(o);
    });
    function topmost(list) {
      return list.filter(function (o) {
        var p = o.parent;
        while (p) { if (list.indexOf(p) > -1) return false; p = p.parent; }
        return true;
      });
    }
    var a = (found.cabin.length || found.console.length || found.seat.length)
      ? { cabin: topmost(found.cabin), console: topmost(found.console), seat: topmost(found.seat) }
      : null;
    state.anchors = a;
    state.anchorsFor = L.lunxRoot;
    return a;
  }
  function boxOf(T, objects) {
    var box = null;
    for (var i = 0; i < objects.length; i++) {
      var o = objects[i];
      if (o.updateWorldMatrix) o.updateWorldMatrix(true, false);
      var b = new T.Box3().setFromObject(o);
      if (!b || b.isEmpty()) continue;
      if (!box) box = b;
      else box.union(b);
    }
    return box;
  }
  /* Same anchor math as the QA interior inspection (seats -> console
     midpoint, forward from seats to console, lateral across it), but
     in live world space, recomputed every frame. The boxes are also
     recorded (state.anchorInfo) so a live drive can show whether the
     anchors sit on the flying capsule or on a stray display. */
  function cabinAnchors(T, L) {
    var found = findAnchors(L);
    if (!found) return null;
    var cabinBox = boxOf(T, found.cabin);
    if (!cabinBox) return null;
    var consoleBox = found.console.length ? boxOf(T, found.console) : null;
    var seatBox = found.seat.length ? boxOf(T, found.seat) : null;
    var cc = cabinBox.getCenter(new T.Vector3()), cs = cabinBox.getSize(new T.Vector3());
    var fc = consoleBox ? consoleBox.getCenter(new T.Vector3()) : cc.clone();
    var sc = seatBox ? seatBox.getCenter(new T.Vector3()) : cc.clone();
    var forward = fc.clone().sub(sc);
    forward.y = 0;
    if (forward.length() < 0.05) forward.set(0, 0, 1);
    forward.normalize();
    var lateral = new T.Vector3().crossVectors(forward, new T.Vector3(0, 1, 0)).normalize();
    var middle = sc.clone().lerp(fc, 0.48);
    middle.y = Math.max(cabinBox.min.y + 0.65, Math.min(cabinBox.max.y - 0.65, middle.y + 0.48));
    var boxInfo = function (b) { return b ? { min: b.min.toArray(), max: b.max.toArray(), size: b.getSize(new T.Vector3()).toArray() } : null; };
    state.anchorInfo = {
      cabinNames: found.cabin.map(function (o) { return o.name; }),
      consoleNames: found.console.map(function (o) { return o.name; }),
      seatNames: found.seat.map(function (o) { return o.name; }),
      cabinBox: boxInfo(cabinBox), consoleBox: boxInfo(consoleBox), seatBox: boxInfo(seatBox),
      middle: middle.toArray(), console: fc.toArray(), seats: sc.toArray()
    };
    return { center: cc, size: cs, console: fc, seats: sc, middle: middle, forward: forward, lateral: lateral, minY: cabinBox.min.y, maxY: cabinBox.max.y };
  }

  function setCamFov(cam, fov, near) {
    var changed = false;
    if (cam.fov !== fov) { cam.fov = fov; changed = true; }
    if (near != null && cam.near !== near) { cam.near = near; changed = true; }
    if (changed && cam.updateProjectionMatrix) cam.updateProjectionMatrix();
  }

  /* Drive the launch camera for this frame. Returns true when the
     camera was positioned (every non-ground view), false for ground —
     there the surface scene keeps its own drag-look camera. */
  function apply(T, L, cam, st) {
    var m = state.mode;
    if (T && L) { state._T = T; state._L = L; }
    if (m === 'ground') {
      var gf = (typeof window !== 'undefined' && window.surfFov) || 74;
      setCamFov(cam, gf, 0.3);
      return false;
    }
    if (!L || !cam || !T) return false;
    var v = state.views[m];
    var target = new T.Vector3(), q = new T.Quaternion(), tmp = new T.Vector3();
    if (isOrbit(m)) {
      var tracked = (st && st.trackPos) ? st.trackPos : (L.falcon ? L.falcon.position : null);
      if (!tracked) return false;
      target.copy(tracked);
      if(m==='booster'&&L.s1){
        /* Falcon Heavy: follow the selected core (side-left /
         * centre / side-right); centre is the default anchor. */
        var anchor=(st&&st.followCore&&L.heavyAnchors&&L.heavyAnchors[st.followCore])||L.s1;
        anchor.getWorldQuaternion(q);anchor.getWorldPosition(target);
        target.add(tmp.set(0,22.25,0).applyQuaternion(q));
      }else if(m==='dragon'&&L.s2){
        if(L.s2.updateWorldMatrix)L.s2.updateWorldMatrix(true,false);
        var body=L.model?.returnVisual?.body;
        if(body&&body.updateWorldMatrix)body.updateWorldMatrix(true,false);
        if(body&&L.model.returnVisual.capsuleCenter)body.localToWorld(target.copy(L.model.returnVisual.capsuleCenter));
        else{L.s2.getWorldQuaternion(q);L.s2.getWorldPosition(target);target.add(tmp.set(0,20.3,0).applyQuaternion(q));}
        /* Framing guard (owner 2026-12-15, T+7:29 199 km: trail only,
           no spacecraft): the capsule anchor must agree with the
           tracked upper-stack point. A stale return-visual body
           matrix after separation reparenting can put the target in
           empty sky hundreds of metres from the ship while the
           camera faithfully frames that empty point. The capsule
           sits within ~30 m of trackPos (s2 + 12 m); beyond 200 m
           of disagreement, frame the s2 anchor itself. */
        if(st&&st.trackPos&&target.distanceTo(st.trackPos)>200){
          L.s2.getWorldQuaternion(q);L.s2.getWorldPosition(target);
          target.add(tmp.set(0,20.3,0).applyQuaternion(q));
        }
      }
      /* Crash/splashdown end state (owner 2026-12-14): altitude 0
         must coincide with visual ground contact — never inside
         the globe texture. Lift target and camera radially to at
         least the reference surface (+capsule/camera clearance)
         in the continuous-Earth frame. */
      var CE=(typeof UniverseContinuousEarth!=='undefined')?UniverseContinuousEarth:null;
      if(CE&&L.continuous&&L.continuous.origin){
        var centre=tmp.set(L.continuous.origin.x,L.continuous.origin.y-CE.R,L.continuous.origin.z).clone();
        var lift=function(p,minAlt){var rel=p.clone().sub(centre),r=rel.length();if(r>0&&r<CE.R+minAlt)p.copy(centre).addScaledVector(rel,(CE.R+minAlt)/r);};
        if(st&&st.done)lift(target,4);
        var off2 = orbitOffset(v.yaw, v.pitch, v.dist);
        cam.position.copy(target).add(tmp.set(off2[0], off2[1], off2[2]));
        lift(cam.position,3);
      }else{
        var off = orbitOffset(v.yaw, v.pitch, v.dist);
        cam.position.copy(target).add(tmp.set(off[0], off[1], off[2]));
      }
      /* Vehicle collision (polish39): at the +-83 deg pitch limit a
         close camera's offset is nearly along the vehicle axis —
         booster at its 12 m minimum sits 1.5 m off-axis, inside the
         1.85 m-radius airframe; chase at 15 m sits 1.8 m off-axis
         beside the stack. Push the camera radially out of the
         airframe cylinder (axis from the tracked assembly) so no
         drag/zoom combination puts the eye inside the vehicle.
         Only the radial component changes; framing distance grows
         by at most the push. */
      var axisObj = m === 'booster' ? (L.s1 || L.falcon) : (L.s2 || L.falcon);
      if (axisObj && axisObj.getWorldQuaternion) {
        axisObj.getWorldQuaternion(q);
        var axis = tmp.set(0, 1, 0).applyQuaternion(q).clone();
        var rel = cam.position.clone().sub(target);
        var axial = rel.dot(axis);
        var halfLen = m === 'booster' ? 24 : m === 'dragon' ? 8 : 40;
        var minRadial = m === 'booster' || m === 'dragon' ? 3 : 4;
        if (Math.abs(axial) < halfLen) {
          var radial = rel.addScaledVector(axis, -axial);
          var rl = radial.length();
          if (rl < minRadial) {
            if (rl < 1e-6) radial.set(1, 0, 0).addScaledVector(axis, -axis.x).normalize();
            else radial.multiplyScalar(1 / rl);
            cam.position.copy(target).addScaledVector(axis, axial).addScaledVector(radial, minRadial);
          }
        }
      }
      /* A bottom view must not sink under the ground — on the pad,
         and (polish39) while following a landing booster, whose
         camera can be at terrain height while the upper-stack
         snapshot altitude that used to gate this clamp is still
         kilometres up. Scene y below pad level is underground
         everywhere in the flat launch scene. */
      /* deep-local-27 (owner T+8:34): in the continuous-Earth
         tangent frame the orbiting ship legitimately sinks below
         the pad plane (y<0) as Earth curves away — the flat-scene
         pad clamp pinned the camera at pad y+2 while the capsule
         flew on below it (capsuleDistance 23 m -> 12,429 m ->
         407 km, ship vanished, drag pitch dead because camera y
         was clamped every frame). Radial lift() above already
         keeps the camera off the surface in continuous mode;
         the flat clamp applies only to the legacy flat scene. */
      if (L.padPos && !(CE && L.continuous && L.continuous.origin)) {
        var minY = L.padPos.y + 2;
        if (cam.position.y < minY) cam.position.y = minY;
      }
      cam.up.set(0, 1, 0);
      cam.lookAt(target);
      setCamFov(cam, 60, 0.3);
      state.lastPos = cam.position.clone();
      state.lastTarget = target.clone();
      return true;
    }
    /* Cabin views: inside the Dragon. */
    var body = L.s2 || L.falcon;
    if (!body) return false;
    body.getWorldPosition(target);
    body.getWorldQuaternion(q);
    var eye = new T.Vector3(), look = new T.Vector3();
    const hero=typeof window!=='undefined'?window.UniverseCabinHero:globalThis.UniverseCabinHero;
    const direct=m!=='cabin'&&hero?.applyDirectCamera(T,L.lunxRoot,cam,m);
    if(direct){
      cam.rotateY(v.yaw);cam.rotateX(v.pitch);
      setCamFov(cam,clamp(direct.baseFov*v.fov/DEFAULTS[m].fov,24,100),.025);
      state.lastPos=cam.position.clone();state.lastTarget=direct.target.clone();state.directReport={...direct,target:direct.target.toArray()};return true;
    }
    // Never substitute an external view and label it a window view.
    state.directReport=null;
    var a = cabinAnchors(T, L);
    if (a) {
      if (m === 'cabin') { eye.copy(a.middle); look.copy(a.console); }
      else if (m === 'screens') { eye.copy(a.middle).lerp(a.console, 0.35); look.copy(a.console); }
      else {eye.copy(a.middle);look.copy(a.console);}
      cam.position.copy(eye);
      cam.up.set(0, 1, 0);
      cam.lookAt(look);
    } else {
      /* No V60 cabin in the scene: the legacy cockpit pose on the
         Stage 2 stack, the same pose the old cockpit mode used. */
      cam.position.copy(target).add(tmp.set(0, 20.3, 0.65).applyQuaternion(q));
      cam.quaternion.copy(q);
      if (m === 'window-fwd') cam.rotateY(Math.PI);
      else if (m === 'window-side') cam.rotateY(Math.PI / 2);
    }
    /* Drag turns the head in every cabin view. */
    cam.rotateY(v.yaw);
    cam.rotateX(v.pitch);
    setCamFov(cam, v.fov, 0.1);
    state.lastPos = cam.position.clone();
    state.lastTarget = look.clone();
    return true;
  }

  /* --- Input: drag to rotate, pinch/wheel to zoom ---
     Active only while launching in a non-ground view; in ground mode
     the surface handlers own the canvas (app.js gates them on
     mode()==='ground'), so the two never fight. */
  function isActive() {
    return (typeof document !== 'undefined') && document.body &&
      document.body.classList.contains('launching') && state.mode !== 'ground';
  }
  var attachedCanvas = null, pointers = {}, pinchLast = 0;
  function attach(canvas) {
    if (!canvas || attachedCanvas === canvas || !canvas.addEventListener) return;
    attachedCanvas = canvas;
    (typeof window!=='undefined'?window:canvas).addEventListener('pointerdown', function (e) {
      if (e.target&&e.target.closest&&e.target.closest('button,input,select,a,summary,label')) return;
      if (!isActive()) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try{canvas.setPointerCapture?.(e.pointerId);}catch{}
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        pinchLast = Math.hypot(a.x - b.x, a.y - b.y);
      }
    });
    (typeof window!=='undefined'?window:canvas).addEventListener('pointermove', function (e) {
      if (!isActive() || !pointers[e.pointerId]) return;
      var prev = pointers[e.pointerId];
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var p = pointers[ids[0]], r = pointers[ids[1]];
        var d = Math.hypot(p.x - r.x, p.y - r.y);
        if (pinchLast > 0 && d > 0) zoomPinch(d / pinchLast);
        pinchLast = d;
        return;
      }
      drag(e.clientX - prev.x, e.clientY - prev.y);
    });
    function endPointer(e) {
      delete pointers[e.pointerId];
      if (Object.keys(pointers).length < 2) pinchLast = 0;
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('lostpointercapture', endPointer);
    /* deep-local-27: pointerdown/move listen on window, so release
       must too — a finger lifted over a HUD panel never reached the
       canvas, leaving a stale pointer that hijacked the next drag
       (360 drag behaving differently after T+8:34). */
    (typeof window!=='undefined'?window:canvas).addEventListener('pointerup', endPointer);
    (typeof window!=='undefined'?window:canvas).addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', function (e) {
      if (!isActive()) return;
      e.preventDefault();
      zoomWheel(e.deltaY);
    }, { passive: false });
  }

  function debug() {
    var v = state.views[state.mode];
    return {
      mode: state.mode,
      yaw: v ? v.yaw : null, pitch: v ? v.pitch : null,
      dist: v ? v.dist : null, fov: v ? v.fov : null,
      anchors: !!state.anchors,
      anchorInfo: state.anchorInfo || null,
      direct:state.directReport||null,
      lastPos: state.lastPos ? state.lastPos.toArray() : null,
      lastTarget: state.lastTarget ? state.lastTarget.toArray() : null
    };
  }

  /* Live diagnostics: are the cached cabin objects actually rendered
     where the camera sits? Counts visible descendant meshes per
     anchor, the visibility chain to the root, and the Stage 2 /
     Falcon world positions from the last apply() frame. */
  function inspect() {
    var T = state._T, L = state._L;
    if (!T || !L) return null;
    function chainVisible(o) {
      var p = o, vis = true;
      while (p) { if (p.visible === false) vis = false; p = p.parent; }
      return vis;
    }
    function describe(list) {
      return (list || []).map(function (o) {
        var meshes = 0, visMeshes = 0;
        if (o.traverse) o.traverse(function (c) {
          if (c.isMesh) { meshes++; if (c.visible !== false && chainVisible(c)) visMeshes++; }
        });
        var p = new T.Vector3();
        if (o.getWorldPosition) o.getWorldPosition(p);
        return { name: o.name, visible: o.visible, chainVisible: chainVisible(o), world: p.toArray(), meshes: meshes, visMeshes: visMeshes };
      });
    }
    function worldPos(o) {
      if (!o || !o.getWorldPosition) return null;
      var p = new T.Vector3();
      o.getWorldPosition(p);
      return p.toArray();
    }
    var a = state.anchors || {};
    return {
      cabin: describe(a.cabin), console: describe(a.console), seat: describe(a.seat),
      s2: L.s2 ? { pos: worldPos(L.s2), visible: L.s2.visible } : null,
      falcon: L.falcon ? { pos: worldPos(L.falcon) } : null,
      upperVisible: L.lunxRoot && typeof L.lunxRoot.getObjectByName === 'function'
        ? (function () { var u = L.lunxRoot.getObjectByName(UPPER_NAME); return u ? { visible: u.visible, chainVisible: chainVisible(u), pos: worldPos(u) } : null; })()
        : null
    };
  }

  return {
    VIEWS: VIEWS, ORBIT_VIEWS: ORBIT_VIEWS, CABIN_VIEWS: CABIN_VIEWS,
    DEFAULTS: DEFAULTS, DIST_LIMITS: DIST_LIMITS, FOV_LIMITS: FOV_LIMITS,
    ORBIT_PITCH_LIMIT: ORBIT_PITCH_LIMIT, CABIN_PITCH_LIMIT: CABIN_PITCH_LIMIT,
    DESTINATION_VIEWS: DESTINATION_VIEWS, destinationEyeNext: destinationEyeNext,
    DESTINATION_ZOOM_LIMITS: DESTINATION_ZOOM_LIMITS,
    destinationZoomLimits: destinationZoomLimits, observerFov: observerFov,
    handoffView: handoffView, orbitFromDirection: orbitFromDirection,
    clamp: clamp, next: next, mode: mode, set: set, cycle: cycle,
    reset: reset, cockpitPanelOn: cockpitPanelOn,
    drag: drag, zoomWheel: zoomWheel, zoomPinch: zoomPinch, setDist: setDist,
    orbitOffset: orbitOffset, cabinAnchors: cabinAnchors,
    apply: apply, attach: attach, debug: debug, isActive: isActive, inspect: inspect,
    /* Polish37: blur/hidden/context-loss can swallow pointerup —
       clear every tracked pointer so the next move cannot drag
       the camera with no finger down. */
    clearPointers: function () { pointers = {}; pinchLast = 0; },
    pointerCount: function () { return Object.keys(pointers).length; }
  };
});
