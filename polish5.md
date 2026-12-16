# Polish5 — fps/crash: submitMs, fragment cost, allocations, recorder (local only, no push)

Base: `fix/takeover-polish` @ 41c5401 (polish4), suite 1260/1260 before this batch.
Mandate honoured: no quality cut — same passes, same sample counts,
same noise frequencies/amplitudes, same retention policy, same
decisions. Only redundant work removed.

## Audit

### passAudit submitMs (CPU submit, 3 surface passes)
`renderSurfaceFrame`/`draw()` in app.js, plus everything they call
per frame:
- `UniverseRuntime.report()` built a nested quality/governor/device/
  cache object graph **every frame** just to read `.mobile`. The
  runtime exports the identical boolean directly (`api.mobile`).
- Per pass (3x/frame): `lcSurf()`, `lcEl('lcClip')` DOM lookup, URL
  flag reads (`vehiclelod` twice, `vehiclebatch`), and in
  frozen-comparison mode a fresh `URLSearchParams` per pass.
- Heavy batching path built `Object.values(...).map(...).filter(...)`
  side-core arrays every frame to count to 2; the array is only
  needed on the frame a batch is created.
- `surfacePassCtx()` allocated a ctx object + borrowed array per
  frame; both callers consume it synchronously.
- `prune()`/`hideList()` (3x/frame) built keep-set objects with
  `filter`/`concat`/`forEach` closures and a saved-visibility pair
  array per pass.
- Desktop vehicle batch `prepare()` re-ran, for every batched item
  every frame: `candidate()` (ancestor walk + name regex +
  `batchEligible` with `Object.keys`), `hardwareFamily()` (string
  split), and per group `revision()` (`Object.entries` + sort +
  map/join). Plus a fresh `Frustum`+`Matrix4` when shadows are off.
- `updateLiveShadows` allocated a fresh `st.applied` object per frame.
- Already good (verified, untouched): one matrix update for 3 passes,
  traversal pruning, shadow cadence, transmission gate, vehicle
  index-LOD on mobile, batch caching across vehicle switches.

### Fragment cost — atmosphere
- Physical atmosphere is a fullscreen shell: 16/24/32 view samples
  (governor) x per-sample light optical depth. In the lookup path
  (the phone path) `lightDepth()` first ran **two sphere
  intersections** for a planet-shadow test the lookup table already
  encodes (`lightOpticalDepth` returns 1e6 below the horizon
  cosine; pinned by test). Pure duplication, per sample.
- Sample loop did two divisions + two mixes per sample for a
  constant step, and `length(p)` per sample for altitude.
- Henyey-Greenstein phase used `pow(x, 1.5)`.
- Sky dome underneath it (fullscreen, haze backdrop — it cannot be
  removed without changing pixels): `normalize(uSunDir)` per
  fragment (uniform is unit length by construction), `pow(mu,6)`,
  `pow(mu,32)`, `pow(mu,6|18)` and a sin-hash dither.
- Not changed: sample counts, lookup resolution, manual bilinear
  (float-linear filtering is not guaranteed on the phone GPU),
  dome/atmosphere layering and pass order. Drawing the atmosphere
  after the surface pass for early-z was considered and rejected
  this batch: it restructures celestial occlusion/halo blending
  and cannot be proven headless.

### Fragment cost — vehicle
- `v60Hash` was `fract(sin(dot(...))*43758)`: 8 `sin()` per
  `v60Noise` call, 2 calls base / 4 on tank/ceramic/bell/vacuum =
  **16–32 sin() per finished vehicle fragment**. Sin-hash is the
  classic mobile ALU sink (and has precision banding at large
  lattice coordinates).

### Recorder overhead — the top crash/hitch find
- `enforceCaps()` re-stringified the **whole payload** (up to
  200 KB) once **per trimmed event**, then `flush()` stringified it
  again. Minutes into a flight the payload sits at the cap and a
  snapshot event lands every 5 s, so the 1.5 s flush regularly
  trimmed several events = several full 200 KB stringifies on the
  main thread, inside the frame budget it is measuring.
  Simulated at cap (480 events, ~163 KB payload, 140 KB cap,
  this VM): old loop **41.6 ms/flush**, new **1.7 ms/flush**,
  identical output length. On the phone the old figure is worse.
