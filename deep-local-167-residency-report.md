# deep-local-167 — realism residency audit + KTX2/budget admission

Stamp `2026-12-21-deep-local-167`, local only. No push, merge, PR
or live claim. Headless green is not "fixed": the owner's device
flight on this exact stamp governs, as with 153–166. No fps,
60 fps or device-residency claim is made anywhere in this batch.

## Cause

- **Residency was argued from asset-tree size, not measured by
  route.** The tree is ~1.2 GB, but Simulation never downloads
  all of it; what cold entry, pad and orbit actually fetch and
  can reside had no single measured audit, so the <~500 MB
  target could neither be proven nor honestly failed.
- **KTX2/Basis existed only inside GLB variants.** three r180
  `KTX2Loader` is already wired in `lunx-assets.js` for
  `KHR_texture_basisu`, and the mobile/compressed whole-stack
  variants carry KTX2 images — but production flies the
  uncompressed partitioned packages, standalone Earth/cloud/
  sky textures are JPG/PNG with no KTX2 path, no encoder
  (`toktx`/`basisu`) exists in the tree, and texture admission
  had no angular-size/budget gate of its own.

## Measured audit (`tools/audit-residency.mjs`, own code)

Real numbers from the tree, manifests and GLB headers; GPU
figures are RGBA8+mip-chain ceilings (authored/admitted), not
drawn resident — LOD, batching, sharing, caps and cold
eviction decide the drawn set, and only the device census in
the flight recorder measures that.

- **Tree**: 1,202,272,689 B (1,146.6 MiB), 243 files. Models
  1,032,101,639 B (984.3 MiB), tex 72,703,730 B, terrain
  31,500,455 B, data 27,258,860 B, lighting 21,464,693 B.
  Standalone `.ktx2` files: **0**. KTX2 encoders on PATH: none.
- **Cold entry** (simulation.html + 68 refs): **4,778,077 B**,
  margin **150,230 B** under the 4.70 MiB cap (167 module +
  wiring cost 6,403 B; pin >150 KB kept, barely). Dynamic
  imports on first model load: 194,124 B (GLTFLoader +
  meshopt + KTX2Loader + ktx-parse); Basis transcoder
  584,862 B conditional on KTX2 textures actually loading.
- **Pad download (production)**: partitioned site 24,202,780 +
  booster 68,965,716 + upper 78,370,272 + launchpad
  49,223,152 + manifests = **220,897,422 B (210.7 MiB)**,
  plus cold entry, dynamic imports, base textures
  (earth/clouds/sun/moon 2K + sky = 7,060,788 B) and support
  files (~1.44 MB) ≈ **234 MB** before terrain/site dressing
  streams. Cached verified chunks make repeat entry cheaper;
  first entry pays it. GPU-candidate pins for the same four
  packages total 184,326,488 B, but the packages are not in
  the tree, `approvedForRuntime===false`, and
  `v60-gpu-release-approved.json` is absent — the gate stays
  shut, honestly.
- **Variants**: master 348,943,524 B; runtime 157,135,456 B
  (same geometry, JPEG images); mobile 107,075,968 B and
  compressed 144,319,272 B (meshopt + KHR_texture_basisu,
  418 KTX2 images) — round-trip losses vs master (164) keep
  them out of the hero path.
- **Embedded textures are the residency whale.** Authored
  unique-image GPU ceiling: site 125,829,048 B (120 MiB,
  193,712 tris, 49 tex), booster 439,003,748 B (418.7 MiB,
  559,430 tris, 56 tex, 48 PNG), upper 555,957,076 B
  (530.2 MiB, 1,204,408 tris, 84 PNG tex), launchpad
  836,069,972 B (797.3 MiB, 319,769 tris, 191 materials,
  80 tex). Mobile caps (site 512, pad 256, vehicle data-maps
  512, colour full) cut those to 56.7 / 186.7 / 334.2 /
  21.3 MiB. Geometry buffers total 76,301,786 B at the pad.
  Basis ETC2 transcode estimate is ~1/8 of authored GPU
  (upper ≈66 MiB) — labelled estimate, not measured.
