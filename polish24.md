# Polish24 — frame-loop waste audit (local only, no push)

Base: `fix/takeover-polish` @ d8cc644 (polish23), suite 1385/1385 before.
Mandate honoured: no quality cut — same passes, same textures/tiers,
same physics/guidance, same admission sequencing (polish23 holds
untouched). Only redundant work removed; every fix is exact-equivalence
(same values for same inputs), pinned by `tests/polish24-frame-loop.test.mjs`
and by identical microbenchmark sinks before/after.

## Method

Production functions extracted from app.js / universe-ephemeris.js and
executed in a vm against the real bundled SPICE + legacy caches, clock
advancing 16.7 ms per iteration (1x), realistic body counts (13
planets/dwarfs, 24 moons, Halley). Numbers are µs per frame-bundle on
this VM (shared CPU; phone will differ — see Limits). A first bench
that reused one epoch flattered the centre-offset memo and was thrown
out; all numbers below advance time.

## Audit — ranked by measured cost

| # | Per-frame path | Before | Finding |
|---|---|---:|---|
| 1 | updatePositions ephemeris (13 keplerPos + 24 moonOffsetKm + Halley) | 620 µs | Planet centre correction re-solves every moon of Mars/Jupiter/Saturn/Uranus/Neptune/Pluto (22 moons), then moonOffsetKm solves the same 24 moons again at the same epoch. Each legacy-moon interpolation runs **two** universal-variable Kepler arcs (full-row + partial); the full-row arc depends only on the row pair, so at 1x it was re-solved ~200k times per 1 h row. Cache-hit moons (305 µs) were *slower* than cache-miss ECC fallback (165 µs). |
| 2 | Destination loop bodyPositionKm x37 | 694 µs | Same bodies solved a third time in the same frame; each moon also re-solved its parent planet, and `moonRecs.find(x=>x.mn.n.toLowerCase()===id)` allocated ~300 strings/frame. Combined observatory+destination frame: **1084 µs** of ephemeris alone. |
| 3 | Spin bundle x37 (poleAtDeg 121 + primeMeridianDeg 94 + spinBasisQuat ~168) | 358 µs | Real series trig; no exact-equivalence cut found (see Not touched). |
| 4 | Cache-miss ephemeris (warped outside cache window, or before caches land) | keplerPos x13 = 625 µs, moons 165 µs | VSOP87 HelioVector x8 dominates. Exact-epoch memo cannot help an advancing clock; quantising epochs would change positions — skipped, disclosed. |
| 5 | renderDestinationFrame | report() x2–3/frame | `UniverseRuntime.report()` built a nested quality/governor/device/cache graph just to read `.mobile` — the exact waste polish5 removed from the surface path, still present here. Plus Object.keys+Set+spread body list, `['earth','moon','mars'].includes()` array allocs, `getSize(new Vector2)` per frame. |
| 6 | applyTrueScaleSim | 37-body children walk + uniform writes/frame | Atmosphere-shell state depends only on sim on/off + child census; re-applied every frame. |
| 7 | Small churn | — | numDiamKm regex parse x13 (7.7 µs); simTrueScaleActive()/skyBorrowedHas()/ttMinusClockSec(d) re-evaluated per body; syncClockProfile classList read+toggle/frame; `getElementById('travelOv')`/frame; updateLaunch setT object-literal map x8/frame; updateSiteTags map/join/frame; dirYP Vector3 alloc per sky body/frame; surfHeight DEM sampled twice when walker still; rawHeight sample(d) twice (3x with detail survey); ISM 420 points rewritten + buffer re-uploaded every frame even paused. |
| 8 | Verified already good | — | Recorder frame() O(1) ring (polish5); shadow maps: none on phone (small-screen return in cinematic live()), desktop cadence-gated (createShadowCadence); surface passes pruned + one matrix update for 3 passes; vehicle LOD prepare throttled (300 ms/pose); terrain tiles update throttled 350 ms; destination sub-pixel cull fires (`angle<.00013` skip, target exempt); observatory frustum culling is three's per-object test; HUD/label DOM writes change-gated (quantised transform/opacity, textContent compare); telemetry/clock UI at 4 Hz; launch surfaceOnly parks observatory positions at 2 Hz; governor frame/raf and effects() negligible (0.04 µs x2). |

## Fixes (before → after, same bench, identical sinks)

