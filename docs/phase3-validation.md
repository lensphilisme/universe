# Phase 3 validation — ephemeris + stability (workstream D)

Date: 2026-12-06. Scope: validation only. No existing code was edited;
new files are `tests/ephemeris-validation.test.mjs` (14 tests),
`tests/stability.test.mjs` (13 tests), and this document.
These add 27 tests to the previous 130. Full suite
(`node --test tests/*.test.mjs`) passes with them included
(168/168 at last run, including parallel phase-3 workstreams' tests).

## What the app actually uses

- **Planets, Moon phase, eclipses, seasons:** vendored Astronomy Engine
  2.1.19 (`lib/astronomy.browser.min.js`, 116 KB; VSOP87 truncated series,
  design accuracy ±1 arcminute vs NOVAS). `HelioVector`/`GeoVector` return
  J2000 equatorial (EQJ) AU; `app.js` rotates EQJ → ecliptic with mean
  obliquity 23.439281°, then maps to scene axes `(x, z_ecl, -y_ecl)`.
  The tests reproduce that exact rotation, so an axis/sign error in the
  convention would fail against published longitudes.
- **23 moons:** cached NASA/JPL Horizons state vectors
  (`assets/data/ephemeris/*.json`, ~13 MB total, hourly rows,
  JD 2461335.5–2461515.5 TDB = 2026-10-22 … 2027-04-20 UTC),
  interpolated by `universe-ephemeris.js` (cubic Hermite on
  position+velocity, UTC→TDB approximated as +69.184 s).

## Ephemeris validation vs independent published values

References are stated in full in the test file header. Summary:

| Check | Published reference | Tolerance | Result |
|---|---|---|---|
| Earth perihelion 2025-01-04 13:28 UTC, 147,103,686 km (NASA APOD / timeanddate) | instant ±2 h (15-min scan, flat extremum), distance ±20,000 km | pass |
| Earth aphelion 2025-07-03, 152,087,738 km | instant ±1 h (sources print 19:55–20:12 UTC depending on Earth-centre vs Earth–Moon-barycentre definition), distance ±20,000 km | pass |
| Earth perihelion 2026-01-03 ~17:16 UTC, 0.98330 AU | ±2 h, ±0.0002 AU | pass |
| 2025 equinoxes/solstices (Mar 20 09:01, Jun 21 02:42, Sep 22 18:19, Dec 21 15:03 UTC) | ±5 min each | pass |
| Full moon 2025-01-13 22:27 UTC (381,406 km), new moon 2025-01-29 12:36 UTC, eclipse full moon 2025-03-14 06:55 UTC | phase angle ±0.1°, searched instant ±10 min, distance ±2,000 km | pass |
| Total lunar eclipse 2025-03-14, partial solar 2025-03-29 | kind exact, peak ±30 min | pass |
| Mars opposition 2025-01-16, closest approach 2025-01-12 at 0.64228 AU (NASA opposition table) | opposition ±12 h (hourly scan), distances ±0.005 / ±0.002 AU | pass |
| Heliocentric longitude/latitude/distance, all 8 planets at 2000-01-01, 2025-01-01, 2026-12-06 vs JPL Table 1 approximate elements (Standish 1992, valid 1800–2050) | longitude ±2′ inner planets, ±10′ Jupiter/Uranus/Neptune, ±15′ Saturn; distance ±0.001 AU inner, ±0.02 AU outer; latitude ±0.05° | pass |
| Moon mean orbital radii vs published semimajor axes (Io, Europa, Ganymede, Callisto, Titan, Phobos, Triton, Charon) | ±0.5% | pass |
| Moon vector files: Horizons provenance fields, 4,321 hourly monotonic rows each, finite values | exact | pass |
| `universe-ephemeris.js` Hermite interpolation: exact at row nodes, scene-axis mapping `[x, z, -y]`, finite-difference velocity vs Horizons velocity, continuity | node exact to 1e-6 km, velocity ±0.05 km/s | pass |

Measured longitude agreement with JPL Table 1 (worst of the three dates):
Mercury 0.2′, Venus 0.5′, Earth 0.1′, Mars 0.2′, Jupiter 5.1′,
Saturn 8.7′, Uranus 1.0′, Neptune 0.9′. The outer-planet residuals are
the known error of Table 1 *without* its Table 2 correction terms, not
evidence of VSOP87 error at that size; the tolerance is set from the
elements' published accuracy. Note the Earth row of Table 1 is the
Earth–Moon barycentre while `HelioVector('Earth')` is Earth centre
(~4,700 km apart) — inside tolerance here.

### Frame note (pinned by test, not a bug)

Scene longitudes are **J2000 ecliptic**, not ecliptic-of-date. At the
2025 March equinox the Sun's apparent longitude of date is 0°, but the
same vector in the app's J2000 axes reads −0.347° (25 years of
precession at ~50″/yr). Internally consistent; anyone comparing scene
longitudes against an almanac "of date" value must expect this offset,
growing ~0.014°/yr away from J2000.

