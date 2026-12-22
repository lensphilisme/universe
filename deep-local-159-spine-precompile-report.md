# deep-local-159 — spine contract + program-precompile audit

Stamp `2026-12-21-deep-local-159`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–158.

## Cause

Two single-source failures, both invisible until they bit:

- **Divergent duplicate numbers.** The same rated thrusts, onboard
  propellant and preset mass were re-typed across components, draco,
  falcon, vehicles, audio, smoke-water, walkthrough and app audio
  sources (845000 / 71000 / 400 / 2562 / 12519). Separated-core audio
  thrust was `throttle × engines × 845000`, ignoring ambient
  pressure, engine health and feed that the component model already
  computes. HUD Δv re-derived the rocket equation locally. Tiny-i
  abort copy hard-coded `8 × 71 kN = 568 kN … ≈247 kg/s`. Any one
  edit silently diverged the others, and nothing proved a taught,
  shown or recorded number equalled the solver's number.
- **Lazy first-use program compiles.** The pad warmup covered
  ignition flames/smoke/deluge and shadow depth, but the Draco plume
  rig was created on first firing (first abort/departure burn), the
  fine-debris ShaderMaterial at breakup, the splash ring at
  splashdown, and fragment/component material clones dropped
  `onBeforeCompile`/`customProgramCacheKey` (fragment clones also
  nulled `emissiveMap`, changing map slots) — each a new program
  variant first-compiled at entry/breakup/splash, the burst class
  precompile exists to prevent. Return weathering/plasma/wake
  materials existed from model setup but were never queued in the
  pad warmup. No recorder field counted first-use compiles after
  pad settle by phase, so a device log could not prove or refute
  zero.

## Changes

Single-source spine (`universe-spine.js`, Simulation-only, loaded
before its consumers, excluded from Observation):

- `snapshot(input)` normalises Falcon snapshot / guidance flight
  state / component summaries into one shape:
  `FlightState -> ComponentState[]` with mass, CoM, inertia, thrust,
  torque, propellant, temperature, heat dose, damage, integrity,
  contact per component, plus vehicle/environment rollups. The
  Falcon `centre`/`center` alias is counted once. Fields the model
  does not compute per component (CoM, inertia, torque,
  per-component propellant) are `null` with claim kind `unknown` —
  labelled, never invented. Claim kinds: sourced / observed /
  derived / simulated / estimated / illustrative / unknown.
- Consumers read only the snapshot: `hud`, `guidanceInput`,
  `effects` (plumes only for firing ports with a plume — zero
  command = no fire; geometry visibility/glow/char/deformation;
  audio thrust/q/mach), `geometryState`, `assemblyThrustN`,
  `recorder` (bounded: totals, per-assembly rollup, worst 8
  components, unknown fields named), `teaching` tiny-i evidence
  records whose every printed number is formatted from spine values,
  and `validateTeaching`, which re-derives a record from the
  snapshot and fails on any taught ≠ spine number or claim kind.
  Unknown inputs teach the formula and say the live value is
  unknown; no number is printed.
- Constants single-sourced in `CONSTANTS` (Merlin sea-level/vacuum,
  MVac, Draco, SuperDraco + count/Isp, onboard propellant, preset
  mass, dry floor, g₀, Earth μ/radius) with claim kinds. Wired:
  components rated thrusts, draco force/capacity/allocation scale,
  falcon VEHICLE thrusts/dragon mass, vehicles Crew Dragon catalog
  + plan defaults, audio reference/fallback thrust, smoke-water
  thrust, trajectory-map μ/radius, walkthrough orbit speed / burn
  flow / capsule default / abort tiny-i (now derived:
  count × rating, flow = F/(Isp·g₀), Isp labelled estimated), app
  separated-core audio thrust (spine component thrust, ambient/
  health/feed included), app HUD Δv (spine rocket equation),
  lunx-model geometry (spine `geometryState`), recorder provider
  `spine` field. Flight worker imports spine first so
  components/draco/falcon constants resolve off-thread.
- Shared catalogue modules (physics/sim/env/terrain, also
  Observation) cannot read the Simulation-only spine without
  breaking separation; a test pins spine Earth μ/radius equal to
  the physics catalogue instead.

Program-precompile audit:

- `PROGRAM_FAMILIES` registry: 27 families enumerated with source,
  first-needed phase, variant axes and compile route — 14
  pad-settle, 7 pad-render, 4 staged-before-need
  (destination body/atmosphere/stars, destination relief/detail,
  Dragon X/lander, pad inspection clip), 2 same-program (fragment
  and component clones). Every family first needed at ignition/
  ascent/abort/departure/entry/breakup/chutes/splashdown is
  pad-compiled or same-program by construction.
- Lazy paths fixed: Draco plume rig created at attach; fine-debris
  material/Points at attach (`buildFine` fills geometry only);
  splash ring at model setup; fragment clones preserve
  `onBeforeCompile`/`customProgramCacheKey` and keep `emissiveMap`;
  component char/glow clones preserve both. Flown model exposes
  `precompileObjects()` (splash ring, return plasma/wakes/fine
  debris/weathering clone meshes, Draco plume/nozzles/pods/rails)
  and `createEffectWarmup` queues them at pad settle under the one
  scene/camera/rig (157), program-key deduped by the existing
  warmup.
- Recorder variant audit: `createProgramAuditTracker` fed by the
  existing program-ledger samples; pad settle is marked when the
  warmup drains before ignition; after settle, precompile-source
  adds count as staged-before-need and anything else as first-use
  by phase/source. Recorder snapshot carries `programAudit`
  {families, familyRoutes, padSettle, currentPrograms,
  stagedBeforeNeed, firstUseAfterPadSettle, firstUseByPhase,
  firstUseBySource, ok}. If warmup is incomplete at ignition,
  padSettle stays null and first-use is `null` (unknown, not zero).
