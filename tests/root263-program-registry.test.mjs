/* root263: owner iPhone 262 died MAX-Q T+97. Programs 347 pad,
 * burst 60->163 gate, firstUse 356, warmup 703/705, wantedCold 858.
 * Root: gate warmup covered only 35 effect objects while the pad
 * scene compiled at first frame/reveal; effectWarmupObjects
 * accumulated 4,392 entries (context-restore requeue), warmup
 * total 705; coast (t>90) released deferred families into ascent;
 * evicted site payload stayed "wanted" through ascent.
 * Pins the architecture, not counts from a device. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const model = readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');
const runtime = readFileSync(new URL('../universe-runtime-flight.js', import.meta.url), 'utf8');

// Registry: one deduped representative per program key, ever.
assert.match(app, /function warmupRegistry263\(L,objs\)/);
assert.match(app, /shaderProgramKey/);
assert.doesNotMatch(app, /effectWarmupObjects\.push\(\.\.\./,
  'no unbounded warmup object accumulation');
assert.doesNotMatch(app, /effectWarmupObjects\.push\(L\.fxLandMesh\)/);

// Gate warmup covers the pad scene itself (vehicle+pad+earth+sky
// visible representatives), not only ignition effects.
assert.match(app, /padSceneReps263/);
assert.match(app, /L\.importedPad/);

// Context restore requeues registry representatives only.
assert.match(app, /warmupRegistry263\(L,\[\.\.\.L\.effectWarmupObjects\]\)|effectWarmupObjects\.slice\(\)/);

// No deferred-family release into powered ascent on t>90 alone:
// sep/handoff/return/abort/cutaway only.
assert.doesNotMatch(app, /_ls188\.t>90\)\?'coast'/,
  'coast t>90 must not release deferred warmup into MAX-Q ascent');

// Site/pad payload retired in ascent so evicted site is not
// wantedCold / restored mid-flight; cleared for return/reset.
assert.match(model, /retireAssemblies\?\.\(\['site','pad'\]\)/);
assert.match(model, /clearRetired/);

// Warmup queue cap/dedupe unchanged in runtime flight module.
assert.match(runtime, /queue\.length>=512/);
console.log('root263 program registry: ok');
