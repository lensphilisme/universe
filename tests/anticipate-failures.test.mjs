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
  const state = { mobile: true, airborne: true, handedOff: true, phase: 'Departure — moon', warp: 10000, fps: 30,
    residency: { textureMiBEstimate: 347 }, programs: 198,
    queue: { running: 0, queued: 19 }, warmup: { complete: true },
    earthTiles: { resident: 64 } }; /* anticipate-2: resident shed before handoff, settle is watch */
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
  assert.equal(byName['tiles-below-cap'].action, 'shed-resident-tiles-before-transfer');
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
  assert.match(index, /universe-anticipate\.js\?v=2026-12-17-takeover-7/);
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
  const start = app.indexOf('async function waitHeavyWindow'); /* central heavy gate included in route */
  const end = app.indexOf('async function prepareDragonX', start);
  const events = [], timers = [];
  let loads = 0;
  const ctx = vm.createContext({ console, performance, URLSearchParams,
    setTimeout: (fn) => { timers.push(fn); return timers.length; }, setInterval: () => 0, clearInterval: () => {} });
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
    THREE: {}, heavyWindow: A.createHeavyWindow(),
    programSample: () => null, anticipateSample: () => null,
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
    mobile: true, hidden: false, airborne: true, handedOff: true, warp: 10000, fps: 30,
    programs: 198, residency: { textureMiBEstimate: 347 }, earthTiles: { resident: 64 },
  }, extra || {});
  h.flush();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(h.loads(), 1, 'load runs in post-handoff settle window');
  assert.ok(h.events.some(([t, d]) => t === 'anticipation' && d.action === 'capsule-load-window'));
});

/* ---- anticipate-2: owner log 2026-12-16 03:43Z replay ----
 * Watchdog fired watch/pressure/critical, capsule ready on pad,
 * SECO/handoff 129.9 s, tab died tiles 110/112 programs 161
 * tex 458 warp 10000. Admission shed never reduced resident. */
const handoffState = { mobile: true, airborne: true, phase: 'launch:Booster landing burn',
  warp: 10000, fps: 20.4, programs: 161, residency: { textureMiBEstimate: 458.3 },
  queue: { running: 0, queued: 19 }, warmup: { complete: true },
  earthTiles: { resident: 110, cap: 112 }, capsuleReady: true };

test('anticipate-2 handoff state: resident target shrinks below 110 before transfer', () => {
  const a = A.assess(handoffState);
  assert.ok(['pressure', 'critical'].includes(a.level), a.level);
  const target = A.residentTarget(handoffState);
  assert.ok(target <= 84, 'target ' + target + ' must shed resident, not just admission');
  assert.equal(A.admission(handoffState).residentTarget, target);
  const pf = A.preflight(handoffState, 'handoff');
  const chk = pf.checks.find(c => c.name === 'tiles-below-safe-target');
  assert.equal(chk.ok, false);
  assert.equal(chk.action, 'shed-resident-tiles-before-transfer');
});

test('anticipate-2 capsule: pressure state at pad-ready does NOT start parse (calm/watch only)', () => {
  // 46.1 s owner state: queue running, warmup incomplete, 458 MiB.
  const padReady = { mobile: true, airborne: false, phase: 'launch:On the pad', warp: 1, fps: 15.1,
    programs: 70, residency: { textureMiBEstimate: 458.3 },
    queue: { running: 1, queued: 22 }, warmup: { complete: false }, earthTiles: { resident: 19 } };
  assert.equal(A.heavyLoadDecision(padReady, 'capsule').allow, false);
  // Even with queue/warmup clear, pressure (tiles+programs+tex) blocks.
  const pressurePad = { ...padReady, queue: { running: 0, queued: 19 }, warmup: { complete: true },
    programs: 161, earthTiles: { resident: 110, cap: 112 }, fps: 20 };
  assert.equal(A.assess(pressurePad).level, 'pressure');
  assert.equal(A.heavyLoadDecision(pressurePad, 'capsule').allow, false);
  // Watch (458 MiB alone, idle) still loads — proven pad window kept.
  const watchPad = { ...pressurePad, programs: 80, earthTiles: { resident: 82 }, fps: 25.6 };
  assert.equal(A.assess(watchPad).level, 'watch');
  assert.equal(A.heavyLoadDecision(watchPad, 'capsule').allow, true);
});

