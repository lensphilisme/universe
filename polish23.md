# Polish23 — anticipation audit: every heavy-load admission site vs the central gate (local only, no push)

Base: `fix/takeover-polish` @ 5caa5af (polish22), suite 1377/1377
before this batch. Mandate honoured: no quality cut — same
geometry, maps, tiers and programs everywhere; only WHEN heavy
work is admitted changed (sequencing/draining). Headless proof
only; no device fps/survival claimed. Owner rule: local only,
no push/merge/ask-push.

## Audit method

Enumerated every heavy-load admission site in production code
(index.html script set + app.js; `stage1-isolated.*` is QA-only
and `renderer-bootstrap.js` only imports the WebGPU loader):
texture/tile admission, program compile/precompile incl. shadow
depth variants, geometry build, capsule/vehicle preload,
destination activation, surface teleport, atlas/streaming,
warp-driven admission, view-switch loads, restore/re-entry,
Observation teleport/fly, cold entry. For each: does it pass
the central heavy window (`createHeavyWindow`, published as
`window.__heavyHolder`) and/or the drain-before-admit invariant
(`window.__evictionPending()` = app dispose + cold dispose +
geometry evict queues), or could it stack on another heavy load
or on undrained evictions on the constrained (mobile) profile?

**Bypasses found: 11 classes. All 11 fixed below.** The central
gate previously governed only its acquirers (capsule preload,
Dragon X load, vehicle compiles, destination building) and the
warmup pump. Everything that did not acquire could start on top
of a holder, and several paths admitted on top of an undrained
eviction backlog. `heavyLoadDecision` gated the capsule
*starting* while the texture queue ran; nothing gated the queue
*starting* while the capsule ran.

## Admission-site table

Verdict key: GATE = heavy window, DRAIN = eviction drain,
QUEUE = bounded texture queue (mobile concurrency 1),
STAGED = one step/body/chunk per frame, BUDGET = per-frame/
per-pump budget, FIXED = bypass closed in this batch,
EXEMPT = deliberate, bounded, documented.

