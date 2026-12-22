# deep-local-164 — asset conditioning: GLB audit/manifest/LOD/hulls

Stamp `2026-12-21-deep-local-164`, local only. No push, merge, PR or
live claim. Headless green is not "fixed": the owner's device flight
on this exact stamp governs, as with 153–163. Batch 165 not started.

## Cause

- **Assets were unconditioned.** The V60 master (348,943,524 B,
  10,211 nodes, 3,314,641 unique-primitive triangles), runtime /
  mobile / compressed variants, booster/upper/Dragon/site partitions,
  launchpad, Dragon propulsion overlay and flame plume had no single
  audit of named parts, pivots, units/axes, watertight/non-manifold/
  degenerate geometry, and no round-trip proof of what a variant
  drops. Mobile/compressed silently drop 90 textures vs master.
- **Manifest fault found:** capsule fallback GLB nodes classified to
  a `structure` component that does not exist on the capsule assembly
  (its structure is `shell`), so those nodes never took damage/char
  through ComponentState. Fixed in `classifyNode`.
- **No hulls/clearance for contact.** 165 sever/debris/contact had
  no collision hulls, separation planes or clearance pairs; GLB
  shells are mostly open (booster: 159 watertight vs 286 open
  primitives, 375,470 boundary edges), so contact cannot ride the
  visual mesh.
- **Missing geometry was unlabelled:** no service-module GLB exists
  in the tree, and upper/Dragon GLBs have no named trunk/solar/
  heat-shield/drogue nodes. Both are now recorded, not papered over.

## Changes

### Offline audit pipeline (`tools/audit-assets.mjs`, own code)

Licence boundary kept: Sculta (GPL) external-only — not run,
embedded or copied; FlightGear (GPL) not copied; known-vs-estimated
labelling adapts Visualize (MIT). The tool parses GLBs directly
(partitioned `.bin` sets read as one virtual GLB, no 349 MB
concatenation), decodes accessors (interleaved/normalized; sparse
and meshopt reported, not decoded), and writes
`assets/models/asset-manifest-164.json` (94 KB, not loaded at
runtime). `--check` regenerates and fails on drift or an unmapped
flown node.

Per asset: bytes/SHA-256 vs partition manifest (all match), GLB
length, nodes/mesh nodes/unnamed/duplicate names, meshes/primitives,
materials/textures/images/animations/skins, UV/normal/tangent
primitives, material texture slots (baseColor/MR/normal/occlusion/
emissive), scene world AABB, hinge/pivot nodes with world positions,
units/axes (metres, +Y up by glTF convention; bounds consistent —
booster y 4.008–52.566, upper 47.859–70.355, Dragon 62.51–70.355 —
labelled not a units proof), and geometry stats over unique
primitives: triangles, degenerate, boundary/non-manifold edges,
watertight vs open primitives, local-space volume/area (labelled;
booster local coords are matrix-scaled). Master/runtime:
3,314,641 tris, 136 degenerate, 61 non-manifold edges, 2,178
watertight / 1,014 open primitives. Booster 559,430 tris; upper
1,204,408; Dragon 1,111,860 (0 non-manifold). Compressed variants:
geometry stats honestly skipped (meshopt/basisu not decoded).

### Component manifest (`universe-asset-conditioning.js`, Simulation-only)

Loaded after components, before Draco; excluded from Observation
(shell TOTAL 77, Simulation 68, Observation 35). Same solver/scene/
Earth/camera — data over ComponentState, no second asset world.

- **Build-failure gate:** every visible mesh node of the flown
  partitions (booster core, upper, Dragon, propulsion overlay) must
  classify to a real ComponentState or an explicit exclusion;
  `assertManifest` throws on unmapped/unknown-component, and the
  audit tool exits 1 on gate failure. All four pass: 0 unmapped.
  Master/site/launchpad/flame are site/effect geometry, not gated;
  their unmapped counts (115/115/1,108/2) are reported honestly.
