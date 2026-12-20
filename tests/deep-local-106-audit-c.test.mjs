// deep-local-106 audit tranche C (local only, headless != fixed):
// NaN/Infinity/proto/unbounded/allocation gaps in modules outside
// the owner-set registry and road-materials tranches —
// universe-anticipate.js, universe-surface-passes.js,
// universe-vehicle-detail.js, universe-ephemeris.js. Every fault
// reproduced before fixing; sane-path goldens captured pre-edit
// from deep-local-105 code and asserted bit-identical.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('../universe-anticipate.js');
const S = require('../universe-surface-passes.js');
await import('../universe-vehicle-detail.js');
const V = globalThis.UniverseVehicleDetail;
const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/* ---------- anticipate: proto / overflow / clocks ---------- */

test('106 ledger: __proto__ source survives report copy, golden exact', () => {
  const l = A.createProgramLedger();
  l.sample('__proto__', ['a', 'b']);
  const r = l.report();
  assert.equal(Object.prototype.hasOwnProperty.call(r.programsBySource, '__proto__'), true,
    'was lost to the Object.assign prototype setter');
  assert.equal(r.programsBySource['__proto__'], 2);
  assert.equal(Object.getPrototypeOf(r.programsBySource), Object.prototype);
  // Pre-edit golden.
  const g = A.createProgramLedger();
  g.sample('warmup', ['a', 'b', 'a']); g.sample('compile', ['a', 'c']);
  assert.deepEqual(g.report(), {
    total: 2, programsBySource: { warmup: 3, compile: 1 },
    releasedBySource: { compile: 2 },
    lastJump: { source: 'compile', added: 1, removed: 2, total: 2 },
    jumps: [{ source: 'warmup', added: 3, removed: 0, total: 3 },
      { source: 'compile', added: 1, removed: 2, total: 2 }],
  });
});

test('106 admission: finite-huge counts cannot sum to Infinity; holder bounded', () => {
  const d = A.tileAdmissionDecision({ cap: 112, resident: 1e308, loading: 1e308, buildQueued: 1e308 });
  assert.equal(d.committed, 3000000000, 'was Infinity');
  assert.equal(d.admit, 0);
  assert.equal(A.tileAdmissionDecision({ constrained: true, heavyHolder: 'x'.repeat(100000) }).reason.length, 77);
  assert.equal(A.tileAdmissionDecision({ constrained: true, heavyHolder: Symbol('h') }).reason,
    'heavy-holder-Symbol(h)', 'was TypeError on concat');
  assert.equal(A.heavyAdmissionDecision({ mobile: true, priority: 10, holder: Symbol('h') }).reason,
    'heavy-holder-Symbol(h)');
  // Pre-edit goldens.
  assert.deepEqual(A.tileAdmissionDecision({ cap: 112, resident: 50, loading: 5, buildQueued: 2, evictionPending: 0 }),
    { admit: 55, committed: 57, ceiling: 112, reason: 'admit' });
  assert.deepEqual(A.heavyAdmissionDecision({ mobile: true, priority: 10, holder: 'capsule', evictionPending: 0 }),
    { admit: false, reason: 'heavy-holder-capsule' });
});

test('106 heavy window: finite-huge ttl/maxHold capped at 1h, defaults exact', () => {
  let t = 0;
  const w = A.createHeavyWindow({ now: () => t, ttlMs: 1e308, maxHoldMs: 1e308 });
  assert.equal(w.acquire('capsule'), true);
  t = 10 * 365 * 86400000;
  assert.equal(w.holder(), null, 'was still holding after 10 simulated years');
  assert.equal(w.report().ttlMs, 3600000);
  assert.equal(w.report().maxHoldMs, 3600000);
  const g = A.createHeavyWindow({ now: () => 1000 });
  g.acquire('capsule');
  assert.deepEqual(g.report(), { holder: 'capsule', depth: 1, heldMs: 0, ttlMs: 240000, maxHoldMs: 600000, expiries: 0 });
});

test('106 clocks/num: Symbol and throwing clocks read defaults, never throw', () => {
  const s = A.createTimeSlicer({ now: 42 });
  s.begin(); assert.equal(s.shouldYield(1), true,
    'unknown elapsed yields (deep-local-98), was TypeError');
  const s2 = A.createTimeSlicer({ now: () => { throw Error('clock'); } });
  s2.begin(); assert.equal(typeof s2.shouldYield(1), 'boolean');
  const q = A.createBudgetQueue({ now: 42 });
  let ran = 0; q.enqueue('a', () => ran++);
  assert.equal(q.pump().ran, 1); assert.equal(ran, 1);
  assert.equal(A.createWakeLockGuard({ retryMs: Symbol('x') }).report().supported, false,
    'Number(Symbol) threw out of num()');
  assert.equal(A.tileAdmissionDecision({ cap: Symbol('x'), resident: 1 }).ceiling, 112);
  // Pre-edit golden.
  const g = A.createBudgetQueue({ maxItems: 2, now: () => 0 });
  g.enqueue('a', () => {}); g.enqueue('b', () => {});
  assert.deepEqual(g.pump(), { label: 'budget-queue', queued: 0, enqueued: 2, deduped: 0, ran: 2, cancelled: 0, errors: 0, pumps: 1, maxPumpItems: 2, maxItems: 2 });
});

