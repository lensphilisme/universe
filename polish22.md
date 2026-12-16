# Polish22 — secular precession in the eccentric Kepler fallback (local only, no push)

Base: `fix/takeover-polish` @ 7fd2c1f (polish21), suite 1372/1372
before this batch. Mandate honoured: no quality cut — same
geometry, maps and programs; only the out-of-cache moon fallback
gained secular precession (two Rodrigues rotations per moon
outside its cache window). Headless proof only; no device
fps/survival claimed.

## What polish21 left broken

The fixed osculating ellipse has no apsidal/nodal precession, so
(a) Amalthea (node period ~144 d under Jupiter's J2) and Triton
(node period ~688 yr about Neptune's pole) audited **worse than
the old mean-longitude circle** in-window (Amalthea 917 → 2,520 km
mean, Triton 83 → 171), (b) Europa/Mimas improved on mean but
max/edge grew (edge jumps 13.4k/11.7k km — resonant periapsis
motion), (c) phase/plane degrade years–decades from the 2027
anchor, fastest close-in (Phobos apsidal ~0.42°/day class).
A linear ecliptic Ω̇/ω̇ cannot fix Amalthea: its plane precesses
about **Jupiter's pole**, so in ecliptic elements the node
oscillates (±~7°) rather than drifting. Precession must rotate
about the parent/Laplace pole.

## Fix

- Each `ECC_FALLBACK` row gains `[node rate °/day, apsidal rate
  °/day, precession axis (ecliptic unit vector)]`. Production:
  base ellipse position → rotate about the epoch orbit normal at
  the apsidal rate → rotate about the axis at the node rate.
  This is exactly equatorial-element secular motion
  (Ω_eq(t), ω_eq(t) linear) written as rotations of the polish21
  ecliptic elements, so no element changed.
- **Axis** = Laplace pole estimate: parent spin axis (IAU pole,
  sign-flipped for Uranus whose spin is opposite its IAU pole)
  blended with the solar-torque axis (ecliptic pole) weighted by
  the J2 and solar node rates. Exceptions, each disclosed below:
  Phobos and Proteus use fitted Laplace axes (cone fit of the
  orbit-normal series), Callisto uses Jupiter's pole.
- **Mean-longitude lock bookkeeping**: with
  s = sign(axis · orbit normal) (s = −1 only for Triton), M
  advances at `n − s·Ω̇ − ω̇`, so the mean longitude about the
  axis, Ω_axis + s(ω + M), advances at exactly s·n — the signed
  WGCCRE W rate, still pinned equal to SURF_SPIN in tests.
  Precession rotates node/periapsis without dragging the mean
  face; libration remains the true-vs-mean longitude rock.
  Triton's 2035 rock recentres from +0.32..+0.37° (polish21) to
  −0.02..+0.02° once its plane precesses with its spin pole.
- Panel source line now teaches the precession (Amalthea ~144 d
  plane turn, Triton ~688 yr).

## Rate derivation (fit preferred, theory cross-check)

Fitted from the in-repo cached Horizons vectors (180 d hourly):
node rate = slope of the orbit-normal azimuth about the axis
(unwrapped OLS); apsidal rate = e²-weighted rotation slope of
the eccentricity vector after de-precessing the node (iterative;
weighting stops near-zero-e instants flipping the angle — the
naive ω-angle slope aliases to ~n for Tethys/Triton, whose
osculating periapsis is a forced term rotating at the orbital
rate, and would delete the swing/rock polish21 restored).
Theory = J2 secular (parent J2, equatorial radius, a/e/i_eq:
Ω̇ = −1.5J2(Req/p)²n cos i, ω̇ = 0.75J2(Req/p)²n(5cos²i−1))
plus solar secular (Ω̇ = −0.75(n′²/n)cos I/√(1−e²),
ω̇ = 0.375(n′²/n)(5cos²I−1)/√(1−e²)). Theory rates are used
where the arc cannot support a fit: node phase over 180 d is
0.25° for Titan, 0.04° for Iapetus, half an orbit for Nereid;
ω fits with unstable half-arc slopes (Tethys, Rhea, Ariel,
Umbriel, Titania, Oberon, Triton — forced-e oscillation) fall
back to theory ω. Charon: Pluto's J2 is unmeasured and the
solar node rate is ~8e-8 °/day, so both rates are 0 (audit
already 1.8 km mean).

Fit-vs-theory disagreements are real perturbation physics, kept
as fitted and disclosed:

- **Laplace resonance (Io/Europa/Ganymede)**: periapses regress
  ϖ̇ = −0.733/−0.746/−0.131 °/day where J2+solar theory
  predicts advance (+0.129/+0.025/+0.005). Node rates also run
  ~40% faster than J2 theory (mutual torques). Published
  Galilean node periods (−7/−30/−130/−560 yr) bracket the fits
  (−5.4/−27/−113 yr; Callisto below).
- **Enceladus–Dione**: ϖ̇_fit = +0.336 °/day vs resonance
  prediction 2n_Dione − n_Enceladus = +0.338; J2 theory +0.410.
- **Callisto**: about the J2+solar blend axis the apparent node
  slope is **prograde** +0.00172 °/day — an artefact: the blend
  axis (no Ganymede mutual torque) sits 0.81° from Jupiter's
  pole, across the orbit normal (0.27° from the pole), flipping
  the apparent sign. About Jupiter's pole the fit is
  −0.00218 °/day (period −453 yr), vs J2+solar theory −0.00093
  and the published Laplace-plane period ~−560 yr; the
  difference is the omitted Ganymede torque. Jupiter-pole axis
  + fitted rate adopted (audit identical to the artefact model
  in-window, correct regression direction out of window).
- **Proteus**: J2 regression about Neptune's pole (−0.0727
  °/day) audits 83 km mean — the cache plane is nearly inertial
  because Proteus sits near its Laplace plane (free inclination
  ~0.05°, Triton torque; Brozovic et al. Laplace-plane fits).
  Cone fit of the orbit normal gives a Laplace axis 1.0° from
  Neptune's pole with Ω̇ = −0.0870 °/day (period −11.3 yr,
  J2-class magnitude), audit 20 km. Adopted.
