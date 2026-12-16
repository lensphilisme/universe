# Polish39 — camera/view audit (LOCAL ONLY, headless proof)

Base: polish38 `44fc960`, suite 1527/1527. No push/merge. No quality
cut. No device fps/survival/rendering claim — headless state-machine
and math proof only; the owner's device retest is the visual verdict.
No base FOV was changed (owner visual verdict); FOV math is disclosed
below instead. Owner decisions pending were not decided (Max-Q bucket,
Dragon thruster visuals, V60 proportions, gzip, dead-asset deletion,
entry-shell split).

## Camera inventory

| Camera | Where | Vertical FOV | Near / far | Control |
|---|---|---|---|---|
| Observatory `camera` | app.js | `fitFov()` tiers 80 / 66 / 55 by aspect | 0.05 / 24000 (65000 milkyway) | OrbitControls, damping, dolly 2.5–12000 (40000) |
| Surface/launch `surfCamera` | app.js + universe-launch-cam.js | 74 ground (user zoom 24–90); orbit views 60; cabin 70, screens 55, windows 70 (direct pane pose 65, direct screens aspect-fit) | 0.3 / 12000; continuous Earth far 40,000 km with adaptive near (`depthNear`, polish-era); cabin near 0.025–0.1 | eye cycle 11 stops, drag, pinch/wheel |
| Destination `destinationCamera` | app.js | 60 observer/chase (clean-capsule chase 43); cabin direct/eye fov × cabin zoom, clamp 24–100; observer 60×zoom, clamp 18–90 | adaptive (below) / ≥12000, bodies extend far | eye cycle 6 stops, drag, pinch/wheel |
| Transit `UniverseTransit` | universe-transit.js | 72 | 0.005 / max(50000, 8R) | scripted |
| Cabin direct poses | universe-cabin-hero.js | screens aspect-fit (clamp 24–100), windows 65 | eye inside pane | mesh-derived, cached per aspect |
| QA/capture cameras | app.js, cabin-hero | various (38–84) | various | not user views; state restored in `finally` |

Logarithmic depth is **off** by default (`?realearth=1` only).
Depth separation is by passes instead: surface atmosphere/celestial/
surface with `clearDepth` between, destination distant-world /
atmosphere / clear-depth / near-vehicle partition.

## FOV table (vertical → horizontal, rectilinear)

Horizontal = `2·atan(tan(v/2)·aspect)`. Phone = 390×844 portrait
(aspect 0.462, owner device class); desktop = 16:9.

| View (vFOV) | Phone hFOV | Desktop hFOV | Corner stretch sec²(½diag) phone / desktop |
|---|---|---|---|
| Observatory phone tier 80 | 42.4° | — | 1.85 / — |
| Observatory mid tier 66 | 33.4° | 98.2° | — |
| Observatory desktop tier 55 | 27.1° | 85.6° | — / 2.13 |
| Surface/ground 74 | 38.4° | 106.5° | 1.69 / 3.36 |
| Launch orbit/chase 60 | 29.9° | 91.5° | 1.40 / 2.39 |
| Cabin/window 70 | 35.9° | 102.4° | 1.59 / — |
| Screens fallback 55 | 27.1° | 85.6° | — |
| Direct window 65 | 32.8° | 97.1° | — |
| Destination 60 | 29.9° | 91.5° | 1.40 / 2.39 |
| Clean-capsule chase 43 | 20.6° | 70.0° | — |

Disclosed, not changed (owner visual verdict):

- Portrait horizontal FOV is narrow everywhere (destination 29.9°):
  vertical FOV is held constant across aspects, so portrait crops
  the sides rather than widening vertically.
- `fitFov()` tiers are discontinuous: aspect 0.699 → 80° (h 58.9°),
  aspect 0.701 → 66° (h 49.0°). Rotating/resizing across a tier jumps.
- Corner stretch is inherent rectilinear projection; worst is
  surface desktop (3.36× radial stretch at the corner).

## Angular-size truth

True angular diameter `2·asin(R/d)`; frame-height fraction
`tan(ang/2)/tan(fov/2)`.

| Body | Angular Ø | At surface 74° | px on 844-high phone |
|---|---|---|---|
| Moon from Earth (1737.4 km / 384,400 km) | 0.518° | 0.60% of height | 5.1 |
| Sun from Earth (695,700 km / 1 AU) | 0.533° | 0.62% | 5.2 |
| Earth from Moon (6371 km / 384,400 km) | 1.899° | 2.20% | 18.6 |
| Sun from Mars | 0.350° | 0.41% | 3.4 |
| Jupiter from Europa | 11.96° | 13.9% | 117 |
| Saturn rings from Titan (140,000 km span) | 13.16° | 15.3% | 129 |

