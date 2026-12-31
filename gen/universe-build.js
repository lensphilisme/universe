






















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



  function versionedUrl(name, base) {
    var stamp=currentStamp();
    if (!stamp) throw new Error('Universe build stamp unavailable for '+name);
    return new URL(name+'?v='+encodeURIComponent(stamp), base||(root.location&&root.location.href));
  }
  function parseStamp(html) {
    var m = /<meta\s+name="universe-build"\s+content="([^"]+)"/.exec(String(html || ''));
    return m ? m[1] : null;
  }

  function decide(running, fetched, alreadyReloadedFor, urlBuildParam, elapsedMs, entered) {
    if (!fetched || fetched === running) return 'current';
    if (alreadyReloadedFor === fetched) return 'already-tried';

    if (urlBuildParam === fetched) return 'already-tried';







    if (entered || (typeof elapsedMs === 'number' && elapsedMs > 3000)) return 'late-mismatch-no-reload';
    return 'reload';
  }









  function guardKeyFor(pathname) {
    var page = String(pathname || '').split('/').pop() || 'index.html';
    return 'universe.buildReloadFor.' + page;
  }
  function check() {
    if (!root || typeof root.fetch !== 'function' || !root.location) return Promise.resolve('unavailable');
    var guardKey = guardKeyFor(root.location.pathname);
    var tried = null;
    try { tried = root.sessionStorage && root.sessionStorage.getItem(guardKey); } catch (e) {   }
    var urlBuild = null;
    try { urlBuild = new URL(root.location.href).searchParams.get('build'); } catch (e) {   }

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
          try { root.sessionStorage.setItem(guardKey + '.pending', fetched); } catch (e) {   }
          try { root.console && root.console.warn('Universe build mismatch found late (' + STAMP + ' running, ' + fetched + ' served); not reloading mid-session'); } catch (e) {}
          try { root.UniverseFlightRecorder && root.UniverseFlightRecorder.event('build', { state: 'late-mismatch-no-reload', running: STAMP, served: fetched, elapsedMs: Math.round(elapsedMs) }, true); } catch (e) {}
        }
        if (action === 'reload') {
          try { root.sessionStorage.setItem(guardKey, fetched); } catch (e) {   }
          var url = new URL(root.location.href);
          url.searchParams.set('build', fetched);
          root.location.replace(url.href);
        }
        return action;
      })
      .catch(function () { return 'unavailable'; });
  }
  if (root && root.document && typeof root.fetch === 'function') {


    check();
  }
  return { stamp: STAMP, versionedUrl: versionedUrl, parseStamp: parseStamp, decide: decide, check: check, guardKeyFor: guardKeyFor };
});
