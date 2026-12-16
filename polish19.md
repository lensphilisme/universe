# Polish19 — Standish Table 2 outer planets, Nereid eccentric fallback (local only, no push)

Base: `fix/takeover-polish` @ 46716ac (polish18), suite 1356/1356
before this batch. Mandate honoured: no quality cut — same geometry,
maps and programs; only the elements fallback, Nereid's fallback
orbit and the centre-correction extrapolation changed. Per-frame
cost is bounded: the elements evaluator is now shared instead of
duplicated, Table 2 adds one cos/sin outside 1800–2050 only, Nereid
adds one Kepler solve outside its cache window, and the centre
correction reuses the existing universal-variable arc.

## What the audit found (before)

1. **Table 2b terms do not belong on Table 1.** Polish18 left
   "Standish Table 2 terms (Jupiter–Pluto) unmodelled". Checking
   the JPL source (Standish & Williams, *Approximate Positions of
   the Planets*): Table 1 is fit for 1800–2050; Tables 2a+2b are a
   *different element set* fit for 3000 BC–3000 AD, and the 2b
   b/c/s/f mean-anomaly terms
   (M += b·T² + c·cos(f·T) + s·sin(f·T)) belong to the 2a set.
   Adding them to the Table 1 elements in production would have
   injected 0.4–1° of error: at 2026-12-16 vs SPICE, Uranus
   48.0M km and Neptune 53.0M km off (vs 0.76M/0.67M km for
   Table 1 alone). Pluto was removed from the Standish tables.
2. **Table 1 was extrapolated without limit.** Outside 1800–2050
   the elements fallback (used when SPICE and Astronomy Engine are
   both unavailable) drifted degrees away: vs Astronomy Engine at
   year 1000, Jupiter 14.7M km, Saturn 115M, Uranus 41.4M,
   Neptune 40.6M; at year 3000, 22.5M/107M/59.7M/46.0M km.
   Table 2a+2b at the same epochs: 0.42M–8.49M km, inside its
   nominal longitude errors (600/1000/2000/400 arcsec). Inside
   1800–2050 Table 1 remains the better fit (nominal
   400/600/50/10 arcsec; at 2026 vs SPICE Jupiter 484k, Saturn
   1.81M, Uranus 760k, Neptune 671k km, vs Table 2's
   65k/2.39M/4.32M/2.81M km — Jupiter alone prefers Table 2).
3. **Nereid's fallback was a fake circle.** Outside the cached
   Horizons window (2026-10-22..2027-04-20) the one non-synchronous
   moon kept the arbitrary-phase (idx × 2.399 rad) circular orbit
   at fixed 5,513,400 km in a 10.4° plane: mean error 4.28M km,
   max 9.85M km against the cached vectors, and the real
   1.40M–9.63M km periapsis–apoapsis swing (e ≈ 0.75, the fact its
   panel teaches) was deleted the moment the clock left the cache.
4. **Centre-correction extrapolation froze moon radii.** Outside
   the legacy window each moon's edge state was rotated circularly
   at mean motion for the barycentre→centre offset. Extrapolating
   from the first cache row across the window as a test: Nereid up
   to 14.4M km from its Horizons position (4.4 km of Neptune
   centre-offset error after GM weighting), Titan 111k km (26 km
   of Saturn offset), Iapetus 248k km, Callisto 132k km.

## Fix

