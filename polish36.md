# polish36 — cold-entry / loading audit (local only, no push)

Base: `fix/takeover-polish` @ 0d9ede3 (polish35), suite 1492/1492.
Headless proof only: byte/request accounting from the served tree,
production entry/gate/progress wiring executed in Node with failure
injection. Nothing here proves load time, fps, or survival on the
owner's phone. Owner decisions untouched: entry-shell split (evidence
below, not taken), gzip, dead-asset deletion, Max-Q, Dragon thruster
visuals, V60 proportions. No quality cut anywhere.

## Route table (cold, uncompressed wire bytes; gzip column is what a
compressing host would send — GitHub Pages does, raw file serving does not)

| Route | Bytes before interactive | Requests | Notes |
|---|---|---|---|
| Picker interactive | 4,618,457 (index 44,379 + 67 unique shell refs 4,574,078) | 68 shell + 1 build-stamp check + fonts (non-blocking) | 60 sync scripts + 2 deferred + app.js dynamic; 2 render-blocking CSS (105,465 B); preloads: style.css, three.min.js, app.js. Gzip shell ≈1.59 MB |
| Picker, boot-eager behind it | +4,860,540 (stars.json 330,267 + Milky Way sky 4,530,273) +2,708,170 upfront Sun/Earth/Moon/clouds/night/ring maps | sequential boot chain (polish23) | both modes draw this sky; texture queue gated until choice |
| Observation first frame | ≈12.19 MB shell+boot+upfront, then planet base maps idle-fill one at a time (polish31) + ephemeris/SPICE 26.85 MB sequential behind | — | calculated ephemeris until caches land |
| Simulation pad | shell + terrain DEM 50,503 + models 210.5 MiB verified parts (launchpad 46.9 + site 23.1 + booster 65.8 + upper 74.8) + road/site/regional (polish31) | parts are chunked, 1 worker on memory-constrained devices, 60 s/part bound, 3 attempts | warm cache: verified chunks read locally, 0 network bytes for those parts |

Slow-network byte accounting (raw / gzip shell): picker at
0.4 Mbps ≈92 s / 32 s; 1.6 Mbps ≈23 s / 8 s; 10 Mbps ≈3.7 s / 1.3 s.
Simulation cold models at 10 Mbps ≈168 s raw — the gate is a
minutes-long screen on a slow first load, which is why its escape
and progress truth matter (below).

Shell composition (top): app.js 1,065,251; three.min.js 865,452;
universe-falcon.js 208,852; apple-touch-icon 193,355 (not fetched by
the page itself); lunx-model 148,445; physics 132,171; astronomy
116,461. JS total 4,276,940 B across 63 files, all parsed before the
picker buttons work — Simulation-only and Observation-only modules
alike. That is the entry-shell split evidence: the monolith
references both modes' globals at eval time, so splitting needs the
loader redesign the owner has not decided. Within the current
architecture only 2 scripts are deferred (return-preview, cinematic,
both guarded-read) and audio is lazy (polish35); everything else is
eval-order load-bearing. Parse-only compile of the shell JS measured
on this host is a lower bound only (V8 preparsing); execution +
scene construction before first frame is the real cost and is not
honestly measurable headless — no number claimed.

Warm cache: HTML/JS/CSS `no-cache` revalidate (vercel.json) or
heuristic cache (GitHub Pages) with `?v=<stamp>` URLs; assets
immutable-cached where headers exist; verified model chunks in
CacheStorage/IndexedDB keyed by SHA-256. Stale stamp: build check
fetches index no-store, reloads once per stamp (now loop-safe, below).

## Progress truth (before → after)

Before: (1) entry ring animated independently of loading — owner
design says it rises with real measured progress; it did not.
(2) Picker pills were visible but dead until app.js finished
evaluating; an early tap was silently lost. (3) Gate ring reset per
assembly: launchpad bytes 0→100%, then partitioned 0→100%, then
assemblies 3/3 = 100% before flight systems and first frame —
non-monotonic, and 100% displayed while not interactive.
(4) "Preparing launchpad" matched the /preparing/ stage rule →
stage 6, then fell back to tower = 3.

After: entry watchdog (inline in `<head>`, before every shell
resource) counts real load/error events of the 68 declared shell
resources (denominator test-pinned against index.html); the hero
ring rises with that measured fraction and the status line reads
"Loading Universe — N of 68 resources…". Fraction caps at 99 until
handlers are bound (`ready()`), then 100 and the status clears.
Gate ring peak-holds within a gate session, caps at 99 until the
gate opens, stages never walk backwards, stage rules fixed; exact
verified-byte and assembly counts beside the ring are unchanged.

## Gate / overlay state map (every full-screen state + escape)

