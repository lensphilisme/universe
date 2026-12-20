/* Perf audit follow-up (local): the lunx-model dispose/evict pumps
 * still carried the pattern universe-anticipate's budget queue was
 * fixed for — shift() O(n^2) on a deep backlog, cancelled jobs
 * bypassing the per-pump item bound (an all-cancelled backlog
 * scanned entire in one pump), and one throwing dispose/eviction
 * aborting the pump, propagating into update()/scan()/animate
 * housekeeping and killing the scheduled drain (arm after the
 * loop never ran). Census: the 60k node cap was one global
 * counter, so a flight phase past 60k starved observatory and
 * surface to zero increments (falsely absent residency), and
 * InstancedMesh instanceMatrix/instanceColor arrays bypassed the
 * shared-backing-array dedupe, counting a shared array per mesh.
 * Headless only: none of this proves device fps. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const model = read('lunx-model.js');

function loadModel() {
  const timers = [], events = [];
  const window = { UniverseFlightRecorder: { event: (type, data) => events.push([type, data]) } };
  vm.runInContext(model, vm.createContext({
    window, console,
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
  }));
  const drainTimers = () => { while (timers.length) timers.shift()(); };
  return { LunxModel: window.LunxModel, timers, events, drainTimers };
}
const node = (geometry, material, children = []) => ({
  geometry, material, children, isMesh: !!geometry,
  traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); },
});

test('pumpDispose: cancellations count toward the pump bound and drain over pumps', () => {
  const { LunxModel, drainTimers } = loadModel();
  const geos = Array.from({ length: 30 }, () => ({ disposals: 0, dispose() { this.disposals++; } }));
  const coldNodes = geos.map((g) => node(g, null));
  const scope = { children: coldNodes }; /* deep-local-98 */
  const mgr = LunxModel.createColdResourceManager(scope,
    { geometries: new Set(geos), textures: new Set(), materials: new Set() },
    { disposeBudget: 3 });
  let r = mgr.update(coldNodes);
  assert.equal(r.geometries, 3);
  assert.equal(r.disposeQueued, 27);
  /* Every queued geometry becomes used-again: one pump may cancel
   * at most the budget, not scan the whole 27-deep backlog. */
  r = mgr.update(coldNodes.slice(0, 3));
  assert.equal(r.disposeCancelled, 3, 'cancelled jobs bounded per pump');
  assert.equal(r.disposeQueued, 24);
  drainTimers();
  r = mgr.report();
  assert.equal(r.disposeCancelled, 27, 'backlog still drains fully over scheduled pumps');
  assert.equal(r.disposeQueued, 0);
  assert.ok(geos.slice(3).every((g) => g.disposals === 0), 'used-again resources never disposed');
});

test('pumpDispose: a throwing dispose is isolated, counted, recorded; drain and arm continue', () => {
  const { LunxModel, timers, events, drainTimers } = loadModel();
  const geos = [0, 1, 2, 3].map((i) => ({
    disposals: 0,
    dispose() { if (i === 1) throw new Error('dispose boom'); this.disposals++; },
  }));
  const coldNodes = geos.map((g) => node(g, null));
  const scope = { children: coldNodes }; /* deep-local-98 */
  const mgr = LunxModel.createColdResourceManager(scope,
    { geometries: new Set(geos), textures: new Set(), materials: new Set() },
    { disposeBudget: 2 });
  let r;
  assert.doesNotThrow(() => { r = mgr.update(coldNodes); },
    'poison dispose must not propagate into update()/animate housekeeping');
  assert.equal(r.geometries, 1, 'job before the poison job disposed');
  assert.equal(r.disposeErrors, 1);
  assert.equal(r.disposeQueued, 2, 'jobs after the poison job remain queued');
  assert.ok(timers.length >= 1, 'reschedule arm ran despite the throw');
  drainTimers();
  r = mgr.report();
  assert.equal(r.geometries, 3, 'jobs after the poison job still drain');
  assert.equal(r.disposeQueued, 0);
  assert.equal(r.disposeErrors, 1);
  assert.ok(events.some(([, d]) => d.label === 'cold-resources' && d.action === 'error' && d.phase === 'dispose'));
  assert.ok(events.some(([, d]) => d.label === 'cold-resources' && d.action === 'drained' && d.errors === 1));
});

