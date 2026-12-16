# polish35 — audio realism audit

Local only. Headless proof only; nothing here proves how it sounds
on the owner's phone, whether iOS keeps the context alive through a
flight, or device fps/survival. Sources cited in this proof only —
never inside the simulation.

## Inventory: every sound production played before this batch

Production had exactly two sounds, both synthesised, no audio files
anywhere in the repo (no mp3/wav/ogg/m4a outside lib):

| Sound | Source | Trigger | Level law (before) |
|---|---|---|---|
| Engine rumble | 2 s looped brown-noise buffer → 1 lowpass | launch/return frame loop | gain `0.14+0.3·max(throttle)` (return: `glow·0.25`), cutoff 300–540 Hz — same in vacuum, cabin, ground 10 km away, any warp |
| Event thump | sine osc 90→34 Hz, 0.45 s | side-sep, sep, MECO, SECO, touchdown events | fixed 0.5 gain, instant, unfiltered, nodes never disconnected |

Everything else was silent, including several modelled events:
ignition/liftoff, boostback/entry/landing relights, dragonsep,
impact, drogue/main parachutes, splashdown, sonic boom, Max-Q wind,
reentry roar as its own channel. Cabin/ambient, UI, Observation and
surface ambience, music: none existed. The return-lab start never
re-armed audio. The cockpit sound button was rendered disabled
("no app API yet"). `universe-human.js` contained a spatial-audio
engine (delay capped 2 s, vacuum, Doppler, structure-borne) and
`universe-env.js` sound-speed/attenuation/Doppler maths — neither
was wired to production; both were dead code outside their tests.
Mute existed (`#lcSound`); no volume control. iOS handling was
create-on-ignition + resume-if-suspended; `interrupted` state and
backgrounding were unhandled, and the AudioContext + 0.37 MiB buffer
stayed resident forever after mode exit.

Largest realism gaps, in order: (1) external camera heard full
engine roar in vacuum/orbit; (2) no distance law or propagation
delay — ground listener heard MECO/separation instantly at full
level; (3) cabin identical to external; (4) no density scaling, so
thin air at 30–70 km sounded like sea level; (5) throttle floor
0.14 and MVac as loud as nine Merlins, Heavy no louder than F9;
(6) warp ignored — full rumble and thumps at 10,000×; (7) modelled
events (chutes, splashdown, boom, relights) silent while unmodelled
"glow" drove return volume.

## Fix: universe-audio.js, fed live solver state

New classic-script module (Node-testable like human/env), wired in
app.js from the launch/return snapshots — thrust (`actualThrustN`,
per-core throttle×engines after separation, never double-counted),
altitude, downrange, dynamic pressure q, camera view (ground /
external co-moving / cabin), effective warp. No scripted timers.

Physics, with named calibrations disclosed in the module header:

- Source amplitude ∝ √(thrust), normalised to F9 stage 1
  (9×845 kN). Heavy √3 louder, MVac 0.36, one landing Merlin 1/3,
  half throttle −3 dB. The old 0.14 floor is gone.
- Airborne coupling ∝ √(ρ_source/1.225) with the production US76
  Earth table and per-body ρ₀/scale height/gas from
  physics/sim/env constants. Vacuum (ρ < 1e-7 kg/m³, orbit, Moon)
  external gain is exactly 0.
- Spreading 1/r from 300 m (chase distance; full-throttle chase
  level 0.43 ≈ the old 0.44, continuity kept). Hearing cap 0.85 +
  compressor — standing 55 m from the pad no longer sums to 2.4×
  full scale.
- Air absorption: env fit 5 dB/km at 1 kHz ∝ f^1.3, as broadband
  loss at 250 Hz plus a lowpass ceiling (12 dB path loss point):
  cutoff 560 Hz near, 310 Hz at 11 km range, <200 Hz at 30 km.
- Propagation delay: parameter changes and event transients are
  retarded by range/c, c = √(γRT) per body gas (Earth 340 m/s SL,
  295 at tropopause; Mars 226, Titan 198, Venus 409, Moon none),
  divided by warp, queue coalesced (≤1 entry/50 ms, cap 900),
  flushed on viewpoint switch (switching ears is instant).
- Doppler: playbackRate × c/(c+rangeRate) for ground listeners
  (range rate from successive solver ranges), clamped 0.5–2;
  cabin/co-moving zero by construction.
- Cabin: structure-borne coupling 0.8× reference, density-free —
  crew hears MVac in orbit (0.126) and separation clunk at 70 km
  (0.45); ground hears that separation not at all (gain ~0).
