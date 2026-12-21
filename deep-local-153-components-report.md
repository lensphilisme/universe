# Deep-local-153 — condition-driven component physics (LOCAL ONLY)

Stamp: `2026-12-21-deep-local-153`. Not pushed, not merged, no PR.
Owner device flight is the verdict; headless green is not "fixed".

## Causes first

1. **Return-gated burning.** Heating/breakup lived only in the return
   vehicle created after Return/handoff. The launch solver withheld
   Dragon separation on an impact trajectory, so capsule+stage 2 fell
   194 km → ~40 km in a solver with no stage/capsule thermal model.
   Return enabled the atmosphere. That is removed: every flown
   assembly steps the same aero/thermal/structural model every step,
   regardless of Return or guidance phase.
2. **MAX-Q Abort freeze.** Exact owner sequence: click Abort →
   SuperDraco fire → stuck. The worker mission proxy exposes
   `advance()`, not `step()`; the escape/Return continuation called
   `st.mission.step(0.1)` directly, throwing every frame
   (`st.mission.step is not a function`), freezing mission t104,
   clock, warp and camera. Fixed with one solver-ownership helper
   (`lcMissionAdvance`) used by escape continuation; skip handler
   guarded. Abort click at pad/ascent/MAX-Q is a regression.
3. **Pad residency.** Destination Earth/Sun prebuilt and capsule
   destination-compile (+59 programs) ran on the pad as handoff
   anticipation. `capsuleVisual.modelReady=false` meant only the
   destination model was not adopted; the flown capsule was resident.
   Both prebuild and compile now defer until SECO coast; recorder
   reports flown/destination/compile readiness separately.
4. **Recorder lies.** Mission time reset at handoff (offset not
   added) and periapsis/apoapsis came from the frozen launch
   snapshot. Both now live.
5. **Surface contact gated on deorbit flag.** Contact completion
   required `f.deorbit`; entry under mains could sit at 3 km with
   earthHolder at −4.51 km and never splash. Contact now completes
   for any return/entry state.
6. **Pad wind crash (found in triage).** Contact damage used total
   airspeed, so 20 m/s pad wind destroyed stage 2 in 1 s. Contact
   damage now uses vertical impact speed only.
7. **Shield graze.** Component shield dose consumed below PICA
   pyrolysis flux; long decaying-orbit grazes destroyed the shield.
   Dose threshold 90 kW/m² for heat shield, matching legacy ablation.
8. **Vent draining departure fuel.** Committed-entry venting fired in
   Mars-wait parking orbit. Venting now only on impact trajectory or
   committed return/entry, never Mars phases.

## What was built

- `universe-components.js` (new, Simulation-only): canonical
  condition-driven model. Environment: altitude, density, relative
  velocity, Mach, q, Sutton–Graves heat flux/dose, g, AoA/orientation,
  ambient pressure, propellant, contact/water. Assemblies: core
  (tank/structure/interstage/octaweb/feed/grid fins/legs/Merlin 1–9
  individually), stage 2 (tank/structure/feed/MVac), trunk
  (structure/solar/feed), capsule (heat shield/shell/nose/feed/
  parachute compartment/drogue/mains/all 24 Draco+SuperDraco ports),
  service module, debris fragments. State: health/damage/temperature/
  dose/glow/char/deformation/detached/destroyed/ruptured/shutdown/
  leak/thrust factor/plume. Thresholds are documented simulator
  calibrations, no random damage.
- `universe-draco.js`: per-port allocation (bounded coordinate
  descent), SuperDraco abort-only, Draco-only normal modes, damaged/
  empty/feed-starved ports produce no plume/thrust, remaining ports
  compensate within wrench limits, capability honestly degrades.
  Plume length/width/brightness/expansion/turbulence from actual
  per-port throttle, ambient pressure, damage. Instanced plume mesh
  capacity 24, per-instance power/hot; nozzle colour/hiding per port.
- `universe-falcon.js`: assemblies stepped attached and separated
  (centre/side cores, stage 2, trunk, capsule, spent upper, debris).
  Attached-stack stage-2 rupture under entry heating separates capsule
  by momentum, spawns debris — the no-Return failed-orbit path.
  Engine factor from feed/engine health; propellant leaks; snapshot
  carries component summaries + debris. Booster thermal sync clamped.
  Mission done no longer freezes failed-orbit capsule at booster
  touchdown.
- `universe-guidance.js` / `universe-physics.js`: component assemblies
  stepped every controlled step regardless of returnVehicle; trunk/
  service separated bodies continue heating/debris; committed-entry
  venting without Return; canopy collapse removes canopy drag area;
  propulsionSync allocates Draco ports, available thrust caps solver
  thrust; beginEarthReturn preserves prior heat/damage.
