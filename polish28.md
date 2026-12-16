# Polish28 — sky / Sun / star realism audit (local only, no push)

Base: `fix/takeover-polish` @ 0f90455 (polish27), suite 1419/1419 before.
Mandate honoured: no quality cut, polish23–27 work untouched in intent
(two test pins updated for the changed solar radius / shader cache key,
noted below), Max-Q bucket question not decided, headless proof only —
no device fps or survival claimed. Production maths lives in
`universe-env.js` and is wired in `app.js`; tests execute it.

## Audit — inventory before this change, quantified

| # | Phenomenon | Before | Quantified error |
|---|---|---|---|
| 1a | Sun disc angular size, sim + surface | Borrowed real Sun mesh at true angle, `2·asin(696000/dist)` | Geometry right; radius 696,000 vs IAU nominal 695,700 km = +0.043% (Earth disc 0.5331° vs true 0.5329°). True values: Mercury 1.377°, Venus 0.737°, Earth 0.533°, Mars 0.350°, Jupiter 0.102°, Saturn 0.056°, Neptune 0.018°. Observatory disc is the compressed-scale globe (33° from Earth's drawn position) — disclosed scale, not a sky claim; its glow sprite spanned 1.25× the disc diameter and **pulsed** ±5% on a sine — invented motion. |
| 1b | Limb darkening | Uniform textured sphere, limb/centre = 1.0 | Real quadratic profile: limb/centre ≈ 0.45 red / 0.37 green / 0.25 blue. Disc read as a flat sticker at true size; edge too bright by ~2.7× in green, and not redder. |
| 1c | Corona / glare | No corona anywhere; surface forward-scatter halo sprite 2.5× disc diameter, opacity ∝ daylight; observatory glow sprite | Corona (visible only in totality, ~10⁻⁶ of disc brightness, a few R☉ extent) absent — during a surface total eclipse the sky darkens (polish25) but no corona is drawn. Halo is a disclosed atmospheric approximation, size fixed relative to disc, not exposure-derived. |
| 1d | Sun colour vs altitude | Fixed white disc + fixed `sunCol` light per body at every elevation | Real direct beam at 2° elevation: blue transmittance ~1.6% of red (Rayleigh+Mie airmass ~19); disc should be deep orange, zenith darkened but still blue. None of that reached a pixel. Venus showed a sharp disc through its unbroken cloud deck (`diffuseSun` flag set, never honoured). |
| 2a | Star catalogue | HYG v4.1, 8,920 stars mag ≤ 6.5, true J2000 RA/Dec, real B−V | Source and positions real. Limiting magnitude 6.5 is the dark-sky naked-eye limit — correct ceiling. |
| 2b | Star brightness | `clamp(flux^0.28·1.65, 0.10, 2.4)` | Pogson ratio Sirius (mag −1.44) to mag 6.5 is 1500:1; displayed 7.7:1 — magnitude scale compressed 3.6×. Sizes are 5 magnitude bins at 1.8–5.0 px (0.12–0.34° at 74° FOV/1080p): a PSF, not a disc, disclosed; steps are bin-quantised. |
| 2c | Star colours | Painted B−V stops, clamped at B−V 2.0 | Catalogue B−V reaches 3.33 (~2400 K); every star redder than 2.0 rendered identical orange. |
| 2d | Milky Way | NASA SVS 4851 Deep Star Maps 2020 (bright foreground excluded, log-compressed at import), additive opacity 0.38 (surface 0.045, destination ×0.008) | Real structure/imagery, but brightness is a display choice, not photometric, and faint catalogue stars are partly double-counted against the map. |
| 2e | Star visibility vs twilight | One uniform opacity for all magnitudes: Earth `s01((−alt−4)/14)`, Mars /16 capped 0.9, airless floor 0.06 at noon rising to 1 at −9°, Titan/Venus 0 | Mag 6.5 appeared at the same moment as Sirius; at civil twilight end (−6°) the whole catalogue sat at 14% instead of bright stars only; lunar noon showed every star at 6%. Titan/Venus zero is correct (haze/cloud deck). No scintillation — at 248 arcsec/px it is sub-pixel from any surface here, and correctly absent in space. |
| 2f | Fake stars | Transit view: 1,500 hash-random points | Invented starfield, against the standing rule. Deleted. |
| 3a | Surface dome sky | Painted zenith/horizon colours per body (Earth blue, Mars butterscotch, Titan orange, Venus amber…), gradient `pow(el/90°, 0.55)`, halo μ⁶/μ³², twilight colour mix (Earth red, Mars blue — correct sign), night mix full at −16° Earth / −18° Mars | Base colours are character-chosen from lander imagery, not computed; no extinction reddening with Sun elevation (noon-blue zenith at sunset); horizon brightening qualitative only; full dark 2° early on Earth. Physical single-scatter atmosphere (Rayleigh+Mie, real scale heights; Earth β within ~5% of the env coefficients) already drives continuous-Earth and destination limbs — but its solar input was 1.0 at every body, so a Mars limb sky was as bright as Earth's relative to its ground. |
| 3b | Sky at altitude (launch) | Background/dome darken `1−exp(−h/25 km)`, stars fade in 25–80 km; continuous Earth physical atmosphere | Verified in code: at 97 km mix = 0.979 (near-black, past requirement met), stars full by 80 km. Lunx dome altitude uniform is overridden by true altitude after `Lunx.update` each frame. |
| 3c | Airglow / zodiacal light | Absent | Night-sky floor is the Milky Way map opacity choice; no 557.7 nm airglow layer, no zodiacal cone. Disclosed, not painted. |
| 3d | Invented clouds | 14 hash-placed soft-dot sprites in Earth's surface sky | Invented weather. Deleted; real clouds are the measured texture on the globe/continuous Earth. Enceladus plume sprites remain a stylised stand-in for a real phenomenon, disclosed. |
| 4a | Earth night side | Real night-lights texture as emissive map, intensity 0.85 constant | City lights burned at full strength on the day side and through the terminator (washed out by sunlight at noon, wrong at the limb/terminator). `cityLightsFactor` model existed, unwired. |
| 4b | Aurora / lightning | Parametric aurora model in env, never rendered; lightning text only | Absent from every pixel. Not painted in — a fake curtain would break the fake-removal rule; disclosed as a gap. |
| 5 | Phase brightness | Lambert sphere + ambient floor 0.25 (8% of noon, polish25 disclosed) | Integrated full/quarter Moon ratio 3.14 vs measured ~11 (opposition surge absent); earthshine/planetshine absent (full-Earth light on the Moon is ~10⁻⁵ of noon — 3 orders below the ambient floor, so a visible version would be fake-scale). Atmosphere-planet phase curves are Lambert-only. |

## Fixes

All maths in `universe-env.js` (exported, unit-tested), wiring in
`app.js` / `universe-transit.js`. No new loads, no new textures,
star count unchanged (8,920; detail still by magnitude bin).

1. **Sun disc**: IAU nominal radius 695,700 km everywhere (surface,
   sim); quadratic limb darkening per channel (R 0.25/0.30,
   G 0.28/0.35, B 0.34/0.41 — Claret/Hestroffer family) patched into
   the one Sun material, so observatory, sim and borrowed surface
   disc share the profile. Glow pulse deleted (static disclosed
   glare, observatory only). Venus surface: sharp disc hidden, only
   the diffuse halo remains.
2. **Extinction tint**: `exp(−τ·airmass)` per RGB channel (Earth τ
   from the existing Rayleigh+Mie coefficients; Mars/Titan dust/haze
   τ disclosed approximations) drives dome zenith/horizon, Sun disc
   colour and halo colour as the Sun sinks — disc deep orange at 2°
   (blue/red ≈ 0.016), zenith darkened with a floor so it stays
   blue. Airless worlds keep a white Sun. Tint restored white when
   the borrowed Sun returns. Earth night mix now reaches full dark
   at astronomical night (−18°).
3. **Stars**: display brightness is Pogson flux^0.4 (Sirius:mag 6.5
   displayed 19:1 vs 1500:1 true — disclosed shoulder, was 7.7:1);
   B−V → temperature (Ballesteros) → Planckian RGB, no clamp;
   per-bin limiting-magnitude visibility (Earth anchors −6°→mag ~1,
   −12°→mag ~4, −18°→6.5; Mars full dark −20°; airless eye-adaptation
   curve, no catalogue at lunar noon) wired into surface, launch
   (twilight vs altitude, deeper wins) and destination skies.
   Milky Way map fades with the faint bin. Space views unchanged
   (full catalogue).
4. **City lights** gated per-fragment by true solar zenith cosine in
   the canonical km frame inside the polish25 material patch —
   night side only, twilight ramp, same in every scale/view.
5. **Opposition surge**: Hapke shadow-hiding term
   `1 + B0/(1+tan(α/2)/0.07)` in the disc-light wrapper, α from Sun
   vs view direction per fragment. Moon B0 1.6 (full/quarter ratio
   3.14 → 7.4; measured ~11, remainder is display headroom against
   the fixed exposure, disclosed), Mercury 0.9, regolith moons 0.6
   class value, Titan/atmosphere bodies 0.
6. **Destination atmosphere** solar input is true 1/r² relative
   irradiance (floor 0.02 disclosed; ground exposure remains
   normalised as before).
7. **Fake removal**: transit random starfield and Earth surface
   cloud sprites deleted, disclosed above.

## Cost

+1 program: the limb-darkened Sun material variant (Sun pixels only,
~10 fragment flops). Everything else rides existing programs: surge
and city-light gate are inside the polish25 patched family (uniform
branch per material; surge ~6 flops on regolith bodies only, gate
one mat3 multiply on Earth only), dome/star/tint changes are CPU
uniform/opacity writes at existing cadences. No new geometry,
textures or loads; star count and binning unchanged.

## Honest limits

- Corona, aurora, lightning, airglow and zodiacal light are absent,
  not faked. Earthshine/planetshine are below the disclosed ambient
  floor and not separately rendered.
- Dome base colours per body remain character-chosen (lander-imagery
  informed), now extinction-tinted; only the continuous-Earth /
  destination limb atmosphere is computed single-scatter, and its
  non-Earth profiles are disclosed approximations.
- Star display brightness is a disclosed compression (19:1 of
  1500:1); bin sizes are a quantised PSF. Milky Way brightness is a
  display opacity over log-compressed real imagery, with partial
  faint-star double-counting.
- Limiting-magnitude curves are calibrated approximations anchored
  at the civil/nautical/astronomical boundaries, not a sky-brightness
  radiative-transfer model. Mars/Titan extinction τ are approximate.
- Opposition surge is capped below the measured value for display
  headroom; atmosphere-planet phase curves remain Lambert.
- Headless proof only: maths and wiring are tested; how the tint,
  surge and twilight progression read on the owner's phone is his
  device verdict. No fps/survival claim.

Tests: `tests/polish28-sky.test.mjs` (angular diameters at bodies,
limb profile, Pogson ratios, B−V temperatures/colours, twilight
thresholds, extinction tint, phase ratios, fake-removal pins).
Pin updates: polish6 solar radius 696,000 → 695,700; polish25 shader
cache key `polish25-shadow-v1` → `polish28-sky-v1`; sky-texture Venus-disc pin and realism Venus-star-gate pin updated to the new forms.
Suite: 1427/1427 (1419 before + 8 new).