test('106 interruption: clock-jump duration capped finite, sane exact', () => {
  let t = -1e308;
  const g = A.createInterruptionGuard({ now: () => t });
  g.begin('hidden'); t = 1e308;
  assert.equal(g.end('hidden'), 604800000, 'was Infinity, totalMs poisoned forever');
  assert.equal(g.report().totalMs, 604800000);
  let t2 = 5000;
  const g2 = A.createInterruptionGuard({ now: () => t2 });
  g2.begin('hidden'); t2 = 6500;
  assert.equal(g2.end('hidden'), 1500);
});

test('106 enqueueBatch: scan bounded at 32768 entries', () => {
  const q = A.createBudgetQueue({});
  let touched = 0;
  const items = Array.from({ length: 100000 }, (_, i) => ({
    get key() { touched++; return 'k' + i; }, run() {},
  }));
  assert.equal(q.enqueueBatch(items), 16384, 'queue cap unchanged');
  assert.equal(touched, 32768, 'was 100000 getter reads past the cap');
});

test('106 wake lock: throwing addEventListener is not an unhandled rejection', async () => {
  const sentinel = { released: false, release: async () => {},
    addEventListener() { throw Error('no listener'); } };
  const nav = { wakeLock: { request: async () => sentinel } };
  const g = A.createWakeLockGuard({ navigator: nav, document: { hidden: false } });
  g.sync(true, 'ascent');
  await new Promise((r) => setImmediate(r));
  assert.equal(g.held(), true, 'sentinel still held, rejection swallowed');
  assert.equal(g.report().acquisitions, 1);
});

/* ---------- surface passes: mask / restore / scans ---------- */

test('106 maskOf: corrupt masks read 0, census buckets unpoisoned, golden exact', () => {
  for (const mask of ['__proto__', 'constructor', Symbol('m'), 1n, NaN, Infinity, null]) {
    const c = S.census({ visible: true, layers: { mask }, isMesh: true, children: [] });
    assert.deepEqual(c.layerNodes, { 0: 1 }, String(typeof mask));
    assert.deepEqual(c.drawables, { 0: 1 });
  }
  assert.deepEqual(S.census({ visible: true, layers: { mask: 1.9 },
    children: [{ visible: true, layers: { mask: -1 }, children: [] }] }).layerNodes,
    { 1: 1, 4294967295: 1 }, 'uint32 coercion, was 1.9/-1 buckets');
  // Pre-edit golden.
  assert.deepEqual(S.census({ visible: true, layers: { mask: 1 }, isMesh: true,
    children: [{ visible: true, layers: { mask: 2 }, isLight: true, children: [] }] }), {
    nodes: 2, visited: 2, matrixAuto: 0, castShadow: 0,
    drawables: { 1: 1 }, visibleDrawables: { 1: 1 }, lights: { 2: 1 },
    layerNodes: { 1: 1, 2: 1 }, truncated: 0, sharedSkipped: 0, invalidSkipped: 0,
  });
});

test('106 hideList: Symbol/BigInt mask no longer throws per frame', () => {
  for (const mask of [Symbol('m'), 1n]) {
    const scene = { children: [] };
    const bad = { visible: true, layers: { mask }, children: [] };
    const dome = { visible: true, layers: { mask: 4 }, children: [] };
    const group = { parent: scene, children: [bad, dome] };
    scene.children = [group];
    assert.deepEqual(S.hideList('atmosphere', { scene, group, sky: { dome }, borrowed: [] }), [bad]);
  }
});

test('106 prune restore: throwing setter does not strand other roots', () => {
  const mk = (bad) => {
    const o = { visible: true, layers: { mask: 1 }, children: [] };
    if (bad) {
      let v = true;
      Object.defineProperty(o, 'visible', {
        get: () => v,
        set: (nv) => { if (nv === true) throw Error('stuck'); v = nv; },
      });
    }
    return o;
  };
  for (const pooled of [false, true]) {
    const a = mk(false), b = mk(true), c = mk(false);
    const scene = { children: [] };
    const dome = { visible: true, layers: { mask: 4 }, children: [] };
    const group = { parent: scene, children: [a, b, c, dome] };
    scene.children = [group];
    const p = S.prune('atmosphere', { scene, group, sky: { dome }, borrowed: [] },
      pooled ? {} : undefined);
    assert.throws(() => p.restore(), /stuck/);
    assert.deepEqual([a.visible, b.visible, c.visible], [true, false, true],
      'was [false,false,true]: a stranded invisible, retry latched');
  }
});

