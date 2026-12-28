// root252: residual firstUse 12 deterministic (8 standard ENVMAP at
// T-8 + 4 effects at T+0/1, compile-hook measured); race runs hit
// 61-79 when the environment claim failed silently and async HDR
// claimed after gate compiles. Representative-queue widening was
// measured harmful (+54 pad programs, residual unchanged) and is
// not used. Gate now bounded-waits for the claim before warmup.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('root252 gate waits for environment claim before warmup', () => {
  const seg = app.slice(app.indexOf('function finishLaunchFirstFrame'),
    app.indexOf('function launchDepthRoots'));
  const wait = seg.indexOf('env-claim252');
  const warm = seg.indexOf('createEffectWarmup(L)');
  assert.ok(wait >= 0 && warm > wait, 'claim wait precedes warmup creation');
  assert.match(seg, /while\(!worldScene\.environment&&performance\.now\(\)-_envT252<5000/);
});

test('root252 no representative-queue widening', () => {
  assert.doesNotMatch(app, /_repKeys252/);
});
