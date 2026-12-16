/*
 * universe-lod.js — dynamic level of detail for the Universe simulation.
 *
 * PHASE 1 POLICY — single source of truth for LOD bands. Package A
 * (terrain tiles) consumes these same bands; the boundaries below are
 * the contract and must not drift between consumers.
 *
 * RULE: nothing renders at full detail unless the camera is close
 * enough to actually see that detail. d is camera distance to the body
 * centre, R is that body's radius (same units as d):
 *   d > 50R            LOD 0: globe only, real low-res texture
 *                      (existing 2K global maps), no terrain displacement.
 *   10R < d <= 50R     LOD 1: medium texture, coarse DEM mesh.
 *   2R < d <= 10R      LOD 2: high-res texture + DEM tiles streaming in.
 *   d <= 2R            LOD 3: full detail (HD site imagery, full tile density).
 *
 * What each tier means for the OBSERVABLE globe (this module's applier):
 * the only globe maps on disk are the 2K maps (low) and the hires maps
 * (8K/4K, assets/tex/hires/manifest.json). So the globe texture tier is
 * low for bands 0-1 and high for bands 2-3; the LOD 1 "medium" step is
 * the coarse DEM mesh, which lives in the surface/tile system (Package A)
 * and is signalled here as demTier 'coarse', not as a third globe map.
 * A far-away body is always the real body — right place, right size,
 * real low-res texture — never a fake placeholder or a different world.
 *
 * Smoothness: bands change only after the new band has been stable for
 * HYSTERESIS_MS, so a camera grazing a boundary does not flicker. A
 * texture upgrade swaps in only after the high-res map has finished
 * loading — until then the low-res map stays on screen — and an upgrade
 * is the SAME image at higher resolution, never a different terrain,
 * so there is no visible pop-in of a different world. High-res maps
 * load only when a body enters LOD 2/3 and are disposed (released) when
 * it drops back to LOD 0/1.
 *
 * Retry (fix2, 2026-12-08): an upgrade is attempted only on a band
 * change by default, so a single failed load (network blip, or a map
 * that finishes loading after its band dropped and is discarded by the
 * onLoad guard) strands a body at low tier for as long as its band
 * stays constant — on a surfaced world the band is pinned at 3 by the
 * distance override, so that is forever. While a band still wants high
 * detail, the controller therefore re-attempts a missing upgrade every
 * HI_RETRY_MS (bounded: HI_MAX_FAILURES consecutive failures, then it
 * waits for the next band change, which resets the count). The hires
 * manifest is likewise re-fetched if its first fetch failed, after
 * MANIFEST_RETRY_MS. A body whose manifest lists no better map is never
 * retried: that is permanent, not a failure.
 *
 * HERO EXCEPTION (render-policy only): the spacecraft the user is
 * actually flying — the Falcon booster and the crewed second stage /
 * Dragon — ALWAYS render at full 4K, whatever the distance. This is a
 * policy exemption only: when choosing LOD for a hero object, always
 * pick max. It does not change any spacecraft model, texture, flight,
 * landing or behaviour code (Phase 2 owns that); the launch-scene
 * wiring that registers the flown vehicle as a hero is Phase 2 work.
 * Other spacecraft and distant objects follow the same distance bands
 * as the planets.
 *
 * LOD changes rendered detail ONLY — never distances, positions or
 * physics. This module never moves, rescales or repositions anything.
 *
 * Classic script, no dependencies. In the browser it attaches
 * window.UniverseLOD; in Node it sets module.exports. Pure JS core
 * (band math, hysteresis, hero rule) with an injectable texture loader
 * so the applier is unit-testable without THREE or the DOM.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseLOD = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* Band boundaries, in units of the body's own radius R. THE contract:
     Package A terrain tiles use these exact values. */
  var BAND_0_MAX_R = 50; // d > 50R -> LOD 0
  var BAND_1_MAX_R = 10; // 10R < d <= 50R -> LOD 1
  var BAND_2_MAX_R = 2;  // 2R < d <= 10R -> LOD 2; d <= 2R -> LOD 3
  var HYSTERESIS_MS = 600; // a new band must hold this long before it applies
  var HI_RETRY_MS = 2000; // re-attempt a missing high-res upgrade this often while its band still wants high detail
  var HI_MAX_FAILURES = 30; // consecutive failed upgrade attempts, then wait for the next band change
  var MANIFEST_RETRY_MS = 30000; // re-fetch the hires manifest this long after a failed fetch
  var MANIFEST_URL = 'assets/tex/hires/manifest.json';
  var LOW_MAX_WIDTH = 2048; // a "hires" map no wider than this is not an upgrade

  /* Hero objects: always full detail. Policy registry only — the flown
     vehicle is registered as a hero by the code that renders it. */
  var HERO_IDS = ['falcon-booster', 'falcon-stage2', 'dragon', 'crew-dragon'];

  function isHero(id) {
    return HERO_IDS.indexOf(String(id).toLowerCase()) >= 0;
  }

  /* Band for a camera distance d and body radius R (same units).
     opts.hero forces max detail. Exact boundaries: d = 50R -> 1,
     d = 10R -> 2, d = 2R -> 3. */
  function bandFor(distance, radius, opts) {
    if (opts && opts.hero) return 3;
    if (!(radius > 0) || !(distance >= 0)) return 0;
    var r = distance / radius;
    if (r > BAND_0_MAX_R) return 0;
    if (r > BAND_1_MAX_R) return 1;
    if (r > BAND_2_MAX_R) return 2;
    return 3;
  }

  /* Globe texture tier for a band. Only two map resolutions exist on
     disk (2K low, 8K/4K high); LOD 1's medium step is the coarse DEM
     mesh in the surface system, not a third globe map. */
  function textureTier(band) {
    return band >= 2 ? 'high' : 'low';
  }
  /* DEM / tile tier for a band — a SIGNAL for the terrain tile system
     (Package A); this module does not build terrain. */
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

  /* ---------------- applier ----------------
   * createController({ loadTexture(url,onLoad,onError), fetchJson(url),
   *   now() }) — loadTexture/fetchJson are injected so the controller is
   * testable without THREE/DOM; in the browser the integration boot
   * supplies THREE.TextureLoader + fetch.
   *
   * update(bodies, cameraPos, nowMs, distanceOverrideFn):
   *   bodies: [{id, name, kind, radius, hero, material,
   *     position: {x,y,z} | function()->{x,y,z},
   *     lowUrl, hiUrl, lowFactory}] — lowUrl reloads the body's 2K map,
   *     hiUrl the hires map (resolved from the manifest when absent).
   *     lowFactory is a legacy hook (no catalogue body uses one any
   *     more — fix3 catalogue audit: the low tier is the same real 2K
   *     map for every textured body, never a regenerated procedural map).
   *     Bodies without a material (spacecraft, markers) get band
   *     tracking only.
   *   distanceOverrideFn(body) may return a distance in the same units
   *     as radius (e.g. a surfaced body is at its own radius).
   * state(): { evaluatedAt, bodies: {id: {band, tier, demTier,
   *   distanceR, hiHeld, loadingHi}}, hiHeldCount } */
  function createController(options) {
    options = options || {};
    var loadTexture = options.loadTexture || null;
    /* Polish32: injected disposal for possibly-shared textures.
       The globe map this controller swaps away may be the shared
       daymap/hires object other consumers still bind; the app
       releases the globe ref instead of disposing outright.
       Absent the hook, legacy direct dispose. */
    var disposeTexture = options.disposeTexture || function (tex) { if (tex && tex.dispose) tex.dispose(); };
    /* Tier selection is injected (UniverseRuntime.selectTextureTier in
       the app) so phones/limited devices stream the 4K tier of the same
       real map instead of the 8K file; absent a selector the manifest
       entry's own file is used, as before. */
    var selectTextureTier = options.selectTextureTier || null;
    var fetchJson = options.fetchJson || null;
    var nowFn = options.now || function () { return Date.now(); };
    var manifest = null, manifestLoading = false, manifestTried = false, manifestTriedAt = 0;
    var bodies = {}; // id -> runtime state
    var evaluatedAt = null;

    function ensureManifest(nowMs) {
      if (manifest || manifestLoading || !fetchJson) return;
      if (manifestTried) {
        /* A failed manifest fetch must not strand every hires upgrade
           for the session: one more attempt after MANIFEST_RETRY_MS. */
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
        if (tier.exceedsHardware) return null; /* GPU cannot hold even the smallest tier: keep the low map */
      }
      return { file: tier.file, url: MANIFEST_URL.replace('manifest.json', tier.file), width: tier.width || 0 };
    }

    function bodyState(body) {
      var st = bodies[body.id];
      if (!st) {
        st = bodies[body.id] = {
          id: body.id, name: body.name || body.id, kind: body.kind || 'body',
          band: null, pendingBand: null, pendingSince: 0,
          tier: null, hi: null, low: null, loadingHi: false, hiUrl: null,
          lastHiAttempt: 0, hiFailures: 0
        };
      }
      return st;
    }

    function applyTier(st, body, tier, nowMs) {
      if (!body.material || !loadTexture) { st.tier = tier; return; }
      if (tier === 'high') {
        if (st.hi) { st.tier = 'high'; return; }
        var meta = hiMetaFor(body);
        if (!meta || (meta.width && meta.width <= LOW_MAX_WIDTH)) { st.lastHiAttempt = nowMs; st.tier = 'low'; return; }
        if (st.loadingHi) return;
        st.lastHiAttempt = nowMs;
        st.loadingHi = true;
        st.hiUrl = meta.url;
        loadTexture(meta.url, function (tex) {
          st.loadingHi = false;
          if (st.band !== null && textureTier(st.band) !== 'high') {
            /* Band dropped back while loading: release immediately,
               never show a texture the band no longer wants. */
            disposeTexture(tex, body, 'high-band-drop');
            return;
          }
          var old = body.material.map;
          body.material.map = tex;
          body.material.needsUpdate = true;
          st.hi = tex;
          st.tier = 'high';
          st.hiFailures = 0;
          if (old && old !== tex && old !== st.low) disposeTexture(old, body, 'low');
        }, function () { st.loadingHi = false; st.tier = 'low'; st.hiFailures = (st.hiFailures || 0) + 1; }, body, 'high');
        return;
      }
      /* tier low: release the high-res map (controller-held or the one
         the eager boot loader put on the material), restore the low map. */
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
          else st.low = tex; /* band went high meanwhile: cache only */
        }, function () { st.tier = 'low'; }, body, 'low');
        return;
      }
      if (body.lowFactory) {
        try { setLow(body.lowFactory()); } catch (e) { /* keep current map */ }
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
        var hero = !!body.hero || isHero(body.id);
        var nb = bandFor(d, body.radius, { hero: hero });
        st.distanceR = d / body.radius;
        if (st.band === null) {
          st.band = nb; st.pendingBand = null; st.hiFailures = 0;
          applyTier(st, body, textureTier(nb), nowMs);
          return;
        }
        if (nb === st.band) {
          st.pendingBand = null;
          /* Steady-state repair (fix2): a failed or discarded upgrade is
             NOT retried by the band-change path below, so a body whose
             band stays constant — a surfaced world is pinned at band 3
             by the distance override — would sit at low tier forever.
             Re-attempt a missing high upgrade while this band still
             wants it, at a bounded cadence. Never retried: a body whose
             manifest lists no better map (permanent, not a failure). */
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
      var out = { evaluatedAt: evaluatedAt, bodies: {}, hiHeldCount: 0 };
      Object.keys(bodies).forEach(function (id) {
        var st = bodies[id];
        out.bodies[id] = {
          band: st.band, tier: st.tier, demTier: st.band === null ? null : demTier(st.band),
          distanceR: st.distanceR == null ? null : +st.distanceR.toFixed(2),
          hiHeld: !!st.hi, loadingHi: !!st.loadingHi
        };
        if (st.hi) out.hiHeldCount++;
      });
      return out;
    }

    function dispose() {
      Object.keys(bodies).forEach(function (id) {
        var st = bodies[id];
        if (st.hi) disposeTexture(st.hi, { id: id }, 'high');
        st.hi = null;
      });
      bodies = {};
    }

    return {
      update: update, state: state, dispose: dispose,
      bandFor: bandFor, textureTier: textureTier, demTier: demTier
    };
  }

  return {
    BAND_0_MAX_R: BAND_0_MAX_R, BAND_1_MAX_R: BAND_1_MAX_R,
    BAND_2_MAX_R: BAND_2_MAX_R, HYSTERESIS_MS: HYSTERESIS_MS,
    HI_RETRY_MS: HI_RETRY_MS, HI_MAX_FAILURES: HI_MAX_FAILURES,
    MANIFEST_RETRY_MS: MANIFEST_RETRY_MS,
    MANIFEST_URL: MANIFEST_URL, HERO_IDS: HERO_IDS.slice(),
    isHero: isHero, bandFor: bandFor,
    textureTier: textureTier, demTier: demTier,
    createController: createController
  };
});
