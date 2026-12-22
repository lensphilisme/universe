# deep-local-162 — cutaway/inspection inside live Simulation

Stamp `2026-12-21-deep-local-162`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–161.

## Cause

- **Cold-entry margin 283 B.** Simulation cold entry measured
  4,928,024 B against the 4.70 MiB budget (161). Any new Simulation
  module would break the budget; bytes had to be found first,
  without a quality cut.
- **No inspection view.** The flown spacecraft could only be seen
  from outside: tanks, feed lines, Merlin turbopump/chamber, Draco
  pods, trunk, heat-shield layers and the parachute bay had no
  live representation, propellant consumption was invisible inside
  the vehicle, and component temperature/damage/char/severing
  (153) showed only as exterior char/glow. The eye cycle had no
  cutaway stop, so inspecting internals meant leaving the flight
  view — a different space, against the one-universe rule.

## Changes

### Bytes first (dedupe/minify-safe, no quality cut)

- The generated world bundles shipped every `app.js` comment
  (~262 KB in Simulation alone) although the source keeps them for
  readers. `tools/build-entries.mjs` now strips comments from the
  **generated** `simulation-app.js`/`observation-app.js` only:
  token-aware (strings, template literals with nested `${}`,
  regex-vs-division by previous significant token, `a++ / b`),
  line numbers preserved exactly (block comments become their
  newline count, so ASI and recorder stack lines are unchanged),
  `/*!` and `@license`/`@preserve` comments kept. The stripped
  bundle must parse (`vm.Script`), be a fixed point of the
  stripper and keep the line count, all validated before any file
  is written — a tokenizer fault fails the build loud instead of
  shipping a corrupted bundle. CSS corpus evidence still reads
  the unstripped bundle.
- Result: Simulation cold entry 4,928,024 B → 4,649,684 B before
  adding cutaway (margin 283 B → 278,623 B); after the cutaway
  module + wiring, 4,676,840 B = 4.460 MiB, **margin 251,467 B**.
  Observation 2,452,351 B. No code, quality or behaviour change
  from the strip: comments only, source untouched.

### Cutaway family (`universe-cutaway.js`, Simulation-only)

Loaded after spine/plumes/entry-aero, before components; excluded
from Observation; imported by the flight worker (spine effects
read it off-thread). Same spacecraft, clock and camera — a view
state of the live flight, never a second scene/solver.

- **Attribution:** known-vs-inferred geometry, component
  isolation and claim labelling adapt ideas from Visualize (MIT
  licence), noted in code and here. No Visualize code imported.
- **Known vs inferred:** authored GLB components are solid,
  labelled known (`claimKind: observed`). The 18 inferred
  internals — core LOX/RP-1 tanks, core feed line, Merlin
  turbopump+chamber ×9, stage-2 LOX/RP-1 tanks, stage-2 feed
  line, MVac turbopump+chamber, trunk interior, three heat-shield
  layers (PICA/tile/structure), Dragon propellant tanks ×4, Dragon
  feed lines, Draco pods, SuperDraco pods, parachute bay/mortars,
  packed canopies — are translucent (opacity 0.55), labelled
  inferred in every part label and in the corner tag ("Cutaway —
  translucent internals are inferred, not real SpaceX internals",
  pointer-events none, never a panel over the ship).
- **Live internals from the spine:** propellant levels from
  solver consumption only (Falcon snapshot `propellant` kg +
  new `propellantCapacities` solver truth; capsule fuel from
  propulsion), liquid fill height = fraction, fluid colours
  LOX/RP-1/hypergolic; unknown kg/capacity = fraction null,
  labelled unknown, never invented. Temperature colour ramp
  (cold blue → white-hot), char darkening, damage desaturation,
  deformation squash and severed feed lines (ruptured or
  damage ≥ 0.85, split segment with damage-scaled gap) all read
  ComponentState. Spine `effects().cutaway` and recorder
  `cutaway` (known/inferred/severed/ruptured counts, centre/
  stage-2/capsule fractions, inferred label) read the same state.
