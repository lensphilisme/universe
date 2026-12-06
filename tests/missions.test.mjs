import assert from 'node:assert/strict';
import { test } from 'node:test';
import M from '../universe-missions.js';

const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol,
    `${msg || ''} ${actual} !~= ${expected} (tol ${tol})`);
const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));

test('module loads in Node and registers the browser global', () => {
  assert.equal(typeof M.createConsequenceEngine, 'function');
  assert.equal(globalThis.UniverseMissions, M);
});

test('objective definitions are validated', () => {
  assert.throws(() => M.defineObjective({ kind: 'event' }), /string id/);
  assert.throws(() => M.defineObjective({ id: 'x', kind: 'nope' }),
    /unknown objective kind/);
  assert.throws(() => M.defineObjectives([
    { id: 'a', kind: 'event', eventType: 'liftoff' },
    { id: 'a', kind: 'event', eventType: 'meco' }
  ]), /duplicate objective id/);
  const objective = M.defineObjective({ id: 'a', kind: 'event', eventType: 'x' });
  assert.equal(objective.required, true);
  assert.equal(objective.points, 1);
  assert.equal(objective.label, 'a');
});

test('objective evaluation: altitude, orbit, event, duration', () => {
  const objectives = [
    { id: 'space', kind: 'reach-altitude', altitudeM: 100000 },
    { id: 'orbit', kind: 'orbit', minPeriapsisM: 150000, maxApoapsisM: 400000 },
    { id: 'liftoff', kind: 'event', eventType: 'liftoff' },
    { id: 'endurance', kind: 'survive-duration', durationS: 600, required: false }
  ];
  const early = M.evaluateObjectives(objectives, {
    t: 60, altitude: 50000, events: [{ type: 'liftoff', t: 0 }],
    orbit: { periapsisAltitude: -100000, apoapsisAltitude: 80000 }
  });
  const earlyById = byId(early.objectives);
  assert.equal(earlyById.space.status, 'pending');
  near(earlyById.space.progress, 0.5, 1e-12);
  assert.equal(earlyById.orbit.status, 'pending');
  assert.equal(earlyById.liftoff.status, 'complete');
  assert.equal(early.summary.missionComplete, false);
  assert.equal(early.summary.score, 1);

  const late = M.evaluateObjectives(objectives, {
    t: 900, altitude: 210000, events: [{ type: 'liftoff', t: 0 }],
    orbit: { periapsisAltitude: 200000, apoapsisAltitude: 220000 }
  });
  assert.equal(late.summary.missionComplete, true);
  assert.equal(late.summary.complete, 4);
  assert.equal(late.summary.score, late.summary.maxScore);
});

test('objective tracker latches completion and records the time', () => {
  const tracker = M.createObjectiveTracker([
    { id: 'liftoff', kind: 'event', eventType: 'liftoff' },
    { id: 'space', kind: 'reach-altitude', altitudeM: 100000 }
  ]);
  const first = tracker.update({ t: 5, altitude: 1000, events: [{ type: 'liftoff' }] });
  assert.deepEqual(first.changed.map((c) => c.id), ['liftoff']);
  assert.equal(byId(first.objectives).liftoff.resolvedAtS, 5);
  // The event disappears from later state; completion must latch.
  const second = tracker.update({ t: 200, altitude: 150000, events: [] });
  assert.deepEqual(second.changed.map((c) => c.id), ['space']);
  assert.equal(byId(second.objectives).liftoff.status, 'complete');
  assert.equal(second.summary.missionComplete, true);
  const third = tracker.update({ t: 300, altitude: 0, events: [] });
  assert.equal(third.changed.length, 0);
  assert.equal(third.summary.missionComplete, true);
});

