# Universe 153–184 re-add bisect — exact gradient fault found locally

Date: 2026-12-23. Local only. Nothing pushed, no PR, no merge.
Candidate tree: `~/workspace/universe-candidate186`, stamp `2026-12-23-deep-local-186`.
Gate screenshots: `~/workspace/universe-local-proof/readd/gates/candidate186-setup.png`,
`candidate186-tminus10.png` (+ liftoff gate `candidate186lift-*`, see log).

## Why 153–184 were not in 185, and why the label was 185

185 was only the next release number after live 184. Its code went backwards:
restored deep-local-151 (last owner-flown pad build) + 152 only. 153's archive
download was incomplete (~805 MB partial, no range resume), and 154–175 were
never committed as separate replayable batches, so they could not be blindly
replayed one label at a time. 185 never contained 153–184. That stop was
correct; presenting it without this explanation was not.

## Portion-by-portion replay into the 185 base (local pixel gate, setup/T−10)

Metric: centre-scene quantized colours + horizontal edge density.
Working pad T−10 ≈ 263–339 colours, edge 9–10.4%. Gradient ≈ 54–55, edge 0.0%.

| Portion | Contents | T−10 | Verdict |
|---|---|---|---|
| Base 185 | 151+152 | 339 / 10.4% | PASS |
| A modules+shell | shell.html, build-entries, manifests, spine/plumes/entry-aero/cutaway/components/asset-conditioning/sever-debris/evidence (153/159–165), asset manifest, audit tools | 278 / 9.01% | PASS |
| B Earth/atmo/env | continuous-earth, physical-atmosphere(+flight), env, earth-tiles-flight, cinematic (155–157/168–176) | 331 / 10.41% | PASS |
| C LOD/camera | scene-lod, launch-cam, vehicle-batch/detail, anticipate-flight, flight-recorder, walkthrough, audio, vehicles, trajectory-map (154–163/177/179/182) | 335 / 10.33% | PASS |
| D vehicle/physics | lunx-model, falcon, draco, guidance, physics, dragon-return, flame, smoke-water, return-visual, cabin-hero, flight-worker, surface-passes (153/159–166/182) | 333 / 10.41% | PASS |
| E app wiring | 184 `app.js` + `universe-simulation-world.js` + `style.css` + `index.html` | 54 / 0.0% | **FAIL — gradient reproduced** |

So every non-`app.js` portion of 153–184 re-adds safely. The first
gradient-causing portion is inside 184 `app.js` (154–158 architecture +
159–184 wiring). Note: A–D hybrids failed the Observation build assertion
(`compileCapsuleForDestination` leak) because 185 `app.js` still contained a
function 158 deleted; Simulation generated and gated. Candidate 186 (full
184 `app.js`) builds both worlds cleanly (build rc 0).

## Experiments inside E (each T−10 gated)

Eliminated as sole cause (still gradient/flat blue):
- F: `selectWorldKind` disabled + surface-pass prune disabled + atmosphere
  shell/clouds hidden → flat blue 4 colours. Shell paints the gradient, but
  opaque hardware is genuinely absent underneath.
- G: single-pass surface render, all layers → flat blue; 4,187 calls,
  7,436,297 triangles submitted, zero coverage.
- I: camera far clamped 40,000,000 → 12,000 → flat blue.
- K: effect warmup disabled → gradient.
- M: `worldSun.shadow.intensity=0` forced per frame → gradient (it was
  already 0).

Probe at T−10 (E): group/lunx/falcon/pad/ground world positions correct,
camera `[-7.1,0.88,16.05]`, near 0.3, far 40,000,000, aspect 1.6,
viewport 1280×800, padNDC `[0,0.28]`, forcedOpaque 4,127, intersects 2,863.
Shadow probe: `cast=true, shadowIntensity=0, autoUpdate=false,
needsUpdate=false, map=false, mapSize=[1024,1024], shadow camera ±5`
(defaults — cinematic live shadow setup never ran; `live()` returns early on
small screens, min dimension ≤820, which covers the owner's phone, desktop
599px height, and this 1280×800 gate).

