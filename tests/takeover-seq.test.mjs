import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const Tiles = require('../universe-earth-tiles.js');
const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

/* Owner anticipate-7 log (pasted-text-aff6e639): died in handoff
 * step 2 activate-transfer, before engage-chase. dispose 904 +
 * evict 532 undrained, tiles 76, programs 138, tex 458 MiB,
 * capsule ready, groupVisible false. */
const anticipate7 = { mobile: true, airborne: true, phase: 'launch:handoff',
  warp: 10000, programs: 138, residency: { textureMiBEstimate: 458 },
  queue: { running: 0, queued: 19 }, warmup: { complete: true },
  earthTiles: { resident: 76, cap: 112, loading: 0, buildQueued: 0 },
  gpuRelease: { disposeQueued: 904 }, restore: { evictQueued: 532 },
  capsuleReady: true };

test('anticipate-7 replay: undrained evictions score, tile target 63, preflight blocks', () => {
  const g = A.signals(anticipate7);
  assert.equal(g.evictionPending, 1436, '904 dispose + 532 evict counted');
  const a = A.assess(anticipate7);
  assert.ok(a.reasons.includes('evictions-undrained-1436'), a.reasons.join(','));
  assert.ok(['pressure', 'critical'].includes(a.level), a.level);
  /* Tiles 76 sat above the old 84 burst cap so no shed fired;
   * with the backlog the resident target is the 63 critical
   * target, so shedding 76 -> 63 actually happens. */
  assert.equal(A.residentTarget(anticipate7), 63);
  assert.equal(A.admission(anticipate7).residentTarget, 63);
  const pf = A.preflight(anticipate7, 'handoff');
  assert.equal(pf.checks.find(c => c.name === 'evictions-drained').ok, false);
  assert.equal(pf.checks.find(c => c.name === 'evictions-drained').action,
    'drain-evictions-before-activate');
  assert.equal(pf.checks.find(c => c.name === 'tiles-below-safe-target').ok, false);
  assert.deepEqual(A.handoffPlan(anticipate7).steps.slice(0, 4),
    ['release-launch-residency', 'drain-evictions', 'activate-transfer', 'engage-chase']);
});

test('tile admission: committed ceiling, build-queued counted, eviction drain first', () => {
  /* Build-queued tiles are committed residency: 100+2+10 = cap. */
  assert.deepEqual(
    A.tileAdmissionDecision({ resident: 100, loading: 2, buildQueued: 10, cap: 112, admissionCap: 6 }),
    { admit: 0, committed: 112, ceiling: 112, reason: 'committed-at-ceiling' });
  /* Undrained evictions at high committed residency hold admission. */
  const held = A.tileAdmissionDecision({ resident: 90, loading: 0, buildQueued: 0,
    cap: 112, evictionPending: 1436, admissionCap: 6 });
  assert.equal(held.admit, 0);
  assert.equal(held.reason, 'eviction-drain-first');
  /* Below 75% of ceiling the drain and admission proceed together. */
  assert.equal(A.tileAdmissionDecision({ resident: 40, cap: 112,
    evictionPending: 1436, admissionCap: 6 }).admit, 6);
  /* Resident target is a ceiling too, headroom bounds the count. */
  assert.equal(A.tileAdmissionDecision({ resident: 60, loading: 1, buildQueued: 1,
    cap: 112, residentTarget: 63, admissionCap: 12 }).admit, 1);
  /* Warp admission never widens as warp rises (was 12 -> 24). */
  const byWarp = [1, 50, 500, 5000, 86400].map(w =>
    A.admission({ mobile: true, warp: w }).tileAdmission);
  assert.ok(byWarp.every((v, i) => i === 0 || v <= byWarp[i - 1]), byWarp.join(','));
  assert.equal(Tiles.warpBudget(10000).admission, 6);
  assert.equal(Tiles.warpBudget(100).admission, 24);
});

test('heavy window: heartbeat prevents TTL expiry of a live job, report names holder', () => {
  let now = 0;
  const w = A.createHeavyWindow({ now: () => now, ttlMs: 1000 });
  assert.equal(w.acquire('destination-building'), true);
  now = 900; assert.equal(w.touch('destination-building'), true);
  now = 1500; /* > TTL since start, < TTL since heartbeat */
  assert.equal(w.holder(), 'destination-building', 'slow live job not expired under next job');
  assert.equal(w.acquire('capsule-preload'), false);
  assert.equal(w.touch('capsule-preload'), false, 'non-holder cannot heartbeat');
  const rep = w.report();
  assert.equal(rep.holder, 'destination-building');
  assert.equal(rep.depth, 1);
  now = 2000; /* heartbeat stale: dead holder reclaimed */
  assert.equal(w.holder(), null);
  assert.equal(w.acquire('capsule-preload'), true);
});

