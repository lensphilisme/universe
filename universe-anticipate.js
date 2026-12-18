/* universe-anticipate.js — predictive resilience watchdog.
 *
 * Owner mandate 2026-12-15: "I need my system to anticipate
 * failure and fix them I can't keep getting crash like that."
 *
 * Every iOS tab kill in the owner logs was preceded by a readable
 * signature, and the fatal step was usually a NEW heavy job stacked
 * on an already-loaded system:
 *  - capsule duplicate parse on gate queue/warmup (pad kill 43 s,
 *    queue 20, warmup 3/15, 458 MiB, fps 1);
 *  - capsule duplicate parse at centre separation (kills at
 *    239 s / 243 s, warp 10,000x, tiles 82-94, programs 107-171);
 *  - held texture queue: queued 19 never drains in Simulation
 *    (promotionAllowed holds planet/idle) — queued is NOT load,
 *    running is;
 *  - tiles at/near the 112 cap + wantedCold up to 1343 + program
 *    growth 167->378 across view switches / handoff;
 *  - warp churn: 1 d/s = 86,400x and 30 d/s churn tiles/programs,
 *    date outruns the ship past ~10,000x on the owner's phone;
 *  - background/resume: hidden tab then resume into ascent with
 *    warp already high (163 s hidden -> 227 s resume -> MAX-Q);
 *  - gate stalls: long decode with no progress while queue held.
 *
 * This module turns those signatures into decisions BEFORE the
 * fatal job starts. It never cuts resolution, texture tier or
 * realism: it only (a) schedules heavy loads into proven idle
 * windows, (b) defers/sheds non-essential work under pressure
 * (far detail by distance, held planet/idle textures, restore /
 * compile bursts coalesced), and (c) records an `anticipation`
 * event with the reason so the next log proves the guard fired
 * before the failure point, not after it.
 *
 * Pure policy + small stateful watchdog; no DOM, no THREE.
 * UMD so route tests replay owner log states in Node. */
