# Polish21 — eccentric Kepler fallback for every sync moon (local only, no push)

Base: `fix/takeover-polish` @ 480f014 (polish20), suite 1367/1367
before this batch. Mandate honoured: no quality cut — same geometry,
maps and programs; only the out-of-cache moon fallback changed, from
a mean-longitude circle to the real eccentric ellipse for the 20
synchronous moons polish19/20 had not yet converted. Per-frame cost:
one Kepler solve per moon outside its cache window (the branch
Nereid/Titan/Iapetus already shared), now data-driven from one table.

## What the audit found (before)

Polish16's fallback rode a circle at the catalogue distance in the
moon's equatorial plane, phase from its W series: mean face
registered, but radius frozen, so each moon's periapsis–apoapsis
swing and the equation-of-centre speed variation behind its
libration were deleted outside the cached Horizons window
(2026-10-22..2027-04-20). Cache coverage audit: **all 22
synchronous moons have cached Horizons vectors in-repo**
(`assets/data/ephemeris/<moon>.json`, 4,321 hourly rows each,
180 d, planet-centre-relative, ecliptic J2000) — none lacked the
data to derive osculating elements the polish20 way, so none is
left on the circle. (Earth's Moon is the only scene moon without a
table row; it uses Astronomy Engine GeoVector.) Largest remaining
circle errors against the cached vectors (mean, every 24th row):
Callisto 20,897 km (e ≈ 0.0073 osculating, ~13.7k km e·a class),
Europa 9,513 (e ≈ 0.0089), Mimas 5,648 (e ≈ 0.0175), Ganymede
4,031, Io 2,704 (e ≈ 0.0046), Oberon 2,325, Titania 1,919,
Enceladus 1,718 (e ≈ 0.0039), Umbriel 1,755 (e ≈ 0.0035).

## Fix

- **One data-driven table** `ECC_FALLBACK` in app.js, replacing the
  polish19/20 if-else chain: 23 rows (22 sync moons + Nereid),
  each `[a km, e, I°, node°, ω°, M₀°, mean motion °/day]`.
  Elements are osculating from each cache midpoint state
  (JD 2461425.5 TDB = 9880.5 d TT past J2000, ecliptic J2000,
  parent+moon GM from the universe-ephemeris `MOON_MU` registry —
  one derivation for every row; polish20's Titan/Iapetus rows had
  used Saturn's GM alone, and recomputing with the moon's own GM
  included cuts Titan's audit mean 0.7k → 0.17k km, Iapetus
  5.6k → 5.5k). A test recomputes every row from the midpoint
  state and pins it to the table.
- **Mean motion = exact WGCCRE W rate magnitude** (the SURF_SPIN
  rate, pinned equal in tests) for every sync moon, so orbit mean
  longitude and steady spin stay locked and libration is the
  true-vs-mean longitude rock. M always advances around the
  orbit's own angular-momentum direction; for the negative-W
  moons (Miranda, Ariel, Umbriel, Titania, Oberon, Triton;
  I > 90°) ecliptic longitude therefore still decreases at the
  signed W rate. Nereid keeps its JPL mean period (360.133039 d).
- The polish16 circle remains only as a guard for a moon with no
  table row (none in the scene). Panel source line now teaches
  every moon's swing is in the drawn orbit (Callisto
  1.869M–1.896M km, Europa 665k–677k km named); Callisto/Europa/
  Mimas facts gained their swing/libration sentences; position
  status/source labels say "eccentric Kepler orbit", not
  "mean orbit".

## Audit (production fallback vs held-out cache rows)

Every 24th cached row from index 12 (180 rows/moon; the midpoint
anchor row is never audited), mean/max km error, old circle →
Kepler; edge = worse of the two cache-edge jumps; swing and
sub-parent longitude rock sampled over 2035 (span ≥ 2 periods).
Speed ratio periapsis/apoapsis = (1+e)/(1−e) verified per moon
(Callisto 1.0146, Europa 1.0180, Mimas 1.0353, Io 1.0093,
Enceladus 1.0079, Umbriel 1.0070, Titan 1.0593, Iapetus 1.0612).

