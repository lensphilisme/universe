# deep-local-168 — Earth photorealism inside Simulation

Stamp `2026-12-21-deep-local-168`, local only. No push, merge, PR
or live claim. Headless green is not "fixed": the owner's device
flight on this exact stamp governs, as with 153–167. No fps,
60 fps or device-residency claim is made anywhere in this batch.

## Cause (audit first)

- **Atmosphere scattering already existed and was real**:
  `universe-physical-atmosphere-flight.js` integrates Rayleigh
  (phase 3/16π(1+μ²), β from profile) + Mie (Henyey-Greenstein
  g=0.76) single scattering through a spherical shell with an
  optical-depth lookup table (planet shadow encoded), sun set
  per frame from the sky/ephemeris, view samples by quality
  (16 constrained / 24 balanced / 32). 168 does not replace it;
  it wires the surface/clouds to the same sun so terminator,
  glint and night agree with the shell.
- **The Simulation Earth surface had no night side**: city
  lights (`earth_nightmap_2k.jpg`, real, in tree) rode only the
  catalogue globe, which Simulation never adopts (156). The
  one Earth (tiles/globe/far globe) went black at night.
- **Ocean glint was uniform roughness**: globe roughness 0.82,
  tiles 1.0 — land and ocean specular identical, no sun-glint
  path on water, the strongest orbital photorealism cue missing.
- **Terminator was a hard lambert edge with white light**:
  direct beam never reddened by Rayleigh/Mie extinction, so
  sunset terrain/clouds stayed noon-white until they went dark.
- **Clouds were Lambert with an emissive veil** (0x1a2028):
  grey glow over the night side, no forward-scatter silver
  lining looking sunward through cloud edges.
- **167 audit undercounted**: the night map was already loaded
  at the pad by the catalogue globe but absent from the
  standalone catalogue and every budget scenario.

## Changes

One shader family, cache key `earth-photo-168`, patched onto
tile (shared + imagery), globe, far-globe and cloud materials
in `universe-continuous-earth.js` / `universe-earth-tiles-flight.js`.
Uniforms only in flight — no program switch after pad settle;
far globe + clouds join pad-settle warmup (`precompileObjects`,
app `createEffectWarmup`), tile imagery materials created later
share the pad-compiled variant. Spine family
`earth-tiles-globe-clouds` route pad-render → pad-settle;
family count stays 31, no new script (TOTAL 78/69/35 unchanged).

- **Terminator reddening**: direct diffuse+specular multiplied
  by exp(−τ·(airmass−1)), τ RGB [0.067, 0.133, 0.292] =
  `universe-env` scatteringCoefficients tauTotal (680/550/440 nm,
  turbidity 2, pinned in tests), airmass ≈ min(1/max(μ,0.04),25),
  blended in only for μ<0.4 so noon colour is unchanged. Sunset
  (μ=0.02) tint ≈ [0.20, 0.041, 0.0009]: blue dies first.
- **Ocean glint**: GGX (α=0.14, wind-roughened estimate) +
  Schlick Fresnel (F0=0.02 water), gated by an ocean mask
  generated at attach from the real Terrarium DEM already in
  tree (`earth-global.json`, 720×361, ocean = sea-level 0 m,
  measured ocean fraction 0.6791, no bathymetry — below-sea-
  level land reads as ocean, disclosed). No download; GPU
  1,385,080 B counted in every 167 scenario. Land mask 0 ⇒
  zero glint; grazing geometry glints stronger; capped 2.5.
- **Night lights**: real `earth_nightmap_2k.jpg` (152,472 B
  file, 11,184,812 B GPU) now one shared GPU copy between
  catalogue globe (`globe:earth-night`) and Simulation Earth
  (`continuous-earth-night`), admitted above 25 km through the
  167 angular-size `textureAdmission` (far disc defers),
  gated in shader by 1−smoothstep(−0.12, 0.08, μ) — same
  twilight ramp as the catalogue env patch — warm tint,
  strength faded by projected disc size. Geographic UV is
  computed per fragment from world position, Earth centre and
  a geo-frame matrix updated in the one `pose()`, so tile-local
  imagery UVs, antimeridian and both frame poses agree; same
  Earth climb → orbit, no texture swap.
