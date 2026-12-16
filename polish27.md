# polish27 — ascent + walkthrough-truth audit (LOCAL ONLY)

Headless proof only. No device fps/survival claimed. No push/merge.
Flight-plan rules honoured: fuel declared on the pad, simple
declaration, launch, go; warn-and-allow preserved (every failing
cell below still flies; physics decides, nothing is refused).
No ascent guidance change: the audit shows the 34–36 t/core
round-trip failure is pure physics, and the one lever that buys
it back is a structural-load trade, not waste (§3). What changed
is the truth of what the owner is taught: the Δv readout, the
walkthrough summary/cards, panel copy, and the Moon default.

## 1. Ascent matrix (current HEAD a149405, before this change)

Falcon Heavy `runMission`, autopilot, target 200 km. Flown mass =
dry floor + declared (LEO shield dry 9,500 kg; lunar shield dry
10,030 kg). Cell = periapsis×apoapsis km, cores L/C/R
(landed/crashed). Stable parking orbit = periapsis > 140 km
(handoff gate); SECO success additionally needs periapsis
> 175 km. Bold = stable orbit + all three cores landed.

LEO shield:

| Declared | 28 t | 30 t | 32 t | 34 t | 35 t | 36 t |
|---|---|---|---|---|---|---|
| 26,000 (35,500 flown) | 179×207 C/L/C | **179×204 L/L/L** | 182×203 C/L/L | 176×202 L/L/C | **177×202 L/L/L** | **181×202 L/L/L** |
| 27,000 (36,500) | 182×206 C/L/C | **178×204 L/L/L** | **177×202 L/L/L** | **178×202 L/L/L** | **179×202 L/L/L** | 166×202 L/L/L, SECO fail |
| 27,500 (37,000) | 178×206 C/L/C | **182×203 L/L/L** | **182×202 L/L/L** | **175×202 L/L/L** | 132×201 L/L/C, SECO fail | 43×201 L/L/L, SECO fail |
| 28,000 (37,500) | 181×205 C/L/C | **179×203 L/L/L** | **177×202 L/L/L** | 107×202 L/L/L, SECO fail | 11×201 L/L/L, SECO fail | −75×201 L/C/L, SECO fail |

Lunar shield:

| Declared | 28 t | 30 t | 32 t | 34 t | 35 t | 36 t |
|---|---|---|---|---|---|---|
| 26,000 (36,030 flown) | 176×206 C/L/C | **183×204 L/L/L** | **181×203 L/L/L** | **182×202 L/L/L** | 183×202 L/L/C | 179×202 L/L/C |
| 27,000 (37,030) | 178×206 C/L/C | **182×203 L/L/L** | 175×202 L/L/C | **176×202 L/L/L** | 125×201 L/L/C, SECO fail | 36×201 L/C/L, SECO fail |
| 27,500 (37,530) | 181×205 C/L/C | **180×203 L/L/L** | **177×202 L/L/L** | 100×202 L/L/L, SECO fail | 4×201 L/L/L, SECO fail | −82×201 L/C/L, SECO fail |
| 28,000 (38,030) | 177×205 C/L/C | **178×203 L/L/L** | 165×202 L/L/L, SECO fail | −19×201 C/L/C, SECO fail | −112×201 L/L/L, SECO fail | −197×201 L/L/L, SECO fail |

Reading the matrix:

- **30 t/core is the only reserve that orbits + recovers all
  cores at every declaration/shield cell.** 32 t/core mostly
  does, with single-core crashes and SECO misses creeping in at
  the heavy end. This is why 30 is the taught setting.
- 28 t/core always orbits, never recovers the side cores
  (separation too hot for their boostback budget).
- The orbit cliff is sharp because the last ~100 m/s of the S2
  burn is what raises periapsis from ~0 to ~180 km at fixed
  ~202 km apoapsis: 37,530 kg flown goes 180 (30 t) → 177
  (32 t) → 100 (34 t) → 4 (35 t) → −82 km (36 t).
- One-way proven (27,000 kg LEO) at 36 t/core reaches a stable
  166×202 km orbit but S2 exhausts short of the 200 km target
  (SECO fail). The old memory of "27,000 kg, reserve 36" is not
  a setting to teach: 30 t/core is strictly better on every
  axis (178×204, SECO success, all cores land).
- Heaviest proven recoverable declaration is 28,000 kg lunar
  at 30 t/core (178×203, all land; round trip splashes with
  150 kg left, polish26). 32,000 kg declared cannot reach
  parking orbit at all (periapsis −4,402 km LEO / −6,302 km
  lunar at 30 t/core) — the panel used to recommend it for
  inclined-plane missions; that copy is removed (§4).