(function (root) {
  'use strict';

  var LEVELS = ['calm', 'watch', 'pressure', 'critical'];

  function num(v, d) { var n = Number(v); return Number.isFinite(n) ? n : (d || 0); }

  /* Normalise a recorder-snapshot-shaped state (or a partial one
   * from a call site) into the flat signals the policy reads.
   * Accepts both the nested snapshot shape and flat fields. */
  function signals(s) {
    s = s || {};
    var res = s.residency || {}, q = s.queue || s.texturePromotions || {},
        tiles = s.earthTiles || s.tiles || {}, warm = s.warmup || {},
        lod = s.lod || {}, restore = s.restore || {}, cap = s.capsuleVisual || {};
    return {
      phase: String(s.phase || ''),
      mobile: !!s.mobile,
      constrained: !!(s.constrained || s.mobile), /* batch50: weak desktop gates like mobile */
      hidden: !!s.hidden,
      warp: Math.max(1, num(s.warp, 1)),
      fps: s.fps == null ? null : num(s.fps),
      medianMs: s.medianMs == null ? (s.frame ? num(s.frame.medianMs) : null) : num(s.medianMs),
      /* Polish9: census total now includes observatory+surface;
       * thresholds below were calibrated on the flight scope
       * (458 MiB owner log), so prefer the flight subtotal when
       * present and let the logged total recalibrate later —
       * silently rescoring on an unmeasured scope could defer
       * the capsule preload out of its proven window. */
      textureMiB: num(s.textureMiB != null ? s.textureMiB :
        (res.censusFlightTextureMiBEstimate != null ? res.censusFlightTextureMiBEstimate : res.textureMiBEstimate)),
      programs: num(s.programs),
      totalMiB: num(s.totalMiB != null ? s.totalMiB : res.residencyTotalMiBEstimate), /* batch50: whole footprint scores, not flight texture alone */
      geometryMiB: num(res.geometryMiBEstimate), cpuMiB: num(res.cpuImageMiBEstimate),
      queueRunning: num(q.running),
      queueQueued: num(q.queued), /* held jobs in Simulation: NOT load */
      warmComplete: warm.complete == null ? (s.warmComplete == null ? true : !!s.warmComplete) : !!warm.complete,
      /* Owner log 2026-12-16 05:57Z: capsule preload started at
       * pad-ready 30.5 s before warmup existed (warmup null read
       * as complete), pressure 1.3 s later, queue job 23.7 s.
       * Unknown warmup is NOT complete on mobile. */
      warmKnown: warm.complete != null || s.warmComplete != null,
      tilesResident: num(tiles.resident),
      tilesCap: num(tiles.cap || s.tilesCap, 112),
      tilesLoading: num(tiles.loading),
      /* takeover-seq audit: a fetched tile waiting in the build
       * queue is committed residency (its geometry+imagery land
       * next tick) but was invisible to every cap check, so
       * resident+loading could sit under the cap while builds
       * pushed the resident set over it. Count it everywhere. */
      tilesBuildQueued: num(tiles.buildQueued),
      evictionPending: num(s.evictionPending != null ? s.evictionPending :
        (s.gpuRelease ? num(s.gpuRelease.disposeQueued) : 0) +
        (s.restore ? num(s.restore.evictQueued) : 0)),
      pendingShow: num(lod.pendingShow != null ? lod.pendingShow : s.pendingShow),
      /* anticipate-3: after handoff, cold site/booster payload is
       * retired launch residency, not wanted work — it must not
       * score pressure or queue a restore behind departure. */
      /* wantedCold retired from separation onward (owner log:
       * 922 at separation, 1343 by landing, fps 1.6-4 at warp
       * 10000): site payload is dead weight once boosters part. */
      wantedCold: (s.handedOff || s.separated) ? 0 : num(restore.wantedCold != null ? restore.wantedCold : s.wantedCold),
      separated: !!s.separated,
      handedOff: !!s.handedOff,
      capsuleReady: !!(s.capsuleReady != null ? s.capsuleReady : cap.modelReady),
      capsuleLoading: !!(s.capsuleLoading != null ? s.capsuleLoading : cap.loading),
      airborne: !!s.airborne,
      launchT: s.launchT == null ? null : num(s.launchT),
      gateState: String(s.gateState || (s.phase && s.phase.indexOf('gate:') === 0 ? s.phase.slice(5) : '')),
      gateStalledMs: num(s.gateStalledMs),
      sinceResumeMs: s.sinceResumeMs == null ? null : num(s.sinceResumeMs),
      viewSwitchesRecent: num(s.viewSwitchesRecent)
    };
  }

  function isBurstPhase(phase) {
    return /separation|handoff|MAX-Q|Boostback|entry|landing burn|terminal count|liftoff|ignition/i.test(phase || '');
  }
  function isPadPhase(g) {
    return !g.airborne && (/pad|gate:/i.test(g.phase) || g.phase === '');
  }

  /* Score the signatures. Thresholds are the owner-log values at
   * which kills followed, set to fire BEFORE them: 458 MiB is the
   * normal referenced ceiling on his phone, so texture alone is
   * only `watch`; it becomes pressure/critical combined with
   * programs, tiles at cap, frame collapse or a burst phase. */
  function assess(state) {
    var g = signals(state), score = 0, reasons = [];
    function add(points, reason) { score += points; reasons.push(reason); }
    if (g.textureMiB >= 430) add(1, 'texture-residency-' + Math.round(g.textureMiB) + 'MiB');
    if (g.constrained && g.totalMiB >= 900) add(2, 'total-residency-' + Math.round(g.totalMiB) + 'MiB'); /* deep-local-20: owner departure 942MiB fps9.3 ended unclean; 950 fired too late */
    else if (g.constrained && g.totalMiB >= 800) add(1, 'total-residency-' + Math.round(g.totalMiB) + 'MiB');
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

  /* Proven idle window for a heavy load (duplicate capsule parse,
   * hires promotion, restore burst): on the pad, visible, texture
   * queue not running (queued held jobs do not count), shader
   * warmup complete, frame rate not collapsed. This is the window
   * capsule-memory-2 proved on the owner's phone. */
  function idleWindow(state) {
    var g = signals(state), blockers = [];
    if (g.hidden) blockers.push('hidden');
    if (g.airborne) blockers.push('airborne');
    if (g.queueRunning > 0) blockers.push('queue-running');
    if (!g.warmComplete) blockers.push('warmup-incomplete');
    if (g.mobile && !g.warmKnown) blockers.push('warmup-unknown');
    if (g.fps != null && g.fps > 0 && g.fps < 10) blockers.push('fps-collapse');
    if (isBurstPhase(g.phase)) blockers.push('burst-phase');
    /* takeover-7 owner log: capsule parse started T-5s, died LIFTOFF warp10000. No heavy load from T-30 through ascent until handoff settle. */
    if (!g.handedOff && g.launchT != null && g.launchT > -30) blockers.push('terminal-count-ascent');
    return { idle: blockers.length === 0, blockers: blockers };
  }

  /* Decision for starting a heavy job NOW. kind: 'capsule' |
   * 'hires' | 'restore' | 'compile' | 'heavy'.
   * The separation backstop is retired as an unconditional start:
   * twice it was the exact kill point. If the capsule missed the
   * pad idle window, the load waits for the post-handoff settle
   * window (departure, queue idle, warp <= 10,000x or frame rate
   * healthy) instead of stacking on separation/handoff. Survival
   * first; chase engages when the model lands. */
  function heavyLoadDecision(state, kind) {
    var g = signals(state), a = assess(state), idle = idleWindow(state);
    if (!g.constrained && kind === 'capsule') {
      return { allow: true, reason: 'desktop-proven-route', level: a.level, retryMs: 0 };
    }
    /* anticipate-2: calm/watch ONLY. Owner log 03:43Z: capsule
     * preload started at pad-ready (46.1 s) while queue ran and
     * warmup was incomplete; watchdog hit pressure/critical
     * seconds later and fps collapsed to 0.5. A heavy parse may
     * not start into pressure even if the instantaneous idle
     * signals look clear — it waits for calm/watch. */
    if (idle.idle && (a.level === 'calm' || a.level === 'watch')) {
      return { allow: true, reason: 'proven-idle-window', level: a.level, retryMs: 0 };
    }
    /* Post-handoff settle window for the capsule only: airborne is
     * expected here, but no burst phase, no queue/warmup work,
     * visible, and warp/frame rate in the proven-survivable band
     * (departure held 30 fps at 10,000x in owner logs). */
    if (kind === 'capsule' && g.airborne && !g.hidden && !isBurstPhase(g.phase) &&
        g.queueRunning === 0 && g.handedOff &&
        (g.warp <= 10000 || (g.fps != null && g.fps >= 20)) &&
        (a.level === 'calm' || a.level === 'watch') &&
        !(g.fps != null && g.fps > 0 && g.fps < 10)) {
      return { allow: true, reason: 'post-handoff-settle-window', level: a.level, retryMs: 0 };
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
    var g = signals(state), a = assess(state), checks = [];
    function check(name, ok, action) { checks.push({ name: name, ok: !!ok, action: ok ? null : action }); }
    check('capsule-ready', g.capsuleReady || g.capsuleLoading,
      moment === 'ignition' ? 'load-in-pad-idle-window' : 'defer-to-settle-window-never-stack-on-separation');
    check('queue-idle', g.queueRunning === 0, 'defer-heavy-loads');
    check('warmup-complete', g.warmComplete, 'coalesce-compile-one-per-pump');
    check('tiles-below-cap', !(g.tilesCap && g.tilesResident + g.tilesLoading + g.tilesBuildQueued >= g.tilesCap), 'shed-resident-tiles-before-transfer');
    check('tiles-below-safe-target', g.tilesResident <= residentTarget(state), 'shed-resident-tiles-before-transfer');
    check('warp-survivable', g.warp <= 10000 || (g.fps != null && g.fps >= 20), 'warp-admission-minimum');
    check('visible', !g.hidden, 'wait-for-resume-settle');
    check('evictions-drained', g.evictionPending === 0, 'drain-evictions-before-activate');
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
  function residentTarget(state) {
    var g = signals(state), a = assess(state);
    if (!g.constrained) return Infinity;
    /* Undrained eviction backlog is residency not yet freed:
     * shrink the tile resident set to the critical target while
     * it drains, even if tiles/programs alone score watch
     * (anticipate-7: tiles 76 sat above the 63 critical target
     * with 1,436 evictions queued and no shed fired). */
    if (g.evictionPending >= 500) return Math.floor(g.tilesCap * 0.57);
    if (g.evictionPending >= 100) return Math.floor(g.tilesCap * 0.75);
    if (a.level === 'critical') return Math.floor(g.tilesCap * 0.57);
    if (a.level === 'pressure') return Math.floor(g.tilesCap * 0.75);
    return g.tilesCap;
  }

  function admission(state) {
    var g = signals(state), a = assess(state);
    /* Monotonic in warp: admission never widens as warp rises
     * (was 12 calm -> 24 above 10x, masked downstream by the
     * mobile 12 cap; the policy itself must not widen). */
    var tileAdmission = g.warp >= 86400 ? 1 : g.warp >= 10000 ? 3 : g.warp > 1000 ? 6 : 12; /* deep-local-20: day/s churn minimum */
    var liftoffWindow = isBurstPhase(g.phase) || (!g.handedOff && g.launchT != null && g.launchT > -30);
    if (liftoffWindow) tileAdmission = Math.min(tileAdmission, 3);
    if (a.level === 'pressure') tileAdmission = Math.min(tileAdmission, 6);
    if (a.level === 'critical') tileAdmission = Math.min(tileAdmission, 1);
    return {
      level: a.level,
      tileAdmission: g.constrained ? tileAdmission : Infinity,
      scanIntervalMs: a.level === 'critical' || g.warp >= 86400 ? 1000 : a.level === 'pressure' ? 250 : g.warp > 1000 ? 250 : 60,
      noNewPrograms: a.level === 'critical' || g.programs >= 190,
      holdPlanetIdle: liftoffWindow || g.warp >= 10000 || a.level === 'pressure' || a.level === 'critical',
      deferHeavy: liftoffWindow || a.level === 'pressure' || a.level === 'critical',
      residentTarget: residentTarget(state)
    };
  }

  /* Stateful watchdog: hysteresis (level must fall for two
   * consecutive samples before shedding lifts, so admission does
   * not flap), anticipation events only on change/action (the
   * recorder is not spammed), and burst coalescing for
   * restore/compile/view-switch work. */
  function createWatchdog(opts) {
    opts = opts || {};
    var record = opts.record || function () {};
    var nowFn = opts.now || function () { return Date.now(); };
    var levelIdx = 0, fallStreak = 0, lastReasons = '', bursts = {}, samples = 0, events = 0;
    function sample(state) {
      samples++;
      var a = assess(state), idx = LEVELS.indexOf(a.level);
      if (idx > levelIdx) {
        levelIdx = idx; fallStreak = 0;
        events++;
        record('anticipation', { level: a.level, score: a.score, reasons: a.reasons, actions: a.actions, phase: a.signals.phase, warp: a.signals.warp });
      } else if (idx < levelIdx) {
        if (++fallStreak >= 2) {
          levelIdx = idx; fallStreak = 0;
          events++;
          record('anticipation', { level: a.level, score: a.score, reasons: a.reasons, actions: [], phase: a.signals.phase, warp: a.signals.warp, recovered: true });
        }
      } else fallStreak = 0;
      lastReasons = a.reasons.join(',');
      var adm = admission(state);
      /* The held level (hysteresis) governs shedding, not the
       * instantaneous sample, until recovery is proven. */
      if (LEVELS[levelIdx] === 'critical') { adm.tileAdmission = Math.min(adm.tileAdmission, 3); adm.holdPlanetIdle = true; adm.deferHeavy = true; adm.residentTarget = Math.min(adm.residentTarget, Math.floor((a.signals.tilesCap || 112) * 0.57)); }
      else if (LEVELS[levelIdx] === 'pressure') { adm.tileAdmission = Math.min(adm.tileAdmission, 6); adm.holdPlanetIdle = true; adm.deferHeavy = true; adm.residentTarget = Math.min(adm.residentTarget, Math.floor((a.signals.tilesCap || 112) * 0.75)); }
      adm.level = LEVELS[levelIdx];
      return { level: LEVELS[levelIdx], sampledLevel: a.level, score: a.score, reasons: a.reasons, actions: a.actions, admission: adm };
    }
    /* Coalesce bursts: the same key may fire at most once per
     * minIntervalMs; rapid view cycling / restore storms collapse
     * into one scheduled pass instead of stacking traverses. */
    function burstGate(key, minIntervalMs) {
      var now = nowFn(), last = bursts[key];
      if (last != null && now - last < minIntervalMs) {
        return { allow: false, retryMs: minIntervalMs - (now - last), reason: 'coalesced-' + key };
      }
      bursts[key] = now;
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
      steps: ['release-launch-residency', 'drain-evictions', 'activate-transfer', 'engage-chase',
        'departure-ui-hud', 'departure-ui-panel', 'departure-ui-controls'],
      frameGap: g.constrained ? 1 : 0,
      keep: ['capsule-visual'],
      release: ['site', 'pad', 'booster', 'stage2', 'detail-cold']
    };
  }

  /* ---- Deferred-crash completion (owner: fix completely all
   * deferred, no quality/resolution/texture cut). Generic
   * schedulers the burst paths share: every heavy job is either
   * budgeted per pump, staged one step per frame, time-sliced
   * by wall clock, chunked with yields, or served from an exact
   * cache. Nothing here changes what is computed or drawn —
   * only WHEN, so outcomes (guidance, terrain, textures) are
   * identical, spread over frames instead of stacked in one. */

  /* Budgeted work queue (dispose / re-upload / eviction):
   * enqueue dedupes by key, pump runs at most maxItems and at
   * most maxMs per call, auto-schedules the remainder one
   * frame later when a scheduler is injected. A job whose
   * stillWanted() turns true before it runs is cancelled —
   * a resource that became visible again is never disposed
   * under the camera. Recorder events fire on enqueue batch
   * and on drain, never per item. */
  /* Destination first-frame program budget (owner log
   * 2026-12-16 05:57Z: survived staged handoff, died
   * gate:streaming, programs 198 -> 206 -> 240, fps 0.5->0.4).
   * Prebuilt+precompiled destination: activation compiles ~zero
   * new programs. Not prebuilt: at most one new body copy per
   * frame, detail/cloud/atmosphere on later frames. */
  function destinationActivationBudget(opts) {
    opts = opts || {};
    if (!opts.mobile && !opts.constrained)
      return { staged: false, newBodiesPerFrame: Infinity, maxNewProgramsPerFrame: Infinity, detailFrame: 1, atmosphereFrame: 1 };
    /* Polish8 audit: prebuilt only proves the TARGET (+Earth/Sun)
     * compiled. The activation loop also copies every other body
     * above the pixel cull (parent planet, bright neighbours) —
     * with the old prebuilt shortcut those all created+compiled
     * in frame 1, so 'prebuilt compiles ~zero' was false. Detail/
     * atmosphere (precompiled) may show frame 1; NEW body copies
     * stay 1/frame on mobile either way. */
    if (opts.prebuilt)
      return { staged: true, newBodiesPerFrame: 1, maxNewProgramsPerFrame: 2, detailFrame: 1, atmosphereFrame: 1 };
    return { staged: true, newBodiesPerFrame: 1, maxNewProgramsPerFrame: 2, detailFrame: 2, atmosphereFrame: 3 };
  }

  function createBudgetQueue(opts) {
    opts = opts || {};
    var label = opts.label || 'budget-queue';
    var maxItems = opts.maxItems > 0 ? opts.maxItems : 48;
    var maxMs = opts.maxMs > 0 ? opts.maxMs : 4;
    var schedule = opts.schedule || null;
    var record = opts.record || function () {};
    var nowFn = opts.now || function () { return Date.now(); };
    var jobs = [], keys = {}, scheduled = false;
    var stats = { enqueued: 0, deduped: 0, ran: 0, cancelled: 0, pumps: 0, maxPumpItems: 0 };
    function report() {
      return { label: label, queued: jobs.length, enqueued: stats.enqueued,
        deduped: stats.deduped, ran: stats.ran, cancelled: stats.cancelled,
        pumps: stats.pumps, maxPumpItems: stats.maxPumpItems, maxItems: maxItems };
    }
    function arm() {
      if (!schedule || scheduled || !jobs.length) return;
      scheduled = true;
      schedule(function () { scheduled = false; pump(); });
    }
    function enqueue(key, run, stillWanted) {
      if (key != null && keys[key]) { stats.deduped++; return false; }
      var job = { key: key, run: run, stillWanted: stillWanted || null };
      jobs.push(job);
      if (key != null) keys[key] = job;
      stats.enqueued++;
      arm();
      return true;
    }
    function enqueueBatch(items) {
      var added = 0;
      for (var i = 0; i < items.length; i++)
        if (enqueue(items[i].key, items[i].run, items[i].stillWanted)) added++;
      if (added) record('budget-queue', { label: label, action: 'enqueue', added: added, queued: jobs.length, maxItems: maxItems });
      return added;
    }
    function pump() {
      if (!jobs.length) return report();
      var started = nowFn(), ran = 0;
      stats.pumps++;
      while (jobs.length && ran < maxItems) {
        if (ran > 0 && nowFn() - started >= maxMs) break;
        var job = jobs.shift();
        if (job.key != null) delete keys[job.key];
        if (job.stillWanted && job.stillWanted()) { stats.cancelled++; continue; }
        job.run();
        stats.ran++; ran++;
      }
      if (ran > stats.maxPumpItems) stats.maxPumpItems = ran;
      if (!jobs.length && ran)
        record('budget-queue', { label: label, action: 'drained', ran: stats.ran, cancelled: stats.cancelled });
      arm();
      return report();
    }
    return { enqueue: enqueue, enqueueBatch: enqueueBatch, pump: pump,
      report: report, size: function () { return jobs.length; },
      clear: function () { jobs = []; keys = {}; } };
  }

  /* Staged activation: run named steps one per scheduled tick
   * (one per frame in the app) with a recorder event per step;
   * synchronous when staged is false (desktop/QA proven route).
   * A step returning false aborts the rest. shouldContinue()
   * is checked before every step so a superseded activation
   * (user teleported elsewhere mid-stage) never completes
   * into the wrong scene. */
  var stagedQueue = [], stagedActive = false;
  function runStaged(steps, opts) {
    opts = opts || {};
    /* takeover-8 */
    if (opts.staged && stagedActive) {
      var queued = { staged: true, done: false };
      stagedQueue.push(function () {
        var r = runStaged(steps, opts);
        Object.defineProperty(queued, 'done', { get: function () { return r.done; } });
      });
      return queued;
    }
    if (opts.staged) stagedActive = true;
    var staged = !!opts.staged;
    var schedule = opts.schedule || function (fn) { setTimeout(fn, 16); };
    var record = opts.record || function () {};
    var label = opts.label || 'staged';
    var i = 0, done = false;
    function finish() {
      if (opts.staged) {
        stagedActive = false;
        var next = stagedQueue.shift();
        if (next) next();
      }
    }
    function abort() { if (!done) { done = true; if (opts.onAbort) opts.onAbort(); finish(); } }
    function run() {
      if (done) return;
      /* takeover-seq: an aborted staged job must release what it
       * holds (heavy window) instead of leaking it to the TTL. */
      if (opts.shouldContinue && !opts.shouldContinue()) { abort(); return; }
      if (i >= steps.length) { done = true; if (opts.onDone) opts.onDone(); finish(); return; }
      var step = steps[i++];
      record('anticipation-stage', { label: label, step: step.name, index: i, total: steps.length, staged: staged });
      /* A throwing step (owner surfTitle null in surface-chrome) must
         release stagedActive: the old code leaked it, every later
         staged job queued forever and the flight froze at T+11. */
      try { if (step.run() === false) { abort(); return; } }
      catch (e) { record('anticipation-stage-error', { label: label, step: step.name, error: String(e && e.message || e) }); abort(); return; }
      if (i < steps.length) { if (staged) schedule(run); else run(); }
      else { done = true; if (opts.onDone) opts.onDone(); finish(); }
    }
    run();
    return { staged: staged, get done() { return done; } };
  }

  /* Wall-clock time slicer for CPU bursts that must not change
   * their step sequence (guidance prediction): begin() at the
   * frame start, shouldYield(stepsDone) after each substep.
   * At least one substep always runs (progress guaranteed);
   * the remaining substeps run next frame with the identical
   * ds sequence, so the trajectory is bit-identical, only the
   * applied warp that frame is honestly lower. */
  function createTimeSlicer(opts) {
    opts = opts || {};
    var budgetMs = opts.budgetMs > 0 ? opts.budgetMs : 8;
    var nowFn = opts.now || function () { return Date.now(); };
    var startedAt = 0, slices = 0, yields = 0, maxSliceMs = 0;
    return {
      begin: function () { startedAt = nowFn(); slices++; },
      shouldYield: function (stepsDone) {
        if (!stepsDone) return false;
        var elapsed = nowFn() - startedAt;
        if (elapsed > maxSliceMs) maxSliceMs = elapsed;
        if (elapsed >= budgetMs) { yields++; return true; }
        return false;
      },
      report: function () {
        return { budgetMs: budgetMs, slices: slices, yields: yields, maxSliceMs: Math.round(maxSliceMs * 10) / 10 };
      }
    };
  }

  /* Chunked loop with yields (relief DEM displacement/normals):
   * fn(start, end) per chunk, yieldFn() awaited between
   * chunks so a 260k-vertex build spreads over frames at pad
   * idle instead of one synchronous burst at first frame.
   * Same arithmetic, same order, identical result. */
  function runChunked(total, chunkSize, fn, yieldFn) {
    var size = chunkSize > 0 ? chunkSize : 8192;
    var chunks = Math.max(1, Math.ceil(total / size));
    var chain = Promise.resolve();
    var run = function (c) {
      return function () {
        fn(c * size, Math.min(total, (c + 1) * size));
        if (c + 1 < chunks && yieldFn) return yieldFn();
      };
    };
    for (var c = 0; c < chunks; c++) chain = chain.then(run(c));
    return chain.then(function () { return { total: total, chunks: chunks }; });
  }

  /* Exact-result LRU cache (ephemeris positions by id+epoch):
   * a hit returns the identical value the propagator would
   * recompute, so guidance inputs never change — only the
   * repeated propagation cost disappears. Bounded size. */
  function createExactCache(opts) {
    opts = opts || {};
    var cap = opts.cap > 0 ? opts.cap : 512;
    var map = new Map(), hits = 0, misses = 0;
    return {
      get: function (key, compute) {
        if (map.has(key)) {
          hits++;
          var v = map.get(key);
          map.delete(key); map.set(key, v);
          return v;
        }
        misses++;
        var value = compute();
        if (value != null) {
          map.set(key, value);
          if (map.size > cap) map.delete(map.keys().next().value);
        }
        return value;
      },
      report: function () { return { size: map.size, cap: cap, hits: hits, misses: misses }; },
      clear: function () { map.clear(); }
    };
  }


  /* ---- Program residency (owner log 2026-12-16 anticipate-6):
   * programs 89 -> 94 destination ready, then 132 -> 172 on the
   * pad before launch with no source named, pad fps 9-19, died
   * after engage-chase before departure-ui. The ledger diffs
   * renderer program cache keys between samples so every jump
   * is attributed to the job that was running (warmup /
   * destination-compile / capsule / view-restore / handoff
   * step), and releases count negative. Pure: keys in, report
   * out; the app supplies renderer.info.programs cacheKeys. */
  function createProgramLedger() {
    var seen = {}, bySource = {}, releasedBySource = {}, total = 0, jumps = [];
    function sample(source, keys) {
      source = String(source || 'render');
      /* Polish8 honest census: cacheKeys are not unique per live
       * program (same key can back several programs), so the old
       * set-diff undercounted total vs renderer.info.programs
       * .length and netted duplicate adds/removes to zero.
       * Multiset diff: total always equals keys.length. */
      var now = {}, added = 0, removed = 0;
      (keys || []).forEach(function (k) { k = String(k); now[k] = (now[k] || 0) + 1; });
      Object.keys(now).forEach(function (k) { added += Math.max(0, now[k] - (seen[k] || 0)); });
      Object.keys(seen).forEach(function (k) { removed += Math.max(0, seen[k] - (now[k] || 0)); });
      seen = now; total = (keys || []).length;
      if (added) bySource[source] = (bySource[source] || 0) + added;
      if (removed) releasedBySource[source] = (releasedBySource[source] || 0) + removed;
      if (added || removed) {
        jumps.push({ source: source, added: added, removed: removed, total: total });
        if (jumps.length > 24) jumps.shift();
      }
      return { source: source, added: added, removed: removed, total: total };
    }
    function report() {
      return { total: total, programsBySource: Object.assign({}, bySource),
        releasedBySource: Object.assign({}, releasedBySource),
        lastJump: jumps.length ? Object.assign({}, jumps[jumps.length - 1]) : null,
        jumps: jumps.slice() };
    }
    return { sample: sample, report: report };
  }

  /* Strict heavy-window sequencing: destination building and
   * capsule preload must never overlap (anticipate-6: building
   * 48->147 s overlapped capsule preload 48->83 s; each alone
   * is a proven pad load, together they starved compile chunks
   * for ~100 s). One holder at a time; same-kind re-entry is
   * counted so staged sub-steps of one job do not deadlock. */
  function createHeavyWindow(opts) {
    opts = opts || {};
    var nowFn = opts.now || function () { return Date.now(); };
    var ttlMs = opts.ttlMs > 0 ? opts.ttlMs : 240000;
    /* Polish23 deadlock escape: heartbeat touch() renews the TTL
     * forever, so a hung parse whose heartbeat interval keeps
     * firing (network stall inside loadPhysicalReturn) held the
     * gate permanently and every waiter deferred forever — the
     * trapped-flight failure mode. Absolute max hold: no job,
     * however faithfully it heartbeats, owns the window past
     * maxHoldMs. The job itself is not cancelled; the NEXT heavy
     * job may then be admitted (recorded by the waiter), which
     * is strictly better than a gate that never opens. 600 s is
     * ~4x the slowest proven holder (destination building
     * 48->147 s, capsule 48->83 s in owner logs). */
    var maxHoldMs = opts.maxHoldMs > 0 ? opts.maxHoldMs : 600000;
    var holder = null, depth = 0, since = 0, startedAt = 0, expiries = 0;
    function expire() {
      if (holder && (nowFn() - since > ttlMs || nowFn() - startedAt > maxHoldMs)) {
        holder = null; depth = 0; expiries++;
      }
    }
    return {
      acquire: function (kind) {
        expire();
        if (holder === kind) { depth++; return true; }
        if (holder) return false;
        holder = kind; depth = 1; since = startedAt = nowFn(); return true;
      },
      release: function (kind) {
        if (holder !== kind) return false;
        if (--depth <= 0) { holder = null; depth = 0; }
        return true;
      },
      holder: function () { expire(); return holder; },
      busyWith: function (kind) { expire(); return !!holder && holder !== kind; },
      /* Heartbeat: TTL expiry must only reclaim a DEAD holder.
       * A live job slower than the TTL (hidden-tab throttling,
       * compile chunks at fps 0.5) renews via touch() from its
       * staged steps, so the next heavy job can never be
       * admitted on top of it merely for being slow. */
      touch: function (kind) {
        if (holder !== kind) return false;
        since = nowFn(); return true;
      },
      report: function () {
        expire();
        return { holder: holder, depth: depth,
          heldMs: holder ? Math.max(0, nowFn() - startedAt) : 0,
          ttlMs: ttlMs, maxHoldMs: maxHoldMs, expiries: expiries };
      }
    };
  }

  /* Tile admission vs eviction drain + committed residency
   * (takeover-seq audit). One decision the tile system applies
   * verbatim, so the sequencing is testable without a scene:
   *  - committed = resident + loading + buildQueued; admission
   *    never takes committed past min(cap, residentTarget);
   *  - while budgeted evictions are still queued AND committed
   *    is at/above 75% of that ceiling, admit nothing: the
   *    eviction drain (which frees the residency the new tiles
   *    would stack on) finishes first. Below 75% the drain and
   *    admission may proceed together — residency headroom is
   *    proven, so refinement is not stalled for no gain;
   *  - the warp/watchdog admission cap bounds the count.
   * Detail is delayed, never cut: shed requests re-request
   * next tick, nearest first. */
  function tileAdmissionDecision(opts) {
    opts = opts || {};
    /* Polish23: on the constrained (mobile) profile ANY undrained
     * eviction backlog holds tile admission, not only at >=75%
     * committed — the old rule admitted new tile residency on top
     * of 1,436 queued evictions whenever committed happened to be
     * low, which is the anticipate-7 stack with a smaller tile
     * count. A heavy-window holder (capsule parse / destination
     * building / compile) likewise admits no tile loads: one
     * heavy load in flight. Desktop keeps the 75% rule. */
    if (opts.constrained && opts.heavyHolder)
      return { admit: 0, committed: num(opts.resident) + num(opts.loading) + num(opts.buildQueued),
        ceiling: Math.min(num(opts.cap, 112), Number.isFinite(opts.residentTarget) ? opts.residentTarget : num(opts.cap, 112)),
        reason: 'heavy-holder-' + opts.heavyHolder };
    if (opts.constrained && num(opts.evictionPending) > 0)
      return { admit: 0, committed: num(opts.resident) + num(opts.loading) + num(opts.buildQueued),
        ceiling: Math.min(num(opts.cap, 112), Number.isFinite(opts.residentTarget) ? opts.residentTarget : num(opts.cap, 112)),
        reason: 'eviction-drain-first' };
    var cap = num(opts.cap, 112);
    var ceiling = Number.isFinite(opts.residentTarget)
      ? Math.min(cap, opts.residentTarget) : cap;
    var committed = num(opts.resident) + num(opts.loading) + num(opts.buildQueued);
    var headroom = Math.max(0, ceiling - committed);
    var capCount = Number.isFinite(opts.admissionCap) ? opts.admissionCap : Infinity;
    if (headroom <= 0)
      return { admit: 0, committed: committed, ceiling: ceiling, reason: 'committed-at-ceiling' };
    if (num(opts.evictionPending) > 0 && committed >= ceiling * 0.75)
      return { admit: 0, committed: committed, ceiling: ceiling, reason: 'eviction-drain-first' };
    return { admit: Math.min(headroom, capCount), committed: committed,
      ceiling: ceiling, reason: 'admit' };
  }

  /* Only the bodies the chosen flight actually renders in the
   * destination scene: Earth parking (every handoff passes
   * through it) plus the selected destination. Manual stays in
   * the launch view: nothing. Already-prebuilt ids drop out,
   * so a destination change on the pad prebuilds exactly the
   * newly chosen body (anticipate-6: Moon chosen after the
   * Earth-only prebuild, Moon first-compiled at handoff). */
  function destinationPrebuildIds(selected, prebuilt, valid) {
    if (!selected || selected === 'manual') return [];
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

  /* Central admission for queued decode/load jobs (texture queue
   * priorities: upfront -1, essential 0, approach 1, planet 10,
   * idle 20, hires 30). Polish23 audit: the texture queue never
   * consulted the heavy window or the eviction backlog, so an
   * approach/hires decode started happily on top of the capsule
   * parse or 1,436 undrained evictions — heavyLoadDecision only
   * gated the capsule STARTING while the queue ran, not the
   * queue starting while the capsule ran. Rules, constrained
   * profile only (desktop proven route unchanged):
   *  - upfront/essential always admit: launch-scene imagery is
   *    awaited by the entry gate itself; holding it recreated
   *    the 2026-12-12 gate-waits-for-terrain hang. Bounded by
   *    queue concurrency 1 on mobile.
   *  - approach admits while destination-building holds the
   *    window: that job itself requests the destination
   *    detail/cloud approach loads it precompiles.
   *  - any other holder, or any eviction backlog, holds
   *    approach/planet/idle/hires until release/drain. */
  function heavyAdmissionDecision(opts) {
    opts = opts || {};
    var priority = num(opts.priority, 30);
    if (!opts.mobile) return { admit: true, reason: 'desktop-proven-route' };
    if (priority <= 0) return { admit: true, reason: 'essential-exempt' };
    if (opts.holder && !(opts.holder === 'destination-building' && priority === 1))
      return { admit: false, reason: 'heavy-holder-' + opts.holder };
    if (num(opts.evictionPending) > 0)
      return { admit: false, reason: 'eviction-drain-first' };
    return { admit: true, reason: 'admit' };
  }


  /* Polish37: one bounded frame credit for EVERY clock. Hidden/
   * frozen/context-lost time is paused, never caught up; before,
   * warp credited min(gap,2 s)*rate (2 days at 1 d/s per freeze)
   * and observer transit arrived while the owner was away. */
  var MAX_FRAME_CREDIT_MS = 100;
  function frameCredit(gapMs) {
    var gap = Number(gapMs);
    if (!Number.isFinite(gap) || gap < 0) gap = 0;
    var credit = Math.min(gap, MAX_FRAME_CREDIT_MS);
    return { gapMs: gap, creditMs: credit, discardedMs: gap - credit,
      /* A >1 s visible gap is an interruption worth a recorder
       * event; ordinary slow frames are not. */
      notableGap: gap > 1000 };
  }

  /* Overlapping reasons hold until ALL clear; idempotent begin/end;
   * monotonic durations (clock change cannot fabricate one). */
  function createInterruptionGuard(opts) {
    opts = opts || {};
    var nowFn = opts.now || function () {
      return typeof performance !== 'undefined' ? performance.now() : Date.now();
    };
    var record = opts.record || function () {};
    var held = {};   // reason -> sinceMs
    var counts = {}, totalMs = 0, lastDurationMs = null;
    function reasons() { return Object.keys(held); }
    function begin(reason, detail) {
      reason = String(reason || 'unknown');
      if (held[reason] != null) return false;
      held[reason] = nowFn();
      counts[reason] = (counts[reason] || 0) + 1;
      record('interruption', Object.assign({ state: 'begin', reason: reason,
        held: reasons() }, detail || {}));
      return true;
    }
    function end(reason, detail) {
      reason = String(reason || 'unknown');
      if (held[reason] == null) return null;
      var durationMs = Math.max(0, Math.round(nowFn() - held[reason]));
      delete held[reason];
      totalMs += durationMs;
      lastDurationMs = durationMs;
      record('interruption', Object.assign({ state: 'end', reason: reason,
        durationMs: durationMs, held: reasons() }, detail || {}));
      return durationMs;
    }
    return {
      begin: begin, end: end,
      active: function () { return reasons().length > 0; },
      has: function (reason) { return held[reason] != null; },
      reasons: reasons,
      report: function () {
        return { held: reasons(), counts: Object.assign({}, counts),
          totalMs: totalMs, lastDurationMs: lastDurationMs };
      }
    };
  }

  /* Polish41 wake lock: a WebGL canvas does not hold the display
   * awake like video, so OS auto-lock hid/froze the tab during
   * hands-off motion (ascent, warp cruise, return, voyage) —
   * polish37 recovered after; this prevents it. Hold ONLY while
   * hands-off motion runs (caller computes want), never
   * entry/pad/idle/paused. Injected navigator/document; no path
   * throws or rejects unhandled: API absent -> no-op; request
   * rejects -> counted, retry once per retryMs; system release ->
   * re-acquire when visible; want flips mid-request -> late
   * sentinel released; release() rejects -> swallowed. */
  function createWakeLockGuard(opts) {
    opts = opts || {};
    var nav = opts.navigator || null;
    var doc = opts.document || null;
    var record = opts.record || function () {};
    var nowFn = opts.now || function () {
      return typeof performance !== 'undefined' ? performance.now() : Date.now();
    };
    var retryMs = Math.max(1000, num(opts.retryMs, 30000));
    var supported = !!(nav && nav.wakeLock &&
      typeof nav.wakeLock.request === 'function');
    var want = false, sentinel = null, pending = false;
    var acquisitions = 0, releases = 0, systemReleases = 0, failures = 0;
    var lastFailAt = -Infinity, unsupportedRecorded = false, lastReason = '';

    function safeRecord(state, reason, extra) {
      try {
        record('wakelock', Object.assign(
          { state: state, reason: reason || lastReason }, extra || {}));
      } catch (e) { /* recording must never break the guard */ }
    }
    function dropSentinel(s, countAs) {
      if (sentinel === s) sentinel = null;
      if (countAs === 'release') releases++;
      try {
        var p = s && s.release && s.release();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (e) { /* already released by the system */ }
    }
    function acquire() {
      pending = true;
      var req;
      try { req = nav.wakeLock.request('screen'); }
      catch (e) { req = Promise.reject(e); }
      Promise.resolve(req).then(function (s) {
        pending = false;
        if (!s) { failures++; lastFailAt = nowFn(); return; }
        if (!want || (doc && doc.hidden)) { dropSentinel(s, 'release'); return; }
        sentinel = s;
        acquisitions++;
        if (typeof s.addEventListener === 'function') {
          s.addEventListener('release', function () {
            /* sentinel===s here = system took it (manual release
             * clears sentinel before calling release()). */
            if (sentinel !== s) return;
            sentinel = null;
            systemReleases++;
            safeRecord('system-released');
          });
        }
        safeRecord('acquired');
      }, function (e) {
        pending = false;
        failures++;
        lastFailAt = nowFn();
        safeRecord('failed', lastReason,
          { error: String(e && e.name || e || 'rejected').slice(0, 80) });
      });
    }
    function sync(nextWant, reason) {
      want = !!nextWant;
      if (reason) lastReason = String(reason);
      if (!supported) {
        if (want && !unsupportedRecorded) {
          unsupportedRecorded = true;
          safeRecord('unsupported');
        }
        return false;
      }
      /* Stale sentinel.released: never trust it as held. */
      if (sentinel && sentinel.released) {
        sentinel = null;
        systemReleases++;
        safeRecord('system-released');
      }
      if (!want) {
        if (sentinel) { dropSentinel(sentinel, 'release'); safeRecord('released'); }
        return false;
      }
      if (sentinel || pending) return !!sentinel;
      if (doc && doc.hidden) return false;
      if (nowFn() - lastFailAt < retryMs) return false;
      acquire();
      return false;
    }
    return {
      sync: sync,
      release: function (reason) { return sync(false, reason || 'release'); },
      supported: function () { return supported; },
      held: function () { return !!sentinel && !sentinel.released; },
      report: function () {
        return { supported: supported, want: want,
          held: !!sentinel && !sentinel.released, pending: pending,
          acquisitions: acquisitions, releases: releases,
          systemReleases: systemReleases, failures: failures,
          reason: lastReason };
      }
    };
  }

  var api = {
    LEVELS: LEVELS, signals: signals, assess: assess, idleWindow: idleWindow,
    heavyLoadDecision: heavyLoadDecision, destinationActivationBudget: destinationActivationBudget, preflight: preflight,
    admission: admission, residentTarget: residentTarget, createWatchdog: createWatchdog, isBurstPhase: isBurstPhase, handoffPlan: handoffPlan,
    createBudgetQueue: createBudgetQueue, runStaged: runStaged,
    createTimeSlicer: createTimeSlicer, runChunked: runChunked,
    createExactCache: createExactCache, createProgramLedger: createProgramLedger,
    createHeavyWindow: createHeavyWindow, destinationPrebuildIds: destinationPrebuildIds,
    MAX_FRAME_CREDIT_MS: MAX_FRAME_CREDIT_MS, frameCredit: frameCredit,
    createInterruptionGuard: createInterruptionGuard,
    createWakeLockGuard: createWakeLockGuard,
    tileAdmissionDecision: tileAdmissionDecision, heavyAdmissionDecision: heavyAdmissionDecision
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.UniverseAnticipate = api;
})(typeof window === 'undefined' ? globalThis : window);