| State | Escape before | Escape now |
|---|---|---|
| appLoading veil (z100, under picker) | none; removed only at end of app.js eval | watchdog status + Reload/Keep-waiting on failure/stall; veil removal unchanged |
| Entry picker, shell loading | pills dead, no message | pending-choice recording (tap honoured on ready, selected state shown), measured status, failure/stall escapes |
| Launch gate `loading` | **no button at all** — trapped for the whole cold load | "Cancel — back to entry" → picker, generation-guarded, verified chunks stay cached |
| Launch gate `error` | Retry + Back (Back in Simulation re-entered the pad, restarting the load) | Retry + "Back to entry" (honest) |
| Launch gate `streaming` (mid-flight restore) | Return to flight + Retry restore (already correct) | unchanged |
| Travel overlay / destination picker | cancel / close buttons | unchanged |
| Context lost | banner + restart button (WebGPU) / load-issue (WebGL) | unchanged |
| Stamp mismatch reload | once per stamp **if** sessionStorage persisted | URL `?build=` param is a storage-free guard; at most one reload, period |
| Module-import recovery reload | once **if** sessionStorage persisted | recovery URL (`fresh`+`resume`) counts as attempted; no loop with storage unavailable/full |

Restore of a previous session: by design there is none — picker on
every entry, choice remembered nowhere. The only resume paths are
the two one-shot reloads above (`resume=simulation`) and the startup
journal (interrupted-decode detection), all now loop-bounded.
Mid-flight/destination/surface state is not restored across a tab
kill; that remains a product decision, not changed here.

## Failure matrix (injected headlessly where marked *)

| Failure | Before | Now |
|---|---|---|
| Shell script/CSS 404 * | dead pills, silent | named file in status + Reload/Keep-waiting; if app still starts, message clears |
| Script throw before ready * | dead pills, silent | error message surfaced + escapes |
| app.js fetch fails | dead pills, silent | bootstrap `onerror` → watchdog failure message |
| WebGL context creation fails | app.js eval dies, dead pills | honest "WebGL could not start…" + Reload escape |
| WebGPU import/init hangs (opt-in) | picker dead forever | 15 s deadline → WebGL app starts; late success ignored |
| Stalled connection (no resource progress) | indefinite ring | 20 s stall message + Reload/Keep-waiting |
| Terrain DEM 404 / bad JSON * | gate error + retry (already) | same, plus 60 s fetch bound (was unbounded — gate could hang forever) |
| Model part 404/truncated/hash | retry ×3, verified-only, gate error | unchanged (asset-retry tests) |
| Storage unavailable/full * | stamp + module reload loops possible | URL-param guards; settings/journal writes already try/caught; asset cache deadlines already bounded |
| Ephemeris/SPICE JSON failure | calculated ephemeris + load issue | unchanged |

## Entry sequencing fix (polish23 rule at the entry peak)

Choosing Simulation started three heavy loads in the same moment:
terrain + 210 MiB model parts, the 25.6 MiB ephemeris/SPICE caches,
and the 1.58 MB Phobos shape. Ephemeris + Phobos now start when the
launch gate first reports ready (pad interactive, before ignition
can pin an ephemeris source). Observation/QA unchanged. Same data,
sequenced — no quality cut.

Program compile before interactive: observatory first frame compiles
the visible scene's programs (count is device/scene dependent, not
claimed); launch warmup remains one-per-pump after gate-ready,
staged after first frame (polish23), unchanged.

## Tests

New `tests/polish36-entry.test.mjs` (14): watchdog denominator pin,
measured fraction/cap, 404 + throw injection, pending choice, stall
bound, gate-ring monotonicity across assembly resets, stage mapping,
gate escape/generation pins, entry sequencing pins, stamp decider,
module-recovery loop guard with throwing storage, terrain
404/bad-JSON/retry injection, shell byte budget. Updated pins:
pwa-deploy bootstrap form, seco-continuity exitLaunch caller count
(gate cancel is a fifth explicit user exit).

Full suite: 1506/1506 (1492 base + 14 new). Shell budget guard raised 4.4 → 4.42 MiB for the watchdog spend (documented in the test), after trimming added comments; the guard still catches silent growth.

## Honest limits

- Headless only: no device load time, fps, memory survival, or
  visual verdict. The watchdog adds ~3.9 KB inline to index.html
  (render-blocking, before first paint of the picker) — measured
  shell total above includes it.
- Watchdog fraction counts resources, not bytes: app.js+three are
  42% of shell bytes but 2 of 68 counts, so the ring rises faster
  than byte progress early. The status line says "resources", never
  bytes or percent — honest, but coarse. Byte-true entry progress
  needs the shell split / a manifest with sizes (owner decision).
- Cancel-to-entry does not abort in-flight model downloads; they
  finish into the verified cache in the background (bounded by the
  existing per-part timeouts) and re-entry resumes from cache.
- First-frame program-compile count and app.js eval time on the
  owner's phone remain unmeasured here.
