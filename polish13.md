# Polish13 — prime-meridian phase / IAU W audit, all bodies (local only, no push)

Base: `fix/takeover-polish` @ 1b8d697 (polish12), suite 1316/1316
before this batch. Mandate honoured: no quality cut — same geometry,
maps and programs; only spin phase/pole values, the panels that state
them, and two surface-registration bugs changed. The per-frame spin
write is still one `rotation.y` assignment per body (plus a few `sin`
calls for Mercury/Mars/Neptune); spin triads are precomputed at build,
rover attitude reuses the module-level spin temps, no per-frame
allocation added (the old rover path allocated a `clone()` per frame).

## The headline find: the observatory face was not the canonical face

Polish12 fixed every spin *axis* and *rate*, and left this in its
honest limits: "Observatory prime-meridian phase is still the
`rotation.y` convention (pole and rate now true; phase not registered
to W0)". Quantified at 2026-12-16, the observatory/sim prime meridian
differed from the destination/surface-sky canonical prime meridian by:
Uranus 163°, Venus 162°, Ceres 159°, Mars 150°, Eris 118°, Pluto
114°, Sun 99°, Haumea 88°, Neptune 79°, Earth 75°, Nereid 24°,
Mercury 21°, Jupiter 8°, Saturn 2° (Makemake 0.2° by coincidence of
its placeholder pole). Two causes: the spin group was the minimal
`setFromUnitVectors(Y, pole)` rotation, whose azimuth about the pole
is arbitrary; and `rotation.y` was catalogue phase `d*24/rotH`, zero
at J2000, at the catalogue rate (Neptune's observatory rate was the
16.11 h magnetic period, not its IAU longitude system).

Fix, one mechanism for every non-sync body: the spin-group basis is
now the IAU triad **(Q, P, Q×P)** (`spinBasisQuat`, Q = node at
RA a0+90), and `rotation.y = W` where W comes from the new single
`primeMeridianDeg(id, d)` — also now used by `surfBasis`, so
observatory, simulation, destination canonical orientation, surface
sky and physics omega all read the same angle. Ry(W) in that triad
sends mesh +X (texture longitude 0) to `Q cos W + (P×Q) sin W`, the
canonical prime meridian exactly; a test proves column-by-column
equality with the canonical basis for all 15 triad bodies (Sun,
8 planets, 5 dwarfs, Nereid) at three epochs. Earth is
`W = GMST − 90` (prime-meridian RA is GMST, Q sits at RA 90;
W(J2000) = 190.461°). Retrograde Venus/Uranus keep negative W rates
about their north poles; Haumea/Makemake/Eris/Nereid keep w0 = 0 as a
disclosed convention — now the *same* convention in every view,
instead of a different arbitrary face per view.

## W-table audit vs WGCCRE 2015 (Archinal et al. 2018, Tables 1–3)

Verified unchanged: Sun (Carrington 84.176 + 14.1844d), Venus,
Jupiter/Saturn/Uranus (System III), Neptune W0/rate. Fixed:

1. **Pluto/Charon were the pre-2006 system.** Pole (313.02, 9.09),
   W = 236.77 − 56.3623195d is the old north-of-invariable system.
   Dwarf planets use the IAU **positive pole**: (132.993, −6.163),
   W = 302.695 + 56.3625225d, 0° = mean sub-Charon meridian
   (Charon W0 122.695, same rate; its sync frame derives the face
   from the live Pluto direction). The old pole is 177.1° from the
   positive pole, so the map was drawn upside down — Sputnik
   Planitia (site lat +20, lon 180) sat in the drawn frame's
   southern hemisphere — and the drawn ecliptic tilt was 64.4°
   against a panel claiming 122.5°. Now: ecliptic tilt 112.8°,
   obliquity to orbit 119.51° (catalogue tilt and fact updated;
   122.5° belonged to the superseded pole), catalogue rotH sign
   follows the positive-pole rate with a rotLabel stating the
   retrograde-to-orbit geometry.
2. **Mercury** W0/rate were the 2009 values (329.55, 6.1385025);
   WGCCRE 2015 MESSENGER: **329.5988 + 6.1385108d**, pole
   (281.0103, 61.4155), plus the libration series
   (+0.01067257 sin M1 − … , 88-day period) in `primeMeridianDeg`.
3. **Mars** W0 176.901 was the superseded 1997 value. WGCCRE 2015:
   **176.049863 + 350.891982443297d + 0.584542 sin(95.391654 +
   0.5042615T)** (Viking 1 fixed at 47.95137° W), i.e. W = 176.632°
   at J2000 — the old value was 0.27° off, and dropping the
   nutation term would have been 0.58° off the other way. The
   <0.0002° terms are omitted, stated in code.
