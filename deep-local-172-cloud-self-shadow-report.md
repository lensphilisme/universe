# deep-local-172 — cloud self-shadowing

Stamp `2026-12-21-deep-local-172`, local only. No push, merge, PR
or live claim. Headless green is not "fixed": the owner's device
flight on this exact stamp governs, as with 153–171. No fps,
60 fps or device-residency claim is made anywhere in this batch.

## Audit first (four candidates)

- **Destination atmosphere MS guard (Venus/Titan) — not needed
  as posed, opposite flaw found.** JS replica of the 171 shell
  integral (overhead sun, view from top, solar×8): MS share of
  shell radiance Venus ≤0.6%, Titan ≤0.6%, Mars ≤0.1% per
  channel, because the 171 re-scatter term is `br·den.x` only
  and aerosol `bm` (Venus bm/br ≈ 9×, Titan ≈ 18×, Mars ≈ 100×
  in red) never re-scatters. 171 did not overbrighten thick
  worlds; aerosol multiple scattering is missing there.
  Adding `bm·den.y` re-scatter would multiply destination MS
  by up to ~11× (Venus red column) — a large visual
  re-calibration needing device proof, not a guard. Deferred
  honestly, pinned by an audit test so the numbers cannot
  silently drift. Earth MS unchanged (171 behaviour preserved).
- **Terrain virtual-texture/tile residency — deferred.** Tile
  residency is already capped/admitted (112 mobile / 224
  desktop, 167 budget); a VT rewrite risks the Earth route the
  owner gates on, for no first-order visual cue.
- **Spacecraft material PBR/char/glow — already substantially
  present.** Component char/glow (153) drive lazy bounded
  material clones on the GLB parts; cutaway temperature/char
  colour (162); entry shock glow from flux (161). Remaining
  PBR refinement is smaller than the cloud gap and touches
  vehicle families, not this one.
- **Cloud self-shadowing — chosen.** 170 gave the surface
  cloud shadows but the deck itself stayed uniformly lit:
  tower edges never shadowed neighbouring thin deck, most
  visible at low sun/terminator on the Earth-orbit route.
  Everything needed was resident: same archived cloud map
  (one shared GPU copy, hires atlas swap), 6.5 km shell,
  geo-frame/sun uniforms, earth-photo family.

## Changes

One program family, cache key `earth-photo-171` →
`earth-photo-172` (same family, spine
`earth-tiles-globe-clouds`, route pad-settle, family count
stays 31, no new script, TOTAL 78/69/35 unchanged). Cloud
material (kind 1) gains the term; surface path byte-identical
in behaviour. Clouds already join pad-settle warmup
(`precompileObjects`). Uniforms only in flight.

- **Excess-coverage occlusion**: per cloud fragment, sample
  the same shared map where the sun ray from the 6.5 km shell
  pierces a representative +2.5 km cloud-top shell
  (ε = ((R+9000)²−(R+6500)²)/(R+6500)² = 0.00078416 in
  shell-radius units, float32-exact like 170). Occlusion =
  `clamp(covUp − covOwn, 0, 1)` — coverage as height/thickness
  proxy, so a uniform deck never shadows its own top (correct:
  thick deck tops are bright) and only thicker up-sun cloud
  shadows thinner deck. Own coverage recovered as
  `diffuseColor.a / uCloudOp172`, the uniform set from the
  drawn material's opacity at attach, not a literal.
- **Transmittance**: direct diffuse + direct specular ×
  `1 − 0.80·excess^1.15`, gated by smoothstep(0, 0.05, μ) at
  the terminator and by 170's angular-size shadow strength
  (full at 200 km orbit, 0.3 at lunar distance — distance LOD
  only, same deck same fade). Tower (1.0) beside thin deck
  (0.2) at low sun leaves ~38% direct beam; max excess leaves
  20%. Indirect skylight and the 168 silver lining untouched
  (shadow applied before the lining is added), so shadowed
  cloud is sky-lit grey, not black. JS mirror
  `cloudSelfShadow172`/`cloudSelfShadowUv172` exported,
  fail-closed to 1 on non-finite.
- **Geometry honesty**: offset = 2.5 km·tan(zenith) — 4.3 km
  at 60° (below the 2K texel ≈19 km, correctly negligible at
  noon), 14.2 km at 80°, 28.6 km at 85°, grazing cap 1.60°.
  Self-shadowing therefore appears at low sun, as in real
  cloud fields, and sharpens when the hires atlas lands
  (sampler already rebound by the 170 assigner). Advection
  angle shifts sampled longitude exactly as 170, proven by
  the same identity test.
- **Fail-open**: no cloud map ⇒ `uCloudOn170` stays 0, term
  gated off, deck exactly as 171. Non-finite ⇒ transmittance
  1, never black.
- **Residency (167 budget byte-identical)**: no new texture —
  orbit-mobile **483,439,656 B, still within 500 MiB**;
  pad-mobile 773,098,930 B. Recorder census:
  `photo.selfShadow172` joins `photo.shadowOn/shadowStrength`.
- **Cold entry** 4,768,180 → **4,771,412 B** (+3,232 B),
  margin **156,895 B** — >150 KB pin kept, not lowered.

