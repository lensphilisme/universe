/* log227a lane A: owner iPhone 226-fx logs.
 * (1) F9 ascent context lost T+45, programs 273->24, warmup 20/69,
 *     cutaway pending 1247, first-use 77, census stale 61 s then 0.
 * (2) Earth entry: program burst 7->213 at pad, fps 9.3->0.7.
 * Fixes in app.js only: gate warmup admission, pad-idle/restore pump
 * cadence, cutaway release deferred out of powered ascent, staged
 * context-restore requeue + extending window, census stale-flagged
 * never-zero + bounded chunk progress past 45 s. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

function censusHarness(state, extra = {}) {
  const seg = app.slice(app.indexOf('var _frCensus'),
    app.indexOf('if(window.UniverseFlightRecorder){'));
  let clock = 1000;
  const window = { __textureUploadQueue: () => ({ queuedBytes: 0 }) };
  const ctx = vm.createContext({
    console,
    performance: { now: () => clock + performance.now() }, /* real elapsed so chunk budgets trip */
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

test('log227a census: invalidate keeps flagged stale, never zero, republishes fresh', () => {
  const state = { leaves: leaves(120000) }; /* big enough that one bounded chunk cannot republish */
  const h = censusHarness(state);
  let c1 = h.ctx.flightRecorderCensus();
  for (let i = 0; i < 200 && c1.censusPartial; i++) { h.advance(100); c1 = h.ctx.flightRecorderCensus(); }
  assert.equal(c1.censusPartial, false);
  assert.ok(c1.censusNodes > 0);
  /* Context-restore path: invalidate, then critical deferral. The
   * answer must be the last complete census, flagged stale with a
   * true age — not the old census0. */
  h.advance(20000);
  h.ctx.censusInvalidate194('context-restore227');
  h.window.__anticipateLevel = 'critical';
  h.advance(5000);
  const c2 = h.ctx.flightRecorderCensus();
  assert.notEqual(c2.censusNodes, 0, 'never zero after a complete census');
  assert.equal(c2.censusNodes, c1.censusNodes, 'stale scope is the last complete census');
  assert.equal(c2.censusStale227, true);
  assert.ok(c2.censusAgeMs >= 25000, 'true age, got ' + c2.censusAgeMs);
  /* Stale census progresses bounded chunks even under critical and
   * republishes fresh, clearing the stale flag. */
  let c3 = c2;
  for (let i = 0; i < 50 && (c3.censusPartial || c3.censusStale227); i++) {
    h.advance(1000);
    c3 = h.ctx.flightRecorderCensus();
  }
  assert.equal(c3.censusPartial, false, 'republished complete under critical');
  assert.ok(!c3.censusStale227, 'fresh publish clears stale flag');
  assert.ok(c3.censusSeq194 > c1.censusSeq194, 'seq advances on republish');
});

test('log227a census: >45s old census chunks under critical instead of freezing', () => {
  const h = censusHarness({ leaves: leaves(30) });
  let c1 = h.ctx.flightRecorderCensus();
  for (let i = 0; i < 200 && c1.censusPartial; i++) { h.advance(100); c1 = h.ctx.flightRecorderCensus(); }
  assert.equal(c1.censusPartial, false);
  h.advance(61000); /* owner stale 61 s */
  h.window.__anticipateLevel = 'critical';
  let c = h.ctx.flightRecorderCensus();
  for (let i = 0; i < 50 && c.censusPartial; i++) { h.advance(1000); c = h.ctx.flightRecorderCensus(); }
  assert.equal(c.censusDeferred, false, 'not deferred forever');
  assert.equal(c.censusPartial, false, 'republished');
  assert.ok(c.censusAgeMs < 61000, 'age reset by republish, got ' + c.censusAgeMs);
});

test('log227a warmup admission: created+pumped behind gate before ready, capped, skipped in countdown/QA', () => {
  const seg = app.slice(app.indexOf('function finishLaunchFirstFrame'),
    app.indexOf('function launchDepthRoots'));
  const createAt = seg.indexOf('createEffectWarmup(L)');
  const readyAt = seg.indexOf("setLaunchAssetGate('ready')");
  assert.ok(createAt > -1 && readyAt > createAt, 'warmup exists before ready');
  assert.match(seg, /warmup-gate227/);
  assert.match(seg, /_wgSkip250=\(qaMode\|\|\(typeof launchState!=='undefined'&&launchState\)\)/,
    'countdown/QA never wait behind gate');
  assert.match(seg, /_wgCap227=_wgSkip250\?0:/, 'skip zeroes the gate cap');
  assert.match(seg, /90000:45000/, 'root250 generous total cap constrained/desktop');
  assert.match(seg, /_wgStall250/, 'root250 progress watchdog bounds a genuine stall');
  assert.match(seg, /shader warmup '\+_wr227\.compiled\+'\/'\+_wr227\.total/,
    'progress labelled compiled/total');
});

test('log227a pump cadence: pad-idle 50ms, restore unthrottled, powered keeps 250ms + fps yield', () => {
  assert.match(app, /_restore227\?0:_padIdle227\?50:250/);
  assert.match(app, /renderedFrames%2===0\|\|!launchState\|\|launchState\.t<-30\|\|performance\.now\(\)<\(window\.__contextRestoreUntil\|\|0\)/);
  assert.match(app, /launchState\.t>=-10&&typeof perfState!=='undefined'&&perfState\.fps<12 \/\*route232 fps yield extends into terminal count/,
    'route232: fps-collapse yield includes terminal count (gate fps0.08, programs 228->323 starved T-10); drain resumes fps>=12');
  assert.match(app, /warmup-ignition227/, 'incomplete warmup at ignition recorded, not refused');
});

test('log227a cutaway: no release into powered ascent, sep/coast do not pre-prepare clones', () => {
  assert.match(app, /\(\(!_ls188\|\|_ls188\.t<-30\)&&window\.UniverseLaunchCam\?\.mode\?\.\(\)==='cutaway'\?'cutaway':null\)/);
  assert.match(app, /why==='return'\|\|why==='abort'\)\)\{L\.cutawayWarmupReleased189=true;try\{for\(const o of \(L\.model\?\.prepareCutaway/);
  assert.match(app, /if\(why==='cutaway'\)\{ \/\*log227a cutaway-only release also after full deferred release/);
});

test('log227a context restore: staged force requeue, extending window, census stashed', () => {
  assert.match(app, /stageWarmupEnqueue189\(L,L\.effectWarmupObjects\.slice\(\),true\)/);
  assert.match(app, /function stageWarmupEnqueue189\(L,objs,force227\)/);
  assert.match(app, /enqueue\(part,force227\?\{force:true\}:undefined\)/);
  assert.match(app, /__contextRestoreStart227/);
  assert.match(app, /_now198-\(window\.__contextRestoreStart227\|\|_now198\)<30000\)window\.__contextRestoreUntil=_now198\+2000/);
  assert.match(app, /_frCensusStale227=\{at:_frCensus\.at,value:_frCensus\.value\};_frCensus=\{at:0,value:null\}/);
  /* Pinned 189/deferred-crash contracts survive. */
  assert.match(app, /_frCensus=\{at:0,value:null\}/);
  assert.match(app, /__contextRestoreUntil=performance\.now\(\)\+4000/);
});
