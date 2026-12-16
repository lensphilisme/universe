import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';
import Cues from '../universe-cues.js';

/* Package 4, item D — the booster cue hooks (snapshot.cues.boosterHeat
 * and boosterAttitude, Package 3 data-only) wired into the visible
 * prompts. The firing rules are calibrated against the solver, not
 * assumed: the heat window (protection < 70%, US76 recalibration) opens on a
 * hot reentry and never on a nominal flight; the attitude hook's
 * raw window (alpha > 30 deg or rate > 15 deg/s) opens on every
 * nominal flight (the flip slews alpha through 90 deg, the
 * landing-burn ignition transient peaks near the tumble rate), so
 * the attitude cue uses the solver's own tumble line with a 0.5 s
 * persistence instead. Recovering to autopilot saves the booster in
 * the tested miscommands; a hot reentry cannot be saved by then —
 * the entry-burn window has passed — so the heat cue warns and
 * watches, and the breakup still follows. */

function flyMission(engine, options, script) {
  const mission = Falcon.createMission(options);
  const entries = (script || []).slice().sort((a, b) => a.t - b.t);
  let i = 0, snap = mission.snapshot(), fired = [];
  for (let n = 0; n < 20000 && !mission.done; n++) {
    while (i < entries.length && mission.t >= entries[i].t) {
      mission.command(entries[i].cmd);
      i++;
    }
    snap = mission.step(0.1);
    const res = engine.update(snap, null);
    fired.push(...res.events);
  }
  return { mission, snap, fired };
}

function flyActing(options, script, handlers) {
  const mission = Falcon.createMission(options);
  const engine = Cues.createCueEngine(handlers(mission));
  const entries = (script || []).slice().sort((a, b) => a.t - b.t);
  let i = 0, snap = mission.snapshot(), fireEvent = null;
  for (let n = 0; n < 20000 && !mission.done; n++) {
    while (i < entries.length && mission.t >= entries[i].t) {
      mission.command(entries[i].cmd);
      i++;
    }
    snap = mission.step(0.1);
    const res = engine.update(snap, null);
    const fire = res.events.find((e) => e.type === 'cue-fired' && e.id === 'booster-attitude');
    if (fire && !fireEvent) {
      fireEvent = fire;
      const receipt = engine.act('booster-attitude');
      assert.deepEqual(receipt, { ok: true });
    }
  }
  return { mission, snap, engine, fireEvent };
}

test('boosterHeat cue fires when the protection window opens; watching it is the action', () => {
  let watched = 0;
  const engine = Cues.createCueEngine({ watchBooster: () => { watched++; } });
  const mission = Falcon.createMission({ stage1ReserveKg: 6000 });
  let snap = mission.snapshot(), fireEvent = null;
  for (let n = 0; n < 20000 && !mission.done; n++) {
    snap = mission.step(0.1);
    const res = engine.update(snap, null);
    const fire = res.events.find((e) => e.type === 'cue-fired' && e.id === 'booster-heat');
    if (fire && !fireEvent) {
      fireEvent = fire;
      const cue = engine.cues['booster-heat'];
      assert.equal(cue.actionEnabled, true);
      assert.equal(cue.windowOpen, true);
      assert.match(cue.detail, /Thermal protection at \d+%/);
      const receipt = engine.act('booster-heat');
      assert.deepEqual(receipt, { ok: true });
    }
  }
  assert.ok(fireEvent, 'boosterHeat cue never fired on a starved entry burn');
  assert.equal(watched, 1);
  /* The cue warns; it does not fix a starved return — under US76
   * air the booster still crashes (boostback exhausted, thermal
   * protection degraded below 60%), and the action was only to watch. */
  assert.equal(snap.booster.phase, 'crashed');
  assert.ok(snap.booster.thermal.thermalRemaining < 0.6,
    'thermal protection never degraded on a starved return');
});

test('boosterHeat cue fires on the window opening, with the live remaining %', () => {
  const engine = Cues.createCueEngine({});
  const snap = { t: 461, phase: 'ascent-s2',
    cues: { boosterHeat: { windowOpen: true, secondsToWindow: 42, label: 'x' } },
    booster: { phase: 'descent', thermal: { thermalRemaining: 0.58 } } };
  const res = engine.update(snap, null);
  assert.ok(res.events.some((e) => e.type === 'cue-fired' && e.id === 'booster-heat'));
  assert.match(engine.cues['booster-heat'].detail, /58%/);
  assert.equal(engine.cues['booster-heat'].secondsToWindow, 42);
});

test('boosterHeat cue fires on a hot reentry with the entry burn held', () => {
  const engine = Cues.createCueEngine({ watchBooster: () => {} });
  const { fired, snap } = flyMission(engine, {},
    [{ t: 420, cmd: { guidance: 'manual', throttle: 0 } }]);
  assert.ok(fired.some((e) => e.type === 'cue-fired' && e.id === 'booster-heat'),
    'boosterHeat cue never fired on a hot reentry');
  assert.ok(snap.booster.thermal.thermalRemaining < 0.7,
    'thermal protection never degraded');
});

