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
      /* Owner log 2026-12-16 05:57Z: capsule preload started at
       * pad-ready 30.5 s before warmup existed (warmup null read
       * as complete), pressure 1.3 s later, queue job 23.7 s.
       * Unknown warmup is NOT complete on mobile. */
      warmKnown: warm.complete != null || s.warmComplete != null,
      tilesResident: num(tiles.resident),
      tilesCap: num(tiles.cap || s.tilesCap, 112),
      tilesLoading: num(tiles.loading),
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
    if (g.mobile && !g.warmKnown) blockers.push('warmup-unknown');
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
      steps: ['release-launch-residency', 'activate-transfer', 'engage-chase',
        'departure-ui-hud', 'departure-ui-panel', 'departure-ui-controls'],
      frameGap: g.mobile ? 1 : 0,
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
    if (!opts.mobile || opts.prebuilt)
      return { staged: false, newBodiesPerFrame: Infinity, maxNewProgramsPerFrame: opts.prebuilt ? 0 : Infinity, detailFrame: 1, atmosphereFrame: 1 };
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
  function runStaged(steps, opts) {
    opts = opts || {};
    var staged = !!opts.staged;
    var schedule = opts.schedule || function (fn) { setTimeout(fn, 16); };
    var record = opts.record || function () {};
    var label = opts.label || 'staged';
    var i = 0, done = false;
    function run() {
      if (done) return;
      if (opts.shouldContinue && !opts.shouldContinue()) { done = true; return; }
      if (i >= steps.length) { done = true; if (opts.onDone) opts.onDone(); return; }
      var step = steps[i++];
      record('anticipation-stage', { label: label, step: step.name, index: i, total: steps.length, staged: staged });
      if (step.run() === false) { done = true; return; }
      if (i < steps.length) { if (staged) schedule(run); else run(); }
      else { done = true; if (opts.onDone) opts.onDone(); }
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
      var now = {}, added = 0, removed = 0;
      (keys || []).forEach(function (k) { now[String(k)] = true; });
      Object.keys(now).forEach(function (k) { if (!seen[k]) added++; });
      Object.keys(seen).forEach(function (k) { if (!now[k]) removed++; });
      seen = now; total = Object.keys(now).length;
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
    var holder = null, depth = 0, since = 0;
    function expire() {
      if (holder && nowFn() - since > ttlMs) { holder = null; depth = 0; }
    }
    return {
      acquire: function (kind) {
        expire();
        if (holder === kind) { depth++; return true; }
        if (holder) return false;
        holder = kind; depth = 1; since = nowFn(); return true;
      },
      release: function (kind) {
        if (holder !== kind) return false;
        if (--depth <= 0) { holder = null; depth = 0; }
        return true;
      },
      holder: function () { expire(); return holder; },
      busyWith: function (kind) { expire(); return !!holder && holder !== kind; }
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
    if (!selected || selected === 'manual') return [];
    var want = ['earth', selected], out = [];
    want.forEach(function (id) {
      if (out.indexOf(id) >= 0) return;
      if (valid && valid.indexOf(id) < 0) return;
      if (prebuilt && prebuilt.indexOf(id) >= 0) return;
      out.push(id);
    });
    return out;
  }

  var api = {
    LEVELS: LEVELS, signals: signals, assess: assess, idleWindow: idleWindow,
    heavyLoadDecision: heavyLoadDecision, destinationActivationBudget: destinationActivationBudget, preflight: preflight,
    admission: admission, residentTarget: residentTarget, createWatchdog: createWatchdog, isBurstPhase: isBurstPhase, handoffPlan: handoffPlan,
    createBudgetQueue: createBudgetQueue, runStaged: runStaged,
    createTimeSlicer: createTimeSlicer, runChunked: runChunked,
    createExactCache: createExactCache, createProgramLedger: createProgramLedger,
    createHeavyWindow: createHeavyWindow, destinationPrebuildIds: destinationPrebuildIds
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.UniverseAnticipate = api;
})(typeof window === 'undefined' ? globalThis : window);
