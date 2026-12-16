# polish37 — interruption / recovery audit (local only, no push)

Base: `fix/takeover-polish` @ 717af2b (polish36), suite 1506/1506.
Headless proof only: production handlers executed in Node with
synthetic context-lost/restore, visibility, clock jumps and
pointer-cancel. Nothing here proves fps, survival, or context
behaviour on the owner's phone. Owner decisions untouched: Max-Q
bucket, Dragon thruster visuals, V60 proportions, gzip, dead-asset
deletion, entry-shell split. No quality cut; polish23–36 preserved.

## Headline findings (before)

1. **Visible WebGL context loss left the flight flying blind.**
   The loss was recorded and bannered, but `animate()` kept
   crediting physics/warp behind a black canvas — cues expiring
   unseen, a spacecraft able to crash while the owner saw nothing.
   WebGPU device loss had the same hole behind its banner.
2. **Warp catch-up was unbounded in effect.** Physics capped dt at
   0.1 s, but the observatory clock credited `min(gap, 2 s) × warp`:
   a freeze/resume at 1 d/s jumped the date 2 days in one frame, at
   30 d/s 60 days. The Observation transit read wall time directly
   (`now - t0`) and *arrived while the owner was away*; the descent
   transit credited up to 2 s and ran while paused.
3. **Stuck inputs.** `lookDrag`/`pinchD`/`downPos` had no
   pointer/touch-cancel clearing; the W walk key had no blur
   clearing (walk forever with no key down); held Space
   auto-repeated pause flips.
4. **Restore-window clock-domain bug.** The effect-warmup gate
   compared `performance.now()` against a `Date.now()` epoch
   deadline — always true, so warmup compiled throughout flight
   instead of pad/restore only.
5. **Audio replayed stale wavefronts.** Suspend kept the retarded
   queue; pre-interruption engine params landed after resume.
6. **Recorder snapshot had no integrity check.** Any parseable v1
   shape was trusted; a corrupt shape could crash log formatting.
7. **Decodes started unseen.** Non-essential texture decodes could
   start while hidden/context-lost, growing residency into a
   resume peak. Resize during context loss was issued into the
   dead context; DPR-only changes were never noticed.

## Policy now

**Pause, never catch up.** While any interruption reason is held
(hidden, frozen, pagehide, WebGL context lost, WebGPU device
lost), `animate()` credits no time to any clock and renders
nothing into a dead context. State (flight, transfer, orbit,
surface, Observation) is preserved in memory exactly as held.
On resume, **one bounded 100 ms frame credit** applies to every
clock — physics, warp `simMs`, descent transit, observer transit
(accumulated credited time), camera. At ≥10 fps nothing changes.
A >1 s visible gap (freeze without a lifecycle event, long task,
restore compile) records a `clock-gap` recorder event with the
discarded remainder. Warp left running while hidden advances
nothing: hidden time is paused, disclosed here and in the log,
not silently applied. The true frame gap still feeds the fps
governor/perf measurement only.

## Interruption matrix

