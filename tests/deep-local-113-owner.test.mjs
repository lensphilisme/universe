import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js');
const model = read('lunx-model.js');
const w = {};
new Function('window', model)(w);
const M = w.LunxModel;

class Vec {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new Vec(this.x, this.y, this.z); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
}
const stage = (y = 20) => ({ visible: true, position: new Vec(1, y, 3) });

/* Extract a top-level function from app.js (brace matching, as in
 * the 112 owner test) so behaviour under test is shipped code. */
function extractFn(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' present in app.js');
  let i = src.indexOf('{', start), depth = 0, state = null;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (state === 'line') { if (c === '\n') state = null; continue; }
    if (state === 'block') { if (c === '*' && n === '/') { state = null; i++; } continue; }
    if (state) { if (c === '\\') i++; else if (c === state) state = null; continue; }
    if (c === '/' && n === '/') { state = 'line'; i++; continue; }
    if (c === '/' && n === '*') { state = 'block'; i++; continue; }
    if (c === "'" || c === '"' || c === '`') { state = c; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error('unbalanced ' + name);
}
const helpers = new Function('qaMode', 'window',
  [extractFn(app, 'lcDragonSepEpoch'), extractFn(app, 'lcStage2AgeS'),
   extractFn(app, 'lcSeparationHandoffReady'),
   'return {lcDragonSepEpoch, lcStage2AgeS, lcSeparationHandoffReady};'].join('\n'))
  (false, { __lcContinueArmed: true });

test('113 single writer: drift, monotonic age, retire in place, reset home', () => {
  const s2 = stage(20), sep = M.createStage2Separation(s2);
  assert.equal(sep.apply(0, 'separating'), true);
  assert.deepEqual([s2.visible, s2.position.y], [true, 20]);
  sep.apply(30, 'separating');
  const y30 = s2.position.y;
  assert.ok(y30 < 20 - 30 && y30 > 20 - 36, '30 sim-s drift ~31 m, got ' + (20 - y30));
  // Stale/smaller age (branch switch, missed event) never pops back.
  sep.apply(5, 'separating');
  assert.equal(s2.position.y, y30, 'age monotonic, no backward pop');
  assert.equal(sep.report().ageS, 30);
  // Retirement: hidden at final drift, NOT reset home (the pop-back).
  sep.apply(300, 'separating');
  assert.equal(s2.visible, false);
  assert.equal(s2.position.y, y30, 'retire keeps drifted position, no home reset');
  assert.equal(sep.report().retired, true);
  // A later blanket-style separating call at small age cannot resurrect.
  sep.apply(10, 'separating');
  assert.equal(s2.visible, false);
  // Only explicit reset (new flight/pad) returns home visible age 0.
  sep.reset();
  assert.deepEqual([s2.visible, s2.position.x, s2.position.y, s2.position.z], [true, 1, 20, 3]);
  assert.equal(sep.report().ageS, 0);
});

test('113 home is authored position, displaced adoption cannot double-count', () => {
  const s2 = stage(20), sep = M.createStage2Separation(s2);
  sep.apply(30, 'separating'); // launch-scene drift before handoff
  const yLaunch = s2.position.y;
  // Destination pose continues the same episode/age: same position,
  // not home=displaced plus drift again.
  sep.apply(30, 'separating');
  assert.equal(s2.position.y, yLaunch);
  sep.apply(60, 'separating');
  assert.ok(Math.abs((20 - s2.position.y) - M.stage2SeparationDist(60, 'separating')) < 1e-9);
  assert.deepEqual(sep.report().home, [1, 20, 3]);
});

test('113 escape visible: stage drifts away fast, retires only past cap', () => {
  const s2 = stage(20), sep = M.createStage2Separation(s2);
  sep.apply(6, 'escape'); // end of SuperDraco burn
  assert.equal(s2.visible, true, 'upper stage visible at escape, not vanished');
  assert.ok(20 - s2.position.y > 30, 'escape separation outruns orbital drift');
  sep.apply(12, 'escape');
  assert.equal(s2.visible, true);
  sep.apply(60, 'escape');
  assert.equal(s2.visible, false, 'retires only once far past cap');
  // Return-from-orbit retire: hidden, position untouched.
  const s3 = stage(20), sep3 = M.createStage2Separation(s3);
  sep3.apply(40, 'separating');
  const y = s3.position.y;
  sep3.retire();
  assert.deepEqual([s3.visible, s3.position.y], [false, y]);
});

