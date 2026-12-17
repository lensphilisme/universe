# Route audit — takeover-2 owner reports

Base: HEAD `5935293` (takeover-3), suite 1578/1578 before changes.
Logs: `pasted-text-6ed64157.txt` (dragon-coast, warp 86400) and
`pasted-text-2-b4837701.txt` (Falcon Heavy Moon, booster entry burn).
No push, build stamp untouched, no quality cut.

## What the logs actually show

Log 1: capsule load deferred 22 times (`defer-airborne+warmup-incomplete`),
then a 31.7 s parse block; gate frozen `streaming`/`waitingIds:["upper"]`
in every snapshot after handoff while restore loading/queued were empty;
texture queue frozen queued 19 / running 0; residency 987 MiB total,
515 MiB textures, 380 MiB CPU images, fps ~12.7; after capsule load flight
census 423 MiB, surface 61 MiB, duplicate estimate 73.6 MiB.

Log 2: destination capsule was already resident from the pad
(`capsule-ready:true`, warmup complete) alongside the launch upper —
duplicate 73.6 MiB from ignition, flight census 670.8 MiB at T-8 s,
total estimate 1423.6 MiB, falling only to 1185.8 MiB / CPU 425.7 MiB /
fps 6.3 at booster entry burn. Camera dragon, capsule distance 33 m,
`groupVisible:false`/`chase:null` is the destination model pre-handoff
(recorder field, expected), while the launch upper was the visible ship.
Booster cold 421 with `wantedCold:421`, tiles resident 63-87, level 8-11,
queue queued 19 / running 0 the whole flight (held planet-idle promotions
under pressure). Black view / disappearing ship correlate with the opaque
streaming gate (log 1) and with culling-target mismatch (Watch booster),
not with a destination background leak: destination background is
`0x01020a`, partitioned passes restore background in `finally`, and the
surface pass restores background/autoClear/layers in `finally`
(takeover-3 fixed the surfScene null-lerp crash).

## Root causes and fixes

1. **Capsule invisible — warmup deadlock.** Launch shader warmup only
   pumps before T+90 s, so after handoff it can never complete; the
   post-handoff settle window required it, deferring the capsule load
   22 times in log 1. Fix (`universe-anticipate.js`): after `handedOff`,
   warmup no longer scores in `assess` and no longer blocks the settle
   window. Hidden, burst phase, queue running, fps collapse and pressure
   from other signals still defer. Replay test uses the owner state
   (warp 86400, fps 30, queue 0/19, warmup incomplete) and counter-cases
   (fps 6.3, queue running, pre-handoff).

2. **Black view + blurry ground — frozen opaque gate.** The streaming
   gate is a fixed inset-0 opaque panel (z 210). After handoff the
   surface stops rendering, so nothing cleared it: it froze over the
   destination view, and `promotionAllowed` kept refusing texture
   promotions while gate state was `streaming` (queue 19/0 frozen).
   Fix: `activate-transfer` clears a `streaming` gate to `ready`/hidden;
   mid-flight streaming CSS is now a compact translucent banner docked
   above the icon row (pointer-events none except its buttons, ring/
   stages/title hidden), so a genuine restore never blacks out the
   flight and Return-to-flight/Retry stay reachable.

3. **Panels overlapping text.** Same gate covered HUD/cue/controls;
   cue banner also sat under the open time-controls panel. Fix: banner
   above; `body.launch-hud-open #lcCueBanner` top offset includes the
   measured `--timeH`.

4. **Watch booster framed a culled assembly.** The cue set raw chase
   with `lcTrackS2=false`, but render-budget culling targeted `upper`
   when followCore was dragon, so the booster in frame could be
   subpixel-culled/cold. Fix: cue calls `lcSelectCamera('booster')`,
   which sets track, view-switch record, aria state and culling target
   together.

5. **Residency retention — duplicate capsule never released.**
   `releaseLaunchResidency` kept the launch upper forever; once the
   destination capsule was resident (from the pad in log 2, after the
   deferred load in log 1) both copies rode the whole flight
   (duplicate estimate 73.6 MiB). Fix: `releaseUpperDuplicate(keep)` in
   `lunx-model.js`, called from app only when destination capsule is
   ready **and** handed off (capsule-ready path and activate-transfer).
   It flips the stage2 policy to allow upper geometry eviction, makes
   upper image sources eviction-eligible except any `source.data` shared
   with the destination model (app collects the keep-set), culls/hides
   the upper assembly, retires `upper` so it neither counts wantedCold
   nor restores, enables material dispose, and runs a release-only cold
   scan. Eviction/dispose queues self-pump at 48/frame on constrained
   devices, so the drop drains after handoff without a burst. Surface
   Earth tiles also shed toward 18 resident at the same moment
   (destination Earth is separate; return-to-pad re-streams).
   `reset()` now clears retired assemblies, the duplicate flag and
   upper image eligibility, so return-to-pad restores the full vehicle
   (previously retired site/booster could stay cold through reset).

