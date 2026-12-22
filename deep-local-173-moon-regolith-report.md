# deep-local-173 — Moon surface photorealism (regolith + earthshine)

Stamp `2026-12-22-deep-local-173`, local only. No push, merge, PR
or live claim. Headless green is not "fixed": the owner's device
flight on this exact stamp governs, as with 153–172. No fps,
60 fps or device-residency claim is made anywhere in this batch.

## Audit first

- **Data was already real; lighting was the flaw.** Moon globe:
  `moon_lroc_2k.jpg` is a downscale of the hires LRO LROC CGI
  Moon Kit source (SVS 4720), same map/grade at 2K → 4K → 8K
  tiers by distance; destination adopts the catalogue Moon
  mesh/material and streams the same source. Global DEM is
  NASA LRO LOLA GDR (`moon-global.json`, 1440×720); Apollo 11
  site is LROC NAC DTM at 2 m + 50 cm orthophoto. No download,
  no invented texture. Same Moon texture globe = surface-sky
  borrow = destination; site orthophoto is the real local
  surface at landing scale.
- **Lambert limb darkening is wrong for regolith.** The real
  full Moon is a near-flat disc; Lambert gave brightness
  ∝ μ (0.1 at μ=0.1). Only the opposition surge (B0=1.6)
  existed; no Lommel-Seeliger/H-function response, no
  earthshine (uniform ambient floor lit the night side from
  no direction, at every phase).
- **Destination hires clone dropped the body patch** (audit
  flaw): three.js `Material.clone()` does not copy
  `onBeforeCompile`/`customProgramCacheKey` (reproduced
  headless), so when the 4K/8K map landed on approach the
  close-up Moon silently lost disc terminator, eclipse
  shadow and opposition — exactly where photorealism lands.
  Fixed generically for every destination body.
- Mars/spacecraft/ocean/terrain-streaming candidates were
  smaller or riskier this batch; aerosol multiple scattering
  (172 audit gap) is the named 174 candidate.

## Changes

One program family, cache key `polish28-sky-v1` →
`body-regolith-173` (same family, spine
`destination-body-atmosphere-stars`, family count stays 31,
no new script/texture, TOTAL 78/69/35 unchanged). Uniforms
only in flight; defaults off, so atmosphere bodies, rings
and the Earth cloud deck sharing Earth uniforms are
byte-identical in behaviour.

- **Hapke-style regolith** (`uRegolith173` = w, strength):
  correction to Lambert diffuse
  `r=(w/4)·μ0/(μ0+μ)·H(μ0)H(μ)`, `H(x)=(1+2x)/(1+2x√(1−w))`,
  normalised to 1 at μ0=μ=1 so disc-centre brightness and
  exposure calibration are preserved. Full-Moon limb at
  μ=0.1 now renders at ~0.84 of centre (Lambert 0.10);
  quarter terminator region ~1.67× Lambert, still →0 at the
  terminator (finite-disc softening unchanged). Opposition
  shadow-hiding stays the separate existing term; isotropic
  scatterers P(g)=1 assumed. Moon w=0.30 strength 1,
  Mercury 0.25/0.85, regolith moons 0.35/0.7, Titan 0
  (haze). Diffuse only; specular/indirect untouched.
  JS mirror `hapkeFactor173`, fail-closed to 1.
- **Earthshine** (`uEarthshine173`, Moon 0.008): night-side
  gated, phase factor `((1−cos g)/2)^1.5` (Earth full at new
  Moon → peak; Earth new at full Moon → 0; quarter 0.354×),
  blue-grey tint (0.75, 0.85, 1.0), scaled by each sun
  light's colour so the earthshine/sunlight ratio holds
  however many sun lights reach the body. JS mirror
  `earthshine173`, fail-closed to 0.
- **Clone preserves patch**: destination detail material
  copies `onBeforeCompile` + `customProgramCacheKey` from
  the source material (patch closure keeps the original
  shared uniforms).
- **Residency (167 budget byte-identical)**: no new texture —
  orbit-mobile **483,439,656 B, still within 500 MiB**;
  pad-mobile 773,098,930 B.
- **Cold entry** 4,771,412 → **4,775,793 B** (+4,381 B),
  margin **152,514 B** — >150 KB pin kept, not lowered, but
  tight: the next batch must trim or stay near-neutral.

