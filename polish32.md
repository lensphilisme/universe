# Polish32 — shared Earth daymap/clouds/hires + honest-complete census (local only, no push)

Base: `fix/takeover-polish` @ c50fdba (polish31), suite 1451/1451 before.
Mandate honoured: no quality cut — same files, same tiers, same pixels;
every fix removes a duplicate GPU copy of an identical image or counts
residency that was previously invisible. Owner decisions untouched
(Max-Q bucket, Dragon thruster visuals, V60 proportions, gzip
transport, dead-asset deletion, entry-shell split).

## Duplicates found per route (URL-keyed census audit + load-site audit)

GPU MiB = w×h×4×4/3 mipmapped RGBA8 (census formula).

- **Pad (Simulation)**: Earth daymap 2048×1024 resident twice —
  observatory globe + continuous-Earth atlas, **10.7 MiB** duplicate
  (polish31 measured, now fixed). Earth clouds 2K likewise twice —
  observatory cloud shell + continuous cloud shell, **10.7 MiB**
  duplicate until the shared hires cloud atlas replaced both (and
  permanently if the atlas fetch failed). **Fixed: −21.3 MiB at the
  pad** (−10.7 after cloud-atlas arrival), plus one fetch + one
  decode + one CPU image (8 MiB decoded) saved per map.
- **Orbit / destination**: hires Earth/Moon file loaded independently
  by up to three consumers — globe promotion (`promoteHiTex`, LOD
  loop, moon-hires loader), destination detail, continuous-Earth
  altitude promotion. At the phone 4096×2048 tier each extra copy is
  **42.7 MiB** (170.7 MiB desktop 8192×4096). Descent close-terrain
  patch **cloned** the globe/destination atlas — another full hires
  copy polish4 removed from the surface ground but missed here.
  Registered site photo (Mars HiRISE 2720² = **37.6 MiB**, Moon
  orthophoto 1360² = 9.4 MiB) loaded by both surface ground and
  descent patch. **All fixed by sharing (below).**
- **Observation**: LOD low-tier restore reloaded the 2K base file
  beside the base-loader copy (transient duplicate + wasted decode
  per body); `promoteHiTex` vs LOD-loop hires were two loads of one
  file. **Fixed.** Also found: polish31's shared hires-manifest
  broke `promoteHiTex` — it still called `.ok`/`.json()` on the
  parsed manifest and threw on every call, silently killing that
  promotion path (LOD loop still promoted). Fixed; the revived path
  acquires the same shared hires object the LOD loop holds, so it
  adds no residency — it can only win the race to the same texture.
- **Surface**: ground/tile-shell atlas already shared (polish4) but
  guarded only by a tag on the surface side — globe promotion or
  eviction could still dispose the atlas under the ground. Now
  reference-counted. Site photo duplicate above. Venus ground atlas
  already one object shared ground+shell (owned, unregistered —
  unchanged).
- **Already shared, verified, untouched**: destination meshes borrow
  source geometry/material; cloud hires atlas one object; sky map /
  dot texture / star bins shared instances; model embedded textures
  canonicalised by content hash in `lunx-assets.js`; cinematic
  detail-normal clones shared per (source, transform) — distinct
  transforms genuinely need distinct sampling, kept; road PBR,
  regional/site tiles, deep-sky photos unique per file.
- **Not shared, disclosed**: `universe-transit.js` loads body +
  hires + cloud copies of its own, but `UniverseTransit.start` has
  **no caller** in production (dead route, zero residency). Left
  as-is; if revived it must acquire shared like the other routes.
  Destination-detail canvas downscale (governor limit below the
  smallest hires tier, e.g. performance step ≥9): releases the
  shared ref and makes its private smaller canvas copy exactly as
  before — never downscales the shared object under other
  consumers. QA continuous atlas (`?launchqa` 8K) stays private,
  as before.

## Sharing design

One registry (`universe-runtime.js`, loaded before continuous-Earth
and app): `sharedTextures.acquire(url, owner, load)` — first
caller's `load()` runs through whatever bounded queue/priority that
caller already used (polish23 admission sequencing preserved; the
base-texture scheduler job is itself the admission slot, so
`loadBaseTex` does not nest a second queue job inside the mobile
limit-1 queue), later consumers add **no fetch, decode or upload**.
Consumers that swap away call `release(tex, owner[, disposeFn])`
instead of `tex.dispose()`; disposal happens only at zero refs,
through `queueDispose` where the site was budgeted. Borrowers of a
registered texture (surface preset/custom ground, DEM tile shell,
descent patch) `hold()` a ref. Observatory hires restore
`adopt()`s the retained identity so later acquires share it instead
of loading beside it. A failed load clears the entry (retry works;
continuous Earth falls back to a private load so sharing failure
never removes the planet). Fail-open without the runtime: private
load + direct dispose, exactly as before.

Owners: `globe:<body>` (base + hires + LOD + moon-hires),
`globe:earth-clouds`, `continuous-earth`, `continuous-earth-clouds`,
`destination:<body>`, `surface-preset/custom/tiles:<body>`,
`descent:<body>`, `surface-photo:<body>`, `descent-photo:<body>`.
Every swap/evict/dispose site for a possibly-shared map was routed
through release: base-load downgrade guard, `promoteHiTex`, moon
hires, observatory eviction (base + hires, budgeted), cloud-atlas
arrival (both sides), continuous promotion, LOD controller
(hi/low/prev/band-drop/dispose via injected `disposeTexture`),
destination detail release + downscale, surface-group eviction
(preset/custom/tile-shell/photo refs), descent patch swap/dispose.
Band-drop special case: LOD releasing a hires map that
`promoteHiTex` already bound on the globe material (same object,
same owner) is skipped — the ref stays with the material binding.
Mode-switch / X-exit dispose nothing (continuous state and Earth
surface cache are retained; re-entry `attach` returns the same
state, zero reloads — tested).

