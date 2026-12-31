# Universe 308 • Mars orbital round trip

This experimental profile extends build 308 at `d817329a58aab55ce571ea714c6844fd9ad8b383`. The ZIP carries a Git patch including the generated entries and terrain tiles. It requires the rest of the Universe repository and its existing assets.

## Install and fly

From a clean checkout of that commit, create a branch and apply the patch. Substitute your extracted patch path.

```sh
git switch -c test-mars-308 d817329a58aab55ce571ea714c6844fd9ad8b383
git am /path/to/Universe-Mars-308.patch
python3 -m http.server 8539
```

1. Open http://127.0.0.1:8539/simulation.html in a fresh tab. Set the simulation date before launch. Test epochs are 00:00 UTC on 10 November 2026, 30 December 2026 and 10 December 2028. Geometry and fuel cost depend on the exact time.
2. Choose Falcon Heavy, Crew Dragon, autopilot, Mars and the **Round trip** propulsion option. Use the Mars preset or enter 12,519 kg capsule, 1,683 kg extra fuel, lunar shield, 18 t reserve per core, 200 km parking target and 28.6084° inclination. The flown capsule mass is 14,732 kg. The separate stage is assumed waiting in orbit.
3. Launch and reach a stable Earth parking orbit. The planner uses the flown position and velocity. If no affordable round trip is found it keeps Earth parking and reports the reason. The spacecraft-alone setting keeps the earlier capture-only planner.
4. The stage handles injection, cruise, capture into a 400 km circular Mars orbit, parking until departure, Earth injection and return. Stage time steps stop at burn boundaries. At 180 km Earth altitude Dragon separates and the existing entry, heating, damage, chute and terrain systems take over. This mission has no Mars landing.
5. Check the flight recorder for `mars-plan`, `mars-leg` and `mars-stage-separated`. Stage fuel and Δv are separate from Dragon's. The terminal result can be land, water or failure. No recovery site is forced.

## Physics and scope

- The flight gravity list includes the Sun, all eight planets, Earth's Moon, Phobos and Deimos. Mars moons use existing ephemerides or approximate orbital elements. The ordinary numerical flight path uses the gravity list. The stage uses an analytic patched-conic approximation, one primary at a time. It does not integrate all perturbations or predict moon collisions.
- The hypothetical stage has 34 t dry mass, 206 t propellant, 900 s specific impulse and a minimum 3 t remaining. Its hardware is a schematic mesh. Assembly, rendezvous, docking, engine burn duration, storage losses, radiation and life support are outside the model. Falcon Heavy carries only the capsule stack.
- The search uses ephemeris states with a fallback, 135–395 day flight times and 35–810 days of Mars stay candidates in five-day increments. A Lambert solve connects the heliocentric arcs between moving sphere boundaries. The rocket equation charges injection, insertion, departure and velocity trims on both sides of each cruise. A residual below 10 m is an internal numerical check, not a real-world targeting accuracy estimate. The approach targets a nominal −6.1° at 120 km above a sphere.
- Temperature, pressure, density, winds and dust are deterministic estimates driven by solar geometry, altitude and simulation time. Dust affects lighting. These are synthetic conditions without live Mars weather or a resolved storm forecast.
- Terrain uses the existing Mars elevation grid and streams from a 32-tile 8K atlas. One image request runs at a time with up to two or four tiles resident depending on device budget. The tiles expose existing resolution without adding measured surface detail. Image credit goes to [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The existing Mars JPEG is cropped and re-encoded with `tools/build-mars-tiles.sh` using ImageMagick.
- A browser run initially struck high terrain at 67 m/s under drogues. Mars returns now account for height above local terrain when deciding automatic chute deployment. Speed, pressure and reefing gates still apply. The old photometry regression now checks the build-242 cap of 2.4 in JavaScript and shader text, with 0.177 Mars and 0.24 Moon limb brightness at μ = 0.1.

## Reproduce the checks

Run from the repository root. Browser tests need Playwright and Chromium, with the local server running. Set CHROME to the browser executable if needed.

```sh
node --test tests/mars-stage.test.mjs
node --test --test-name-pattern="Lambert transfer|Mars destination flies|window pricing|Heavy lift|realistic Dragon fuel cannot|Mars photometry numbers|175 wiring|root298 Mars|root307|121 guidance|121 dragon-return" tests/mars-transfer.test.mjs tests/deep-local-175-mars* tests/deep-local-90-mars* tests/root298-flaws.test.mjs tests/root307-splash.test.mjs tests/deep-local-121-chute-sequence.test.mjs
for d in 2026-11-10 2026-12-30 2028-12-10; do
  DATE=$d FLIGHT_ONLY=1 node tools/mars-check.cjs || exit 1
done
RENDER=Mars-orbit.png node tools/mars-check.cjs
```

Eight new tests and 15 selected regression tests passed. The full historical suite was not run. The new matrix exercises three dates in two windows at 10,000×, 86,400× and 2,592,000× requested stage rates, using simulated 10 Hz updates. Each date produced identical entry time, position, velocity and stage fuel across those rates. Spherical Earth entry then runs at fixed integration steps with about 8.05 m/s impact in all nine cases.

The browser harness takes the Heavy solver's final state through the app's coordinate and mass conversion, advances the transfer using up to 30 simulated days per call and tests direct entry using terrain. This bypasses manual pad interaction. The included framebuffer shows a separate Mars orbit inspection. Browser timing and terrain affect the last few integration steps. These checks cover neither sustained device performance nor iPhone memory, ocean recovery, human safety or a full rendered mission.

### Final Chromium runs

| UTC launch | Days to entry | Stage Δv (m/s) | Stage fuel left (kg) | Contact (m/s) | Peak g | Shield left |
|---|---:|---:|---:|---:|---:|---:|
| 2026-11-10 | 980 | 12,672 | 11,881 | 8.77 | 7.92 | 44.8% |
| 2026-12-30 | 930 | 11,349 | 21,679 | 8.85 | 7.73 | 44.2% |
| 2028-12-10 | 985 | 12,862 | 10,584 | 8.28 | 6.03 | 42.5% |

All three ended under mains on terrain cells classified as land. Repeated browser runs varied in peak g, shield and speed. The orbital inspection log records a separate run with rendering enabled.
