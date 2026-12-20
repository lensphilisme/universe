/* Universe integration glue: state API for the app's real simulation clock. Time
   acceleration and velocity scale are separate controls: time scale
   drives the app's `speed` global (sim seconds per real second);
   velocity scale is stored for flight modes and does not touch time.
   Telemetry fed to the panel comes from live app state only. */
/* deep-local-89 tranche C: bounded fetch (ephemeris 15 s pattern) —
 * race settles the caller even if fetch ignores the signal; the
 * armed abort covers a stalled body read. Failure lands in the
 * caller's existing catch: no fake fallback data. */
function fetchBounded89(url,init){
 const ctl=typeof AbortController!=='undefined'?new AbortController():null;
 let timer=null;
 const timeout=new Promise((resolve,reject)=>{timer=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}reject(Error('Fetch timed out: '+url));},15000);if(timer&&timer.unref)timer.unref();});
 const run=Promise.resolve().then(()=>fetch(url,ctl?{...init,signal:ctl.signal}:init));
 run.catch(()=>{});
 return Promise.race([run,timeout]); /* timer stays armed through the body read; abort after consumption is a no-op */
}

/* UniverseState: real app state API for the cockpit gauges.
 *
 * The app keeps its simulation state in closures (launchState), so
 * this module captures the live state objects at the factory calls
 * the app itself makes — UniverseFalcon.createMission and
 * UniverseDragonReturn.create when present — and reads them back.
 * deep-local-100: the dead Newtonian-ship capture is excised with
 * UniverseStatus flight/flightElapsed/flightG (constants since 98;
 * fillFlight could never run), so gauges dash exactly as before.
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
 *   surface body gravity from UniversePhysics.gravity(surfaceId, 0);
 *           gForce is that gravity in Earth g (standing load).
 *   cabin   always dashes: no live cabin instance exists in the app;
 *           instantiating a model here would script the values.
 * Absent values are explicit nulls every tick so stale gauges clear
 * when the mode changes instead of freezing on the last flight. */
(function () {
  'use strict';
  var G0 = 9.80665;
  var velocityScale = 1;
  var captured = { mission: null, dragonReturn: null }; /* deep-local-100 dead ship capture excised */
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
  /* deep-local-105 audit C: a snapshot vector with a NaN/Infinity
   * component poisoned gHistory and lastG (magnitude NaN/Infinity
   * was stored and republished as gForce). Only finite vectors
   * enter the derivative; a corrupt sample returns the last good
   * value untouched. Finite snapshots: identical arithmetic. */
  function finiteVec(v) {
    return !!v && num(v[0]) !== null && num(v[1]) !== null && num(v[2]) !== null;
  }
  function seedGSample(mission) {
    try {
      var snap = mission.snapshot();
      if (snap && num(snap.t) !== null && finiteVec(snap.velocity) && finiteVec(snap.position)) {
        gHistory.push({ t: snap.t, vel: snap.velocity.slice(), pos: snap.position.slice() });
      }
    } catch (e) { /* first tick will seed instead */ }
  }
  function properG(snap) {
    var t = num(snap.t);
    if (t === null || !finiteVec(snap.velocity) || !finiteVec(snap.position)) return lastG;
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
    if (!(r > 0) || !isFinite(r)) return lastG; /* deep-local-105: finite-but-huge position overflowed r to Infinity, gScale collapsed to 0 */
    var gScale = -mu / (r * r * r);
    var proper = [0, 1, 2].map(function (axis) {
      var accel = (snap.velocity[axis] - base.vel[axis]) / dt;
      return accel - gScale * mid[axis];
    });
    var magnitude = Math.sqrt(
      proper[0] * proper[0] + proper[1] * proper[1] + proper[2] * proper[2]);
    if (!isFinite(magnitude)) return lastG; /* deep-local-105: overflowed dv/dt must not store Infinity g */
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
      var usedSnap = snap.deltaV.budgetMps - snap.deltaV.remainingMps;
      return {
        remainingMps: snap.deltaV.remainingMps,
        budgetMps: snap.deltaV.budgetMps,
        requiredMps: num(snap.deltaV.requiredMps),
        usedMps: num(usedSnap) /* deep-local-105: finite extremes overflowed used to Infinity */
      };
    }
    var dragonKg = num(vehicle.dragonMassKg);
    var s2DryKg = num(vehicle.stage2.dryMassKg);
    var s2CapKg = num(vehicle.stage2.propellantKg);
    var s2Kg = num(snap.propellant.stage2Kg);
    var isp2 = num(vehicle.stage2.ispVacuumS);
    if (dragonKg === null || s2DryKg === null || s2CapKg === null ||
        s2Kg === null || isp2 === null) return null;
    /* deep-local-105 audit C: num() admits negative/zero masses
     * and Isp; log of a negative/zero ratio published NaN/Infinity
     * delta-v. Physical inputs only, else dash (null). The real
     * vehicle constants and propellant are positive: goldens
     * identical. */
    if (!(dragonKg >= 0 && s2DryKg > 0 && s2CapKg >= 0 && s2Kg >= 0 && isp2 > 0)) return null;
    var dryUpperKg = dragonKg + s2DryKg;
    if (!isFinite(dryUpperKg)) return null;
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
      if (!(s1DryKg > 0 && s1CapKg >= 0 && s1Kg >= 0 && isp1 > 0)) return null; /* deep-local-105 */
      var massNowKg = s1DryKg + s1Kg + dryUpperKg + s2Kg;
      var usableKg = Math.max(0, s1Kg - reserveKg);
      remaining += isp1 * G0 * Math.log(massNowKg / (massNowKg - usableKg));
      var massFullKg = s1DryKg + s1CapKg + dryUpperKg + s2CapKg;
      var usableFullKg = Math.max(0, s1CapKg - reserveKg);
      budget += isp1 * G0 * Math.log(massFullKg / (massFullKg - usableFullKg));
    }
    if (!isFinite(remaining) || !isFinite(budget) || !isFinite(budget - remaining)) return null; /* deep-local-105: overflow dash, never Infinity gauges */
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
        /* deep-local-105: finite stage masses can sum to Infinity;
         * fraction then NaN (Inf/Inf) and percent NaN. Dash instead. */
        if (num(massKg) !== null && num(capacityKg) !== null && capacityKg > 0) {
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
    if (status && !status.launch) {
      captured.mission = null;
      captured.dragonReturn = null;
      gHistory = [];
      lastG = null;
    }
    if (launchActive && fillLaunch(state)) return state;
    var observer=window.UniverseSimulation?.observerState?.();
    if(observer){
      state.phase=observer.id+' · '+observer.kind;
      /* deep-local-105: observer values were republished unchecked;
       * NaN/Infinity gauges dash like every other absent value. */
      state.velocityMps=num(observer.relativeSpeedMps);
      state.bodyGravityMps2=num(observer.gravityMps2);
      state.gForce=num(observer.feltG);
      // Do not infer spacecraft attitude from velocity or confuse gravity with felt load.
      return state;
    }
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
  window.UniverseState = Object.assign(window.UniverseState || {}, { getState: getState, version: 1 }); /* deep-local-65 merge gauge adapter onto shared store, never overwrite */
  window.UniverseVelocityScale = function () { return velocityScale; };
})();