Licence: own code; Visualize MIT labelling adapted;
Sculta/FlightGear GPL not copied. Moon data is NASA LRO
public data already in tree. No Observation leak: body
family is shared core (both worlds draw the Moon), builder
separation assertions ran on regen; no glowy atmosphere, no
premade animation/decorative fire.

Stamp bumped to `2026-12-22-deep-local-173`; worlds
regenerated (`simulation.html: -9 scripts, -15 DOM`,
`observation.html: -43 scripts, -5 DOM`). Same Moon, same
texture, same scene/camera/clock; only its light response
now agrees with regolith physics and Earth phase.

Preserved: 153 components, 154 one state/clock, 155 metre
frame, 156 one Earth, 157 one scene/camera, 158 residency/
separation, 159 spine/precompile, 160 plumes, 161 entry/aero,
162 cutaway, 163 evidence/guided, 164 hulls/LOD, 165 sever/
debris, 166 route proof, 167 residency/admission, 168 Earth
photo, 169 catalogue sky, 170 cloud shadows, 171 atmosphere
MS/ozone, 172 cloud self-shadow.

## Proof (headless, narrower than device)

- New Moon regolith tests: **5/5** (Hapke centre/limb/
  terminator/clamp/fail-closed, earthshine phase/night/
  fail-closed, one-family shader + wiring + real-three
  clone flaw reproduced and preserved, same-texture/LRO
  data pins, separation/stamp/residency).
- Targeted set (153–173 + polish25/28 + env + separation):
  **245/245**.
- Full suite `node --test tests/*.test.mjs`: clean run on the
  final tree **2,937/2,937 pass, exit 0** (~24 min headless;
  2,932 at 172 + 5 new). No code changed after the clean run
  except this report.

## Compromises named

- **Estimated parameters**: w/strength/earthshine peak are
  labelled estimates, not a fitted Hapke parameter set from
  LROC photometry. Earthshine peak 0.008 of direct sun is a
  display calibration (real irradiance ~5×10⁻⁵ of sunlight,
  invisible beside the disclosed ambient floor; 0.008 matches
  its photographed prominence beside a crescent).
- **Earthshine direction is the view proxy**: exact for an
  Earth observer, approximate in lunar orbit (far-side night
  side can receive earthshine it should not). A true Earth
  direction uniform needs a Simulation per-frame feed —
  `updateShadowUniforms` is Observation-only today; wiring
  one is named future work, not silently claimed.
- **Macroscopic roughness S not integrated**: factor clamp
  12 is its disclosed proxy (extreme limb rolls off).
  Particle phase P(g)=1; opposition B(g) carries the
  backscatter surge. Terrain relief facets use the same
  globe response; site orthophoto material is unpatched
  MeshStandard (surface sun rig separate).
- **Ambient floor remains**: night side still carries the
  uniform 8%-of-noon visibility floor under the earthshine
  term; removing it scene-wide is a separate device-gated
  calibration.
- **Fragment cost unmeasured**: ~20 flops + pow on regolith
  fragments only; headless cannot prove 60 fps.

## Files

Source: `universe-env.js` (Hapke/earthshine math, GLSL,
uniforms, cache key), `app.js` (Moon/Mercury/regolith-moon
wiring, destination clone patch), `universe-spine.js`
(family variants), `tools/audit-residency.mjs` +
`universe-build.js` + `index.html` + `tools/shell.html`
(stamp). Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (+ CSS/manifests
as builder writes). Tests: new
`tests/deep-local-173-moon-regolith.test.mjs`; stamp/cache-
key/cold-entry pins updated. This report:
`deep-local-173-moon-regolith-report.md`.

## Remaining

- **Device gate governs**: Earth orbit clean on phone +
  desktop first, then continuous Earth → Moon with visible
  SECO, same view, no Observation leak, `programAudit.ok`,
  and specifically: full/near-full Moon disc flat to the
  limb (not dark-rimmed, not blown), crescent night side
  faintly blue-grey earthlit (not uniform grey, not bright),
  terminator raggedness from relief unchanged, hires
  approach keeps the same lighting (no pop when 4K lands).
  Nothing here is fixed/live until the owner flight on stamp
  `2026-12-22-deep-local-173` (push only on a named window).
- Next: (1) aerosol multiple scattering (`bm·den.y`
  re-scatter, 172 audit numbers) with cold-entry trim;
  (2) Mars regolith/dust photometry; (3) true Earth-direction
  earthshine feed in Simulation; (4) Basis encode decision;
  (5) Gaia/HYG catalogue decision. Each local, proven,
  reported; device verdict governs.
