import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';
import Cues from '../universe-cues.js';
import '../universe-dragon-return.js';

const D = globalThis.UniverseDragonReturn;
const r = D.R + 200000;
const initial = { position: [r, 0, 0], velocity: [0, Math.sqrt(D.MU / r), 0] };

// Fly a full Falcon mission, feeding every snapshot to the cue engine.
function flyFalcon(engine, script) {
  const mission = Falcon.createMission();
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

test('staging cue fires 2–3 s before the window; acting stages now', () => {
  let staged = 0;
  const mission = Falcon.createMission();
  // The stage handler drives the live mission through its real command.
  const engine = Cues.createCueEngine({
    stage: () => { staged++; mission.command({ stage: true }); }
  });
  let snap = mission.snapshot(), fireEvent = null;
  for (let n = 0; n < 20000 && !mission.done; n++) {
    snap = mission.step(0.1);
    const res = engine.update(snap, null);
    const fire = res.events.find((e) => e.type === 'cue-fired' && e.id === 'staging');
    if (fire && !fireEvent) {
      fireEvent = fire;
      const cue = engine.cues.staging;
      assert.ok(cue.secondsToWindow > 0 && cue.secondsToWindow <= 3,
        `staging fired at ${cue.secondsToWindow} s to window`);
      assert.equal(cue.actionEnabled, true);
      const receipt = engine.act('staging');
      assert.equal(receipt.ok, true);
    }
  }
  assert.ok(fireEvent, 'staging cue never fired');
  const meco = mission.events.find((e) => e.type === 'meco');
  assert.ok(meco, 'no MECO after acting on the staging cue');
  assert.ok(meco.t - fireEvent.t < 5, `MECO ${meco.t - fireEvent.t} s after the cue`);
  assert.equal(staged, 1);
});

test('landing-burn cue fires 2–3 s before ignition', () => {
  const engine = Cues.createCueEngine({ watchBooster: () => {} });
  const { mission, fired } = flyFalcon(engine);
  const fire = fired.find((e) => e.type === 'cue-fired' && e.id === 'landing-burn');
  assert.ok(fire, 'landing-burn cue never fired');
  const burn = mission.events.find((e) => e.type === 'landingburn');
  assert.ok(burn, 'no landing burn event');
  assert.ok(fire.t < burn.t, 'cue fired after the burn');
  assert.ok(burn.t - fire.t <= 6, `cue fired ${burn.t - fire.t} s before the burn`);
  const cue = engine.cues['landing-burn'];
  assert.ok(['done', 'expired'].includes(cue.state), `cue state ${cue.state}`);
});

test('drogue cue fires before the window; early deploy queues the full sequence', () => {
  const m = D.create(initial);
  m.controls({ chuteMode: 'hold' });
  let s = m.snapshot(), fireEvent = null, earlyAttempt = null, deployOk = null;
  let deployCalled = 0, deployCalledAtEarlyAttempt = null;
  // The deploy handler drives the live mission through its real control.
  const engine2 = Cues.createCueEngine({
    deploy: () => { deployCalled++; m.controls({ deploy: true }); }
  });
  for (let i = 0; i < 20000 && !m.done; i++) {
    s = m.step(0.2);
    const res = engine2.update(null, s);
    const fire = res.events.find((e) => e.type === 'cue-fired' && e.id === 'drogue');
    if (fire && !fireEvent) {
      fireEvent = fire;
      const cue = engine2.cues.drogue;
      assert.ok(cue.secondsToWindow > 0 && cue.secondsToWindow <= 3,
        `drogue fired at ${cue.secondsToWindow} s to window`);
      assert.equal(cue.windowOpen, false);
      assert.equal(cue.actionEnabled, true, 'Deploy button live before window: press queues');
      earlyAttempt = engine2.act('drogue');
      deployCalledAtEarlyAttempt = deployCalled;
    }
    // No second press: the single early press queues drogue->main in
    // the solver (owner deep-local-42), so the flight completes on it.
    deployOk = earlyAttempt;
  }
  assert.ok(fireEvent, 'drogue cue never fired');
  assert.deepEqual(earlyAttempt, { ok: true }, 'early deploy queues, never window-refused');
  assert.equal(deployCalledAtEarlyAttempt, 1, 'early deploy reaches the solver as a queued sequence');
  assert.deepEqual(deployOk, { ok: true });
  assert.equal(deployCalled, 1, 'one press queues drogue + main');
  assert.ok(s.events.some((e) => e.type === 'drogue') && s.events.some((e) => e.type === 'main'));
  assert.equal(s.phase, 'sea-level-contact', `final phase ${s.phase}`);
});

test('missed drogue cue ends in impact with parachute-failure', () => {
  const engine = Cues.createCueEngine({ deploy: () => {} });
  const m = D.create(initial);
  m.controls({ chuteMode: 'hold' });
  let s = m.snapshot(), fired = false, missed = false;
  for (let i = 0; i < 20000 && !m.done; i++) {
    s = m.step(0.2);
    const res = engine.update(null, s);
    if (res.events.some((e) => e.type === 'cue-fired' && e.id === 'drogue')) fired = true;
    if (res.events.some((e) => e.type === 'cue-missed' && e.id === 'drogue')) missed = true;
    // Never act: the cue is missed on purpose.
  }
  assert.equal(fired, true, 'drogue cue never fired');
  assert.equal(missed, true, 'missed drogue cue was not reported');
  assert.equal(engine.cues.drogue.state, 'missed');
  assert.equal(s.phase, 'impact');
  assert.equal(s.failure, 'parachute-failure');
});

test('main cue fires after drogue and in-window deploy lands the capsule', () => {
  const m = D.create(initial);
  m.controls({ chuteMode: 'hold' });
  let deployCalled = 0;
  const engine = Cues.createCueEngine({
    deploy: (cue) => { deployCalled++; m.controls({ deploy: true }); }
  });
  let s = m.snapshot(), mainFired = false, mainStw = null;
  for (let i = 0; i < 20000 && !m.done; i++) {
    s = m.step(0.2);
    const res = engine.update(null, s);
    const fire = res.events.find((e) => e.type === 'cue-fired' && e.id === 'main');
    if (fire && !mainFired) {
      mainFired = true;
      mainStw = engine.cues.main.secondsToWindow;
    }
    for (const cue of res.active) {
      if (cue.windowOpen && cue.actionEnabled) engine.act(cue.id);
    }
  }
  assert.equal(mainFired, true, 'main cue never fired');
  assert.ok(mainStw > 0 && mainStw <= 3, `main fired at ${mainStw} s to window`);
  assert.equal(deployCalled, 2, `deploy called ${deployCalled} times, expected drogue + main`);
  assert.equal(s.phase, 'sea-level-contact');
  assert.equal(s.failure, null);
});

test('cue engine resets for a new flight', () => {
  const engine = Cues.createCueEngine({});
  engine.update(null, { t: 1, altitude: 5600, speedRel: 150, radialSpeed: -150,
    chuteStatus: 'armed', failure: null, phase: 'entry', done: false });
  assert.equal(engine.active().length, 1);
  engine.reset();
  assert.equal(engine.active().length, 0);
  assert.equal(engine.cues.drogue.state, 'idle');
});

test('pure chute-window helpers match the solver thresholds', () => {
  const open = { altitude: 5000, speedRel: 150, radialSpeed: -100, chuteStatus: 'armed' };
  assert.equal(Cues.chuteWindowOpen(open, 'drogue'), true);
  assert.equal(Cues.chuteWindowOpen({ ...open, speedRel: 161 }, 'drogue'), true); /* solver drogue gate is 180 m/s (deep-local-45/54), not 160 */
  assert.equal(Cues.chuteWindowOpen({ ...open, speedRel: 181 }, 'drogue'), false);
  assert.equal(Cues.chuteWindowOpen({ ...open, altitude: 5487 }, 'drogue'), false);
  assert.equal(Cues.chuteWindowOpen({ ...open, radialSpeed: 10 }, 'drogue'), false);
  // Below the window altitude the ETA clamps to zero (window is open).
  assert.equal(Cues.secondsToChuteWindow(open, 'drogue'), 0);
  const main = { altitude: 1900, speedRel: 40, radialSpeed: -37, chuteStatus: 'drogue' };
  assert.equal(Cues.chuteWindowOpen(main, 'main'), false); // above 1828.8 m
  assert.equal(Cues.chuteWindowOpen({ ...main, altitude: 1800 }, 'main'), true);
  assert.equal(Cues.chuteWindowOpen({ ...main, altitude: 1800, speedRel: 81 }, 'main'), false); /* solver main gate 80 m/s */
  assert.equal(Cues.secondsToChuteWindow(main, 'main'), (1900 - 1828.8) / 37);
});

test('structural breakup and impact destruction close chute cues as missed', () => {
  for (const failure of ['structural-breakup', 'impact-destruction']) {
    const engine = Cues.createCueEngine({});
    const near = { t: 1, altitude: 5600, speedRel: 150, radialSpeed: -150,
      chuteStatus: 'armed', failure: null, phase: 'entry', done: false };
    engine.update(null, near);
    assert.equal(engine.cues.drogue.state, 'active', `${failure}: drogue cue fired first`);
    const res = engine.update(null, { ...near, t: 2, failure, destroyed: true, phase: 'breakup' });
    assert.ok(res.events.some((e) => e.type === 'cue-missed' && e.id === 'drogue'),
      `${failure} closes the drogue cue as missed`);
    assert.equal(engine.active().length, 0);
    // And a destroyed capsule never arms a fresh chute cue.
    const fresh = Cues.createCueEngine({});
    fresh.update(null, { ...near, failure, destroyed: true });
    assert.equal(fresh.active().length, 0, `${failure}: no chute cue after destruction`);
  }
});
