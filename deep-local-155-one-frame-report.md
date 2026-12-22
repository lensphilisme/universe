# Deep-local-155 — one floating-origin metre frame (local only)

Stamp `2026-12-21-deep-local-155`. Local only, no push/merge/PR
authority. Headless proof only — not fixed, not live. Owner device
flight on this exact stamp governs.

Plan/audit: `deep-local-154-one-universe-plan.md` batch 155.

## User-visible fault this batch removes

The destination world was eye-relative: `destRoot` scaled by a
range-derived unit, stars counter-scaled against it, camera/near/far
written in eye units, and the foreground pass toggled the root
between metre and eye scale mid-frame (rescaling camera and shadow
bounds with it). Every conversion was a place for the Earth, capsule
or sky to jump, shrink or vanish at SECO/departure/return. That
contract is deleted. Both roots are now identity-scale metres;
destination children are absolute heliocentric metres and
camera-relative rendering is by root offset only
(`destRoot.position = -observerM` per destination frame).

## What changed

- Deleted, both implementations, no shims: `UniverseSharedFrame`
  (app.js fallback), `createFrameContract`/`frames`
  (universe-simulation-world.js), publish/validation/audit of a live
  unit, `applyDestRoot`, `setDestRootMode` metre/eye toggle,
  destRoot scale, star counter-scale. Replaced by a static metre
  descriptor (`UniverseMetreFrame` / `metreFrame`: units m, rootScale
  1, starRadiusM 5e11, farFloorM 5.5e11).
- Absolute metres everywhere in destination: body centres, Earth
  tile holder group, atmosphere mesh, terrain/photo patches, vehicle
  groups (at observer), chase/cabin/observer camera, sun + shadow
  sun/target and bounds (±45 m lander, ±6 m capsule), near/far.
  Chase offset 20.6/8/10 m setLength 24.256 m + observer; near
  0.15 m chase, 0.025 m cabin, 0.1 m contact, 10 m horizon.
- Stars: fixed metre shell — catalogue geometry (radius 11200)
  scaled once by `DEST_STAR_SCALE` to 5e11 m, centred on observer
  each frame, never counter-scaled. Far floor 5.5e11 m always covers
  it; distant near capped at half the shell radius so extreme-range
  views never clip it.
- Atmosphere: geometry in metres (`unitsPerKm:1000`), update takes
  an explicit eye position in root-offset world metres (camera is
  absolute; mesh world is relative). Holder tile frustum proxy
  translation shifted by the root offset so planes live where tile
  matrixWorlds live. QA raycast/projection/mask converted between
  absolute camera and root-offset world explicitly.
- Recorder: camera pose metres both roots, `positionM` root-offset
  relative, frameAudit flags any root scale leaving identity
  (ok=false), summary/log/tail carry rootScale/starScale.
- OneScene dest camera slot defaults in metres (near 0.15,
  far 5.5e11); render refits near/far every frame.
- Stamp bumped in `universe-build.js`, `index.html`,
  `tools/shell.html`, tests; worlds regenerated with
  `node tools/build-entries.mjs` (Simulation −9 scripts/−15 DOM,
  Observation −36 scripts/−5 DOM, unchanged).
- Deep-local-153 component/Draco/GLB damage and 154 one flight
  state/clock untouched; destination render writes no clock/state
  (asserted in the 155 test).

## Depth strategy proof (dynamic near/far vs logarithmic)

24-bit depth step dz = (1/2^24)·(far−near)·z²/(far·near):

- Single pass, chase near 0.15 m, Earth surface z=200 km:
  dz ≈ 15,895 m. Cabin near 0.025 m: dz ≈ 95,367 m. Shell/cloud/
  surface ordering would z-fight — single-pass dynamic near/far
  alone is not enough when the vehicle is in frame.
- Distant pass (near = 40% of clearance to 1.02R shell, capped 5%
  of range; Earth orbit near ≈ 109 km): dz ≈ 0.022 m at that
  surface. Moon approach clearance 100 km: dz ≈ 0.015 m.
- Foreground pass after depth clear (near 0.15 m, far fitted
  300 m floor / 200 km with close patches): dz ≈ 0.00023 m at the
  capsule (24 m), ≈ 0.004 m at splash terrain (100 m).
