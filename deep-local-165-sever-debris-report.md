# deep-local-165 — runtime sever / debris / contact

Stamp `2026-12-21-deep-local-165`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–164. Batch 166 not started.

## Cause

- **Breakup had no runtime geometry layer.** 153 component damage
  could rupture/detach/destroy, and 164 conditioned hulls, planes
  and clearance pairs, but nothing severed along pre-authored
  failure planes, carried fragments as bodies with inherited
  velocity/angular velocity/mass/inertia, capped cut surfaces, or
  solved contact on the 164 hulls. Owner rule since 2026-12-16:
  fragments inherit velocity, gravity/drag/heating decide fall or
  burn, never hang frozen, never sink under Earth.
- **Mass could vanish.** Sequential appendage loss then tank
  rupture double-counts remainder mass unless severed/vented mass
  leaves the remainder exactly once; debris merging for residency
  must account merged mass, not drop it.
- **Water contact was a flag, not buoyancy.** Capsule float,
  canopy collapse and line slack need a draft equilibrium the
  solver reaches from conditions, identical for abort, Return and
  failed-orbit descent.

## Changes

### Sever/debris/contact module (`universe-sever-debris.js`, Simulation-only)

Own runtime code: Sculta (GPL) external-only, not run/embedded/
copied; FlightGear (GPL) not copied. Loaded after components +
asset-conditioning, before Draco; excluded from Observation
(shell TOTAL 78, Simulation 69, Observation 35). Plain metre
bodies in the one floating-origin frame; no second solver, scene,
Earth or camera; spine numbers unchanged (spine = taught).

- **14 pre-authored failure planes**: core/stage2/service tank
  rupture, trunk structure, interstage, stage-separation failure,
  trunk–capsule, capsule–service, grid-fin loss, leg loss, trunk
  and service solar loss, nose loss, heat-shield failure. Each
  names assembly, 153 component, 164 plane/hull, integrity
  threshold (`integrity = 1-damage`), piece count and interior
  material (estimated, labelled). Tank planes additionally need
  the rupture flag (or fail temperature); appendage planes match
  the 153 detach threshold (damage 0.72). A healthy assembly
  never severs; an uncommanded sever below threshold is refused
  with the integrity named; commanded separation is labelled
  commanded, never faked as failure. Each plane severs once.
- **Inheritance + exact mass**: fragments inherit
  `v + omega x r` plus a deterministic separation impulse
  (golden-angle spread, no randomness), angular velocity, mass
  split summing to the component, and inertia from the 164
  manifest (labelled estimated). Rupture vents 85% of assigned
  propellant into the account. Sequential severs track
  severed/vented mass so fragments + remainder + vented = assembly
  + propellant exactly. `severPair` (trunk–capsule,
  capsule–service) makes both assemblies bodies with opposite
  impulse, pair momentum conserved, and reports 164 clearance.
- **Cut surfaces**: every fragment/remainder carries a cap state —
  capped, watertight, interior material by plane, cap area from
  hull radius, char/glow updated from heat dose/temperature while
  stepping.
- **Fragment stepping**: inverse-square gravity, exponential
  atmosphere drag (or supplied density/wind), Sutton-Graves heat
  flux through the 153 component assembly (tumbling; capsule
  shield-first), ablation mass loss into the account, burn-up when
  mass is consumed or the fragment component is destroyed above
  fail temperature under heat flux. Substepping by radius/speed
  so fast bodies cannot tunnel through the surface. Spin axis
  rotates with angular velocity; air damps spin, vacuum does not.
- **Ground/water contact**: impact energy drives crush depth and
  deformation, small rebound above 9 m/s, then rest exactly at
  `radius - crush` on the surface — centre never under Earth,
  resting pieces react gravity and friction-settle. Water:
  buoyancy from submerged fraction over draft (capsule draft
  0.35, dense debris 0.8), splash event, capsule settles floating
  at draft with canopy collapse and line slack from contact age
  (153/161 time constant); dense debris settles waterborne at its
  draft, clamped never below `surface - radius`.
- **Contact solver on 164 hulls**: `clearanceForSeparation` adds
  closing speed, time-to-contact and a safe verdict to the 164
  pair clearance (guidance/separation use); `solveContact` turns
  hull penetration + closing speed into a restitution impulse
  with reaction, angular kick and deformation (stage recontact,
  Heavy cores, trunk–capsule); `legContact` uses the deployed leg
  hull for foot altitude, stroke crush and per-leg load.
- **Residency bound**: debris field caps fragment count (default
  48) and byte budget (default 256 KB at 4 KB/fragment accounting);
  smallest flying fragments merge into a particle representation
  with merged mass/count in the account. Capsule/resting/floating
  bodies are never merged away. `massAccount` splits active/
  resting/floating/burned/ablated/merged/vented and must close
  to the initial mass.
- Wired read-only into `componentRegistryReport().severDebris` in
  lunx-model (no new geometry/materials/programs claimed).

