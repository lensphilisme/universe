# Launch performance and device checks

## Default path

WebGL loads the original pad, site, booster and upper assemblies. The four
files contain 220,761,920 bytes. On a cold cache the new layout uses 40
distinct gzip objects totalling 117,930,905 bytes (112.47 MiB, down 46.58%).
These numbers cover assembly payloads only. They exclude HTTP headers, other
scene assets, cache hits and retries. Decoded size is unchanged.

Run `python3 tools/pack-launch.py` at the repository root to rebuild from the
original partitions. Serve .gz objects as opaque binary files without a
Content-Encoding header. Browser inflation is bounded. Each reconstructed part
must match its original size and SHA-256 before caching. Existing verified
caches remain usable. Unsupported decompression or corrupt downloads use the
original verified part.

Desktop Cinematic enables the extra refraction pass. All other presets and
phones use the existing transparent water. A previous low-quality benchmark
may already have had refraction off. Check the transmission status in each run.

Batching retains full geometry. The index simplifier handles distant opaque
tree and fence batches on the imported static pad with a projected error
estimate. It restores the full indices on approach, movement or high quality.
The estimate is a heuristic. Inspect transitions while moving the camera.

## Reproducible comparison

1. On a physical iPhone, open the normal URL cold, choose Observation, then
   Simulation. Repeat from warm cache. Record any tab restarts and the last
   startup stage. Repeat on Windows Chrome at 1366×768 using the original
   quality and camera settings.
2. Select the five-minute benchmark or use `UniverseMeasureFPS(300)` in
   the foreground. Save the result and `UniverseStatus()` per phase.
   Compare settled ground, Dragon, ascent, orbit and landing separately.
   Record median and p95 frame time, hitches, draw calls, triangles,
   effective pixel ratio, preset, camera and phase.
3. Inspect `queueStats`, `gpuQueueSkippedFrames` and `end.frameGate`.
   A fresh fence can be pending immediately after submission. Compare
   completions, outstanding age, consecutive skips and failures over time.
   Observed waits include polling and browser scheduling. Submission time
   measures CPU work. Neither is a hardware GPU timer.
4. Compare the base URL with one option at a time. Use `?sitektx=1` for
   seven same-source scenery maps, `?v60gpu=1` for the three GPU flight assemblies
   and `?renderer=webgpu` for native renderer testing. Check the reported
   backend and asset provenance. A fallback cannot establish parity.

The pad stays on its verified original files for all ordinary launches.
The four-package diagnostic retains the GPU pad for comparisons. On the
local legacy Chromium renderer, that pad exceeded the wide-view limit.
Using the original pad and complete ETC2 mip levels gave RGB RMSE 0.286
(wide), 0.862 (engine) and 0.711 (Dragon) at 640 × 380 against the
uncompressed controls. The hardware checks above remain necessary.

The optional packages match the assembled hashes checked in
[the main acceptance run](https://github.com/lensphilisme/universe/actions/runs/48945419463).
The two profiles use Chromium on a runner, including phone emulation.
Before promoting a default, review the LUNX livery, engine bay, glass and
water, grass, smoke, shadow edges, ring and cloud transitions, and tile
boundaries. Device stability, the 1.5M triangle target and WebGPU parity
remain open. No deployment trim is included.
