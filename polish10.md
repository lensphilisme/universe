# Polish10 — launch-vehicle/Dragon X depth precompile, painted sprites deleted, Haumea triaxial (local only, no push)

Base: `fix/takeover-polish` @ efd5820 (polish9), suite 1297/1297 before this batch.
Mandate honoured: no quality cut — same programs, same maps, same
marker/photo sizes, same shadow maps. Only WHEN depth/main programs
compile, what stands in for a galaxy with no bundled photo, and
Haumea's shape changed.

## Audit — the four assigned items

### 1. Launch-vehicle depth programs compiled at first shadow render
Polish9 precompiled the destination capsule's depth variants and
left the launch vehicle as an honest limit. Audit of the pad path:
`createEffectWarmup` queued ignition + separation MAIN programs only
(`renderer.compile` never builds the depth material
`WebGLShadowMap` renders casters with), so every launch-vehicle
depth variant compiled at its first shadow render — the gate frame
for visible casters on desktop (mobile pad shadows are governor-off
and `live()` returns early on small screens), separation/landing
for hidden legs/fins/interstage/MVac/trunk/parachute parts, the
vehicle-switch frame for Heavy side cores/cones/struts, and the
first shadow frame after a context restore or return-to-pad (the
force requeue carried main programs only). Pad cast flags are not
final either: the cinematic shadow classifier prunes sub-texel /
cabin / foliage / engine-internal casters and reclassifies live on
preset/shadow-size change, so collecting only current casters would
miss variants that start casting later.

Fix: one collector, `UniverseRuntime.shadowDepthProxies(THREE,
roots, shadowType, seen, opts)` (deduped by the exact polish9 depth
key, material/signature key cache so traversing the whole V60 is
not its own burst). Pad warmup collects the whole vehicle
(`castersOnly:false` — opaque non-casters included, transparent
non-casters skipped because they never cast), Heavy roots
needed-only (chosen at warmup creation, or enqueued on the Heavy
switch), queued after the ignition effects so their proven queue
position is unchanged, one per pump, sync under a 4×4 render
target (the shadow pass renders into an RT; a canvas compile builds
a different variant), retained in `effectWarmupObjects` so the
context-restore / return-to-pad force requeue recompiles depth too.
Warmup report gains `depthTotal`/`depthCompiled`; depth counts
toward warmup `complete`, so the capsule-preload proven window
waits for it — later duplicate parse, never a stacked one.

### 2. Dragon X (and generic lander) depth — never compiled at all
`prepareDragonX` loaded the model and nothing compiled it: main
finish/module programs AND shadow-depth variants first-compiled on
the first chase frame / first close shadow (`h<100 m`), stacked on
descent. The generic lander was worse: created synchronously inside
`renderDestinationFrame` on its first chase frame. (Dragon X plume
slices and lander exhaust correctly do not cast; module/exterior
casters are final, so casters-only collection mirrors the shadow
pass exactly.)

Fix: capsule compile generalised to
`compileVehicleForDestination(kind, getModel, shouldContinue)`
(capsule wrapper keeps its pad-idle/mobile gates, state and
`capsule-compile` recorder name; depth proxies/keys now shared
across destination vehicles, since capsule and Dragon X wear the
same V60 variants). Dragon X compiles staged (2/frame mobile)
heavy-window sequenced right after load and on re-prepare; the
lander is created + compiled at transfer command
(`ensureDestinationLander`, render-frame creation deleted). No
pad/mobile gate for these two: the load/command moment is the idle
window on every device, and if descent outruns the staged compile
the remaining programs compile at first use as before — never
worse. Recorder: `dragon-x-compile` / `lander-compile` with
`depthObjects`/`depthCompiled`.

### 3. Nebula/galaxy painted sprites
`galaxyTex` painted a three-arm spiral (660 ellipses) that stood in
for: every DEEP galaxy without a bundled photo (Triangulum, LMC,
SMC, Sombrero, Centaurus A…) permanently, every galaxy WITH a
photo during load and after a failed load, cosmic-web
clusters/filaments/walls (wrong morphology entirely — a cluster is
not a spiral galaxy), and the speculative multiverse bubble
centres. Invented structure presented as the object — the same fake
deleted for globes (2026-12-10), painted discs (polish4) and rings
(polish6). Separately, three decorative nebula glows (huge coloured
sprites at arbitrary positions, representing no object, with a
settings toggle) floated behind the observatory.