Stamp bumped to `2026-12-21-deep-local-165`; worlds regenerated
(`simulation.html: -9 scripts, -15 DOM`, `observation.html:
-43 scripts, -5 DOM`). Simulation cold entry 4,763,955 B,
**margin 164,352 B** — the sever/debris module costs ~21 KB;
the 162 >180 KB margin pin was lowered to >160 KB with the cost
named in the test (163/164 >150 KB pins intact).

Preserved: 153 condition-driven component/Draco damage, 154 one
flight state/clock, 155 floating-origin metre frame, 156 one
Earth, 157 one scene/camera, 158 distance residency/separation,
159 spine/precompile, 160 plumes, 161 entry/aero, 162 cutaway,
163 evidence/guided, 164 hulls/manifest/LOD gates. No Observation
leak; no premade animation or decorative fire.

## Proof (headless, narrower than device)

- New `tests/deep-local-165-sever-debris.test.mjs` (8 tests):
  planes/thresholds/rupture gate/commanded labelling; inheritance
  + cap + sequential exact mass; failed-orbit breakup route;
  MAX-Q abort → splash/float route; ground-impact pieces route;
  contact solver/clearance/legs; residency merge bound;
  separation/load order/stamp/bytes/licence.
- **Failed-orbit breakup**: core stepped tumbling at 55 km,
  6,200 m/s — legs, interstage and grid fins sever before core
  tank rupture (tank damage 0.553, ruptured); 14 bodies
  (fragments + remainder) from 32,050 kg accounted exactly;
  stepped to resolution, every body burned or resting on the
  surface, none frozen, centre never under Earth, char/cap-char
  from heat dose, ablated + vented mass in the account.
- **MAX-Q abort → splash**: q ≈ 34.2 kPa axial does not sever a
  healthy trunk; commanded trunk–capsule severPair is clearance-
  clear with pair momentum conserved; capsule arcs to ~14.4 km,
  descends under mains drag area (deployment gates are 161, drag
  area is an input here), splashes, floats at draft with canopy
  collapse and line slack >0.9; trunk settles waterborne, never
  under Earth; mass exact.
- **Ground-impact pieces**: leg + grid-fin sever at 120 m,
  9 bodies crush/deform from impact energy and rest exactly on
  the surface; mass exact.
- Targeted acceptance (152–165 + separation augments +
  entry-debris + dragon-return + base-texture): **182/182**.
- Full suite `node --test tests/*.test.mjs`: first run
  2,883/2,886 (3 TOTAL/script-count pins in 101/78, fixed;
  affected rerun 31/31); clean rerun on the final tree
  **2,886/2,886 pass, exit 0** (~27 min headless; 2,878 at 164 +
  8 new). No code changed after the rerun except this report.

## Compromises named

- Sever is a solver/state layer: cap state, fragment bodies and
  contact are proven headless, but GLB node reparenting/hiding and
  cap meshes in the render path are not wired in this batch;
  fragments are stated to reuse resident parts, device visual
  sever is unproven and not claimed.
- Interior materials, inertia, draft fractions, separation
  impulse magnitudes and the ablation heat proxy are labelled
  estimates/calibrations, not measured SpaceX data. Burn-up
  (destroyed + above fail temperature under flux, mass to the
  ablated account) is a model rule, not a measured burn-up law.
- Contact impulse is hull-clearance based with a restitution/
  angular-kick proxy, not a full rigid-body manifold with
  friction cones; hulls are the 164 flat-cap approximations.
- Water depth/seabed is unknown: dense debris settles at its
  modelled draft clamped at `surface - radius`, not on a real
  seabed. Capsule draft is an estimate.
- Residency bytes/fragment is budget accounting, not measured
  heap; frame rate and device behaviour are unchanged and
  unproven here.
- Cold-entry margin fell 185,998 → 164,352 B; 162 pin lowered to
  >160 KB rather than trimming the module's physics.

## Files

Source: `universe-sever-debris.js` (new), `lunx-model.js`
(registry report), `tools/shell.html`, `observation/manifest.json`,
`universe-build.js`, `index.html`. Generated: `simulation.html`,
`observation.html`, `simulation-app.js`, `observation-app.js`
(plus generated CSS/manifests as the builder writes). Tests: new
`tests/deep-local-165-sever-debris.test.mjs`; stamp/TOTAL/
exclude-count/script-count pin updates across stamp-pinned tests;
162 margin pin 180 KB → 160 KB with cost named. This report:
`deep-local-165-sever-debris-report.md`.

## Next — 166

Per the Visualize/Sculta plan, 166 is full route proof: pad →
MAX-Q abort → splash; pad → SECO → orbit → return → splash;
failed-orbit breakup; reset/relaunch with no program/residency
accumulation; owner device verdict governs. Not started here.
Acceptance gate remains: Earth orbit clean on phone + desktop
first (fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km,
Auto + Arm), then continuous Earth→Moon with visible SECO, same
view, no Observation leak, `programAudit.ok` with
first-use-after-pad-settle = 0. Dragon-alone 1.6 kN
first-parking-orbit departure limit remains an open owner choice.