/* deep-local-64 cockpit mount IIFE deleted (cockpit out of Observation, native lcCockpit in Simulation) */

/* deep-local-78: Phase 2/3 glue deleted. Every branch was guarded on
   UniverseGfx/Core/Human/Scene/Stream/Cockpit3D/Missions/Fluid, none
   of which load in Observation (the only world loading this file), so
   UniversePhase2/3 were always inert nulls. Dead stack retired. */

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
                if (!t) { if (onError) onError(new Error('texture load resolved empty')); return; } /* deep-local-105: never queue/bind a null map */
                /* deep-local-105 audit C: onLoad is awaited by the
                 * LOD controller (high: loadingHi latch; low: the
                 * restore that replaces the released hires map),
                 * so this job is essential — handler-less it was
                 * "protected" and a shed at the 256 hard ceiling
                 * settled nothing: loadingHi latched forever (no
                 * retry, low tier stuck) and the acquired
                 * globe:<id> shared ref (or private texture)
                 * leaked unbound. essential:true preserves the
                 * prior protected admission (displace cancellable,
                 * counted overflow) and onCancel — the shed/cancel
                 * settle path, deliberately not onError so a pump
                 * assignment throw keeps its old semantics —
                 * releases the ref exactly once (settled guard;
                 * never when the same object is already bound on
                 * the material, mirroring disposeTexture's
                 * high-band-drop exception) and settles the
                 * controller via onError, which clears loadingHi
                 * and re-arms its bounded retry. Success unchanged. */
                var settled=false;
                if (window.UniverseQueueTextureUpload) window.UniverseQueueTextureUpload(t, function () {
                  if (settled) return; settled=true; onLoad(t);
                }, { essential: true, onCancel: function (err) {
                  if (settled) return; settled=true;
                  if (!(body && body.material && body.material.map === t)) {
                    if (window.UniverseRuntime && UniverseRuntime.sharedTextures && body && body.id)
                      UniverseRuntime.sharedTextures.release(t, 'globe:' + body.id);
                    else if (t.dispose) t.dispose();
                  }
                  if (onError) onError(err || new Error('texture upload cancelled'));
                } });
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
              var load=()=>window.UniverseRuntime?UniverseRuntime.queueTexture(run,prio,(UniverseRuntime.sharedTextures&&body&&body.id)?{key:'shared:'+(UniverseRuntime.sharedTextureKey?.(url)??url)}:{disposeLate:function(t){if(t&&t.dispose)t.dispose();}}):run(); /* deep-local-87: key only when registry-owned */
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
              fetchBounded89(url).then(function (r) {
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

/* Context-loss net (deep-local-79 restore): bind actual renderer canvas. */
(function(){'use strict';var state={contextLost:false,contextRestored:false,contextLostCount:0};window.UniverseContextNet=state;
function bind(){var renderer=(window.UniverseGPU && UniverseGPU.renderer)||null;var canvas=(renderer && renderer.domElement)||document.querySelector('#scene canvas');if(!canvas||canvas.__universeContextNet)return !!canvas;canvas.__universeContextNet=true;
canvas.addEventListener('webglcontextlost',function(e){try{e.preventDefault();}catch(_){}state.contextLostCount++;state.contextLost = true;state.contextRestored=false;if(UniverseLoadIssue)UniverseLoadIssue('Graphics context'+' lost — waiting for restore');});
canvas.addEventListener('webglcontextrestored',function(){state.contextLost = false;
    state.contextRestored = true;});return true;}
if(!bind())document.addEventListener('DOMContentLoaded',function(){setTimeout(bind,1000);});})();
