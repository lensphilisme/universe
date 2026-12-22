/* Batch 7 (plan 3.3 + 3.7 safe subset + 3.9 spot-fix).
 *
 * 3.3: base body textures are no longer all fetched at boot.
 * Sun/Earth/Moon load upfront; the other seven planets queue first
 * through the runtime texture queue; the 23 dwarf/moon base maps are
 * deferred until approach (LOD band), explicit trigger, or idle
 * fill-in after the entry choice. One real texture per body, neutral
 * catalogue colour until it lands, bounded retries, final failure
 * reported once.
 *
 * 3.7: preload style.css / three.min.js / app.js; defer only
 * universe-return-preview.js and universe-cinematic.js (guarded
 * optional reads, no other referents, no eval side effects);
 * renderer-bootstrap.js runs last so a preloaded app.js cannot
 * execute before the globals it reads at eval time.
 *
 * 3.9: launch frame loop DOM lookups go through the lcEl cache. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import R from '../universe-runtime.js';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../tools/shell.html', import.meta.url), 'utf8');

const UPFRONT = ['sun', 'earth', 'moon'];
const PLANETS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const DEFERRED = ['ceres', 'pluto', 'titan', 'charon', 'phobos', 'deimos',
  'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'proteus',
  'io', 'europa', 'ganymede', 'callisto', 'mimas', 'enceladus',
  'tethys', 'dione', 'rhea', 'iapetus', 'triton'];

function texEntries() {
  const m = app.match(/var TEX=\{([\s\S]*?)\};/);
  assert.ok(m, 'TEX table found');
  const rest = app.match(/Object\.assign\(TEX,\{([\s\S]*?)\}\);/); /* deep-local-82 TEX rest Observation-only */
  return [...(m[1] + (rest ? rest[1] : '')).matchAll(/([a-z0-9_]+):BASE\+'([^']+)'/g)]
    .map((x) => [x[1], x[2]]);
}

/* Mock scheduler harness: load() records and resolves unless the key
   is in `failures` (a Set consumed one failure per attempt); queue()
   records (priority) and runs the job immediately. */
function harness(failures = new Map()) {
  const loads = [], queued = [], finalFailures = [];
  const scheduler = R.createBaseTextureScheduler({
    load: async (key) => {
      loads.push(key);
      const left = failures.get(key) || 0;
      if (left > 0) { failures.set(key, left - 1); throw new Error('gone'); }
    },
    queue: (start, priority) => { queued.push(priority); return Promise.resolve().then(start); },
    onFinalFailure: (key) => finalFailures.push(key),
  });
  return { scheduler, loads, queued, finalFailures };
}
const settle = () => new Promise((r) => setImmediate(r));

test('classification: every TEX body is upfront, planet-queued, or deferred', () => {
  const keys = texEntries().map(([k]) => k);
  assert.equal(keys.length, 33, '33 base body textures');
  assert.deepEqual([...UPFRONT, ...PLANETS, ...DEFERRED].sort(), [...keys].sort(),
    'tiers partition the TEX set exactly');
  assert.match(app, /var BASE_TEX_UPFRONT=\['sun','earth','moon'\];/);
  assert.match(app,
    /var BASE_TEX_PLANETS=\['mercury','venus','mars','jupiter','saturn','uranus','neptune'\];/);
});

test('deferred bytes: 23 dwarf/moon bases, ~6.83 MiB, stay off first load', () => {
  const sizes = new Map(texEntries().map(([k, f]) =>
    [k, statSync(new URL('../assets/tex/' + f, import.meta.url)).size]));
  const sum = (ks) => ks.reduce((a, k) => a + sizes.get(k), 0);
  assert.equal(DEFERRED.length, 23);
  assert.ok(sum(DEFERRED) > 6.5 * 1024 * 1024,
    `deferred ${sum(DEFERRED)} bytes is the bulk of the TEX set`);
  assert.ok(sum(UPFRONT) < sum(DEFERRED) / 4, 'upfront set stays small');
  assert.equal(sum(UPFRONT) + sum(PLANETS) + sum(DEFERRED),
    [...sizes.values()].reduce((a, b) => a + b, 0));
});

