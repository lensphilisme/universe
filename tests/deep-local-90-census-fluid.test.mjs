/* deep-local-90 tranche: census + fluid gaps (local only).
 * Census: age was under-reported (cached/complete returns had no
 * censusAgeMs), partial/deferred placeholder zeros were consumed
 * as fresh calm residency, a pending chunk job retained the whole
 * walked scene through pressure, and flat 6 ms chunks at 2 s
 * provider cadence could starve past the 120 s discard forever.
 * Fluid: respawn restarted velocity/temperature/pressure (and
 * solver density) from zero, one worker success reset the failure
 * counter (respawn storm), GPU step failure killed the volume,
 * worker messages were unbounded. Headless only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-fluid.js';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const A = createRequire(import.meta.url)('../universe-anticipate.js');
const F = globalThis.UniverseFluid;

/* ---- Census harness (shipped segment, controllable clock) ---- */
function censusHarness(leaves) {
  const seg = app.slice(app.indexOf('var _frCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  let clock = 1000, stepMs = 0;
  const state = { leaves };
  const window = { __textureUploadQueue: () => ({ queuedBytes: 0 }) };
  const ctx = vm.createContext({
    console,
    performance: { now: () => (clock += stepMs) },
    lcSurf: () => ({ lunxRoot: { children: state.leaves }, importedPad: null }),
    destinationReturnModel: null,
    scene: { children: [], environment: null },
    surfCache: {},
    window,
  });
  vm.runInContext(seg, ctx);
  return { ctx, window, state,
    advance: (ms) => { clock += ms; },
    setStep: (ms) => { stepMs = ms; } };
}
const leaves = (n) => Array.from({ length: n }, () => ({ children: [] }));

test('census: complete and cached returns carry live age, explicit flags', () => {
  const h = censusHarness(leaves(10));
  const c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, false);
  assert.equal(c.censusDeferred, false);
  assert.equal(typeof c.censusAgeMs, 'number', 'complete return reports age (was absent)');
  assert.equal(typeof c.censusSpanMs, 'number', 'walk span reported');
  h.advance(10000);
  const cached = h.ctx.flightRecorderCensus();
  assert.ok(cached.censusAgeMs >= 10000, 'cached age advances: ' + cached.censusAgeMs);
  assert.equal(cached.censusPartial, false);
  assert.equal(cached.censusNodes, c.censusNodes, 'same totals from cache');
});

test('census: partial reports job age/budget; budget escalates, job not starved/discarded early', () => {
  const h = censusHarness(leaves(20000));
  h.setStep(10); /* each now() read +10 ms: 6 ms budget trips at 512 nodes */
  let c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, true);
  assert.equal(c.censusChunkBudgetMs, 6, 'fresh job keeps 6 ms');
  assert.equal(typeof c.censusJobAgeMs, 'number');
  assert.equal(c.censusAgeMs, null, 'no complete census yet: age honestly null');
  h.advance(40000); /* job now >30 s old, provider cadence starved it */
  c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, true);
  assert.equal(c.censusChunkBudgetMs, 12, 'old job budget escalates so it can finish');
  assert.ok(c.censusJobAgeMs >= 40000);
  h.advance(30000);
  c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusChunkBudgetMs, 24, '60 s+ job: 24 ms bounded budget');
  /* It still completes with identical totals. */
  let calls = 0;
  while (c.censusPartial && calls < 200) { c = h.ctx.flightRecorderCensus(); calls++; }
  assert.equal(c.censusPartial, false);
  assert.equal(c.censusNodesByScope.flight, 20001);
  assert.ok(c.censusSpanMs >= 70000, 'span covers the starved walk: ' + c.censusSpanMs);
  assert.ok(c.censusAgeMs >= 35000, 'publish age is span/2, not 0: ' + c.censusAgeMs);
});

test('census: deferral under critical retains the chunk job (198perf)', () => {
  const h = censusHarness(leaves(20000));
  h.setStep(10);
  let c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, true, 'job pending, holding walked nodes');
  h.window.__anticipateLevel = 'critical';
  c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusDeferred, true);
  assert.equal(c.censusJobDropped, false, '198perf: job retained, drop restarted forever and published total 0'); assert.equal(c.censusJobRetained, true);
  c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusJobDropped, false, 'still retained on repeat deferral');
  h.window.__anticipateLevel = undefined;
  c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, true, 'walk resumes after deferral');
  assert.ok(c.censusChunks > 1, 'resumed retained job, not a restart');
});

