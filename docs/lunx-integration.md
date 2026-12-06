# LUNX launch integration

Use original index.html, open launch mode > Launch lab. WebGPU computes adjustable 3D density/heat/velocity domains, with GPU readback to the existing Three WebGL ray marcher. This is visual advection/diffusion with buoyancy, not pressure-projected CFD or a full Three WebGPU renderer. HTTPS or localhost required. Improved sprites remain the fallback. Grid changes reset the domains. No paid service required.

The V60 GLB (349 MB, 42 visual clips) is not bundled. Load it before ignition via the file control. The loader uses pinned Three GLTFLoader from esm.sh and requires network. The original model stays until a successful import. Access arm, grid fins and legs use imported animation clips; stage translation and rotation follow the original mission. Remaining clips and accurate cockpit placement need further integration. Telemetry is simulated, not a spacecraft feed. Browser visual QA, GPU and phone performance are unverified. Legacy universe.html remains unchanged.

The launch sky uses a shader with approximate Rayleigh/Mie phase functions and advected procedural clouds. The cockpit view has a separate HUD populated from the original simulated mission telemetry. Neither is validated as a physical atmosphere or real spacecraft cockpit. Imported V60 cabin geometry is not guaranteed to align with the approximate camera until browser visual QA.