| # | Site (route) | Before | Now |
|---|---|---|---|
| 1 | Boot catalogues: stars/asteroids/Phobos shape/deep-sky fetch+parse+geometry | 4 parallel at script eval | FIXED: `bootLoad` chain, one at a time |
| 2 | Base textures upfront Sun/Earth/Moon | direct decode, invisible to queue-running check | FIXED: queue at upfront priority −1, serialised, counted |
| 3 | Base textures planet/deferred/idle-fill/restore/approach trigger | QUEUE + picker/texture hold | QUEUE + GATE/DRAIN via promotionAllowed |
| 4 | Hires promotion (promoteHiTex, LOD loop, moon hires) | QUEUE, no gate/drain check | FIXED: held under holder/backlog |
| 5 | Texture queue approach/planet/idle/hires decode (all callers: terrain, road, descent photo, continuous atlas, destination detail/cloud, integration LOD) | QUEUE only | FIXED: `heavyAdmissionDecision` in promotionAllowed; essential/upfront EXEMPT (entry gate awaits essential — holding it recreated the 2026-12-12 gate hang); destination-building's own approach loads admitted |
| 6 | Texture GPU upload pump | byte budget; oversize held only sep/restore/critical | FIXED: held under holder (not destination-building) or backlog, 60 s recorded escape |
| 7 | Ephemeris/SPICE/Voyager caches (entry choice, pin) | 3 caches parallel; SPICE all bodies Promise.all (25.6 MiB parse on entry load) | FIXED: sequential caches, sequential SPICE bodies, yield per body, atomic landing kept |
| 8 | TLE seed + CelesTrak refresh | 3 small text fetches parallel | EXEMPT: text only, no decode/geometry burst; seed first |
| 9 | Cold Simulation entry: terrain DEM load | fetch+parse, entry gate | gated by entry flow; site imagery essential QUEUE |
| 10 | Surface teleport: staged attach/buildSurfaceGroup/terrain apply/chrome/prune | STAGED 1 step/frame mobile, supersede abort | unchanged; terrain textures QUEUE+GATE, prune dispose BUDGET |
| 11 | Surface geometry builds: DEM rings, grass instancing, road dressing | synchronous inside staged terrain step | STAGED step; road maps essential QUEUE sequential; grass bounded 8.5k mobile |
| 12 | Flame plume GLB (stage1+stage2 exhausts) | same GLB parsed twice in parallel | FIXED: one parse, shared geometries, failure clears cache |
| 13 | Flame video textures (per stage) | 2 video loads | EXEMPT: independent playbackRate per stage; async, no parse burst |
| 14 | V60 launch assets (pad, then vehicle partitions) | sequential inside `LunxAssets.auto`; launch gate holds non-essential textures | unchanged; capsule/destination only after gate-ready staged frames |
| 15 | Continuous Earth attach: atlas/cloud essential, tiles mount, cloud geometry, atmosphere lookup | essential QUEUE; geometry sync at model-ready | essential EXEMPT (bounded 2K); tiles admission row 16 |
| 16 | Earth quadtree tiles: load admission | committed ceiling; eviction held only ≥75% committed; no holder check | FIXED: constrained = any backlog or any holder admits 0 |
| 17 | Earth tile geometry build queue drain | 2/tick regardless of holder/backlog | FIXED: build held under holder/backlog, parent stays visible |
| 18 | Earth tile shed/prune disposal | BUDGET per call/tick | unchanged (it is the drain) |
| 19 | Regional 3D Tiles GLB parse (LC-39A) | tileConcurrency parallel, no gate | FIXED: held under holder/backlog mobile, update retries |
| 20 | Custom landing localPatch/localImagery/Antarctic tiles | 4–12 parallel fetch+decode | FIXED: sequential, timeout 30 s |
| 21 | Shader warmup compile incl. shadow-depth proxies, side-flip variants | 1/pump, gated holder+pressure, t<90/restore | unchanged GATE |
| 22 | Capsule preload parse (duplicate Dragon) | heavyLoadDecision idle/settle window + GATE + heartbeat | + absolute max-hold (row 34) + X-exit loop end (row 31) |
| 23 | Capsule/Dragon-X/lander destination compile incl. depth | GATE acquire, staged 2/frame, retry 2.5 s | unchanged; retry bounded by holder max-hold + shouldContinue |
| 24 | Dragon X load | GATE wait + heartbeat | + max-hold/wait escape |
| 25 | Destination prebuild (objects, relief, atmosphere, detail, cloud, compile chunks) | decision + GATE, STAGED, relief wait ≤30 s | unchanged; its approach loads admitted under its own hold |
| 26 | Destination relief chunked build outside prebuild (activation/switch/QA) | chunked but ungated | FIXED: waits release+drain mobile, 120 s recorded escape |
| 27 | Destination activation/switch: body copies | 1 new body/frame mobile | FIXED: non-target copies 0/frame under holder; target+capsule frame 1 kept |
| 28 | Destination detail/cloud/atlas/photo | approach QUEUE | QUEUE+GATE/DRAIN (row 5) |
| 29 | Destination close-terrain patches + registered photo (descent) | up to 3 synchronous patch builds + photo trigger/frame | FIXED: 1 new patch/frame mobile, photo deferred that frame |
| 30 | Destination atmosphere attach + lookup table | staged atmosphere frame | unchanged STAGED |
| 31 | Handoff stages release→drain→activate→engage→UI | drain gate to zero, 60 s recorded timeout, tile shed 63/poll | unchanged (anticipate-7 fix verified) |
| 32 | Separation/SECO bursts | preflight shed, separation programs precompiled, upload oversize held in sep window, capsule never stacks separation mobile | unchanged + restore gates rows 35–36 |
| 33 | Geometry residency restore (assembly reload/parse, view demand, restoreAll) | serialised vs itself only | FIXED: held under holder/backlog constrained, 500 ms retry, 180 s recorded escape. Note restoreAll cancels its own evict queue (explicit Retry escape, pre-existing) |
| 34 | Cold-resource restore (needsUpdate re-upload/recompile) | capped 32/100 ms constrained | FIXED: held under holder/backlog; disposal enqueue still runs (the drain) |
| 35 | Scene/vehicle/scenery LOD reveal, cabin detail | visibility budgets, cold scan coalesced 400 ms on view switch | unchanged; restores behind it now gated |
| 36 | View-cycle storm (eye icon) | camera only + coalesced cold scan + burstGate available | unchanged; demanded restore gated row 33 |
| 37 | Warp ramp to 10,000x+ | setSpeed samples+sheds >10k, tile warp budget, admission monotonic, guidance time-slicer | unchanged, pinned in tests |
| 38 | Observation teleport (surface) | transition preflight + STAGED surface + base trigger QUEUE | unchanged + QUEUE gate |
| 39 | Observation fly/transit globe/hires/cloud | 3 direct parallel TextureLoader loads | FIXED: QUEUE approach/hires + upload pump |
| 40 | Cinematic HDR PMREM + 4K detail normals | direct, detail Promise.all parallel | FIXED: QUEUE hires, detail sequential (desktop/QA path; mobile live() returns before HDR) |
| 41 | Stage-1 photo skin | disabled, never loads | unchanged (LUNX livery rule) |
| 42 | Observatory base/hires evict on Simulation entry; restore on exit | dispose BUDGET queue; restore via upload byte budget | + upload hold row 6 |
| 43 | X exit / re-entry | transition preflight, warmup requeue staged, compile shouldContinue | FIXED: deferred capsule preload loop ends on exit — no duplicate parse in Observation |
| 44 | Context restore | staged re-upload, promotion hold window, warmup force-requeue 1/pump gated, destination activation reset | unchanged |
| 45 | Fluid volume prewarm (pad/landing domains) | allocated at pad/descent prewarm, shader in warmup queue | unchanged; no new admission site found |
| 46 | UniverseStream tile streamer | created in integration, `setDesired` never called in production | dead site: no admission today. Flagged: default concurrency 6 must be gated before any future wiring |
| 47 | UniverseGfx loader | library only, no production caller | dead site, as row 46 |
| 48 | Weather pack / DEM global load on return preparation | Promise.all DEM+weather fetch | EXEMPT: 2 fetches, cached DEM, user-commanded return; parse bounded |
| 49 | Destination cache prune / surface cache prune eviction | LRU, dispose via budgeted queue | unchanged (drain side) |
| 50 | Heavy gate itself | TTL 240 s, heartbeat renews forever; waiters unbounded | FIXED row 51 |
| 51 | Gate deadlock | hung parse + firing heartbeat = gate never opens; waitHeavyWindow unbounded | FIXED: absolute max-hold 600 s heartbeat-proof; waiter escape 660 s recorded; held texture queue retry-pumps 500 ms; upload/restore/relief escapes recorded |