- **Clouds**: Lambert+emissive veil → MeshStandardMaterial
  (roughness 1) + photo family kind=cloud: terminator tint as
  on terrain, forward-scatter silver lining
  Henyey-Greenstein g=0.85 (droplet estimate, capped 1.2)
  weighted by coverage edge α(1−α)·4 from the real archived
  cloud alphaMap (2K shared, hires atlas assigner unchanged,
  geometry LOD by altitude unchanged, 6.5 km layer unchanged).
- **Sun/altitude wiring**: `state.setSun` feeds atmosphere +
  photo uniforms from the three existing app sun sites
  (launch sky, destination ephemeris, QA); `updateAltitude`
  sets glint/night/cloud strengths from projected disc size
  (200 km orbit: 1,939 px, full strength; lunar distance:
  33 px, glint 0.15 / night 0.3 / cloud 0.4 — distance LOD
  only, physics untouched). Residency census gains
  `photo:{nightOn,maskOn,oceanFraction,projectedPx,glintStrength}`.
- **Residency honesty (167 budget respected)**: night-2k added
  to asset-conditioning catalogue (11 → 12) and audit-tool
  standalone list; night + DEM mask counted in all scenarios.
  Orbit-mobile ceiling 470,531,112 → **483,101,004 B, still
  within 500 MiB**; pad-mobile 772,760,278 B (over, as before,
  ceiling not drawn); pad-desktop 2,101,655,582 B;
  orbit-desktop 822,839,628 B. Runtime `residencyBudget`
  byte-identical to audit tool, pinned.
- **Cold entry**: photo code (~7 KB) offset by trimming
  duplicated comment prose (continuous-earth, tiles-flight,
  and the deep-local-98 helper segment trimmed identically in
  all 24 files that carry it, segment-identity invariant
  preserved; markers kept, no behaviour change). Cold entry
  4,778,077 → **4,750,484 B**, margin **177,823 B** — better
  than 167, >150 KB pin kept, not lowered.
- Defensive attach: stub THREE without DataTexture/Matrix3
  (older test fakes) degrades photo uniforms, never breaks
  Earth attach. Idempotent patch (kind-0 re-patch bug caught
  by the new test and fixed).

Licence: own code; Visualize MIT labelling adapted;
Sculta/FlightGear GPL not copied. Textures are the real maps
already in tree (NASA Blue Marble day, archived EUMETSAT-
derived clouds, Solar System Scope night lights CC BY 4.0,
Terrarium DEM). No fake texture; placeholder 1×1 sampler is
gated off by uniform until real data binds, never drawn.

Stamp bumped to `2026-12-21-deep-local-168`; worlds
regenerated (`simulation.html: -9 scripts, -15 DOM`,
`observation.html: -43 scripts, -5 DOM`). No Observation leak:
continuous-earth/photo code absent from observation.html/app;
no glowy atmosphere added anywhere.

Preserved: 153 components, 154 one state/clock, 155 metre
frame, 156 one Earth, 157 one scene/camera, 158 residency/
separation, 159 spine/precompile, 160 plumes, 161 entry/aero,
162 cutaway, 163 evidence/guided, 164 hulls/LOD, 165 sever/
debris, 166 route proof, 167 residency/admission. No premade
animation or decorative fire.

## Proof (headless, narrower than device)

- New earth-photo tests: **7/7** (terminator/night math vs env
  tau, glint mask/geometry/caps, cloud scatter + angular LOD,
  DEM mask orientation/fraction, shader patch one-family/
  shared uniforms/GLSL balance, wiring/warmup/shared night,
  separation/stamp/residency).
- Targeted acceptance (153–168 + continuous-earth/earth-tiles/
  catalogue/memory/compressed/env/cloud/sky/separation):
  **189/189**.