test('propellant-remaining and crew-safe judge at mission end', () => {
  const objectives = [
    { id: 'reserve', kind: 'propellant-remaining', stage: 'stage2', minFraction: 0.1 },
    { id: 'crew', kind: 'crew-safe', maxGForce: 6 }
  ];
  const flying = M.evaluateObjectives(objectives, {
    propellant: { stage2Fraction: 0.4 }, gForce: 3
  });
  assert.equal(byId(flying.objectives).reserve.status, 'pending');
  assert.equal(byId(flying.objectives).crew.status, 'pending');

  const ended = M.evaluateObjectives(objectives, {
    propellant: { stage2Fraction: 0.4 }, gForce: 3
  }, { missionEnded: true });
  assert.equal(ended.summary.missionComplete, true);

  const breached = M.evaluateObjectives(objectives, {
    propellant: { stage2Fraction: 0.05 }, gForce: 3
  });
  assert.equal(byId(breached.objectives).reserve.status, 'failed');
  assert.equal(breached.summary.missionFailed, true);

  const critical = M.evaluateObjectives(objectives, {
    propellant: { stage2Fraction: 0.4 }, gForce: 3
  }, { failures: [{ id: 'engine-failure', active: true, severity: 'critical' }] });
  assert.equal(byId(critical.objectives).crew.status, 'failed');
});

test('rendezvous, splashdown and landing objectives', () => {
  const rendezvous = M.evaluateObjective(
    { id: 'dock', kind: 'rendezvous', maxDistanceM: 50, maxRelativeSpeedMps: 2 },
    { target: { distanceM: 30, relativeSpeedMps: 1 } });
  assert.equal(rendezvous.status, 'complete');
  const tooFast = M.evaluateObjective(
    { id: 'dock', kind: 'rendezvous', maxDistanceM: 50, maxRelativeSpeedMps: 2 },
    { target: { distanceM: 30, relativeSpeedMps: 9 } });
  assert.equal(tooFast.status, 'pending');

  const splash = { id: 'splash', kind: 'splashdown', maxTouchdownSpeedMps: 10 };
  assert.equal(M.evaluateObjective(splash,
    { phase: 'splashdown', touchdownSpeedMps: 7 }).status, 'complete');
  assert.equal(M.evaluateObjective(splash,
    { phase: 'splashdown', touchdownSpeedMps: 25 }).status, 'failed');
  assert.equal(M.evaluateObjective(splash, { altitude: 500 }).status, 'pending');

  const landing = { id: 'land', kind: 'landing', maxTouchdownSpeedMps: 10 };
  assert.equal(M.evaluateObjective(landing,
    { booster: { phase: 'landed', touchdownSpeed: 3 } }).status, 'complete');
  assert.equal(M.evaluateObjective(landing,
    { booster: { phase: 'entry' } }).status, 'pending');
});

test('falcon crew preset covers the flown profile', () => {
  const objectives = M.falconCrewObjectives();
  const ids = objectives.map((o) => o.id);
  for (const id of ['liftoff', 'space', 'orbit', 'dragon-separated', 'crew-safe']) {
    assert.ok(ids.includes(id), id);
  }
  const result = M.evaluateObjectives(objectives, {
    t: 1000, altitude: 210000, gForce: 1,
    events: [{ type: 'liftoff' }, { type: 'dragonsep' }, { type: 'touchdown' }],
    orbit: { periapsisAltitude: 200000, apoapsisAltitude: 220000 },
    booster: { phase: 'landed', touchdownSpeed: 2 }
  }, { missionEnded: true });
  assert.equal(result.summary.missionComplete, true);
});

test('failure modes stay inactive with no input (nothing invented)', () => {
  const failures = byId(M.evaluateFailures({}));
  for (const failure of Object.values(failures)) {
    assert.equal(failure.active, false, failure.id);
  }
  assert.equal(failures['engine-failure'].detail.reason, 'no-input');
  assert.equal(failures['electrical-bus-failure'].detail.reason, 'no-input');
});

