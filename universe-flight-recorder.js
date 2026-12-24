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
  var KEEP_KEY_194 = /^(residencyTotalMiBEstimate|residencyWiderTotalMiBEstimate|censusWider193|censusAgeMs|censusSeq194|censusDeferred|censusPartial|censusNodes|censusRoots|referencedTextures|textureMiBEstimate|geometryMiBEstimate|cpuImageMiBEstimate|textureMiBBySize|textureFormats191|cpuReleased191|procedural192|rgbaIdentity192)$/;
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
        if (KEEP_KEY_194.test(allKeys[ki])) keys.push(allKeys[ki]); /*194*/
      for (var i = 0; i < keys.length; i++) {
        if (SENSITIVE_KEY.test(keys[i])) continue;
        try { out[keys[i]] = sanitize(value[keys[i]], depth + 1, deep194 || keys[i] === 'residency'); } catch (e) { out[keys[i]] = '[unreadable]'; }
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
      captureDvMps: pick(['captureDvMps']),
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
  function summarizeState(state) {
    if (!state || typeof state !== 'object') return {};
    var g = state.guidance || {}, m = state.mission || {}, r = state.residency || {}, c = state.camera || {};
    var out = { phase: state.phase || null, warp: num(state.warp), paused: !!state.paused,
      camera: { mode: c.mode || null, capsuleDistanceM: num(c.capsuleDistanceM), padDistanceM: num(c.padDistanceM),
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
        textureMiB: num(r.textureMiBEstimate), geometryMiB: num(r.geometryMiBEstimate),
        textures: num(r.textures), geometries: num(r.geometries), jsHeapMiB: num(r.jsHeapMiB),
        drawCalls: num(r.drawCalls) },
      programs: num(state.programs), fps: num(state.fps),
      evictionPending: num(state.evictionPending),
      queue: state.queue ? { running: num(state.queue.running), queued: num(state.queue.queued) } : null,
      frame: state.frame || null };
    if (state.guidance) out.guidance = { phase: g.phase || null, usedDvMps: pickNum(g, ['usedDvMps', 'usedDeltaVMps']),
      fuelKg: num(g.fuelKg), apoAltKm: num(g.apoAltKm), planeDeg: num(g.planeDeg),
      moonDistKm: num(g.moonDistKm), appliedWarp: num(g.appliedWarp), lastBurnAgoS: num(g.lastBurnAgoS) };
    if (state.mission) out.mission = { t: num(m.t), phase: m.phase || null, periKm: num(m.periKm),
      apoKm: num(m.apoKm), seco: m.seco != null ? !!m.seco : null };
    var feas = feasibilityFrom(state);
    if (feas) out.feasibility = feas;
    if (state.anticipation && typeof state.anticipation === 'object')
      out.anticipation = { level: state.anticipation.level || null };
    return out;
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
    if (pk && (pk.totalMiB || pk.programs || pk.jsHeapMiB || pk.contextLost)) {
      var pkParts = [];
      if (pk.totalMiB) pkParts.push('total=' + pk.totalMiB.v + 'MiB@' + Math.round(pk.totalMiB.t / 1000) + 's ' + (pk.totalMiB.phase || ''));
      if (pk.textureMiB) pkParts.push('tex=' + pk.textureMiB.v + 'MiB');
      if (pk.programs) pkParts.push('programs=' + pk.programs.v + '@' + Math.round(pk.programs.t / 1000) + 's ' + (pk.programs.phase || '') +
        (pk.programs.topSource ? ' top=' + pk.programs.topSource : ''));
      if (pk.jsHeapMiB) pkParts.push('heap=' + pk.jsHeapMiB.v + 'MiB');
      if (pk.textures) pkParts.push('textures=' + pk.textures.v);
      if (pk.geometries) pkParts.push('geometries=' + pk.geometries.v);
      pkParts.push('contextLost=' + (pk.contextLost || 0));
      lines.push('RESIDENCY PEAK: ' + pkParts.join(' '));
    }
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
        if (v === null) return false;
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
        device: sanitize(device || {}), events: [], lastState: null, dropped: 0
      };
      payload.current = session;
      frameHead = 0; frameFilled = 0; longFrames = 0; frameCount = 0;
      lastSnapshotEventAt = 0; lastCameraKey = ''; lastLodTransitions = null; lastPhase = ''; lastUsedDv = null; lastDvPhase = '';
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
        if (!session || !(dtMs > 0) || dtMs > 5000) return;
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
    var summ = /^(DV BY PHASE:|PERIAPSIS MIN:|TEI\/CAPTURE:|RESIDENCY PEAK:|UNIT FRAME:)/;
    var key = /phase \{|launch-plan|launch-window|handoff|separation|SECO|dragon|departure|guidance|feasibility|residency-peak|error|Error|context|freeze|stuck|gate \{"state":"(ready|error)|anticipation-preflight|destination-precompile|capsule-compile/i;
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      var m = /total-residency-(\d+)MiB|totalMiBEstimate"?:\s*([0-9.]+)|"totalMiB":\s*([0-9.]+)|total=([0-9.]+)MiB/.exec(l);
      var v = m ? parseFloat(m[1] || m[2] || m[3] || m[4]) : 0;
      if (v > peak) peak = v;
      if (/\] snapshot /.test(l)) { lastSnap = l; continue; }
      if (summ.test(l)) { if (!seen[l]) { seen[l] = 1; summary.push(l.slice(0, 300)); } continue; }
      if (keep.test(l)) { header.push(l.slice(0, 240)); continue; }
      if (key.test(l) && events.length < 48) {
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
        if (mi.periKm !== null && mi.periKm !== undefined) parts.push('periKm=' + mi.periKm);
        if (mi.apoKm !== null && mi.apoKm !== undefined) parts.push('apoKm=' + mi.apoKm);
        if (rr.totalMiB !== null) parts.push('residencyTotalMiB=' + rr.totalMiB);
        if (sm.programs !== null) parts.push('programs=' + sm.programs);
        if (sm.frame && sm.frame.medianMs !== undefined) parts.push('frameMedianMs=' + sm.frame.medianMs + ' p95Ms=' + sm.frame.p95Ms);
        if (sm.feasibility) parts.push('feasibility=' + JSON.stringify(sm.feasibility));
        if (sm.camera && sm.camera.frameAudit) parts.push('unitFrame=' + (sm.camera.unitFrame || '?') + '/' + sm.camera.frameAudit.ok + ' rootScale=' + sm.camera.frameAudit.rootScale);
        out.push('LAST STATE: ' + parts.join(' ').slice(0, 400));
      } else {
        /* Truncated snapshot JSON: regex-extract only the key fields. */
        var grab = function (re) { var mm = re.exec(lastSnap); return mm ? mm[1] : null; };
        var bits = [];
        var ph = grab(/"phase":"([^"]{1,48})"/); if (ph) bits.push('phase=' + ph);
        var cd = grab(/"capsuleDistanceM":([0-9.]+)/); if (cd) bits.push('capsuleDistanceM=' + cd);
        var ud = grab(/"usedDvMps":([0-9.]+)/); if (ud) bits.push('usedDvMps=' + ud);
        var pk2 = grab(/"periKm":([0-9.]+)/); if (pk2) bits.push('periKm=' + pk2);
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

  return { createFlightRecorder: createFlightRecorder, formatLog: formatLog, tailLog: tailLog, sanitize: sanitize, summarizeState: summarizeState, feasibilityFrom: feasibilityFrom, recorder: recorder, STORAGE_KEY: STORAGE_KEY, storageKeyFor: storageKeyFor };
});