test('boosterHeat cue is missed when the protection is exhausted', () => {
  const engine = Cues.createCueEngine({ watchBooster: () => {} });
  /* Centre burned to 14 t: thermal protection fully exhausted. */
  const mission = Falcon.createMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 36500, stage1ReserveKg: 36000 });
  let snap = mission.snapshot(), fired = false, missed = false;
  for (let n = 0; n < 20000 && !mission.done; n++) {
    if (mission.t >= 160 && !snap._reserveCut) {
      mission.command({ stage1ReserveKg: 14000 }); snap._reserveCut = true;
    }
    snap = mission.step(0.1);
    const res = engine.update(snap, null);
    if (res.events.some((e) => e.type === 'cue-fired' && e.id === 'booster-heat')) fired = true;
    if (res.events.some((e) => e.type === 'cue-missed' && e.id === 'booster-heat')) missed = true;
    /* Never act: the cue is missed on purpose. */
  }
  assert.equal(fired, true, 'boosterHeat cue never fired');
  assert.equal(missed, true, 'exhausted protection was not reported as a missed cue');
  assert.equal(engine.cues['booster-heat'].state, 'missed');
  assert.equal(snap.booster.thermal.thermalRemaining, 0);
});

test('boosterAttitude cue fires on a roll spin; recovering to autopilot saves the booster', () => {
  const { mission, fireEvent } = flyActing({}, [{ t: 460, cmd: { guidance: 'manual', rollDeg: 180 } }],
    (m) => ({ recover: () => { m.command({ guidance: 'autopilot' }); } }));
  assert.ok(fireEvent, 'boosterAttitude cue never fired on a roll spin');
  assert.ok(!mission.events.some((e) => e.type === 'tumble'),
    'booster tumbled despite the recovery');
  const td = mission.events.find((e) => e.type === 'touchdown');
  assert.ok(td && td.success, 'booster did not land after the recovery');
});

test('boosterAttitude cue fires on a yaw miscommand; recovering saves the booster', () => {
  const { mission, fireEvent } = flyActing({}, [{ t: 460, cmd: { guidance: 'manual', yawDeg: 60 } }],
    (m) => ({ recover: () => { m.command({ guidance: 'autopilot' }); } }));
  assert.ok(fireEvent, 'boosterAttitude cue never fired on a yaw miscommand');
  assert.ok(!mission.events.some((e) => e.type === 'tumble'), 'booster tumbled');
  const td = mission.events.find((e) => e.type === 'touchdown');
  assert.ok(td && td.success, 'booster did not land after the recovery');
});

test('boosterAttitude cue fires on a pitch miscommand and stays silent on a nominal flight', () => {
  /* Nominal: neither booster cue ever fires. */
  const quiet = Cues.createCueEngine({});
  const nom = flyMission(quiet, {}, null);
  assert.equal(nom.fired.filter((e) => e.id === 'booster-heat' || e.id === 'booster-attitude').length, 0,
    'a booster cue fired on a nominal flight: ' +
    JSON.stringify(nom.fired.filter((e) => e.id && e.id.indexOf('booster') === 0)));
  assert.equal(nom.snap.booster.phase, 'landed');
  /* Pitch 120 deg during the descent: the alpha branch fires (the
   * rate stays low); recovering to autopilot saves it. */
  const { mission, fireEvent } = flyActing({}, [{ t: 460, cmd: { guidance: 'manual', pitchDeg: 120 } }],
    (m) => ({ recover: () => { m.command({ guidance: 'autopilot' }); } }));
  assert.ok(fireEvent, 'boosterAttitude cue never fired on a pitch miscommand');
  const td = mission.events.find((e) => e.type === 'touchdown');
  assert.ok(td && td.success, 'booster did not land after the recovery');
});

test('boosterAttitude cue is missed when the tumble latches', () => {
  const engine = Cues.createCueEngine({ recover: () => {} });
  const mission = Falcon.createMission();
  const script = [{ t: 460, cmd: { guidance: 'manual', rollDeg: 180 } }];
  let i = 0, snap = mission.snapshot(), fired = false, missed = false;
  for (let n = 0; n < 20000 && !mission.done; n++) {
    while (i < script.length && mission.t >= script[i].t) {
      mission.command(script[i].cmd);
      i++;
    }
    snap = mission.step(0.1);
    const res = engine.update(snap, null);
    if (res.events.some((e) => e.type === 'cue-fired' && e.id === 'booster-attitude')) fired = true;
    if (res.events.some((e) => e.type === 'cue-missed' && e.id === 'booster-attitude')) missed = true;
    /* Never act: the cue is missed on purpose. */
  }
  assert.equal(fired, true, 'boosterAttitude cue never fired');
  assert.equal(missed, true, 'latched tumble was not reported as a missed cue');
  assert.equal(engine.cues['booster-attitude'].state, 'missed');
  assert.ok(mission.events.some((e) => e.type === 'tumble'), 'no tumble event');
});

test('boosterAttitude cue needs a sustained excursion: a brief spike does not fire it', () => {
  const engine = Cues.createCueEngine({});
  const base = { t: 500, phase: 'ascent-s2', cues: {},
    booster: { phase: 'descent', q: 5000, altitude: 30000,
      thermal: { thermalRemaining: 1 },
      attitude: { angularVelocityDegS: [0, 0, 0], alphaDeg: 10, tumble: false } } };
  function severeAt(t) {
    const snap = JSON.parse(JSON.stringify(base));
    snap.t = t;
    snap.booster.attitude.angularVelocityDegS = [0, 0, 40];
    return snap;
  }
  /* 0.4 s of severe rate: still idle. */
  for (let k = 0; k <= 4; k++) engine.update(severeAt(500 + k * 0.1), null);
  assert.equal(engine.cues['booster-attitude'].state, 'idle');
  /* 0.5 s of severe rate: fires. */
  engine.update(severeAt(500.5), null);
  assert.equal(engine.cues['booster-attitude'].state, 'active');
  assert.match(engine.cues['booster-attitude'].detail, /Angular rate 40°\/s/);
});