- **Standalone textures**: each 2K map 11,184,812 B GPU
  (10.7 MiB); sky authored 4096×2048 capped to 2048 at
  startup (10.7 MiB admitted); Earth hires 8K 178,956,972 B
  (170.7 MiB) / 4K 44,739,244 B (42.7 MiB); clouds/moon
  hires the same tiers; site-HD 4096² 85.3 MiB (mobile
  2048² 21.3 MiB); road maps 21.3 MiB each; concrete/steel
  detail normals 85.3 MiB each (cinematic path).
- **Budget scenarios vs 500 MiB** (assembly texture ceiling +
  geometry + standalone; ceiling, not drawn):
  pad-mobile **760,190,386 B (725 MiB), over by
  235,902,386 B**; pad-desktop 2,089,085,690 B (1,992 MiB);
  orbit-mobile **470,531,112 B (448.7 MiB), within target**
  — only because site/booster/launchpad are evicted and the
  upper is mobile-capped; orbit-desktop 810,269,736 B
  (772.7 MiB), over. Programs: 31 spine families (159–166),
  no new family in 167; drawn draws/triangles remain a
  device-census number, not claimed here.

## Changes

### Residency module (inside `universe-asset-conditioning.js`)

Simulation-only, no new script (TOTAL 78/69/35 unchanged),
no new program family:

- **Catalogue pins**: 11 standalone pad/orbit textures
  (path/dims/file bytes) and 4 assembly residency records
  (bytes/triangles/geometry/authored+mobile texture GPU),
  verified against real files, image headers, manifests and
  the audit tool in tests — drift fails loud.
- **`gpuTextureBytes(w,h,format)`**: exact RGBA8 mip-chain
  sum; ETC2 (0.5 B/px) and ASTC/BC7 (1 B/px) Basis
  estimates, labelled.
- **`resolveTextureSource(entry,caps)`**: KTX2 only when a
  real encoded file is catalogued **and** KTX2Loader **and**
  a GPU compressed format are present; otherwise JPG
  fallback with the reason named (`encoder gap` today for
  every standalone texture). Never invents a `.ktx2` path.
- **`textureAdmission` / `assemblyAdmission`**: angular-size
  admission with the same hysteresis as lunx
  `distanceResidency` (evict <0.5 px, admit >1.25 px at
  1000 px focal), needed-width from projected size, budget
  deferral for non-pinned detail, pinned (flown upper/
  capsule, close Earth) never deferred or evicted.
- **`residencyBudget(scenario)`**: pad/orbit × mobile/
  desktop ceilings byte-identical to the audit tool;
  `report()` now carries the residency summary. Detail
  only — admission never touches physics, positions, fuel
  or the flown spacecraft.

### Wiring (`universe-continuous-earth.js`)

Earth hires-atlas promotion now consults `textureAdmission`
with Earth's projected disc size: close orbit (200 km,
neededWidth 4096) always admits the same detailed Earth;
far departure (neededWidth ≤2048, ≳6,400 km altitude)
defers the 8K/4K decode instead of residing it for a small
disc, rechecking on the existing 30 s cadence so return to
close range promotes again. Same texture at every tier,
never a different Earth; decision exposed as
`atlasAdmission` in Earth residency. Module absent ⇒ prior
behaviour (admit).

Licence: own code; Visualize MIT labelling adapted;
Sculta/FlightGear GPL not copied, embedded or run. Basis/
KTX2 via three r180 (MIT) loader already in tree.

Stamp bumped to `2026-12-21-deep-local-167`; worlds
regenerated (`simulation.html: -9 scripts, -15 DOM`,
`observation.html: -43 scripts, -5 DOM`). Stamp pins updated
across stamp-pinned tests.

Preserved: 153 components, 154 one state/clock, 155 metre
frame, 156 one Earth, 157 one scene/camera, 158 residency/
separation, 159 spine/precompile, 160 plumes, 161 entry/
aero, 162 cutaway, 163 evidence/guided, 164 hulls/LOD,
165 sever/debris, 166 route proof + cap meshes. No
Observation leak; no premade animation or decorative fire.

