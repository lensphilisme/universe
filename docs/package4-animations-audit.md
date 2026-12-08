# Package 4 — animation audit: launch to splashdown

Audited and built 2026-12-07, by reading the code in
`/home/hatch/workspace/universe-merged/` and by probing the live
Falcon solver headlessly (no live browser drive was possible).
Baseline: 373 tests passing; after Package 4: 388 passing (15 new).

Rule applied throughout: a visual is **state-driven** when it is a
pure function of the live physics snapshot (throttle, altitude,
phase, positions, thermal state, chute fractions) — the same
snapshot always poses the same frame. **Event-anchored** means the
start is a physics event but the progression is a fixed-duration
ramp. **Time-driven** means mission/wall clock with no snapshot
input at all.

## Audit table

| Animation | Verdict before | Evidence | After Package 4 |
|---|---|---|---|
| Launch / liftoff (vehicle, flame, smoke) | State-driven, except liftoff clip | `app.js` `lcScenePos` + quaternion from `snap.pitchRad`; flame opacity/scale from live thrust; `lunx-launch.js` fluid volume from live thrust/vent. Liftoff clip was `clamp01(t/7)` | Liftoff clip now `clamp01(altitude/100)` (live altitude; ~T+7 s nominally). Flame flicker phase moved from `performance.now()` to the mission clock `st.t` |
| Ascent (exhaust, gimbal) | Exhaust: fixed 0.65 while "burning"; gimbal: 4 s time loop | `lunx-model.js` `clipFractions`: `burning?(t<2?0.65*t/2:0.65):0`, `loopFrac(t,4)` | Exhaust now `0.65 × live throttle` (ignition ramp and Max-Q bucket included). Gimbal now `booster.attitude.gimbalDeg/6` (live TVC, limit 6 deg); 0 before separation — the main stack has no gimbal state |
| Staging / MECO | Clip: event-anchored 6 s ramp; split positions state-driven | `(t-sepT)/6` in `clipFractions`; S1/S2 positions from the snapshot in `app.js` | Separation clip now follows the live stack↔booster gap (ECI metres, complete at 20 m — ~6 s at the nominal drift, but driven by distance) |
| MECO / SECO | State-driven | Throttle cut in the solver (flame/exhaust off); announcements from `mission.events` via `LC_EVENT_TEXT` | No change |
| Booster flip | State-driven | Booster quaternion from live `booster.pitchRad` in `app.js`; nominal coast alpha slews 69°→16° | No change |
| Boostback | State-driven | Booster throttle drives `L.flame` / `L.exhaust` intensity | No change |
| Entry burn | Clip: event-anchored 10 s ramp; flame state-driven | `(t-entryT)/10` in `clipFractions` | Grid-fin clip now binary from booster phase (deployed from `descent` on). No fin-angle state exists in the solver |
| Landing burn | Clip: event-anchored 10 s ramp + 0.5 mid-pose; flame state-driven | `(t-landT)/10`, `landingburn → 0.5` in `clipFractions` | Legs/landing clip now follow booster altitude: unfold through the final 3000 m (same threshold `app.js` uses for leg visibility), fully out by 1500 m; out on touchdown |
| Touchdown | State-driven, except crash had no visual | Legs + landing clip + phase message with real touchdown speed/error; `crashed` was a state flag that just parked the booster | **Built:** crash tip-over — `boosterPitchAngle()` (`lunx-model.js`, tested) returns ~76° when `boosterPhase === 'crashed'`, upright when landed, live pitch otherwise; used by `app.js` |
| Dragon separation | Event-anchored 6 s ramp — KEPT | `(t-dragonT)/6`; the solver tracks no second stage after `dragonsep`, so no gap state exists | Kept and labelled: cannot be made state-driven without new physics (S2 state after separation). Dragon position itself is physics |
| Deorbit | No visual — NOT BUILT | The burn is impulsive in `universe-dragon-return.js` (no duration to render); phase `deorbit` persists ~20 min, so a flash keyed to it would be wrong | Documented: needs finite-burn physics in the solver first |
| Entry (Dragon) | State-driven | Plasma shell + shield glow from `snapshot.glow` (`universe-return-visual.js` `set(snapshot)`); capsule attitude heat-shield-first from relative motion + live bank (`app.js`) | No change |
| Plasma | State-driven | Same: shader + light intensity `glow²×24`, `clock` uniform = snapshot `t` | No change |
| Drogue parachute | No visual — BUILT | Parachute clip was driven by `mainFraction` only | Clip now shared: drogue drives the first half (`0.5 × drogueFraction`), main completes it (`0.5 + 0.5 × mainFraction`) |
| Main parachute | State-driven | Clip fraction was `mainFraction` | Remapped to the second half of the shared clip (see above) |
| Splashdown | No visual — BUILT | Capsule just stopped at altitude 0 | **Built:** splash ring (`splashState`/`splashAt`, `lunx-model.js`, tested) — visible on `sea-level-contact`/`impact`, radius `3 + impactSpeed/2` m (capped 40 m); also wired to the abort splashdown event in `app.js` |
| Thermal breakup | State-driven (event-anchored deterministic) | Fragment expansion is a pure function of (`snapshot.t`, `failedAt`) with per-fragment release times; stain/glow/loss from the snapshot (`universe-return-visual.js`) | No change |
| Abort | State-driven, except splashdown had no visual | Thrust cut (flame off), stack falls ballistically from physics; abort sequence tracked by the missions engine with live context; splashdown was message-only | Splash ring wired to the abort `splashdown` event (`app.js` → `L.model.splashAt`, live vehicle position). No capsule-separation visual: the solver does not separate the stack on abort, so showing one would contradict the physics |

