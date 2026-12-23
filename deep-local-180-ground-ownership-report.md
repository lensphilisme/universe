# deep-local-180 — ground ownership audit + fix (local only, nothing pushed)

Stamp: `2026-12-22-deep-local-180`. Owner device verdict on 179: "same thing"
(gradient, no pad). Three independent read-only audits (frame sequence,
visibility/pass order, geometry/projection) plus coordinator trace.

## What is proven

- Bearing math, placement, scale, near/far, FOV/aspect, layers: **cleared**.
  Under the 179-owned pose (eye origin, yaw −0.44, pitch 0.14) the lower
  booster/apron/ground must fill centre frame. Gradient-only cannot come
  from that pose; it is exactly what the 178 logged pose renders
  (yaw −1.593, pitch 1.35 = near-zenith, whole stack out of frame).
- Pitch 1.35 is exactly the pointer-drag clamp max. In 179, **any**
  canvas pointermove during launch latched `lcPadUserLook=true`, cleared
  only at pad entry — one tap/scroll touch permanently disabled pad
  ownership for that pad stay, leaving the damped pose wherever the drag
  ended. Ignition never re-armed it; returning to ground view suppressed
  auto-track for 2.6 s on top of the latch.
- 179 ownership also stopped at T−2, handing to damped targets; a wrong
  pose at cutoff persisted through liftoff.
- 179 framing itself was a fault: pitch 0.14 from spawn (37.6 m) cuts
  everything above ~39 m (upper stage/capsule/tower top out of frame,
  tower at/out of portrait edge), and the eye sat inside the imported
  apron footprint because the intended 55 m viewpoint relocation only
  fired when already >90 m from the pad — never from spawn.
- Pass order: atmosphere (layer 2) → clearDepth → celestial (layer 1) →
  clearDepth → surface (layer 0), surface last. Domes are depthWrite:false,
  so the gradient cannot occlude a painted surface pass. Gradient + no pad
  therefore means not framed, or surface pass did not paint. A throw in the
  atmosphere/celestial pass previously skipped the surface pass entirely
  (no per-pass isolation) — a proven path, now closed.
- Recorder `vis179`/`padNDC` could not distinguish pose vs draw faults.

## Fix (180)

- Ground camera owned every frame in ground view (no T−2 cutoff): pad
  framing (pitch to pad+16) until T−2, then direct trackPos framing
  through liftoff/ascent. Releases only on a substantial drag (>28 px
  cumulative); tap jitter no longer latches it off.
- Ownership re-arms at ignition and immediately on returning to ground
  view (eye cycle), clearing latch + auto-track suppression.
- Eye always stands at the intended 55 m viewpoint at pad entry;
  framing pitch fits ground, booster, capsule top and tower in portrait
  (geometry-model asserted in the new test).
- Pass isolation: atmosphere/celestial draws wrapped; surface pass always
  attempted; pass errors counted for the recorder.
- Recorder `pad180`: userLook, launchT, pass/frame errors, fog near/far,
  per-pass calls/triangles, scene-LOD managed/hidden/pending, g/pad/ground
  visibility — next device log decides pose vs draw in one snapshot.

## Proof (headless only)

- New `tests/deep-local-180-ground-ownership.test.mjs`: wiring pins,
  portrait NDC model (ground/base/mid/capsule top/tower mid/top all in
  frame), 179-pose sensitivity (capsule top really cut), drag-latch model.
- Targeted 176/177/178/179/180 + 166 route proof: 18/18 pass.
- Affected area (launch/cam/entry/recorder/scene-lod/surface-passes/ui):
  185 tests, 184 pass before surface-passes pin update, then green.
- Entries rebuilt; stamp 180 in simulation bundle (comments trimmed,
  ownership code present). Full suite not rerun.

## Limits / not proven

- No pixel capture (Chromium WebGL policy); browser visual run is separate.
- If owner's 179 log shows mode=ground, yaw≈−0.44, pitch≈0.14 and still
  gradient, the fault is downstream draw (descendant LOD/batch/material),
  which 180 instruments via `pad180` but does not claim to fix.
- Non-ground follow views (dragon/booster) are not pad-owned by design;
  dragon anchor fix from 179 stands, device-unproven.
- Residency/fps unchanged. Not fixed until owner flight on 180:
  fresh tab, stamp 180, first frame pad/tower/Falcon/Dragon/ground,
  T−10/liftoff same view, drag then eye-cycle back to ground reframes,
  recorder `pad180.userLook=false`, surface pass calls >0.