test('fuel exhaustion requires an empty tank while powered', () => {
  const spent = byId(M.evaluateFailures({
    throttle: 0, propellant: { stage1Kg: 0, stage2Kg: 5000 }
  }));
  assert.equal(spent['fuel-exhaustion'].active, false);
  const starved = byId(M.evaluateFailures({
    throttle: 0.9, propellant: { stage1Kg: 0, stage2Kg: 5000 }
  }));
  assert.equal(starved['fuel-exhaustion'].active, true);
  assert.deepEqual(starved['fuel-exhaustion'].detail.emptyTanks, ['stage1']);
  assert.equal(starved['fuel-exhaustion'].severity, 'critical');
});

test('engine failure triggers deterministically from state', () => {
  const healthy = byId(M.evaluateFailures({
    engines: [{ id: 'mvac', commandedThrottle: 1, ratedThrustN: 981000,
                thrustN: 970000, temperatureK: 3500 }]
  }));
  assert.equal(healthy['engine-failure'].active, false);

  const shortfall = byId(M.evaluateFailures({
    engines: [
      { id: 'e1', commandedThrottle: 1, ratedThrustN: 845000, thrustN: 800000 },
      { id: 'e2', commandedThrottle: 1, ratedThrustN: 845000, thrustN: 100000 }
    ]
  }));
  assert.equal(shortfall['engine-failure'].active, true);
  assert.deepEqual(shortfall['engine-failure'].detail.failedEngines,
    [{ id: 'e2', reasons: ['thrust-shortfall'] }]);

  const hot = byId(M.evaluateFailures({
    engine: { commandedThrottle: 0.5, temperatureK: 4200 }
  }));
  assert.ok(hot['engine-failure'].detail.failedEngines[0].reasons
    .includes('engine-overtemperature'));

  const flagged = byId(M.evaluateFailures({ engine: { failed: true } }));
  assert.equal(flagged['engine-failure'].active, true);

  // Same state in, same failures out — no randomness anywhere.
  const state = { engines: [{ commandedThrottle: 1, ratedThrustN: 100, thrustN: 10 }] };
  assert.deepEqual(M.evaluateFailures(state), M.evaluateFailures(state));
});

test('electrical bus, overheating, cabin, q and g failures', () => {
  const failures = byId(M.evaluateFailures({
    electrical: { busVoltageV: 18, nominalVoltageV: 28, batteryFraction: 0.05 },
    thermal: { hullTemperatureK: 500, limitK: 420 },
    cabin: { pressureKpa: 30 },
    dynamicPressure: 55000,
    gForce: 9
  }));
  assert.equal(failures['electrical-bus-failure'].active, true);
  assert.ok(failures['electrical-bus-failure'].detail.reasons
    .includes('bus-undervoltage'));
  assert.ok(failures['electrical-bus-failure'].detail.reasons
    .includes('battery-depleted'));
  assert.equal(failures.overheating.active, true);
  assert.equal(failures.overheating.detail.hottest.sensor, 'hull');
  assert.equal(failures['cabin-depressurisation'].active, true);
  assert.equal(failures['structural-overload'].active, true);
  assert.equal(failures['excessive-g'].active, true);

  const nominal = byId(M.evaluateFailures({
    electrical: { busVoltageV: 28.4, nominalVoltageV: 28, batteryFraction: 0.9,
                  charging: true },
    thermal: { temperatureK: 300 },
    cabin: { pressureKpa: 101 }, dynamicPressure: 30000, gForce: 3.5
  }));
  for (const failure of Object.values(nominal)) {
    assert.equal(failure.active, false, failure.id);
  }
});