Restored pad pixels (263 / 9.83% class):
- J: shadow boot-off + warmup off → PASS. K showed warmup is not it.
- L: shadow boot-off only (`castShadow=false` + `shadowMap.enabled=false`
  at boot; cinematic re-enables later) → PASS 262 / 9.84%.
- N: `castShadow=false` per frame → PASS 261 / 9.84%.
- O: shadow `autoUpdate=true` + `needsUpdate=true` per frame → PASS.
- Q: shadow `needsUpdate=true` per frame → PASS 261 / 9.85%.

## Exact fault

`app.js:5665-5666` (deep-local-157 one-scene rig):

```js
worldSun.castShadow=true;worldSun.shadow.autoUpdate=false;
worldSun.shadow.intensity=0;worldSun.shadow.mapSize.set(1024,1024);
if(renderer.shadowMap){renderer.shadowMap.enabled=true;...}
```

157 made shadow state constant from boot to avoid program variants, but never
armed the first shadow-map render. On every path where cinematic `live()`
does not set shadows up (small screen / governor), the shadow map stays
`null` with `needsUpdate=false` forever, while every opaque material is
compiled with shadow sampling. In three r180 that state erases opaque
surface coverage: geometry submits (millions of triangles, correct
positions/frustum) and paints nothing; only background/atmosphere gradient
and transparent plumes (renderOrder 9) remain. That is the 177–184
gradient+plumes symptom. 176 painted the ship against black because the
atmosphere shell was still self-discarding; 177 activated the shell and
revealed the gradient over the already-missing opaque frame. The 178–184
camera/visibility/layer/batch fixes were all downstream of a frame that
never painted opaque pixels.

## Fix in candidate 186 (only change vs 184 runtime code)

`app.js:5665`: append `worldSun.shadow.needsUpdate=true;` with an explanatory
comment. This forces the first shadow-map render; `disposeShadowMap`
re-arms `needsUpdate` whenever it frees a map, so the map is never sampled
unrendered again. Shadow behaviour, intensity, bounds, cadence, and all
153–184 portions are otherwise untouched. Candidate runtime code diff vs the
184 tree is exactly this line (plus stamp 186 and comment-only diffs in
`lunx-assets.js`/`lunx-launch.js`/`stage1-isolated.js` inherited from the
185 base; generated bundles rebuilt, both worlds rc 0). 152 chute
AUTO/MANUAL/Deploy buttons are present (153 was built on 152).

Label: 186 is justified only because the candidate actually changed from
185 — it now contains the re-added 153–184 portions plus the one-line fix.
185 remains the 151+152 restore.

## Candidate gate evidence

- Setup: 472 colours, edge 6.12%.
- T−10: 263 colours, edge 9.83%, dark 9.0% — visually inspected: pad,
  tower, LUNX Falcon, Dragon, lightning towers, ground, clouds all present,
  no gradient.
- Liftoff (`candidate186lift`, second run; first attempt timed out at T−3
  under SwiftShader frame rate, not a product hang): setup 469 / 6.16%,
  T−10 260 / 9.84%, liftoff T+00:03 231 colours, edge 7.14% — visually
  inspected: LUNX Falcon rising with attached plume, tower, lightning
  towers and ground present, sky gradient natural and not covering
  hardware. Screenshots `candidate186lift-setup.png`,
  `candidate186lift-tminus10.png`, `candidate186lift-liftoff.png`.

## Limits — not claimed

SwiftShader local proof only. Not owner-phone proof, not 60 fps, not
residency, not SECO/handoff/orbit/Moon. Next acceptance after owner names a
push: fresh-tab first frame/pad, then Earth orbit clean phone+desktop
(Falcon 9, 12,519 kg, reserve 15 t, 200 km, Auto), Abort near MAX-Q, Return
from orbit, Moon look. No push until the owner says so.
