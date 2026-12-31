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

  /* deep-local-106: Number(Symbol) / a throwing valueOf made every
   * num() caller (tile/heavy admission, wake-lock retry, frame
   * credit inputs) throw instead of reading the default. */
  function num(v, d) { var n; try { n = Number(v); } catch (e) { n = NaN; } return Number.isFinite(n) ? n : (d || 0); }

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
    /* log227c: under fps collapse / program burst (opts, or the
     * admission the watchdog published on root — the app caller
     * passes only mobile/constrained/prebuilt) activation still
     * stages, but one program per frame and detail/atmosphere
     * wait extra frames. Detail delayed, never cut. */
    var adm227 = (opts.admission && typeof opts.admission === 'object') ? opts.admission :
      (root && root.__anticipateAdmission && typeof root.__anticipateAdmission === 'object'
        ? root.__anticipateAdmission : null);
    var defer227 = !!(opts.ascentWindow || (adm227 && adm227.ascentWindow) || /* maxq228c no activation burst T-30..MAXQ */
      opts.deferNewCompiles || opts.fpsCollapse ||
      (Number.isFinite(opts.fps) && opts.fps > 0 && opts.fps < 10) ||
      (Number.isFinite(opts.programs) && opts.programs >= 240) ||
      (adm227 && (adm227.deferNewCompiles || adm227.fpsCollapse || adm227.programBurst)));
    if (defer227)
      return { staged: true, newBodiesPerFrame: 1, maxNewProgramsPerFrame: 1,
        detailFrame: 3, atmosphereFrame: 4, deferNewCompiles: true };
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

  /* maxq228c dispose sequencing: pad-drain boost goes to ONE queue
   * at a time (the first non-empty queue to pump claims it until it
   * empties); every other queue keeps its configured budget, so
   * three queues cannot coincident-boost into a pad burst. In the
   * ascent window every queue trickles (admission.disposePump).
   * Admission absent (desktop/QA/tests) = configured budget, exact
   * prior behaviour. */
  var drainBoostHolder = null;
  function createBudgetQueue(opts) {
    opts = opts || {};
    var label = opts.label || 'budget-queue';
    /* deep-local-93: Infinity bounds drained 5,000 jobs in one pump
     * (frozen clock); a bound that is not finite is no bound. */
    var maxItems = Number.isFinite(opts.maxItems) && opts.maxItems > 0 ? Math.min(4096, Math.max(1, Math.floor(opts.maxItems))) : 48; /* deep-local-85 fractional; deep-local-98: finite 1e9 drained 5,000 jobs in one pump — a bound that large is no bound */
    var maxMs = Number.isFinite(opts.maxMs) && opts.maxMs > 0 ? Math.min(1000, opts.maxMs) : 4; /* deep-local-98 */
    var schedule = opts.schedule || null;
    var rawRecord = opts.record || function () {};
    /* deep-local-85: a throwing recorder aborted pump() mid-drain
     * (arm() never ran, queue stalled) — recording is never load-bearing. */
    var record = function (kind, detail) { try { rawRecord(kind, detail); } catch (e) {} };
    /* deep-local-106: a non-function/throwing/NaN clock threw out of
     * pump() before any job ran (heavy-window/interruption already
     * normalised theirs; budget queue and time slicer did not). */
    var rawNow = opts.now || function () { return Date.now(); };
    var nowFn = function () { var t; try { t = Number(rawNow()); } catch (e) { t = NaN; } return t; /* NaN clock stays NaN: slicer yields on unknown elapsed (deep-local-98), queue stays item-bounded */ };
    var jobs = [], head = 0, keys = new Map(), scheduled = false; /* deep-local-71: object keys (dispose resources) must not coerce to '[object Object]' and dedupe distinct jobs */
    /* Perf audit: head index, not shift() — draining a 1,436-deep
     * eviction backlog with shift() is O(n^2) element moves inside
     * the very frames the budget exists to protect. Compaction is
     * amortised (slice once the dead prefix is half the array). */
    var stats = { enqueued: 0, deduped: 0, ran: 0, cancelled: 0, errors: 0, pumps: 0, maxPumpItems: 0 };
    var lastPumpMode228 = 'normal', lastPumpBudget228 = null; /* maxq228c */
    function size() { return jobs.length - head; }
    function report() {
      return { label: label, queued: size(), enqueued: stats.enqueued,
        deduped: stats.deduped, ran: stats.ran, cancelled: stats.cancelled,
        errors: stats.errors,
        pumps: stats.pumps, maxPumpItems: stats.maxPumpItems, maxItems: maxItems,
        pumpMode: lastPumpMode228, pumpBudget: lastPumpBudget228 }; /* maxq228c */
    }
    function arm() {
      if (!schedule || scheduled || !size()) return;
      scheduled = true;
      try { schedule(function () { scheduled = false; pump(); }); }
      catch (e) { /* deep-local-85: a throwing scheduler latched
                   * scheduled=true and the queue never re-armed. */
        scheduled = false;
        if (typeof setTimeout === 'function') {
          scheduled = true;
          setTimeout(function () { scheduled = false; pump(); }, 16);
        }
      }
    }
    function enqueue(key, run, stillWanted) {
      if (key != null && keys.has(key)) { stats.deduped++; return false; }
      /* deep-local-98: the queue itself was unbounded — a producer
       * outrunning the pump retained jobs/closures forever. Refuse
       * past a generous cap (observed backlog 1,436); caller sees
       * false and the resource stays resident, never disposed unseen. */
      if (size() >= 16384) return false;
      var job = { key: key, run: run, stillWanted: stillWanted || null };
      jobs.push(job);
      if (key != null) keys.set(key, job);
      stats.enqueued++;
      arm();
      return true;
    }
    function enqueueBatch(items) {
      /* deep-local-93: a null batch/entry threw mid-batch after
       * earlier jobs were already queued. Skip poison entries. */
      if (!Array.isArray(items)) return 0;
      var added = 0;
      /* deep-local-106: the scan itself was unbounded — past the
       * 16,384 queue cap every further entry was still read (and
       * its getters run) only to be refused. 32,768 = 2x the cap
       * still admits a full queue plus a full dedupe pass; legit
       * batches are the ~1,436 eviction backlog. */
      var scan = Math.min(items.length, 32768);
      for (var i = 0; i < scan; i++) {
        var it = items[i];
        if (it && enqueue(it.key, it.run, it.stillWanted)) added++;
      }
      if (added) record('budget-queue', { label: label, action: 'enqueue', added: added, queued: size(), maxItems: maxItems });
      return added;
    }
    var pumping = false;
    function pump() {
      /* deep-local-85: a job that pumps re-entrantly drained past
       * the per-pump bound (and could recurse); the outer pump
       * owns the bound, arm() below reschedules the remainder. */
      if (pumping) return report();
      if (!size()) return report();
      pumping = true;
      try { return pumpBounded(); } finally { pumping = false; }
    }
    function pumpBudget228() {
      var adm = (root && root.__anticipateAdmission && typeof root.__anticipateAdmission === 'object')
        ? root.__anticipateAdmission : null;
      var dp = adm && adm.disposePump && typeof adm.disposePump === 'object' ? adm.disposePump : null;
      if (!adm || !dp) { if (drainBoostHolder === api228) drainBoostHolder = null; return { items: maxItems, ms: maxMs, mode: 'normal' }; }
      if (adm.ascentWindow || dp.mode === 'ascent-trickle') {
        if (drainBoostHolder === api228) drainBoostHolder = null;
        return { items: Math.min(maxItems, Number.isFinite(dp.maxItems) && dp.maxItems > 0 ? Math.floor(dp.maxItems) : 4),
                 ms: Math.min(maxMs, Number.isFinite(dp.maxMs) && dp.maxMs > 0 ? dp.maxMs : 1),
                 mode: 'ascent-trickle' };
      }
      if (adm.drainBeforeIgnition && dp.mode === 'pad-drain-boost') {
        if (!drainBoostHolder || drainBoostHolder === api228 || !drainBoostHolder.size()) {
          drainBoostHolder = api228;
          return { items: Math.min(128, Math.max(maxItems, Number.isFinite(dp.maxItems) ? Math.floor(dp.maxItems) : 96)),
                   ms: Math.min(10, Math.max(maxMs, Number.isFinite(dp.maxMs) ? dp.maxMs : 8)),
                   mode: 'pad-drain-boost' };
        }
        return { items: maxItems, ms: maxMs, mode: 'pad-drain-queued' }; /* another queue drains first */
      }
      if (drainBoostHolder === api228) drainBoostHolder = null;
      return { items: maxItems, ms: maxMs, mode: 'normal' };
    }
    function pumpBounded() {
      var budget228 = pumpBudget228();
      lastPumpMode228 = budget228.mode; lastPumpBudget228 = budget228;
      var started = nowFn(), ran = 0, processed = 0, cancelledHere = 0;
      stats.pumps++;
      /* Perf audit: cancelled jobs count toward the pump bound.
       * Before, a pump whose head jobs had all become wanted-again
       * scanned and shift()ed the ENTIRE backlog in one call
       * (5,000 cancellations, maxItems 3) — an unbounded frame
       * block, and maxPumpItems reported 0 for it. One throwing
       * dispose likewise aborted the pump mid-drain and propagated
       * into the animate housekeeping that called it; a poison job
       * is now isolated, counted and recorded, the drain continues,
       * and arm() below always runs. A throwing stillWanted()
       * cancels: never dispose a resource whose wanted-check
       * failed. */
      while (size() && processed < budget228.items) { /* maxq228c sequenced budget */
        if (processed > 0 && nowFn() - started >= budget228.ms) break;
        var job = jobs[head++];
        processed++;
        if (job.key != null) keys.delete(job.key);
        var wanted = false;
        try { wanted = !!(job.stillWanted && job.stillWanted()); }
        catch (e) {
          stats.errors++; stats.cancelled++; cancelledHere++;
          record('budget-queue', { label: label, action: 'error', phase: 'stillWanted', error: String(e && e.message || e) });
          continue;
        }
        if (wanted) { stats.cancelled++; cancelledHere++; continue; }
        try { job.run(); stats.ran++; ran++; }
        catch (e) {
          stats.errors++;
          record('budget-queue', { label: label, action: 'error', phase: 'run', error: String(e && e.message || e) });
        }
      }
      if (head && (head === jobs.length || (head > 1024 && head * 2 >= jobs.length))) {
        jobs = jobs.slice(head); head = 0;
      }
      if (ran > stats.maxPumpItems) stats.maxPumpItems = ran;
      if (!size() && drainBoostHolder === api228) drainBoostHolder = null; /* maxq228c next queue may boost */
      if (!size() && (ran || cancelledHere))
        record('budget-queue', { label: label, action: 'drained', ran: stats.ran, cancelled: stats.cancelled, errors: stats.errors, pumpMode: budget228.mode });
      arm();
      return report();
    }
    var api228 = { enqueue: enqueue, enqueueBatch: enqueueBatch, pump: pump,
      report: report, size: size,
      clear: function () { jobs = []; head = 0; keys = new Map(); if (drainBoostHolder === api228) drainBoostHolder = null; } };
    return api228;
  }

  /* Staged activation: run named steps one per scheduled tick
   * (one per frame in the app) with a recorder event per step;
   * synchronous when staged is false (desktop/QA proven route).
   * A step returning false aborts the rest. shouldContinue()
   * is checked before every step so a superseded activation
   * (user teleported elsewhere mid-stage) never completes
   * into the wrong scene.
   * deep-local-93 queue-shed: the queue of staged jobs waiting
   * behind the active one is bounded (opts.maxQueued, default
   * 8 — the app has five anticipateStaged call sites; the
   * active job and non-staged synchronous jobs never queue).
   * Under the cap behaviour is unchanged (FIFO; priority does
   * not reorder). At the cap, admission is priority-aware
   * (opts.priority, lower = sooner-class, default 10): a job
   * may displace only a strictly lower-priority queued job
   * (lowest priority first, oldest within it), never an
   * equal/higher one; with no such victim a non-essential job
   * sheds ITSELF. Essential work — opts.essential,
   * priority<=0, or the gate-awaited 'gate-to-pad' label —
   * displaces any non-essential queued job, and if every
   * queued job is essential it is admitted above the cap
   * (counted essentialOverflow, cap soft for essential only).
   * deep-local-103 essential hard ceiling: the soft cap alone
   * queued unbounded essential jobs (reproduced: 5,000
   * 'gate-to-pad' jobs behind one active job). Legit essential
   * concurrency is one gate-to-pad activation (five
   * anticipateStaged call sites total, only one essential
   * label), far under the soft cap, so never-shed is preserved
   * for every real caller by a hard ceiling at 4x the cap
   * (default 32; opts.maxEssentialQueued, sanitised, never
   * below the cap, clamped 4096). Only a flood past the
   * ceiling sheds ITSELF ('essential-queue-cap', onAbort
   * fires so holders release, counted essentialShed);
   * displacement still admits at the ceiling (net queued
   * flat), and admitted essential jobs are untouched.
   * Every shed settles explicitly, never as success: the
   * handle ends done/shed/outcome:'shed'/reason, steps never
   * run, onDone never fires, onAbort fires once with a
   * QueueShedError (code STAGED_QUEUE_SHED) so holders release
   * (heavy window), and shed/shedIncoming/shedQueued/lastShed
   * are counted in stagedQueueReport() plus an
   * 'anticipation-stage-shed' record on the shed job's own
   * recorder. runChunked needs no policy: it holds no queue,
   * iterates chunks in O(1) memory, caller owns the promise. */
  var stagedQueue = [], stagedActive = false;
  var STAGED_MAX_QUEUED = 8;
  var stagedStats = { queuedAdmitted: 0, shed: 0, shedIncoming: 0,
    shedQueued: 0, essentialOverflow: 0, essentialShed: 0, lastShed: null }; /* deep-local-103 */
  function stagedQueueReport() {
    return { active: stagedActive, queued: stagedQueue.length,
      maxQueued: STAGED_MAX_QUEUED,
      maxEssentialQueued: STAGED_MAX_QUEUED * 4, /* deep-local-103 default hard ceiling */
      essentialShed: stagedStats.essentialShed,
      queuedAdmitted: stagedStats.queuedAdmitted,
      shed: stagedStats.shed, shedIncoming: stagedStats.shedIncoming,
      shedQueued: stagedStats.shedQueued,
      essentialOverflow: stagedStats.essentialOverflow,
      lastShed: stagedStats.lastShed ? {
        label: stagedStats.lastShed.label,
        priority: stagedStats.lastShed.priority,
        reason: stagedStats.lastShed.reason,
        queued: stagedStats.lastShed.queued } : null };
  }
  function shedStaged(entry, reason, incoming) {
    var idx = stagedQueue.indexOf(entry);
    if (idx >= 0) stagedQueue.splice(idx, 1);
    if (entry.handle.done) return false;
    var err = new Error('Staged queue shed (' + reason + '): ' + entry.label);
    err.name = 'QueueShedError'; err.code = 'STAGED_QUEUE_SHED';
    err.reason = reason; err.priority = entry.priority; err.label = entry.label;
    entry.handle.done = true; entry.handle.shed = true;
    entry.handle.outcome = 'shed'; entry.handle.reason = reason;
    entry.handle.error = err;
    stagedStats.shed++;
    if (entry.essential && incoming) stagedStats.essentialShed++; /* deep-local-103 */
    if (incoming) stagedStats.shedIncoming++; else stagedStats.shedQueued++;
    stagedStats.lastShed = { label: entry.label, priority: entry.priority,
      reason: reason, queued: stagedQueue.length };
    try { if (entry.opts.record) entry.opts.record('anticipation-stage-shed',
      { label: entry.label, priority: entry.priority, reason: reason,
        queued: stagedQueue.length, maxQueued: entry.cap }); } catch (e) {}
    try { if (entry.opts.onAbort) entry.opts.onAbort(err); } catch (e) {}
    return true;
  }
  function runStaged(steps, opts) {
    opts = opts || {};
    /* deep-local-85: non-array steps threw inside run() after
     * stagedActive latched — every later staged job queued forever. */
    if (!Array.isArray(steps)) steps = [];
    /* takeover-8 */
    if (opts.staged && stagedActive) {
      var qLabel = opts.label || 'staged';
      var qPriority = 10, qEssential = false, qCap = STAGED_MAX_QUEUED;
      var qHardCap = STAGED_MAX_QUEUED * 4; /* deep-local-103 */
      try {
        if (Number.isFinite(opts.priority)) qPriority = opts.priority;
        qEssential = opts.essential === true || qPriority <= 0 ||
          qLabel === 'gate-to-pad';
        if (Number.isFinite(opts.maxQueued) && opts.maxQueued >= 1)
          qCap = Math.min(1024, Math.floor(opts.maxQueued));
        qHardCap = qCap * 4;
        if (Number.isFinite(opts.maxEssentialQueued) && opts.maxEssentialQueued >= 1)
          qHardCap = Math.min(4096, Math.floor(opts.maxEssentialQueued));
        if (qHardCap < qCap) qHardCap = qCap; /* essential always gets soft-cap room */
      } catch (e) { qPriority = 10; qEssential = qLabel === 'gate-to-pad'; qCap = STAGED_MAX_QUEUED; qHardCap = STAGED_MAX_QUEUED * 4; }
      var handle = { staged: true, done: false, shed: false,
        outcome: 'queued', reason: null, error: null };
      var entry = { label: qLabel, priority: qPriority,
        essential: qEssential, cap: qCap, opts: opts, handle: handle,
        start: function () {
          var r = runStaged(steps, opts);
          Object.defineProperty(handle, 'done',
            { get: function () { return r.done; } });
          Object.defineProperty(handle, 'outcome',
            { get: function () { return r.outcome; } });
        } };
      if (stagedQueue.length >= qCap) {
        var victim = null;
        for (var qi = 0; qi < stagedQueue.length; qi++) {
          var cand = stagedQueue[qi];
          if (cand.essential || cand.handle.done) continue;
          if (!qEssential && cand.priority <= qPriority) continue;
          if (!victim || cand.priority > victim.priority) victim = cand;
        }
        if (!victim && !qEssential) {
          shedStaged(entry, 'queue-full', true);
          return handle;
        }
        if (!victim && qEssential && stagedQueue.length >= qHardCap) {
          /* deep-local-103: excess essential sheds itself;
           * onAbort fires via shedStaged so holders release. */
          shedStaged(entry, 'essential-queue-cap', true);
          return handle;
        }
        /* Insert before shedding so a re-entrant onAbort/record
         * sees the admitted job and the queue stays bounded. */
        stagedQueue.push(entry); stagedStats.queuedAdmitted++;
        if (victim) shedStaged(victim,
          qEssential ? 'essential-displaced' : 'priority-displaced', false);
        else {
          stagedStats.essentialOverflow++;
          try { if (opts.record) opts.record('anticipation-stage-essential-overflow',
            { label: qLabel, priority: qPriority,
              queued: stagedQueue.length, maxQueued: qCap }); } catch (e) {}
        }
        return handle;
      }
      stagedQueue.push(entry); stagedStats.queuedAdmitted++;
      return handle;
    }
    if (opts.staged) stagedActive = true;
    var staged = !!opts.staged;
    var schedule = opts.schedule || function (fn) { setTimeout(fn, 16); };
    var rawRecord = opts.record || function () {};
    var record = function (kind, detail) { try { rawRecord(kind, detail); } catch (e) {} };
    var label = opts.label || 'staged';
    var i = 0, done = false, outcome = 'running';
    function finish() {
      if (opts.staged) {
        stagedActive = false;
        var next = stagedQueue.shift();
        if (next) { try { next.start(); } catch (e) { /* deep-local-93: a queued job must not re-latch */ } }
      }
    }
    /* deep-local-93: a throwing onAbort/onDone/shouldContinue, or a
     * null step (step.name read before the try), latched
     * stagedActive forever — every later staged job queued and
     * never ran (handoff freeze class). Callbacks are never
     * load-bearing; finish() always runs. */
    function abort() { if (!done) { done = true; outcome = 'aborted'; try { if (opts.onAbort) opts.onAbort(); } catch (e) {} finish(); } }
    function complete() { if (!done) { done = true; outcome = 'done'; try { if (opts.onDone) opts.onDone(); } catch (e) {} finish(); } }
    function run() {
      if (done) return;
      /* takeover-seq: an aborted staged job must release what it
       * holds (heavy window) instead of leaking it to the TTL. */
      var cont = true;
      try { cont = !opts.shouldContinue || !!opts.shouldContinue(); } catch (e) { cont = false; }
      if (!cont) { abort(); return; }
      if (i >= steps.length) { complete(); return; }
      var step = steps[i++];
      if (!step || typeof step.run !== 'function') {
        record('anticipation-stage-error', { label: label, step: step && step.name, error: 'invalid step' });
        abort(); return;
      }
      record('anticipation-stage', { label: label, step: step.name, index: i, total: steps.length, staged: staged });
      /* A throwing step (owner surfTitle null in surface-chrome) must
         release stagedActive: the old code leaked it, every later
         staged job queued forever and the flight froze at T+11. */
      try { if (step.run() === false) { abort(); return; } }
      catch (e) { record('anticipation-stage-error', { label: label, step: step.name, error: String(e && e.message || e) }); abort(); return; }
      if (i < steps.length) {
        /* deep-local-98: non-staged run() recursed per step — a
         * few thousand steps overflowed the stack and latched
         * stagedActive. Past 256 synchronous steps, continue on
         * the scheduler (same order, same steps). */
        if (!staged && i % 256 === 0) {
          try { schedule(run); } catch (e) { abort(); }
        } else if (staged) {
          /* deep-local-85: a throwing scheduler leaked stagedActive. */
          try { schedule(run); } catch (e) { abort(); }
        } else run();
      }
      else complete();
    }
    run();
    return { staged: staged, shed: false, reason: null, error: null,
      get done() { return done; }, get outcome() { return outcome; } };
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
    var budgetMs = Number.isFinite(opts.budgetMs) && opts.budgetMs > 0 ? Math.min(1000, opts.budgetMs) : 8; /* deep-local-85 Infinity; deep-local-98 finite-huge likewise */
    /* deep-local-106: non-function/throwing clock threw out of
     * begin()/shouldYield() into the guidance slice. */
    var rawNow = opts.now || function () { return Date.now(); };
    var nowFn = function () { var t; try { t = Number(rawNow()); } catch (e) { t = NaN; } return t; /* NaN clock stays NaN: slicer yields on unknown elapsed (deep-local-98), queue stays item-bounded */ };
    var startedAt = 0, slices = 0, yields = 0, maxSliceMs = 0;
    return {
      /* root301: caller rescales the slice with measured frame
       * time at high warp; same 1..1000 ms bound as creation. */
      setBudgetMs: function (ms) { if (Number.isFinite(ms) && ms > 0) budgetMs = Math.min(1000, Math.max(1, ms)); return budgetMs; },
      begin: function () { var t = Number(nowFn()); startedAt = Number.isFinite(t) ? t : Date.now(); slices++; },
      shouldYield: function (stepsDone) {
        if (!stepsDone) return false;
        /* deep-local-98: a NaN clock made elapsed NaN — never
         * yielded, guidance slice ran unbounded. Unknown elapsed
         * yields (progress already guaranteed by stepsDone>=1). */
        var t = Number(nowFn());
        if (!Number.isFinite(t)) { yields++; return true; }
        var elapsed = t - startedAt;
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
    /* deep-local-85 audit: total<=0/NaN still called fn(0, -5/NaN),
     * and the upfront promise chain built one closure per chunk
     * before any work ran. Iterate instead; the leading resolved
     * await preserves the old async first chunk. Same arithmetic,
     * same order, identical result. */
    var n = Math.floor(Number(total));
    if (!Number.isFinite(n) || n <= 0)
      return Promise.resolve({ total: 0, chunks: 0 });
    /* deep-local-93: chunkSize Infinity made chunks=0 — fn never
     * ran and the caller believed the work was done. */
    var size = Number.isFinite(chunkSize) && chunkSize > 0 ? Math.floor(chunkSize) : 8192;
    if (!(size > 0)) size = 8192;
    /* deep-local-98: a non-function fn rejected only after the
     * async hop (callers that forgot await lost it); resolve as
     * no work done, honestly chunks:0. */
    if (typeof fn !== 'function') return Promise.resolve({ total: 0, chunks: 0 });
    var chunks = Math.ceil(n / size);
    return (async function () {
      await Promise.resolve();
      for (var c = 0; c < chunks; c++) {
        fn(c * size, Math.min(n, (c + 1) * size));
        if (c + 1 < chunks && yieldFn) await yieldFn();
      }
      return { total: n, chunks: chunks };
    })();
  }

  /* Exact-result LRU cache (ephemeris positions by id+epoch):
   * a hit returns the identical value the propagator would
   * recompute, so guidance inputs never change — only the
   * repeated propagation cost disappears. Bounded size. */
  function createExactCache(opts) {
    opts = opts || {};
    var cap = Number.isFinite(opts.cap) && opts.cap >= 1 ? Math.min(65536, Math.floor(opts.cap)) : 512; /* deep-local-85 cap 0.5; deep-local-98 finite-huge cap retained without bound (legit 1024) */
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
        if (typeof compute !== 'function') return null; /* deep-local-98 */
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
    /* deep-local-93: plain {} lost '__proto__'/'constructor' keys. */
    var seen = Object.create(null), bySource = Object.create(null), releasedBySource = Object.create(null), total = 0, jumps = [];
    function sample(source, keys) {
      source = String(source || 'render').slice(0, 64); /* deep-local-98: unbounded source string retained per jump */
      /* Polish8 honest census: cacheKeys are not unique per live
       * program (same key can back several programs), so the old
       * set-diff undercounted total vs renderer.info.programs
       * .length and netted duplicate adds/removes to zero.
       * Multiset diff: total always equals keys.length. */
      var now = Object.create(null), added = 0, removed = 0;
      var list = Array.isArray(keys) ? (keys.length > 8192 ? keys.slice(0, 8192) : keys) : []; /* deep-local-85 string; deep-local-98: huge key list allocated a count map per sample (programs ~240 legit) */
      /* deep-local-106: a huge cacheKey string was retained whole
       * in the seen map; real THREE cacheKeys are a few hundred
       * chars. Total stays keys.length either way. */
      list.forEach(function (k) { k = String(k).slice(0, 2048); now[k] = (now[k] || 0) + 1; });
      Object.keys(now).forEach(function (k) { added += Math.max(0, now[k] - (seen[k] || 0)); });
      Object.keys(seen).forEach(function (k) { removed += Math.max(0, seen[k] - (now[k] || 0)); });
      seen = now; total = list.length;
      /* deep-local-98: distinct sources grew both maps without
       * bound; past 64 sources fold into 'other'. */
      var srcKey = (bySource[source] != null || releasedBySource[source] != null ||
        Object.keys(bySource).length + Object.keys(releasedBySource).length < 64) ? source : 'other';
      if (added) bySource[srcKey] = (bySource[srcKey] || 0) + added;
      if (removed) releasedBySource[srcKey] = (releasedBySource[srcKey] || 0) + removed;
      if (added || removed) {
        jumps.push({ source: source, added: added, removed: removed, total: total });
        if (jumps.length > 24) jumps.shift();
      }
      return { source: source, added: added, removed: removed, total: total };
    }
    function report() {
      /* deep-local-106: Object.assign into {} lost a '__proto__'
       * source entirely (the assign hit the prototype setter) —
       * the deep-local-93 null-prototype maps were undone by the
       * copy. Define every key as an own property instead. */
      var copyCounts = function (src) {
        var out = {};
        Object.keys(src).forEach(function (k) {
          Object.defineProperty(out, k, { value: src[k], enumerable: true, writable: true, configurable: true });
        });
        return out;
      };
      return { total: total, programsBySource: copyCounts(bySource),
        releasedBySource: copyCounts(releasedBySource),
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
    var rawNow = opts.now || function () { return Date.now(); };
    /* deep-local-98: a NaN clock never expired the holder
     * (comparisons false) and heldMs read NaN — gate latched. */
    var nowFn = function () { var t; try { t = Number(rawNow()); } catch (e) { t = NaN; } return Number.isFinite(t) ? t : Date.now(); };
    /* deep-local-106: finite-huge (1e308) TTL/maxHold defeated the
     * deadlock escape exactly as Infinity did in deep-local-93 —
     * reproduced holding the gate after 10 simulated years. Cap
     * both at 1 h (6x the default max hold; no caller sets either,
     * the app takes the defaults). */
    var ttlMs = Number.isFinite(opts.ttlMs) && opts.ttlMs > 0 ? Math.min(3600000, opts.ttlMs) : 240000; /* deep-local-93: Infinity TTL/maxHold defeated the deadlock escape */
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
    var maxHoldMs = Number.isFinite(opts.maxHoldMs) && opts.maxHoldMs > 0 ? Math.min(3600000, opts.maxHoldMs) : 600000; /* deep-local-106 cap, see ttlMs */
    var holder = null, depth = 0, since = 0, startedAt = 0, expiries = 0;
    function expire() {
      if (holder && (nowFn() - since > ttlMs || nowFn() - startedAt > maxHoldMs)) {
        holder = null; depth = 0; expiries++;
      }
    }
    return {
      acquire: function (kind) {
        /* deep-local-85: acquire(null) set holder=null, so the next
         * acquire overlapped it — two heavy jobs, no holder named. */
        if (!kind) return false;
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
        /* deep-local-85: a heartbeat past maxHoldMs resurrected an
         * expired holder until the next expire() check. TTL-late
         * heartbeats still renew (live slow job); max hold does not. */
        if (nowFn() - startedAt > maxHoldMs) { expire(); return false; }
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
    /* Perf audit: counts are counts. Negative/fractional inputs
     * (a residency counter mid-teardown, a shed target below zero)
     * used to admit a fractional or negative number of tiles and
     * report negative committed residency, which downstream
     * slice(0, admit) reads as 'all but N' — the opposite of a
     * ceiling. Clamp every count to a non-negative integer. */
    /* deep-local-93: num(Infinity)=0 read infinite resident/
     * evictions as an empty system and admitted a full ceiling
     * on top. +Infinity is a huge count, capped; cap Infinity
     * is unknown, so the documented default ceiling applies. */
    /* deep-local-106: finite-huge counts (1e308 x3) summed to
     * committed=Infinity in the decision report; cap every count
     * at the same 1e9 the Infinity case already used. */
    var count = function (v) { return v === Infinity ? 1000000000 : Math.min(1000000000, Math.max(0, Math.floor(num(v)))); };
    var capCount0 = Math.floor(num(opts.cap, 112));
    var cap0 = capCount0 > 0 ? Math.min(capCount0, 100000) : 112;
    var ceiling0 = Number.isFinite(opts.residentTarget)
      ? Math.min(cap0, count(opts.residentTarget)) : cap0;
    var committed0 = count(opts.resident) + count(opts.loading) + count(opts.buildQueued);
    /* Polish23: on the constrained (mobile) profile ANY undrained
     * eviction backlog holds tile admission, not only at >=75%
     * committed — the old rule admitted new tile residency on top
     * of 1,436 queued evictions whenever committed happened to be
     * low, which is the anticipate-7 stack with a smaller tile
     * count. A heavy-window holder (capsule parse / destination
     * building / compile) likewise admits no tile loads: one
     * heavy load in flight. Desktop keeps the 75% rule. */
    /* maxq228c: ascent window admits no new tiles when severe
     * (published admission tileAdmission already 0; direct callers
     * reading only evictionPending get the same sequencing). */
    var adm228 = (root && root.__anticipateAdmission && typeof root.__anticipateAdmission === 'object')
      ? root.__anticipateAdmission : null;
    if (opts.constrained && (opts.ascentWindow || (adm228 && adm228.ascentWindow)) &&
        (opts.ascentSevere || (adm228 && adm228.ascentSevere) || (adm228 && adm228.tileAdmission === 0)))
      return { admit: 0, committed: committed0, ceiling: ceiling0, reason: 'ascent-window-maxq228' };
    if (opts.constrained && opts.heavyHolder)
      return { admit: 0, committed: committed0, ceiling: ceiling0,
        /* deep-local-106: Symbol holder threw on concat, a huge
         * holder string was copied into every decision. */
        reason: 'heavy-holder-' + String(opts.heavyHolder).slice(0, 64) };
    if (opts.constrained && count(opts.evictionPending) > 0)
      return { admit: 0, committed: committed0, ceiling: ceiling0,
        reason: 'eviction-drain-first' };
    var ceiling = ceiling0;
    var committed = committed0;
    var headroom = Math.max(0, ceiling - committed);
    var capCount = Number.isFinite(opts.admissionCap) ? count(opts.admissionCap) : Infinity;
    if (headroom <= 0)
      return { admit: 0, committed: committed, ceiling: ceiling, reason: 'committed-at-ceiling' };
    if (count(opts.evictionPending) > 0 && committed >= ceiling * 0.75)
      return { admit: 0, committed: committed, ceiling: ceiling, reason: 'eviction-drain-first' };
    return { admit: Math.min(headroom, capCount), committed: committed,
      ceiling: ceiling, reason: 'admit' };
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
    if (!opts.mobile && !opts.constrained) return { admit: true, reason: 'desktop-proven-route' }; /* deep-local-85: constrained weak-desktop direct callers bypassed every hold (runtime masked it by passing mobile:true) */
    if (priority <= 0) return { admit: true, reason: 'essential-exempt' };
    /* log227c fps/program deferral actually reaches the texture
     * queue: the runtime caller passes only priority/holder/
     * evictions, so read the watchdog-published admission/level
     * from root when opts omit them. Planet/idle/hires hold under
     * any deferral; approach (the body being approached) holds
     * only under fps collapse, so destination detail is delayed
     * in a collapse, never starved by ordinary pressure. */
    var adm227 = (opts.admission && typeof opts.admission === 'object') ? opts.admission :
      (root && root.__anticipateAdmission && typeof root.__anticipateAdmission === 'object'
        ? root.__anticipateAdmission : null);
    var level227 = opts.level || (root && root.__anticipateLevel) || null;
    var collapse227 = !!(opts.fpsCollapse || (adm227 && adm227.fpsCollapse) ||
      (Number.isFinite(opts.fps) && opts.fps > 0 && opts.fps < 10));
    var defer227 = collapse227 || !!(opts.deferHeavy || (adm227 && adm227.deferHeavy) ||
      level227 === 'critical');
    /* maxq228c: T-30..MAXQ holds approach too (destination detail
     * delayed past MAXQ, never cut); essential exempt as before.
     * Pad severe backlog: planet/idle/hires wait for drain. */
    if ((opts.ascentWindow || (adm227 && adm227.ascentWindow)) && priority >= 1)
      return { admit: false, reason: 'ascent-window-maxq228' };
    if (adm227 && adm227.drainBeforeIgnition && num(adm227.evictionPending) >= 500 && priority > 1)
      return { admit: false, reason: 'dispose-drain-first-maxq228' };
    if (defer227 && priority > 1)
      return { admit: false, reason: collapse227 ? 'fps-collapse-defer' : 'anticipation-defer-' + (level227 || 'defer') };
    if (collapse227 && priority === 1 && !(opts.holder === 'destination-building'))
      return { admit: false, reason: 'fps-collapse-defer' };
    if (opts.holder && !(opts.holder === 'destination-building' && priority === 1))
      return { admit: false, reason: 'heavy-holder-' + String(opts.holder).slice(0, 64) }; /* deep-local-106, as tileAdmissionDecision */
    if (opts.evictionPending === Infinity || num(opts.evictionPending) > 0) /* deep-local-93 */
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
    var rawRecord = opts.record || function () {};
    var record = function (kind, detail) { try { rawRecord(kind, detail); } catch (e) {} }; /* deep-local-85: throwing recorder broke begin/end callers */
    /* deep-local-93: plain {} made has('constructor') true at
     * birth, begin('__proto__') a no-op, and end('constructor')
     * poison totalMs with NaN forever. Map + finite clock. */
    var held = new Map();   // reason -> sinceMs
    var counts = new Map(), totalMs = 0, lastDurationMs = null;
    function nowSafe() { var t; try { t = Number(nowFn()); } catch (e) { t = NaN; }
      return Number.isFinite(t) ? t : Date.now(); }
    function reasons() { return Array.from(held.keys()); }
    function begin(reason, detail) {
      reason = String(reason || 'unknown').slice(0, 64); /* deep-local-98 */
      if (held.has(reason)) return false;
      held.set(reason, nowSafe());
      /* deep-local-101: counts is retained for the session, so
       * distinct reasons grew it without bound (held itself is
       * exact — every reason must end — but the tally need not
       * be). Past 64 distinct reasons fold into 'other', the
       * program-ledger rule; production reasons are ~6 fixed. */
      var countKey = (counts.has(reason) || counts.size < 64) ? reason : 'other';
      counts.set(countKey, (counts.get(countKey) || 0) + 1);
      record('interruption', Object.assign({ state: 'begin', reason: reason,
        held: reasons() }, detail || {}));
      return true;
    }
    function end(reason, detail) {
      reason = String(reason || 'unknown').slice(0, 64);
      if (!held.has(reason)) return null;
      /* deep-local-106: a finite-huge clock jump made durationMs
       * and totalMs Infinity forever. A week is far past any real
       * hidden/context-lost interruption; sane durations exact. */
      var durationMs = Math.min(604800000, Math.max(0, Math.round(nowSafe() - held.get(reason))));
      held.delete(reason);
      totalMs += durationMs;
      lastDurationMs = durationMs;
      record('interruption', Object.assign({ state: 'end', reason: reason,
        durationMs: durationMs, held: reasons() }, detail || {}));
      return durationMs;
    }
    return {
      begin: begin, end: end,
      /* deep-local-101: active() runs per animate frame and per
       * promotion check; reasons() allocated an array each call. */
      active: function () { return held.size > 0; },
      has: function (reason) { return held.has(String(reason || 'unknown').slice(0, 64)); },
      reasons: reasons,
      report: function () {
        return { held: reasons(), counts: Object.fromEntries(counts),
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
    var rawNow = opts.now || function () {
      return typeof performance !== 'undefined' ? performance.now() : Date.now();
    };
    var nowFn = function () { var t; try { t = Number(rawNow()); } catch (e) { t = NaN; } return Number.isFinite(t) ? t : Date.now(); }; /* deep-local-98: NaN clock defeated retry spacing */
    var retryMs = Math.min(3600000, Math.max(1000, num(opts.retryMs, 30000)));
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
        /* deep-local-106: a throwing addEventListener inside the
         * fulfilment handler was an unhandled rejection (the
         * rejection handler does not catch fulfilment throws). */
        try {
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
        } catch (e) { /* listener is advisory; sync() re-checks released */ }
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
      if (reason) lastReason = String(reason).slice(0, 64); /* deep-local-98 */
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

  /* deep-local-81: flight policy in universe-anticipate-flight.js
   * (Simulation only; callers @world:simulation-marked). */
  var api = {
    LEVELS: LEVELS,
    destinationActivationBudget: destinationActivationBudget,
    createBudgetQueue: createBudgetQueue, runStaged: runStaged,
    stagedQueueReport: stagedQueueReport,
    createTimeSlicer: createTimeSlicer, runChunked: runChunked,
    createExactCache: createExactCache, createProgramLedger: createProgramLedger,
    createHeavyWindow: createHeavyWindow,
    MAX_FRAME_CREDIT_MS: MAX_FRAME_CREDIT_MS, frameCredit: frameCredit,
    createInterruptionGuard: createInterruptionGuard,
    createWakeLockGuard: createWakeLockGuard,
    tileAdmissionDecision: tileAdmissionDecision, heavyAdmissionDecision: heavyAdmissionDecision,
    _registerFlight: function (factory) { Object.assign(api, factory({ LEVELS: LEVELS, num: num })); return api; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.UniverseAnticipate = api;
  /* Node: auto-load sibling augment for full API (guidance pattern). */
  if (typeof require === 'function' && typeof module !== 'undefined' && module.exports !== undefined) { try { require('./universe-anticipate-flight.js'); } catch (e) { if (!e || e.code !== 'MODULE_NOT_FOUND') throw e; } }
})(typeof window === 'undefined' ? globalThis : window);
