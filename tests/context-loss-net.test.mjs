import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const integration = read('universe-integration.js');

/* Context-loss safety net (separation tab kill follow-up,
   2026-12-12). The old glue attached recovery to the first canvas in
   the document with a callback that only set a flag. Three r180
   rebuilds its GPU resources itself on webglcontextrestored, so the
   app must bind to the actual renderer canvas and keep honest
   lost/restored state — never claim a rebuild it did not do. */

test('context net binds to the renderer canvas, not the first canvas', () => {
  assert.match(integration, /UniverseGPU && UniverseGPU\.renderer/,
    'WebGPU renderer canvas is preferred');
  assert.match(integration, /renderer && renderer\.domElement/,
    'the bound canvas is the renderer element');
  assert.match(integration, /querySelector\('#scene canvas'\)/,
    'WebGL fallback is the #scene canvas (app.js renderer is closure-scoped; verified the only canvas)');
});

test('context net records loss and only clears it on real restore', () => {
  assert.match(integration, /contextLostCount\+\+/,
    'each loss is counted');
  assert.match(integration, /state\.contextLost = true/,
    'loss sets the lost state');
  assert.match(integration, /state\.contextLost = false;\s*\n\s*state\.contextRestored = true;/,
    'restore clears lost and marks restored');
  assert.match(integration, /UniverseLoadIssue\('Graphics context'/,
    'loss is surfaced to the owner, not hidden');
});
