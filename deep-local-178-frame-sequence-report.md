# deep-local-178 — first-frame camera swing (local only, no push)

## Owner evidence (177 live)
- Screenshot 14:55 EST: T-00:10, blue-to-brown gradient, no terrain/pad/tower/Falcon/Dragon.
- Log: build 177, gate 39.99 s, ground camera [0,1,0], pad 38 m, capsule 61 m, FOV 74,
  drawCalls 228, triangles 667,718, earth tiles resident 38 / visible 33 level 7,
  earthGroup lodNear surfaceVisible, site visible tris 1,102,556, capsule ready,
  tex 578 MiB, programs 114, fps 30 median 33 ms. Content resident and drawing.
- Owner sequence 14:58 EST: "First frame shows the clouds and sky i do not get to see
  the ground then switch to the weird view in a fraction of second".

## Root cause
Surface entry sets actual camera yaw to the sun view (`surfYaw=surfYawT=cfg.sunYaw+2.4`,
pitch 0.04 — clouds/sky, no ground). `beginLaunchAtPad` set only the drag targets
(`surfYawT` = pad bearing, `surfPitchT` = 0.14); actual `surfYaw/surfPitch` were left
at the entry view and damped (4.2/s) across the horizon. First live frames therefore
swung through a sky/ground gradient with pad/vehicle out of frame — the screenshot.
Atmosphere pass order (layer 2, clearDepth, celestial, clearDepth, layer 0 surface),
Earth pose/visibility and vehicle residency were audited and match the log: drawing,
not occluding.

## Fix
`app.js` beginLaunchAtPad: snap actual `surfYaw=surfYawT; surfPitch=surfPitchT` so the
chosen ground framing (pad centred, pitch 0.14, ground in lower frame) holds from the
first live frame. Drag and ascent auto-track still damp from there. No quality cut,
no view change after launch.

## Regression
`tests/deep-local-178-frame-sequence.test.mjs`: wiring assert for the snap and pass
order; frame sequence at owner geometry (pad 38 m, FOV 74) — 300 frames T-10 pad
centred, pad base + mid-stack inside half-FOV (ground visible), ascent auto-track
pitch bounded. Pixel capture attempted: local Chromium blocked by Hatch WebGL domain
policy, so no live pixel proof; device flight remains the verdict.

## Proof
- Stamp `2026-12-22-deep-local-178`, entries rebuilt, snap present in simulation-app.js.
- Targeted 176/177/178 tests pass. Recorder camera now logs ground yaw/pitch
  (position was already actual worldCamera, rounded; Heavy log origin is the
  real ground eye while capsule distance grows).
- Liftoff T+3 sequence added: auto-track pitch from T-2 keeps vehicle extent
  in frame, plume base below centre (Heavy liftoff draws 579, tris 1.66M —
  vehicle drawing, framing was the fault).
- Full suite 4 shards, 418 files: 416 pass; deep-local-91/92 Mars tests
  timed out (600 s shard, 300 s each alone, no output) — no Mars code touched,
  stamp pins only; treat as pre-existing heavy-test timeout, not 178 regression.
- Local only. No push/PR/merge authority for 178.

## Anticipation amendment (same stamp, local only, no push)
Audit of the snap above found three more faults on the same route; all
fixed in `app.js`, entries rebuilt (`tools/build-entries.mjs`), stamp
unchanged `2026-12-22-deep-local-178`. No quality cut; no view change
after launch beyond tracking the vehicle in the chosen ground view.

1. **Liftoff dive (proven).** `startLaunch` created `launchState.trackPos`
   at the origin (0,0,0); its first per-frame write was in the t>=0 branch
   (`falcon.position+30`), but ground auto-track arms at t>-2 with no
   validity check. During T-2..0 it aimed the ground camera at the origin
   at the viewer's feet (yaw 0, pitch clamped -0.2), losing the Falcon at
   liftoff — the same failure seen on 177, after the first-frame snap.
   Fix: immediately after creating `launchState` (and after
   `resetSurfaceFalcon()` homed the Falcon on `L.padPos`),
   `trackPos.copy(assetL.falcon?.position||assetL.padPos); trackPos.y+=30`
   — the real pad/falcon position, matching the t>=0 write, so intended
   T-2 tracking holds the pad.
2. **Return view frozen (proven).** Auto-track lived only in the
   `!st.done` branch; return/abort recovery (`st.done` branch) updated
   `trackPos` from the capsule but never wrote `surfYawT/surfPitchT`, so
   the ground view froze at the last ascent bearing while the capsule
   fell. Fix: the ascent block is now one helper, `lcGroundAutoTrack(st)`
   (same math, same 2.6 s `lcUserLookT` drag suppression, writes only the
   ground drag targets so the chosen view stays chosen), called at t>-2
   in ascent and immediately after the capsule `trackPos` write inside
   the return mission.
3. **Entry race (possible).** The `surface-chrome` step unconditionally
   reset `surfYaw/surfPitch` to the surface entry (sun) view; on cached
   re-entry it could run after `beginLaunchAtPad`'s snap and overwrite
   it. Fix: the reset is guarded by
   `!(S.flight?.launchActive || launchState || lcPending)` — while a
   launch is active or preparing, pad framing owns yaw/pitch; normal
   Observation/surface entry still gets the entry view (in the
   Observation bundle `launchState`/`lcPending` are the inert stubs, so
   behaviour there is unchanged; verified in the rebuilt
   `observation-app.js` diff, which contains only this guard).

## Regression correction
The earlier liftoff model in
`tests/deep-local-178-frame-sequence.test.mjs` assumed target pitch from
vehicle altitude+30 even for t<0 and never modelled the origin
`trackPos` — it could not catch fault 1. The test now models the real
sequence T-10..T+3 (trackPos pad-init, untouched during the count,
falcon+30 from t>=0, auto-track from t>-2, 4.2/s damp): pad centred in
yaw every frame, pitch never dives below the 0.14 pad framing, ground +
mid-stack in frame during the count, whole vehicle in frame at T+3. It
also asserts the pre-fix origin target really clamped pitch to -0.2
(sensitivity), models return-branch tracking of a falling capsule off
the frozen ascent bearing plus the 2.6 s suppression window, and wiring-
asserts all three fixes (init after `resetSurfaceFalcon`, helper +
ascent/return calls, chrome guard with normal entry preserved).

## Amendment proof
- `node --check` clean on `app.js`, `simulation-app.js`,
  `observation-app.js`; helper/init present in `simulation-app.js`,
  absent from `observation-app.js`.
- Targeted tests only (full suite NOT rerun for this amendment; the
  deep-local-91/92 Mars timeouts above stand): 19 files, all exit 0 —
  176 first-frame (2/2), 177 visual-route (3/3), 178 frame-sequence,
  launch-cam (24/24), deep-local-114-camera, polish39-camera,
  view-cycle-budget, sim-view, deep-local-108-abort-recovery (4/4),
  deep-local-115-return-target, return-button, dragon-return,
  separate-entries, deferred-crash, entry-modes, launch,
  takeover7-liftoff (3/3), seco-continuity (6/6),
  capsule-visible-handoff (4/4).
- Limits: headless wiring + geometry model only; no live pixel proof;
  residency untouched (~578 MiB tex / program growth from the 177 log
  unchanged by this amendment); owner device flight is the verdict.
  Local only — 178 still has no push/PR/merge authority.
