# Polish9 — shadow-depth precompile, observatory/surface census, Titan registration, sibling moons (local only, no push)

Base: `fix/takeover-polish` @ b1f4c0c (polish8), suite 1292/1292 before this batch.
Mandate honoured: no quality cut — same programs, same maps at the same
dimensions, same cap-2 sibling discs. Only WHEN depth programs compile,
what the census counts, Titan's longitude frame, and which position
source sibling selection ranks on changed.

## Audit — the four polish6–8 honest limits, closed or narrowed

### 1. Shadow depth programs first-compiled at the first shadow render
`renderer.compile()` builds the main material (including its
shadow-receive variant when the scene light casts) but never the depth
material `WebGLShadowMap` renders casters with. For the destination
capsule the first shadow render is the metre-scale self-shadow frame at
handoff, so polish8's pad-idle compile still left every depth variant
to compile there, stacked on activation.

Verified against the bundled three r186 `getDepthMaterial`: the depth
program is a plain `MeshDepthMaterial` (default BasicDepthPacking)
mutated from the caster material — side flipped unless `shadowSide`
is set (VSM keeps side), `alphaMap`/`alphaTest` (alphaToCoverage
forces 0.5)/`map`, clipping, displacement and wireframe copied;
`onBeforeCompile`/`customProgramCacheKey`/`alphaHash` are NOT copied,
so v60 finish kinds share one depth program.
`UniverseRuntime.shadowDepthKey/shadowDepthMaterial` mirror that state
exactly; capsule compile now also collects deduped depth proxies for
casters and compiles them staged (2/frame) at pad idle,
synchronously under a 4×4 render target — the shadow map renders into
an RT (linear output, no tone mapping), so compiling to the canvas
would build a different variant and the shadow pass would still
compile its own. Proxies are retained for the session: disposing one
would release its program and undo the precompile. Recorder
`capsule-compile` events now carry `depthObjects`/`depthCompiled`;
ledger samples attribute as `capsule-depth-compile`.

### 2. Census excluded observatory + surface residency
`textureMiBEstimate` counted vehicle+pad+destination+capsule only,
while iOS also holds every observatory globe/hires map, surface
tiles/ground and cached surface groups during a flight. Census roots
now run in three phases — flight (the scope anticipation thresholds
were calibrated on), observatory (main scene), surface (`surfScene` +
every cached surface group incl. tile shells, Dragon X / lander groups
join flight) — shared objects/textures counted once, flight first.
The log now carries the honest total plus
`censusFlight/Observatory/SurfaceTextureMiBEstimate` (incremental),
geometry equivalents and `censusNodesByScope`. Anticipation prefers
the flight subtotal, so its calibrated signal does not silently
rescore on an unmeasured scope; the logged total is what recalibrates
it next. Census also runs on surfaces now, not only in flight
(30 s cache unchanged; node cap 20k→60k with `censusTruncated`
still reported). Consequence stated plainly: next phone log's
`textureMiBEstimate` reads HIGHER for the same scene — honest
accounting, not a regression (same as polish4/8).

### 3. Titan registration — the mosaic was rolled 180°
Polish7 left Titan unregistered: DISR crop reference-only, globe
mosaic longitude frame unverified. Measured in the actual file
(PIA22770, anti-Saturn-centred published frame, 360°→0°W
left-to-right, centre 180°W):

| anchor | true lon | measured u before roll | after roll |
|---|---|---|---|
| Xanadu bright centroid (15°S) | 100°W | 0.732 (=264°E=96°W) | 0.232 |
| Kraken Mare dark minimum (~68°N) | 310°W | 0.137 (=311°W) | 0.636 (=49°E) |
| Ontario Lacus dark minimum (~72°S) | 180°W | 0.493 (=182°W) | 0.993 |

So on the centre-0 globe Xanadu rendered at ~84°E instead of 100°W —
every Titan feature sat 180° from its true longitude in observatory,
destination and surface sky alike. The file is rolled 180° in
longitude (2048×1024 unchanged, JPEG q95, Ceres/Pluto precedent),
registered in `registered-atlas.json` (12th body, Xanadu anchor,
native grid 7898 m), and the ground sync no longer gates on
`referenceImagery`: the DISR crop never coloured the ground, so
gating on it stranded Titan on height-ramp speckle; a real local
photograph (`surfaceAlbedo`) still wins. Titan preset ground + tile
shell now sample the registered mosaic at the DEM site (20°, 180°,
the map seam, RepeatWrapping as Rhea). The orange tint remains the
disclosed visible-light approximation over near-IR data.

