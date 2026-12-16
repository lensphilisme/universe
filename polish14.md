# Polish14 — pole nutation/precession series, Triton etc. (local only, no push)

Base: `fix/takeover-polish` @ f831c49 (polish13), suite 1324/1324
before this batch. Mandate honoured: no quality cut — same geometry,
maps and programs; only pole directions (and the frames built on
them) changed. Per-frame cost is bounded trig with caller-owned
output arrays/quaternions and module-level basis temps: no per-frame
allocation added (the old `spinBasisQuat` allocated a Matrix4, three
Vector3s and a Quaternion per call; it now writes into the caller's
quaternion).

## The headline find: base coefficients were drawn as the pole

Polish12 fixed every spin axis and polish13 the prime-meridian phase,
leaving this in polish13's honest limits: "Pole nutation/precession
series (α0/δ0 time dependence) remain unmodelled: poles are
J2000/base values." Quantified against WGCCRE 2015 (Archinal et al.
2018, Tables 1–2) at 2026-12-16, the drawn north was wrong by the
series amplitude:

| body | error | body | error |
|---|---|---|---|
| Triton | **20.94°** | Phobos | 1.07° |
| Miranda | 4.26° | Neptune | 0.51° |
| Deimos | 1.81° | Proteus | 0.47° |
| Mimas | 1.60° | Europa | 0.46° |
| Moon | 1.57° | Iapetus | 0.42° (1.5°/century) |
| Tethys | 1.07° | Amalthea/Rhea | 0.36°/0.35° |

Triton's base (299.36, 41.17) is the centre of its precession cone,
not its pole: the true pole (304.38, 20.67 at 2026) precesses about
Neptune's pole on the N7 = 177.85 + 52.316T argument (~688 yr period),
staying a constant 22.66° from Neptune's pole — the geometry behind
Triton's extreme polar seasons. Its panel now says so. Miranda's
pole circles Uranus's at 4.26°; the Moon's circles the ecliptic pole
at 1.54° (Cassini state, 18.6 yr nodal period) and has moved >2°
since J2000; Mimas/Tethys pole RA swings ±13.56°/±9.66° in RA
(1.53°/1.09° on the sky) with their orbit-node precession.

Mars was the mirror-image case: its table entry (317.681, 52.886)
was the series *evaluated at J2000*, right at J2000 and drifting
0.09°/century. The table now holds the series base
(317.269202, 54.432516) and the series reproduces the old pole at
J2000 to <0.001° (test-pinned).

## Fix: one series evaluator for every view

`poleAtDeg(id, d, out)` evaluates the full WGCCRE 2015 α0/δ0 series —
linear T terms plus every published periodic term — for Mercury,
Mars (all five terms each side), Jupiter (Ja–Je), Saturn, Neptune
(+0.70 sin N / −0.51 cos N), Phobos, Deimos, Amalthea, Io, Europa,
Ganymede, Callisto, Mimas, Enceladus, Tethys, Dione, Rhea, Iapetus
(linear −3.949T/−1.143T), Miranda, Ariel, Umbriel, Titania, Oberon,
Proteus and Triton (9 RA harmonics, 7 Dec). The Moon uses the
IAU 2009 mean-Earth/polar-axis series as carried by NAIF pck00010
(WGCCRE 2015 §3 removed the closed form in favour of a libration
ephemeris; the 2009 series is the disclosed approximation).
Sun/Venus/Uranus/dwarfs/Titan/Charon have constant published poles
and stay constant; Nereid's disclosed placeholder now follows
Neptune's series pole instead of its base.

Every consumer reads the one evaluator, so no view can draw a
different north:

- `surfBasis` (destination canonical orientation, surface sky,
  physics omega via `canonicalBodyOrientation` finite difference):
  sync moons use their own series pole with the sub-parent meridian
  (the registered face, polish13), non-sync bodies take P and the
  node Q from the series pole at the epoch.
- Observatory/sim: planet/dwarf spin-group triads are rewritten per
  frame from `poleAtDeg` (Saturn's ring plane follows its equator);
  synchronous-moon frames take Z from the series pole per frame;
  Nereid's triad follows Neptune; Mars rovers ride the live Mars
  triad (the stale `spinQuat` clone is deleted).
- `skyPoleApp(target, ms)` accepted `ms` and ignored it; it now
  evaluates the series at `ms`.
- Pole copies deleted so they cannot drift: `SURF_SPIN` a0/d0
  fields, `SURF_POLE`, `SURF_MOON_POLE`. `SPIN_POLE`/`MOON_POLE`
  remain as the single base-coefficient tables, relabelled as such.

Base-coefficient corrections found while wiring the series:
Miranda/Oberon declinations were swapped (−15.08/−15.10);
Phobos/Deimos held rounded old-report bases, now the WGCCRE 2015
values (317.67071657, 52.88627266) / (316.65705808, 53.50992033);
Jupiter's base is now full precision (268.056595, 64.495303).

## Tests

- New `tests/polish14-pole-series.test.mjs` (5 tests): executes the
  production `poleAtDeg` extracted from app.js (not a copy) against
  independent WGCCRE math — Triton at five epochs plus the 20.94°
  base error, constant 22.66° Triton–Neptune pole separation and
  >15°/century pole motion; 13 series bodies at 2026 and the
  base-error table; Mars J2000 reproduction and drift; Moon pole
  1.54° from the ecliptic pole at four epochs; constant poles
  constant, Nereid = Neptune, all 38 ids finite at ±1000 yr,
  corrected bases; wiring pins for every consumer and a
  no-base-as-pole-consumer sweep.
- Updated pins: polish11/12/13 spin-group form (`poleAtDeg` triad,
  same pole invariant), SURF_SPIN without a0/d0, rover live triad,
  sky-texture Jupiter base + canonical pole source.
- Full suite: `node --test tests/*.test.mjs` = **1329/1329 pass**
  (1324 base + 5 new), run before and after.

## Honest limits

- Headless only: no device fps/survival claimed. The added per-frame
  work is ~13 triad rewrites + 24 moon pole evaluations of bounded
  trig, no allocation; frame cost on the owner's phone is his verdict.
- Earth pole motion is still not modelled: WGCCRE 2015 removed the
  Earth expressions and refers to IERS. Earth stays the GMST frame
  (prime meridian registered, polish13); its pole precession against
  J2000 is ~0.15° at 2026, nutation ~0.003°. Modelling it properly
  means an IERS CIP/GAST frame change, not a series term.
- Moon orientation is the IAU 2009 ME series, not a DE libration
  ephemeris; libration about the mean sub-Earth face remains
  unmodelled (face locked to Earth by construction, as before).
- Synchronous moons keep the sub-parent prime meridian (polish13):
  the tabulated W periodic terms (e.g. Mimas −44.85 sin S5, Triton
  +22.25 sin N7) are the inertial-frame encoding of that same
  registration and are not added on top. Outside the ephemeris cache
  the modelled parent direction is the mean orbit, so a sync face is
  exact relative to the modelled geometry, as before — Triton's
  drawn north is now the true series north either way.
- Makemake's and Nereid's poles remain disclosed placeholders;
  Haumea/Eris poles remain as measured/assumed (constant, no series
  published). Measured radar asteroids, Halley and exoplanets still
  carry no spin model.
