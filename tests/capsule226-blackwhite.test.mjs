// capsule226 whole-shell guards, corrected 241: owner authored gradient
// exactly — no binarisation, no pow lift, no black-floor lift.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../universe-vehicle-detail.js', import.meta.url), 'utf8');
test('authored gradient exact: no colour transform on Dragon paint', () => {
  assert.ok(!/dpBW=/.test(src), 'no black/white binarisation');
  assert.ok(!/dragon-paint-226/.test(src), 'no binarise program cache key');
  assert.ok(!/pow\(dpC/.test(src), 'no pow lift of authored albedo');
  assert.ok(!/dpLum=dot\(diffuseColor/.test(src), 'no luminance remap');
  const fn = src.slice(src.indexOf('function dragonPaintFinish'), src.indexOf('function dragonGlassFinish'));
  assert.ok(!/onBeforeCompile/.test(fn), 'paint finish installs no shader colour rewrite');
  assert.ok(!/m\.color[?.]/.test(fn), 'paint finish never touches authored colour');
  assert.ok(!/m\.map\s*=/.test(fn), 'paint finish never swaps authored map');
  assert.match(fn, /authored gradient, exactly/);
});
test('no grey wash / cracked stipple on ceramic, glass, recess', () => {
  assert.match(src, /multiplyScalar\(region==='trunk'\?\.90:\.94\)/);
  assert.ok(!/multiplyScalar\(region==='trunk'\?\.56/.test(src));
  assert.match(src, /kind==='ceramic'\?\.03/);
  assert.ok(!/v60Grid/.test(src), 'no blue cell-grid seams');
  assert.match(src, /0x141618/);
});
test('navy ring guards from 225 preserved', () => {
  assert.match(src, /photovoltaic laminate'[^}]*side:T\.FrontSide/);
  assert.match(src, /const radius=low\*\.94;/);
});