### Coverage limit (pinned by test)

Moon vectors exist only for **2026-10-22 … 2027-04-20**. Outside that
window `UniverseEphemeris.get()` returns `null` and `app.js` falls back
to circular moon orbits. The test asserts the null behaviour so the
fallback boundary is explicit, but the *visual* quality of the fallback
outside the window is not validated here.

## Extended stability

Measured drift when the tests were written (asserted bounds are
~10–100× looser, to catch regressions without flaking):

| Check | Measured | Asserted bound |
|---|---|---|
| LEO 420 km, 100 orbits, RK4 dt=5 s | ΔE/E ≈ 1e-10, Δh/h ≈ 5e-11, return error < 1 m | ΔE/E, Δh/h < 1e-8; return < 100 m |
| LEO 420 km, 100 orbits, dt=20 s | ΔE/E ≈ 1e-7, return error ≈ 0.35 km | ΔE/E < 1e-5; return < 5 km |
| Eccentric a=20,000 km, e=0.5, 50 orbits, dt=5 s | ΔE/E ≈ 2.6e-12, return ≈ 0.05 m | < 1e-9; return < 10 m |
| GEO, 50 orbits, dt=60 s | ΔE/E ≈ 1.4e-11 | < 1e-9; return < 1 km |
| Time reversal, 10 LEO orbits forth/back | position error ≈ 6 mm | < 1 m |
| J2, 16 orbits (~1.03 d) at 420 km / 51.6° | RAAN regresses 5.13° (≈ published ISS rate −5.0°/day), Δa ≈ −0.5 km, e ≈ 0.00025 | −5.13° ± 0.3°, Δa < 5 km, e < 0.001 |
| Frame-rate independence, 1 simulated hour, fixed dt=0.5 s at 24/30/60/120/144 Hz + irregular seeded frames | all runs 7,200 steps except 60 Hz at 7,199 (see below); same-step-count runs bit-identical | step counts within 1; position disagreement < 4 km (one step of travel) |
| Hitch accounting (periodic 500 ms frames, maxSteps cap) | sim + dropped + remainder = wall time exactly | identity to 1e-9 s |
| Rigid body, 100,000 torque-free steps (1,000 s) | quaternion norm error ≈ 1e-16 | < 1e-12 |
| Falcon repeatability | 3 runs bit-identical (events, final/booster state, orbit) | deep-equal |
| Falcon event times vs dt | dt 0.05 vs 0.1: ≤ 0.3 s; dt 0.2 vs 0.1: ≤ 0.6 s (touchdown); baseline table pinned (liftoff 0.9 s … dragonsep 593.3 s) | ≤ 0.35 s / ≤ 0.7 s; baseline ±0.3 s |
| Adaptive-quality independence | `universe-sim.js`, `universe-falcon.js`, `universe-physics.js` contain no quality/pixelRatio/cloudSteps reference; propagation bit-identical across all 5 gfx tiers; Falcon events identical after quality auto-select on 4 device-signal sets | exact |

