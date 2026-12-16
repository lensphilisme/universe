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
      hidden: !!s.hidden,
      warp: Math.max(1, num(s.warp, 1)),
      fps: s.fps == null ? null : num(s.fps),
      medianMs: s.medianMs == null ? (s.frame ? num(s.frame.medianMs) : null) : num(s.medianMs),
      textureMiB: num(s.textureMiB != null ? s.textureMiB : res.textureMiBEstimate),
      programs: num(s.programs),
      queueRunning: num(q.running),
      queueQueued: num(q.queued), /* held jobs in Simulation: NOT load */
      warmComplete: warm.complete == null ? (s.warmComplete == null ? true : !!s.warmComplete) : !!warm.complete,
      tilesResident: num(tiles.resident),
      tilesCap: num(tiles.cap || s.tilesCap, 112),
      tilesLoading: num(tiles.loading),
      pendingShow: num(lod.pendingShow != null ? lod.pendingShow : s.pendingShow),
      /* anticipate-3: after handoff, cold site/booster payload is
       * retired launch residency, not wanted work — it must not
       * score pressure or queue a restore behind departure. */
      wantedCold: s.handedOff ? 0 : num(restore.wantedCold != null ? restore.wantedCold : s.wantedCold),
      handedOff: !!s.handedOff,
      capsuleReady: !!(s.capsuleReady != null ? s.capsuleReady : cap.modelReady),
      capsuleLoading: !!(s.capsuleLoading != null ? s.capsuleLoading : cap.loading),
      airborne: !!s.airborne,
      gateState: String(s.gateState || (s.phase && s.phase.indexOf('gate:') === 0 ? s.phase.slice(5) : '')),
      gateStalledMs: num(s.gateStalledMs),
      sinceResumeMs: s.sinceResumeMs == null ? null : num(s.sinceResumeMs),
      viewSwitchesRecent: num(s.viewSwitchesRecent)
    };
  }

  function isBurstPhase(phase) {
    return /separation|handoff|MAX-Q|Boostback|entry|landing burn/i.test(phase || '');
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
    if (g.programs >= 160) add(1, 'programs-' + g.programs);
    if (g.programs >= 260) add(1, 'program-growth-' + g.programs);
    if (g.tilesCap && g.tilesResident >= g.tilesCap * 0.9) add(1, 'tiles-near-cap-' + g.tilesResident + '/' + g.tilesCap);
    if (g.tilesCap && g.tilesResident + g.tilesLoading >= g.tilesCap) add(1, 'tiles-at-cap');
    if (g.wantedCold >= 200) add(1, 'wantedCold-' + g.wantedCold);
    if (g.pendingShow >= 200) add(1, 'pendingShow-' + g.pendingShow);
    if (g.queueRunning > 0 && !g.warmComplete) add(2, 'queue-running+warmup-incomplete');
    else if (!g.warmComplete) add(1, 'warmup-incomplete');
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
    if (g.fps != null && g.fps > 0 && g.fps < 10) blockers.push('fps-collapse');
    if (isBurstPhase(g.phase)) blockers.push('burst-phase');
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
    if (!g.mobile && kind === 'capsule') {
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
        g.queueRunning === 0 && g.warmComplete &&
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
    check('tiles-below-cap', !(g.tilesCap && g.tilesResident + g.tilesLoading >= g.tilesCap), 'shed-resident-tiles-before-transfer');
    check('tiles-below-safe-target', g.tilesResident <= residentTarget(state), 'shed-resident-tiles-before-transfer');
    check('warp-survivable', g.warp <= 10000 || (g.fps != null && g.fps >= 20), 'warp-admission-minimum');
    check('visible', !g.hidden, 'wait-for-resume-settle');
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
    if (!g.mobile) return Infinity;
    if (a.level === 'critical') return Math.floor(g.tilesCap * 0.57);
    if (a.level === 'pressure') return Math.floor(g.tilesCap * 0.75);
    return g.tilesCap;
  }

  function admission(state) {
    var g = signals(state), a = assess(state);
    var tileAdmission = g.warp > 1000 ? 6 : g.warp > 100 ? 12 : g.warp > 10 ? 24 : 12;
    if (a.level === 'pressure') tileAdmission = Math.min(tileAdmission, 6);
    if (a.level === 'critical') tileAdmission = Math.min(tileAdmission, 3);
    return {
      level: a.level,
      tileAdmission: g.mobile ? tileAdmission : Infinity,
      scanIntervalMs: a.level === 'critical' ? 500 : a.level === 'pressure' ? 250 : g.warp > 1000 ? 250 : 60,
      holdPlanetIdle: a.level === 'pressure' || a.level === 'critical',
      deferHeavy: a.level === 'pressure' || a.level === 'critical',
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
      staged: !!g.mobile,
      steps: ['release-launch-residency', 'activate-transfer', 'engage-chase', 'departure-ui'],
      frameGap: g.mobile ? 1 : 0,
      keep: ['capsule-visual'],
      release: ['site', 'pad', 'booster', 'stage2', 'detail-cold']
    };
  }

  var api = {
    LEVELS: LEVELS, signals: signals, assess: assess, idleWindow: idleWindow,
    heavyLoadDecision: heavyLoadDecision, preflight: preflight,
    admission: admission, residentTarget: residentTarget, createWatchdog: createWatchdog, isBurstPhase: isBurstPhase, handoffPlan: handoffPlan
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.UniverseAnticipate = api;
})(typeof window === 'undefined' ? globalThis : window);