Sampling reconciliation (identical pixels): colourspace already
agreed per URL (daymap/hires/photo sRGB, clouds NoColorSpace);
flipY default true everywhere shared; wrap clamp everywhere except
polish4 borrowers raising wrapS to Repeat (no-op for globe UVs in
[0,1], improves seam filtering — existing precedent); anisotropy is
**raise-only to the max any consumer wanted** (daymap 8, clouds
governor(16), hires governor(16) destination / 8 continuous, photo
16 surface) — quality up for some consumers, down for none. No two
consumers of a shared URL genuinely needed different sampling, so
no duplicate was kept on sampling grounds.

## Census extension (recorder residency honest-complete)

Existing fields keep exact semantics (anticipation calibration and
log comparison survive). New fields beside them, byte arithmetic
pure in `universe-runtime.js` and unit-tested vs known dimensions:

- `shadowMaps` + `shadowMapMiBEstimate`: lights' shadow RTs found
  in the census roots, 8 B/px (RGBA8 colour + depth renderbuffer,
  three r180 default target; VSM `mapPass` adds another 8 B/px).
  A 2048 map = 32 MiB; the pad sun at 4096 = **128 MiB** that no
  previous log showed.
- `renderTargetMiBEstimate` + `drawingBufferMiBEstimate`: drawing
  buffer at live canvas size (8 B/px RGBA8 + packed depth/stencil)
  plus retained PMREM environment targets not already counted as
  material textures (assigned `scene.environment` already was).
  Transient warmup/cabin-probe targets are disposed before any
  census and correctly absent.
- `cpuImageMiBEstimate`: decoded RGBA8 image retained behind each
  referenced texture, once per image URL/object (shared texture =
  one CPU copy). Upper bound — a browser may drop the decoded copy
  after upload; headless cannot see which. Render-target textures
  correctly count zero (plain `{width,height}` image).
- `residencyTotalMiBEstimate` = textures + geometry + shadow +
  render targets + CPU images. `censusScope` string updated.

Expected change in the next owner log, same scene: 
`duplicateTextureMiBEstimate` **down 21.3 MiB at the pad** (daymap +
clouds; 10.7 once the cloud atlas has landed) and
`textureMiBEstimate` down the same; new shadow/render-target/CPU
fields appear and `residencyTotalMiBEstimate` reads **higher** than
the old texture+geometry sum — honest accounting, not a regression
(same pattern as polish4/8/31). CPU images alone will read roughly
¾ of the mipmapped texture total if Safari retains decoded images.

## MiB saved summary

- Pad: **−21.3 MiB GPU** (−10.7 daymap, −10.7 clouds pre-atlas),
  −16 MiB CPU decoded images, −2 fetches/decodes.
- Orbit/destination approach: **−42.7 MiB GPU per duplicate hires
  copy avoided** at phone tier (globe/destination/continuous now
  one object; descent clone removed; Mars photo −37.6 / Moon
  −9.4 MiB when surface cache and descent patch coexist).
- Observation: LOD low restore and duplicate hires loads removed
  (transient −10.7 MiB per body restore, −42.7 MiB hires race).

## Tests

New `tests/polish32-shared-textures.test.mjs` (8 tests) executing
production wiring headless: registry identity/one-load/dispose-at-
zero/budgeted-dispose/hold/adopt/failure-retry; continuous-Earth
attach against fake THREE sharing globe daymap+clouds (identity,
no second fetch, anisotropy raise), cloud-atlas release held by
globe, X-exit/re-entry zero reloads, >25 km promotion releasing
(not disposing) the daymap; LOD controller with the integration
registry contract (low restore reuses base object, hires held by
destination across retreat); descent patch binds shared atlas
under a ref (clone would throw); registered photo shared surface↔
descent; census arithmetic vs known dimensions (2048 shadow =
32 MiB, 4096 = 128 MiB, HalfFloat/cube RTs, CPU image vs RT
texture); app/integration/continuous source pins for
release-not-dispose at every swap site.
Full suite: `node --test tests/*.test.mjs` = **1459/1459 pass** (1451 base + 8 new; 11 source pins in older tests updated to the release-not-dispose form, same invariants).

## Honest limits

- Headless only: no device fps, memory survival, or visual verdict
  claimed. Sharing identity and disposal guard are proven as state;
  whether iOS residency actually drops by the arithmetic amount —
  and whether Safari retains the CPU decoded images the census now
  estimates — is the owner's next flight-recorder log
  (`duplicateTextureMiBEstimate` down, new buckets present).
- Census remains an estimate: shadow/RT bytes assume r180 default
  formats (RGBA8 + depth renderbuffer); tile-based GPUs may
  compress or lazily allocate. PMREM intermediates inside
  `fromEquirectangular` are transient and excluded; only retained
  targets count.
- A shared texture retained by a borrower ref (e.g. LOD `st.low`
  cache, surface cache) now survives globe eviction by design —
  that is the guard working; the census counts it once, honestly,
  where before the duplicate copies were counted (or missed).
- Transit dead route and destination downscale path disclosed
  above; neither adds residency on production routes today.
