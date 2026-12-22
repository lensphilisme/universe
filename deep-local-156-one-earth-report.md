# deep-local-156 — one Earth

Stamp `2026-12-21-deep-local-156`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–155.

## Cause

Two Earths, swapped by flight phase:

- The continuous launch Earth (tiles with real DEM/coastline, cloud
  shell, physical atmosphere, fallback globe) lived under the surface
  root in pad-tangent metres.
- A second destination Earth — the catalogue globe adopted into the
  destination root (`adoptedEarth`, `earthWrapper`,
  `UniverseSimulationWorld.getEarthWrapper()`, `syncAtlas`) — drew
  orbit/departure/return.
- `earthTileHolder` borrowed the continuous Earth's kids into the
  destination root below 2,500 km altitude and returned them above it
  or on exit, saving/restoring parent, position, quaternion, scale,
  visibility, layers, render order and flags per kid
  (`holderKids`/`saveHolderState`/`restoreHolderState`/
  `selectHolderPartition`/`snapshotHolderVisibility`/
  `restoreHolderVisibility`, `earthHolderEligible`,
  `borrowEarthTileHolder`, `returnEarthTileHolder`,
  `driveEarthTileHolder`, `updateEarthHolderTiles`,
  `tangentBasisGlobe`, `_destCloudMs0` cloud re-seeding,
  `setHolderActive` tile-shed gate).

Every borrow/return was a phase-decided identity change: the Earth the
owner climbed over was not, structurally, the Earth in orbit. That is
the Earth-change fault class, and it violated the owner's 2026-12-20
continuity rule (same detailed Earth in orbit, detail by distance
only, never phase/handoff).

## Changes

One Earth group owns every Earth layer for the whole flight:

- `universe-continuous-earth.js` — `attachInner` creates
  `Earth (one group: tiles/globe/clouds/atmosphere)`, parented to the
  one scene (never `surfRoot`/`destRoot`). The group is Earth-centred:
  tile parent and fallback globe at local `(0,R,0)` (tile geometry
  already carries Earth centre at `(0,-R,0)`), atmosphere at the group
  origin, clouds posed `-Q·C` about the polar axis. Kids never move or
  reparent again. A far-LOD globe (`globeFar`) is built once from the
  same cloud-geometry registration, scaled so its radius is exactly R
  about the group origin, sharing the **same atlas texture object** as
  the near surface; hires promotion (`promoteAtlas`, one deduplicated
  path for both frames) rebinds tiles, fallback globe and far globe
  to the same hi atlas. Cloud advection angle is a pure function of
  absolute `simMs` (30-day period) in both frames — no re-seeding.
- LOD by altitude only, with hysteresis: near (tiles/fallback globe)
  below 2,500 km entering, far globe at/above 3,200 km leaving
  (`lodNearAltitude(altKm, wasNear)`; non-finite altitude keeps the
  current layer). Clouds and atmosphere stay visible across the LOD
  switch; exactly one of surface/far-globe is ever visible.
  `selectEarthPartition`/`snapshotEarthVisibility`/
  `restoreEarthVisibility` give the destination depth partition the
  same one-surface guarantee per pass.
- `app.js` — holder block deleted. `driveEarthGroup(view)` poses the
  one group every destination frame at Earth's absolute centre
  (floating-origin offset from 155 applied), canonical orientation ∘
  tangent basis, sub-pixel angular cull when Earth is not the target.
  `destinationObject('earth')` returns null once the group is ready:
  no destination Earth mesh is built, adopted or copied, and any
  pre-group copy/atmosphere is evicted on first drive. The body loop
  has an Earth-group branch (cloud-atlas trigger, target point) with
  no relief/detail/mesh build. The destination atmosphere block is
  skipped for Earth — the group's atmosphere is Earth's atmosphere.
  Surface frames pose the group at the pad tangent and apply LOD from
  camera distance to Earth centre; other-body surface frames hide it.
  Exit-launch re-poses surface LOD. Earth contact terrain patches
  anchor to the group's canonical orientation/centre and atlas
  material. QA capture, prebuild compile walk, cloud-atlas report and
  flight recorder (`globe:'simulation-one-earth-group'`,
  `earthIdentity`/`earthGroup` fields) read the group.
- `universe-simulation-world.js` — Earth wrapper deleted entirely
  (`getEarthWrapper`, `syncAtlas`, Earth adopt/bind). The generic
  wrapper remains for Moon/Mars/Jupiter adoption.
