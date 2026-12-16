# Polish20 — inner Standish Table 2a, Titan/Iapetus eccentric fallback (local only, no push)

Base: `fix/takeover-polish` @ 1234282 (polish19), suite 1362/1362
before this batch. Mandate honoured: no quality cut — same geometry,
maps and programs; only the elements fallback data/guard and the
Titan/Iapetus fallback orbit changed. Per-frame cost is bounded:
inner Table 2a is the same evaluator with different constants
(outside 1800–2050 only, and the 2b trig now runs only for the
four outer rows that carry it), Titan/Iapetus add one Kepler solve
outside their cache window, sharing Nereid's branch.

## What the audit found (before)

1. **Inner planets had no Table 2a row.** Polish19 left Mercury–Mars
   extrapolating Table 1 past its 1800–2050 fit without limit. The
   inner planets degrade far more gently than the outer ones —
   against Astronomy Engine at year 1000 the Table 1 extrapolation
   is only 5.9k (Earth) to 34k km (Mars) off — except Mars further
   out: 374k km at year 3000 and 605k km at 1000 BC. Standish
   Table 2a (3000 BC–3000 AD) puts Mars 182k km from AE at both
   epochs. Honest nuance: at deep-past epochs Venus/Earth sit
   *closer* to AE on Table 1 extrapolation than on Table 2a
   (1000 BC: Venus 91k vs 144k km, Earth 73k vs 73k km) — AE is a
   truncated VSOP87 whose own error grows far from the present,
   and its Earth is Earth's centre while both Standish tables give
   the Earth–Moon barycentre (up to ~4.7k km of the difference).
   Table 2a is still the published long-range recipe with stated
   nominal errors (longitude 20/40/40/100 arcsec Mercury–Mars);
   Table 1 outside 1800–2050 has no validity claim at all.
2. **Titan/Iapetus fallback was a frozen-radius circle.** Outside
   the cached Horizons window (2026-10-22..2027-04-20) both rode
   the polish16 mean-longitude circle at the catalogue distance:
   against the cached vectors, Titan mean 54k / max 71k km,
   Iapetus mean 158k / max 206k km. The radius never left
   1,221,870 / 3,560,820 km, so the real periapsis–apoapsis swings
   (Titan 1.187M–1.258M km, Iapetus 3.458M–3.670M km, e ≈ 0.029/
   0.030) and the equation-of-centre speed variation behind their
   ±3.3° libration were deleted the moment the clock left the
   cache — the same defect polish19 fixed for Nereid, at smaller
   eccentricity.

## Fix

- **Standish Table 2a for Mercury–Mars** (`t2` row per planet,
  elements + rates, 12 entries), used only outside Table 1's fit
  interval (T < −2 or T > 0.5 centuries past J2000), completing
  the published recipe for all eight planets. There are no
  Table 2b terms for the inner four; the evaluator's 2b step is
  now guarded by `t2.length > 12`, which is what keeps 2b
  outer-only. Inside 1800–2050 production is bit-identical
  Table 1. Boundary jumps are thousands of km (T = −2: 1.3k
  Mercury to 17k Mars; T = 0.5: 2.3k to 46k km), versus the outer
  planets' millions — fallback-only either way, since SPICE
  (2025–2031) and Astronomy Engine are primary. The orbit line
  stays the single Table 1 ellipse (`t2` not copied into
  `orbitPoints`).
