# deep-local-157 — one scene state

Stamp `2026-12-21-deep-local-157`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–156.

Resumed after the previous 157 worker was interrupted by a restart
drain (stamp + `tests/deep-local-157-one-scene.test.mjs` + most of the
implementation had landed; bundles were stale and 24 suite tests were
red). This resume regenerated the worlds, audited the tree, fixed the
real regressions below, updated architecture pins only for the
intentional 157 change, and re-proved targeted + full suite.

## Cause

Two scene states, swapped by flight phase:

- `surfRoot` (pad-tangent metres) xor `destRoot` (destination metres)
  under one `THREE.Scene`, with `UniverseOneScene.activate()` swapping
  root visibility, background/fog/environment slots and camera
  intrinsics (FOV 74 surface / 60 destination).
- Two cameras (`surfCamera`/`destinationCamera`), two suns/rigs
  (`destinationSun` etc.), fog present in one slot and absent in the
  other, environment claimed per slot and released at handoff
  (`releaseLiveEnvironment`), shadow `castShadow`/`shadowMap.enabled`
  toggled by governor/phase.
- Earth pose split `poseSurface`/`poseDestination` with atmosphere
  layer/renderOrder flips (the 156 compromise).

Every swap changed shader-program-variant state (light types/count,
fog presence, environment presence, shadow state, camera) on the
first destination frame — the owner deep-local-151 signature
(+50 programs, multi-second gap, Earth/view change at the stuck
handoff).

## Changes

One scene state for pad, ascent, SECO, orbit, departure and return:

- `app.js` — one `worldScene`, one `worldRoot` (identity scale,
  floating-origin offset, visibility never toggled), one
  `worldCamera`, one light rig (`worldSun` + target, `worldHemi`,
  `worldAmbient`, always resident, layer 0). `surfRoot`/`destRoot`,
  `UniverseOneScene` slots/`activate()`, `surfCamera`/`surfScene`,
  `destinationCamera`/`destinationSun`, env/fog/background/camera
  swaps and the FOV slot swap are deleted. Children are kind-tagged
  (`surface`/`destination`/`earth`/`rig`) and co-resident under the
  root; `selectWorldKind()` shows only the coordinate kind the
  current frame renders (tangent vs absolute metres), restoring each
  child's saved visibility; the root itself never toggles.
- `driveSceneState({altitudeM, clearanceM, …})` drives the one
  background colour object, one fog object and
  `environmentIntensity` continuously from physical conditions —
  background lerps day→space with altitude, fog near/far grow with
  altitude/clearance so the pad haze object is beyond the target
  body in orbit/departure and never fogs it out. No phase name is an
  input, so values are continuous across SECO (verified ±1 km around
  the old handoff altitude) and return restores the day sky through
  the same objects.
- Environment slot is claimed once (cinematic site HDR or orbital
  PMREM via `ensureWorldScene()`, whichever arrives first) and never
  swapped/released at a flight boundary; contents/intensity update,
  texture identity does not. Compile-at-pad-idle runs under the one
  scene/camera/state (`ensureWorldScene()` + layer-0 rig mask).
- Shadow state is constant: `worldSun.castShadow=true`,
  `renderer.shadowMap.enabled=true`/type never toggled; governor and
  pass decisions ride `shadow.intensity` 0/1 + dirty-only
  `needsUpdate`/`autoUpdate=false`. Governor-off and handoff/X-exit
  still release the shadow map for residency; re-enable reallocates
  lazily.
- Chosen view/FOV continuous: destination default FOV 60 applies only
  when no flight view owns the camera
  (`!(physicalTransfer||simOrbit)`); ground `surfFov` restore happens
  only at explicit mode exit. Eye-stop yaw/pitch/zoom transport
  (114) unchanged.
- `universe-continuous-earth.js` — one `pose(centreM, quaternion,
  rootOffsetM, altitudeM)` for pad climb, orbit, departure and
  return (tangent and absolute are inputs, not paths); atmosphere
  layer 2/renderOrder −100 in every frame, ground occlusion is an
  altitude uniform; one `updateAltitude(h, simMs)` (LOD/clouds/atlas
  from altitude + the one clock) writes no background/fog/env.
  `state.depthNear` restored (app launch frame reads it; its absence
  was a latent crash found by the 105 test).
- `universe-cinematic.js` — HDR/live env claim the empty slot only,
  background stays the one scene colour; one sun/rig intensities;
  `live()` sets `sun.castShadow=true` once (constant state),
  governor via intensity; `endLive` never restores
  shadowMap enabled/type.
