import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const anticipate = read('universe-anticipate.js');
const Anticipate = require('../universe-anticipate.js');

/* Polish41 screen wake lock: the OS auto-lock must not hide/freeze
 * the tab during hands-off motion (ascent, warp cruise, return,
 * transfer, voyage). Guard policy is driven here with a fake
 * navigator/document/sentinel; app.js wiring is pinned by source. */

const tick = () => new Promise(r => setImmediate(r));

function fakeSentinel() {
  const listeners = {};
  return {
    released: false, releaseCalls: 0,
    addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
    fire: type => (listeners[type] || []).forEach(fn => fn()),
    release() { this.releaseCalls++; this.released = true; return Promise.resolve(); },
  };
}
function fakeNav(impl) {
  const calls = [];
  return {
    calls,
    wakeLock: { request: type => { calls.push(type); return impl(); } },
  };
}
function makeGuard(nav, doc = { hidden: false }, extra = {}) {
  const records = [];
  let now = 0;
  const guard = Anticipate.createWakeLockGuard({
    navigator: nav, document: doc,
    record: (type, data) => records.push({ type, ...data }),
    now: () => now, retryMs: 30000, ...extra,
  });
  return { guard, records, advance: ms => { now += ms; } };
}

test('acquires once while wanted, steady per-frame sync is a no-op', async () => {
  const s = fakeSentinel();
  const nav = fakeNav(() => Promise.resolve(s));
  const { guard, records } = makeGuard(nav);
  assert.equal(guard.supported(), true);
  guard.sync(true, 'hands-off-motion');
  guard.sync(true, 'hands-off-motion'); // pending: no second request
  await tick();
  assert.deepEqual(nav.calls, ['screen']);
  assert.equal(guard.held(), true);
  for (let i = 0; i < 120; i++) guard.sync(true, 'hands-off-motion');
  assert.equal(nav.calls.length, 1, 'held lock never re-requests per frame');
  assert.deepEqual(records.map(r => r.state), ['acquired']);
  assert.equal(guard.report().acquisitions, 1);
});

test('releases when motion ends or pauses; re-acquires on next flight', async () => {
  const sentinels = [fakeSentinel(), fakeSentinel()];
  const nav = fakeNav(() => Promise.resolve(sentinels.shift()));
  const { guard, records } = makeGuard(nav);
  guard.sync(true); await tick();
  guard.sync(false, 'idle');
  assert.equal(guard.held(), false);
  guard.sync(false, 'idle'); // idempotent
  guard.sync(true, 'hands-off-motion'); await tick();
  assert.equal(guard.held(), true);
  assert.equal(nav.calls.length, 2);
  assert.deepEqual(records.map(r => r.state), ['acquired', 'released', 'acquired']);
  const r = guard.report();
  assert.equal(r.acquisitions, 2); assert.equal(r.releases, 1);
  assert.equal(r.systemReleases, 0, 'manual release is not a system release');
});

test('want flipping false while request is in flight drops the late sentinel', async () => {
  const s = fakeSentinel();
  let resolveReq;
  const nav = fakeNav(() => new Promise(r => { resolveReq = r; }));
  const { guard } = makeGuard(nav);
  guard.sync(true);
  guard.sync(false, 'paused'); // user paused before the lock landed
  resolveReq(s); await tick();
  assert.equal(s.releaseCalls, 1, 'late sentinel released, never held');
  assert.equal(guard.held(), false);
  assert.equal(guard.report().acquisitions, 0);
});

test('system release (hide/low battery) re-acquires on next visible sync', async () => {
  const sentinels = [fakeSentinel(), fakeSentinel()];
  const nav = fakeNav(() => Promise.resolve(sentinels[nav.calls.length - 1] || sentinels[1]));
  const doc = { hidden: false };
  const { guard, records } = makeGuard(nav, doc);
  guard.sync(true); await tick();
  assert.equal(guard.held(), true);
  doc.hidden = true;
  sentinels[0].released = true; sentinels[0].fire('release'); // OS took it
  assert.equal(guard.held(), false);
  guard.sync(true); // still hidden: spec would reject, do not request
  assert.equal(nav.calls.length, 1);
  doc.hidden = false;
  guard.sync(true); await tick(); // back visible mid-flight
  assert.equal(guard.held(), true);
  assert.equal(nav.calls.length, 2);
  assert.deepEqual(records.map(r => r.state),
    ['acquired', 'system-released', 'acquired']);
  assert.equal(guard.report().systemReleases, 1);
});

