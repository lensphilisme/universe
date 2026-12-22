# Deep-local-154 — one flight state / one clock (local only)

Stamp `2026-12-21-deep-local-154`. Local only, no push authority.
Headless proof only — not fixed, not live. Owner device flight on
this exact stamp governs.

Plan/audit: `deep-local-154-one-universe-plan.md`.

## User-visible fault this batch removes

The T+ clock/state conversion at Dragon separation: mission time
froze during staged handoff, then jumped/reset through
`missionElapsedOffset` and epoch-skew accounting, and the flown
state was rebuilt (radius forced from altitude, velocity
orthogonalised) instead of continuing. That conversion is deleted.

## What changed

- `app.js lcSyncFlightState(st,snap)`: canonical flight state
  created at ignition (`epochMs` = ignition), synchronised from
  every Falcon snapshot in `updateLaunch` by the exact rigid
  rotation from the Falcon inertial frame (Z = north pole,
  X = LC-39A meridian at ignition) to the canonical basis at
  ignition, plus Earth centre/velocity at the snapshot epoch.
  No radius forcing, no velocity orthogonalisation.
  `elapsed` is seconds since ignition, always.
- `lcContinueDragon` activates that same object
  (`flightState:liveState`); staging steps no longer freeze the
  launch clock or accumulator, and activation re-syncs from the
  live snapshot, so a slow residency/UI stage cannot freeze T+
  or jump it back.
- `startPhysicalTransfer` steps `opts.flightState` directly for
  launch, and preserves `old.state` directly for retarget/return.
  No `P.start(p,v)` copy, no elapsed reset, no propulsion copy.
  Transfer `epoch` is the state epoch (ignition), so
  `epoch + elapsed*1000` is the one current epoch. Landing
  departure wait is absolute on the one clock.
- Deleted: `buildHandoff`, `launchHandoff`, `missionElapsedOffset`,
  guidance `handoffEpoch`, guidance `rebaseReturnTimers`
  (+ timer/latch key lists), `_handoffElapsed` (renamed
  `_dragonSepElapsed`, Dragon-separation epoch), recorder/HUD/
  cabin-hero offset arithmetic. Physics export count 97 → 95.
- Deep-local-153 component summaries/damage ride the same state
  object across separation and retarget; Draco/GLB damage model
  untouched.
- Stamp bumped in `universe-build.js`, `index.html`,
  `tools/shell.html`, tests; worlds regenerated with
  `node tools/build-entries.mjs` (Simulation −9 scripts/−15 DOM,
  Observation −36 scripts/−5 DOM, unchanged).

## Proof (headless)

- New `tests/deep-local-154-one-state.test.mjs` 5/5:
  - deleted conversion symbols absent from app/guidance/cabin/
    simulation bundle; staging freeze regex gone.
  - same state object ignition → coast; epoch/elapsed exact;
    radius, speed and flight-path angle preserved to <1e-6 m /
    <1e-9 m/s; component damage carried.
  - activation after staging delay uses live elapsed (690 s, not
    the 670 s staging snapshot) and the identical object.
  - nominal Falcon 9 orbit (dragon-coast t≈583 s): transformed
    periapsis/apoapsis match raw snapshot elements to <1 m,
    inclination vs pole to <1e-9 rad.
- Targeted acceptance 128/128: 154 one-state, 153 components,
  152 owner, 108/122/136 abort, SECO continuity, orbit departure,
  fuel declaration, HUD, Dragon return, Heavy Moon departure,
  Moon plane, Moon return, separation (CSS/88/101/dynamic loads).
- Architecture-pinning tests updated, not shimmed: orbit-departure,
  fuel-declaration, deep-local-120 (rewritten as one-clock),
  deep-local-77 (95 exports), deep-local-89-b (absolute timers),
  153/113/30/37/89-a/polish39, manual `launch-orbit-handoff.mjs`
  and `live-cockpit-telemetry.mjs`.
- Full suite `node --test tests/*.test.mjs`: **2,802/2,802**
  (first run 2,792/2,802 — 10 architecture pins updated, one real
  regression found and fixed: retarget keep-regex now preserves
  every `_ret*` timer/latch, not only corr/maint/shape; second run
  2,801/2,802 — deep-local-75 pin updated; third run green).

## Compromise / remaining (plain)

154 is batch 1 of 5. Still present: Falcon ascent solver + worker,
guidance solver, `surfRoot`/`destRoot` partition,
`UniverseOneScene` env/fog/camera slots, two Earth
representations + `earthTileHolder` borrow, eye-relative unit
frame, capsule adoption, staged residency/UI steps, Observation
shared physics scripts. Earth-change / +50-program compile /
freeze at destination activation may still occur on device.
No fps, residency, camera-pose or reset/relaunch claim.

## Next batch

155 — one floating-origin metre frame: delete eye-relative unit
contract, destRoot scale, star counter-scale and metre/eye
partition passes; depth strategy proven before claiming.
Then 156 one Earth, 157 one scene state, 158 residency/separation.