test('106 hideList: ancestor chain and root scans bounded, fail-open', () => {
  const scene = { children: [] };
  const group = { visible: true, children: [] };
  let p = group;
  for (let i = 0; i < 200000; i++) { const par = { visible: true, children: [] }; p.parent = par; p = par; }
  p.parent = scene; scene.children = [p];
  assert.deepEqual(S.hideList('surface', { scene, group, sky: {}, borrowed: [] }), [],
    'deep chain fails open instead of walking 200k parents 3x/frame');
  // Root scan cap: 100k group kids, hide list stops at 4096 scanned.
  const scene2 = { children: [] };
  const dome = { visible: true, layers: { mask: 4 }, children: [] };
  const kids = Array.from({ length: 100000 }, () => ({ visible: true, layers: { mask: 1 }, children: [] }));
  const group2 = { parent: scene2, children: [dome, ...kids] };
  scene2.children = [group2];
  const hide = S.hideList('atmosphere', { scene: scene2, group: group2, sky: { dome }, borrowed: [] });
  assert.equal(hide.length, 4095, 'dome + 4095 scanned kids; rest stay visible (fail-open)');
});

test('106 layeredPaths: huge node name capped in path strings', () => {
  const scene = { name: 'x'.repeat(1000000), visible: true, layers: { mask: 2 }, children: [] };
  assert.equal(S.layeredPaths(scene)[0].path.length, 256);
  const sane = { name: 'scene', visible: true, layers: { mask: 0 },
    children: [{ name: 'dome', visible: true, layers: { mask: 4 }, children: [] }] };
  assert.deepEqual(S.layeredPaths(sane),
    [{ path: 'scene > dome', mask: 4, visible: true, drawable: false, light: false }]);
});

/* ---------- vehicle detail: numeric geometry guards ---------- */

test('106 visualDisc: N/R clamped, corrupt centre empty, goldens exact', () => {
  assert.equal(V.visualDisc(0, 0, 0, 1, 2000000, 1).positions.length, 3078,
    'was 6,000,006 numbers');
  assert.ok(V.visualDisc(0, 0, 0, 1, Infinity, 0).positions.length > 0,
    'was RangeError: Invalid array length');
  assert.deepEqual(V.visualDisc(0, 0, 0, NaN, 4, 2), { positions: [], uv: [], indices: [] });
  assert.deepEqual(V.visualDisc(NaN, 0, 0, 1), { positions: [], uv: [], indices: [] });
  assert.deepEqual(V.visualDisc(0, 0, 0, -1), { positions: [], uv: [], indices: [] });
  // Pre-edit goldens.
  const d = V.visualDisc(3, -2, 5, 1.7, 32, 5);
  assert.deepEqual([d.positions.length, d.uv.length, d.indices.length], [498, 332, 864]);
  assert.deepEqual(d.positions.slice(0, 6), [3, 5.004, -2, 3.34, 5.005599999999999, -2]);
  assert.deepEqual(d.indices.slice(-3), [132, 164, 165]);
  const dd = V.visualDisc(0, 0, 0, 1.85);
  assert.deepEqual([dd.positions.length, dd.indices.length], [4647, 8832]);
});

test('106 shieldTileLayout: corrupt radius empty, tiny radius finite, golden exact', () => {
  for (const args of [[0, 0, 0, 0], [NaN, 0, 0, 1], [0, 0, 0, Infinity], [0, 0, 0, -2]]) {
    const p = V.shieldTileLayout(...args);
    assert.deepEqual([p.positions.length, p.tiles.length, p.rings], [0, 0, 0], JSON.stringify(args));
  }
  const tiny = V.shieldTileLayout(0, 0, 0, 1e-200);
  assert.ok(tiny.normals.every(Number.isFinite), 'was NaN normals at tiny radius');
  const p = V.shieldTileLayout(2, -3, 5, 1.7);
  assert.deepEqual([p.positions.length, p.indices.length, p.tiles.length], [15390, 21888, 114]);
  assert.deepEqual(p.positions.slice(0, 3), [2.019546829063206, 5.001005289999999, -2.9996479011874455]);
  assert.deepEqual(p.normals.slice(0, 3),
    [0.0005410886145563326, -0.9999998535640461, 0.000009746678505042291]);
});

