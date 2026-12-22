# deep-local-174 — aerosol multiple scattering

Stamp `2026-12-22-deep-local-174`, local only. No push, merge,
PR or live claim. Headless green is not "fixed": owner device
flight on this exact stamp governs. No fps claim.

## Audit first

172 audit found the flaw and deferred it honestly: the 171
second-order multiple-scattering term re-scattered only
through Rayleigh `br·den.x`. Aerosol `bm` — Venus ~9× br,
Titan ~18×, Mars ~100× in red — never re-scattered, so
destination shells were single-scatter dominated and the
twilight/limb fill multiple scattering provides was missing
exactly where dust/haze is the atmosphere. JS replica of the
shell integral (overhead sun/view) before the change: MS
share ≤0.6% for Venus/Titan/Mars. Alternatives audited:
Mars photometry (next), terrain virtual texture (risks the
Earth route, no first-order cue), spacecraft PBR (already
substantially present via 153/162).

## Changes

One term in the existing physical-atmosphere family
(`universe-physical-atmosphere-flight.js`, spine
`physical-atmosphere`, route pad-settle, family count stays
31, no new script/texture/uniform, TOTAL 78/69/35 unchanged):

- Diffuse field now re-scatters through total scattering:
  `sumMS += tView·albedo·(1−eSun)·√eSun·(br·den.x+bm·den.y)·ds`,
  coefficient moved into the sum; radiance term drops the
  old `·br`. Ozone, angular MS LOD, solar factor untouched.
- Replica-bounded: Earth overhead total +0.09–0.16% (171
  calibration preserved), Mars/Venus/Titan/Jupiter overhead
  +0.4–1.5%, MS share 1.0–1.6% overhead and larger at
  limb/terminator where single scatter is extinguished —
  the visual point. `bm=0` is byte-identical behaviour to
  171 (identity pinned).
- Residency byte-identical: orbit-mobile **483,439,656 B**
  within 500 MiB; pad-mobile 773,098,930 B.
- Cold entry 4,775,793 → **4,775,868 B** (+75 B), margin
  **152,439 B**, pin kept not lowered.

Licence: own code; Visualize MIT labelling adapted;
Sculta/FlightGear GPL not copied. Profiles are the existing
labelled approximate effective profiles, not retrievals.
Separation: atmosphere flight shell Simulation-only
(`sumMS171` absent from observation bundle, pinned).

Stamp bumped; worlds regenerated (`simulation.html: -9
scripts, -15 DOM`, `observation.html: -43 scripts, -5 DOM`).
Preserved: 153–173 as listed in the 173 report (components,
one state/frame/Earth/scene, residency/separation, spine,
plumes, entry, cutaway, evidence, hulls, sever, route,
Earth photo, catalogue sky, cloud shadow/self-shadow,
atmosphere MS/ozone, Moon regolith/earthshine).

## Proof (headless, narrower than device)

- New aerosol-MS tests: **3/3** (replica bounds Earth/
  destinations/bm=0 identity, shader one-family/separation,
  stamp/residency/cold).
- Targeted (160s–174 + atmosphere + separation): **166/166**.
- Full suite `node --test tests/*.test.mjs`: clean run
  **2,940/2,940 pass, exit 0** (~21 min; 2,937 at 173 + 3 new).
  No code changed after except this report.

## Compromises named

- Still a labelled second-order approximation (isotropic
  re-scatter, diffuse factor `albedo·(1−e)·√e`), not a
  precomputed LUT or Monte Carlo; aerosol phase function
  for the re-scattered field is not modelled (forward peak
  would concentrate it near the Sun).
- Overhead replica bounds the change; limb/terminator
  geometry is where the term grows and is device-verdict
  territory. Solar factor not recalibrated — if Venus/Titan
  read bright on device, that is the knob, named here.
- Ground bounce still not modelled separately.

## Files

Source: `universe-physical-atmosphere-flight.js`,
`universe-spine.js`, stamp files. Generated worlds/bundles.
Tests: new `tests/deep-local-174-aerosol-ms.test.mjs`;
171 shader pins + stamp/cold pins updated. This report:
`deep-local-174-aerosol-ms-report.md`.

## Remaining

Device gate governs (Earth orbit clean, then Earth→Moon,
visible SECO, same view, no leak, `programAudit.ok`;
specifically Earth limb/twilight unchanged, destination
shells not blown out). Nothing fixed/live until owner
flight on `2026-12-22-deep-local-174`. Next: Mars
regolith/dust photometry, true Earth-direction earthshine
feed, Basis/Gaia decisions (owner data calls).
