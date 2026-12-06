# LUNX launch assets and renderer

The existing Universe source is preserved. The original V60 is 348,943,524 bytes with 42 animation clips, SHA-256 46bfa74f65fecb80efd3ec90ede4f8d4b71f4d74826b0cf8d7329e74483213bc. It exceeds the 100 MB GitHub ordinary file limit. The lossless packer splits it into 40 MiB chunks and writes a verified manifest. All animation data is preserved. To publish from an authenticated local clone:

```sh
python3 tools/pack-glb.py falcon-v60 /path/to/falcon9_v60_visual.glb
git add assets/models/falcon-v60
git commit -m "Publish original LUNX V60 with all animations"
git push origin main
```

The GitHub Actions import job downloads and validates the requested Muse launchpad, then commits parts to main. It may fail if the URL is private, expired or blocks runners. The job also accepts an optional direct HTTPS URL for the exact V60 binary. The browser automatically loads published assets on entering launch mode; the local GLB inputs remain available. The launchpad placement uses an initial 75m width assumption and aligns the top of its bounds with the existing pad deck; inspect in the browser before treating it as surveyed geometry. V60 clips are preserved but only selected mission clips are driven by the current flight timeline.

Native Three.js r180 WebGPURenderer is available with ?renderer=webgpu. It initializes a real WebGPU backend, uses TSL shells, sky and raymarched fluid material, and keeps the existing independent WGSL fluid computation. The existing WebGL renderer remains default until browser QA. CDN access required for native mode. GPU shader compilation, visuals, animation alignment and device performance have not been verified. Smoke is approximate visual fluid, not pressure-projected CFD. Telemetry is simulated.

## Direct asset release import
Publish the exact file named `falcon9_v60_visual.glb` as a release attachment with tag `lunx-v60`. The release event invokes the same lossless packer automatically. Do not substitute a reduced asset for the original. The launchpad width and elevation controls allow visual alignment before ignition. All 42 animation clips are available for isolated preview when the model is loaded; mission mode uses selected compatible clips and the original trajectory, not all overlapping montage animations simultaneously. A separate GitHub workflow vendors the pinned full Three.js build and add-ons locally.
