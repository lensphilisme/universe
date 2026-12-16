# Polish33 — render-target / shadow-map residency audit (local only, no push)

Base: `fix/takeover-polish` @ 04bfc77 (polish32), suite 1459/1459 before.
Mandate honoured: no quality cut — every shadow map size, frustum and
visible pass is unchanged; fixes release targets only while they are
provably unsampled, and reallocation is lazy at first visible need
(three reallocates a disposed shadow map before sampling it).
Polish23 admission, polish24–32 untouched. Owner decisions untouched
(Max-Q bucket, Dragon thruster visuals, V60 proportions, gzip,
dead-asset deletion, entry-shell split). Headless proof only.

## Inventory (route × profile)

MiB at census arithmetic (shadow/RT 8 B/px RGBA8+depth; PMREM
HalfFloat depthless; transmission/MSAA below). Profiles: constrained
phone (iPhone-class, small-screen), desktop, weak GPU (integrated,
governor step 2 start). Polish24's "shadows none on phone,
cadence-gated desktop" still holds for the pad after polish25 —
verified in code and pinned by test: `live()` returns on small
screens before any shadow/env setup, governor `shadows:!mobile`,
and polish25's analytic shadows cover body terminator/eclipse/ring
geometry, **not** vehicle self-shadow or contact grounding, so the
remaining maps are load-bearing, not redundant.

| Target | Size / MiB | Allocated | Released (before → after) | Visible result |
|---|---|---|---|---|
| Pad sun shadow (live) | 2048 = 32 MiB desktop/weak; 1024 = 8 at governor step ≥4; **none phone**; off step ≥8/performance | First surface shadow render after `live()` (desktop/weak only) | Governor-off: retained unsampled → **released**; handoff: retained whole destination flight → **released at activate-transfer**; X-exit: only if restored size differed → **always** | Vehicle/pad contact shadows, ±140 m frustum, cadence-refreshed |
| Destination sun shadow | 1024 = 8 MiB, **all profiles incl. phone** | First capsule near-field partition frame (frustum ±6 m) or lander close frame (±45 m) | Never → **released on X-exit** (`exitLaunch`); retained during destination (eclipse/descent toggling would thrash realloc) | Capsule hatch/rim self-shadow; lander ground shadow <100 m alt |
| Live PMREM env (`liveSiteEnv`) | 1536×2048 HalfFloat = 24 MiB (HDR 2048×1024 → cube 512); none phone | `live()` via polish23 queue; PMREM ping-pong twin (+24) transient during generation, disposed with generator | Retained after X-exit for instant re-entry → **released in `endLive`**, reload on re-entry as first entry; mid-load exit race also releases | Pad PBR reflections (scene.environment) |
| QA cinematic env + HDR + shadow | PMREM 24 + HDR texture 16 + shadow 4096 = 128 (8192 = 512 at innerWidth ≥1920) | `UniverseCinematic.apply`, QA captures only (`qaMode`-gated callers) | Retained for QA session (captures reuse); now **shares** the live PMREM object when both held (−24 overlap) | QA capture lighting/sky |
| Orbital PMREM env | 336×128 HalfFloat = 0.33 MiB, all profiles | First capsule near frame / pad-idle capsule compile warmup; regenerated when sun/dir move >~2.6°, old disposed | Retained in WeakMap (reused); now **counted by census** (was invisible) | Capsule planet-radiance reflections |
| Transmission target (three-private, per camera) | samples 4 HalfFloat mipmapped = 58.7 B/px of target; desktop step ≤1 only, scale 0.5 (1 cinematic); phone/weak-step2/performance: never | First transmissive frame (V25 water) | **Cannot release** — no public API; retained after gate-off/destination. Now estimated in census (below) | Water transmission sample |
| Drawing buffer + MSAA | 8 B/px counted; antialias MSAA renderbuffers add 28 B/px at 4 samples (36 total) | Renderer creation; resized with DPR cap (phone launch cap 1×, Observation 1.5×; desktop ≤2×) | Always resident (the canvas) | The frame itself; MSAA edges (owner-restored) |
| Warmup 4×4 RT; cabin probe cube 128 (1.0) + PMREM 384×512 (1.5); hero/cabin capture lights 2048/1024 | ≤32 transient | Shader warmup / QA capture | Disposed in `finally` — verified, unchanged | Program compile / QA capture |
| Bloom/post/depth-precompile RTs | — | — | — | None exist: no composer; destination depth-partition passes share the drawing buffer; `renderer.compile` allocates no shadow map |

Per route, retained RT/shadow/env residency (excl. drawing buffer):
entry/Observation phone ≈ 0 (+0.33 orbital after a flight, +8
destination map before this polish); pad phone 0, weak desktop
32 + 24 = 56, strong desktop 56 + transmission; ascent same as pad
(map retained — booster LZ landing needs it minutes later);
orbit/destination desktop was 32 pad + 24 env + 8 destination +
0.33 orbital + transmission, now 24 + 8 + 0.33 + transmission;
surface Observation after X-exit was up to 24 env + 8 destination
(+32 same-size-prior pad case), now ≈ 0.33 orbital only.

## Texel math — no right-size cut is provable

