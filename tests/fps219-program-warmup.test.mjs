import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

/* Owner iPhone deep-local-219: 2.5 fps, 295 programs, peak
 * 334 MiB, context losses 0. Compile/program-switch bound, not
 * memory. Three causes fixed here:
 *  1. shaderProgramKey split on non-program state (cast/receive
 *     shadow, depthWrite/Test, shadowSide, alphaTest value,
 *     exact blending) — warmup pumps re-compiled cache hits —
 *     and missed real parameters (toneMapped, alphaToCoverage,
 *     wireframe, instancing colour, morph counts, map channels,
 *     clearcoat/transmission/... > 0), deduping distinct
 *     programs away to compile at first use.
 *  2. Synchronous iOS warmup compiles had no cost feedback:
 *     one per 250 ms is a collapse when each costs 200-400 ms.
 *  3. Deferred warmup released every family at sep/t>90 on the
 *     phone, compiling return/land/cutaway programs through
 *     ascent/coast whether or not the session ever returns. */

const geo = { attributes: { position: {}, uv: {}, normal: {} }, morphAttributes: {} };
const obj = (m, extra = {}) => ({ isMesh: true, children: [], geometry: geo, material: m,
  clone() { return { ...this, material: this.material }; }, ...extra });
const base = { type: 'MeshStandardMaterial', side: 0, map: {}, transparent: false, blending: 1 };
const k = (m, o) => R.shaderProgramKey(o || obj(m), m);

test('fps219 key: non-program state does not split, real parameters do', () => {
  assert.equal(k(base), k({ ...base }));
  for (const [name, m, o] of [
    ['cast/receive', base, obj(base, { castShadow: true, receiveShadow: true })],
    ['depthWrite/Test', { ...base, depthWrite: false, depthTest: false }],
    ['shadowSide', { ...base, shadowSide: 1 }],
    ['alphaTest value', { ...base, alphaTest: 0.5 }],
  ]) {
    const ref = name === 'alphaTest value' ? k({ ...base, alphaTest: 0.1 }) : k(base);
    assert.equal(k(m, o), ref, name + ' is not a program term');
  }
  /* Blending modes collapse to Three `opaque` only. */
  assert.equal(k({ ...base, transparent: true, blending: 2 }),
    k({ ...base, transparent: true, blending: 3 }), 'additive vs subtractive: same program');
  assert.notEqual(k({ ...base, transparent: true }), k(base), 'transparent loses opaque define');
  for (const [name, m] of [
    ['toneMapped', { ...base, toneMapped: false }],
    ['alphaToCoverage', { ...base, alphaToCoverage: true }],
    ['wireframe', { ...base, wireframe: true }],
    ['dithering', { ...base, dithering: true }],
    ['premultipliedAlpha', { ...base, premultipliedAlpha: true }],
    ['sizeAttenuation', { ...base, sizeAttenuation: true }],
    ['clearcoat>0', { ...base, clearcoat: 0.5 }],
    ['transmission>0', { ...base, transmission: 0.5 }],
    ['map channel', { ...base, map: { channel: 1 } }],
    ['alphaTest on', { ...base, alphaTest: 0.5 }],
  ]) assert.notEqual(k(m), k(base), name + ' is a program term');
  assert.notEqual(
    k(base, obj(base, { isInstancedMesh: true, instanceColor: {} })),
    k(base, obj(base, { isInstancedMesh: true })), 'instancing colour splits');
  const morphGeo = { attributes: geo.attributes, morphAttributes: { position: [{}, {}] } };
  assert.notEqual(k(base, { ...obj(base), geometry: morphGeo }), k(base), 'morph count splits');
});

test('fps219 warmup queue: cache-hit variants queue once', () => {
  const renderer = { compile() {}, getContext: () => ({ getExtension: () => null }) };
  const variants = [
    obj(base), obj(base, { castShadow: true }),
    obj({ ...base, depthWrite: false }), obj({ ...base, alphaTest: 0.2 }),
    obj({ ...base, alphaTest: 0.8 }),
  ];
  const w = R.createShaderWarmup(renderer, {}, {}, variants, () => true);
  /* alphaTest>0 is one real variant; the rest are cache hits. */
  assert.equal(w.report().queued, 2, '5 objects, 2 distinct programs');
});

test('fps219 backoff: expensive sync compile defers next pump, queue intact', async () => {
  let now = 0, compiles = 0;
  const renderer = { compile() { compiles++; now += 300; },
    getContext: () => ({ getExtension: () => null }) };
  const mk = (i) => obj({ ...base, customProgramCacheKey: () => 'p' + i });
  const w = R.createShaderWarmup(renderer, {}, {}, [mk(1), mk(2), mk(3)],
    () => true, { now: () => now });
  w.pump();
  assert.equal(compiles, 1);
  let rep = w.report();
  assert.equal(rep.lastCompileMs, 300);
  assert.equal(rep.compileMsMax, 300);
  assert.equal(rep.backoffs, 1);
  assert.equal(rep.queued, 2, 'nothing dropped');
  /* perf229: synchronous multi-pump is the gate burst (drain-now
   * behind the opaque gate); visible duty pumps once per frame,
   * so yield a frame between pumps to pin the backoff. */
  await Promise.resolve(); w.pump();
  await Promise.resolve(); w.pump();
  assert.equal(compiles, 1, 'pumps inside backoff window do not compile');
  assert.equal(w.report().backoffSkips, 2);
  now += 600; /* 2x the 300 ms compile */
  await Promise.resolve(); w.pump();
  assert.equal(compiles, 2, 'queue resumes after backoff');
  rep = w.report();
  assert.equal(rep.compileMsTotal, 600);
  /* Cheap compiles never back off. */
  let now2 = 0, c2 = 0;
  const fast = { compile() { c2++; now2 += 5; }, getContext: () => ({ getExtension: () => null }) };
  const w2 = R.createShaderWarmup(fast, {}, {}, [mk(1), mk(2)], () => true, { now: () => now2 });
  w2.pump(); w2.pump();
  assert.equal(c2, 2);
  assert.equal(w2.report().backoffs, 0);
});

test('fps219 release policy: constrained sep/coast holds return families', () => {
  assert.deepEqual(R.warmupReleaseFamilies219('sep', true), ['sky', 'earth', 'vent']);
  assert.deepEqual(R.warmupReleaseFamilies219('handoff', true), ['sky', 'earth', 'vent']);
  assert.deepEqual(R.warmupReleaseFamilies219('coast', true), ['sky', 'earth', 'vent']);
  assert.equal(R.warmupReleaseFamilies219('return', true), null, 'return releases all');
  assert.equal(R.warmupReleaseFamilies219('abort', true), null, 'abort releases all');
  assert.equal(R.warmupReleaseFamilies219('coast', false), null, 'desktop unchanged');
});

test('fps219 app wiring: family tags, partial release, fps yield', () => {
  for (const fam of ['land', 'return', 'earth', 'sky', 'vent', 'depth'])
    assert.match(app, new RegExp("tag219\\([^)]*,'" + fam + "'\\)"), fam + ' family tagged');
  assert.match(app, /warmupReleaseFamilies219\(why,true\)/, 'release consults policy');
  assert.match(app, /deferredWarmupPartial219/, 'partial state tracked');
  assert.match(app, /perfState\.fps<12/, 'warmup yields below 12 fps in flight');
  assert.match(app, /launchState\.t>=-30/, 'pad-idle warmup unchanged');
});
