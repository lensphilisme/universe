import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const sim = readFileSync(new URL('../simulation-app.js', import.meta.url), 'utf8');
const obs = readFileSync(new URL('../observation-app.js', import.meta.url), 'utf8');
test('deep-local-106 counted refs: same atlas same slot takes no second hold', () => {
  assert.match(app, /u\.presetAtlasTexture===atlas\?atlas:shareGlobeAtlas\(atlas,governorAnisotropy\(8\),'surface-preset:'\+cfg\.id\)/);
  assert.match(app, /grp\.userData\.customImageryTexture===atlas\?atlas:shareGlobeAtlas\(atlas,governorAnisotropy\(8\),'surface-custom:'\+cfg\.id\)/);
  assert.match(app, /customImageryTexture!==atlas\)disposeOwnedSurfaceTex\(grp\.userData\.customImageryTexture,'surface-custom:'\+cfg\.id\)/);
  for (const bundle of [sim, obs]) {
    assert.match(bundle, /presetAtlasTexture===atlas/);
    assert.match(bundle, /customImageryTexture===atlas/);
  }
});
test('deep-local-106 stamp in entry pages', () => {
  for (const f of ['../index.html','../simulation.html','../observation.html']) {
    assert.match(readFileSync(new URL(f, import.meta.url), 'utf8'), /2026-12-22-deep-local-182/);
  }
});