Construction identities (tested): surface-sky borrowed globes sit at
`SKY_MESH_D = 5000 m` from the eye, scaled `D·sin(ang/2)/(geoR·extF)`,
so the disc subtends exactly `ang`; the Sun disc is the same with no
minimum-size inflation (`sunMinScale = 0`), halo is a separate 2.5×
forward-scatter sprite, not the disc. Destination scene uses one
floating-origin unit (`100/rangeKm`) for every object, so rendered
radius/distance = R/range exactly at any range — no per-object
compression. Observatory is the disclosed compressed/enlarged map
and makes no true-angular claim. Cabin windows look into the same
destination/surface scenes, so outside bodies keep true angular
size through the pane.

## Near/far and z-fighting ranges

24-bit depth resolution at distance d ≈ `d²/(near·2²⁴)`.

- Observatory: near 0.05, far 24000. Resolution at the 1420-unit
  framing distance ≈ 2.4 units; at far ≈ 172 units. Compressed-map
  overlaps (orbit lines, shells) are the risk; unchanged (raising
  near clips close-zoom body surfaces: min distance is 1.06×radius).
- Surface: near 0.3, far 12000; terrain at 680 m resolves ≈ 0.09 m.
  Sky bodies at 5000 m are depth-cleared into their own pass.
  Continuous Earth: far 40,000 km, near adaptive by altitude/focus
  (`depthNear`, capped by focus distance so cabin near stays cm).
- Destination: near was 5% of scaled clearance to the nearest body
  — 20× smaller than any visible surface requires (the 1.02R term
  already clears the atmosphere shell). **Fixed to 40% of clearance**
  (2.5× margin to the nearest possible surface, 8× depth precision
  at the target; e.g. Earth-observer/Moon-target near 0.0035 → 0.028
  units, target resolution 0.17 → 0.021 units ≈ 82 km at that scale).
  Capsule/terrain foreground keeps its own depth partition.

## Eye-cycle state machine and persistence matrix

Launch cycle (unchanged order): ground → top → bottom → chase →
orbit → booster → dragon → cabin → screens → window-fwd →
window-side → ground. Destination cycle **fixed**: observer →
dragon (capsule chase) → cabin → screens → window-fwd →
window-side → observer (screens/windows were unreachable from the
eye after handoff; only a labelled selector reached them).

Pitch limits: launch orbit and destination drag ±1.45 rad =
**±83.1°** (launch orbit was 1.53 rad = 87.7° — fixed); cabin head
±68.8°; ground look −71.6°/+77.3° (asymmetric, disclosed);
destination yaw wraps 360°. Pinch/wheel zoom exists in every view;
**no zoom buttons** — the destination +/− pair created in the
mission controls is deleted, dead launch zoom-button handlers
deleted. Drag passes through bottom-bar/HUD gaps
(`pointer-events:none` containers, `auto` children).

| Transition | Before polish39 | Now |
|---|---|---|
| Pad → ignition | chosen view kept (follow-choice correction only) | unchanged |
| Separation / SECO | kept (follow correction at separation only) | unchanged |
| Eye cycle away/back (cabin) | head yaw/pitch snapped to centre | **preserved per view** |
| Handoff (SECO → destination) | forced capsule chase, cabin/ground choice discarded | **chosen view maps to destination equivalent** (cabin stop stays cabin stop with head state; external stop stays external chase, drag carried, distance carried as angular-matched zoom; ground stays observer) |
| Destination change / return departure / deorbit | new transfer reset chase/cabin/drag to observer | **view carried** (lander/kit: cabin stop becomes external chase, drag preserved; fresh standalone descent still defaults to chase) |
| Return button (launch scene) | forced chase | **chosen view kept** |
| Cabin stop switch (destination) | reset drag/zoom, selector reset to cabin on bind | **instant, head state preserved, selector reflects carried mode** |
| Teleport / transit arrival (Observation) | dragged look direction carried, body could be off-screen | **arrival frames the body** (`observerCam` reset in `enterOrbit`) |
| X exit | reset to ground for next pad entry | unchanged (explicit exit, disclosed exception) |
| Phase change after handoff | phase name rewritten every frame, pinned permanently | **action popup once per change, 2 s**; clock/counter live |

Disclosed exceptions to "exactly as set": explicit Follow choice
(Dragon/side booster) corrects a contradicting ground/booster view
at ignition and separation only (owner 2026-12-15 framing rule,
never per-frame); selecting dragon/booster reframes a stale
zoomed-out distance (>60 m / >400 m, owner 2026-12-14 subpixel
rule); X exit resets to ground; pad entry re-aims ground look at
the pad.

## Fixes

1. **Handoff view persistence** (`handoffView` in
   universe-launch-cam.js, wired in activate-transfer; engage-chase
   gated on the chosen view showing the capsule).
2. **Transfer view carry-over** in `startPhysicalTransfer`
   (chase/cabin/mode/drag states; capsule load gated as before).
