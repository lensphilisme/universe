/* Flight recorder (2026-12-12): one rolling log rewritten each
 * session, flushed continuously so it survives an iOS tab kill;
 * previous unclean session surfaced for copy/download. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createFlightRecorder, formatLog, sanitize } = require('../universe-flight-recorder.js');

function harness(opts = {}) {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  let now = 0, wall = 1765570000000;
  const rec = createFlightRecorder({
    storage,
    now: () => now,
    wallNow: () => wall,
    setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {},
    ...opts,
  });
  return { rec, storage, store, advance: (ms) => { now += ms; wall += ms; } };
}

test('one rolling log: each session overwrites the previous clean session', () => {
  const { rec, advance } = harness();
  rec.start('simulation', { userAgent: 'iPhone' });
  rec.event('gate', { state: 'loading' }, true);
  rec.cleanExit('pagehide');
  advance(1000);
  rec.start('simulation', { userAgent: 'iPhone' });
  const log = rec.currentLog();
  assert.match(log, /Mode: simulation/);
  assert.equal((log.match(/\] session /g) || []).length, 1, 'only the new session is in the file');
  assert.ok(rec.previousUnclean(), 'previous log kept across refresh/new session (owner)');
});

test('unclean shutdown is detected on next load and preserved across a new session', () => {
  const { rec, storage } = harness();
  rec.start('simulation', { userAgent: 'iPhone 12 mini' });
  rec.setProvider(() => ({ phase: 'launch:On the pad', residency: { textures: 900, textureMiBEstimate: 700 } }));
  rec.snapshot('manual');
  rec.flush();
  // Tab killed: no cleanExit. Next page load = new recorder, same storage.
  const rec2 = createFlightRecorder({
    storage, setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {},
  });
  assert.ok(rec2.previousUnclean(), 'previous session surfaced as unclean');
  const prevLog = rec2.previousLog();
  assert.match(prevLog, /Ended cleanly: NO/);
  assert.match(prevLog, /textureMiBEstimate/);
  assert.match(prevLog, /cause must be inferred/);
  // Starting a new session must not destroy the evidence before copy.
  rec2.start('simulation', {});
  assert.ok(rec2.previousUnclean(), 'evidence kept inside the same single record');
  rec2.clearPrevious();
  assert.equal(rec2.previousUnclean(), null);
});

test('ring buffer caps events and total bytes', () => {
  const { rec } = harness({ maxEvents: 50, maxBytes: 20000, eventRatePerSec: 100000 });
  rec.start('simulation', {});
  for (let i = 0; i < 400; i++) rec.event('snapshot', { i, blob: 'x'.repeat(200) });
  rec.flush();
  assert.ok(rec.current().events.length <= 50, 'event ring capped');
  const payload = JSON.stringify(rec._payload());
  assert.ok(payload.length <= 20000, 'payload bytes capped, got ' + payload.length);
  assert.equal(rec.current().events.at(-1).data.i, 399, 'newest events retained');
});

test('event rate cap drops and accounts, critical events bypass', () => {
  const { rec } = harness({ eventRatePerSec: 5 });
  rec.start('simulation', {});
  let accepted = 0;
  for (let i = 0; i < 50; i++) if (rec.event('queue', { i })) accepted++;
  assert.equal(accepted, 5);
  assert.equal(rec.report().dropped, 45);
  assert.equal(rec.event('error', { message: 'boom' }, true), true, 'critical bypasses the cap');
});

test('sanitize strips sensitive keys and bounds strings/depth', () => {
  const out = sanitize({ token: 'abc', email: 'a@b.c', ok: 'x'.repeat(500), nested: { a: { b: { c: { d: 1 } } } } });
  assert.equal(out.token, undefined);
  assert.equal(out.email, undefined);
  assert.equal(out.ok.length, 300);
  assert.equal(out.nested.a.b, '[depth]');
});

test('provider snapshots emit sampled camera/phase/lod change events and last state', () => {
  const { rec, advance } = harness();
  rec.start('simulation', {});
  let dist = 300, phase = 'launch:On the pad', transitions = 10;
  rec.setProvider(() => ({
    phase, camera: { mode: 'ground', target: 'ground', distanceM: dist },
    lod: { transitions, hidden: { detail: 5 }, pendingShow: 0 },
    residency: { textures: 100 }, queue: { running: 1, queued: 2 },
  }));
  rec.snapshot('manual');
  advance(2000); dist = 30; phase = 'launch:Ascent'; transitions = 140;
  rec.snapshot('manual');
  const types = rec.current().events.map((e) => e.type);
  assert.ok(types.includes('camera'), 'camera approach sampled into the log');
  assert.ok(types.includes('phase'));
  assert.ok(types.includes('lod'));
  const lod = rec.current().events.find((e) => e.type === 'lod');
  assert.equal(lod.data.transitionsDelta, 130);
  assert.equal(rec.current().lastState.camera.distanceM, 30);
});

test('frame stats summarise median/p95/long frames without per-frame strings', () => {
  const { rec } = harness();
  rec.start('simulation', {});
  for (let i = 0; i < 100; i++) rec.frame(16);
  rec.frame(120); rec.frame(200);
  const f = rec.report().frame;
  assert.equal(f.medianMs, 16);
  assert.ok(f.p95Ms >= 16);
  assert.equal(f.longFrames, 2);
  assert.equal(f.frames, 102);
});

test('clean exit then resume (tab hidden/shown) does not fake a crash', () => {
  const { rec, storage } = harness();
  rec.start('simulation', {});
  rec.cleanExit('visibility-hidden');
  rec.resume('visibility-visible');
  rec.flush();
  const rec2 = createFlightRecorder({
    storage, setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {},
  });
  assert.ok(rec2.previousUnclean(), 'resumed session that later dies is still unclean');
  rec.cleanExit('pagehide');
  const rec3 = createFlightRecorder({
    storage, setTimeout: () => null, clearTimeout: () => {},
    setInterval: () => null, clearInterval: () => {},
  });
  assert.ok(rec3.previousUnclean(), 'clean exit log persists across refresh (owner)'); assert.equal(rec3.previousUnclean().cleanExit,true);
});

test('formatLog is the single copy/download payload', () => {
  const { rec } = harness();
  rec.start('observation', { userAgent: 'test' });
  rec.event('mode', { from: 'solar', to: 'moons' }, true);
  const log = rec.currentLog();
  assert.match(log, /UNIVERSE FLIGHT RECORDER/);
  assert.match(log, /Mode: observation/);
  assert.match(log, /last known state/);
  assert.equal(formatLog(null).includes('no session'), true);
});
