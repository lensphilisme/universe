/* Universe integration glue (Dec 6 upgrade): mounts the cockpit panel
   and wires its controls to the app's real simulation clock. Time
   acceleration and velocity scale are separate controls: time scale
   drives the app's `speed` global (sim seconds per real second);
   velocity scale is stored for flight modes and does not touch time.
   Telemetry fed to the panel comes from live app state only. */

/* UniverseState: real app state API for the cockpit gauges.
 *
 * The app keeps its simulation state in closures (launchState, flight),
 * so this module captures the live state objects at the factory calls
 * the app itself makes — UniverseFalcon.createMission,
 * UniversePhysics.start (the Newtonian ship), and
 * UniverseDragonReturn.create when present — and reads them back.
 * Wrapping only records the returned object; arguments, return values
 * and stepping are untouched. Mode/clock come from the app's own
 * window.UniverseStatus() snapshot and DOM readouts it writes.
 *
 * Every gauge value traces to that live state:
 *   launch  attitude pitch = Falcon snapshot pitchDeg (thrust axis
 *           above local horizontal; planar model, so roll is 0 by
 *           construction and heading is computed from the velocity
 *           vector against local east/north), fuel = snapshot
 *           propellant kg against the VEHICLE tank capacities (both
 *           stages while attached, stage 2 after separation),
 *           velocity = snapshot air-relative speed (same figure the
 *           launch HUD shows), g = proper acceleration |dv/dt - g|
 *           differentiated from successive snapshot velocity vectors,
 *           delta-v = Tsiolkovsky capability from live propellant,
 *           published dry masses and vacuum Isp (stage-1 reserve for
 *           booster recovery excluded, so it is continuous at MECO).
 *   flight  velocity/g = captured ship state (|v|, load in g);
 *           attitude pitch/heading from the velocity vector in the
 *           ecliptic frame the physics uses (+Y ecliptic north);
 *           roll has no state in the point-mass model, so it dashes.
 *           The ship model carries no propellant, so fuel/delta-v dash.
 *           Cinematic (non-physical) flight captures nothing and the
 *           captured ship is identity-checked against UniverseStatus,
 *           so scripted flight never feeds the gauges.
 *   surface body gravity from UniversePhysics.gravity(surfaceId, 0);
 *           gForce is that gravity in Earth g (standing load).
 *   cabin   always dashes: universe-human.js / universe-cockpit3d.js
 *           are model factories with no live cabin instance in the
 *           app; instantiating one here would script the values.
 * Absent values are explicit nulls every tick so stale gauges clear
 * when the mode changes instead of freezing on the last flight. */
