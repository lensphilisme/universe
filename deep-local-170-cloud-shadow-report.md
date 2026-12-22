# deep-local-170 — cloud shadows on the Earth surface

Stamp `2026-12-21-deep-local-170`, local only. No push, merge, PR
or live claim. Headless green is not "fixed": the owner's device
flight on this exact stamp governs, as with 153–169. No fps,
60 fps or device-residency claim is made anywhere in this batch.

## Choice (audit first)

- **(a) Basis/KTX2 standalone encoding — encoder gap stands.**
  No `toktx`/`basisu` in tree or on PATH, no Python Basis/KTX
  package present (PIL only), zero standalone `.ktx2` files —
  re-verified this batch and pinned in the new test via the
  audit tool (`ktx2EncoderTools: []`, `ktx2Files: 0`). Writing a
  valid ETC1S/UASTC encoder from own code is not feasible to a
  standard that would transcode correctly in the three r180
  KTX2Loader, and an uncompressed-RGBA KTX2 container fixture
  would prove nothing about GPU residency saving. The 167
  loader/manifest/admission path stays as-is; encoding remains
  gated on an encoder the owner accepts (download/install was
  not authorised this batch).
- **(c) Multiple-scattering/ozone — deferred.** The shell is
  single-scattering Rayleigh+Mie (168); ozone Chappuis and a
  multiple-scattering term are real but second-order next to a
  missing first-order surface cue, and touch the atmosphere
  program family rather than the surface one.
- **(b) Cloud shadows — chosen.** Clouds drew as a lit deck
  (168) but cast nothing: terrain under thick cloud stayed
  noon-bright, the largest remaining orbital photorealism gap
  on the day side. Everything needed was already resident: the
  archived real cloud map (2K shared, hires atlas swap), the
  6.5 km representative shell height, the geo-frame/sun
  uniforms, and the earth-photo program family.

## Changes

One program family, cache key `earth-photo-168` →
`earth-photo-170` (same family, spine
`earth-tiles-globe-clouds`, route pad-settle, family count
stays 31, no new script, TOTAL 78/69/35 unchanged). Tile /
globe / far-globe materials gain the shadow term; the cloud
material itself does not self-shadow. Uniforms only in flight;
far globe + clouds already join pad-settle warmup, tile
imagery shares the pad-compiled variant.

- **Geometry**: per surface fragment, the sun ray from the
  surface point is intersected with the cloud shell
  (R + 6.5 km) in Earth-radius units —
  `t = −μ + √(μ² + 2h/R + (h/R)²)`, ε = 0.0020415 — so
  float32 stays exact where metre units (R² ≈ 4×10¹³) would
  not. Sample point offset toward the sun azimuth: 0 overhead,
  h·tan(60°) = 11.3 km at 60° zenith, bounded by
  asin(√(2h/R)) ≈ 2.59° at grazing. JS mirror
  `cloudShadowUv170` exported and pinned against the same
  numbers; sun below horizon returns null / no sample.
- **Same map, one GPU copy**: the shadow sampler binds the
  exact texture object the cloud shell draws
  (`earth_clouds_2k.jpg` shared acquire at attach; the hires
  cloud-atlas assigner rebinds the sampler in the same assign
  step that swaps `alphaMap`, so shadows sharpen with the
  deck and never sample a released map). Coverage = green
  channel, the same channel three's alphaMap uses. Measured
  map stats: mean coverage 0.2778, coverage > 0.1 on 66% of
  the globe — matching real cloud-cover fraction.
- **Transmittance**: direct beam × `1 − 0.88·cov^1.15`,
  gated by smoothstep(0, 0.05, μ) at the terminator and by
  angular-size strength (full at 200 km orbit, 0.3 at lunar
  distance — distance LOD only). Thick deck leaves 12% direct
  beam; thin cirrus (cov 0.2) leaves ~86%; mean-coverage cut
  ≈ 20%. Applies to direct diffuse + direct specular + ocean
  glint; indirect skylight and night lights untouched, so
  shadowed ground is lit by sky, not black. Coverage is
  alpha, not optical thickness — the exponent/coefficient are
  a disclosed calibration, not measured transmittance.
- **Advection tracking**: clouds drift about the polar axis
  (30-day period, one sim clock); the wrapped angle feeds
  `uCloudAng170` and the sampled longitude shifts by
  −ang/2π, proven in tests to sample the unrotated map
  position of the deck drawn overhead. Wrapped in JS so
  shader `fract()` keeps precision on long flights.
- **Fail-open**: no cloud map (load failure) ⇒ `uCloudOn170`
  stays 0, placeholder sampler gated off, surface exactly as
  169. Non-finite inputs return transmittance 1, never black.
- **Residency (167 budget byte-identical)**: no new texture —
  orbit-mobile **483,439,656 B, still within 500 MiB**;
  pad-mobile 773,098,930 B; pad-desktop 2,135,548,666 B;
  orbit-desktop 856,732,712 B. Runtime `residencyBudget` =
  audit tool, pinned. Recorder census gains
  `photo.shadowOn` / `photo.shadowStrength`.
