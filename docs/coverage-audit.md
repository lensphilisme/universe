# Universe — coverage audit (Workstream D)

Date: 2026-12-06. Method: read/grep only of `app.js` (2,905 lines), `index.html`,
`style.css`, `universe-physics.js`, `universe-ephemeris.js`, `universe-terrain.js`,
`universe-transit.js`, `lunx-launch.js`, `lunx-model.js`, `lunx-assets.js`,
`renderer-bootstrap.js`, `docs/lunx-integration.md`, `docs/measured-worlds.md`,
`README.md`, `tests/`, and the `assets/` tree. No app code was edited.
Line numbers refer to `app.js` unless another file is named.

**Browser baseline: NOT run in this pass.** A system security check flagged the
repo content as an execution risk and barred running/serving/testing it without
the user's explicit go-ahead, so no local server was started, no screenshots
were taken (`tests/shots-baseline-phone.png` / `shots-baseline-desktop.png` do
not exist yet), and no console errors were captured live. What exists instead:
`tests/browser-launch.mjs` (Playwright; spawns `python3 -m http.server 8765`,
phone viewport 390×844, asserts zero page errors and an empty `#err`), and a
recorded verification in `README.md` (2026-12-06, phone 390×844, headless
Chromium: zero JS errors; solar system renders; Earth atmosphere dive lands on
the surface; only failures were the 4 missing Falcon textures, Google Fonts,
and the live CelesTrak refresh). That is a prior record, not a fresh result.

## Summary table

| Area | State | One-line verdict |
|---|---|---|
| Rendering / atmosphere | Strong, partial polish | WebGL default + opt-in WebGPU; fresnel shells, Rayleigh/Mie sky; no bloom/shadows/post |
| Seamless scale | Strong by design, labelled breaks | One scene, true AU + log ly; surface/transit are separate scenes |
| Flight dynamics | Real Newtonian solver + cinematic fallback | Bounded-thrust autopilot in SI; no manual control, no aero flight model |
| Orbital mechanics | Strong | VSOP87 + SGP4 + Kepler + cached ephemeris; some mean-orbit approximations |
| Weather | Mostly absent | Static clouds/fog/haze text; wind only as a smoke parameter |
| Smoke / fluid | Real GPU visual fluid, unvalidated | WGSL compute volume + raymarch, sprite fallback; not CFD |
| Cockpit | HUD only | Telemetry overlay + camera at Dragon; no interior geometry/instruments |
| Human experience | Good | Walk/jump with real g, reduced motion, ARIA, search; no avatar/hands |
| Sound | Launch only | Synthesised WebAudio rumble/thump; nothing elsewhere |
| Surface detail | Mixed measured/procedural | DEM for Earth/Moon/Mars, procedural elsewhere; sparse props |
| Relativity | Minimal | Proper-time integral + light-time readouts; no visual relativistic effects |
| Missions | Broad catalogue, one flyable mission | Falcon profile + fleet data; no mission gameplay/objectives |
| Performance | Adaptive, unmeasured here | DPR caps, auto degrade, FPS meter; no LOD/instancing, no budgets |

## 1. Rendering / atmosphere

Done:
- Renderer setup `app.js:345`: `THREE.WebGLRenderer` (antialias), DPR capped at
  2, sRGB output, ACES filmic tone mapping, exposure 1.15. Scene fog
  `FogExp2` (`app.js:340`); camera near 0.05 / far 24000 (`app.js:343`).
- Opt-in native WebGPU: `renderer-bootstrap.js` (`?renderer=webgpu`) loads
  Three.js r180 `WebGPURenderer` + TSL ports of the shell/sky/fluid shaders,
  falls back to WebGL on failure. `docs/lunx-integration.md` states GPU shader
  compilation, visuals and device performance are **not verified**; WebGL
  remains default.
