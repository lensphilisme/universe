# polish34 — teaching-card truth audit

Local only. Headless proof only; no device fps or survival claim.
Sources are cited in this proof only — never inside the simulation,
which carries formulas and live numbers. Panel attribution lines
(licence credits) were deliberately retained; they are legal credit,
not teaching-card sourcing.

## Inventory audited

- Walkthrough: 32 italic-i INFO cards, 7 steps, destination notes,
  summary judgement — every card builder now executed in tests for
  Earth orbit / Moon / Mars / Manual / Jupiter × Crew Dragon /
  Dragon+service module / Orion+ESM.
- app.js panels/readouts: 8 planets, 5 dwarf planets, 24 catalogue
  moons, spacecraft catalogue, events, exoplanet catalogue +
  10 visitable systems (incl. TRAPPIST-1's 7), deep-sky catalogue,
  17 nearby stars, destinations, SURF surface facts/distances,
  side panels per mode, telemetry panel, orbit readout, launch HUD
  and cockpit readouts, cue banner, return-lab preview/status,
  fuel-plan warnings.
- Modules: universe-cues, universe-missions, universe-cockpit
  (jump calculator h=v²/(2g), airtime=2v/g — correct; g markers
  labelled conservative warnings, not medical limits),
  universe-human, universe-dragon-return, universe-return-preview,
  universe-transit, universe-observation, universe-integration,
  universe-physics/sim/core/retarget formula strings (vis-viva,
  Tsiolkovsky, Kepler, escape — correct), universe-falcon/heavy/
  flame plume and lift copy vs polish29, universe-env wind/
  atmosphere/eclipse/libration/phase copy vs polish25/28,
  terrain/DEM source lines vs polish30, universe-realism registry
  and orbit maths, universe-vehicles spacecraft parameters.

Verified correct and left alone, among others: Moon departure
3,132 m/s and escape 3,226 m/s from 200 km (vis-viva), circular
speeds/periods, LC-39A rotation ≈408 m/s, plane-change
Δv=2v·sin(Δi/2), rocket-equation examples and the two-regime
minimum-declaration solve, polish26/27 flown totals (~3,870 m/s
round trip, Reserve 30, 178×204 / 180×203 km, 32,000 kg declared
unliftable), shield capacities 300/790 MJ/m², drogue/main windows
5,486 m/160 m/s and 1,829 m/55 m/s, Mars ~5,350 m/s ideal /
~49,100 kg Crew Dragon declaration with life-support/radiation/
power and Mars-return limits already stated.

## Errors found, by class, and fixes

### A. Destination/spacecraft hardcoding (headline)

1. Every registry body app.js offers as a destination (Jupiter,
   Venus, …) fell back to the Earth-orbit card: arrival title,
   note and summary said "Earth orbit — no departure burn needed".
   Now `destinationFor()` gives each body its own name/title/note,
   states plainly that capture guidance, return guidance, life
   support, radiation and power are not modelled/proven for it,
   and the summary warns instead of reading "enough".
2. Walkthrough departure pricing only covered Moon/Mars; it now
   mirrors app.js `lcFuelPlan` exactly (Moon vis-viva; every other
   destination Earth escape from the proven 200 km parking orbit,
   labelled a lower bound, capture not included).
3. Crew-Dragon-only numbers (Isp 300 s, four 400 N Draco, proven
   27,000/27,500 kg declarations) were shown for every spacecraft.
   Fuel/spacecraft/destination/shield/reserve cards and the summary
   now carry the selected spacecraft's live dry floor/Isp/engine/
   thrust and gate proven-setting language to Crew Dragon, stating
   it does not transfer to Dragon+SM or Orion+ESM.
4. Departure Δv is priced at the proven 200 km parking orbit while
   the target-altitude control ranges far beyond it; cards, summary
   and the app fuel panel now say so whenever the chosen target
   differs. Pitch card speed is live at the chosen target altitude.
5. Spacecraft card taught burn time as Δv/a (initial-acceleration
   approximation presented as exact). Now teaches ṁ=F/(Isp·g₀),
   t=(m₀−m_f)/ṁ with live numbers, and why Δv/a overstates it.
6. Reserve judge called 31–32 t/core the "proven band" and implied
   33/29 were flown; now 30 is proven, 31–32 still orbits/lands at
   round-trip mass, 33 and 29 are labelled untested, 34–36 miss
   orbit, 28 crashes side cores.
7. Heavy lift warning assured lift up to 45 t flown — but polish27
   proved 42,030 kg flown (32,000 kg declared) cannot reach parking
   orbit. Assurance now stops at the heaviest proven recoverable
   ship, 38,030 kg flown, at Reserve 30; above it warns.
8. propStatus called every spacecraft "provisional Draco
   configuration"; it now names the selected spacecraft's engine.
   Launch side panel/legend/button were Falcon-9-only although
   Heavy is selectable; titles now cover both and the published
   figures are labelled Falcon 9 figures.

### B. Stale or wrong panel constants

9. Moon counts: Jupiter 95→115, Saturn 274→293, Uranus 28→29
   (IAU-recognised, Dec 2026). Catalogue claimed "27 major moons"
   but holds 24 — now wired to `MOONS.length`.
10. Eris gravity 0.67→0.82 m/s² and Ceres 0.27→0.28 m/s²
    (μ/r² from the production registry, pinned in tests).
11. Sun diameter 1.3927M→1.3914M km; realism registry Sun radius
    696,000→695,700 km with derived orbit bounds (5R/1.5R/10R).
12. Planet grid "Distance from Sun" showed semi-major axis —
    relabelled "Semi-major axis (mean orbit size, not today's
    distance)".