test('runStaged: abort releases via onAbort, done path does not', () => {
  let aborted = 0; const ran = [];
  A.runStaged([{ name: 'a', run: () => ran.push('a') },
               { name: 'b', run: () => ran.push('b') }],
    { staged: false, shouldContinue: () => ran.length === 0,
      onAbort: () => aborted++ });
  assert.deepEqual(ran, ['a']);
  assert.equal(aborted, 1, 'superseded staged job releases what it holds');
  let done = 0; aborted = 0;
  A.runStaged([{ name: 'a', run: () => {} }],
    { staged: false, onDone: () => done++, onAbort: () => aborted++ });
  assert.equal(done, 1); assert.equal(aborted, 0);
});

test('route: handoff drain gate holds activate-transfer until evictions drain', async () => {
  const start = app.indexOf('function anticipateNextFrame');
  const end = app.indexOf('function anticipateStaged', start);
  const events = [], order = [];
  let pending = 1436;
  const ctx = vm.createContext({ console, performance, setTimeout, clearTimeout });
  ctx.window = ctx; ctx.self = ctx; ctx.renderedFrames = 0;
  Object.assign(ctx, {
    UniverseAnticipate: A,
    UniverseFlightRecorder: { event: (t, d) => events.push([t, d]) },
    renderer: { info: { programs: [] } },
    anticipateState: () => ({ mobile: true }),
  });
  vm.runInContext(app.slice(start, end), ctx);
  const frames = setInterval(() => { ctx.renderedFrames++; }, 5);
  try {
    ctx.anticipateStageHandoff([
      { name: 'release-launch-residency', run: () => order.push('release') },
      { name: 'drain-evictions', maxWaitMs: 60000,
        pump: () => { pending = Math.max(0, pending - 512); },
        waitUntil: () => pending,
        run: () => order.push('drained:' + pending) },
      { name: 'activate-transfer', run: () => order.push('activate:' + pending) },
      { name: 'engage-chase', run: () => order.push('engage') },
    ]);
    const deadline = Date.now() + 5000;
    while (order.length < 4 && Date.now() < deadline)
      await new Promise(r => setTimeout(r, 10));
  } finally { clearInterval(frames); }
  assert.deepEqual(order, ['release', 'drained:0', 'activate:0', 'engage'],
    'activate never runs on undrained evictions');
  assert.ok(events.some(([t, d]) => t === 'anticipation-stage-wait' && d.pending > 0),
    'wait recorded with pending count');
  assert.ok(events.some(([t, d]) => t === 'anticipation-stage-wait' && d.drained),
    'drain completion recorded');
});

test('earth tiles: shed budget is per-call, cap reported, build-queued deduped', async () => {
  class V3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    clone() { return new V3(this.x, this.y, this.z); } copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    sub(v) { return new V3(this.x - v.x, this.y - v.y, this.z - v.z); }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
  class Obj { constructor() { this.children = []; this.visible = true; this.position = new V3(); this.matrixAutoUpdate = true; }
    add(c) { this.children.push(c); c.parent = this; }
    removeFromParent() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }
    updateMatrix() {} updateMatrixWorld() {} updateWorldMatrix() {} }
  class Mesh extends Obj { constructor(g, m) { super(); this.geometry = g; this.material = m; this.isMesh = true; } }
  class Geo { setAttribute() {} setIndex() {} computeVertexNormals() {} computeBoundingSphere() {} dispose() {} }
  const T = { Group: Obj, Mesh, BufferGeometry: Geo,
    Float32BufferAttribute: class { constructor(a, n) { this.array = a; } },
    MeshStandardMaterial: class { constructor(o) { Object.assign(this, o); } dispose() {} },
    Vector3: V3, DoubleSide: 2, SRGBColorSpace: 'srgb' };
  globalThis.UniverseRuntime = { report: () => ({ mobile: true, device: { constrained: true } }),
    quality: () => ({ tileConcurrency: 4, anisotropy: 4 }),
    terrainFetch: async () => ({ ok: true, blob: async () => ({}) }),
    decodePixels: async () => new Uint8ClampedArray(256 * 256 * 4) };
  globalThis.UniverseAnticipate = A;
  const E = { local: (lat, lon, h) => [Math.cos(lat) * Math.sin(lon) * 6371000,
      Math.sin(lat) * 6371000, Math.cos(lat) * Math.cos(lon) * 6371000],
    sample: () => 0 };
  try {
    const tiles = Tiles.mount(T, E, new Obj(), new V3(), {}, null);
    assert.equal(tiles.stats.cap, 112, 'snapshot cap is the real mobile cap, not a default');
    const cam = { position: new V3(0, 200000, 0), userData: {},
      projectionMatrix: null, matrixWorldInverse: null };
    const realPerf = globalThis.performance; let fakeNow = 0;
    globalThis.performance = { now: () => fakeNow };
    try {
      for (let i = 0; i < 80 && tiles.stats.resident < 38; i++) {
        fakeNow += 400; tiles.update(cam);
        await new Promise(r => setTimeout(r, 5));
      }
    } finally { globalThis.performance = realPerf; }
    assert.ok(tiles.stats.resident > 28, 'resident grew to ' + tiles.stats.resident);
    assert.ok(tiles.stats.committed <= 112, 'committed never past cap');
    /* Budgeted partial shed: one call disposes at most budget
     * resident tiles (was: first subtree whole, unbounded). */
    const before = tiles.stats.resident;
    const one = tiles.shedResident(24, 4);
    assert.ok(before - one.after <= 4,
      'one shed call dropped ' + (before - one.after) + ' resident, budget 4');
    for (let i = 0; i < 20 && tiles.stats.resident > 24; i++)
      tiles.shedResident(24, 4);
    assert.ok(tiles.stats.resident <= 24, 'repeated budgeted shed reaches target');
  } finally {
    delete globalThis.UniverseRuntime;
    delete globalThis.UniverseAnticipate;
  }
  const src = (read('universe-earth-tiles.js')+read('universe-earth-tiles-flight.js'));
  assert.match(src, /n\.buildQueued=true/, 'build-queued tile marked');
  assert.match(src, /!c\.mesh&&!c\.loading&&!c\.buildQueued/, 'never re-requested while build queued');
  assert.match(src, /resident\+stats\.loading\+buildQueue\.length>=maxResident/,
    'load guard counts committed residency');
  assert.match(src, /tileAdmissionDecision/, 'admission via eviction-drain policy');
  assert.match(src, /__evictionPending/, 'eviction queue read before admission');
});