## 2. Ascent Δv loss audit vs theoretical

Instrumented integration along the flown trajectory
(thrust Δv = ∫T/m dt; gravity = ∫g·sinγ dt; drag = ∫D/m dt;
steering = ∫(T/m)(1−cosα) dt; closure vs Δspeed within 1 m/s):

| Flight | Thrust Δv | Gravity | Drag | Steering | S2 left |
|---|---|---|---|---|---|
| Heavy 37,530 kg, 30 t/core (proven RT) | 9,178 | 1,011 | 14 | 788 | 1,116 kg |
| Heavy 37,530 kg, 34 t/core | 9,160 | 1,011 | 14 | 792 | 0 |
| Heavy 37,530 kg, 35 t/core | 9,133 | 1,012 | 14 | 793 | 0 |
| Heavy 37,530 kg, 36 t/core | 9,105 | 1,012 | 14 | 792 | 0 |
| Heavy 36,500 kg, 30 t/core (one-way) | 9,173 | 1,011 | 14 | 783 | 2,036 kg |
| Falcon 9 default | 9,285 | 1,045 | 39 | 850 | 754 kg |

Per phase (37,530 kg, 30 t/core): three-core burn thrust
2,998 m/s (gravity 613, drag 14, steering/turning 688),
centre-only 2,268 (252 / 0 / 7), coasts gravity 21, S2 3,918
(125 / 0 / 94). Ideal speed gain pad→200 km circular is
7,380 m/s (7,788 circular − 408 rotation credit); the rest is
the losses above plus potential/radial profile.

**The 35 t/core failure is pure physics, not guidance waste.**
Losses are identical at 30/34/35/36 t/core (±5 m/s); what
changes is thrust Δv available, because each +1 t/core
withholds 3 t of propellant from the ascent. At 35 t/core the
stack is ~45 m/s of thrust Δv short of the 30 t/core flight
and S2 exhausts at 7,728 m/s instead of circularising.
Centre-throttle profile is the same (40% floor) at every
reserve ≤35 t/core, so it cannot explain the cliff either.

## 3. Guidance levers tested and rejected (no change shipped)

Each flown at 37,530 kg, reserve 30/34/35 t/core, then reverted:

- **Centre throttle 40% → 60%:** strictly worse (35 t/core
  periapsis −221 km, side cores crash). Deep throttle-down is
  correct staging + side-recovery physics.
- **Pitch programme ±20%:** both directions fail (lean earlier:
  periapsis −405 km at 30 t/core, S2 steering 558 m/s; more
  vertical: apoapsis 4 km). The table is tuned to the S2
  handover state.
- **S2 radial-profile divisor 75 → 45 / 120:** ±10 m/s class,
  no cell changes outcome.
- **Max-Q bucket shallower (floor 0.62 → 0.85):** saves
  ~40 m/s (34 t/core orbits at 176 km, 35 t/core periapsis
  140 km); **bucket removed:** 35 t/core orbits (183×202, all
  land) and required thrust Δv drops ~78 m/s. But Max-Q rises
  22.5 → 32.1 kPa (Heavy) and 23.1 → 38.5 kPa (Falcon 9), and
  the model has no structural q limit to judge that trade.
  Buying orbit by silently raising structural load is new
  vehicle capability by stealth, not recovered waste — the
  bucket is a loads-vs-Δv trade the real vehicle also makes.
  Rejected; disclosed here so the owner can order it knowingly
  if he wants a q-limit model first.

## 4. Walkthrough / panel / readout truth fixes

Defects found (owner taught a setting physics fails), all fixed:

1. **Pad Δv readout called failing cells affordable.** Required
   read 9,007 m/s for every vehicle; budget 9,048 m/s at
   37,530 kg / 35 t/core read "affordable, no warning" for a
   flight whose periapsis is 4 km. Only 1 of 48 matrix cells
   warned. Root causes: required-loss model under-read by
   ~170 m/s (Heavy) / ~280 m/s (F9) at the pad and over-read
   mid-ascent (false 229 m/s shortfall warning on the proven
   Heavy flight); Heavy budget priced centre-only burn B at
   300 s instead of vacuum 311 s, under-reading capability
   ~90 m/s. Recalibrated both against the flown integrals
   (speed-fraction loss scaling; vehicle/payload steering term;
   drag 150 → 40 m/s coefficient vs 14 m/s flown). Now:
   37,530 kg required 9,175 m/s, budget 9,260 (30 t, margin
   +86, affordable) / 9,207 (32 t, +33) / 9,155 (34 t, −20,
   shortfall warning) / 9,129 (35 t, −46) / 9,097 (36 t, −77)
   — sign matches the flown matrix. Falcon 9 default required
   9,233 m/s, budget 9,411, and its flight never false-warns;
   proven Heavy flight max false shortfall 229 → 50 m/s.