13. Miranda distance 129,390 km was Kepler-inconsistent with its
    1.4135 d period (−0.52%); 129,900 km in both catalogues,
    Kepler consistency pinned (<0.2%).
14. TRAPPIST-1 habitable zone marked d/e/f; corrected to e/f/g
    conservative, d inner-edge/optimistic only.
15. Proxima b/d radii presented as measured; both are radial-
    velocity planets — now "— (not transiting; model estimate …)".
    Catalogue exoplanet grid now shows the Mass row it already had.
16. Parker Solar Probe closest approach now says 6.1 million km
    *above the Sun's surface*. Triton pressure 0.0014 bar was
    100× too high → 14 microbar (1.4 Pa). Pluto sunlight "as well
    as a full Moon" was wrong by orders of magnitude → ~1,600×
    dimmer than Earth noon, far brighter than full moonlight.
    Mercury sunlight paired mean-distance disc with perihelion
    11× → mean ~6.7×, 11× at perihelion. Saturn rings
    "280,000 km wide" → spanning 280,000 km across. Olympus Mons
    "nearly three times Everest" → about two and a half times.
    Enceladus "good jump would take minutes" → 3 m/s jump airborne
    about a minute (g=0.113 m/s²). M87* distance 55→53.5 Mly to
    match its own catalogue field.
17. Mission Control Moon-phase text described the synodic fallback
    as the method; now states phase angle is computed for the sim
    date with synodic only as fallback. ISS "~16 orbits/day" →
    about 15–16 (1,440/92.9≈15.5).

### C. Live-readout honesty

18. Telemetry ISS fallback showed constant 408 km/7.66 km/s
    unlabelled → "nominal — no TLE loaded"; Hubble 535 km labelled
    model orbit, not live. Selected-object telemetry left dwarfs/
    deep/exo/star selections at "tap a body" → honest catalogue
    state; Sun "1 AU region" → live AU value.
19. Orbit readout mixed altitude-above-target with parent-orbit
    speed/period/gravity unlabelled for rendezvous craft; every
    quantity is now labelled (above target / parent-orbit speed /
    circular speed, period, g in m/s²).
20. Transit entry readout froze speed/load/heating below 12 km
    while altitude kept falling → labelled controlled visual
    descent, not ballistic dynamics; local gravity now prints
    m/s² and g at 3 significant figures (0.01 g hid Enceladus).
