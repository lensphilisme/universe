# Deep-local-184 opaque membership — local only, nothing pushed

Stamp `2026-12-22-deep-local-184`.

## Audit synthesis
Camera T-10 centred (yaw≈-0.432 pitch≈0.328 padNDC≈[0,.28]); later yaw-2.155/pitch1.52/padNDC[-1.09,.4] is ascent zenith tracking, separate. No gradient painter can overpaint opaque in 183: shell mask4/dest0 hidden before surface, dome/lunxSky depthWrite false before opaque, clouds depth-tested far. Draws1803/tris4.788m submission≠coverage. Remaining fault: descendant assembly chain/opaque membership or batch/LOD substitution; roots-only ownership never forced booster/upper/tower/pad ancestors/descendants.

## Fix
- Ground pad window through T+10: walk lunxRoot/importedPad/falcon, force non-mesh ancestors visible; exterior opaque non-rigid-batched meshes visible, layer0, frustumCulled=false (cabin/interior/parachute/drogue excluded).
- Vehicle batch + vehicle LOD bypassed in ground pad window; originals submit.
- One sky owner: continuous shell present hides lunxSky+dome.
- Recorder pad184 nodes/forcedOpaque/sky/dome/clouds.

## Proof
Entries rebuilt stamp184. Targeted 166+176-184: 32/32 pass. Full suite not rerun. Headless only, no pixel capture. Not fixed until browser/owner pixels setup/T-10 pad/tower/Falcon/Dragon and liftoff vehicle+ground+plumes.