test('failure monitor latches first-seen and counts reactivations', () => {
  const monitor = M.createFailureMonitor();
  const bad = { t: 10, electrical: { busVoltageV: 10, nominalVoltageV: 28 } };
  const good = { t: 20, electrical: { busVoltageV: 28, nominalVoltageV: 28 } };
  const first = monitor.update(bad);
  assert.deepEqual(first.newlyActive, ['electrical-bus-failure']);
  assert.equal(byId(first.failures)['electrical-bus-failure'].firstSeenAtS, 10);
  const cleared = monitor.update(good);
  assert.deepEqual(cleared.newlyActive, []);
  assert.equal(byId(cleared.failures)['electrical-bus-failure'].active, false);
  assert.equal(byId(cleared.failures)['electrical-bus-failure'].firstSeenAtS, 10);
  const again = monitor.update({ ...bad, t: 30 });
  assert.deepEqual(again.newlyActive, ['electrical-bus-failure']);
  assert.equal(byId(again.failures)['electrical-bus-failure'].activations, 2);
});

test('parachute deployment conditions', () => {
  const high = M.parachuteConditions(
    { altitude: 20000, vr: -100, speed: 150 });
  assert.equal(high.drogue.ready, false);
  assert.ok(high.drogue.reasons.includes('too-high'));

  const fast = M.parachuteConditions(
    { altitude: 4000, vr: -300, speed: 320 });
  assert.ok(fast.drogue.reasons.includes('too-fast'));

  const climbing = M.parachuteConditions(
    { altitude: 4000, vr: 20, speed: 40 });
  assert.ok(climbing.drogue.reasons.includes('not-descending'));

  const drogueWindow = M.parachuteConditions(
    { altitude: 5000, vr: -80, speed: 90, dynamicPressure: 4000 });
  assert.equal(drogueWindow.drogue.ready, true);
  assert.equal(drogueWindow.main.ready, false); // still above main altitude

  const mainWindow = M.parachuteConditions(
    { altitude: 1500, vr: -40, speed: 45, drogueDeployed: true });
  assert.equal(mainWindow.main.ready, true);
  assert.ok(mainWindow.drogue.reasons.includes('already-deployed'));
});

test('splashdown verdicts', () => {
  assert.equal(M.evaluateSplashdown({ vr: -6, vt: 2 }).verdict, 'safe');
  assert.equal(M.evaluateSplashdown({ touchdownSpeedMps: 13 }).verdict, 'hard');
  assert.equal(M.evaluateSplashdown({ touchdownSpeedMps: 40 }).verdict,
    'destructive');
  assert.equal(M.evaluateSplashdown({}).verdict, 'unknown');
  near(M.evaluateSplashdown({ vr: -6, vt: 8 }).touchdownSpeedMps, 10, 1e-12);
});

test('abort sequence flies the full profile to recovery', () => {
  const abort = M.createAbortState();
  assert.equal(M.initiateAbort(abort, 'engine-failure', 70).ok, true);
  assert.equal(M.initiateAbort(abort, 'again', 71).ok, false);

  let result = M.stepAbort(abort, 1, { altitude: 60000, vr: 500, speed: 2000 });
  assert.equal(result.phase, 'separation');
  result = M.stepAbort(abort, 0.1, { altitude: 59000, vr: 400, speed: 1900 });
  assert.equal(result.phase, 'coast');

  result = M.stepAbort(abort, 1, { altitude: 5000, vr: -90, speed: 100 });
  assert.equal(result.phase, 'drogue');
  assert.ok(result.events.some((e) => e.type === 'drogue-deployed'));

  result = M.stepAbort(abort, 1, { altitude: 1500, vr: -45, speed: 50 });
  assert.equal(result.phase, 'main-parachute');
  assert.equal(abort.drogueDeployed, true);
  assert.equal(abort.mainDeployed, true);

  result = M.stepAbort(abort, 1,
    { altitude: 0, vr: -6, vt: 1, speed: 6, inWater: true });
  assert.equal(result.phase, 'splashdown');
  assert.equal(abort.splashdown.verdict, 'safe');

  result = M.stepAbort(abort, 61, { altitude: 0, vr: 0, speed: 0 });
  assert.equal(result.phase, 'recovery');
});