test('113 missed dragonsep event: epoch derived, 30 sim-s watch never bypassed', () => {
  const { lcDragonSepEpoch, lcSeparationHandoffReady } = helpers;
  // Event in mission list but evSeen loop never consumed it.
  const st1 = { t: 685, mission: { events: [{ type: 'seco', t: 550 }, { type: 'dragonsep', t: 670 }] } };
  const snap1 = { phase: 'dragon-coast', t: 685 };
  assert.equal(lcDragonSepEpoch(st1, snap1), 670, 'exact event epoch recovered');
  assert.equal(lcSeparationHandoffReady(st1, snap1), false, '15 s into watch: not ready');
  assert.equal(lcSeparationHandoffReady(st1, { phase: 'dragon-coast', t: 701 }), true);
  // Event truly absent: first dragon-coast observation starts watch.
  const st2 = { t: 700, mission: { events: [] } };
  const snap2 = { phase: 'dragon-coast', t: 700 };
  assert.equal(lcSeparationHandoffReady(st2, snap2), false, 'missed event does not bypass watch');
  assert.equal(st2.dragonSepT, 700);
  assert.equal(st2._dragonSepEpochDerived, true);
  assert.equal(lcSeparationHandoffReady(st2, { phase: 'dragon-coast', t: 729 }), false);
  assert.equal(lcSeparationHandoffReady(st2, { phase: 'dragon-coast', t: 730 }), true);
  // Escape never orbit-handoffs; pre-separation never ready.
  assert.equal(lcSeparationHandoffReady({ t: 10 }, { phase: 'dragon-coast', t: 100, escape: {} }), false);
  assert.equal(lcSeparationHandoffReady({ t: 10 }, { phase: 'orbit', t: 100 }), false);
});

test('113 sim age not wall: stage2 age from transfer elapsed only', () => {
  const { lcStage2AgeS } = helpers;
  assert.equal(lcStage2AgeS({ _dragonSepElapsed: 100, state: { elapsed: 145 } }), 45);
  assert.equal(lcStage2AgeS({ _dragonSepElapsed: 100, state: { elapsed: 90 } }), 0);
  assert.equal(lcStage2AgeS({ state: { elapsed: 145 } }), 0, 'deep-local-132 no sim epoch: age 0, never retire/wall');
  assert.equal(lcStage2AgeS(null), 0);
  assert.ok(!app.includes('__handoffAt'), 'wall-clock handoff stamp gone');
  assert.ok(!/stage2Separation\?\.\([^)]*performance\.now/.test(app), 'no wall age at separation call sites');
});

test('113 single writer in shipped model: no blanket stage2 writes remain', () => {
  const writes = [...model.matchAll(/stage2Visual\.visible\s*=/g)].length;
  // Factory (5) + residency cold-gate (1). Nothing else may write it.
  assert.equal(writes, 6, 'stage2Visual.visible writers: factory + cold gate only');
  assert.ok(!model.includes('_s2Home'), 'no second home capture');
  assert.ok(!/stage2Visual\.visible=!st/.test(model), 'no blanket show/hide in update');
  assert.match(model, /s2Sep\.apply\(_escAge,'escape'\)/, 'escape keeps stage visible drifting');
  assert.match(model, /const retired=!!\(st\?\.returnSnap&&!st\?\.snap\?\.escape/,
    'escape stage geometry not cold-retired while visible');
  assert.match(model, /if\(o!==stage2Visual\)o\.visible=v/,
    'visibility restore cannot resurrect retired stage');
});

test('113 observer separation pose: posed every eye stop, camera chase-only', () => {
  const pose = extractFn(app, 'poseDestinationVehicle');
  assert.match(pose, /const _chaseCam=/);
  assert.ok(!/if\(transfer\?\.chase&&transfer\.state\.lander/.test(pose), 'lander posed in observer');
  assert.ok(!/if\(transfer\?\.chase&&transfer\.state\.returnVehicle/.test(pose), 'return posed in observer');
  assert.match(pose, /transfer&&!transfer\.state\.lander&&!transfer\.state\.returnVehicle/,
    'clean capsule posed in observer');
  // Every destinationCamera write in the pose is chase-gated.
  const poseLines = pose.split('\n');
  poseLines.forEach((line, i) => {
    if (/destinationCamera\.(position|up|fov|near)\s*[.=]/.test(line) || /lookAt98\(destinationCamera/.test(line))
      assert.ok(line.includes('_chaseCam') || (poseLines[i - 1] || '').includes('_chaseCam'),
        'camera write chase-gated: ' + line.trim().slice(0, 80));
  });
  assert.match(pose, /group\.visible=_chaseCam/, 'capsule not drawn around observer eye');
  assert.match(pose, /stage2Separation\?\.\(lcStage2AgeS\(transfer\)\)/,
    'separation age advances in observer, sim seconds');
});

test('113 stamp everywhere', () => {
  for (const f of ['universe-build.js', 'index.html', 'simulation.html', 'observation.html', 'tools/shell.html'])
    assert.ok(read(f).includes('2026-12-23-deep-local-186'), f);
});