21. Return-preview duration could print "1m 60s" (119.6 s) →
    rounds total seconds first. Cue window altitudes printed
    5,486.4-style truncations inconsistently → rounded metres.
    Launch/return clocks past an hour printed T+75:00 → h:mm:ss.
    Light-time abbreviations ls/lm/lh/ld spelled out. Inclination
    card printed chosen 28.6084° as "29°" → one decimal.
    Chute card now states the model windows. Wind card blank-safe.

## Tests

New `tests/polish34-teaching-truth.test.mjs` (12 tests) executes
the production walkthrough builders (new pure core export;
DOM build unchanged in browser) for 5 destination classes ×
3 spacecraft, pinning departure/rocket-equation/burn-time/orbit
numbers against independent vis-viva, escape, Tsiolkovsky and
Kepler computation in the test; executes Heavy liftWarning,
realism orbitState, return-preview formatting and the cue engine;
pins registry constants and corrected catalogue values.
Two pre-existing walkthrough-ui regex pins encoded the old
hardcoded Draco text and old summary internals; updated to the
dynamic production structure (the behaviour they guarded —
formulas with live numbers, destination-aware summary — is now
also executed, not just matched). One polish21 audit pin encoded
Miranda's old catalogue distance in its circle baseline
(735 km); with the corrected 129,900 km the baseline is 570 km
and the Kepler fallback still beats it — pin updated.

Full suite: 1478/1478 (1466 before + 12 new).

## Sources (proof only)

- Jupiter 115 moons, NASA (updated 2026-11-20):
  https://science.nasa.gov/jupiter/jupiter-moons
- Saturn 293 confirmed moons as of Aug/Jun 2026, NASA APOD
  2026-08-11: https://science.nasa.gov/image-article/apod/apod-2026-august-11-six-moons-of-saturn
  and IAU MPC 2026 confirmations:
  https://www.iau.org/IAU/News/Ann2026/MPC-New-Moons-Saturn-Jupiter.aspx
- Uranus 29th moon S/2025 U1, NASA Webb, 2025-08-19:
  https://science.nasa.gov/blogs/webb/2025/08/19/new-moon-discovered-orbiting-uranus-using-nasas-webb-telescope
- Miranda semi-major axis/period, NASA NSSDC Uranian satellite
  fact sheet: https://nssdc.gsfc.nasa.gov/planetary/factsheet/uraniansatfact.html
- Triton surface pressure 14 microbar / 1.4 Pa:
  https://pds-rings.seti.org/voyager/neptune/ and
  https://www.eso.org/public/australia/news/eso1015/
- Eris/Ceres gravity derived from production μ and radius
  (g=μ/r²) and pinned in tests; Sun radius 695,700 km is the IAU
  nominal solar radius already used by physics/env/sim (polish28).
- TRAPPIST-1 conservative habitable zone e/f/g: Kopparapu et al.
  boundaries; Gillon et al. 2017 system discovery.
- Proxima b radius is a model estimate, not a measurement:
  Bixel & Apai 2017, https://arxiv.org/pdf/1702.02542

## Honest limits

- Headless only: card builders, maths and copy are proven;
  rendering, device fps/memory and whether the owner's phone
  received/survived the build remain the owner's device verdict.
- Catalogue values (moon counts, exoplanet parameters, spacecraft
  status) are dated snapshots and will drift again; counts that
  can be wired live now are.
- Extra destinations (Jupiter-class) remain warn-and-allow with
  escape pricing only — no capture/return/life-support capability
  is claimed or built; the full destinations list stays deferred
  per owner direction.
- Departure pricing remains the proven-200 km lower bound; it is
  now labelled as such rather than repriced per target altitude,
  because flown totals are only proven from that parking orbit.
- Suspects left unchanged for lack of a decisive source in this
  pass: Juno/MAVEN current status detail, Hubble's present-day
  decaying altitude (now labelled model orbit), Iapetus ridge and
  Verona Rupes heights, Europa ocean/ice-shell estimates (already
  estimate-worded), event ZHR/eclipse superlatives spot-checked
  only.