### 4. Sibling moons vanished outside the ephemeris window
Candidates required `UniverseEphemeris.get(key, ms)`, so outside the
~180-day cache window every sibling moon vanished from moon-surface
skies — while `surfSkyCompute` positions bodies through
`bodyPositionKm`, which already falls back to the calculated mean
moon orbit (`moonOffsetKm`) exactly as for the parent. The gate was
the only missing piece. Selection was also frozen at first entry
(`extraBuilt` once per cached surface group): enter when a sibling is
far and it never appeared, however close it later came under warp.

Now candidates rank on the same position source the sky renders from
(cached ephemeris when present, mean orbit otherwise; the sky report
carries `positionSource` per body so the log says which), distance
from parent-relative offsets (parent cancels — no planet ephemeris
re-solve per candidate), asin angular size like every other sky body,
and the cap-2 set re-ranks hourly in sim time with hysteresis (an
incumbent stays unless a challenger is >25% larger in disc or it fell
below the 0.05° floor; dropped globes return to the observatory via
`skyReturnObj`). Cap 2 and the 0.05° floor are unchanged.

## Fixes in this batch
1. Shadow-depth key/material helpers mirroring three r186
   `getDepthMaterial`; capsule depth proxies compiled staged at pad
   idle under an RT, retained, recorder-attributed.
2. Census three-phase scope (flight/observatory/surface+cached),
   incremental breakdown, flight subtotal for anticipation, surface
   runs, missing texture slots (iridescenceThickness/sheenRoughness/
   specular).
3. Titan mosaic rolled 180°, registered (12 bodies), DISR gate
   removed from ground sync, README anchors.
4. Sibling moons: ephemeris gate deleted, hourly re-rank with
   hysteresis, offset-difference distances, position source in report.

## Tests
- New `tests/polish9-shadow-census-titan-siblings.test.mjs` (5 tests):
  depth key/material vs three's copy rules (finish kinds share, side
  flip/VSM/shadowSide, alphaToCoverage, customDepthMaterial);
  capsule depth wiring (casters only, RT, sync, retained, recorder);
  census vm runtime (shared texture counted once flight-first,
  observatory/surface increments, anticipation calibration preserved);
  Titan asset sha + anchor + DISR gate; sibling vm runtime (no
  ephemeris at all → top-2 appear, hysteresis holds, >25% challenger
  swaps and returns the dropped globe).
- Updated pins: `tests/polish7-registered-atlas.test.mjs` (12 bodies,
  Titan included), `tests/polish8-crash-fps.test.mjs` (phased census
  roots/scope) — same invariants, corrected form.
- Full suite: `node --test tests/*.test.mjs` = **1297/1297 pass** (1292 base + 5 new).

## Honest limits
- Headless only: no device fps, program-count or survival claimed.
  Proof on device = next log's `capsule-compile` `depthCompiled`
  count, `destination-activation-frame` program deltas, and the
  three census subtotals.
- Depth precompile covers the destination capsule (the handoff
  burst). Launch-vehicle depth programs still compile at the pad's
  first shadow render — that frame is the gate/pad scene itself, not
  a mid-flight burst, and warmup pumps only run after it. Dragon X /
  lander near-surface shadow depth still compiles at first close
  shadow; neither is preloaded at pad idle.
- Census total will read higher; anticipation thresholds are NOT
  recalibrated in this batch (flight subtotal keeps the old signal)
  until a device log shows the real observatory/surface increments.
  Census traversal is larger (cap 60k nodes, 30 s cache) — a
  once-per-30 s cost, not per frame.
- Titan ground colour is the mosaic's measured near-IR brightness
  under the disclosed orange tint at 7.9 km/px grid — the central
  680 m is sub-pixel, same honest limit as the other 11 registered
  worlds. DISR remains reference-only.
- Sibling cap stays 2 discs above 0.05°; a third sibling above the
  floor is still not shown. Mean-orbit positions outside the cache
  window are calculated, not measured — labelled in the sky report.
