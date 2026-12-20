# Universe

I built Universe because I wanted to fly through the real solar system, not a cartoon of it. The planets, spacecraft, stars, and deep-sky objects in here come from real data — NASA imagery, HYG star catalog, OpenNGC, CelesTrak satellite tracking with SGP4 — and the physics is computed, not faked for the camera.  Live version: https://universe-tau-one.vercel.app  It runs in the browser with Three.js and WebGL, no build step. Flight, fluid, terrain, and level-of-detail work happen in web workers so the main thread stays smooth. Python tools in `tools/` import and validate the astronomy data, and the test suite in `tests/` — over 130 files, unit and browser tests — checks the ephemeris math, rendering, and performance. When the numbers are wrong, I want a test to tell me, not a visitor.  The rest of this README is the source-tree map I keep for myself.  ---  # Universe — source tree

The rest of this README is the source-tree map I keep for myself.

---

# Universe — source tree

The Universe interactive observatory as a structured multi-file project,
split from the original single-file export. `universe.html` is now only a redirect stub to `index.html`.
Same code, same behaviour — just laid out so it can be debugged and extended
without digging through one giant file. The live Space itself was not touched
to make this tree.

## Layout

```
index.html            HTML shell (UI markup, font links, script tags)
app.js                the whole application (~330 KB): data, engine, UI,
                      surfaces, flights, Falcon launch, telemetry
style.css             all of the page CSS
vercel.json           deployment config (extracted from the export)
lib/
  three.min.js            Three.js (decoded from the export)
  astronomy.browser.min.js  Astronomy Engine 2.1.19 (MIT)
  satellite.min.js        satellite.js 4.1.3, SGP4 (MIT)
assets/tex/           planet textures (Solar System Scope, CC BY 4.0)
  sun/mercury/venus_atmosphere/earth_daymap/earth_clouds/earth_nightmap/
  mars/jupiter/saturn (+ ring alpha)/uranus/neptune/moon_lroc (NASA LRO,
  public domain) — plus venus_surface, moon_sss, milky_way (in the set,
  not currently referenced by the code)
  falcon_s1.jpg, falcon_s2.jpg, falcon_dragon.jpg, falcon_trunk.jpg
    — MISSING, see below
assets/data/
  stars.json          HYG v4.1, 8,920 stars (CC BY-SA 4.0)
  deepsky.json        OpenNGC, 496 objects (CC BY-SA 4.0)
  stations.tle        CelesTrak seed TLEs (ISS etc.)
assets/ds/            13 deep-sky photographs (NASA Hubble/JWST, public domain)
  9 from the open-source survey + crab-nebula, omega-centauri, m87-galaxy
  extracted from the export (the survey folder only held 9)
```

## Run it

The page fetches `assets/data/*.json` and `*.tle`, so it needs HTTP —
opening `index.html` straight from disk will fail those loads (and the
textures fall back to procedural). From this folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

(`file://` also works if the browser is started with
`--allow-file-access-from-files`.)

## What changed vs. the single-file export

- The three libraries went from base64 `<script src="data:...">` to
  `lib/*.js`. `three.min.js` was decoded from the export; the other two are
  byte-identical copies of the vendored survey files (SHA-256 verified).
- The 11 deep-sky photos in the code went from `data:image/jpeg;base64`
  strings to `assets/ds/*.jpg` paths. 8 match the survey files byte for
  byte; Crab, Omega Centauri and M87 were decoded out of the export.
- `fetch('data:application/json;base64,…')` became
  `fetch('assets/data/stars.json')` / `deepsky.json`, and the TLE seed
  fetch became `fetch('assets/data/stations.tle')`.
- Planet textures moved from `assets/tex/real/` to `assets/tex/`
  (`BASE` in `app.js` changed accordingly; the Deploy tab text was updated
  to match). No other code paths changed.
- The small mobile-chrome-toggles script (second inline `<script>` in the
  export) was appended to the end of `app.js`.
- Verified by re-derivation: `app.js`, `style.css` and `index.html` are
  byte-identical to the export's contents after exactly those replacements.

## Known gap — Falcon textures (4 files missing)

`app.js` loads the Falcon 9 photo skins from `assets/tex/`:

- `falcon_s1.jpg`, `falcon_s2.jpg`, `falcon_dragon.jpg`, `falcon_trunk.jpg`

They are **not** in the single-file export (it references them by path, so
the exported file 404s on them too) and **not** in the open-source survey
folder, so they could not be extracted and are absent from this tree.
The code has a designed fallback — a plain light-grey material
(`0xf1f5f9`) — so the Falcon still flies, just without its photo skin.
That is exactly how the single-file export behaves too.

The photo skins exist in the live Space's working directory at
`~/workspace/ts-spaces/universe/assets/tex/` and can be copied into
`assets/tex/` here to restore them (one `cp` command, no code change).

## Verification (2026-12-06, phone width 390×844, headless Chromium)

- `node --check` passes on `app.js` and all three `lib/*.js`.
- Every relative reference in `index.html` and `app.js` resolves to a file
  on disk; all 30 project assets returned HTTP 200 when the page ran.
  All images decode cleanly (PIL-verified).
