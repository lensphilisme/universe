/* deep-local-198-perf: owner iPhone197 pad 123.9s (77.5 hidden),
 * programs 209@128s, fps 7.8 median 114ms p95 3152ms, draws 1388,
 * tris 1.07M, census partial total 0 invalid, context 0.
 * Causes fixed here: (1) census pressure-deferral dropped the chunk
 * job every snapshot once launchState existed (countdown t<-30) and
 * the 120s force-escape required fps>=15, so at 7.8fps no complete
 * census ever published and partial returns carried total 0;
 * (2) warmup pump was gated off under pressure/critical forever at
 * pad, so programs compiled at first draw instead of spread over
 * pad idle. Local only, no push. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');

function harness(leaves, extra = {}) {
  const seg = app.slice(app.indexOf('var _frCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  let clock = 1000;
  const window = { __textureUploadQueue: () => ({ queuedBytes: 0 }) };
  const ctx = vm.createContext({
    console,
    performance: { now: () => (clock += 1) },
    lcSurf: () => ({ lunxRoot: { children: leaves }, importedPad: null }),
    destinationReturnModel: null,
    scene: { children: [], environment: null },
    surfCache: {},
    perfState: { fps: 7.8 },
    window,
    ...extra,
  });
  vm.runInContext(seg, ctx);
  return { ctx, window, advance: (ms) => { clock += ms; } };
}
const leaf = () => ({
  children: [],
  geometry: { attributes: { position: { array: new Float32Array(3000) } }, index: null, morphAttributes: {} },
  material: { map: { isTexture: true, image: { width: 512, height: 512 }, generateMipmaps: false } },
});
const leaves = (n) => Array.from({ length: n }, leaf);

test('198perf census: pressure during countdown (t<-30, fps 7.8) progresses, partial total is a lower bound not 0', () => {
  const h = harness(leaves(4000), {
    S: { flight: { launchActive: true } },
    launchState: { t: -60, done: false },
  });
  h.window.__anticipateLevel = 'pressure';
  let c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusDeferred, false, 'pad-idle pressure must not defer census');
  if (c.censusPartial) {
    assert.ok(c.residencyTotalMiBEstimate > 0, 'partial total lower bound, not 0');
    assert.ok(c.residencyWiderTotalMiBEstimate >= c.residencyTotalMiBEstimate);
    assert.equal(c.censusPartialLowerBound, true);
    assert.ok(c.censusPartialLowerBoundMiB > 0);
  }
  for (let i = 0; i < 200 && c.censusPartial; i++) c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, false, 'job completes under pad pressure');
  assert.ok(c.residencyWiderTotalMiBEstimate > 0);
  assert.equal(c.censusNodesByScope.flight, 4001);
});

test('198perf census: critical defers but retains the job; resume completes without restart', () => {
  const h = harness(leaves(4000), {
    S: { flight: { launchActive: true } },
    launchState: { t: -60, done: false },
  });
  let c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, true, 'large tree chunks');
  const nodesBefore = c.censusJobNodes;
  assert.ok(nodesBefore > 0 && c.residencyTotalMiBEstimate > 0);
  h.window.__anticipateLevel = 'critical';
  const d = h.ctx.flightRecorderCensus();
  assert.equal(d.censusDeferred, true);
  assert.equal(d.censusJobDropped, false, 'job retained under critical');
  assert.equal(d.censusJobRetained, true);
  assert.ok(d.residencyTotalMiBEstimate > 0, 'deferred lower bound, not total 0');
  h.window.__anticipateLevel = 'calm';
  for (let i = 0; i < 200 && c.censusPartial; i++) c = h.ctx.flightRecorderCensus();
  assert.equal(c.censusPartial, false);
  assert.equal(c.censusNodesByScope.flight, 4001, 'resumed job counted full scope once');
});

test('198perf census: powered flight t>=-30 still defers', () => {
  const h = harness(leaves(30), {
    S: { flight: { launchActive: true } },
    launchState: { t: -10, done: false },
  });
  h.window.__anticipateLevel = 'pressure';
  assert.equal(h.ctx.flightRecorderCensus().censusDeferred, true);
});

test('198perf warmup: pad-idle pump allowed under pressure, ascent protection kept', () => {
  assert.match(app, /__anticipateLevel!=='pressure'&&window\.__anticipateLevel!=='critical'\)\|\|!launchState\|\|launchState\.t<-30/);
  assert.match(read('simulation-app.js'), /launchState\.t<-30/);
  assert.match(app, /censusPartialLowerBoundMiB/);
  assert.match(read('universe-build.js'), /2026-12-24-deep-local-198/);
});

test('198perf idle refresh: late stamp mismatch never reloads mid-session', async () => {
  const { createRequire } = await import('node:module');
  const build = createRequire(import.meta.url)('../universe-build.js');
  assert.equal(build.decide('197', '198', null, null, 500, false), 'reload', 'early mismatch heals once');
  assert.equal(build.decide('197', '198', null, null, 4500, false), 'late-mismatch-no-reload', 'owner 4-5s idle refresh');
  assert.equal(build.decide('197', '198', null, null, 500, true), 'late-mismatch-no-reload', 'entered Simulation');
  assert.equal(build.decide('198', '198', null, null, 4500, true), 'current');
  assert.equal(build.decide('197', '198', '198', null, 500, false), 'already-tried');
});