test('anticipate: partial/deferred census is stale, never fresh calm zeros', () => {
  const base = { constrained: true, mobile: true, phase: 'pad', warmComplete: true,
    tilesCap: 112, tilesResident: 10, fps: 30, launchT: -60 };
  /* Placeholder zeros + age null (no complete census yet). */
  const partial = { ...base, residency: { censusPartial: true, censusAgeMs: null,
    textureMiBEstimate: 0, residencyTotalMiBEstimate: 0 } };
  assert.equal(A.signals(partial).censusPartial, true);
  /* Last-complete numbers behind a partial flag must not score. */
  const partialHot = { ...base, totalMiB: 1400, textureMiB: 500, censusPartial: true, censusAgeMs: null };
  assert.ok(!A.assess(partialHot).reasons.some((r) => r.includes('residency')),
    'partial residency scores nothing (latch rule), not as fresh');
  assert.equal(A.residentTarget(partialHot), 112, 'partial total does not shrink target');
  const deferredHot = { ...base, totalMiB: 1400, censusDeferred: true, censusAgeMs: null };
  assert.ok(!A.assess(deferredHot).reasons.some((r) => r.includes('residency')));
  /* Fresh complete census still scores exactly as before. */
  const freshHot = { ...base, totalMiB: 1400, textureMiB: 500, censusPartial: false, censusAgeMs: 1000 };
  assert.ok(A.assess(freshHot).reasons.some((r) => r.startsWith('total-residency')));
  assert.equal(A.residentTarget(freshHot), 50);
});

/* ---- Fluid solver checkpoint/restore ---- */
test('fluid solver: snapshot/restore carries velocity, density, temperature, pressure', () => {
  const a = F.createFluidSolver({ nx: 8, ny: 8, nz: 8, cellSize: 2, boundary: 'open' });
  a.step(0.1, { sources: [{ center: [8, 8, 8], radius: 6, densityRate: 18,
    temperatureRate: 5, velocity: [3, 9, 1], strength: 4 }], jacobiIterations: 8 });
  const snap = a.snapshotState();
  assert.ok(a.totalDensity() > 0 && a.maxSpeed() > 0);
  const b = F.createFluidSolver({ nx: 8, ny: 8, nz: 8, cellSize: 2, boundary: 'open' });
  const r = b.restoreState(snap);
  assert.equal(r.restored, true);
  assert.equal(r.sanitized, 0);
  assert.deepEqual([...b.density], [...a.density]);
  assert.deepEqual([...b.temperature], [...a.temperature]);
  assert.deepEqual([...b.u], [...a.u]);
  assert.deepEqual([...b.pressure], [...a.pressure]);
  /* Snapshot is a copy: mutating it cannot corrupt the solver. */
  snap.density[0] = 999;
  assert.notEqual(a.density[0], 999);
  /* Continued stepping from restored state tracks the original. */
  a.step(0.1, { jacobiIterations: 8 }); b.step(0.1, { jacobiIterations: 8 });
  assert.ok(Math.abs(a.totalDensity() - b.totalDensity()) < 1e-4);
});

test('fluid solver: restore refuses grid mismatch, sanitises non-finite', () => {
  const a = F.createFluidSolver({ nx: 8, ny: 8, nz: 8 });
  const wrong = F.createFluidSolver({ nx: 4, ny: 4, nz: 4 });
  assert.equal(a.restoreState(wrong.snapshotState()).restored, false);
  assert.equal(a.restoreState(null).restored, false);
  assert.equal(a.restoreState({ nx: 8, ny: 8, nz: 8 }).restored, false, 'missing fields refused');
  const snap = a.snapshotState();
  snap.density[3] = NaN; snap.u[0] = Infinity; snap.temperature[1] = 2;
  const r = a.restoreState(snap);
  assert.equal(r.restored, true);
  assert.equal(r.sanitized, 2, 'non-finite counted, not propagated');
  assert.equal(a.density[3], 0); assert.equal(a.u[0], 0);
  assert.equal(a.temperature[1], 2);
});

/* ---- Fluid worker: checkpoint cadence, bounds, restore ---- */
function workerHarness() {
  const posted = [];
  const self = { location: { search: '' },
    postMessage: (msg, transfer) => posted.push({ msg, transfer }) };
  const ctx = vm.createContext({ console, self,
    importScripts: () => vm.runInContext(read('universe-fluid.js'), ctx) });
  ctx.self = self;
  vm.runInContext(read('universe-fluid-worker.js'), ctx);
  return { send: (m) => self.onmessage({ data: m }), posted };
}
const src = [{ center: [40, 40, 40], radius: 20, densityRate: 18,
  temperatureRate: 5, velocity: [0, 9, 0], strength: 4 }];

