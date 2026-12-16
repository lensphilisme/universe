# Polish11 — irregular bodies real axes + Haumea pole (local only, no push)

Base: `fix/takeover-polish` @ f802ca7 (polish10), suite 1303/1303
before this batch. Mandate honoured: no quality cut — same
geometry segment counts, same maps, same programs. Only body
shapes/orientation and the floors that must clear them changed.

## Audit — the assigned items

### 1. Deimos / Amalthea / Proteus were spheres
All three rendered as spheres while their panels called them
irregular. Measured triaxial semi-axes `[a,b,c]` km (a = long
axis, toward the parent — all three are synchronous; c = polar),
now in the realism registry `TRIAXIAL` beside Haumea, driving the
same geometry scale (x=a, y=c, z=b) in planet and moon builders,
destination and surface sky via the borrowed geometry, and
triaxial clearance:

- Deimos `[8.04, 5.89, 5.11]` — best-fit ellipsoid to the
  stereophotoclinometry shape model (Ernst et al. 2023);
  `radiusKm` 6.2 → 6.27 (mean radius from model volume; the
  ellipsoid's own volume-equivalent radius is 6.23, inside the
  errors). Panel: 16.1 × 11.8 × 10.2 km.
- Amalthea `[125, 73, 64]` — 250 × 146 × 128 km best ellipsoidal
  approximation (Galileo imaging). Uniform catalogue colour
  remains (no complete map exists), now in the measured shape.
- Proteus `[220, 208, 202]` — NASA Neptunian satellite fact-sheet
  radii (Karkoschka 2003: 440 × 416 × 404 km). Stooke's 1994 limb
  model (424 × 390 × 396 km, 396 = rotation axis) differs in
  detail; the real body is a boxy irregular polyhedron, so the
  ellipsoid is disclosed as an approximation in the panel.

Orientation: destination/surface-sky already used the synchronous
body-fixed basis (a-axis to parent), but the observatory/sim moon
mesh spun at the generic `d*0.5`, tumbling the ellipsoid through
every orientation. The three are now yaw-locked with the a-axis
line on the parent direction every frame.

### 2. Nereid — shape unknown, nothing invented
Voyager 2 could not constrain Nereid's shape; Kepler/Spitzer/
Herschel work caps elongation at a:c ≤ 1.3:1 (Kiss et al. 2016)
with mean diameter ~340–357 km. There are no measured axes to
apply, so Nereid deliberately gets NO axes entry: the sphere at
the measured mean size stays, and the panel now says it is a
disclosed placeholder, not a measured shape. A test pins the
absence so a future batch cannot quietly invent an ellipsoid.

### 3. Makemake / Eris — near-spherical, measured as such
- Makemake: equatorial 1,434 km × polar ~1,420 km (semi-axes
  717/710, flattening ~0.01) from the 2011 occultation
  reanalysis (Brown et al. 2013, ApJL 767, L7 — projected
  elongation ≤1.02–1.06). NOT the Ortiz et al. 2012 preferred
  1,430 × 1,502 km projected ellipse, which the reanalysis found
  unjustified; the polar diameter is an upper-limit-flavoured
  fit and is labelled `~` in the panel.
- Eris: close to spherical, 2,326 ± 12 km (Sicardy et al. 2011,
  Nature 478, 493–496). Registry now states equatorial = polar =
  1,163 km explicitly — the sphere is the measured shape.