| Moon | e | circle mean/max | Kepler mean/max | edge | swing km | rock ° |
|---|---|---|---|---|---|---|
| Phobos | 0.01483 | 119/143 | 84/209 | 209 | 9,240–9,518 | −3.47..+2.21 |
| Deimos | 0.00038 | 12/22 | 10/26 | 9 | 23,449–23,467 | +0.12..+0.21 |
| Io | 0.00462 | 2,704/3,551 | 1,678/4,170 | 3,611 | 420,086–423,987 | −0.53..+0.53 |
| Europa | 0.00893 | 9,513/13,166 | 5,376/13,956 | 13,419 | 665,329–677,314 | −1.01..+1.04 |
| Ganymede | 0.00275 | 4,031/6,016 | 877/2,147 | 1,848 | 1,067,532–1,073,428 | −0.30..+0.33 |
| Callisto | 0.00725 | 20,897/27,326 | 263/578 | 407 | 1,868,932–1,896,236 | −0.84..+0.83 |
| Amalthea | 0.00636 | 917/1,097 | 2,520/3,562 | 3,580 | 180,838–183,155 | −0.73..+0.73 |
| Mimas | 0.01750 | 5,648/7,776 | 4,941/12,875 | 11,724 | 182,751–189,261 | −14.62..−10.37 |
| Enceladus | 0.00394 | 1,718/2,359 | 758/1,852 | 1,584 | 237,475–239,351 | −0.45..+0.45 |
| Tethys | 0.00117 | 2,614/4,170 | 855/1,822 | 1,613 | 294,626–295,317 | +0.49..+0.78 |
| Dione | 0.00205 | 1,292/1,700 | 436/772 | 550 | 376,877–378,429 | −0.23..+0.24 |
| Rhea | 0.00088 | 894/1,282 | 350/558 | 354 | 526,770–527,697 | −0.11..+0.10 |
| Titan | 0.02880 | 54,172/70,606 | 171/303 | 250 | 1,186,764–1,257,138 | −3.30..+3.30 |
| Iapetus | 0.02968 | 158,209/206,377 | 5,547/9,727 | 5,945 | 3,458,235–3,669,758 | −3.14..+3.68 |
| Miranda | 0.00158 | 735/1,022 | 396/1,039 | 1,036 | 129,667–130,076 | −1.75..−0.84 |
| Ariel | 0.00045 | 555/834 | 58/153 | 65 | 190,863–191,035 | −0.01..+0.09 |
| Umbriel | 0.00348 | 1,755/2,397 | 280/683 | 140 | 265,081–266,933 | −0.48..+0.32 |
| Titania | 0.00087 | 1,919/2,655 | 776/1,582 | 1,289 | 435,919–436,679 | −0.12..+0.08 |
| Oberon | 0.00218 | 2,325/3,559 | 1,325/2,559 | 1,492 | 582,391–584,936 | −0.23..+0.27 |
| Proteus | 0.00048 | 228/351 | 21/59 | 46 | 117,593–117,707 | −0.06..+0.05 |
| Triton | 0.00017 | 83/124 | 171/325 | 284 | 354,634–354,754 | +0.32..+0.37 |
| Charon | 0.00019 | 20/29 | 1.8/2.6 | 1 | 19,591–19,598 | −0.02..+0.02 |
| Nereid | 0.74614 | — (polish19) | 4,182/7,541 | 7,587 | 1,400,332–9,631,503 | not sync |

18 of 22 sync moons improve on mean error (Callisto 79×, Titan
317×, Ariel 9.6×, Proteus 10.9×, Charon 10.7×, Umbriel 6.3×,
Ganymede 4.6× …); Phobos/Deimos/Io/Europa/Mimas improve on mean
but their max/edge errors grow (perturbations the fixed ellipse
cannot follow — Laplace-resonance forcing for Io/Europa, fast
J2 precession for Phobos/Mimas).

## Tests

- New `tests/polish21-eccentric-fallback-all-moons.test.mjs`
  (5 tests), executing production `moonOffsetKm`/`surfBasis`
  extracted from app.js: table coverage = every scene moon but
  Earth's; mean motion pinned to |SURF_SPIN W rate| per moon
  (retrograde I > 90° checked); every row recomputed from the
  cache midpoint state + `MOON_MU` GM and pinned; audit vs
  held-out rows with the table above as bounds, old circle
  recomputed in-test (better everywhere except the two disclosed
  exceptions, asserted as such); edge jumps; 2035 swing =
  a(1∓e), vis-viva speed ratio, libration rock ranges; panel/
  label wiring.
- Updated pins, legitimately moved: polish19/20 extraction slices
  now start at `var ECC_FALLBACK={` (table precedes
  `moonOffsetKm`) and their wiring regexes name table rows
  instead of the deleted if-else chain (Titan/Iapetus constants
  also moved with the parent+moon GM recompute); source-line
  regex now the all-moons wording; polish16's Rhea-on-the-circle
  pin became Rhea-on-its-ellipse (radius in swing, rock ~±0.1°
  instead of pinned 0) since no sync moon rides the circle now.
- Full suite: `node --test tests/*.test.mjs` = **1372/1372 pass**
  (1367 base + 5 new).

## Honest limits

- Headless only: no device fps/survival claimed.
- Two-body fallback: parent J2 and solar perturbations precess
  apsides/node and oscillate e/I, unmodelled, so phase/plane
  degrade over years to decades from the 2027 anchor — fastest
  for the close-in moons (Amalthea's node ~0.17°/day, Mimas
  ~0.05°/day, Phobos apsidal ~0.42°/day from the cache states),
  strongest plane torque for distant Iapetus. The fallback stays
  bounded on the real ellipse with the real swing/rock at any
  epoch, unlike the circle's frozen radius; it is not an
  ephemeris and the cache remains primary inside its window.
- **Amalthea and Triton audit worse than the old circle
  in-window** (mean 917 → 2,520 km and 83 → 171 km): Amalthea's
  equatorial circle rode its J2 nodal precession for free while
  the fixed ellipse's plane goes stale within weeks; Triton's
  e ≈ 0.00017 made the circle near-exact and its plane precesses
  around Neptune's pole. Both were converted anyway per the
  generalise-to-every-sync-moon directive — swing and rock are
  restored and errors stay ellipse-bounded — but on in-window
  position error alone the circle was better for these two.
- Rock ranges for Mimas (−14.6..−10.4°), Phobos, Tethys,
  Miranda and Triton are offset from 0 by 2035: their W-series
  periodic terms (Mimas −44.85° sin S5 etc.) drift against the
  fixed ellipse, where the circle hid the drift by construction
  (position derived from the spin). The rock *span* is the real
  equation-of-centre libration; the mean-face registration is
  exact only near the calibration window, as polish16 disclosed
  for the spin series itself. Modelling nodal precession in the
  fallback would re-pair them; not invented here.
- Makemake/Nereid poles remain disclosed placeholders.
