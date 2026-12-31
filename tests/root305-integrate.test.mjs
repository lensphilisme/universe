/* root305 integrator app-lighting: Earth launch Sun<-2deg the
 * directional light is moonlight (.35 x level, bluish, real Moon
 * az/alt) and the .16 bounce floor scales by daylight+moonlight
 * (Moon-down deep night bounce 0, capsule can be black); daylight
 * sun law unchanged. lcMoonLight303 is Simulation-only region, so
 * shared-sky references are typeof-guarded for Observation. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('root305 moon directional + scaled bounce floor, daylight gate', () => {
  assert.match(app, /const _ml305=\(cfg\.id==='earth'&&aa\.altDeg<-2&&typeof lcMoonLight303==='function'\)\?lcMoonLight303\(ms\):null;/);
  assert.match(app, /dirYP\(-_ml305\.moonAzDeg\*D2R,_ml305\.moonAltCapeDeg\*D2R\)\.multiplyScalar\(120\)/);
  assert.match(app, /sky\.sunLight\.color\.set\(0xa9c6ff\);/);
  assert.match(app, /sky\.sunLight\.intensity=\.35\*_ml305\.moonlightLevel;/);
  assert.match(app, /const _floor305=_ml305\?Math\.min\(1,\(_ml305\.daylight01\|\|0\)\+_ml305\.moonlightLevel\):1;/);
  assert.match(app, /const bounce=\(\.16\*_floor305\+\.84\*s01\(\(aa\.altDeg\+12\)\/20\)\)/);
  // daylight/non-Earth: floor factor 1 and original sun intensity law
  assert.match(app, /sky\.sunLight\.intensity=\(cfg\.sunI==null\?2\.4:cfg\.sunI\)\*s01\(aa\.altDeg\/3\)\*eclipseF;/);
  // numeric law: deep night Moon-down bounce 0; full Moon up level .85
  const s01 = x => Math.max(0, Math.min(1, x));
  const bounce = (alt, floor) => (.16 * floor + .84 * s01((alt + 12) / 20));
  assert.equal(bounce(-46, Math.min(1, 0 + 0)), 0);
  assert.ok(Math.abs(bounce(-46, .85) - .136) < 1e-12);
  assert.equal(bounce(30, 1), 1);
});

test('root305 shared-sky lcMoonLight303 references typeof-guarded', () => {
  const refs = app.match(/lcMoonLight303\(/g) || [];
  const guarded = app.match(/typeof lcMoonLight303==='function'/g) || [];
  // definition + simulation-region callers unguarded; shared callers guarded
  assert.ok(guarded.length >= 4, `guarded shared refs ${guarded.length}/${refs.length}`);
});
