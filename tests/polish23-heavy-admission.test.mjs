/* Polish23 anticipation audit: every heavy-load admission site
 * vs the central heavy gate / drain-before-admit invariant.
 * These tests execute production wiring (anticipate policy,
 * runtime texture queue in a mobile vm, app waitHeavyWindow,
 * lunx cold-restore manager) — not reimplementations. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

test('gate cannot deadlock: heartbeat cannot renew past absolute max hold', () => {
  let now = 0;
  const w = A.createHeavyWindow({ now: () => now, ttlMs: 1000, maxHoldMs: 5000 });
  assert.equal(w.acquire('capsule-preload'), true);
  /* Hung parse, heartbeat interval still firing every 900 ms:
   * TTL never lapses, but the absolute cap opens the gate. */
  for (now = 900; now <= 4900; now += 900) {
    assert.equal(w.touch('capsule-preload'), true);
    assert.equal(w.holder(), 'capsule-preload', 'live holder kept at ' + now);
    assert.equal(w.acquire('destination-building'), false);
  }
  now = 5001;
  assert.equal(w.holder(), null, 'absolute max hold expires despite heartbeat');
  assert.equal(w.acquire('destination-building'), true, 'next heavy job admitted');
  assert.equal(w.report().expiries, 1);
  assert.equal(w.report().maxHoldMs, 5000);
  /* Default cap is finite and ~4x the slowest proven holder. */
  assert.equal(A.createHeavyWindow().report().maxHoldMs, 600000);
});

test('waitHeavyWindow: bounded escape instead of hanging forever', async () => {
  const start = app.indexOf('async function waitHeavyWindow');
  const end = app.indexOf('async function prepareCleanDragon', start);
  const events = [];
  let t = 0;
  const ctx = vm.createContext({
    console, performance,
    setTimeout: (fn) => { fn(); return 1; },
    Date: { now: () => (t += 300000) },
  });
  ctx.window = ctx; ctx.self = ctx;
  ctx.heavyWindow = { acquire: () => false, holder: () => 'stuck-holder', release: () => {} };
  ctx.UniverseFlightRecorder = { event: (ty, d) => events.push([ty, d]) };
  vm.runInContext(app.slice(start, end), ctx);
  await ctx.waitHeavyWindow('capsule-preload'); /* resolves, never hangs */
  assert.ok(events.some(([, d]) => d.action === 'defer-heavy-load'));
  assert.ok(events.some(([, d]) => d.action === 'heavy-gate-escape' && d.holder === 'stuck-holder'),
    'escape recorded with the stuck holder named');
});

test('central admission matrix: one heavy in flight, drain before admit', () => {
  const d = (o) => A.heavyAdmissionDecision({ mobile: true, priority: 30, ...o });
  assert.equal(d({ holder: 'capsule-preload' }).admit, false);
  assert.equal(d({ holder: 'capsule-preload' }).reason, 'heavy-holder-capsule-preload');
  assert.equal(d({ evictionPending: 1436 }).admit, false, 'anticipate-7 backlog holds decode');
  assert.equal(d({ evictionPending: 1 }).admit, false, 'any backlog, not only >=500');
  assert.equal(d({}).admit, true);
  /* Essential/upfront exempt: the entry gate awaits them. */
  assert.equal(d({ priority: 0, holder: 'capsule-preload', evictionPending: 1436 }).admit, true);
  assert.equal(d({ priority: -1, holder: 'capsule-preload' }).admit, true);
  /* Destination-building admits its own approach detail/cloud. */
  assert.equal(d({ priority: 1, holder: 'destination-building' }).admit, true);
  assert.equal(d({ priority: 30, holder: 'destination-building' }).admit, false);
  assert.equal(d({ priority: 1, holder: 'destination-building', evictionPending: 5 }).admit, false,
    'eviction drain still holds approach');
  /* Desktop proven route unchanged. */
  assert.equal(A.heavyAdmissionDecision({ mobile: false, priority: 30, holder: 'capsule-preload', evictionPending: 1436 }).admit, true);
});

