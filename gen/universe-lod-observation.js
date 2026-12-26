




(function (root) {
  'use strict';
  root.UniverseLOD._registerObservation(function (core) {
  var bandFor = core.bandFor;

  var HYSTERESIS_MS = 600;
  var HI_RETRY_MS = 2000;
  var HI_MAX_FAILURES = 30;
  var MANIFEST_RETRY_MS = 30000;
  var MANIFEST_URL = 'assets/tex/hires/manifest.json';
  var LOW_MAX_WIDTH = 2048;



  var HERO_IDS = ['falcon-booster', 'falcon-stage2', 'dragon', 'crew-dragon'];

  function isHero(id) {
    return HERO_IDS.indexOf(String(id).toLowerCase()) >= 0;
  }





  function textureTier(band) {
    return band >= 2 ? 'high' : 'low';
  }


  function demTier(band) {
    if (band <= 0) return 'none';
    if (band === 1) return 'coarse';
    if (band === 2) return 'streaming';
    return 'full';
  }

  function dist3(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }





















  function createController(options) {
    options = options || {};
    var loadTexture = options.loadTexture || null;





    var disposeTexture = options.disposeTexture || function (tex) { if (tex && tex.dispose) tex.dispose(); };




    var selectTextureTier = options.selectTextureTier || null;
    var fetchJson = options.fetchJson || null;
    var nowFn = options.now || function () { return Date.now(); };
    var manifest = null, manifestLoading = false, manifestTried = false, manifestTriedAt = 0;
    var bodies = {};
    var evaluatedAt = null;

    function ensureManifest(nowMs) {
      if (manifest || manifestLoading || !fetchJson) return;
      if (manifestTried) {


        if (!nowMs || nowMs - (manifestTriedAt || 0) < MANIFEST_RETRY_MS) return;
        manifestTried = false;
      }
      manifestLoading = true;
      try {
        fetchJson(MANIFEST_URL, function (data) {
          manifest = data || {};
          manifestLoading = false; manifestTried = true; manifestTriedAt = nowMs || Date.now();
        }, function () {
          manifestLoading = false; manifestTried = true; manifestTriedAt = nowMs || Date.now();
        });
      } catch (e) { manifestLoading = false; manifestTried = true; manifestTriedAt = nowMs || Date.now(); }
    }

    function hiMetaFor(body) {
      if (body.hiUrl) return { file: null, url: body.hiUrl, width: Infinity };
      if (!manifest) return null;
      var key = String(body.id).toLowerCase();
      var m = manifest[key];
      if (!m) return null;
      var tier = m;
      if (selectTextureTier) {
        try { tier = selectTextureTier(m) || m; } catch (e) { tier = m; }
        if (tier.exceedsHardware) return null;
      }
      return { file: tier.file, url: MANIFEST_URL.replace('manifest.json', tier.file), width: tier.width || 0 };
    }

    function bodyState(body) {
      var st = bodies[body.id];
      if (!st) {
        st = bodies[body.id] = {
          id: body.id, name: body.name || body.id, kind: body.kind || 'body',



          heroId: isHero(body.id),
          band: null, pendingBand: null, pendingSince: 0,
          tier: null, hi: null, low: null, loadingHi: false, hiUrl: null,
          lastHiAttempt: 0, hiFailures: 0
        };
      }
      return st;
    }







    function releaseLow(st, body, keep) {
      var low = st.low; st.low = null;
      if (low && low !== keep) disposeTexture(low, body, 'low');
      return low;
    }

    function applyTier(st, body, tier, nowMs) {
      if (!body.material || !loadTexture) { st.tier = tier; return; }
      if (tier === 'high') {
        if (st.hi) { releaseLow(st, body, st.hi); st.tier = 'high'; return; }
        var meta = hiMetaFor(body);
        if (!meta || (meta.width && meta.width <= LOW_MAX_WIDTH)) { st.lastHiAttempt = nowMs; st.tier = 'low'; return; }
        if (st.loadingHi) return;
        st.lastHiAttempt = nowMs;
        st.loadingHi = true;
        st.hiUrl = meta.url;
        loadTexture(meta.url, function (tex) {
          st.loadingHi = false;
          if (st.band !== null && textureTier(st.band) !== 'high') {


            disposeTexture(tex, body, 'high-band-drop');
            return;
          }
          var old = body.material.map;
          body.material.map = tex;
          body.material.needsUpdate = true;
          st.hi = tex;
          st.tier = 'high';
          st.hiFailures = 0;



          var low = releaseLow(st, body, tex);
          if (old && old !== tex && old !== low) disposeTexture(old, body, 'low');
        }, function () { st.loadingHi = false; st.tier = 'low'; st.hiFailures = (st.hiFailures || 0) + 1; }, body, 'high');
        return;
      }


      if (st.hi) {
        var hi = st.hi; st.hi = null;
        if (hi) disposeTexture(hi, body, 'high');
      }
      function setLow(tex) {
        st.low = tex;
        if (body.material.map !== tex) {
          var prev = body.material.map;
          body.material.map = tex;
          body.material.needsUpdate = true;






          if (prev && prev !== tex) disposeTexture(prev, body, 'high');
        }
        st.tier = 'low';
      }
      if (st.low) { setLow(st.low); return; }
      if (body.lowUrl) {
        loadTexture(body.lowUrl, function (tex) {
          if (textureTier(st.band == null ? 0 : st.band) === 'low') setLow(tex);




          else disposeTexture(tex, body, 'low');
        }, function () { st.tier = 'low'; }, body, 'low');
        return;
      }
      if (body.lowFactory) {
        try { setLow(body.lowFactory()); } catch (e) {   }
        return;
      }
      st.tier = 'low';
    }

    function update(bodyList, cameraPos, nowMs, distanceOverrideFn) {
      if (nowMs == null) nowMs = nowFn();
      ensureManifest(nowMs);
      evaluatedAt = nowMs;
      (bodyList || []).forEach(function (body) {
        if (!body || body.radius == null || !(body.radius > 0)) return;
        var st = bodyState(body);
        var pos = typeof body.position === 'function' ? body.position() : body.position;
        if (!pos) return;
        var d = null;
        if (typeof distanceOverrideFn === 'function') {
          try { d = distanceOverrideFn(body); } catch (e) { d = null; }
        }
        if (d == null) d = dist3(cameraPos, pos);
        var hero = !!body.hero || st.heroId;
        var nb = bandFor(d, body.radius, hero);
        st.distanceR = d / body.radius;
        if (st.band === null) {
          st.band = nb; st.pendingBand = null; st.hiFailures = 0;
          applyTier(st, body, textureTier(nb), nowMs);
          return;
        }
        if (nb === st.band) {
          st.pendingBand = null;







          if (textureTier(nb) === 'high' && !st.hi && !st.loadingHi && st.tier !== 'high' &&
              (st.hiFailures || 0) < HI_MAX_FAILURES && nowMs - (st.lastHiAttempt || 0) >= HI_RETRY_MS) {
            var rmeta = hiMetaFor(body);
            var manifestSettled = manifestTried && !manifestLoading;
            var retryable = (rmeta && rmeta.width && rmeta.width > LOW_MAX_WIDTH) || !manifestSettled;
            if (retryable) applyTier(st, body, 'high', nowMs);
          }
          return;
        }
        if (st.pendingBand !== nb) { st.pendingBand = nb; st.pendingSince = nowMs; return; }
        if (nowMs - st.pendingSince >= HYSTERESIS_MS) {
          st.band = nb; st.pendingBand = null; st.hiFailures = 0;
          applyTier(st, body, textureTier(nb), nowMs);
        }
      });
    }

    function state() {
      var out = { evaluatedAt: evaluatedAt, bodies: {}, hiHeldCount: 0, lowHeldCount: 0 };
      Object.keys(bodies).forEach(function (id) {
        var st = bodies[id];
        out.bodies[id] = {
          band: st.band, tier: st.tier, demTier: st.band === null ? null : demTier(st.band),
          distanceR: st.distanceR == null ? null : +st.distanceR.toFixed(2),
          hiHeld: !!st.hi, lowHeld: !!st.low, loadingHi: !!st.loadingHi
        };
        if (st.hi) out.hiHeldCount++;
        if (st.low) out.lowHeldCount++;
      });
      return out;
    }

    function dispose() {
      Object.keys(bodies).forEach(function (id) {
        var st = bodies[id];
        if (st.hi) disposeTexture(st.hi, { id: id }, 'high');
        st.hi = null;
        releaseLow(st, { id: id }, null);
      });
      bodies = {};
    }

    return {
      update: update, state: state, dispose: dispose,
      bandFor: bandFor, textureTier: textureTier, demTier: demTier
    };
  }

  return {
    HYSTERESIS_MS: HYSTERESIS_MS, HI_RETRY_MS: HI_RETRY_MS,
    HI_MAX_FAILURES: HI_MAX_FAILURES, MANIFEST_RETRY_MS: MANIFEST_RETRY_MS,
    MANIFEST_URL: MANIFEST_URL, HERO_IDS: HERO_IDS.slice(),
    isHero: isHero, textureTier: textureTier, demTier: demTier,
    createController: createController
  };
  });
})(typeof window !== 'undefined' ? window : globalThis);