test('wiring: drain step, capsule visible at activate, central heavy gate', () => {
  const fn = app.slice(app.indexOf('function lcContinueDragon'),
    app.indexOf('async function lcLoadWeatherPack'));
  const order = ['release-launch-residency', 'drain-evictions', 'activate-transfer',
    'engage-chase', 'departure-ui-hud'].map(n => fn.indexOf("name:'" + n + "'"));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])),
    'release -> drain -> activate -> engage ordered: ' + order);
  assert.match(fn, /shedResident\(63,16\)/, 'drain step sheds tiles toward 63 per poll');
  assert.match(fn, /waitUntil\(\)\{return window\.__evictionPending/,
    'activate gated on eviction drain');
  /* Capsule visible in activate-transfer, before engage-chase. */
  const activate = fn.slice(fn.indexOf("name:'activate-transfer'"),
    fn.indexOf("name:'engage-chase'"));
  /* Polish39: chosen view maps across handoff instead of forced
     chase; capsule still visible at activate when that view shows it. */
  assert.match(activate, /capsuleChaseWanted=_hv\.chase/);
  assert.match(activate, /_tf\.chase=_hv\.chase/); /* deep-local-114 all-stops handoff */
  assert.match(activate, /handoffStops\(_lc\.mode\(\),_lc\.viewsSnapshot\(\)/); /* deep-local-114 all stops */
  assert.match(activate, /destinationReturnModel\.group\.visible=true/,
    'ready capsule visible from first destination frame');
  assert.match(app, /transfer\?\.chase\|\|transfer\?\.capsuleChaseWanted/,
    'render shows wanted+ready capsule');
  /* Central gate: every parse path waits for the heavy window. */
  assert.match(app, /await waitHeavyWindow\('capsule-preload'\)/);
  assert.match(app, /await waitHeavyWindow\('dragon-x-load'\)/);
  assert.match(app, /heavyHeartbeat\('capsule-preload'\)/);
  const release = app.slice(app.indexOf('function releaseHeavyWindow'),
    app.indexOf('async function prepareCleanDragon'));
  assert.ok(release.indexOf("programSample(kind)") <
    release.indexOf('heavyWindow.release(kind)'),
    'residency sampled before release, next job decides on it');
  /* Warmup compile never overlaps a heavy holder. */
  assert.match(app, /heavyWindow\.holder\(\)\)&&renderedFrames%2===0/,
    'shader warmup pump gated on heavy window');
  /* Destination: duplicate build defers, abort releases. */
  assert.match(app, /\(heavyWindow&&heavyWindow\.holder\(\)\)\)\{/,
    'any holder (incl. same-kind building) defers a second build');
  assert.match(app, /anticipateStaged\('destination-prebuild',steps,\(\)=>S\.flight\.launchActive&&!terminalOrAscent\(\),abortBuild\)/);
  assert.match(app, /anticipateStaged\('destination-precompile',compileSteps,\(\)=>S\.flight\.launchActive&&!terminalOrAscent\(\),abortBuild\)/);
  /* No quality cut in the sequencing policy. */
  assert.doesNotMatch(read('universe-anticipate.js'),
    /setPixelRatio|textureLimit|pixelRatio\s*=/);
});
