# Performance handover — 2026-12-12 (takeover 2:30 AM EST)

State of play for the agent taking over the Universe performance work.
Everything below is labelled **measured**, **estimate**, or **unverified**.
Do not upgrade a label without new evidence.

## Branch / PR state

- Work branch: `performance/adaptive-runtime`, open as **PR #3 (draft)**,
  built on top of **PR #2 (weather, also unmerged)**.
- `main` is unchanged at `60f9f8a`. Nothing in this work is live.
- **NOT merged, on purpose.** Merging to `main` deploys to production via
  Vercel auto-deploy. The merge is the user's decision, not an agent's.
- Local clone HEAD at handover: `c4d14c6` plus this batch (batch 12,
  uncommitted at time of writing: `transmissionGate` in `UniverseStatus()`
  + this doc). Local SHAs differ from remote SHAs because batches were
  snapshot-pushed; the remote list below is authoritative for the branch.
- Merge order when the user says go: **PR #2 first, then PR #3**, and
  verify on a real device before and after the merge (see Remaining).

### Batches 1–12 (remote SHAs on `performance/adaptive-runtime`)

| # | Remote SHA | What |
|---|-----------|------|
| 1 | `93981aa` | 4K texture tiers |
| 2 | `3e3b34c` | Governor wiring |
| 3 | `330ca53` | Pad instancing |
| 4 | `6deed8f` | Ephemeris deferral |
| 5 | `3195eb3` | Fire / Merlin / batching |
| 6 | `1b1de1e` | Tiles / grass / merge |
| 7 | `2a23b72` | Texture deferral / scripts |
| 8 | `0283734` | PWA / deploy / gfx |
| 9 | `0ce9b9a` | Governor refinements + gzip generator |
| 10 | `07acf6b` | Status stats (`padBatchStats`/`vehicleBatch` in `UniverseStatus()`) |
| 11 | `7daffbc` | Transmission gate (water) |
| 12 | — (this batch) | `transmissionGate` exposed in `UniverseStatus()` + this handover doc |

## Re-audit verdicts (other AI's earlier claims)

The other AI's pre-handover report claimed ephemeris deferral, picker
trim, compression, and a device benchmark. **Re-audit finding: none of
those were in the committed branch** at the time. They have since been
implemented and/or measured by Muse in batches 1–11 above:

- Ephemeris deferral: implemented (batch 4), **verified live** (deferred
  load observed in the running app, not just in source).
- Compression: **measured** 210.53 MiB → 156.27 MiB for the launch
  payload. Generator is `tools/make-gzip-transport.mjs` and is ready to
  run, but the generated `.gz` binaries **still need a real git commit** —
  the snapshot-push path used for these batches is UTF-8 text only and
  cannot carry binaries.
- Picker trim / benchmark: superseded by the status-stats exposure
  (batch 10) and `UniverseMeasureFPS`; see Remaining for the device run
  that still has not happened.

## Measured results (structural counts, NOT fps)

All render counts below were taken under **SwiftShader (software
rendering)**. They are structural — draw calls and triangles submitted —
and say nothing about frame rate on real hardware. **Phone fps is
unmeasured** (see Remaining).

- Settled pad scene, before the transmission gate: **1,347–1,380 draw
  calls / 9.23–9.26M triangles** (measured range across runs).
- Settled pad scene, after the transmission gate (batch 11): **724 draw
  calls / 4,734,111 triangles** — roughly −47% calls / −49% triangles
  (measured). The gate stops the water transmission pass from
  resubmitting the whole scene when the governor disallows it.
- `padBatchStats` live: **536 draw calls saved** (fence 302 / tree 207 /
  other 27), against an offline **estimate** of 539. The estimate was
  close; the live number is the one to quote.
- Vehicle batching A/B/A: **5,645 → 2,685 draw calls** with identical
  triangle counts (measured); `savedDraws` 1,480, scoped
  `per-opaque-pass` (the label matters — it is not a whole-frame saving).
