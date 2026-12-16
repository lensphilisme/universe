import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const app = readFileSync('app.js', 'utf8');
const index = readFileSync('index.html', 'utf8');

/* Owner mandate 2026-12-15: anticipate failure, stop crashing.
 * Each test replays a recorded owner-log state and proves the
 * guard fires BEFORE the historical failure point. */

test('pad kill state (43 s, queue running, warmup 3/15, 458 MiB, fps 1): capsule load deferred', () => {
  const state = { mobile: true, phase: 'launch:On the pad', airborne: false, warp: 1, fps: 1,
    residency: { textureMiBEstimate: 458.3 }, programs: 80,
    queue: { running: 1, queued: 20 }, warmup: { complete: false },
    earthTiles: { resident: 26 } };
  const a = A.assess(state);
  assert.ok(['pressure', 'critical'].includes(a.level), a.level);
  const d = A.heavyLoadDecision(state, 'capsule');
  assert.equal(d.allow, false);
  assert.match(d.reason, /queue-running|warmup|fps/);
});

test('capsule-memory-1 pad state (running 0, queued 19 held, warm complete): idle window fires', () => {
  const state = { mobile: true, phase: 'launch:On the pad', airborne: false, warp: 1, fps: 25.6,
    residency: { textureMiBEstimate: 458.3 }, programs: 80,
    queue: { running: 0, queued: 19 }, warmup: { complete: true },
    earthTiles: { resident: 82 } };
  assert.equal(A.idleWindow(state).idle, true, 'held queued jobs are not load');
  assert.equal(A.heavyLoadDecision(state, 'capsule').allow, true);
});

test('separation kill states (239 s / 243 s, warp 10,000x): load NOT stacked on separation', () => {
  for (const s of [
    { phase: 'launch:Boostback burn', programs: 171, earthTiles: { resident: 94 }, fps: 15.2 },
    { phase: 'launch:MAX-Q', programs: 107, earthTiles: { resident: 82 }, fps: 20.1 },
  ]) {
    const state = { mobile: true, airborne: true, warp: 10000,
      residency: { textureMiBEstimate: 458.3 },
      queue: { running: 0, queued: 19 }, warmup: { complete: true }, ...s };
    const d = A.heavyLoadDecision(state, 'capsule');
    assert.equal(d.allow, false, JSON.stringify(s));
    assert.match(d.reason, /burst-phase|airborne/);
  }
});

test('post-handoff settle window: departure, queue idle, warp 10,000x, healthy fps allows load', () => {
  const state = { mobile: true, airborne: true, phase: 'Departure — moon', warp: 10000, fps: 30,
    residency: { textureMiBEstimate: 347 }, programs: 198,
    queue: { running: 0, queued: 19 }, warmup: { complete: true },
    earthTiles: { resident: 112 } };
  const d = A.heavyLoadDecision(state, 'capsule');
  assert.equal(d.allow, true);
  assert.equal(d.reason, 'post-handoff-settle-window');
});

test('warp churn + tiles at cap + wantedCold: critical, admission minimum, shed far detail', () => {
  const state = { mobile: true, airborne: true, phase: 'Departure — moon', warp: 86400, fps: 26.5,
    residency: { textureMiBEstimate: 458.3 }, programs: 206,
    queue: { running: 0, queued: 19 }, warmup: { complete: true },
    earthTiles: { resident: 112, loading: 0 }, restore: { wantedCold: 1343 } };
  const a = A.assess(state);
  assert.equal(a.level, 'critical', a.reasons.join(','));
  assert.ok(a.actions.includes('shed-far-detail'));
  const adm = A.admission(state);
  assert.equal(adm.tileAdmission, 3);
  assert.equal(adm.holdPlanetIdle, true);
  assert.equal(adm.deferHeavy, true);
});

test('background/resume into ascent is a named signature', () => {
  const state = { mobile: true, airborne: true, phase: 'launch:MAX-Q', warp: 10000, fps: 15.2,
    sinceResumeMs: 11000, residency: { textureMiBEstimate: 458.3 }, programs: 171,
    queue: { running: 0, queued: 19 }, warmup: { complete: true }, earthTiles: { resident: 94 } };
  assert.ok(A.assess(state).reasons.includes('recent-resume-airborne'));
});

test('preflight at ignition/separation names unmet checks and actions before the moment', () => {
  const state = { mobile: true, airborne: false, phase: 'pad', warp: 86400, fps: 16,
    capsuleReady: false, queue: { running: 1, queued: 19 }, warmup: { complete: false },
    earthTiles: { resident: 112 } };
  const pf = A.preflight(state, 'ignition');
  assert.equal(pf.ready, false);
  const byName = Object.fromEntries(pf.checks.map(c => [c.name, c]));
  assert.equal(byName['capsule-ready'].action, 'load-in-pad-idle-window');
  assert.equal(byName['queue-idle'].ok, false);
  assert.equal(byName['tiles-below-cap'].action, 'shed-far-detail-admission');
  const sep = A.preflight({ ...state, airborne: true }, 'separation');
  assert.match(sep.checks.find(c => c.name === 'capsule-ready').action, /never-stack-on-separation/);
});

