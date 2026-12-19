/* universe-flight-recorder.js — one rolling diagnostic log per session.
 *
 * Owner request (2026-12-12): after the iPhone 12 mini kept crashing
 * when dragging closer at the pad, he asked for "a log or something
 * that tells what cause the crash so you can see it live for each
 * simulation.. like just one file that rewrite on each simulation".
 *
 * Design: exactly one localStorage record. Each Simulation (and
 * Observation) entry overwrites the current session in that record.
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

  var STORAGE_KEY = 'universe.flightRecorder.v1';
  var MAX_EVENTS = 500;
  var MAX_BYTES = 200 * 1024;
  var FLUSH_MS = 3000; /* batch207 */
  var SNAPSHOT_MS = 2000;
  var SNAPSHOT_EVENT_MS = 5000;
  var EVENT_RATE_PER_SEC = 40;
  var CRITICAL = { session: 1, gate: 1, error: 1, context: 1, mode: 1, exit: 1, resume: 1, visibility: 1, interruption: 1, 'clock-gap': 1 };
  var SENSITIVE_KEY = /token|password|passwd|secret|cookie|authorization|email|session_?id|user_?id|account/i;

  function sanitize(value, depth) {
    depth = depth || 0;
    if (value === null || value === undefined) return null;
    var t = typeof value;
    if (t === 'number') return Number.isFinite(value) ? Math.round(value * 1000) / 1000 : null;
    if (t === 'boolean') return value;
    if (t === 'string') return value.slice(0, 300);
    if (depth >= 3) return '[depth]';
    if (Array.isArray(value)) return value.slice(0, 20).map(function (v) { return sanitize(v, depth + 1); });
    if (t === 'object') {
      var out = {}, keys = Object.keys(value).slice(0, 40);
      for (var i = 0; i < keys.length; i++) {
        if (SENSITIVE_KEY.test(keys[i])) continue;
        try { out[keys[i]] = sanitize(value[keys[i]], depth + 1); } catch (e) { out[keys[i]] = '[unreadable]'; }
      }
      return out;
    }
    return String(value).slice(0, 120);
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
    var key = opts.key || STORAGE_KEY;
    var maxEvents = opts.maxEvents || MAX_EVENTS;
    var maxBytes = opts.maxBytes || MAX_BYTES;
    var flushMs = opts.flushMs || FLUSH_MS;
    var snapshotMs = opts.snapshotMs || SNAPSHOT_MS;
    var ratePerSec = opts.eventRatePerSec || EVENT_RATE_PER_SEC;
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
    var eventStamps = [];
    /* Frame times in a fixed 300-slot ring with a write head: the
       old push+shift() memmoved 300 numbers on EVERY frame once the
       ring filled. frameFilled counts valid slots before it wraps. */
    var frameSamples = new Array(300), frameHead = 0, frameFilled = 0;
    var longFrames = 0, frameCount = 0;
    var lastSnapshotEventAt = 0, lastCameraKey = '', lastLodTransitions = null, lastPhase = '';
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
    function load() {
      if (!storage) return;
      try {
        var raw = storage.getItem(key);
        if (!raw) return;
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
        if (ok) payload = parsed;
        else { corruptSnapshotsDiscarded++; storageErrors++; }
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
      var serialized;
      try { serialized = JSON.stringify(payload); } catch (e) { return null; }
      var excess = serialized.length - maxBytes;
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
      try { return seal(JSON.stringify(payload)); } catch (e) { return null; }
    }
    /* Seal the exact serialized body: checksum is appended as the
       last key, so load can strip it and re-hash the same bytes. */
    function seal(body) {
      try {
        var obj = JSON.parse(body);
        delete obj.checksum;
        var clean = JSON.stringify(obj);
        obj.checksum = checksumOf(clean);
        payload.checksum = obj.checksum;
        return JSON.stringify(obj);
      } catch (e) { return body; }
    }

    function flush() {
      if (flushTimer) { clearTimer && clearTimer(flushTimer); flushTimer = null; }
      if (!storage) return false;
      var serialized = enforceCaps();
      if (serialized === null) { storageErrors++; return false; }
      try { storage.setItem(key, serialized); return true; }
      catch (e) { storageErrors++; return false; }
    }
    function scheduleFlush() {
      if (flushTimer || !setTimer) return;
      flushTimer = setTimer(function () { flushTimer = null; flush(); }, flushMs);
      if (flushTimer && flushTimer.unref) flushTimer.unref();
    }

    function frameStats() {
      if (!frameFilled) return null;
      var sorted = frameSamples.slice(0, frameFilled).sort(function (a, b) { return a - b; });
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
      session.events.push({ t: Math.round(now - startedAt), wall: wallFn(), type: String(type).slice(0, 40), data: sanitize(data) });
      if (session.events.length > maxEvents) session.events.splice(0, session.events.length - maxEvents);
      if (isCritical) flush(); else scheduleFlush();
      return true;
    }

    function snapshot(reason) {
      if (!session || !provider) return null;
      var state;
      try { state = provider() || {}; } catch (e) { state = { providerError: String(e && e.message || e).slice(0, 200) }; }
      state = sanitize(state) || {};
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
        event('snapshot', state);
      }
      /* Periodic snapshots only schedule the throttled write; a manual
         snapshot (copy/view/exit) flushes immediately. Writing up to
         200 KB to localStorage every 2 s on an iPhone would make the
         recorder part of the jank it is measuring. */
      if (reason === 'manual') flush(); else scheduleFlush();
      return state;
    }

    function start(mode, device) {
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
      lastSnapshotEventAt = 0; lastCameraKey = ''; lastLodTransitions = null; lastPhase = '';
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
          active: !!session, mode: session && session.mode,
          events: session ? session.events.length : 0,
          dropped: session ? session.dropped || 0 : 0,
          previousUnclean: !!payload.previousUnclean,
          storageErrors: storageErrors,
          corruptSnapshotsDiscarded: corruptSnapshotsDiscarded,
          frame: frameStats(),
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
  function tailLog(text) { /* copy key parts only: build, phases, errors, freeze, residency peak, camera, guidance */
    var lines = String(text || '').split('\n'), out = [], seen = {}, peak = 0, peakLine = '', lastSnap = '';
    var keep = /^(UNIVERSE|Mode:|Build:|Started:|Ended|Device:)/;
    var key = /phase \{|launch-plan|launch-window|handoff|separation|SECO|dragon|departure|guidance|error|Error|context|freeze|stuck|gate \{"state":"(ready|error)|anticipation-preflight|destination-precompile|capsule-compile/i;
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      var m = /total-residency-(\d+)MiB|totalMiBEstimate"?:\s*([0-9.]+)/.exec(l);
      var v = m ? parseFloat(m[1] || m[2]) : 0;
      if (v > peak) { peak = v; peakLine = l.slice(0, 300); }
      if (/\] snapshot /.test(l)) lastSnap = l;
      if (keep.test(l) || key.test(l)) {
        var sig = l.replace(/^\[[^\]]+\]\s*/, '').slice(0, 90);
        if (!seen[sig]) { seen[sig] = 1; out.push(l.length > 500 ? l.slice(0, 500) + '…' : l); }
      }
    }
    if (peak) out.push('RESIDENCY PEAK ≈' + peak + ' MiB · ' + peakLine);
    if (lastSnap) out.push('LAST SNAPSHOT (camera/freeze): ' + lastSnap.slice(0, 900));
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
    try { storage = root.localStorage; storage.getItem(STORAGE_KEY); } catch (e) { storage = null; }
    recorder = createFlightRecorder({ storage: storage });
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

  return { createFlightRecorder: createFlightRecorder, formatLog: formatLog, tailLog: tailLog, sanitize: sanitize, recorder: recorder, STORAGE_KEY: STORAGE_KEY };
});