test('pumpDispose/pumpEvict: head index, not shift(); large backlog drains FIFO', () => {
  const disposeBody = model.slice(model.indexOf('function pumpDispose'), model.indexOf('function update('));
  const evictBody = model.slice(model.indexOf('function pumpEvict'), model.indexOf('function enqueueEvict'));
  assert.ok(!disposeBody.includes('.shift()'), 'pumpDispose head index, not O(n^2) shift()');
  assert.ok(!evictBody.includes('.shift()'), 'pumpEvict head index, not O(n^2) shift()');
  assert.match(disposeBody, /phase:'stillWanted'/, 'throwing wanted-check cancels, never disposes');
  assert.match(evictBody, /phase:'stillWanted'/, 'throwing wanted-check cancels, never evicts');
  const { LunxModel, drainTimers } = loadModel();
  const order = [];
  const geos = Array.from({ length: 1436 }, (_, i) => ({ dispose() { order.push(i); } }));
  const coldNodes = geos.map((g) => node(g, null));
  const scope = { children: coldNodes }; /* deep-local-98 */
  const mgr = LunxModel.createColdResourceManager(scope,
    { geometries: new Set(geos), textures: new Set(), materials: new Set() },
    { disposeBudget: 48 });
  mgr.update(coldNodes);
  drainTimers();
  assert.equal(order.length, 1436);
  assert.ok(order.every((v, i) => v === i), 'FIFO order preserved across compaction');
  assert.equal(mgr.report().disposeQueued, 0);
});

const mkGeo = (key, dispose = () => {}) => ({
  attributes: { position: { array: new Float32Array([1, 2, 3]) } }, index: null,
  userData: { v60StreamSource: { assembly: 'site', key } },
  boundingBox: {}, boundingSphere: { radius: 2 }, dispose,
});

test('pumpEvict: cancellations count toward the pump bound and drain over pumps', () => {
  const { LunxModel, drainTimers } = loadModel();
  const geos = Array.from({ length: 8 }, (_, i) => mkGeo('g' + i));
  const nodes = geos.map((g) => node(g, null));
  const scope = node(null, null, nodes);
  const m = LunxModel.createGeometryResidency(scope, new Set(geos),
    async () => ({ cachedBytes: 0 }), () => true, new Set(), { evictBudget: 2 });
  m.scan(nodes, true, new Map());
  let r = m.report();
  assert.equal(r.evicted, 2);
  assert.equal(r.evictQueued, 6);
  /* Nothing is cold-wanted any more: the scan-end pump may cancel
   * at most the budget, not the whole 6-deep backlog. */
  m.scan([], false, new Map());
  r = m.report();
  assert.equal(r.evictCancelled, 2, 'cancelled evictions bounded per pump');
  assert.equal(r.evictQueued, 4);
  drainTimers();
  r = m.report();
  assert.equal(r.evictCancelled, 6, 'backlog still drains fully over scheduled pumps');
  assert.equal(r.evictQueued, 0);
  assert.ok(geos.slice(2).every((g) => g.attributes.position), 'cancelled payload intact');
});

test('pumpEvict: a throwing eviction is isolated, counted, recorded; drain and arm continue', () => {
  const { LunxModel, timers, events, drainTimers } = loadModel();
  const geos = [mkGeo('poison', () => { throw new Error('evict boom'); }), mkGeo('a'), mkGeo('b')];
  const nodes = geos.map((g) => node(g, null));
  const scope = node(null, null, nodes);
  const m = LunxModel.createGeometryResidency(scope, new Set(geos),
    async () => ({ cachedBytes: 0 }), () => true, new Set(), { evictBudget: 1 });
  assert.doesNotThrow(() => m.scan(nodes, true, new Map()),
    'poison eviction must not propagate into scan()');
  let r = m.report();
  assert.equal(r.evicted, 0);
  assert.equal(r.evictErrors, 1);
  assert.equal(r.evictQueued, 2, 'jobs after the poison job remain queued');
  assert.ok(timers.length >= 1, 'reschedule arm ran despite the throw');
  drainTimers();
  r = m.report();
  assert.equal(r.evicted, 2, 'jobs after the poison job still drain');
  assert.equal(r.evictQueued, 0);
  assert.equal(r.evictErrors, 1);
  assert.ok(geos[0].attributes.position, 'poison payload not dropped or marked cold');
  assert.equal(r.coldGeometries, 2);
  assert.ok(events.some(([, d]) => d.label === 'geometry-eviction' && d.action === 'error' && d.phase === 'run'));
  assert.ok(events.some(([, d]) => d.label === 'geometry-eviction' && d.action === 'drained' && d.errors === 1));
});