| Interruption | Before | Now |
|---|---|---|
| WebGL context lost (entry/pad/ascent/orbit/destination/surface/Observation) | recorded + dismissible banner; flight kept flying blind | pause held, honest overlay (Keep waiting / Restart, flight-lost stated), stuck inputs cleared, audio silenced, recorder `interruption` begin with phase; staged re-upload on restore unchanged (polish23: detail re-hide budgets, destination re-activation staged, quarter texture-upload budget, decode hold, warmup one-per-pump) |
| Context never restored | banner forever, flight gone unseen | overlay re-offers after 20 s wait; Restart escape always present; flight held, never trapped |
| WebGPU device lost | banner + restart button; physics continued | same held pause + overlay; restart switches to WebGL, flight-lost stated |
| Tab hidden / visible | clock reset on visibility (no jump); decodes could start unseen; audio suspend kept stale queue | guard holds pause, inputs cleared, non-essential decodes held (essential gate-awaited exempt), audio queue dropped at suspend, resume only visible+sound+launch; duration recorded |
| Page freeze/resume (Page Lifecycle) | no handler; resume credited up to 2 s × warp | freeze/resume hold/release the pause; bounded credit as second line |
| bfcache pagehide/pageshow | rAF cancelled/restarted, lastT reset | same, plus guard + input clearing + persisted flag recorded; JS state preserved by bfcache itself |
| Rotation / resize | aspect + size updated; destination camera aspect stale | destination camera included; during context loss deferred and applied once on restore |
| DPR change (zoom, display move) | unnoticed until resize | resolution matchMedia watcher re-arms and resizes |
| rAF gap / long task / GC | physics 0.1 s, warp clock up to 2 s × rate, transit up to 2 s | one 100 ms credit everywhere; >1 s gap recorded with discarded ms |
| System clock change | dt monotonic (safe); restore window wall-clock (extendable/erasable); TTL escapes wall-clock | restore window monotonic (`performance.now()` all readers, fixing the always-true warmup gate); remaining wall-clock uses are recorded TTL escapes + log stamps only, never physics |
| Touch/pointer cancel, capture loss | stuck drag/pinch/tap | all held-input holders cleared (surface drag, pinch, picking, destination pointers, launch-cam pointers, walk) |
| Keyboard focus loss, keys held | W stuck walking; Space repeat flips pause | blur clears held inputs; Space repeat ignored. No held thrust/rotation keys exist in production (autopilot/guidance + drag cameras only) — verified by audit |
| Multi-touch | destination/launch-cam pinch tracked per pointer with cancel clearing (already); surface drag single-pointer overwrite | unchanged + cancel clearing; second finger ends surface drag cleanly on cancel/up |
| Audio interruption (call/Siri/background) | iOS `interrupted` resume existed; stale queue replayed | queue dropped + gains silenced at suspend; resume rule unified (visible + sound on + launch live) across visibility and context restore |
| Low-memory warning | no web API exposes one on iOS Safari | none faked; anticipation watchdog + residency census + `performance.memory` (Chrome-only, recorder snapshot) remain the signals |
| Workers (flight/terrain/fluid) | advance only on main-thread messages | verified: no autonomous advance while main thread is interrupted |
| Corrupt flight-state snapshot | trusted if parseable v1 | checksum-sealed (FNV-1a) + version + shape validation; corrupt/tampered/truncated = honest fresh start, counted in report; legacy unsealed valid record kept as crash evidence and sealed on next flush. Settings were already field-validated; startup journal parse-failure already = fresh |

## Fixes

- `universe-anticipate.js`: `frameCredit` (100 ms bound) +
  `createInterruptionGuard` (overlapping reasons, idempotent
  begin/end, monotonic durations, recorder events).
- `app.js`: context-lost handler + escapable overlay, WebGPU-loss
  pause, animate held-pause + credited dt for simMs/transit,
  observer transit accumulated time, lifecycle handlers
  (visibility/freeze/resume/pagehide/pageshow/blur/cancel),
  stuck-input clearing, Space repeat guard, monotonic restore
  window, deferred resize + DPR watcher + destination aspect.
- `universe-runtime.js`: non-essential decode hold while
  interrupted; restore window read monotonically.
- `universe-audio.js`: suspend drops retarded queue + silences.
- `universe-flight-recorder.js`: sealed snapshot, shape/checksum
  validation, corrupt-discard counting, `interruption`/`clock-gap`
  critical (immediate flush).
- `universe-launch-cam.js`: `clearPointers` export.
- Pin updates (documented behaviour changes): labels transit
  frame arg, deferred-crash/anticipate restore-window domain.

## Tests

New `tests/polish37-interruption.test.mjs` (9): frame-credit
bounds incl. warp consequences, guard overlap/idempotence,
recorder seal/tamper/truncation/shape/legacy, gfx synthetic
lost/restore, **app.js interruption block extracted verbatim and
driven with synthetic context-lost/restore** (pause, overlay,
input clearing, keep-waiting escape, staged restore, deferred
resize, recorded duration/phase), wiring pins, audio
suspend/resume stale-queue injection, launch-cam clearing.

Full suite: 1515/1515 (1506 base + 9 new). First full run caught
the entry-shell budget (4.42 MiB) exceeded by 2.1 KB of added
comments; trimmed comments instead of raising the guard.

## Honest limits

- iOS may kill the tab with **no event at all** (jetsam): no
  handler runs, no overlay shows, the flight is gone. The
  recorder's last flushed snapshot is the evidence; survival
  remains the owner's device verdict. A tab kill is not a
  spacecraft crash and the log says which happened.
- Context restore itself is the browser's decision; if it never
  fires, the only recovery is Restart and the flight is lost —
  the overlay states this rather than promising recovery.
- Three.js re-uploads the visible scene wholesale on the first
  restored draw; staging governs everything around that frame
  (detail, destination, uploads, decodes, warmup), not that
  frame itself. A second kill there remains possible on device.
- Freeze/resume events are not fired by every browser (Safari
  coverage is partial); the bounded frame credit is the
  defence that does not depend on them.
- Below 10 fps the credited warp/transit rate is honestly lower
  than requested (same bound physics already had); the
  effective-rate readouts remain the disclosure.
- Mid-flight state is still not restored across a tab kill
  (polish36 product decision, unchanged): the sealed snapshot
  is diagnostic evidence, not a flight resume.
