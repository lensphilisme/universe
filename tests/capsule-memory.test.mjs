import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

/* Owner log 2026-12-16 02:04Z (return-button-2, iPhone): pad tab
 * kill at 43 s, capsule preload loading, texture queue 20 waiting,
 * shader warmup 3/15, 458 MiB referenced textures, fps 1. The
 * capsule-visible pad preload stacked a duplicate 53 MB capsule
 * parse on the gate queue/warmup at peak pad residency; before
 * that fix the pad survived. Fix: on mobile defer preload until
 * queue drained + warmup complete on the pad, with a centre-
 * separation backstop before capsule separation. Same model and
 * textures — no quality cut, later start. */

const app = readFileSync('app.js', 'utf8');

test('mobile pad preload defers past queue/warmup; separation backstop wired', () => {
  assert.match(app, /state:'deferred',reason/);
  assert.match(app, /texturePromotions/);
  assert.match(app, /warm\.complete/);
  assert.match(app, /preloadCapsuleVisual\('separation'\)/);
  // Desktop/idle route and existing guards unchanged.
  assert.match(app, /preloadCapsuleVisual\('pad-ready'\)/);
  assert.match(app, /__lcContinueArmed===false\)return/);
  assert.match(app, /dest==='manual'\)return/);
});

function harness({ mobile, queue, warmup }) {
  const start = app.indexOf('async function waitHeavyWindow'); /* central heavy gate included */
  const end = app.indexOf('async function prepareDragonX', start);
  assert.ok(start >= 0 && end > start);
  const events = [];
  let loads = 0;
  const timers = [];
  const ctx = vm.createContext({
    console, performance, URLSearchParams,
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
  });
  ctx.window = ctx; ctx.self = ctx;
  Object.assign(ctx, {
    destinationReturnModel: null, destinationReturnLoad: null,
    physicalTransfer: null, renderer: {}, launchState: null,
    location: { search: '' },
    document: { hidden: false, getElementById: () => ({ value: 'moon' }) },
    UniverseFlightRecorder: { event: (t, d) => events.push([t, d]) },
    UniverseRuntime: { report: () => ({ mobile, texturePromotions: queue }) },
    lcSurf: () => ({ effectWarmup: { report: () => warmup } }),
    LunxAssets: {
      approvedDragonExtract: async () => true,
      DRAGON_SOURCE: { isolated: 'lunx-dragon-v60' },
    },
    LunxModel: { loadPhysicalReturn: async () => { loads++; return { group: { visible: false } }; } },
    THREE: {},
  });
  vm.runInContext(app.slice(start, end), ctx);
  const flushTimers = () => { const t = timers.splice(0); for (const fn of t) fn(); };
  return { ctx, events, flushTimers, loads: () => loads, setQueue: q => { queue = q; }, setWarmup: w => { warmup = w; } };
}

test('mobile: no capsule load while queue/warmup busy on pad; loads once idle', async () => {
  const h = harness({ mobile: true, queue: { running: 1, queued: 20 }, warmup: { complete: false } });
  h.ctx.preloadCapsuleVisual('pad-ready');
  assert.ok(h.events.some(([t, d]) => t === 'capsule-visual' && d.state === 'deferred'));
  h.flushTimers();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(h.loads(), 0, 'duplicate capsule must not parse during gate queue/warmup');
  h.setQueue({ running: 0, queued: 19 }); /* stale held jobs: promotionAllowed blocks planet/idle in Simulation, queued never drains on pad (owner log capsule-memory-1) */
  h.setWarmup({ complete: true });
  h.flushTimers();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(h.loads(), 1, 'preload runs once running==0 + warm complete despite stale queued 19, before separation');
});

test('mobile legacy fallback (no anticipate module): separation trigger loads', async () => {
  const h = harness({ mobile: true, queue: { running: 1, queued: 20 }, warmup: { complete: false } });
  h.ctx.preloadCapsuleVisual('pad-ready');
  h.ctx.launchState = { t: 5 };
  h.flushTimers();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(h.loads(), 0, 'no deferred load stacked on ascent');
  h.ctx.preloadCapsuleVisual('separation');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(h.loads(), 1, 'separation backstop starts load before capsule separation');
});

test('desktop: pad preload unchanged (idle callback route, no deferral)', async () => {
  const h = harness({ mobile: false, queue: { running: 1, queued: 20 }, warmup: { complete: false } });
  h.ctx.preloadCapsuleVisual('pad-ready');
  assert.ok(!h.events.some(([, d]) => d.state === 'deferred'));
  h.flushTimers();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(h.loads(), 1, 'desktop preloads as before');
});