- **Clipping + isolation:** shell/structure/tank/nose/interstage/
  solar GLB groups ghost to opacity 0.16 through per-distinct-
  material clones (onBeforeCompile/cache key preserved) carrying
  one clipping plane through the stack axis, normal following
  the chosen drag yaw so the near half is always cut and drag
  360° inspects all round; engines/ports/shield/fins/legs/chutes
  stay solid authored geometry. Exit restores the exact prior
  material per record (char clone included); reset disposes
  clones, no accumulation. Component isolation state
  (`selectedId`) ghosts everything else (known 0.18, inferred
  0.12). Render enables `localClippingEnabled` only while
  cutaway is active (WebGL; WebGPU is ghost-only, named below).
- **Eye cycle:** `cutaway` stop after `dragon` in launch and
  destination cycles (orbit view, dist 110 m default, limits
  12–600 m, drag 360° with pitch clamp, pinch/wheel zoom, chosen
  state preserved per stop and carried over handoff like every
  stop). Entering remembers the exact prior view; the next tap
  exits to that exact prior view (its yaw/pitch/dist/fov never
  rewritten), the following tap advances past cutaway — no
  dragon↔cutaway loop, cabin stops stay reachable. Kit-attached
  destination cycle still skips cabin only; cutaway is external
  and reachable. Exit-launch clears label/active flag/eye stop —
  no cutaway leak out of Simulation, no Observation leak
  (module, label code and CSS absent from Observation).
- **Precompile/LOD/budget:** family registered in spine
  `PROGRAM_FAMILIES` (30 families, `cutaway-family-shared`
  pad-settle); rig meshes via model `precompileObjects`, shell
  ghost/clip clones prepared and queued in `createEffectWarmup`
  at pad settle (one compile proxy per distinct clone material,
  warmup dedupes by program key), prepared once per registry
  shape, never per frame. Distance/angular LOD only (far hides
  internals/liquids/pods; physics strengths never scale).
  `budgetReport`: 1 program, shared unit geometries, no fps claim.
- Stamp bumped to `2026-12-21-deep-local-162`; worlds regenerated
  (`simulation.html: -9 scripts, -15 DOM`, `observation.html: -40
  scripts, -5 DOM`; shell TOTAL 75, Simulation 66, Observation 35).

Preserved: 153 condition-driven component/Draco/GLB damage, 154 one
flight state/clock, 155 floating-origin metre frame, 156 one Earth,
157 one scene/camera/rig, 158 distance residency/separation, 159
spine/precompile audit, 160 plume family, 161 entry/aero. One
solver/scene/Earth/camera; no premade animation or decorative fire.

## Proof (headless, narrower than device)

- New `tests/deep-local-162-cutaway.test.mjs` (11 tests): bytes
  (strip validation, source keeps comments, strings untouched,
  margin >200 KB); known solid vs inferred translucent/labelled
  incl. all 18 internals; propellant fractions exact from solver
  kg/capacity, unknown labelled; temperature/char/deformation/
  severed-feed from ComponentState, intact feed never severed;
  isolation opacities, unit clip normal following yaw; view
  state enter/exit exact prior, 698 px drag wraps 360°, zoom
  clamp; eye cycle order, exit-to-prior then advance, destination
  mirror, handoff stop+orbit preserved; spine effects/recorder,
  30 families pad-settle, Falcon capacities; rig liquids by
  fraction (half LOX = half tank height), severed segment shown,
  far LOD hides, budget; model/app wiring (ghost restore exact,
  warmup, label, pointer-events none, exit clears); separation/
  load order/TOTAL/stamp/attribution.
- Targeted acceptance (152–162 + chute 121 + dragon-return +
  v60-integration/streaming + separate-entries + entry-modes +
  launch-cam + polish39 + 114 camera + polish31/36): **255/255**.