- **Phobos**: cone fit axis is 1.57° from Mars's pole (its
  Laplace pole; orbit-normal residual rms 0.0005° vs 0.266°
  about Mars's pole), Ω̇ = −0.4390 (theory −0.4356, period
  2.25 yr), ω̇ = 0.8734 (theory 0.8711). Audit 84 → 7.6 km.
- **Uranian moons**: node fits run 2–11× J2 theory (Ariel
  −0.0309 vs −0.0128, Umbriel −0.00795 vs −0.00402, Oberon
  −0.00291 vs −0.00026; Titania apparent +0.0194 about the spin
  axis, sign-flipped by mutual-torque axis offset at free
  inclination 0.014°). Mutual perturbations dominate Uranus's
  small J2. Fitted rates kept; plane-error impact is bounded by
  2a·sin(i_axis) (Ariel ≤126 km, Titania ≤214 km, Umbriel
  ≤734 km, Oberon ≤1.8k km).
- **Titan/Iapetus/Nereid theory**: fitted node slopes
  (−0.00110, −0.00023, unstable) disagree with theory by
  ~20%/12%/— but half-arc slopes are unstable and arc phase is
  tiny; theory kept, disagreement disclosed here.

## Audit (production fallback vs held-out cache rows)

Every 24th cached row from index 12 (180 rows/moon, midpoint
anchor never audited), mean/max/edge km: polish21 fixed ellipse
→ polish22 precessing ellipse; circle = polish16 mean-longitude
circle mean (polish21 table) for scale. Rates in °/day with
source (fit/theory/zero); theory column is J2+solar.