Fix: painter and glows deleted (toggle, saved setting, sim-hide,
freeze and diag references with them; `nebulaVisible:[]` kept in
the diag hook). Markers are the honest navigation glow (`dotTex`,
as nebulae/clusters' void already were) at the same scale until the
object's real telescope photo replaces it at the same 1.8× scale;
no photo bundled = disclosed stylised marker, as the panel already
said. Kept, disclosed: `dotTex` point-spread marker glow itself
(stars/OpenNGC points/markers), the Milky Way structural point disc
and cosmic-web filament points (labelled schematic maps, not
sprites claiming imagery), Sun glow sprite (observatory-only).

### 4. Haumea irregular shape — it was a sphere
Haumea rendered as a sphere of radius 816 km while its panel
described a rugby ball. Measured shape (Ortiz et al. 2017, Nature
550, 219–223; 2017 multi-chord stellar occultation + rotational
light curves): triaxial semi-axes a=1161, b=852, c=513 km,
volume-equivalent diameter 1595 km, ring radius 2287 km, width
70 km, opacity 0.5. Note the 1704×1138 km occultation limb is the
projected ellipse, not 2b×2c — c is 513, not 569.

Fix: `axesKm=[1161,852,513]` in the realism registry,
`radiusKm=797.5` (volume-equivalent; altitude/gravity reference,
gravity ≈0.42 m/s²), `equatorialRadiusKm=a` for near/far culling,
`polarRadiusKm=c`. Geometry scaled x=a, y=c (polar/spin axis,
3.915 h rotation already modelled), z=b in `buildBody` (and the
moon builder, same rule for every object) — the borrowed geometry
carries the shape into destination and surface sky unchanged.
Zoom/collision floor clears the long axis (`visRadiusFactor`
a/R=1.456). Clearance uses the triaxial surface radius along the
direction. The measured ring is now drawn (uniform annulus,
2287±35 km, opacity 0.5, equatorial plane — Uranus precedent, no
painted strip). Panel states 2,322 × 1,704 × 1,026 km (triaxial)
with the occultation source; uniform catalogue colour remains (no
resolved imagery exists anywhere).

## Fixes in this batch
1. `shadowDepthProxies` collector + warmup depth-under-RT (one per
   pump, exact depth key, force-requeue safe, `depthCompiled`).
2. Pad launch-vehicle depth in warmup (whole vehicle, Heavy
   needed-only + switch enqueue, retained for restore/return).
3. Dragon X + lander staged main+depth compile at load/command;
   lander creation moved out of the render frame.
4. `galaxyTex` painter + decorative nebula glows + toggle deleted;
   real photo or disclosed navigation marker.
5. Haumea triaxial ellipsoid + measured ring + triaxial clearance.

## Tests
- New `tests/polish10-depth-sprites-haumea.test.mjs` (6 tests):
  collector casters-only vs pad mode (dedup, transparent caster vs
  glass, session seen-set); warmup depth sync under RT with parallel
  compile available (never compileAsync, RT restored, force
  requeue); pad/Heavy wiring; Dragon X/lander compile wiring and no
  render-frame lander creation; painted sprites/toggle deleted with
  photo replacement intact; Haumea axes/volume/ring/clearance.
- Updated pins: `tests/polish9-…` capsule depth (shared collector /
  shared retained proxies), ring-factor pins in
  `tests/polish6-realism.test.mjs`, `tests/realism.test.mjs`,
  `tests/sim-view.test.mjs`, `tests/polish8-crash-fps.test.mjs`
  capsule-compile pin (generalised vehicle compile; Haumea ring
  branch added, Saturn/Uranus
  factors unchanged — same invariants, corrected form).
- Full suite: `node --test tests/*.test.mjs` = **1303/1303 pass**
  (1297 base + 6 new).

## Honest limits
- Headless only: no device fps, program-count or survival claimed.
  Proof on device = next log's warmup `depthCompiled`,
  `dragon-x-compile`/`lander-compile` `depthCompiled`, and
  destination-activation program deltas.
- Pad depth warmup runs after the first pad frame (warmup creation
  is staged after it), so visible-caster depth variants on desktop
  may still compile in that first shadow frame; what is now spread
  at pad idle is everything that first casts later (separation,
  landing, Heavy switch, preset reclassification, context restore,
  return-to-pad). Moving warmup creation before the first frame
  would stack it on the gate — not done.
- Warmup `complete` now includes depth entries, so capsule preload
  starts later in the proven window by the depth queue length
  (one per pump). Deliberate: survival first, same model/textures.
- Dragon X remains inactive in the descent UI (existing gate,
  untouched); its compile runs when the model is prepared through
  any route. Lander/Dragon X compile can be outrun by an immediate
  descent — remaining programs compile at first use, as before.
- Galaxies/clusters without a bundled photo are now plain marker
  glows — less pretty, honest. Bundling real photos for Triangulum,
  LMC/SMC, Sombrero, Centaurus A is the upgrade path, not paint.
- Haumea pole orientation/tilt is still unmodelled (tilt 0; ring in
  the modelled equatorial plane), surface colour uniform (no
  resolved data), and other irregular bodies (Deimos, Amalthea,
  Proteus, Nereid, Makemake/Eris oblateness) remain spheres —
  Haumea was the assigned, measured triaxial case.