## Fixes (11 bypass classes)

1. **Texture queue vs gate/drain** (`universe-runtime.js`,
   `universe-anticipate.js`): `heavyAdmissionDecision` consulted
   in `promotionAllowed`; holder published as
   `window.__heavyHolder`. Held jobs retry-pump every 500 ms so
   release/drain resumes them with no new request.
2. **Upfront base maps** serialised through the queue at
   priority −1 and counted as queue load.
3. **Tile admission** strict on constrained profile: any
   backlog or holder admits 0 (was ≥75% committed rule);
   tile build-queue drain held likewise.
4. **Texture upload pump** held under holder/backlog with
   60 s recorded escape.
5. **Geometry + cold restore** gated in `lunx-model.js`
   (180 s recorded escape for demanded assembly restore).
6. **Destination relief** gated start outside prebuild;
   **non-target activation copies** held under holder;
   **close-terrain** one new patch/frame mobile.
7. **Regional GLB tiles** held under holder/backlog.
8. **Direct loads routed/serialised/deduped**: cinematic HDR +
   detail, transit globe/hires/cloud, ephemeris caches,
   flame plume GLB single parse, boot catalogues chain,
   custom-landing tiles sequential.
9. **X-exit**: deferred capsule preload loop ends; no parse
   starts in Observation.
