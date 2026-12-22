# One-universe architecture — audit, batch sequence, deep-local-154

Owner directive 2026-12-21 01:14 EST: "I need one universe architecture."
Deep-local-153 is merged (PR #119, main
`d4ced988aa764d2ec961f59e14312f4cdf4ba240`). This work is local only.
No push authority. Headless green is not "fixed"; the owner's device
flight on the exact stamp governs every batch.

## Audit: the boundaries that make two worlds

1. **Two solvers / two clocks.** Falcon ascent state
   (`universe-falcon.js createMission`, worker proxy in
   `universe-flight-bridge.js`) is converted by `buildHandoff()` in
   `app.js lcContinueDragon` into a new guidance state
   (`universe-physics.js start(p,v)`, elapsed reset to 0) inside
   `startPhysicalTransfer`. `missionElapsedOffset`, `handoffEpoch`,
   epoch-skew accounting, `rebaseReturnTimers`, and the staged
   handoff freeze (`handoffStaging` zeroes the launch clock in
   `updateLaunch`) exist only to paper over that conversion.
   `buildHandoff` also distorts the flown state: it forces the
   radius from measured altitude and orthogonalises velocity,
   instead of applying the exact rigid rotation from the Falcon
   inertial frame (Z = north pole, X = LC-39A meridian at ignition)
   to the canonical basis.
2. **Two roots / scene-state slots.** `surfRoot` (metre tangent
   frame) xor `destRoot` (eye-relative scaled frame) under one
   `THREE.Scene`; `UniverseOneScene.activate()` swaps root
   visibility, background/fog/environment slots and camera
   intrinsics (FOV 74 surf / 60 dest). Same objects under different
   env/fog/lights compile new shader variants on the first
   destination frame (owner deep-local-151: +50 programs, 6,344 ms
   gap, fps 2.9, Earth changes).
3. **Two Earths + holder borrow.** Continuous tile Earth
   (`universe-continuous-earth.js`) climbing, destination globe in
   orbit, `earthTileHolder` borrow/return reparenting tile kids
   between roots with save/restore, globe hide/show by holder
   state instead of distance LOD of one Earth group.
4. **Two unit frames.** Surface metres vs destination eye-relative
   (`unit=100/rangeKm`, root scale `unit/1000`, star counter-scale
   `1000/unit`, `UniverseSharedFrame` /
   `universe-simulation-world.js` frame contract, near-field
   metre/eye partition passes in `renderDestinationFrame`).
5. **Capsule adoption + residency gates.** Flown capsule adopted /
   reparented into a destination return model
   (`prepareCleanDragon`, `adoptCapsule`), duplicate release,
   release/drain/capsule-ready staging gates tied to the boundary.
6. **Separation limit.** Observation/Simulation have own DOM,
   manifests, CSS and generated bundles, but Observation still
   loads shared physics/sim/observer scripts and the shared-core
   `observation-app.js`. Simulation must never gain Observation
   chrome; Observation must never gain Simulation physics/flight
   controls. The shared list must be explicit and asserted.

## Batch sequence (each independently provable, device-gated)

- **154 — one flight state / one clock (this batch).** Canonical
  flight state created at ignition, synchronised from the Falcon
  snapshot by exact rigid transform every frame; the same object
  is stepped by guidance after Dragon separation and preserved
  through retarget/return. Delete `buildHandoff`, `handoffEpoch`,
  `missionElapsedOffset`, `rebaseReturnTimers`, elapsed reset and
  the staging clock freeze. Compromise named plainly: Falcon
  ascent, guidance, scene roots, Earth holder, capsule adoption
  and staged residency/UI steps still exist; staging no longer
  freezes time, but the destination scene still activates in
  steps. Earth-change/freeze may still occur on device.
- **155 — one frame.** Floating-origin metres everywhere;
  camera-relative rendering by root offset only. Delete
  eye-relative unit contract, destRoot scale, star counter-scale,
  metre/eye partition passes. Depth strategy (dynamic near/far
  vs logarithmic) proven against custom shaders and iPhone
  program count before claiming.
- **156 — one Earth.** One Earth group owns tiles, clouds,
  atmosphere and globe as distance LOD. Delete `earthTileHolder`
  borrow/return/save/restore and destination-globe adoption.
- **157 — one scene state.** Merge surf/dest roots into one root;
  delete `UniverseOneScene` slots/activate partition; one
  environment/fog/background/camera; chosen view and pose
  continuous; program delta across SECO/departure/return ≈ 0.
- **158 — residency + separation.** Distance-LOD admission only,
  no release/drain gates; capsule adoption deleted (flown model
  is the model); explicit allowed-shared list asserted for
  Observation; reset/relaunch program accumulation proven.

## Acceptance matrix (every batch)

- Pad → liftoff → MAX-Q Abort → descent/splash: SuperDraco per
  port, capsule/booster/stage ballistic, solver/clock/camera
  continuous, auto chutes, canopy collapse, no solver freeze.
- Pad → SECO → orbit: same Earth coastline/terrain/clouds
  climbing to orbit, one Earth, same chosen view, drag 360°,
  visible SECO/trunk separation, HUD/clock live, no stuck before
  T+10, no freeze/swap/Earth change/Observation leak.
- Failed orbit, no Return: heating/damage/breakup by conditions,
  not intact/no-burn at 40 km; Return vs no-Return identical
  heating until a command changes configuration/trajectory.
- Earth-orbit return: trunk separation, shield entry, auto
  drogues/mains, straight capsule, splash, canopy collapse/float.
- Reset/relaunch: no program accumulation or fps collapse.
- Nominal Moon guidance regression; Dragon-alone 1.6 kN
  first-parking-orbit limit remains an open architecture choice
  (upper-stage TLI or service module), not hidden by guidance.
- Full suite per batch; targeted route tests first.

## Deep-local-154 proof

Recorded in `deep-local-154-one-state-report.md` after the run.