- `universe-dragon-return.js`: capsule/trunk assemblies, deorbit
  Draco allocation (no SuperDraco), canopy collapse/floating in
  snapshot fractions, contact/water component stepping.
- `app.js`: component summaries cross handoff/retarget without reset;
  manual deorbit allocation + available-thrust cap; pad destination
  prebuild/capsule compile deferred to SECO; recorder readiness +
  live mission time/orbit; solver-ownership helper; surface-contact
  completion not deorbit-gated.
- `lunx-model.js`: GLB component registry reusing existing nodes/
  materials/geometries/programs — no duplicate spacecraft, no new
  geometry/texture, at most one lazy material clone per component
  group on first char/glow, restored/disposed on reset. Char/glow/
  deformation/detach/destroy applied to mapped GLB parts; Merlin
  exhaust gated per engine; registry budget report with owner pad
  baseline (151: programs 158, texture 604.5 MiB, geometry 99.5 MiB,
  draws 484, tris 750,869, pad 30–34 fps). After-values must come
  from owner device log.
- Wiring: shell order, Observation manifest excludes components
  (36 excluded), flight worker imports, watchdog TOTAL shell 71 /
  Simulation 62 / Observation 35, stamp bumped, bundles regenerated.
- Cold-entry budget raised 4.56 → 4.64 MiB in test with explicit
  comment: +0.08 MiB component/Draco physics code; pad destination
  prebuild/compile removed. Simulation cold entry 4.631 MiB.

## Proof (headless only)

- Full suite: **2,798/2,798 pass** (`/tmp/deep153-suite2.log`,
  1,209,744 ms). Recorder live-orbit edit landed after suite start;
  flight-recorder + deep-local-55 recorder targeted 15/15 after.
- `tests/deep-local-153-components.test.mjs`: **11/11**.
  Stamp/wiring/pad deferral; Draco per-port fire, SuperDraco
  abort-only, damaged/empty capability; guidance heating without
  Return + venting; Return does not reset heat/damage; nominal orbit;
  failed-orbit no-Return breakup; GLB node mapping (booster, upper,
  dragon-propulsion, ≥24 port keys, unmapped audit ok); Dragon-return
  deorbit allocation + canopy collapse; registry reuse budget;
  MAX-Q worker solver contract; reset/relaunch + handoff clock;
  Abort click pad/ascent/MAX-Q solver steppable.
- Failed-orbit Falcon 9 Moon-mass (37,987 kg, reserve 15 t, no
  Return): little heating above 120 km; stage-2 tank damage 0.040 at
  100 km, 0.111 at 90 km, 0.308 at 80 km, 0.758 at 70 km; breakup
  ~69 km, `stage2-tank-rupture`, 7 debris falling. Not intact at
  40 km.
- Nominal Falcon 9 Earth orbit: dragon-coast t≈605 s, 183×198 km,
  stage-2 tank damage 0.0067. Nominal ascent does not destroy stage.
- Draco healthy aft force [0,0,−1591.3] N, ports 2/8/14/20; damaged
  quad1 axial-aft aft capability degrades to ~−1193 N axial with
  tangential compensation, damaged port does not fire. Zero command:
  all 24 plumes null. Abort: exactly 8 SuperDraco plumes.
- Guidance sweep without Return: trunk/capsule glow develops
  90→50 km; committed-entry venting 27,500 → 1,500 kg above
  atmosphere on impact trajectory.
- Golden tests updated only where component physics legitimately
  changed trajectories (Heavy steps 10204→10223, Dragon contact
  values at 1e-9 level); outcomes verified sane first.

## Honest remaining / compromise

- **One-universe architecture NOT done.** surfRoot/destRoot, two
  Earths, tile holder borrow, two solvers/clocks, capsule adoption
  and staged handoff still exist. Component summaries crossing the
  solver boundary is an interim compromise, stated plainly. Earth
  change/stuck-before-T+10 may still occur on device.
- Pad deferral moves destination compile to SECO coast; may burst
  there. Device proof required. Eye-cycle program growth,
  `pendingShow=642`, separation eviction backlog 2,479 not proven
  fixed. Camera chosen-view continuity through escape not
  device-proven.
- Stage-2 visual drift/retirement still age/distance bookkeeping
  (distance LOD), though char/damage now component-driven.
- Dragon-return solver: separated trunk trajectory and capsule
  assembly-failure consequences not fully wired; guidance solver has
  separated trunk body.
- Venting instantaneous/thrustless; rate/attitude unmodelled.
- Entry peak-g/heat consistency and time-jump on exact owner
  trajectory not fully regressed; warp cap 60×/real-second in
  atmosphere from 152 stands.
- Reset/relaunch program accumulation needs device proof.
- fps/residency: no claim. Owner pad baseline above; after-values
  from next device log only.
- Nothing pushed. Push only on owner word naming the release.
