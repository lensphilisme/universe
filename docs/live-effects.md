# Live flight effects

The flight solver owns thrust, propellant, failures, drag, canopy deployment and contact. The renderers consume snapshots. A plume cannot command a burn. No effect needs a movie, recorded audio, bloom pass or extra full-screen target.

## Flight inputs

| Source | Input and units | Response |
| --- | --- | --- |
| UniverseFlame.flameProfile | stage s1 or s2, throttle 0–1, engines, activeNozzleIds (zero-based), enginePlumes, altitudeM, speedRelMps, windEastMps, windNorthMps | One ray-integrated jet per active exit. Each core has its own group. Chamber and ambient pressure set expansion and shock contrast. The projected size controls sampling. |
| UniverseFlame.updatePlume | plume group, profile, flight seconds | Applies spool, ignition fill, nozzle direction, shear, ground clipping and optical depth. The visible limit is an empirical mixing envelope. |
| Lunx.update | launch state, core thrust, altitude, weather | Deck lighting, smoke advection, steam and dust. The volume and analytical smoke paths avoid double coverage. |
| UniverseDraco.allocate and attach | port index, actualThrustN, plume, damage, shutdown, detached, destroyed | Blue-white gas at the port exit. The allocator restricts SuperDraco to abort. Vents use a separate neutral gas response. |
| UniverseReturnVisual.set | t in seconds, entryAero or densityKgM3, speedRel, qPa, heatWm2, aoaDeg, shieldRemaining 0–1, trunkJettisoned | Integrates a turbulent optical layer around the shield. Wake length follows the aero model. Shield condition affects the layer and particle rate. |
| Debris | position and debris.fragments[].positionM in the same frame, velocityMps, phase, glow | Converts relative displacements into capsule coordinates. Fragment wakes point against velocity. Burned fragments disappear. Impact scatter without solver bodies uses a bounded ballistic approximation. |
| UniverseRecovery.create(...).update | phase, canopy.inflation, canopy.pressureFactor, qPa, t, weather, waterContact, impactVerticalMps, contactAgeS, massKg, waterMotion | Reuses buffers for two drogues or four mains, suspension lines, a local wave patch and up to 1,152 spray particles. Failed canopies lose lift in the solver. The visual rig sets line sag and wrinkles. Pass null on reset. |
| UniverseAudio.engineParams | listener, warp, pan, sources with body, thrustN, altM, listenerAltM, distanceM, rangeRateMs, qPa, heatWm2, occlusion and water | Spatial filtered rumble, wind, crackle, heat and water. The flight adapter samples at up to 20 Hz. Web Audio interpolates gains, delays and filter settings. |

## Audio and limits

Audio starts on a user gesture. Three four-second mono synthesis buffers occupy 2,116,800 bytes at 44.1 kHz. Heat and water reuse the wind buffer. A compressor and soft ceiling control peaks. Transient voices respond to separation, engine commands, entry and contact events. Alarms require a cabin listener and a fault. A ground listener hears a boom on a signed Mach cone crossing. The approximation uses trajectory samples, cross-range and local sound speed. Occlusion approximates hull shadow from the engine axis. It does not trace acoustic paths through buildings.

These are real-time approximations. The gas model does not resolve combustion chemistry. Canopy shape follows inflation and aerodynamic load using a reduced-order mesh. The ocean patch represents local splash and swell. For performance checks, separate renderer object counts, app residency estimates and actual process memory. The latter includes browser allocations and driver overhead. Do not add backing-store counters to the app estimate without identifying shared buffers.

## Reproduction

Run from the repository root with Node and a browser supporting WebGL2.

```sh
node tools/build-entries.mjs
node --test tests/live-effects.test.mjs tests/audio*.test.mjs tests/entry-debris.test.mjs tests/entry22*.test.mjs tests/return-visual.test.mjs tests/smoke-water.test.mjs
python3 -m http.server 18465 --bind 127.0.0.1
```

Open simulation.html, enable sound and choose a vehicle. Check the recorder at the pad, terminal count and liftoff. Read window.__UniverseActiveJets and window.__censusForce194() in the browser console. Verify a cold pad, 9 or 27 active nozzles under full first-stage operation, then the MVac and the separately commanded recovery engines. Compare ground, external and cabin listeners in atmosphere and vacuum. Verify both dry contact and splash. Rewind and repeat to check stale jet state, event retriggers and resource growth.

For a controlled thermal sample, use 58,500 m, 7,550 m/s, density 0.00045 kg/m³, dynamic pressure 13,100 Pa, heating 1.6 MW/m² and 64% shield remaining. For the fragment regression, initialize UniversePhysics.breakupDebris with 9,500 kg at 64 km and 7,300 m/s. Advance in 0.05 s increments with Earth gravity and atmospheric rotation. Compare relative positions at 0.2 and 0.6 seconds. These are isolated effects checks, separate from mission validation.
