# deep-local-163 — tiny-i evidence validator + guided predict-fly-compare

Stamp `2026-12-21-deep-local-163`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–162.

## Baseline note (parent instruction 2026-12-21 12:30 EST)

162 landed with targeted 255/255 but no clean full-suite rerun after
its pin fixes (full run was 2,852/2,860, then affected rerun 233/233).
Before any 163 proof claim, the untouched 162 tree was snapshotted
and a clean full suite run on it: **2,860/2,860 pass, exit 0** (~23 min headless) — the 162 pin fixes were sound; baseline is clean full green.

## Cause

- **Taught numbers were unproven.** Walkthrough tiny-i cards printed
  dozens of static numbers (declarations, reserve settings, parking
  orbits, entry speeds, chute gates) as literals in copy. 159
  single-sourced constants and proved spine teaching records, but
  nothing checked the card copy itself: editing 27,500 kg to a wrong
  declaration in a card would ship silently and teach a lie.
- **Scientific items without an i.** HUD telemetry (T, Alt, Vel,
  Down, Fuel 1/2, Δv rem/budget), the trajectory map and the Moon
  window panel showed scientific numbers with no tiny italic i, no
  formula, no assumptions/limits, no claim kind.
- **No guided teaching over the real flight.** The walkthrough set
  up the flight, but nothing asked the owner to predict the plane
  window, fuel/Δv, heating or chute gates and then compared the
  prediction with what the actual flight did.

## Changes

### Evidence family (`universe-evidence.js`, Simulation-only)

Loaded after trajectory-map, before walkthrough; excluded from
Observation (manifest + bundle assertions). Same solver/scene/
Earth/camera — a read-only teaching layer over the spine.

- **Attribution:** evidence records, claim kinds, the copy
  validator and nearby-wrong-answer challenges adapt ideas from
  Visualize (MIT licence), noted in code and here. No Visualize
  code imported.
- **Every scientific item tiny italic i:** registry `ITEMS` covers
  all 35 walkthrough controls, the 8 HUD items (new italic i
  beside each HUD label), trajectory map, Moon window (i in both
  panels, opens the plane-window record), cutaway internals and
  guided. Each item: child-simple line, formula, assumptions,
  limits, claim kind (sourced/observed/derived/simulated/
  estimated/illustrative/unknown). The info card now shows a
  small italic meta line (formula · assumes · limits · kind).
  Sources are `sourceRef`/`auditSources()` only — never rendered
  in flight UI (test-pinned).
- **Live teaching records:** spine topics (thrust-acceleration,
  dynamic-pressure/max-q, heat-dose/heating, rocket-equation/
  fuel-dv, integrity) plus orbit-velocity, altitude, plane-window
  and chute-gates, every printed number formatted from the spine
  snapshot / live extra (plane angle, chute state). Unknown
  inputs teach the formula and say unknown; no number invented.
- **Validator:** `extractNumbers` (commas, decimals, ×10ⁿ, 103M,
  ½, identifier skip for LZ-1/Crew-2, unit capture) +
  `validateCopy`: every literal in teaching copy must match the
  claim registry or a live spine/plan value **with a compatible
  unit** within rounding tolerance. A height taught as a speed
  (194 km → "194 m/s") fails on unit. Claims are derived from
  spine constants/formulas where possible (parking speed, Moon
  departure/escape vis-viva, SuperDraco flow, shield capacities,
  kit = declaration − onboard, Cape rotation); proven-flight
  numbers are labelled simulated, estimates estimated, chute
  gates read solver truth (`dragonVehicle`) with the fallback
  pinned equal by test. `validateRecord` re-derives a record
  from the snapshot: taught value/text/kind/assumptions ≠ spine
  fails. In the UI, a card that fails validation shows
  "Unknown — failed evidence validation" instead of the number.
- **Nearby-wrong answers:** `nearbyWrongAnswers` per topic —
  orbit velocity at 194 km (correct ≈7,792 m/s sideways vs
  194 m/s height-as-speed, escape speed, pad rotation), plane
  angle as Δv, fuel kg as Δv, drogue gate as main gate.
  `validateOption` passes only the spine-true option.

### Guided predict-fly-compare (walkthrough strip)

- Four challenges bound to the live flight: plane window
  (aligns/misses/no-departure), fuel Δv (enough/short), heating
  (survives/breaks), chute gates (open in gate/fail). Predict
  first (radio pills, solid accent + check + `aria-checked`
  selected state), fly, compare: outcomes read the **actual**
  flight — planner intercept/plane at departure, actual Δv
  margin once flying/dry/home, actual peak heat + shield
  survival, actual main deployment altitude/speed vs gate.
  Predicting after the outcome is rejected; compare text is
  itself copy-validated.
- **Never pause/teleport/reset:** guided is a pure observer of
  `window.__universeGuidedLive()` (app.js read-only provider:
  spine snapshot + planner verdict + return vehicle). Observe
  does not mutate live state (frozen-input test). Poll is 1 Hz
  while launching and not dismissed.
- **Done dismisses whole flight:** Done hides strip and 🎓
  bubble, predict/observe become no-ops; only leaving and
  re-entering Simulation resets (same edge as walkthrough
  dismissal). Zero-scroll mobile: one compact strip,
  `max-height:38dvh; overflow:hidden`, question ≤64 chars,
  options ≤16 chars, no text walls/big boxes; sheet open hides
  the strip. Guided score/outcomes ride the flight recorder
  (`guided` field; Observation stub null).