test('scheduler: upfront loads immediately, planets queue, deferred wait', async () => {
  const { scheduler, loads, queued } = harness();
  for (const k of UPFRONT) scheduler.register(k, { tier: 'upfront' });
  for (const k of PLANETS) scheduler.register(k, { tier: 'planet' });
  for (const k of DEFERRED) scheduler.register(k, { tier: 'deferred', parent: 'jupiter' });
  await settle();
  assert.deepEqual([...loads].sort(), [...UPFRONT, ...PLANETS].sort(),
    'only upfront + planet bases fetched at registration');
  assert.ok(!loads.some((k) => DEFERRED.includes(k)), 'no deferred fetch at boot');
  /* Polish23: upfront bases queue too (upfront priority, counted
   * as queue load, serialised on mobile) ahead of planets. */
  assert.deepEqual(queued, [...UPFRONT.map(() => R.BASE_TEX_PRIORITY.upfront),
    ...PLANETS.map(() => R.BASE_TEX_PRIORITY.planet)],
    'upfront then planets enter the texture queue at their priorities');
  const report = scheduler.report();
  assert.equal(report.waiting, 23);
  assert.equal(report.loaded, 10);
  // Registration is idempotent: a second register never refetches.
  scheduler.register('io', { tier: 'deferred' });
  scheduler.register('earth', { tier: 'upfront' });
  await settle();
  assert.equal(loads.filter((k) => k === 'earth').length, 1);
});

test('scheduler: approach band and parent band trigger deferred loads', async () => {
  const { scheduler, loads, queued } = harness();
  scheduler.register('io', { tier: 'deferred', parent: 'jupiter' });
  scheduler.register('titan', { tier: 'deferred', parent: 'saturn' });
  scheduler.register('ceres', { tier: 'deferred' });
  // Far away, entry not chosen: nothing loads.
  scheduler.tick({ entered: false, bands: { io: 0, jupiter: 0, titan: 0, saturn: 1, ceres: 0 } });
  await settle();
  assert.deepEqual(loads, []);
  // Parent planet visited (band >= 2): its moons texture with it.
  scheduler.tick({ entered: true, bands: { io: 0, jupiter: 2, titan: 0, saturn: 1, ceres: 0 }, queueWaiting: 5 });
  await settle();
  assert.deepEqual(loads, ['io'], 'parent approach triggers the moon, not idle (queue busy)');
  assert.equal(queued[0], R.BASE_TEX_PRIORITY.approach);
  // Own band >= 1 triggers even before entry (QA/deep-link approach).
  scheduler.tick({ entered: false, bands: { titan: 1, ceres: 0 } });
  await settle();
  assert.deepEqual(loads, ['io', 'titan']);
  assert.equal(scheduler.state('ceres'), 'deferred');
  // Explicit trigger (selection / fly-to) works once, then is a no-op.
  assert.equal(scheduler.trigger('ceres'), true);
  assert.equal(scheduler.trigger('ceres'), false);
  await settle();
  assert.deepEqual(loads, ['io', 'titan', 'ceres']);
  assert.equal(scheduler.state('ceres'), 'loaded');
});

test('scheduler: idle fill-in is one at a time, after entry, queue empty', async () => {
  const { scheduler, loads, queued } = harness();
  for (const k of ['ceres', 'pluto', 'titan']) scheduler.register(k, { tier: 'deferred' });
  // Before the entry choice idle never loads.
  scheduler.tick({ entered: false, bands: {}, queueWaiting: 0 });
  await settle();
  assert.deepEqual(loads, []);
  // Queue has waiting jobs: idle does not pile on.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 2 });
  await settle();
  assert.deepEqual(loads, []);
  // Entered + empty queue: exactly one per tick, at idle priority.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0 });
  await settle();
  assert.deepEqual(loads, ['ceres']);
  assert.deepEqual(queued, [R.BASE_TEX_PRIORITY.idle]);
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0 });
  await settle();
  assert.deepEqual(loads, ['ceres', 'pluto']);
});

