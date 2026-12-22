/* deep-local-81: Simulation-only flight anticipation, verbatim from core. */
(function (root) {
  'use strict';
  root.UniverseAnticipate._registerFlight(function (core) {
  var LEVELS = core.LEVELS, num = core.num;
  /* deep-local-86 audit helpers. Counts are counts (core
   * tileAdmissionDecision rule): negative/fractional counters
   * (mid-teardown residency, a corrupt snapshot field) scored
   * phantom pressure (tilesCap -10 read as tiles-at-cap) and
   * produced negative/fractional resident targets downstream
   * slice/shed code reads as the opposite of a ceiling.
   * Optional readings (fps/launchT/ages) that are present but
   * non-finite are UNKNOWN (null), never 0: num() turned
   * launchT NaN into T+0 (terminal-count blocker forever),
   * fps NaN into 0 (blocked the fps-null pressure exception),
   * censusAgeMs NaN into a fresh census, sinceResumeMs NaN
   * into a just-resumed tab. */
  function obj(v) { return v && typeof v === 'object' ? v : {}; }
  /* deep-local-93: num(Infinity)=0 scored infinite residency/
   * evictions/programs as calm and opened the idle window on
   * top of them. +Infinity is a huge reading, capped so reason
   * strings stay bounded; NaN stays unknown-as-zero (counts). */
  /* deep-local-98: finite-huge readings (1e308) passed through
   * and printed 309-digit reason strings into the recorder. */
  function count(v) { return v === Infinity ? 1000000 : Math.min(1000000, Math.max(0, Math.floor(num(v)))); }
  function mib(v) { return v === Infinity ? 1000000 : Math.min(1000000, Math.max(0, num(v))); }
  function finite(v) { return v != null && Number.isFinite(Number(v)); }
  function optNum(v) { return finite(v) ? Number(v) : null; }
  /* First finite reading wins, so a corrupt flat field cannot
   * hide a valid nested one (textureMiB NaN hid census 500). */
  function pick() {
    var sawInf = false;
    for (var i = 0; i < arguments.length; i++) {
      if (finite(arguments[i])) return Number(arguments[i]);
      if (arguments[i] === Infinity) sawInf = true;
    }
    /* deep-local-93: only-infinite readings are huge, not absent;
     * a finite nested reading still wins over a corrupt flat one. */
    return sawInf ? 1000000 : null;
  }
  function str(v) {
    if (typeof v === 'string') return v;
    if (v == null) return '';
    try { return String(v); } catch (e) { return ''; }
  }
  /* Normalise a recorder-snapshot-shaped state (or a partial one
   * from a call site) into the flat signals the policy reads.
   * Accepts both the nested snapshot shape and flat fields.
   * Each field is read once: composite decisions thread this
   * one snapshot through assess/idle/admission instead of
   * re-reading (and re-allocating) per sub-decision, so a
   * getter/mutation between sub-calls cannot split the verdict. */
  function signals(s) {
    s = obj(s);
    var res = obj(s.residency), q = obj(s.queue || s.texturePromotions),
        tiles = obj(s.earthTiles || s.tiles), warm = obj(s.warmup),
        lod = obj(s.lod), restore = obj(s.restore), cap = obj(s.capsuleVisual),
        frame = obj(s.frame), gpu = obj(s.gpuRelease);
    var phase = str(s.phase).slice(0, 128), mobile = !!s.mobile, /* deep-local-98: unbounded phase retained in events */
        handedOff = !!s.handedOff, separated = !!s.separated,
        warmFlat = s.warmComplete, warmNested = warm.complete,
        warpRaw = s.warp, fps = optNum(s.fps),
        medianMs = pick(s.medianMs, frame.medianMs),
        sinceResumeMs = optNum(s.sinceResumeMs),
        censusAgeMs = pick(s.censusAgeMs, res.censusAgeMs),
        tilesCapNested = optNum(tiles.cap),
        capsuleReady = s.capsuleReady, capsuleLoading = s.capsuleLoading,
        evictionFlat = s.evictionPending;
    var tilesCapRaw = tilesCapNested != null && tilesCapNested >= 1 ? tilesCapNested : pick(s.tilesCap === Infinity ? null : s.tilesCap); /* deep-local-93: Infinity cap is unknown -> default 112, not a huge shed target */
    return {
      phase: phase,
      mobile: mobile,
      constrained: !!(s.constrained || mobile), /* batch50: weak desktop gates like mobile */
      hidden: !!s.hidden,
      /* Present-but-non-finite warp is churn-unknown, not 1x:
       * admission shrinks to the day-per-second minimum until a
       * real speed reads back. Missing warp keeps the 1x default. */
      warp: warpRaw == null ? 1 : finite(warpRaw) ? Math.min(2592000, Math.max(1, Number(warpRaw))) : 86400, /* deep-local-98: warp 1e308 reason string; admission already saturates at day/s */
      fps: fps != null && fps < 0 ? null : fps,
      medianMs: medianMs != null && medianMs < 0 ? null : medianMs,
      /* Polish9: census total now includes observatory+surface;
       * thresholds below were calibrated on the flight scope
       * (458 MiB owner log), so prefer the flight subtotal when
       * present and let the logged total recalibrate later —
       * silently rescoring on an unmeasured scope could defer
       * the capsule preload out of its proven window. */
      textureMiB: mib(pick(s.textureMiB, res.censusFlightTextureMiBEstimate, res.textureMiBEstimate)),
      programs: count(s.programs),
      totalMiB: mib(pick(s.totalMiB, res.residencyTotalMiBEstimate)), /* batch50: whole footprint scores, not flight texture alone */
      geometryMiB: mib(pick(s.geometryMiB, res.geometryMiBEstimate)),
      cpuMiB: mib(pick(s.cpuMiB, res.cpuImageMiBEstimate)),
      /* Flat fallbacks: partial call-site states carry
       * queueRunning/tilesResident flat (deep-local-72/73 base);
       * nested snapshot fields win when present. */
      queueRunning: count(pick(q.running, s.queueRunning)),
      queueQueued: count(pick(q.queued, s.queueQueued)), /* held jobs in Simulation: NOT load */
      warmComplete: warmNested == null ? (warmFlat == null ? true : !!warmFlat) : !!warmNested,
      /* Owner log 2026-12-16 05:57Z: capsule preload started at
       * pad-ready 30.5 s before warmup existed (warmup null read
       * as complete), pressure 1.3 s later, queue job 23.7 s.
       * Unknown warmup is NOT complete on mobile. */
      warmKnown: warmNested != null || warmFlat != null,
      tilesResident: count(pick(tiles.resident, s.tilesResident)),
      /* A non-positive cap is a missing cap, not a ceiling of
       * zero/negative tiles (core tileAdmissionDecision rule). */
      tilesCap: tilesCapRaw != null && tilesCapRaw >= 1 ? Math.min(100000, Math.floor(tilesCapRaw)) : 112, /* deep-local-93: absurd cap = no shed target */
      tilesLoading: count(pick(tiles.loading, s.tilesLoading)),
      /* takeover-seq audit: a fetched tile waiting in the build
       * queue is committed residency (its geometry+imagery land
       * next tick) but was invisible to every cap check, so
       * resident+loading could sit under the cap while builds
       * pushed the resident set over it. Count it everywhere. */
      tilesBuildQueued: count(pick(tiles.buildQueued, s.tilesBuildQueued)),
      evictionPending: evictionFlat === Infinity ? count(evictionFlat) :
        finite(evictionFlat) ? count(evictionFlat) :
        count(gpu.disposeQueued) + count(restore.evictQueued),
      pendingShow: count(pick(lod.pendingShow, s.pendingShow)),
      /* anticipate-3: after handoff, cold site/booster payload is
       * retired launch residency, not wanted work — it must not
       * score pressure or queue a restore behind departure. */
      /* wantedCold retired from separation onward (owner log:
       * 922 at separation, 1343 by landing, fps 1.6-4 at warp
       * 10000): site payload is dead weight once boosters part. */
      wantedCold: (handedOff || separated) ? 0 : count(pick(restore.wantedCold, s.wantedCold)),
      separated: separated,
      handedOff: handedOff,
      capsuleReady: !!(capsuleReady != null ? capsuleReady : cap.modelReady),
      capsuleLoading: !!(capsuleLoading != null ? capsuleLoading : cap.loading),
      airborne: !!s.airborne,
      launchT: optNum(s.launchT),
      /* phase is normalised first: a non-string phase used to
       * throw here (s.phase.indexOf is not a function). */
      gateState: str(s.gateState) || (phase.indexOf('gate:') === 0 ? phase.slice(5) : ''),
      gateStalledMs: mib(s.gateStalledMs), /* deep-local-93: Infinity stall read as 0 */
      sinceResumeMs: sinceResumeMs != null && sinceResumeMs < 0 ? null : sinceResumeMs,
      viewSwitchesRecent: count(s.viewSwitchesRecent),
      censusAgeMs: censusAgeMs != null && censusAgeMs < 0 ? 0 : censusAgeMs,
      /* deep-local-90: censusPartial/censusDeferred were dropped
       * here, so a partial/deferred census with NO complete
       * census behind it (zero placeholders, age null) scored as
       * a fresh, empty residency — admission/governor decisions
       * consumed unknown residency as calm. Partial/deferred
       * residency is last-complete-or-placeholder, never current:
       * censusStale() below treats it exactly like an aged census
       * (scores nothing, no latch — deep-local-73 rule). */
      censusPartial: !!(s.censusPartial || res.censusPartial),
      censusDeferred: !!(s.censusDeferred || res.censusDeferred),
      censusJobAgeMs: optNum(pick(s.censusJobAgeMs, res.censusJobAgeMs))
    };
  }
  function censusStale(g) {
    return !!(g.censusPartial || g.censusDeferred ||
      (g.censusAgeMs != null && g.censusAgeMs > 30000));
  }

  /* deep-local-87 burst-phase enumeration from actual producers:
   * anticipateState feeds 'terminal count' / 'liftoff-ascent' /
   * launchTelemetry.phase (physicalGuidanceLabel) / extra
   * 'pad'|'departure'; recorder lastState adds gate:/launch:/
   * surface:/mode: prefixes. Guidance labels for powered
   * transitions — Final departure burn, Arrival/capture burn,
   * Trans-Earth injection burn, deorbit/correction burns,
   * Circularising — matched NOTHING before, so heavy loads could
   * start mid-burn and pressure scoring missed the transition.
   * Event texts (MECO/SECO/touchdown/escape) likewise. Coasts and
   * waits stay non-burst on purpose: parking/phasing/transfer/
   * return coast, lunar-orbit wait, burn-armed (waiting, not
   * burning), captured, re-phasing, out-of-fuel coast, bare
   * 'departure' (the post-handoff settle override) and 'pad' —
   * blocking those would starve the proven settle/idle windows. */
  function isBurstPhase(phase) {
    return /separat|handoff|max-?q|boostback|entry|landing ?burn|terminal count|liftoff|ignition|\bmeco\b|\bseco\b|\bbeco\b|cutoff|capture burn|departure burns?\b|injection burn|deorbit burn|correction burn|circularis|circulariz|escape|abort|touchdown|splashdown|drogue|chute|trunk jettison|breakup|impact|crashed/i.test(str(phase));
  }

  /* Score the signatures. Thresholds are the owner-log values at
   * which kills followed, set to fire BEFORE them: 458 MiB is the
   * normal referenced ceiling on his phone, so texture alone is
   * only `watch`; it becomes pressure/critical combined with
   * programs, tiles at cap, frame collapse or a burst phase. */
  function assessFrom(g) {
    var score = 0, reasons = [];
    function add(points, reason) { score += points; reasons.push(reason); }
    /* deep-local-73 census latch: census is deferred under
     * pressure/powered flight, so scoring census-stale (or the
     * residency tiers read from that same stale census) held
     * pressure forever and the census could never refresh to
     * clear it. Stale census scores NOTHING; live signals
     * (programs/tiles/fps/evictions) still score. Fresh census
     * tiers as deep-local-72: 942 and 1424 MiB not alike. */
    var stale = censusStale(g); /* deep-local-90 partial/deferred counts as stale, above */
    if (!stale && g.textureMiB >= 430) add(1, 'texture-residency-' + Math.round(g.textureMiB) + 'MiB');
    if (!stale && g.constrained && g.totalMiB >= 1250) add(4, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
    else if (!stale && g.constrained && g.totalMiB >= 1050) add(3, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
    else if (!stale && g.constrained && g.totalMiB >= 900) add(2, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
    else if (!stale && g.constrained && g.totalMiB >= 800) add(1, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
    if (g.programs >= 160) add(1, 'programs-' + g.programs);
    if (g.programs >= 190) add(1, 'program-growth-' + g.programs); /* deep-local-20: 175->206 during departure warp */
    if (g.programs >= 260) add(1, 'program-growth-severe-' + g.programs);
    if (g.tilesCap && g.tilesResident >= g.tilesCap * 0.9) add(1, 'tiles-near-cap-' + g.tilesResident + '/' + g.tilesCap);
    if (g.tilesCap && g.tilesResident + g.tilesLoading + g.tilesBuildQueued >= g.tilesCap) add(1, 'tiles-at-cap');
    if (g.evictionPending >= 500) add(2, 'evictions-undrained-' + g.evictionPending);
    else if (g.evictionPending >= 100) add(1, 'evictions-undrained-' + g.evictionPending);
    if (g.wantedCold >= 200) add(1, 'wantedCold-' + g.wantedCold);
    if (g.pendingShow >= 200) add(1, 'pendingShow-' + g.pendingShow);
    if (!g.handedOff && g.queueRunning > 0 && !g.warmComplete) add(2, 'queue-running+warmup-incomplete');
    else if (!g.handedOff && !g.warmComplete) add(1, 'warmup-incomplete'); /* route-audit: launch warmup cannot complete after handoff; scoring it there deadlocked the capsule load (22 deferrals, owner log) */
    if (g.fps != null && g.fps > 0 && g.fps < 10) add(2, 'fps-collapse-' + g.fps);
    else if (g.fps != null && g.fps > 0 && g.fps < 20) add(1, 'fps-low-' + g.fps); /* owner pad 9-19fps scored 0 */
    else if (g.medianMs != null && g.medianMs >= 66) add(1, 'median-frame-' + Math.round(g.medianMs) + 'ms');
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
    return { level: level, score: score, reasons: reasons, actions: actions, signals: g };
  }
  function assess(state) { return assessFrom(signals(state)); }

  /* Proven idle window for a heavy load (duplicate capsule parse,
   * hires promotion, restore burst): on the pad, visible, texture
   * queue not running (queued held jobs do not count), shader
   * warmup complete, frame rate not collapsed. This is the window
   * capsule-memory-2 proved on the owner's phone. */
  function idleFrom(g) {
    var blockers = [];
    if (g.hidden) blockers.push('hidden');
    if (g.airborne) blockers.push('airborne');
    if (g.queueRunning > 0) blockers.push('queue-running');
    /* Drain before admission (core polish23 rule): any undrained
     * eviction backlog holds constrained tile/decode admission,
     * but a calm/watch idle window used to start the capsule
     * parse on 1,436 queued evictions (score 2 = watch). The
     * pressure-compile exception already required drained; the
     * proven idle window now does too. Desktop route unchanged. */
    if (g.constrained && g.evictionPending > 0) blockers.push('evictions-undrained');
    if (!g.warmComplete) blockers.push('warmup-incomplete');
    /* batch50: weak desktop gates like mobile — unknown warmup
     * is not complete there either (was mobile-only, so a
     * constrained desktop with warmup null read idle). */
    if (g.constrained && !g.warmKnown) blockers.push('warmup-unknown');
    if (g.fps != null && g.fps > 0 && g.fps < 10) blockers.push('fps-collapse');
    /* deep-local-158: residency admission/eviction is angular
     * LOD; heavy-load *scheduling* still never stacks a parse/
     * compile on a burst transition or terminal count (owner
     * kill signatures) — timing, not residency selection. */
    if (isBurstPhase(g.phase)) blockers.push('burst-phase');
    if (!g.handedOff && g.launchT != null && g.launchT > -30) blockers.push('terminal-count-ascent');
    return { idle: blockers.length === 0, blockers: blockers };
  }
  function idleWindow(state) { return idleFrom(signals(state)); }

  /* Decision for starting a heavy job NOW. kind: 'capsule' |
   * 'hires' | 'restore' | 'compile' | 'heavy'.
   * The separation backstop is retired as an unconditional start:
   * twice it was the exact kill point. If the capsule missed the
   * pad idle window, the load waits for the post-handoff settle
   * window (departure, queue idle, warp <= 10,000x or frame rate
   * healthy) instead of stacking on separation/handoff. Survival
   * first; chase engages when the model lands. */
  function heavyLoadDecision(state, kind) {
    var g = signals(state), a = assessFrom(g), idle = idleFrom(g);
    if (!g.constrained && kind === 'capsule') {
      return { allow: true, reason: 'desktop-proven-route', level: a.level, retryMs: 0 };
    }
    /* anticipate-2: calm/watch ONLY. Owner log 03:43Z: capsule
     * preload started at pad-ready (46.1 s) while queue ran and
     * warmup was incomplete; watchdog hit pressure/critical
     * seconds later and fps collapsed to 0.5. A heavy parse may
     * not start into pressure even if the instantaneous idle
     * signals look clear — it waits for calm/watch. */
    if (idle.idle && a.level === 'pressure' && (kind === 'compile' || kind === 'heavy') && g.evictionPending === 0 && (g.fps == null || g.fps >= 15) ) { /* deep-local-73 stale census no longer blocks pressure-idle-drained load (latch) */
      return { allow: true, reason: 'pressure-idle-drained-shed-then-load', level: a.level, retryMs: 0 };
    }
    if (idle.idle && (a.level === 'calm' || a.level === 'watch')) {
      return { allow: true, reason: 'proven-idle-window', level: a.level, retryMs: 0 };
    }
    /* Post-handoff settle window for the capsule only: airborne is
     * expected here, but no burst phase, no queue/warmup work,
     * visible, and warp/frame rate in the proven-survivable band
     * (departure held 30 fps at 10,000x in owner logs). */
    /* deep-local-73: settle window also serves staged compile
     * and Dragon X parse (heavy decision now inside those jobs,
     * which legitimately run airborne after handoff; idleWindow
     * airborne blocker would defer them to escape every time).
     * Parse (capsule/heavy) calm/watch only; staged compile may
     * also run pressure+drained+fps>=15, shed-then-load. */
    if ((kind === 'capsule' || kind === 'heavy' || kind === 'compile') && g.airborne && !g.hidden && !isBurstPhase(g.phase) &&
        g.queueRunning === 0 &&
        (!g.constrained || g.evictionPending === 0) && /* drain before settle admission, as idle */
        (g.warp <= 10000 || (g.fps != null && g.fps >= 20)) &&
        ((a.level === 'calm' || a.level === 'watch') ||
         (kind === 'compile' && a.level === 'pressure' && g.evictionPending === 0 && (g.fps == null || g.fps >= 15))) &&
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

  /* Preflight before the moments that historically kill: ignition,
   * separation, handoff. Returns the checklist + what the system
   * will do about each unmet item, so anticipation is visible in
   * the recorder before the moment, not inferred after a kill. */
  function preflight(state, moment) {
    var g = signals(state), a = assessFrom(g), checks = [];
    function check(name, ok, action) { checks.push({ name: name, ok: !!ok, action: ok ? null : action }); }
    check('flown-capsule-resident', g.capsuleReady || g.capsuleLoading,
      'flown-model-is-the-model-no-load'); /* deep-local-158 no capsule-ready gate */
    check('queue-idle', g.queueRunning === 0, 'defer-heavy-loads');
    /* After handoff launch warmup can never complete (route
     * audit, assess): scoring it there deadlocked the capsule;
     * reporting preflight unready forever is the same latch. */
    check('warmup-complete', g.warmComplete || g.handedOff, 'coalesce-compile-one-per-pump');
    check('tiles-below-cap', !(g.tilesCap && g.tilesResident + g.tilesLoading + g.tilesBuildQueued >= g.tilesCap), 'angular-lod-sheds-far-tiles');
    check('tiles-below-safe-target', g.tilesResident <= residentTargetFrom(g, a), 'angular-lod-sheds-far-tiles');
    check('warp-survivable', g.warp <= 10000 || (g.fps != null && g.fps >= 20), 'warp-admission-minimum');
    check('visible', !g.hidden, 'wait-for-resume-settle');
    check('eviction-backlog-bounded', g.evictionPending < 500, 'budgeted-queues-drain-in-background'); /* deep-local-158 no drain gate */
    return { moment: moment, level: a.level, score: a.score, reasons: a.reasons, checks: checks,
             ready: checks.every(function (c) { return c.ok; }) };
  }

  /* Warp-aware admission: the user's warp is never silently
   * capped (warn-and-allow), but non-essential admission shrinks
   * as warp and pressure rise — farthest tile/detail requests are
   * shed first (detail by distance), nearest detail always kept. */
  /* Safe resident-tile target (anticipate-2, owner log
   * 2026-12-16 03:43Z): admission shedding alone never reduced
   * resident tiles — they sat at 110/112 through handoff and the
   * tab died. Under pressure the resident set itself must shrink
   * to ~75% of cap, under critical to ~57%, farthest first,
   * nearest detail kept. Calm/watch: full cap, no eviction. */
  function residentTargetFrom(g, a) {
    if (!g.constrained) return Infinity;
    /* Undrained eviction backlog is residency not yet freed:
     * shrink the tile resident set to the critical target while
     * it drains, even if tiles/programs alone score watch
     * (anticipate-7: tiles 76 sat above the 63 critical target
     * with 1,436 evictions queued and no shed fired).
     * deep-local-86: take the MINIMUM of every applicable tier.
     * Ordered returns let added evictions RAISE the target:
     * total>=1150 alone shed to 0.45 cap (50), plus 100 queued
     * evictions returned the 0.75 tier (84) — more backlog,
     * less shedding, exactly backwards. */
    var frac = 1;
    if (g.evictionPending >= 500) frac = Math.min(frac, 0.57);
    else if (g.evictionPending >= 100) frac = Math.min(frac, 0.75);
    if (g.totalMiB >= 1150 && !censusStale(g)) frac = Math.min(frac, 0.45); /* deep-local-72 third tier; deep-local-73 stale census does not shrink target (latch); deep-local-90 partial/deferred likewise */
    if (g.tilesCap && g.tilesResident >= g.tilesCap * 0.85) frac = Math.min(frac, 0.57); /* deep-local-158 occupancy, not handoff state */
    if (a.level === 'critical') frac = Math.min(frac, 0.57);
    else if (a.level === 'pressure') frac = Math.min(frac, 0.75);
    return Math.max(0, Math.min(g.tilesCap, Math.floor(g.tilesCap * frac)));
  }
  function residentTarget(state) {
    var g = signals(state);
    return residentTargetFrom(g, assessFrom(g));
  }

  function admissionFrom(g, a) {
    /* Monotonic in warp: admission never widens as warp rises
     * (was 12 calm -> 24 above 10x, masked downstream by the
     * mobile 12 cap; the policy itself must not widen). */
    var tileAdmission = g.warp >= 86400 ? 1 : g.warp >= 10000 ? 3 : g.warp > 1000 ? 6 : 12; /* deep-local-20: day/s churn minimum */
    var liftoffWindow = false; /* deep-local-158 admission by warp/pressure + angular LOD, never flight phase */
    if (a.level === 'pressure') tileAdmission = Math.min(tileAdmission, 6);
    if (a.level === 'critical') tileAdmission = Math.min(tileAdmission, 1);
    return {
      level: a.level,
      tileAdmission: g.constrained ? tileAdmission : Infinity,
      scanIntervalMs: a.level === 'critical' || g.warp >= 86400 ? 1000 : a.level === 'pressure' ? 250 : g.warp > 1000 ? 250 : 60,
      noNewPrograms: a.level === 'critical' || g.programs >= 190,
      holdPlanetIdle: liftoffWindow || g.warp >= 10000 || a.level === 'pressure' || a.level === 'critical',
      deferHeavy: liftoffWindow || a.level === 'pressure' || a.level === 'critical',
      residentTarget: residentTargetFrom(g, a)
    };
  }
  function admission(state) {
    var g = signals(state);
    return admissionFrom(g, assessFrom(g));
  }

  /* Stateful watchdog: hysteresis (level must fall for two
   * consecutive samples before shedding lifts, so admission does
   * not flap), anticipation events only on change/action (the
   * recorder is not spammed), and burst coalescing for
   * restore/compile/view-switch work. */
  function createWatchdog(opts) {
    opts = obj(opts);
    var rawRecord = typeof opts.record === 'function' ? opts.record : function () {};
    /* deep-local-85 core rule, flight side: a throwing recorder
     * aborted sample() after the level rose but before admission
     * was built/returned, so __anticipateAdmission never updated
     * for that sample. Recording is never load-bearing. */
    var record = function (kind, detail) { try { rawRecord(kind, detail); } catch (e) {} };
    var rawNow = typeof opts.now === 'function' ? opts.now : function () { return Date.now(); };
    function nowFn() {
      var t;
      try { t = Number(rawNow()); } catch (e) { t = NaN; }
      return Number.isFinite(t) ? t : Date.now();
    }
    var levelIdx = 0, fallStreak = 0, lastReasons = '', bursts = new Map(), samples = 0, events = 0;
    function sample(state) {
      samples++;
      var g = signals(state), a = assessFrom(g), idx = LEVELS.indexOf(a.level), event = null;
      if (idx > levelIdx) {
        levelIdx = idx; fallStreak = 0;
        events++;
        event = { level: a.level, score: a.score, reasons: a.reasons, actions: a.actions, phase: g.phase, warp: g.warp };
      } else if (idx < levelIdx) {
        if (++fallStreak >= 2) {
          levelIdx = idx; fallStreak = 0;
          events++;
          event = { level: a.level, score: a.score, reasons: a.reasons, actions: [], phase: g.phase, warp: g.warp, recovered: true };
        }
      } else fallStreak = 0;
      lastReasons = a.reasons.join(',');
      var adm = admissionFrom(g, a), held = LEVELS[levelIdx];
      /* The held level (hysteresis) governs shedding, not the
       * instantaneous sample, until recovery is proven.
       * deep-local-86: apply the WHOLE held tier. One calm
       * sample after critical used to lift scanIntervalMs
       * 1000->60 and noNewPrograms true->false immediately
       * (and tileAdmission only to 3, the pre-deep-local-20
       * critical cap, not the current 1) while level still
       * reported critical — shedding lifted before recovery. */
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
      adm.level = held;
      var result = { level: held, sampledLevel: a.level, score: a.score, reasons: a.reasons, actions: a.actions, admission: adm };
      /* Record last, result already built: a recorder that
       * re-enters sample() cannot rewrite this sample's held
       * level/admission underneath its caller. */
      if (event) record('anticipation', event);
      return result;
    }
    /* Coalesce bursts: the same key may fire at most once per
     * minIntervalMs; rapid view cycling / restore storms collapse
     * into one scheduled pass instead of stacking traverses.
     * Map, not {}: '__proto__' never coalesced as an object key
     * (assignment hit the prototype setter) and inherited keys
     * ('toString') read as a previous firing. Bounded: dynamic
     * keys cannot grow the map without limit — past 256 keys the
     * oldest entries drop (fixed production keys never reach it).
     * A backwards clock resets the gate instead of extending the
     * block by the jump; retryMs is always finite. */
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

  /* Staged handoff plan (anticipate-3, owner log 04:21Z: shed
   * worked — tiles 84 separation / 76 handoff, capsule ready,
   * SECO — then tab died in the same instant as orbitHandoff).
   * The remaining burst was everything lcContinueDragon did in
   * one frame: shed + transfer activation + chase engage + UI.
   * On mobile the steps run one per frame with a watchdog
   * sample between each; launch residency is released BEFORE
   * the destination scene activates. Desktop keeps the proven
   * synchronous route. */
  function handoffPlan(state) {
    var g = signals(state);
    return {
      staged: !!g.constrained,
      steps: ['activate-transfer', 'engage-chase',
        'departure-ui-hud', 'departure-ui-panel', 'departure-ui-controls'],
      frameGap: g.constrained ? 1 : 0,
      keep: ['flown-capsule'],
      release: [] /* deep-local-158 angular LOD evicts; no handoff release list */
    };
  }

  /* Only the bodies the chosen flight actually renders in the
   * destination scene: Earth parking (every handoff passes
   * through it) plus the selected destination. Manual stays in
   * the launch view: nothing. Already-prebuilt ids drop out,
   * so a destination change on the pad prebuilds exactly the
   * newly chosen body (anticipate-6: Moon chosen after the
   * Earth-only prebuild, Moon first-compiled at handoff). */
  function destinationPrebuildIds(selected, prebuilt, valid) {
    if (typeof selected !== 'string' || !selected || selected === 'manual') return [];
    /* deep-local-98: with no valid list, '__proto__'/'constructor'
     * (or any unbounded id) prebuilt as a destination body. */
    if (selected.length > 64 || selected === '__proto__' || selected === 'constructor' || selected === 'prototype') return valid && Array.isArray(valid) && valid.indexOf(selected) >= 0 ? ['earth', 'sun', selected].filter(function (id) { return valid.indexOf(id) >= 0 && !(Array.isArray(prebuilt) && prebuilt.indexOf(id) >= 0); }) : [];
    /* Non-array valid/prebuilt used to substring-match (string
     * indexOf) or throw (object without indexOf). A malformed
     * valid list proves nothing valid: prebuild nothing. */
    if (valid != null && !Array.isArray(valid)) return [];
    if (!Array.isArray(prebuilt)) prebuilt = [];
    /* Polish8: the Sun is drawn in every destination frame
     * (0.53 deg from Earth, above the 0.0075 deg pixel cull from
     * anywhere inside Saturn) but was never prebuilt, so its
     * copy+program landed in the handoff first frame. Needed-only
     * still: Earth parking + Sun + chosen destination. */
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