### Minor finding: fixed-stepper float accumulation

Summing exactly 1/60 s frames into the double accumulator for one
simulated hour lands **one fixed step short** (7,199 of 7,200 steps at
dt=0.5 s; sim time lags 0.5 s), while 24/30/120/144 Hz and irregular
frames land exactly. This is ordinary floating-point accumulation, not
a logic error, and the disagreement is bounded by one step — but it
means "frame-rate independent" is exact only to within one fixed step
over long runs. The test encodes that bound. If exactness is ever
needed, the coordinator could switch the accumulator to integer
microseconds; not done here (validation-only workstream).

No ephemeris bug was found. The two initial test failures during this
work were errors in the new tests themselves (of-date vs J2000 frame;
Charon centre interpretation), fixed in the tests and documented above.

## SPICE feasibility in the browser (assessment, not implemented)

- **Kernel sizes (NAIF generic kernels listing):** `de440s.bsp`
  (1849–2150, Sun/Moon/planets) ≈ 31 MB; full `de440.bsp` (1550–2650)
  ≈ 114 MB; DE441 parts ≈ 1.5 GB each. Satellite ephemerides are
  separate kernels per system (e.g. `jup365`, `sat441`, `ura184`,
  `nep097`, `mar099`), each additional megabytes to tens of megabytes.
  Plus small text kernels (leap seconds ~5 KB, PCK ~131 KB).
- **Reader:** NAIF ships CSPICE as C/Fortran; there is no official
  NAIF WebAssembly build. Community Emscripten ports of CSPICE exist,
  and pure-JS/Python SPK readers exist (SPK Type 2/3 Chebyshev segments
  are a documented, parseable format — e.g. Python `jplephem`). A
  hand-written JS Type 2/3 reader is feasible; CSPICE-via-WASM is
  feasible but adds a large binary and build complexity.
- **Cost/benefit here:** current planet path is a 116 KB library at
  ±1 arcminute. SPICE/DE440 would give sub-arcsecond positions —
  invisible at scene scale — for a ≥31 MB download (before satellite
  kernels), parse time, and memory pressure on phones, on top of the
  ~13 MB of moon JSON already shipped. A trimmed kernel (subset of
  bodies/years extracted server-side) could shrink this to a few MB,
  but that is a build pipeline to maintain.
- **Verdict:** technically feasible, not worth it for this app now.
  The existing pattern — cache Horizons vectors server-side for the
  bodies that need better than VSOP87 (already done for 23 moons) —
  gets SPICE-grade data at a fraction of the client cost. Revisit only
  if a feature needs arcsecond astrometry (e.g. occultation timing).
  This assessment is from published kernel sizes and format docs;
  no SPICE code was run in a browser here.

## Limits of this validation

- **Real iPhone Safari is untestable in this environment.** All tests
  run under Node on this VM. Browser rendering, WebGL/WebGPU behaviour,
  fetch timing of the 13 MB moon data, and Safari JS-engine numeric
  differences are not covered. Node and Safari both use IEEE-754
  doubles, so arithmetic should match, but that is an assumption, not
  a measurement.
- The `app.js` Keplerian-element **fallback** path (used when Astronomy
  Engine is absent, and for dwarf planets/Halley/Parker) is not
  validated against published values here; only the primary
  Astronomy Engine path and the moon vectors are.
- Tolerances against JPL Table 1 bound the *sum* of VSOP87 error and
  elements error; they cannot certify VSOP87 to better than the
  elements' own arcminute-level accuracy. The event checks
  (perihelion, phases, opposition, seasons) are the tighter,
  truly independent anchors.
- Moon-vector validation checks provenance fields, radii, and
  interpolation behaviour; it does not re-derive Horizons values from
  an independent integration.
