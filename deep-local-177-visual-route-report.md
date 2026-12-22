# deep-local-177 — owner 176 black sky / no Earth / wrong framing (LOCAL ONLY)

Stamp `2026-12-22-deep-local-177`. Not pushed; owner must name
177 before any release.

## Owner evidence (176, iPhone, dragon view)

- First frame passed, launch flew, MAX-Q, Return coast t=145 s
  apoapsis ~93 km, entry/main/sea contact under 10,000×.
- T+00:13, 0.4 km and T+02:04, 47.8 km screenshots: black
  sky/background, no Earth/terrain/horizon/clouds, ship tiny at
  frame bottom / stage ring centred, large smoke blobs.
- Log: gate 96.8 s, pad texture 552–590 MiB, programs to 162,
  pad fps ~17–22, liftoff fps 13.9, final texture 597.1 MiB,
  programs 136, fps 10.2, ended unexpectedly (no JS error;
  iOS tab kill possible, not proven).

## Cause

1. **Black sky (root):** `renderSurfaceFrame` (batch 157 one
   scene) never called the physical atmosphere's `update()`.
   Its `eyeKm` uniform stayed at the default (0,0,0) — eye at
   Earth centre — so every fragment ray was a ground ray and
   `groundOccluded` (on below 120 km) discarded the whole shell.
   The gradient dome/lunxSky are hidden when continuous Earth
   is ready, and `backgroundDay` was forced to space-black
   whenever the atmosphere existed, so the altitude mix faded
   black to black. Daylight sky could not paint at any
   altitude. Destination/QA routes updated the shell; the
   surface/launch route — the owner's route — did not. Headless
   tests used completed Earth/destination wiring and never
   asserted the surface-frame eye.
2. **No Earth/terrain in frame:** same frame contract — with
   the shell discarding and background black, ground rays
   revealed only tiles below the horizon line the wrongly
   framed camera actually covered; log shows tiles resident/
   visible (81/63, level 11) and surface visible, so tiles
   were drawn where framed, against black. Fixing the sky
   drive + framing is the contract fix; device frame decides.
3. **Wrong ship framing:** dragon target guard compared the
   capsule anchor with mid-stack `trackPos` (falcon+30 m) at
   200 m. A stale return-visual body tens of metres off the
   capsule passed, framing empty sky/stage ring with the ship
   at the frame edge (recorder capsuleDistance ~43 m ascent
   vs 24 m view distance).

## Fix (contract, no quality cut)

- `universe-continuous-earth.js`: `state.updateAtmosphere(camera)`
  on the complete-from-publication state (176 contract kept);
  safe no-op before the shell attaches, eye passed in
  mesh-world metres.
- `app.js` `renderSurfaceFrame`: every surface frame drives
  sun (`setSun` from sky ephemeris) + `updateAtmosphere`, and
  `backgroundDay` is the daylight sky colour the altitude mix
  fades to space. Space-black forcing deleted.
- `universe-launch-cam.js`: dragon anchor must agree with the
  s2 stack anchor (s2 + 20.3 m attached; s2 origin on return)
  within 15 m, else frame the expected anchor.
- Apps rebuilt via `tools/build-entries.mjs`; stamp 177.

## Proof

- New `tests/deep-local-177-visual-route.test.mjs` (3 tests)
  drives the real continuous-Earth + physical-atmosphere +
  launch-cam modules with real THREE: first frame during
  attach, pad/liftoff/0.4 km/47.8 km/93 km/return/sea-contact
  eye at R+alt (never centre), BackSide shell, ground-occlusion
  band, surface/group visible, sun driven; stale-anchor dragon
  target snaps to capsule anchor at 24 m, correct anchor kept,
  return centre kept; surface-frame wiring + daylight mix.
- Targeted 177+176+157+156+114: 24/24.
- Broad affected-area targeted (154–177 architecture/sky/
  residency/route + sky-owner/shared/rig + camera + launch-cam
  + continuous-earth + surface-passes + polish28): **147/147**.
- Cold entry 4,777,996 B (+736 B for the drive/guard),
  margin 150,311 B; byte pins updated in 167/169–175 tests.
- Full suite completed 2026-12-22: all 417 test files in
  4 parallel shards (`node --test --test-concurrency=1`,
  round-robin file split), **2,948/2,948 pass, 0 fail/
  cancelled/skipped**, every shard exit 0 (623+764+677+884),
  ~52 min wall on this cell (long Mars/fluid tests dominate).

## Limits

- No live visual capture: local headless Chromium blocked by
  WebGL domain policy; Playwright module absent. Headless
  proves module wiring/uniforms/framing maths, not pixels,
  fps, residency, or iOS tab survival. Owner device retest
  governs: fresh tab, stamp 177, pad daylight sky/Earth/ship
  framing, ascent 0.4 km, MAX-Q, return.
- Pad residency/program growth (590 MiB/162 programs, fps
  17–22) is not the same root and is not addressed here; no
  quality cut made. Atmosphere per-frame update adds no new
  program (side flip precompiled) and no texture.
