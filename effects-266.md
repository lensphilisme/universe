# Live effects 266

The Simulation renderer uses the existing physics models and nozzle transforms. No downloaded footage, audio loops or timeline drives these effects.

* universe-flame.js uses stage, engines, activeNozzleIds, throttle (0–1), altitudeM, speedRelMps and windEastMps. The ray integrator advects two scales of shear at different rates. Compression fronts follow shock strength and spacing in metres. Rarefaction reduces entrainment. The extra noise lookup is arithmetic, with no new textures or passes.
* lunx-launch.js samples the existing fluid grid for plume lighting and smoke extinction. power modulates curl amplitude. universe-plumes.js shades independently commanded ports with seeded streaks. The exhaust axis is local to each nozzle.
* universe-return-visual.js uses the existing thermal strength, enthalpy and damage uniforms for radiating wake filaments. Fragment integration and ablation emission remain in the flight model.
* universe-recovery.js projects local wind (east/north m/s) across each canopy and changes fabric tilt and crease phase with opening fraction. Existing flight drag, contact speed, waves and line slack still drive deployment and water contact.
* universe-audio.js uses the dominant arriving source's occlusion (0–1), filter cutoff (Hz) and playback rate for crackle. Airborne gain follows density. Cabin events retain their separate path.

Run node --test tests/live-effects.test.mjs tests/audio*.test.mjs tests/deep-local-160-plume-family.test.mjs tests/polish29-vehicle-plume.test.mjs tests/falcon-recovery.test.mjs

Isolated WebGL model fixtures exercise the effects with supplied flight states. They do not benchmark the complete app. No mobile frame-rate or residency guarantee.