test('abort that reaches the surface without mains fails honestly', () => {
  const abort = M.createAbortState();
  M.initiateAbort(abort, 'low-altitude', 5);
  M.stepAbort(abort, 1, { altitude: 300, vr: -60, speed: 80 });
  M.stepAbort(abort, 0.1, { altitude: 200, vr: -70, speed: 90 });
  const result = M.stepAbort(abort, 1,
    { altitude: 0, vr: -80, speed: 85 });
  assert.equal(result.phase, 'failed');
  assert.equal(abort.splashdown.verdict, 'destructive');
});

test('satellite deployment is gated, timed, and deterministic', () => {
  const deployment = M.createDeploymentState({
    satelliteId: 'cubesat-1', separationDeltaVMps: 2, deployDurationS: 5
  });
  const lowOrbit = M.requestDeployment(deployment,
    { orbit: { periapsisAltitude: 80000 } });
  assert.equal(lowOrbit.ok, false);
  assert.ok(lowOrbit.reasons.includes('periapsis-too-low'));
  const fairing = M.requestDeployment(deployment,
    { orbit: { periapsisAltitude: 300000 }, fairingSeparated: false });
  assert.ok(fairing.reasons.includes('fairing-attached'));

  const context = {
    t: 1000, orbit: { periapsisAltitude: 300000 },
    direction: [0, 3, 4], vehicleVelocityMps: [7000, 0, 0]
  };
  assert.equal(M.requestDeployment(deployment, context).ok, true);
  let stepped = M.stepDeployment(deployment, 3, context);
  assert.equal(stepped.phase, 'deploying');
  assert.equal(stepped.events.length, 0);
  stepped = M.stepDeployment(deployment, 2, context);
  assert.equal(stepped.phase, 'deployed');
  const event = stepped.events[0];
  assert.equal(event.type, 'satellite-deployed');
  // Direction [0,3,4] normalises to [0,0.6,0.8]; dv = 2 m/s along it.
  near(event.relativeVelocityMps[1], 1.2, 1e-12);
  near(event.relativeVelocityMps[2], 1.6, 1e-12);
  near(event.satelliteVelocityMps[0], 7000, 1e-12);
  near(event.satelliteVelocityMps[1], 1.2, 1e-12);

  M.stepDeployment(deployment, 10, context);
  near(deployment.separationDistanceM, 20, 1e-12);
  // No un-deploying, no second release.
  assert.equal(M.deploySatellite(deployment, context).ok, false);
});

test('deploySatellite one-shot releases and reports the event', () => {
  const deployment = M.createDeploymentState({ separationDeltaVMps: 1.5 });
  const result = M.deploySatellite(deployment, {
    t: 42, orbit: { periapsisAltitude: 400000 },
    direction: [1, 0, 0], vehicleVelocityMps: [0, 7600, 0]
  });
  assert.equal(result.ok, true);
  assert.equal(result.event.t, 42);
  assert.deepEqual(result.event.satelliteVelocityMps, [1.5, 7600, 0]);
  // The deploy-satellite objective sees it through the event stream.
  const objective = M.evaluateObjective(
    { id: 'deploy', kind: 'deploy-satellite' },
    { events: [result.event] });
  assert.equal(objective.status, 'complete');
});

test('recorder rejects out-of-order and too-frequent snapshots', () => {
  const recorder = M.createRecorder({ minIntervalS: 1 });
  assert.equal(recorder.record({ t: 0, altitude: 0 }), true);
  assert.equal(recorder.record({ t: 0.5, altitude: 10 }), false);
  assert.equal(recorder.record({ t: 2, altitude: 100 }), true);
  assert.equal(recorder.record({ t: 1, altitude: 50 }), false);
  assert.equal(recorder.record({ altitude: 5 }), false);
  assert.equal(recorder.length, 2);
  near(recorder.durationS, 2, 1e-12);
});

