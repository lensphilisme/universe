# deep-local-181 downstream draw — local only, nothing pushed

Stamp `2026-12-22-deep-local-181`. Owner/browser 180 verdict: visuals 0 —
setup gradient, T-10 blue/tan no pad/tower/Falcon/Dragon, T+6 three
plumes on dark gradient no vehicle/ground.

## Audit verdict (3 parallel audits, agreed)

No material/shader/fog/depth/clipping/tone/render-target/context mechanism
can erase all opaque surface objects while the plume draws. Plume is
transparent additive, depthTest:true, fog:false, frustumCulled=false,
renderOrder 9, parented to Falcon anchors, excluded from scene-LOD
(EFFECT_RE), vehicle batch, and render assemblies. Its pixels prove
surface pass ran, projection framed it, depth buffer had no nearer
fullscreen occluder. Ground/tiles/dome are unmanaged; vehicle+pad+site
descendants are scene-LOD/batch/assembly managed. Fault family:
descendant effective-visibility hiding (scene-LOD detail/site stale-hidden
or reveal-pending, cold-assembly silent hide, batch originals), with two
proven design gaps: 180 ownership asserted roots only (not descendants,
not camera position), and a demanded cold assembly could be silently
hidden with gateDecision=false + suppressed overlay while ignition
proceeded. One structural overdraw leak: single-pass path drew with camera
mask 0|1|2, so a depthTest:false alpha-1 atmosphere shell present while
its reference read falsy would paint gradient over opaque hardware,
plume renderOrder 9 after it. Recorder could not discriminate.

Cleared: pass order (surface last, clearDepth before), fog at 55 m
(factor 0), near/far, tone/lights (failure = black silhouette, not
absence), prune/restore, world-kind (plumes prove surface group),
vehicle batch alone (unique tank/capsule unbatched, pad untouched).

## 181 fix (fail-open, no quality cut)

- Scene-LOD `revealExterior()`: unhides detail/site records immediately;
  cabin/merlin stay gated, authored baseVisible untouched.
- Ground pad view through liftoff+10 s calls it every update
  (lunx-model sceneLodUpdate).
- Demanded assemblies never silently cold-hidden in ground view
  (pre-launch + flight branches); restore still queues demanded.
- Single-pass surface draw narrowed to layer 0, mask restored after;
  ownership re-asserts atmosphere mesh layer 2.
- Ownership owns eye x/z = surfPos, not rotation only.
- Recorder `pad181`: camera pos, atmosphere layer mask, lunx/pad
  descendant census {meshes, effective-visible, empty-geometry,
  rigid-batched}. Next log discriminates submitted-vs-hidden in one
  snapshot with pad180.passes.
- Cold-entry trim: historical comments in ref-loaded files; margin back
  above 150 KB floor (166 route test green).

## Proof — headless only

- New `tests/deep-local-181-downstream-draw.test.mjs`: wiring pins +
  real scene-LOD behaviour (detail hidden far/subpixel -> revealExterior
  visible; cabin stays gated; authored-invisible untouched).
- Targeted 176-181 + cabin-residency + 166 route + launch-cam +
  scene-lod + surface-passes: 87/87 pass.
- Entries rebuilt, stamp 181 in simulation.html/universe-build.js.
- Full suite not rerun. No pixel capture (Chromium WebGL policy).

## Limits

Not fixed until owner/browser flight shows pad/tower/Falcon/Dragon at
T-10 and vehicle+ground with plumes at T+6. If geometry itself is
CPU-evicted cold, visibility fail-open alone cannot paint it — restore
must land; pad181 census empty-geometry count + restore/gate fields in
the log will name it. Residency/fps unchanged. Nothing pushed; 181 has
no push authority. Release base would be main 766f3d5 (180).
