import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';
import M from '../universe-missions.js';

/* Item 7 wiring contract: the live Falcon snapshots are the exact state
 * the app feeds the consequence engine every step, and the abort
 * sequence is stepped with the live falling state. The engine itself
 * is covered by missions.test.mjs; these tests cover the live loop. */

function flyWithEngine(options, script, abortAtS) {
  const engine = M.createConsequenceEngine();
  const mission = Falcon.createMission(options);
  const entries = (script || []).slice().sort((a, b) => a.t - b.t);
  let i = 0, snap = mission.snapshot(), lastT = null, aborted = false;
  let lastResult = null, maxQSeen = 0;
  for (let n = 0; n < 20000 && !mission.done; n++) {
    if (abortAtS !== undefined && !aborted && mission.t >= abortAtS) {
      mission.command({ abort: true });
      engine.initiateAbort('manual', mission.t);
      aborted = true;
    }
    while (i < entries.length && mission.t >= entries[i].t) {
      mission.command(entries[i].cmd);
      i++;
    }
    snap = mission.step(0.1);
    maxQSeen = Math.max(maxQSeen, snap.q || 0);
    lastResult = engine.update(snap);
    const ab = engine.abortState;
    if (ab.phase !== 'none' && ab.phase !== 'recovery' && ab.phase !== 'failed') {
      const dt = lastT === null ? 0 : Math.max(0, snap.t - lastT);
      engine.stepAbort(dt, {
        altitude: snap.altitude, verticalSpeedMps: snap.vr,
        speed: snap.speedRel, dynamicPressure: snap.q
      });
    }
    lastT = snap.t;
  }
  return { engine, mission, snap, lastResult, maxQSeen, aborted };
}

test('nominal Falcon flight drives the engine with no abort recommendation', () => {
  const { engine, mission, snap, lastResult, maxQSeen } = flyWithEngine();
  assert.equal(snap.booster.phase, 'landed');
  assert.ok(maxQSeen < 40000, `nominal max-q ${maxQSeen} Pa`);
  assert.equal(lastResult.abortRecommended, false);
  assert.deepEqual(lastResult.failures.filter((f) => f.active), []);
  const done = lastResult.objectives.filter((o) => o.status === 'complete')
    .map((o) => o.id);
  for (const id of ['liftoff', 'space', 'orbit', 'dragon-separated']) {
    assert.ok(done.includes(id), `objective ${id} not complete: ${done}`);
  }
  assert.equal(engine.abortState.phase, 'none');
  assert.equal(mission.events.some((e) => e.type === 'dragonsep'), true);
});

test('max-q exceedance flags abortRecommended without blocking', () => {
  const engine = M.createConsequenceEngine();
  // A state the Falcon can really produce on a bad manual flight: deep
  // in the atmosphere at high speed, throttle still up.
  const snap = {
    t: 55, phase: 'ascent-s1', throttle: 1, altitude: 12000,
    speed: 900, vr: 800, dynamicPressure: 45000,
    propellant: { stage1Kg: 200000, stage2Kg: 92670 },
    orbit: { periapsisAltitude: -6000000, apoapsisAltitude: 20000 },
    booster: { phase: 'attached' }, events: []
  };
  const res = engine.update(snap);
  const overload = res.failures.find((f) => f.id === 'structural-overload');
  assert.equal(overload.active, true);
  assert.equal(overload.severity, 'critical');
  assert.equal(res.abortRecommended, true);
  // Warning, not a block: the engine never stops the flight itself.
  assert.equal(engine.abortState.phase, 'none');
  const res2 = engine.update({ ...snap, t: 56 });
  assert.equal(res2.abortRecommended, true);
  assert.equal(engine.abortState.phase, 'none');
});

test('abort commanded mid-flight runs the real sequence on the falling stack', () => {
  const { engine, mission, snap } = flyWithEngine(undefined, undefined, 40);
  assert.equal(snap.phase, 'crashed', 'aborted stack must fall and impact');
  assert.ok(mission.events.some((e) => e.type === 'impact'));
  const ab = engine.abortState;
  assert.equal(ab.phase, 'failed');
  assert.equal(ab.drogueDeployed, true, 'drogue deployed when conditions went ready');
  assert.equal(ab.mainDeployed, false, 'mains never went ready at 362 m/s');
  assert.ok(ab.splashdown, 'splashdown evaluation attached');
  assert.equal(ab.splashdown.verdict, 'destructive');
  assert.ok(ab.splashdown.touchdownSpeedMps > 15);
});

test('return snapshots feed the engine without inventing failures', () => {
  // The return state maps onto the engine's inputs (altitude, speed,
  // vr, q, g) but carries no avionics thermal block, so a nominal
  // entry must not flag overheating from the surface-temperature proxy.
  const engine = M.createConsequenceEngine();
  const entry = {
    t: 2200, phase: 'return-entry', altitude: 60000, speed: 6500,
    vr: -900, dynamicPressure: 12000, gForce: 4, throttle: 0, events: []
  };
  const res = engine.update(entry);
  assert.equal(res.failures.find((f) => f.id === 'overheating').active, false);
  assert.equal(res.abortRecommended, false, 'no abort advice outside ascent');
  const overG = engine.update({ ...entry, t: 2201, gForce: 9 });
  assert.equal(overG.failures.find((f) => f.id === 'excessive-g').active, true);
  assert.equal(overG.abortRecommended, false);
});