- Atmosphere rim shells: `addAtmoShell()` (`app.js:1900`, fresnel
  `ShaderMaterial`, additive, BackSide) applied in `buildBody()` (`app.js:451`)
  per-planet colours, plus Titan/Triton. `bubbleShell()` (`app.js:947`) is the
  same idea for heliosphere/observable-edge/multiverse shells, distance-gated
  in `updateLayerFades()` (`app.js:966`) so rims don't ring the inner system.
- Earth clouds + night lights: cloud sphere with alphaMap and emissive night
  map in `buildBody()`; procedural cloud fallback canvas.
- Surface sky: `lunx-launch.js` `buildSky()` — analytic Rayleigh/Mie sky shader
  with advected procedural clouds, altitude fade to black; TSL port in
  `renderer-bootstrap.js`. Transit scene (`universe-transit.js`) lerps sky
  colour black→surface sky by exponential density and fades stars.
- Textures: `loadTex()` (`app.js:392`) loads 2K maps from `assets/tex/`, then
  swaps in `assets/tex/hires/` versions when the manifest and
  `maxTextureSize` allow; `procedural()` (`app.js:355`) canvas fallback.
  Saturn ring radial UV remap with real ring alpha texture.
- Eclipse shadow cones as real geometry: `shadowCone()`,
  `updateEclipseGeometry()` (`app.js:530/573`).

Gaps:
- No post-processing: no bloom/glow pass (grep: `bloom`, `EffectComposer`,
  `UnrealBloom` = 0 hits); glow is sprites/additive shells only.
- No shadow mapping (`shadowMap`/`castShadow`/`receiveShadow` = 0 hits);
  terminators come from lighting only, surface scenes have no cast shadows.
- No normal/bump/roughness maps (`normalMap` etc. = 0 hits); planet relief is
  flat texture. Anisotropy set only for Falcon skins (`falconMat`, 4).
- Atmosphere is a rim shell, not volumetric scattering in the orbital view;
  no sunset reddening, no refraction, no per-body scale height in the shell.
- Sun light has decay 0 by design (comment `app.js:347`) — even illumination,
  not inverse-square falloff.

## 2. Seamless scale

Done:
- One scene, one Sun: `dispDist()` 1 AU = 20 units true proportional
  (`app.js:238`); `LOCAL_K = 3.0e-5` units/km for all moons/orbiters with a
  no-collision floor (`localOrbitR`, `craftOrbitR`, `app.js:255-256`);
  `uniLy()` logarithmic light-year scale beyond Voyager (`app.js:265`),
  `oortR()` log Oort shell. Scale ladder UI in `index.html` (`.scalebar`).
- Layer cross-fades by camera radius/mode: `updateLayerFades()`,
  `setGroupFade()`, `tagLayerMats()` (`app.js:956-1010`).
- Zoom-into-body landing: `checkAtmosphereDive()` (`app.js:2326`),
  `enforceBodyCollisions()` (`app.js:2342`), follow-camera zoom floor at
  1.06× body radius in `animate()` (`app.js:1856`).
- Atmospheric transit bridge: `universe-transit.js` separate local-radius
  scene (real km radius globe, cloud shell, altitude/gravity HUD) used by
  `showAtmoEntry()`/`exitSurface()`; labelled "Compressed visualization".

Gaps:
- Not truly seamless end-to-end: surface mode is a separate scene
  (`surfScene`/`surfCamera`, `buildSurfaceGroup()` `app.js:2056`) and transit
  is a third scene; transitions are staged fades/flights, not continuous
  geometry. Body sizes are enlarged (stated in UI); distances beyond the
  planets are logarithmic (labelled).
- No floating-origin/rebasing or logarithmic depth buffer (grep = 0); one
  camera near/far (0.05–24000) serves all scales, so depth precision at
  surface scale vs cosmic scale is unaddressed.
- Exoplanet in-system spacing is illustrative log spacing; cosmic-web
  directions are schematic (both labelled in panels).

## 3. Flight dynamics

