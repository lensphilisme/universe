/* Launch-gate essential contract (2026-12-12 regression): Simulation
 * entry hung forever on "Preparing for launch" because Earth
 * launch-site terrain imagery was queued at approach priority while
 * the launch gate holds every non-essential job — terrain waited for
 * the gate, the gate waited for terrain. Anything awaited during
 * launch preparation must load at essential priority. Same real
 * imagery throughout — queue tier only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import R from '../universe-runtime.js';

const terrain = readFileSync(new URL('../universe-terrain.js', import.meta.url), 'utf8');
const runtime = readFileSync(new URL('../universe-runtime.js', import.meta.url), 'utf8');
const settle = () => new Promise((r) => setImmediate(r));

test('gate rule: only essential work runs while the launch gate loads', () => {
  // Pin the runtime rule this contract depends on.
  assert.match(runtime, /if\(priority<=BASE_TEX_PRIORITY\.essential\)return true;/);
  assert.match(runtime, /\['loading','streaming'\]\.includes\(gate\.dataset\.state\)/);
});

test('earth site imagery and regional backdrop load at essential priority', () => {
  // texture() is parameterized by priority, approach by default.
  assert.match(terrain, /const texture=async\(T,path,priority,sharedKey\)=>/);
  assert.match(terrain, /queueTexture\(run,priority\?\?UniverseRuntime\.BASE_TEX_PRIORITY\.approach,sharedKey/);
  // siteImagery (awaited by apply() on the Earth launch path).
  assert.match(terrain, /texture\(T,'assets\/terrain\/'\+\(small\?m\.mobile:m\.full\),window\.UniverseRuntime\?\.BASE_TEX_PRIORITY\.essential\)/);
  // Regional backdrop far albedo (launch-site surroundings).
  assert.match(terrain, /texture\(T,'assets\/terrain\/'\+d\.albedo,window\.UniverseRuntime\?\.BASE_TEX_PRIORITY\.essential\)/);
  // Non-Earth surface albedo stays approach — no essential creep.
  assert.match(terrain, /const photoPath='assets\/terrain\/'\+\(spec\?\.image\|\|dem\.albedo\);/);
  assert.match(terrain, /sharedTextures\.acquire\(photoPath,'surface-photo:'\+cfg\.id,\(\)=>texture\(T,photoPath,undefined,'shared:'\+\(UniverseRuntime\.sharedTextureKey\?\.\(photoPath\)\?\?photoPath\)\)/); /* polish32: shared photo, still approach priority via texture() default */
});

test('queue: essential completes behind a loading gate, approach held until it opens', async () => {
  let gateState = 'loading';
  // Mirror of promotionAllowed's gate clause (document-bound in prod).
  const allowed = (p) => p <= R.BASE_TEX_PRIORITY.essential
    || !['loading', 'streaming'].includes(gateState);
  const q = R.createTextureQueue(1, allowed);
  const done = [];
  const job = (name) => async () => { done.push(name); return name; };
  const approach = q.request(job('approach'), R.BASE_TEX_PRIORITY.approach);
  const essential = q.request(job('site-imagery'), R.BASE_TEX_PRIORITY.essential);
  await settle(); await settle();
  assert.deepEqual(done, ['site-imagery'],
    'essential site imagery runs during launch preparation; approach held');
  gateState = 'ready';
  q.pump();
  assert.equal(await approach, 'approach');
  assert.equal(await essential, 'site-imagery');
  assert.deepEqual(done, ['site-imagery', 'approach']);
});