4. **Ceres** paired the Dawn-final pole with the interim W0 170.65.
   Dawn final (dawn_ceres_v06): **W0 170.309, rate 952.1532635**,
   Kait crater defines 0° — a 0.341° prime-meridian shift.
5. **Neptune** gained its **−0.48 sin(357.85 + 52.316T)** term
   (W(J2000) = 249.996°, term −0.10° by late 2026).
6. **Titan's pole** was the superseded (36.41, 83.94); WGCCRE 2015
   Table 2: **(39.4827, 83.4279)**, 0.61° away. All other moon
   poles verified against Table 2 base values.

Synchronous moons (23) audited and left in the sub-parent frame:
their 0° meridian is *defined* as the mean sub-parent meridian
(Table 2 footnotes — Europa's Cilix defines 182°, Ganymede's Anat
128°, Callisto's Saga 326°, each offset so 0 faces the parent), so
deriving X from the live parent direction is the registered phase,
not an approximation of a tabulated W. The Moon likewise (mean
Earth/polar axis system). Libration about the mean is not modelled.

## Two surface-registration finds

- **Earth clouds lapped the continents.** Clouds are a child of the
  Earth mesh; their relative spin `0.55 × Earth rate + 0.4` added to
  the mesh spin, so the cloud snapshot rotated 198°/day relative to
  the surface under it. The snapshot has no epoch to register real
  weather to, so it now rides locked to the surface it was
  photographed over (`clouds.rotation.y = 0`).
- **Mars rovers hovered at fixed inertial offsets** while Mars
  rotated out from under them — a different longitude every sol, in
  both the rendered position and the physical point (which also had
  no surface-rotation velocity). Perseverance (Jezero 18.4447° N,
  77.4508° E) and Curiosity (Gale 4.6° S, 137.4° E) now ride the
  canonical Mars orientation at their real lat/lon, rendered and
  physical alike; the ~60° longitude separation is stated in
  Curiosity's panel.

Checked and left as documented conventions: Jupiter System I/II
atmospheric rates (System III kept, as IAU recommends for
registration); Saturn/Uranus/Neptune interior-period refinements
(polish12 note stands); measured radar asteroids, Halley and
exoplanet neutral spheres still carry no spin model (no pole/phase
in their data; Toutatis tumbles — polish12 disclosure stands).

## Tests
- New `tests/polish13-prime-meridian.test.mjs` (8 tests): W table vs
  WGCCRE 2015 with superseded values gone and periodic terms pinned;
  observatory triad + Ry(W) = canonical basis column-by-column for
  all 15 triad bodies × 3 epochs (independent frame math in the
  test), plus wiring pins; Earth GMST registration; Pluto/Charon
  positive pole (177.1° move, 119.51° obliquity recomputed from
  elements, Sputnik anti-Charon); Titan pole; sync-moon definition;
  clouds locked; rovers at Jezero/Gale rendered + physical.
- Updated pins: polish11/12 spin-group form (`spinBasisQuat`, same
  pole invariant), polish12 Pluto ecliptic tilt (112.82) and Sun
  phase pin, sky-texture spin pin (rotation.y = W).
- Full suite: `node --test tests/*.test.mjs` = **1324/1324 pass**
  (1316 base + 8 new), run before and after.

## Honest limits
- Headless only: no device fps/survival claimed.
- Pole nutation/precession series (α0/δ0 time dependence) remain
  unmodelled, as before: poles are J2000/base values. That is now
  the largest phase-adjacent error for some moons (e.g. Triton's
  pole precesses tens of degrees about Neptune's over ~688 yr;
  Mimas/Tethys/Europa pole nutation amplitudes are ~0.5–1.5°) —
  the sub-parent face stays registered, the drawn north is the mean
  north. W periodic terms ≥0.01° *are* modelled.
- Moon orbital phase outside the ephemeris cache is still the mean
  orbit with approximate phase (panel says so), so a sync moon's
  registered face is exact relative to its *modelled* parent
  direction, and Pluto's W face is exact relative to the stars
  while Charon's modelled position may not sit exactly over the
  prime meridian. Eris's locked face and Makemake/Haumea/Nereid
  phase remain disclosed conventions; Makemake's pole and Nereid's
  pole remain disclosed placeholders (polish12).
- Earth spin is still held while the Falcon is on the pad (launch
  site stays fixed under the vehicle, by design); canonical physics
  orientation continues, as before.
