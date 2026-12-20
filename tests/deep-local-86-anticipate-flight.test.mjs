import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const A = createRequire(import.meta.url)('../universe-anticipate.js');

/* deep-local-86: universe-anticipate-flight.js audit.
 * Golden sane behaviour first, then the bounds/NaN/reentrancy/
 * queue-drain/phase-gate/allocation faults the audit found. */

const base = { constrained: true, mobile: true, phase: 'pad', warmComplete: true,
  queueRunning: 0, tilesCap: 112, tilesResident: 10, evictionPending: 0,
  fps: 30, launchT: -60 };

test('86 golden: pad idle, separation defer, settle, desktop route, targets', () => {
  const pad = { mobile: true, phase: 'launch:On the pad', warp: 1, fps: 25.6,
    residency: { textureMiBEstimate: 458.3 }, programs: 80,
    queue: { running: 0, queued: 19 }, warmup: { complete: true },
    earthTiles: { resident: 82 } };
  assert.equal(A.idleWindow(pad).idle, true, 'held queued jobs are not load');
  assert.deepEqual(A.heavyLoadDecision(pad, 'capsule'),
    { allow: true, reason: 'proven-idle-window', level: 'watch', retryMs: 0 });
  const sep = { ...pad, airborne: true, phase: 'launch:Boostback burn', warp: 10000, fps: 15.2 };
  assert.equal(A.heavyLoadDecision(sep, 'capsule').allow, false);
  const settle = { mobile: true, airborne: true, handedOff: true, phase: 'Departure — moon',
    warp: 10000, fps: 30, residency: { textureMiBEstimate: 347 }, programs: 198,
    queue: { running: 0, queued: 19 }, warmup: { complete: true }, earthTiles: { resident: 64 } };
  assert.equal(A.heavyLoadDecision(settle, 'capsule').reason, 'post-handoff-settle-window');
  assert.equal(A.heavyLoadDecision({ mobile: false, airborne: true, phase: 'launch:MAX-Q',
    queue: { running: 1 }, warmup: { complete: false } }, 'capsule').allow, true,
    'desktop proven route unchanged');
  assert.equal(A.residentTarget({ ...base, evictionPending: 1436 }), 63);
  assert.equal(A.residentTarget({ ...base, totalMiB: 1200 }), 50);
  assert.equal(A.residentTarget({ ...base, totalMiB: 1200, censusAgeMs: 45000 }), 112);
  assert.deepEqual([1, 1000, 10000, 86400].map(w => A.admission({ mobile: true, warp: w }).tileAdmission),
    [12, 12, 3, 1]);
  assert.deepEqual(A.destinationPrebuildIds('moon', ['earth'], ['earth', 'sun', 'moon']), ['sun', 'moon']);
  assert.deepEqual(A.handoffPlan({ mobile: true }).steps.slice(0, 3),
    ['release-launch-residency', 'drain-evictions', 'activate-transfer']);
});

test('86 NaN: optional readings are unknown, never zero; phase cannot throw', () => {
  assert.doesNotThrow(() => A.signals({ phase: 123 }));
  assert.equal(A.signals({ phase: 123 }).phase, '123');
  assert.equal(A.signals({ ...base, launchT: NaN }).launchT, null);
  assert.equal(A.heavyLoadDecision({ ...base, launchT: NaN }, 'capsule').allow, true,
    'launchT NaN was T+0: terminal-count blocker forever');
  assert.equal(A.signals({ ...base, launchT: Infinity }).launchT, null);
  assert.equal(A.signals({ ...base, fps: NaN }).fps, null);
  assert.equal(A.heavyLoadDecision({ ...base, totalMiB: 942, programs: 160, fps: NaN }, 'compile').allow,
    true, 'fps NaN was 0 and blocked the fps-unknown pressure exception');
  assert.equal(A.signals({ ...base, censusAgeMs: NaN }).censusAgeMs, null);
  assert.equal(A.signals({ ...base, sinceResumeMs: NaN }).sinceResumeMs, null);
  assert.ok(!A.assess({ ...base, airborne: true, sinceResumeMs: NaN }).reasons
    .includes('recent-resume-airborne'));
  assert.equal(A.signals({ ...base, warp: NaN }).warp, 86400, 'corrupt warp is churn-unknown, not 1x');
  assert.equal(A.admission({ ...base, warp: Infinity }).tileAdmission, 1);
  assert.equal(A.signals({}).warp, 1, 'missing warp keeps the 1x default');
  assert.doesNotThrow(() => A.assess('nope'));
  assert.doesNotThrow(() => A.assess({ residency: 7, queue: 'x', earthTiles: null, warmup: 3 }));
});

