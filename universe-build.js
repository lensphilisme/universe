/* universe-build.js — build stamp + stale-shell self-heal.
 *
 * Owner evidence 2026-12-14: a session started 10:06Z, AFTER the
 * view-cycle build was confirmed live at 09:52Z, yet its recorder
 * log had no viewCycle field — the iPhone ran cached old JS in a
 * fresh tab. Root cause: no service worker (deliberate), but also
 * no Cache-Control on HTML/JS and unversioned script URLs, so iOS
 * heuristic HTTP caching served a stale shell after auto-deploy.
 *
 * Defence in depth:
 *  1. vercel.json serves HTML/JS/CSS with no-cache (revalidate).
 *  2. Every script URL in tools/shell.html + picker assets in index.html carries ?v=<stamp>, so a fresh
 *     index can never pair with heuristically-cached old scripts.
 *  3. This module (loaded first) fetches index.html no-store and
 *     compares its <meta name="universe-build"> stamp with the
 *     running stamp; on mismatch it reloads ONCE per stamp with a
 *     cache-busting query. Session-storage guard prevents loops.
 *  4. The flight recorder stamps the build into every session
 *     header, so an owner log proves which build actually ran.
 *
 * Bump STAMP + index meta/picker ?v= + tools/shell.html meta/all ?v=, regenerate worlds, on
 * every release merge. tests/pad-fps.test.mjs pins all three equal.
 */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseBuild = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';
  var STAMP = '2026-12-31-deep-local-308-mars-stageviz';

  function currentStamp() {
    if (STAMP) return STAMP;
    try { var m=root.document&&root.document.querySelector('meta[name="universe-build"]');return m&&m.content||null; } catch(e){ return null; }
  }
  /* Single versioning path for workers/lazy scripts: never fall back to
     an unversioned or hard-coded old URL (mixed-version solver/protocol).
     Throws when no stamp is knowable; every caller has a local fallback. */
  function versionedUrl(name, base) {
    var stamp=currentStamp();
    if (!stamp) throw new Error('Universe build stamp unavailable for '+name);
    return new URL(name+'?v='+encodeURIComponent(stamp), base||(root.location&&root.location.href));
  }
  function parseStamp(html) {
    var m = /<meta\s+name="universe-build"\s+content="([^"]+)"/.exec(String(html || ''));
    return m ? m[1] : null;
  }
  /* Reload only on a real mismatch, once per target stamp. */
  function decide(running, fetched, alreadyReloadedFor, urlBuildParam, elapsedMs, entered) {
    if (!fetched || fetched === running) return 'current';
    if (alreadyReloadedFor === fetched) return 'already-tried';
    /* Polish36: ?build= param is the storage-free loop guard. */
    if (urlBuildParam === fetched) return 'already-tried';
    /* 198perf owner idle refresh: the no-store fetch can resolve
     * 4-5 s after entry on a loaded phone (pad staging, shader
     * compiles at ~8 fps), and the self-heal then yanked the page
     * mid-Simulation with no clicks — indistinguishable from a
     * crash refresh. A mismatch found late or after entry never
     * reloads this session; the fresh HTML's ?v= scripts heal the
     * next natural entry. Early mismatch still reloads once. */
    if (entered || (typeof elapsedMs === 'number' && elapsedMs > 3000)) return 'late-mismatch-no-reload';
    return 'reload';
  }
  /* deep-local-91: the reload guard is per page/world. One shared
   * sessionStorage key leaked across worlds in the same tab: a
   * Simulation reload for stamp X set the guard, then a stale
   * Observation page (running Y, fetched X) read guard===X and
   * skipped its own reload, staying on the old build. The entry
   * lock is not set yet when this module loads (it precedes the
   * inline lock script), so the page basename is the world key:
   * simulation.html / observation.html / index.html each guard
   * only themselves. */
  function guardKeyFor(pathname) {
    var page = String(pathname || '').split('/').pop() || 'index.html';
    return 'universe.buildReloadFor.' + page;
  }
  function check() {
    if (!root || typeof root.fetch !== 'function' || !root.location) return Promise.resolve('unavailable');
    var guardKey = guardKeyFor(root.location.pathname);
    var tried = null;
    try { tried = root.sessionStorage && root.sessionStorage.getItem(guardKey); } catch (e) { /* private mode */ }
    var urlBuild = null;
    try { urlBuild = new URL(root.location.href).searchParams.get('build'); } catch (e) { /* opaque URL */ }
    /* Bounded 10 s: never linger against entry loads. */
    var signal;
    try { signal = AbortSignal.timeout(10000); } catch (e) { signal = undefined; }
    var checkStartedAt = (root.performance && root.performance.now) ? root.performance.now() : 0;
    return root.fetch(root.location.pathname.split('/').pop()||'index.html', { cache: 'no-store', signal: signal })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (html) {
        var fetched = parseStamp(html);
        var elapsedMs = checkStartedAt && root.performance && root.performance.now ? root.performance.now() - checkStartedAt : 0;
        var entered = !!(root.UniverseEntry && root.UniverseEntry.chosen) ||
          !!(root.document && root.document.body && root.document.body.classList &&
             (root.document.body.classList.contains('entry-simulation') ||
              root.document.body.classList.contains('entry-observation')));
        var action = decide(STAMP, fetched, tried, urlBuild, elapsedMs, entered);
        if (action === 'late-mismatch-no-reload') {
          try { root.sessionStorage.setItem(guardKey + '.pending', fetched); } catch (e) { /* note only */ }
          try { root.console && root.console.warn('Universe build mismatch found late (' + STAMP + ' running, ' + fetched + ' served); not reloading mid-session'); } catch (e) {}
          try { root.UniverseFlightRecorder && root.UniverseFlightRecorder.event('build', { state: 'late-mismatch-no-reload', running: STAMP, served: fetched, elapsedMs: Math.round(elapsedMs) }, true); } catch (e) {}
        }
        if (action === 'reload') {
          try { root.sessionStorage.setItem(guardKey, fetched); } catch (e) { /* reload anyway */ }
          var url = new URL(root.location.href);
          url.searchParams.set('build', fetched);
          root.location.replace(url.href);
        }
        return action;
      })
      .catch(function () { return 'unavailable'; });
  }
  if (root && root.document && typeof root.fetch === 'function') {
    /* Fire and forget: never block entry on the check; a mismatch
     * reloads within the first moments, before Simulation entry. */
    check();
  }
  return { stamp: STAMP, versionedUrl: versionedUrl, parseStamp: parseStamp, decide: decide, check: check, guardKeyFor: guardKeyFor };
});
