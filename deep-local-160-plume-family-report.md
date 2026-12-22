# deep-local-160 — volumetric plume family

Stamp `2026-12-21-deep-local-160`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–159.

## Cause

Plumes were several unrelated systems fed by aggregates, not by the
159 spine:

- **Merlin/MVac visual by habit.** `app.js` built flame profiles from
  aggregate throttle + engine count (`thrust`, `enginesForBoosterPhase`,
  Heavy `plumePlan` enginesLit). A damaged, shutdown or feed-starved
  Merlin still showed in the 9/27 count; per-engine health/feed never
  reached the nozzle jets, whose active set was count-derived
  (`activeNozzles(3) = [0,1,5]` regardless of which engines burned).
- **Component plume was a stub formula.** `stepEngine` plume length
  was `11·√throttle·(1+0.55·vacuum)` — no chamber-vs-ambient
  pressure, no Mach diamonds, no mass flow, no gimbal/cant.
- **All 9 component Merlins "fired" on a 1-engine landing burn.**
  `stepEngineComponents` stepped every engine at booster throttle, so
  spine thrust/plume disagreed with `enginesLit` (1 landing, 3
  boostback/entry).
- **Draco decorative fallback.** The rig update synthesised firing
  ports from a bare `{mode, power}` with no solver allocation.
- **Vent/leak invisible and unlabelled.** `leakKgS` drained
  propellant with no gas jet; venting debited kg with no rate, no jet
  and no thrust-reaction label in the visual path.
- **No impingement or recirculation physics.** MVac-on-booster at
  separation, SuperDraco-on-stage at escape and Merlin pad
  recirculation heating did not exist; smoke/deluge were fed by the
  aggregate throttle variable, trench/dust had no thrust/conditions
  drive.

## Changes

One shared plume family (`universe-plumes.js`, Simulation-only,
loaded after spine, excluded from Observation, imported by the
flight worker):

- **Attribution:** volumetric emission/absorption, per-instance
  plume parameters, instancing and claim labelling adapt ideas and
  shader techniques from Visualize (MIT licence), noted in code and
  here. No Visualize code, React player or clay look imported; GLSL
  and physics are Universe's own.
- **Physics (`plumeState`):** per component from spine/ComponentState
  only — actual thrust/throttle, mass flow `ṁ = F/(Isp·g₀)`,
  chamber pressure scaled by throttle vs ambient pressure, regime
  (overexpanded / optimally-expanded / underexpanded /
  vacuum-expanded), true Prandtl–Meyer angle exported, rendered
  Merlin/MVac half-angle still owner-bounded at 1.5°, Mach-diamond
  spacing/strength from pressure ratio (Merlin sea level: pe/pa 0.61,
  11 diamonds at 4.7 m; none at perfect expansion or in vacuum),
  length from mass flow (Merlin ~50 m core sea level, longer/wider
  in vacuum; MVac same straight length; SuperDraco ~9.5 m turbulent;
  Draco pale diffuse ~1.2 m, ~2.1 m in vacuum), gimbal/cant direction
  carried through. Zero/uncommanded/damaged/shutdown/destroyed/
  detached/empty/feed-starved = `null` plume and, by the component
  model, zero thrust. Draco/SuperDraco chamber/exit values labelled
  estimated; Merlin/MVac sourced/isentropic as before.
- **Components:** `stepEngine` plume now comes from the family.
  Summary carries `ratedThrustN`/`abortOnly` for the spine.
- **Solver truth:** only actually-lit engines step as firing
  (landing `merlin-1`, boostback/entry `merlin-1/2/6`, ascent 9,
  Heavy 27 across three cores); unlit engines step at zero command.
  Gimbal (`boosterAtt.gimbalDeg`) reaches component plume state.
- **Impingement heating cues:** MVac jet on booster/interstage at
  separation, SuperDraco jets on trunk/stage during escape, Merlin
  pad recirculation on the centre core — flux from jet kinetic power
  and distance, added to the target assembly environment heat,
  recorded as `snap.impingement` / spine `effects().impingement`.
  Zero thrust or out of plume reach = no cue. Simulator calibration,
  labelled estimated.
- **Vent/leak jets:** `ventState` from actual leak/vent rate at the
  actual component (core/stage2 tank/feed/octaweb locations on the
  flame groups, capsule ports/feed on the Draco rig), length from
  rate, expanding in vacuum. Vent debit now carries a modelled
  10 s rate (`ventRateKgS`) in Dragon-return and guidance paths.
  Thrust reaction is **labelled `thrustless-unknown`** everywhere
  (spine effects, guidance, return snapshot) — rupture direction and
  vent balancing are unknown, never silently upgraded to a force.
- **Shared shader family:** one instanced program
  (`aPlume` power/hot/expansion/turbulence + `aShock`
  strength/diamonds, cache key `plume-family-shared-160`) for
  Draco/SuperDraco (capacity 32 = 24 ports + 8 vents) and vent/leak
  rigs on every flame group (capacity 8). Merlin/MVac keep the
  pad-compiled raymarch VOLUME family (owner straight plume, video
  skin) but are now driven by the spine firing set: actual nozzle
  ids, per-engine plume length (health/feed), active-mask nozzle
  particles. Draco rig decorative mode/power synthesis deleted —
  allocation ports only; escape states carry real ports.
- **Pad recirculation/trench/dust:** `padRecirculation` from actual
  thrust + altitude + wind (+ humidity when known, labelled unknown
  otherwise) feeds smoke profile fields (`recirculation`,
  `trenchSmoke`, `dustDrive`, `baseHeatWm2`); app smoke/deluge now
  take spine thrust/count, not the aggregate variable.