| Moon | Ω̇ used | Ω̇ theory | ω̇ used | ω̇ theory | before mean/max/edge | after mean/max/edge | circle mean |
|---|---|---|---|---|---|---|---|
| phobos | -0.4390 (fit-cone) | -0.4356 | 0.8734 (fit) | 0.8711 | 84/209/209 | 8/13/3 | 119 |
| deimos | -0.0195 (fit) | -0.0182 | 0.0399 (fit) | 0.0363 | 10/26/9 | 8/21/15 | 12 |
| io | -0.1836 (fit) | -0.1288 | -0.5497 (fit) | 0.2575 | 1678/4170/3611 | 483/695/199 | 2704 |
| europa | -0.0359 (fit) | -0.0254 | -0.7106 (fit) | 0.0508 | 5376/13956/13419 | 659/1671/1648 | 9513 |
| ganymede | -8.73e-3 (fit) | -5.05e-3 | -0.1219 (fit) | 0.0101 | 877/2147/1848 | 705/2046/1635 | 4031 |
| callisto | -2.18e-3 (fit) | -9.25e-4 | 3.93e-3 (fit) | 1.85e-3 | 263/577/407 | 263/539/349 | 20897 |
| amalthea | -2.5057 (fit) | -2.4583 | 5.0179 (fit) | 4.9165 | 2520/3562/3580 | 81/168/175 | 917 |
| mimas | -0.9994 (fit) | -0.9802 | 2.0072 (fit) | 1.9593 | 4941/12874/11724 | 899/1624/1487 | 5648 |
| enceladus | -0.4232 (fit) | -0.4103 | 0.7587 (fit) | 0.8205 | 758/1852/1584 | 664/959/910 | 1718 |
| tethys | -0.1982 (fit) | -0.1945 | 0.3889 (theory) | 0.3889 | 855/1822/1613 | 553/792/715 | 2614 |
| dione | -0.0814 (fit) | -0.0819 | 0.1707 (fit) | 0.1637 | 436/772/550 | 431/606/386 | 1292 |
| rhea | -0.0288 (fit) | -0.0255 | 0.0509 (theory) | 0.0509 | 350/558/354 | 344/578/366 | 894 |
| titan | -1.37e-3 (theory) | -1.37e-3 | 2.96e-3 (fit) | 2.74e-3 | 171/303/250 | 154/219/202 | 54172 |
| iapetus | -2.04e-4 (theory) | -2.04e-4 | 3.87e-4 (theory) | 3.87e-4 | 5547/9727/5945 | 5541/9711/5929 | 158209 |
| miranda | -0.0554 (fit) | -0.0493 | 0.1106 (fit) | 0.0982 | 395/1039/1036 | 240/559/523 | 735 |
| ariel | -0.0309 (fit) | -0.0128 | 0.0257 (theory) | 0.0257 | 58/153/65 | 58/154/65 | 555 |
| umbriel | -7.95e-3 (fit) | -4.02e-3 | 8.04e-3 (theory) | 8.04e-3 | 279/683/210 | 279/683/210 | 1755 |
| titania | 0.0194 (fit) | -7.12e-4 | 1.42e-3 (theory) | 1.42e-3 | 776/1582/1289 | 774/1580/1278 | 1919 |
| oberon | -2.91e-3 (fit) | -2.57e-4 | 5.13e-4 (theory) | 5.13e-4 | 1325/2559/1563 | 1324/2566/1556 | 2325 |
| proteus | -0.0870 (fit-laplace-cone) | -0.0727 | 0.1636 (fit) | 0.1454 | 21/59/46 | 20/45/38 | 228 |
| triton | 1.43e-3 (fit) | 1.40e-3 | 2.46e-3 (theory) | 2.46e-3 | 171/325/284 | 115/153/150 | 83 |
| nereid | -4.06e-5 (theory) | -4.06e-5 | 8.06e-5 (theory) | 8.06e-5 | 4182/7541/7587 | 4103/7663/7713 | — |
| charon | 0 (zero) | -8.13e-8 | 0 (zero) | -2.55e-8 | 1.8/2.6/1.4 | 1.8/2.6/1.4 | 20 |

Headlines: **Amalthea 2,520 → 81 km mean, now 11× better than
the circle** (917); Europa 5,376 → 659 (edge 13,419 → 1,648);
Mimas 4,941 → 899 (edge 11,724 → 1,487); Io 1,678 → 483;
Phobos 84 → 7.6; Miranda 395 → 240; Tethys 855 → 553. No moon's
in-window mean gets worse; Ariel/Umbriel/Charon are unchanged
(periodic-term floor, below). Small regressions disclosed:
Deimos edge 9 → 15 km, Rhea max/edge 558/354 → 578/366,
Oberon max 2,559 → 2,566, Nereid max/edge 7,541/7,587 →
7,663/7,713 (theory rates; mean improves).

**Triton remains worse than the circle on in-window mean
(115 vs 83 km), justified with numbers**: precession removes
the plane error entirely (cross-track rms 3.4 km; edge
284 → 150, max 325 → 153), but the residual is osculating-
element bias, not precession. In the cache Triton's radius is
354,714–354,804 km — always above its osculating a = 354,694 km,
because the osculating eccentricity (e = 0.00017) is a forced
term whose periapsis rotates at the orbital rate, keeping the
moon near osculating apoapsis; the model mean radius is biased
−65 km and its equation-of-centre wobble (±0.021°, ~121 km)
exceeds the secular one (r swing ±45 km). The circle won only
because its catalogue distance (354,760 km ≈ arc mean radius
354,758.9 km) dodges both, while still deleting swing and rock.
Fixing Triton's mean requires mean-element (a, e) recalibration,
not precession; a uniform arc-mean-a recalibration was tested
and rejected (it worsens Callisto 263 → 437 and Ganymede
705 → 729 km — arc-mean osculating a is not the secular a where
a oscillates on periods longer than the arc). Left as the one
disclosed exception, bounded on the real ellipse.