## Proof (headless, narrower than device)

- New residency tests: **7/7** (audit pins, pad/variant/GPU-
  gate honesty, budget scenarios, catalogue-vs-files, KTX2
  fallback reasons, admission hysteresis/pinned/budget,
  Earth-atlas wiring, separation/stamp/bytes).
- Targeted acceptance (167 + 152–166 + separation augments/
  dynamic-loads/light-count/upload-guard/separate-entries +
  continuous-earth/catalogue/compressed/memory/program
  residency): **175/175**.
- Full suite `node --test tests/*.test.mjs`: clean run on
  the final tree **2,903/2,903 pass, exit 0** (~23 min
  headless; 2,896 at 166 + 7 new). No code changed after
  the run except this report.

## Compromises named

- **Encoder gap is real**: no `toktx`/`basisu` in tree or on
  PATH, zero standalone `.ktx2` files, so standalone KTX2
  is loader+manifest+gate only; every standalone texture
  still flies JPG. Encoding Earth/clouds/sky/terrain to
  Basis and cataloguing the files is the next step, gated
  on an encoder the owner accepts and visual diff proof
  (real textures, 4K close-up preserved).
- **GPU-candidate packages remain unapproved and absent**:
  the 184 MB KTX2/meshopt partition set cannot fly until
  packages land in tree and `v60-gpu-release-approved.json`
  evidence exists; 167 does not weaken that gate.
- **Ceilings, not drawn resident**: scenario totals assume
  every admitted assembly texture uploads. Drawn set, CPU
  image residency, render targets, shadow/transmission
  buffers and JS heap are device-census numbers; pad-mobile
  ceiling over target does not prove the phone resides
  725 MiB, and orbit-mobile under target does not prove
  60 fps. Both directions need the owner device log.
- **Desktop pad ceiling (1,992 MiB)** is authored PNG
  textures with no caps; desktop relies on LOD/batching/
  eviction, unproven headless at that scale.
- Cold-entry margin fell 156,633 → 150,230 B; the >150 KB
  pin survived by 230 B. Next module growth must trim or
  lower the pin honestly.
- Stale comment found, not fixed in code behaviour:
  `shareIdenticalTextures` comment says data maps tier to
  2048 px; code caps to 512 px. Audit uses the code.

## Files

Source: `universe-asset-conditioning.js` (catalogue, GPU
math, KTX2 resolution, admission, budget),
`universe-continuous-earth.js` (atlas admission wiring),
`universe-build.js`, `index.html`, `tools/shell.html`
(stamp). Tool: `tools/audit-residency.mjs` (measured audit,
`--json`). Generated: `simulation.html`, `observation.html`,
`simulation-app.js`, `observation-app.js` (plus generated
CSS/manifests as the builder writes). Tests: new
`tests/deep-local-167-residency.test.mjs`; stamp pin updates
across stamp-pinned tests. This report:
`deep-local-167-residency-report.md`.

## Remaining

- **Device gate governs**: Earth orbit clean on phone +
  desktop first (fresh tab Falcon 9, 12,519 kg, reserve
  15 t, 200 km, Auto + Arm), then continuous Earth → Moon
  with visible SECO, same view, no Observation leak,
  `programAudit.ok`, and the recorder residency census
  against the 167 ceilings. Nothing here is fixed/live
  until the owner flight on stamp
  `2026-12-21-deep-local-167` (push only on a named owner
  window).
- Realism next steps in value order: (1) Basis-encode
  standalone Earth/clouds/sky + site/road/detail textures
  with diff gates and catalogue them (est. ~8× GPU saving
  on those maps); (2) land + approve GPU-candidate
  partitions or re-encode partitions losslessly-slotted
  (the pad ceiling is the whale: 628 MiB mobile-capped
  assembly textures); (3) tile/virtual-texture streaming
  for terrain by angular size; (4) SpaceEngine-class sky.
  Each local, proven, reported; device verdict governs.
