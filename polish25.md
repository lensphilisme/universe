# Polish25 — shadow/eclipse realism audit (local only, no push)

Base: `fix/takeover-polish` @ d8935a0 (polish24), suite 1395/1395 before.
Mandate honoured: no quality cut, polish23 admission sequencing and
polish24 memoisation untouched, headless proof only — no device fps or
survival claimed. One geometry in true heliocentric kilometres (Sun at
origin, IAU nominal solar radius 695,700 km) drives every shadow, in
both scales: the observatory's enlarged globe and the simulation's
true-LOCAL_K globe share materials, so a shadow spot covers the same
fraction of the disc in every view — the real fraction. Destination
copies and surface-sky borrowed globes share those materials too, so
the same factor applies there; the fragment's km position is rebuilt
from the canonical body frame (pole triad + W), never from scene
position, so borrowing/scaling cannot move a shadow.

## Audit — inventory before this change

| # | Phenomenon | Before | Quantified error |
|---|---|---|---|
| 1 | Terminator / night side, observatory+sim | Point light at Sun centre, decay 0; ambient 0.55 (17% of noon); fixed fill directional 0.35 from (-40,30,-50) for every body/date | Centre direction true, but rays diverge from a point: lit cap half-angle acos(vr/dist) instead of 90°+solar radius. Terminator shifted sunward by asin(vr/dist): Mercury 6.68°, Venus 5.76°, Earth 4.45°, Mars 2.16°, Jupiter 2.26°, Saturn 1.05°, Uranus 0.35°, Neptune 0.21°, Moon 2.66° — vs real solar angular radii 0.69°…0.009°. Fill drew a second false terminator; ambient washed every night side blue-grey. Irradiance equal at all bodies (real: Mercury 6.68× Earth, Neptune 0.0011×) — exposure normalisation, kept and disclosed. |
| 1b | Terminator, destination/surface | DirectionalLight along true centre direction (sdir / sun alt-az) | Direction exact; sharp point-source edge, missing finite-disc softening (band ±0.27° at Earth, ±0.05° Jupiter). Ambient 0.12 destination. |
| 2 | Moon transit shadow on parent | Absent everywhere | Io's umbra on Jupiter (radius ~1,508 km, penumbra ~2,137 km at cloud tops) never drawn; same for every moon, incl. Moon→Earth solar-eclipse spot. |
| 3 | Ring shadows | Rings MeshBasicMaterial (unlit): full brightness night side, equinox, inside planet shadow. No ring shadow on planet. Jupiter/Neptune rings not drawn at all | Saturn ring shadow band (solstice: latitudes poleward of 26.73° on winter hemisphere, annulus crossing ~99,000 km at lat -45°) absent; planet shadow across annulus absent. Jupiter main ring (122,500–129,000 km, optical depth ~1e-6) and Neptune's narrow rings are below visible-light detectability except forward scatter — not drawing them is closer to visible reality than a visible annulus; disclosed, not faked. |
| 4 | Eclipses | Decorative translucent cones only (Earth cone 17.1 units long, end radius 0.28R — taper unrelated to any disc; real drawn-disc apex 6.97 units). Moon never darkened in lunar eclipse; no solar spot on Earth; mutual moon eclipses absent. Real eclipse maths existed in universe-env.js but no renderer called it | Earth umbra at Moon: radius 4,600 km, penumbra 8,175 km, cone length 1.38M km (217 R⊕) — none of it reached a pixel. |
| 5 | Spacecraft/booster | Destination capsule: binary cylinder eclipse test vs target body only (intensity 0 or full, no penumbra, no Earth shadow at Moon). Close-range self-shadow map 1024² present. Launch pad shadow map desktop-only, sun direction fixed offset (-90,140,80), not true pad sun. Observatory rovers/ship: no occluder (sun shines through Mars onto night-side rover) | Penumbra crossings snapped; eclipse by non-target body missed entirely. |
| 6 | Surface-view sky in eclipse | Borrowed Sun/Moon discs occlude geometrically at true angular size; ground/dome/halo lighting by sun altitude only | Total solar eclipse at the site left noon-bright ground and blue dome. |
| 7 | Atmosphere limb shell (sim) | Fresnel rim, no sun term | Night limb glowed as bright as day limb. |

## Fixes

All in `universe-env.js` (maths + GLSL + material patch, unit-tested)
and wiring in `app.js`. No new loads, no new textures (Saturn's ring
strip, already resident, doubles as the shadow opacity profile).

1. **Terminator**: point-light direction overridden in-shader with the
   true body-centre sun direction (parallel rays), and direct light
   routed through `RE_DirectDisc`: irradiance = exact closed-form
   integral of a uniform solar disc, `discIrradiance(mu, sinAlpha)`
   (segment area/moment; mu=0 gives 2s/3π), applied by tilting the
   normal inside the ±alpha band so three's saturate(dot) equals the
   disc integral — night-side twilight band included. Directional
   loops (destination/surface sun) gain the same disc softening.
   Fill light deleted; ambient 0.55→0.25 (8% of noon, disclosed
   visibility floor). Terminator error now ≤ limb-darkening
   (uniform-disc assumption), not degrees.
