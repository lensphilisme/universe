# tools/fast — get smarter faster (local only, no push)

All tools are read-only w.r.t. `app.js` / `universe-guidance.js`. Cache lives in
`tools/fast/.cache/` (delete freely).

## 1. Fast deterministic tests — `fast-tests.mjs`
428 `tests/*.test.mjs`, sorted order, TZ=UTC, per-file timeout, parallel pool,
pass-cache keyed by sha256(test + every local file it references). Fails never cached.

```
node tools/fast/fast-tests.mjs --list
node tools/fast/fast-tests.mjs moon guidance            # regex OR subset
node tools/fast/fast-tests.mjs --suite moon --jobs 3    # suites: moon guidance earth perf separation vehicle sky audio
node tools/fast/fast-tests.mjs --changed-minutes 30     # only tests whose deps changed in 30 min
node tools/fast/fast-tests.mjs --jobs 3 --json /tmp/out.json --timeout 90
node tools/fast/fast-tests.mjs --force                  # ignore cache reads, rewrite cache
```
Default `--jobs 3`: this VM is ~1.5 shared CPU (nproc says 4) and memory-tight;
more jobs thrash. A cached pass means test + all referenced deps byte-identical —
it does NOT prove deps the test reads via computed paths (none found in the
`readFileSync(new URL('../x'))` style used here, but keep in mind).

## 2. Telemetry summarizer — `telemetry.mjs`
Parses browser `run.log` (POLL/SIG/MOON-DIST/CHECKPOINT/CENSUS/SHOT/FAULT) and
headless `diag*.log` (`d81.53 -> final fuel=.. avail=.. predCapAvail=..`, CAPTURE JSON).
Prints summary JSON, stage transitions, checkpoints, stuck runs (same phase+Moon km
>=120 s wall), faults. `avail-predCap` is avail minus predicted capture avail at that
row; after TEI the predCap value is stale, so it goes negative — read it pre-capture only.

```
node tools/fast/telemetry.mjs moon214-return/run.log
node tools/fast/telemetry.mjs moon218-tei/diag-m30-return-postfix2.log
node tools/fast/telemetry.mjs --diff old/run.log new/run.log   # stage-aligned deltas
node tools/fast/telemetry.mjs --json run.log | --csv run.log | --every 50 run.log
```

## 3. Contact sheet + pixel stats — `contact-sheet.py`
One labelled sheet for a folder of proof shots + per-image stats (lum mean/std,
%black, %grey, colours, sharpness). Flags BLANK / MOSTLY-BLACK / GREY? / SOFT are
heuristics to triage, not verdicts — space shots are legitimately mostly black.

```
python3 tools/fast/contact-sheet.py moon214-return --out /tmp/sheet.png --json /tmp/stats.json
python3 tools/fast/contact-sheet.py a.png b.png --cols 2 --thumb 480
```

## 4. Checkpoint / resume
- `guidance-checkpoint.mjs` — headless guidance state checkpoint/resume.
  `node tools/fast/guidance-checkpoint.mjs --selftest` proves trajectory-exact resume
  (p/v/elapsed/fuel/phase identical; only component `temperatureK` differs <=0.3 K,
  reported). Import `saveCheckpoint/loadCheckpoint/hashState` in diag scripts to skip
  re-flying phasing/transfer when iterating on capture/return. Checkpoint ~109 KB.
- `driver-checkpoint.mjs` — browser driver support: `STATE_EXPR` (full
  physicalTransferReport capture), `writeCheckpoint()` manifest, `passedMilestones()`
  so a re-run can warp/skip past finished stages, `RESUME_PROBE_EXPR`.
  HONEST LIMIT: live sim has no state setter today, so mid-flight browser resume is
  NOT possible without an app-side restore hook. Checkpoint files seed headless resume.

## 5. GPU / browser on this VM (measured 2026-12-25, no spend, nothing installed)
- No GPU: no `/dev/dri`, no `/dev/kvm`, no Vulkan ICD, DISPLAY unset. Mesa libs exist
  but no device to drive. 4 vCPU visible (~1.5 shared), 7.8 GiB RAM, usually near-full.
- Flight browser: `~/workspace/universe-local-proof/browsers/chrome-headless-shell/
  linux-159.0.8154.112/.../chrome-headless-shell` (Chrome for Testing 159).
  WebGL2 works ONLY with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`
  → `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)`.
  Default flags, `--use-angle=gl/gl-egl/vulkan`, `--use-gl=egl/desktop`, `--disable-gpu`
  all give NO WebGL context. So SwiftShader (CPU) is the only renderer; there is no
  llvmpipe/GPU flag path in this build.
- `/opt/meta-chromium/chrome` (158, "Muse Browser") refuses direct launch
  ("Hatch WebGL domain policy is required") — not a flight option.
- Playwright `~/.cache/ms-playwright/chromium_headless_shell-1161` is the same 158 build.
- Raster-thread/zero-copy flag variants showed no reliable gain on a small probe
  (noise-dominated); do not add them on faith. Real levers here: smaller viewport
  during coast (drivers already SHRINK 480x270), fewer census calls, checkpoint/skip,
  parallel+cache tests, headless guidance instead of browser for math questions.
- SwiftShader fps/memory numbers are NOT device proof (standing rule).