test('tile admission: constrained profile holds on any backlog or holder', () => {
  /* Was: below 75% committed admitted on top of the backlog. */
  const held = A.tileAdmissionDecision({ resident: 40, cap: 112, evictionPending: 1436, admissionCap: 6, constrained: true });
  assert.equal(held.admit, 0);
  assert.equal(held.reason, 'eviction-drain-first');
  const byHolder = A.tileAdmissionDecision({ resident: 40, cap: 112, admissionCap: 6, constrained: true, heavyHolder: 'capsule-preload' });
  assert.equal(byHolder.admit, 0);
  assert.equal(byHolder.reason, 'heavy-holder-capsule-preload');
  assert.equal(A.tileAdmissionDecision({ resident: 40, cap: 112, admissionCap: 6, constrained: true }).admit, 6,
    'drained + no holder admits as before');
  /* Warp ramp to 10,000x: admission only shrinks. */
  const byWarp = [1, 100, 1000, 10000].map((w) => A.admission({ mobile: true, warp: w }).tileAdmission);
  assert.ok(byWarp.every((v, i) => i === 0 || v <= byWarp[i - 1]), byWarp.join(','));
  assert.equal(A.admission({ mobile: true, warp: 10000 }).tileAdmission, 3); /* takeover-7 warp admission: 3 at 10,000x */
});

function mobileRuntime() {
  const ctx = vm.createContext({
    console, performance, setTimeout, clearTimeout, URL, URLSearchParams,
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', platform: 'iPhone', maxTouchPoints: 5, hardwareConcurrency: 6 },
    screen: { width: 375, height: 812 },
    devicePixelRatio: 3,
    location: { search: '', href: 'https://example.invalid/' },
    document: { getElementById: () => null },
    localStorage: { getItem: () => null, setItem: () => {} },
  });
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  ctx.UniverseAnticipate = A;
  vm.runInContext(read('universe-runtime.js'), ctx);
  return ctx;
}

test('runtime texture queue: approach held under holder, essential runs, resumes on release', async () => {
  const ctx = mobileRuntime();
  const R = ctx.UniverseRuntime;
  assert.equal(R.mobile, true, 'iPhone profile');
  let holder = 'capsule-preload';
  ctx.__heavyHolder = () => holder;
  ctx.__evictionPending = () => 0;
  const started = [];
  const approach = R.queueTexture(async () => { started.push('approach'); return {}; }, R.BASE_TEX_PRIORITY.approach);
  const essential = R.queueTexture(async () => { started.push('essential'); return {}; }, R.BASE_TEX_PRIORITY.essential);
  await essential;
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(started, ['essential'], 'approach decode does not stack on capsule parse');
  assert.equal(R.report().texturePromotions.queued, 1);
  holder = null;
  R.pumpTextures();
  await approach;
  assert.deepEqual(started, ['essential', 'approach'], 'held decode resumes after release');
});

test('runtime texture queue: hires held while evictions undrained, retry pump resumes', async () => {
  const ctx = mobileRuntime();
  const R = ctx.UniverseRuntime;
  let evict = 1436;
  ctx.__heavyHolder = () => null;
  ctx.__evictionPending = () => evict;
  let started = false;
  const job = R.queueTexture(async () => { started = true; return {}; }, R.BASE_TEX_PRIORITY.hires);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(started, false, 'no hires decode on 1,436 undrained evictions');
  evict = 0;
  await job; /* 500 ms retry pump + 250 ms eviction cache: bounded resume, no new request needed */
  assert.equal(started, true, 'held job resumes after drain without a new request');
});