Texel at subject vs screen pixel at closest supported view (4K,
2160 px): pad 280 m/2048 = 13.7 cm texel vs 1.4 cm px at 30 m
(5.9 cm px even in the 130 m wide view); capsule 12 m/1024 =
1.17 cm vs 0.29 cm px (0.53 cm on phone); lander 90 m/1024 =
8.8 cm vs 0.7 cm px. Every production map is texel-limited, not
sub-pixel, in every supported view — shrinking any of them cuts
visible shadow quality, so all sizes/frustums are kept and
disclosed. QA 8192 (3.8 cm texel) is capture-only, kept.

## Fixes and MiB deltas

1. **Governor shadows-off releases the pad map**
   (`updateLiveShadows`): step ≥8 / performance switch previously
   set `castShadow=false` and kept 32 MiB (2048→performance) or
   8 MiB (1024 deep step) unsampled for the rest of the flight.
   Now disposed on the off state; re-enable reallocates lazily.
   Entry with shadows already off also releases a retained map.
2. **Handoff releases the pad map** (`releaseLiveShadowMap` in
   activate-transfer): surface scene stops rendering for the whole
   destination flight; **−32 MiB desktop / −8 deep-step** from
   handoff onward. Cast state untouched — if surface renders
   again, three reallocates before sampling.
3. **`endLive` always releases map + PMREM env**: map disposal was
   size-difference-only (same-size prior retained 32 MiB through
   Observation); env 24 MiB was retained for instant re-entry.
   **−24 MiB env (+ up to −32 map) after X-exit**, desktop/weak.
   Re-entry reloads env through the polish23 queue exactly as
   first entry (reflections arrive async, as they first did).
   Shared QA `cinematicEnv` is reused by `live()` and vice versa
   (**−24 MiB** when both routes held copies) and never disposed
   by `endLive`.
4. **X-exit releases the destination shadow map**: **−8 MiB on
   every profile including phone** into Observation; next
   destination shadow frame reallocates lazily.
5. **Census honesty for unreachable targets** (no residency
   change): `renderTargetBytes` now counts MSAA renderbuffers +
   mipmaps when present (old formula otherwise — shadow/PMREM
   figures unchanged); new `transmissionTargetMiBEstimate`
   (drawing buffer × governor scale; last-allowed size remembered
   so gate-off retention still counts — e.g. 29.0 MiB at
   1920×1080 buffer scale 0.5, 116.0 at 3840×2160), 
   `msaaExtraMiBEstimate` + `drawingBufferSamples` (SAMPLES read
   live; extra 55.4 MiB at 1920×1080×4, 221.5 at 3840×2160×4,
   7.5 phone launch buffer 360×780×4), orbital PMREM joins
   render-target holders (+0.33). `residencyTotalMiBEstimate`
   includes the new buckets; existing fields keep semantics.

Expected next owner log, same scene: desktop `shadowMapMiBEstimate`
drops 32 at handoff (pad+destination 40 → destination 8) and to 0
after X-exit + surface/launch census; phone shadow bucket 8 → 0
after X-exit; new transmission/MSAA fields appear and
`residencyTotalMiBEstimate` reads **higher** by those buckets —
honest accounting, not a regression (polish32 pattern).
`renderTargetMiBEstimate` drops 24 after X-exit (env released).

## Tests

New `tests/polish33-render-targets.test.mjs` (7 tests) executing
production wiring headless with real THREE lights: governor-off
release + lazy re-enable + no double-dispose; `endLive` same-size
map + env release + idempotence; shared QA env reuse/non-disposal;
handoff release state preservation; census arithmetic vs known
dimensions (transmission 116.0/29.0, drawing buffer MSAA, PMREM
24/0.33, shadow 8/32/128); texel-vs-pixel proof; app wiring pins
(handoff, X-exit, census fields, phone small-screen return order).
Full suite: **1466/1466 pass** (1459 base + 7 new) (`node --test tests/*.test.mjs`).

## Honest limits

- Headless only: no device fps, memory survival, or visual verdict
  claimed. Release/realloc semantics are proven as state against
  three r180's documented allocation behaviour; whether iOS/desktop
  residency drops by the arithmetic amount is the owner's next log.
- MSAA/transmission figures are allocation estimates: tile-based
  GPUs (Apple) may hold multisample buffers in tile memory and
  materialise far less; discrete GPUs allocate close to the
  estimate. Transmission estimate is a floor once the pass has run
  (per-camera targets for other cameras, if ever transmissive,
  would add more; today only the surface camera is).
- Retained by design, disclosed: live env 24 MiB and transmission
  target through the destination flight (env release at handoff
  would need a proven surface re-entry route that re-calls
  `live()`; map release is self-healing, env disposal is not);
  pad map through ascent (booster landing); destination map
  through eclipse/descent-shadow-off frames (realloc thrash);
  orbital PMREM 0.33 MiB; QA cinematic residency in QA sessions.
- Shadow re-enable / surface-return after handoff pays a one-frame
  map allocation + shadow render at first visible need (the
  cadence refresh already renders the map periodically; allocation
  itself is new). Env re-entry reflections pop in async as on
  first entry.
- Census still cannot see: PMREM ping-pong transient during
  generation, driver program/buffer residency, or whether Safari
  retains CPU decoded images (polish32 upper bound stands).
