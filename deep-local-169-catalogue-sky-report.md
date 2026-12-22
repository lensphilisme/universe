# deep-local-169 — real catalogue sky inside Simulation

Stamp `2026-12-21-deep-local-169`, local only. No push, merge, PR
or live claim. Headless green is not "fixed": the owner's device
flight on this exact stamp governs, as with 153–168. No fps,
60 fps or device-residency claim is made anywhere in this batch.

## Choice (audit first)

Task offered catalogue sky OR terrain tile streaming. Terrain
already streams: flight quadtree with screen-space-error
refinement, admission caps, residency budgets and eviction
drain (`universe-earth-tiles-flight.js`, `universe-terrain.js`).
The sky was the honest gap, and the owner named it
(SpaceEngine-class sky, 2026-12-19):

- HYG stars + NASA Milky Way already flew in Simulation, but as
  **five fixed-size PointsMaterial magnitude bins**: twilight
  reveal stepped by bin representative magnitude, no per-star
  limiting magnitude, no atmospheric extinction by direction —
  horizon stars at the pad burned as bright and blue as zenith
  stars, and stayed that way up the climb.
- **OpenNGC nebulae/galaxies/clusters were Observation-only**
  (a log-distance chart shell, type-painted colours, fixed
  2.2 px). Simulation had no Andromeda, no Orion Nebula, no
  Magellanic Clouds at their real sky positions.
- Milky Way opacity had **two owners**: 0.10 in
  `setSkyOpacity`, 0.06 destination override.
- Residency audit counted the sky map at 2048 wide in **every**
  scenario, but `capStartupTexture` only caps constrained
  devices — desktop actually resides the authored 4096 map.
  Catalogue sky geometry was counted nowhere.

Real data was already in tree, so nothing was fabricated:
HYG v4.1 (`assets/data/stars.json`, 8,920 stars mag ≤ 6.5,
J2000 RA/Dec + B−V, CC BY-SA 4.0), OpenNGC
(`assets/data/deepsky.json`, 496 objects, RA/Dec + V-mag +
major-axis arcmin, CC BY-SA 4.0), NASA SVS 4851 Deep Star
Maps 2020 Milky Way (`assets/tex/sky/nasa-milkyway-2020.jpg`,
4096×2048, ICRF J2000, bright foreground excluded — so it
never double-counts the HYG points). No Gaia catalogue is in
tree; HYG (Hipparcos/Yale/Gliese) is the real catalogue used,
named as such. No constellation lines, labels or panels were
added in either world.

## Changes

One program family `catalogue-sky-169` (spine family
`sky-stars-sun`, route pad-render → **pad-settle**, family
count stays 31, no new script, TOTAL 78/69/35 unchanged).
Sky instances join pad-settle warmup; uniforms only in flight.

- **Stars**: one shared geometry (position, B−V Planckian
  colour × Pogson-shoulder brightness, `aSky` attributes),
  continuous PSF by magnitude (Sirius 5.2 px → mag 6.5 floor
  1.6 px at DPR 1, replacing five bins), Gaussian PSF fragment
  (no fake diffraction spikes — eye/camera dependent).
- **Deep-sky**: 487 of 496 OpenNGC objects (9 rows lack
  mag/size and are skipped, never fabricated) at true RA/Dec
  on the same shell, **true angular diameter** from major-axis
  arcmin × focal px (Andromeda 177.83′ = 51.7 px at 1000 px
  focal, grows on zoom), **surface-brightness alpha**
  μ = m + 2.5·log₁₀(area) with the star shoulder exponent
  (Andromeda μ 14.43 → alpha 0.049 faint glow; Orion μ 13.51
  → 0.069), alpha focal-invariant as real surface brightness
  is, soft-disc fragment, neutral scotopic grey — OpenNGC
  carries no colour, so no painted type tint. Twilight
  visibility magnitude μ−8: extended glow needs darker sky
  than a point of the same total magnitude.
