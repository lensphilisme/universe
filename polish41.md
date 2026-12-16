# Polish41 — screen wake lock: prevent the auto-lock interruption (local only, no push)

Base: entry-crash fix `e666c1f` on takeover-1 `3a583d2`, suite
1567/1567 before this batch. Headless proof only; no device
fps/survival claim. No quality cut. Owner decisions pending were
not decided (Max-Q bucket, Dragon thruster visuals, V60
proportions, gzip, dead-asset deletion, entry-shell split, base
FOV, TLI architecture).

## Audit: what polish1–40 had not covered

Covered already: textures/atlas/residency/render targets
(4/6/7/31/32/33), fps/allocations/frame loop (5/8/24), bodies/
poles/ephemeris (10–22), heavy-load admission (23), shadow/eclipse
(25), guidance/ascent (26/27), sky (28), vehicle/plume (29),
terrain (30), teaching truth (34), audio (35), cold entry (36),
interruption/recovery (37), Observation/deep space (38), camera
(39), UI/touch/a11y (40).

Gap found: **nothing held the screen awake.** `wakeLock` appeared
nowhere in the shell. A WebGL canvas does not prevent OS auto-lock
the way video playback does, so on the owner's iPhone the display
sleeps after the system timeout (30 s–5 min) during exactly the
hands-off stretches Universe is built around — ascent, warp cruise
to the Moon, return, destination transfer, Observation voyages —
hiding/freezing the tab mid-flight. Polish37 recovers cleanly
afterwards (held pause, bounded clock credit), but prevention was
missing, and every hide/resume cycle is also a memory-pressure
tab-kill risk on return. This is the anticipation rule applied to
the one interruption the system can stop before it happens.

## Fix

- `UniverseAnticipate.createWakeLockGuard` (universe-anticipate.js,
  pure policy over injected navigator/document, no new shell
  script, entry watchdog denominator unchanged): holds
  `navigator.wakeLock.request('screen')` only while the caller
  reports hands-off motion; releases on idle/pause/pagehide;
  re-acquires after a system release (hide, low battery) on the
  next visible frame. Recorder events `wakelock`
  acquired/released/system-released/failed/unsupported with phase,
  so the next owner log proves whether the lock held.
- app.js wiring: guard constructed beside the interruption guard;
  per-frame `sync(want)` in animate (boolean compare when steady,
  no per-frame allocation or request). `want` = entry chosen +
  unpaused + visible + (launch mission not done incl. return,
  physical transfer, observer transit, travel/voyage, spacecraft
  flight not arrived, UniverseTransit active). Entry picker, pad,
  idle orbit/surface viewing and paused states never hold the
  screen — no battery drain for a static view. Released on
  pagehide alongside the existing interruption handling.
- Mode separation untouched: the same motion-only rule serves
  Simulation flight and Observation voyages; no physics, texture,
  plume, camera or HUD behaviour changed.

## Failure paths anticipated (all pinned by tests)

- API absent (older Safari, insecure context): silent no-op, one
  `unsupported` record, never retried.
- `request()` rejects (hidden document, low battery, policy) or
  throws synchronously: caught and counted, retried at most once
  per 30 s while still wanted — per-frame sync never spams
  requests, and nothing rejects unhandled (the recorder would log
  it as an error).
- System releases the sentinel: `release` event or a stale
  `sentinel.released` read clears it; hidden sync does not request
  (spec rejects); visible sync re-acquires.
- Want flips false (pause/end) while a request is in flight: the
  late sentinel is released on arrival, never held.
- `release()` rejects/throws: swallowed; state cleared first.
  Manual release is never miscounted as a system release.

## Proof

- `tests/polish41-wakelock.test.mjs`: 9 tests driving the guard
  with fake navigator/document/sentinel (acquire-once, release/
  re-acquire, in-flight flip, system release + hidden/visible,
  stale sentinel, rejection backoff, unsupported, throw/reject
  safety) plus source pins on the app.js want-condition and
  pagehide release.
- Full suite: see commit message (1567 + 9 = 1576 expected).
- Entry shell stays inside the polish31 4.46 MiB cold-byte budget
  (guard + wiring fitted by trimming comments, budget not raised).

## Honest limits

- Headless only: whether iOS Safari on the owner's phone grants
  and holds the lock through a full Moon flight is his device
  verdict; the recorder `wakelock` events will show it in the log.
- Wake Lock needs a secure context and (on iOS) Safari 16.4+;
  older browsers keep today's behaviour exactly (polish37 held
  pause on auto-lock).
- The lock holds the display only while motion runs; a user who
  pauses or idles at the pad still gets normal auto-lock, by
  design (battery).
- Low-battery policy may still refuse or revoke the lock; that
  path is recorded and retried on the bounded schedule, not
  fought.
