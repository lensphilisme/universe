# Polish17 — planet-position TT argument + polar motion (local only, no push)

Base: `fix/takeover-polish` @ 51d1556 (polish16), suite 1341/1341
before this batch. Mandate honoured: no quality cut — same
geometry, maps and programs; only time-scale arguments of position
evaluators and the Earth body-fixed frame changed. Per-frame cost
is bounded: polar motion adds 4 trig evaluations inside the
exact-`d`-cached `earthFrameEq`; TT conversion reuses the cached
`ttMinusClockSec`; the ephemeris leap lookup is ≤27 comparisons
inside the existing Hermite evaluation. No per-frame allocation
added (Astronomy Engine time object replaces the Date it replaces).

## The two honest limits polish16 left

1. **Planet Keplerian positions still took the UTC clock** as their
   argument (error ≤0.003° for Mercury). Auditing that path found
   it was three paths, not one:
   - Keplerian-elements fallback (`keplerPos`/`keplerAU`: dwarfs,
     Halley, Parker, measured asteroids, planets when AE is
     absent) evaluated epoch-JD-2451545.0-TDB elements at UTC —
     every body behind its TT position by mean-motion × (TT−UTC):
     Mercury 0.0033° mean, Earth 0.00079°, Ceres 0.00017° at
     TT−UTC = 69.184 s.
   - Astronomy Engine was **not** exempt (polish16 assumed it
     handled TT): handed a UTC `Date` it converts with its own
     Espenak–Meeus ΔT model, which reads **75.64 s at 2026-12-16
     vs the real ΔT 69.29 s** — a 6.5 s systematic in every
     `HelioVector` planet position (257 km of Mercury that day)
     and in the Moon `GeoVector` fallback (6.4 km).
   - The SPICE/Horizons cache (`universe-ephemeris.js`) converted
     UTC→TDB with a **fixed +69.184 s**, exact only while
     TAI−UTC = 37 s: 5 s overshoot at J2000 (Mercury 235 km, Moon
     5 km along-track), 18 s in 1980. Inside the current cache
     windows (2025–2031 SPICE, 2026-09..2027-03 moons) it happened
     to be exact, which is why nothing looked wrong.
2. **Polar motion (~0.3 arcsec) was unmodelled**: `earthFrameEq`
   returned the TIRS basis, so the drawn geographic pole was the
   CIP itself — 0.36 arcsec (~11 m at the surface) from the ITRS
   pole the texture and lat/lon register to, on 2026-12-16
   (xp = 0.0922″, yp = 0.3484″, IERS Bulletin A prediction).

## Fix

**TT argument on every position path.** Elements evaluate at
`dTT = d + ttMinusClockSec(d)/86400` in both `keplerPos` and
`keplerAU` (asteroid `L` is already back-propagated to JD 2451545.0
TDB by the importer, so the same argument is correct there).
Astronomy Engine positions go through new `astroTimeTT(d)`, an
`AstroTime.FromTerrestrialTime(dTT)` — exact TT, bypassing its ΔT
model — for `HelioVector` (8 planets) and the Moon `GeoVector`
fallback. The cache Hermite conversion now uses the exact
leap-second table (duplicated from app.js polish16, pinned
together by test; pre-1972 clock-as-UT1 with Espenak–Meeus ΔT
polynomials, matching `deltaTSec`), exported as
`UniverseEphemeris.ttMinusClockSec` for that pin.

**Polar motion — Bulletin A model, TIRS→ITRS rotation.**
`polarMotionArcsec(d)` is the IERS Bulletin A prediction formula
(Vol. XXXIX No. 046, 12 Nov 2026: annual A = 2π(MJD−61356)/365.25,
Chandler C = 2π(MJD−61356)/435, constants 0.1607/0.3712 arcsec)
plus the IERS secular mean-pole drift (+1.677/+3.460 mas/yr, 2018
update, linear fit to C01 1900–2015) so far epochs keep the right
trend. At the anchor it gives (0.1266, 0.3251) vs Bulletin A
observed (0.12414, 0.32322); on 2026-12-16 (0.0952, 0.3503) vs its
prediction table (0.0922, 0.3484) — the bulletin warns the formula
does not reproduce its table exactly. `earthFrameEq` then rotates
the TIRS basis into ITRS exactly orthonormally: CIP sits at
(xp, −yp) in ITRS coordinates (xp toward Greenwich, yp toward
90°W), so Z = normalize(−xp·X_TIRS + yp·Y_TIRS + CIP),
X = normalize(X_TIRS + xp·CIP), Y = Z×X. `poleAtDeg('earth')`,
`primeMeridianDeg('earth')` and `surfBasis('earth')` all read the
same basis, so observatory spin, canonical/destination orientation
and surface sky stay in one frame — now the geographic one.
Earth's panel fact teaches the wobble (0.36 arcsec, 11 m, annual +
435-day Chandler).

