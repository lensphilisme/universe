# Deep-local-187 local residency/context-loss audit

Date 2026-12-23. Local only, nothing pushed. Tree
`~/workspace/universe-candidate187`, stamp `2026-12-23-deep-local-187`.

## Served 186 failure (given evidence)

Live stamp verified, served browser context lost at pad, white canvas,
reload WebGL context fail. Recorder: texture 2,610 MiB, peak 2,631,
textures 267, geometries 1,423, draws 5,164.

## Exact cause class

186's shadow fix made opaque geometry paint again — and therefore
upload. Two residency multipliers were waiting underneath:

1. **Duplicate GPU texture uploads on desktop.** Canonical
   identical-texture sharing (`dedupeGLBImages` +
   `shareIdenticalTextures`, lunx-assets.js) ran only on
   memory-constrained devices. Its own measured comment: shipped
   packages reference ~1.93 GiB mipmapped GPU residency, same images
   grouped by exact bytes+sampling ~1.04 GiB. Desktop paid the
   duplicate ~0.9 GiB.
2. **184 symptom stack.** Per-frame forced visibility + frustum
   culling disabled for every exterior opaque mesh in the pad window,
   plus vehicle batch/LOD bypassed there. That submitted 5,164 draws
   and uploaded every referenced geometry/texture at the pad,
   including back-facing/off-frame hardware. It was built for the
   gradient fault whose actual cause was the unarmed shadow map
   (fixed in 186), not batch/culling substitution.

Authored pad ceiling (tools/audit-residency.mjs, takeover tree):
pad-desktop 2,036.6 MiB (launchpad 797.3 + upper 530.2 + booster
418.7 + site 120.0 authored texture GPU), before Earth tiles/env/
destination — consistent with served 2,610 MiB referenced.

## 187 changes (no quality cut)

- `lunx-assets.js`: dedupe + canonical sharing on every device.
  Same image, sampling parameters and resolution; only duplicate
  uploads removed. Data-map cap (512px) stays constrained-only via
  new `capData` argument — desktop keeps full data maps. No scenery
  cap added.
- `app.js`: 184 per-frame forced-opaque walk retired; ancestor-chain
  visibility asserted once per launch (`__pad187Chain`); normal
  frustum culling and vehicle batch/LOD restored in pad window.
- Stamp 187 in `universe-build.js` + `tools/shell.html`; bundles
  rebuilt both worlds rc 0.
- Tests: `tests/deep-local-187-residency.test.mjs` new,
  `tests/iphone-memory.test.mjs` pin updated; 7/7 pass.

## Local gate evidence (SwiftShader, 1280x800, F9 Earth orbit defaults)

- Setup: 467 colours, edge 5.65%.
- T-10: 289 colours, edge 9.12%, visually inspected — pad, tower,
  LUNX Falcon, Dragon, lightning towers, ground, clouds, no gradient.
  `gates187/cand187-tminus10.png`.
- T-10 census: textureMiBEstimate **1,821** (flight 1,706.4, surface
  114.6, observatory 0), referencedTextures 432, unique images 296,
  duplicate estimate 181.3 MiB, geometries info 1,378 / referenced
  2,802, textures info 227, drawCalls **2,623**, triangles 7.40M,
  geometry 108.9 MiB, CPU image 1,231.1 MiB, shadow map 8 MiB,
  MSAA extra 27.3 MiB. Warmup queued 95/compiled 0 at T-10.
- No context loss in local gate; chrome log has no context-lost
  event. SwiftShader is not a real GPU — context survival on served
  desktop/phone is NOT proven by this gate.

## Limits / blocker

Referenced texture residency is still 1.82 GiB at pad — reduced
(~789 MiB below served 186 figure, different environment; draws
halved 5,164 -> 2,623) but far above the ~500 MiB target. Remaining
class: authored full-res pad/vehicle maps all referenced at pad,
181 MiB residual duplicates (differing sampling/non-GLB), 1.23 GiB
CPU decoded images, warmup families for return/cutaway/destination
referenced before needed. Next staging lever without quality cut:
phase-deferred warmup/admission (return/cutaway/destination families
admit at SECO/return/view, not pad settle) and Basis/KTX2 transcode
(encoder decision still pending). Do not ask push until owner
local-first gate is satisfied with liftoff pixels + this blocker
stated; real-device context survival remains owner/served verdict.

## Liftoff gate (cand187b, stamp 187)

Setup 442 colours/edge 5.6%, T-10 297/9.17%, liftoff T+00:03
223/5.39% — visually inspected: LUNX Falcon rising beside tower,
attached plume, 59 km/h in frame. No context-lost event in gate or
chrome log (grep count 0). Screenshots gates187/cand187b-*.png.
SwiftShader elapsed 916 s; frame rate/residency on real GPU unproven.
