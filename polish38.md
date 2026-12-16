# polish38 — Observation / deep-space realism audit (local only, no push)

Base: `fix/takeover-polish` @ bb77d4e (polish37), suite 1515/1515.
Headless proof only: production data/position functions executed in
Node against published values and the in-repo Horizons caches.
Nothing here proves fps, survival, or rendering on the owner's
phone. Owner decisions untouched: Max-Q bucket, Dragon thruster
visuals, V60 proportions, gzip, dead-asset deletion, entry-shell
split. No quality cut; polish23–37 preserved (polish23 admission
gate unchanged — no new loads; the only residency change is
+0.01 MiB documented entry-shell budget for real catalogue data).

## Headline finding: the deep-space sky was in a mirrored frame

Scene axes are (x, z_ecl, −y_ecl) — the frame `elementsAU` draws
planets in. Three RA/Dec paths did not use it:

1. **`radecVec` was a reflection**, (x, sinDec, +cosDec·sinRA).
   Angular error vs true direction: Sagittarius A* **144.7°**,
   Sirius 118.9°, Kepler-186 57.1°, Proxima 54.0°, Tau Ceti 41.8°,
   TRAPPIST-1 28.5°, north celestial pole 23.4°. Every nearby star,
   exoplanet host, the Proxima marker/guide line and the galactic
   centre sat in the wrong part of the sky while panels claimed
   "real RA/Dec direction".
2. **HYG sky root rotation** was Rx(ε−90°) instead of Rx(−90°−ε):
   the whole 8,920-star catalogue + NASA Milky Way map rotated
   **46.9°** (2ε) about the equinox axis against the planets — the
   June-solstice Sun direction sat 46.9° from its own stars.
   (Surface sky uses `surfStarQuat` separately; untouched.)
3. **OpenNGC shell** used the same mirrored formula at scene
   r=11,800 — beyond the observable-edge shell (uniLy(4.65e10)=
   6,517) and the multiverse bubbles on the scale ladder.

All three now use one equatorial→ecliptic→scene conversion.
Solstice/equinox directions are exact by construction and pinned.

## Inventory (quantified, before → after)

### 1. Scale ladder honesty
- Ladder scene radii: Neptune 601, termination shock 1,880,
  heliopause 2,400, Voyager 2 ≈2,896, Voyager 1 ≈3,454 (true
  proportional 1 AU = 20 units), Oort shell 3,489–3,710 (log,
  labelled), Proxima 4,007, TRAPPIST-1 4,252, Sgr A* 4,957,
  LMC 5,153, M31 5,451, M87 5,782, Boötes Void 6,061, observable
  edge 6,517 (uniLy log scale, labelled in every panel).
- Distance readouts were already real (telemetry from keplerAU /
  Horizons vectors, never display units); light-time uses
  c = 299,792.458 km/s exactly (1 AU = 499.005 light-seconds;
  Voyager 1 one-way ≈23.93 h at 172.66 AU). Selected catalogue
  objects now also report catalogue distance + light-travel time
  instead of "distance in its panel".
- Observatory angular sizes are enlarged markers, now disclosed
  where they were not: deep-sky marker discs (Ring Nebula marker
  0.68° vs real 1.4 arcmin; M31 photo sprite 2.84° vs real ~3°×1°),
  nearby-star discs and enlarged binary separations (Alpha Cen /
  Sirius companion offsets). Simulation true-angular-size rules
  (fix3) unchanged; schematic layers still hidden instantly in sim.
