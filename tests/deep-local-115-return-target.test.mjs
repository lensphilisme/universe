import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Preview from '../universe-return-preview.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('115 stamp', () => {
  assert.ok(read('universe-build.js').includes('2026-12-22-deep-local-178'));
});

test('115 liveReturnTarget: live transfer state wins over frozen handoff snap, every call', () => {
  const snap = { position: [6571000, 0, 0], velocity: [0, 7784, 0], t: 583 };
  const earth = { earthPosition: [1.496e11, 0, 0], earthVelocity: [0, 29780, 0] };
  // Ship has flown half an orbit + burned since handoff.
  const st = { p: [1.496e11 - 6771000, 0, 0], v: [0, 29780 - 7600, 0], elapsed: 15681 };
  const t1 = Preview.liveReturnTarget({ transferState: st, snap, ...earth });
  assert.equal(t1.live, true);
  assert.deepEqual(t1.initial.position, [-6771000, 0, 0]);
  assert.deepEqual(t1.initial.velocity, [0, -7600, 0]);
  assert.equal(t1.elapsedS, 15681);
  // Next frame, ship moved: target moves with it (not cached).
  st.p = [1.496e11, 6871000, 0]; st.v = [29780 - 7500, 0, 0]; st.elapsed += 60;
  const t2 = Preview.liveReturnTarget({ transferState: st, snap, ...earth });
  assert.deepEqual(t2.initial.position, [0, 6871000, 0]);
  assert.notDeepEqual(t2.initial.position, t1.initial.position);
});

test('115 liveReturnTarget fallbacks: snap pre-handoff, reference, invalid never NaN', () => {
  const ref = { position: [6571000, 0, 0], velocity: [0, 7784, 0] };
  const snap = { position: [6600000, 0, 0], velocity: [0, 7700, 0], t: 10 };
  assert.equal(Preview.liveReturnTarget({ snap, reference: ref }).live, false);
  assert.deepEqual(Preview.liveReturnTarget({ snap, reference: ref }).initial.position, [6600000, 0, 0]);
  assert.match(Preview.liveReturnTarget({ reference: ref }).source, /reference/);
  // NaN transfer state must not poison the target: snap fallback.
  const bad = Preview.liveReturnTarget({
    transferState: { p: [NaN, 0, 0], v: [0, 0, 0], elapsed: 1 }, snap,
    earthPosition: [0, 0, 0], earthVelocity: [0, 0, 0], reference: ref });
  assert.deepEqual(bad.initial.position, [6600000, 0, 0]);
  assert.equal(Preview.liveReturnTarget({}), null);
  assert.equal(Preview.liveReturnTarget({ snap: { position: [0,0,0], velocity: [0,0,0] } }), null);
});

test('115 previewDue: material change + panel open reprices, closed panel tracks only', () => {
  const mk = (x, v) => Preview.liveReturnTarget({
    snap: { position: [x, 0, 0], velocity: [0, v, 0] } });
  const k1 = Preview.returnTargetKey(mk(6571000, 7784), 'nominal/1/new');
  const kCoast = Preview.returnTargetKey(mk(6571000 + 5000, 7784), 'nominal/1/new');
  const kBurn = Preview.returnTargetKey(mk(6571000, 7784 - 200), 'nominal/1/new');
  const kSettings = Preview.returnTargetKey(mk(6571000, 7784), 'steep/1/new');
  assert.equal(kCoast, k1, 'small coast inside bucket: no solver rerun');
  assert.notEqual(kBurn, k1, 'burn crosses velocity bucket');
  assert.notEqual(kSettings, k1, 'settings change reprices');
  assert.equal(Preview.previewDue(k1, kBurn, 10000, 0, true, true), true);
  assert.equal(Preview.previewDue(k1, kBurn, 10000, 0, false, true), false, 'panel closed: no rerun');
  assert.equal(Preview.previewDue(k1, kBurn, 10000, 0, false, false), true, 'first preview always runs');
  assert.equal(Preview.previewDue(k1, k1, 10000, 0, true, true), false, 'unchanged target');
  assert.equal(Preview.previewDue(k1, kBurn, 1000, 500, true, true), false, 'wall throttle 2 s');
  assert.equal(Preview.previewDue(k1, null, 10000, 0, true, true), false);
});

test('115 wiring: per-frame tick, live target in preview, panel visibility owner', () => {
  const app = read('app.js'), wt = read('universe-walkthrough.js');
  assert.match(app, /lcReturnTargetTick\(\)/);
  assert.match(app, /function lcLiveReturnTarget\(\)/);
  assert.match(app, /liveReturnTarget\(\{/);
  assert.doesNotMatch(app, /initial=\{position:st\.snap\.position\.slice\(\),velocity:st\.snap\.velocity\.slice\(\)\};source='from current orbit';/);
  // Panel reachable: visibility keyed to sheet state, refresh cannot strand it.
  assert.match(wt, /function syncLabVisibility\(\)/);
  assert.match(wt, /el\.hidden = !sheet\.hidden/);
  assert.doesNotMatch(wt, /\['lcFx','lcReturnLab'\]\.forEach\(function\(id\)\{var old=\$\(id\);if\(old\)old\.hidden=true;\}\);/);
  const sim = read('simulation-app.js');
  assert.match(sim, /lcReturnTargetTick/);
});
