# Deep-local-188 local phase-deferred residency — nothing pushed

Date 2026-12-23. Tree `~/workspace/universe-candidate188`,
stamp `2026-12-23-deep-local-188`. Owner: fix, no another context
lost; push only after local Heavy+F9 pixel/context gate.

## Served 187 failure (given) + local reproduction

Live Pages812/stamp187 verified, served browser context lost during
Heavy/Moon default setup, gray/white, T-10 unreachable. Local187
F9 SwiftShader had passed at texture 1,821 MiB referenced.

Local Heavy/Moon default reproduction (187, SwiftShader 1280x800,
exact defaults, no config overrides): setup shot OK (461 colours,
edge 6.17%), walkthrough Moon/27,500 kg, gate loading census
882.8 MiB referenced / CPU 662 MiB mid-load, then frame time
collapsed (245 s log point still preparing), GPU process RSS
2.37 GB + renderer 1.85 GB, gate process died under memory
pressure before T-10 shot. Same residency class as served loss:
pad setup admits every family at once.

## Cause audit

- Destination prebuild already deferred at pad (153); not culprit.
- Heavy side cores share geometry/materials/textures (clone), so
  Heavy texture residency ~= F9; draws/triangles and first-frame
  upload/compile burst are the multiplier.
- Pad-settle warmup (159-169) compiled return/entry/aero/cutaway/
  catalogue-sky/earth-photo/vent/landing-fluid + shadow-depth
  families at pad, and prepareCutaway() built ghost clones at pad —
  none needed until SECO/return/view.
- Texture sharing key included anisotropy; tuneVehicleSampling
  raises vehicle maps to max anisotropy after sharing, so
  anisotropy-split duplicates stayed duplicate GPU uploads
  (187 residual duplicate estimate 181.3 MiB).

## 188 changes (no quality cut)

- `app.js` phase-deferred warmup: pad-now = ignition flames/smoke/
  deluge/Heavy flames, pad fluid, ascent parts, abort-critical
  Draco/SuperDraco plume/nozzle. Deferred = return/entry/aero/
  splash/sever, cutaway (clones prepared on release), catalogue
  sky, earth-photo, vent rigs, landing fluid, shadow-depth proxies.
  `releaseDeferredWarmup188()` enqueues once at sep/handoff/
  t>90 coast/return/abort/cutaway; recorder `__warmup188`.
- `lunx-assets.js`: anisotropy removed from texture share key;
  canonical texture keeps max anisotropy (quality never lowers).
- Stamp 188; bundles rebuilt rc 0; tests 4/4
  (`deep-local-188-phase-deferred` + 187 residency).

## Local gate evidence (SwiftShader, 1280x800)

Heavy/Moon exact defaults, candidate188:
- Setup 358 colours/edge 5.26%; T-10 257/9.86% visually inspected
  pad/tower/LUNX Falcon/Dragon/ground/clouds; liftoff T+00:03
  337/12.05% visually inspected THREE LUNX cores rising, plumes,
  tower/pad/ground. Phase launch:LIFTOFF, ctxLost false, zero
  context-lost in gate+chrome logs, EXC [].
- Warmup pad-now total 27 (187: 95) — deferred families held.
- Draws 2,628 T-10 / 2,724 liftoff; textures info 227.
- Census at T-10 was partial-scope (flight scope 4 nodes,
  54.6 MiB surface) — NOT a full residency number; do not quote
  as pad residency. Full census still owed.
- Screenshots gates188/heavy188-{setup,tminus10,liftoff}.png.
  Note: T-10 frame shows single core; side cores sync at ignition
  (pre-existing behaviour, liftoff shows three cores).

F9/Earth-orbit gate: see addendum below.

## Limits / blocker

SwiftShader is not a real GPU: served desktop/phone context
survival is NOT proven locally. Referenced residency class remains
~1.8 GiB (187 F9 census); 188 cuts pad compile/clone burst and
duplicate uploads, not authored map residency. Basis/KTX2 and
CPU-image release remain pending levers. Ready to ask owner push
only with this blocker stated; served browser must re-verify
Heavy setup/T-10/liftoff with no context lost before owner retest.

## Addendum F9/Earth-orbit gate candidate188

Setup 459/6.10%, T-10 255/9.79%, liftoff T+00:03 279/8.84%
visually inspected LUNX Falcon rising beside tower, attached
plume, pad/ground. Zero context-lost gate+chrome, EXC [],
elapsed 760 s SwiftShader. Screenshots gates188/f9188-*.png.
T-10 census: texture 882.8 MiB referenced (flight 768.2 +
surface 114.6), referenced/unique textures 108/108, duplicate
estimate 0, CPU images 662 MiB, draws 2,623, warmup total 27.
187 F9 census was 1,821 MiB / 432 ref / 181.3 duplicate /
CPU 1,231.1 / warmup 95. Caveat: census node scope differed
(188: 3,801 nodes flight 3,173; 187: 11,053 flight 10,366),
so the delta is not a clean like-for-like residency claim;
direction is consistent with anisotropy-split duplicates and
deferred families leaving pad scope. Full-scope census owed.
