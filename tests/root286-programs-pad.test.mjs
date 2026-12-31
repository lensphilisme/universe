/* root286 programs pad: full pad after-proof (SwiftShader, NOT
 * iPhone) — gate ready programs 87-91, warmup gate 64-72/72,
 * shaderWarmup 79/79 exact-state 79, census kept9/culled20,
 * pad stable 149-151, wider 320.2 MiB, draws 194-203, errors 0.
 * Remaining first-use shown: pad burst +51..60 programs with
 * geometries 186->1742 while warmup drained (depth ruled out:
 * depthTotal 0, shadowRefresh null at 320px; destination compile
 * ruled out: Earth F9; global-clipping ruled out in vendored
 * three: numPlanes is per-material), and cutaway entry +41
 * (149->190, 33 clones enqueued AT entry, queue 105/112 after
 * 90 s) while cabin/screens delta 0 once drained. Root cause of
 * the cutaway burst is staging timing, not variant mismatch
 * (root282 exact-state): clones must stage at pad idle, before
 * the view can be entered. Pins the pad-idle release policy;
 * the app.js housekeeping hunk that consumes it is in
 * root286-programs/REPORT.md for the integrator (app.js is a
 * parallel lane's file this round). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');

test('root286 pad-idle releases detail+depth on every device', () => {
  assert.deepEqual(R.warmupReleaseFamilies219('pad-idle', true), ['detail', 'depth']);
  assert.deepEqual(R.warmupReleaseFamilies219('pad-idle', false), ['detail', 'depth'],
    'desktop pad-idle must not release-all sky/earth/vent/return families');
});

test('root286 existing release policy unchanged', () => {
  assert.deepEqual(R.warmupReleaseFamilies219('sep', true), ['sky', 'earth', 'vent']);
  assert.deepEqual(R.warmupReleaseFamilies219('coast', true), ['sky', 'earth', 'vent']);
  assert.equal(R.warmupReleaseFamilies219('return', true), null);
  assert.equal(R.warmupReleaseFamilies219('abort', true), null);
  assert.equal(R.warmupReleaseFamilies219('coast', false), null, 'desktop unchanged');
});
