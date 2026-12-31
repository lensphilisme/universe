# Mars orbital stage — render integration

Build `2026-12-31-deep-local-308-mars-stageviz`.

The preceding finite-burn implementation exposed a real stage physics state, but
the stage mesh was missing from the metre-scale foreground partition. The
distant near plane can clip it, and the default chase camera looked back at
the capsule rather than framing the combined stack.

## Changes
- Use the same floating-origin scene and depth partition as the capsule.
- Fit the default orbit camera to a conservative stage/exhaust bounding sphere
  on both landscape and portrait screens, preserving owner drag and zoom.
- Align the joined vehicle with the live finite-burn thrust vector. Retire the
  spent MVac visual once the concept orbital stage is attached to avoid overlap.
- Use one indexed, texture-free, two-layer exhaust mesh for three concept engine
  nozzles. It shares one material, updates only on thrust change, and disappears
  on actual cutoff. No external vacuum sound, cosmetic glow, extra light,
  render-target allocation, or independent animation.
- Dispose the stage and exhaust geometry/materials together and expose their
  visibility and near-pass membership in the flight recorder.

This is a **concept** high-energy orbital stage, not a flight-qualified vehicle,
and orbital assembly/refuelling is still a declared initial condition rather
than a simulated docking sequence. The exhaust is a dilute envelope
approximation, not CFD. No propulsion parameters or trajectory integrator were
changed in this pass.

## Validation
Run `node --test tests/mars-stage.test.mjs` for the three mission dates, warp
boundary regressions, atmosphere, gravity, stage disposal, thrust and
perspective tests. The latter projects all hardware and plume vertices through
Three.js cameras at phone and desktop aspect ratios and verifies the
foreground routing in source.

For native frame verification, install Playwright and its Chromium browser,
serve the repository on port 8539, then run:

```sh
FLIGHT_ONLY=1 DATE=2026-12-30 STAGE_RENDER=stage-burn.png \
  STAGE_PORTRAIT=stage-portrait.png node tools/mars-check.cjs
```

The browser test uses a computed Falcon Heavy final orbit, the actual in-app
Mars transfer solver and actual renderer. It now asserts hardware and plume
draw callbacks, near-vehicle partition, live thrust during capture and no
plume at cutoff. This test is not an end-to-end interactive ascent from the pad.
The local Chromium executable was unavailable in the resumed execution
environment; no new framebuffer proof is claimed until this test runs.