test('86 bounds: counts clamped/floored, cap positive, flat fields, corrupt flat hides nothing', () => {
  const g = A.signals({ ...base, programs: 160.7, tilesCap: -10, tilesResident: -5,
    queueRunning: -1, evictionPending: -3, totalMiB: -100 });
  assert.equal(g.programs, 160);
  assert.equal(g.tilesCap, 112, 'negative cap is a missing cap');
  assert.equal(g.tilesResident, 0);
  assert.equal(g.queueRunning, 0);
  assert.equal(g.evictionPending, 0);
  assert.equal(g.totalMiB, 0);
  assert.equal(A.assess({ ...base, tilesCap: -10, tilesResident: 0 }).score, 0,
    'tilesCap -10 scored tiles-near-cap + tiles-at-cap');
  assert.equal(A.residentTarget({ ...base, tilesCap: -10, evictionPending: 600 }), 63,
    'was -6: a negative shed target');
  assert.equal(A.signals({ mobile: true, earthTiles: { resident: 5, cap: 0 }, tilesCap: 224 }).tilesCap, 224);
  /* Flat partial states (deep-local-72/73 base shape) were
   * silently ignored for queue/tiles. */
  const flat = A.signals({ mobile: true, queueRunning: 2, tilesResident: 99, tilesLoading: 3, tilesBuildQueued: 4 });
  assert.deepEqual([flat.queueRunning, flat.tilesResident, flat.tilesLoading, flat.tilesBuildQueued], [2, 99, 3, 4]);
  assert.equal(A.idleWindow({ ...base, queueRunning: 1 }).idle, false);
  /* A corrupt flat field must not hide a valid nested reading. */
  assert.equal(A.signals({ mobile: true, textureMiB: NaN,
    residency: { censusFlightTextureMiBEstimate: 500 } }).textureMiB, 500);
  assert.equal(A.signals({ mobile: true, evictionPending: NaN,
    gpuRelease: { disposeQueued: 400 }, restore: { evictQueued: 100 } }).evictionPending, 500);
});

test('86 drain gate: no heavy start on undrained evictions, idle or settle', () => {
  assert.deepEqual(A.idleWindow({ ...base, evictionPending: 1436 }).blockers, ['evictions-undrained']);
  const d = A.heavyLoadDecision({ ...base, evictionPending: 1436 }, 'capsule');
  assert.equal(d.allow, false, 'watch-level backlog started the capsule parse');
  assert.equal(d.reason, 'defer-evictions-undrained');
  const settle = { ...base, airborne: true, handedOff: true, phase: 'departure', evictionPending: 5 };
  assert.equal(A.heavyLoadDecision(settle, 'capsule').allow, false);
  assert.equal(A.heavyLoadDecision({ ...settle, evictionPending: 0 }, 'capsule').allow, true,
    'drained settle still opens');
  assert.equal(A.heavyLoadDecision({ mobile: false, phase: 'pad', fps: 30, evictionPending: 500 },
    'capsule').allow, true, 'desktop proven route unchanged');
});

test('86 resident target monotonic: more backlog never sheds less', () => {
  const targets = [0, 50, 100, 500, 5000].map(e =>
    A.residentTarget({ ...base, totalMiB: 1200, evictionPending: e }));
  assert.deepEqual(targets, [50, 50, 50, 50, 50], 'was 50 -> 84 at 100 queued evictions');
  assert.equal(A.residentTarget({ ...base, evictionPending: 100 }), 84);
  assert.equal(A.residentTarget({ ...base, evictionPending: 500 }), 63);
});

test('86 phase gates: constrained warmup-unknown, preflight warmup after handoff', () => {
  const weak = { constrained: true, mobile: false, phase: 'pad', fps: 30, launchT: -60 };
  assert.deepEqual(A.idleWindow(weak).blockers, ['warmup-unknown'],
    'batch50 weak desktop gates like mobile; unknown warmup read idle');
  assert.equal(A.heavyLoadDecision(weak, 'capsule').allow, false);
  assert.equal(A.heavyLoadDecision({ ...weak, warmComplete: true }, 'capsule').allow, true);
  const pf = A.preflight({ ...base, handedOff: true, airborne: true, warmComplete: false,
    capsuleReady: true }, 'handoff');
  assert.equal(pf.checks.find(c => c.name === 'warmup-complete').ok, true,
    'launch warmup can never complete after handoff: no forever-unready latch');
  assert.equal(pf.ready, true);
});

