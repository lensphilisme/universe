# Polish18 — ephemeris accuracy audit vs Horizons/SPICE, all bodies (local only, no push)

Base: `fix/takeover-polish` @ 0d76626 (polish17), suite 1347/1347
before this batch. Mandate honoured: no quality cut — same geometry,
maps and programs; only element sets, source order, interpolation and
the barycentre→centre correction changed. Per-frame cost is bounded:
`keplerPos` now reads the SPICE Hermite cache instead of evaluating
VSOP87; the centre correction is memoised per (key, ms) and reuses
the moon states; moon interpolation is two universal-variable Kepler
solves (a few Newton iterations) instead of a cubic. No new downloads.

Method: every body's production position path was measured against
the strongest reference already in the repo — DE440s SPICE vectors
(2025–2031), cached JPL Horizons moon/Voyager vectors
(2026-10-22..2027-04-20), Astronomy Engine — plus JPL Small-Body
Database osculating elements (epoch JD 2461200.5 TDB) for the bodies
with no cache. Epochs sampled 2025-06-01, 2026-12-16, 2030-06-01
unless noted.

## What the audit found (before)

1. **Dwarf-planet and Halley mean longitudes were simply wrong.**
   The rounded element set put, on 2026-12-16: Eris at 66.3 AU,
   116.5° from its SBDB position (real: 95.4 AU, past its 1977
   aphelion); Haumea 34.7 AU vs 49.7 (23.3° off); Makemake 47.7 vs
   52.7 AU (11.3°); Ceres 7.7° off (0.35 AU); Halley at 5.7 AU
   inbound (lp was 293°, om+w is 169.75°) instead of 34.9 AU
   outbound past its Dec 2023 aphelion. Pluto's Standish row was
   sound (1.1 arcmin from SPICE).
2. **Drawn ≠ physics.** `keplerPos` skipped the SPICE cache that
   `keplerAU` uses, so the drawn planet sat at the Astronomy Engine
   position while physics/telemetry used SPICE: Neptune 334,000 km
   apart, Uranus 86,000, Saturn 70,000, Jupiter 15,000, Pluto
   (elements-only drawn) 1.68M km, at 2026-12-16. Ecliptic z was
   also flattened by an unexplained 0.999 factor (≤ ~7,000 km,
   Mercury).
3. **Barycentres drawn as centres.** DE440s carries planet centres
   only for Mercury/Venus/Earth/Moon (199/299/399/301); the cache
   targets for Mars–Pluto are system barycentres (4–9), while the
   Horizons moon vectors are planet-centre-relative
   (499/599/699/799/899/999). Sampled weekly over the legacy window,
   centre−barycentre is Pluto 2,127 km and 24.2 m/s (Charon is 12%
   of Pluto's mass — a flight to Pluto targeted a point 2,127 km
   from the body, moving 24 m/s wrong), Saturn mean 290/max 305 km,
   Jupiter 138/216, Neptune 74/76, Uranus 25/44, Mars < 0.001 km.
4. **Hourly cubic Hermite is too coarse for fast moons.**
   Leave-one-out on the cached Horizons rows (predict the middle row
   from its 2 h-apart neighbours): Amalthea 580 km, Phobos 188,
   Mimas 54, Proteus 15, Enceladus 14, Io 8.7, Miranda 6.4 km —
   roughly a quarter of that at the production 1 h interval
   (~36 km Amalthea, ~12 km Phobos) against Horizons truth.
5. **Elements fallback was rounded and rate-free**: 79k (Mercury) to
   2.5M km (Saturn, 2030) from SPICE. Kepler solver stopped at a
   fixed 6 Newton iterations (Halley e = 0.967 residual 2.8e-6 rad).
6. **Voyager fallback direction** (outside its Horizons cache) was
   2.7° (V1) / 5.6° (V2) off the cache direction — 8–14 AU of
   position error the moment the clock leaves the cache window,
   from rounded lon/lat (255/33, 290/−33).

Sound as audited, unchanged: Sun at origin (all vectors heliocentric,
consistent); spice-moon (Hermite midpoint error 1.9e-5 km; AE
fallback 10 km from SPICE); SPICE planet Hermite (midpoint max
0.078 km Mercury, < 0.001 km others); AE planet positions vs SPICE
centre 0.5k–15k km inner/Jupiter, 70k Saturn, 86k Uranus, 334k
Neptune (VSOP87 truncation — now only the pre-load/outside-window
path); measured asteroids (SBDB epoch-2461200.5 elements, two-body);
ISS/Hubble SGP4; Parker/Juno/cruise craft and New Horizons linear
escape remain disclosed approximations, not ephemerides.

## Fix

- **SBDB elements** for Ceres/Haumea/Makemake/Eris (epoch
  JD 2461200.5 TDB, converted lp = om+w, L back-propagated to J2000
  at SBDB mean motion) and Halley (SBDB q/e/i/w/om/Tp; a = q/(1−e),
  L from Tp). Two-body Halley on 2026-12-16: r = 34.92 AU,
  RA 124.50°, Dec +2.49° vs ephemeris r = 35.00 AU, RA 124.52°,
  Dec +2.52°. Panel facts teach the aphelion extremes (Eris ~95 AU,
  Halley ~35 AU now).