- `frame()` did `push` + `shift()` — a 300-element memmove every
  frame once the ring filled.
- Event rate cap allocated a `filter` array + closure per
  non-critical event.
- Census/provider already disciplined (30 s census cache, 0.5 Hz
  snapshots, throttled writes) — untouched.

## Fixes in this batch
1. **Recorder**: single-stringify flush (result reused for the
   write); over-cap trim drops oldest events in one splice per
   session, sizing only dropped events; same policy (current
   first, both keep newest 20). Frame ring is a write-head ring,
   no shift. Rate-cap compaction in place.
2. **submitMs hoists** (app.js): `L`, clip value, flags and
   `runtimeMobile` read once per frame; Heavy cores counted
   without arrays, array built only at batch creation; scratch
   pass ctx refilled in place; pass totals summed in a loop.
3. **Lean prune** (universe-surface-passes.js): same contributor
   logic as flat loops, one result array; restore sets
   `visible=true` (only visible roots are ever hidden, so that is
   the exact previous state — already-hidden roots untouched,
   pinned by existing + new tests).
4. **Batch prepare caches** (universe-vehicle-batch.js): hardware
   family parsed once per material, validated against the raw
   authored string (post-scan kind change still rejects — existing
   test); geometry revision cached, invalidated by attribute/
   index identity, array identity or version change (in-place
   index edit still breaks the exact proof — new test); per-frame
   eligibility rechecks only what can flip live (transparent/
   transmission/alphaTest/wireframe/children/custom-depth/partial
   draw range/multi-group — new test), scan-time name/ancestor/
   morph eligibility stands; scratch frustum reused (lazy, so the
   shadow path never builds one).
5. **Atmosphere fragment**: lookup path drops the redundant
   shadow `hit()` pair (reference path keeps the exact test);
   constant `ds`, altitude from the ray quadratic, identical
   midpoint sample positions; `pow(x,1.5)` -> `x*sqrt(x)`.
6. **Dome fragment**: exact integer-power multiplies, no
   per-fragment normalize, sin-free dither hash (same 0.001
   amplitude).
7. **Vehicle finish**: sin-free hash, same distribution,
   frequencies/amplitudes untouched; program key bumped
   `v60-finish-5` -> `v60-finish-6` so no stale program is reused.
8. `updateLiveShadows` reuses `st.applied`.

## Tests
- New `tests/polish5-fps-crash.test.mjs` (10 tests): recorder ring
  wrap/stats, byte-cap trim order + tail retention + stored-record
  bound, under-cap flush fidelity; prune restore semantics incl.
  null borrowed/already-hidden; batch live eligibility flips
  (transparent/wireframe/draw-range) and index-edit proof break;
  atmosphere shader shape (lookup before shadow hit, no `pow(`,
  constant ds, quadratic altitude, 32-sample ceiling) + table
  shadow value; vehicle hash/dome/app-wiring source pins.
- Updated pins: `tests/surface-passes.test.mjs` (scratch ctx),
  `tests/pad-fps.test.mjs` (direct mobile boolean),
  `tests/pwa-deploy.test.mjs` (loop-summed pass totals) — same
  invariants, new form.
- Full suite: `node --test tests/*.test.mjs` = **1270/1270 pass** (1260 base + 10 new).

## Honest limits
- Headless only: no device fps, submitMs or survival claimed. The
  next phone log's `passAudit.submitMs` + frame median/p95 are the
  proof; recorder flush cost no longer pollutes them at cap.
- Two grain realisations change (vehicle finish noise, dome
  dither): same statistics/frequencies/amplitudes, different
  pattern. If the owner sees a finish difference he dislikes, the
  hash swap is one line to revert — at 16–32 sin/fragment.
- Atmosphere terminator: bilinear mixing across the shadow texel
  now softens transmittance where it is already ~0 (exp(-beta*OD)
  with OD mixing toward 1e6), instead of a hard per-sample cut.
  Reference (non-lookup) path is byte-identical maths.
- Batch prepare no longer re-walks ancestors per frame: renaming
  or reparenting flight hardware under an excluded name mid-flight
  would not leave the batch until rescan. Nothing in the app does
  that; material/geometry flips that do happen live are rechecked.
