
(function (root) {
  'use strict';
  root.UniverseAnticipate._registerFlight(function (core) {
  var LEVELS = core.LEVELS, num = core.num;












  function obj(v) { return v && typeof v === 'object' ? v : {}; }






  function count(v) { return v === Infinity ? 1000000 : Math.min(1000000, Math.max(0, Math.floor(num(v)))); }
  function mib(v) { return v === Infinity ? 1000000 : Math.min(1000000, Math.max(0, num(v))); }
  function finite(v) { return v != null && Number.isFinite(Number(v)); }
  function optNum(v) { return finite(v) ? Number(v) : null; }


  function pick() {
    var sawInf = false;
    for (var i = 0; i < arguments.length; i++) {
      if (finite(arguments[i])) return Number(arguments[i]);
      if (arguments[i] === Infinity) sawInf = true;
    }


    return sawInf ? 1000000 : null;
  }
  function str(v) {
    if (typeof v === 'string') return v;
    if (v == null) return '';
    try { return String(v); } catch (e) { return ''; }
  }







  function signals(s) {
    s = obj(s);
    var res = obj(s.residency), q = obj(s.queue || s.texturePromotions),
        tiles = obj(s.earthTiles || s.tiles), warm = obj(s.warmup),
        lod = obj(s.lod), restore = obj(s.restore), cap = obj(s.capsuleVisual),
        frame = obj(s.frame), gpu = obj(s.gpuRelease),
        progAudit = obj(s.programAudit);
    var phase = str(s.phase).slice(0, 128), mobile = !!s.mobile,
        handedOff = !!s.handedOff, separated = !!s.separated,
        warmFlat = s.warmComplete, warmNested = warm.complete,
        warpRaw = s.warp, fps = optNum(s.fps),
        medianMs = pick(s.medianMs, frame.medianMs),
        sinceResumeMs = optNum(s.sinceResumeMs),
        censusAgeMs = pick(s.censusAgeMs, res.censusAgeMs),
        tilesCapNested = optNum(tiles.cap),
        capsuleReady = s.capsuleReady, capsuleLoading = s.capsuleLoading,
        evictionFlat = s.evictionPending,






        warmCompiledRaw = pick(warm.compiled, s.warmCompiled),
        warmTotalRaw = pick(warm.total, s.warmTotal),
        progSrc = obj(s.programsBySource), progJump = obj(progSrc.lastJump),
        programsDeltaRaw = pick(s.programsDelta, progJump.added),
        fpsPrevRaw = optNum(s.fpsPrev);
    var tilesCapRaw = tilesCapNested != null && tilesCapNested >= 1 ? tilesCapNested : pick(s.tilesCap === Infinity ? null : s.tilesCap);








    var totalMiBv = mib(pick(s.totalMiB, res.residencyTotalMiBEstimate)),
        textureMiBv = mib(pick(s.textureMiB, res.censusFlightTextureMiBEstimate, res.textureMiBEstimate)),
        censusAgeV = censusAgeMs != null && censusAgeMs < 0 ? 0 : censusAgeMs,
        censusPartialV = !!(s.censusPartial || res.censusPartial),
        censusDeferredV = !!(s.censusDeferred || res.censusDeferred),
        censusSeqV = pick(s.censusSeq, res.censusSeq194, res.censusSeq),
        censusValidity = censusPartialV ? 'partial' :
          censusDeferredV ? 'deferred' :
          (censusAgeV != null && censusAgeV > 30000) ? 'stale' :
          (totalMiBv === 0 && textureMiBv === 0 && censusAgeV == null) ? 'missing-zero' :




          censusAgeV == null && censusSeqV == null ? 'unaged' : 'fresh';
    var warmCompiledV = warmCompiledRaw == null ? null : count(warmCompiledRaw),
        warmTotalV = warmTotalRaw == null ? null : count(warmTotalRaw),
        warmRemainingV = (warmCompiledV != null && warmTotalV != null && warmTotalV > warmCompiledV)
          ? warmTotalV - warmCompiledV : 0;
    return {
      phase: phase,
      mobile: mobile,
      constrained: !!(s.constrained || mobile),
      hidden: !!s.hidden,



      warp: warpRaw == null ? 1 : finite(warpRaw) ? Math.min(2592000, Math.max(1, Number(warpRaw))) : 86400,
      fps: fps != null && fps < 0 ? null : fps,
      medianMs: medianMs != null && medianMs < 0 ? null : medianMs,






      textureMiB: textureMiBv,
      programs: count(s.programs),
      totalMiB: totalMiBv,
      geometryMiB: mib(pick(s.geometryMiB, res.geometryMiBEstimate)),
      cpuMiB: mib(pick(s.cpuMiB, res.cpuImageMiBEstimate)),



      queueRunning: count(pick(q.running, s.queueRunning)),
      queueQueued: count(pick(q.queued, s.queueQueued)),
      warmComplete: warmNested == null ? (warmFlat == null ? true : !!warmFlat) : !!warmNested,




      warmKnown: warmNested != null || warmFlat != null,
      tilesResident: count(pick(tiles.resident, s.tilesResident)),


      tilesCap: tilesCapRaw != null && tilesCapRaw >= 1 ? Math.min(100000, Math.floor(tilesCapRaw)) : 112,
      tilesLoading: count(pick(tiles.loading, s.tilesLoading)),





      tilesBuildQueued: count(pick(tiles.buildQueued, s.tilesBuildQueued)),






      evictionPending: Math.max(
        evictionFlat === Infinity ? count(evictionFlat) : finite(evictionFlat) ? count(evictionFlat) : 0,
        count(gpu.disposeQueued) + count(restore.evictQueued),
        count(pick(s.disposeQueued, s.disposeQueue))),
      disposeQueued: Math.max(count(gpu.disposeQueued), count(pick(s.disposeQueued, s.disposeQueue))),
      evictQueued: count(restore.evictQueued),


      disposeMiB: Math.round((Math.min(1e12, Math.max(0, pick(s.disposeQueuedBytes, gpu.disposeQueuedBytes) || 0)) +
        Math.min(1e12, Math.max(0, pick(restore.evictQueuedBytes) || 0))) / 104857.6) / 10,



      firstUse: (function () { var v = pick(s.firstUse, progAudit.firstUseAfterPadSettle, progAudit.firstUse); return v == null ? null : count(v); })(),
      firstUseDelta: (function () { var v = pick(s.firstUseDelta); return v == null ? null : count(v); })(),
      pendingShow: count(pick(lod.pendingShow, s.pendingShow)),






      wantedCold: (handedOff || separated) ? 0 : count(pick(restore.wantedCold, s.wantedCold)),
      separated: separated,
      handedOff: handedOff,
      capsuleReady: !!(capsuleReady != null ? capsuleReady : cap.modelReady),
      capsuleLoading: !!(capsuleLoading != null ? capsuleLoading : cap.loading),
      airborne: !!s.airborne,
      launchT: optNum(s.launchT),







      launchWindow: (function () {
        if (handedOff || separated) return 'other';
        var t = optNum(s.launchT);
        if (t != null) return t < -30 ? 'pad-drain' : t <= 120 ? 'ascent' : 'other';
        return /max-?q|liftoff-ascent/i.test(phase) ? 'ascent' : 'other';
      })(),


      gateState: str(s.gateState) || (phase.indexOf('gate:') === 0 ? phase.slice(5) : ''),
      gateStalledMs: mib(s.gateStalledMs),
      sinceResumeMs: sinceResumeMs != null && sinceResumeMs < 0 ? null : sinceResumeMs,
      viewSwitchesRecent: count(s.viewSwitchesRecent),
      censusAgeMs: censusAgeV,








      censusPartial: censusPartialV,
      censusDeferred: censusDeferredV,
      censusJobAgeMs: optNum(pick(s.censusJobAgeMs, res.censusJobAgeMs)),

      censusValidity: censusValidity,
      censusUsable: censusValidity === 'fresh' || censusValidity === 'unaged',
      censusSeq: censusSeqV,
      warmCompiled: warmCompiledV,
      warmTotal: warmTotalV,
      warmRemaining: warmRemainingV,
      programsDelta: programsDeltaRaw == null ? null : count(programsDeltaRaw),
      fpsPrev: fpsPrevRaw != null && fpsPrevRaw < 0 ? null : fpsPrevRaw
    };
  }
  function censusStale(g) {



    return !!(g.censusPartial || g.censusDeferred ||
      g.censusValidity === 'missing-zero' ||
      (g.censusAgeMs != null && g.censusAgeMs > 30000));
  }




  function predictedPrograms(g) {
    return g.handedOff ? g.programs : g.programs + (g.warmRemaining || 0);
  }
  function fpsCollapse(g) { return g.fps != null && g.fps > 0 && g.fps < 10; }
  function programBurst(g) { return g.programsDelta != null && g.programsDelta >= 24; }
















  function isBurstPhase(phase) {
    return /separat|handoff|max-?q|boostback|entry|landing ?burn|terminal count|liftoff|ignition|\bmeco\b|\bseco\b|\bbeco\b|cutoff|capture burn|departure burns?\b|injection burn|deorbit burn|correction burn|circularis|circulariz|escape|abort|touchdown|splashdown|drogue|chute|trunk jettison|breakup|impact|crashed/i.test(str(phase));
  }






  function assessFrom(g) {
    var score = 0, reasons = [];
    function add(points, reason) { score += points; reasons.push(reason); }







    var stale = censusStale(g);
    if (!stale && g.textureMiB >= 430) add(1, 'texture-residency-' + Math.round(g.textureMiB) + 'MiB');
    if (!stale && g.constrained && g.totalMiB >= 1250) add(4, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
    else if (!stale && g.constrained && g.totalMiB >= 1050) add(3, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
    else if (!stale && g.constrained && g.totalMiB >= 900) add(2, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
    else if (!stale && g.constrained && g.totalMiB >= 800) add(1, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
    if (g.programs >= 160) add(1, 'programs-' + g.programs);
    if (g.programs >= 190) add(1, 'program-growth-' + g.programs);
    if (g.programs >= 260) add(1, 'program-growth-severe-' + g.programs);





    if (g.programsDelta != null && g.programsDelta >= 48) add(2, 'program-burst-+' + g.programsDelta);
    else if (g.programsDelta != null && g.programsDelta >= 24) add(1, 'program-burst-+' + g.programsDelta);
    var predicted = predictedPrograms(g);
    if (g.constrained && !g.handedOff && g.warmRemaining > 0 && predicted >= 260)
      add(2, 'program-forecast-' + predicted + '(+' + g.warmRemaining + 'warmup)');
    else if (g.constrained && !g.handedOff && g.warmRemaining > 0 && predicted >= 210)
      add(1, 'program-forecast-' + predicted + '(+' + g.warmRemaining + 'warmup)');
    if (g.tilesCap && g.tilesResident >= g.tilesCap * 0.9) add(1, 'tiles-near-cap-' + g.tilesResident + '/' + g.tilesCap);
    if (g.tilesCap && g.tilesResident + g.tilesLoading + g.tilesBuildQueued >= g.tilesCap) add(1, 'tiles-at-cap');
    if (g.evictionPending >= 500) add(2, 'evictions-undrained-' + g.evictionPending);
    else if (g.evictionPending >= 100) add(1, 'evictions-undrained-' + g.evictionPending);




    if (g.disposeMiB >= 24) add(1, 'dispose-queued-' + g.disposeMiB + 'MiB');
    if (g.firstUseDelta != null && g.firstUseDelta >= 16) add(1, 'first-use-storm-+' + g.firstUseDelta);
    else if (g.launchWindow === 'ascent' && g.firstUse != null && g.firstUse >= 48) add(1, 'first-use-' + g.firstUse);
    if (g.launchWindow === 'ascent' && g.constrained &&
        (g.evictionPending >= 100 || g.wantedCold >= 200 || !g.warmComplete) &&
        (g.programs >= 240 || g.evictionPending >= 500))
      add(1, 'ascent-coincident-bursts');
    if (g.wantedCold >= 200) add(1, 'wantedCold-' + g.wantedCold);
    if (g.wantedCold >= 800) add(1, 'wantedCold-severe-' + g.wantedCold);
    if (g.pendingShow >= 200) add(1, 'pendingShow-' + g.pendingShow);
    if (!g.handedOff && g.queueRunning > 0 && !g.warmComplete) add(2, 'queue-running+warmup-incomplete');
    else if (!g.handedOff && !g.warmComplete) add(1, 'warmup-incomplete');
    if (g.fps != null && g.fps > 0 && g.fps < 10) add(2, 'fps-collapse-' + g.fps);
    else if (g.fps != null && g.fps > 0 && g.fps < 20) add(1, 'fps-low-' + g.fps);




    if (g.fps != null && g.fps > 0 && g.fps < 3) add(1, 'fps-severe-' + g.fps);
    if (g.fpsPrev != null && g.fpsPrev >= 15 && g.fps != null && g.fps > 0 &&
        g.fps < 12 && g.fps < g.fpsPrev * 0.5)
      add(1, 'fps-drop-' + g.fpsPrev + '->' + g.fps);
    if (g.medianMs != null && g.medianMs >= 100 && !(g.fps != null && g.fps > 0 && g.fps < 10))
      add(1, 'median-frame-' + Math.round(g.medianMs) + 'ms');
    else if (g.medianMs != null && g.medianMs >= 66 && !(g.fps != null && g.fps > 0 && g.fps < 20))
      add(1, 'median-frame-' + Math.round(g.medianMs) + 'ms');
    if (g.warp > 10000) add(1, 'warp-churn-' + g.warp + 'x');
    if (g.warp >= 86400) add(1, 'warp-day-per-second');
    if (isBurstPhase(g.phase)) add(1, 'burst-phase');
    if (g.sinceResumeMs != null && g.sinceResumeMs < 15000 && g.airborne) add(1, 'recent-resume-airborne');
    if (g.viewSwitchesRecent >= 3) add(1, 'view-switch-burst-' + g.viewSwitchesRecent);
    if (g.gateStalledMs >= 20000) add(1, 'gate-stall-' + Math.round(g.gateStalledMs / 1000) + 's');
    if (g.hidden) add(1, 'document-hidden');
    var level = score >= 5 ? 'critical' : score >= 3 ? 'pressure' : score >= 1 ? 'watch' : 'calm';
    var actions = [];
    if (level === 'pressure' || level === 'critical') {
      actions.push('defer-heavy-loads', 'shed-far-detail', 'shed-resident-tiles', 'coalesce-restore-compile', 'hold-planet-idle-textures');
    }
    if (level === 'critical') actions.push('warp-admission-minimum', 'no-new-programs');





    if ((fpsCollapse(g) || programBurst(g) || (g.firstUseDelta != null && g.firstUseDelta >= 16)) && actions.indexOf('defer-heavy-loads') < 0)
      actions.push('defer-heavy-loads', 'defer-reveals', 'defer-new-compiles', 'no-new-programs');
    var warnings = [];
    if (!g.censusUsable) warnings.push('census-' + g.censusValidity);
    return { level: level, score: score, reasons: reasons, actions: actions,
             warnings: warnings, censusValidity: g.censusValidity,
             censusUsable: g.censusUsable, predictedPrograms: predicted, signals: g };
  }
  function assess(state) { return assessFrom(signals(state)); }






  function idleFrom(g) {
    var blockers = [];
    if (g.hidden) blockers.push('hidden');
    if (g.airborne) blockers.push('airborne');
    if (g.queueRunning > 0) blockers.push('queue-running');






    if (g.constrained && g.evictionPending > 0) blockers.push('evictions-undrained');
    if (!g.warmComplete) blockers.push('warmup-incomplete');



    if (g.constrained && !g.warmKnown) blockers.push('warmup-unknown');
    if (g.fps != null && g.fps > 0 && g.fps < 10) blockers.push('fps-collapse');


    if (programBurst(g)) blockers.push('program-burst');
    if (g.constrained && predictedPrograms(g) >= 280) blockers.push('program-forecast-severe');




    if (isBurstPhase(g.phase)) blockers.push('burst-phase');
    if (!g.handedOff && g.launchT != null && g.launchT > -30) blockers.push('terminal-count-ascent');



    if (g.constrained && g.launchWindow === 'ascent') blockers.push('ascent-window-maxq228');

    if (g.firstUseDelta != null && g.firstUseDelta >= 16) blockers.push('first-use-storm');
    return { idle: blockers.length === 0, blockers: blockers };
  }
  function idleWindow(state) { return idleFrom(signals(state)); }









  function heavyLoadDecision(state, kind) {
    var g = signals(state), a = assessFrom(g), idle = idleFrom(g);
    if (!g.constrained && kind === 'capsule') {
      return { allow: true, reason: 'desktop-proven-route', level: a.level, retryMs: 0 };
    }













    if (g.constrained && g.launchWindow === 'ascent')
      return { allow: false, reason: 'defer-ascent-window-maxq228', level: a.level, retryMs: 5000 };

    if (idle.idle && a.level === 'pressure' && (kind === 'compile' || kind === 'heavy') && g.evictionPending === 0 && (g.fps == null || g.fps >= 20) && g.programs < 240 && !programBurst(g)) {
      return { allow: true, reason: 'pressure-idle-drained-shed-then-load', level: a.level, retryMs: 0 };
    }
    if (idle.idle && (a.level === 'calm' || a.level === 'watch')) {
      return { allow: true, reason: 'proven-idle-window', level: a.level, retryMs: 0 };
    }










    if ((kind === 'capsule' || kind === 'heavy' || kind === 'compile') && g.airborne && !g.hidden && !isBurstPhase(g.phase) &&
        !(g.constrained && g.launchWindow === 'ascent') &&
        g.queueRunning === 0 &&
        (!g.constrained || g.evictionPending === 0) &&
        (g.warp <= 10000 || (g.fps != null && g.fps >= 20)) &&
        ((a.level === 'calm' || a.level === 'watch') ||
         (kind === 'compile' && a.level === 'pressure' && g.evictionPending === 0 && (g.fps == null || g.fps >= 20) && g.programs < 240 && !programBurst(g))) &&
        !(g.fps != null && g.fps > 0 && g.fps < 10)) {
      return { allow: true, reason: 'airborne-settle-window', level: a.level, retryMs: 0 };
    }
    return {
      allow: false,
      reason: 'defer-' + (idle.blockers.join('+') || a.level),
      level: a.level,
      retryMs: a.level === 'critical' ? 5000 : 2500
    };
  }





  function preflight(state, moment) {
    var g = signals(state), a = assessFrom(g), checks = [];
    function check(name, ok, action) { checks.push({ name: name, ok: !!ok, action: ok ? null : action }); }
    check('flown-capsule-resident', g.capsuleReady || g.capsuleLoading,
      'flown-model-is-the-model-no-load');
    check('queue-idle', g.queueRunning === 0, 'defer-heavy-loads');



    check('warmup-complete', g.warmComplete || g.handedOff, 'coalesce-compile-one-per-pump');
    check('tiles-below-cap', !(g.tilesCap && g.tilesResident + g.tilesLoading + g.tilesBuildQueued >= g.tilesCap), 'angular-lod-sheds-far-tiles');
    check('tiles-below-safe-target', g.tilesResident <= residentTargetFrom(g, a), 'angular-lod-sheds-far-tiles');
    check('warp-survivable', g.warp <= 10000 || (g.fps != null && g.fps >= 20), 'warp-admission-minimum');
    check('visible', !g.hidden, 'wait-for-resume-settle');
    check('eviction-backlog-bounded', g.evictionPending < 500, 'budgeted-queues-drain-in-background');


    check('programs-below-severe', g.programs < 240 && predictedPrograms(g) < 280, 'no-new-programs');
    check('no-program-burst', !programBurst(g), 'defer-new-compiles');
    check('fps-survivable', !(g.fps != null && g.fps > 0 && g.fps < 12), 'defer-heavy-loads');
    check('census-usable', g.censusUsable, 'census-' + g.censusValidity + '-residency-unknown');


    check('dispose-drained', g.evictionPending < 100, 'drain-dispose-before-ignition-' + g.evictionPending);
    check('dispose-bytes-bounded', g.disposeMiB < 8, 'drain-dispose-bytes-' + g.disposeMiB + 'MiB');
    check('wantedCold-bounded', g.wantedCold < 200, 'defer-restore-wantedCold-' + g.wantedCold);
    check('first-use-bounded', g.firstUse == null || g.firstUse < 48, 'warmup-before-ignition-firstUse-' + g.firstUse);
    return { moment: moment, level: a.level, score: a.score, reasons: a.reasons, warnings: a.warnings,
             censusValidity: g.censusValidity, predictedPrograms: predictedPrograms(g), checks: checks,
             launchWindow: g.launchWindow, evictionPending: g.evictionPending,
             disposeMiB: g.disposeMiB, wantedCold: g.wantedCold, firstUse: g.firstUse,



            ready: checks.every(function (c) { return c.ok || c.name === 'census-usable'; }) };
  }











  function residentTargetFrom(g, a) {
    if (!g.constrained) return Infinity;










    var frac = 1;
    if (g.evictionPending >= 500) frac = Math.min(frac, 0.57);
    else if (g.evictionPending >= 100) frac = Math.min(frac, 0.75);
    if (g.totalMiB >= 1150 && !censusStale(g)) frac = Math.min(frac, 0.45);
    if (g.tilesCap && g.tilesResident >= g.tilesCap * 0.85) frac = Math.min(frac, 0.57);
    if (a.level === 'critical') frac = Math.min(frac, 0.57);
    else if (a.level === 'pressure') frac = Math.min(frac, 0.75);



    if (g.launchWindow === 'ascent') frac = Math.min(frac, 0.75);
    return Math.max(0, Math.min(g.tilesCap, Math.floor(g.tilesCap * frac)));
  }
  function residentTarget(state) {
    var g = signals(state);
    return residentTargetFrom(g, assessFrom(g));
  }

  function admissionFrom(g, a) {



    var tileAdmission = g.warp >= 86400 ? 1 : g.warp >= 10000 ? 3 : g.warp > 1000 ? 6 : 12;





    var ascentWindow = !!(g.constrained && g.launchWindow === 'ascent');
    var liftoffWindow = ascentWindow;
    var padDrain = !!(g.constrained && g.launchWindow === 'pad-drain' &&
      (g.evictionPending > 0 || g.warmRemaining > 0 || g.wantedCold >= 200));
    if (a.level === 'pressure') tileAdmission = Math.min(tileAdmission, 6);
    if (a.level === 'critical') tileAdmission = Math.min(tileAdmission, 1);








    var collapse = fpsCollapse(g), burst = programBurst(g),
        severe = (g.fps != null && g.fps > 0 && g.fps < 3) ||
                 (g.programsDelta != null && g.programsDelta >= 48),
        lowFpsHighPrograms = g.fps != null && g.fps > 0 && g.fps < 20 && g.programs >= 190,
        defer = collapse || burst || lowFpsHighPrograms;
    if (g.constrained && defer) tileAdmission = Math.min(tileAdmission, severe ? 1 : 3);



    var ascentSevere = ascentWindow && (a.level === 'pressure' || a.level === 'critical' ||
      g.programs >= 240 || g.evictionPending >= 100 || g.wantedCold >= 200 ||
      !g.warmComplete || (g.fps != null && g.fps > 0 && g.fps < 20) ||
      (g.firstUseDelta != null && g.firstUseDelta >= 8));
    if (ascentWindow) tileAdmission = Math.min(tileAdmission, ascentSevere ? 0 : 1);
    if (padDrain && g.evictionPending >= 100) tileAdmission = Math.min(tileAdmission, 3);
    var scanIntervalMs = a.level === 'critical' || g.warp >= 86400 ? 1000 : a.level === 'pressure' ? 250 : g.warp > 1000 ? 250 : 60;
    if (g.constrained && defer) scanIntervalMs = Math.max(scanIntervalMs, severe ? 1000 : 500);
    if (ascentWindow) scanIntervalMs = Math.max(scanIntervalMs, ascentSevere ? 1000 : 500);
    return {
      level: a.level,
      tileAdmission: g.constrained ? tileAdmission : Infinity,
      scanIntervalMs: scanIntervalMs,
      noNewPrograms: a.level === 'critical' || g.programs >= 190 || defer,
      holdPlanetIdle: liftoffWindow || g.warp >= 10000 || a.level === 'pressure' || a.level === 'critical' || (g.constrained && defer),
      deferHeavy: liftoffWindow || a.level === 'pressure' || a.level === 'critical' || defer ||
        (padDrain && g.evictionPending >= 500),
      deferReveals: defer || a.level === 'critical' || ascentWindow,
      deferNewCompiles: defer || a.level === 'critical' || ascentWindow,



      launchWindow: g.launchWindow,
      ascentWindow: ascentWindow,
      ascentSevere: !!ascentSevere,
      drainBeforeIgnition: padDrain,
      disposePump: ascentWindow ? { maxItems: 4, maxMs: 1, mode: 'ascent-trickle' }
        : padDrain && g.evictionPending >= 100 ? { maxItems: 96, maxMs: 8, mode: 'pad-drain-boost' }
        : { maxItems: null, maxMs: null, mode: 'normal' },
      evictionPending: g.evictionPending,
      disposeMiB: g.disposeMiB,
      wantedCold: g.wantedCold,
      firstUse: g.firstUse,
      firstUseDelta: g.firstUseDelta,
      fpsCollapse: collapse,
      programBurst: burst,
      predictedPrograms: predictedPrograms(g),
      censusValidity: g.censusValidity,
      censusUsable: g.censusUsable,
      residentTarget: residentTargetFrom(g, a)
    };
  }
  function admission(state) {
    var g = signals(state);
    return admissionFrom(g, assessFrom(g));
  }






  function createWatchdog(opts) {
    opts = obj(opts);
    var rawRecord = typeof opts.record === 'function' ? opts.record : function () {};




    var record = function (kind, detail) { try { rawRecord(kind, detail); } catch (e) {} };
    var rawNow = typeof opts.now === 'function' ? opts.now : function () { return Date.now(); };
    function nowFn() {
      var t;
      try { t = Number(rawNow()); } catch (e) { t = NaN; }
      return Number.isFinite(t) ? t : Date.now();
    }
    var levelIdx = 0, fallStreak = 0, lastReasons = '', bursts = new Map(), samples = 0, events = 0;






    var prevPrograms = null, prevFps = null, heldDefer = false, prevFirstUse = null;
    function sample(state) {
      samples++;
      var g = signals(state);
      if (prevPrograms != null && g.programs > prevPrograms) {
        var trackedDelta = g.programs - prevPrograms;
        if (g.programsDelta == null || trackedDelta > g.programsDelta) g.programsDelta = trackedDelta;
      }
      if (g.fpsPrev == null && prevFps != null) g.fpsPrev = prevFps;
      if (prevFirstUse != null && g.firstUse != null && g.firstUse > prevFirstUse &&
          g.firstUseDelta == null) g.firstUseDelta = g.firstUse - prevFirstUse;
      if (g.firstUse != null) prevFirstUse = g.firstUse;
      prevPrograms = g.programs;
      if (g.fps != null && g.fps > 0) prevFps = g.fps;
      var a = assessFrom(g), idx = LEVELS.indexOf(a.level), event = null;
      if (idx > levelIdx) {
        levelIdx = idx; fallStreak = 0;
        events++;
        event = { level: a.level, score: a.score, reasons: a.reasons, actions: a.actions, warnings: a.warnings, phase: g.phase, warp: g.warp, programs: g.programs, programsDelta: g.programsDelta, predictedPrograms: a.predictedPrograms, fps: g.fps, warmRemaining: g.warmRemaining, censusValidity: g.censusValidity, launchWindow: g.launchWindow, launchT: g.launchT, evictionPending: g.evictionPending, disposeMiB: g.disposeMiB, wantedCold: g.wantedCold, firstUse: g.firstUse, firstUseDelta: g.firstUseDelta };
      } else if (idx < levelIdx) {
        if (++fallStreak >= 2) {
          levelIdx = idx; fallStreak = 0;
          events++;
          event = { level: a.level, score: a.score, reasons: a.reasons, actions: [], warnings: a.warnings, phase: g.phase, warp: g.warp, programs: g.programs, fps: g.fps, censusValidity: g.censusValidity, recovered: true };
        }
      } else fallStreak = 0;
      lastReasons = a.reasons.join(',');
      var adm = admissionFrom(g, a), held = LEVELS[levelIdx];








      if (held === 'critical') {
        adm.tileAdmission = Math.min(adm.tileAdmission, 1);
        adm.scanIntervalMs = Math.max(adm.scanIntervalMs, 1000);
        adm.noNewPrograms = true;
        adm.holdPlanetIdle = true; adm.deferHeavy = true;
        adm.residentTarget = Math.min(adm.residentTarget, Math.floor(g.tilesCap * 0.57));
      } else if (held === 'pressure') {
        adm.tileAdmission = Math.min(adm.tileAdmission, 6);
        adm.scanIntervalMs = Math.max(adm.scanIntervalMs, 250);
        adm.holdPlanetIdle = true; adm.deferHeavy = true;
        adm.residentTarget = Math.min(adm.residentTarget, Math.floor(g.tilesCap * 0.75));
      }



      if (adm.deferHeavy && idx >= LEVELS.indexOf('pressure')) heldDefer = true;
      if (heldDefer && levelIdx >= LEVELS.indexOf('pressure')) {
        adm.deferHeavy = true; adm.deferReveals = true; adm.deferNewCompiles = true;
        adm.noNewPrograms = true; adm.holdPlanetIdle = true;
        adm.tileAdmission = Math.min(adm.tileAdmission, 3);
        adm.scanIntervalMs = Math.max(adm.scanIntervalMs, 500);
      } else if (levelIdx < LEVELS.indexOf('pressure')) heldDefer = false;
      adm.level = held;
      var result = { level: held, sampledLevel: a.level, score: a.score, reasons: a.reasons, actions: a.actions, warnings: a.warnings, censusValidity: g.censusValidity, predictedPrograms: a.predictedPrograms, admission: adm };



      if (event) record('anticipation', event);
      return result;
    }










    function burstGate(key, minIntervalMs) {
      key = str(key);
      var interval = finite(minIntervalMs) ? Math.min(3600000, Math.max(0, Number(minIntervalMs))) : 0;
      var now = nowFn(), last = bursts.get(key);
      if (last != null && now >= last && now - last < interval) {
        return { allow: false, retryMs: interval - (now - last), reason: 'coalesced-' + key };
      }
      bursts.delete(key);
      bursts.set(key, now);
      while (bursts.size > 256) bursts.delete(bursts.keys().next().value);
      return { allow: true, retryMs: 0, reason: 'burst-' + key };
    }
    return {
      sample: sample,
      burstGate: burstGate,
      level: function () { return LEVELS[levelIdx]; },
      report: function () { return { level: LEVELS[levelIdx], samples: samples, events: events, reasons: lastReasons ? lastReasons.split(',') : [] }; }
    };
  }










  function handoffPlan(state) {
    var g = signals(state);
    return {
      staged: !!g.constrained,
      steps: ['activate-transfer', 'engage-chase',
        'departure-ui-hud', 'departure-ui-panel', 'departure-ui-controls'],
      frameGap: g.constrained ? 1 : 0,
      keep: ['flown-capsule'],
      release: []
    };
  }








  function destinationPrebuildIds(selected, prebuilt, valid) {
    if (typeof selected !== 'string' || !selected || selected === 'manual') return [];


    if (selected.length > 64 || selected === '__proto__' || selected === 'constructor' || selected === 'prototype') return valid && Array.isArray(valid) && valid.indexOf(selected) >= 0 ? ['earth', 'sun', selected].filter(function (id) { return valid.indexOf(id) >= 0 && !(Array.isArray(prebuilt) && prebuilt.indexOf(id) >= 0); }) : [];



    if (valid != null && !Array.isArray(valid)) return [];
    if (!Array.isArray(prebuilt)) prebuilt = [];





    var want = ['earth', 'sun', selected], out = [];
    want.forEach(function (id) {
      if (out.indexOf(id) >= 0) return;
      if (valid && valid.indexOf(id) < 0) return;
      if (prebuilt && prebuilt.indexOf(id) >= 0) return;
      out.push(id);
    });
    return out;
  }

  return {
    signals: signals, assess: assess, idleWindow: idleWindow,
    heavyLoadDecision: heavyLoadDecision, preflight: preflight,
    admission: admission, residentTarget: residentTarget,
    createWatchdog: createWatchdog, isBurstPhase: isBurstPhase,
    handoffPlan: handoffPlan, destinationPrebuildIds: destinationPrebuildIds
  };
  });
})(typeof window === 'undefined' ? globalThis : window);
