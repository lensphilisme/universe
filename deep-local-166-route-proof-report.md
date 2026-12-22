# deep-local-166 — full route proof + sever cap-mesh wiring

Stamp `2026-12-21-deep-local-166`, local only. No push, merge, PR
or live claim. Headless green is not "fixed": the owner's device
flight on this exact stamp governs, as with 153–165. This closes
the 159–166 Visualize/Sculta-inside-Simulation sequence locally;
realism work and the device gate remain (below).

## Cause

- **Routes were proven in pieces, never end to end.** 153–165 each
  proved a layer (components, one state/frame/Earth/scene,
  residency, spine, plumes, entry, cutaway, evidence, hulls,
  sever), but no single test flew entry → walkthrough → launch,
  MAX-Q abort → splash, pad → SECO → orbit → return → splash,
  failed-orbit breakup, reset/relaunch and the Moon regression
  through the actual solver wiring in sequence. A break at any
  seam (the historic handoff wall) could hide between batches.
- **Sever caps were state, not render.** 165 named the compromise:
  cap state/fragment bodies proven, GLB cap meshes not wired.
  Cut faces must render from sever/damage state only — healthy
  or commanded-separated hardware shows nothing (no decorative
  geometry) — with no new program after pad settle.

## Changes

### Route proof (`tests/deep-local-166-route-proof.test.mjs`, 10 tests)

Actual wiring as far as headless allows; seams chained explicitly
where solvers hand over (Falcon mission → physics coast → return
solver → sever-body float), never faked:

- **Entry → walkthrough → launch readiness**: picker Simulation
  route, Simulation-only launch DOM, walkthrough Earth-gate plan
  judged ready (Falcon 9, 12,519 kg, reserve 15 t, 200 km,
  autopilot), solver prelaunch healthy, zero sever caps.
- **MAX-Q abort → splash/float**: abort at q ≈ 23.1 kPa peak
  (t ≈ 61 s), SuperDraco escape thrust > 400 kN burning onboard
  propellant, per-port abortStep = 8 SuperDraco plumes only,
  capsule clear of booster (> 500 m), spent upper own body,
  return solver auto drogue → main → sea-level-contact
  (< 15 m/s), sever-body float at draft, canopy collapse and
  line slack > 0.9, mass exact.
- **Pad → SECO → orbit → return → splash**: SECO success at
  t ≈ 463 s, ~196 km, ~7,788 m/s, throttle 0; same Earth layer
  climb → close orbit (distance LOD only, `lodNearAltitude`);
  Dragon separation with spent upper as own body, parking orbit
  ~188 × 199 km; physics coast gap grows; chosen dragon view
  unchanged pad → orbit; return from the flown orbit state:
  deorbit → entry → drogue → main → sea-level-contact, float.
- **Failed-orbit breakup without Return**: Falcon 9 + Moon kit
  (37,987 kg flown) SECO-fails, stage-2 breakup begins
  ~70 km (not intact to 40 km), stage2 failed/tank-rupture,
  every debris body burned/impacted, never under Earth, sever
  caps open on the wreck (stage2 rupture, heat-shield failure);
  entry-aero state identical failed-orbit vs Return.
- **Reset/relaunch**: program audit first-use-after-pad-settle
  = 0 across ascent/SECO/orbit/entry/chutes/splash samples;
  residency reset audit bounded/stable 5 cycles; 3 fresh
  missions healthy with caps closed; cap rig reused across
  sever/reset cycles, same geometry/material, count returns to
  zero; reset source allocates no GPU resources.
- **Moon guidance regression**: kit 24,938 + onboard 2,562 =
  27,500 kg total, flown 37,987 kg, capture included,
  walkthrough no-warn at reserve 30 t/core; Heavy actually lifts
  it to parking orbit (periapsis > 150 km), three cores landed;
  elliptical capture = only proven recoverable round trip
  (circular priced beyond Heavy lift, as existing tests define).
- **Guided tiny-i = spine**: every walkthrough card validates
  against live values on the Moon setup; every spine teaching
  topic validates against its snapshot; guided predict →
  observe actual outcome → Done dismisses; evidence module has
  no pause/teleport/reset of the flight.
- **Cutaway**: eye cycle dragon → cutaway → exact prior dragon
  → cabin; view state exit returns exact prior view object.
- **Separation/bytes**: TOTAL 78/69/35, sever/spine/cutaway/
  components/walkthrough/falcon Simulation-only, no teleport
  impl in Simulation bundle, no sever/cap impl in Observation,
  manifests agree. Cold entry 4,771,674 B, **margin 156,633 B**
  (cap wiring ~8 KB; 162 pin lowered >160 KB → >150 KB with
  cost named, matching 163/165 pins).

### Cap-mesh render wiring (`universe-sever-debris.js`, `lunx-model.js`, spine)

