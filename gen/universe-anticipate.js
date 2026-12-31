

































(function (root) {
  'use strict';

  var LEVELS = ['calm', 'watch', 'pressure', 'critical'];




  function num(v, d) { var n; try { n = Number(v); } catch (e) { n = NaN; } return Number.isFinite(n) ? n : (d || 0); }
























  function destinationActivationBudget(opts) {
    opts = opts || {};
    if (!opts.mobile && !opts.constrained)
      return { staged: false, newBodiesPerFrame: Infinity, maxNewProgramsPerFrame: Infinity, detailFrame: 1, atmosphereFrame: 1 };





    var adm227 = (opts.admission && typeof opts.admission === 'object') ? opts.admission :
      (root && root.__anticipateAdmission && typeof root.__anticipateAdmission === 'object'
        ? root.__anticipateAdmission : null);
    var defer227 = !!(opts.ascentWindow || (adm227 && adm227.ascentWindow) ||
      opts.deferNewCompiles || opts.fpsCollapse ||
      (Number.isFinite(opts.fps) && opts.fps > 0 && opts.fps < 10) ||
      (Number.isFinite(opts.programs) && opts.programs >= 240) ||
      (adm227 && (adm227.deferNewCompiles || adm227.fpsCollapse || adm227.programBurst)));
    if (defer227)
      return { staged: true, newBodiesPerFrame: 1, maxNewProgramsPerFrame: 1,
        detailFrame: 3, atmosphereFrame: 4, deferNewCompiles: true };







    if (opts.prebuilt)
      return { staged: true, newBodiesPerFrame: 1, maxNewProgramsPerFrame: 2, detailFrame: 1, atmosphereFrame: 1 };
    return { staged: true, newBodiesPerFrame: 1, maxNewProgramsPerFrame: 2, detailFrame: 2, atmosphereFrame: 3 };
  }








  var drainBoostHolder = null;
  function createBudgetQueue(opts) {
    opts = opts || {};
    var label = opts.label || 'budget-queue';


    var maxItems = Number.isFinite(opts.maxItems) && opts.maxItems > 0 ? Math.min(4096, Math.max(1, Math.floor(opts.maxItems))) : 48;
    var maxMs = Number.isFinite(opts.maxMs) && opts.maxMs > 0 ? Math.min(1000, opts.maxMs) : 4;
    var schedule = opts.schedule || null;
    var rawRecord = opts.record || function () {};


    var record = function (kind, detail) { try { rawRecord(kind, detail); } catch (e) {} };



    var rawNow = opts.now || function () { return Date.now(); };
    var nowFn = function () { var t; try { t = Number(rawNow()); } catch (e) { t = NaN; } return t;   };
    var jobs = [], head = 0, keys = new Map(), scheduled = false;




    var stats = { enqueued: 0, deduped: 0, ran: 0, cancelled: 0, errors: 0, pumps: 0, maxPumpItems: 0 };
    var lastPumpMode228 = 'normal', lastPumpBudget228 = null;
    function size() { return jobs.length - head; }
    function report() {
      return { label: label, queued: size(), enqueued: stats.enqueued,
        deduped: stats.deduped, ran: stats.ran, cancelled: stats.cancelled,
        errors: stats.errors,
        pumps: stats.pumps, maxPumpItems: stats.maxPumpItems, maxItems: maxItems,
        pumpMode: lastPumpMode228, pumpBudget: lastPumpBudget228 };
    }
    function arm() {
      if (!schedule || scheduled || !size()) return;
      scheduled = true;
      try { schedule(function () { scheduled = false; pump(); }); }
      catch (e) {

        scheduled = false;
        if (typeof setTimeout === 'function') {
          scheduled = true;
          setTimeout(function () { scheduled = false; pump(); }, 16);
        }
      }
    }
    function enqueue(key, run, stillWanted) {
      if (key != null && keys.has(key)) { stats.deduped++; return false; }




      if (size() >= 16384) return false;
      var job = { key: key, run: run, stillWanted: stillWanted || null };
      jobs.push(job);
      if (key != null) keys.set(key, job);
      stats.enqueued++;
      arm();
      return true;
    }
    function enqueueBatch(items) {


      if (!Array.isArray(items)) return 0;
      var added = 0;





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
        return { items: maxItems, ms: maxMs, mode: 'pad-drain-queued' };
      }
      if (drainBoostHolder === api228) drainBoostHolder = null;
      return { items: maxItems, ms: maxMs, mode: 'normal' };
    }
    function pumpBounded() {
      var budget228 = pumpBudget228();
      lastPumpMode228 = budget228.mode; lastPumpBudget228 = budget228;
      var started = nowFn(), ran = 0, processed = 0, cancelledHere = 0;
      stats.pumps++;











      while (size() && processed < budget228.items) {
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
      if (!size() && drainBoostHolder === api228) drainBoostHolder = null;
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













































  var stagedQueue = [], stagedActive = false;
  var STAGED_MAX_QUEUED = 8;
  var stagedStats = { queuedAdmitted: 0, shed: 0, shedIncoming: 0,
    shedQueued: 0, essentialOverflow: 0, essentialShed: 0, lastShed: null };
  function stagedQueueReport() {
    return { active: stagedActive, queued: stagedQueue.length,
      maxQueued: STAGED_MAX_QUEUED,
      maxEssentialQueued: STAGED_MAX_QUEUED * 4,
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
    if (entry.essential && incoming) stagedStats.essentialShed++;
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


    if (!Array.isArray(steps)) steps = [];

    if (opts.staged && stagedActive) {
      var qLabel = opts.label || 'staged';
      var qPriority = 10, qEssential = false, qCap = STAGED_MAX_QUEUED;
      var qHardCap = STAGED_MAX_QUEUED * 4;
      try {
        if (Number.isFinite(opts.priority)) qPriority = opts.priority;
        qEssential = opts.essential === true || qPriority <= 0 ||
          qLabel === 'gate-to-pad';
        if (Number.isFinite(opts.maxQueued) && opts.maxQueued >= 1)
          qCap = Math.min(1024, Math.floor(opts.maxQueued));
        qHardCap = qCap * 4;
        if (Number.isFinite(opts.maxEssentialQueued) && opts.maxEssentialQueued >= 1)
          qHardCap = Math.min(4096, Math.floor(opts.maxEssentialQueued));
        if (qHardCap < qCap) qHardCap = qCap;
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


          shedStaged(entry, 'essential-queue-cap', true);
          return handle;
        }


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
        if (next) { try { next.start(); } catch (e) {   } }
      }
    }





    function abort() { if (!done) { done = true; outcome = 'aborted'; try { if (opts.onAbort) opts.onAbort(); } catch (e) {} finish(); } }
    function complete() { if (!done) { done = true; outcome = 'done'; try { if (opts.onDone) opts.onDone(); } catch (e) {} finish(); } }
    function run() {
      if (done) return;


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



      try { if (step.run() === false) { abort(); return; } }
      catch (e) { record('anticipation-stage-error', { label: label, step: step.name, error: String(e && e.message || e) }); abort(); return; }
      if (i < steps.length) {




        if (!staged && i % 256 === 0) {
          try { schedule(run); } catch (e) { abort(); }
        } else if (staged) {

          try { schedule(run); } catch (e) { abort(); }
        } else run();
      }
      else complete();
    }
    run();
    return { staged: staged, shed: false, reason: null, error: null,
      get done() { return done; }, get outcome() { return outcome; } };
  }








  function createTimeSlicer(opts) {
    opts = opts || {};
    var budgetMs = Number.isFinite(opts.budgetMs) && opts.budgetMs > 0 ? Math.min(1000, opts.budgetMs) : 8;


    var rawNow = opts.now || function () { return Date.now(); };
    var nowFn = function () { var t; try { t = Number(rawNow()); } catch (e) { t = NaN; } return t;   };
    var startedAt = 0, slices = 0, yields = 0, maxSliceMs = 0;
    return {


      setBudgetMs: function (ms) { if (Number.isFinite(ms) && ms > 0) budgetMs = Math.min(1000, Math.max(1, ms)); return budgetMs; },
      begin: function () { var t = Number(nowFn()); startedAt = Number.isFinite(t) ? t : Date.now(); slices++; },
      shouldYield: function (stepsDone) {
        if (!stepsDone) return false;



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






  function runChunked(total, chunkSize, fn, yieldFn) {





    var n = Math.floor(Number(total));
    if (!Number.isFinite(n) || n <= 0)
      return Promise.resolve({ total: 0, chunks: 0 });


    var size = Number.isFinite(chunkSize) && chunkSize > 0 ? Math.floor(chunkSize) : 8192;
    if (!(size > 0)) size = 8192;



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





  function createExactCache(opts) {
    opts = opts || {};
    var cap = Number.isFinite(opts.cap) && opts.cap >= 1 ? Math.min(65536, Math.floor(opts.cap)) : 512;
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
        if (typeof compute !== 'function') return null;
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











  function createProgramLedger() {

    var seen = Object.create(null), bySource = Object.create(null), releasedBySource = Object.create(null), total = 0, jumps = [];
    function sample(source, keys) {
      source = String(source || 'render').slice(0, 64);





      var now = Object.create(null), added = 0, removed = 0;
      var list = Array.isArray(keys) ? (keys.length > 8192 ? keys.slice(0, 8192) : keys) : [];



      list.forEach(function (k) { k = String(k).slice(0, 2048); now[k] = (now[k] || 0) + 1; });
      Object.keys(now).forEach(function (k) { added += Math.max(0, now[k] - (seen[k] || 0)); });
      Object.keys(seen).forEach(function (k) { removed += Math.max(0, seen[k] - (now[k] || 0)); });
      seen = now; total = list.length;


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







  function createHeavyWindow(opts) {
    opts = opts || {};
    var rawNow = opts.now || function () { return Date.now(); };


    var nowFn = function () { var t; try { t = Number(rawNow()); } catch (e) { t = NaN; } return Number.isFinite(t) ? t : Date.now(); };





    var ttlMs = Number.isFinite(opts.ttlMs) && opts.ttlMs > 0 ? Math.min(3600000, opts.ttlMs) : 240000;











    var maxHoldMs = Number.isFinite(opts.maxHoldMs) && opts.maxHoldMs > 0 ? Math.min(3600000, opts.maxHoldMs) : 600000;
    var holder = null, depth = 0, since = 0, startedAt = 0, expiries = 0;
    function expire() {
      if (holder && (nowFn() - since > ttlMs || nowFn() - startedAt > maxHoldMs)) {
        holder = null; depth = 0; expiries++;
      }
    }
    return {
      acquire: function (kind) {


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





      touch: function (kind) {
        if (holder !== kind) return false;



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















  function tileAdmissionDecision(opts) {
    opts = opts || {};













    var count = function (v) { return v === Infinity ? 1000000000 : Math.min(1000000000, Math.max(0, Math.floor(num(v)))); };
    var capCount0 = Math.floor(num(opts.cap, 112));
    var cap0 = capCount0 > 0 ? Math.min(capCount0, 100000) : 112;
    var ceiling0 = Number.isFinite(opts.residentTarget)
      ? Math.min(cap0, count(opts.residentTarget)) : cap0;
    var committed0 = count(opts.resident) + count(opts.loading) + count(opts.buildQueued);











    var adm228 = (root && root.__anticipateAdmission && typeof root.__anticipateAdmission === 'object')
      ? root.__anticipateAdmission : null;
    if (opts.constrained && (opts.ascentWindow || (adm228 && adm228.ascentWindow)) &&
        (opts.ascentSevere || (adm228 && adm228.ascentSevere) || (adm228 && adm228.tileAdmission === 0)))
      return { admit: 0, committed: committed0, ceiling: ceiling0, reason: 'ascent-window-maxq228' };
    if (opts.constrained && opts.heavyHolder)
      return { admit: 0, committed: committed0, ceiling: ceiling0,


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



















  function heavyAdmissionDecision(opts) {
    opts = opts || {};
    var priority = num(opts.priority, 30);
    if (!opts.mobile && !opts.constrained) return { admit: true, reason: 'desktop-proven-route' };
    if (priority <= 0) return { admit: true, reason: 'essential-exempt' };







    var adm227 = (opts.admission && typeof opts.admission === 'object') ? opts.admission :
      (root && root.__anticipateAdmission && typeof root.__anticipateAdmission === 'object'
        ? root.__anticipateAdmission : null);
    var level227 = opts.level || (root && root.__anticipateLevel) || null;
    var collapse227 = !!(opts.fpsCollapse || (adm227 && adm227.fpsCollapse) ||
      (Number.isFinite(opts.fps) && opts.fps > 0 && opts.fps < 10));
    var defer227 = collapse227 || !!(opts.deferHeavy || (adm227 && adm227.deferHeavy) ||
      level227 === 'critical');



    if ((opts.ascentWindow || (adm227 && adm227.ascentWindow)) && priority >= 1)
      return { admit: false, reason: 'ascent-window-maxq228' };
    if (adm227 && adm227.drainBeforeIgnition && num(adm227.evictionPending) >= 500 && priority > 1)
      return { admit: false, reason: 'dispose-drain-first-maxq228' };
    if (defer227 && priority > 1)
      return { admit: false, reason: collapse227 ? 'fps-collapse-defer' : 'anticipation-defer-' + (level227 || 'defer') };
    if (collapse227 && priority === 1 && !(opts.holder === 'destination-building'))
      return { admit: false, reason: 'fps-collapse-defer' };
    if (opts.holder && !(opts.holder === 'destination-building' && priority === 1))
      return { admit: false, reason: 'heavy-holder-' + String(opts.holder).slice(0, 64) };
    if (opts.evictionPending === Infinity || num(opts.evictionPending) > 0)
      return { admit: false, reason: 'eviction-drain-first' };
    return { admit: true, reason: 'admit' };
  }






  var MAX_FRAME_CREDIT_MS = 100;
  function frameCredit(gapMs) {
    var gap = Number(gapMs);
    if (!Number.isFinite(gap) || gap < 0) gap = 0;
    var credit = Math.min(gap, MAX_FRAME_CREDIT_MS);
    return { gapMs: gap, creditMs: credit, discardedMs: gap - credit,


      notableGap: gap > 1000 };
  }



  function createInterruptionGuard(opts) {
    opts = opts || {};
    var nowFn = opts.now || function () {
      return typeof performance !== 'undefined' ? performance.now() : Date.now();
    };
    var rawRecord = opts.record || function () {};
    var record = function (kind, detail) { try { rawRecord(kind, detail); } catch (e) {} };



    var held = new Map();
    var counts = new Map(), totalMs = 0, lastDurationMs = null;
    function nowSafe() { var t; try { t = Number(nowFn()); } catch (e) { t = NaN; }
      return Number.isFinite(t) ? t : Date.now(); }
    function reasons() { return Array.from(held.keys()); }
    function begin(reason, detail) {
      reason = String(reason || 'unknown').slice(0, 64);
      if (held.has(reason)) return false;
      held.set(reason, nowSafe());





      var countKey = (counts.has(reason) || counts.size < 64) ? reason : 'other';
      counts.set(countKey, (counts.get(countKey) || 0) + 1);
      record('interruption', Object.assign({ state: 'begin', reason: reason,
        held: reasons() }, detail || {}));
      return true;
    }
    function end(reason, detail) {
      reason = String(reason || 'unknown').slice(0, 64);
      if (!held.has(reason)) return null;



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


      active: function () { return held.size > 0; },
      has: function (reason) { return held.has(String(reason || 'unknown').slice(0, 64)); },
      reasons: reasons,
      report: function () {
        return { held: reasons(), counts: Object.fromEntries(counts),
          totalMs: totalMs, lastDurationMs: lastDurationMs };
      }
    };
  }











  function createWakeLockGuard(opts) {
    opts = opts || {};
    var nav = opts.navigator || null;
    var doc = opts.document || null;
    var record = opts.record || function () {};
    var rawNow = opts.now || function () {
      return typeof performance !== 'undefined' ? performance.now() : Date.now();
    };
    var nowFn = function () { var t; try { t = Number(rawNow()); } catch (e) { t = NaN; } return Number.isFinite(t) ? t : Date.now(); };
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
      } catch (e) {   }
    }
    function dropSentinel(s, countAs) {
      if (sentinel === s) sentinel = null;
      if (countAs === 'release') releases++;
      try {
        var p = s && s.release && s.release();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (e) {   }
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



        try {
        if (typeof s.addEventListener === 'function') {
          s.addEventListener('release', function () {


            if (sentinel !== s) return;
            sentinel = null;
            systemReleases++;
            safeRecord('system-released');
          });
        }
        } catch (e) {   }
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
      if (reason) lastReason = String(reason).slice(0, 64);
      if (!supported) {
        if (want && !unsupportedRecorded) {
          unsupportedRecorded = true;
          safeRecord('unsupported');
        }
        return false;
      }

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

  if (typeof require === 'function' && typeof module !== 'undefined' && module.exports !== undefined) { try { require('./universe-anticipate-flight.js'); } catch (e) { if (!e || e.code !== 'MODULE_NOT_FOUND') throw e; } }
})(typeof window === 'undefined' ? globalThis : window);
