# Polish15 — Earth IERS CIP/GAST pole + Moon libration (local only, no push)

Base: `fix/takeover-polish` @ 87efe49 (polish14), suite 1329/1329
before this batch. Mandate honoured: no quality cut — same geometry,
maps and programs; only Earth/Moon orientation frames changed.
Per-frame cost is bounded trig: `earthFrameEq` is cached on exact
`d` (pole + W + basis share one evaluation) with caller-owned output;
the Moon's W series is 13 sine terms in the existing
`primeMeridianDeg`. No per-frame allocation added.

## The two honest limits polish14 left

1. **Earth was the degenerate GMST frame**: pole fixed at the J2000
   pole (RA 0, Dec 90), prime meridian at RA = GMST in J2000
   coordinates. That is wrong by the accumulated precession. At
   2026-12-16 the true pole (CIP) sits **0.151°** from the drawn
   pole, and the Greenwich meridian direction is **0.346°** from
   the old GMST direction (the mean equinox of date has precessed
   that far in RA) — terminator and every surface point's inertial
   direction off by ~1.4 minutes of time, growing 0.013°/yr.
   Sun azimuth at LC-39A was off by >0.2° against Astronomy Engine.
2. **The Moon's face was locked to Earth by construction**: the
   synchronous sub-parent frame put the sub-Earth point at
   longitude exactly 0 at all times, deleting libration. Real
   optical libration rocks the face **±7.9° in longitude and
   ±6.7° in latitude** over each month (steady spin vs varying
   orbital speed/tilt); on 2026-12-16 the sub-Earth point is at
   (−7.16°, −2.63°), not (0°, ·). 59% of the surface is visible
   over a month — none of that rock was drawn.

## Fix: one evaluator per frame, every view reads it

**Earth — `earthFrameEq(d, out)`** returns the body-fixed basis
{X = Greenwich meridian, Y = 90° east, Z = CIP} in GCRS (J2000
equatorial) coordinates from IAU 2006 precession angles
(ζ_A/θ_A/z_A, Capitaine P03), IAU 2000 nutation truncated to its
two largest terms (Δψ = −17.20 sin Ω − 1.32 sin 2L☉,
Δε = 9.20 cos Ω + 0.20 cos 2L☉ arcsec; omitted terms < ~0.3″),
mean obliquity ε_A, and GAST = GMST + Δψ cos ε_A (equation of the
equinoxes). The basis is the rows of the nutation–precession
matrix NP. Consumers, all reading the one evaluator:

- `poleAtDeg('earth')` = CIP RA/Dec (0.585°, 89.849° at 2026;
  nutation-only 0.0021° offset at J2000; 0.557° by 2100) — so the
  observatory spin triad, `skyPoleApp` and the canonical basis all
  draw the precessing/nutating pole.
- `primeMeridianDeg('earth')` = W read off the basis in its
  (Q,P,Q×P) triad (cos W = X·Q, sin W = X·(P×Q)), so triad + W
  reconstructs Greenwich exactly (verified <1e-11, including near
  J2000 where CIP RA swings as the pole passes within nutation
  amplitude of the J2000 pole — W compensates, attitude is
  continuous). No longer GMST−90 (0.93° off in W at 2026).
- `surfBasis('earth')` returns the basis itself (destination,
  surface sky, physics omega via `canonicalBodyOrientation`).
- `surfGMST` is now a wrapper on the single `gmstDeg` formula.

**Moon — tabulated W series.** `SURF_SPIN.moon` is now
`{w0:38.3213, rate:13.17635815}` with the full IAU 2009
mean-Earth E1–E13 prime-meridian series in `primeMeridianDeg`
(NAIF pck00010 BODY301_NUT_PREC_PM; the 3.5610 sin E1 term is the
nodal libration of the meridian itself), paired with the existing
ME pole series. The observatory Moon joins Nereid on the
(Q,P,Q×P) triad + W; canonical/surface-sky take the generic
pole + W branch. Libration then emerges from the steady spin
against the live Earth direction — it is not added as a wobble.
The other 22 sync moons keep the sub-parent construction.

Panels teach both: Earth fact states the 25,800-yr precession +
18.6-yr nutation and the 0.15° pole motion since J2000; Moon fact
and Rotation row state ±7.9°/±6.7° libration and the 59% figure.

## Tests

- New `tests/polish15-earth-moon.test.mjs` (6 tests), executing
  production `earthFrameEq`/`poleAtDeg`/`primeMeridianDeg`/
  `surfBasis` extracted from app.js:
  - CIP X/Y vs IERS Conventions Table 5.2a/b polynomial + largest
    nutation term at 1900/J2000/2026/2050/2100: agreement <1″
    (observed ≤0.25″); headline pole separations above.
  - Basis orthonormal; Greenwich 0.346° from old GMST direction;
    triad + W reconstruction exact; sidereal-day return; cache
    cannot be corrupted through a returned array.
  - Sun alt/az at LC-39A vs Astronomy Engine Horizon at three
    epochs: <0.02° (observed ≤0.011°); old GMST basis misses
    azimuth by >0.2° at the same instants.
  - Moon W vs independent pck00010 evaluation (<1e-9); sidereal-
    month period.
  - Libration over 60 days vs Astronomy Engine `Libration`:
    amplitude 7.92° lon / 6.85° lat in-window, max difference
    0.013°/0.027°; 2026-12-16 sub-Earth point (−7.16°, −2.63°).
  - Wiring pins (no GMST basis, no Moon sync lock, triad branch,
    panel copy, allocation-free form).
- Updated pins: polish12/13 sync count 23→22 (Moon exception),
  polish13 Earth phase + Moon W table entry, polish14 constant-
  pole list (Earth removed — it is the CIP now), Nereid triad pins
  generalised to `_mid2`.
- Full suite: `node --test tests/*.test.mjs` = **1335/1335 pass**
  (1329 base + 6 new), run before and after.

## Honest limits

- Headless only: no device fps/survival claimed. Added per-frame
  work is one cached Earth frame evaluation (~15 trig) shared by
  pole/W/basis plus the Moon's 13-term W; frame cost on the
  owner's phone is his verdict.
- Earth frame truncations, disclosed in code: nutation two largest
  terms (omitted < ~0.3″), GAST complementary terms (<0.1″)
  omitted, polar motion not modelled (~0.3″, needs IERS EOP),
  UT1−UTC not modelled (sim clock taken as UT1; ≤0.9 s = 13.5″ of
  rotation if the clock is UTC — the dominant remaining term),
  GCRS/J2000 frame bias (~0.02″) ignored. All are arcsecond-class
  against the 0.15°/0.35° errors removed.
- Moon orientation is the IAU 2009 ME series, not a DE libration
  ephemeris: physical libration (~0.04° max) and PA-vs-ME frame
  offset are not modelled; agreement with Astronomy Engine's
  libration is ≤0.03° over the tested 60 days. The −1.4e-12 d²
  W term (<0.0002° over ±1000 yr) is omitted.
- Other synchronous moons still lock to the sub-parent meridian:
  their libration (e.g. Titan's, Europa's) remains unmodelled, as
  before. Makemake/Nereid poles remain disclosed placeholders.