- **Per-star limiting magnitude** in the vertex shader
  (smoothstep on each star's own mag, deep-sky on visMag):
  twilight reveals Sirius first, catalogue last, continuously.
  mLim ≥ 6.5 / space = full catalogue (faintest star not
  half-dimmed in orbit).
- **Atmospheric extinction by direction**:
  exp(−τ·airmass·airColumn), τ RGB = env scattering total
  (same τ as the 168 terminator; Mars dust τ from env),
  airmass 1/max(cos zenith, 0.04) capped 25, airColumn =
  exp(−alt/H), H 8.5 km Earth / 11.1 km Mars. Wired at
  surface (column 1), launch (true altitude — horizon stars
  redden at the pad, extinction gone by orbit), destination
  (observer zenith = view offset). Same sky climb → orbit →
  Moon; airless/orbit column 0 = no extinction.
- **Milky Way**: same measured map, same extinction patch
  with shared uniforms (`catalogue-sky-169-mw`), one opacity
  owner (0.10 space / 0.045 surface, twilight-last), 0.06
  destination override deleted.
- **Residency honesty (167 budget respected)**: catalogue sky
  geometry counted in every scenario — (8,920 + 487) × 36 B =
  **338,652 B** shared by all sky instances; desktop sky map
  counted at authored 4096 (**44,739,244 B** GPU), mobile at
  capped 2048 (11,184,812 B). Orbit-mobile
  483,101,004 → **483,439,656 B, still within 500 MiB**;
  pad-mobile 773,098,930 B (over, as before); pad-desktop
  2,135,548,666 B; orbit-desktop 856,732,712 B. Runtime
  `residencyBudget` byte-identical to audit tool, pinned.
  Deep-sky fetch (69 KB, sequenced bootLoad after stars) now
  serves both worlds; the log-distance chart shell, labels
  and photos stay Observation-only (`isSimulationEntry`
  return before the shell builder).
- **Cold entry** 4,750,484 → **4,758,593 B**, margin
  **169,714 B** — >150 KB pin kept, not lowered.
- Recorder census gains `catalogue169` counts + family.

Licence: own code; Visualize MIT labelling adapted;
Sculta/FlightGear GPL not copied. HYG/OpenNGC CC BY-SA 4.0
data already in tree with licence strings preserved; NASA
SVS imagery public. No fake sky, no random stars: catalogue
load failure still leaves a dark sky + load issue, as before.

Stamp bumped to `2026-12-21-deep-local-169`; worlds
regenerated (`simulation.html: -9 scripts, -15 DOM`,
`observation.html: -43 scripts, -5 DOM`). Same real sky in
both worlds; no Observation chart/labels in Simulation, no
constellation anything anywhere.

Preserved: 153 components, 154 one state/clock, 155 metre
frame, 156 one Earth, 157 one scene/camera, 158 residency/
separation, 159 spine/precompile, 160 plumes, 161 entry/aero,
162 cutaway, 163 evidence/guided, 164 hulls/LOD, 165 sever/
debris, 166 route proof, 167 residency/admission, 168 Earth
photo. No premade animation or decorative fire.

## Proof (headless, narrower than device)

- New catalogue-sky tests: **6/6** (data counts/licences/
  skipped rows, surface-brightness/angular-size/zoom/cap,
  PSF + extinction vs env τ, one family/GLSL balance/warmup,
  wiring/callers/one-MW/no-constellation, separation/stamp/
  residency).
- Targeted acceptance (153–169 + sky-rig/sky-owner/sky-shared/
  polish28-sky/env/catalogue-textures/memory/separation):
  **199/199**.
- Full suite `node --test tests/*.test.mjs`: clean run on
  the final tree **2,916/2,916 pass, exit 0** (~21 min
  headless; 2,910 at 168 + 6 new). First full run caught 3
  stale source pins (batch24 binIndex, batch132/batch148
  markers) — updated honestly to the 169 mechanisms and the
  suite re-run clean. No code changed after the clean run
  except this report.

## Compromises named

- **HYG, not Gaia**: 8,920 naked-eye stars mag ≤ 6.5. The
  Milky Way map carries the measured faint-star density
  below that, but there is no per-star catalogue to mag 12+
  (SpaceEngine-class depth) in tree; adding one is a data
  download + licence decision for the owner, not fabricated
  here. Proper motion / precession from J2000 to sim date is
  not applied (existing sky orientation handles Earth
  rotation; catalogue epoch stays J2000, disclosed).
- **Deep-sky discs are circular major-axis discs** with a
  soft edge: no ellipticity/position angle (not in the
  bundled OpenNGC subset), no internal structure, no colour
  (none catalogued). Clusters render as glow discs, not
  resolved member stars. Point-size hardware cap 512 device
  px clips SMC/LMC-class discs at high zoom (alpha stays
  surface-brightness true).
- **Display compression disclosed**: star brightness
  flux^0.4 shoulder (pre-existing), deep-sky alpha same
  exponent calibrated Andromeda 0.049, visMag μ−8 and PSF
  sizes are calibrated display values, not photometry.
  Extinction airmass is the 1/cos approximation capped 25,
  single τ per body class, no twinkling (scintillation is
  real at the pad but needs a time-varying model; absent,
  not faked).
- **Milky Way map 4096 desktop / 2048 mobile**: at 60° FOV
  that is ~11 / ~5.7 px per degree — under screen resolution
  on zoom; Basis/KTX2 encoding (167 encoder gap) is still
  the lever, not a bigger download. Map opacity 0.10 is a
  real-eye calibration, not measured radiance.
- **Fragment/vertex cost unmeasured**: 9,407 points, one
  draw per catalogue per sky instance (was five bin draws +
  map); headless cannot prove 60 fps. Device frame census
  governs.
- Deep-sky geometry builds when its sequenced fetch lands;
  a sky instance created before that fills in on arrival
  (same pattern as stars/map). If the fetch fails, stars +
  Milky Way still fly and the load issue is reported.

## Files

Source: `universe-env.js` (surface-brightness/PSF/extinction
math + exports), `app.js` (one-family shader, geometries,
setSkyOpacity uniforms, extinction callers, deep-sky fetch,
warmup, recorder census), `universe-spine.js` (family route/
variants), `universe-asset-conditioning.js` +
`tools/audit-residency.mjs` (sky geometry + desktop sky
counting), `universe-build.js`, `index.html`,
`tools/shell.html` (stamp). Generated: `simulation.html`,
`observation.html`, `simulation-app.js`, `observation-app.js`
(+ CSS/manifests as builder writes). Tests: new
`tests/deep-local-169-catalogue-sky.test.mjs`; stamp pins
updated across stamp-pinned tests; 167/168 budget pins and
polish31 deep-sky gate updated honestly. This report:
`deep-local-169-catalogue-sky-report.md`.

## Remaining

- **Device gate governs**: Earth orbit clean on phone +
  desktop first (fresh tab Falcon 9, 12,519 kg, reserve
  15 t, 200 km, Auto + Arm), then continuous Earth → Moon
  with visible SECO, same view, no Observation leak,
  `programAudit.ok`, recorder residency census vs ceilings,
  and specifically: night pad horizon stars reddened/dimmed
  vs zenith, extinction gone in orbit, Andromeda/Orion glow
  at true positions in dark sky, Milky Way faint not backdrop,
  no constellation lines/labels. Nothing here is fixed/live
  until the owner flight on stamp
  `2026-12-21-deep-local-169` (push only on a named owner
  window).
- Realism next steps in value order: (1) Basis-encode
  standalone Earth/clouds/night/sky (167 encoder gap);
  (2) Gaia/HYG-extended star catalogue decision (owner data/
  licence call) + deep-sky ellipticity/structure;
  (3) cloud shadows; (4) multiple-scattering/ozone in shell;
  (5) terrain virtual-texture residency. Each local, proven,
  reported; device verdict governs.