- Stamp bumped to `2026-12-21-deep-local-159` (`index.html`,
  `tools/shell.html`, `universe-build.js`, stamp-pinned tests);
  worlds regenerated (`simulation.html: -9 scripts, -15 DOM`,
  `observation.html: -37 scripts, -5 DOM`; shell TOTAL 72,
  Simulation 63, Observation 35).

Preserved: 153 condition-driven component/Draco/GLB damage, 154 one
flight state/clock, 155 floating-origin metre frame, 156 one Earth,
157 one scene/camera/rig, 158 distance residency/separation. One
solver/scene/Earth/camera; no premade animation or decorative fire
added; no quality cut (spine comments trimmed to hold the existing
4.64 MiB cold-entry budget).

## Proof (headless, narrower than device)

- New `tests/deep-local-159-spine-precompile.test.mjs` (9 tests):
  snapshot fields/alias-once/unknown labelling; HUD/recorder/
  guidance/effects/geometry/audio agreement with spine, zero
  command = no plume; tiny-i taught = spine for all topics,
  tampered taught number fails, unknown topics print no number,
  walkthrough evidence delegates to spine; duplicate constants
  absent from consumers and runtime values equal spine (incl.
  physics catalogue equality pin); 27 families with routes and
  flight-route families pad-compiled/same-program; lazy paths
  fixed (no lazy plume/fine/splash creation, clone program
  identity, warmup set wiring, geometry reads spine); audit
  tracker pad-settle/staged/first-use/unknown-honest; recorder/
  HUD/audio wiring; separation (spine Simulation-only, load order,
  no spine reference in Observation bundle) and stamp.
- Targeted acceptance (159/158/157/156/155/154/153/152, MAX-Q
  abort 108/122/136, SECO continuity, orbit departure, Dragon
  return, chute sequence 121, Heavy Moon, Moon return,
  capsule-visible, HUD after handoff, Moon departure plane,
  program-residency, walkthrough, audio): **171/171 pass**.
- Full suite `node --test tests/*.test.mjs`: **2830/2830 pass, exit 0** (2821 at 158 + 9 new 159 tests).
  Architecture pins updated only where they pinned the intentional
  159 change (marker count 148→149, shell/Simulation TOTAL
  71/62→72/63, Observation excludes 36→37, shell scripts 66→67,
  smoke thrust pin to spine form, walkthrough g₀ pin to spine
  form); intent of each pin preserved. First full run also caught
  three real faults, fixed in code not pins: flight worker missing
  spine import, extracted-segment eval guard for the audit
  tracker, smoke-water spine declaration inside the identical
  helper segment, and cold-entry budget overrun.

## Compromises named

- Destination body/atmosphere/stars and relief/detail still compile
  staged in SECO coast (153 pad-census decision preserved), counted
  as staged-before-need in the audit, not pad-settle. Their shader
  families are the catalogue/sky/Earth-group families already
  pad-compiled; the staged chunk verifies before activation. A
  device log's `programAudit.firstUseAfterPadSettle` is the proof
  either way — headless cannot prove zero first-use compiles.
- Dragon X / lander and pad inspection clipping variants stage
  before need (load/command, pad inspection), not at pad settle;
  neither is on the pad→orbit→Moon→return route.
- Splash-ring creation at setup is guarded; if the parent is
  unavailable at setup the old lazy creation remains as fallback
  (same material family).
- CoM/inertia/torque/per-component propellant are unknown-labelled,
  not modelled — the spine contract exposes the slots honestly
  until a later batch models them.
- Spine snapshot is built for recorder (0.5 Hz) and HUD Δv;
  per-frame geometry/audio use the lazy spine lookups
  (`geometryState`/`assemblyThrustN`), not a full snapshot per
  frame. Physics/guidance solvers still own their state; the spine
  is the single read contract, not a second solver.
- Warmup queue grows by the return/draco/splash families at pad
  settle (program-key deduped, one per pump, pausing
  terminal/ascent as before). Whether it drains before a fast
  ignition on the owner's phone is a device verdict; the audit
  reports unknown rather than zero if it does not.

## Files

Source: `universe-spine.js` (new), `app.js`, `lunx-model.js`,
`universe-components.js`, `universe-draco.js`,
`universe-return-visual.js`, `universe-falcon.js`,
`universe-vehicles.js`, `universe-audio.js`,
`universe-smoke-water.js`, `universe-trajectory-map.js`,
`universe-walkthrough.js`, `universe-flight-worker.js`,
`universe-build.js`, `index.html`, `tools/shell.html`,
`observation/manifest.json`.
Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (plus generated
CSS/manifests as the builder writes).
Tests: new `tests/deep-local-159-spine-precompile.test.mjs`;
architecture pin updates listed above; stamp updates across
stamp-pinned tests.
This report: `deep-local-159-spine-precompile-report.md`.

## Next — 160

Per the Visualize/Sculta plan, 160 is the plume family: Merlin/
MVac/Draco/SuperDraco/vent volumetric instancing from the solver
(spine `effects().plumes` is its input contract), zero-command =
no fire, abort-only SuperDraco, vacuum expansion, phone
frame/residency proof. Not started here.
Acceptance gate remains: Earth orbit clean on phone + desktop
first (fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km,
Auto + Arm), then continuous Earth→Moon with visible SECO, same
view, no Observation leak, and now `programAudit.ok` with
first-use-after-pad-settle = 0 in the recorder log. Dragon-alone
1.6 kN first-parking-orbit departure limit remains an open owner
choice (upper-stage TLI vs service module).