- Live drive: page loads with zero JS errors; the solar system renders;
  search → focus Earth → wheel-zoom at a confirmed canvas point triggers
  the atmosphere dive (atmosphere layers → touchdown) and lands standing
  on Earth (`g = 9.8 m/s²`, grass terrain, blue sky), then "Back to orbit"
  returns to following Earth.
- The only failed requests in the drive were the 4 missing Falcon textures
  (see above), Google Fonts (the test sandbox has no network) and the live
  CelesTrak TLE refresh (same sandbox limit — the bundled seed TLE is used
  instead, by design). No JS errors.

## Where things live (for future work)

- Planet/moon data and the `SURF` surface definitions: top of `app.js`
  ("DATA — real published values").
- Texture loading + procedural fallbacks: `loadTex()` / `procedural()`
  in `app.js`; add a new planet texture by dropping the file in
  `assets/tex/` and adding it to the `TEX` map.
- Atmosphere dive + collision floor: `checkAtmosphereDive()` /
  `enforceBodyCollisions()` in `app.js`.
- Simulation destinations: `universe-realism.js` registry (planets, moons,
  other objects), true angular size, orbit velocity/period/gravity;
  `🧭 Where to go` picker and orbit controls in `app.js`/`index.html`.
- Falcon: `falconMat()` and the `MAT_F9*` materials; launch profile in
  `LC_EVENTS` / `LC_PROF`.
- Deploy tab / `vercel.json`: the `VERCEL_JSON` string in `app.js`.

## Simulation upgrade (2026-12-06)

New computed modules, each with node tests (`node --test tests/*.test.mjs`):

- `universe-sim.js` — fixed-step 6DOF rigid body, RCS/TVC, variable mass and
  propellant, aero forces, J2 perturbation, orbital elements, Hohmann and
  plane-change delta-v, maneuver nodes, trajectory prediction, orbital decay,
  aerobraking, rendezvous (Clohessy-Wiltshire), Lagrange/Hill distances,
  gravity assist, launch windows, relativity (gamma, Doppler, aberration).
- `universe-env.js` — Rayleigh/Mie scattering and sky colour, sunlight vs
  distance, exposure adaptation, geometric eclipse shadow factor, twilight,
  aurora and city-lights factors, ocean glint, cloud shadow, per-body weather
  reference data, Sutton-Graves entry heating, sound delay/Doppler/attenuation
  (vacuum is silent), terrain material classification and friction, plume
  expansion regimes and deluge steam estimate.
- `universe-integration.js` — Observation state API (UniverseState gauges)
  from live app state; absent values render as a dash.
- Retired deep-local-78 (loaded in neither world, deleted): the Phase 2/3
  `universe-core/gfx/human/scene/stream/missions/cockpit/cockpit3d` stack,
  `universe-cockpit.css` and the embedded `universe-falcon-tex.js` texture
  set (~1.04 MB). Orbital reflection split to `universe-orbital-env.js`
  (both worlds); launch-site cinematic stack is Simulation-only.
- `docs/coverage-audit.md` — per-area audit with evidence and gaps.

Phase 2 adds `universe-core.js` (floating origin, reference frames,
quadtree terrain LOD, continuous scale), `universe-falcon.js` (the visible
Falcon flight is integrated physics with physical events, replacing the
scripted profile), `universe-gfx.js` (quality modes, adaptive resolution,
multiple-scattering atmosphere approximation, volumetric cloud shader,
HDR tonemapping, ocean/PBR/FXAA/TAA helpers) and `universe-human.js`
(G-force, EVA, spatial-audio math, live Open-Meteo launch-site weather,
conservation checks). See `docs/coverage-audit.md` phase 2 section.

Honest limits: analytic/computed models in a static browser app, not
Cesium-grade terrain streaming, CFD fluid simulation, or SPICE kernels.
Surface/transit/space remain separate render scenes bridged by continuous
scale mapping. Lagrange L1/L2 use the Hill approximation. Real iPhone
Safari was not tested from the build environment. The 4 missing Falcon
photo textures remain missing (grey fallback).

## Phase 3 (Dec 6, 2026)

Single-scene registry with floating-origin rebase and altitude bands
(no scene switch), async tile streamer with byte-budget LRU cache and
crossfade pop-in mitigation, MAC-grid fluid solver with pressure
projection + WGSL/WebGL shader sources and plume/steam/self-shadow
models, 3D cockpit scene description + EVA/airlock state machines,
mission consequence engine (objectives, failures, abort/parachute/
splashdown, satellite deployment, record/replay), procedural Falcon
textures (falcon_s1/s2/dragon/trunk.jpg — grey fallback gone),
ephemeris validation vs published values and extended stability tests.
257 node tests pass; deep browser QA and phone/desktop screenshots
checked.

Honest limits: no Cesium/3D Tiles (needs token/hosted tileset; bundled
assets are whole-body DEM/textures, not a tile pyramid yet), fluid is a
visual solver not validated CFD and GPU shader compile is checked in
browser QA only, SPICE not integrated (31 MB+ kernels, sub-arcsecond
gain invisible at scene scale), cockpit3d is a scene description the
renderer still has to mesh, textures are procedural not photographic,
real iPhone Safari untested.