- Ephemeris deferral: **verified live**.
- Earth 4K tier: selected under the governor limit in the live run
  (measured selection, not a quality judgement).

## Tests

- **855+ tests passing** at handover (855/855 before batch 12).
- Run: `node --test tests/*.test.mjs`
- Keep the suite all-pass before every push; add a test with every
  behavioural change.

## Remaining / not done

1. **Phone fps: UNMEASURED.** Needs a real device run:
   `UniverseMeasureFPS(300)` plus `UniverseStatus()` captured per phase
   (pad settled, ascent, orbit, landing). Until then, no fps claim of
   any kind — SwiftShader numbers above are not a substitute.
2. **Pad triangles still over phone budget.** 4.73M triangles at the low
   tier vs a ~1.5M phone budget. This is full-quality vehicle + pad
   geometry, which the user requires for the spacecraft. Next levers, in
   rough order:
   - Tree/dressing triangle LOD at mid distance.
   - GPU candidates (need user approval + visual QA before shipping).
   - KTX2 for detail maps (currently zero KTX2; large maps are the
     memory problem).
   - Commit the `.gz` transport binaries (real git commit, not snapshot
     push) to bank the measured 210.53 → 156.27 MiB saving.
3. **WebGPU parity / default**: not done. WebGL is the proven path;
   WebGPU needs a parity pass before it can be the default.
4. **Visual QA list** (none of these has had a signed-off visual check):
   grass banding, ring boundary, cloud swap, tile pop, water alpha
   fallback, smoke density, shadow 1024 acne, bottom-view Merlin bay,
   LUNX livery under batching.
5. **Coordinate-first deploy trim**: ~391 MiB of QA tiers (**estimate**)
   could come out of the deploy if trimmed coordinate-first; not done.
6. **Deletions cannot snapshot-push.** `universe-falcon-tex.js` (and any
   other file slated for deletion) needs a real git commit to remove.
7. **Merge**: PR #2, then PR #3, only on the user's word; device-verify
   before and after.

## Standing rules (recap)

- **Fetch latest `main` immediately before starting work and immediately
  before pushing.** The other AI pushes several commits a minute when
  active; the local clone goes stale fast. Never overwrite the other
  AI's work; keep changes in small batches; don't edit blind via API.
- **No merge to `main` without the user's word** — merge = Vercel
  production deploy.
- **Realism standard, every object, proactively**: one real texture per
  body everywhere (globe is the benchmark), real terrain from the data
  files, true angular sizes/distances, no labels/markers/panels
  obstructing the sim, no fake substitutes or fake fallbacks of any
  kind, no auto-land ever. Satellites/ISS stay deleted as 3D objects
  (position/path data may remain).
- **Spacecraft always full quality** (Falcon booster + crewed second
  stage/Dragon, 4K); LOD applies to everything else and changes detail
  only — never distances, positions, or physics; no visible pop-in of
  different terrain.
- **Flight/HUD rules**: no refusal (warn, never block; physics decides,
  including failure), brief 2–3 s cue prompts at critical moments, full
  user control before and during flight, transparent HUD in a collapsed
  bubble, vertical data lines, no stage names, each action pops up once
  for 2 s.
- **Verification honesty**: claim only what was checked live, item by
  item, on mobile and desktop; screenshots whenever available; state up
  front whether a capture is stills or true video; never present
  source-only checks or SwiftShader counts as device proof; no invented
  ETAs.
- **Pace**: keep working while the user is away — don't stop to ask what
  his direction already answered — but report progress and stuck runs
  promptly, in parallel. Do only the scope asked; don't add slow
  live-drive verification he didn't ask for. Stop immediately and
  completely when told to stop.
- **Falcon rule**: the Falcon fix must be self-tested before the Universe
  preview link is updated; the link stays as-is until the flight test
  passes. After every other build, update the preview link without
  being asked.
