# polish26 — guidance margin audit + improvement (LOCAL ONLY)

Headless proof only. No device fps/survival claimed. No push/merge.
Flight-plan rules honoured: fuel declared on the pad, no launching
light / topping up in orbit in any flight here, warn-and-allow
preserved (insufficient declarations fly; physics decides).

## 1. Baseline reproduced (polish25 HEAD e2163ff)

Proven round trip fixture (tests/lunar-shield.test.mjs): dry
10,030 kg (9,500 + 530 lunar-shield extra; 850 kg ablative),
declare 27,500 kg, Isp 300 s, thrust 1,600 N, start 200 km
circular, Moon circular at 384,400 km, one lunar orbit stay,
retarget Earth. Instrumented per-phase Δv (usedDeltaVMps deltas):

- Capture day 45.6, fuel at capture 1,074 kg, apoapsis radius
  25,544 km, periapsis altitude 1,185 km, period 42.3 h.
- TEI day 54.1, planned 287.2 m/s at −0.3 rad burn angle,
  available Δv 295.0 m/s.
- Entry day 59.1, 10,991 m/s, γ −6.45°.
- Peak 7.1 g, peak heat 3.86 MW/m², shield 45% left,
  splashdown 6.9 m/s, **fuel left 25 kg** — the 25 kg figure
  is confirmed exact on current HEAD. Total Δv used
  3,874.8 m/s of 3,882.1 m/s available (margin 7.3 m/s).

Note on reserve: the 25 kg flight starts from the 200 km
parking orbit; stage-1 reserve does not enter it. At the
37,530 kg flown mass, current Heavy model does **not** reach a
stable parking orbit at 34/35/36 t/core reserve (see §5);
panel guidance is ~30 t/core. The task's "reserve 35" setting
is therefore not the launch setting that delivers this orbit
in current code — disclosed, not papered over.

## 2. Per-phase Δv audit vs impulsive bounds

Vis-viva impulsive lower bounds (μE, μM from production bodies;
departure bound = direct perigee burn 200 km circular →
apoapsis at Moon distance; capture/TEI bounds at the flown
periapsis/apoapsis with v∞ = 832 m/s):

| Phase | Flown Δv (m/s) | Impulsive bound | Waste |
|---|---|---|---|
| Departure + phasing + final | 3,262.5 (3,089.8 + 22.0 + 150.7) | 3,133.1 | 129.4 |
| Transfer corrections | 19.0 | 0 (perfect phasing) | 19.0 |
| Capture (arrival) | 301.1 | 276.5 | 24.6 |
| Return-wait maintenance | 4.3 | 0 | 4.3 |
| TEI | 286.5 | 277.3 | 9.2 |
| Return correction | 1.1 | 0 | 1.1 |
| **Total** | **3,874.8** | **3,686.9** | **187.9** |

Where the waste sits:

- Departure waste is mostly finite-burn arc loss: perigee
  burns spread over ±0.5–0.8 rad true anomaly at 1,600 N, so
  much of the burn happens below perigee speed (Oberth loss
  ≈107 m/s), plus 22.0 m/s phasing perigee maintenance
  against lunar perturbation. Narrowing the arc was tested
  and rejected (§4): it re-rolls capture geometry.
- Capture/TEI geometry: flown periapsis 1,185 km altitude /
  apoapsis 25.5 Mm. Impulsive capture+TEI at periapsis
  500 km / apoapsis 35 Mm would be 223 + 224 = 447 m/s vs
  553 m/s bound at flown geometry — but that orbit's
  perilune decays into the Moon under Earth perturbation
  (tested: apoapsis acceptance 30–32 Mm impacted during the
  stay/return-wait; baseline perilune already swings to
  74 km altitude during return-wait). Geometry is
  stability-limited, not guidance-limited.
- TEI waste included burn-angle steering: the search armed
  at −0.3 rad because the normal angle grid stepped 0.3 rad.
- Transfer correction waste at other epochs was much larger:
  predicted miss drifts as the ship approaches, and the
  correction gate closed at r = 300 Mm before a needed late
  correction (epoch +60°: perilune 2,694 km altitude,
  arrival Δv 394 m/s, capture fuel 856 kg).

## 3. Changes (existing architecture, no new capability)

All in `universe-physics.js` `finitePropulsionCmd`:

1. **Transfer-correction gate r < 300 → r < 360 Mm.**
   Corrections are predictive and verified before burning;
   the gate was excluding the final-approach correction that
   prices the drifted miss. Arrival phase still takes over
   inside 100 Mm of the Moon.
2. **Correction coordinate refinement:** one ±3 m/s-per-axis
   pass around the grid winner. The axis grid + magnitude
   scaling cannot rotate the correction vector; refinement
   prices rotated candidates in the same predictive score.
3. **TEI angle grid 0.3 → 0.15 rad** in the normal
   (non-stuck) window search. Off-axis Δv candidates stay
   restricted, so search cost grows only by added angles.

## 4. New margins + rejected levers