test('fluid worker: checkpoint every 8 steps, init restores it', () => {
  const w = workerHarness();
  w.send({ type: 'init', epoch: 0, options: { nx: 8, ny: 8, nz: 8, cellSize: 10, boundary: 'open' } });
  assert.equal(w.posted.at(-1).msg.type, 'ready');
  assert.equal(w.posted.at(-1).msg.restored, false);
  let checkpoint = null;
  for (let i = 1; i <= 8; i++) {
    w.send({ type: 'step', id: i, epoch: 0, dt: 0.1, sources: src, jacobiIterations: 4 });
    const m = w.posted.at(-1).msg;
    assert.equal(m.type, 'density');
    if (i < 8) assert.equal(m.checkpoint, undefined, 'no checkpoint churn before step 8');
    else checkpoint = m.checkpoint;
  }
  assert.ok(checkpoint, 'step 8 carries a checkpoint');
  assert.ok(checkpoint.density.some((v) => v > 0));
  assert.ok(checkpoint.temperature.some((v) => v > 0));
  /* Respawned worker restores velocity/temperature, not zero. */
  const w2 = workerHarness();
  w2.send({ type: 'init', epoch: 0, checkpoint,
    options: { nx: 8, ny: 8, nz: 8, cellSize: 10, boundary: 'open' } });
  assert.equal(w2.posted.at(-1).msg.restored, true);
  w2.send({ type: 'step', id: 1, epoch: 0, dt: 0.01, sources: [], jacobiIterations: 4 });
  assert.ok(w2.posted.at(-1).msg.max > 0, 'density survived respawn');
});

test('fluid worker: message bounds (sources, options, grid)', () => {
  const w = workerHarness();
  w.send({ type: 'init', epoch: 0, options: { nx: 8, ny: 8, nz: 8, cellSize: 1e9,
    buoyancy: 1e9, confinement: -50, densityDissipation: NaN } });
  assert.equal(w.posted.at(-1).msg.type, 'ready', 'extreme options clamped, not fatal');
  const many = Array.from({ length: 5000 }, () => src[0]);
  w.send({ type: 'step', id: 1, epoch: 0, dt: 0.1, sources: many, jacobiIterations: 1e9 });
  const m = w.posted.at(-1).msg;
  assert.equal(m.type, 'density');
  assert.ok(Number.isFinite(m.max), 'bounded sources/iterations: finite field');
  w.send({ type: 'step', id: 2, epoch: 0, dt: 0.1, sources: 'nope' });
  assert.equal(w.posted.at(-1).msg.type, 'density', 'non-array sources ignored');
  const wBad = workerHarness();
  wBad.send({ type: 'init', epoch: 0, options: { nx: 64, ny: 64, nz: 64 } });
  assert.ok(wBad.posted.at(-1).msg.error, 'oversize grid still refused');
});

/* ---- Volume carry wiring (source-pinned, as deep-local-89-c) ---- */
test('volume: checkpoint carry, density seed, recorded loss, sustained-success respawn', () => {
  const launch = read('lunx-launch.js');
  assert.match(launch, /checkpoint:this\.fluidCheckpoint\|\|null/, 'respawn sends checkpoint');
  assert.match(launch, /this\.fluidCheckpoint=m\.checkpoint/, 'worker checkpoints retained');
  assert.match(launch, /seedSolver\(this\.cpu,forceLocal\?'worker-death-local-carry'/,
    'local carry seeded from checkpoint/density, not zero');
  assert.match(launch, /solver\.density\[i\]=this\.data\[i\]\/255\*3/,
    'packed density seeds solver when no checkpoint');
  assert.match(launch, /lost:\['velocity','temperature','pressure'\]/,
    'unrestorable fields recorded lost, not faked');
  assert.match(launch, /fluidStateLoss/, 'loss exposed on the volume');
  assert.match(launch, /\+\+this\.cpuWorkerSuccesses>=100\)this\.cpuWorkerFailures=0/,
    'failure counter resets only after sustained success (no respawn storm)');
  assert.ok(!launch.includes('this.cpuWorkerFailures=0;this.data.set'),
    'one success no longer resets failures');
  assert.match(launch, /this\.cpu=null;\n\s+\/\* State now lives|State now lives in the worker/,
    'local solver dropped once worker owns state');
  assert.match(launch, /LUNX fluid step failed[\s\S]{0,600}this\.release\(\);this\.initCPU\(\);/,
    'GPU step failure falls back to CPU like device loss');
  assert.match(launch, /this\.fluidCheckpoint=null;this\.fluidCheckpointAgeSteps=0/,
    'reset clears checkpoint (no stale state resurrection)');
  assert.match(app, /fluidStateLoss:v\.fluidStateLoss\|\|null/,
    'status domains expose the recorded loss');
});