test('stale sentinel.released without an event is never trusted as held', async () => {
  const sentinels = [fakeSentinel(), fakeSentinel()];
  let i = 0;
  const nav = fakeNav(() => Promise.resolve(sentinels[i++]));
  const { guard } = makeGuard(nav);
  guard.sync(true); await tick();
  sentinels[0].released = true; // released silently, no event fired
  guard.sync(true); await tick();
  assert.equal(nav.calls.length, 2, 're-acquired instead of trusting stale sentinel');
  assert.equal(guard.held(), true);
  assert.equal(guard.report().systemReleases, 1);
});

test('rejection is caught, counted, and retried at most once per retry window', async () => {
  let fail = true;
  const s = fakeSentinel();
  const nav = fakeNav(() => fail
    ? Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }))
    : Promise.resolve(s));
  const { guard, records, advance } = makeGuard(nav);
  guard.sync(true); await tick();
  assert.equal(guard.held(), false);
  assert.equal(guard.report().failures, 1);
  for (let i = 0; i < 600; i++) guard.sync(true); // 10 s of frames
  assert.equal(nav.calls.length, 1, 'per-frame sync never spams requests');
  advance(29999); guard.sync(true); await tick();
  assert.equal(nav.calls.length, 1, 'still inside the retry window');
  advance(1); fail = false; guard.sync(true); await tick();
  assert.equal(nav.calls.length, 2, 'one retry after the window');
  assert.equal(guard.held(), true);
  assert.deepEqual(records.map(r => r.state), ['failed', 'acquired']);
  assert.equal(records[0].error, 'NotAllowedError');
});

test('unsupported API is a silent no-op recorded exactly once', async () => {
  for (const nav of [null, {}, { wakeLock: {} }, { wakeLock: { request: 1 } }]) {
    const { guard, records } = makeGuard(nav);
    assert.equal(guard.supported(), false);
    for (let i = 0; i < 10; i++) assert.equal(guard.sync(true), false);
    assert.equal(guard.held(), false);
    assert.deepEqual(records.map(r => r.state), ['unsupported']);
  }
});

test('sync request throw and release rejection never escape the guard', async () => {
  const nav = fakeNav(() => { throw new Error('sync boom'); });
  const { guard } = makeGuard(nav);
  guard.sync(true); await tick();
  assert.equal(guard.report().failures, 1);

  const s = fakeSentinel();
  s.release = () => Promise.reject(new Error('already gone'));
  const nav2 = fakeNav(() => Promise.resolve(s));
  const g2 = makeGuard(nav2).guard;
  g2.sync(true); await tick();
  g2.release('pagehide'); await tick(); // must not reject unhandled
  assert.equal(g2.held(), false);
});

test('app wiring: held only for hands-off motion, released on pagehide', () => {
  assert.match(app, /createWakeLockGuard\(\{/, 'guard constructed in app.js');
  assert.match(app, /navigator:typeof navigator!=='undefined'\?navigator:null,document:document/,
    'real navigator/document injected');
  const sync = app.match(/var wakeWant=[\s\S]*?wakeLockGuard\.sync\(wakeWant/);
  assert.ok(sync, 'per-frame wake sync present in animate');
  const want = sync[0];
  assert.match(want, /UniverseEntry\?\.chosen/, 'never at the entry picker');
  assert.match(want, /!S\.clock\.paused/, 'released while paused'); /* deep-local-65 */
  assert.match(want, /!document\.hidden/, 'never requested while hidden');
  assert.match(want, /S\.flight\.launchActive&&launchState&&\(!launchState\.done/,
    'held through ascent/cruise/return until the mission is done');
  assert.match(want, /S\.flight\.physicalTransfer\|\|observerTransit\|\|S\.flight\.travelAnim/,
    'held through transfers and Observation voyages');
  assert.doesNotMatch(want, /flight\.active/, 'deep-local-101 dead spacecraft-flight term excised');
  assert.doesNotMatch(want, /surfaceActive|simOrbit/,
    'idle surface/orbit viewing does not hold the screen (battery)');
  assert.match(app, /wakeLockGuard\?\.release\('pagehide'\)/,
    'released on pagehide');
  assert.match(anticipate, /createWakeLockGuard: createWakeLockGuard/,
    'exported from UniverseAnticipate (no new shell script)');
});
