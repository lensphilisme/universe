# Handoff / Earth-change root cause — architectural, not patches

Owner evidence deep-local-151: stuck before T+10, clock gap 6,344 ms,
fps 2.9, programs +50 at engage-chase, Earth changes after handoff,
head closed + detailed Earth good at T+10:13 196.9 km, entry mains
destroyed 180 m/s 9.3 kPa, auto:false despite AUTO picked, warp
5,263x in entry, mission time jumps, fps 21, programs 204.

## Cause first

"One scene" is nominal. One THREE.Scene contains two mutually
exclusive worlds, and handoff is a conversion between them:

1. Two roots, visibility partition: surfRoot (metre tangent frame,
   pad/ascent) xor destRoot (eye-relative scaled frame, orbit).
   UniverseOneScene.activate() swaps root visibility plus
   background/fog/environment slots and camera intrinsics slots
   (fov 74 surf / 60 dest, different near/far). Same objects under
   different env/fog/lights = different shader program variants =
   +50 programs compiled on first destination frame = 6.3 s freeze.
   Earth "changes" because lighting/fog/camera/Earth object all
   swap in that frame, not because terrain changed.
2. Two Earth representations: continuous tile Earth (tangent frame,
   climbing) and destination globe, plus earthTileHolder borrow
   reparenting tile kids surf->destRoot with saved/restored state,
   globe hidden near / shown far. Every holder fix patches this
   borrow boundary.
3. Two solvers/clocks: launchState snapshot (ascent) converted to
   physicalTransfer state (orbit) by buildHandoff + staged steps
   (release residency, drain evictions, capsule-ready,
   activate-transfer, engage-chase, departure-ui x3). Staging
   freezes mission clock while wall/global clock races; epoch skew,
   camera sightline re-solve, capsule adoption, view mapping all
   exist only to paper over this conversion.
4. Two unit frames: surf metres vs dest eye-relative
   (unit=100/rangeKm), root scale unit/1000, star counter-scale.
   Camera pose, distances, fog, tile proxy all convert at boundary.

Hundreds of fixes patched conversion symptoms (adoption, holder,
sightline solve, epoch skew, drain gates, prewarm/compile staging).
None removes the boundary, so each owner flight finds the next
conversion fault. A prewarm patch for the +50 compile was written
in this batch and REMOVED for exactly this reason.

## Architectural removal (the actual fix, sequenced)

One frame, one Earth, one solver, one scene state from pad to Moon:

1. Single canonical frame: floating-origin metres everywhere;
   camera-relative rendering via root offset only (no unit scaling,
   no eye-relative frame, no star counter-scale). Delete
   UniverseSharedFrame unit contract + destRoot scale.
2. Single Earth object: continuous tiles + globe as LOD levels of
   one Earth group in the one frame; delete earthTileHolder borrow,
   destination globe adoption, holder save/restore, globe hide/show.
3. Single flight state: launch solver state IS transfer state
   (one state object, one clock, one epoch from ignition); delete
   buildHandoff conversion, staging steps, capsule adoption,
   sightline re-solve, epoch-skew accounting.
4. Single scene state: one environment/fog/background/camera;
   delete UniverseOneScene slots + activate() partition; surfRoot
   and destRoot merge into one root; pad terrain, rocket, Earth,
   Moon coexist, LOD by distance only.
5. Residency by distance LOD budget only, no release/drain staging
   gates at a boundary that no longer exists.

Each step is device-gated (owner iPhone flight) and suite-pinned;
this is a multi-batch rebuild, not a one-night patch. Claiming it
done without that proof would repeat the merged=fixed lie.

## What deep-local-152 (local, NOT pushed) does and does not do

Solver/UI correctness only, no handoff patch:
- AUTO picked stays AUTO: Deploy press no longer sets
  autoChutes=false (that was why log showed auto:false);
  beginEarthReturn initialises autoChutes/chutesArmed true.
- Mains destroyed: destroyed-drogue branch deployed reefed mains
  at 180 m/s, next step judged them by full-canopy caps
  (80 m/s, 3.5 kPa) — guaranteed destruction. Destruction is now
  reef opening LOAD q*CdA(now) vs capQ*CdA(full); full-reef caps
  unchanged. Headless owner route: drogue 6,268 m 178 m/s, mains
  5,021 m, impact 8 m/s, auto true.
- Entry warp bypass: cap was 300 sim-s PER FRAME; at ~17 fps
  that is 5,263x applied, stop-pin raced mission elapsed while
  position pinned. Now 60x per real second in atmosphere/stop.
- Buttons simplified: AUTO ✓ / MANUAL / Deploy chutes + vent trio;
  arm/disarm/main separate buttons removed from panel.
- Handoff freeze / Earth change: NOT fixed in 152. Cause above;
  fix is architectural removal, sequenced, owner-gated.

Tests: targeted 34/34 (152 owner, 131, 96 canopy, 94, 96 vent,
polish31 budget). Full suite before budget trim: 1 fail
(cold-entry budget, since fixed by removing prewarm patch);
full re-run pending. Headless only; owner device verdict governs.
No push without owner word.