test('recording is isolated from later live-state mutation', () => {
  const recorder = M.createRecorder();
  const state = { t: 0, altitude: 100, position: [1, 2, 3] };
  recorder.record(state);
  state.altitude = 999;
  state.position[0] = 999;
  const replayed = M.replayAt(recorder.recording(), 0);
  assert.equal(replayed.altitude, 100);
  assert.equal(replayed.position[0], 1);
});

test('replay interpolates numbers and vectors, holds text, clamps ends', () => {
  const recorder = M.createRecorder();
  recorder.record({ t: 0, altitude: 0, phase: 'ascent',
                    position: [0, 0, 0], propellant: { stage1Fraction: 1 } });
  recorder.record({ t: 10, altitude: 1000, phase: 'coast',
                    position: [100, 200, -50],
                    propellant: { stage1Fraction: 0.5 } });
  const recording = recorder.recording();

  const mid = M.replayAt(recording, 5);
  near(mid.altitude, 500, 1e-12);
  assert.deepEqual(mid.position, [50, 100, -25]);
  near(mid.propellant.stage1Fraction, 0.75, 1e-12);
  assert.equal(mid.phase, 'ascent'); // held from the earlier snapshot
  assert.equal(mid.t, 5);

  assert.equal(M.replayAt(recording, -100).altitude, 0);
  assert.equal(M.replayAt(recording, 100).altitude, 1000);
  assert.equal(M.replayAt(recording, 100).phase, 'coast');

  const replay = M.createReplay(recording);
  assert.equal(replay.durationS, 10);
  assert.equal(replay.snapshotCount, 2);
  near(replay.sampleAtFraction(0.25).altitude, 250, 1e-12);
  // Deterministic: identical samples on repeat.
  assert.deepEqual(replay.sample(3.3), replay.sample(3.3));
});

test('recording serialises and deserialises losslessly', () => {
  const recorder = M.createRecorder();
  recorder.record({ t: 0, altitude: 0 });
  recorder.record({ t: 4, altitude: 400 });
  const json = M.serializeRecording(recorder.recording());
  const restored = M.deserializeRecording(json);
  near(M.replayAt(restored, 1).altitude, 100, 1e-12);
  assert.throws(() => M.deserializeRecording('{"snapshots":[{"t":2,"state":{}},{"t":1,"state":{}}]}'),
    /must increase/);
  assert.throws(() => M.replayAt({}, 0), /snapshots array/);
  assert.equal(M.replayAt({ version: 1, snapshots: [] }, 0), null);
});

test('consequence engine ties objectives, failures and abort advice', () => {
  const engine = M.createConsequenceEngine();
  const nominal = engine.update({
    t: 30, phase: 'ascent', throttle: 1, altitude: 20000,
    events: [{ type: 'liftoff' }],
    engines: [{ commandedThrottle: 1, ratedThrustN: 845000, thrustN: 840000 }]
  });
  assert.equal(nominal.abortRecommended, false);
  assert.ok(nominal.events.some(
    (e) => e.type === 'objective-complete' && e.objectiveId === 'liftoff'));

  const failing = engine.update({
    t: 40, phase: 'ascent', throttle: 1, altitude: 30000,
    engines: [{ commandedThrottle: 1, ratedThrustN: 845000, thrustN: 50000 }]
  });
  assert.equal(failing.abortRecommended, true);
  assert.ok(failing.events.some((e) => e.type === 'failure-active'));
  assert.ok(failing.events.some((e) => e.type === 'abort-recommended'));
  // Crew-safe objective fails on the critical failure.
  assert.equal(byId(failing.objectives)['crew-safe'].status, 'failed');

  // The same failure in orbit (not powered ascent) does not recommend abort.
  const orbital = M.createConsequenceEngine();
  const result = orbital.update({
    t: 5000, phase: 'orbit', throttle: 0, altitude: 400000,
    engine: { failed: true }
  });
  assert.equal(result.abortRecommended, false);
});
