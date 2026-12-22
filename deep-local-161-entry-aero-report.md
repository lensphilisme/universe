# deep-local-161 — entry/aero effects

Stamp `2026-12-21-deep-local-161`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–160.

## Cause

Entry/aero visuals were aggregate habits, not spine conditions:

- **Plasma glow by aggregate formula.** Guidance/dragon-return glow
  was `log10(heat)` × speed ramp with no density/AoA/orientation/
  shield-damage input; return-visual read that aggregate
  (`snapshot.glow`) and a speed-only enthalpy. Ablation particles
  existed only after breakup (fine debris), never while the shield
  was actually ablating intact. No blackout estimate existed.
- **Stage-2 breakup heating invisible as an effect.** Component glow
  existed (153) but no per-assembly entry state reached the snapshot/
  visual layer, so a failed stage 2 falling back had no plasma wake
  cue of its own.
- **No vapour cone, no fin vortices.** Transonic condensation and
  grid-fin tip vortices did not exist; humidity was not carried in
  the component environment at all (unknown, unlabelled).
- **Canopy by phase clock.** Visual drogue/main fractions were
  `smooth(phaseTime/reefS)` only — dynamic pressure, low-q deflation/
  breathing and solver CdA truth never reached the clip fraction.
- **Splash by speed-only ring.** Radius `3+speed/2`; mass, spray
  height/rate, crown decay and ground-impact dust/debris absent.

## Changes

One entry/aero family (`universe-entry-aero.js`, Simulation-only,
loaded after spine/plumes, excluded from Observation, imported by the
flight worker). Every effect is a pure function of spine/
ComponentState conditions; phase and Return command are not inputs,
so a failed orbit that falls back and a commanded Return at the same
conditions produce identical effects (test-pinned deep-equal).

- **Attribution:** volumetric emission/absorption, per-instance
  effect parameters, instancing and claim labelling adapt ideas and
  shader techniques from Visualize (MIT licence), noted in code and
  here. No Visualize code imported; GLSL/physics are Universe's own.
- **Entry plasma/shock/wake/ablation/blackout (`entryState`):**
  Sutton–Graves flux recomputed from density/velocity/nose radius
  (NASA k Earth 1.7415e-4, Mars 1.9027e-4) when known, else solver
  flux; shock glow = log-flux × speed gate × AoA/orientation exposure
  + component-glow term, both dying with flux (vacuum/subsonic = 0);
  wake length/strength from flux, longer for damaged/failed
  assemblies; ablation rate from excess flux over the 90 kW/m² PICA
  pyrolysis threshold × shield area / heat of ablation, faster as
  shield damage grows, particle rate from ablation rate; blackout
  estimate (plasma-density proxy, attenuation dB, active ≥12 dB)
  labelled estimated, never a link budget. Solver hot loops use the
  allocation-free scalar `shockGlowFor` (same law); full state is
  computed at snapshot/effects cadence only.
- **Per-assembly states (`assemblyEntryStates`):** capsule, stage 2,
  trunk, cores, debris from component summaries + their stepped
  environment (summary now carries `environment`). Falcon snapshot
  carries `snap.entryAero` (byAssembly + vapour cone + grid-fin
  vortex, plus `mach`/`humidity01`); spine `effects().entryAero` and
  recorder `entryAero` (max glow, blackout, vapour, humidity kind)
  read the same family. Failed stage 2 still glows/wakes — failure
  raises wake/ablation, never switches the atmosphere off.
- **Visuals:** return-visual plasma/enthalpy now from snapshot
  `entryAero` (guidance/dragon-return) or recomputed from
  density/speed/flux/shield; intact ablation Points (shield-disc
  origins, fine-debris program family, created at attach, draw count
  = particle rate, zero rate = none). Flown-model aero rig (one
  instanced program, capacity 48) draws vapour cone, two grid-fin
  vortices, stage-2/core plasma wakes, splash spray and ground dust
  only while their physics state is active.
- **Vapour cone (`vapourConeState`):** condensation only when the
  transonic pressure-drop cooling (Mach window ~0.78–1.25, q, AoA)
  exceeds the Magnus dew-point depression from humidity/temperature.
  Unknown humidity = no cone, kind `unknown`, labelled — humidity is
  carried in component environment/spine as null-unknown until a
  weather source supplies it; nothing is invented.
- **Fin vortices (`vortexState`):** circulation/length from AoA +
  deflection and q, Mach falloff, damage-scaled; stowed/destroyed/
  detached or low-q = none. Falcon drive: booster AoA/q, deployed
  phases, grid-fin component damage.
- **Canopy (`canopyState`):** inflation from reefing (drogue 5 s /
  main 12 s) or actual CdA fraction when supplied, q-sustaining
  pressure factor (terminal-q mains stay fully open, vacuum/low-q
  deflates/breathes), collapse → scale 0 + line slack 1 + floating.
  Guidance steps `rv.canopy`; dragon-return snapshot carries canopy;
  lunx clip fractions read `canopyScale`, not the bare phase clock.
- **Splash/dust (`splashState`/`groundImpactState`):** spray height/
  rate/radius/crown from impact velocity + mass (kinetic energy),
  decaying with contact age; ground dust rate/radius/debris cue from
  impact energy, soil labelled unknown unless supplied. Lunx
  `splashState` delegates (radius pin preserved at default mass).
