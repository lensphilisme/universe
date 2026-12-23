// deep-local-182: opaque hardware zero pixels despite 181 fail-open.
// Root latches proven by audit: (1) distanceResidency hid assembly
// roots without saving authored visibility and admit never unhid or
// demanded restore; (2) cold stage-2 hid its subtree in ground view;
// (3) every opaque exterior mesh stayed frustumCulled=true / layer-
// gated while the plume is frustumCulled=false — visibility fail-open
// cannot paint a culled or wrong-layer mesh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const model = read('lunx-model.js'), lod = read('universe-scene-lod.js'), app = read('app.js');

test('182 distanceResidency saves visibility and admit demands restore', () => {
  const seg = model.slice(model.indexOf('distanceResidency(distanceM)'), model.indexOf('flownCapsule:flownCapsuleModel'));
  assert.match(seg, /visibilitySaved\.set\(a\.o,authoredVisible\(a\.o\)\)/);
  assert.match(seg, /a\.o\.visible=visibilitySaved\.get\(a\.o\)/);
  assert.match(seg, /demand\.set\(a\.o,20\)/);
  assert.match(seg, /coldScan\(now,true,demand\)/);
  assert.doesNotMatch(seg, /coldScan\(now,true,new Map\(\)\)/);
});

test('182 ground window unhides cold assemblies and stage-2', () => {
  assert.match(model, /else a\.o\.visible=true;\/\*182 ground unhide\*\//);
  assert.match(model, /else a\.o\.visible=true;\/\*182\*\//);
  assert.match(model, /camMode==='ground'&&!\(missionT>10\)\)stage2Visual\.visible=true/);
});

test('182 revealExterior fails open culling and layer, report corrected', () => {
  const seg = lod.slice(lod.indexOf('function revealExterior'), lod.indexOf('function restore('));
  assert.match(seg, /r\.o\.frustumCulled=false/);
  assert.match(seg, /r\.o\.layers\.mask=1/);
  assert.match(seg, /lastReport\.hidden\.detail=0/);
  assert.match(lod, /records\[i\]\.o\.frustumCulled=true/); // restore re-enables
});

test('182 ground mesh fail-open and pad182 frustum census', () => {
  assert.match(app, /_gm182\.frustumCulled=false/);
  assert.match(app, /pad182:/);
  assert.match(app, /fr\.intersectsObject\(o\)/);
});

test('182 stamp', () => {
  assert.match(read('universe-build.js'), /2026-12-23-deep-local-186/);
});