/* ---- Census ---- */

const censusSeg = app.slice(app.indexOf('var _frCensus'),
  app.indexOf('if(window.UniverseFlightRecorder){'));
const tex = (w) => ({ isTexture: true, image: { width: w, height: w / 2 },
  generateMipmaps: false, source: {} });
const texNode = (map) => ({ children: [],
  geometry: { attributes: { position: { array: new Float32Array(3) } } },
  material: { map } });
const mib = (w) => Math.round(w * (w / 2) * 4 / 104857.6) / 10;
function runCensus(flightRoot) {
  const ctx = vm.createContext({
    console, performance: { now: () => 1000 },
    lcSurf: () => ({ lunxRoot: flightRoot, importedPad: null }),
    destinationReturnModel: null,
    scene: { children: [texNode(tex(1024))], environment: null },
    surfCache: { enceladus: { children: [texNode(tex(512))] } },
  });
  vm.runInContext(censusSeg, ctx);
  return ctx.flightRecorderCensus();
}

test('census: 60k cap is per phase — flight truncation does not starve observatory/surface', () => {
  const leaves = Array.from({ length: 60010 }, () => ({ children: [] }));
  const c = runCensus({ children: leaves });
  assert.equal(c.censusTruncated, true);
  assert.deepEqual({ ...c.censusTruncatedByScope },
    { flight: true, observatory: false, surface: false },
    'only the flight increment is a floor');
  assert.equal(c.censusNodesByScope.flight, 60000, 'flight phase capped at 60k distinct nodes');
  assert.equal(c.censusNodesByScope.observatory, 2, 'observatory still walked');
  assert.equal(c.censusNodesByScope.surface, 2, 'surface still walked');
  assert.equal(c.censusObservatoryTextureMiBEstimate, mib(1024),
    'observatory residency counted, not zeroed by flight truncation');
  assert.equal(c.censusSurfaceTextureMiBEstimate, mib(512),
    'surface residency counted, not zeroed by flight truncation');
});

test('census: exactly 60k flight nodes is not truncation', () => {
  const leaves = Array.from({ length: 59999 }, () => ({ children: [] }));
  const c = runCensus({ children: leaves });
  assert.equal(c.censusTruncated, false);
  assert.deepEqual({ ...c.censusTruncatedByScope },
    { flight: false, observatory: false, surface: false });
  assert.equal(c.censusNodesByScope.flight, 60000);
  assert.equal(c.censusObservatoryTextureMiBEstimate, mib(1024));
});

test('census: InstancedMesh instanceMatrix/instanceColor share the backing-array dedupe', () => {
  const sharedArr = new Float32Array(262144); /* 1 MiB */
  const colorArr = new Float32Array(262144);
  const ownArr = new Float32Array(262144);
  const geometry = { attributes: { position: { array: sharedArr } } };
  const inst = (instanceMatrix, instanceColor, geo = geometry) => ({
    children: [], isInstancedMesh: true, geometry: geo, material: null,
    instanceMatrix, instanceColor,
  });
  const root = { children: [
    inst({ array: sharedArr }, { array: colorArr }),
    /* Same backing arrays behind distinct attribute objects. */
    inst({ array: sharedArr }, { array: colorArr }),
    /* A distinct instance array still counts. */
    inst({ array: ownArr }, null, null),
  ] };
  const c = runCensus(root);
  assert.equal(c.geometryMiBEstimate, 3,
    'position + instanceColor + own instanceMatrix, each backing array once');
  assert.equal(c.duplicateGeometryMiBEstimate, 3,
    'shared instanceMatrix x2 + shared instanceColor reported duplicate, not double-counted');
});
