# V60 texture recovery audit (Dec 6, 2026)

## Source ZIP contents
`falcon9_v60_visual.glb` (348,943,524 B, SHA-256
46bfa74f65fecb80efd3ec90ede4f8d4b71f4d74826b0cf8d7329e74483213bc),
`validation.json`, `README.md`, `four_views.jpg`,
`engine_pathtraced.png`, `pathtrace_report.json`, build/render
scripts. No Blender file, no separate texture directory, and none
of `falcon_s1.jpg`, `falcon_s2.jpg`, `dragon.jpg`, `trunk.jpg`
as separate files.

## The four missing textures
Those four names belong to the legacy procedural Falcon in
`app.js` (assets/tex/), not to the V60. Git history shows they
were never committed as files; phase 3 replaced them with
procedural photographic-style textures embedded as data URIs in
`universe-falcon-tex.js` (also in assets/tex/). With V60 visible,
the legacy Falcon is hidden fallback only, so these textures no
longer affect the active scene. Replacement documented here;
originals were not recoverable from ZIP, GLB, or git history
because they never existed as separate originals.

## V60 embedded PBR audit
- 418 images, all 418 referenced by textures, 0 unused, 0 missing.
- 320 materials: 186 baseColorTexture, 137 metallicRoughness,
  129 normal, 10 emissive, 2 occlusion; extensions clearcoat (9),
  ior (4), sheen (4), transmission/volume/unlit/specular (1 each).
- Alpha: 300 opaque, 20 blend.
- Image bytes total ~217 MB of the 349 MB master (410 PNG, 8 JPEG).
- Validation record: 202 meshes with normal maps, 33 material
  variants, 16 weathering maps, 31 degenerate UV triangles with
  fallback tangents (known defect, cosmetic).

## Runtime textures
Master keeps full-resolution embedded textures. The runtime
variant (assets/models/falcon-v60-runtime/) downscales textures
(max 512 px, opaque PNG -> JPEG) preserving hierarchy, clips and
rigging for iPhone/low-memory devices. KTX2/Basis transcoding was
not applied: no encoder in the free static pipeline and three.js
KTX2Loader needs a transcoder wasm + basis files; JPEG/PNG runtime
textures are the documented substitute.