## V60 clip system (`clipFractions`, `lunx-model.js`) — verdict

**Mixed before, state-driven after where a live quantity exists.**
Event-anchored ramps (separation, grid fins, legs) and pure time
loops/ramps (liftoff, gimbal, water, crew idle, access arm) plus
time fallbacks when no snapshot existed. After Package 4 the
convertible ones are pure functions of the snapshot; the documented
exceptions remain: Dragon separation / nose cone (no S2 or
actuator state), access arm (no arm state; terminal-count clock),
water spray / crew idle (ambient loops gated by live state, loop
phase has no physics counterpart), hatch / tower elevator (no
state, not part of the flight; 0).

## Out of the chain (audited, not converted)

- **`universe-transit.js`** — scripted 9 s smoothstep
  camera/texture crossfade for the interplanetary surface-arrival
  cinematic. Its entry speed/heat readouts come from an integrated
  entry state, but the camera altitude is the smoothstep. It is not
  part of the Falcon/Dragon launch→splashdown chain and its HUD
  labels it illustrative; converting it is a separate feature's
  redesign.
- **Dead canned tables removed** (`app.js`): `LC_PROF`/`lcProf`,
  `LC_BPROF`/`lcBProf`, `LC_EVENTS` — defined but never called; the
  live path uses `LC_EVENT_TEXT` + mission events.
- **Smoke drift** (`app.js`): ambient particle drift with internal
  state, gated by the live smoke amount (thrust/altitude/vent).
  Kept: no physics state exists for smoke particle positions.
- **`lcBoosterPosition` compression blend**: a smoothstep in
  *space* (altitude/downrange), a pure function of the snapshot —
  state-driven, not a timeline.
- **Preview mode** (`L.model.preview`): isolated clip preview with
  `LoopRepeat`, user-initiated and explicitly preview-only.

## Booster cues (item D)

`snapshot.cues.boosterHeat` / `boosterAttitude` (Package 3
data-only) are now visible prompts in `universe-cues.js` / `app.js`,
same 2–3 s pattern as the existing four cues. The existing four
cues are unchanged.

- **booster-heat** fires when the protection window opens
  (remaining < 60% in a risk phase), showing the live remaining %
  and the time-to-exhaustion when the damage rate gives a useful
  one. The hook's ETA alone is not a reliable 2–3 s lead: in a hot
  reentry it never drops below ~40 s (the booster cools as it
  slows), while the 60% crossing fires ~20–30 s before breakup and
  never on a nominal flight (probe: nominal min remaining 0.895,
  hot reentry 0.56, starved entry burn 0.0). Action: **Watch
  booster**. There is no single-tap fix for a hot reentry — the
  entry burn is the cooling, and by the time the cue fires its
  window has passed (verified: re-engaging autopilot then still
  ends in a crash, by tumble instead of touchdown). Missed =
  protection exhausted.
- **booster-attitude** does NOT use the hook's raw window
  (alpha > 30° or rate > 15°/s): that window opens on every nominal
  flight — the flip slews alpha through 90° and the landing-burn
  ignition transient peaks at 28.3°/s (dt 0.1) / 32.7°/s (dt 0.05).
  It uses the solver's own tumble line instead: angular rate above
  0.5 rad/s (28.6°/s) with air to tumble in (q > 1000, alt <
  100 km), or alpha > 60° in the descent phases (nominal max 32°),
  held for 0.5 s of sim time — the solver latches a tumble after
  1 s sustained. Action: **Autopilot: recover** (re-engages the
  autopilot). Verified headlessly: recovering at the cue saves the
  booster in the roll-180, yaw-60 and pitch-120 miscommands
  (touchdown 1.1 m/s); missing it ends in a tumble or a crash.
  Calibrated to the app's fixed 0.1 s mission step; at finer steps
  the nominal landing-burn transient can exceed the rate for up to
  0.8 s, so the 0.5 s persistence is step-dependent (see code
  comment).

## What was verified, and what was not

- Verified headlessly: all 388 tests pass (`node --test
  tests/*.test.mjs`), including 15 new Package 4 tests — cue
  firing/missed/recovery for both booster cues, clip fractions
  from synthetic snapshots, `boosterPitchAngle`,
  `splashState`. The firing rules were calibrated by probing the
  live Falcon solver (gap growth, gimbal range 0–6°, liftoff
  altitude 90 m at T+7 s, landing-burn ignition altitude 2193 m,
  nominal attitude/omega envelopes, recover effectiveness).
- Verified in source only: the app.js wiring (cue `recover`
  handler, tip-over call, flame flicker clock, abort splash ring
  call, dead-code removal) — `app.js` is not importable
  headlessly; `node --check` passes.
- **Not verified: any live browser drive.** No visual rendering
  was checked live — the clip poses, the crash tip-over, the
  splash ring, the cue banner with the two new cues, and the
  flame flicker all need a live phone-width/desktop drive.
- Untouched as required: `universe-falcon.js` (guidance core),
  `universe-dragon-return.js` (solver), the missions-engine
  wiring, the dual auto-dive guard
  (`checkAtmosphereDive` guarded by `if(simOrbit||travelAnim)
  return;`), the Return Lab, the Flight control panel, and the
  Δv telemetry.
