# deep-local-179 — pad framing ownership (local only)

Stamp: `2026-12-22-deep-local-179`. Nothing pushed; push only if owner names 179.

## Owner evidence (178 device)

- T−10 screenshot 17:44 EST: blue-yellow-brown gradient, no pad/tower/Falcon/ground.
- Owner sequence: first frame fraction-second atmosphere/clouds, no ground, then gradient.
- T+3 clouds/plumes no vehicle; T+19 screens floating over flat blue; T+30 plume blob;
  T+36 flat blue stepped horizon, plume streak, no vehicle/Earth.
- Log: gate 53.8 s, ground pad 38 m capsule 61 m draws 333 tex 566 MiB;
  eye-cycled dragon/cutaway/cabin/screens/windows/ground/top; dragon capsule
  distance swung 5–43 m at viewDist 24, pitch .14→1.35; ground return
  yaw −1.593 pitch 1.35 at [0,1,0]; liftoff draws 708 later 85, fps 1.1,
  median 93 ms, programs 165, tiles 48 visible, surfaceVisible, alt 3.48 km.

## Cause (audit, 3 parallel children + own)

1. Clouds→gradient transition is the continuous-Earth `ready` flip:
   `updateLaunchAltSky` and the `Lunx.update` follow-up hid `lunxSky`
   (procedural cloud shader — the first-frame clouds) and the gradient
   dome in one frame when `continuous.ready` flipped, before the real
   cloud shell was visible (`applyLod`: clouds.visible = !!alphaMap).
   Remaining painters: physical-atmosphere shell above horizon
   (Rayleigh blue → Mie yellow), ground plane/tiles below (olive-brown
   vertex colours / tan imagery at grazing angle). That composite is
   exactly the screenshot gradient.
2. Pass order exonerated: layer-2 atmosphere drawn first, clearDepth,
   layer-1 celestial, clearDepth, layer-0 surface last; opaque surface
   overwrites sky wherever it covers. Prune, fog (near ~1000 m at pad),
   depth near/far, tone mapping cannot erase a pad at 38 m.
   Draws/triangles prove submission, not pixel coverage.
3. Content absence is bearing/visibility, not occlusion: 178's one-time
   snap in `beginLaunchAtPad` cannot survive every staged/async writer
   (surface chrome, sights, stale auto-track targets, ready-flip).
   Log ground-return yaw −1.593/pitch 1.35 proves surfYaw/surfPitch
   were not pad framing during the flight. At pitch 1.35 (77°) with the
   eye 38 m from the pad, the ascending vehicle passes near zenith and
   out of the top of frame; flat blue below is background/tiles beyond
   the 680 m ground plane.
4. Dragon distance swing: framing guard flipped frame-to-frame between
   capsuleCenter and stack anchor (15 m threshold), moving the target
   and therefore camera distance 5–43 m at fixed viewDist 24.

## Fix

- `app.js` `renderSurfaceFrame`: pad framing owned EVERY frame from
  gate through terminal count in ground view, until user drags
  (`lcPadUserLook`, set on drag, cleared in `beginLaunchAtPad`) or
  auto-track arms at T−2. Bearing recomputed from live eye/pad
  positions; actual+target yaw/pitch asserted; camera rotation
  rewritten; surface group/ground/lunxRoot/importedPad/falcon
  ancestors asserted visible. Non-ground chosen views untouched.
- Sky ownership transfer (`updateLaunchAltSky` + Lunx follow-up) only
  when real cloud shell visible or vehicle/camera high (>2000 m):
  no one-frame clouds→gradient switch.
- Ground auto-track pitch clamp 1.35 → 1.52 so zenith vehicle stays
  centred instead of leaving frame overhead.
- `universe-launch-cam.js`: attached-ascent dragon view always frames
  stack anchor; capsuleCenter only on return. One anchor, no flip.
- Recorder: `padNDC` (pad+30 m projection) and `vis179` visibility
  array pin the next device flight.
- Cold-entry trim: generated bundle/page headers shortened, HTML
  comments stripped from generated pages (source shell keeps them).

## Proof

- New `tests/deep-local-179-pad-ownership.test.mjs`: wiring pins +
  gate→pad sequence model, 300 frames with overwrite writers (chrome
  sun view, stale track target, ground-return log pose, origin track)
  asserting pad mid-stack NDC in frame every frame; sensitivity:
  entry sun view and log pose really lose the pad.
- 176/177/178 targeted pass; 166 route proof pass incl. cold-entry
  margin floor.
- Full suite: 419 files, 4 shards, 2934 pass / 16 fail on first run;
  all 16 were stamp/cold-entry/comment/anchor pins from this change,
  fixed and rerun green (167/168/169/170/171/172/173/174/175/178,
  deep-local-26/33/48/52/67, launch-cam). Cold entry 4,776,382 B.
- Headless only: no pixel capture (Chromium WebGL domain policy),
  no fps/residency/device claim. Owner fresh-tab flight decides:
  first frame pad/tower/Falcon/Dragon/ground, hold T−10, liftoff,
  same view, dragon distance stable ~24 m, recorder stamp 179,
  padNDC near centre at T−10.
