# Polish31 — asset/residency waste audit (local only, no push)

Base: `fix/takeover-polish` @ 763552f (polish30), suite 1443/1443 before.
Mandate honoured: no quality cut — no texture, geometry, or detail tier
lowered anywhere. Every fix below removes a duplicate copy, a dead
load, or heap overhead for identical values. Owner decisions untouched
(Max-Q bucket, Dragon thruster visuals, authored V60 proportions).

## Inventory (repo, served tree)

Total tracked: 1,073 files, 1,178.9 MiB. By tree: `assets/models`
984.1 MiB (39 files), `assets/tex` 69.3, `assets/terrain` 30.0,
`assets/data` 26.0, `lib/three-r180` 25.4, `assets/lighting` 20.5,
fire video 11.1 (mp4+webm), `assets/ds` 1.9, `assets/shape` 1.9,
`assets/terrain-tiles` 1.3, root JS/CSS/HTML ~3.9, tests 1.6,
tools 0.2. Duplicate-content files (SHA-256, all sizes): **none**
except two 22 B `.gitkeep` files. Duplication in this repo is
semantic (same image/data loaded twice, variant packages), not
byte-identical files.

Model packages (only one route loads at a time): partitioned
site 23.1 + booster 65.8 + upper 74.8 MiB and launchpad 46.9 MiB are
the production Simulation route (210.5 MiB cold). `falcon-v60`
332.8 MiB is the master fallback/QA variant, `falcon-v60-runtime`
149.9 the canonical Dragon-return variant, `lunx-dragon-v60` 51.0
the isolated Dragon, `falcon-v60-mobile` 102.1 / `-compressed`
137.6 are `launchqa`-only diagnostics (`.vercelignore` already
documents this split). None of the diagnostic packages load in
production; they are deploy weight, not residency.

## Cold bytes per route (unique files, uncompressed wire)

- **Entry shell** (index + 65 unique script/style/manifest/icon
  refs, preloads counted once): 4,561,383 B (4.35 MiB); 4,368,028 B
  without the apple-touch icon. All ~60 modules load before the
  mode choice, Simulation-only and Observation-only alike — the
  monolith references both, so script-level splitting was audited
  and rejected as unsafe without a loader redesign (see limits).
- **Boot eager assets** (before choice, before this batch):
  9,601,343 B — stars 330,267; asteroids 376,254; Phobos shape
  1,584,321; deepsky 70,042; stations TLE 2,016; Milky Way sky
  4,530,273; Sun/Earth/Moon base + clouds/night/ring maps.
  After this batch the picker loads 7,570,726 B (−2,030,617 B).
- **Either mode after choice**: ephemeris/SPICE/Voyager caches
  26,845,063 B (25.6 MiB) sequential (polish23), now retained flat.
- **Observation**: planet base maps 1.82 MiB files / 74.7 MiB GPU,
  deferred moon/dwarf base maps 7.22 MiB / 123.8 MiB GPU idle-filled
  one at a time, deep-sky photos 1.75 MiB (capped 1024 px decode),
  hires promotion per approach (phone tier 4096×2048 = 42.7 MiB GPU
  per body; desktop 8192×4096 = 170.7 MiB for Earth/Moon/Mars/
  Mercury, released on retreat/eviction).
- **Simulation pad (cold)**: models 210.5 MiB (above) + road PBR
  8.84 MiB files (phone decode capped 1024 px) + Earth site HD
  0.63 MiB phone / 2.0 MiB desktop + regional tiles 1.34 MiB +
  earth-global DEM 0.67 MiB + HDR 3.78 MiB desktop-only (`live()`
  returns early on small screens; `apply()` detail normals
  4096×4096 = 85.3 MiB GPU each are desktop/QA-only).
- **Destination (Moon example)**: moon-global DEM 5.22 MiB file,
  hires moon-4k 1.89 MiB phone, cloud atlas 4k 2.11 MiB, relief
  geometry ~14.5 MiB CPU+GPU (720×360).
- **Surface**: site DEM ~0.09 MiB + albedo; Moon HD survey
  0.99 MiB JSON + orthophoto; Mars HiRISE 2.88 MiB PNG (2720²,
  37.6 MiB GPU — displayed across a 680 m site at close range,
  justified at 4K, phone included via approach-only load).

Gzip transport (existing tool, dry-run only, nothing generated):
production model parts 210.53 → 156.27 MiB wire (−54.26 MiB,
−25.8%) if `.gz` copies + manifest entries are published. That
adds ~156 MiB of duplicate files to the repo/deploy, so it stays
an owner/deploy decision, listed below — not done here.