- Logarithmic depth precision is fine (dz ≈ 0.37 m at 200 km) but
  rejected: 14 custom ShaderMaterial construction sites, only 2
  files (physical atmosphere, return visual) include the log-depth
  chunks — the rest would write standard depth against log-depth
  objects; gl_FragDepth writes disable early-z on the tile GPU;
  the WebGPU renderer path has no such flag. It stays QA-flag-only
  (`?realearth=1`), so no program variant changes by default.
- Program count: no new materials, defines or shader variants;
  near/far values and root offset do not affect program keys.
  Same-frame depth partition (distant → atmosphere → clearDepth →
  foreground, atmosphere-after-terrain) is kept with identical
  compositing order; only the unit toggle/rescale inside it is gone.
  No iPhone fps claim.

## Proof (headless)

- New `tests/deep-local-155-one-frame.test.mjs` 5/5: deleted
  symbols absent from source + both bundles; root-offset/absolute
  wiring; angular identity parking/Moon/Mars; float64 cancellation
  of heliocentric observer + 24 m chase offset < 1 mm; depth
  numbers above; shader-chunk audit; render touches no clock/state;
  stamp everywhere.
- Acceptance targeted 113/113: 155 one-frame, 154 one-state, 153
  components, 152 owner, 108/122/136 abort (MAX-Q Abort→splash
  route), SECO continuity, orbit departure, Dragon return, chute
  sequence (canopy collapse), Heavy Moon departure, Moon plane,
  Moon return, capsule-visible handoff, HUD after handoff.
  Failed-orbit no-Return heating/breakup and reset/relaunch are
  covered inside 153/89-b/deep-local suites in the full run.
- Architecture pins updated, not shimmed: deep-local-58/60/61/62/63,
  80-frames (rewritten as metre frame), 98-audit, polish39-camera,
  111-owner, 114-camera, 15, 56, 68, takeover8.
- Full suite `node --test tests/*.test.mjs`: **2,805/2,805**
  (first run 2,804/2,805 — one takeover8 recorder pin updated;
  second run green. 2,802 at 154 + 5 new − 2 from 80-frames rewrite.)

## Compromise / remaining (plain)

155 is batch 2 of 5. Still present: surf/dest roots with
`UniverseOneScene` env/fog/background/camera slots (FOV 74/60) —
157; two Earth representations + `earthTileHolder` borrow/return —
156; capsule adoption, staged residency/UI steps, Observation
shared scripts — 158. Same-frame depth partition remains (depth
strategy, not a unit partition). Earth-change / program-compile
freeze at destination activation may still occur on device until
156/157. No fps, residency, camera-pose or reset/relaunch claim
beyond headless tests. Dragon-alone 1.6 kN first-parking-orbit
limit remains an open architecture choice.

## Exact files

- `app.js` — frame descriptor/constants, recorder provider, OneScene
  dest slot defaults, holder absolute/frustum/atmosphere eye, pose/
  cabin metres, renderDestinationFrame root offset + near/far +
  partition without toggle, QA captures, census descriptor.
- `universe-simulation-world.js` — frame contract deleted,
  `metreFrame` descriptor.
- `universe-physical-atmosphere-flight.js` — explicit eye position.
- `universe-flight-recorder.js` — metre frameAudit fields.
- `universe-build.js`, `index.html`, `tools/shell.html` — stamp.
- `simulation.html`, `observation.html`, `simulation-app.js`,
  `observation-app.js` (+ CSS) — regenerated worlds.
- Tests: new `tests/deep-local-155-one-frame.test.mjs`; pins in
  `tests/deep-local-{15,56,58,60,61,62,63,68,80-frames,98-audit,
  111-owner,114-camera}.test.mjs`, `tests/polish39-camera.test.mjs`, `tests/takeover8.test.mjs`;
  stamp-only updates across the suite.
- This report.

## Next batch

156 — one Earth: one Earth group owns tiles/clouds/atmosphere/globe
as distance LOD; delete `earthTileHolder` borrow/return/save/restore.
Then 157 one scene state, 158 residency/separation.