- Cosmic-web filler geometry was off-ladder: extra cluster centres
  at scene r 4,300–6,200 (= 63 ly to 2.5 Gly on uniLy) and 700
  field points at r 380–880 (inside Neptune's 601 orbit radius).
  Now r 5,650–6,100 / 5,600–6,100, the shell the catalogued
  structures occupy (5,775–6,061). Laniakea panel conflated span
  with distance; now "centre ~250M ly · ~520M ly across".

### 2. Voyager 1/2 + New Horizons
- Inside the Horizons cache window (2026-10-25–2027-04-23) position
  is the cached vector (polish18 refit verified: fallback radius
  error <0.0001 AU at cache end). Outside it, the fallback held
  direction fixed: drift 0.09°/yr (V1) and 0.22°/yr (V2, latitude
  −0.21°/yr) → ~3.4 AU / ~6.7 AU position error a decade out.
  Fallback now propagates the full state vector (velAUyr from the
  cache state at the 2026-12-08 reference epoch); linear
  extrapolation vs cache end errs 0.0001 AU. Residual: solar
  gravity deceleration (~0.002 km/s over the cache) over decades.
- Panel "Velocity" was radial rate only: V2 showed 15.05 vs true
  total 15.26 km/s, V1 16.88 vs 16.92. Now total + radial labelled.
- New Horizons direction was lon 287°, lat −4°; its 2026-12-14
  Horizons state is lon 288.55°, lat +2.00° — a 6.2° / ~7 AU error.
  Refit; radius verified 66.31 AU on 2026-12-16. Its velocity
  remains radial-only (disclosed in code/proof).
- Heliosphere shells: termination shock drawn as a 94 AU sphere
  (V1 crossed 94.0 AU, V2 83.7 AU) and heliopause 120 AU (V1
  121.6, V2 ~119) — spherical approximation disclosed in both
  panels with both crossing distances; Voyagers sit outside,
  planets inside, on the true AU scale. ISM wind particles pointed
  ~102° from the real stream; now move toward ecliptic
  lon 75.59°, lat −5.14° (IBEX upstream 255.59°/+5.14°, 25.9 km/s).
  Oort shell had an undisclosed 0.82 y-flattening; now spherical.

### 3. Exoplanet systems
- **TRAPPIST-1 b radius was 0.79 R⊕** (planet d's value); archive /
  Agol et al. 2021 is 1.12 R⊕. Distance was 39.5 ly (pre-Gaia);
  Gaia parallax 12.467 pc = 40.66 ly everywhere now (scene, panels,
  voyage). Tuples now carry semi-major axis + TTV eccentricity;
  panels show a, e, and starlight flux L/a² (e: 0.65× Earth).
  TRAPPIST-1 g relabelled outer (not conservative) habitable zone.
- All 9 EXO_SYSTEMS hosts now carry mass + luminosity; planet
  panels show semi-major axis (Kepler III from period + host mass,
  labelled as derived), starlight flux, eccentricity status, and
  orbit-plane honesty (illustrative; transiting = edge-on to us).
  HZ labels quantified where marginal: Ross 128 b ~1.4× Earth
  (near inner edge), Tau Ceti e ~1.7× (likely too hot, candidate),
  Tau Ceti f ~0.27× (candidate). LHS 1140 b mass updated
  6.4 → 5.60 M⊕ (2023 reanalysis).
- **Epsilon Eridani b (e = 0.70) was drawn as a circle** at constant
  rate; its star distance really swings ~1.0–5.7 AU. Exoplanet
  orbits are now Kepler ellipses with the star at the focus and
  eccentric-anomaly motion (4 bounded Newton steps, ~30 planets;
  e=0 reduces to the old circle exactly). Display semi-major axis
  stays log-spaced illustrative, labelled.
- Textures/appearance were already honest: neutral illustrative
  albedo, no measured surface map claimed, atmospheric-evidence
  rows per planet, minimum-mass and candidate labelling intact.

### 4. Milky Way / galaxies / deep sky
- DEEP markers sat at golden-angle **schematic directions** while
  the scene claimed one universe. All 25 curated objects now carry
  J2000 RA/Dec and sit at their real catalogue direction on the
  log distance scale; panels show the coordinates.
- Milky Way disc normal was arbitrary (minimal rotation): **46.1°
  from the north galactic pole**, so the disc plane disagreed with
  the Milky Way band in the HYG sky. Disc now oriented by both the
  Sun point (→ origin, ~26,670 ly from centre) and the NGP normal
  (RA 12h51.4m, Dec +27.13°). Disc radius ratio corrected
  314/134 = 2.34 → 250/134 = 1.86 (real ~50k ly / 26,670 ly).
  Disc extent still cannot follow the log ladder (far edge beyond
  the edge shell geometrically); it fades out before cosmic view
  and the panel now says so. Spiral detail illustrative, labelled
  structural visualisation — not a photograph.
- Polish10 painted galaxy sprites verified still deleted
  (`galaxyTex` painter absent; photo-less galaxies are plain
  navigation markers, panel-labelled). Multiverse bubbles remain
  SPECULATIVE-labelled at every step; cosmic web labelled
  schematic-direction / logarithmic-distance map.

### 5. Connected travel + timelapse
- Teleport/fly from anywhere verified: Observation teleport creates
  no propulsion/fuel state, fly uses predictive intercept of the
  moving target with arrival offset on the approach side (phase
  preserved), range readout in real km, destination-moved readout.
  Mode separation re-verified: schematic layers hidden instantly
  in Simulation, Simulation never degrades to cinematic travel,
  Observation orbit hides Dragon/deorbit fields.
- **Observer transit threw under reverse timelapse**: sim duration
  went negative and `predictiveIntercept` rejected it. Negative
  duration is now valid (arrival epoch earlier; intercept equation
  unchanged), paused clock aims at the frozen target, sub-1× rates
  honoured (was max(1, speed)).
- Interstellar voyages: stale comment/panel claimed compression
  past ~75 s that the code never did; distances updated
  (TRAPPIST-1 40.66 ly, galactic centre 26,670 ly, M31 2.54M ly,
  Proxima 4.2465 ly) and the countdown is honestly uncompressed
  at the chosen fictional speed; camera does not travel during
  the countdown — now stated, not implied otherwise.
- Timelapse rates honest: 0.1×–30 d/s presets (2,592,000×),
  custom capped 1e9, per-entry profiles keep Observation warp out
  of Simulation physics; polish37 bounded frame credit unchanged.

## Fixes
- `app.js`: radecVec frame, HYG root rotation, OpenNGC shell
  radius+frame, DEEP RA/Dec data+builder+panels, Milky Way disc
  orientation/radius/panel, ISM direction, Oort sphere, cosmic-web
  filler radii, Laniakea label, escape state-vector fallback
  (`escapePosAU`), NH refit, velocity panel, TRAPPIST data/distance,
  EXO_SYSTEMS host mass/luminosity + a/flux/eccentricity panels,
  Kepler ellipse orbit drawing+motion, HZ label quantification,
  telemetry catalogue light-time, nearby-star marker disclosure,
  observer-transit sim-duration, voyage honesty.
- `universe-observation.js`: negative-duration intercept valid.
- Pin updates (documented behaviour changes): observation
  negative-duration rejection → NaN rejection; NH direction
  constants; polish31 entry-shell budget 4.42 → 4.43 MiB
  (+0.01 MiB deliberate spend on real catalogue data/code).

## Tests
- New `tests/polish38-observation.test.mjs` (12 tests) executing
  production `radecVec`/`uniLy`/`oortR`/`escapePosAU` and data
  tables vs independent equatorial→scene oracle, solstice/equinox
  directions, Horizons cache-end vectors, Agol/Gaia values, Kepler
  a/flux/periapsis, ladder monotonicity, reverse intercept, and
  mode-separation/travel pins.
- Full suite: `node --test tests/*.test.mjs` = **1527/1527 pass** (1515 base + 12 new), run after all edits.

## Sources (proof only, never in-sim)
NASA Exoplanet Archive; Agol et al. 2021 (TRAPPIST-1 radii/masses/
a/e); Gaia Collaboration parallax 12.467 pc (TRAPPIST-1); Ducrot
et al. 2020 (L = 0.000552 L☉); IBEX ISN helium upstream direction
255.59°/+5.14°, 25.9 km/s; IAU north galactic pole J2000
RA 12h51.4m Dec +27.13°; GRAVITY R0 = 8.178 kpc (26,670 ly);
JPL Horizons Voyager/New Horizons states (in-repo cache +
2026-12-14 NH state); Messier/NGC catalogue RA/Dec; Kopparapu-class
habitable-zone flux context for label quantification.

## Honest limits
- Headless only: no device fps/survival/rendering claimed. The
  frame fix rotates the whole deep-space sky relative to before —
  owner device retest is the visual judge.
- Log ladder remains a labelled map beyond ~170 AU, not a scale
  model; marker discs, exoplanet spacing/orbit planes, Milky Way
  spiral detail and cosmic-web filaments are illustrative and
  labelled as such. HYG celestial sphere (r≈11,000, camera-centred)
  is a sky background, not a ladder object.
- Exoplanet a/flux are Kepler-III derivations from period + host
  mass/luminosity (≈, host values rounded); eccentricities only
  where published (others drawn circular, labelled unconstrained).
- Voyager linear extrapolation ignores solar-gravity deceleration
  and galactic tide; NH velocity radial-only. Deep-sky distances
  are catalogue roundings (e.g. M51 23M ly within published spread).
- Voyage camera does not travel during countdown (stated in
  panel); arrival is a focus hand-off, not a flown crossing.
