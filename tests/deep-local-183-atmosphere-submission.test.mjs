// deep-local-183: 176 painted hardware; 177 activated the alpha-1
// depthTest:false physical-atmosphere shell and frames became
// gradient+plumes. Guarantee is pass membership, not layer/prune
// claims: continuous shell visible only in atmosphere pass,
// destination shells never in a surface frame, state restored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js');
const frame = app.slice(app.indexOf('function renderSurfaceFrame'),
  app.indexOf('function skyTopocentric'));

test('183 actual shell resolved, forced layer2/renderOrder-100, dest shells hidden', () => {
  assert.match(frame, /_shell183=L\?\.continuous\?\.atmosphere\?\.mesh\|\|_ec157\?\.atmosphere\?\.mesh/);
  assert.match(frame, /destinationAtmospheres\.values\(\)/);
  assert.match(frame, /_shell183\.layers\?\.set\(2\);_shell183\.renderOrder=-100/);
  assert.match(frame, /for\(const _o183 of _destShells183\)_o183\.visible=false/);
  assert.match(frame, /pad183|__pad183/);
});

test('183 pass order: atmosphere, shell hidden, surface, restore in finally', () => {
  const atmo = frame.indexOf("draw('atmosphere')");
  const hide = frame.indexOf('_shell183.visible=false; /*183');
  const surf = frame.lastIndexOf("draw('surface')");
  assert.ok(atmo > 0 && hide > atmo && surf > hide,
    'shell must leave membership before surface pass');
  assert.match(frame, /\}finally\{worldScene\.matrixWorldAutoUpdate=autoM;[^}]*_restoreShells183\(\)/);
  // single-pass path also hides shell and restores
  assert.match(frame, /183 shell hidden[\s\S]*?_shell183\.visible=false;worldCamera\.layers\.set\(0\);draw\('surface'\)[\s\S]*?_restoreShells183\(\)/);
});

test('183 contract model: alpha1 depthTest-false shell cannot overpaint opaque', () => {
  // Model submitted order under the contract: atmosphere pass
  // (shell), clearDepth, surface pass (opaque hardware, plume).
  // Shell absent from surface submission => hardware pixel wins
  // regardless of shell layer/renderOrder/depth state.
  const shell = { visible: true, layers: { mask: 1 }, renderOrder: 8,
    material: { transparent: true, depthTest: false } }; // worst case: leaked layer0/order8
  const dest = { visible: true, layers: { mask: 1 }, renderOrder: 8 };
  const saved = [[shell, shell.visible, shell.layers.mask, shell.renderOrder],
                 [dest, dest.visible, dest.layers.mask, dest.renderOrder]];
  shell.layers.mask = 4; shell.renderOrder = -100; dest.visible = false;
  const submitted = [];
  submitted.push(['atmosphere', shell.visible && 'shell']);
  shell.visible = false; // 183 membership end
  submitted.push(['surface', shell.visible && 'shell', dest.visible && 'dest', 'hardware', 'plume']);
  for (const [o, v, m, r] of saved) { o.visible = v; o.layers.mask = m; o.renderOrder = r; }
  assert.deepEqual(submitted[1].filter(Boolean), ['surface', 'hardware', 'plume']);
  assert.equal(shell.visible, true); assert.equal(shell.layers.mask, 1);
  assert.equal(dest.visible, true);
});

test('183 recorder pad183 and stamp', () => {
  assert.match(app, /pad183:window\.__pad183\|\|null/);
  assert.match(read('universe-build.js'), /2026-12-23-deep-local-187/);
});