Licence: own code; Visualize MIT labelling adapted;
Sculta/FlightGear GPL not copied. Cloud map is the archived
real map already in tree. No Observation leak: earth-photo
family is Simulation-only (continuous-earth absent from
observation.html, `sh172`/`earth-photo-172` absent from
observation-app.js, pinned); no glowy atmosphere added.

Stamp bumped to `2026-12-21-deep-local-172`; worlds regenerated
(`simulation.html: -9 scripts, -15 DOM`, `observation.html:
-43 scripts, -5 DOM`). Same Earth, same cloud deck, same sky
climb → orbit → Moon; only the deck's own lighting now agrees
with its thickness field at low sun.

Preserved: 153 components, 154 one state/clock, 155 metre
frame, 156 one Earth, 157 one scene/camera, 158 residency/
separation, 159 spine/precompile, 160 plumes, 161 entry/aero,
162 cutaway, 163 evidence/guided, 164 hulls/LOD, 165 sever/
debris, 166 route proof, 167 residency/admission, 168 Earth
photo, 169 catalogue sky, 170 cloud shadows, 171 atmosphere
MS/ozone. No premade animation/decorative fire.

## Proof (headless, narrower than device)

- New cloud self-shadow tests: **5/5** (excess-only
  transmittance/uniform-deck identity/caps/fail-open, low-sun
  offset geometry 4.3/14.2/28.6 km + grazing cap + advection
  identity, one-family shared sampler/direct-only/GLSL
  balance/opacity uniform, destination-MS audit replica,
  separation/stamp/residency).
- Targeted set (153–172 + continuous-earth/earth-tiles/
  one-earth/cloud-centre/cloud-far/sky-rig/sky-owner/sky-
  shared/polish28-sky/env/memory/program-residency/separation
  augments): **217/217**.
- Full suite `node --test tests/*.test.mjs`: clean run on the
  final tree **2,932/2,932 pass, exit 0** (~23 min headless;
  2,927 at 171 + 5 new).
  Stale pins updated honestly (stamp, earth-photo-172 cache
  key, cold entry). No code changed after the clean run
  except this report.

## Compromises named

- **Coverage is not cloud-top height**: the archived snapshot
  has alpha only — no measured thickness, top height, or
  second layer. Excess-as-height, +2.5 km representative
  thickness (real decks span ~1–12 km), and
  `1−0.80·excess^1.15` are disclosed calibrations, not
  measured transmittance. **Multi-layer deck not built**:
  splitting one snapshot into invented layers would be fake
  data; it needs a real multi-layer source (e.g. measured
  cloud-top pressure + coverage) the owner accepts.
- **Noon self-shadowing unresolved by design**: 4.3 km offset
  at 60° zenith is sub-texel at 2K; the term correctly does
  almost nothing overhead and works at low sun. Tower-side
  shading at noon would need a height field the data lacks.
- **One snapshot deck**: shadows inherit 168/170 limits — not
  simulation-date weather, single 6.5 km layer, shadow
  sharpness = map resolution until hires atlas lands.
- **Fragment cost unmeasured**: one extra texture sample +
  atan/asin on cloud fragments only (day side); headless
  cannot prove 60 fps. Device frame census governs.
- Destination aerosol MS (audit above) remains missing;
  Venus/Titan shell brightness is single-scatter dominated
  and unproven on device either way.

## Files

Source: `universe-continuous-earth.js` (self-shadow math,
GLSL, opacity uniform, census), `universe-spine.js` (family
variants), `tools/audit-residency.mjs` + `universe-build.js` +
`index.html` + `tools/shell.html` (stamp). Generated:
`simulation.html`, `observation.html`, `simulation-app.js`,
`observation-app.js` (+ CSS/manifests as builder writes).
Tests: new `tests/deep-local-172-cloud-self-shadow.test.mjs`;
stamp/cache-key/cold-entry pins updated across stamp-pinned
tests. This report: `deep-local-172-cloud-self-shadow-report.md`.

## Remaining

- **Device gate governs**: Earth orbit clean on phone +
  desktop first (fresh tab Falcon 9, 12,519 kg, reserve 15 t,
  200 km, Auto + Arm), then continuous Earth → Moon with
  visible SECO, same view, no Observation leak,
  `programAudit.ok`, recorder residency census vs ceilings,
  and specifically: cloud deck near terminator shows darker
  thin deck beside bright towers (not uniform grey, not
  black), noon deck unchanged, surface shadows (170) still
  offset away from sun, night side unchanged. Nothing here
  is fixed/live until the owner flight on stamp
  `2026-12-21-deep-local-172` (push only on a named owner
  window).
- Realism next steps in value order: (1) Basis-encode
  standalone Earth/clouds/night/sky — needs an owner-accepted
  encoder (167/170 gap); (2) destination aerosol multiple
  scattering (`bm·den.y` re-scatter) with device-calibrated
  solar factor — audit numbers above; (3) Gaia/HYG-extended
  star catalogue decision (owner data/licence call);
  (4) multi-layer cloud deck from a real measured source;
  (5) terrain virtual-texture residency; (6) shell/env
  coefficient unification. Each local, proven, reported;
  device verdict governs.