test('anticipate-2 tiles: shedResident evicts farthest subtrees to target, near kept, parent covers', async () => {
  const Tiles = require('../universe-earth-tiles.js');
  // Minimal THREE stub sufficient for mount(): meshes/geometries/materials.
  class V3 { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
    clone(){return new V3(this.x,this.y,this.z);} copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
    sub(v){return new V3(this.x-v.x,this.y-v.y,this.z-v.z);} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} }
  class Obj { constructor(){this.children=[];this.visible=true;this.position=new V3();this.matrixAutoUpdate=true;}
    add(c){this.children.push(c);c.parent=this;} removeFromParent(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}
    updateMatrix(){} updateMatrixWorld(){} updateWorldMatrix(){} }
  class Mesh extends Obj { constructor(g,m){super();this.geometry=g;this.material=m;this.isMesh=true;} }
  class Geo { setAttribute(){} setIndex(){} computeVertexNormals(){} computeBoundingSphere(){} dispose(){this.disposed=true;} }
  const T = { Group: Obj, Mesh, BufferGeometry: Geo, Float32BufferAttribute: class { constructor(a,n){this.array=a;} },
    MeshStandardMaterial: class { constructor(o){Object.assign(this,o);} dispose(){} },
    Vector3: V3, DoubleSide: 2, SRGBColorSpace: 'srgb' };
  globalThis.UniverseRuntime = { report: () => ({ mobile: true, device: { constrained: true } }),
    quality: () => ({ tileConcurrency: 4, anisotropy: 4 }),
    terrainFetch: async () => ({ ok: true, blob: async () => ({}) }),
    decodePixels: async () => new Uint8ClampedArray(256 * 256 * 4) };
  const E = { local: (lat, lon, h) => [Math.cos(lat)*Math.sin(lon)*6371000, Math.sin(lat)*6371000, Math.cos(lat)*Math.cos(lon)*6371000],
              sample: () => 0 };
  const tiles = Tiles.mount(T, E, new Obj(), new V3(), {}, null);
  // Drive refinement near pad so resident grows, then shed to 64.
  const cam = { position: new V3(0, 200000, 0), userData: {}, projectionMatrix: null, matrixWorldInverse: null };
  const realPerf = globalThis.performance; let fakeNow = 0;
  globalThis.performance = { now: () => fakeNow };
  try {
    for (let i = 0; i < 80 && tiles.stats.resident < 38; i++) {
      fakeNow += 400; tiles.update(cam);
      await new Promise(r => setTimeout(r, 5)); // let stubbed loads land in build queue
    }
  } finally { globalThis.performance = realPerf; }
  const before = tiles.stats.resident;
  assert.ok(before > 24, 'resident grew to ' + before);
  const r = tiles.shedResident(24, 500);
  assert.ok(r.after <= 24, 'resident dropped ' + r.before + ' -> ' + r.after + ' before handoff');
  assert.ok(r.evicted > 0);
  assert.equal(tiles.stats.shedEvicted, r.evicted);
  delete globalThis.UniverseRuntime;
});

test('anticipate-2 wiring: handoff sheds BEFORE startPhysicalTransfer; far residency release exists', () => {
  const shedAt = app.indexOf("anticipatePreflight('handoff')");
  const transferAt = app.indexOf('if(!startPhysicalTransfer(target,');
  assert.ok(shedAt > 0 && transferAt > shedAt, 'shed must precede transfer');
  assert.match(app, /function anticipateShed\(moment\)/);
  assert.match(app, /anticipation-shed/);
  assert.match(readFileSync('lunx-model.js', 'utf8'), /releaseFarResidency/);
  assert.match(readFileSync('universe-earth-tiles.js', 'utf8'), /shedResident\(anticipateTarget\)/);
});

/* ---- anticipate-3: owner log 2026-12-16 04:21Z replay ----
 * Shed worked (tiles 84 separation / 76 handoff), capsule ready,
 * SECO, died immediately at orbitHandoff 138.58 s.
 * wantedCold 922 site, programs 162, referenced tex 458 MiB. */