Done:
- Newtonian solver `universe-physics.js`: SI units, point-mass gravity field
  `field()`, bounded-thrust autopilot `step()` (thrust limit, cruise cap,
  gravity cancellation within budget), proper-time and g-load tracking,
  collision/arrival detection in `advancePhysical()` (`app.js:2449`) with
  adaptive substeps and applied-warp reporting.
- Flight UI (`renderSide()` flight mode, `app.js:1437`): model select
  (Newtonian/cinematic), time acceleration, thrust 0.1/1/3 g, cruise velocity,
  custom warp. Targets `FLIGHT_TARGETS` (`app.js:2417`); display mapping
  `displayPhysical()` blends local/heliocentric render scales.
- Cinematic fallback: Bézier arc in `updateShip()` (`app.js:2496`), fraction-of-c
  speed notes with honest duration/compression.
- Entry model: `UniversePhysics.atmosphere()` exponential density, drag,
  dynamic pressure, Sutton–Graves-style heating estimate; `entry()` integrates
  descent; shown in transit HUD.
- Falcon launch dynamics are a scripted profile, not integration:
  `LC_PROF`/`lcProf()`, `LC_BPROF`, `LC_EVENTS`, `updateLaunch()`
  (`app.js:2684-2896`) — interpolated altitude/velocity/downrange, staged
  separation/boostback/landing arcs.

Gaps:
- No manual flight control (no thrust/attitude input, no 6-DOF); autopilot or
  script only. No orbital manoeuvre planning (no Δv budget, Hohmann/Lambert,
  rendezvous/docking).
- No aerodynamic flight model (lift, stall, control surfaces); atmosphere is
  drag/heating scalars only. Launch vehicle has no mass/thrust integration —
  fuel % is a time formula in `updateLaunch()`.
- `docs/measured-worlds.md` caveats: ISS target approximate, non-Moon
  satellite targets use mean orbits, display mapping is not physical scale.

## 4. Orbital mechanics

Done:
- Planets: Astronomy Engine VSOP87 via `astroAU()`/`keplerPos()`/`keplerAU()`
  (`app.js:292-327`), Kepler-element fallback (Newton solver, 6 iterations)
  for dwarfs/Halley/Parker. Moon from real `GeoVector`; other moons mean-orbit
  or cached ephemeris (`universe-ephemeris.js`, Hermite interpolation of
  `assets/data/ephemeris/*.json`, 22 bodies + manifest).
- ISS/Hubble: SGP4 (`satellite.min.js`) from CelesTrak TLEs, bundled seed
  `assets/data/stations.tle`, live refresh when network allows
  (`parseTLEs`/`loadTLEs`/`sgpOffset`, `app.js:778-807`).
- Derived astronomy: `moonPhase()`, `sunGeometry()`, `nextSeasonEvent()`,
  `closestPairing()`, `astroEclipses()`/`eclipseState()`; live distance/light-time
  telemetry `updateTelemetry()` (`app.js:1245`).
- One simulation clock with pause/reverse/speeds/date jumps (`index.html`
  controls; `animate()` advances `simMs`).

Gaps:
- No N-body integration for planets (analytic ephemeris only); no perturbations,
  precession/nutation beyond the library, or SPICE kernels
  (`docs/measured-worlds.md` lists JPL Horizons/SPICE as future work).
- Most moons/craft are mean-orbit or reference-value propagation (labelled);
  cruise craft interpolate endpoints ("ILLUSTRATIVE").
- Ephemeris cache coverage/validity window depends on generated files; outside
  the cached range `UniverseEphemeris.get()` returns null and mean orbits resume.

## 5. Weather

Done (thin):
- Static cloud texture + slow rotation on Earth; drifting cloud sprites in the
  Earth surface scene (`buildSurfaceGroup`, `drift`); procedural clouds in the
  launch sky shader; per-world fog colour/distance in `SURF` configs
  (`app.js:1944-2049`); haze skies for Venus/Titan/gas giants.
