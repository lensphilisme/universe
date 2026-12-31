/* universe-flight-recorder.js — one rolling diagnostic log per session.
 *
 * Owner request (2026-12-12): after the iPhone 12 mini kept crashing
 * when dragging closer at the pad, he asked for "a log or something
 * that tells what cause the crash so you can see it live for each
 * simulation.. like just one file that rewrite on each simulation".
 *
 * Design: exactly one localStorage record PER WORLD
 * (deep-local-89 tranche A: universe.flightRecorder.v1.simulation /
 * .observation). Each entry overwrites the current session in its
 * own world's record only — entering Observation can no longer
 * destroy the Simulation flight log the owner needs after a crash,
 * and vice versa. The pre-split shared record is read once, only
 * when the world's own record is absent, and only sessions whose
 * recorded mode matches that world are adopted (migration); the
 * legacy record is left in place for the other world to adopt its
 * own session from, and is never written again.
 * The record is flushed continuously (throttled, and immediately on
 * key events), so it survives an iOS tab jetsam: iOS kills the tab
 * without a JS error, so the log's value is the last recorded state —
 * phase, camera, residency, queue, frame times — in the seconds
 * before the kill. Cause is inferred from that final state; the log
 * says so plainly in its header.
 *
 * A session that ends cleanly (pagehide, tab hidden, explicit exit)
 * is marked clean. On the next load, a previous session that did NOT
 * exit cleanly is surfaced in-page ("Last session ended
 * unexpectedly") with View / Copy / Download, so the owner can paste
 * the one file to Muse. The previous unclean session is kept inside
 * the same single record until dismissed, so starting a new session
 * never destroys the evidence before it can be copied.
 *
 * No external posting. No personal data: device strings only as the
 * browser reports them (UA, deviceMemory, DPR, viewport, renderer),
 * no identifiers, sensitive-looking keys stripped from event data.
 *
 * Overhead discipline: bounded ring buffer (events + bytes), event
 * rate cap with drop accounting, no per-frame string building (frame
 * times are numbers in a fixed ring, summarised on snapshot), one
 * throttled localStorage write, provider snapshots at 0.5 Hz.
 */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseFlightRecorder = api.recorder;
  if (root) root.UniverseFlightRecorderCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  var STORAGE_KEY = 'universe.flightRecorder.v1'; /* legacy shared key: read-only migration source, never written */
  function storageKeyFor(world) {
    return (world === 'simulation' || world === 'observation')
      ? STORAGE_KEY + '.' + world : null;
  }
  var MAX_EVENTS = 500;
  var MAX_BYTES = 200 * 1024;
  var FLUSH_MS = 3000; /* batch207 */
  var SNAPSHOT_MS = 2000;
  var SNAPSHOT_EVENT_MS = 5000;
  var EVENT_RATE_PER_SEC = 40;
  var CRITICAL = { session: 1, gate: 1, error: 1, context: 1, mode: 1, exit: 1, resume: 1, visibility: 1, interruption: 1, 'clock-gap': 1 };
  /* deep-local-71: critical flushes coalesce over 500 ms (a burst of
   * stage/mode/gate events no longer rewrites up to 200 KB to
   * localStorage per event); error/context/exit always flush now. */
  var CRITICAL_FLUSH_MS = 500;
  var IMMEDIATE_FLUSH = { error: 1, context: 1, exit: 1 };
  var SENSITIVE_KEY = /token|password|passwd|secret|cookie|authorization|email|session_?id|user_?id|account/i;

  /*194 extraction: sanitize kept only the first 40 keys of every
     object. Provider residency is 6 renderer fields + ~46 census
     fields, so residencyTotalMiBEstimate, the 193 wider total +
     censusWider193 breakdown, censusAgeMs, textureFormats191 and
     cpuReleased191 (keys 41+) were silently dropped from lastState
     and the owner log — the gate read age null forever and called
     every census stale, and wider residency was unextractable.
     Critical residency keys now survive the cap wherever they sit;
     every other object keeps the exact 40-key bound. */
  var KEEP_KEY_194 = /^(residencyTotalMiBEstimate|residencyWiderTotalMiBEstimate|censusWider193|censusAgeMs|censusSeq194|censusDeferred|censusPartial|censusStale227|censusNodes|censusRoots|referencedTextures|textureMiBEstimate|geometryMiBEstimate|cpuImageMiBEstimate|textureMiBBySize|textureFormats191|cpuReleased191|procedural192|rgbaIdentity192)$/;
  /* log227c: provider state has >40 top-level keys and
   * anticipation/warmup/programs/fps are assigned late — the
   * 40-key cap silently dropped them from lastState, so snapshot
   * summaries read anticipation/warmup as absent exactly in the
   * critical logs that needed them. Critical keys survive the
   * cap wherever they sit, same rule as KEEP_KEY_194. */
  /* root291: guidance.detail291 carries ~60 exact Moon fields;
   the 40-key cap dropped lunar/TEI/burn-latch keys (they sit
   last) and depth 3 turned lastBurn into '[depth]' — the same
   root305: lunarCirc* degraded-capture keys (root304 guidance
   detail291) added to the whitelist so they survive the cap too.
   blindness class as residency194. Detail keys survive the cap
   and the guidance subtree gets the residency depth. */
  var KEEP_KEY_291 = /^(detail291|availDvMps|burning|burnPhase|burnCount|activeBurn|lastBurn|usAttached|usFuelKg|usUsedDvMps|tliIgnitionPlaneDeg|tliIgnitionLeadDeg|directTli|directLeadDeg|directLeadTargetDeg|directFinal|directFinalBurnedMps|directFinalFailedS|tliWaitWarning|parkingPeriAltKm|parkingApoAltKm|earthPeriAltKm|earthApoAltKm|earthPeriodH|moonPeriAltKm|moonApoAltKm|missionPeriBody|predMissKm|predMissStaleKm|predMissAsOfS|predMissAsOfPhase|predCaptureAvailMps|predPeriluneAltKm|phaseAdjustOrbits|phasingSinceS|phasingWarning|corrTotalDvMps|lastCorrDvMps|corrBaseMissKm|capturePeriAltKm|captureApoAltKm|captureIncDeg|captureDvMps|teiNeedMps|teiMarginMps|lunarTarget|lunarCompleted|lunarRemaining|lunarPeriodH|lunarPeriAltKm|lunarApoAltKm|lunarAltKm|lunarSpeedKmh|lunarPeriSpeedKmh|lunarApoSpeedKmh|lunarMaintBurnedMps|lunarCircTargetKm|lunarCircDegraded|lunarCircPeriAltKm|lunarCircApoAltKm|lunarCircMarginMps|lunarCircTeiNeedMps|returnArmedBy|retWaitSinceS|teiArmedS|teiDvMps|teiBurnedMps|retMaintBurnedMps|bestPerigeeKm|reservePerigeeKm|entryGammaDeg|corrBurnedMps|earthAltKm|planeAsOfPhase)$/;
  var KEEP_KEY_227 = /^(phase|warp|warpEffective228|launchT|paused|fps|programs|programsBySource|anticipation|warmup|residency|queue|lod|restore|evictionPending|earthTiles|guidance|mission|camera|heavyWindow|destinationPrecompile|gpuRelease|programAudit|flight290|governor|viewSwitch)$/; /* sep229d warpEffective228 */ /* maxq228c gpuRelease/programAudit late keys were cap-dropped */ /* root290 flight290/governor/viewSwitch survive cap */
  function sanitize(value, depth, deep194) {
    depth = depth || 0;
    if (value === null || value === undefined) return null;
    var t = typeof value;
    if (t === 'number') return Number.isFinite(value) ? Math.round(value * 1000) / 1000 : null;
    if (t === 'boolean') return value;
    if (t === 'string') return value.slice(0, 300);
    /*194: residency subtree gets two extra levels so
       censusWider193.defer193 and textureFormats191 entries are
       values, not '[depth]'; every other subtree keeps depth 3. */
    if (depth >= (deep194 ? 5 : 3)) return '[depth]';
    if (Array.isArray(value)) return value.slice(0, 20).map(function (v) { return sanitize(v, depth + 1, deep194); });
    if (t === 'object') {
      var out = {}, allKeys = Object.keys(value), keys = allKeys.slice(0, 40);
      for (var ki = 40; ki < allKeys.length; ki++)
        if (KEEP_KEY_194.test(allKeys[ki]) || KEEP_KEY_227.test(allKeys[ki]) || KEEP_KEY_291.test(allKeys[ki])) keys.push(allKeys[ki]); /*194 + log227c + root291*/
      for (var i = 0; i < keys.length; i++) {
        if (SENSITIVE_KEY.test(keys[i])) continue;
        try { out[keys[i]] = sanitize(value[keys[i]], depth + 1, deep194 || keys[i] === 'residency' || keys[i] === 'guidance'); /* root291 guidance depth for detail291.lastBurn */ } catch (e) { out[keys[i]] = '[unreadable]'; }
      }
      return out;
    }
    return String(value).slice(0, 120);
  }


  /* deep-local-55: derived attribution/feasibility/peaks. The provider
     (app.js, not edited here) already reports guidance.usedDvMps,
     mission.periKm/apoKm, residency census + programs every snapshot;
     the recorder now attributes dv deltas and periapsis extremes to
     the guidance phase that produced them instead of leaving Muse to
     diff full snapshots by hand. TEI/capture fields are recorded only
     when the provider state actually carries them (guidance/mission/
     ret, incl. physics _teiDv/_retDiag/_retBest/_retIncDeg names) —
     absent state stays absent, never estimated. */
  function num(v) { return (typeof v === 'number' && Number.isFinite(v)) ? Math.round(v * 10) / 10 : null; }
  function pickNum(obj, keys) {
    if (!obj || typeof obj !== 'object') return null;
    for (var i = 0; i < keys.length; i++) { var v = num(obj[keys[i]]); if (v !== null) return v; }
    return null;
  }
  function feasibilityFrom(state) {
    if (!state || typeof state !== 'object') return null;
    var g = state.guidance || {}, m = state.mission || {}, ret = m.ret || {};
    var srcs = [state.feasibility, g.tei, g.capture, g, g._retDiag, g._retBest, m, ret, state];
    function pick(keys) {
      for (var i = 0; i < srcs.length; i++) { var v = pickNum(srcs[i], keys); if (v !== null) return v; }
      return null;
    }
    var out = {
      teiDvMps: pick(['teiDvMps', '_teiDv', 'teiDv']),
      availDvMps: pick(['availDvMps', 'availDv', 'availableDvMps']),
      captureDvMps: pick(['captureDvMps']) !== null ? pick(['captureDvMps']) : pickNum(g.detail291 || {}, ['captureDvMps']), /* root291 */
      captureIncDeg: pick(['captureIncDeg', '_retIncDeg', 'retIncDeg']),
      bestPerigeeKm: pick(['bestPerigeeKm']),
      reservePerigeeKm: pick(['reservePerigeeKm']),
      entryGammaDeg: pick(['entryGammaDeg', 'gammaDeg'])
    };
    var any = Object.keys(out).some(function (k) { return out[k] !== null; });
    if (!any) return null;
    out.marginMps = (out.teiDvMps !== null && out.availDvMps !== null)
      ? Math.round((out.availDvMps - out.teiDvMps) * 10) / 10 : null;
    out.feasible = out.marginMps !== null ? out.marginMps >= 0 : null;
    return out;
  }
  /* Tight snapshot summary: the 5 s snapshot EVENT carries only these
     key parts (full state stays in lastState for the final seconds).
     Full snapshots every 5 s evicted real events from the byte cap. */
  /* log227c census validity, same rules as anticipation signals:
   * partial/deferred/stale/missing-zero residency is unknown, not
   * a fresh empty system; values without age/seq are 'unaged'. */
  function censusValidityFrom(r) {
    r = (r && typeof r === 'object') ? r : {};
    var total = pickNum(r, ['residencyTotalMiBEstimate', 'totalMiBEstimate', 'totalMiB']);
    var tex = pickNum(r, ['textureMiBEstimate', 'textureMiB']);
    var age = num(r.censusAgeMs);
    if (r.censusPartial) return 'partial';
    if (r.censusStale227) return 'stale';
    if (r.censusDeferred) return 'deferred';
    if (age !== null && age > 30000) return 'stale';
    if ((total === null || total === 0) && (tex === null || tex === 0) && age === null) return 'missing-zero';
    if (age === null && num(r.censusSeq194) === null && num(r.censusSeq) === null) return 'unaged';
    return 'fresh';
  }
  function summarizeState(state) {
    if (!state || typeof state !== 'object') return {};
    var g = state.guidance || {}, m = state.mission || {}, r = state.residency || {}, c = state.camera || {};
    var out = { phase: state.phase || null, warp: num(state.warp), paused: !!state.paused,
      camera: { mode: c.mode || null, capsuleDistanceM: num(c.capsuleDistanceM), padDistanceM: num(c.padDistanceM),
        viewDistM: num(c.viewDistM), /*root281 whole-flight*/
        sep281: (c.sep281 && typeof c.sep281 === 'object') ? { kind: c.sep281.blendKind || null,
          mult: num(c.sep281.mult), effDistM: num(c.sep281.effDistM), chosenDistM: num(c.sep281.chosenDistM),
          lagM: num(c.sep281.lagM), residM: num(c.sep281.residM), otherRadius: num(c.sep281.otherRadius) } : null,
        capsuleNDC281: Array.isArray(c.capsuleNDC281) ? c.capsuleNDC281.slice(0,3).map(num) : null,
        stageGapM281: num(c.stageGapM281),
        /* deep-local-155 one metre frame: frameAudit.ok=false means a
           root scale drifted from identity (the deleted eye-relative
           unit contract must never reappear as a root scale) */
        unitFrame: c.frame || null,
        frameAudit: (c.frameAudit && typeof c.frameAudit === 'object') ? {
          ok: c.frameAudit.ok === true ? true : (c.frameAudit.ok === false ? false : null),
          rangeKm: num(c.frameAudit.rangeKm),
          rootScale: num(c.frameAudit.rootScale),
          starScale: num(c.frameAudit.starScale) } : null },
      residency: { totalMiB: pickNum(r, ['residencyTotalMiBEstimate', 'totalMiBEstimate']),
        widerTotalMiB: num(r.residencyWiderTotalMiBEstimate), /*194 wider census in snapshot events*/
        censusAgeMs: num(r.censusAgeMs), censusSeq: num(r.censusSeq194),
        censusDeferred: r.censusDeferred ? true : null, censusPartial: r.censusPartial ? true : null,
        censusValidity: (function (v) { return (v === 'fresh' || v === 'unaged') ? null : v; })(censusValidityFrom(r)), /* log227c explicit when unusable; null = usable (fresh/unaged), CENSUS line always explicit; keeps snapshot events tight */
        textureMiB: pickNum(r, ['textureMiBEstimate', 'textureMiB']), geometryMiB: pickNum(r, ['geometryMiBEstimate', 'geometryMiB']), /* sep229d */
        textures: num(r.textures), geometries: num(r.geometries), jsHeapMiB: num(r.jsHeapMiB),
        drawCalls: num(r.drawCalls) },
      programs: num(state.programs), fps: num(state.fps),
      /* root282 programs315/378: burst attribution in snapshot events,
         not only lastState (owner logs showed snapshot-unattributed) */
      programsTop282: (state.programsBySource && state.programsBySource.programsBySource)
        ? Object.keys(state.programsBySource.programsBySource)
            .map(function(k){return [String(k).slice(0,32), num(state.programsBySource.programsBySource[k])];})
            .filter(function(e){return e[1] !== null;})
            .sort(function(a,b){return b[1]-a[1];}).slice(0,4) : null,
      programsLastJump282: (state.programsBySource && state.programsBySource.lastJump)
        ? { source: String(state.programsBySource.lastJump.source||'').slice(0,32),
            added: num(state.programsBySource.lastJump.added),
            removed: num(state.programsBySource.lastJump.removed),
            total: num(state.programsBySource.lastJump.total) } : null,
      evictionPending: num(state.evictionPending),
      queue: state.queue ? { running: num(state.queue.running), queued: num(state.queue.queued) } : null,
      frame: state.frame || null };
    if (state.guidance) out.guidance = { phase: g.phase || null, usedDvMps: pickNum(g, ['usedDvMps', 'usedDeltaVMps']),
      elapsedS: num(g.elapsedS), /* sep229d phase/splash timing */
      fuelKg: num(g.fuelKg), apoAltKm: num(g.apoAltKm), planeDeg: num(g.planeDeg),
      moonDistKm: num(g.moonDistKm), appliedWarp: num(g.appliedWarp), lastBurnAgoS: num(g.lastBurnAgoS) };
    /* root291 exact Moon flight detail (root290 list): guidance
       prop._flight291 forwarded by provider as guidance.detail291.
       Whitelist + null-trim so snapshot events stay bounded;
       absent stays absent, stale predMiss is labelled stale. */
    var d291 = (g.detail291 && typeof g.detail291 === 'object') ? g.detail291 : null;
    if (d291 && out.guidance) {
      var keep291 = ['availDvMps','planeAsOfPhase','earthAltKm','burning','burnPhase','burnCount',
        'usAttached','usFuelKg','usUsedDvMps','tliIgnitionPlaneDeg','tliIgnitionLeadDeg','directTli',
        'directLeadDeg','directLeadTargetDeg','directFinal','directFinalBurnedMps','directFinalFailedS',
        'tliWaitWarning','parkingPeriAltKm','parkingApoAltKm','earthPeriAltKm','earthApoAltKm',
        'earthPeriodH','moonPeriAltKm','moonApoAltKm','missionPeriBody','predMissKm','predMissStaleKm',
        'predMissAsOfS','predMissAsOfPhase','predCaptureAvailMps','predPeriluneAltKm','phaseAdjustOrbits',
        'phasingSinceS','phasingWarning','corrTotalDvMps','lastCorrDvMps','corrBaseMissKm','capturePeriAltKm',
        'captureApoAltKm','captureIncDeg','captureDvMps','teiNeedMps','teiMarginMps','lunarTarget',
        'lunarCompleted','lunarRemaining','lunarPeriodH','lunarPeriAltKm','lunarApoAltKm','lunarAltKm',
        'lunarSpeedKmh','lunarPeriSpeedKmh','lunarApoSpeedKmh','lunarMaintBurnedMps','returnArmedBy',
        'retWaitSinceS','teiArmedS','teiDvMps','teiBurnedMps','retMaintBurnedMps','bestPerigeeKm',
        'reservePerigeeKm','entryGammaDeg','corrBurnedMps'];
      var det291 = {};
      keep291.forEach(function (k) {
        var v = d291[k];
        if (v === null || v === undefined) return;
        if (typeof v === 'number') { if (Number.isFinite(v)) det291[k] = num(v); }
        else if (typeof v === 'boolean') det291[k] = v;
        else if (typeof v === 'string') det291[k] = v.slice(0, 160);
      });
      ['activeBurn','lastBurn'].forEach(function (k) {
        var b = d291[k];
        if (!b || typeof b !== 'object') return;
        var bo = {};
        ['startS','endS','dvMps','fuelStartKg','fuelEndKg','usFuelStartKg','usFuelEndKg','moonDistKm']
          .forEach(function (bk) { if (num(b[bk]) !== null) bo[bk] = num(b[bk]); });
        if (b.phase) bo.phase = String(b.phase).slice(0, 40);
        if (Object.keys(bo).length) det291[k] = bo;
      });
      if (Object.keys(det291).length) out.guidance.detail291 = det291;
    }
    if (state.mission) {
      out.mission = { t: num(m.t), phase: m.phase || null, periKm: num(m.periKm),
        apoKm: num(m.apoKm), altKm: num(m.altKm), /* sep229d: splash altitude was dropped */
        speedMps: num(m.speedMps), sep281: m.sep281 != null ? !!m.sep281 : null,
        sideSep281: m.sideSep281 != null ? !!m.sideSep281 : null,
        events281: Array.isArray(m.events281) ? m.events281.slice(-6).map(function(e){return {type:String(e.type||'').slice(0,32),t:num(e.t)};}) : null,
        escape282: (m.escape282 && typeof m.escape282 === 'object') ? { aborted: !!m.escape282.aborted,
          phase: m.escape282.phase || null, mode: m.escape282.mode || null, power: num(m.escape282.power),
          fuelKg: num(m.escape282.fuelKg), elapsedS: num(m.escape282.elapsedS), thrustN: num(m.escape282.thrustN) } : null,
        seco: m.seco != null ? !!m.seco : null }; /*root281*/
      /* sep229d: mission.ret (contactSpeedMps/surfaceContact/
       * waterContact/floating/rvPhase — app.js provider) was dropped
       * from every snapshot event, so splash speed existed only in
       * the full lastState dump. Carry the tight contact fields. */
      var ret229 = (m.ret && typeof m.ret === 'object') ? m.ret : null;
      if (ret229) out.mission.ret = { rvPhase: ret229.rvPhase || ret229.phase || null,
        gp: ret229.gp || null, failure: ret229.failure || null,
        contactSpeedMps: pickNum(ret229, ['contactSpeedMps', 'impactSpeedMps', 'impactVerticalMps']),
        surfaceContact: ret229.surfaceContact != null ? !!ret229.surfaceContact : null,
        waterContact: ret229.waterContact != null ? !!ret229.waterContact : null,
        floating: ret229.floating != null ? !!ret229.floating : null,
        contactAgeS: num(ret229.contactAgeS), peakG: num(ret229.peakG),
        shieldPct: num(ret229.shieldPct), trunk: ret229.trunk != null ? !!ret229.trunk : null,
        drogueReq: ret229.drogueReq != null ? !!ret229.drogueReq : null,
        mainReq: ret229.mainReq != null ? !!ret229.mainReq : null,
        chuteFailure: ret229.chuteFailure || null, stop: ret229.stop || null,
        canopyCollapse281: num(ret229.canopyCollapse281), lineSlack281: num(ret229.lineSlack281),
        sunDotUp281: num(ret229.sunDotUp281), daylight01281: num(ret229.daylight01281),
        contact281: (ret229.contact281 && typeof ret229.contact281 === 'object') ? {
          lat: num(ret229.contact281.lat), lon: num(ret229.contact281.lon),
          heightM: num(ret229.contact281.heightM), terrainM: num(ret229.contact281.terrainM),
          surfaceClass: ret229.contact281.surfaceClass || null,
          datum: (ret229.contact281.datum && typeof ret229.contact281.datum === 'object') ? {
            altitudeM: num(ret229.contact281.datum.altitudeM), buriedM: num(ret229.contact281.datum.buriedM),
            datumRadiusM: num(ret229.contact281.datum.datumRadiusM), rangeM: num(ret229.contact281.datum.rangeM) } : null } : null }; /*root281*/
    }
    var feas = feasibilityFrom(state);
    if (feas) out.feasibility = feas;
    if (state.anticipation && typeof state.anticipation === 'object')
      out.anticipation = { level: state.anticipation.level || null,
        score: num(state.anticipation.score),
        reasons: Array.isArray(state.anticipation.reasons) ? state.anticipation.reasons.slice(0, 8) : null,
        warnings: Array.isArray(state.anticipation.warnings) ? state.anticipation.warnings.slice(0, 4) : null,
        censusValidity: state.anticipation.censusValidity || null,
        predictedPrograms: num(state.anticipation.predictedPrograms) };
    /* log227c warmup progress + wantedCold + launchT: the pad
     * burst signature (warmup 20/69, wantedCold 858) was absent
     * from snapshot events, so key-parts extraction could not
     * show it without the full lastState dump. */
    if (state.warmup && typeof state.warmup === 'object')
      out.warmup = { complete: !!state.warmup.complete,
        compiled: num(state.warmup.compiled), total: num(state.warmup.total) };
    if (state.restore && typeof state.restore === 'object')
      out.wantedCold = num(state.restore.wantedCold);
    if (num(state.launchT) !== null) out.launchT = num(state.launchT);
    /* maxq228c MAXQ signature in snapshot events: dispose queues/
     * bytes, first-use, launch window (derived from mission t when
     * provider carries no top-level launchT). */
    var gpu228 = (state.gpuRelease && typeof state.gpuRelease === 'object') ? state.gpuRelease : {};
    var rst228 = (state.restore && typeof state.restore === 'object') ? state.restore : {};
    var prevDispose228 = (state.dispose && typeof state.dispose === 'object') ? state.dispose : {};
    out.dispose = { evictionPending: num(state.evictionPending) !== null ? num(state.evictionPending) : num(prevDispose228.evictionPending),
      gpuQueued: num(gpu228.disposeQueued) !== null ? num(gpu228.disposeQueued) : num(prevDispose228.gpuQueued),
      gpuMiB: num(gpu228.disposeQueuedBytes) !== null ? Math.round(num(gpu228.disposeQueuedBytes) / 104857.6) / 10 : num(prevDispose228.gpuMiB),
      evictQueued: num(rst228.evictQueued) !== null ? num(rst228.evictQueued) : num(prevDispose228.evictQueued) };
    var pa228 = (state.programAudit && typeof state.programAudit === 'object') ? state.programAudit : {};
    out.firstUse = num(pa228.firstUseAfterPadSettle) !== null ? num(pa228.firstUseAfterPadSettle) : num(state.firstUse);
    var lt228 = out.launchT !== undefined ? out.launchT : num(m.t);
    if (lt228 !== null && lt228 !== undefined) {
      out.launchT = lt228;
      out.launchWindow = lt228 < -30 ? 'pad-drain' : lt228 <= 120 ? 'ascent' : 'other';
    }
    /* root290: internal/cutaway/cabin + fire/plume + sep context.
       Owner 275 log: dragon-only snapshots, no internal view, no
       throttle/plume/fireSteps, no relVel — "internal tiny fire"
       at separation was unprovable either way. Null-trimmed. */
    var f290 = (state.flight290 && typeof state.flight290 === 'object') ? state.flight290 : null;
    if (f290) {
      var gov290 = (state.governor && typeof state.governor === 'object') ? state.governor : {};
      out.f290 = { view: f290.viewChosen || null, eye: f290.eyeStop || null,
        cabin: f290.cabin ? true : null, cabinMode: f290.cabinMode || null,
        cutaway: f290.cutaway ? true : null,
        s1Thr: num(f290.s1Thr), s2Thr: num(f290.s2Thr),
        boostPhase: f290.boosterPhase || null, boostThr: num(f290.boosterThr),
        jets: num(f290.activeJets), fireSteps: num(gov290.fireSteps),
        plume1Vis: f290.plume1Vis != null ? !!f290.plume1Vis : null,
        plume1Scale: num(f290.plume1Scale),
        plume2Vis: f290.plume2Vis != null ? !!f290.plume2Vis : null,
        plume2Scale: num(f290.plume2Scale),
        sep: f290.sep != null ? !!f290.sep : null,
        relVelMps: num(f290.relVelMps), warpApplied: num(f290.warpApplied) };
      Object.keys(out.f290).forEach(function (k) { if (out.f290[k] === null) delete out.f290[k]; });
      if (!Object.keys(out.f290).length) delete out.f290;
    }
    if (!out.residency.censusValidity) delete out.residency.censusValidity; /* tight snapshot events */
    if (out.guidance && out.guidance.elapsedS === null) delete out.guidance.elapsedS; /* sep229d tight */
    if (out.mission && out.mission.altKm === null) delete out.mission.altKm;
    /* sep229d: all-null dispose/firstUse (maxq228c) pushed tight
     * snapshot events past their 700-char bound with no data. */
    /* root281 tight: whole-flight fields only when present */
    if (out.camera) { if (!out.camera.sep281) delete out.camera.sep281;
      if (!out.camera.capsuleNDC281) delete out.camera.capsuleNDC281;
      if (out.camera.stageGapM281 === null) delete out.camera.stageGapM281;
      if (out.camera.viewDistM === null) delete out.camera.viewDistM; }
    if (out.mission) { if (out.mission.speedMps === null) delete out.mission.speedMps;
      if (out.mission.sep281 === null) delete out.mission.sep281;
      if (out.mission.sideSep281 === null) delete out.mission.sideSep281;
      if (!out.mission.events281) delete out.mission.events281;
      if (!out.mission.escape282) delete out.mission.escape282;
      if (out.mission.ret) { var _r281 = out.mission.ret;
        ['canopyCollapse281','lineSlack281','sunDotUp281','daylight01281'].forEach(function(k){ if (_r281[k] === null) delete _r281[k]; });
        if (!_r281.contact281) delete _r281.contact281; } }
    if (out.dispose && Object.keys(out.dispose).every(function (k) { return out.dispose[k] === null; })) delete out.dispose;
    if (out.firstUse === null) delete out.firstUse;
    if (!out.programsTop282 || !out.programsTop282.length) delete out.programsTop282;
    if (!out.programsLastJump282) delete out.programsLastJump282;
    return out;
  }

  /* sep229d recorder self-debug: splash/contact, geometry/texture,
   * stall gaps, resume/context timing, separation timestamps, phase
   * timing, warp requested-vs-effective, fuel/dv/energy jumps,
   * phase-stuck and separation-unseen risk — derived ONLY from what
   * the provider state / recorder events / frame() already carry
   * (app.js read-only). Bounded scalars/maps; absent state stays
   * absent, never estimated. Thresholds are named in the verdict
   * text and in sep229d/report.md. */
  var SEP229_RE = /sep|separation|handoff|meco|seco|beco|dragonsep|side-booster|centre-|trunk/i;
  function fmt229(v, unit) { return (v === null || v === undefined) ? 'null' : v + (unit || ''); }
  function fmtS229(ms) { return (ms === null || ms === undefined) ? 'null' : Math.round(ms / 100) / 10 + 's'; }
  function newSelfDebug229() {
    return { phases: {}, phaseOrder: {}, separations: [], sepSeen: {},
      contact: null, preContact: null, lastRet: null, missionSeen: false,
      stall: { frames: 0, count250: 0, count1000: 0, total250Ms: 0, maxMs: null, maxAtMs: null, maxPhase: null, byPhase: {}, clockGapCount: 0, clockGapMaxMs: null },
      resume: { hiddenCount: 0, hiddenAtMs: null, lastHiddenMs: null, maxHiddenMs: null, totalHiddenMs: 0,
        contextLostAtMs: null, contextRestores: 0, lastContextRestoreMs: null, maxContextRestoreMs: null,
        lastResumeAtMs: null, lastResumeReason: null, pendingFirstFrameAtMs: null,
        firstFrameAfterResumeMs: null, firstFrameGapMs: null, maxFirstFrameAfterResumeMs: null },
      warp: { samples: 0, mismatchSamples: 0, maxRatio: null, lastRequested: null, lastEffective: null, lastAppliedWarp: null, firstMismatchAtMs: null },
      jumps: { fuelUpCount: 0, fuelUpMaxKg: null, fuelDropCount: 0, fuelDropMaxKg: null,
        dvJumpCount: 0, dvJumpMaxMps: null, dvResetCount: 0, periJumpCount: 0, periJumpMaxKm: null,
        missionBackCount: 0, lastJump: null },
      stuck: { worstMs: null, worstPhase: null, worstMissionDeltaS: null },
      flight281: { lastMissionT: null, lastPhase: null, lastSpeedMps: null, lastAltKm: null,
        camPulseMaxRatio: null, camPulseAtMs: null, camPulseMissionT: null, camPulseKind: null,
        capsuleOffFrame: 0, capsuleMaxNdc: null, stageGapMaxM: null }, /*root281*/
      flight290: newFlight290(), /* root290 internal/fire/sep-context */
      moon291: newMoon291(), /* root291 Moon guidance detail */
      prevSample: null, curPhase: null, curPhaseSinceMs: null, curPhaseMissionT: null, paused: false };
  }
  function newFlight290() {
    return { viewsSeen: {}, internalSamples: 0, internalFirstT: null, internalWhileExternal: 0,
      cutawaySamples: 0, tinyFireSamples: 0, tinyFireFirstT: null, tinyFireMinScale: null,
      plumeOffWhileBurning: 0, sesIgnitionT: null, boostbackIgnitionT: null,
      boostPhasesSeen: {}, sepContext: null, gapPrevM: null, gapPrevT: null,
      gapRateMaxMps: null, gapShrinkSamples: 0, relVelMaxMps: null,
      censusDeferredMaxAgeMs: null, censusDeferredSamples: 0,
      warpAppliedLast: null, lastFrameAtMs: null, fireStepsMin: null };
  }
  function newMoon291() {
    return { seen: false, directTli: null, tliPlaneDeg: null, tliLeadDeg: null,
      usUsedDvMax: null, phaseFirstT: {}, phasingFirstT: null, finalFirstT: null,
      transferFirstT: null, captureFirstT: null, minMoonDistKm: null, minMoonT: null,
      predMissLastKm: null, predMissAsOfS: null, predCaptureAvailLast: null,
      corrTotalMax: null, lunarTarget: null, lunarCompletedMax: null,
      captureIncDeg: null, teiNeedMps: null, teiMarginMps: null, teiArmedS: null,
      returnArmedBy: null, burns: [], burnSeen: {}, availLast: null,
      directFinalFailedS: null, stalePredSamples: 0 };
  }
  function ensureMoon291(sd) {
    if (!sd.moon291 || typeof sd.moon291 !== 'object') sd.moon291 = newMoon291();
    return sd.moon291;
  }
  function ensureFlight290(sd) {
    if (!sd.flight290 || typeof sd.flight290 !== 'object') sd.flight290 = newFlight290();
    return sd.flight290;
  }
  function ensureSD229(session) {
    if (!session.selfDebug || typeof session.selfDebug !== 'object') session.selfDebug = newSelfDebug229();
    return session.selfDebug;
  }
  function trackPhase229(sd, stream, name, tMs, missionT) {
    if (!name) return;
    name = String(name).slice(0, 64);
    if (!sd.phases[stream]) { sd.phases[stream] = {}; sd.phaseOrder[stream] = []; }
    var map = sd.phases[stream], order = sd.phaseOrder[stream];
    if (!map[name]) {
      if (Object.keys(map).length >= 24) name = 'other';
      if (!map[name]) map[name] = { firstMs: tMs, lastMs: tMs, firstMissionT: missionT, visits: 0 };
    }
    if (order[order.length - 1] !== name) {
      map[name].visits++;
      if (order.length < 40) order.push(name);
      if (SEP229_RE.test(name)) latchSep229(sd, stream + ':' + name, tMs, missionT, null);
    }
    map[name].lastMs = tMs;
  }
  function latchSep229(sd, name, tMs, missionT, detail) {
    name = String(name).slice(0, 72);
    if (sd.sepSeen[name]) return;
    if (sd.separations.length >= 24) return;
    sd.sepSeen[name] = 1;
    var e = { name: name, atMs: tMs, missionT: missionT };
    if (detail) e.detail = detail;
    sd.separations.push(e);
  }
  function updateSelfDebug229(sd, state, tMs) {
    var g = state.guidance || {}, m = state.mission || {}, ret = (m.ret && typeof m.ret === 'object') ? m.ret : null;
    var missionT = num(m.t) !== null ? num(m.t) : num(g.elapsedS);
    if (state.mission) sd.missionSeen = true;
    /* root281 whole-flight: last mission state, separation camera
       pulse (effective/chosen distance), capsule off-frame, stage gap.
       Owner 275 log: capsuleDistance 37->100->37 m at stage sep was
       the only evidence; recorder must name it itself. */
    if (!sd.flight281) sd.flight281 = { lastMissionT: null, lastPhase: null, lastSpeedMps: null, lastAltKm: null,
      camPulseMaxRatio: null, camPulseAtMs: null, camPulseMissionT: null, camPulseKind: null,
      capsuleOffFrame: 0, capsuleMaxNdc: null, stageGapMaxM: null };
    if (missionT !== null) { sd.flight281.lastMissionT = missionT;
      sd.flight281.lastPhase = m.phase || state.phase || null;
      sd.flight281.lastSpeedMps = num(m.speedMps); sd.flight281.lastAltKm = num(m.altKm); }
    var _cam281 = state.camera || {}, _sep281 = _cam281.sep281 || null;
    if (_sep281 && num(_sep281.effDistM) !== null && num(_sep281.chosenDistM) > 0) {
      var _ratio281 = Math.round((_sep281.effDistM / _sep281.chosenDistM) * 100) / 100;
      if (sd.flight281.camPulseMaxRatio === null || _ratio281 > sd.flight281.camPulseMaxRatio) {
        sd.flight281.camPulseMaxRatio = _ratio281; sd.flight281.camPulseAtMs = tMs;
        sd.flight281.camPulseMissionT = missionT; sd.flight281.camPulseKind = _sep281.kind || null; }
    }
    if (Array.isArray(_cam281.capsuleNDC281)) {
      var _ndc281 = Math.max(Math.abs(num(_cam281.capsuleNDC281[0]) || 0), Math.abs(num(_cam281.capsuleNDC281[1]) || 0));
      if (sd.flight281.capsuleMaxNdc === null || _ndc281 > sd.flight281.capsuleMaxNdc) sd.flight281.capsuleMaxNdc = Math.round(_ndc281*1000)/1000;
      if (_ndc281 > 1 && missionT !== null && missionT > 0) sd.flight281.capsuleOffFrame++;
    }
    if (m.escape282) { sd.flight281.escapeSeen = true;
      sd.flight281.escapePhase = m.escape282.phase || sd.flight281.escapePhase || null;
      if (sd.flight281.escapeAtMissionT === null || sd.flight281.escapeAtMissionT === undefined)
        sd.flight281.escapeAtMissionT = missionT; }
    if (num(_cam281.stageGapM281) !== null &&
        (sd.flight281.stageGapMaxM === null || _cam281.stageGapM281 > sd.flight281.stageGapMaxM))
      sd.flight281.stageGapMaxM = _cam281.stageGapM281;
    /* root290 tracker: internal/cutaway/cabin vs chosen view,
       throttle vs plume (tiny fire), SES/boostback ignition,
       separation context (programs source/draws/census/context),
       stage gap rate + relVel, census deferred age, warp applied. */
    var f290 = ensureFlight290(sd), p290 = (state.flight290 && typeof state.flight290 === 'object') ? state.flight290 : null;
    var r290 = state.residency || {};
    if (r290.censusDeferred || censusValidityFrom(r290) === 'deferred') {
      f290.censusDeferredSamples++;
      if (num(r290.censusAgeMs) !== null &&
          (f290.censusDeferredMaxAgeMs === null || r290.censusAgeMs > f290.censusDeferredMaxAgeMs))
        f290.censusDeferredMaxAgeMs = Math.round(r290.censusAgeMs);
    }
    if (state.governor && num(state.governor.fireSteps) !== null &&
        (f290.fireStepsMin === null || state.governor.fireSteps < f290.fireStepsMin))
      f290.fireStepsMin = state.governor.fireSteps;
    if (p290) {
      var view290 = p290.viewChosen || p290.eyeStop || null;
      if (view290 && Object.keys(f290.viewsSeen).length < 16) f290.viewsSeen[String(view290).slice(0, 24)] = 1;
      var internal290 = !!(p290.cabin || p290.cutaway);
      if (internal290) {
        f290.internalSamples++;
        if (f290.internalFirstT === null) f290.internalFirstT = missionT;
        if (p290.cutaway) f290.cutawaySamples++;
        /* chosen external (dragon/chase/ground/...) but effective
           internal: the exact "internal view I did not pick" fault */
        if (view290 && !/cabin|screens|window|cutaway/.test(view290)) f290.internalWhileExternal++;
      }
      if (p290.boosterPhase && Object.keys(f290.boostPhasesSeen).length < 16)
        f290.boostPhasesSeen[String(p290.boosterPhase).slice(0, 24)] = 1;
      if (f290.sesIgnitionT === null && num(p290.s2Thr) !== null && p290.s2Thr > 0.02)
        f290.sesIgnitionT = missionT;
      if (f290.boostbackIgnitionT === null && p290.sep && num(p290.boosterThr) !== null && p290.boosterThr > 0.02)
        f290.boostbackIgnitionT = missionT;
      /* tiny fire: a stage at >=50% throttle whose plume is off or
         scaled <0.25. Pre-sep s1, post-sep s2 + booster boostback. */
      var burns290 = p290.sep
        ? [[p290.s2Thr, p290.plume2Vis, p290.plume2Scale], [p290.boosterThr, p290.plume1Vis, p290.plume1Scale]]
        : [[p290.s1Thr, p290.plume1Vis, p290.plume1Scale]];
      burns290.forEach(function (b) {
        if (num(b[0]) === null || b[0] < 0.5) return;
        if (b[1] === false) f290.plumeOffWhileBurning++;
        if (b[1] === false || (num(b[2]) !== null && b[2] < 0.25)) {
          f290.tinyFireSamples++;
          if (f290.tinyFireFirstT === null) f290.tinyFireFirstT = missionT;
          if (num(b[2]) !== null && (f290.tinyFireMinScale === null || b[2] < f290.tinyFireMinScale))
            f290.tinyFireMinScale = Math.round(b[2] * 100) / 100;
        }
      });
      if (num(p290.relVelMps) !== null &&
          (f290.relVelMaxMps === null || p290.relVelMps > f290.relVelMaxMps))
        f290.relVelMaxMps = Math.round(p290.relVelMps * 10) / 10;
      if (num(p290.warpApplied) !== null) f290.warpAppliedLast = p290.warpApplied;
      if (p290.sep && !f290.sepContext) {
        var top290 = null, lj290 = state.programsBySource && state.programsBySource.lastJump;
        if (state.programsBySource && state.programsBySource.programsBySource) {
          var ks290 = Object.keys(state.programsBySource.programsBySource)
            .sort(function (a, b) { return state.programsBySource.programsBySource[b] - state.programsBySource.programsBySource[a]; });
          if (ks290.length) top290 = String(ks290[0]).slice(0, 32) + ':' + state.programsBySource.programsBySource[ks290[0]];
        }
        f290.sepContext = { missionT: missionT, view: view290, internal: internal290,
          programs: num(state.programs), programsTop: top290,
          lastJump: lj290 ? String(lj290.source || '').slice(0, 32) + '+' + num(lj290.added) : null,
          draws: num(r290.drawCalls), widerMiB: num(r290.residencyWiderTotalMiBEstimate),
          censusAgeMs: num(r290.censusAgeMs), censusValidity: censusValidityFrom(r290),
          gapM: num(_cam281.stageGapM281), relVelMps: num(p290.relVelMps),
          capsuleDistM: num(_cam281.capsuleDistanceM), fps: num(state.fps) };
      }
    }
    /* stage gap rate from successive samples (mission-time delta) */
    var gap290 = num(_cam281.stageGapM281);
    if (gap290 !== null && missionT !== null) {
      if (f290.gapPrevM !== null && f290.gapPrevT !== null && missionT > f290.gapPrevT) {
        var rate290 = Math.round(((gap290 - f290.gapPrevM) / (missionT - f290.gapPrevT)) * 10) / 10;
        if (f290.gapRateMaxMps === null || Math.abs(rate290) > Math.abs(f290.gapRateMaxMps))
          f290.gapRateMaxMps = rate290;
        if (p290 && p290.sep && gap290 < f290.gapPrevM - 1) f290.gapShrinkSamples++;
      }
      f290.gapPrevM = gap290; f290.gapPrevT = missionT;
    }
    sd.paused = !!state.paused;
    trackPhase229(sd, 'state', state.phase, tMs, missionT);
    trackPhase229(sd, 'guidance', g.phase, tMs, missionT);
    /* root291 Moon tracker: phase first-times (phasing duration is
       the owner loop signature), burn latches, priced miss/capture,
       lunar count, TEI arming — from guidance.detail291 only. */
    var d291t = (g.detail291 && typeof g.detail291 === 'object') ? g.detail291 : null;
    if (d291t) {
      var mo291 = ensureMoon291(sd); mo291.seen = true;
      var el291 = num(d291t.elapsedS) !== null ? num(d291t.elapsedS) : missionT;
      if (g.phase && el291 !== null && mo291.phaseFirstT[g.phase] === undefined &&
          Object.keys(mo291.phaseFirstT).length < 24)
        mo291.phaseFirstT[String(g.phase).slice(0, 40)] = el291;
      if (g.phase === 'phasing' && mo291.phasingFirstT === null) mo291.phasingFirstT = el291;
      if (g.phase === 'final' && mo291.finalFirstT === null) mo291.finalFirstT = el291;
      if (g.phase === 'transfer' && mo291.transferFirstT === null) mo291.transferFirstT = el291;
      if ((g.phase === 'lunar-orbit' || g.phase === 'lunar-circularise') && mo291.captureFirstT === null)
        mo291.captureFirstT = el291;
      if (d291t.directTli != null) mo291.directTli = !!d291t.directTli;
      if (num(d291t.tliIgnitionPlaneDeg) !== null) mo291.tliPlaneDeg = num(d291t.tliIgnitionPlaneDeg);
      if (num(d291t.tliIgnitionLeadDeg) !== null) mo291.tliLeadDeg = num(d291t.tliIgnitionLeadDeg);
      if (num(d291t.usUsedDvMps) !== null &&
          (mo291.usUsedDvMax === null || d291t.usUsedDvMps > mo291.usUsedDvMax))
        mo291.usUsedDvMax = num(d291t.usUsedDvMps);
      if (num(g.moonDistKm) !== null &&
          (mo291.minMoonDistKm === null || g.moonDistKm < mo291.minMoonDistKm)) {
        mo291.minMoonDistKm = num(g.moonDistKm); mo291.minMoonT = el291; }
      if (num(d291t.predMissKm) !== null) {
        mo291.predMissLastKm = num(d291t.predMissKm);
        mo291.predMissAsOfS = num(d291t.predMissAsOfS); }
      if (num(d291t.predMissStaleKm) !== null) mo291.stalePredSamples++;
      if (num(d291t.predCaptureAvailMps) !== null)
        mo291.predCaptureAvailLast = num(d291t.predCaptureAvailMps);
      if (num(d291t.corrTotalDvMps) !== null &&
          (mo291.corrTotalMax === null || d291t.corrTotalDvMps > mo291.corrTotalMax))
        mo291.corrTotalMax = num(d291t.corrTotalDvMps);
      if (num(d291t.lunarTarget) !== null) mo291.lunarTarget = num(d291t.lunarTarget);
      if (num(d291t.lunarCompleted) !== null &&
          (mo291.lunarCompletedMax === null || d291t.lunarCompleted > mo291.lunarCompletedMax))
        mo291.lunarCompletedMax = num(d291t.lunarCompleted);
      if (num(d291t.captureIncDeg) !== null) mo291.captureIncDeg = num(d291t.captureIncDeg);
      if (num(d291t.teiNeedMps) !== null) mo291.teiNeedMps = num(d291t.teiNeedMps);
      if (num(d291t.teiMarginMps) !== null) mo291.teiMarginMps = num(d291t.teiMarginMps);
      if (num(d291t.teiArmedS) !== null) mo291.teiArmedS = num(d291t.teiArmedS);
      if (d291t.returnArmedBy) mo291.returnArmedBy = String(d291t.returnArmedBy).slice(0, 24);
      if (num(d291t.availDvMps) !== null) mo291.availLast = num(d291t.availDvMps);
      if (num(d291t.directFinalFailedS) !== null)
        mo291.directFinalFailedS = num(d291t.directFinalFailedS);
      var lb291 = d291t.lastBurn;
      if (lb291 && num(lb291.startS) !== null && !mo291.burnSeen[lb291.startS + ':' + (lb291.phase || '')]) {
        mo291.burnSeen[lb291.startS + ':' + (lb291.phase || '')] = 1;
        if (mo291.burns.length < 24) mo291.burns.push({
          startS: num(lb291.startS), endS: num(lb291.endS),
          phase: String(lb291.phase || '').slice(0, 32), dvMps: num(lb291.dvMps),
          fuelStartKg: num(lb291.fuelStartKg), fuelEndKg: num(lb291.fuelEndKg),
          moonDistKm: num(lb291.moonDistKm) });
      }
    }
    trackPhase229(sd, 'mission', m.phase, tMs, missionT);
    if (ret) trackPhase229(sd, 'ret', ret.rvPhase || ret.phase, tMs, missionT);
    /* phase-stuck episode accounting (state stream) */
    var ph = state.phase ? String(state.phase).slice(0, 64) : null;
    if (ph && ph !== sd.curPhase) {
      if (sd.curPhase && sd.curPhaseSinceMs !== null) {
        var dur = tMs - sd.curPhaseSinceMs;
        var md = (missionT !== null && sd.curPhaseMissionT !== null) ? missionT - sd.curPhaseMissionT : null;
        if (dur > 60000 && md !== null && md < 5 && !/pad|gate|surface|mode:|parking|coast|wait|orbit/i.test(sd.curPhase) &&
            (sd.stuck.worstMs === null || dur > sd.stuck.worstMs)) {
          sd.stuck.worstMs = dur; sd.stuck.worstPhase = sd.curPhase; sd.stuck.worstMissionDeltaS = md;
        }
      }
      sd.curPhase = ph; sd.curPhaseSinceMs = tMs; sd.curPhaseMissionT = missionT;
    }
    if (sd.paused) { sd.curPhaseSinceMs = tMs; sd.curPhaseMissionT = missionT; } /* paused time is not stuck */
    /* separation latches present in state */
    var camDist = state.camera ? num(state.camera.capsuleDistanceM) : null;
    if (m.seco) latchSep229(sd, 'seco', tMs, missionT, camDist !== null ? 'capsuleDistanceM=' + camDist : null);
    if (ret && ret.trunk) latchSep229(sd, 'trunk-jettisoned', tMs, missionT, null);
    if (ret && ret.drogueReq) latchSep229(sd, 'drogue-requested', tMs, missionT, null);
    if (ret && ret.mainReq) latchSep229(sd, 'main-requested', tMs, missionT, null);
    if (ret && ret.floating) latchSep229(sd, 'floating', tMs, missionT, null);
    [state, m, g].forEach(function (obj) {
      if (!obj || typeof obj !== 'object') return;
      Object.keys(obj).slice(0, 60).forEach(function (k) {
        if (!/sep|handoff/i.test(k)) return;
        var v = obj[k];
        if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string')
          latchSep229(sd, 'field:' + k + '=' + String(v).slice(0, 32), tMs, missionT, null);
      });
    });
    /* splash / contact */
    if (ret) {
      var altKm = num(m.altKm);
      var altM = pickNum(ret, ['altM', 'altitudeM', 'heightM', 'airH']);
      var speed = pickNum(ret, ['contactSpeedMps', 'impactSpeedMps', 'impactVerticalMps']);
      var snap = { atMs: tMs, missionT: missionT, altKm: altKm, altM: altM,
        rvPhase: ret.rvPhase || ret.phase || null, guidancePhase: g.phase || ret.gp || null,
        statePhase: state.phase || null, contactSpeedMps: speed,
        surfaceContact: !!ret.surfaceContact, waterContact: ret.waterContact != null ? !!ret.waterContact : null,
        floating: !!ret.floating, contactAgeS: num(ret.contactAgeS), failure: ret.failure || null,
        peakG: num(ret.peakG), shieldPct: num(ret.shieldPct), trunk: ret.trunk != null ? !!ret.trunk : null,
        drogueReq: !!ret.drogueReq, mainReq: !!ret.mainReq, chuteFailure: ret.chuteFailure || null,
        canopyCollapse: num(ret.canopyCollapse281), lineSlack: num(ret.lineSlack281),
        sunDotUp: num(ret.sunDotUp281), daylight01: num(ret.daylight01281),
        contactLat: ret.contact281 ? num(ret.contact281.lat) : null,
        contactLon: ret.contact281 ? num(ret.contact281.lon) : null,
        contactHeightM: ret.contact281 ? num(ret.contact281.heightM) : null,
        surfaceClass: ret.contact281 ? (ret.contact281.surfaceClass || null) : null,
        buriedM: (ret.contact281 && ret.contact281.datum) ? num(ret.contact281.datum.buriedM) : null,
        datumAltitudeM: (ret.contact281 && ret.contact281.datum) ? num(ret.contact281.datum.altitudeM) : null,
        stop: ret.stop || null, splash302: ret.splash302 || null }; /*root281 root302 splash/entry self-debug carried into contact latch*/
      sd.lastRet = snap;
      if (!snap.surfaceContact && speed === null) sd.preContact = snap;
      if ((snap.surfaceContact || speed !== null) && !sd.contact) {
        sd.contact = snap;
        latchSep229(sd, snap.waterContact ? 'splashdown-contact' : 'surface-contact', tMs, missionT,
          'speed=' + fmt229(speed, 'm/s'));
      } else if (sd.contact && speed !== null &&
          (sd.contact.contactSpeedMps === null || speed > sd.contact.contactSpeedMps)) {
        sd.contact.maxContactSpeedMps = speed; /* first-contact speed kept; later max noted */
      }
      if (sd.contact && snap.floating) sd.contact.floating = true;
    }
    /* warp requested vs effective (warpEffective228 null = full requested) */
    var warpReq = num(state.warp), warpEff = num(state.warpEffective228);
    sd.warp.lastRequested = warpReq; sd.warp.lastEffective = warpEff;
    sd.warp.lastAppliedWarp = num(g.appliedWarp);
    if (warpReq !== null && warpReq > 0 && warpEff !== null && warpEff > 0) {
      sd.warp.samples++;
      var ratio = Math.round((warpReq / warpEff) * 10) / 10;
      if (ratio >= 2) {
        sd.warp.mismatchSamples++;
        if (sd.warp.firstMismatchAtMs === null) sd.warp.firstMismatchAtMs = tMs;
        if (sd.warp.maxRatio === null || ratio > sd.warp.maxRatio) sd.warp.maxRatio = ratio;
      }
    }
    /* fuel / dv / energy jumps between snapshots. High-warp samples
     * aggregate legitimate burns, so drop/jump flags need a small
     * mission-time delta; a fuel INCREASE is flagged at any delta
     * (declaration/top-up is the innocent explanation, said plainly). */
    var fuel = num(g.fuelKg), usedDv = pickNum(g, ['usedDvMps', 'usedDeltaVMps']);
    var peri = num(m.periKm), prev = sd.prevSample;
    if (prev) {
      var mDelta = (missionT !== null && prev.missionT !== null) ? missionT - prev.missionT : null;
      var smallDelta = mDelta === null || mDelta <= 120;
      function jump(kind, val) { sd.jumps.lastJump = kind + '=' + val + '@' + fmtS229(tMs) + ' ' + (ph || ''); }
      if (fuel !== null && prev.fuelKg !== null && fuel - prev.fuelKg > 50) {
        sd.jumps.fuelUpCount++;
        if (sd.jumps.fuelUpMaxKg === null || fuel - prev.fuelKg > sd.jumps.fuelUpMaxKg) sd.jumps.fuelUpMaxKg = Math.round(fuel - prev.fuelKg);
        jump('fuelUpKg', Math.round(fuel - prev.fuelKg));
      }
      if (fuel !== null && prev.fuelKg !== null && prev.fuelKg - fuel > 500 && smallDelta) {
        sd.jumps.fuelDropCount++;
        if (sd.jumps.fuelDropMaxKg === null || prev.fuelKg - fuel > sd.jumps.fuelDropMaxKg) sd.jumps.fuelDropMaxKg = Math.round(prev.fuelKg - fuel);
        jump('fuelDropKg', Math.round(prev.fuelKg - fuel));
      }
      if (usedDv !== null && prev.usedDv !== null && usedDv - prev.usedDv > 100 && smallDelta) {
        sd.jumps.dvJumpCount++;
        if (sd.jumps.dvJumpMaxMps === null || usedDv - prev.usedDv > sd.jumps.dvJumpMaxMps) sd.jumps.dvJumpMaxMps = Math.round(usedDv - prev.usedDv);
        jump('dvJumpMps', Math.round(usedDv - prev.usedDv));
      }
      if (usedDv !== null && prev.usedDv !== null && prev.usedDv - usedDv > 5) sd.jumps.dvResetCount++;
      if (peri !== null && prev.periKm !== null && Math.abs(peri - prev.periKm) > 5000 && smallDelta) {
        sd.jumps.periJumpCount++;
        if (sd.jumps.periJumpMaxKm === null || Math.abs(peri - prev.periKm) > sd.jumps.periJumpMaxKm) sd.jumps.periJumpMaxKm = Math.round(Math.abs(peri - prev.periKm));
        jump('periJumpKm', Math.round(peri - prev.periKm));
      }
      if (mDelta !== null && mDelta < -1) sd.jumps.missionBackCount++;
    }
    sd.prevSample = { tMs: tMs, missionT: missionT, fuelKg: fuel, usedDv: usedDv, periKm: peri };
  }
  function noteResume229(sd, kind, tMs, reason, durationMs) {
    var r = sd.resume;
    if (kind === 'hidden') {
      r.hiddenCount++; r.hiddenAtMs = tMs;
    } else if (kind === 'visible') {
      var dur = durationMs !== null && durationMs !== undefined ? durationMs
        : (r.hiddenAtMs !== null ? Math.max(0, tMs - r.hiddenAtMs) : null);
      if (dur !== null) {
        r.lastHiddenMs = Math.round(dur); r.totalHiddenMs += Math.round(dur);
        if (r.maxHiddenMs === null || dur > r.maxHiddenMs) r.maxHiddenMs = Math.round(dur);
      }
      r.hiddenAtMs = null; r.lastResumeAtMs = tMs; r.lastResumeReason = reason || 'visible';
      r.pendingFirstFrameAtMs = tMs;
    } else if (kind === 'context-lost') {
      r.contextLostAtMs = tMs;
    } else if (kind === 'context-restored') {
      var cdur = durationMs !== null && durationMs !== undefined ? durationMs
        : (r.contextLostAtMs !== null ? Math.max(0, tMs - r.contextLostAtMs) : null);
      r.contextRestores++;
      if (cdur !== null) {
        r.lastContextRestoreMs = Math.round(cdur);
        if (r.maxContextRestoreMs === null || cdur > r.maxContextRestoreMs) r.maxContextRestoreMs = Math.round(cdur);
      }
      r.contextLostAtMs = null; r.lastResumeAtMs = tMs; r.lastResumeReason = reason || 'context-restored';
      r.pendingFirstFrameAtMs = tMs;
    }
  }
  function noteEvent229(sd, type, data, tMs) {
    data = (data && typeof data === 'object') ? data : {};
    if (type === 'visibility' && data.state === 'hidden') noteResume229(sd, 'hidden', tMs);
    else if (type === 'resume') noteResume229(sd, 'visible', tMs, data.reason);
    else if (type === 'context' && data.state === 'lost') noteResume229(sd, 'context-lost', tMs);
    else if (type === 'context' && data.state === 'restored') noteResume229(sd, 'context-restored', tMs);
    else if (type === 'interruption' && data.state === 'end' && num(data.durationMs) !== null) {
      /* app interruption guard already measured the hold; pair it
       * without double-counting a visibility/context pairing above:
       * only fill durations the direct pairing has not set. */
      if (data.reason === 'hidden' && sd.resume.hiddenAtMs !== null)
        noteResume229(sd, 'visible', tMs, 'interruption:hidden', num(data.durationMs));
      else if (data.reason === 'context-lost' && sd.resume.contextLostAtMs !== null)
        noteResume229(sd, 'context-restored', tMs, 'interruption:context-lost', num(data.durationMs));
      else if (data.reason === 'frozen' || data.reason === 'pagehide')
        noteResume229(sd, 'visible', tMs, 'interruption:' + data.reason, num(data.durationMs));
    } else if (type === 'clock-gap' && num(data.gapMs) !== null) {
      sd.stall.clockGapCount++;
      if (sd.stall.clockGapMaxMs === null || data.gapMs > sd.stall.clockGapMaxMs) sd.stall.clockGapMaxMs = Math.round(data.gapMs);
    }
  }
  /* Old stored sessions (pre-sep229d) have no selfDebug: derive what
   * the events + lastState honestly carry, nothing more. */
  function deriveSelfDebug229(session) {
    if (session.selfDebug && typeof session.selfDebug === 'object') return session.selfDebug;
    var sd = newSelfDebug229();
    (Array.isArray(session.events) ? session.events : []).forEach(function (e) {
      noteEvent229(sd, e.type, e.data, e.t);
      if (e.type === 'phase' && e.data && e.data.to) trackPhase229(sd, 'state', e.data.to, e.t, null);
      if (SEP229_RE.test(e.type)) latchSep229(sd, 'event:' + e.type, e.t, null, null);
    });
    var ls = session.lastState || {};
    if (ls.mission || ls.guidance) updateSelfDebug229(sd, ls, num(ls.elapsedMs) || 0);
    return sd;
  }
  function phaseTimingLine229(sd) {
    var parts = [];
    ['state', 'guidance', 'mission', 'ret'].forEach(function (stream) {
      var order = sd.phaseOrder[stream] || [], map = sd.phases[stream] || {};
      if (!order.length) return;
      var shown = order.slice(-10).map(function (name, i, arr) {
        var e = map[name] || {};
        var nextName = arr[i + 1], next = nextName ? map[nextName] : null;
        var durMs = next && next.firstMs > e.firstMs ? next.firstMs - e.firstMs
          : (e.lastMs > e.firstMs ? e.lastMs - e.firstMs : null);
        return name + '@' + fmtS229(e.firstMs) + (durMs !== null ? '(' + fmtS229(durMs) + ')' : '') +
          (e.firstMissionT !== null && e.firstMissionT !== undefined ? '[T+' + e.firstMissionT + 's]' : '');
      });
      parts.push(stream + ': ' + (order.length > 10 ? '…>' : '') + shown.join(' > '));
    });
    return parts.length ? 'PHASE TIMING: ' + parts.join(' | ').slice(0, 560) : null;
  }
  function selfDebugLines229(session) {
    var sd = deriveSelfDebug229(session);
    var pk = session.peaks || {}, ls = session.lastState || {}, lines = [], verdicts = [];
    function warn(s) { verdicts.push('WARN ' + s); }
    function fail(s) { verdicts.push('FAIL ' + s); }
    /* splash / contact */
    var c = sd.contact, lr = sd.lastRet;
    if (c) {
      lines.push('SPLASH/CONTACT: speed=' + fmt229(c.contactSpeedMps, 'm/s') +
        (c.maxContactSpeedMps ? ' maxLater=' + c.maxContactSpeedMps + 'm/s' : '') +
        ' altKm=' + fmt229(c.altKm) + ' altM=' + fmt229(c.altM) +
        ' water=' + fmt229(c.waterContact) + ' floating=' + c.floating +
        ' rvPhase=' + fmt229(c.rvPhase) + ' guidance=' + fmt229(c.guidancePhase) +
        ' phase=' + fmt229(c.statePhase) + ' missionT=' + fmt229(c.missionT, 's') +
        ' recorder@' + fmtS229(c.atMs) + ' contactAgeS=' + fmt229(c.contactAgeS) +
        ' peakG=' + fmt229(c.peakG) + ' shieldPct=' + fmt229(c.shieldPct) +
        ' trunkJettisoned=' + fmt229(c.trunk) + ' drogue=' + c.drogueReq + ' main=' + c.mainReq +
        ' failure=' + fmt229(c.failure) + (c.chuteFailure ? ' chuteFailure=' + c.chuteFailure : '') +
        (sd.preContact ? ' preContactAltKm=' + fmt229(sd.preContact.altKm) + '@' + fmtS229(sd.preContact.atMs) +
          ' preRvPhase=' + fmt229(sd.preContact.rvPhase) : ''));
      if (c.contactSpeedMps === null) warn('splash-speed-unknown(contact latched, provider carried no contactSpeedMps)');
      else if (c.contactSpeedMps > 15) fail('splash-speed=' + c.contactSpeedMps + 'm/s>15 impact-destruction threshold (nominal ~6.7-7.3)');
      else if (c.contactSpeedMps > 10) warn('splash-speed-high=' + c.contactSpeedMps + 'm/s>10 (nominal ~6.7-7.3)');
      if (c.altKm !== null && c.altKm > 1 && !(c.altM !== null && c.altM <= 100)) warn('contact-altitude=' + c.altKm + 'km>1km at contact latch'); /*root302 altM ellipsoid datum wins over mean-radius altKm*/
      if (c.altM !== null && c.altM > 100) warn('contact-altitude=' + c.altM + 'm>100m at contact latch');
      if (c.buriedM !== null && c.buriedM !== undefined && c.buriedM > 2)
        fail('contact-buried buriedM=' + c.buriedM + ' datumAltitudeM=' + fmt229(c.datumAltitudeM) +
          ' lat=' + fmt229(c.contactLat) + ' lon=' + fmt229(c.contactLon) + ' surface=' + fmt229(c.surfaceClass));
      if (c.trunk === false) warn('trunk-still-attached-at-contact'); /*root265 provider trunk=trunkJettisoned; was inverted*/
      if (c.failure) fail('return-failure=' + c.failure);
      if (c.chuteFailure) fail('chute-failure=' + c.chuteFailure);
      if (c.shieldPct !== null && c.shieldPct <= 0) fail('shield-exhausted shieldPct=' + c.shieldPct);
      if (c.peakG !== null && c.peakG > 10) warn('peakG=' + c.peakG + '>10 entryGammaDeg=' + fmt229(c.splash302 && c.splash302.entryGammaDeg) + ' entryBankDeg=' + fmt229(c.splash302 && c.splash302.entryBankDeg) + ' peakBankDeg=' + fmt229(c.splash302 && c.splash302.peakBankDeg) + ' peakLoadAltM=' + fmt229(c.splash302 && c.splash302.peakLoadAltM));
    } else if (lr) {
      lines.push('SPLASH/CONTACT: none yet rvPhase=' + fmt229(lr.rvPhase) +
        ' guidance=' + fmt229(lr.guidancePhase) + ' altKm=' + fmt229(lr.altKm) +
        ' missionT=' + fmt229(lr.missionT, 's') + ' recorder@' + fmtS229(lr.atMs) +
        ' peakG=' + fmt229(lr.peakG) + ' shieldPct=' + fmt229(lr.shieldPct) +
        ' trunkJettisoned=' + fmt229(lr.trunk) + ' drogue=' + lr.drogueReq + ' main=' + lr.mainReq +
        ' failure=' + fmt229(lr.failure));
      if (lr.failure) fail('return-failure=' + lr.failure);
      if (lr.altKm !== null && lr.altKm < -1) warn('altitude-below-surface altKm=' + lr.altKm + ' without contact latch');
    } else if (sd.missionSeen || session.mode === 'simulation') {
      lines.push('SPLASH/CONTACT: no return-vehicle state in provider snapshots (mission.ret absent)');
    }
    /* geometry / texture peaks (counts + MiB + when/phase) */
    function peakPart(name, label, unit) {
      var p = pk[name]; if (!p) return null;
      return label + '=' + p.v + (unit || '') + '@' + fmtS229(p.t) + (p.phase ? ' ' + p.phase : '');
    }
    var gt = [peakPart('geometries', 'geometries'), peakPart('geometryMiB', 'geometryMiB', 'MiB'),
      peakPart('textures', 'textures'), peakPart('textureMiB', 'textureMiB', 'MiB'),
      peakPart('drawCalls', 'drawCalls'), peakPart('totalMiB', 'total', 'MiB'),
      peakPart('widerTotalMiB', 'wider', 'MiB')].filter(Boolean);
    if (gt.length) lines.push('GEOMETRY/TEXTURE PEAK: ' + gt.join(' '));
    var wider = pk.widerTotalMiB ? pk.widerTotalMiB.v : null, total = pk.totalMiB ? pk.totalMiB.v : null;
    var residencyPeak = Math.max(wider || 0, total || 0);
    if (residencyPeak > 800) fail('residency-peak=' + residencyPeak + 'MiB>800');
    else if (residencyPeak > 500) warn('residency-peak=' + residencyPeak + 'MiB>500 owner gate');
    if (pk.programs && pk.programs.v >= 290) fail('programs-peak=' + pk.programs.v + '>=290 (context-loss logs 273-303)');
    else if (pk.programs && pk.programs.v >= 240) warn('programs-peak=' + pk.programs.v + '>=240');
    if (pk.programBurst && pk.programBurst.delta >= 100) fail('program-burst=+' + pk.programBurst.delta + ' (' + pk.programBurst.from + '->' + pk.programBurst.to + ')');
    else if (pk.programBurst && pk.programBurst.delta >= 48) warn('program-burst=+' + pk.programBurst.delta + ' (' + pk.programBurst.from + '->' + pk.programBurst.to + ')');
    if (pk.drawCalls && pk.drawCalls.v >= 3000) fail('drawCalls-peak=' + pk.drawCalls.v + '>=3000 (heuristic)');
    else if (pk.drawCalls && pk.drawCalls.v >= 1500) warn('drawCalls-peak=' + pk.drawCalls.v + '>=1500 (heuristic)');
    if (pk.fpsMin && pk.fpsMin.v < 2) fail('fpsMin=' + pk.fpsMin.v + '<2 @' + fmtS229(pk.fpsMin.t) + ' ' + (pk.fpsMin.phase || ''));
    else if (pk.fpsMin && pk.fpsMin.v < 5) warn('fpsMin=' + pk.fpsMin.v + '<5 @' + fmtS229(pk.fpsMin.t) + ' ' + (pk.fpsMin.phase || ''));
    if (pk.evictionPending && pk.evictionPending.v >= 500) warn('evictionPending-peak=' + pk.evictionPending.v);
    if (pk.disposeMiB && pk.disposeMiB.v >= 20) warn('disposeQueued-peak=' + pk.disposeMiB.v + 'MiB>=20');
    if (pk.contextLost) warn('contextLost=' + pk.contextLost);
    var frame = ls.frame || null;
    if (frame && frame.p95Ms > 250) fail('frame-p95=' + frame.p95Ms + 'ms>250');
    else if (frame && frame.p95Ms > 100) warn('frame-p95=' + frame.p95Ms + 'ms>100');
    if (ls.anticipation && ls.anticipation.level === 'critical')
      warn('anticipation=critical' + (ls.anticipation.reasons && ls.anticipation.reasons.length ? '(' + ls.anticipation.reasons.join(',') + ')' : ''));
    /* census validity */
    var cen = session.census;
    if (cen && (cen.stale || cen.partial || cen.missingZero))
      warn('census-unusable stale=' + cen.stale + ' partial=' + cen.partial + ' missingZero=' + cen.missingZero +
        ' deferred=' + cen.deferred + ' last=' + (cen.lastValidity || 'unknown'));
    /* stall gaps */
    var st = sd.stall;
    if (st.frames || st.clockGapCount) {
      var byPh = Object.keys(st.byPhase).slice(0, 6).map(function (k) {
        var e = st.byPhase[k]; return k + ':' + e.count + '/max' + e.maxMs + 'ms';
      }).join(' ');
      lines.push('STALL: frames=' + st.frames + ' gaps>250ms=' + st.count250 +
        ' total=' + fmtS229(st.total250Ms) + ' gaps>1s=' + st.count1000 +
        ' max=' + fmt229(st.maxMs, 'ms') + (st.maxAtMs !== null ? '@' + fmtS229(st.maxAtMs) : '') +
        ' maxPhase=' + fmt229(st.maxPhase) + ' clockGapEvents=' + st.clockGapCount +
        ' clockGapMax=' + fmt229(st.clockGapMaxMs, 'ms') + (byPh ? ' byPhase ' + byPh : ''));
      if (st.maxMs !== null && st.maxMs > 5000) fail('stall-max=' + st.maxMs + 'ms>5s phase=' + fmt229(st.maxPhase));
      else if (st.maxMs !== null && st.maxMs > 1000) warn('stall-max=' + st.maxMs + 'ms>1s phase=' + fmt229(st.maxPhase));
      if (st.count1000 >= 3) warn('stall-count>1s=' + st.count1000);
      if (st.maxPhase && SEP229_RE.test(st.maxPhase) && st.maxMs > 1000)
        warn('stall-over-separation max=' + st.maxMs + 'ms phase=' + st.maxPhase + ' (separation may have been unseen)');
    }
    /* resume / context timing */
    var r = sd.resume;
    if (r.hiddenCount || r.contextRestores || r.lastResumeAtMs !== null || pk.contextLost) {
      lines.push('RESUME: hiddenCount=' + r.hiddenCount + ' lastHidden=' + fmt229(r.lastHiddenMs, 'ms') +
        ' maxHidden=' + fmt229(r.maxHiddenMs, 'ms') + ' totalHidden=' + fmtS229(r.totalHiddenMs) +
        ' contextRestores=' + r.contextRestores + ' lastContextRestore=' + fmt229(r.lastContextRestoreMs, 'ms') +
        ' maxContextRestore=' + fmt229(r.maxContextRestoreMs, 'ms') +
        ' firstFrameAfterResume=' + fmt229(r.firstFrameAfterResumeMs, 'ms') +
        ' maxFirstFrameAfterResume=' + fmt229(r.maxFirstFrameAfterResumeMs, 'ms') +
        ' firstFrameGap=' + fmt229(r.firstFrameGapMs, 'ms') +
        ' lastReason=' + fmt229(r.lastResumeReason) +
        (r.hiddenAtMs !== null ? ' currentlyHiddenSince@' + fmtS229(r.hiddenAtMs) : '') +
        (r.contextLostAtMs !== null ? ' contextStillLostSince@' + fmtS229(r.contextLostAtMs) : ''));
      if (r.maxFirstFrameAfterResumeMs !== null && r.maxFirstFrameAfterResumeMs > 5000)
        fail('resume-first-frame=' + r.maxFirstFrameAfterResumeMs + 'ms>5s after visible/restored');
      else if (r.maxFirstFrameAfterResumeMs !== null && r.maxFirstFrameAfterResumeMs > 1000)
        warn('resume-first-frame=' + r.maxFirstFrameAfterResumeMs + 'ms>1s after visible/restored');
      if (r.maxContextRestoreMs !== null && r.maxContextRestoreMs > 30000)
        fail('context-restore=' + r.maxContextRestoreMs + 'ms>30s');
      else if (r.maxContextRestoreMs !== null && r.maxContextRestoreMs > 10000)
        warn('context-restore=' + r.maxContextRestoreMs + 'ms>10s');
      if (r.contextLostAtMs !== null) fail('context-still-lost since@' + fmtS229(r.contextLostAtMs));
    }
    /* separation timestamps + unseen risk */
    if (sd.separations.length) {
      lines.push('SEPARATION: ' + sd.separations.slice(0, 16).map(function (e) {
        return e.name + '@' + fmtS229(e.atMs) + (e.missionT !== null && e.missionT !== undefined ? '[T+' + e.missionT + 's]' : '') +
          (e.detail ? '(' + e.detail + ')' : '');
      }).join(' '));
    }
    var sepNames = sd.separations.map(function (e) { return e.name; }).join(' ');
    var hasSepPhase = /(^|\s)(state|guidance|mission|ret):[^ ]*(sep|separation|dragonsep)/i.test(sepNames);
    if (sd.sepSeen.seco && !hasSepPhase)
      warn('separation-unseen-risk seco latched but no separation phase sampled (snapshot 0.5Hz may have skipped it, or it never showed)');
    sd.separations.forEach(function (e) {
      var dm = e.detail && /capsuleDistanceM=([0-9.]+)/.exec(e.detail);
      if (dm && parseFloat(dm[1]) > 2000)
        warn('separation-far-camera ' + e.name + ' capsuleDistanceM=' + dm[1] + '>2000 (unseen risk)');
    });
    /* phase timing + stuck */
    var ptl = phaseTimingLine229(sd);
    if (ptl) lines.push(ptl);
    var curDur = (sd.curPhase && sd.curPhaseSinceMs !== null && ls.elapsedMs)
      ? ls.elapsedMs - sd.curPhaseSinceMs : null;
    var curMissionDelta = (sd.prevSample && sd.prevSample.missionT !== null && sd.curPhaseMissionT !== null)
      ? sd.prevSample.missionT - sd.curPhaseMissionT : null;
    if (sd.stuck.worstMs !== null)
      warn('phase-stuck ' + sd.stuck.worstPhase + ' for ' + fmtS229(sd.stuck.worstMs) +
        ' missionDelta=' + fmt229(sd.stuck.worstMissionDeltaS, 's'));
    else if (curDur !== null && curDur > 120000 && curMissionDelta !== null && curMissionDelta < 5 && !sd.paused &&
        !/pad|gate|surface|mode:|parking|coast|wait|orbit/i.test(sd.curPhase || ''))
      warn('phase-stuck(current) ' + sd.curPhase + ' for ' + fmtS229(curDur) + ' missionDelta=' + curMissionDelta + 's');
    /* warp + jumps */
    var w = sd.warp, j = sd.jumps;
    if (w.samples || w.lastRequested !== null || j.fuelUpCount || j.fuelDropCount || j.dvJumpCount || j.periJumpCount) {
      lines.push('WARP/FUEL: requested=' + fmt229(w.lastRequested) + ' effective=' + fmt229(w.lastEffective) +
        ' appliedWarp=' + fmt229(w.lastAppliedWarp) + ' mismatchSamples=' + w.mismatchSamples + '/' + w.samples +
        ' maxRatio=' + fmt229(w.maxRatio) +
        ' fuelUp=' + j.fuelUpCount + '(max ' + fmt229(j.fuelUpMaxKg, 'kg') + ')' +
        ' fuelDrop=' + j.fuelDropCount + '(max ' + fmt229(j.fuelDropMaxKg, 'kg') + ')' +
        ' dvJump=' + j.dvJumpCount + '(max ' + fmt229(j.dvJumpMaxMps, 'm/s') + ')' +
        ' dvResets=' + j.dvResetCount + ' periJump=' + j.periJumpCount + '(max ' + fmt229(j.periJumpMaxKm, 'km') + ')' +
        ' missionBackwards=' + j.missionBackCount + (j.lastJump ? ' lastJump=' + j.lastJump : ''));
    }
    if (w.maxRatio !== null && w.maxRatio >= 10)
      warn('warp-effective<<requested maxRatio=' + w.maxRatio + 'x mismatchSamples=' + w.mismatchSamples +
        ' (applied cap by design or stall — check STALL/phase)');
    else if (w.maxRatio !== null && w.maxRatio >= 4 && w.mismatchSamples >= 3)
      warn('warp-effective<requested maxRatio=' + w.maxRatio + 'x mismatchSamples=' + w.mismatchSamples);
    if (j.fuelUpCount) warn('fuel-increase x' + j.fuelUpCount + ' max=+' + j.fuelUpMaxKg + 'kg between snapshots (declaration/top-up or state jump)');
    if (j.fuelDropCount) warn('fuel-drop x' + j.fuelDropCount + ' max=-' + j.fuelDropMaxKg + 'kg in <=120s mission delta');
    if (j.dvJumpCount) warn('dv-jump x' + j.dvJumpCount + ' max=+' + j.dvJumpMaxMps + 'm/s in <=120s mission delta');
    if (j.dvResetCount) warn('dv-reset x' + j.dvResetCount + ' (usedDv went backwards: relaunch or state reset)');
    if (j.periJumpCount) warn('periapsis-jump x' + j.periJumpCount + ' max=' + j.periJumpMaxKm + 'km in <=120s mission delta (energy jump)');
    if (j.missionBackCount) warn('mission-clock-backwards x' + j.missionBackCount);
    if (session.feasibility && session.feasibility.minMarginMps !== null &&
        session.feasibility.minMarginMps !== undefined && session.feasibility.minMarginMps < 0)
      fail('tei/capture-margin-negative min=' + session.feasibility.minMarginMps + 'm/s');
    var errCount = (Array.isArray(session.events) ? session.events : [])
      .filter(function (e) { return e.type === 'error'; }).length;
    if (errCount) warn('error-events=' + errCount);
    if (session.dropped) warn('recorder-events-dropped=' + session.dropped + ' (rate cap; log may miss events)');
    /* root281 whole-flight summary: where the flight actually got to,
       separation camera pulse, capsule frame, stage gap — the owner
       275 log ended at T+158 after stage separation with none of this
       named; extraction had to infer it from camera snapshots. */
    var f281 = sd.flight281 || null;
    if (f281 && f281.lastMissionT !== null) {
      lines.push('FLIGHT281: lastT=' + f281.lastMissionT + 's phase=' + fmt229(f281.lastPhase) +
        ' speedMps=' + fmt229(f281.lastSpeedMps) + ' altKm=' + fmt229(f281.lastAltKm) +
        ' camPulseMaxRatio=' + fmt229(f281.camPulseMaxRatio) +
        (f281.camPulseMissionT !== null ? '@T+' + f281.camPulseMissionT + 's' : '') +
        ' camPulseKind=' + fmt229(f281.camPulseKind) +
        ' capsuleOffFrameSamples=' + f281.capsuleOffFrame + ' capsuleMaxNdc=' + fmt229(f281.capsuleMaxNdc) +
        ' stageGapMaxM=' + fmt229(f281.stageGapMaxM) +
        ' returnSeen=' + !!lr + ' contactSeen=' + !!c);
      if (f281.camPulseMaxRatio !== null && f281.camPulseMaxRatio > 1.5)
        warn('separation-camera-pulse eff/chosen=' + f281.camPulseMaxRatio + 'x@T+' +
          fmt229(f281.camPulseMissionT) + 's kind=' + fmt229(f281.camPulseKind) +
          ' (capsule shrinks/disappears then returns; chosen view must stay exact)');
      if (f281.escapeSeen)
        lines.push('ESCAPE282: seen=true phase=' + fmt229(f281.escapePhase) +
          ' atT=' + fmt229(f281.escapeAtMissionT) + 's capsuleOffFrameSamples=' + f281.capsuleOffFrame +
          ' camPulseMaxRatio=' + fmt229(f281.camPulseMaxRatio));
      if (f281.escapeSeen && (f281.capsuleOffFrame > 0 || (f281.camPulseMaxRatio !== null && f281.camPulseMaxRatio > 1.5)))
        warn('escape-disappear capsuleOffFrame=' + f281.capsuleOffFrame +
          ' camPulse=' + fmt229(f281.camPulseMaxRatio) + 'x during/after escape (capsule must stay framed)');
      if (f281.capsuleOffFrame > 0)
        warn('capsule-off-frame samples=' + f281.capsuleOffFrame + ' maxNdc=' + f281.capsuleMaxNdc);
      if (!session.cleanExit && !c && f281.lastMissionT > 0)
        warn('session-ended-mid-flight lastT=' + f281.lastMissionT + 's phase=' + fmt229(f281.lastPhase) +
          ' returnSeen=' + !!lr + ' (tab kill/crash/power; infer from final residency/frame state)');
    }
    /* root290 internal/fire/sep-context/crash-precursor line */
    var f290 = sd.flight290 || null;
    if (f290 && (Object.keys(f290.viewsSeen || {}).length || f290.sepContext || f290.internalSamples || f290.tinyFireSamples)) {
      var sc290 = f290.sepContext;
      var lastFrameAge290 = (f290.lastFrameAtMs !== null && f290.lastFrameAtMs !== undefined && ls.elapsedMs)
        ? Math.round(ls.elapsedMs - f290.lastFrameAtMs) : null;
      lines.push('FLIGHT290: views=' + (Object.keys(f290.viewsSeen).join(',') || 'none') +
        ' internalSamples=' + f290.internalSamples +
        (f290.internalFirstT !== null ? '@T+' + f290.internalFirstT + 's' : '') +
        ' cutawaySamples=' + f290.cutawaySamples +
        ' internalWhileExternal=' + f290.internalWhileExternal +
        ' tinyFireSamples=' + f290.tinyFireSamples +
        (f290.tinyFireFirstT !== null ? '@T+' + f290.tinyFireFirstT + 's' : '') +
        ' tinyFireMinScale=' + fmt229(f290.tinyFireMinScale) +
        ' plumeOffWhileBurning=' + f290.plumeOffWhileBurning +
        ' fireStepsMin=' + fmt229(f290.fireStepsMin) +
        ' sesIgnitionT=' + fmt229(f290.sesIgnitionT, 's') +
        ' boostbackIgnitionT=' + fmt229(f290.boostbackIgnitionT, 's') +
        ' boostPhases=' + (Object.keys(f290.boostPhasesSeen || {}).join(',') || 'none') +
        ' gapRateMaxMps=' + fmt229(f290.gapRateMaxMps) +
        ' gapShrinkSamples=' + f290.gapShrinkSamples +
        ' relVelMaxMps=' + fmt229(f290.relVelMaxMps) +
        ' censusDeferredSamples=' + f290.censusDeferredSamples +
        ' censusDeferredMaxAgeMs=' + fmt229(f290.censusDeferredMaxAgeMs) +
        ' warpAppliedLast=' + fmt229(f290.warpAppliedLast) +
        ' lastFrameAgeAtSnapshotMs=' + fmt229(lastFrameAge290) +
        (sc290 ? ' sepCtx[T+' + fmt229(sc290.missionT) + 's view=' + fmt229(sc290.view) +
          ' internal=' + sc290.internal + ' programs=' + fmt229(sc290.programs) +
          ' top=' + fmt229(sc290.programsTop) + ' lastJump=' + fmt229(sc290.lastJump) +
          ' draws=' + fmt229(sc290.draws) + ' widerMiB=' + fmt229(sc290.widerMiB) +
          ' censusAgeMs=' + fmt229(sc290.censusAgeMs) + ' census=' + fmt229(sc290.censusValidity) +
          ' gapM=' + fmt229(sc290.gapM) + ' relVelMps=' + fmt229(sc290.relVelMps) +
          ' capsuleDistM=' + fmt229(sc290.capsuleDistM) + ' fps=' + fmt229(sc290.fps) +
          ' contextLost=' + (pk.contextLost || 0) + ']' : ' sepCtx=none'));
      if (f290.internalWhileExternal > 0)
        warn('internal-view-while-external-chosen samples=' + f290.internalWhileExternal +
          ' first@T+' + fmt229(f290.internalFirstT) + 's views=' + Object.keys(f290.viewsSeen).join(',') +
          ' (cabin/cutaway effective while chosen view external)');
      if (f290.tinyFireSamples > 0)
        warn('tiny-fire samples=' + f290.tinyFireSamples + ' first@T+' + fmt229(f290.tinyFireFirstT) +
          's minPlumeScale=' + fmt229(f290.tinyFireMinScale) + ' plumeOffWhileBurning=' + f290.plumeOffWhileBurning +
          ' fireStepsMin=' + fmt229(f290.fireStepsMin) + ' (throttle>=0.5 but plume off/scale<0.25)');
      if (f290.gapShrinkSamples >= 2)
        warn('stage-gap-shrinking-after-sep samples=' + f290.gapShrinkSamples + ' gapRateMaxMps=' + f290.gapRateMaxMps);
      if (f290.censusDeferredMaxAgeMs !== null && f290.censusDeferredMaxAgeMs > 30000)
        warn('census-deferred-age=' + f290.censusDeferredMaxAgeMs + 'ms>30s samples=' + f290.censusDeferredSamples +
          ' (residency at sep/end is stale, not live)');
      if (!session.cleanExit && lastFrameAge290 !== null && lastFrameAge290 > 1000)
        warn('last-frame-stale ageAtLastSnapshot=' + lastFrameAge290 + 'ms>1s (render loop already stalled before session end)');
      if (sc290 && sc290.censusValidity === 'deferred')
        warn('sep-context-census-deferred ageMs=' + fmt229(sc290.censusAgeMs) + ' programs=' + fmt229(sc290.programs) +
          ' top=' + fmt229(sc290.programsTop) + ' draws=' + fmt229(sc290.draws));
    }
    /* root291 Moon guidance line: direct vs phasing architecture,
       priced miss (as-of), MCC, capture/TEI price, lunar count,
       burn latches — the owner loop log carried none of this. */
    var mo291 = sd.moon291 || null;
    if (mo291 && mo291.seen) {
      var phasingDur291 = (mo291.phasingFirstT !== null)
        ? ((mo291.finalFirstT !== null ? mo291.finalFirstT :
            (mo291.transferFirstT !== null ? mo291.transferFirstT :
             (sd.prevSample ? sd.prevSample.missionT : null))) - mo291.phasingFirstT) : null;
      lines.push('MOON291: directTli=' + fmt229(mo291.directTli) +
        ' tliPlaneDeg=' + fmt229(mo291.tliPlaneDeg) +
        ' tliLeadDeg=' + fmt229(mo291.tliLeadDeg) +
        ' usUsedDvMps=' + fmt229(mo291.usUsedDvMax) +
        ' phasingFirstT=' + fmt229(mo291.phasingFirstT, 's') +
        ' phasingDurS=' + fmt229(phasingDur291 !== null && phasingDur291 >= 0 ? Math.round(phasingDur291) : null) +
        ' finalFirstT=' + fmt229(mo291.finalFirstT, 's') +
        ' transferFirstT=' + fmt229(mo291.transferFirstT, 's') +
        ' captureFirstT=' + fmt229(mo291.captureFirstT, 's') +
        ' minMoonDistKm=' + fmt229(mo291.minMoonDistKm) +
        (mo291.minMoonT !== null ? '@T+' + mo291.minMoonT + 's' : '') +
        ' predMissKm=' + fmt229(mo291.predMissLastKm) +
        ' predMissAsOfS=' + fmt229(mo291.predMissAsOfS) +
        ' predCaptureAvailMps=' + fmt229(mo291.predCaptureAvailLast) +
        ' corrTotalDvMps=' + fmt229(mo291.corrTotalMax) +
        ' lunar=' + fmt229(mo291.lunarCompletedMax) + '/' + fmt229(mo291.lunarTarget) +
        ' captureIncDeg=' + fmt229(mo291.captureIncDeg) +
        ' teiNeedMps=' + fmt229(mo291.teiNeedMps) +
        ' teiMarginMps=' + fmt229(mo291.teiMarginMps) +
        ' teiArmedS=' + fmt229(mo291.teiArmedS) +
        ' returnArmedBy=' + fmt229(mo291.returnArmedBy) +
        ' availDvMps=' + fmt229(mo291.availLast) +
        ' burns=' + (mo291.burns.length ? mo291.burns.map(function (b) {
            return b.phase + '@' + b.startS + '-' + b.endS + 's:' + fmt229(b.dvMps, 'm/s'); }).join(',') : 'none'));
      if (phasingDur291 !== null && phasingDur291 > 7 * 86400)
        warn('moon-phasing-loop phasingDur=' + Math.round(phasingDur291 / 864) / 100 +
          'd>7d (direct departure did not fly; plane/lead/fuel gate — see MOON291)');
      if (mo291.directFinalFailedS !== null)
        warn('direct-final-failed@T+' + mo291.directFinalFailedS +
          's (fell back to phasing; transfer energy not reached outbound)');
      if (mo291.teiMarginMps !== null && mo291.teiMarginMps < 0)
        warn('capture-tei-margin-negative margin=' + mo291.teiMarginMps + 'm/s');
    }
    lines.push(verdicts.length
      ? 'SELF-DEBUG: ' + verdicts.join('; ').slice(0, 900)
      : 'SELF-DEBUG: OK no anomaly flagged (splash/stall/resume/separation/phase-stuck/warp/fuel/programs/draws/fps/census/residency checked)');
    return lines;
  }

  function formatLog(session) {
    if (!session) return 'Universe flight recorder: no session recorded.\n';
    var lines = [];
    lines.push('UNIVERSE FLIGHT RECORDER — one rolling log, rewritten each session');
    lines.push('Mode: ' + (session.mode || 'unknown'));
    lines.push('Build: ' + (session.build || 'unknown (pre-stamp build)'));
    lines.push('Started: ' + new Date(session.startedWall).toISOString());
    lines.push('Ended cleanly: ' + (session.cleanExit ? 'yes (' + (session.exitReason || 'clean') + ')' : 'NO — last session ended unexpectedly (tab kill / crash / power loss)'));
    lines.push('Note: iOS kills a tab without a JS error. If this session ended unexpectedly,');
    lines.push('the cause must be inferred from the final recorded state below (residency,');
    lines.push('queue, camera, frame times in the seconds before the last write).');
    lines.push('Device: ' + JSON.stringify(session.device || {}));
    if (session.dropped) lines.push('Events dropped by rate cap: ' + session.dropped);
    /* deep-local-55 compact derived summaries (key-parts extraction
       picks these lines verbatim; no snapshot diffing needed). */
    var attr = session.attribution;
    if (attr && attr.dvByPhase && Object.keys(attr.dvByPhase).length) {
      lines.push('DV BY PHASE: ' + Object.keys(attr.dvByPhase).map(function (k) {
        var e = attr.dvByPhase[k];
        return k + '=' + e.dvMps + 'm/s' + (e.periMinKm !== null && e.periMinKm !== undefined ? ' periMin=' + e.periMinKm + 'km' : '') +
          (e.apoMaxKm !== null && e.apoMaxKm !== undefined ? ' apoMax=' + e.apoMaxKm + 'km' : '');
      }).join('; ') + (attr.resets ? ' (dv resets: ' + attr.resets + ')' : ''));
      if (attr.periMinKm !== null && attr.periMinKm !== undefined)
        lines.push('PERIAPSIS MIN: ' + attr.periMinKm + ' km @ ' + (attr.periMinPhase || 'unknown phase'));
    }
    if (session.feasibility) lines.push('TEI/CAPTURE: ' + JSON.stringify(session.feasibility));
    /* deep-local-80: unit-frame audit from last state (key-parts
       extraction picks this line verbatim) */
    var _fa = session.lastState && session.lastState.camera && session.lastState.camera.frameAudit;
    if (_fa) lines.push('UNIT FRAME: ' + (_fa.activeFrame || '?') + ' ok=' + _fa.ok +
      ' rangeKm=' + _fa.rangeKm + ' rootScale=' + _fa.rootScale +
      ' starScale=' + _fa.starScale);
    var pk = session.peaks;
    if (pk && (pk.totalMiB || pk.widerTotalMiB || pk.programs || pk.jsHeapMiB || pk.contextLost || pk.fpsMin || pk.programBurst || pk.evictionPending || pk.firstUse || pk.geometryMiB || pk.textureMiB || pk.geometries || pk.textures || pk.drawCalls)) { /* maxq228c + sep229d geometry/texture-only peaks printed */
      var pkParts = [];
      if (pk.totalMiB) pkParts.push('total=' + pk.totalMiB.v + 'MiB@' + Math.round(pk.totalMiB.t / 1000) + 's ' + (pk.totalMiB.phase || ''));
      if (pk.widerTotalMiB) pkParts.push('wider=' + pk.widerTotalMiB.v + 'MiB'); /* log227c wider census was tracked, never printed */
      if (pk.textureMiB) pkParts.push('tex=' + pk.textureMiB.v + 'MiB@' + Math.round(pk.textureMiB.t / 1000) + 's ' + (pk.textureMiB.phase || ''));
      if (pk.geometryMiB) pkParts.push('geo=' + pk.geometryMiB.v + 'MiB@' + Math.round(pk.geometryMiB.t / 1000) + 's ' + (pk.geometryMiB.phase || '')); /* sep229d was tracked, never printed */
      if (pk.programs) pkParts.push('programs=' + pk.programs.v + '@' + Math.round(pk.programs.t / 1000) + 's ' + (pk.programs.phase || '') +
        (pk.programs.topSource ? ' top=' + pk.programs.topSource : ''));
      if (pk.programBurst) pkParts.push('programBurst=' + pk.programBurst.from + '->' + pk.programBurst.to +
        '(+' + pk.programBurst.delta + ')@' + Math.round(pk.programBurst.t / 1000) + 's ' + (pk.programBurst.phase || ''));
      if (pk.fpsMin) pkParts.push('fpsMin=' + pk.fpsMin.v + '@' + Math.round(pk.fpsMin.t / 1000) + 's ' + (pk.fpsMin.phase || ''));
      if (pk.jsHeapMiB) pkParts.push('heap=' + pk.jsHeapMiB.v + 'MiB');
      if (pk.textures) pkParts.push('textures=' + pk.textures.v + '@' + Math.round(pk.textures.t / 1000) + 's');
      if (pk.geometries) pkParts.push('geometries=' + pk.geometries.v + '@' + Math.round(pk.geometries.t / 1000) + 's');
      if (pk.drawCalls) pkParts.push('drawCalls=' + pk.drawCalls.v + '@' + Math.round(pk.drawCalls.t / 1000) + 's'); /* sep229d */
      if (pk.evictionPending) pkParts.push('evictPeak=' + pk.evictionPending.v); /* maxq228c */
      if (pk.disposeMiB) pkParts.push('disposePeak=' + pk.disposeMiB.v + 'MiB');
      if (pk.firstUse) pkParts.push('firstUsePeak=' + pk.firstUse.v);
      pkParts.push('contextLost=' + (pk.contextLost || 0));
      lines.push('RESIDENCY PEAK: ' + pkParts.join(' '));
    }
    /* log227c census validity summary: stale/partial/zero is
     * explicit in extraction, never read as a fresh empty census. */
    if (session.census) lines.push('CENSUS: validity=' + (session.census.lastValidity || 'unknown') +
      ' ageMs=' + (session.census.lastAgeMs === null || session.census.lastAgeMs === undefined ? 'null' : session.census.lastAgeMs) +
      ' seq=' + (session.census.seq === null || session.census.seq === undefined ? 'null' : session.census.seq) +
      ' samples=' + session.census.samples + ' fresh=' + session.census.fresh +
      ' partial=' + session.census.partial + ' deferred=' + session.census.deferred +
      ' stale=' + session.census.stale + ' missingZero=' + session.census.missingZero);
    /* sep229d self-debug summary + verdicts (key-parts extraction
       picks these lines verbatim) */
    selfDebugLines229(session).forEach(function (l) { lines.push(l); });
    lines.push('--- events (elapsed | wall | type | data) ---');
    (Array.isArray(session.events) ? session.events : []).forEach(function (e) {
      lines.push('[' + (e.t / 1000).toFixed(2) + 's | ' + new Date(e.wall).toISOString() + '] ' + e.type +
        (e.data !== null && e.data !== undefined ? ' ' + JSON.stringify(e.data) : ''));
    });
    lines.push('--- last known state ---');
    lines.push(JSON.stringify(session.lastState || {}, null, 1));
    return lines.join('\n') + '\n';
  }

  function createFlightRecorder(opts) {
    opts = opts || {};
    var storage = opts.storage || null;
    /* deep-local-89: world-scoped record. An explicit opts.key (tests,
       standalone callers) still wins; opts.world derives the per-world
       key with legacy read-fallback; neither = legacy key, preserving
       the standalone/Node contract. The browser boot below always
       passes the entry lock as world (or no storage at all when the
       lock is invalid), so a locked page can never write the shared
       record or the other world's. */
    var world = (opts.world === 'simulation' || opts.world === 'observation') ? opts.world : null;
    var key = opts.key || storageKeyFor(world) || STORAGE_KEY;
    var legacyKey = (!opts.key && world) ? STORAGE_KEY : null;
    /* deep-local-101: recorder bounds were unsanitised — maxEvents
     * or maxBytes Infinity retained events/payload without bound,
     * flushMs/snapshotMs Infinity overflowed the timer to ~1 ms
     * (flush/snapshot spin: provider census + up-to-200 KB
     * localStorage write per tick), a negative flushMs flushed
     * per event, and ratePerSec Infinity disabled the rate cap.
     * Finite positive values keep their meaning inside generous
     * ceilings (tests use maxBytes 200000, rate 100000); anything
     * else takes the default, exactly as falsy values did. */
    function boundedOpt(v, fallback, lo, hi) {
      return (typeof v === 'number' && Number.isFinite(v) && v > 0)
        ? Math.max(lo, Math.min(hi, v)) : fallback;
    }
    var maxEvents = Math.floor(boundedOpt(opts.maxEvents, MAX_EVENTS, 1, 100000));
    var maxBytes = Math.floor(boundedOpt(opts.maxBytes, MAX_BYTES, 1, 16 * 1024 * 1024));
    var flushMs = boundedOpt(opts.flushMs, FLUSH_MS, 50, 3600000);
    var criticalFlushMs = boundedOpt(opts.criticalFlushMs, CRITICAL_FLUSH_MS, 1, 60000);
    var snapshotMs = boundedOpt(opts.snapshotMs, SNAPSHOT_MS, 250, 3600000);
    var ratePerSec = Math.floor(boundedOpt(opts.eventRatePerSec, EVENT_RATE_PER_SEC, 1, 1000000));
    var nowFn = opts.now || function () { return (typeof performance !== 'undefined' ? performance.now() : Date.now()); };
    var wallFn = opts.wallNow || function () { return Date.now(); };
    var setTimer = opts.setTimeout || (typeof setTimeout !== 'undefined' ? setTimeout : null);
    var clearTimer = opts.clearTimeout || (typeof clearTimeout !== 'undefined' ? clearTimeout : null);
    var setTick = opts.setInterval || (typeof setInterval !== 'undefined' ? setInterval : null);
    var clearTick = opts.clearInterval || (typeof clearInterval !== 'undefined' ? clearInterval : null);

    var payload = { version: 1, previousUnclean: null, current: null };
    var session = null;
    var startedAt = 0;
    var provider = null;
    var flushTimer = null, snapshotTimer = null;
    var criticalTimer = null, lastFlushAt = -Infinity;
    var eventStamps = [];
    /* Frame times in a fixed 300-slot ring with a write head: the
       old push+shift() memmoved 300 numbers on EVERY frame once the
       ring filled. frameFilled counts valid slots before it wraps. */
    var frameSamples = new Array(300), frameHead = 0, frameFilled = 0;
    var frameScratch = new Array(300); /* deep-local-101: frameStats slice+sort alloc per snapshot */
    var longFrames = 0, frameCount = 0;
    var lastSnapshotEventAt = 0, lastCameraKey = '', lastLodTransitions = null, lastPhase = '';
    var lastUsedDv = null, lastDvPhase = '';
    var lastPrograms227 = null; /* log227c program-burst delta between snapshots */
    var lastStallEventAt229 = -Infinity; /* sep229d stall-event throttle */
    var storageErrors = 0;

    /* Polish37 snapshot integrity: checksum-sealed flush; load
       verifies version+shape+checksum. Corrupt = honest fresh
       start; legacy unsealed valid record kept as evidence. */
    var corruptSnapshotsDiscarded = 0;
    function checksumOf(text) {
      var h = 0x811c9dc5;
      for (var i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      return ('0000000' + h.toString(16)).slice(-8);
    }
    function validSession(sess) {
      if (sess === null || sess === undefined) return true;
      if (typeof sess !== 'object' || Array.isArray(sess)) return false;
      if (typeof sess.mode !== 'string' || !Number.isFinite(sess.startedWall)) return false;
      if (!Array.isArray(sess.events)) return false;
      for (var i = 0; i < sess.events.length; i++) {
        var e = sess.events[i];
        if (!e || typeof e !== 'object' || !Number.isFinite(e.t) ||
            typeof e.type !== 'string') return false;
      }
      return true;
    }
    function parseRecord(raw) {
      var parsed = JSON.parse(raw);
      var ok = parsed && parsed.version === 1 &&
        validSession(parsed.current) && validSession(parsed.previousUnclean);
      if (ok && parsed.checksum !== undefined) {
        var body = {};
        Object.keys(parsed).forEach(function (k) {
          if (k !== 'checksum') body[k] = parsed[k];
        });
        ok = typeof parsed.checksum === 'string' &&
          checksumOf(JSON.stringify(body)) === parsed.checksum;
      }
      return ok ? parsed : null;
    }
    function load() {
      if (!storage) return;
      try {
        var raw = storage.getItem(key);
        if (!raw && legacyKey) {
          /* One-time migration read: adopt only this world's own
             sessions from the legacy shared record. The other
             world's session stays in the legacy record for its own
             first boot; nothing is deleted or rewritten here — the
             adopted payload lands in this world's key on the next
             flush, after which the legacy record is never read. */
          var legacyRaw = storage.getItem(legacyKey);
          if (legacyRaw) {
            var legacy = parseRecord(legacyRaw);
            if (legacy) {
              payload = {
                version: 1,
                previousUnclean: (legacy.previousUnclean && legacy.previousUnclean.mode === world)
                  ? legacy.previousUnclean : null,
                current: (legacy.current && legacy.current.mode === world)
                  ? legacy.current : null
              };
            } else { corruptSnapshotsDiscarded++; storageErrors++; }
          }
        } else if (raw) {
          var parsed = parseRecord(raw);
          if (parsed) payload = parsed;
          else { corruptSnapshotsDiscarded++; storageErrors++; }
        }
      } catch (e) { corruptSnapshotsDiscarded++; storageErrors++; }
      /* A current session left by a previous page that never marked a
         clean exit is the crash evidence: preserve it as
         previousUnclean inside the same single record. */
      /* Owner 2026-12-17: refresh must not clear the log. pagehide on
         refresh marks cleanExit, and the old load discarded clean
         sessions — the evidence vanished exactly when he refreshed a
         frozen flight. Keep the last session (clean or not) as the
         previous log until dismissed or replaced by a newer one. */
      if (payload.current) {
        payload.previousUnclean = payload.current;
        payload.current = null;
      }
    }
    load();

    /* Returns the serialized payload for flush() to write, or null
       when serialization itself fails. Polish5: the old version
       re-stringified the whole payload (up to 200 KB) once per
       trimmed event, then flush() stringified it again — with the
       payload near the cap (the normal state minutes into a flight,
       snapshot events landing every 5 s) each 1.5 s flush became an
       O(events x bytes) main-thread hitch, the recorder causing the
       jank it measures. Now: stringify once; if over cap, drop the
       oldest events in ONE splice per session, sizing only the
       dropped events, then stringify the result once more. Same
       retention policy: current session trims first, both keep
       their newest 20 events (the seconds before the kill). */
    function enforceCaps() {
      var sessions = [payload.previousUnclean, payload.current];
      for (var i = 0; i < sessions.length; i++) {
        var s = sessions[i];
        if (s && s.events && s.events.length > maxEvents) s.events.splice(0, s.events.length - maxEvents);
      }
      /* deep-local-88: strip the stale checksum BEFORE the one
         stringify, so seal() can append the fresh checksum to
         those exact bytes (below) instead of parse + re-stringify
         x2 of up to 200 KB on every flush. The cap accounting
         keeps the old serialized length (stale checksum field
         included) so trimming decisions are unchanged. */
      var staleChecksum = payload.checksum;
      var staleChecksumBytes = typeof staleChecksum === 'string'
        ? staleChecksum.length + 15 : 0; /* ,"checksum":"..." */
      delete payload.checksum;
      var serialized;
      try { serialized = JSON.stringify(payload); }
      catch (e) { if (staleChecksum !== undefined) payload.checksum = staleChecksum; return null; }
      var excess = serialized.length + staleChecksumBytes - maxBytes;
      if (excess <= 0) return seal(serialized);
      var order = [payload.current, payload.previousUnclean];
      for (var j = 0; j < order.length && excess > 0; j++) {
        var sess = order[j];
        if (!sess || !sess.events || sess.events.length <= 20) continue;
        var drop = 0;
        while (excess > 0 && sess.events.length - drop > 20) {
          /* +1 for the array comma each event carries. */
          try { excess -= JSON.stringify(sess.events[drop]).length + 1; } catch (e) { excess = 0; }
          drop++;
        }
        if (drop) sess.events.splice(0, drop);
      }
      try { return seal(JSON.stringify(payload)); }
      catch (e) { if (staleChecksum !== undefined) payload.checksum = staleChecksum; return null; }
    }
    /* Seal the exact serialized body: checksum is appended as the
       last key, so load can strip it and re-hash the same bytes.
       deep-local-88: body is enforceCaps' single stringify of the
       payload with any stale checksum already deleted, so the
       sealed bytes are body-with-checksum-appended — byte-identical
       to the old parse/delete/re-stringify seal, and load's
       strip-and-rehash verifies new and old logs alike. No parse,
       no second stringify. */
    function seal(body) {
      if (typeof body !== 'string' || body.charAt(body.length - 1) !== '}')
        return body;
      payload.checksum = checksumOf(body);
      return body.slice(0, -1) + ',"checksum":"' + payload.checksum + '"}';
    }

    function flush() {
      if (flushTimer) { clearTimer && clearTimer(flushTimer); flushTimer = null; }
      if (criticalTimer) { clearTimer && clearTimer(criticalTimer); criticalTimer = null; }
      lastFlushAt = nowFn();
      if (!storage) return false;
      var serialized = enforceCaps();
      if (serialized === null) { storageErrors++; return false; }
      try { storage.setItem(key, serialized); return true; }
      catch (e) { storageErrors++; return false; }
    }
    function scheduleCriticalFlush() {
      if (criticalTimer) return;
      var delay = criticalFlushMs - (nowFn() - lastFlushAt);
      if (!(delay > 0) || !setTimer) { flush(); return; }
      criticalTimer = setTimer(function () { criticalTimer = null; flush(); }, delay);
      if (criticalTimer == null) { flush(); return; }
      if (criticalTimer && criticalTimer.unref) criticalTimer.unref();
    }
    function scheduleFlush() {
      if (flushTimer || !setTimer) return;
      flushTimer = setTimer(function () { flushTimer = null; flush(); }, flushMs);
      if (flushTimer && flushTimer.unref) flushTimer.unref();
    }

    function frameStats() {
      if (!frameFilled) return null;
      for (var fi = 0; fi < frameFilled; fi++) frameScratch[fi] = frameSamples[fi];
      frameScratch.length = frameFilled;
      var sorted = frameScratch.sort(function (a, b) { return a - b; });
      var pick = function (q) { return Math.round(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] * 10) / 10; };
      return { samples: sorted.length, medianMs: pick(0.5), p95Ms: pick(0.95), maxMs: Math.round(sorted[sorted.length - 1] * 10) / 10, longFrames: longFrames, frames: frameCount };
    }

    function event(type, data, critical) {
      if (!session) return false;
      var now = nowFn();
      var isCritical = critical || CRITICAL[type];
      if (!isCritical) {
        /* In-place compaction: filter() allocated a fresh array and
           closure for every non-critical event. */
        var keep = 0;
        for (var si = 0; si < eventStamps.length; si++) if (now - eventStamps[si] < 1000) eventStamps[keep++] = eventStamps[si];
        eventStamps.length = keep;
        if (eventStamps.length >= ratePerSec) { session.dropped = (session.dropped || 0) + 1; scheduleFlush(); return false; }
        eventStamps.push(now);
      }
      noteEvent229(ensureSD229(session), type, data, Math.round(now - startedAt)); /* sep229d resume/context/clock-gap pairing */
      if (type === 'context' && data && data.state === 'lost') {
        if (!session.peaks) session.peaks = { contextLost: 0 };
        session.peaks.contextLost = (session.peaks.contextLost || 0) + 1;
        session.peaks.lastContextLostAtMs = Math.round(now - startedAt);
      }
      session.events.push({ t: Math.round(now - startedAt), wall: wallFn(), type: String(type).slice(0, 40), data: sanitize(data) });
      if (session.events.length > maxEvents) session.events.splice(0, session.events.length - maxEvents);
      if (isCritical) { if (IMMEDIATE_FLUSH[type]) flush(); else scheduleCriticalFlush(); } else scheduleFlush(); /* deep-local-71 coalesce */
      return true;
    }


    /* deep-local-55 derived state, updated per provider snapshot
       (0.5 Hz, bounded: <=24 phase entries, peaks are scalars). */
    function phaseEntry(attr, phase) {
      var key = String(phase || 'unknown').slice(0, 48);
      if (!attr.dvByPhase[key]) {
        if (Object.keys(attr.dvByPhase).length >= 24) key = 'other';
        if (!attr.dvByPhase[key]) attr.dvByPhase[key] = { dvMps: 0, samples: 0, periMinKm: null, apoMaxKm: null };
      }
      return attr.dvByPhase[key];
    }
    function updateDerived(state) {
      if (!session || !state) return;
      var tMs = Math.round(nowFn() - startedAt);
      updateSelfDebug229(ensureSD229(session), state, tMs); /* sep229d */
      var g = state.guidance || {}, m = state.mission || {}, r = state.residency || {};
      var phase = g.phase || m.phase || state.phase || 'unknown';
      if (!session.attribution) session.attribution = { dvByPhase: {}, periMinKm: null, periMinPhase: null, resets: 0 };
      var attr = session.attribution;
      var used = pickNum(g, ['usedDvMps', 'usedDeltaVMps']);
      if (used !== null) {
        if (lastUsedDv === null) { /* baseline: dv before first sample unattributed */ }
        else if (used < lastUsedDv - 0.5) { attr.resets++; /* new flight/relaunch: rebaseline, never negative dv */ }
        else if (used > lastUsedDv) {
          /* Credit the interval delta to the phase sampled at its
             start: a burn's final chunk is first seen after the
             phase already flipped to coast/capture. */
          var e = phaseEntry(attr, lastDvPhase || phase);
          e.dvMps = Math.round((e.dvMps + (used - lastUsedDv)) * 10) / 10;
        }
        lastUsedDv = used; lastDvPhase = phase;
      }
      /* Explicit per-phase dv from a future provider wins as a floor. */
      if (g.dvByPhase && typeof g.dvByPhase === 'object') {
        Object.keys(g.dvByPhase).slice(0, 24).forEach(function (k) {
          var v = g.dvByPhase[k];
          var dv = num(typeof v === 'object' && v !== null ? v.dvMps : v);
          if (dv !== null) { var e2 = phaseEntry(attr, k); if (dv > e2.dvMps) e2.dvMps = dv; }
        });
      }
      var peri = pickNum(m, ['periKm']) !== null ? num(m.periKm) : pickNum(g, ['periKm', 'periapsisKm']);
      var apo = pickNum(m, ['apoKm']) !== null ? num(m.apoKm) : pickNum(g, ['apoKm', 'apoAltKm']);
      if (peri !== null || apo !== null) {
        var pe = phaseEntry(attr, phase); pe.samples++;
        if (peri !== null && (pe.periMinKm === null || peri < pe.periMinKm)) pe.periMinKm = peri;
        if (apo !== null && (pe.apoMaxKm === null || apo > pe.apoMaxKm)) pe.apoMaxKm = apo;
        if (peri !== null && (attr.periMinKm === null || peri < attr.periMinKm)) {
          attr.periMinKm = peri; attr.periMinPhase = String(phase).slice(0, 48);
        }
      }
      var feas = feasibilityFrom(state);
      if (feas) {
        var prev = session.feasibility;
        feas.atMs = tMs; feas.phase = String(phase).slice(0, 48);
        if (prev && prev.minMarginMps !== null && prev.minMarginMps !== undefined)
          feas.minMarginMps = feas.marginMps !== null ? Math.min(prev.minMarginMps, feas.marginMps) : prev.minMarginMps;
        else feas.minMarginMps = feas.marginMps;
        session.feasibility = feas;
        if (!prev || prev.feasible !== feas.feasible ||
            (feas.teiDvMps !== null && prev.teiDvMps !== null && Math.abs(feas.teiDvMps - prev.teiDvMps) > 5))
          event('feasibility', feas);
      }
      if (!session.peaks) session.peaks = { contextLost: 0 };
      var pk = session.peaks;
      function peak(name, v) {
        /* log227c: a zero placeholder census created peak
         * total=0MiB, masking the real peak line as measured
         * zero. Non-positive residency/count readings are
         * unknown, never a peak. */
        if (v === null || !(v > 0)) return false;
        if (!pk[name] || v > pk[name].v) { pk[name] = { v: v, t: tMs, phase: String(state.phase || phase).slice(0, 48) }; return true; }
        return false;
      }
      var totalBefore = pk.totalMiB ? pk.totalMiB.v : 0;
      var progBefore = pk.programs ? pk.programs.v : 0;
      peak('totalMiB', pickNum(r, ['residencyTotalMiBEstimate', 'totalMiBEstimate']));
      peak('widerTotalMiB', num(r.residencyWiderTotalMiBEstimate)); /*194*/
      peak('textureMiB', num(r.textureMiBEstimate));
      peak('geometryMiB', num(r.geometryMiBEstimate));
      peak('jsHeapMiB', num(r.jsHeapMiB));
      peak('textures', num(r.textures));
      peak('geometries', num(r.geometries));
      peak('drawCalls', num(r.drawCalls));
      if (peak('programs', num(state.programs) !== null ? num(state.programs) : num(r.programs))) {
        var bySrc = state.programsBySource, top = null, topN = -1;
        if (bySrc && typeof bySrc === 'object') Object.keys(bySrc).slice(0, 40).forEach(function (k) {
          var v = bySrc[k];
          var n = num(typeof v === 'object' && v !== null ? pickNum(v, ['count', 'added', 'total', 'programs']) : v);
          if (n !== null && n > topN) { topN = n; top = k; }
        });
        if (top) pk.programs.topSource = String(top).slice(0, 48) + ':' + topN;
      }
      /* log227c fps minimum, program burst and census validity:
       * fps 9.3->0.7, burst 7->213 and stale/zero census were
       * the log signatures, yet none survived extraction. */
      var fpsV = num(state.fps);
      if (fpsV !== null && fpsV > 0 && (!pk.fpsMin || fpsV < pk.fpsMin.v))
        pk.fpsMin = { v: fpsV, t: tMs, phase: String(state.phase || phase).slice(0, 48) };
      var progV = num(state.programs) !== null ? num(state.programs) : num(r.programs);
      if (progV !== null && lastPrograms227 !== null && progV > lastPrograms227) {
        var burstDelta = Math.round(progV - lastPrograms227);
        if (!pk.programBurst || burstDelta > pk.programBurst.delta)
          pk.programBurst = { from: Math.round(lastPrograms227), to: Math.round(progV),
            delta: burstDelta, t: tMs, phase: String(state.phase || phase).slice(0, 48) };
      }
      if (progV !== null) lastPrograms227 = progV;
      /* maxq228c peaks: dispose backlog/bytes + first-use (owner
       * 1244 / 27MB / 65) survive extraction like programs do. */
      peak('evictionPending', num(state.evictionPending));
      var gpuPk228 = (state.gpuRelease && typeof state.gpuRelease === 'object') ? state.gpuRelease : {};
      if (num(gpuPk228.disposeQueuedBytes) !== null)
        peak('disposeMiB', Math.round(num(gpuPk228.disposeQueuedBytes) / 104857.6) / 10);
      var paPk228 = (state.programAudit && typeof state.programAudit === 'object') ? state.programAudit : {};
      peak('firstUse', num(paPk228.firstUseAfterPadSettle) !== null ? num(paPk228.firstUseAfterPadSettle) : num(state.firstUse));
      var validity227 = censusValidityFrom(r);
      if (!session.census) session.census = { samples: 0, fresh: 0, unaged: 0, partial: 0, deferred: 0, stale: 0, missingZero: 0 };
      session.census.samples++;
      session.census.lastValidity = validity227;
      session.census.lastAgeMs = num(r.censusAgeMs);
      session.census.seq = num(r.censusSeq194) !== null ? num(r.censusSeq194) : num(r.censusSeq);
      if (validity227 === 'missing-zero') session.census.missingZero++;
      else if (session.census[validity227] !== undefined) session.census[validity227]++;
      /* Only material new peaks become events; the peak record itself
         rides every flush, so a tab kill keeps it either way. */
      if ((pk.totalMiB && pk.totalMiB.v - totalBefore >= 32) ||
          (pk.programs && pk.programs.v - progBefore >= 16))
        event('residency-peak', { totalMiB: pk.totalMiB ? pk.totalMiB.v : null,
          programs: pk.programs ? pk.programs.v : null, phase: state.phase || phase });
    }

    function snapshot(reason) {
      if (!session || !provider) return null;
      var state;
      try { state = provider() || {}; } catch (e) { state = { providerError: String(e && e.message || e).slice(0, 200) }; }
      state = sanitize(state) || {};
      updateDerived(state);
      state.frame = frameStats();
      state.elapsedMs = Math.round(nowFn() - startedAt);
      session.lastState = state;
      var now = nowFn();
      /* Sampled change events, never per-frame: camera target/mode or
         a distance move >10%, phase change, LOD transition burst. */
      var cam = state.camera || {};
      var camKey = [cam.mode || '', cam.target || '', cam.distanceM ? Math.round(Math.log10(Math.max(1, cam.distanceM)) * 10) : ''].join('|');
      if (camKey && camKey !== lastCameraKey) {
        if (lastCameraKey) event('camera', cam);
        lastCameraKey = camKey;
      }
      if (state.phase && state.phase !== lastPhase) {
        if (lastPhase) event('phase', { from: lastPhase, to: state.phase });
        lastPhase = state.phase;
      }
      var lodT = state.lod && state.lod.transitions;
      if (typeof lodT === 'number') {
        if (lastLodTransitions !== null && lodT !== lastLodTransitions)
          event('lod', { transitionsDelta: lodT - lastLodTransitions, hidden: state.lod.hidden || null, pendingShow: state.lod.pendingShow || 0, cabinPending: state.lod.cabinPending || 0, cabinRevealedTotal: state.lod.cabinRevealedTotal || 0, viewCycle: state.lod.viewCycle || null });
        lastLodTransitions = lodT;
      }
      if (reason === 'manual' || now - lastSnapshotEventAt >= SNAPSHOT_EVENT_MS) {
        lastSnapshotEventAt = now;
        event('snapshot', summarizeState(state)); /* deep-local-55: key parts only, full state in lastState */
      }
      /* Periodic snapshots only schedule the throttled write; a manual
         snapshot (copy/view/exit) flushes immediately. Writing up to
         200 KB to localStorage every 2 s on an iPhone would make the
         recorder part of the jank it is measuring. */
      if (reason === 'manual') flush(); else scheduleFlush();
      return state;
    }

    function start(mode, device) {
      if (world && mode !== world) return null; /* deep-local-89: a world recorder never records the other world */
      if (session) payload.previousUnclean = session; /* keep last log across refresh/new session */
      startedAt = nowFn();
      session = {
        mode: mode || 'unknown', startedWall: wallFn(), cleanExit: false, exitReason: null,
        /* Build stamp (2026-12-14): owner logs must prove which build
         * ran — a stale-cache session otherwise looks like a fix that
         * never landed. */
        build: (root && root.UniverseBuild && root.UniverseBuild.stamp) || 'unknown (pre-stamp build)',
        device: sanitize(device || {}), events: [], lastState: null, dropped: 0, selfDebug: newSelfDebug229() /* sep229d */
      };
      payload.current = session;
      frameHead = 0; frameFilled = 0; longFrames = 0; frameCount = 0;
      lastSnapshotEventAt = 0; lastCameraKey = ''; lastLodTransitions = null; lastPhase = ''; lastUsedDv = null; lastDvPhase = ''; lastPrograms227 = null; lastStallEventAt229 = -Infinity;
      event('session', { mode: session.mode, device: session.device }, true);
      if (snapshotTimer && clearTick) clearTick(snapshotTimer);
      if (setTick) {
        snapshotTimer = setTick(function () { snapshot(); }, snapshotMs);
        if (snapshotTimer && snapshotTimer.unref) snapshotTimer.unref();
      }
      flush();
      return session;
    }

    function cleanExit(reason) {
      if (!session) return;
      /* sep229d: direct cleanExit('visibility-hidden'/'pagehide')
       * without a preceding visibility event still starts the
       * hidden-duration pairing resume() completes. */
      if ((reason === 'visibility-hidden' || reason === 'pagehide') &&
          ensureSD229(session).resume.hiddenAtMs === null)
        noteResume229(session.selfDebug, 'hidden', Math.round(nowFn() - startedAt));
      event('exit', { reason: reason || 'clean' }, true);
      session.cleanExit = true;
      session.exitReason = reason || 'clean';
      snapshot('manual');
      flush();
    }
    function resume(reason) {
      if (!session) return;
      session.cleanExit = false;
      session.exitReason = null;
      event('resume', { reason: reason || 'visible' }, true);
      flush();
    }

    return {
      start: start,
      event: event,
      snapshot: snapshot,
      flush: flush,
      cleanExit: cleanExit,
      resume: resume,
      setProvider: function (fn) { provider = fn; },
      frame: function (dtMs) {
        /* sep229d: dt>5000 was discarded entirely — the worst
         * stalls (freeze/context/hidden return) were invisible.
         * Now every gap is accounted: a gap on the first frame
         * after resume is resume timing, any other >250ms gap is
         * a stall attributed to the last snapshot phase. */
        if (!session || !(dtMs > 0) || !Number.isFinite(dtMs)) return;
        var sd229 = ensureSD229(session), t229 = Math.round(nowFn() - startedAt);
        ensureFlight290(sd229).lastFrameAtMs = t229; /* root290 crash precursor */
        sd229.stall.frames++;
        var resumeFrame229 = sd229.resume.pendingFirstFrameAtMs !== null;
        if (resumeFrame229) {
          var delay229 = Math.max(0, t229 - sd229.resume.pendingFirstFrameAtMs);
          sd229.resume.firstFrameAfterResumeMs = delay229;
          sd229.resume.firstFrameGapMs = Math.round(dtMs);
          if (sd229.resume.maxFirstFrameAfterResumeMs === null || delay229 > sd229.resume.maxFirstFrameAfterResumeMs)
            sd229.resume.maxFirstFrameAfterResumeMs = delay229;
          sd229.resume.pendingFirstFrameAtMs = null;
          event('resume-first-frame', { delayMs: delay229, gapMs: Math.round(dtMs), phase: lastPhase || null }, true);
        } else if (dtMs > 250) {
          var st229 = sd229.stall, ph229 = String(lastPhase || 'unknown').slice(0, 48);
          st229.count250++; st229.total250Ms += Math.round(dtMs);
          if (dtMs > 1000) st229.count1000++;
          if (st229.maxMs === null || dtMs > st229.maxMs) {
            st229.maxMs = Math.round(dtMs); st229.maxAtMs = t229; st229.maxPhase = ph229;
          }
          var bp229 = st229.byPhase[ph229];
          if (!bp229 && Object.keys(st229.byPhase).length < 16)
            bp229 = st229.byPhase[ph229] = { count: 0, maxMs: 0, totalMs: 0 };
          if (bp229) { bp229.count++; bp229.totalMs += Math.round(dtMs); if (dtMs > bp229.maxMs) bp229.maxMs = Math.round(dtMs); }
          if (dtMs > 1000 && t229 - lastStallEventAt229 >= 5000) {
            lastStallEventAt229 = t229;
            event('stall', { gapMs: Math.round(dtMs), phase: ph229, count1000: st229.count1000 }, true);
          }
        }
        /* sep229d: resume gap is hidden/context time, not a frame
         * duration — keep it out of median/p95/longFrames. */
        if (resumeFrame229) return;
        frameCount++;
        if (dtMs > 50) longFrames++;
        frameSamples[frameHead] = dtMs;
        frameHead = frameHead + 1 === frameSamples.length ? 0 : frameHead + 1;
        if (frameFilled < frameSamples.length) frameFilled++;
      },
      current: function () { return session; },
      previousUnclean: function () { return payload.previousUnclean; },
      clearPrevious: function () { payload.previousUnclean = null; flush(); },
      currentLog: function () { snapshot('manual'); return formatLog(session); },
      previousLog: function () { return formatLog(payload.previousUnclean); },
      report: function () {
        return {
          active: !!session, mode: session && session.mode, world: world, storageKey: key,
          events: session ? session.events.length : 0,
          dropped: session ? session.dropped || 0 : 0,
          previousUnclean: !!payload.previousUnclean,
          storageErrors: storageErrors,
          corruptSnapshotsDiscarded: corruptSnapshotsDiscarded,
          frame: frameStats(),
          attribution: session ? session.attribution || null : null,
          feasibility: session ? session.feasibility || null : null,
          peaks: session ? session.peaks || null : null,
          census: session ? session.census || null : null,
          selfDebug: session ? session.selfDebug || null : null, /* sep229d */
          lastState: session ? session.lastState : null
        };
      },
      _payload: function () { return payload; }
    };
  }

  /* ---------------- browser singleton + UI ---------------- */
  var recorder = null;
  function deviceInfo() {
    var nav = root.navigator || {};
    /* No WebGL probe here: creating a throwaway context on an
       iPhone (tight context/memory budget) to read a renderer string
       could itself contribute to the crash being recorded. The app
       provider reports the real renderer's string from the existing
       context in residency state. */
    return {
      userAgent: nav.userAgent || null,
      deviceMemory: nav.deviceMemory || null,
      hardwareConcurrency: nav.hardwareConcurrency || null,
      dpr: root.devicePixelRatio || null,
      viewport: root.innerWidth ? [root.innerWidth, root.innerHeight] : null,
      renderer: null
    };
  }

  function downloadLog(text, name) {
    try {
      var blob = new Blob([text], { type: 'text/plain' });
      var url = URL.createObjectURL(blob);
      var a = root.document.createElement('a');
      a.href = url; a.download = name || 'universe-flight-recorder.log';
      root.document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    } catch (e) { /* copy path remains */ }
  }
  /* deep-local-55 tight key-parts extraction: header + derived
     summary lines + deduped key events (<=240 chars, <=48) + peak +
     ONE extracted last-state line. Raw snapshot JSON is never copied
     (old version pasted up to 900 chars of it); fields are parsed out
     and the rest discarded, so old-format logs extract tight too. */
  function tailLog(text) {
    var lines = String(text || '').split('\n');
    var header = [], summary = [], events = [], seen = {}, peak = 0, lastSnap = '';
    var keep = /^(UNIVERSE|Mode:|Build:|Started:|Ended|Device:)/;
    var summ = /^(DV BY PHASE:|PERIAPSIS MIN:|TEI\/CAPTURE:|RESIDENCY PEAK:|UNIT FRAME:|CENSUS:|SPLASH\/CONTACT:|GEOMETRY\/TEXTURE PEAK:|STALL:|RESUME:|SEPARATION:|PHASE TIMING:|WARP\/FUEL:|FLIGHT281:|ESCAPE282:|FLIGHT290:|MOON291:|SELF-DEBUG:)/; /* log227c + sep229d self-debug in key parts */
    var key = /phase \{|launch-plan|launch-window|handoff|separation|SECO|dragon|departure|guidance|feasibility|residency-peak|error|Error|context|freeze|stuck|clock-gap|visibility|resume|interruption|stall|splash|contact|gate \{"state":"(ready|error)|anticipation|destination-precompile|capsule-compile|warmup/i; /* sep229d */ /* log227c plain anticipation events (level/reasons) were not key events */
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      var m = /total-residency-(\d+)MiB|totalMiBEstimate"?:\s*([0-9.]+)|"totalMiB":\s*([0-9.]+)|total=([0-9.]+)MiB/.exec(l);
      var v = m ? parseFloat(m[1] || m[2] || m[3] || m[4]) : 0;
      if (v > peak) peak = v;
      if (/\] snapshot /.test(l)) { lastSnap = l; continue; }
      if (summ.test(l)) { if (!seen[l]) { seen[l] = 1; summary.push(l.slice(0, 950)); } continue; } /* sep229d verdict/phase lines are longer */
      if (keep.test(l)) { header.push(l.slice(0, 240)); continue; }
      if (/^\[/.test(l) && key.test(l) && events.length < 48) { /* sep229d lastState JSON fragments are not events */
        var sig = l.replace(/^\[[^\]]+\]\s*/, '').slice(0, 90);
        if (!seen[sig]) { seen[sig] = 1; events.push(l.length > 240 ? l.slice(0, 240) + '…' : l); }
      }
    }
    var out = header.concat(summary, events);
    if (peak && !summary.some(function (x) { return x.indexOf('RESIDENCY PEAK') === 0; }))
      out.push('RESIDENCY PEAK ≈' + peak + ' MiB');
    if (lastSnap) {
      var js = lastSnap.slice(lastSnap.indexOf('{'));
      var st = null;
      try { st = JSON.parse(js); } catch (e) { st = null; }
      if (st) {
        var sm = summarizeState(st), g2 = sm.guidance || {}, mi = sm.mission || {}, rr = sm.residency || {};
        var parts = ['phase=' + (sm.phase || '?')];
        if (sm.camera && sm.camera.capsuleDistanceM !== null) parts.push('capsuleDistanceM=' + sm.camera.capsuleDistanceM);
        if (g2.phase) parts.push('guidance=' + g2.phase);
        if (g2.usedDvMps !== null && g2.usedDvMps !== undefined) parts.push('usedDvMps=' + g2.usedDvMps);
        if (g2.fuelKg !== null && g2.fuelKg !== undefined) parts.push('fuelKg=' + g2.fuelKg);
        if (mi.altKm !== null && mi.altKm !== undefined) parts.push('altKm=' + mi.altKm); /* sep229d */
        if (mi.ret) parts.push('ret=' + (mi.ret.rvPhase || '?') + ' contactSpeedMps=' + mi.ret.contactSpeedMps +
          ' surfaceContact=' + mi.ret.surfaceContact + ' water=' + mi.ret.waterContact + ' floating=' + mi.ret.floating);
        if (rr.textures !== null && rr.textures !== undefined) parts.push('textures=' + rr.textures + ' geometries=' + rr.geometries +
          ' texMiB=' + rr.textureMiB + ' geoMiB=' + rr.geometryMiB + ' drawCalls=' + rr.drawCalls);
        if (mi.periKm !== null && mi.periKm !== undefined) parts.push('periKm=' + mi.periKm);
        if (mi.apoKm !== null && mi.apoKm !== undefined) parts.push('apoKm=' + mi.apoKm);
        if (rr.totalMiB !== null) parts.push('residencyTotalMiB=' + rr.totalMiB);
        if (rr.censusValidity) parts.push('census=' + rr.censusValidity + (rr.censusAgeMs !== null ? '/' + rr.censusAgeMs + 'ms' : '/age-null'));
        if (sm.programs !== null) parts.push('programs=' + sm.programs);
        if (sm.fps !== null && sm.fps !== undefined) parts.push('fps=' + sm.fps);
        if (sm.warmup) parts.push('warmup=' + sm.warmup.compiled + '/' + sm.warmup.total + (sm.warmup.complete ? ' complete' : ''));
        if (sm.wantedCold !== null && sm.wantedCold !== undefined) parts.push('wantedCold=' + sm.wantedCold);
        if (sm.launchWindow) parts.push('window=' + sm.launchWindow + (sm.launchT !== undefined ? '@T' + (sm.launchT >= 0 ? '+' : '') + sm.launchT : '')); /* maxq228c */
        if (sm.dispose && (sm.dispose.evictionPending !== null || sm.dispose.gpuQueued !== null))
          parts.push('dispose=' + sm.dispose.evictionPending + '/gpu' + sm.dispose.gpuQueued + (sm.dispose.gpuMiB !== null ? '/' + sm.dispose.gpuMiB + 'MiB' : ''));
        if (sm.firstUse !== null && sm.firstUse !== undefined) parts.push('firstUse=' + sm.firstUse);
        if (sm.anticipation && sm.anticipation.level) parts.push('anticipation=' + sm.anticipation.level +
          (sm.anticipation.reasons && sm.anticipation.reasons.length ? '(' + sm.anticipation.reasons.join(',') + ')' : ''));
        if (sm.frame && sm.frame.medianMs !== undefined) parts.push('frameMedianMs=' + sm.frame.medianMs + ' p95Ms=' + sm.frame.p95Ms);
        if (sm.feasibility) parts.push('feasibility=' + JSON.stringify(sm.feasibility));
        if (sm.camera && sm.camera.frameAudit) parts.push('unitFrame=' + (sm.camera.unitFrame || '?') + '/' + sm.camera.frameAudit.ok + ' rootScale=' + sm.camera.frameAudit.rootScale);
        out.push('LAST STATE: ' + parts.join(' ').slice(0, 640)); /* sep229d splash/geometry fields */
      } else {
        /* Truncated snapshot JSON: regex-extract only the key fields. */
        var grab = function (re) { var mm = re.exec(lastSnap); return mm ? mm[1] : null; };
        var bits = [];
        var ph = grab(/"phase":"([^"]{1,48})"/); if (ph) bits.push('phase=' + ph);
        var cd = grab(/"capsuleDistanceM":([0-9.]+)/); if (cd) bits.push('capsuleDistanceM=' + cd);
        var ud = grab(/"usedDvMps":([0-9.]+)/); if (ud) bits.push('usedDvMps=' + ud);
        var pk2 = grab(/"periKm":([0-9.]+)/); if (pk2) bits.push('periKm=' + pk2);
        var cs229 = grab(/"contactSpeedMps":([0-9.]+)/); if (cs229) bits.push('contactSpeedMps=' + cs229); /* sep229d */
        var ak229 = grab(/"altKm":(-?[0-9.]+)/); if (ak229) bits.push('altKm=' + ak229);
        var gm229 = grab(/"geometryMiBEstimate":([0-9.]+)/); if (gm229) bits.push('geometryMiB=' + gm229);
        if (bits.length) out.push('LAST STATE (truncated snapshot): ' + bits.join(' '));
      }
    }
    return out.join('\n');
  }
  function copyLog(text, btn) {
    var done = function () { if (btn) { var old = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(function () { btn.textContent = old; }, 2000); } };
    if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
      root.navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      try {
        var ta = root.document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;inset:auto 0 0 0;height:40vh;z-index:400';
        root.document.body.appendChild(ta); ta.select();
        root.document.execCommand('copy'); ta.remove(); done();
      } catch (e) { /* view path remains */ }
    }
  }

  function installUI(rec) {
    var doc = root.document;
    if (!doc || !doc.body || doc.getElementById('flightRecorderUI')) return;
    var wrap = doc.createElement('div');
    wrap.id = 'flightRecorderUI';
    var narrow = root.matchMedia && root.matchMedia('(max-width:700px)').matches;
    wrap.style.cssText = 'position:fixed;left:calc(8px + env(safe-area-inset-left));bottom:calc(' + (narrow ? '104px' : '8px') + ' + env(safe-area-inset-bottom));z-index:9999;pointer-events:auto;font:12px/1.45 system-ui,sans-serif;color:#f4f5f7;text-shadow:0 1px 3px #000;max-width:min(92vw,430px);max-height:calc(100dvh - 120px);overflow:auto';
    var prev = rec.previousUnclean();
    wrap.innerHTML =
      (prev ? '<div id="frPrev" style="background:rgba(20,8,16,.82);border:1px solid #ed89ba;border-radius:12px;padding:10px 12px;margin-bottom:8px">' +
        '<b>' + (prev.cleanExit ? 'Last session log kept (refresh does not clear it).' : 'Last session ended unexpectedly.') + '</b><br><span style="color:#d8c9d4">The flight recorder kept its log. Copy it and paste it to Muse.</span>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
         '<button type="button" id="frPrevView">View log</button><button type="button" id="frPrevCopy">Copy log</button><button type="button" id="frPrevCopyTail">Copy key parts</button>' +
        '<button type="button" id="frPrevDownload">Download .log</button><button type="button" id="frPrevDismiss">Dismiss</button></div></div>' : '') +
      '<div id="frPanel" hidden style="background:rgba(5,8,14,.9);border:1px solid rgba(255,255,255,.25);border-radius:12px;padding:10px 12px;margin-bottom:8px">' +
      '<div id="frReadout" style="white-space:pre-wrap;font-variant-numeric:tabular-nums">Recorder idle — enter Simulation or Observation.</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
       '<button type="button" id="frView">View log</button><button type="button" id="frCopy">Copy log</button><button type="button" id="frCopyTail">Copy key parts</button>' +
      '<button type="button" id="frDownload">Download .log</button></div>' +
      '<pre id="frLog" hidden style="max-height:38vh;overflow:auto;white-space:pre-wrap;word-break:break-word;background:rgba(0,0,0,.55);border-radius:8px;padding:8px;margin:8px 0 0;font-size:10.5px"></pre></div>' +
      '<button type="button" id="frToggle" aria-expanded="false" title="Flight recorder — session log and live residency" ' +
      'style="min-width:44px;min-height:44px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(5,8,14,.45);color:#f4f5f7;cursor:pointer">◉ Log</button>';
    doc.body.appendChild(wrap);
    var panel = doc.getElementById('frPanel'), toggle = doc.getElementById('frToggle'),
        readout = doc.getElementById('frReadout'), logEl = doc.getElementById('frLog');
    // Keep previous logs accessible without blocking ignition or camera controls.
    const saved=doc.getElementById('frPrev');
    if(saved&&panel.prepend)panel.prepend(saved);
    if(saved&&!prev.cleanExit)toggle.textContent='● Log';
    var readoutTimer = null;
    function showLog(text) { panel.hidden = false; logEl.hidden = false; logEl.textContent = text; toggle.setAttribute('aria-expanded', 'true'); }
    function refreshReadout() {
      var r = rec.report(), s = r.lastState || {}, res = s.residency || {}, q = s.queue || {}, f = r.frame || {};
      readout.textContent = r.active
        ? 'Recorder: ' + r.mode + ' · events ' + r.events + (r.dropped ? ' (dropped ' + r.dropped + ')' : '') +
          '\nPhase: ' + (s.phase || '—') + ' · camera ' + ((s.camera && (s.camera.mode || s.camera.target)) || '—') +
          (s.camera && s.camera.distanceM ? ' · ' + Math.round(s.camera.distanceM) + ' m' : '') +
          '\nTextures ' + (res.textures != null ? res.textures : '—') + ' · geometries ' + (res.geometries != null ? res.geometries : '—') +
          (res.textureMiBEstimate != null ? ' · referenced tex ≈' + res.textureMiBEstimate + ' MiB' : '') +
          '\nQueue running ' + (q.running != null ? q.running : '—') + ' · waiting ' + (q.queued != null ? q.queued : '—') +
          '\nFrame median ' + (f.medianMs != null ? f.medianMs + ' ms' : '—') + ' · p95 ' + (f.p95Ms != null ? f.p95Ms + ' ms' : '—') +
          (r.previousUnclean ? '\nPrevious session ended unexpectedly — copy its log above.' : '')
        : 'Recorder idle — enter Simulation or Observation.' +
          (r.previousUnclean ? '\nPrevious session ended unexpectedly — copy its log above.' : '');
    }
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        if (readoutTimer) { clearInterval(readoutTimer); readoutTimer = null; }
        toggle.focus();
      }
    });
    toggle.onclick = function () {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
      if (!panel.hidden) { rec.snapshot('manual'); refreshReadout(); readoutTimer = setInterval(refreshReadout, 1000); }
      else if (readoutTimer) { clearInterval(readoutTimer); readoutTimer = null; }
    };
    doc.getElementById('frView').onclick = function () { showLog(rec.currentLog()); };
    doc.getElementById('frCopy').onclick = function (e) { copyLog(rec.currentLog(), e.currentTarget); };
    doc.getElementById('frCopyTail').onclick = function (e) { copyLog(tailLog(rec.currentLog()), e.currentTarget); };
    doc.getElementById('frDownload').onclick = function () { downloadLog(rec.currentLog()); };
    if (prev) {
      doc.getElementById('frPrevView').onclick = function () { showLog(rec.previousLog()); };
      doc.getElementById('frPrevCopy').onclick = function (e) { copyLog(rec.previousLog(), e.currentTarget); };
      doc.getElementById('frPrevCopyTail').onclick = function (e) { copyLog(tailLog(rec.previousLog()), e.currentTarget); };
      doc.getElementById('frPrevDownload').onclick = function () { downloadLog(rec.previousLog(), 'universe-flight-recorder-last-session.log'); };
      doc.getElementById('frPrevDismiss').onclick = function () {
        rec.clearPrevious();
        var el = doc.getElementById('frPrev'); if (el) el.remove();
        refreshReadout();
        toggle.focus();
      };
    }
    rec._refreshReadout = refreshReadout;
  }

  if (root && root.document && typeof root.localStorage !== 'undefined') {
    var storage = null;
    /* deep-local-89: the entry lock (set inline in the page head,
       before this deferred script) scopes the record. Missing/
       unknown lock = in-memory only: no shared-key write from a
       page that never declared its world. */
    var bootWorld = (root.__UNIVERSE_ENTRY_LOCK === 'simulation' ||
      root.__UNIVERSE_ENTRY_LOCK === 'observation') ? root.__UNIVERSE_ENTRY_LOCK : null;
    if (bootWorld) {
      try { storage = root.localStorage; storage.getItem(storageKeyFor(bootWorld)); } catch (e) { storage = null; }
    }
    recorder = createFlightRecorder({ storage: storage, world: bootWorld });
    recorder.deviceInfo = deviceInfo;
    recorder.startSession = function (mode) { return recorder.start(mode, deviceInfo()); };
    var attachedCanvases = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
    recorder.attachCanvas = function (canvas) {
      if (!canvas || !canvas.addEventListener) return;
      if (attachedCanvases) { if (attachedCanvases.has(canvas)) return; attachedCanvases.add(canvas); }
      canvas.addEventListener('webglcontextlost', function () { recorder.event('context', { state: 'lost' }, true); });
      canvas.addEventListener('webglcontextrestored', function () { recorder.event('context', { state: 'restored' }, true); });
    };
    root.addEventListener('error', function (e) {
      recorder.event('error', { message: String(e.message || 'error').slice(0, 300), source: String(e.filename || '').split('/').pop(), line: e.lineno || null }, true);
    });
    root.addEventListener('unhandledrejection', function (e) {
      recorder.event('error', { message: 'unhandledrejection: ' + String(e.reason && e.reason.message || e.reason).slice(0, 280) }, true);
    });
    root.document.addEventListener('visibilitychange', function () {
      if (root.document.hidden) { recorder.event('visibility', { state: 'hidden' }, true); recorder.cleanExit('visibility-hidden'); }
      else recorder.resume('visibility-visible');
    });
    root.addEventListener('pagehide', function () { recorder.cleanExit('pagehide'); });
    root.addEventListener('pageshow', function (e) { if (e.persisted) recorder.resume('pageshow-bfcache'); });
    if (root.document.body) installUI(recorder);
    else root.document.addEventListener('DOMContentLoaded', function () { installUI(recorder); });
  }

  return { createFlightRecorder: createFlightRecorder, formatLog: formatLog, tailLog: tailLog, selfDebugLines: selfDebugLines229, /* sep229d */ sanitize: sanitize, summarizeState: summarizeState, censusValidityFrom: censusValidityFrom, feasibilityFrom: feasibilityFrom, recorder: recorder, STORAGE_KEY: STORAGE_KEY, storageKeyFor: storageKeyFor };
});
