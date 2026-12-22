# deep-local-171 — multiple scattering + ozone atmosphere

Stamp `2026-12-21-deep-local-171`, local only. No push, merge, PR
or live claim. Headless green is not "fixed": the owner's device
flight on this exact stamp governs, as with 153–170. No fps,
60 fps or device-residency claim is made anywhere in this batch.

## Audit first

- Shell (`universe-physical-atmosphere-flight.js`) was single-
  scattering Rayleigh (phase 3/16π(1+μ²)) + Mie (HG g=0.76),
  Bruneton clear-air coefficients br=[.005802,.013558,.033100]/km,
  bm=.003996/km grey, be=.00444/km, hr=8 km, hm=1.2 km, optical-
  depth lookup table (RG channels, B free), 16/24/32 view samples
  by quality, planet shadow encoded. No ozone, no second order:
  twilight zenith and the anti-sun terminator limb were lit only
  by whatever single scattering survived the long sun path, so
  the deep-blue twilight was missing and horizon sky too dark/
  grey relative to zenith.
- 168 terminator tint and 169 star extinction both used env
  `scatteringCoefficients` tauTotal=[0.067,0.133,0.292] with no
  ozone. Pre-existing split named, not silently re-tuned: shell
  Rayleigh/Mie tau=[.052,.114,.270] (clear air) vs env turbidity-2
  tau; changing shell Mie to env values would brighten haze ~5×
  against the solar×8 calibration with no device proof. 171 makes
  the *new* coefficients one source feeding all three consumers.

## Changes

One coefficient source: `universe-env.js` `OZONE171` +
`multipleScattering171` + `msStrength171`. Shell profile reads
env (loads before atmosphere in both worlds; Node requires it;
no env ⇒ bo=0, never invented). Same shell program family
(spine `physical-atmosphere`, route pad-render → **pad-settle**,
family count stays 31, no new script, TOTAL 78/69/35 unchanged);
atmosphere mesh joins continuous-Earth `precompileObjects`
pad-settle warmup, both sides via existing sideFlip. Uniforms
only in flight. Earth-photo cache key `earth-photo-170` → `-171`
(terminator tau literal changed, same family).

- **Ozone Chappuis**: absorption at peak density
  [0.00065, 0.00188, 0.000085]/km at 680/550/440 nm, tent density
  profile peak 25 km, half-width 15 km — published Bruneton &
  Neyret 2008 / Hillaire 2020 clear-air values (~300 DU column
  implied), own code, cited here only, not in sim UI. Vertical
  tau = absorption × tent integral (15 km) =
  [0.00975, 0.0282, 0.001275]: green absorbed most, blue least.
- **Shell wiring**: ozone column integral is the third optical-
  depth component — lookup table free B channel (same 256×192
  Float texture, no new residency), reference path integrates
  tent density in the same 12 samples; `lightOpticalDepth`
  2-column contract preserved, `lightOpticalDepth171`/
  `sampleOpticalDepth171` added. Sun-path and view-path
  transmittance both include `bo·column`. Quadrature zenith
  column 14.30 of exact 15 km (−4.7%, named below); grazing
  column 175.8 km (12× vertical); above 200 km column <0.01 km.
  Other bodies: bo absent ⇒ zero, no invented ozone.
- **Multiple scattering (labelled second-order approximation,
  not a LUT)**: per view sample, diffuse sun field =
  albedo·(1−exp(−τ_sun))·sqrt(exp(−τ_sun)) — scattered once on
  the sun path, escaping at half the extinction rate — times
  view transmittance and Rayleigh density, re-scattered
  isotropically (1/4π). Albedo per channel from the profile
  itself, (br+bm)/(br+be+bo) = [0.900, 0.883, 0.986] Earth
  (ozone lowers green). Bounded ≤0.385·albedo (peak τ=ln3),
  zero on a clear sun path, decays slower than the direct beam
  (τ=3: diffuse 0.21 vs direct 0.05), planet shadow still
  kills it (τ=1e6 ⇒ 0) — terminator fill, no night glow.
  JS mirror `multipleScattering171` fail-closed on non-finite.
- **Angular LOD**: MS strength full inside 3 Earth radii of
  centre, fading to 0.35 at lunar distance (~60 radii) by eye
  distance only (`msStrength171`, uniform in `update()`);
  ozone absorption never faded. Same sky/Earth climb → orbit →
  Moon, gradual distance fade like 170 shadow strength.
- **168/169 consistency**: terminator `TAU168` and GLSL literal
  [0.067,0.133,0.292] → [0.077,0.161,0.294]; env `skyTau169`
  and direct-beam `skyTau` = tauTotal + ozone tau, pinned equal
  in tests. Mars/Titan dust taus untouched. Sunset beam green/
  red ratio drops vs pre-ozone; horizon star green extinction
  cut >40% vs 169, zenith green 0.85, orbit column 0 unchanged.
- **Modelled radiance check** (JS replica of the shader integral,
  solar×8 units, RGB): noon zenith [0.110,0.156,0.264], MS share
  1/3/6%; noon horizon MS blue 24%; sunset zenith
  [0.018,0.023,0.030], MS ~65%, ozone cuts green −21.5% vs
  no-ozone (blue −1%) — the deep-blue twilight; sunset anti-sun
  horizon blue almost all MS but tiny absolute (0.0039, Earth-
  shadow band, not a glow). Estimates from the approximation,
  not measured sky radiance.
- **Residency (167 budget byte-identical)**: no new texture —
  orbit-mobile **483,439,656 B, still within 500 MiB**;
  pad-mobile 773,098,930 B. Lookup table same size (B channel
  was already allocated). Recorder census: atmosphere report
  gains `ozone171` / `msStrength171` / `multipleScattering171`.
