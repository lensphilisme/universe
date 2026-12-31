# Universe 308 — Mars navigation refinement

This is the second Mars integration commit on build 308. See MARS-308.md for the launch configuration and asset attribution. Its original impulsive-patched-conic cruise description is superseded by the changes here.

## Install

Start from the original Universe build 308 commit d817329a58aab55ce571ea714c6844fd9ad8b383. Apply the two numbered Git patches from this archive in order with git am. The first adds the Mars mission, the second adds finite burns and direct numerical cruise targeting. If the first commit is already installed, apply only the second patch.

The mission setup remains Falcon Heavy, Crew Dragon, 12,519 kg capsule, 1,683 kg declared kit propellant, lunar shield, 18 t reserve per core, 200 km Earth parking target, 28.6084 degrees inclination. Select Mars / round trip (experimental orbital stage). The dates used in tests are UTC midnight on 2026-11-10, 2026-12-30 and 2028-12-10.

## Navigation and propulsion

- Solar cruise integrates the differential heliocentric gravity of all eight planets, Earth's Moon, Phobos and Deimos, along with the Sun. Fourth-order Runge–Kutta and a velocity shooting solve target the arrival sphere position. Sampling a locally cached ephemeris rather than repeatedly recalculating it bounds repeated solver work. The step starts at no more than 7,200 s. A doubled-step comparison estimates integration uncertainty (difference divided by 15). Above 250 m, halve the step and retarget, or reject if the refinement limit is reached. A separate final position residual must be below 1 m in the solved numerical model. A close encounter with another body is rejected; this is not a close-encounter navigation solver.
- All seven propulsion events use finite-duration burns. A numerically solved affine inertial acceleration profile joins incoming/outgoing position and velocity under gravity. RK4 burn integration uses at most two-second steps, with at least 12 intervals. Departure, capture and Earth departure burns must meet a 3.5 cm position and 0.15 mm/s velocity boundary residual. This is a numerical continuity tolerance.
- The hypothetical assembled stage has 206 t propellant, 34 t dry mass, 900 s Isp, up to 5 MN thrust, and 18 m/s² acceleration cap. The capsule mass is extra. Mass flow comes from thrust divided by effective exhaust velocity, and propellant is debited by the integral of acceleration. The stage cannot invade its 3 t reserve. Low fuel or inappropriate initial orbit preserves Earth parking and reports a reason. No capsule propellant is used during stage maneuvers.
- The trajectory planner runs in small cooperative batches while simulation time waits for a viable solution. Cancelled/replaced flights cannot attach a late plan. While a burn is active the real browser clock limits playback to 20× (with a stall-credit clamp); QA calls can advance directly to phase boundaries. Guidance displays actual stage thrust and remaining burn duration, and the recorder includes stage fuel, mass flow, cruise error estimates and targeting residuals. The chase view follows commanded thrust direction during burns.
- Solar coasts and burn samples are interpolated from integrated position and velocity, so warp changes do not cause the planner to re-target, skip an impulse or magically refill fuel. Earth/Mars local orbital and hyperbolic coasts still use analytic two-body dynamics. Burn dynamics use the local primary plus differential solar gravity. Full multi-body integration of these local arcs, numerical collision certification and real-world navigation uncertainty remain outside this release.
- The vehicle is an experimental propulsion model. Engine feasibility, actual assembly and docking, storage duration, crew life support and radiation remain unmodeled. The current hardware is a schematic rather than a flight-ready engineered reactor. No claim of real human mission safety is implied.

## Verification

The test suite uses nine deterministic headless flights in three departure epochs and three requested warp rates. It verifies finite-burn endpoints, mass/thrust/acceleration limits, monotonic stage fuel, all twelve cruise gravity sources, coarse/fine integration convergence, circular Mars capture, Earth entry and parachute contact. The cancellation test verifies the state is unchanged. The 102 selected historical regression cases cover Earth, Moon, Falcon and earlier Mars flight paths. The browser test uses a genuine Falcon solver parking state with the app's flight-state conversion, not a complete graphical launch.

Run from the repository root with Playwright/Chromium installed and a local HTTP server on port 8539:

```sh
node --test tests/mars-stage.test.mjs
node --test --test-concurrency=2 tests/physics.test.mjs tests/falcon-heavy-physics.test.mjs tests/dragon-return.test.mjs tests/moon-return.test.mjs tests/root290-moon-loop.test.mjs tests/root291-moon.test.mjs tests/root301-moon-warp.test.mjs tests/root302-stabilise.test.mjs tests/root307-splash.test.mjs tests/deep-local-121-chute-sequence.test.mjs tests/mars-transfer.test.mjs
for d in 2026-11-10 2026-12-30 2028-12-10; do DATE=$d FLIGHT_ONLY=1 node tools/mars-check.cjs || exit 1; done
```

Optional capture: run with STAGE_RENDER absolute output path to exercise and capture a live procedural stage mesh during the TMI burn. The stage uses the original flown Dragon when available; the QA capture requires a verified isolated Dragon asset when launched from a solver-only handoff.

The 7200 s trajectory integrator produced an estimated cruise endpoint error of 8–208 m across the tested heliocentric arcs and sub-metre numerical targeting residuals. These are comparisons inside the simulator. Planetary ephemeris precision, perturbations omitted near a planet, finite engine dynamics and independent flight standards have not been certified. No iPhone or ocean recovery validation has been performed.
