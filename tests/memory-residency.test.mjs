/* Memory residency (perf/one-space): idle/planet base-map fill is
 * Observation-only, observatory-only base maps evict at the pad and
 * restore on return/approach, held queue jobs do not block allowed
 * approach/hires jobs, and base-map assignment honours the upload
 * budget. Same real maps throughout — timing/residency only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import R from '../universe-runtime.js';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const settle = () => new Promise((r) => setImmediate(r));

function harness() {
  const loads = [], queued = [];
  const scheduler = R.createBaseTextureScheduler({
    load: async (key) => { loads.push(key); },
    queue: (start, priority) => { queued.push(priority); return Promise.resolve().then(start); },
    onFinalFailure: () => {},
  });
  return { scheduler, loads, queued };
}

test('idle fill held in simulation: idleAllowed false loads nothing idle', async () => {
  const { scheduler, loads } = harness();
  for (const k of ['ceres', 'pluto', 'titan']) scheduler.register(k, { tier: 'deferred' });
  // At the pad / in flight: entered, queue empty, but idle not allowed.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0, idleAllowed: false });
  await settle();
  assert.deepEqual(loads, [], 'no idle decode during simulation/flight');
  // Approach still loads the approached body during the hold.
  scheduler.tick({ entered: true, bands: { titan: 1 }, queueWaiting: 0, idleAllowed: false });
  await settle();
  assert.deepEqual(loads, ['titan']);
  // Back in Observation idle resumes one at a time.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0, idleAllowed: true });
  await settle();
  assert.deepEqual(loads, ['titan', 'ceres']);
});

test('evict/restore: loaded non-upfront evicts, restores via idle or approach', async () => {
  const { scheduler, loads, queued } = harness();
  scheduler.register('earth', { tier: 'upfront' });
  scheduler.register('mars', { tier: 'planet' });
  scheduler.register('io', { tier: 'deferred', parent: 'jupiter' });
  scheduler.trigger('io');
  await settle();
  assert.equal(scheduler.report().loaded, 3);
  assert.equal(scheduler.evict('earth'), false, 'upfront sky set never evicts');
  assert.equal(scheduler.evict('mars'), true);
  assert.equal(scheduler.evict('io'), true);
  assert.equal(scheduler.evict('io'), false, 'evict is idempotent');
  assert.equal(scheduler.report().evicted, 2);
  assert.equal(scheduler.state('mars'), 'evicted');
  // Held (simulation): evicted maps stay evicted, no idle restore.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0, idleAllowed: false });
  await settle();
  assert.equal(loads.filter((k) => k === 'mars').length, 1);
  // Approach restores immediately even during the hold.
  assert.equal(scheduler.trigger('io'), true);
  await settle();
  assert.equal(scheduler.state('io'), 'loaded');
  // Return to Observation: idle restores the rest one at a time.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0, idleAllowed: true });
  await settle();
  assert.equal(scheduler.state('mars'), 'loaded');
  assert.equal(scheduler.report().evicted, 0);
  assert.ok(queued.includes(R.BASE_TEX_PRIORITY.idle), 'restore rides idle priority');
});

test('texture queue: held idle/planet jobs do not block approach/hires', async () => {
  let hold = true;
  const allowed = (p) => !(hold && p >= R.BASE_TEX_PRIORITY.planet && p < R.BASE_TEX_PRIORITY.hires);
  const q = R.createTextureQueue(1, allowed);
  const order = [];
  const job = (name) => async () => { order.push(name); };
  const pending = [
    q.request(job('planet'), R.BASE_TEX_PRIORITY.planet),
    q.request(job('idle'), R.BASE_TEX_PRIORITY.idle),
    q.request(job('hires'), R.BASE_TEX_PRIORITY.hires),
    q.request(job('approach'), R.BASE_TEX_PRIORITY.approach),
  ];
  await settle(); await settle();
  assert.deepEqual(order, ['hires', 'approach'],
    'approach/hires run during hold; planet/idle wait behind them, not in front');
  hold = false;
  q.pump();
  await Promise.all(pending);
  assert.deepEqual(order, ['hires', 'approach', 'planet', 'idle']);
});

test('app wiring: hold, eviction at pad, budgeted base assignment', () => {
  assert.match(app, /window\.UniverseTextureHold=!!\(launchActive|surfaceActive|simOrbit|travelAnim|physicalTransfer|flight\.active|window\.UniverseTransit\?\.active\(\)\)/,
    'hold refreshed per frame from live mode state');
  assert.match(app, /idleAllowed:entered&&!hold/, 'idle fill is Observation-only');
  assert.match(app, /window\.UniverseTextureHold=true;window\.UniverseLaunchHold=true;evictObservatoryBaseTextures\(\);/,
    'pad entry holds fill and evicts observatory-only maps');
  assert.match(app, /if\(BASE_TEX_UPFRONT\.includes\(key\)\)return;/,
    'Sun/Earth/Moon sky set is never evicted');
  /* Deferred-crash item 15: identity retained in the pending
   * list, GPU copy released through the budgeted dispose queue,
   * and exit-to-observatory reassigns only through the texture
   * byte-budget pump — never a synchronous re-upload burst. */
  assert.match(app, /mat\.map\.image&&mat\.map\.image\.width>2048[\s\S]*?observatoryHiresPending\.push[\s\S]*?releaseSharedTexture\(hiresTex,'globe:'\+key,true\);n\+\+;return;/,
    'LOD-owned hires globes release GPU copy at pad, identity retained, dispose budgeted (polish32: at zero refs)');
  assert.match(app, /function restoreObservatoryHires\(\)[\s\S]*?pendingTextureUploads\.push/,
    'hires restore releases under the upload byte budget');
  assert.match(app, /if\(window\.UniverseLaunchHold\)return false;/,
    'no hires globe decode during Falcon launch');
  assert.match(app, /pendingTextureUploads\.push\(\{texture:t,onLoad:function\(\)\{[\s\S]*?mat\.map=t;/,
    'base-map assignment releases under the upload budget');
});