2. **Summary judged fuel only.** "Enough for the total, with
   margin ✓" appeared for Falcon 9 + Moon mass (never orbits),
   Heavy at 36–60 t/core (misses orbit), and 27,000 kg + lunar
   shield (captures, cannot return — polish26). Summary is now
   shield-aware (LEO = one-way ~3,600 m/s total, lunar =
   round trip ~3,870 m/s), states the proven setting for the
   chosen shield, and warns on vehicle, reserve >32 / <30 at
   Moon mass, and over-declaration >28,000 kg (29,000 kg misses stable orbit, periapsis 114 km).
3. **Fuel card taught the departure minimum** (~18,000 kg
   "declare ≥ … plus margin") which reaches the Moon and runs
   dry in capture. Now teaches capture total, one-way and
   round-trip proven declarations, and the 32,000 kg
   over-declaration wall. Destination, vehicle, shield,
   reserve cards and the Moon arrival note carry the same
   proven numbers and the 34–36 / 28 t/core failure cells;
   reserve card judges the current value against flown mass.
4. **Panel copy:** "up to ~32,000 kg when the parking-orbit
   plane is inclined" removed (unliftable, §1); round-trip
   total "~4,000 m/s" corrected to ~3,870 m/s flown; reserve
   warning now cites the 34/35/36 periapsis cells.
5. **Moon default did not fly the chosen mission.** Picking
   Moon with untouched defaults left Falcon 9 + 0 kg fuel +
   LEO shield + 60 t/core. Now `lcMoonPresetIfUntouched`
   loads the proven round-trip setting (Heavy, 27,500 kg,
   lunar shield, Reserve 30) through the same change handlers
   as a hand tap — only from the untouched 0 kg declaration,
   only for Crew Dragon, never in flight, never overriding a
   typed declaration or a reserve chosen this setup. Earth
   default (Falcon 9, 0 kg, LEO, 60 t/core) already flies its
   chosen mission (186×201 km, booster lands) and is unchanged.
   Mars has no proven flying setting to preset; its warnings
   already say so.

## 5. Settings the owner should actually use

- **Earth orbit:** defaults as-is (Falcon 9, declare 0 kg,
  LEO shield, Reserve 60).
- **Moon one-way:** Falcon Heavy, declare **27,000 kg**, LEO
  shield is enough, **Reserve 30 t/core** → 178×204 km, all
  cores land, capture with reserve. (32–35 t/core also orbit
  and land at this mass; 36 misses the SECO target; 28 crashes
  the side cores. 30 is the taught setting.)
- **Moon round trip:** Falcon Heavy, declare **27,500 kg**,
  **lunar shield**, **Reserve 30 t/core** → 180×203 km, all
  cores land, capture, return burn, splashdown (42 kg fuel
  left at the proven epoch; 28,000 kg also proven, 150 kg
  left, but launch margin thinner and 32 t/core then misses
  SECO). Picking Moon from untouched defaults now loads this.
  Do not use 34–36 t/core at this mass: no stable parking
  orbit. Do not declare 32,000 kg: it cannot reach orbit.

## 6. Tests + honest limits

- New `tests/polish27-ascent-truth.test.mjs` (8 tests): flown
  matrix cells the copy cites (30/32 orbit+land, 34/35/36
  miss, 28 side-core crashes, one-way 36 SECO miss, 28,000 kg
  heaviest proven), pad readout sign vs matrix, false-shortfall
  bounds, walkthrough/panel copy pins, Moon preset guards.
  Walkthrough summary pin updated for shield-aware total.
- Full suite: **1419/1419 pass** (`node --test tests/*.test.mjs`, exit 0; was 1411/1411 at polish26).
- Limits: Δv readout is a calibrated estimate, not a solver —
  pad margin error is ~±15 m/s at Moon mass and the proven
  Heavy flight still shows a transient ≤50 m/s shortfall
  reading early in ascent (warn-and-allow; it flies). Matrix
  is autopilot, 200 km target, LC-39A due-east only; manual
  flight, other inclinations/altitudes and spacecraft variants
  (Dragon+SM, Orion) are not matrix-proven and the summary's
  proven-setting line is Crew Dragon numbers. Round-trip epoch
  sensitivity from polish26 stands (4/6 epochs complete at
  27,500 kg). Headless only: no device fps, memory, or
  survival claimed; the Moon preset's radio/summary sync on
  device is the owner's retest to judge.