test('scheduler: failures retry bounded, then final failure fires once', async () => {
  const failures = new Map([['phobos', 99], ['deimos', 1]]);
  const { scheduler, loads, finalFailures } = harness(failures);
  scheduler.register('phobos', { tier: 'deferred', parent: 'mars' });
  scheduler.register('deimos', { tier: 'deferred', parent: 'mars' });
  scheduler.trigger('phobos');
  scheduler.trigger('deimos');
  await settle();
  assert.equal(scheduler.state('phobos'), 'retry');
  assert.equal(scheduler.state('deimos'), 'retry');
  assert.deepEqual(finalFailures, [], 'no report while retries remain');
  // Retry delay not yet elapsed: tick does not refetch.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0, now: Date.now() });
  await settle();
  assert.equal(loads.filter((k) => k === 'phobos').length, 1);
  // After the delay both retry; deimos now succeeds.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0, now: Date.now() + 6000 });
  await settle();
  assert.equal(scheduler.state('deimos'), 'loaded', 'transient failure recovers');
  assert.equal(scheduler.state('phobos'), 'retry');
  // Third attempt exhausts the bound: final failure exactly once.
  scheduler.tick({ entered: true, bands: {}, queueWaiting: 0, now: Date.now() + 12000 });
  await settle();
  assert.equal(loads.filter((k) => k === 'phobos').length, 3, 'bounded at 3 attempts');
  assert.equal(scheduler.state('phobos'), 'failed');
  assert.deepEqual(finalFailures, ['phobos']);
  scheduler.tick({ entered: true, bands: { phobos: 3 }, queueWaiting: 0, now: Date.now() + 99999 });
  await settle();
  assert.equal(loads.filter((k) => k === 'phobos').length, 3, 'no retry after final failure');
  assert.deepEqual(finalFailures, ['phobos']);
});

test('texture queue: priority order, FIFO within priority, gate holds all', async () => {
  let allowed = false;
  const q = R.createTextureQueue(1, () => allowed);
  const order = [];
  const job = (name) => async () => { order.push(name); };
  const pending = [
    q.request(job('idle'), R.BASE_TEX_PRIORITY.idle),
    q.request(job('hires'), R.BASE_TEX_PRIORITY.hires),
    q.request(job('planet'), R.BASE_TEX_PRIORITY.planet),
    q.request(job('approach'), R.BASE_TEX_PRIORITY.approach),
    q.request(job('idle2'), R.BASE_TEX_PRIORITY.idle),
  ];
  await settle();
  assert.deepEqual(order, [], 'gate holds every priority until entry/gate opens');
  allowed = true;
  q.pump();
  await Promise.all(pending);
  assert.deepEqual(order, ['approach', 'planet', 'idle', 'idle2', 'hires'],
    'approach > planet > idle (FIFO) > hires');
});