Flagship (same declaration/vehicle/shield): capture day 45.6,
fuel at capture 1,074 kg (unchanged), TEI 282.3 m/s at
+0.15 rad, entry γ −6.43°, peak 7.0 g, shield 45% left,
splashdown 6.9 m/s, **fuel left 42 kg** (25 → 42, +68%).
Total Δv 3,869.8 m/s. No margin traded: g and shield
unchanged within noise, gamma unchanged.

Departure-epoch matrix at 27,500 kg declared (Moon initial
phase offset; capture fuel / outcome, baseline → polish26):

| Epoch offset | Capture fuel base → new | Outcome new |
|---|---|---|
| 0° (proven) | 1,074 → 1,074 kg | splash, 42 kg left |
| +60° | 856 → 1,044 kg | capture; no TEI window at 291 m/s available |
| +120° | 1,002 → 1,264 kg | splash, 189 kg left, peak 6.8 g, shield 46% |
| +180° | 660 → 740 kg | capture; 208 m/s available, TEI impossible |
| +240° | 1,057 → 1,153 kg | splash, 54 kg left, peak 6.9 g, shield 46% |
| +300° | 861 → 1,113 kg | splash, 16 kg left, peak 7.0 g, shield 45% |

Completed round trips 1/6 → 4/6 epochs. Failures are physics
(insufficient available Δv / no TEI geometry), never refusal.

Rejected after testing (numbers in commit history of this
audit): narrower departure arc (saves 28 m/s departure,
capture +38, TEI +18, γ −8.2°, peak 17.6 g); capture
apoapsis 30–32 Mm (Moon impact from perilune decay);
narrower capture arc (worse fuel); aim miss 2,400 km
(capture −32 m/s, maintenance +19, TEI +9, perilune 22 km);
TEI score/arm-gate tightening (window missed, stuck search);
earlier TEI fallback (pre-empts good window, γ −60°,
306 g on flagship); proactive perilune maintenance and
phasing-floor changes (TEI window lost); wider correction
refinement (flagship TEI window never armed).

## 5. Robustness matrix

Declare sweep, proven epoch, physics flight from 200 km:

| Declared | Capture fuel | Outcome |
|---|---|---|
| 26,500 kg | 602 kg | capture day 45.5; 172 m/s available, no TEI |
| 27,000 kg | 872 kg | capture day 45.5; no TEI window by day 70 |
| 27,500 kg | 1,074 kg | splash day 59.5, 42 kg left |
| 28,000 kg | 1,242 kg | splash, 150 kg left, γ −6.5°, peak 7.3 g, shield 44% |

Launch side, Falcon Heavy `runMission`, flown mass =
10,030 + declared, periapsis/apoapsis altitude km, cores:

| Declared | Reserve 34 t | Reserve 35 t | Reserve 36 t |
|---|---|---|---|
| 26,500 | 179/202, all landed | 180/202, centre crashed | 159/202, all landed |
| 27,000 | 176/202, all landed | 125/201, side crashed | 36/201, centre crashed |
| 27,500 | 100/202, all landed | 4/201, all landed | −82/201, centre crashed |
| 28,000 | −19/201, 2 crashed | −112/201, all landed | −197/201, centre crashed |

Handoff gate needs periapsis > 140 km: at 27,500 kg declared
none of 34/35/36 t/core delivers the parking orbit the
physics flight starts from. Combined cells therefore succeed
only where the launch cell orbits **and** the physics cell
splashes: at 34–36 t/core that is no cell at ≥27,500 kg
declared, and the ≤27,000 kg cells that orbit cannot fund
TEI. The recoverable round trip in current code needs the
panel's ~30 t/core reserve (verified here: 37,530 kg flown,
30 t/core -> periapsis 180 km, apoapsis 203 km, all cores
landed). This is a launch-model
fact to surface to the owner, not a guidance-margin item;
no launch code was changed in polish26.

## 6. Tests + honest limits

- New `tests/polish26-guidance-margin.test.mjs` (4 tests):
  flagship margin > 38 kg with γ/g/shield/splashdown bounds,
  +120°/+300° epoch round trips, +60° capture-fuel saving,
  27,000 kg warn-and-allow failure mode. All execute
  production guidance.
- Full suite: **1411/1411 pass** (`node --test tests/*.test.mjs`, exit 0).
- Existing flight tests (one-way Moon, inclined arrival,
  Mars cruise/capture, Earth orbit, entry cases) stay green
  in the full suite run.
- Headless only: no device fps, memory, or survival claimed.
  Search-cost note: TEI/correction searches run more
  predictions per check (added angles; 6 refinement
  candidates per correction check); frame cost on device
  not measured here.
- Dragon life support / radiation / power still unmodelled;
  a 59-day round trip remains a propulsion/guidance proof,
  not a crewed-mission proof. Capture-orbit perilune swing
  (74 km minimum altitude on the flagship) and epoch
  sensitivity (2/6 epochs still cannot return at 27,500 kg)
  are real limits of the current architecture.