- **Precompile:** family registered in spine `PROGRAM_FAMILIES`
  (28 families, `plume-family-shared` pad-settle); vent rigs queued
  explicitly in `createEffectWarmup`, Draco rig via model
  `precompileObjects` (159). Zero first-use plume compiles after pad
  settle by construction; recorder `programAudit` is the device proof.
- **LOD/budget:** distance/angular-size only (`lodForAngularSize`,
  existing VOLUME step adaptation); physics/count never scale.
  `budgetReport`: 1 program, bounded instances (≤68), no fps claim.
- Stamp bumped to `2026-12-21-deep-local-160`; worlds regenerated
  (`simulation.html: -9 scripts, -15 DOM`, `observation.html: -38
  scripts, -5 DOM`; shell TOTAL 73, Simulation 64, Observation 35).

Preserved: 153 condition-driven component/Draco/GLB damage, 154 one
flight state/clock, 155 floating-origin metre frame, 156 one Earth,
157 one scene/camera/rig, 158 distance residency/separation, 159
spine/precompile audit. One solver/scene/Earth/camera; no premade
animation or decorative fire; owner straight-plume rule kept.

## Proof (headless, narrower than device)

- New `tests/deep-local-160-plume-family.test.mjs` (9 tests):
  Merlin overexpanded sea level (pe/pa≈0.61, 11 diamonds, 4.7 m,
  PM<0) vs vacuum-expanded (0 diamonds, longer/wider, PM>30° exported,
  width owner-bounded), throttle→chamber pressure, MVac vacuum;
  zero/empty/feed-starved/shutdown = no plume + no thrust; firing
  set 9/27, damaged engine drops out, landing-1 solver wiring;
  Draco pale allocated-only, SuperDraco turbulent abort-only,
  damaged port no plume, cant unit vectors, no decorative synthesis;
  vent/leak rate/location/label, spine vents, vent-only flame path;
  impingement near/far/zero, pad recirculation/trench/dust, smoke
  fields; one program/instanced/pad-precompile/LOD/budget/attribution;
  app spine drive + gimbal; separation/load order/stamp.
- Targeted 160–152 batch: 61/61. Broader targeted acceptance
  (flame/nozzle/volume/polish29, smoke, abort 108/122/136, SECO
  continuity, chute 121, Heavy physics/visuals/Moon, Moon return,
  Dragon return, audio, walkthrough, deep-local-43/93): pass.
- Full suite `node --test tests/*.test.mjs`: **2839/2839 pass,
  0 fail** (exit 0). Architecture pins updated only where they
  pinned the intentional 160 change (shell TOTAL 72→73, Simulation
  TOTAL 63→64, shell scripts 67→68, Observation excludes 37→38,
  builder `-38 scripts`, batch108 smoke gate variable rename,
  deep-local-43 shader pin to shared-family form, cold-entry budget
  below); intent of each pin preserved.

## Compromises named

- Merlin/MVac luminous body remains the existing raymarch VOLUME +
  video skin (owner-approved look), not the instanced cone family;
  the shared family covers Draco/SuperDraco/vent jets and the plume
  *state* for every engine. One program per effect family, not one
  program total — stated plainly.
- Plume length/brightness, impingement flux, recirculation and
  Draco/SuperDraco nozzle data are simulator calibrations labelled
  estimated, not CFD or measured SpaceX data. Rendered Merlin width
  stays owner-bounded (~1/20 of true vacuum expansion); the true
  Prandtl–Meyer angle is computed and exported.
- Vent debit is still instant in the solver; the jet rate is the
  debit spread over a modelled 10 s window, thrust reaction
  thrustless-unknown. Leak jet locations are component-level
  (tank/feed/octaweb/port), not rupture-point geometry.
- Capsule propellant vent outlet uses the quad-1 axial-aft port
  location as the vent outlet approximation.
- Frame/residency budgets are source/headless accounting only; fps,
  warmup drain before fast ignition and zero first-use compiles on
  the owner's phone remain device verdicts (`programAudit.ok`).
- Cold-entry budget raised 4.64 → 4.70 MiB (measured Simulation
  4.673 MiB): the 22 KB plume module plus spine-drive wiring, same
  precedent as deep-local-153's +0.08 MiB component module; no
  quality cut taken to fit.

## Files

Source: `universe-plumes.js` (new), `universe-components.js`,
`universe-draco.js`, `universe-flame.js`, `universe-falcon.js`,
`universe-spine.js`, `universe-smoke-water.js`,
`universe-guidance.js`, `universe-dragon-return.js`, `app.js`,
`lunx-model.js`, `universe-flight-worker.js`, `universe-build.js`,
`index.html`, `tools/shell.html`, `observation/manifest.json`.
Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (plus generated
CSS/manifests as the builder writes).
Tests: new `tests/deep-local-160-plume-family.test.mjs`;
architecture pin updates listed above; stamp updates across
stamp-pinned tests.
This report: `deep-local-160-plume-family-report.md`.

## Next — 161

Per the Visualize/Sculta plan, 161 is entry/aero effects: plasma,
vapour cone, chute inflation/collapse, splash from conditions;
failed-orbit = Return physics proof. Not started here.
Acceptance gate remains: Earth orbit clean on phone + desktop first
(fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km, Auto + Arm),
then continuous Earth→Moon with visible SECO, same view, no
Observation leak, `programAudit.ok` with first-use-after-pad-settle
= 0, and now plume truth on device (9/27 lit only when firing,
diamonds at sea level, vacuum expansion, abort-only SuperDraco,
vent jets). Dragon-alone 1.6 kN first-parking-orbit departure limit
remains an open owner choice.