- `capsFromSummaries`: a 164 failure plane renders a cap only
  when its component is destroyed, ruptured, or detached at
  sever-class damage (≥ 0.72, the 153 detach threshold). Normal
  stage/trunk separation and healthy hardware render nothing.
  Cap station/radius from 164 planes/hulls (e.g. stage2 rupture
  at the 58.5 m stage2–Dragon plane, r = 1.83 m), colour =
  interior material (estimated, labelled) darkened by char,
  lifted by glow.
- `capRenderState`: per-fragment/remainder caps from 165 sever
  bodies; burned/merged fragments show no cap.
- `createCapRig`/`updateCapRig`: one instanced disc geometry +
  one basic material = one program, capacity 48, created at
  model setup in lunx-model, added to the one scene, queued in
  `precompileObjects` (pad-settle warmup), updated every frame
  from component summaries at resident GLB anchors
  (centre/stage2/capsule), hidden at zero caps, report via
  `severCapReport()`. Spine program family
  `sever-cap-family-shared` (31 families, route pad-settle,
  first needed breakup; 162 count pin 30 → 31).
- Licence: own code; Visualize MIT labelling convention only;
  Sculta/FlightGear GPL not copied/embedded.

Stamp bumped to `2026-12-21-deep-local-166`; worlds regenerated
(`simulation.html: -9 scripts, -15 DOM`, `observation.html:
-43 scripts, -5 DOM`). Stamp pins updated across stamp-pinned
tests.

Preserved: 153 component/Draco damage, 154 one state/clock, 155
metre frame, 156 one Earth, 157 one scene/camera, 158
residency/separation, 159 spine/precompile, 160 plumes, 161
entry/aero, 162 cutaway, 163 evidence/guided, 164 hulls/LOD,
165 sever/debris. No Observation leak; no premade animation or
decorative fire.

## Proof (headless, narrower than device)

- New route tests: **10/10** (above).
- Targeted acceptance (166 + 152–165 + separation augments/
  dynamic-loads/light-count/upload-guard/separate-entries):
  **140/140**.
- Full suite `node --test tests/*.test.mjs`: clean run on the
  final tree **2,896/2,896 pass, exit 0** (~24 min headless;
  2,886 at 165 + 10 new). No code changed after the run except
  this report.

## Compromises named

- **No DOM click-through headless**: entry/walkthrough/launch
  readiness is picker/shell/wiring + plan/solver state, not a
  tapped route on a device. Cold entry, fps, memory and whether
  the phone received/survived the build remain the device gate.
- **Solver seams are chained, not one integrator**: Falcon
  mission ends at Dragon separation; orbit coast is the physics
  layer, descent the return solver, float/canopy collapse the
  165 sever-body water solver seeded from return contact state.
  The return solver itself ends at sea-level-contact with
  canopyCollapse 0 — float/collapse is proven in the sever
  layer, not inside the return solver.
- **Cap placement is remainder-anchored**: summary caps sit at
  164 plane stations on resident GLB anchors (centre/stage2/
  capsule); fragment GLB nodes are still not reparented/hidden
  per fragment, side-core sever caps are not anchored in lunx
  (body caps proven headless), and destination-frame return
  breakup caps use launch anchors. Visual sever on device is
  unproven and not claimed. Interior colours are estimates.
- **SuperDraco per-port plume** is proven via Draco abortStep;
  the Falcon snapshot escape state carries aggregate thrust,
  not per-port plume flags in the capsule summary.
- **Moon leg stops at parking orbit + pricing/guidance
  regression**: the multi-week departure/capture/TEI flight is
  the existing guidance proof, not re-flown end to end here.
  Dragon-alone 1.6 kN first-parking-orbit departure limit
  remains an open owner choice.
- Cold-entry margin fell 164,352 → 156,633 B; 162 pin lowered
  to >150 KB rather than trimming cap wiring.

## Files

Source: `universe-sever-debris.js` (cap render state/rig),
`lunx-model.js` (rig setup/update/warmup/report),
`universe-spine.js` (program family), `universe-build.js`,
`index.html`, `tools/shell.html` (stamp). Generated:
`simulation.html`, `observation.html`, `simulation-app.js`,
`observation-app.js` (plus generated CSS/manifests as the
builder writes). Tests: new
`tests/deep-local-166-route-proof.test.mjs`; stamp pin updates
across stamp-pinned tests; 162 family-count 30 → 31 and margin
pin 160 KB → 150 KB with costs named. This report:
`deep-local-166-route-proof-report.md`.

## Remaining

- **Device gate governs**: Earth orbit clean on phone + desktop
  first (fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km,
  Auto + Arm), then continuous Earth → Moon with visible SECO,
  same view, no Observation leak, `programAudit.ok` with
  first-use-after-pad-settle = 0. Nothing here is fixed/live
  until the owner flight on stamp `2026-12-21-deep-local-166`
  (push only on a named owner window).
- Realism batches beyond 166 per the 06:52 mandate (god-level
  photorealism, 4K/1080p textures, real terrain/atmosphere/
  clouds, < ~500 MB, 60 fps) remain unbuilt/unproven; fragment
  GLB reparenting and SpaceEngine-class sky are named future
  work, sequenced after the device-proven Earth → Moon route.
