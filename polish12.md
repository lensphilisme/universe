# Polish12 — Makemake/Eris rotation + spin-axis audit, all bodies (local only, no push)

Base: `fix/takeover-polish` @ 27e0765 (polish11), suite 1309/1309
before this batch. Mandate honoured: no quality cut — same geometry,
maps and programs; only spin periods, pole directions and the panels
that state them changed. Moon-spin temps are module-level and reused,
so the per-frame basis build allocates nothing.

## Assigned items

### 1. Makemake — period updated, pole honestly unmeasured
- Rotation 22.48 h → **22.8266 h**, the double-peaked light-curve
  solution (Hromakina et al. 2019, A&A 625, A46). The 11.4133 h
  single-peak alias is not excluded (TESS/Gaia could not confirm the
  double-peak asymmetry), so the panel states both.
- Pole: never measured. If the axis aligns with MK2's orbit (the
  standard assumption), ecliptic inclination is 63–87° (46–78° to
  Makemake's orbit) with a prograde/retrograde mirror ambiguity
  (Parker et al. 2016, ApJL 825, L9; MK2 period 18.023 d, near
  edge-on). There is no RA/Dec solution to apply, so — exactly like
  Nereid's placeholder sphere — the drawn axis is a **disclosed
  ecliptic-north placeholder** (RA 270°, Dec 66.5607°), labelled as
  such in the panel with the real constraint stated. No pole invented.
- `SURF_SPIN` entry added (rate 8640/22.8266 = 378.5058°/day, w0
  conventional): destination canonical orientation and surface sky
  previously fell back to the celestial pole at rate 0.

### 2. Eris — synchronous rotation, assumed pole from Dysnomia
- Rotation 25.9 h → **15.785899 d, tidally locked to Dysnomia**
  (Szakáts et al. 2023, A&A 669, L3; independently Bernstein et al.
  2023, PSJ — light-curve period 15.771 ± 0.008 d, consistent with
  Dysnomia's orbit). Double-synchronous, like Pluto–Charon.
- Pole assumed aligned with Dysnomia's orbit pole, **RA 36.17°,
  Dec 44.51°** (Holler et al. 2021, Icarus 355, 114130): obliquity
  78.29° to Eris's orbit, 61.59° to the ecliptic. Panel tilt 0 →
  ≈78.3° labelled assumed. `SURF_SPIN` rate 360/15.785899 =
  22.8052°/day; w0 conventional (Dysnomia is not in the scene, so the
  locked face cannot be registered).

## Audit — spin axes of all bodies (finds fixed)

One pole table now serves every view: `SPIN_POLE` (Sun, 8 planets,
5 dwarfs) and `MOON_POLE` (23 moons) at the top of app.js, read by
the observatory spin groups, `SURF_SPIN` (destination canonical +
surface sky, by reference so they cannot drift) and `skyPoleApp`.

1. **Every planet/dwarf pole azimuth was wrong.** Only Haumea used
   its pole vector; the rest used Euler `rotation.z = tilt`, which
   confines the pole to the app X-Y plane (Earth's pole ~33° from
   truth, Saturn's ring plane likewise). Each body now has a
   `spinG` subgroup inside `tiltG` aligned to the IAU pole vector
   (equatorial → ecliptic → app `[x, z_ecl, −y_ecl]`); rings/clouds
   stay equatorial children, moon holders stay in unrotated `tiltG`
   so moon positions are untouched.
2. **Mercury spun 3× too slowly.** Catalogue `rotH` was 4222.6 h —
   the 176-day *solar* day — while `SURF_SPIN` used the sidereal
   58.65 d. Now `rotH` 1407.51 h, panel states both days.
3. **The Sun** spun at `d*0.09` rad/day (69.8 d) about ecliptic
   north, in both the observatory and `canonicalBodyOrientation`.
   Now a pole-aligned group (IAU pole, 7.25° to ecliptic) at the
   Carrington sidereal rate 14.1844°/day (25.38 d), and canonical
   orientation uses the `SURF_SPIN` basis.
4. **All moons** spun at a generic `d*0.5` rad/day (12.57 d) about
   ecliptic north: synchronous faces tumbled past their parents and
   poles sat up to ~98° wrong (Uranian moons). The 23 synchronous
   moons now build the same body-fixed basis canonical/surface-sky
   use — Z = true pole, X = sub-parent meridian (same face to the
   parent; triaxial long axis on the parent line, generalising the
   polish11 yaw lock), Y = Z×X — from the live mesh position.
5. **Nereid was listed synchronous** in `SURF_SPIN`. It spins in
   **11.594 h** (Kiss et al. 2016, Kepler), pole unknown: now a
   rate entry about Neptune's pole as a disclosed placeholder, in
   observatory, destination and sky alike. Moon panels gained a
   Rotation row stating synchronous vs Nereid's exception.
6. **Amalthea had no pole entry** and fell back to Jupiter's; IAU
   pole (268.05°, 64.49°) added.
7. **Diagnostics/physics followed the old model.** `skySubPoint` /
   `skyPoleApp` re-derived the tilt-magnitude model; they now read
   the canonical basis / pole tables. Physics `omega` was supplied
   only for planets/Titan/Pluto; now every `SURF_SPIN` body
   (sync moons, Makemake, Eris, Nereid included).

Checked and left as documented conventions, not errors:
- Neptune's IAU longitude rate (541.1397757°/day) implies 15.966 h
  vs the 16.11 h magnetic period; Saturn's IAU/Voyager 10.656 h vs
  ring-seismology interior 10.56 h (Mankovich et al. 2019); Uranus
  17.24 h vs the 2025 auroral refinement 17.247864 h (Lamy et al.
  2025). The IAU W systems are kept so map longitudes stay
  registered; catalogue periods state the physical values. A test
  pins the Neptune offset as the one documented disagreement.
- Retrograde bodies (Venus, Uranus, Pluto, Triton) keep IAU north
  poles with negative rates — angular velocity opposite the pole,
  as the convention requires. Panel tilts are obliquities to orbit,
  except Haumea/Eris/Makemake, now labelled with their reference
  plane.
- Measured radar asteroids (Kleopatra, Toutatis, Itokawa, Psyche),
  Halley's coma sphere and exoplanet neutral spheres carry no spin
  model: their shape/catalogue files give no pole or phase, and
  Toutatis tumbles — rotating them about an invented axis would be
  a fake. Disclosed here, unchanged.

## Tests
- New `tests/polish12-spin-axes.test.mjs` (7 tests): Makemake
  period/alias/placeholder honesty; Eris synchronous period +
  assumed pole + ecliptic tilt; pole/SURF_SPIN coverage of all
  14 + 24 bodies, Nereid non-synchronous, Amalthea pole; known
  ecliptic tilts from the pole vectors; catalogue-vs-rate agreement
  with Neptune the pinned exception; Mercury sidereal fix;
  observatory/canonical/diagnostic wiring, generic spins gone.
- Updated pins: polish11 sync-triaxial (basis form, same invariant
  strengthened) and Haumea pole (SPIN_POLE form); sky-texture IAU
  bases (pole values in SPIN_POLE, SURF_SPIN by reference).
- Full suite: `node --test tests/*.test.mjs` = **1316/1316 pass** (1309 base + 7 new).

## Honest limits
- Headless only: no device fps/survival claimed. Observatory prime-
  meridian phase is still the `rotation.y` convention (pole and rate
  now true; phase not registered to W0 — destination/surface-sky
  canonical orientation is the registered one).
- Makemake's axis and Nereid's pole remain disclosed placeholders;
  Eris's pole is an assumption (Dysnomia orbit pole), not a
  measurement; Makemake's period keeps its single/double-peak alias.
- Pole precession/nutation terms (IAU a0/d0 time dependence) are
  not modelled, as before; poles are J2000 values.