- **Titan/Iapetus eccentric Kepler fallback**, sharing the
  polish19 Nereid branch (one solver, per-moon constants):
  osculating elements from each Horizons cache midpoint state
  (JD 2461425.5 TDB, ecliptic J2000, Saturn-system GM;
  Titan a = 1,222,255.9140 km, e = 0.02902176, I = 27.704000°,
  Ω = 169.081497°, ω = 178.781382°, M₀ = 21.022862°;
  Iapetus a = 3,564,008.3310 km, e = 0.02967750, I = 16.967825°,
  Ω = 138.866513°, ω = 233.051242°, M₀ = 42.640590°). Mean
  motion is each moon's tabulated WGCCRE W rate (Titan
  22.5769768, Iapetus 4.5379572 deg/day — the exact SURF_SPIN
  rates, pinned equal in tests) so orbit mean longitude and the
  steady spin stay locked and libration is the true-vs-mean
  longitude rock. Against cache rows the fallback never sees in
  production: Titan mean 0.7k / max 1.0k km, Iapetus mean 5.6k /
  max 9.7k km (>20× better than the old circles); cache-edge
  jumps ≤ 6.0k km. Sub-parent longitude rock in 2035: Titan
  −3.33°..+3.32°, Iapetus −3.14°..+3.68° — the libration the
  panels teach, now produced by the orbit itself outside the
  cache instead of pinned at the mean meridian. Speed ratio
  periapsis/apoapsis ≈ 1.06 (vis-viva, (1+e)/(1−e)). Titan and
  Iapetus panel facts and the moon source line now teach the
  swing is in the drawn orbit.

## Tests

- New `tests/polish20-inner-table2-titan-iapetus.test.mjs`
  (5 tests), executing production `elementsAU`/`keplerPos`/
  `keplerAU`/`moonOffsetKm`/`surfBasis` extracted from app.js:
  - Inner Table 2a rows pinned to the published values, 12
    entries (no 2b); inside 1800–2050 production equals
    independent Table 1 propagation exactly, outside it equals
    Table 2a exactly (T = −50..10); drawn = 20 × physics at far
    epochs.
  - Vs Astronomy Engine at years 1000/3000/−1000: Table 2a
    < 250k km for every inner planet; Mars Table 1 extrapolation
    > 2× worse at 3000/−1000. Boundary jump bounds and switch
    side pinned (jump measured table-vs-table at one epoch —
    sampling production either side would add Mercury's own
    4.1°/day motion).
  - Titan/Iapetus fallback vs every 24th cached Horizons row
    (mean/max bounds above, >20× better than the old circle
    recomputed in-test), edge continuity, periapsis/apoapsis and
    speed-ratio ranges over a 2035 period.
  - Libration rock: sub-parent longitude range in 2035 for both
    moons.
  - Wiring pins (2b length guard, eccentric constants, eRate ==
    SURF_SPIN W rate for both moons, panel teaching, orbit-line
    Table 1).
- Updated pins: polish19 inner-`t2`-undefined → 12-entry Table 2a
  and the 2b guard / shared-branch / source-line regexes;
  polish16 mean-longitude circle pin moved Titan → Rhea
  (e ≈ 0.001, still on the circle) with Titan's eccentric radius
  range pinned alongside Nereid's; polish12 catalogue-rotH parser
  taught the optional `t2` field (inner rows now carry it, as the
  outer rows already did).
- Full suite: `node --test tests/*.test.mjs` = **1367/1367 pass**
  (1362 base + 5 new).

## Honest limits

- Headless only: no device fps/survival claimed.
- Astronomy Engine far from the present is an oracle with
  generous bounds, not truth (truncated VSOP87; Earth centre vs
  EM barycentre). Table 2a's own nominal errors are the accuracy
  ceiling outside 1800–2050, and for Venus/Earth at deep-past
  epochs Table 1 extrapolation happens to sit closer to AE —
  disclosed above; the published validity interval, not that
  coincidence, decides the switch. The boundary jump (≤46k km
  inner) is real in the elements fallback and unreachable while
  SPICE or Astronomy Engine loads. No blending was invented.
- Titan/Iapetus fallback is two-body: Saturn J2 and solar
  perturbations precess apsides/node and oscillate e/I
  (strongest for Iapetus, whose plane is solar-torqued), so
  phase/plane degrade over years to decades from the 2027
  anchor — still bounded on the real ellipse, unlike the old
  circles' frozen radius. The remaining sync moons keep the
  polish16 mean-longitude circle; their eccentricities are
  smaller (next largest, Callisto e ≈ 0.007, ~e·a ≈ 13k km
  class). Makemake/Nereid poles remain disclosed placeholders.