## Residency-drop mechanism (what to verify in the next owner log)

After handoff + capsule ready, expect an `anticipation-shed`
`moment:"upper-duplicate"` event, then as queues drain:
`duplicateTextureMiBEstimate` falls from 73.6 toward ~0,
`censusFlightTextureMiBEstimate` falls by the launch-upper exclusive
share, `cpuImageMiBEstimate` falls as upper decoded images drop
(`source.data=null`), `coldByAssembly` gains `upper`, and surface census
falls as tiles shed 63→18. Exact MiB is a device verdict; headless tests
pin the wiring, not the phone number. Pre-handoff residency (log 2:
1185.8 MiB at entry burn) is not claimed fixed by this batch — the
duplicate is only releasable once the destination capsule owns the view;
before that both copies are load-bearing (launch upper visible,
destination capsule preloaded to avoid the 31.7 s parse at handoff).

## Shell budget

Additions were offset by trimming two long header comments (app.js data
provenance, lunx-model.js integration notes; full text in git history).
Shell total after changes: 4,676,222 B = 4.45959 MiB, headroom 426 B
under the 4.46 MiB budget (polish31 test).

## Tests

New `tests/route-audit.test.mjs` (6 tests): owner-state settle replay +
counter-cases, gate-clear/duplicate-release wiring, upper-release policy/
protected-data/retire/reset pins, Watch booster pin, banner/cue CSS pins.
Targeted run (route-audit + anticipate + capsule-visible + follow-booster
+ hud-after-handoff + polish31 + polish40 + ui-ux): 112/112 pass.
Full suite result recorded in the commit report.

## Honest limits

Headless tests prove decision logic and wiring, not rendering, camera
feel, fps or tab survival on the owner's iPhone 12 mini. Black-frame and
blur fixes remove the identified covering/stalling mechanisms; the owner
retest with the recorder build stamp is the verdict. The 31.7 s capsule
parse block is mitigated only by loading earlier in the settle window,
not eliminated.

## Desktop log (`pasted-text-6.txt`, Windows/Chrome, warp 1000)

