/* deep-local-194: fresh full-scope wider pad census extraction.
 * 193 gate census was the early gate:loading scope (tex223.1
 * total325.1 ref108 geom28.8, identical F9/Heavy, deferred, age
 * null) vs full pad scope ref438/geom106.5 in 191/192: pressure
 * deferral froze it at pad hold, nothing invalidated it when pad
 * assets finished, recorder sanitize dropped every residency key
 * past 40 (total/wider/age), and the gate never read the wider
 * fields. Local only, headless. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const app = read('app.js');
const require = createRequire(import.meta.url);
const { sanitize, summarizeState } = require('../universe-flight-recorder.js');

test('194 stamp', () => assert.match(read('universe-build.js'), /2026-12-24-deep-local-197/));

function censusHarness(state, extra = {}) {
  const seg = app.slice(app.indexOf('var _frCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  let clock = 1000;
  const window = { __textureUploadQueue: () => ({ queuedBytes: 0 }) };
  const ctx = vm.createContext({
    console,
    performance: { now: () => clock },
    lcSurf: () => ({ lunxRoot: { children: state.leaves }, importedPad: null }),
    destinationReturnModel: null,
    scene: { children: [], environment: null },
    surfCache: {},
    window,
    ...extra,
  });
  vm.runInContext(seg, ctx);
  return { ctx, window, advance: (ms) => { clock += ms; } };
}
const leaves = (n) => Array.from({ length: n }, () => ({ children: [] }));

test('194 force: fresh complete wider census under critical, seq advances, changed tree recounts', () => {
  const state = { leaves: leaves(50) };
  const h = censusHarness(state);
  const c1 = h.ctx.flightRecorderCensus();
  assert.equal(c1.censusPartial, false);
  assert.equal(typeof c1.residencyWiderTotalMiBEstimate, 'number');
  assert.equal(typeof c1.censusWider193.geometryCpuCopyMiB, 'number');
  assert.equal(c1.censusSeq194, 1);
  /* Totals/wider/age/seq are the first publish keys (sanitize cap). */
  assert.deepEqual(Object.keys(c1).slice(0, 5),
    ['censusSeq194', 'censusAgeMs', 'residencyTotalMiBEstimate',
     'residencyWiderTotalMiBEstimate', 'censusWider193']);
  /* Critical defers a normal census; explicit force still extracts. */
  state.leaves = leaves(80);
  h.advance(40000);
  h.window.__anticipateLevel = 'critical';
  assert.equal(h.ctx.flightRecorderCensus().censusDeferred, true);
  const forced = h.ctx.censusForce194();
  assert.equal(forced.censusDeferred, false);
  assert.equal(forced.censusPartial, false);
  assert.equal(forced.censusForce194.complete, true);
  assert.equal(forced.censusSeq194, 2, 'new publish, not the stale cache');
  assert.equal(forced.censusNodesByScope.flight, 81, 'full current scope recounted');
  assert.equal(typeof forced.residencyWiderTotalMiBEstimate, 'number');
  assert.equal(h.window.__census191.censusSeq194, 2, 'gate cross-check object updated');
  /* Invalidate drops cache+job so the next census is fresh scope. */
  state.leaves = leaves(10);
  h.ctx.censusInvalidate194('test');
  assert.equal(h.window.__census191, null);
  h.window.__anticipateLevel = undefined;
  const c3 = h.ctx.flightRecorderCensus();
  assert.equal(c3.censusNodesByScope.flight, 11);
  assert.equal(c3.censusSeq194, 3);
});

test('194 deferral: pressure at pad hold progresses, pressure elsewhere and powered flight defer', () => {
  /* Pad hold: launch active, ignition not pressed (no launchState). */
  const pad = censusHarness({ leaves: leaves(30) },
    { S: { flight: { launchActive: true } } });
  pad.window.__anticipateLevel = 'pressure';
  const c = pad.ctx.flightRecorderCensus();
  assert.equal(c.censusDeferred, false, 'pressure alone no longer freezes pad census');
  assert.equal(c.censusPartial, false);
  /* Critical at pad hold still defers. */
  pad.advance(40000);
  pad.window.__anticipateLevel = 'critical';
  assert.equal(pad.ctx.flightRecorderCensus().censusDeferred, true);
  /* Pressure away from pad hold defers exactly as before (once a
   * census exists; with none, the 120 s force escape fires). */
  const away = censusHarness({ leaves: leaves(30) });
  assert.equal(away.ctx.flightRecorderCensus().censusPartial, false);
  away.advance(40000);
  away.window.__anticipateLevel = 'pressure';
  assert.equal(away.ctx.flightRecorderCensus().censusDeferred, true);
  /* Powered/terminal flight (launchState t>=-30) defers; force bypasses. */
  const powered = censusHarness({ leaves: leaves(30) },
    { S: { flight: { launchActive: true } }, launchState: { t: -10, done: false } });
  assert.equal(powered.ctx.flightRecorderCensus().censusDeferred, true);
  assert.equal(powered.ctx.censusForce194().censusForce194.complete, true);
});

test('194 recorder sanitize: critical residency keys survive the 40-key cap', () => {
  const residency = {};
  for (let i = 0; i < 45; i++) residency['filler' + i] = i;
  residency.residencyTotalMiBEstimate = 325.1;
  residency.residencyWiderTotalMiBEstimate = 361.4;
  residency.censusWider193 = { backingExtraMiB: 1.2, geometryCpuCopyMiB: 28.8, defer193: { released: false, pending: ['sky', 'night'] } };
  residency.censusAgeMs = 1234;
  residency.censusSeq194 = 7;
  residency.censusDeferred = true;
  residency.textureFormats191 = { 'ktx2:x': { count: 1, miB: 2 } };
  residency.notKept194 = 'dropped';
  const out = sanitize({ residency });
  assert.equal(out.residency.residencyTotalMiBEstimate, 325.1);
  assert.equal(out.residency.residencyWiderTotalMiBEstimate, 361.4);
  assert.equal(out.residency.censusWider193.geometryCpuCopyMiB, 28.8);
  assert.equal(out.residency.censusAgeMs, 1234, 'age extractable, not null forever');
  assert.equal(out.residency.censusSeq194, 7);
  assert.equal(out.residency.censusDeferred, true);
  assert.equal(out.residency.textureFormats191['ktx2:x'].miB, 2);
  assert.deepEqual(out.residency.censusWider193.defer193.pending, ['sky', 'night']);
  assert.equal(out.residency.notKept194, undefined, 'non-critical keys keep the cap');
  assert.equal(out.residency.filler44, undefined);
  const sum = summarizeState({ phase: 'launch:On the pad', residency });
  assert.equal(sum.residency.widerTotalMiB, 361.4);
  assert.equal(sum.residency.censusAgeMs, 1234);
  assert.equal(sum.residency.censusDeferred, true);
});

test('194 wiring: gate-ready invalidation, force API in both worlds', () => {
  assert.match(app, /__censusInvalidate194\('gate-ready-pad'\)/);
  assert.match(app, /window\.__censusForce194=censusForce194/);
  for (const f of ['simulation-app.js', 'observation-app.js']) {
    assert.match(read(f), /censusForce194/, f);
    assert.match(read(f), /residencyWiderTotalMiBEstimate/, f);
  }
});