- `universe-earth-tiles-flight.js` — shed gate renamed to what it now
  means: `setDrawnInDestination`, gated only while near LOD is drawn
  in the destination frame (`gated:'earth-destination'`), so ascent
  staging sheds stay legal.
- Stamp bumped to `2026-12-21-deep-local-156` everywhere required;
  worlds regenerated (`simulation.html: -9 scripts, -15 DOM`,
  `observation.html: -36 scripts, -5 DOM`). Simulation world markers
  151 → 148 (three Earth adoption/wrapper markers deleted).
- Architecture pins updated only for this intentional change
  (111/112 holder tests rewritten to group/partition/shed, 52/53/
  one-earth-identity adoption pins inverted to absence, 49/75/80/82/
  91/97/98/105/150/polish32 mocks and report shapes, marker counts).

Preserved: 153 condition-driven component/Draco/GLB damage, 154 one
flight state/clock, 155 floating-origin metre frame and depth
partition strategy.

## Proof (headless only)

- `tests/deep-local-156-one-earth.test.mjs` 6/6: holder/adoption
  symbols absent from source and both bundles; app wiring (group
  drive, no destination Earth build, copy eviction, partition
  select/snapshot, group parented to scene not roots); real
  `Cont.attach` under mock THREE — one group identity across
  surface → destination → return poses, kids' parents/positions
  unchanged, far globe shares the atlas object, clouds alpha-bound;
  LOD sequence 0 → 378,000 → 0 km with 2,500/3,200 hysteresis,
  surface xor far-globe at every step, clouds/atmosphere continuous,
  non-finite altitude keeps layer, partition modes 0–3 exactly one
  surface, culled group stays hidden; cloud angle identical for the
  same `simMs` in both frames; shed gate false surface-near, true
  destination-near, false far; stamp everywhere.
- Acceptance targeted set 116/116: 156 one-earth, 155 one-frame, 154
  one-state, 153 components, 152 owner, MAX-Q Abort route
  (108/122/136), SECO continuity, orbit departure, Dragon return,
  chute sequence (121), Heavy Moon departure, Moon return,
  capsule-visible handoff, HUD after handoff.
- Full suite `node --test tests/*.test.mjs`: **2,809/2,809 pass,
  0 fail** (exit 0). One contact-patch anchoring edit landed in
  `app.js` during that run; the 156/155/111/112 targeted files were
  re-run green (20/20) against the final code afterwards.

Headless proves identity, LOD logic, wiring and maths. It does not
prove rendering, coastline/cloud continuity on screen, fps,
residency or device survival.

## Compromises (named, not hidden)

- The group's pose is still written per rendering frame (pad-tangent
  pose in surface frames, absolute-centre pose in destination frames)
  and the atmosphere mesh flips layer 2/ground-occluded (surface) ↔
  layer 0/not occluded (destination) deterministically in the pose
  functions. Identity, children and LOD never change; the pose split
  dies with the roots in 157.
- The Earth group is an intentional scene child beside `surfRoot`/
  `destRoot` until 157 merges the roots and OneScene slots.
- A destination Earth copy still exists before the continuous Earth
  is ready (pre-launch Simulation) and in Observation. In Simulation
  once the group is ready it is evicted and never adopted.
- The far globe is a smooth LOD sphere sharing the atlas — no DEM
  relief at far LOD. Near tiles keep real relief/coastline; the
  switch is distance-only with hysteresis, so close orbit keeps the
  detailed climbing Earth.
- Capsule adoption, residency sequencing and Observation shared
  scripts remain 158. No fps/residency/device claim.

## Files

Source: `app.js`, `universe-continuous-earth.js`,
`universe-earth-tiles-flight.js`, `universe-simulation-world.js`,
`universe-build.js`, `index.html`, `tools/shell.html`; generated
`simulation.html`, `observation.html`, `simulation-app.js`,
`observation-app.js` (+ manifests/CSS as generated).
Tests: new `tests/deep-local-156-one-earth.test.mjs`; stamp updates
across the suite; architecture pins in 49/52/53/54–57/61–65/67–70/
73–75/80–82/91/97/98/105/111/112/150/155, `one-earth-identity`,
`polish32-shared-textures`, `deep-local.test.mjs`.
Report: this file.

## Next

157 one scene state: merge `surfRoot`/`destRoot`, OneScene
environment/fog/background/camera slots, delete the per-frame Earth
pose split. Then 158 residency/separation. Earth-orbit clean on
phone + desktop remains the gate before continuous Earth→Moon.
