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
 *  2. Every script URL in index.html carries ?v=<stamp>, so a fresh
 *     index can never pair with heuristically-cached old scripts.
 *  3. This module (loaded first) fetches index.html no-store and
 *     compares its <meta name="universe-build"> stamp with the
 *     running stamp; on mismatch it reloads ONCE per stamp with a
 *     cache-busting query. Session-storage guard prevents loops.
 *  4. The flight recorder stamps the build into every session
 *     header, so an owner log proves which build actually ran.
 *
 * Bump STAMP (and the matching meta + ?v= values in index.html) on
 * every release merge. tests/pad-fps.test.mjs pins all three equal.
 */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseBuild = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';
  var STAMP = '2026-12-18-deep-local-17';

  function parseStamp(html) {
    var m = /<meta\s+name="universe-build"\s+content="([^"]+)"/.exec(String(html || ''));
    return m ? m[1] : null;
  }
  /* Reload only on a real mismatch, once per target stamp. */
  function decide(running, fetched, alreadyReloadedFor, urlBuildParam) {
    if (!fetched || fetched === running) return 'current';
    if (alreadyReloadedFor === fetched) return 'already-tried';
    /* Polish36: ?build= param is the storage-free loop guard. */
    if (urlBuildParam === fetched) return 'already-tried';
    return 'reload';
  }
  function check() {
    if (!root || typeof root.fetch !== 'function' || !root.location) return Promise.resolve('unavailable');
    var guardKey = 'universe.buildReloadFor';
    var tried = null;
    try { tried = root.sessionStorage && root.sessionStorage.getItem(guardKey); } catch (e) { /* private mode */ }
    var urlBuild = null;
    try { urlBuild = new URL(root.location.href).searchParams.get('build'); } catch (e) { /* opaque URL */ }
    /* Bounded 10 s: never linger against entry loads. */
    var signal;
    try { signal = AbortSignal.timeout(10000); } catch (e) { signal = undefined; }
    return root.fetch('index.html', { cache: 'no-store', signal: signal })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (html) {
        var fetched = parseStamp(html);
        var action = decide(STAMP, fetched, tried, urlBuild);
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
  return { stamp: STAMP, parseStamp: parseStamp, decide: decide, check: check };
});