test('106 stage1LiveryLayout: NaN cable angle rejected, seam defaulted, golden exact', () => {
  assert.equal(V.stage1LiveryLayout(1.85, 45, NaN), null, 'was layout with axis NaN');
  assert.equal(V.stage1LiveryLayout(1.85, 45, 0, Infinity).seamHeight, 0.569);
  assert.equal(V.stage1LiveryLayout(Infinity, Infinity, 0), null);
  assert.deepEqual(V.stage1LiveryLayout(1.85, 45, 0.4), {
    logoHeight: 13.5, heightFraction: 0.3, halfAngle: 0.9029931144315892,
    offset: 1.37, axis: 1.77, centerHeight: 0.38, seamHeight: 0.569,
    gapClearanceMeters: 0.8305892547660312, clearanceRadians: 0.46700688556841086,
  });
});

test('106 classify/name patterns: Symbol and huge names safe, goldens exact', () => {
  assert.equal(V.classify(Symbol('x'), '', '', 'stage1'), null);
  assert.equal(V.classify('x'.repeat(5000000), '', '', 'stage1'), null);
  assert.equal(V.authoredDragonPaint(Symbol('x')), false);
  assert.equal(V.isStage1PaintSkin(Symbol('x')), false);
  assert.equal(V.isStage1PaintSkin('Booster_skin_panel_3_V38_compact_topology_2'), true);
  assert.equal(V.classify('merlin nozzle', 'steel', 'booster', 'stage1'), 'bell');
  assert.equal(V.classify('dragon outer surface', '', '', 'dragon'), null); // pre-edit golden
  assert.equal(V.classify('dragon_outer_surface', '', '', 'dragon'), 'ceramic');
});

test('106 visualShield bins keep running max, not per-crossing arrays', () => {
  const s = src('universe-vehicle-detail.js');
  assert.doesNotMatch(s, /bins\[j\]\.push\(r\)/);
  assert.doesNotMatch(s, /Math\.max\(\.\.\.v\)/, 'spread of a huge bin overflowed the stack');
  assert.match(s, /binNaN\[j\]=true/, 'NaN radius still poisons its bin (fail-closed)');
  assert.match(s, /samples\.length<128|samples\.length<128\)samples\.push/);
});

/* ---------- ephemeris: caller-out writes / centre ---------- */

const EPH_SRC = src('universe-ephemeris.js');
async function loadEphemeris() {
  const JD0 = 2440587.5;
  const rows = [[JD0, 19596, 0, 0, 0, 0.21, 0], [JD0 + 2, 19596, 36288, 0, 0, 0.21, 0]];
  const resp = (x) => ({ ok: true, headers: { get: () => null }, json: async () => x });
  const fetchMock = async (path) => {
    if (path.endsWith('ephemeris/manifest.json')) return resp({ charon: { file: 'charon.json' } });
    if (path.endsWith('charon.json')) return resp({ rows, center: 999 });
    return { ok: false };
  };
  const w = {};
  new Function('window', 'fetch', EPH_SRC)(w, fetchMock);
  await w.UniverseEphemeris.start();
  return w.UniverseEphemeris;
}

test('106 ephemeris: non-writable caller out reads null, untouched, golden exact', async () => {
  const E = await loadEphemeris();
  const ms = 86400000; // JD0 + 1 day, mid-window
  const sane = E.get('charon', ms);
  assert.ok(sane && sane.every(Number.isFinite), 'sane get lands');
  const out = [7, 8, 9];
  Object.defineProperty(out, '1', { value: 8, writable: false });
  assert.equal(E.getInto('charon', ms, out), null, 'was TypeError mid-write');
  assert.deepEqual(out, [7, 8, 9], 'out untouched on null (rolled back)');
  const p = [1, 2, 3];
  Object.defineProperty(p, '2', { value: 3, writable: false });
  assert.equal(E.keplerArcInto([7000, 0, 0], [0, 7.5, 0], 398600, 100, { p, v: [0, 0, 0] }), null);
  assert.deepEqual(p, [1, 2, 3]);
  // Pre-edit goldens.
  assert.deepEqual(E.keplerArc([7000, 0, 0], [0, 7.5, 0], 398600, 100), {
    p: [6959.364470742286, 748.5481276217788, 0],
    v: [-0.8119520006649619, 7.456458857463556, 0],
  });
  assert.deepEqual([...E.flattenRows([[0, 1, 2, 3, 4, 5, 6], [1, 7, 8, 9, 10, 11, 12]])],
    [0, 1, 2, 3, 4, 5, 6, 1, 7, 8, 9, 10, 11, 12]);
});

test('106 ephemeris: non-finite centre rejected on both parse paths', () => {
  assert.match(EPH_SRC, /center=isNumber&&Number\.isFinite\(value\)\?value:undefined/);
  assert.match(EPH_SRC, /center:data&&Number\.isFinite\(data\.center\)\?data\.center:undefined/);
});
