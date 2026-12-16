# Polish16 — synchronous-moon libration + UT1/TT time scales (local only, no push)

Base: `fix/takeover-polish` @ b568124 (polish15), suite 1335/1335
before this batch. Mandate honoured: no quality cut — same
geometry, maps and programs; only orientation frames, the
fallback moon orbit phase, and time-scale arguments changed.
Per-frame cost is bounded: time-scale helpers are cached on exact
`d`, sync-moon W adds at most 9 sine terms (Triton) in the
existing `primeMeridianDeg`, and the observatory moon update
replaces a basis construction with the triad+W the Moon already
used. No per-frame allocation added.

## The two honest limits polish15 left — and a third found auditing them

1. **22 synchronous moons were locked to the sub-parent meridian**:
   sub-parent longitude exactly 0 at all times, libration deleted.
   Real optical libration rocks Titan/Iapetus ±3.3° in longitude,
   Mimas ±2.4°, Europa ±1.1°, Tethys ±0.8° in latitude.
2. **UT1−UTC was not modelled**: the sim clock is UTC, Earth
   rotation is UT1. The drawn Greenwich meridian was off by
   (UT1−UTC) × 15″/s — up to 13.5″ in the leap-second era,
   −1.5″ on 2026-12-16 (UT1−UTC = −0.102 s, IERS Bulletin A).
3. **WGCCRE pole/W series were evaluated at the UTC clock**, but
   their epoch/argument is TT/TDB (JD 2451545.0 TDB). Every prime
   meridian was misphased by rate × (TT−UTC): Jupiter 0.70°,
   Phobos 0.90°, Saturn 0.65°, Mars 0.28° at TT−UTC = 69.184 s.

## Fix

**Sync moons — tabulated W, phase-calibrated.** Each of the 22
carries its WGCCRE 2015 Table 2/3 `w0` + rate in `SURF_SPIN`
(`sync:` now only names the parent) and its periodic W terms in
`primeMeridianDeg` — including the large nodal terms that pair
with the pole series (Mimas −44.85 sin S5, Triton +22.25 sin N7,
Phobos +1.143 sin M5 physical libration, Deimos −2.74 sin M6).
Observatory, canonical/destination and surface-sky all spin them
steadily in the (Q,P,Q×P) triad; both sub-parent constructions
are deleted, so libration against the live parent direction
emerges exactly as the Moon's does (polish15).

The tabulated W0 values have drifted against the modern
ephemeris: measured against the cached JPL Horizons vectors
(2026-09..2027-03), mean sub-parent longitude was +8.65° for
Mimas, −4.50° Enceladus, +4.54° Amalthea, +2.88° Proteus,
+2.76° Triton, −2.79° Rhea, −2.44° Ganymede, +2.07° Titan,
−2.70° Iapetus, −1.49° Europa (fit constants; full list in code
comments). Switching to raw tabulated W would have misregistered
those faces worse than the lock. Each `w0` is therefore the
tabulated value plus that measured offset, disclosed per entry:
the mean face stays registered as the longitude system defines
it (0° = mean sub-parent meridian), and the rock about the mean
is the tabulated series'. Pluto's w0 carries Charon's +1.51°
offset so the double-synchronous pair stays registered to each
other (W exactly 180° apart, same rate).

**Fallback orbit registered to mean longitude.** Outside the
cached Horizons window a synchronous moon previously rode an
arbitrary phase (`idx × 2.399` rad) in a fixed 10.4°-inclined
plane. It now rides a circular orbit in its own equatorial
plane at the semi-major distance, phase from its W series — the
mean sub-parent face stays registered and the position error is
only the eccentricity/libration the cache would have shown.
Nereid (e ≈ 0.75, not synchronous) keeps the mean-orbit fallback.