- **Cold entry** 4,758,593 → **4,762,149 B** (+3,556 B),
  margin **166,158 B** — >150 KB pin kept, not lowered.

Licence: own code; Visualize MIT labelling adapted;
Sculta/FlightGear GPL not copied. Cloud map is the archived
real map already in tree; HYG/OpenNGC CC BY-SA attribution
from 169 untouched. No Observation leak: shadow code absent
from observation.html/app (pinned); no glowy atmosphere added.

Stamp bumped to `2026-12-21-deep-local-170`; worlds
regenerated (`simulation.html: -9 scripts, -15 DOM`,
`observation.html: -43 scripts, -5 DOM`). Same Earth, same
cloud deck, same sky climb → orbit → Moon; only the surface
lighting now agrees with the deck above it.

Preserved: 153 components, 154 one state/clock, 155 metre
frame, 156 one Earth, 157 one scene/camera, 158 residency/
separation, 159 spine/precompile, 160 plumes, 161 entry/aero,
162 cutaway, 163 evidence/guided, 164 hulls/LOD, 165 sever/
debris, 166 route proof, 167 residency/admission, 168 Earth
photo, 169 catalogue sky. No premade animation/decorative fire.

## Proof (headless, narrower than device)

- New cloud-shadow tests: **5/5** (transmittance calibration/
  terminator gate/fail-open, shell-intersection geometry
  incl. 11.3 km offset at 60° and 2.59° grazing cap,
  advection tracking identity, GLSL ε pin, one-family shared
  sampler/direct-only/balance, wiring/atlas-swap/warmup,
  separation/stamp/residency/encoder-gap).
- Targeted acceptance (153–170 + continuous-earth/earth-tiles/
  one-earth/cloud-centre/cloud-far/sky-rig/sky-owner/sky-
  shared/polish28-sky/sky-texture/catalogue-textures/env/
  memory/program-residency/separation set): **250/250**.
- Full suite `node --test tests/*.test.mjs`: clean run on the
  final tree **2,921/2,921 pass, exit 0** (~23 min headless;
  2,916 at 169 + 5 new). No code changed after the clean run
  except this report.

## Compromises named

- **One archived snapshot deck at one height**: shadows inherit
  168's limits — not simulation-date weather, single 6.5 km
  layer (real decks span ~1–12 km, so shadow offset is
  representative, up to ~2× off for high cirrus/low stratus),
  coverage-as-alpha calibration instead of optical thickness,
  no cloud self-shadowing, no penumbra beyond texture
  bilinear/mips (true penumbra ≈ 30 m, below the 2K texel
  ≈ 19 km / 8K ≈ 5 km, so this is not the limiting error).
- **Shadow sharpness = map resolution**: 2K shadows are soft
  blobs until the hires atlas lands; mip averaging at far
  range correctly tends to mean darkening, strength fades to
  0.3 at lunar distance.
- **Fragment cost unmeasured**: one extra texture sample +
  atan/asin already paid by the 168 geo-UV path on day-side
  Earth pixels; headless cannot prove 60 fps. Device frame
  census governs.
- Sun/geo uniforms keep 168's two frame sources (launch
  tangent, destination ephemeris); shadow continuity across
  handoff is the 157 one-scene claim, device-proven only.
- Basis/KTX2 and multiple-scattering/ozone remain open (see
  audit above); neither was faked to close this batch.

## Files

Source: `universe-continuous-earth.js` (shadow math, GLSL,
sampler binding, atlas-swap rebind, angle/strength uniforms,
census), `universe-spine.js` (family variants),
`tools/audit-residency.mjs` + `universe-build.js` +
`index.html` + `tools/shell.html` (stamp). Generated:
`simulation.html`, `observation.html`, `simulation-app.js`,
`observation-app.js` (+ CSS/manifests as builder writes).
Tests: new `tests/deep-local-170-cloud-shadow.test.mjs`;
stamp pins updated across stamp-pinned tests; 168 cache-key
pins and 167/169 cold-entry pins updated honestly. This
report: `deep-local-170-cloud-shadow-report.md`.

## Remaining

- **Device gate governs**: Earth orbit clean on phone +
  desktop first (fresh tab Falcon 9, 12,519 kg, reserve
  15 t, 200 km, Auto + Arm), then continuous Earth → Moon
  with visible SECO, same view, no Observation leak,
  `programAudit.ok`, recorder residency census vs ceilings,
  and specifically: cloud shadows offset away from the sun
  under the deck (not under the cloud itself at low sun),
  shadowed ocean glint broken by cloud, terminator shadows
  fading not hard-edged, night side unchanged. Nothing here
  is fixed/live until the owner flight on stamp
  `2026-12-21-deep-local-170` (push only on a named owner
  window).
- Realism next steps in value order: (1) Basis-encode
  standalone Earth/clouds/night/sky — needs an owner-accepted
  encoder (167/170 gap); (2) multiple-scattering + ozone
  Chappuis in the atmosphere shell; (3) Gaia/HYG-extended
  star catalogue decision (owner data/licence call);
  (4) cloud self-shadowing / multi-layer deck;
  (5) terrain virtual-texture residency. Each local, proven,
  reported; device verdict governs.