test('lunx cold restore: no re-upload storm under holder, resumes after', () => {
  const window = { UniverseFlightRecorder: { event: () => {} } };
  const ctx = vm.createContext({ window, console, setTimeout });
  ctx.window = window;
  vm.runInContext(read('lunx-model.js'), ctx);
  const tex = { isTexture: true, needsUpdate: false, dispose() {} };
  const node = { material: { map: tex }, geometry: null, children: [] };
  const scope = { children: [node] }; /* deep-local-98 */
  const eligible = { geometries: new Set(), textures: new Set([tex]), materials: new Set() };
  const mgr = window.LunxModel.createColdResourceManager(scope, eligible,
    { restoreCap: 32, disposeBudget: 48 });
  mgr.update([node]); /* cold: dispose queued + pumped, released */
  assert.equal(mgr.report().disposeQueued, 0);
  window.__heavyHolder = () => 'capsule-preload';
  window.__evictionPending = () => 0;
  mgr.update([]); /* view returns while capsule parses */
  assert.equal(mgr.report().restored, 0, 'restore held under heavy holder');
  assert.equal(tex.needsUpdate, false);
  window.__heavyHolder = () => null;
  mgr.update([]);
  assert.equal(mgr.report().restored, 1, 'restore resumes after release');
  assert.equal(tex.needsUpdate, true);
});

test('route wiring: every audited bypass now passes the gate', () => {
  /* Holder published for all admission sites. */
  assert.match(app, /window\.__heavyHolder=function/);
  /* Upload pump held + bounded escape. */
  assert.match(app, /texture-upload-escape/);
  assert.match(app, /_holder!=='destination-building'\)\|\|_evict>0/);
  /* Destination relief gated start; non-target activation held;
   * one new close-terrain patch per frame on mobile. */
  assert.match(app, /destination-relief-escape/);
  assert.match(app, /destNewBodyBudget=0/);
  assert.match(app, /_patchBuilt>=1/);
  /* X-exit: deferred capsule preload ends, no parse in Observation. */
  assert.match(app, /duplicate capsule preload removed entirely/); /* takeover-9 */
  /* Earth tiles: constrained + holder into the policy, build held. */
  const tiles = (read('universe-earth-tiles.js')+read('universe-earth-tiles-flight.js'));
  assert.match(tiles, /constrained:mobile,heavyHolder/);
  assert.match(tiles, /const buildHeld=mobile&&\(heavyHolder\|\|evictionPending>0\)/);
  /* Regional GLB tiles gated. */
  assert.match(read('universe-regional-tiles.js'), /__heavyHolder/);
  /* Geometry restore gated with escape. */
  const lunx = read('lunx-model.js');
  assert.match(lunx, /geometry-restore-escape/);
  assert.match(lunx, /function heavyAdmissionHeld/);
  /* Direct loads routed through the queue / serialised / deduped. */
  assert.match(read('universe-cinematic.js'), /queueTexture\(\(\)=>new RGBELoader/);
  assert.doesNotMatch(read('universe-cinematic.js'), /Promise\.all\(\[load\('steel/);
  assert.equal(existsSync(new URL('../universe-transit.js', import.meta.url)), false, 'deep-local-98: transit loads deleted, no bypass to gate');
  assert.doesNotMatch(read('universe-ephemeris.js'), /Promise\.all\(\[loadSpice/);
  assert.match(read('universe-ephemeris.js'), /await loadSpice\(\);await loadLegacy\(\);await loadVoyager\(\);/);
  assert.match(read('universe-flame.js'), /plumeGLBCache\[u\]/);
  assert.match(app, /function bootLoad\(fn\)/, 'boot catalogue loads serialised');
  assert.doesNotMatch(tiles, /i\+=4\)await Promise\.all/, 'custom-landing tiles sequential');
  /* Handoff drain gate still precedes activation (anticipate-7). */
  const fn = app.slice(app.indexOf('function lcContinueDragon'),
    app.indexOf('async function lcLoadWeatherPack'));
  assert.ok(fn.indexOf("name:'drain-evictions'") < fn.indexOf("name:'activate-transfer'"));
  /* View-cycle storm: cold scan coalesced, burst gate available. */
  assert.match(lunx, /__anticipateColdScanTimer/);
  const wd = A.createWatchdog({ now: () => 1000 });
  assert.equal(wd.burstGate('view', 400).allow, true);
  assert.equal(wd.burstGate('view', 400).allow, false, 'storm coalesced');
  /* No quality cut in the admission policy. */
  assert.doesNotMatch(read('universe-anticipate.js'), /setPixelRatio|textureLimit|pixelRatio\s*=/);
});