- Full suite `node --test tests/*.test.mjs`: **2,860 tests,
  2,852 pass, 8 fail** (exit 1, ~21 min headless; 2,849 at 161
  + 11 new). All 8 failures were intentional-change pins
  (TOTAL 65→66 / countable 74→75, Observation excludes 39→40,
  destinationEyeNext cutaway-state argument, three bundle
  comment anchors re-anchored on code); fixed in pins, intent
  preserved, affected files rerun **233/233**, targeted set
  rerun on final code **255/255**. No code changed after the
  full run except the lunx-model per-frame prepare/alloc guard
  landed during it, covered by the targeted rerun.
- Architecture pin updates only where they pinned the intentional
  162 change (shell TOTAL 74→75, Simulation 65→66, shell scripts
  69→70, Observation `-40 scripts`, eye-cycle lists +cutaway with
  exit-to-prior taps, kit cycle +cutaway, two bundle comment
  anchors re-anchored on code in deep-local-54); intent of each
  pin preserved.

- Baseline closure (2026-12-21, recorded during 163): a clean full
  suite on the untouched 162 tree was recorded at **2,860/2,860
  pass, exit 0** by the 163 worker before 163 proof claims (see
  163 report baseline note), closing the "no recorded full green"
  gap above. The combined 162+163 tree then ran **2,871/2,871,
  exit 0** in the 163 batch. Headless only; device verdict governs.

## Compromises named

- Inferred internals are simulator estimates from public vehicle
  size, translucent and labelled inferred — not measured SpaceX
  internals, not a claim about real tank/feed/pod layout. Liquid
  split LOX/RP-1 shares one solver fraction (the solver tracks
  total stage propellant, not per-fluid kg).
- Rig anchor placement is vehicle-local approximation (core/
  stage-2/capsule anchors from tracked assemblies, capsule
  +20.3 m; destination capsule from the flown group), like the
  161 aero-rig placement. Strengths/levels/colours are physics;
  exact registration against the GLB is device-verdict work.
- Clipping plane is WebGL material clipping; on the WebGPU path
  the shell ghosts but does not clip (scene-graph clipping not
  wired). Ghost clones are per distinct shell material — count
  is reported (`ghostClones`/`ghostRecords`), bounded by the
  registry, prepared at pad settle; Heavy side-core groups that
  register after warmup prepare on first cutaway entry (their
  clip variant may first-compile then, counted by programAudit).
- Capsule propellant capacity is onboard 2,562 kg unless the
  return snapshot supplies a declared capacity; fuel above
  onboard with no declared capacity reads fraction unknown
  rather than a clamped lie.
- Comment stripping changes only the generated bundles; anyone
  debugging the live bundle reads `app.js` source (line numbers
  match). Frame/residency are source/headless accounting only;
  fps, warmup drain and zero first-use compiles on the owner's
  phone remain device verdicts (`programAudit.ok`).

## Files

Source: `universe-cutaway.js` (new), `tools/build-entries.mjs`
(comment strip), `universe-launch-cam.js`, `universe-spine.js`,
`universe-falcon.js`, `lunx-model.js`, `app.js`, `style.css`,
`universe-flight-worker.js`, `universe-build.js`, `index.html`,
`tools/shell.html`, `observation/manifest.json`.
Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (plus generated
CSS/manifests as the builder writes).
Tests: new `tests/deep-local-162-cutaway.test.mjs`; architecture
pin updates listed above; stamp updates across stamp-pinned tests.
This report: `deep-local-162-cutaway-report.md`.

## Next — 163

Per the Visualize/Sculta plan, 163 is the tiny-i evidence
validator + guided predict-fly-compare steps bound to the live
flight. Not started here.
Acceptance gate remains: Earth orbit clean on phone + desktop first
(fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km, Auto + Arm),
then continuous Earth→Moon with visible SECO, same view, no
Observation leak, `programAudit.ok` with first-use-after-pad-settle
= 0, plume truth (160), entry/aero truth (161) and now cutaway
truth on device (eye to cutaway mid-flight: shell clipped/ghosted,
inferred internals translucent+labelled, tank levels falling with
burn, exit returns to the exact prior view). Dragon-alone 1.6 kN
first-parking-orbit departure limit remains an open owner choice.