- **Component catalogue:** all 59 solver components (core/stage2/
  trunk/capsule/service) with mass, failure thresholds
  (dose/soft/fail/q/g from the component specs), hull id, sever
  plane, debris variant, and inertia as a labelled estimate
  (solid-cylinder proxy from hull size + mass, never measured data).

### Round-trip diff + distance LOD gates

- `diffSummaries`: any drop in nodes/meshes/materials/textures/
  images/animations/UV/normal primitives or baseColor/MR/normal/
  occlusion/emissive slots, or bounds drift >0.02 m, is loss;
  lossy copies are never admitted as hero replacement. Verdicts vs
  master: **runtime lossless** (identical counts/geometry stats);
  **mobile lossy** (materials 320→313, textures 418→328, one slot
  each of baseColor/MR/normal, bounds drift 0.026 m); **compressed
  lossy** (textures 418→328). Originals stay authoritative.
- `lodForAngularSize`: flown hero full quality close (>120 px);
  reduced index only under the existing subpixel contract
  (error ≤0.45 px, span ≤120 px); subpixel culled below 2 px. LOD
  never moves/scales physics.
- `decimateIndices`: own vertex-clustering LOD generation over
  indexed geometry; representative vertices are original vertices,
  so UVs/normals/materials ride unchanged and only triangles drop;
  degenerate/cluster-collapsed triangles removed and counted;
  errorM is the largest cluster radius (bound, not silhouette
  claim). `lodGate` admits only lossless-slot + reduced-triangle +
  subpixel-error derivations. Manifest trial on dragon-propulsion:
  0.02 m/0.05 m cells admitted, 0.1 m rejected (1.22 px at 100 m).
  No asset file was replaced; render-path vehicle LOD unchanged.

### Collision hulls + clearance pairs (ready for 165)

Vehicle-local frame: metres, +Y up stack axis, origin booster base
centre (authored y − 4.008). Twelve flat-cap cylinder/box hulls:
core, interstage, stage2, trunk (estimated — no named trunk nodes),
capsule, heat-shield, nose, chute bay, service (estimated — no
GLB), grid-fin, leg, Heavy strut (4.27 m spacing, 0.61 m skin gap,
stations 4.2/46.7 m from UniverseHeavy.DIMS; no strut nodes in GLB).
Five separation planes (stage1–stage2 y48.56 known; stage2–Dragon,
trunk–capsule, capsule–service estimated; Heavy lateral known) and
nine clearance pairs (trunk–capsule, capsule–service, stage
separation, Dragon–stage2, Heavy cores, fin–interstage, leg–core,
chute-bay–capsule, strut–cores). `hullClearance`/
`separationClearance` give surface clearance with axial/lateral
travel and tilt loss; attached/contained overlap is by design, not
recontact. Proven behaviours: trunk–capsule touching at 0 m, clear
at 0.1 m, tilt eats clearance; MVac nozzle inside interstage is
recontact at 1 m separation, clear at 5 m; Heavy skin gap exactly
0.61 m. Wired into `componentRegistryReport().assetConditioning`
in lunx-model (read-only, no new geometry/materials/programs).

Stamp bumped to `2026-12-21-deep-local-164`; worlds regenerated
(`simulation.html: -9 scripts, -15 DOM`, `observation.html:
-42 scripts, -5 DOM`). Simulation cold entry 4,742,309 B =
4.523 MiB, **margin 185,998 B** — the conditioning module costs
~14 KB; the 162 >200 KB margin pin was lowered to >180 KB with the
cost named in the test (163 pin >150 KB intact).

Preserved: 153 condition-driven component/Draco/GLB damage, 154 one
flight state/clock, 155 floating-origin metre frame, 156 one Earth,
157 one scene/camera/rig, 158 distance residency/separation, 159
spine/precompile audit, 160 plume family, 161 entry/aero, 162
cutaway, 163 evidence/guided (spine = taught numbers). No
Observation leak; no premade animation or decorative fire.