Centre booster down, Dragon continues: residency total 4138.3 MiB,
textures 2422 MiB, CPU images 1577.1 MiB, flight census 2345.4 MiB,
duplicate 324 MiB (desktop texture tier makes the duplicate capsule
~4.4x the phone's 73.6 MiB), fps ~25. Camera mode dragon but
`capsuleDistanceM` 55 km at entry burn growing to 374,552 m and frozen,
camera position y=6 (ground) — the camera stayed with the landed centre
booster while Dragon flew on: Earth fills frame, then blue void,
spacecraft invisible at T+11:14 / 203 km. Root cause: Heavy `trackPos`
override followed `followCore` (default `centre`) and ignored
`lcTrackS2`, which the dragon view sets. Fix: `st.sep && lcTrackS2`
branch precedes side/centre follow, so the chosen dragon view frames
Dragon; booster/side views still frame their core. Detail LOD
`detailVisibleTris:0` at 374 km is correct subpixel behaviour once the
camera is that far from the ship; it returns when the camera follows.

Residency retention is systemic across phone and desktop: duplicate
capsule resident from pad, held planet-idle queue 19/0, wantedCold 443
(booster) after booster down. This batch releases the launch-upper
duplicate at handoff (both platforms) and sheds tiles; pre-handoff
duplicate retention remains, by design, until the destination capsule
owns the view.

## Live-drive proof plan (parent browser drive, before ship)

Serve: `cd ~/workspace/universe-takeover && python3 -m http.server 8000`
then open `http://localhost:8000/` (fresh profile/tab; note recorder
build stamp in the log header).

Drive: Simulation entry → Falcon Heavy, Moon destination, declare
26,000-27,000 kg on pad → launch → eye-cycle to dragon view before
separation → warp 1000 through centre separation, entry burn, SECO,
booster down, handoff/departure. Screenshot at: pad dragon view,
T+~8:52 (~202 km), booster entry burn, centre booster down + 30 s,
handoff first destination frame, departure coast.

State hooks to read at each screenshot (console):
`UniverseStatus()` (followCore, cores, renderPerformance),
`window.__lcViewSwitch`, and the flight-recorder snapshot fields
(camera.mode, capsuleDistanceM — must stay ~24-60 m in dragon view,
never km-scale; capsuleVisual.groupVisible true after handoff;
gate waiting/inFlight empty and no opaque gate; residency
duplicateTextureMiBEstimate falling after handoff with an
`anticipation-shed` `upper-duplicate` event; fps). Also tap Watch
booster cue when offered and confirm booster framed, then eye back to
dragon and confirm Dragon framed. Repeat dragon-view leg at phone
viewport (375x639) for panel overlap: cue vs time panel, streaming
banner if it appears, HUD bubble/eye live after handoff.

## Return click + shattered geometry (desktop, 1 d/s warp)

Return click showed the Return-entry HUD at T+11:14 / 203 km, blue Earth
disc, no spacecraft, apparently frozen. Return start set `lcTrackS2=true`
and `trackPos` follows the capsule, but deliberately kept the chosen
view (polish39): a ground/booster view therefore kept framing the pad/
landed booster while the capsule returned 203 km away — same
camera-target class as the Heavy centre-follow bug. Fix: explicit
Return click selects dragon view only when current view is ground or
booster; cabin/dragon choices are kept exactly. Frozen clock: launch
clock T+ stops at mission done while return time is the separate R+
element; drive must verify `returnSnap.t` advancing (UniverseStatus
returnWorker) and R+ counting at warp 1000 and 86400 — if R+ stalls
with worker busy, that is a worker-advance stall, not yet proven from
logs received.

Shattered/exploded geometry fragments filling frame at 1 d/s warp:
no log supplied for this frame yet. Candidate mechanisms in code:
(1) float32 world coordinates at Mm scale (camera/vehicle ~2.7 Mm,
epsilon ~0.25 m) with detail LOD revealing subpixel meshes whose
world centres/radii are computed from stale matrixWorld during warp
bursts; (2) geometry eviction/restore replacing attribute arrays on
shared original geometry while batched/instanced copies still draw;
(3) camera left inside/near Earth disc geometry after target switch.
Drive proof must capture: screenshot + recorder snapshot at the
shattered frame (camera mode/distance/capsuleDistance, LOD hidden
counts, restore coldByAssembly/evictQueued, residency), then eye-cycle
dragon→booster→dragon and warp 86400→1 to see whether fragments
persist (corrupt geometry) or clear (precision/LOD transient). Do not
ship a geometry-integrity claim until that frame is reproduced live.
Owner rule (2026-12-16): breakup/debris must behave per physics for any
object — fragments inherit velocity, gravity, drag, heating, fall/burn,
never hang frozen; rendering corruption is a bug, not a breakup. The
shattered frame must be judged against that rule in the live drive.
Fix in scope: return solver froze breakup at `failedAt+8 s`
(`done=true`), hanging fragments in space. Removed: debris state keeps
integrating gravity + drag (capsule CdA, no lift) + heating to surface
contact (`impact`), visual fragments spread/lag/tumble in the falling
frame. Per-fragment independent ballistic states remain future work;
rendering shatter (fragments with no breakup event) is a bug to
reproduce live, not debris.

Walkthrough defaults now load the proven Moon setting (Falcon Heavy,
Moon orbit, 27,500 kg declared, lunar shield, Reserve 30 t/core) instead
of Falcon 9 / Earth / 0 kg / LEO / 60 t. Step 5 Landing controls wrap
inside the grid (Continue button full-width) and walkthrough buttons are
compact with the tiny 26 px italic-i visual restored (44 px transparent
hit area via ::after), desktop and phone, zero scroll intent.

## Desktop log 7 (`pasted-text-7.txt`): camera inside vehicle geometry

Falcon 9, warp 86400: dragon view capsuleDistance 42 m through boostback,
then at booster down camera position y=6 (pad-level clamp) with
capsuleDistance 124,228 m; cabin view camera y=-124,234 (inside Earth),
capsuleDistance 32 m, residency 4128.7 MiB. Owner frame: camera inside
vehicle geometry, spiky shadow disc, LUNX closeup. Correlation: dragon
target comes from return-visual capsuleCenter with a >200 m guard
against trackPos, then target/camera are radially lifted only when
`st.done`, and camera y is clamped to pad+2 — a wrong/below-surface
capsule anchor therefore frames ground-level geometry (shadow disc /
airframe closeup) instead of the orbiting capsule, and cabin offset
from the same anchor puts the eye underground. This is a
framing/near-plane fault class, not yet root-fixed headless: live drive
must capture screenshot + snapshot at booster-down and cabin switch
(camera mode/position/capsuleDistance/viewDist, followCore, trackS2)
at warp 1000 and 86400, and verify capsuleDistance stays ~24-60 m in
dragon view and cabin eye stays inside capsule (never y<0 scene).
Candidate fix after reproduction: validate capsule anchor against
solver snapshot position (not only trackPos) and lift/clamp in the
continuous-Earth radial frame for every view, not only when done.
