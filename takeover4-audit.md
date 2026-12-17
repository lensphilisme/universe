# Takeover-4 audit — owner log ee1b92b6 (takeover-3, iPhone Chrome)

## Why tabs crash
Pad residency estimate 1,423.6 MiB (textures 753.8, CPU images 513.7,
geometry 152.3), flight census 670.8 MiB textures, duplicate capsule
73.6 MiB (destination capsule preloaded at pad beside launch stack),
programs 168-180, tiles 82-105/112, texture queue frozen queued 19 /
running 0 whole flight, fps 9.8-23 pad, median frame 44-96 ms.
After handoff total falls to 896.9 MiB but duplicate estimate stays
73.6 (upper-duplicate release does not move census duplicate), and
exit-to-pad restores site/booster (pendingShow 1,049, programs 195,
warmup 45/340) — session ended unexpectedly there. iOS kills without
JS error at memory ceiling; footprint, not one leak, is the cause.
No quality cut taken here; preload timing tradeoff (pad duplicate vs
31.7 s handoff parse) remains the open residency decision.

## Spacecraft disappeared, then reappeared
capsuleDistanceM 51 m -> 42,082 m at booster touchdown -> 301,564 m
SECO -> 374,552 m transfer coast, chase/groupVisible true. Camera
mode dragon, followCore centre: lcTrackS2 only set by eye-cycle, so
trackPos followed landed booster. Fix: camera mode syncs lcTrackS2
every frame after separation (booster view false, else true).

## Drag not 360
Yaw unbounded but 0.005 rad/px needed 1,257 px (>3 phone swipes).
Orbit drag now 0.009 rad/px (698 px/full circle), cabin 0.007.

## Plume/limb (IMG_1197)
MVac rendered width 7.37 m at 150 km vs Merlin 4.97 m; now equal.
Shader radius widened downstream; now constant straight.
Cloud/limb shell renderOrder 3 drew after plume (1) which writes no
depth, blending limb over flame; flame now renderOrder 9.