- Wind exists only as a launch-lab parameter (`lcWind` in `index.html`) feeding
  the smoke fluid (`lunx-launch.js` `update()`), and as copy (Neptune winds,
  Great Red Spot facts).

Gaps:
- No weather system: no precipitation, storms, lightning, temperature/pressure
  fields, seasons-driven surface change, dust storms, or live weather data.
  "Weather" in copy is descriptive, not simulated (grep `weather` = 6 hits, all
  text). No wind effect on walking, flight, or clouds beyond smoke advection.

## 6. Smoke / fluid

Done:
- GPU visual fluid `lunx-launch.js`: WGSL compute shader (semi-Lagrangian
  advection of velocity/density/heat, buoyancy, diffusion, blast/vent sources,
  boundary damping), two volumes (pad + landing zone), grid 16³–48³ and domain
  72–180 m selectable in the Launch lab (`index.html` `#lcFx`), raymarched
  volume rendering (56 steps, GLSL3 fragment; TSL port in
  `renderer-bootstrap.js`), readback to `Data3DTexture` at ~12.5 Hz.
- Fallback: 24 sprite smoke puffs in `buildSurfaceGroup()` animated in
  `updateLaunch()` when WebGPU fluid is unavailable; status line `#lcGpu`.
- Exhaust point lights scaled by thrust (`L.exhaust`/`exhaust2`).