(function () {
  'use strict';
  var G0 = 9.80665;
  var velocityScale = 1;
  var captured = { mission: null, ship: null, dragonReturn: null };
  var gHistory = []; /* recent Falcon samples {t, vel, pos} for dv/dt */
  var lastG = null;

  function num(x) {
    return typeof x === 'number' && isFinite(x) ? x : null;
  }
  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }
  function el(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }
  function elText(id) {
    var node = el(id);
    var text = node && node.textContent ? node.textContent.trim() : '';
    return text === '' ? null : text;
  }

  function wrapFactory(obj, key, onCreate) {
    if (!obj || typeof obj[key] !== 'function' || obj[key].__universeStateWrapped) return;
    var original = obj[key];
    var wrapped = function () {
      var result = original.apply(this, arguments);
      try { onCreate(result); } catch (e) { /* capture is best-effort */ }
      return result;
    };
    wrapped.__universeStateWrapped = true;
    try { obj[key] = wrapped; } catch (e) { /* read-only module: gauges dash */ }
  }
  function ensureWraps() {
    wrapFactory(window.UniverseFalcon, 'createMission', function (mission) {
      captured.mission = mission;
      captured.dragonReturn = null;
      gHistory = [];
      lastG = null;
      seedGSample(mission);
    });
    wrapFactory(window.UniversePhysics, 'start', function (ship) {
      captured.ship = ship;
    });
    if (window.UniverseDragonReturn) {
      wrapFactory(window.UniverseDragonReturn, 'create', function (ret) {
        captured.dragonReturn = ret;
      });
    }
  }

  function blankState() {
    return {
      phase: null,
      clock: null,
      timeScale: null,
      velocityScale: velocityScale,
      attitude: { pitchDeg: null, rollDeg: null, headingDeg: null },
      velocityMps: null,
      deltaV: { remainingMps: null, budgetMps: null, usedMps: null },
      fuel: { fraction: null, percent: null, massKg: null, capacityKg: null },
      gForce: null,
      cabin: {
        o2Percent: null, o2Fraction: null, o2PartialPressureKpa: null,
        powerW: null, powerPercent: null, temperatureC: null,
        pressureKpa: null
      },
      bodyGravityMps2: null
    };
  }

  function appStatus() {
    try {
      return typeof window.UniverseStatus === 'function'
        ? window.UniverseStatus() : null;
    } catch (e) { return null; }
  }

  /* Proper acceleration from successive Falcon snapshots: felt load is
   * the non-gravitational part of dv/dt, so it reads ~1 g on the pad,
   * thrust+drag in ascent, and ~0 in orbit coast. */
  function seedGSample(mission) {
    try {
      var snap = mission.snapshot();
      if (snap && num(snap.t) !== null) {
        gHistory.push({ t: snap.t, vel: snap.velocity.slice(), pos: snap.position.slice() });
      }
    } catch (e) { /* first tick will seed instead */ }
  }
  function properG(snap) {
    var t = num(snap.t);
    if (t === null || !snap.velocity || !snap.position) return lastG;
    var latest = gHistory[gHistory.length - 1];
    if (!latest || t > latest.t) {
      gHistory.push({ t: t, vel: snap.velocity.slice(), pos: snap.position.slice() });
      while (gHistory.length > 40 || (gHistory.length > 2 && t - gHistory[0].t > 12)) {
        gHistory.shift();
      }
    } else if (t < latest.t) {
      gHistory = [{ t: t, vel: snap.velocity.slice(), pos: snap.position.slice() }];
      lastG = null;
      return null;
    }
    /* Differentiate over at least ~1 s of mission time when available. */
    var base = null;
    for (var i = 0; i < gHistory.length; i++) {
      if (t - gHistory[i].t >= 1) { base = gHistory[i]; break; }
    }
    if (!base && gHistory.length > 1 && t - gHistory[0].t >= 0.2) base = gHistory[0];
    if (!base) return lastG;
    var dt = t - base.t;
    if (dt > 30) { /* event skip: no honest derivative across the jump */
      gHistory = [{ t: t, vel: snap.velocity.slice(), pos: snap.position.slice() }];
      lastG = null;
      return null;
    }
    var mu = null;
    if (window.UniverseSim && UniverseSim.BODIES && UniverseSim.BODIES.earth) {
      mu = num(UniverseSim.BODIES.earth.mu);
    }
    if (mu === null && window.UniversePhysics && UniversePhysics.bodies &&
        UniversePhysics.bodies.earth) {
      mu = num(UniversePhysics.bodies.earth[1]);
    }
    if (mu === null) return lastG;
    var mid = [
      (snap.position[0] + base.pos[0]) / 2,
      (snap.position[1] + base.pos[1]) / 2,
      (snap.position[2] + base.pos[2]) / 2
    ];
    var r = Math.sqrt(mid[0] * mid[0] + mid[1] * mid[1] + mid[2] * mid[2]);
    if (!(r > 0)) return lastG;
    var gScale = -mu / (r * r * r);
    var proper = [0, 1, 2].map(function (axis) {
      var accel = (snap.velocity[axis] - base.vel[axis]) / dt;
      return accel - gScale * mid[axis];
    });
    var magnitude = Math.sqrt(
      proper[0] * proper[0] + proper[1] * proper[1] + proper[2] * proper[2]);
    lastG = magnitude / G0;
    return lastG;
  }

  function falconDeltaV(snap, vehicle, attached) {
    /* One honest delta-v model (M9): the Falcon solver's own
     * snapshot numbers (effective stage-1 Isp, Heavy three-core
     * budget, loss-inclusive requirement) are the single source
     * for panel, walkthrough and cockpit. The duplicate below
     * (single-core, vacuum Isp) is only a fallback for snapshots
     * that carry no deltaV. */
    if (snap && snap.deltaV &&
        num(snap.deltaV.remainingMps) !== null &&
        num(snap.deltaV.budgetMps) !== null) {
      return {
        remainingMps: snap.deltaV.remainingMps,
        budgetMps: snap.deltaV.budgetMps,
        requiredMps: num(snap.deltaV.requiredMps),
        usedMps: snap.deltaV.budgetMps - snap.deltaV.remainingMps
      };
    }
    var dragonKg = num(vehicle.dragonMassKg);
    var s2DryKg = num(vehicle.stage2.dryMassKg);
    var s2CapKg = num(vehicle.stage2.propellantKg);
    var s2Kg = num(snap.propellant.stage2Kg);
    var isp2 = num(vehicle.stage2.ispVacuumS);
    if (dragonKg === null || s2DryKg === null || s2CapKg === null ||
        s2Kg === null || isp2 === null) return null;
    var dryUpperKg = dragonKg + s2DryKg;
    var remaining = isp2 * G0 * Math.log((dryUpperKg + s2Kg) / dryUpperKg);
    var budget = isp2 * G0 * Math.log((dryUpperKg + s2CapKg) / dryUpperKg);
    if (attached) {
      var s1DryKg = num(vehicle.stage1.dryMassKg);
      var s1CapKg = num(vehicle.stage1.propellantKg);
      var s1Kg = num(snap.propellant.stage1Kg);
      var isp1 = num(vehicle.stage1.ispVacuumS);
      var reserveKg = num(vehicle.stage1ReserveKg) || 0;
      var opts = captured.mission && captured.mission.options;
      if (opts && num(opts.stage1ReserveKg) !== null) reserveKg = opts.stage1ReserveKg;
      if (s1DryKg === null || s1CapKg === null || s1Kg === null || isp1 === null) {
        return null;
      }
      var massNowKg = s1DryKg + s1Kg + dryUpperKg + s2Kg;
      var usableKg = Math.max(0, s1Kg - reserveKg);
      remaining += isp1 * G0 * Math.log(massNowKg / (massNowKg - usableKg));
      var massFullKg = s1DryKg + s1CapKg + dryUpperKg + s2CapKg;
      var usableFullKg = Math.max(0, s1CapKg - reserveKg);
      budget += isp1 * G0 * Math.log(massFullKg / (massFullKg - usableFullKg));
    }
    return {
      remainingMps: remaining,
      budgetMps: budget,
      usedMps: budget - remaining
    };
  }

  function fillLaunch(state) {
    var mission = captured.mission;
    if (!mission || typeof mission.snapshot !== 'function') return false;
    /* Dragon return runs after the Falcon mission completes; its own
     * snapshot carries live g/speed, but no propellant or attitude
     * model, so those gauges dash rather than freeze on ascent values. */
    if (captured.dragonReturn && mission.done &&
        typeof captured.dragonReturn.snapshot === 'function') {
      try {
        var ret = captured.dragonReturn.snapshot();
        if (ret && (num(ret.g) !== null || num(ret.speedRel) !== null)) {
          state.gForce = num(ret.g);
          state.velocityMps = num(ret.speedRel);
          state.phase = 'Dragon return' +
            (typeof ret.phase === 'string' && ret.phase ? ' — ' + ret.phase : '');
          return true;
        }
      } catch (e) { /* fall through to the Falcon snapshot */ }
    }
    var snap;
    try { snap = mission.snapshot(); } catch (e) { return false; }
    if (!snap) return false;
    var vehicle = window.UniverseFalcon && UniverseFalcon.VEHICLE;
    var attached = !!(snap.booster && snap.booster.phase === 'attached');
    var dragonCoast = snap.phase === 'dragon-coast';
    state.velocityMps = num(snap.speedRel);
    state.gForce = properG(snap);
    state.phase = elText('lcPhase') ||
      (typeof snap.phase === 'string' ? snap.phase : state.phase);
    if (!dragonCoast) {
      state.attitude.pitchDeg = num(snap.pitchDeg);
      state.attitude.rollDeg = 0; /* planar model: no roll degree of freedom */
      if (snap.position && snap.velocity) {
        var r = Math.sqrt(snap.position[0] * snap.position[0] +
          snap.position[1] * snap.position[1] +
          snap.position[2] * snap.position[2]);
        if (r > 0) {
          var up = [snap.position[0] / r, snap.position[1] / r, snap.position[2] / r];
          var east = [-up[1], up[0], 0];
          var eastMag = Math.sqrt(east[0] * east[0] + east[1] * east[1]);
          if (eastMag > 0) {
            var vEast = (snap.velocity[0] * east[0] + snap.velocity[1] * east[1]) / eastMag;
            var vNorth = snap.velocity[2];
            if (Math.sqrt(vEast * vEast + vNorth * vNorth) >= 0.5) {
              state.attitude.headingDeg =
                (Math.atan2(vEast, vNorth) * 180 / Math.PI + 360) % 360;
            }
          }
        }
      }
      if (vehicle && snap.propellant) {
        var s1Kg = num(snap.propellant.stage1Kg);
        var s2Kg = num(snap.propellant.stage2Kg);
        var s1CapKg = num(vehicle.stage1.propellantKg);
        var s2CapKg = num(vehicle.stage2.propellantKg);
        var massKg = attached
          ? (s1Kg === null || s2Kg === null ? null : s1Kg + s2Kg)
          : s2Kg;
        var capacityKg = attached
          ? (s1CapKg === null || s2CapKg === null ? null : s1CapKg + s2CapKg)
          : s2CapKg;
        if (massKg !== null && capacityKg !== null && capacityKg > 0) {
          state.fuel.massKg = massKg;
          state.fuel.capacityKg = capacityKg;
          state.fuel.fraction = clamp(massKg / capacityKg, 0, 1);
          state.fuel.percent = state.fuel.fraction * 100;
        }
        var deltaV = falconDeltaV(snap, vehicle, attached);
        if (deltaV) state.deltaV = deltaV;
      }
    }
    return true;
  }

  function shipIsLive(status, ship) {
    if (!ship || !ship.v) return false;
    if (status && num(status.flightElapsed) !== null) {
      /* Same object the app is stepping: elapsed and load match exactly.
       * A stale capture from an earlier physical flight (now cinematic)
       * does not, because the app nulls its physical state. */
      return Math.abs(status.flightElapsed - (num(ship.elapsed) || 0)) < 1e-6 &&
        Math.abs((num(status.flightG) || 0) - (num(ship.load) || 0)) < 1e-9;
    }
    var hud = elText('flHudTxt');
    return !!hud && hud.indexOf('g felt') !== -1;
  }

  function fillFlight(state, status) {
    var ship = captured.ship;
    if (!shipIsLive(status, ship)) return false;
    var v = ship.v;
    var speed = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    state.velocityMps = speed;
    state.gForce = num(ship.load);
    if (speed > 0) {
      /* Physics frame is ecliptic (x, z_ecl, -y_ecl): +Y is ecliptic
       * north, so pitch is elevation above the ecliptic plane and
       * heading is azimuth within it. Roll is not modelled: dash. */
      state.attitude.pitchDeg = Math.asin(clamp(v[1] / speed, -1, 1)) * 180 / Math.PI;
      state.attitude.headingDeg =
        (Math.atan2(-v[2], v[0]) * 180 / Math.PI + 360) % 360;
    }
    return true;
  }

  function getState() {
    ensureWraps();
    var state = blankState();
    var clockText = elText('simClock');
    if (clockText && clockText !== '—') {
      state.clock = clockText.split('·')[0].trim() || null;
    }
    if (window.UniverseSpeed) state.timeScale = num(window.UniverseSpeed.get());
    else { var sel = el('speedSel'); if (sel) state.timeScale = num(parseFloat(sel.value)); }
    var badge = el('modeBadge');
    if (badge && badge.childNodes[0]) {
      state.phase = badge.childNodes[0].textContent.trim() || null;
    }
    var status = appStatus();
    var bodyClass = function (name) {
      return typeof document !== 'undefined' && document.body &&
        document.body.classList && document.body.classList.contains(name);
    };
    var launchActive = status ? !!status.launch : bodyClass('launching');
    var flightActive = status ? !!status.flight
      : !!(el('flightHud') && el('flightHud').classList &&
           el('flightHud').classList.contains('show'));
    if (status && !status.launch) {
      captured.mission = null;
      captured.dragonReturn = null;
      gHistory = [];
      lastG = null;
    }
    if (status && !status.flight) captured.ship = null;
    if (launchActive && fillLaunch(state)) return state;
    var observer=window.UniverseSimulation?.observerState?.();
    if(observer){
      state.phase=observer.id+' · '+observer.kind;
      state.velocityMps=observer.relativeSpeedMps;
      state.bodyGravityMps2=observer.gravityMps2;
      state.gForce=observer.feltG;
      // Do not infer spacecraft attitude from velocity or confuse gravity with felt load.
      return state;
    }
    if (flightActive && fillFlight(state, status)) return state;
    if (status && status.surface && window.UniversePhysics &&
        typeof UniversePhysics.gravity === 'function') {
      var gravity = num(UniversePhysics.gravity(status.surface, 0));
      if (gravity !== null) {
        state.bodyGravityMps2 = gravity;
        state.gForce = gravity / G0;
      }
    }
    return state;
  }

  ensureWraps();
  window.UniverseState = { getState: getState, version: 1 };
  window.UniverseVelocityScale = function () { return velocityScale; };
})();

