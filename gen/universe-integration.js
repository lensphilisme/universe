








function fetchBounded89(url,init){
 const ctl=typeof AbortController!=='undefined'?new AbortController():null;
 let timer=null;
 const timeout=new Promise((resolve,reject)=>{timer=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}reject(Error('Fetch timed out: '+url));},15000);if(timer&&timer.unref)timer.unref();});
 const run=Promise.resolve().then(()=>fetch(url,ctl?{...init,signal:ctl.signal}:init));
 run.catch(()=>{});
 return Promise.race([run,timeout]);
}

































(function () {
  'use strict';
  var G0 = 9.80665;
  var velocityScale = 1;
  var captured = { mission: null, dragonReturn: null };
  var gHistory = [];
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
      try { onCreate(result); } catch (e) {   }
      return result;
    };
    wrapped.__universeStateWrapped = true;
    try { obj[key] = wrapped; } catch (e) {   }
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









  function finiteVec(v) {
    return !!v && num(v[0]) !== null && num(v[1]) !== null && num(v[2]) !== null;
  }
  function seedGSample(mission) {
    try {
      var snap = mission.snapshot();
      if (snap && num(snap.t) !== null && finiteVec(snap.velocity) && finiteVec(snap.position)) {
        gHistory.push({ t: snap.t, vel: snap.velocity.slice(), pos: snap.position.slice() });
      }
    } catch (e) {   }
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

    var base = null;
    for (var i = 0; i < gHistory.length; i++) {
      if (t - gHistory[i].t >= 1) { base = gHistory[i]; break; }
    }
    if (!base && gHistory.length > 1 && t - gHistory[0].t >= 0.2) base = gHistory[0];
    if (!base) return lastG;
    var dt = t - base.t;
    if (dt > 30) {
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
    if (!(r > 0) || !isFinite(r)) return lastG;
    var gScale = -mu / (r * r * r);
    var proper = [0, 1, 2].map(function (axis) {
      var accel = (snap.velocity[axis] - base.vel[axis]) / dt;
      return accel - gScale * mid[axis];
    });
    var magnitude = Math.sqrt(
      proper[0] * proper[0] + proper[1] * proper[1] + proper[2] * proper[2]);
    if (!isFinite(magnitude)) return lastG;
    lastG = magnitude / G0;
    return lastG;
  }

  function falconDeltaV(snap, vehicle, attached) {






    if (snap && snap.deltaV &&
        num(snap.deltaV.remainingMps) !== null &&
        num(snap.deltaV.budgetMps) !== null) {
      var usedSnap = snap.deltaV.budgetMps - snap.deltaV.remainingMps;
      return {
        remainingMps: snap.deltaV.remainingMps,
        budgetMps: snap.deltaV.budgetMps,
        requiredMps: num(snap.deltaV.requiredMps),
        usedMps: num(usedSnap)
      };
    }
    var dragonKg = num(vehicle.dragonMassKg);
    var s2DryKg = num(vehicle.stage2.dryMassKg);
    var s2CapKg = num(vehicle.stage2.propellantKg);
    var s2Kg = num(snap.propellant.stage2Kg);
    var isp2 = num(vehicle.stage2.ispVacuumS);
    if (dragonKg === null || s2DryKg === null || s2CapKg === null ||
        s2Kg === null || isp2 === null) return null;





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
      if (!(s1DryKg > 0 && s1CapKg >= 0 && s1Kg >= 0 && isp1 > 0)) return null;
      var massNowKg = s1DryKg + s1Kg + dryUpperKg + s2Kg;
      var usableKg = Math.max(0, s1Kg - reserveKg);
      remaining += isp1 * G0 * Math.log(massNowKg / (massNowKg - usableKg));
      var massFullKg = s1DryKg + s1CapKg + dryUpperKg + s2CapKg;
      var usableFullKg = Math.max(0, s1CapKg - reserveKg);
      budget += isp1 * G0 * Math.log(massFullKg / (massFullKg - usableFullKg));
    }
    if (!isFinite(remaining) || !isFinite(budget) || !isFinite(budget - remaining)) return null;
    return {
      remainingMps: remaining,
      budgetMps: budget,
      usedMps: budget - remaining
    };
  }

  function fillLaunch(state) {
    var mission = captured.mission;
    if (!mission || typeof mission.snapshot !== 'function') return false;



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
      } catch (e) {   }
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
      state.attitude.rollDeg = 0;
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


      state.velocityMps=num(observer.relativeSpeedMps);
      state.bodyGravityMps2=num(observer.gravityMps2);
      state.gForce=num(observer.feltG);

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
  window.UniverseState = Object.assign(window.UniverseState || {}, { getState: getState, version: 1 });
  window.UniverseVelocityScale = function () { return velocityScale; };
})();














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








(function () {
  'use strict';
  var ctl = null;
  function tick() {
    try {
      var L = window.UniverseLOD, src = window.UniverseLODSource;
      if (!L || !src || typeof src.bodies !== 'function') return;
      window.UniverseRuntime?.pumpTextures();





      if(document.hidden||window.UniverseLaunchHold)return;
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
                if (!t) { if (onError) onError(new Error('texture load resolved empty')); return; }



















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










              var prio=/\/hires\//.test(url)?(window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.hires:30):(window.UniverseRuntime?UniverseRuntime.BASE_TEX_PRIORITY.approach:1);
              var run=()=>new Promise((resolve,reject)=>loader.load(url,resolve,undefined,reject));
              var load=()=>window.UniverseRuntime?UniverseRuntime.queueTexture(run,prio,(UniverseRuntime.sharedTextures&&body&&body.id)?{key:'shared:'+(UniverseRuntime.sharedTextureKey?.(url)??url)}:{disposeLate:function(t){if(t&&t.dispose)t.dispose();}}):run();
              if(window.UniverseRuntime&&UniverseRuntime.sharedTextures&&body&&body.id)
                UniverseRuntime.sharedTextures.acquire(url,'globe:'+body.id,load).then(done,onError);
              else load().then(done,onError);
            } catch (e) { if (onError) onError(e); }
          },
          disposeTexture: function (tex, body, role) {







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
    } catch (e) {   }
  }
  function boot() { tick(); setInterval(tick, 250); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 1000); });
  } else { setTimeout(boot, 1000); }
  window.UniverseLODCheck = tick;
})();


(function(){'use strict';var state={contextLost:false,contextRestored:false,contextLostCount:0};window.UniverseContextNet=state;
function bind(){var renderer=(window.UniverseGPU && UniverseGPU.renderer)||null;var canvas=(renderer && renderer.domElement)||document.querySelector('#scene canvas');if(!canvas||canvas.__universeContextNet)return !!canvas;canvas.__universeContextNet=true;
canvas.addEventListener('webglcontextlost',function(e){try{e.preventDefault();}catch(_){}state.contextLostCount++;state.contextLost = true;state.contextRestored=false;if(UniverseLoadIssue)UniverseLoadIssue('Graphics context'+' lost — waiting for restore');});
canvas.addEventListener('webglcontextrestored',function(){state.contextLost = false;
    state.contextRestored = true;});return true;}
if(!bind())document.addEventListener('DOMContentLoaded',function(){setTimeout(bind,1000);});})();
