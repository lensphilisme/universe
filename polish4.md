# Polish4 — textures / realism / fps / crash (local only, no push)

Base: `fix/takeover-polish` @ 01518df, suite 1255/1255 before this batch.
Mandate honoured: no quality cut — same maps, same resolution, same
variation classes. Only duplicate GPU copies and dead painted code removed.

## Audit

### Resident textures — the 458 MiB
- The owner-log figure (682 referenced textures / ~458 MiB) comes from
  `flightRecorderCensus()` in app.js, roots = vehicle root + imported pad
  only. It does **not** count surface ground/atlas, Earth tiles,
  destination globes or observatory hires — total residency is higher.
- **Census bug found:** bytes were counted once per image/source on the
  claim that Texture objects sharing a source share one GPU copy. They do
  not: Three uploads one GL texture per Texture object, clones included.
  So 458 MiB *undercounted* clone waste, and clone-heavy paths were
  invisible. Fixed: bytes counted per Texture object; new recorder fields
  `uniqueTextureImages` and `duplicateTextureMiBEstimate` (bytes beyond
  the first texture per source) attribute clone waste directly.
  Consequence, stated plainly: the next phone log's
  `textureMiBEstimate` will read **higher** than 458 for the same scene
  until the dedupes below land on device, and anticipate pressure
  thresholds (>=430 MiB) may trip earlier. That is honest accounting
  feeding crash anticipation, not a regression.
- Already deduped before this batch (verified in code): GLB byte-identical
  images remapped pre-parse (`dedupeGLBImages`), canonical image sharing
  across assemblies, canonical Texture sharing per
  (hash, colour space, wrap, filter, transform) on constrained devices
  (`shareIdenticalTextures`), Heavy side cores clone-share geometry/
  materials/textures, base planet maps deferred/evicted, hires promoted
  only in LOD band under a per-frame upload byte budget.
- **Top waste found — texture clones outside the GLB path:**
  1. Surface ground cloned the globe atlas three ways (preset ground,
     custom landing, terrain tile shell). Each clone is a full extra GPU
     copy: 42.7 MiB at the 4096x2048 phone tier, 170.7 MiB at 8192x4096
     desktop, mipmapped.
  2. Vehicle detail cloned the roughness texture for **every**
     tank/ceramic/weld mesh (per-panel offset): 0.08 MiB each at 128px
     phone, 1.33 MiB each at 512px desktop, unbounded count.
  3. Cabin hero cloned map+normal+roughness for **every** wall panel
     (per-panel phase/rotation): 3 copies per panel, unbounded count.

### Program count
- Owner logs: 80 at pad, 138–212 through ascent/handoff. Attribution
  ledger + needed-only warmup with program-key dedupe already in place
  (anticipate-7). Static audit: custom shader finishes share programs via
  `customProgramCacheKey` per kind (`v60-finish-5-<kind>`, return-visual,
  vehicle-batch `-hardware`), so per-panel material clones do **not**
  multiply programs — they cost per-draw uniform/state uploads, not
  compiles. `dedupeMaterials` excludes onBeforeCompile materials because
  the finish closure captures per-mesh bounds; canonicalising those would
  change pixels, so it stays excluded. No program-count change in this
  batch; nothing found that compiles a program per mesh.

### Draw calls
- Surface frame = 3 layer passes (atmosphere / celestial / surface) with
  traversal pruning and one shared matrix update; per-pass calls recorded
  in `drawAudit`. Site/pad: exact-material dedupe + rigid instancing
  (incl. 2-instance groups) + bounded 32 m-cell merging, saved draws
  reported per opaque pass. Vehicle: instanced batching on desktop,
  index-LOD on mobile. Star sky = 5 magnitude-bin Points draws.
- This batch does not change draw-call count; it removes texture
  residency and per-draw texture binds' backing copies. Claiming a draw
  saving without a device log would be invention.

### Jupiter surface texture = globe texture
- Verified: surface skies borrow the real globe meshes (FIX3
  `skyBorrowObj`/`skyRealObj`); Jupiter from Europa/Ganymede is the
  Jupiter globe mesh wearing its exact material/map (2K base, hires
  4096 promoted on approach), true angular size, body-fixed orientation.
- But dead painted disc branches still existed in `discTex`
  (moon/earth/jupiter/saturn/neptune/mars/uranus + helpers) with no
  caller — a painted Jupiter waiting to be re-wired by mistake.
  Deleted; only the Sun forward-scatter halo remains (atmospheric
  effect, not a body). Test pins `discTex` to the halo branch only.

## Fixes in this batch
1. **Shared globe atlas** (`shareGlobeAtlas` in app.js, terrain
   `setAtlas`): preset ground, custom-landing ground and terrain tiles
   now use the globe texture object itself. wrapS Repeat is a no-op for
   globe UVs in [0,1] and improves seam filtering; anisotropy only rises
   to the ground's governor value. `sharedGlobeAtlas` tag guards every
   surface disposal path (group eviction, custom-imagery replace,
   preset restore, terrain atlas swap) so the globe map is never freed
   under the globe. Saves up to 2–3 atlas GPU copies per surface visit.
   Trade-off noted: if the globe map is later evicted/promoted while a
   cached surface still references it, that surface re-uploads from the
   retained CPU image on next render — correct pixels, one upload,
   instead of permanent duplicate residency.
2. **Bounded roughness variants** (vehicle detail): per-panel phase
   quantised to 16 shared clones per kind. Colour step and shader-finish
   noise still vary per panel.
3. **Bounded cabin panel variants**: phase/rotation quantised to 16
   shared 3-map sets per texture set, same phase across map/normal/
   roughness as before.
4. **Painted discs deleted** (above).
5. **Honest census** (above): per-Texture-object bytes +
   `duplicateTextureMiBEstimate` / `uniqueTextureImages`.

## Tests
- New `tests/polish4-texture-dedupe.test.mjs` (5 tests): behavioural
  variant-cache bounds (5000 panels -> <=16 roughness copies, <=48 cabin
  copies, stable bucket identity, same source map), shared-atlas source
  guards incl. disposal protection, Jupiter/disc deletion, census fields.
- `tests/shared-terrain-material.test.mjs`: clone assertion updated to
  the shared-object invariant (same atlas, no clone).
- Full suite: `node --test tests/*.test.mjs` = **1260/1260 pass** (1255 base + 5 new).

## Honest limits
- Headless only: no device fps, memory survival, or visual verdict
  claimed. Owner's fresh-tab phone retest is the judge, and its recorder
  log now carries `duplicateTextureMiBEstimate` to prove clone waste
  before/after.
- Quantised panel phase means panels sharing a bucket share roughness/
  cabin phase (16 classes instead of unique-per-panel). Resolution,
  maps and colour variation are unchanged; if the owner sees repetition,
  raising the bucket count is a one-constant change with linear cost.
- Census roots unchanged (vehicle + pad): surface/destination residency
  still not in the 458 MiB figure. Widening roots risks census cost and
  truncation; left for a batch that can measure it on device.