(function () {
  'use strict';
  function mount() {
    var host = document.getElementById('cockpitMount');
    if (!host || !window.UniverseCockpit) return;
    /* Only wired controls get hooks: time scale drives the real bottom
       speed control (the app's speed lives in a closure, not on window).
       Abort/autopilot/velocity have no app API yet, so their
       buttons render disabled instead of pretending to work. Sound
       is wired (polish35) to the launch sound toggle. */
    var cockpit = window.UniverseCockpit.mount(host, {
      onSound: function () {
        return window.__lcSoundToggle ? window.__lcSoundToggle() : false;
      },
      onTimeScale: function (scale) {
        if (!(scale > 0)) return false;
        if (window.UniverseSpeed) return window.UniverseSpeed.set(scale);
        var sel = document.getElementById('speedSel');
        var custom = document.getElementById('speedCustom');
        if (!sel) return false;
        var match = Array.prototype.some.call(sel.options, function (o) {
          return parseFloat(o.value) === scale;
        });
        if (match) {
          sel.value = String(scale);
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (custom) {
          custom.value = String(scale);
          custom.dispatchEvent(new Event('change', { bubbles: true }));
        } else { return false; }
        return true;
      }
    }, { title: 'Cockpit', collapsed: true });
    window.UniverseCockpitInstance = cockpit;
    function tick() {
      if (document.hidden || !document.body.classList.contains('cockpit-open')) return;
      /* Full state with explicit nulls: gauges clear on mode change
         instead of freezing on the last flight's values. */
      cockpit.update(window.UniverseState
        ? window.UniverseState.getState()
        : { velocityScale: 1 });
    }
    tick();
    document.addEventListener('universe-speed', tick);
    setInterval(tick, 1000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else { mount(); }
})();

/* Phase 2 glue: context-loss recovery (the UniverseGfx quality table
   is reference-only and deliberately NOT auto-selected or stored —
   its tier names collide with the live app.js SETTINGS presets;
   see QUALITY_APPLIED in universe-gfx.js),
   live launch-site weather (Open-Meteo, no key; null on failure —
   never fabricated), floating-origin + altitude-band state exposed
   for the renderer. Scientific accuracy is independent of quality. */
(function () {
  'use strict';
  function boot() {
    /* quality stays null: UniverseGfx.autoSelectQuality is not applied
       anywhere and storing its answer here only invited confusion with
       the live SETTINGS presets of the same names. */
    var state = { quality: null, qualityApplied: false, weather: null, band: null,
      contextLost: false, contextLostCount: 0, contextRestored: false };
    /* Context-loss safety net. Bind to the ACTUAL renderer canvas:
       UniverseGPU.renderer on the WebGPU path; on WebGL app.js's
       renderer is closure-scoped inside its IIFE, so the canvas in
       #scene (the only canvas in the document) is the renderer
       element — verified live 2026-12-12. Three r180 rebuilds its
       GPU resources itself on
       webglcontextrestored (fresh properties/program cache in
       initGLContext), so the app's job is honest state, not a fake
       rebuild: record the loss, surface it, and clear it only when
       the browser actually restores the context. A GPU process death
       (the separation tab kill, 2026-12-12) reloads the page before
       any of this can run; prevention lives in the light-count fix,
       this net only covers survivable context loss. The renderer
       canvas may not exist yet when this glue boots (app.js is
       appended by renderer-bootstrap.js), so retry briefly. */
    if (window.UniverseGfx && UniverseGfx.attachContextLossRecovery) {
      var attachContextNet = function (tries) {
        var renderer = (window.UniverseGPU && UniverseGPU.renderer) || null;
        var canvas = (renderer && renderer.domElement) ||
          document.querySelector('#scene canvas') || document.querySelector('canvas');
        if (!canvas) {
          if (tries > 0) setTimeout(function () { attachContextNet(tries - 1); }, 250);
          return;
        }
        try {
          UniverseGfx.attachContextLossRecovery(canvas, function () {
            state.contextLost = false;
            state.contextRestored = true;
            if (window.UniverseClearLoadIssue) UniverseClearLoadIssue('Graphics context');
            if (window.console) console.warn('Universe: graphics context restored; renderer rebuilt its GPU resources.');
          }, { onLost: function () {
            state.contextLost = true;
            state.contextLostCount++;
            state.contextRestored = false;
            if (window.UniverseLoadIssue) UniverseLoadIssue('Graphics context', 'lost — waiting for the browser to restore it');
            if (window.console) console.warn('Universe: graphics context lost.');
          } });
        } catch (e) { /* recovery is best-effort */ }
      };
      attachContextNet(40);
    }
    if (window.UniverseCore && UniverseCore.createAltitudeBandMachine) {
      state.bandMachine = UniverseCore.createAltitudeBandMachine(0);
      state.origin = UniverseCore.createFloatingOrigin
        ? UniverseCore.createFloatingOrigin() : null;
    }
    /* Kennedy Space Center LC-39A coordinates (published pad location). */
    if (window.UniverseHuman && UniverseHuman.fetchOpenMeteo) {
      UniverseHuman.fetchOpenMeteo(28.6084, -80.6043)
        .then(function (w) { state.weather = w; })
        .catch(function () { state.weather = null; if (window.UniverseLoadIssue) UniverseLoadIssue('Launch-site weather', 'no live weather shown'); });
    }
    window.UniversePhase2 = state;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();

/* Phase 3 integration: single-scene registry, tile streamer, fluid
   backend selection, 3D cockpit description, mission consequence
   engine. All guarded — a missing module never breaks boot. */(function () {
  'use strict';
  function boot3() {
    var p3 = { scene: null, stream: null, fluidBackend: null,
               cockpit3d: null, missions: null };
    try {
      if (window.UniverseScene && UniverseScene.createScene) {
        p3.scene = UniverseScene.createScene();
      }
    } catch (e) { p3.scene = null; }
    try {
      if (window.UniverseStream && UniverseStream.createTileStreamer) {
        p3.stream = UniverseStream.createTileStreamer({
          load: UniverseStream.createFetchLoader({})
        });
      }
    } catch (e) { p3.stream = null; }
    try {
      if (window.UniverseFluid && UniverseFluid.selectFluidBackend) {
        p3.fluidBackend = UniverseFluid.selectFluidBackend({
          webgpu: !!navigator.gpu,
          webgl2: !!window.WebGL2RenderingContext, mobile: !!window.UniverseRuntime?.mobile, constrained: !!window.UniverseRuntime?.constrained /* batch152 */
        });
      }
    } catch (e) { p3.fluidBackend = null; }
    try {
      if (window.UniverseCockpit3D && UniverseCockpit3D.createCockpitScene) {
        p3.cockpit3d = UniverseCockpit3D.createCockpitScene();
      }
    } catch (e) { p3.cockpit3d = null; }
    try {
      if (window.UniverseMissions && UniverseMissions.createConsequenceEngine) {
        p3.missions = UniverseMissions.createConsequenceEngine();
      }
    } catch (e) { p3.missions = null; }
    window.UniversePhase3 = p3;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot3);
  } else { boot3(); }
})();

/* Package C — simulation presence live check: every object the
   observable scene shows must also exist in the Newtonian simulation.
   After boot, evaluate the presence table the app exposes
   (window.UniverseSimPresence) and record the timestamped result on
   the same object, so a live drive can read it without knowing app
   internals. Guarded — a missing API never breaks boot. */
(function () {
  'use strict';
  function check() {
    var api = window.UniverseSimPresence;
    if (!api || typeof api.table !== 'function') return null;
    try {
      var rows = api.table();
      var missing = rows.filter(function (r) { return !r.inSimulation; });
      var targets = typeof api.targets === 'function' ? api.targets() : [];
      api.live = {
        checkedAt: new Date().toISOString(),
        total: rows.length,
        inSimulation: rows.length - missing.length,
        missing: missing.map(function (r) { return { id: r.id, name: r.name, kind: r.kind, note: r.note }; }),
        flightTargets: targets
      };
      return api.live;
    } catch (e) { return null; }
  }
  function boot() { setTimeout(check, 2000); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
  window.UniverseSimPresenceCheck = check;
})();

/* Package C — dynamic LOD loop (Phase 1): evaluates the UniverseLOD
   distance bands against the live camera and bodies (window.
   UniverseLODSource, exposed by the app) and applies texture tiers —
   far bodies hold their real 2K maps, near bodies stream their hires
   maps, released on retreat. Runs every 250 ms; publishes the live
   state on window.UniverseLODState for verification. Guarded — a
   missing module or source never breaks boot. */
(function () {
  'use strict';
  var ctl = null;
  function tick() {
    try {
      var L = window.UniverseLOD, src = window.UniverseLODSource;
      if (!L || !src || typeof src.bodies !== 'function') return;
      window.UniverseRuntime?.pumpTextures();
      /* Falcon launch: observatory globes are not rendered, so LOD
         tier changes (hires decode for Earth/Moon at band 3 via the
         surface distance override) only add residency competing with
         flight. Freeze tier state; it resumes on exit, and
         destination/orbit approach still streams hires. */
      if(document.hidden||window.UniverseLaunchHold)return; /* batch175 */
      if(window.UniverseRuntime&&!UniverseRuntime.promotionAllowed())return;
      if (!ctl) {
        ctl = L.createController({
          selectTextureTier: function (entry) {
            return window.UniverseRuntime ? UniverseRuntime.selectTextureTier(entry) : null;
          },
          loadTexture: function (url, onLoad, onError, body, role) {
            try {
              if (typeof THREE === 'undefined' || !THREE.TextureLoader) {
                if (onError) onError(new Error('no THREE'));
                return;
              }
              var loader = new THREE.TextureLoader();
              var done=function (t) {
                try { if (t && THREE.SRGBColorSpace !== undefined) t.colorSpace = THREE.SRGBColorSpace; } catch (e) {}
                if (window.UniverseQueueTextureUpload) window.UniverseQueueTextureUpload(t, function () { onLoad(t); });
                else onLoad(t);
              };
              /* Every LOD texture decodes through the bounded queue:
                 hires at hires priority, the low-tier restore at
                 approach priority (it replaces a just-disposed hires
                 map, so it must not wait behind idle fill). Upload
                 already releases via UniverseQueueTextureUpload.
                 Polish32: acquire shared by URL under the globe
                 owner — the low restore reuses the base-map object
                 (no reload beside the continuous/surface copies)
                 and the hires map is the same object destination
                 detail / continuous Earth hold. */
              var prio=/\/hires\//.test(url)?(window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.hires:30):(window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.approach:1);
              var run=()=>new Promise((resolve,reject)=>loader.load(url,resolve,undefined,reject));
              var load=()=>window.UniverseRuntime?UniverseRuntime.queueTexture(run,prio):run();
              if(window.UniverseRuntime&&UniverseRuntime.sharedTextures&&body&&body.id)
                UniverseRuntime.sharedTextures.acquire(url,'globe:'+body.id,load).then(done,onError);
              else load().then(done,onError);
            } catch (e) { if (onError) onError(e); }
          },
          disposeTexture: function (tex, body, role) {
            /* Polish32: release the globe ref; dispose only at zero
               refs so continuous/surface/destination consumers keep
               their bound texture. Band-drop exception: the hires
               map may already be bound on the globe material via
               promoteHiTex (same shared object, same globe owner) —
               releasing then would dispose a bound texture, so the
               globe ref stays with the material binding. */
            if(role==='high-band-drop'&&body&&body.material&&body.material.map===tex)return;
            if(window.UniverseRuntime&&UniverseRuntime.sharedTextures&&body&&body.id)
              UniverseRuntime.sharedTextures.release(tex,'globe:'+body.id);
            else if(tex&&tex.dispose)tex.dispose();
          },
          fetchJson: function (url, onOk, onErr) {
            try {
              fetch(url).then(function (r) {
                if (!r.ok) throw new Error(String(r.status));
                return r.json();
              }).then(onOk, onErr);
            } catch (e) { if (onErr) onErr(e); }
          }
        });
      }
      ctl.update(src.bodies(), src.cameraPosition(), Date.now(), src.distanceOverride);
      window.UniverseLODState = ctl.state();
    } catch (e) { /* LOD is best-effort */ }
  }
  function boot() { tick(); setInterval(tick, 250); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 1000); });
  } else { setTimeout(boot, 1000); }
  window.UniverseLODCheck = tick;
})();