## Extrapolation sanity (±10/±50 years)

Sampled production positions at 2027±10/±50 yr over full orbits:
radius stays inside [a(1−e), a(1+e)] for every moon (rotations
preserve r; no blow-up, all finite — pinned in tests). Node
drift over 50 yr spans Amalthea −45,760° (127 turns, period
143.7 d) and Mimas −18,252° down to Iapetus −3.7°, Nereid
−0.7°, Triton +26.2° (fitted period 688 yr, matching the
published pole-precession period), Titan −25.1°. Where fitted
and theory node drifts differ most over 50 yr (Io −3,352° vs
theory −2,351°, Europa −656° vs −464°, Titania +354° vs −13°,
Oberon −53° vs −4.7°), the fitted rate is the cache-measured
secular rate including mutual torques theory omits; plane
position error from any rate error stays bounded by
2a·sin(i_axis) as listed for the Uranian moons. Clean moons'
2075 rock stays centred (Io/Europa/Titan/Triton/Amalthea within
0.1°), confirming the lock bookkeeping decades out.

## Tests

- New `tests/polish22-secular-precession.test.mjs` (5 tests),
  executing production `moonOffsetKm`/`surfBasis` extracted from
  app.js: row shape/unit axis/lock sign/mean-motion pin;
  every rate recomputed from the cache (node-azimuth slope,
  e²-weighted eccentricity-vector fit) or J2+solar theory per
  its disclosed source; Laplace/Enceladus resonance and
  Triton/Amalthea period pins; before (rates zeroed in the
  production table) vs after audit against held-out rows for
  all 23 moons; ±10/±50 yr boundedness and 2075 rock centring;
  panel wiring.
- Pins moved legitimately: polish21 audit bounds and 2035 rock
  ranges are now the polish22 measured values (Amalthea beats
  the circle, Triton the sole disclosed exception; Phobos rock
  span threshold 150e → 60e deg — span is now 1.13° because its
  W-series forced physical libration partly cancels the optical
  rock once periapsis precesses); polish20's rate-is-last-field
  regex now reads the 7th field (precession rates/axis follow).
- Full suite: `node --test tests/*.test.mjs` = **1377/1377
  pass** (1372 base + 5 new).

## Honest limits

- Headless only: no device fps/survival claimed.
- **Periodic/resonant terms still unmodelled**: e and I
  oscillate (cache ranges: Mimas e 0.0169–0.0225, Enceladus
  0.0031–0.0063, Io 0.0035–0.0049, Titania 0.0006–0.0026,
  Iapetus 0.0278–0.0299 with I_axis 13.63–13.65°), so each moon
  keeps an in-window residual floor (the "after" means above:
  Iapetus 5.5k, Oberon 1.3k, Titania 0.77k, Ganymede 0.70k,
  Enceladus 0.66k, Europa 0.66k km) that secular precession
  cannot remove. Ariel/Umbriel barely move for this reason.
- **Degradation timescale**: rate uncertainty (half-arc slope
  spread) grows plane/periapsis phase error linearly; e.g.
  Ganymede ω̇ halves −0.122/−0.042 and Callisto ω̇ halves
  +0.0019/+0.0081 °/day imply periapsis-phase uncertainty of
  order 0.04–0.08 °/day × t for Ganymede (position impact
  ~e·a·Δϖ ≈ 2,950 km per radian — ~100 km/yr class) and
  ~0.003 °/day × t for Callisto (~700 km per decade class).
  Mean-face registration also drifts where the W series carries
  large slow periodic terms the secular orbit does not mirror
  (Mimas rock centre −12.5° by 2035, −62.9° by 2075, from its
  −44.85° sin S5 meridian term; Phobos −6.2° and Tethys +3.1°
  by 2075; Iapetus +1.9°). The rock *span* stays the real
  equation-of-centre libration; absolute registration is exact
  only near the calibration window, as polish16 disclosed for
  the spin series itself.
- Axis is fixed at its epoch direction: parent-pole precession
  (Mars ~0.01°/yr class) and Laplace-plane drift (Proteus's
  plane precesses with Triton's node) are unmodelled; impact is
  bounded by the same 2a·sin(i_axis) plane amplitude.
- Triton mean-element bias (above) and Makemake/Nereid pole
  placeholders remain disclosed, unchanged.
