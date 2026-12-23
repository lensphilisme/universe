# Deep-local-182 — opaque hardware zero pixels (local only, not pushed)

Stamp `2026-12-22-deep-local-182`. Base live main `c2463ca7596901fea6ac4380632673bae54ea2b4` (181, PR #126, Pages #807). No push authority for 182.

## Browser evidence (181 live)
Setup/T−10 gradient only; T+1/T+6 three plumes, no Falcon/Dragon/pad/tower/ground.

## Audit verdicts (3 parallel audits + coordinator)
- Materials/render-state: exactly one mechanism can erase painted opaque while leaving gradient+plumes — physical-atmosphere shell (transparent, depthTest:false, alpha 1 sky rays) drawing in/after surface pass. 181 blocks it three ways (layer 2 attach + per-frame re-assert, pass order atmosphere→clearDepth→celestial→clearDepth→surface, single-pass layer 0 only). If log `pad181.atmo=4`, refuted; opaque was never submitted/painted. Cleared: opacity/transparent mutations, colorWrite (2 writes), depth, side, blending, fog (0 at 55 m), lights/tone, clipping, onBeforeCompile (no discard/alpha), program cache.
- Geometry/transforms: plume and hardware are different branches (falcon anchors vs lunxRoot follow() vs importedPad scale vs groundMesh). Plume proves projection/surface pass/layer 0 for plume branch only. Every opaque mesh is frustumCulled=true, renderOrder 0; plume frustumCulled=false, renderOrder 9. Ranked: (1) frustum culling from stale/wrong world spheres/parent matrices — only single mechanism erasing vehicle+pad+tower+ground together; (2) descendant invisibility not covered by 181; (3) atmosphere overpaint; (4) layer-mask corruption; (5) batch/LOD substitution (partial).
- Assembly/eviction: proven latch — `distanceResidency()` hid site/pad/booster roots without saving authored visibility, backdated coldSince, empty-demand coldScan evicted; admit only cleared `culled`, never unhid/demanded. 181 only stopped new hides. Demand excluded plain-invisible roots. Cold stage-2 hide had no ground exemption. revealExterior left report counters stale. Rigid batching/GLB cleared (no zero/negative scales, mode-4 triangles, morph/skin excluded from eviction).

## Fix (182)
1. `lunx-model.js` distanceResidency: save authored visibility before hide; admit restores visibility + enters coldScan demand (priority 20).
2. Ground pad window: cold assemblies explicitly unhidden pre-launch and in flight; cold stage-2 no longer hides subtree in ground view ≤T+10.
3. `universe-scene-lod.js` revealExterior: exterior detail/site records also fail open `frustumCulled=false` and `layers.mask=1`; report hidden/pending counters corrected. Full restore() re-enables culling (orbit/cabin perf path; skinned/instanced/morph note: restore sets culled=true for detail/site records).
4. `app.js` ground ownership: groundMesh frustumCulled=false, layer mask 1. Recorder `pad182:{f,i}` = lunx visible meshes still frustumCulled / frustum-intersecting.
5. Cold-entry margin restored by comment trims in bundled modules.

## Proof
- `tests/deep-local-182-opaque-draw.test.mjs` (5 tests, source-pin regression for the three latches + census + stamp).
- Targeted: 182+181+180+179+178+177+176+scene-lod+pad-batch+166 route+launch-cam+surface-passes = 91/91 pass.
- Entries rebuilt; stamp in simulation bundle. Full suite not rerun. No pixel capture (headless WebGL policy) — headless proves code paths, not device rendering.

## Limits / honest status
- Assembly latch is code-proven, not log-proven for the fresh 181 browser run (no 181 recorder log captured); it alone does not explain upper/Dragon/imported-pad/ground absence — frustum/layer fail-open covers that class, but no single smoking gun was proven for the exact run.
- If geometry is CPU-evicted cold, visibility/culling fail-open cannot paint; restore must land (pad181 empty-geometry + pad182 f/i discriminate next log).
- Not fixed until browser/owner pixels show pad/tower/Falcon/Dragon at T−10 and vehicle+ground with plumes at liftoff. Test order: fresh tab stamp 182 → setup/T−10 hardware → liftoff/T+6 vehicle above plumes → Dragon ~24 m → Earth orbit Falcon 9 12,519 kg reserve 15 t 200 km Auto.
- Release would snapshot changed UTF-8 vs main c2463ca; binary omissions remain assets/ds/andromeda-icon-512.jpg, assets/ds/andromeda-touch-icon.jpg, assets/models/dragon-propulsion.glb.
