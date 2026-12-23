# Deep-local-183 — atmosphere submission contract (local only)

Stamp `2026-12-22-deep-local-183`. Nothing pushed; no push authority.

## Bisect boundary
176 painted opaque spacecraft/stage ring against black sky.
177 activated the physical-atmosphere shell in the surface frame
(real eye drive + daylight background) and every later build
178–182 was gradient + plumes only in owner/browser pixels.

## Actual shell verified in code
- Continuous shell: `universe-continuous-earth.js` attach sets
  layer 2, renderOrder -100; material (flight module) transparent,
  depthWrite:false, depthTest:false, BackSide, alpha 1 on sky rays.
- Destination shells: same material contract, layer 0,
  renderOrder 8, under worldRoot — never surface contributors,
  yet nothing in the surface frame excluded them by identity;
  selectWorldKind only toggles direct worldRoot children by kind
  and untagged/destination state could leak.
- Surface pass order was atmosphere(layer2) → clearDepth →
  celestial(layer1) → clearDepth → surface(layer0), with prune
  hiding the continuous shell by identity only when
  `launchActive` populated `ctx.atmosphereMesh`.

## 183 fix — pass membership is the guarantee
In `renderSurfaceFrame` (app.js, generated bundles rebuilt):
- Resolve actual continuous shell from launch surface or
  continuous state; force layer 2 / renderOrder -100.
- Collect every destination-atmosphere shell; hide for the
  whole surface frame.
- Continuous shell explicitly hidden after the atmosphere pass,
  before celestial/surface; also hidden on single-pass path.
- Visible/layer-mask/renderOrder of every shell restored in
  finally (both paths), so destination partition ownership and
  authored visibility are untouched.
- Recorder `pad183`: shell mask/renderOrder/depthTest/
  transparent/visible + destination-shell count.

Global material depthTest was NOT changed: destination disc
atmosphere needs depthTest:false with partition pass order.

## Proof — headless only
- New `tests/deep-local-183-atmosphere-submission.test.mjs`:
  wiring, pass-order (atmosphere → hide → surface → finally
  restore), worst-case contract model (leaked layer0/renderOrder8
  alpha-1 depthTest-false shell still cannot enter surface
  submission), recorder/stamp.
- Targeted 176–183 + 166 route: 29/29 pass.
- Entries rebuilt; `_shell183` present in simulation bundle.
- Full suite not rerun; no pixel capture.

## Limits
Not fixed until browser/owner pixels show pad/tower/Falcon/
Dragon at setup/T−10 and vehicle+ground with plumes at
liftoff/T+6. If pixels still gradient, shell overpaint is
eliminated as a class and `pad183` + `pad180.passes` +
`pad181` census name the next fault in one log. Release base
would be main 3addec0 (182); binary omissions unchanged.
