// root251: remaining terminal first-use compiles isolated by WebGL
// compile hook (root251-firstuse/probe.mjs): 12-75 programs after gate
// ready, ENVMAP/USE_SPECULAR standard variants at T-8..T-6 — the
// environment slot claimed after gate warmup/first frame, recompiling
// every lit material in terminal count. Vehicle body variants hidden
// by LOD also first-used at reveal. Fixes pinned here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const cine = readFileSync(new URL('../universe-cinematic.js', import.meta.url), 'utf8');

test('root251 environment claimed before gate warmup drain', () => {
  const seg = app.slice(app.indexOf('function finishLaunchFirstFrame'),
    app.indexOf('function launchDepthRoots'));
  const claim = seg.indexOf('ensureWorldScene()');
  const warm = seg.indexOf('createEffectWarmup(L)');
  assert.ok(claim >= 0 && warm > claim, 'env claim precedes warmup creation');
});

test('root251 vehicle queue stays name-matched (all-mesh queue exploded programs 90->193, measured)', () => {
  assert.match(app, /leg\|fin\|interstage/);
});

test('root251 endLive never clears claimed environment to null', () => {
  assert.match(cine, /if\(st\.old\.environment\|\|!scene\.environment\)\{scene\.environment=st\.old\.environment;/);
});