- **Precompile/LOD/budget:** family registered in spine
  `PROGRAM_FAMILIES` (29 families, `entry-aero-family-shared`
  pad-settle); aero rig queued explicitly in `createEffectWarmup`
  and via model `precompileObjects` (ablation Points likewise).
  Distance/angular LOD only; physics strengths never scale.
  `budgetReport`: 1 program, ≤48 instances, no fps claim.
- Stamp bumped to `2026-12-21-deep-local-161`; worlds regenerated
  (`simulation.html: -9 scripts, -15 DOM`, `observation.html: -39
  scripts, -5 DOM`; shell TOTAL 74, Simulation 65, Observation 35).

Preserved: 153 condition-driven component/Draco/GLB damage, 154 one
flight state/clock, 155 floating-origin metre frame, 156 one Earth,
157 one scene/camera/rig, 158 distance residency/separation, 159
spine/precompile audit, 160 plume family. One solver/scene/Earth/
camera; no premade animation or decorative fire.

## Proof (headless, narrower than device)

- New `tests/deep-local-161-entry-aero.test.mjs` (10 tests):
  Sutton–Graves flux exact, density/velocity/AoA/orientation/damage
  move glow/wake/ablation, graze below pyrolysis = no particles;
  glow dies as flux dies, vacuum/subsonic zero; failed-orbit =
  Return deep-equal; stage-2 failed assembly visible heating;
  vapour cone humid-only, unknown labelled, dry/weak-q/Mach-window
  none; vortices AoA/q, stowed/destroyed none; canopy reef/q/
  collapse/slack/float; splash/dust velocity+mass+decay; spine
  effects/recorder, one program/precompile/LOD/budget/attribution;
  separation/load order/stamp.
- Targeted acceptance (resumed after restart drain, 2026-12-21):
  161 alone 10/10; defined set 152–161 + chute 121 + dragon-return +
  v60-integration/streaming + separate-entries + entry-modes:
  174/174. (An earlier draft cited an undefined 167 set; replaced by
  this exact, rerun set.) 75-alloc golden and 78 scripts pin pass
  inside the full suite below.
- Full suite `node --test tests/*.test.mjs`: **2,849/2,849 pass,
  0 fail** (exit 0, ~23.8 min headless). After that run one honesty
  wording fix landed in `budgetReport`
  (`firstUseAfterPadSettle: 'unproven until device programAudit'`,
  replacing a "zero by construction" claim); 161 + polish31 +
  polish36 rerun after it: 32/32. No other code changed after the
  full run.

## Compromises named

- Plasma/wake/ablation/blackout/vapour/vortex/spray/dust magnitudes
  are simulator calibrations labelled estimated, not CFD, measured
  SpaceX data or an RF link budget. Shock glow is a log-flux proxy;
  the ray-integrated plasma volume (existing) renders it.
- Humidity has no live source yet: vapour cone therefore stays off
  in flight (unknown-labelled) until the weather pack supplies
  humidity — honest absence over a decorative cone. Falcon weather
  `humidity01` is read if present.
- Aero-rig instance placement is vehicle-local approximation
  (stack/booster/capsule positions, identity orientation); cone/wake
  axis does not yet follow the exact velocity vector in the launch
  scene. Strength/length are physics; placement refinement is
  device-verdict work, not claimed.
- Capsule plasma remains the existing return-visual volume; the
  shared aero family covers wake/vapour/vortex/spray/dust instances
  and the entry *state* for every assembly. One program per effect
  family, not one program total — stated plainly.
- Cold-entry Simulation measured 4,928,024 B = 4.700 MiB against
  the 4.70 MiB polish31 budget — only 283 B of margin (picker +
  Simulation journey 4,955,676 B = 4.726 MiB vs 4.75 MiB polish36
  budget). Any further Simulation module growth must find bytes
  first; no quality cut was made to fit.
  Frame/residency are source/headless accounting only; fps, warmup
  drain and zero first-use compiles on the owner's phone remain
  device verdicts (`programAudit.ok`).

## Files

Source: `universe-entry-aero.js` (new), `universe-components.js`,
`universe-spine.js`, `universe-guidance.js`,
`universe-dragon-return.js`, `universe-falcon.js`,
`universe-return-visual.js`, `lunx-model.js`, `app.js`,
`universe-flight-worker.js`, `universe-build.js`, `index.html`,
`tools/shell.html`, `observation/manifest.json`.
Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (plus generated
CSS/manifests as the builder writes).
Tests: new `tests/deep-local-161-entry-aero.test.mjs`; architecture
pin updates (shell TOTAL 73→74, Simulation TOTAL 64→65, shell
scripts 68→69, Observation excludes 38→39, builder `-39 scripts`,
75-alloc glow golden); stamp updates across stamp-pinned tests.
This report: `deep-local-161-entry-aero-report.md`.

## Next — 162

Per the Visualize/Sculta plan, 162 is cutaway/inspection view +
inferred-part labelling + propellant/temperature live internals.
Not started here.
Acceptance gate remains: Earth orbit clean on phone + desktop first
(fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km, Auto + Arm),
then continuous Earth→Moon with visible SECO, same view, no
Observation leak, `programAudit.ok` with first-use-after-pad-settle
= 0, plume truth (160) and now entry/aero truth on device (plasma
only in the hypersonic flux window, failed-orbit heating identical
to Return, canopy inflation/collapse, splash spray). Dragon-alone
1.6 kN first-parking-orbit departure limit remains an open owner
choice.
