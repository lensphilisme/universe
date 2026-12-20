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
 * it drops back to LOD 0/1. Symmetrically (deep-local-81), the low map
 * is released the moment the high map is applied — holding both cost a
 * full 2K texture (~10.7 MiB GPU with mips) per upgraded body for the
 * whole near stay. Retreat re-acquires the low map through the same
 * loader (the shared-texture registry returns the identical object
 * instantly while another consumer still holds it; only a sole-held
 * low actually frees, and only that case pays a reload on retreat).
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
  /* Node: auto-load sibling augment for full API (guidance pattern). */
  if (typeof require === 'function' && typeof module !== 'undefined' && module.exports !== undefined) {
    try { require('./universe-lod-observation.js'); }
    catch (e) { if (!e || e.code !== 'MODULE_NOT_FOUND') throw e; }
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* Band boundaries, in units of the body's own radius R. THE contract:
     Package A terrain tiles use these exact values. */
  var BAND_0_MAX_R = 50; // d > 50R -> LOD 0
  var BAND_1_MAX_R = 10; // 10R < d <= 50R -> LOD 1
  var BAND_2_MAX_R = 2;  // 2R < d <= 10R -> LOD 2; d <= 2R -> LOD 3

  /* Band for a camera distance d and body radius R (same units).
     opts.hero (or opts === true, the allocation-free form the
     Observation applier passes per body per tick) forces max
     detail. Exact boundaries: d = 50R -> 1, d = 10R -> 2,
     d = 2R -> 3. */
  function bandFor(distance, radius, opts) {
    if (opts === true || (opts && opts.hero)) return 3;
    if (!(radius > 0) || !(distance >= 0) ||
        !Number.isFinite(radius) || !Number.isFinite(distance)) return 0; /* deep-local-98: Inf/Inf was NaN ratio -> full detail */
    var r = distance / radius;
    if (!Number.isFinite(r)) return 0;
    if (r > BAND_0_MAX_R) return 0;
    if (r > BAND_1_MAX_R) return 1;
    if (r > BAND_2_MAX_R) return 2;
    return 3;
  }

  /* deep-local-85: createController/isHero/textureTier/demTier and the
     applier constants in universe-lod-observation.js (Observation
     only; sole caller universe-integration.js is excluded from
     Simulation). bandFor/BAND_* stay core for both worlds. */
  var api = {
    BAND_0_MAX_R: BAND_0_MAX_R, BAND_1_MAX_R: BAND_1_MAX_R,
    BAND_2_MAX_R: BAND_2_MAX_R, bandFor: bandFor,
    _registerObservation: function (factory) {
      Object.assign(api, factory({ bandFor: bandFor }));
      return api;
    }
  };
  return api;
});