test('watchdog: anticipation event on rise, hysteresis on recovery, burst coalescing', () => {
  const events = [];
  let now = 0;
  const wd = A.createWatchdog({ record: (t, d) => events.push([t, d]), now: () => now });
  const calm = { mobile: true, phase: 'pad', warp: 1, fps: 26, queue: { running: 0, queued: 19 }, warmup: { complete: true } };
  const bad = { ...calm, airborne: true, phase: 'launch:MAX-Q', warp: 86400, fps: 5,
    residency: { textureMiBEstimate: 458.3 }, programs: 206, earthTiles: { resident: 112 }, restore: { wantedCold: 1343 } };
  wd.sample(calm);
  const r = wd.sample(bad);
  assert.equal(r.level, 'critical');
  assert.ok(events.some(([t, d]) => t === 'anticipation' && d.level === 'critical' && d.actions.includes('defer-heavy-loads')));
  // One calm sample does not lift shedding (no flapping).
  assert.equal(wd.sample(calm).level, 'critical');
  assert.equal(wd.sample(calm).level, 'calm');
  // Burst coalescing: rapid view-switch/restore passes collapse.
  assert.equal(wd.burstGate('view-switch', 2500).allow, true);
  now = 500;
  const coalesced = wd.burstGate('view-switch', 2500);
  assert.equal(coalesced.allow, false);
  assert.equal(coalesced.retryMs, 2000);
  now = 2600;
  assert.equal(wd.burstGate('view-switch', 2500).allow, true);
});

test('desktop capsule route unchanged', () => {
  const state = { mobile: false, airborne: true, phase: 'launch:MAX-Q', warp: 10000,
    queue: { running: 1, queued: 20 }, warmup: { complete: false } };
  assert.equal(A.heavyLoadDecision(state, 'capsule').allow, true);
});

test('wiring: module loaded, watchdog samples snapshots, preflights, shed paths', () => {
  assert.match(index, /universe-anticipate\.js\?v=2026-12-15-anticipate-1/);
  assert.match(app, /createWatchdog/);
  assert.match(app, /snapshotState\.anticipation=anticipateSample/);
  assert.match(app, /anticipatePreflight\('ignition'\)/);
  assert.match(app, /anticipatePreflight\('separation'\)/);
  assert.match(app, /anticipatePreflight\('handoff'\)/);
  assert.match(app, /action:'defer-capsule-load'/);
  assert.match(readFileSync('universe-earth-tiles.js', 'utf8'), /__anticipateAdmission/);
  assert.match(readFileSync('universe-scene-lod.js', 'utf8'), /__anticipateAdmission/);
  assert.match(readFileSync('universe-runtime.js', 'utf8'), /holdPlanetIdle/);
  // No quality cut anywhere in the guard: no resolution/texture-tier writes.
  const mod = readFileSync('universe-anticipate.js', 'utf8');
  assert.doesNotMatch(mod, /setPixelRatio|textureLimit|pixelRatio\s*=/);
});

/* Route replay through the actual app.js capsule wiring with the
 * anticipate module present, as on the owner's phone. */
function harness({ queue, warmup, phase }) {
  const start = app.indexOf('async function prepareCleanDragon');
  const end = app.indexOf('async function prepareDragonX', start);
  const events = [], timers = [];
  let loads = 0;
  const ctx = vm.createContext({ console, performance, URLSearchParams,
    setTimeout: (fn) => { timers.push(fn); return timers.length; } });
  ctx.window = ctx; ctx.self = ctx;
  Object.assign(ctx, {
    destinationReturnModel: null, destinationReturnLoad: null,
    physicalTransfer: null, renderer: {}, launchState: { t: 140 },
    launchTelemetry: { phase },
    location: { search: '' },
    document: { hidden: false, getElementById: () => ({ value: 'moon' }) },
    UniverseFlightRecorder: { event: (t, d) => events.push([t, d]), report: () => ({ lastState: {
      phase, warp: 10000, fps: 15.2, programs: 171,
      residency: { textureMiBEstimate: 458.3 }, earthTiles: { resident: 94 } } }) },
    UniverseRuntime: { report: () => ({ mobile: true, texturePromotions: queue }) },
    UniverseAnticipate: A,
    lcSurf: () => ({ effectWarmup: { report: () => warmup } }),
    LunxAssets: { approvedDragonExtract: async () => true, DRAGON_SOURCE: { isolated: 'x' } },
    LunxModel: { loadPhysicalReturn: async () => { loads++; return { group: { visible: false } }; } },
    THREE: {},
  });
  ctx.anticipateState = (extra) => Object.assign({
    mobile: true, hidden: false, airborne: true, warp: 10000, fps: 15.2,
    programs: 171, residency: { textureMiBEstimate: 458.3 }, earthTiles: { resident: 94 },
  }, extra || {});
  vm.runInContext(app.slice(start, end), ctx);
  return { ctx, events, timers, loads: () => loads,
    flush: () => { const t = timers.splice(0); for (const fn of t) fn(); } };
}

test('route: separation trigger on phone defers instead of stacking the fatal parse', async () => {
  const h = harness({ queue: { running: 0, queued: 19 }, warmup: { complete: true }, phase: 'Boostback burn' });
  h.ctx.preloadCapsuleVisual('separation');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(h.loads(), 0, 'duplicate capsule must not parse at separation (proven kill point)');
  assert.ok(h.events.some(([t, d]) => t === 'anticipation' && d.action === 'defer-capsule-load'));
  // Settle window arrives (departure, healthy): deferred check loads.
  h.ctx.launchTelemetry.phase = 'Departure — moon';
  h.ctx.anticipateState = (extra) => Object.assign({
    mobile: true, hidden: false, airborne: true, warp: 10000, fps: 30,
    programs: 198, residency: { textureMiBEstimate: 347 }, earthTiles: { resident: 112 },
  }, extra || {});
  h.flush();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(h.loads(), 1, 'load runs in post-handoff settle window');
  assert.ok(h.events.some(([t, d]) => t === 'anticipation' && d.action === 'capsule-load-window'));
});