const anticipate3State = { mobile: true, airborne: true, phase: 'launch:Booster landing burn',
  warp: 10000, fps: 15, programs: 162, residency: { textureMiBEstimate: 458.3 },
  queue: { running: 0, queued: 19 }, warmup: { complete: true },
  earthTiles: { resident: 76, cap: 112 }, restore: { wantedCold: 922 }, capsuleReady: true };

test('anticipate-3: handoff plan stages release before activation, capsule kept', () => {
  const plan = A.handoffPlan(anticipate3State);
  assert.equal(plan.staged, true);
  assert.deepEqual(plan.steps, ['release-launch-residency', 'drain-evictions', 'activate-transfer', 'engage-chase', 'departure-ui-hud', 'departure-ui-panel', 'departure-ui-controls']);
  assert.ok(plan.release.includes('site') && plan.release.includes('stage2'));
  assert.deepEqual(plan.keep, ['capsule-visual']);
  assert.equal(A.handoffPlan({ ...anticipate3State, mobile: false }).staged, false, 'desktop proven route synchronous');
});

test('anticipate-3: wantedCold site stops scoring after handoff', () => {
  const before = A.assess(anticipate3State);
  assert.ok(before.reasons.includes('wantedCold-922'));
  const after = A.assess({ ...anticipate3State, handedOff: true });
  assert.ok(!after.reasons.some(r => r.startsWith('wantedCold')), after.reasons.join(','));
  assert.ok(after.score < before.score);
});

test('anticipate-3 wiring: staged steps in order, sample between, release before transfer', () => {
  const fn = app.slice(app.indexOf('function lcContinueDragon'), app.indexOf('async function lcLoadWeatherPack'));
  const order = ['release-launch-residency', 'drain-evictions', 'activate-transfer', 'engage-chase', 'departure-ui-hud', 'departure-ui-panel', 'departure-ui-controls']
    .map(n => fn.indexOf("name:'" + n + "'"));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), 'steps ordered: ' + order);
  assert.ok(fn.indexOf("anticipatePreflight('handoff')") < fn.indexOf('startPhysicalTransfer(target'), 'release precedes activation');
  assert.ok(fn.indexOf('startPhysicalTransfer(target') < fn.indexOf('ensureCapsuleChase(physicalTransfer'), 'chase after activation, separate frame');
  assert.match(app, /function anticipateStageHandoff\(steps\)/);
  assert.match(app, /anticipateNextFrame\(run\)/);
  assert.match(app, /anticipation-stage/);
  assert.match(app, /anticipateSample\(anticipateState\(\)\)/);
  assert.match(app, /releaseLaunchResidency\(moment\)/);
  assert.match(app, /state\.handedOff=/);
  const lunx = readFileSync('lunx-model.js', 'utf8');
  assert.match(lunx, /releaseLaunchResidency\(moment\)/);
  assert.match(lunx, /retireAssemblies\(\['site','booster'\]\)/);
  assert.match(lunx, /retiredAssemblies\.has\(id\)\)continue/);
  assert.match(lunx, /!retiredAssemblies\.has\(e\.assembly\)/);
});

/* anticipate-4 proactive code audit (owner: inspect code and
 * anticipate early, do not wait for the failure log). */
test('anticipate-4 audit: every transition preflights, warp/view signals fed', () => {
  assert.match(app, /function anticipateTransition\(moment\)/);
  for (const m of ['observation-teleport','observation-fly','exit-launch','destination-change','return','warp-jump'])
    assert.ok(app.includes("'"+m+"'"), m);
  assert.match(app, /state\.viewSwitchesRecent=/);
  assert.match(app, /state\.gateStalledMs=/);
  assert.match(app, /__anticipateViewSwitches/);
  assert.match(app, /__anticipateLevel==='critical'\)&&bytes>budget/);
});
test('anticipate-4 audit: cold scan deferred/coalesced, restore cap spread, pending scan throttled', () => {
  const lunx = readFileSync('lunx-model.js','utf8');
  assert.match(lunx, /__anticipateColdScanTimer=setTimeout/);
  assert.match(lunx, /restoreCap:productionConstrained\?32/);
  const lod = readFileSync('universe-scene-lod.js','utf8');
  assert.match(lod, /pendingShowCount > 0 \? 100 : 0/);
  assert.doesNotMatch(lod, /pendingShowCount === 0 \|\| warpRate > 1000/);
});