- **Standish Tables 2a+2b for Jupiter–Neptune** (`t2` row per
  planet: elements, rates, b/c/s/f), used **only** outside
  Table 1's fit interval (T < −2 or T > 0.5 centuries past J2000,
  i.e. before 1800 / after 2050) — the published recipe. Inside
  the interval production is bit-identical Table 1. Switching at
  the boundary jumps by the Table 2 fit error there (T = 0.5:
  Jupiter 351k, Saturn 3.89M, Uranus 5.84M, Neptune 1.85M km;
  T = −2: up to 12.8M km Uranus) — fallback-only, since SPICE
  (2025–2031) and Astronomy Engine are primary. The orbit line
  deliberately stays the single Table 1 ellipse (`t2` not copied
  into `orbitPoints`), so it cannot switch element sets
  mid-ellipse. Inner planets keep Table 1 extrapolation (their
  Table 2a rows exist but were out of this batch's scope).
- **One elements evaluator.** `keplerPos`/`keplerAU` carried two
  copies of the elements maths; both now route to `elementsAU`
  (drawn = 20 × physics by construction, TT argument in exactly
  one place).
- **Nereid eccentric Kepler fallback**: osculating elements from
  the Horizons cache midpoint state (JD 2461425.5 TDB:
  a = 5,515,878 km, e = 0.74614159, I = 5.021063°,
  Ω = 319.212503°, ω = 296.824143°, M₀ = 13.974866°, ecliptic
  J2000) with mean motion from the published JPL mean period
  (360.133039 d, NEP105 mean elements) so the phase clock keeps
  the long-term rate. Against cache rows it never sees in
  production: mean 4.2k km, max 7.6k km; jump at either cache
  edge < 8k km (was millions). Periapsis 1.40M km, apoapsis
  9.63M km, periapsis/apoapsis speed ratio ≈ 6.9 (vis-viva).
  The rounded JPL mean elements alone (0.1°, epoch 2020) measured
  mean 73k / max 124k km against the same cache, hence the
  cache-anchored osculating set, as with the polish18 Voyager
  refit. Panel fact and moon source line now teach the swing is
  in the drawn orbit.
- **Centre correction on the Kepler arc**: outside the legacy
  window the edge state is propagated with the existing
  universal-variable `keplerArc` instead of circular rotation
  (circular remains as fallback if the arc fails). Same
  extrapolation test: Nereid max 21.7k km (0.007 km weighted),
  Titan 9.1k (2.2 km), Iapetus 14.7k, Callisto 84.6k km; offset
  magnitudes stay physical decades out (Neptune 76 km, Saturn
  304 km at 2035; Pluto 2,127 km at 2100) and continuous across
  the window edge (< 0.35 km/4 min except Pluto's real 5.8 km
  reflex motion).

## Tests

- New `tests/polish19-table2-nereid.test.mjs` (6 tests), executing
  production `elementsAU`/`keplerPos`/`keplerAU`/`moonOffsetKm`
  extracted from app.js and the real `universe-ephemeris.js`:
  - Table 1 and Table 2a/2b rows pinned to the published values;
    inside 1800–2050 production equals independent Table 1
    propagation exactly and is > 10M km from the Table1+2b mix
    (Uranus/Neptune); 2026 fallback vs SPICE within polish18
    tolerances.
  - Outside the interval production equals independent
    Table 2a+2b propagation exactly (T = −10..10); vs Astronomy
    Engine at years 1000/3000 Table 2 < 12M km and Table 1
    extrapolation > 3× worse for every outer planet;
    drawn = 20 × physics at far epochs.
  - Boundary switch at T = −2/0.5 with jump inside the measured
    fit-error bounds.
  - Nereid fallback vs every 24th cached Horizons row (mean
    < 6k km, max < 10k km, > 100× better than the old circle
    computed in-test), edge continuity < 10k km, periapsis/
    apoapsis and speed-ratio ranges over a 2035 period.
  - Centre-correction arc wiring, edge continuity, and offset
    magnitudes at 2035/2100.
  - Wiring pins (shared evaluator, t2 switch condition, Nereid
    branch, panel teaching, orbit-line Table 1).
- Updated pins: polish16 Nereid catalogue-distance pin → eccentric
  radius range; polish17 duplicated-TT-argument count 2 → 1 shared
  evaluator with both routes pinned.
- Full suite: `node --test tests/*.test.mjs` = **1362/1362 pass**
  (1356 base + 6 new).

## Honest limits

- Headless only: no device fps/survival claimed.
- The Table 1↔2 switch jump (up to 12.8M km, Uranus at 1800) is
  real in the elements fallback; it is unreachable while SPICE or
  Astronomy Engine loads, which is the normal path. No blending
  was invented across the boundary — the published recipe switches
  tables, and a blend would be neither fit.
- Astronomy Engine at year 1000/3000 is itself an approximation
  (VSOP87 truncation); it is used as an independent oracle with
  generous bounds, not as truth. Table 2's own nominal errors
  (up to 2000 arcsec Uranus) are the accuracy ceiling there.
- Nereid's fallback is two-body: solar perturbations oscillate
  e/I/ω and precess apsides/node (~8,000/9,400 yr periods, sign
  convention unpublished in the mean-elements table), so it
  degrades over decades from the 2027 anchor — still bounded on
  the real ellipse, unlike the old circle's millions of km.
  Other eccentric sync moons (Iapetus e = 0.028, Titan 0.029)
  keep the polish16 mean-longitude circular fallback
  (~e·a ≈ 100k/35k km class); only Nereid was in scope.
  Makemake/Nereid poles remain disclosed placeholders.
- Centre-correction phase still drifts over many orbits under
  either extrapolation (osculating mean motion, no
  perturbations); the arc fixes radius/speed shape, not phase.
  Before the legacy cache loads, the six barycentre systems still
  sit at their barycentres (≤ 2,127 km, Pluto only).