- Aero roar ∝ √q, co-moving listeners only (ground does not hear
  the vehicle's airflow): cabin max-Q (q=30 kPa) 0.30, chase 0.15;
  this is also the reentry channel, replacing the visual glow proxy.
- Warp: rate √warp capped 2 (slow motion pitches down), gain
  √(2/warp) above 2×; event gain falls as warpGain². At 10,000×
  rumble gain 0.006 and thumps are inaudible — no machine-gun.
  Paused = silent.
- Events now physics-gated transients: liftoff, MECO/centre-MECO,
  SECO, sep/centre/side separation, dragonsep, boostback/entry/
  landing relights, touchdown, impact, drogue, main, parachute
  failure, thermal breakup, splashdown (first contact), sonic boom
  (descending Mach-1 crossing of booster/capsule, ground ears only,
  delayed range/c; cone geometry not modelled — disclosed).
  Inaudible events (vacuum outside, 20 km away, 10,000×) spawn no
  voice. Max-Q gets no thump: the q channel peaks there instead.
- Controls/lifecycle: mute toggle kept; cockpit sound button wired
  to the same toggle; no volume slider (disclosed, unchanged).
  Engine created lazily on gesture (ignition, toggle, return start
  — return start now re-arms inside the click), resumes
  `suspended` and iOS `interrupted`, suspends on background,
  resumes on return if sound on and launching. Released (sources
  stopped, context closed) on mode exit and orbit handoff;
  suspend-only on mute/mission-done while return may follow.

Measured parameter cases (production functions, tests pin them):

| Case | engine | wind | cutoff | delay |
|---|---|---|---|---|
| Ground 55 m, liftoff F9 | 0.850 (cap) | 0 | 560 Hz | 0.16 s |
| Chase 300 m, liftoff | 0.428 | 0 | 560 Hz | 0.88 s |
| Cabin, liftoff | 0.352 | 0 | 560 Hz | 0.01 s |
| Ground, vehicle 11 km range | 0.002 | 0 | 310 Hz | 34.3 s |
| Chase max-Q 12 km, q 30 kPa | 0.213 | 0.149 | 560 Hz | 1.02 s |
| Cabin max-Q | 0.352 | 0.300 | 560 Hz | 0.01 s |
| Chase sep 70 km, MVac | 0.001 | 0 | 406 Hz | 1.02 s |
| Cabin S2 orbit 200 km | 0.126 | 0 | 406 Hz | 0.01 s |
| Chase S2 orbit (vacuum) | 0.000 | 0 | — | never |
| Ground touchdown, 355 m | 0.120 | 0 | 400 Hz | 1.04 s |
| Heavy chase pad, 27 engines | 0.741 | 0 | 560 Hz | 0.88 s |
| Chase pad at 10,000× | 0.006 | 0 | 560 Hz | ~0 |
| Surface external 300 m: Earth / Mars / Titan / Venus / Moon | 0.428 / 0.047 / 0.850 cap / 0.850 cap / 0 | | | |

## Residency / CPU

One shared 2 s mono buffer (0.37 MiB at 48 kHz) feeding both
channels; 8 persistent nodes (2 looped sources, 2 biquads, 2 gains,
master, compressor); ≤4 transient event voices, disconnected on
end; parameter queue ≤900 small entries. Nothing decoded, no files,
so no admission gate applies — creation is a 96k-sample fill on the
ignition gesture, never at page load, so Observation/entry carry
zero audio residency, and exit/handoff release it all. The module
itself (27 KB) is not in the entry shell either: it lazy-loads on
the first ignition/toggle/return gesture during the T−10 count
(every app.js read is guarded until it lands; load failure is
silence, never a blocked flight), which keeps the polish31
cold-entry budget green without raising it. Per-frame
cost is O(sources) arithmetic plus ≤1 queue scan; synthesis is
native Web Audio nodes, no per-sample JS. No quality cut anywhere;
visuals untouched.

## Honest limits / absent, disclosed not faked

- Headless only: timbre, loudness on the owner's phone, iOS context
  survival through a flight, and whether ground-delayed rumble
  *feels* right are device verdicts. Calibrations (reference level,
  cabin coupling, wind level, event peaks, hearing cap, density
  exponent ½, warp law) are named feel choices, not measured
  acoustics; √(thrust) and √(ρ) are scaling laws, not jet-noise
  certification. Crackle/shock-cell detail is not synthesised, and
  the panel copy no longer claims it.
- Single delay line: simultaneous sources (S2 + landing booster)
  sum gains but share the dominant source's delay/cutoff/Doppler.
  Ground listener anchored at the pad viewpoint + scene standoff;
  walking the surface scene does not convert to physical range
  beyond that. Return ground range is altitude (listener under the
  ground track approximation). Side-core q is not in the snapshot,
  so side cores contribute engine only, no aero roar. Earth
  temperature profile is ISA lapse/isothermal; other bodies use
  mean T. Boom cone geometry, refraction, ground reflection,
  humidity absorption variation: not modelled.
- Absent because physics does not model them: cabin fan/ECS
  ambient, switch/UI clicks, Observation/surface wind ambience
  (no live surface wind state), music, fairing separation (no such
  event in the solver), Dragon thruster audio in transfer/departure
  (external vacuum silence there is correct; cabin structure-borne
  during transfer burns is not wired — transfer has no cabin ear in
  this batch). Owner decisions untouched: Max-Q bucket, Dragon
  thruster visuals, V60 proportions, gzip, dead-asset deletion,
  entry-shell split.

## Tests

tests/audio.test.mjs (14 tests) executes production functions:
density/c per body vs production constants, vacuum external = 0 vs
cabin ≠ 0 (orbit and Moon), Mars/Titan/Venus density scaling,
inverse-square + absorption cutoff + delay vs distance, √(thrust)
tracking incl. Heavy/MVac/landing/summed sources, √q aero gating,
Doppler sign/clamp, warp gain/rate/delay incl. 10,000×, event
audibility/delay, boom detector hysteresis, engine against a fake
AudioContext (lazy start, retarded queue not applying early,
listener-switch flush, bounded voices, iOS interrupted resume,
queue cap, release closes and frees buffer), and production wiring
assertions. Full suite: 1492/1492 (1478 before, +14 audio).