- **Cold entry** 4,762,149 → **4,768,180 B** (+6,031 B),
  margin **160,127 B** — >150 KB pin kept, not lowered.

Licence: own code; coefficients are published physical values
(Bruneton & Neyret 2008, Hillaire 2020) cited in this report,
no code copied; Visualize MIT labelling adapted; Sculta/
FlightGear GPL not copied. No Observation glow/leak: shell
shader file is Simulation-only (absent from observation.html/
app, pinned); env ozone constants are shared math feeding the
169 extinction both worlds already shared — no atmosphere
shell, halo or MS term renders in Observation.

Stamp bumped to `2026-12-21-deep-local-171`; worlds regenerated
(`simulation.html: -9 scripts, -15 DOM`, `observation.html:
-43 scripts, -5 DOM`).

Preserved: 153 components, 154 one state/clock, 155 metre
frame, 156 one Earth, 157 one scene/camera, 158 residency/
separation, 159 spine/precompile, 160 plumes, 161 entry/aero,
162 cutaway, 163 evidence/guided, 164 hulls/LOD, 165 sever/
debris, 166 route proof, 167 residency/admission, 168 Earth
photo, 169 catalogue sky, 170 cloud shadows. No premade
animation/decorative fire.

## Proof (headless, narrower than device)

- New atmosphere MS/ozone tests: **6/6** (one-source coefficients/
  Chappuis shape/profile wiring, ozone column zenith/grazing/
  shadow/table/orbit, MS bound/peak/terminator decay/LOD,
  terminator+extinction colour vs pre-ozone, one-family shader/
  GLSL balance/pad-settle/spine, separation/stamp/residency).
- Targeted 153–171 set: **145/145**. Sky/env/atmosphere set
  (continuous-earth, sky-rig/owner/shared, cloud-centre/far,
  earth-tiles, env, one-earth, polish28-sky, runtime-budget,
  separation augments, sky-texture, 94 perf, batch24, polish5):
  **124/124**.
- Full suite `node --test tests/*.test.mjs`: clean run on the
  final tree **2,927/2,927 pass, exit 0** (~23 min headless;
  2,921 at 170 + 6 new). Stale pins updated honestly (stamp,
  earth-photo-171 cache key, cold entry, 168/169 tau = env +
  ozone). No code changed after the clean run except this report.

## Compromises named

- **Second-order approximation, not multiple-scattering LUT**:
  one diffuse-field term with a half-rate escape factor and
  isotropic re-scatter; no ground-albedo bounce modelled
  separately, no higher-order angular structure, Mie second
  scatter folded into the Rayleigh-density term. Noon-zenith
  MS share (1–6%) is conservative vs real skies; sunset-zenith
  dominance (~65%) is the right regime. Labelled estimate.
- **Ozone profile is one tent, one column**: no latitude/season/
  DU variation, no Huggins-band UV (visible RGB only), 12-sample
  quadrature underestimates vertical column 4.7% in shell vs
  exact env tau used by terminator/extinction.
- **Shell vs env Rayleigh/Mie split stands** (clear-air vs
  turbidity-2, see audit): ozone/MS are consistent across all
  three consumers, the older coefficients are not yet one
  source; unifying them is a visual re-calibration needing
  device proof, not done silently here.
- **Fragment cost unmeasured**: per view sample +1 vec3 exp
  (sun transmittance split out) + sqrt/mults for MS, ozone
  folded into existing exps; 16 samples constrained. Headless
  cannot prove 60 fps; device frame census governs. If it
  costs, next lever is MS at half view samples, not quality cuts.
- Destination atmospheres (Mars/Venus/…) gain the MS term from
  their own profiles/albedo with bo=0 — physically the same
  approximation, equally unproven on device; Venus/Titan
  thick-haze MS share will be large and may overbrighten.

## Files

Source: `universe-env.js` (OZONE171, MS/LOD math, skyTau/
skyTau169 ozone), `universe-physical-atmosphere.js` (earth bo
from env), `universe-physical-atmosphere-flight.js` (ozone
column/table B, MS term, albedo/LOD uniforms, census),
`universe-continuous-earth.js` (terminator tau, cache key,
atmosphere in pad-settle warmup), `universe-spine.js` (family
route/variants), `universe-build.js` + `index.html` +
`tools/shell.html` + `tools/audit-residency.mjs` (stamp).
Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (+ CSS/manifests as
builder writes). Tests: new
`tests/deep-local-171-atmosphere-ms-ozone.test.mjs`; stamp/
cache-key/cold-entry pins updated across stamp-pinned tests;
168/169 tau pins updated to env+ozone. This report:
`deep-local-171-atmosphere-ms-ozone-report.md`.

## Remaining

- **Device gate governs**: Earth orbit clean on phone +
  desktop first (fresh tab Falcon 9, 12,519 kg, reserve 15 t,
  200 km, Auto + Arm), then continuous Earth → Moon with
  visible SECO, same view, no Observation leak,
  `programAudit.ok`, recorder residency census vs ceilings,
  and specifically: sunset/twilight zenith deep blue (not
  grey-green), terminator limb filled not hard black, noon
  zenith/horizon not washed out, night side no glow, limb
  from lunar distance still blue-banded. Nothing here is
  fixed/live until the owner flight on stamp
  `2026-12-21-deep-local-171` (push only on a named owner window).
- Realism next steps in value order: (1) Basis-encode
  standalone Earth/clouds/night/sky — needs an owner-accepted
  encoder (167/170 gap); (2) Gaia/HYG-extended star catalogue
  decision (owner data/licence call); (3) cloud self-shadowing/
  multi-layer deck; (4) shell/env coefficient unification with
  device-calibrated solar factor; (5) terrain virtual-texture
  residency. Each local, proven, reported; device verdict governs.