- Sky-borrow kind integrity: `skyBorrowObj` saves the home
  `worldKind`, `skyReturnObj` restores it; cached adopted bodies
  re-claim `destination` kind after sky return even though they
  already sit under the one root (Moon-at-pad → departure).
- `window.UniverseWorldScene.variantAudit()` reports the
  program-variant fields (root visible/scale, background/fog/
  environment identity kind, light types/layers/cast, camera FOV,
  child kinds) for recorder/device proof.
- Stamp `2026-12-21-deep-local-157` everywhere required; worlds
  regenerated (`simulation.html: -9 scripts, -15 DOM`,
  `observation.html: -36 scripts, -5 DOM`).

Preserved: 153 condition-driven component/Draco/GLB damage, 154 one
flight state/clock, 155 floating-origin metre frame + depth
partition, 156 one Earth group/LOD.

## Proof (headless only)

- `tests/deep-local-157-one-scene.test.mjs` 5/5: dead symbols absent
  from source and both bundles; one root/scene/camera/rig wiring,
  root visibility/scale never written, cast/shadowMap constant,
  environment claim-once, FOV continuity, Earth one pose; real
  `driveSceneState` extracted and run pad → 12 km → 200 km SECO →
  Moon range → return → pad with background/fog/environment object
  identity unchanged, day→space→day through the same colour, fog far
  beyond Earth limb/Moon range, no fog discontinuity across the old
  handoff altitude; program-variant writes absent by source audit
  (fog assigned once, no cast/shadowMap/light-visibility toggles,
  pass-local background nulls restore the same object); stamp
  everywhere.
- Acceptance targeted set 124/124: 157 one-scene, 156 one-earth, 155
  one-frame, 154 one-state, 153 components, 152 owner, MAX-Q Abort
  route (108/122/136), SECO continuity, orbit departure, Dragon
  return, chute sequence (121), Heavy Moon departure, Moon return,
  capsule-visible handoff, HUD after handoff, Moon departure plane.
  (Failed-orbit no-Return heating/breakup and return-splash canopy
  collapse are covered inside 152/153/Dragon-return/chute files in
  that set.)
- Previously red files after resume fixes: 339/339 (105, 111, 114,
  82, 93, 97, deep-local, polish32/33/39/8, runtime-budget,
  surf-background-null, surface-passes, terrain-lod, 157).
- Full suite `node --test tests/*.test.mjs`: **2,814/2,814 pass, 0 fail** (exit 0).

Program delta across SECO/departure/return is ~0 by construction and
source audit (variant fields cannot change at a boundary), not by a
device program count. Headless does not prove rendering, fps,
residency, coastline/cloud continuity on screen, or device survival.

## Compromises (named, not hidden)

- Surface tangent-metre and destination absolute-metre children
  co-reside under the one root with one coordinate kind visible per
  rendered frame (`selectWorldKind` child-visibility selection +
  root-offset write). The root/scene/camera/rig/state never swap;
  unifying the coordinate representations themselves is not claimed.
- Depth passes transiently null the background and narrow
  layers/near/far, restoring the same objects in `finally`.
- `endLive` (explicit mode exit, not a flight boundary) restores the
  prior environment object and releases the live PMREM; re-entry
  re-claims. Environment identity is continuous across every flight
  boundary, not across leaving Simulation.
- Capsule adoption, residency sequencing/gates and Observation
  shared scripts remain 158. No fps/residency/device claim.

## Files

Source: `app.js`, `universe-continuous-earth.js`,
`universe-cinematic.js`, `universe-simulation-world.js`,
`universe-flight-recorder.js`, `universe-surface-passes.js`,
`universe-build.js`, `index.html`, `tools/shell.html`; generated
`simulation.html`, `observation.html`, `simulation-app.js`,
`observation-app.js` (+ manifests/CSS as generated).
Tests: new `tests/deep-local-157-one-scene.test.mjs`; stamp updates
across the suite; architecture pins/harnesses in 82/93/97/105/111/
114/155/156, `deep-local.test.mjs`, polish8/32/33/39,
`runtime-budget`, `surf-background-null`, `surface-passes`,
`terrain-lod`, `sky-texture`.
Report: this file.

## Next

158 residency + separation: distance-LOD admission only, no
release/drain gates; capsule adoption deleted (flown model is the
model); explicit allowed-shared list asserted for Observation;
reset/relaunch program accumulation proven. Earth-orbit clean on
phone + desktop remains the gate before continuous Earth→Moon.