## Tests

- New `tests/polish17-planet-tt-polar-motion.test.mjs` (6 tests),
  executing production functions extracted from app.js and the real
  `universe-ephemeris.js` module:
  - Polar-motion model vs Bulletin A anchor/prediction (<0.004″),
    magnitude 0.363″ on 2026-12-16, xp swing >0.2″ over 2026–27,
    bounded <0.8″ sampled monthly 1900–2100.
  - ITRS basis orthonormal at 4 epochs; reconstructed CIP sits at
    (xp, −yp) arcsec in ITRS coordinates (sign-flip proof); drawn
    pole–CIP separation = hypot(xp,yp); surfBasis/poleAtDeg agree.
  - Elements path equals independent propagation at dTT to 1e-12
    (Ceres + Mercury elements, 2026/1980/J2000) and differs from
    the UTC-argument position; Mercury TT shift 0.0023° that day,
    Ceres 0.00019°; keplerPos carries the same argument.
  - AE ΔT divergence pinned (75.64 s model vs 69.29 s real);
    `astroTimeTT` exact; Mercury `keplerAU` = HelioVector at exact
    TT and 257 km from the UTC-Date evaluation; Moon fallback =
    GeoVector at exact TT, 6.4 km from the Date evaluation.
  - Cache leap table agrees with app.js at 10 epochs incl.
    pre-1972; Hermite node exactness at J2000 (TT−UTC 64.184 s)
    and 1980-06-01 (51.184 s) — the old fixed offset missed those
    nodes by 5/18 km; current era still 69.184 s.
  - Wiring pins (astroTimeTT on both AE paths, no `astroDate`,
    dTT in both Kepler functions, polar motion in earthFrameEq,
    no fixed 69.184 in the cache, panel copy).
- Updated pins: polish15 CIP-polynomial test now reconstructs the
  CIP from the ITRS basis before comparing (<1″ as before) and its
  surfBasis wiring regex; ephemeris-deferred midpoint now inverts
  the leap-table TT−UTC at its 1970 epoch (~40.2 s, not 69.184 s);
  ephemeris-validation comments.
- Full suite: `node --test tests/*.test.mjs` = **1347/1347 pass**
  (1341 base + 6 new), run before and after.

## Honest limits

- Headless only: no device fps/survival claimed.
- Polar motion is a model, not an EOP feed: Bulletin A
  annual+Chandler terms anchored 2026-11-12 plus secular drift.
  Chandler amplitude/phase are excitation-driven and decorrelate
  over years, so far from the anchor the residual grows to
  ~0.1 arcsec — still well under the 0.36 arcsec offset of
  modelling none. Diurnal/semidiurnal tidal polar motion
  (~0.1 mas), the TIO locator s′ (~47 µas) and GCRS frame bias
  (~0.02 arcsec) remain unmodelled.
- Astronomy Engine's eclipse/season/Moon-phase searches still use
  its ΔT model (seconds-level timing offset in 2026); only
  positions were moved to exact TT, deliberately — feeding those
  searches a TT-built AstroTime would corrupt their UTC-date
  outputs. Its Horizon alt/az path likewise keeps AE's internal
  sidereal/ΔT handling; the sim's own surfBasis frame (UT1 +
  polar motion) is the drawn truth.
- TDB−TT periodic term (±1.7 ms) ignored everywhere, as before.
  Future TT−UTC assumes no new leap seconds (polish16 model).
- Makemake/Nereid poles remain disclosed placeholders.