## Proof (headless, narrower than device)

- New `tests/deep-local-164-asset-conditioning.test.mjs` (7 tests):
  catalogue + missing service; real bounds/pivots/geometry stats;
  flown manifest gate + unmapped build failure + capsule-shell
  fault; round-trip verdicts (runtime lossless, mobile/compressed
  lossy, synthetic slot loss fails); LOD policy/generation/gate
  (subpixel admitted, texture loss and silhouette error rejected,
  originals untouched); hulls/planes/pairs clearance behaviours;
  separation/load order/stamp/bytes/licence.
- Audit tool run + `--check` green (regeneration identical,
  gateFailures empty).
- Targeted acceptance (152–164 + vehicle-lod + v60 integration/
  streaming + separate-entries + separation + dragon-return):
  **218/218**.
- Full suite `node --test tests/*.test.mjs`: first run 2,874/2,878
  (4 script-count/TOTAL pins in base-texture/101/78, fixed);
  affected rerun 22/22; clean rerun on the final tree
  **2,878/2,878 pass, exit 0** (~23 min headless; 2,871 at 163 +
  7 new). No code changed after the rerun except this report.

## Compromises named

- Trunk/solar/heat-shield/drogue have no named GLB nodes; those
  components map via shell/structure fallback and their hulls are
  estimated from Dragon bounds. Service module has no GLB at all;
  hull estimated, modelled kit only.
- Most booster primitives are open shells, not watertight solids;
  hulls, not GLB shells, carry contact in 165. Volume/area are
  local-space (node matrices scale them).
- Mobile/compressed geometry stats not decoded (meshopt/basisu);
  their loss verdict rests on JSON-chunk slots/bounds, which is
  enough to reject them as hero replacements but not a full
  geometry diff. Runtime variant is slot/geometry-count identical
  to master; per-vertex equality was not hashed.
- Launchpad world AABB is ~72×131×59 km as authored/quantized —
  site dressing, not metre-scale vehicle geometry.
- Decimation errorM is a cluster-radius bound; admission still
  requires the subpixel gate at the actual span/distance, and no
  derived LOD was shipped into the render path in this batch.
- Cold-entry margin fell 200,169 → 185,998 B; 162 pin lowered to
  >180 KB rather than trimming teaching comments elsewhere.
- Frame/residency/device behaviour unchanged and unproven here;
  hull clearance is geometry data, not yet a contact solver (165).

## Files

Source: `universe-asset-conditioning.js` (new), `universe-components.js`
(capsule fallback → shell), `lunx-model.js` (registry report),
`tools/shell.html`, `observation/manifest.json`, `universe-build.js`,
`index.html`. Tool: `tools/audit-assets.mjs` (new). Generated:
`assets/models/asset-manifest-164.json`, `simulation.html`,
`observation.html`, `simulation-app.js`, `observation-app.js` (plus
generated CSS/manifests as the builder writes). Tests: new
`tests/deep-local-164-asset-conditioning.test.mjs`; stamp/TOTAL/
exclude-count pin updates across stamp-pinned tests; 162 margin pin
200 KB → 180 KB with cost named. This report:
`deep-local-164-asset-conditioning-report.md`.

## Next — 165

Per the Visualize/Sculta plan, 165 is runtime sever/debris/contact
geometry from component thresholds, using these hulls/planes/pairs;
breakup/impact/splash acceptance routes. Not started here.
Acceptance gate remains: Earth orbit clean on phone + desktop first
(fresh tab Falcon 9, 12,519 kg, reserve 15 t, 200 km, Auto + Arm),
then continuous Earth→Moon with visible SECO, same view, no
Observation leak, `programAudit.ok` with first-use-after-pad-settle
= 0, plume/entry-aero/cutaway/evidence truth on device. Dragon-alone
1.6 kN first-parking-orbit departure limit remains an open owner
choice.
