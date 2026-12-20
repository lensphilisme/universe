/* Early descending Deploy alignment + reserve re-probe (local only).
 *
 * Audit of the old pins: the cue engine refused an early Deploy
 * ('window-closed') because the standalone return solver destroyed
 * the chute on an early descending press (failChute), and one press
 * deployed only one stage. Both contradicted the standing owner rule
 * (deep-local-42: any Deploy press queues the full drogue->main
 * sequence), which the guidance solver already honoured for vacuum,
 * ascending and over-envelope presses (deep-local-41/42/45/83).
 * Alignment: every press queues until the speed/q envelope; canopy
 * destruction physics applies only to a canopy actually deployed
 * over-envelope (e.g. departure burn under canopy in app.js), never
 * to the press. A queued sequence that never reaches the envelope
 * still fails at the ground, and Hold with no press still impacts.
 *
 * Reserve teaching copy cited a 37,530 kg flown probe (old dry-mass
 * accounting). Re-probed at the flown round-trip mass 37,987 kg:
 * 28 side cores crash, 29/30/31 orbit+land (30 proven 180x203),
 * 32 reaches 175x202 and lands but misses the SECO target,
 * 33 periapsis 88 km, 34-36 no parking orbit. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Falcon from '../universe-falcon.js';
import Cues from '../universe-cues.js';
import Ret from '../universe-dragon-return.js';
import WT from '../universe-walkthrough.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const r0 = Ret.R + 200000;
const initial = { position: [r0, 0, 0], velocity: [0, Math.sqrt(Ret.MU / r0), 0] };

test('return solver: early descending press queues full sequence in Hold', () => {
  const m = Ret.create(initial);
  m.controls({ chuteMode: 'hold' });
  let s = m.snapshot(), pressed = null, queued = null;
  for (let i = 0; i < 40000 && !m.done; i++) {
    if (s.phase === 'entry' && s.entryElapsed < 1 && !pressed) {
      pressed = { altitude: s.altitude, speedRel: s.speedRel };
      m.controls({ deploy: true });
      queued = m.snapshot().deployQueued;
    }
    s = m.step(0.5);
  }
  assert.ok(pressed && pressed.speedRel > 7000, 'pressed over-envelope in entry');
  assert.equal(queued, true, 'press queues, does not destroy');
  assert.equal(s.failure, null);
  assert.equal(s.phase, 'sea-level-contact');
  const drogue = s.events.find((e) => e.type === 'drogue');
  const main = s.events.find((e) => e.type === 'main');
  assert.ok(drogue && drogue.speed <= Ret.VEHICLE.drogueMaxSpeedMps && drogue.altitude <= Ret.VEHICLE.drogueDeployAltM + 1, 'drogue in envelope');
  assert.ok(main && main.speed <= Ret.VEHICLE.mainMaxSpeedMps && main.altitude <= Ret.VEHICLE.mainDeployAltM + 1, 'main follows without second press');
  assert.equal(s.deployQueued, false);
});

test('return solver: Hold with no press still impacts (queue is not auto)', () => {
  const m = Ret.create(initial);
  m.controls({ chuteMode: 'hold' });
  let s = m.snapshot();
  for (let i = 0; i < 40000 && !m.done; i++) s = m.step(0.5);
  assert.equal(s.phase, 'impact');
  assert.equal(s.failure, 'parachute-failure');
});

test('cue act: early drogue and main presses queue, never window-refused', () => {
  let called = 0;
  const eng = Cues.createCueEngine({ deploy: () => { called++; } });
  eng.update(null, { t: 1, altitude: 5600, speedRel: 250, radialSpeed: -200,
    chuteStatus: 'armed', failure: null, phase: 'entry', done: false });
  assert.equal(eng.cues.drogue.windowOpen, false);
  assert.equal(eng.cues.drogue.actionEnabled, true);
  assert.match(eng.cues.drogue.detail, /press Deploy to queue/);
  assert.deepEqual(eng.act('drogue'), { ok: true });
  assert.equal(called, 1);

  const eng2 = Cues.createCueEngine({ deploy: () => { called++; } });
  eng2.update(null, { t: 1, altitude: 2000, speedRel: 120, radialSpeed: -60,
    chuteStatus: 'drogue', failure: null, phase: 'drogue', done: false });
  assert.equal(eng2.cues.main.windowOpen, false);
  assert.equal(eng2.cues.main.actionEnabled, true);
  assert.deepEqual(eng2.act('main'), { ok: true });
  assert.equal(called, 2);
  assert.ok(!read('universe-cues.js').includes('window-closed'));
  assert.match(read('app.js'), /\(queues\)/);
});

test('reserve matrix at flown 37,987 kg matches teaching copy', () => {
  const cell = (reserveT) => Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 37987, stage1ReserveKg: reserveT * 1000 });
  const peri = (x) => x.orbit.periapsisAltitude / 1000;
  const apo = (x) => x.orbit.apoapsisAltitude / 1000;
  const cores = (x) => x.cores.map((c) => c.phase);

  const r28 = cell(28);
  assert.ok(peri(r28) > 150, `28 peri ${Math.round(peri(r28))}`);
  assert.deepEqual(cores(r28), ['crashed', 'landed', 'crashed']);

  const r29 = cell(29);
  assert.ok(Math.abs(peri(r29) - 178) <= 3 && Math.abs(apo(r29) - 204) <= 3,
    `29 ${Math.round(peri(r29))}x${Math.round(apo(r29))}`);
  assert.equal(r29.finalState.seco.success, true);
  assert.deepEqual(cores(r29), ['landed', 'landed', 'landed']);

  const r30 = cell(30);
  assert.ok(Math.abs(peri(r30) - 180) <= 3 && Math.abs(apo(r30) - 203) <= 3,
    `30 ${Math.round(peri(r30))}x${Math.round(apo(r30))}`);
  assert.equal(r30.finalState.seco.success, true);
  assert.deepEqual(cores(r30), ['landed', 'landed', 'landed']);

  const r31 = cell(31);
  assert.ok(peri(r31) > 150 && r31.finalState.seco.success);
  assert.deepEqual(cores(r31), ['landed', 'landed', 'landed']);

  const r32 = cell(32);
  assert.ok(Math.abs(peri(r32) - 175) <= 3 && Math.abs(apo(r32) - 202) <= 3,
    `32 ${Math.round(peri(r32))}x${Math.round(apo(r32))}`);
  assert.equal(r32.finalState.seco.success, false, '32 misses cutoff target');
  assert.deepEqual(cores(r32), ['landed', 'landed', 'landed']);

  const r33 = cell(33);
  assert.ok(Math.abs(peri(r33) - 88) <= 5, `33 peri ${Math.round(peri(r33))}`);
  assert.equal(r33.finalState.seco.success, false);

  for (const res of [34, 35, 36]) {
    const x = cell(res);
    assert.ok(peri(x) < 0, `${res} peri ${Math.round(peri(x))} no parking orbit`);
    assert.equal(x.finalState.seco.success, false);
  }
});

test('reserve summary warn: 29 at round-trip mass is not a side-core crash', () => {
  const base = { dest: 'moon', spacecraft: 'crew-dragon', vehicle: 'falcon-heavy',
    shield: { id: 'lunar' }, fuel: 27500, onboard: 2562, kit: 24938,
    dv: 3787, req: 3132, reqKg: 19049, flown: 37987, targetAltKm: 200 };
  const s29 = WT.summaryText({ ...base, reserveT: 29 });
  assert.ok(!s29.line.includes('side cores crash'), s29.line);
  const s28 = WT.summaryText({ ...base, reserveT: 28 });
  assert.match(s28.line, /side cores crash in the model — proven 30/);
  assert.equal(s28.warn, true);
  const s33 = WT.summaryText({ ...base, reserveT: 33 });
  assert.match(s33.line, /misses stable parking orbit at this mass — proven 30/);
  const wt = read('universe-walkthrough.js');
  assert.ok(!wt.includes('37,530') && !wt.includes('33 is untested') &&
    !wt.includes('29 is untested'), 'stale reserve probe copy gone');
  assert.match(wt, /37,987 kg flown \(round-trip mass\), 33 t\/core/);
});