- **`keplerPos` takes the `keplerAU` source order** (SPICE →
  Astronomy Engine → elements); 0.999 flattening deleted. Drawn =
  20 × physics for every planet and Pluto, pinned by test.
- **Centre correction** in `universe-ephemeris.js`: for
  spice-mars/jupiter/saturn/uranus/neptune/pluto,
  p_centre = p_bary − Σμ_m p_m/(μ_p + Σμ_m) (same for velocity),
  moon states from the cached Horizons vectors inside their window
  and from a circular rotation of the edge state (mean motion about
  the angular-momentum axis) outside it, so the correction is
  continuous across the window edge instead of jumping 2,127 km.
  No correction until the legacy cache loads; pinned flights keep
  their snapshot (correction reads the pinned maps).
- **Moon interpolation**: two-body Kepler arc from the left node
  (parent+moon GM, universal variables) plus a constant-perturbation
  correction landing exactly on the right node,
  p(t) = arc(t) + t²(b − arc(dt)). Leave-one-out (2 h span):
  Amalthea 580 → 24 km, Phobos 188 → 0.9, Mimas 54 → 2.3,
  Proteus 15 → 0.02, Io 8.7 → 0.16, Miranda 6.4 → 0.03 km; exact at
  nodes, analytic velocity. Guarded to plausible bound states;
  SPICE/Voyager keep cubic Hermite.
- **Standish Table 1 full precision + rates** for all 8 planets
  (fallback vs SPICE at 2026-12-16: Mercury 79k → 4.4k, Venus
  25k → 2.7k, Earth 28k → 7.7k, Mars 93k → 13.6k, Jupiter
  969k → 484k, Uranus 1.00M → 760k km; Saturn/Neptune sampled
  epochs are worse than the old rounded set's luck — Table 2
  longitude terms are still missing, see limits). Kepler solver
  iterates to |ΔE| < 1e-13 (max 50).
- **Voyager fallback refit to its Horizons cache** (r, slope,
  lon/lat at 2026-12-08): direction now < 0.07° from cache across
  the window, radius < 0.02 AU.

## Tests

- New `tests/polish18-ephemeris-accuracy.test.mjs` (9 tests),
  executing production `keplerPos`/`keplerAU` extracted from app.js
  and the real `universe-ephemeris.js` against the caches:
  - Dwarf elements reproduce the SBDB epoch state (< 1e-5 AU) and
    the real 2026 radii (Eris 95.44, Haumea 49.73, Makemake 52.74,
    Ceres 2.619 AU).
  - Halley r/RA/Dec/Δ vs the 2026-12-16 ephemeris; perihelion r = q.
  - Drawn = 20 × physics = SPICE centre for 8 planets + Pluto;
    no axis flattening on an elements-only body.
  - Rates fallback vs SPICE within stated tolerances; solver
    convergence at e = 0.967/0.88/0.625 vs independent propagation.
  - Centre-offset magnitudes per system; Pluto GM-weighted
    invariant reconstructs the raw barycentre rows (< 2 km);
    velocity offset 20–28 m/s; offset persists in 2028 and is
    continuous across the legacy window edge (< 10 km per 4 min).
  - Moon interpolation leave-one-out for all 23 cached moons
    (arc beats cubic or < 0.05 km absolute; Amalthea < 40 km,
    Phobos < 3 km at 2 h span); node exactness; analytic velocity
    vs finite difference.
  - Voyager fallback angle/radius vs cache at two epochs; wiring
    pins (SPICE-first, no 0.999, SBDB epoch, centre systems).
- Updated pins: polish17 keplerPos now checks all three axes;
  sim-spacecraft Voyager constants are the cache-fit values.
- Full suite: `node --test tests/*.test.mjs` = **1356/1356 pass**
  (1347 base + 9 new), run before and after.

## Honest limits

- Headless only: no device fps/survival claimed.
- Two-body propagation of osculating elements drifts from Horizons
  with time from epoch: dwarfs/Halley are arcminute-class near
  2026 and degrade over decades (Halley perturbations move its next
  perihelion to 2061-07-28, not the two-body date; Ceres is the
  fastest to drift). Pluto outside 2025–2031 is its Standish row
  (~1 arcmin). Standish Table 2 terms (Jupiter–Pluto) remain
  unmodelled, so the outer-planet elements fallback is
  arcminute-class and at some sampled epochs worse than the old
  rounded set — SPICE/AE are primary there.
- Centre correction omits uncached small moons and Saturn's rings
  from the GM weighting (residual ≲ 1 km; rings are centred by
  symmetry), and outside the legacy window rotates each moon's
  edge state circularly — eccentric moons (Nereid, Iapetus)
  contribute a small, slowly degrading share of a ≤ 76 km offset.
  Before the legacy cache loads, the six systems still sit at
  their barycentres (≤ 2,127 km, Pluto only).
- Moon fallback outside the Horizons window is still the polish16
  mean-longitude circular orbit (Nereid's e ≈ 0.75 swing remains
  unmodelled there); Parker/Juno/cruise/New Horizons positions
  remain disclosed approximations. Makemake/Nereid poles remain
  disclosed placeholders.