## Runtime residency audit (headless simulation, phone tiers)

GPU texture MiB = w×h×4×4/3 mipmapped RGBA8 (the census formula).
No compressed-format textures ship except KTX2/Basis inside GLB
candidates (not production); colour maps are sRGB, normal/roughness/
cloud-alpha are linear/NoColorSpace — checked per class, correct.
Anisotropy is governor-capped for scenery, full for the spacecraft.

- Observatory idle-filled: base maps 230.5 MiB GPU (upfront 32.0 +
  planets 74.7 + deferred 123.8) + clouds/night/ring 32.0 + sky
  10.7 phone (42.7 desktop) ≈ 273 MiB before any hires promotion.
  This is why Simulation entry evicts planet/deferred maps
  (polish4/8/9); Sun/Earth/Moon + night + ring stay (sky borrow).
- Simulation pad duplicates found: Earth daymap resident twice
  (observatory globe + continuous-Earth atlas, 10.7 MiB GPU each;
  continuous copy disposed on hires promotion >25 km), Earth
  clouds 2K loaded twice transiently until the shared hires cloud
  atlas replaces both (42.7 MiB phone, shared object — correct).
  The census could not see the daymap duplicate: two TextureLoader
  loads have distinct source objects, so identity keying missed it.
- Geometry: destination relief (Earth/Moon/Mars) each retained an
  identical 720×360 UV attribute (2.0 MiB) + index (6.2 MiB).
  Sky-bin geometries are shared objects; destination copies share
  source geometry/material; surface cache capped at 3 + Earth;
  destination cache capped at 12 with LRU eviction.
- Programs: needed-only warmup/precompile with the polish8 key;
  13 `customProgramCacheKey` sites, all kind-level, none per-mesh.
  No program change in this batch.
- Heap (the iOS pressure the census does not show): ephemeris rows
  retained as 231,215 nested arrays (~24.7 MiB Node heap measured);
  DEM heights as packed-double arrays (global grids alone
  2,333,520 values); earth-global fetched/parsed/retained 3×.

## Fixes in this batch

1. **Ephemeris flat storage** (`universe-ephemeris.js`): rows →
   one `Float64Array` per body, bit-identical doubles, identical
   interpolation. Measured Node heap 24.7 → 12.4 MiB
   (**−12.3 MiB** retained, both modes). Malformed rows now reject
   cleanly instead of interpolating garbage. `residentBytes()`
   exposes the retained total.
2. **Shared global DEM + packed heights** (`universe-terrain.js`,
   `app.js`, `universe-continuous-earth.js`,
   `universe-dragon-return.js`): `UniverseTerrain.loadGlobal(id)`
   is the one fetch/parse/object for earth/moon/mars-global; the
   globe DEM shell, continuous Earth, and `loadGlobalDem` share it
   (was 3 earth-global copies: −2 fetches/parses, −2 height
   arrays). All DEM heights (global, site, lunar HD) pack to
   `Float32Array`: global grids are integer metres (exact in
   Float32), site grids round <0.1 mm. Global heights alone
   18.7 → 9.3 MiB (**−9.3 MiB** when all three load; −2.0 MiB for
   Earth-only Simulation). Dragon-return accepts typed heights.
3. **Mode-gated boot catalogues** (`app.js`): measured asteroids +
   OpenNGC deepsky (446,296 B) are Observation-only and no longer
   fetch/parse/build in a Simulation session or at the picker;
   Phobos shape (1,584,321 B, reachable in Simulation) waits for
   the entry choice instead of competing with the picker. QA and
   no-picker paths release immediately (fail-open). Stars/Milky
   Way stay eager — both modes draw that sky.
4. **Relief topology sharing** (`app.js`): UV + index attribute
   objects shared across Earth/Moon/Mars relief geometries
   (**−7.9 MiB** CPU+GPU per extra relief body; positions/normals
   remain per-body DEM). Disposal re-uploads shared buffers once.
5. **Honest census** (`app.js`): shared attribute/index arrays
   counted once with new `duplicateGeometryMiBEstimate`;
   texture duplicates keyed by image URL so same-file double
   loads (Earth daymap) finally appear in
   `duplicateTextureMiBEstimate`. Next owner log will read
   *higher* duplicate estimates for the same scene — honest
   accounting, not a regression (same as polish4/8).
