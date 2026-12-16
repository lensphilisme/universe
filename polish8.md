# Polish8 — crash/fps: destination activation, tile admission, program residency + honest census (local only, no push)

Base: `fix/takeover-polish` @ 2d76924 (polish7), suite 1286/1286 before this batch.
Mandate honoured: no quality cut — same bodies, same maps, same programs,
same tile detail. Only WHEN things compile/admit changed, plus accounting
that was lying.

## Audit

### Program residency — the top find: dedupe key deduped distinct programs
`shaderProgramKey` (universe-runtime.js) is the dedupe key for BOTH shader
warmup (pad idle) and destination precompile. It omitted:
- `customProgramCacheKey` — the v60 finish kind (`v60-finish-6-<kind>`),
  return shield/shell/tile, batch `-hardware`, stage1-photo variants;
- every map slot except map/alphaMap/normalMap (roughness, metalness,
  emissive, ao, env, transmission, … all change the program);
- define VALUES (names only), instancing/batching/skinning, morph
  attributes, shadow cast/receive, clipping;
- ShaderMaterial identity was source LENGTH — two different shaders of
  equal length were "the same program".

So warmup/precompile compiled one variant and reported complete; the
rest compiled at first use — ignition, separation, destination first
frame — exactly the burst precompile exists to prevent (programs
198→240 at destination activation in the owner log). Over-splitting is
safe (cache-hit compile at pad idle); under-splitting is the crash.
Key now covers all of the above; long strings (default
customProgramCacheKey is the onBeforeCompile source) are FNV-hashed,
never retained. Warmup queue cap 256→512 with `droppedCandidates`
reported instead of silently truncating.

### Destination activation — "prebuilt compiles ~zero" was false
- Prebuilt proved target+Earth compiled, but the activation loop copies
  EVERY body above the pixel cull (parent planet, neighbours) and the
  prebuilt shortcut (`newBodiesPerFrame: Infinity`) created+compiled
  them all in frame 1. Now new non-target copies stay 1/frame on
  mobile either way; precompiled detail/atmosphere still show frame 1.
- The Sun is drawn in every destination frame (0.53° from Earth, above
  the 0.0075° cull from anywhere inside Saturn) but was never in the
  prebuild set. Prebuild ids are now Earth parking + Sun + chosen
  destination (still needed-only; manual still nothing).
- The duplicate capsule was parsed at pad idle but never compiled in
  destination lighting (1 dir + ambient + scene environment +
  self-shadow ≠ launch-scene variant set). Its first visible frame is
  the handoff frame — every finish/shield/cabin program compiled
  there, stacked on activation. Now staged compile at pad idle after
  preload: 2 deduped objects/frame, heavy-window sequenced
  (`capsule-compile`), environment+shadow variant, recorder events
  with programsBefore/After, aborts at liftoff (rest compiles at
  activation as before — never worse), retries on return to pad.
- Unprebuilt mobile activation also built the star-sky geometry in
  frame 1; it now waits for the detail frame.
- Activation recorder: frames 1–8 with `programsDeltaSincePrevFrame`
  (sample is at frame start, so the delta is what the previous frame
  compiled — labelled as such).

### Honest census
- `flightRecorderCensus` roots were vehicle+pad only: the duplicate
  capsule, destination bodies/relief (720×360 geometry)/detail hires
  and atmosphere lookup textures were invisible, so
  `textureMiBEstimate` read as total residency while missing the
  residency that stacks at handoff. Roots now vehicle+pad+destination
  scene+capsule group; shader-uniform textures and scene environment
  counted; cube/morph/instanced geometry counted; visited-object and
  material dedupe keep the widened census cheaper than the old
  per-node slot rescan. `censusScope` states the scope in every log
  (observatory + surface tile/ground still out — named, not hidden).
  Consequence stated plainly: next phone log's textureMiBEstimate
  reads HIGHER for the same scene. That is honest accounting feeding
  anticipation, not a regression (same as polish4).
- Program ledger set-diff undercounted: cacheKeys are not unique per
  live program, so total < `renderer.info.programs.length` and
  duplicate adds/removes netted to zero. Multiset diff now; total
  always equals keys.length.
- Snapshot catch-all sample was credited to `render`/heavy holder;
  now labelled `snapshot-unattributed`.

### Tile admission
Policy itself (committed ceiling, eviction-drain-first, resident
target) verified sound and unchanged. Implementation leaks:
- `disposeOne` on a build-queued tile left its queue entry and decoded
  imagery behind: committed accounting kept counting dead residency,
  admission stayed held behind it, image freed only when the drain
  reached it ticks later. Purge + release at dispose now.
- `shedResident` budget bounded only resident disposals; aborting a
  whole loading/build-queued subtree in one call was unbounded, and
  `evicted` conflated cancellations with resident evictions. Budget
  bounds both; return splits `evicted`/`cancelled`.
- `stats.requestsQueued` reported admitted count, including requests
  concurrency/cap never started. Now counts loads actually started.

## Fixes in this batch
1. Honest `shaderProgramKey` + warmup cap/dropped reporting.
2. Activation budget: new bodies 1/frame on mobile even prebuilt;
   Sun in prebuild ids; star-sky build deferred on unprebuilt mobile;
   per-frame program delta recorder.
3. Capsule destination compile staged at pad idle (env+shadow
   variant), heavy-window sequenced, liftoff abort, pad-return retry.
4. Census widened (destination+capsule+uniforms+env) with scope
   string; ledger multiset; snapshot attribution label.
5. Tile build-queue purge/release, shed budget honesty,
   requestsQueued honesty.

## Tests
- New `tests/polish8-crash-fps.test.mjs` (6 tests): program-key
  distinctness (finish kinds, map slots, define values, same-length
  shaders, instancing, shadow) + warmup queues both finish kinds;
  ledger multiplicity; activation budget + Sun prebuild; capsule
  compile wiring; census scope/roots/uniforms; tile purge/admission.
- Updated pins: `tests/program-residency.test.mjs` (prebuild ids incl.
  Sun), `tests/deferred-crash.test.mjs` (prebuilt budget, atmosphere
  budget-frame) — same invariants, corrected form.
- Full suite: `node --test tests/*.test.mjs` = **1292/1292 pass**
  (1286 base + 6 new).

## Honest limits
- Headless only: no device fps, program-count or survival claimed.
  Proof on device = next log's `capsule-compile` ready event,
  `destination-activation-frame` deltas near zero for prebuilt
  flights, `programsBySource` attribution, and the widened census.
- Capsule compile adds its programs at pad idle instead of handoff:
  total residency is the same set the flight always compiled, but
  pad program count will read higher earlier. If the pad itself is
  the kill point on a given day, that trade needs the owner's log
  to judge — it is sequenced behind warmup-complete + queue-idle
  preload and aborts at liftoff.
- Census still excludes observatory and surface tile/ground
  residency; widening further risks census cost. Scope is stated
  in the log rather than implied total.
- Shadow depth-material programs still first-compile at the first
  shadow render (capsule group is hidden during pad compile, so the
  shadow pass skips it); the shadow-receive main-material variant is
  precompiled. Depth variants are few (type/alphaTest/map classes).
- Warmup may queue more variants than before (the ones it was
  wrongly deduping). They compile one-per-pump at pad idle; if the
  queue does not drain before ignition, the remainder still compile
  at first use as before — no worse, and `droppedCandidates`/queue
  depth now show it.