Gaps:
- Explicitly not CFD: no pressure projection/incompressibility
  (`docs/lunx-integration.md`: "approximate visual fluid, not pressure-projected
  CFD"; code header: "not validated CFD"). No validation against reference data.
- Readback path (GPU→CPU→texture) caps update rate and resolution; density is
  quantised to 8-bit. Fluid only at pad/landing zone — no plume interaction
  with terrain/structures, no water deluge simulation (only a baked GLB clip
  pose in `lunx-model.js` if the model is loaded).
- Unverified on real devices per docs; headless SwiftShader behaviour unknown
  in this pass (browser baseline not run).

## 7. Cockpit

Done:
- Cockpit camera mode (`#lcCam` = cockpit) positioned at the Dragon
  (`lunx-launch.js` `camera()`: offset (0, 20.3, 0.65) in stage-2 frame) plus
  `#lcCockpit` HUD overlay (clock, phase, altitude, velocity, stage-2 fuel)
  mirrored from launch telemetry by `cockpit()`.
- Other cameras: ground interactive, booster chase, Dragon chase, tower.
- GLB crew clips exist in the LUNX model path (`lunx-model.js` poses
  `V45 All crew coordinated seated idle` etc. when the V60 asset is loaded).

Gaps:
- No cockpit interior geometry, instruments, switches, windows/frame, or
  first-person spacecraft cockpit for the Fly mode — it is a camera position
  plus a DOM HUD. No head-look limits, vibration, or g effects in cockpit view.
- `assets/models/falcon-v60/` is not in this tree (only
  `assets/models/launchpad/` parts exist), so crew/model clips depend on
  publishing the asset or manual GLB import (`lunx-assets.js` `auto()` falls
  back with a status message). Falcon photo skins
  (`falcon_s1.jpg` etc.) are also missing per `README.md` — grey fallback.

## 8. Human experience

Done:
- First-person surface presence: drag-look, hold-to-walk (button/W), jump (J)
  with real per-world gravity (`jumpSurface()`, `updateSurface()`
  `app.js:2348/2381`), gravity-scaled stride/head-bob, eye height 1.7 m,
  sight chips aiming at Sun/parent planet, true apparent-size sky discs.
- Camera flights/follow (`startCamFlight`, `flyToObject`, follow displacement
  in `animate()`), search with keyboard navigation (`runSearch`, `/` shortcut),
  grouped modes, scale ladder, info panels with sources.
- Accessibility: ARIA roles/labels in `index.html`, `prefers-reduced-motion`
  honoured (`reducedMotion`, settings toggle), mobile sheets (`armSheet`),
  touch pinch FOV on surface, FPS meter optional.

Gaps:
- No avatar/body, hands, suit, life-support, or physiological effects
  (g-force is a readout only; no blackout/vision effects).
- Walking is forward-only stroll: no strafing/turn keys, collision with props,
  slope limits, or terrain following beyond height sampling.
- No onboarding/tutorial, saved state (settings in-memory only, by design),
  or localisation.

## 9. Sound

Done:
- Launch audio synthesised live: `lcAudioStart()` brown-noise rumble through
  lowpass, `lcAudioSet()` level/filter by thrust, `lcThump()` oscillator for
  MECO/SECO/separation (`app.js:2664-2680`); on/off toggle `#lcSound`.

Gaps:
- Nothing else: no ambient/environmental audio (wind, surface, space), no UI
  sounds, no voice/countdown callouts, no spatialisation/distance delay
  (sound does not lag light at distance), no crackle layer despite copy
  claiming "rumble, crackle and all" — the synth is filtered noise + thump.

## 10. Surface detail

Done:
- Measured DEMs where available: `universe-terrain.js` loads
  `assets/terrain/{earth,moon,mars}.json` (+ Earth albedo `earth.jpg`),
  bilinear `sample()`, datum-preserving `apply()`, hides synthetic props where
  DEM applies, source badge `#surfDataSource`. `docs/measured-worlds.md`
  documents sources/resolution limits.
- Procedural terrain elsewhere: analytic fbm heightfield (`fbm`, `surfHeight`)
  queryable for walking, vertex-colour ground, scatter (trees/rocks/ice),
  lakes, crater rims, rovers/landers/Huygens props, LC-39A pad/tower/masts
  (`buildSurfaceGroup()`), generated surfaces for every modelled moon.
- Globe detail: 2K textures + hires swaps, deep-sky photos (`assets/ds/`),
  HYG star catalogue (`assets/data/stars.json`), OpenNGC (`deepsky.json`).

Gaps:
- DEM coverage is three local patches, not global/metre-scale landing-site data
  (stated in docs); other worlds are illustrative. Ground geometry is one
  static mesh — no tessellation/LOD streaming as you walk, no detail beyond
  the local disc, horizon is fog.
- Props are low-poly primitives; vegetation is ~30 cone/sphere trees; no
  buildings beyond pad structures, no surface texture detail at foot scale
  (vertex colours / one albedo), no footprints, dust, or regolith interaction.

## 11. Relativity

Done (minimal):
- Proper-time integral in `UniversePhysics.step()`:
  `proper += dt*sqrt(1-(v/c)^2)`; light-time readouts everywhere via
  `fmtLight()` and telemetry; fraction-of-c cinematic flights with honest
  duration; interstellar voyages count range at chosen ly/s with compression
  disclosed (`startVoyage`/`voyageHud`, `app.js:2565-2618`).

Gaps:
- Proper time is computed but barely surfaced (flight HUD shows elapsed/g;
  proper-vs-coordinate difference is not a headline readout). No length
  contraction, Doppler shift, aberration, relativistic beaming, gravitational
  time dilation, or light-travel-time delay on observed positions/telemetry.
  Newtonian solver remains valid only at low v (cruise options to 3,000 km/s
  labelled "Newtonian approximation").

## 12. Missions

Done:
- Mission Control panel (`renderMission()`, `app.js:1554`): clock, season,
  eclipses, conjunction search, fleet summary, Moon phase, Voyager/ISS status.
- Spacecraft fleet with per-craft 3D models (`buildCraftModel()` `app.js:623`),
  catalogue missions without invented positions, Destinations and Events modes.
- One scripted mission: Falcon 9 launch profile with events/telemetry
  (`LC_EVENTS`), booster recovery, optional LUNX GLB with 42 clips
  (`lunx-model.js`, `docs/lunx-integration.md`).

Gaps:
- No mission gameplay: no objectives, scoring, failure states (beyond flight
  collision termination), consumables, or multi-step mission planning.
  Launch cannot fail; weather/range constraints, aborts, and payload deploy
  are not simulated. Historical missions are catalogue entries, not replays.

## 13. Performance

Done:
- Adaptive quality: `SETTINGS`/`perfState` (`app.js:230-231`),
  `applySettings()` (`app.js:1577`) DPR caps per preset, auto step-down below
  30 FPS sustained / step-up above 55, FPS badge, toggles for stars/nebula/
  orbits/labels, frame-dt clamp, distance-culled labels (`updateLabels()`),
  sprite-based distant objects, cached eclipse/season/conjunction searches.
- Fluid grid/domain are user-scalable; readback throttled to ~0.08 s steps.

Gaps:
- No LOD system, instancing (grep `instanc` = 0), frustum/occlusion strategy
  beyond Three.js defaults, or texture/geometry budgets; labels are DOM.
  `updatePositions()` recomputes ephemeris for all bodies every frame.
- No measured baseline in this pass (browser run blocked, see header); the
  only record is `README.md`'s phone-width drive with zero JS errors.
  WebGPU path performance unverified per `docs/lunx-integration.md`.
- Tests are thin: `tests/physics.test.mjs` (4 tests), `tests/launch.test.mjs`
  (parse/wiring), `tests/browser-launch.mjs` (startup smoke, deep QA opt-in).
  No visual-regression or FPS budget tests.

## Phase 2 (2026-12-06): unified core + physics-driven Falcon

Added, wired into `index.html`, covered by node tests (130 total passing):

- `universe-core.js` — double-precision coordinates, floating origin with
  camera-relative rendering, hierarchical reference frames, cube-sphere
  quadtree terrain LOD selection with horizon culling, continuous
  altitude-to-scene scale, altitude-band machine with hysteresis
  (`sceneSwitch: false`).
- `universe-falcon.js` — the visible Falcon flight is now integrated
  physics, not the old `LC_PROF` profile interpolation: liftoff when
  thrust exceeds weight, gravity-turn pitch programme, throttle bucket
  around computed Max-Q, MECO on propellant reserve, separation, S2
  guidance to target orbit, Dragon separation on stable orbit; booster
  boostback, entry burn, grid-fin aero authority, landing burn and
  terrain touchdown. Events fire from physical state. Fixed 0.1 s steps,
  mission clock at 4x for watchability.
- `universe-gfx.js` — quality modes Compatibility/Mobile/Balanced/Ultra/
  Cinematic with auto-select, adaptive resolution with hysteresis,
  context-loss recovery, multiple-scattering atmosphere approximation
  (JS + GLSL), volumetric cloud density + ray-march shader, ACES HDR
  tonemapping + exposure adaptation, Gerstner ocean + sun glint, PBR
  spacecraft presets, FXAA + TAA jitter, progressive asset loader.
- `universe-human.js` — G-force/greyout model, camera shake, EVA state
  with oxygen/delta-v budgets, spatial-audio math (delay, Doppler,
  attenuation, vacuum silence, sonic boom), live Open-Meteo weather for
  LC-39A (no key; null on failure, never fabricated), orbital-invariant
  conservation checks, Earth-Moon transfer check, Sutton-Graves heating.

Honest limits remain: no Cesium/3D-Tiles streaming (quadtree LOD runs
over bundled DEM/textures), surface/transit/space are still separate
render scenes bridged by continuous scale mapping rather than one
floating-origin scene graph, GPU fluid is the existing WGSL volume
(no pressure projection), atmosphere multiple scattering is an analytic
approximation, clouds are shader ray-marching at quality-scaled steps
(not a weather simulation), no SPICE kernels, cockpit is a panel (no 3D
interior/EVA avatar), real iPhone Safari was not tested from this
environment, and the 4 Falcon photo textures are still missing.