6. **One hires-manifest fetch** (`app.js`): promotion, moon hires,
   and destination detail share one promise (was one 4,145 B
   fetch+parse per body per path; transit/LOD modules keep their
   own single fetch each).

Headline: **−12.3 MiB heap** (ephemeris, every session),
**−9.3 MiB** DEM heights when all global grids load, **−7.9 MiB**
per extra relief body, **−2.03 MB** picker cold bytes,
**−0.45 MB** Simulation cold bytes forever, −2 earth-global
fetches/parses. No pixel, tier, or physics value changed beyond
<0.1 mm site-DEM height rounding.

## Dead / deploy-weight list for the owner (flagged, not deleted)

Proof = no caller in production JS/HTML/CSS (grep over root
modules; tests/tools/QA noted where they reference it):

- `lib/three-r180/examples/jsm/libs/ammo.wasm.wasm` 651,386 B +
  `ammo.wasm.js` 393,768 B — no physics-engine caller anywhere.
- `universe-falcon-tex.js` 681,477 B — data-URI duplicates of
  `assets/tex/falcon_*.jpg`; not in index.html, no production
  reference (tests only). The JPGs themselves are cockpit3d
  scene-description entries + disabled photo overlay (owner rule:
  photo files stay on disk) — kept.
- `assets/tex/moon_sss_2k.jpg` 743,215 B, `milky_way_2k.jpg`
  251,454 B — superseded by LROC Moon / NASA sky; no caller.
- `assets/ds/milky-way-center.jpg` 126,882 B — no DEEP entry.
- `assets/terrain/measured-world-catalog.json` 18,873 B (tool
  output), `assets/data/cfd/shock-validation.json` 5,492 B,
  `assets/tex/sky/nasa-milkyway-2020.json` 594 B — provenance
  sidecars, never fetched.
- Vendored three: 391 of 410 `lib/` files (24.5 MiB) unreachable
  from production imports (reachable set enumerated by import
  graph: 19 files, 1.93 MiB, + basis transcoder 0.56 MiB loaded
  by path). Includes all non-min builds, fonts, draco/ammo/rhino
  libs. `stage1-isolated.html` (QA) uses `three.module.js`.
  Deleting vendored files or trimming deploy is an owner call;
  `.vercelignore` is the existing mechanism if wanted.
- Diagnostic model packages (mobile/compressed, 239.7 MiB) and
  master fallback (332.8 MiB): QA/fallback routes only, above.
- Gzip transport copies: −54.26 MiB wire for +156 MiB repo,
  measured above; generator + runtime support already exist.

## Tests

- New `tests/polish31-residency.test.mjs` (8 tests): flat
  ephemeris identity/rejection/resident bytes, shared global DEM
  fetch-count/retry/Float32 exactness, typed-height acceptance,
  mode-gate source pins + saved-bytes floor, single earth-global
  fetch site, relief topology + census dedupe pins, one manifest
  fetch, entry-shell cold-byte budget <4.4 MiB.
- `tests/ephemeris-deferred.test.mjs`: QA-release pins updated to
  the new form, same invariant.
- Full suite: `node --test tests/*.test.mjs` = **1451/1451 pass**
  (1443 base + 8 new).

## Honest limits

- Headless only: no device fps, memory survival, or visual verdict
  claimed. Heap figures are Node-measured; iOS JSC heap and GPU
  residency will differ in absolute terms. Census simulation is
  arithmetic from file dimensions, not a device log;
  `duplicateTextureMiBEstimate` on the next owner log is the proof.
- Census still excludes shadow maps, render targets, PMREM
  intermediates, and CPU image retention; scope string says so.
- Earth daymap duplicate (10.7 MiB GPU at the pad) is measured and
  now visible to the census but not yet shared: continuous-Earth
  promotion disposes its atlas, so sharing needs the polish4
  shared-atlas disposal guard across modules — left for a batch
  that can verify the promotion path on device.
- Simulation vehicle/pad residency (~458 MiB census class) stays
  resident in Observation as a return cache; evicting GPU copies
  on mode exit would trade it for a re-upload burst on return.
  Owner decision, not taken here.
- Entry shell loads both modes' modules (4.35 MiB). Splitting
  needs a loader redesign with ordering guarantees; not attempted.
- Oversized-vs-displayed audit found no safe right-size: every
  large texture has a supported view that can fill a 4K screen
  (globes, sky, site HD, detail normals desktop-only, road PBR
  phone-capped already). Mercury hires file is 13.78 MiB for
  8192×4096 (noisier source) — same tier as Earth/Moon/Mars,
  kept; its 4K tier serves phones.