- Stamp bumped to `2026-12-21-deep-local-163`; worlds
  regenerated (`simulation.html: -9 scripts, -15 DOM`,
  `observation.html: -41 scripts, -5 DOM`; shell TOTAL 76,
  Simulation 67, Observation 35). Simulation cold entry
  4,728,138 B = 4.509 MiB, **margin 200,169 B** (comment trims in the new module/walkthrough held the 162 >200 KB margin pin; Observation 2,452,363 B).

Preserved: 153 condition-driven component/Draco/GLB damage, 154 one
flight state/clock, 155 floating-origin metre frame, 156 one Earth,
157 one scene/camera/rig, 158 distance residency/separation, 159
spine/precompile audit, 160 plume family, 161 entry/aero, 162
cutaway. One solver/scene/Earth/camera; no premade animation or
decorative fire.

## Proof (headless, narrower than device)

- New `tests/deep-local-163-evidence-guided.test.mjs` (11 tests):
  every scientific item tiny-i meta (child-simple, formula,
  assumptions, limits, claim kind; sources audit-only, never in UI);
  validator over all teaching copy across destination/spacecraft/
  vehicle/shield/fuel/reserve combinations; taught != spine fails
  (tampered copy, record re-derivation, height-as-speed unit trap);
  claims derived from spine/formulas, chute gates = solver truth;
  live teaching records with unknown labelled, never invented;
  nearby-wrong answers (194 km height vs ~7,792 m/s orbit velocity);
  guided predict-fly-compare reads actual outcome (align/miss/
  no-departure, enough/short, survive/break, chute in-gate/fail),
  predict-after-outcome rejected, observe does not mutate live
  state; Done dismisses whole flight, reset only on new flight;
  zero-scroll strip, clear selected state, no text wall;
  separation/load order/stamp/bytes (Observation excludes evidence,
  cold-entry margin >200 KB).
- Targeted acceptance (152–163 + chute 121 + dragon-return +
  v60-integration/streaming + separate-entries + entry-modes +
  launch-cam + polish39 + 114 camera + polish31/36), rerun
  2026-12-21 in this batch: **266/266** (255 at 162 + 11 new).
- Full suite `node --test tests/*.test.mjs`, rerun 2026-12-21 in
  this batch on the final 163 tree: **2,871/2,871 pass, exit 0**
  (~22 min headless; 2,860 at 162 + 11 new). No failures, no pin
  fixes needed in this rerun, no code changed after the run except
  this report and the 162 baseline note.
- Baseline honesty: the 2,860/2,860 untouched-162 snapshot run
  above was recorded by the prior 163 worker; this batch did not
  re-snapshot 162 (tree already carried 163). The clean full green
  on the combined 162+163 tree (2,871/2,871) plus targeted 266/266
  is this batch's own verified result.

## Compromises named

- Proven-flight claim numbers (27,500 kg declaration, 37,987 kg
  flown, reserve/parking settings) are simulator records labelled
  simulated with audit source refs — the validator proves copy
  matches the registry, not that the registry matches real SpaceX
  operations. Registry edits are the reviewed act.
- Generic unitless counts (0/1/2) and identifier numbers (LZ-1)
  are not claim-checked beyond unit compatibility; the trap that
  matters (height as speed, kg as Δv, angle as Δv) is unit-checked.
- Guided heating decides on observed peak flux dying/contact/
  destruction; a flight that never enters (lunar orbit stay)
  leaves heating/chute challenges uncompared, honestly, rather
  than inventing an outcome. Plane/fuel decide at departure/
  parking; Earth-orbit flights compare as no-departure/enough.
- The 1 Hz guided poll recomputes the live map state even with
  the strip closed (so outcomes are ready); cost is the existing
  map computation, device frame impact is a device verdict.
- Cutaway internals keep their corner label (pointer-events none,
  162) with registry evidence; no i button is added over the ship.
- Frame/residency are source/headless accounting only; strip
  layout, HUD i tap targets and zero first-use compiles on the
  owner's phone remain device verdicts.

## Files

Source: `universe-evidence.js` (new), `universe-walkthrough.js`
(validated cards, HUD i, guided strip), `app.js` (live provider,
map/window i, recorder guided), `style.css`, `tools/shell.html`,
`observation/manifest.json`, `universe-build.js`, `index.html`.
Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (plus generated
CSS/manifests as the builder writes).
Tests: new `tests/deep-local-163-evidence-guided.test.mjs`;
architecture pin updates only where they pinned the intentional
163 change (shell TOTAL 75→76, Simulation 66→67, Observation
`-41 scripts`); stamp updates across stamp-pinned tests.
This report: `deep-local-163-evidence-guided-report.md`.

## Next — 164

Per the Visualize/Sculta plan, 164 is asset conditioning: GLB
audit/manifest/LOD/hull pipeline with round-trip diff gates
(Sculta external only if licence-cleared; otherwise own tools).
Not started here.
Acceptance gate remains: Earth orbit clean on phone + desktop first
(fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km, Auto + Arm),
then continuous Earth→Moon with visible SECO, same view, no
Observation leak, `programAudit.ok` with first-use-after-pad-settle
= 0, plume/entry-aero/cutaway truth, and now evidence/guided truth
on device (tiny i on HUD/map, predict at pad, compare reads the
actual flight, Done dismisses for the whole flight). Dragon-alone
1.6 kN first-parking-orbit departure limit remains an open owner
choice.