**Time scales — one model, three arguments.** `taiMinusUtcSec`
(exact leap table 1972–2017, 37 s since 2017-01-01, no leap
announced end-2026), `deltaTSec` (ΔT = TT−UT1: observed Jan-1
anchors 1972–2026 from Astronomical Almanac/IERS via USNO,
Bulletin A 2026-12-16 anchor, 2027 prediction anchor; Espenak &
Meeus polynomials before 1972; disclosed extrapolation after
2027 with no future leap assumed), giving
UT1−UTC = 32.184 + (TAI−UTC) − ΔT with the leap jumps exact.
Consumers: `earthFrameEq` evaluates precession/nutation at TT
and GAST at UT1; `poleAtDeg` and `primeMeridianDeg` evaluate
their series at TT; `surfGMST` at UT1. Before 1972 the clock
reading is taken as UT1 (pre-1972 UTC was UT2-based).

Panels teach both: Titan's fact states ±3.3° libration and its
e = 0.029 cause; every synchronous moon's Rotation row states
"same face on average; libration rocks it"; Earth's fact states
the drawn rotation follows UT1 within the 0.9 s leap bound.

## Tests

- New `tests/polish16-sync-libration-ut1.test.mjs` (6 tests),
  executing production functions extracted from app.js:
  - Leap table/ΔT/UT1−UTC at known epochs (+0.355 s at J2000,
    +0.644 s 1980, 2016 jump −0.408 → +0.591, −0.102 s
    2026-12-16); |UT1−UTC| < 0.9 s sampled monthly 1972–2026.
  - Greenwich UT1 shift at 2016-11-01 = |UT1−UTC| × 15.041″/s;
    Jupiter/Saturn W TT phase shifts 0.697°/0.649°.
  - All 22 sync W0/rate pins (tabulated rate, calibrated w0),
    Pluto/Charon registration, periodic-term pins, no W = 0 lock.
  - Libration vs cached Horizons vectors for all 22: mean
    sub-parent longitude |mean| < 0.3° (Iapetus sampling-biased,
    2.3 orbits in window), mean latitude < 0.05°; amplitudes
    Titan 3.29°/0.35°, Iapetus 3.31°, Mimas 2.39°/0.32°,
    Europa 1.12°, Callisto 0.83°, Tethys 0.03°/0.81°,
    Phobos 0.59°, Triton 0.01° (near-circular, honestly ~none).
  - Fallback orbit: semi-major distance, sub-parent point at the
    mean meridian, half-period separation ~180°, Nereid unchanged.
  - Wiring pins (locks gone, UT1/TT arguments, panel copy, caches).
- Updated pins: polish11 triaxial long-axis (mean registration +
  libration, not lock), polish12/13 sync/W regexes and Pluto w0,
  polish13 sync test, polish14 TT series argument + wiring,
  polish15 Moon W at TT, Sun alt/az epoch 2050 → 2016 leap-era
  (2050 UT1 is a prediction Astronomy Engine diverges from),
  polish15 wiring.
- Full suite: `node --test tests/*.test.mjs` = **1341/1341 pass**
  (1335 base + 6 new), run before and after.

## Honest limits

- Headless only: no device fps/survival claimed.
- Sync-moon w0 calibration is anchored to the cached Horizons
  window (2026-09..2027-03); tabulated rate drift since then is
  not modelled, so mean registration slowly degrades far from
  the window (Enceladus fastest, ~0.17°/yr by its offset history).
  Physical libration beyond the tabulated W periodic terms
  (e.g. Titan's measured obliquity/libration) is not modelled.
  Outside the cache window the fallback orbit is circular in the
  equatorial plane: libration there is zero by construction and
  radial eccentricity variation is absent — disclosed, and still
  strictly closer than the arbitrary phase it replaces.
- ΔT is Jan-1-anchor interpolation (seasonal ~0.03 s wiggle not
  modelled); UT1−UTC after 2027 is an extrapolation assuming no
  future leap seconds — a prediction, not a measurement, and it
  will diverge from any future IERS values. Polar motion
  (~0.3″) remains unmodelled.
- Planet Keplerian positions still take the UTC clock as their
  argument (error ≤0.003° for Mercury, less for others); the
  ephemeris/Astronomy Engine paths already handle TT.
- Makemake/Nereid poles remain disclosed placeholders.
