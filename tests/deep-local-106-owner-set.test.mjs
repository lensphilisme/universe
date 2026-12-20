/* deep-local-106 owner-set registry aliasing (local only,
 * headless != fixed; stamp stays deep-local-105, worlds not
 * regenerated): the shared-texture registry kept refs as a Set
 * of owner strings, so duplicate acquires/holds/adopts under
 * the SAME owner aliased to one ref. Reproduced before fix:
 * acquire('globe:earth') twice, one release -> 'disposed',
 * texture disposed under the second logical hold still bound;
 * adopt+hold under one owner disposed the same way. Fix:
 * refs is a Map owner->count in universe-runtime.js; every
 * acquire/hold/adopt takes one counted ref paired with one
 * release, disposal only when every count reaches zero.
 * Distinct-owner cap (1,024) and refs()/report() distinct
 * owner lists unchanged; report gains refCounts.
 * Owner preset exact/clean: capsule 12,519 kg, kit 24,938 +
 * 2,562 onboard = 27,500 total, lunar shield, Reserve 30,
 * flown 37,987 kg. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const R = require('../universe-runtime.js');
const W = require('../universe-walkthrough.js');

const fakeTex = (src) => ({
  image: { src }, disposed: 0,
  dispose() { this.disposed++; },
});

test('106 duplicate acquire same owner: one release cannot dispose under second hold', async () => {
  const reg = R.createSharedTextureRegistry();
  const tex = fakeTex('assets/tex/earth.jpg');
  let loads = 0;
  const load = async () => { loads++; return tex; };
  const a = await reg.acquire('assets/tex/earth.jpg', 'globe:earth', load);
  const b = await reg.acquire('assets/tex/earth.jpg', 'globe:earth', load);
  assert.equal(a, tex);
  assert.equal(b, tex, 'duplicate acquire shares the same object');
  assert.equal(loads, 1, 'duplicate acquire adds no load');
  assert.deepEqual(reg.refs(tex), ['globe:earth'], 'distinct owners still listed once');
  assert.deepEqual(reg.report().textures[0].refCounts, { 'globe:earth': 2 },
    'both duplicate acquires counted');
  assert.equal(reg.release(tex, 'globe:earth'), 'held',
    'first release ends only the first hold');
  assert.equal(tex.disposed, 0, 'not disposed under the second hold');
  assert.equal(reg.peek('assets/tex/earth.jpg'), tex, 'entry survives for second hold');
  assert.deepEqual(reg.report().textures[0].refCounts, { 'globe:earth': 1 });
  assert.equal(reg.release(tex, 'globe:earth'), 'disposed',
    'second paired release is the last ref');
  assert.equal(tex.disposed, 1, 'disposed exactly once');
  assert.equal(reg.peek('assets/tex/earth.jpg'), null, 'entry cleared for reload');
});

test('106 adopt + hold + acquire under one owner each count', async () => {
  const reg = R.createSharedTextureRegistry();
  const tex = fakeTex('assets/tex/hires/moon-4k.jpg');
  assert.equal(reg.adopt(tex, 'assets/tex/hires/moon-4k.jpg', 'globe:moon'), true);
  assert.equal(reg.hold(tex, 'globe:moon'), true, 'duplicate hold same owner');
  assert.equal(await reg.acquire('assets/tex/hires/moon-4k.jpg', 'globe:moon',
    async () => { throw new Error('must not reload'); }), tex);
  assert.deepEqual(reg.report().textures[0].refCounts, { 'globe:moon': 3 });
  assert.equal(reg.release(tex, 'globe:moon'), 'held');
  assert.equal(reg.release(tex, 'globe:moon'), 'held');
  assert.equal(tex.disposed, 0);
  assert.equal(reg.release(tex, 'globe:moon'), 'disposed');
  assert.equal(tex.disposed, 1);
});

test('106 interleaved duplicates across distinct owners', async () => {
  const reg = R.createSharedTextureRegistry();
  const tex = fakeTex('assets/tex/earth_clouds_2k.jpg');
  const load = async () => tex;
  await reg.acquire('assets/tex/earth_clouds_2k.jpg', 'globe:earth-clouds', load);
  await reg.acquire('assets/tex/earth_clouds_2k.jpg', 'globe:earth-clouds', load);
  await reg.acquire('assets/tex/earth_clouds_2k.jpg', 'continuous-earth-clouds', load);
  assert.deepEqual(reg.refs(tex).sort(),
    ['continuous-earth-clouds', 'globe:earth-clouds']);
  const queued = [];
  assert.equal(reg.release(tex, 'globe:earth-clouds', t => queued.push(t)), 'held');
  assert.equal(reg.release(tex, 'continuous-earth-clouds', t => queued.push(t)), 'held',
    'globe duplicate still holds after continuous releases');
  assert.equal(queued.length, 0, 'no budgeted dispose while a counted ref remains');
  assert.equal(reg.release(tex, 'globe:earth-clouds', t => queued.push(t)), 'disposed');
  assert.deepEqual(queued, [tex], 'last counted release disposes through budget queue');
  assert.equal(tex.disposed, 0, 'disposeFn owns actual disposal');
});

test('106 concurrent duplicate acquires while load in flight', async () => {
  const reg = R.createSharedTextureRegistry();
  const tex = fakeTex('assets/tex/mars.jpg');
  let loads = 0, settle;
  const load = () => { loads++; return new Promise(ok => { settle = () => ok(tex); }); };
  const p1 = reg.acquire('assets/tex/mars.jpg', 'globe:mars', load);
  const p2 = reg.acquire('assets/tex/mars.jpg', 'globe:mars', load);
  await new Promise(r => setImmediate(r));
  settle();
  assert.deepEqual(await Promise.all([p1, p2]), [tex, tex]);
  assert.equal(loads, 1, 'one in-flight load joined by duplicate acquire');
  assert.equal(reg.release(tex, 'globe:mars'), 'held');
  assert.equal(tex.disposed, 0);
  assert.equal(reg.release(tex, 'globe:mars'), 'disposed');
  assert.equal(tex.disposed, 1);
});

test('106 failed load clears duplicate counts; retry starts clean', async () => {
  const reg = R.createSharedTextureRegistry();
  const tex = fakeTex('assets/tex/venus.jpg');
  let attempts = 0;
  const flaky = async () => {
    attempts++;
    if (attempts === 1) throw new Error('net');
    return tex;
  };
  const p1 = reg.acquire('assets/tex/venus.jpg', 'globe:venus', flaky);
  const p2 = reg.acquire('assets/tex/venus.jpg', 'globe:venus', flaky);
  await assert.rejects(p1, /net/);
  await assert.rejects(p2, /net/);
  assert.equal(reg.report().entries, 0, 'failed entry and its counts cleared');
  assert.equal(await reg.acquire('assets/tex/venus.jpg', 'globe:venus', flaky), tex);
  assert.deepEqual(reg.report().textures[0].refCounts, { 'globe:venus': 1 },
    'no stale duplicate count carried into retry');
  assert.equal(reg.release(tex, 'globe:venus'), 'disposed');
  assert.equal(tex.disposed, 1);
});

test('106 distinct-owner cap preserved; duplicate at cap frees no slot early', async () => {
  const reg = R.createSharedTextureRegistry();
  const tex = fakeTex('assets/tex/earth.jpg');
  const load = async () => tex;
  for (let i = 0; i < 1024; i++) {
    await reg.acquire('assets/tex/earth.jpg', 'owner:' + i, load);
  }
  await assert.rejects(reg.acquire('assets/tex/earth.jpg', 'owner:1024', load),
    /owner limit/, 'new distinct owner past cap still refused');
  assert.equal(reg.hold(tex, 'owner:new'), false);
  assert.equal(await reg.acquire('assets/tex/earth.jpg', 'owner:0', load), tex,
    'existing owner duplicate acquire still admitted at cap');
  assert.equal(reg.refs(tex).length, 1024, 'duplicate adds no distinct owner');
  assert.equal(reg.release(tex, 'owner:0'), 'held');
  assert.equal(reg.refs(tex).length, 1024,
    'one release of a duplicated owner frees no distinct slot');
  await assert.rejects(reg.acquire('assets/tex/earth.jpg', 'owner:1024', load),
    /owner limit/);
  assert.equal(reg.release(tex, 'owner:0'), 'held',
    'second paired release drops the distinct owner');
  assert.equal(reg.refs(tex).length, 1023);
  assert.equal(await reg.acquire('assets/tex/earth.jpg', 'owner:1024', load), tex,
    'freed slot admits the new owner');
  assert.equal(tex.disposed, 0);
});

test('106 owner preset exact and clean', () => {
  const s = W.summaryText({ dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 27500, onboard: 2562, kit: 24938,
    dv: 3787, req: 3132, reqKg: 17355, flown: 37987,
    vehicle: 'falcon-heavy', reserveT: 30, targetAltKm: 200 });
  assert.equal(24938 + 2562, 27500);
  assert.equal(s.warn, false, s.line);
  assert.match(s.line, /kit 24,938 kg \(27,500 kg total incl\. 2,562 onboard\)/);
  assert.match(s.line, /flown 37,987 kg/);
});