1. **Ephemeris exact-epoch memo** (`interpMemo`, single entry per key):
   repeat solves at the identical ms return the identical state.
   Generation counter bumps on every cache landing/pin/release, so a
   memo can never serve a pre-load or pre-pin source; nulls never
   memoised. **Full-row arc cache** per (key, row, generation).
   Position-only `get()` no longer builds velocity arrays; map/closure
   churn in interp/hermite/centre-offset replaced with explicit arrays
   (same arithmetic order); Stumpff closures hoisted.
   - keplerPos x13: 321 → 195 µs; moonOffsetKm x24: 305 → 152 µs
   - updatePositions ephemeris total: **620 → 220 µs (−65%)**
   - bodyPositionKm x37 standalone: 694 → 300 µs
   - **Combined frame (observatory + destination, same epoch):
     1084 → 366 µs (−66%); with spin bundle 1424 → 725 µs (−49%)**
   - get('io') same-epoch repeat x2: 26.4 → 7.4 µs (second is a hit)
   - get('spice-jupiter') centre-corrected: 65.7 → 33.5 µs
2. **moonRecById map** (rebuilt only when moonRecs length changes) for
   bodyPositionKm/moonDistKm/canonicalBodyOrientation; moonOffsetKm
   uses `mr.id`, explicit finite check + copy instead of
   `every`/`Array.from`. Shape bench: find+toLowerCase x24 5.8 → 1.8 µs.
3. **Hoists in updatePositions**: sim flag, ttSec (passed into
   poleAtDeg/primeMeridianDeg as optional arg, identical values),
   borrowed flag once per body, `Math.hypot` without spread,
   `BODIES[mr.id]`. **numDiamKm cached** on the element: 7.7 → 0.4 µs.
4. **Destination frame**: `.mobile` read once (report() x3 0.51 µs →
   mobile x3 0.03 µs, and no object-graph churn); body-id list cached
   per target; includes() → equality; getSize/lookAt temps; sun-altitude
   dot without a Vector3 alloc.
5. **Atmosphere-shell walk gated** on (sim, body counts, child census);
   cheap visibility writes stay per-frame because applySettings also
   writes orbit-line visibility. Plain loops replace forEach closures.
   updateLayerFades hoists simTrueScaleActive().
6. **DOM/churn**: syncClockProfile class toggle only on profile flip;
   travelOv element cached; LAUNCH_TELEMETRY_KEYS hoisted;
   updateSiteTags off-key built by loop; dirYPTemp for sky re-anchor
   (setSun copies, position.copy copies — temp never retained);
   surfHeight reuse when walker unmoved; rawHeight single sample;
   ISM rewrite skipped when drift unchanged (paused).

## Deliberately not touched, and why

- **Spin bundle (358 µs/frame)**: pole/prime-meridian series and the
  basis quaternion are real maths. Skipping sub-pixel bodies' spin or
  quantising epochs would change drawn faces (borrowed sky, follow,
  rovers read the same quaternions) — visual risk, skipped. A direct
  quaternion-from-basis formula changes floating-point order, so it
  cannot be proven bit-identical headless. This is the next lever if
  the owner accepts a tolerance proof instead of exact equivalence.
- **Cache-miss VSOP87 (625 µs)**: only an epoch-quantised cache cuts
  it, which moves planets. Skipped.
- **setSkyOpacity unchanged-guard**: destination code writes child
  opacities after calling it (`=0.003*…`, `*=.008`), so skipping a
  same-value call would change the base those writes apply to. Unsafe.
- **ISM/belt/Oort point visibility in observatory**: hiding them by
  mode/zoom is a visual change. Only the paused rewrite was removed.
- **Fragment/GPU cost**: not measurable headless; polish5 already took
  the atmosphere/vehicle ALU cuts. No resolution/texture/tier change.
- Physics, guidance, admission sequencing (polish23), textures: untouched.

## Limits

Headless CPU numbers on this VM do not prove iPhone fps or survival;
the phone's per-frame cost also includes GPU submit/fragment work this
audit cannot measure. What is proven: identical outputs (test pins +
identical bench sinks) for ~0.72 ms/frame less CPU work in the
combined observatory+destination path on this VM, and proportionally
less churn (allocations) everywhere else. Device verdict remains the
owner's retest.

Full suite: **1395/1395** (`node --test tests/*.test.mjs`, exit 0;
1385 before + 10 new polish24 pins; source-pin spellings updated in
sky-texture/polish11/12/13/14/15/16/catalogue-textures for the hoisted
guards and ttSec pass-down, semantics unchanged).