### 4. Haumea pole was tilt 0
The triaxial body and its ring sat with equator in the ecliptic.
Measured spin pole: RA 282.9°, Dec −9.7° J2000, dynamically
determined from the satellite orbits, HST-only fit (Proudfoot et
al. 2024, PSJ 5, 69) — obliquity 87.1° to its orbit, 76.8° to
the ecliptic, pole nearly in the ecliptic plane. Euler
`rotation.z` tilt alone can only tilt a pole inside the app X-Y
plane, so the observatory aligns `tiltG` +Y to the converted
pole vector (equatorial → ecliptic → app `[x, z_ecl, −y_ecl]`);
mesh spin and the equatorial ring child follow. A `SURF_SPIN`
entry (same pole, rate 8640/3.915341 h = 2206.704°/day) makes
canonical destination orientation, clearance frame and surface
sky use the same pole. Panel tilt 0 → 76.8° with the pole stated
in the fact text. Prime-meridian phase `w0=0` is a convention —
no resolved surface exists to register. The occultation ring
pole (285.1°, −10.6°; Ortiz et al. 2017) lies 2.3° (~2σ) from
the spin pole; the ring is drawn in the equatorial plane, so
that offset is a disclosed limit, not modelled.

### 5. Floors that cut through the long axis (audit finds)
- `orbitBounds` minimum orbit used mean radius: Amalthea floor
  86 km vs a=125 km, Haumea 821 vs 1,161 — the minimum orbit was
  INSIDE the body. New `maxRadiusKm` helper; floor clears the
  largest semi-axis (planets move by their equatorial excess
  only).
- Destination range floor `radiusKm*1.001` → `maxRadiusKm*1.001`.
- Moon builder never set `visRadiusFactor` (planet builder did):
  zoom/collision floor used mean radius through Amalthea's tip
  (a/R=1.50).
- Planet collision sphere used `vr`, not `visRadius` — camera
  could enter Haumea's long-axis tip (1.456× vr).
- Observer `axesM` was `[a,c,a]`: z radius overstated by a/b
  (Haumea +36%, Amalthea +71%), so `radialRadius` disagreed with
  the rendered ellipsoid. Now `[a,c,b]`, reference labelled
  "measured triaxial ellipsoid".
- Descent-visual contact datum was oblate-only; now triaxial
  `[a,c,b]` in the same frame as clearance.

## Fixes in this batch
1. `TRIAXIAL` += Deimos/Amalthea/Proteus; Deimos radius 6.27;
   moon panel dimensions (`dims`); synchronous a-axis yaw lock.
2. `AXES` += Makemake 717/710, Eris 1163/1163; Nereid explicitly
   shapeless with panel disclosure.
3. Haumea measured pole: `HAUMEA_POLE`, tiltG alignment,
   `SURF_SPIN` entry, panel tilt/fact.
4. `maxRadiusKm` + orbit/range floors; moon `visRadiusFactor`;
   planet collision `visRadius`; observer/descent triaxial datum.

## Tests
- New `tests/polish11-irregular-bodies.test.mjs` (6 tests):
  axes/volume/panel pins; Makemake/Eris/Nereid honesty pins;
  floors clear the long axis; sync yaw math; observer/descent
  [a,c,b] radii; Haumea pole conversion (β, tilt, app vector).
- Updated pin: `tests/sky-texture.test.mjs` borrowed-moon spin
  guard (block form after the yaw lock; same invariant).
- Full suite: `node --test tests/*.test.mjs` = **1309/1309 pass**
  (1303 base + 6 new).

## Honest limits
- Headless only: no device fps/survival claimed; shapes are
  geometry-scale only, no new programs or textures.
- Proteus is really a faceted polyhedron; Deimos/Amalthea
  ellipsoids smooth over real topography (only Phobos has a
  measured shape mesh). Texture longitude registration on the
  yaw-locked moons is the existing map convention, unverified
  against the prime meridian.
- Nereid remains a placeholder sphere (shape unknown); Makemake
  polar axis is an occultation upper-limit-flavoured fit and its
  pole/tilt and Eris's assumed tilt remain unmodelled (tilt 0) —
  only Haumea's pole was assigned and measured.
- Haumea ring drawn in the equatorial plane; measured ring pole
  is 2.3° off the spin pole. Prime-meridian phase conventional.
- Makemake/Eris rotation periods in the catalogue (22.48 h /
  25.9 h) were left untouched — outside this batch's scope;
  newer values (22.83 h; Eris synchronous 15.786 d) are a
  separate realism item.