3. **Destination eye cycle** reaches screens/window-fwd/window-side.
4. **Per-kind destination drag state** (chase offset / cabin head /
   observer look separate; previously one shared `cameraOrbit`
   reset on cabin select) and **Simulation observer drag/pinch
   live** (was dead after handoff).
5. **Observer zoom un-inverted** (pinch out widened FOV) with
   per-kind zoom limits exactly spanning each clamp — no dead
   pinch travel (chase 0.65–20, cabin 0.24–1.82, observer
   0.3–1.5 → 18–90°).
6. **Drag pitch sign by kind**: head views (cabin/observer)
   drag-down look-down, matching ground/launch cabin; chase orbit
   drag-down camera rises, matching launch orbit. Yaw was already
   head-look; pitch was grab-the-world — mixed axes fixed.
7. **Zoom buttons deleted** (destination +/−, dead launch handlers).
8. **Orbit pitch limit 87.7° → 83.1°**; **airframe collision
   push-out** (booster at 12 m/83° sat 1.5 m off-axis inside the
   1.85 m-radius booster; chase at 15 m likewise) and **terrain
   clamp ungated** (landing-booster camera buried while upper-stack
   altitude gated the clamp); destination chase **terrain
   clearance** lift to 2 m eye height at low altitude/splashdown.
9. **Destination near plane** 5% → 40% of clearance (8× depth
   precision, above).
10. **Arrival framing** reset; **observatory OrbitControls disabled**
    while a destination view owns the canvas (destination drags
    were also rotating the hidden observatory camera).
11. **Phase action popup** once per change for 2 s after handoff;
    telemetry phase no longer blanks when the popup clears.

## Cabin / screens / windows

Window eye sits inside the actual pane geometry, looking outward
along the pane normal (tested on synthetic pane/screen geometry;
direct poses are mesh-derived and survive vehicle rotation —
existing launch-cam test). Screens are live telemetry textures
(5 Hz throttle, launch + orbital data, honest
"LIFE SUPPORT / POWER: NO MODEL DATA" footer), not static art.
Cabin parallax is real geometry (seats/console/panes at true
relative positions, vehicle motion moves the outside world);
head translation is not modelled — drag rotates only. Direct
window FOV 65° fixed: portrait hFOV 32.8°, pane sides crop —
disclosed, owner verdict. Without pane geometry the window stops
fall back to the safe cabin view, never an exterior shortcut.

## Chase/orbit camera

Launch distances: top 170 m, bottom 130 m, chase 300 m (stack +
plume framed at 60°), orbit 320 m, booster 125 m, dragon 24 m;
zoom limits per view in `DIST_LIMITS`. Destination: clean capsule
offset |(7.2, 2.8, 3.5)| = 8.57 m at 43°; return chase 15/30/65 m
by chute phase; lander 11–20 m. Camera-inside-plume: chase framing
keeps the plume in frame from outside; no plume collision volume is
modelled (disclosed). Transitions between eye stops are instant
snaps by design; observatory fly-to is cubic-eased; ground look is
damped; destination engage is a snap. At warp the destination unit
rescales per frame so chase offset stays constant in metres and
capsule angular size is warp-invariant; launch camera distance is
constant scene metres while the vehicle follows the compressed
track.

## Observation camera

Orbit body via `enterOrbit` (axis from prior observer direction,
angle advances with sim time), teleport/transit arrival now frames
the body, drag is head-look (drag right look right, drag down look
down, pitch ±83.1°, yaw wraps), pinch/wheel zoom 18–90°. Pole
behaviour: destination up vector switches at |targetDir.y| > 0.98
(discontinuity disclosed; pitch clamp prevents look-pole flip);
observatory OrbitControls polar angle is unrestricted and can go
over the pole (standard orbit behaviour, up flips).

## Honest limits

- Headless only: state machine, math and wiring are tested;
  rendering, feel, fps and device survival are not claimed.
- No base FOV changed: portrait narrow hFOV, `fitFov` tier jump,
  corner stretch, direct-window crop and ground/cabin pitch ranges
  are disclosed for the owner's visual verdict.
- HUD counter/eye/icon row live after handoff when the HUD bubble
  is open; collapsed state is bubble-only by the standing HUD rule.
- Eye-stop transitions snap; no smoothed camera moves were added.
- Plume/terrain collision is eye-clearance only (radial push-out,
  terrain lift), not a full collision volume.
- Suite: **1542/1542** (`node --test tests/*.test.mjs`, 1527 base
  + 15 new polish39 tests; launch-cam pitch, hud-after-handoff and
  takeover-seq expectations updated to the fixed behaviour).
  Cold-entry shell budget raised deliberately 4.43 → 4.44 MiB
  (+0.01 MiB, polish36/38 precedent) for the camera-persistence
  code; entry-shell split remains an owner decision.
