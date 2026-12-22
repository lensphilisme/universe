# deep-local-176 — first-frame partial-state root fix (local only)

Owner fault on live deep-local-175, 2026-12-22 11:05 EST:
"First frame failed: _ec157.tangentAltitude is not a function."

## Cause
`UniverseContinuousEarth.attach()` published `state={ready:false}`
to `L.continuous`/`group.userData.continuous`, then
`attachInner` set group/origin and awaited DEM, daymap atlas and
cloud map; `tangentAltitude`/`pose`/`applyLod`/`updateAltitude`/
`depthNear`/`setSun`/`residency`/`precompileObjects` were only
assigned near the end. The first surface frame checks
`_ec157?.group` (present) and calls `tangentAltitude` (absent).
Any pre-ready caller — frame, exitLaunch, launch altitude,
recorder residency, sun/precompile — touched a partial contract.

## Fix (contract, not a call-site patch)
- `makeState176(T,L,group,scene)` builds the state COMPLETE
  before publication: origin, one Earth group (scene-parented),
  photo uniforms, all fields (lodNear/altKm/tilesHeld/tiles/
  globe/clouds/surface/globeFar/atmosphere/atlas/photo/relief)
  and all methods (tangentAltitude, depthNear, pose, applyLod,
  updateAltitude, setSun, residency, precompileObjects), each
  safe with layers absent. Only then is it published.
- `attachInner` fills layers into the same state/group as real
  data arrives; tiles/globe/surface publish as created, not
  after the cloud await. Full `updateAltitude` (cloud advection,
  atlas/night promotion) replaces the loading version at ready;
  pose/applyLod/setSun/residency/precompile now have ONE
  implementation (late duplicates deleted, cold-entry bytes
  recovered).
- `pose` accepts array root offset (exitLaunch passes [0,0,0];
  previously NaN'd group position).
- Attach failure removes the group from its parent and clears
  publication, so retry cannot double-mount.
- One Earth/one scene preserved; no quality cut — layers appear
  in the one group as their real data arrives, LOD by distance.

## Proof (headless)
- New `tests/deep-local-176-first-frame.test.mjs` (2 tests):
  reproduces the owner first-frame call sequence at every attach
  await point (DEM pending, atlas pending, cloud pending) plus
  exit/recorder/sun/precompile callers; asserts complete fields/
  methods from publication, same state object, ready layers,
  LOD band behaviour, array-offset pose finite.
- Targeted: 176 + polish32 + 156/157/158/166 + one-earth
  identity 40/40; 176 + 167–175 photometry/residency 49/49.
- Full suite: first run 2,943/2,945 (105 NaN/Infinity
  tangentAltitude semantics + 80 reliefSampler source pin);
  both fixed, affected rerun 17/17, full rerun
  **2,945/2,945 pass, exit 0**.
- Cold entry 4,777,260 B (margin 151,047 B under the 150,000 B
  pin floor); orbit-mobile residency unchanged 483,439,656 B.
- Stamp `2026-12-22-deep-local-176`; generated
  simulation/observation apps rebuilt via tools/build-entries.

## Limits
Local only — not pushed; owner named only deep-local-175.
Headless proof only; owner device first frame/flight governs.