test('86 watchdog: held tier applies whole until recovery proven', () => {
  const wd = A.createWatchdog({});
  const bad = { ...base, airborne: true, phase: 'launch:MAX-Q', warp: 86400, fps: 5,
    textureMiB: 500, programs: 206, tilesResident: 112, wantedCold: 1343 };
  assert.equal(wd.sample(bad).admission.tileAdmission, 1);
  const held = wd.sample({ ...base, programs: 10 });
  assert.equal(held.level, 'critical');
  assert.equal(held.sampledLevel, 'calm');
  assert.deepEqual([held.admission.tileAdmission, held.admission.scanIntervalMs,
    held.admission.noNewPrograms, held.admission.residentTarget], [1, 1000, true, 63],
    'one calm sample lifted scan/noNewPrograms while level held critical');
  assert.equal(wd.sample({ ...base, programs: 10 }).level, 'calm', 'two falls recover');
  const wd2 = A.createWatchdog({});
  wd2.sample({ ...base, totalMiB: 942, programs: 160 });
  const heldP = wd2.sample({ ...base, programs: 10 });
  assert.equal(heldP.level, 'pressure');
  assert.ok(heldP.admission.scanIntervalMs >= 250 && heldP.admission.tileAdmission <= 6);
});

test('86 watchdog: throwing/non-function recorder and clock cannot break sample/burst', () => {
  const wd = A.createWatchdog({ record: () => { throw Error('rec'); } });
  const r = wd.sample({ ...base, programs: 300, tilesResident: 112, warp: 86400, fps: 5 });
  assert.equal(r.level, 'critical');
  assert.ok(r.admission, 'admission built despite recorder throw');
  assert.equal(wd.report().events, 1);
  assert.doesNotThrow(() => A.createWatchdog({ record: 'x', now: 'y' }).sample(base));
  const wd2 = A.createWatchdog({ now: () => NaN });
  assert.equal(wd2.burstGate('view', 2500).allow, true);
  assert.equal(wd2.burstGate('view', 2500).allow, false, 'NaN clock falls back, gate still coalesces');
});

test('86 watchdog reentrancy: recorder re-entering sample cannot rewrite the outer result', () => {
  let wd, inner = null;
  wd = A.createWatchdog({ record: () => { if (!inner) inner = wd.sample({ ...base, programs: 10 }); } });
  const outer = wd.sample({ ...base, programs: 300, tilesResident: 112, warp: 86400, fps: 5 });
  assert.equal(outer.level, 'critical');
  assert.equal(outer.admission.level, 'critical');
  assert.equal(outer.admission.tileAdmission, 1);
  assert.ok(inner, 'inner sample ran');
});

test('86 burst gate: proto keys, backwards clock, finite retry, bounded keys', () => {
  let now = 0;
  const wd = A.createWatchdog({ now: () => now });
  assert.equal(wd.burstGate('__proto__', 2500).allow, true);
  assert.equal(wd.burstGate('__proto__', 2500).allow, false, '__proto__ never coalesced as {} key');
  assert.equal(wd.burstGate('toString', 2500).allow, true);
  now = 500;
  assert.equal(wd.burstGate('toString', 2500).retryMs, 2000);
  now = -100000;
  assert.equal(wd.burstGate('toString', 2500).allow, true, 'backwards clock resets, never extends block');
  assert.ok(Number.isFinite(wd.burstGate('x', Infinity).retryMs));
  assert.equal(wd.burstGate('y', NaN).allow, true);
  const wd2 = A.createWatchdog({ now: () => 0 });
  for (let i = 0; i < 300; i++) wd2.burstGate('k' + i, 60000);
  assert.equal(wd2.burstGate('k0', 60000).allow, true, 'oldest key evicted past the 256 cap');
  assert.equal(wd2.burstGate('k299', 60000).allow, false, 'recent keys still coalesce');
});

test('86 destination ids: malformed lists cannot substring-match or throw', () => {
  assert.deepEqual(A.destinationPrebuildIds('moon', 'earth', 'earth sun moon'), []);
  assert.deepEqual(A.destinationPrebuildIds('moon', {}, 123), []);
  assert.deepEqual(A.destinationPrebuildIds(123, [], [123, 'earth', 'sun']), []);
  assert.deepEqual(A.destinationPrebuildIds('manual', [], ['earth', 'sun']), []);
  assert.deepEqual(A.destinationPrebuildIds('earth', [], ['earth', 'sun']), ['earth', 'sun']);
});

test('86 allocation: composite decisions read the snapshot once', () => {
  let reads = 0;
  const state = { ...base };
  Object.defineProperty(state, 'programs', { get() { reads++; return 160; } });
  A.admission(state); assert.equal(reads, 1, 'admission was 4 signals + 2 assess');
  reads = 0; A.heavyLoadDecision(state, 'compile'); assert.equal(reads, 1);
  reads = 0; A.preflight(state, 'ignition'); assert.equal(reads, 1);
  reads = 0; A.createWatchdog({}).sample(state); assert.equal(reads, 1, 'watchdog was 5 signals + 3 assess');
  reads = 0; A.residentTarget(state); assert.equal(reads, 1);
});
