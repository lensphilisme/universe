# deep-local-175 — Mars regolith/dust photometry

Stamp `2026-12-22-deep-local-175`, local only. No push, merge,
PR or live claim. Headless green is not "fixed": owner device
flight on this exact stamp governs. No fps claim.

## Audit first

Mars data is real (MOLA global DEM, HiRISE Jezero site, CTX
albedo; globe map is the labelled representative CC BY map,
same source 2K→4K/8K by distance). Lighting was not: shared
planet material roughness 0.85 / metalness 0.05 (metal sheen
regolith does not have), Lambert limb darkening, zero
opposition surge — while the Moon/Mercury/regolith moons
gained Hapke-style response in 173. Mars sat between:
brighter regolith plus a dust atmosphere that dilutes both
limb flattening and the surge. Ocean glint (168 DEM-mask
already), spacecraft PBR (153/162 present), terrain VT
(route risk) audited smaller/riskier.

## Changes

Reuses the 173 `body-regolith-173` family; uniforms +
material scalars only, no new program/texture/script,
family count 31, TOTAL 78/69/35 unchanged.

- Mars: `uRegolith173=(0.45, 0.55)`, opposition B0=0.35,
  roughness 0.95, metalness 0. Limb at μ=0.1 renders ~0.42
  of centre (Lambert 0.10, Moon 0.84) — between, as a
  labelled estimate. Centre brightness preserved by the
  173 normalisation. `REGOLITH173.mars` records the values.
- Mercury gains the same roughness/metalness correction
  (its 173 regolith uniforms unchanged). Earth/giants keep
  shared planet scalars (pinned: exactly two overrides).
- Residency byte-identical: orbit-mobile **483,439,656 B**
  within 500 MiB. Cold entry 4,775,868 → **4,776,117 B**
  (+249 B), margin **152,190 B**, pin kept.

Licence: own code; Visualize MIT labelling adapted;
Sculta/FlightGear GPL not copied. Separation unchanged
(shared body family, builder assertions on regen).

Stamp bumped; worlds regenerated. Preserved: 153–174
(components, one state/frame/Earth/scene, residency/
separation, spine, plumes, entry, cutaway, evidence, hulls,
sever, route, Earth photo, catalogue sky, cloud shadows,
atmosphere MS/ozone/aerosol, Moon regolith/earthshine).

## Proof (headless, narrower than device)

- New Mars photometry tests: **3/3** (numbers between
  Lambert and Moon, wiring/data honesty/one family,
  stamp/residency/cold/separation).
- Targeted (170–175 + polish25/28): **47/47**. Long Mars
  guidance sims are covered by the full suite, not the
  targeted set.
- Full suite `node --test tests/*.test.mjs`: clean run
  **2,943/2,943 pass, exit 0** (~23 min; 2,940 at 174 + 3 new).
  No code changed after except this report.

## Compromises named

- w/strength/B0 are labelled estimates, not fitted Mars
  photometry; dust storm season variation not modelled
  (profile is clear-to-moderate opacity, as labelled).
- Globe map remains the representative CC BY map, not a
  NASA Viking/MDIM mosaic — replacing it needs an
  owner-accepted source/licence call, not a silent swap.
- Atmosphere shell + surface photometry are separate
  terms; their combined limb brightness is device-verdict.

## Files

Source: `app.js`, `universe-env.js` (REGOLITH173.mars),
stamp files. Generated worlds/bundles. Tests: new
`tests/deep-local-175-mars-photometry.test.mjs`; stamp/cold
pins updated. This report:
`deep-local-175-mars-photometry-report.md`.

## Remaining

Device gate governs (Earth orbit clean, Earth→Moon, SECO
visible, same view, no leak; Mars approach limb not
dark-rimmed, not washed). Nothing fixed/live until owner
flight on `2026-12-22-deep-local-175`. Next candidates:
true Earth-direction earthshine feed in Simulation,
spacecraft material refinement, cold-entry trim (margin
~152 KB), Basis/Gaia owner decisions.