2. **Analytic eclipse/transit shadows on every body + rings + Earth
   clouds**: fragment km position from canonical frame; per occluder,
   angular-disc overlap (same circle-overlap maths as the existing
   `eclipseShadow`) gives umbra/penumbra/annular factor; multiplies
   direct and indirect light (emissive city lights survive). CPU
   gate `shadowOccludersFor` admits only family occluders whose
   penumbra cone can reach the body (interplanetary shadows are
   geometrically impossible: Jupiter's umbra cone is 87M km vs ≥600M
   km to Saturn; Venus's 0.95M km vs ≥38M km to Earth), capped at 4,
   strongest first. Normally zero active. Covers: moon transits,
   lunar eclipse (copper umbra residual 0.30/0.07/0.02 — geometry
   exact, brightness a disclosed Danjon-bright calibration), solar
   spot on Earth/clouds, mutual moon eclipses, planet shadow on
   rings, moon shadows on rings.
3. **Rings lit**: MeshBasicMaterial → MeshStandardMaterial + same
   patch. Lambert dot with ring-plane normal = real sun-elevation
   darkening (equinox rings go dark; 2025–26 Saturn is near ring-plane
   crossing, so rings are correctly dimmer than the old always-bright
   annulus). **Ring shadow on planet**: annulus ray test in-shader,
   penumbra width = slant distance × sin(solar angular radius),
   opacity from the real ring-strip alpha for Saturn (Cassini
   division lets sunlight through), uniform measured opacity for
   Uranus (0.35) / Haumea (0.5).
4. **Eclipse cones**: umbra cones now run to the drawn-disc apex
   R·dist/(6−R) with true taper; penumbra cones added (end ratios
   1.83/2.28, ~5% as the scene gap varies). Observatory diagram only —
   hidden in simulation, where the shadow itself is on the bodies.
5. **Spacecraft eclipse**: binary cylinder → exact
   `pointShadowFactor` at the craft's km position over the whole
   family (Earth shadow at the Moon, Moon shadow in Earth orbit,
   penumbra partial). Surface observer likewise: exact factor at the
   site's surface point scales direct sun, sky bounce (5% horizon
   floor in totality), dome halo/darken and sun halo; launch altitude
   darken composes with it.
6. **Atmosphere shell** sunlit factor from shared sun-direction
   uniform, smoothstep width ±0.28 = horizon dip acos(R/1.04R)=16°.

## Program / fragment cost (bounded, disclosed)

- **Programs: +0 net.** Patch applied at material creation; each
  existing standard-material variant (map / no-map / emissive /
  alphaMap-cloud / transparent-double-side ring) compiles the same
  count as before with a longer fragment shader and one
  `customProgramCacheKey`. Ring basic→standard swaps variant family,
  same count. No shadow-map passes added; no new loads.
- **Fragment**: shadow inactive (normal case) = one uniform branch.
  Active: fragment-km rebuild ~20 flops; per occluder ~15 flops +
  asin, with acos/overlap only inside penumbra angular reach; ring
  test ~30 flops on ringed planets only, one alpha fetch only where
  the sun ray crosses the annulus. Disc terminator: one dot + compare
  outside the band, ~20 flops inside it. Ring materials always have
  the host planet as an active occluder (its shadow must be tested
  every fragment) — ring pixels pay the occluder path permanently.
- **CPU**: centres reuse positions already solved this frame (no extra
  ephemeris; polish24 memo untouched); ~150 cone-gate tests/frame,
  allocation-free after first build except small active-list arrays
  for bodies with candidates. Spacecraft/surface factor: ≤8 fresh
  `bodyPositionKm` (epoch-memoised) per call.

## Tests

`tests/polish25-shadow.test.mjs` (12 tests) executes production maths:
disc irradiance vs numeric disc integration; tilt identity; lunar
eclipse umbra/penumbra radii (4,600/8,175 km) and factors on/off axis;
solar annular-at-mean-distance vs total-at-perigee; Io transit spot
(umbra 1,508 km / penumbra 2,137 km) and no-shadow behind Jupiter;
Ganymede→Europa mutual eclipse; Saturn ring shadow solstice vs
equinox vs summer hemisphere; planet shadow on ring annulus;
spacecraft penumbra partial; occluder cap/order; shader patch against
vendored three r186 chunk text (point+directional disc routing,
uniform sharing); app wiring pins.
Full suite: **1407/1407** (1395 before + 12 new), exit 0 (`node --test tests/*.test.mjs`).

## Honest limits

- Headless only: shader compile on device, ring brightness at current
  near-equinox geometry, ambient-floor look and eclipse visuals are
  the owner's device verdict. No fps/survival claimed; fragment cost
  above is operation counts, not measured frame time.
- Uniform solar disc (no limb darkening): terminator band slightly
  wide, penumbrae near totality slightly shallow.
- Spherical occluders/targets at mean radius: Saturn polar flattening
  (54,364 vs 60,268 km equatorial) shifts ring-shadow latitude edges
  by up to ~10% of the flattening; shadow spot placement on oblate
  bodies uses mean radius.
- Ring lambert plane is an approximation of particle scattering
  (phase function, ring-shine on the planet, and shadow-side ring
  brightness are not modelled); Uranus/Haumea ring shadow opacity is
  uniform (no strip exists). Jupiter/Neptune rings not drawn (above).
- Exposure-normalised irradiance per body kept (1/r² only in
  destination capsule lighting, as before). Ambient 8% floor kept.
- Launch pad shadow direction still fixed-offset, desktop-only map;
  observatory rovers/ship and destination close-terrain Lambert
  patches have no occluder term; exoplanet/asteroid/Halley materials
  unpatched (their terminator divergence is sub-degree at drawn
  sizes). Spot/sun light loops keep stock lighting.
- Surface eclipse factor updates on the existing sky-compute throttle
  (5 s sim time) and shadow uniforms on the parked-positions cadence
  during launch; at extreme warp ingress can step.
- Umbra glow brightness (Moon) and surface totality sky floor are
  calibrated residuals, not radiative transfer. Geometry — where,
  when, how big, how soft — is derived throughout.
