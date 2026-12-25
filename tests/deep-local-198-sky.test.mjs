import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const sim = readFileSync(new URL('../simulation-app.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const stars = JSON.parse(readFileSync(new URL('../assets/data/stars.json', import.meta.url), 'utf8'));
const deep = JSON.parse(readFileSync(new URL('../assets/data/deepsky.json', import.meta.url), 'utf8'));

test('198 Simulation fetches OpenNGC catalogue (was Observation-block only)', () => {
  assert.equal((sim.match(/assets\/data\/deepsky\.json/g) || []).length, 1);
  assert.match(sim, /makeDeepSkyGeometry169\(data\.objects\)/);
  assert.match(sim, /assets\/data\/stars\.json/);
  assert.match(sim, /nasa-milkyway-2020\.jpg/);
});
test('198 no constellation lines/labels/fake spiral in Simulation sky', () => {
  assert.doesNotMatch(sim, /constellation/i);
  assert.doesNotMatch(sim, /LineSegments/);
  assert.doesNotMatch(sim, /four-arm|barred spiral|milkyGroup\.add/);
  // sky fill adds only Points + NASA map mesh, no sprites/labels
  const fill = sim.slice(sim.indexOf('function fillSimulationSky'), sim.indexOf('function makeSimulationSky'));
  assert.match(fill, /new THREE\.Points/);
  assert.doesNotMatch(fill, /Sprite|label|Line/);
});
test('198 honest colours: neutral deep-sky, neutral missing B-V', () => {
  assert.match(sim, /rows\.c\.push\(1,1,1\)/);
  assert.doesNotMatch(sim, /rows\.c\.push\(0\.92,0\.95,1\.0\)/);
  assert.match(sim, /bv==null\|\|!window\.UniverseEnv\)\?\[1,1,1\]/);
});
test('198 catalogue data limits are as disclosed', () => {
  assert.equal(stars.stars.length, 8920);
  assert.equal(stars.stars.filter(s => s[3] == null).length, 40);
  assert.equal(deep.objects.length, 496);
  const displayable = deep.objects.filter(o => o.mag != null && o.size_arcmin > 0);
  assert.equal(displayable.length, 487); // 9 skipped, never fabricated
  assert.ok(deep.objects.some(o => o.id === 'NGC0224')); // Andromeda
  assert.ok(deep.objects.some(o => o.id === 'NGC1976')); // Orion Nebula
  assert.match(app, /198 catalogue-sky fix/);
});