10. **Gate deadlock**: absolute max-hold 600 s in
    `createHeavyWindow` (heartbeat cannot renew past it;
    expiries counted in report) + `waitHeavyWindow` 660 s
    recorded escape. A gate that never opens trapped a live
    flight before; every hold added here has a bounded,
    recorded escape (upload 60 s, relief 120 s, geometry
    restore 180 s, texture queue retry pump, handoff drain
    60 s pre-existing).
11. **Release resumes held work**: `releaseHeavyWindow` pumps
    the texture queue.

Essential/upfront exemption is deliberate and bounded (queue
concurrency 1 mobile): launch-scene imagery is awaited by the
entry gate itself, and holding it recreated the 2026-12-12
gate-waits-for-terrain hang. Destination-building admits its
own approach detail/cloud loads, which it precompiles.

## Route verification (owner routes, headless)

- **Cold Simulation entry**: picker → ephemeris sequential;
  terrain DEM → staged surface → site imagery essential queue →
  V60 gate (non-essential textures held) → gate-to-pad staged
  warmup → destination prebuild → capsule preload, each gated.
- **Walkthrough launch / ignition**: preflight shed; warmup
  1/pump gated holder+pressure; upload oversize rules kept.
- **Separation / SECO**: preflight, precompiled separation
  variants, capsule decision never stacks separation on mobile,
  restore gates hold view-demand reloads under any holder.
- **Handoff stages**: release → drain-to-zero (shed 63/poll) →
  activate (capsule visible frame 1) → engage → UI, one per
  rendered frame, drain timeout recorded. Unchanged, re-pinned.
- **Destination switch**: pad change defers behind any holder
  and prebuilds exactly the new body; activation 1 new
  non-target body/frame, 0 under holder, detail/cloud queued,
  relief gated.
- **Observation teleport/fly**: transition preflight, staged
  surface, transit textures queued, base trigger queued.
- **X exit/re-entry**: preload loop ends, compiles abort on
  shouldContinue, observatory restore through held upload pump,
  warmup requeues staged on return to pad.
- **View-cycle storm**: camera-only switch, cold scan coalesced
  400 ms, burstGate pinned, demanded restore gated + capped.
- **Warp ramp 10,000x**: admission monotonic non-widening
  (12→6, critical 3), tile warp budget concurrency/build/
  admission shrink, setSpeed shed above 10,000x.

New tests `tests/polish23-heavy-admission.test.mjs` (8) execute
production wiring: heartbeat-vs-max-hold, waitHeavyWindow
escape (vm-extracted app code), admission matrix, tile policy,
runtime texture queue in a mobile vm (approach held under
holder while essential runs, resumes on release; hires held on
1,436 backlog, retry-pump resumes after drain), lunx cold
restore held/resumed, route wiring assertions. Two existing
tests updated to the new contract they previously pinned as
bypass: base-texture scheduler expects upfront bases in the
queue at upfront priority; ephemeris deferred expects legacy/
Voyager held until SPICE lands.

## Suite

Full suite: **1385/1385** (`node --test tests/*.test.mjs`, exit 0),
up from 1377 at base (+8 polish23 tests).

## Honest limits

Headless only. This proves admission sequencing in policy and
wiring; it cannot prove iOS tab survival, device fps, or that
the owner's iPhone 12 mini receives/survives this build — his
fresh-tab retest is the final judge. Essential/upfront decodes
can still run beside a heavy holder by design (bounded,
documented above). Synchronous geometry builds inside staged
steps (DEM rings, grass, cloud sphere, surface group) are
sequenced by frame, not preemptible mid-build. Dead sites
(UniverseStream, UniverseGfx loader) admit nothing today and
must be gated before wiring. Sequencing delays some loads
(ephemeris completion, custom-landing tiles, held decodes);
no detail, tier, resolution or program was cut to pay for it.