- Full suite `node --test tests/*.test.mjs`: clean run on
  the final tree **2,910/2,910 pass, exit 0** (~23 min
  headless; 2,903 at 167 + 7 new). First full run caught 5
  source-pin failures (98 helper-segment identity, batch
  markers, night-queue pin) — fixed honestly (identical
  segment trim in all 24 carrier files, markers restored,
  pin updated to shared queue) and the suite re-run clean.
  No code changed after the clean run except this report.

## Compromises named

- **Single scattering only** in the shell (pre-existing): no
  multiple scattering, no ozone Chappuis absorption, view
  samples by quality tier not angular size. Terminator tint
  airmass is the 1/μ approximation capped at 25, not the
  shell's integrated optical depth.
- **Clouds are one archived snapshot layer** at 6.5 km, not
  simulation-date weather; alpha is coverage, not optical
  thickness, so silver lining is an edge-weighted estimate;
  no cloud shadows on the surface, no cloud self-shadowing,
  no volumetric deck.
- **Ocean mask is 0.5° DEM**: coastlines coarse at close
  range, below-sea-level land (Dead Sea, Death Valley) glints
  as ocean, ice/snow not separated from water, roughness one
  constant (no wind field). Glint is honest geometry on a
  coarse real mask, not a specular map.
- **Night lights 2K only**, admitted >25 km: pad night launch
  still has no city-light surface (disc not visible; catalogue
  copy resident but Simulation surface waits for admission).
  No moonlight earthshine term.
- **Fragment cost unmeasured**: per-pixel atan/asin + two
  texture samples on Earth pixels when mask/night on; headless
  cannot prove 60 fps. Strength fades far away but the branch
  still runs. Device frame census governs; if it costs, next
  lever is vertex geo-UV with seam handling, not quality cuts.
- Sun uniform has two frame sources (launch sky tangent,
  destination ephemeris absolute) matching the two pose
  inputs of the one Earth; continuity across handoff is the
  157 one-scene claim, device-proven only.
- Module-level photo uniforms: a second attach on a different
  group replaces the tile-patch uniform source; existing
  materials keep their bound uniform objects (same pattern as
  cloud atlas assigners). QA + launch share one group normally.

## Files

Source: `universe-continuous-earth.js` (photo family, mask,
night admission, setSun/pose/altitude wiring),
`universe-earth-tiles-flight.js` (tile material patch),
`app.js` (setSun sites, warmup, shared night),
`universe-asset-conditioning.js` + `tools/audit-residency.mjs`
(night catalogue, mask accounting), `universe-spine.js`
(family route), `universe-build.js`, `index.html`,
`tools/shell.html` (stamp), comment trims in
`universe-physical-atmosphere-flight.js`. Generated:
`simulation.html`, `observation.html`, `simulation-app.js`,
`observation-app.js` (+ CSS/manifests as builder writes).
Tests: new `tests/deep-local-168-earth-photo.test.mjs`;
167 residency pins updated for counted night+mask;
stamp pins updated across stamp-pinned tests. This report:
`deep-local-168-earth-photo-report.md`.

## Remaining

- **Device gate governs**: Earth orbit clean on phone +
  desktop first (fresh tab Falcon 9, 12,519 kg, reserve
  15 t, 200 km, Auto + Arm), then continuous Earth → Moon
  with visible SECO, same view, no Observation leak,
  `programAudit.ok`, recorder residency census vs ceilings,
  and specifically: terminator crossing (reddening, city
  lights fade in), ocean glint track, cloud silver lining
  sunward, night side not veiled. Nothing here is fixed/live
  until the owner flight on stamp
  `2026-12-21-deep-local-168` (push only on a named owner
  window).
- Realism next steps in value order: (1) Basis-encode
  standalone Earth/clouds/night/sky (167 encoder gap);
  (2) cloud shadows + surface-projected cloud darkening;
  (3) specular/roughness from real ocean wind or finer
  coastline mask; (4) multiple-scattering/ozone in shell;
  (5) SpaceEngine-class sky. Each local, proven, reported;
  device verdict governs.
