/* moon205 faults (local only, headless; owner device verdict governs):
 *  1. Blank white Moon: promotionAllowed blocked approach-priority
 *     textures forever when chosen='simulation' and no launchAssetGate
 *     element existed. Destination/QA entry never creates that gate,
 *     so the Moon approach map never decoded. A missing gate must mean
 *     no gate holding; only an existing loading/streaming gate holds.
 *  2. Dragon render throw (setFromMatrixPosition): the isolated
 *     destination Dragon loaders never ran the 190 light budget, so
 *     all 12 authored cabin/plasma PointLights entered the destination
 *     scene and overflowed light uniforms sized by earlier compiles.
 *     Budget at load: brightest 6 cabin lights + constant-count
 *     plasma, fixed for the life of the model. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const runtimeSrc = readFileSync(new URL('../universe-runtime.js', import.meta.url), 'utf8');
const modelSrc = readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');

test('promotionAllowed: simulation entry with no gate element admits approach textures', async () => {
  const elements = new Map();
  globalThis.document = {
    hidden: false,
    getElementById: (id) => elements.get(id) || null,
  };
  globalThis.UniverseEntry = { chosen: 'simulation' };
  delete globalThis.UniverseTextureHold;
  delete globalThis.__contextRestoreUntil;
  const R = (await import('../universe-runtime.js')).default;
  const P = R.BASE_TEX_PRIORITY;

  // moon205 route: chosen simulation, gate element never created.
  assert.equal(R.promotionAllowed(P.approach), true,
    'approach (Moon) texture admitted with no gate element');
  assert.equal(R.promotionAllowed(P.hires), true);

  // Existing loading/streaming gate still holds non-essential work,
  // essential (gate-awaited) work still runs, ready gate releases.
  elements.set('launchAssetGate', { dataset: { state: 'loading' } });
  assert.equal(R.promotionAllowed(P.approach), false, 'loading gate holds approach');
  assert.equal(R.promotionAllowed(P.essential), true, 'essential runs behind gate');
  elements.get('launchAssetGate').dataset.state = 'streaming';
  assert.equal(R.promotionAllowed(P.approach), false, 'streaming gate holds approach');
  elements.get('launchAssetGate').dataset.state = 'ready';
  assert.equal(R.promotionAllowed(P.approach), true, 'ready gate releases approach');

  // Picker up with no choice yet: nothing decodes (unchanged).
  elements.delete('launchAssetGate');
  elements.set('entryPicker', {});
  globalThis.UniverseEntry = { chosen: null };
  assert.equal(R.promotionAllowed(P.approach), false, 'picker holds before entry choice');

  // The faulty clause is gone from source.
  assert.doesNotMatch(runtimeSrc, /chosen==='simulation'&&!gate\)return false/);
});

function loadBudgetHelper() {
  const walkStart = modelSrc.indexOf('function walkVisible98(');
  const walkEnd = modelSrc.indexOf('\nfunction findByProperty98(', walkStart);
  const helpStart = modelSrc.indexOf('function budgetDestinationLights205(');
  const helpEnd = modelSrc.indexOf('\n}\n', helpStart) + 3;
  assert.ok(walkStart >= 0 && walkEnd > walkStart, 'walkVisible98 present');
  assert.ok(helpStart >= 0 && helpEnd > helpStart, 'budgetDestinationLights205 present');
  const src = modelSrc.slice(walkStart, walkEnd) + '\n' +
    'var MAX_WALK98=250000,walkStats98={walks:0,walked:0,sharedSkipped:0,truncated:0,invalidSkipped:0};' +
    'function _walkCount98(s,k,n){walkStats98[k]+=n;}\n' +
    modelSrc.slice(helpStart, helpEnd) +
    '\nreturn budgetDestinationLights205;';
  return new Function(src)();
}

const node = (name, children = [], extra = {}) =>
  ({ name, children, visible: true, ...extra });
const point = (name, intensity) =>
  node(name, [], { isPointLight: true, intensity });

test('destination Dragon light budget: 12 cabin/plasma lights fixed at 6 + plasma', () => {
  const budget = loadBudgetHelper();
  const cabin = Array.from({ length: 11 }, (_, i) =>
    point('cabin-' + String(i).padStart(2, '0'), 11 - i));
  const plasma = point('V60_return_plasma_light', 0);
  const hiddenLight = point('booster-light', 99);
  const model = node('model', [
    node('upper', [...cabin, plasma]),
    node('booster-hidden', [hiddenLight], { visible: false }),
  ]);

  const report = budget(model);
  assert.equal(report.total, 12, 'only effectively visible lights budgeted');
  assert.equal(report.visible, 7, '6 cabin + constant plasma');
  assert.equal(report.budget, 6);
  assert.equal(report.culled, 5);
  assert.equal(report.plasma, true);
  assert.deepEqual(cabin.filter((l) => l.visible).map((l) => l.name),
    ['cabin-00', 'cabin-01', 'cabin-02', 'cabin-03', 'cabin-04', 'cabin-05'],
    'brightest authored cabin lights kept');
  assert.equal(plasma.visible, true, 'plasma constant-count, intensity carries heat');
  assert.equal(hiddenLight.visible, true, 'lights under hidden subtrees untouched');

  // A clip/restore write resurrecting a culled light (or hiding a kept
  // one) is re-asserted in pose(): the count can never change.
  cabin[10].visible = true;
  cabin[0].visible = false;
  plasma.visible = false;
  report.assert();
  assert.equal(cabin.filter((l) => l.visible).length, 6);
  assert.equal(cabin[10].visible, false);
  assert.equal(cabin[0].visible, true);
  assert.equal(plasma.visible, true);
});

test('both destination loaders budget at load and assert in pose; flown capsule re-asserts 190', () => {
  assert.match(modelSrc,
    /const lightBudget=budgetDestinationLights205\(model\); \/\* moon205/);
  assert.match(modelSrc,
    /const lightBudget=budgetDestinationLights205\(group\); \/\* moon205/);
  assert.equal((modelSrc.match(/lightBudget\.assert\(\); \/\* moon205/g) || []).length, 3,
    'pose (return) + pose/returnPose (dragon-x) assert the fixed count');
  assert.match(modelSrc,
    /upper\.visible=true;updateLighting\(null,true\); \/\* moon205/);
});