test('app wiring: loadTex registers with scheduler, neutral colour, fail-open', () => {
  assert.match(app, /baseTexScheduler\.register\(key,\{tier:tier,parent:baseTexParent\(key\)\}\)/,
    'loadTex routes through the scheduler');
  assert.match(app, /if\(tier!=='upfront'\)mat\.color\.set\(baseTexNeutral\(key\)\);/,
    'queued/deferred bodies render in uniform catalogue colour until the real map lands');
  assert.match(app, /mat\.map=t;mat\.color\.set\(0xffffff\);/,
    'catalogue tint resets when the real texture applies');
  assert.match(app, /if\(mat\.map&&mat\.map!==t\)\{releaseSharedTexture\(t,'globe:'\+key\);/,
    'a late base load never downgrades a hires map already applied (polish32: release ref, shared map survives)');
  assert.match(app, /loadBaseTex\(key,mat\)\.catch\(function\(\)\{baseTexFinalFailure\(key\);\}\);/,
    'fail-open direct load without the scheduler');
  assert.match(app, /reportLoadIssue\('Texture','measured imagery unavailable for '\+key\+'; neutral reference surface'\)/,
    'final failure reports the same load issue as before');
  assert.match(app, /window\.UniverseBaseTextures=\{/,
    'scheduler state is exposed for verification');
  assert.match(app, /setInterval\(baseTexTick,500\)/, 'approach/idle poller runs');
  // The LOD loop must not fetch deferred bases itself at entry.
  assert.match(app, /function baseTexLowUrl\(id\)\{[\s\S]*?baseTexScheduler\.state\(id\)!=='loaded'[\s\S]*?return TEX\[id\];/,
    'lowUrl exposed only after the base map loaded');
  assert.match(app, /lowUrl:baseTexLowUrl\(id\)/, 'planet/dwarf LOD entries use the gated lowUrl');
});

test('script diet: preloads present, defer-all preserves order (deep-local-73)', () => {
  assert.match(html, /<link rel="preload" href="style\.css\?v=[^"]+" as="style">/);
  assert.match(html, /<link rel="preload" href="lib\/three\.min\.js" as="script">/);
  assert.match(html, /<link rel="preload" href="app\.js\?v=[^"]+" as="script">/);
  const deferred = [...html.matchAll(/<script defer src="([^"]+?)\?v=[^"]+"/g)].map((m) => m[1]);
  assert.ok(deferred.length >= 50 && deferred.includes('renderer-bootstrap.js'), /* deep-local-78 dead stack out */
    'all module scripts deferred in document order, bootstrap last');
  // Everything app.js or another boot script reads at eval time stays
  // synchronous and ahead of the bootstrap that injects app.js.
  const boot = html.indexOf('src="renderer-bootstrap.js?');
  assert.ok(boot > 0);
  for (const src of ['lib/three.min.js', 'universe-state.js', 'universe-runtime.js', 'universe-realism.js',
    'universe-observer.js', 'universe-integration.js', 'universe-orbital-env.js',
    'universe-fluid.js', 'lunx-model.js', 'universe-cabin-hero.js',
    'universe-surface-passes.js', 'universe-flight-recorder.js']) {
    const tag = html.indexOf(`src="${src}`);
    assert.ok(tag > 0 && tag < boot, `${src} deferred before bootstrap in order`);
    assert.ok(html.includes(`<script defer src="${src}`), `${src} is deferred`);
  }
  // Bootstrap is the last script: preloaded app.js cannot outrun the
  // synchronous globals it reads at eval time.
  const scripts = [...html.matchAll(/<script[^>]*src="([^"]+?)(?:\?v=[^"]+)?"/g)].map((m) => m[1]);
  assert.equal(scripts[scripts.length - 1], 'renderer-bootstrap.js');
  // 58 since universe-walkthrough.js (mobile step-by-step flight setup;
  // synchronous before bootstrap so it restructures Flight control DOM
  // before app.js binds controls by id). Was 57 with universe-heavy.js,
  // universe-observation.js and universe-flight-recorder.js.
  assert.ok(!scripts.includes('universe-transit.js') && !scripts.includes('universe-retarget.js'), 'deep-local-98 dead transit/retarget stay deleted');
  assert.equal(scripts.length, 73, /*165 universe-sever-debris Simulation-only*/ /*164 universe-asset-conditioning Simulation-only*/ /*163 universe-evidence Simulation-only*/ /*162 universe-cutaway Simulation-only*/ /* deep-local-161 entry-aero Simulation-only */ /* deep-local-160 universe-plumes Simulation-only */ /* deep-local-159 universe-spine Simulation-only */ /*153 universe-components Simulation-only*/ 'no script added or dropped'); // 65 since deep-local-99 retired sim-observation (66 since deep-local-98 transit+retarget) (68 since deep-local-85 augments)
});

test('allocation spot-fix: launch frame loop uses the lcEl cache', () => {
  assert.match(app, /function lcEl\(id\)\{/);
  assert.ok(!app.includes("document.getElementById('lcVapor')"),
    'lcVapor is not looked up per frame');
  assert.equal((app.match(/lcEl\('lcVapor'\)\.value/g) || []).length, 2);
  const telemetry = app.match(/function renderLaunchTelemetry\(\)\{([\s\S]*?)\n\}/)[1];
  assert.ok(!telemetry.includes('getElementById'), 'telemetry render uses cached elements');
  assert.match(telemetry, /lcEl\(id\)/);
  for (const id of ['launchBar', 'lcDvWarn', 'lcPhase', 'lcChuteRequest', 'lcReturnBurn']) {
    assert.ok(app.includes(`lcEl('${id}')`), `${id} cached in the launch loop`);
  }
});

test('moon hires replacement disposes only the tagged base map, never LOD st.low', () => {
  // loadBaseTex tags the base texture it assigns (ownership proof).
  assert.match(app, /t\.userData=Object\.assign\(\{\},t\.userData,\{baseTexKey:key\}\)/);
  // The moon hires IIFE disposes the replaced map only when it carries
  // that tag for the same body; an untagged map (LOD st.low cache or an
  // already-landed hires) is never disposed, and an equal-width hires
  // already in place is kept instead of replaced.
  assert.match(app, /if\(old&&old!==t&&old\.userData&&old\.userData\.baseTexKey===k\)releaseSharedTexture\(old,'globe:'\+k\);/); /* polish32: release, never dispose a shared map */
  assert.match(app, /old\.image\.width===t\.image\.width&&\(!old\.userData\|\|old\.userData\.baseTexKey!==k\)\)\{releaseSharedTexture\(t,'globe:'\+k\);return;\}/); /* polish32 */
});
