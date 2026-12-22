# deep-local-158 — residency + separation

Stamp `2026-12-21-deep-local-158`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–157.

## Cause

Residency was decided by flight phase and handoff moment, and the
flown capsule changed identity at the handoff seam:

- Capsule adoption: `adoptCapsule()` reparented the flown upper stack
  into a new destination group; `releaseAdoptedCapsule()` re-homed it
  on reset/rollback (`_rollbackAdoption`). When adoption was
  unavailable the route fell back to a duplicate ~53 MB capsule parse
  (`loadPhysicalReturn`), then released the "launch duplicate" /
  "upper duplicate" (`releaseLaunchDuplicate`,
  `releaseUpperDuplicate`, shared-image release).
- Destination capsule compile (`compileCapsuleForDestination`,
  deferred until SECO) and capsule preload (`preloadCapsuleVisual`)
  compiled a second capsule variant for destination lighting.
- Handoff staging waited on residency: `release-launch-residency` →
  `drain-evictions` (waitUntil eviction backlog drained, tiles shed
  to 63) → `capsule-ready` (waitUntil model/adoption) →
  `activate-transfer`. The mission clock never paused (154), but
  activation could sit behind queue drain — the stuck-handoff class.
- Moment shed: `anticipateShed(moment)` and
  `releaseLaunchResidency`/`releaseFarResidency(moment)` culled
  site/pad/booster and pad-effect materials at separation/handoff.
- Destination cache prune was age/LRU (`now-lastUsed>20000`, cap
  forcing eviction) and relief prune was a 15-minute idle TTL — a
  body could be evicted while large on screen, or kept while
  subpixel, purely by clock.
- Observation/Simulation shared scripts existed as a builder list
  with no per-script reasons and no bundle symbol assertions, so a
  leak of Observation chrome into Simulation (or flight physics
  into Observation) would not fail the build.

## Changes

Distance/angular-size residency only; the flown model is the model:

- `lunx-model.js` — permanent flown-capsule wrapper group
  (`Flown Crew Dragon (one model)`, identity
  `LUNX-Crew-Dragon-V60`) created once at model setup, permanently
  parenting the flown `upper`. It is posed in the launch hierarchy
  during ascent and at the observer in destination frames
  (`flownPose`, nose/hatch re-close, parachute clip fraction,
  component summaries, Draco — the 153 condition-driven model
  unchanged). Reset re-homes the same group identity, like stages
  re-stack. `adoptCapsule`/`canAdoptCapsule`/
  `releaseAdoptedCapsule`/`releaseUpperDuplicate`/
  `releaseLaunchResidency`/`releaseFarResidency` deleted.
  `distanceResidency(distanceM)` culls site/pad/booster assemblies
  below 0.5 px and re-admits above 1.25 px (hysteresis), flown
  upper pinned; eviction stays budgeted through the cold queues.
- `app.js` — pure `UniverseResidency` policy
  (`angularDeg`, `decision` admit/keep/evict/defer with
  0.02° admit / 0.005° evict hysteresis, pinned always admitted;
  phase/handoff/age inputs ignored; `resetAudit` bounded-count
  check). `prepareCleanDragon()` returns the flown capsule
  reference in the same frame destination renders — no load, no
  compile, no adoption. Deleted: capsule adoption availability,
  launch-duplicate release, destination capsule compile, capsule
  preload and all its callers, staging steps
  `release-launch-residency`/`drain-evictions`/`capsule-ready`,
  the `waitUntil` drain gate in `anticipateStageHandoff`, moment
  shed in `anticipateShed` (now record-only,
  `policy:'angular-size-lod'`). Destination cache prune and
  relief prune evict only evict-band angular bodies, smallest
  first; current target and adopted catalogue bodies pinned; a
  large-angular drawn set never thrashes even over cap. Range is
  recorded per body (`lastRangeM`) and the destination frame
  drives assembly residency by distance (throttled).
- `universe-anticipate-flight.js` — preflight checks renamed to
  what they now mean (`flown-capsule-resident`,
  `eviction-backlog-bounded`); resident target by tile occupancy,
  not handedOff; liftoff-window tile-admission phase cap removed
  (warp/pressure admission remains); handoff plan is gate-free
  (`activate-transfer`, `engage-chase`, `departure-ui-hud`,
  `departure-ui-panel`, `departure-ui-controls`,
  `keep:['flown-capsule']`, `release:[]`); settle window renamed
  `airborne-settle-window`.
