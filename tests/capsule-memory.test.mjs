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

test('takeover-9: duplicate preload removed, adoption wired', () => {
  assert.match(app, /duplicate capsule preload removed entirely/);
  assert.match(app, /adoptCapsule/);
  assert.doesNotMatch(app, /capsule-load-window/);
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

test('takeover-9: preload never parses duplicate capsule on any route', async () => {
  for (const mobile of [true, false]) {
    const h = harness({ mobile, queue: { running: 0, queued: 19 }, warmup: { complete: true } });
    h.ctx.preloadCapsuleVisual('pad-ready');
    h.ctx.preloadCapsuleVisual('ignition');
    h.ctx.preloadCapsuleVisual('separation');
    h.flushTimers();
    await new Promise(r => setTimeout(r, 10));
    assert.equal(h.loads(), 0, 'no second capsule parse');
  }
});