- `tools/build-entries.mjs` — explicit shared list with a reason
  per script (`SHARED_SCRIPT_REASONS`, 22 scripts: body catalogue
  + gravity constants, observer maths, resilience watchdog core,
  etc.). Build assertions: the shared intersection of both
  worlds' shell scripts exactly equals the named list, every
  shared script has a reason, and bundle implementation markers
  are asserted both ways — Simulation contains no
  `UniverseObservation.` / observation teleport/land
  implementations / Observation chrome; Observation contains no
  flight continuation, flown capsule, guidance, Falcon, adoption,
  capsule-compile or drain/capsule-ready gates. Shared physics is
  catalogue/observer data; the flight solver is asserted out of
  Observation.
- Stamp bumped to `2026-12-21-deep-local-158` (`index.html`,
  `tools/shell.html`, `universe-build.js`, stamp-pinned tests);
  worlds regenerated with `node tools/build-entries.mjs`
  (`simulation.html: -9 scripts, -15 DOM`,
  `observation.html: -36 scripts, -5 DOM`).

Preserved: 153 condition-driven component/Draco/GLB damage, 154
one flight state/clock, 155 floating-origin metre frame, 156 one
Earth, 157 one scene/camera/rig. One solver/scene/Earth/camera;
no premade animation or decorative fire added.

## Proof (headless, narrower than device)

- New `tests/deep-local-158-residency-separation.test.mjs`
  (7 tests): dead adoption/drain/capsule-ready/compile symbols
  absent from source and both bundles; flown capsule permanent
  identity, posed not adopted; angular policy
  admit/keep/evict/hysteresis/pinned and phase-free (extracted
  and run); residency wiring (range recorded, no age eviction,
  distance-driven assemblies, record-only shed, gate-free
  handoff plan); separation (shared reasons, builder assertion,
  page script intersection equals named list, forbidden
  scripts/DOM both ways, bundle implementation markers);
  reset/relaunch accumulation (reset allocates no new
  Mesh/Group/Geometry/Material/Texture, model reset re-homes
  the same wrapper, 5 simulated reset cycles leave
  program/texture/geometry counts unchanged via `resetAudit`,
  depth-proxy dedupe, cache cap, no capsule compile state);
  stamp everywhere.
- Targeted acceptance (158/157/156/155/154/153/152, MAX-Q abort
  108/122/136, SECO continuity, orbit departure, Dragon return,
  chute sequence 121, Heavy Moon, Moon return, capsule-visible,
  HUD after handoff, Moon departure plane): **131/131 pass**.
- Full suite `node --test tests/*.test.mjs`: **2,821/2,821 pass, 0 fail** (exit 0). Note: an earlier full-suite run was lost to a runtime restart at ~20 min with no confirmed result; this count is from the completed rerun.
  Architecture pins were updated only where they pinned the
  deleted adoption/drain/compile/age-eviction behaviour; the
  intent of each pin (capsule visible, no duplicate parse,
  staged frame separation, budgeted release, narrow settle
  waiver) is preserved in 158 form. No deleted symbol was
  shimmed back.

## Compromises named

- Parse-only capsule retained when no flown model exists at all
  (orbit chase entered without a flight). It never runs during
  or after a flight, so no duplicate capsule can exist on the
  flight route.
- Heavy-load *scheduling* still never stacks a parse/compile on
  a burst transition or terminal count, and the one-heavy-job
  window and budgeted dispose queues remain. That is timing
  (owner kill signatures), not residency selection: what is
  resident is decided by angular size/distance only.
- Surface tangent-metre vs destination absolute-metre children
  still co-reside under the one root with one coordinate kind
  visible per frame (157 compromise, unchanged).
- Reset/relaunch accumulation proof is source/headless
  (allocation audit + simulated cycles), not a device program
  count. Whether programs/textures stay bounded on the owner's
  phone across reset/relaunch is a device verdict.
- Flown-wrapper pose centre correction is verified by reasoning
  and headless pins, not by a device flight.

## Files

Source: `app.js`, `lunx-model.js`,
`universe-anticipate-flight.js`, `tools/build-entries.mjs`,
`universe-build.js`, `index.html`, `tools/shell.html`.
Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (plus generated
CSS/manifests as the builder writes).
Tests: new `tests/deep-local-158-residency-separation.test.mjs`;
pin updates in the architecture tests that pinned deleted 158
behaviour; stamp updates across stamp-pinned tests.
This report: `deep-local-158-residency-separation-report.md`.

## Next — 159

Per the Visualize/Sculta plan
(`~/workspace/proactivity/universe-visualize-sculta-inside-simulation-plan.md`),
159 is the spine contract, after 158. Not started here.
Acceptance gate remains: Earth orbit clean on phone + desktop
first (fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km,
Auto + Arm), then continuous Earth→Moon with visible SECO, same
view, no Observation leak. Dragon-alone 1.6 kN
first-parking-orbit departure limit remains an open owner
choice (upper-stage TLI vs service module).
