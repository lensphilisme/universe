import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';

const { runMission, createMission } = Falcon;
const byType = (events, type) => events.find((e) => e.type === type);

// Step a mission with a timed script of live commands, tracking the
// worst delta-v shortfall seen along the way.
function fly(options, script, maxSteps = 20000) {
  const mission = createMission(options);
  const entries = (script || []).slice().sort((a, b) => a.t - b.t);
  let i = 0;
  let snap = mission.snapshot();
  let maxShortfall = 0;
  let warned = false;
  for (let n = 0; n < maxSteps && !mission.done; n++) {
    while (i < entries.length && mission.t >= entries[i].t) {
      mission.command(entries[i].cmd);
      i++;
    }
    snap = mission.step(0.1);
    if (snap.deltaV) {
      maxShortfall = Math.max(maxShortfall, snap.deltaV.shortfallMps || 0);
      if (snap.warnings.length) warned = true;
    }
  }
  return { mission, snap, maxShortfall, warned };
}

test('manual throttle at 0.5 never lifts off', () => {
  const { mission, snap } = fly(
    { guidance: 'manual', manualThrottle: 0.5, maxTime: 30 });
  assert.equal(byType(mission.events, 'liftoff'), undefined);
  assert.equal(snap.altitude, 0);
  assert.equal(snap.phase, 'aborted');
  assert.equal(snap.done, true);
});

test('manual throttle at full lifts off and manual mode holds attitude with no input', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  // Fly on autopilot to T+30 s, then hand over to manual with no inputs.
  for (let i = 0; i < 300; i++) snap = mission.step(0.1);
  assert.equal(snap.phase, 'ascent-s1');
  // Snapshot pitchDeg is above local horizontal; manual pitch is
  // degrees from vertical, so the hold value is 90 - pitchDeg.
  const pitchFromVerticalAtHandover = 90 - snap.pitchDeg;
  const receipt = mission.command({ guidance: 'manual' });
  assert.equal(receipt.applied.guidance, 'manual');
  // Hold values captured from the live state.
  assert.ok(Math.abs(mission.snapshot().manual.pitchDeg - pitchFromVerticalAtHandover) < 0.5,
    `hold pitch ${mission.snapshot().manual.pitchDeg} vs ${pitchFromVerticalAtHandover}`);
  for (let i = 0; i < 100; i++) snap = mission.step(0.1);
  // No user input: pitch holds (slew-limited, so it cannot jump), the
  // vehicle keeps climbing on the held throttle.
  assert.ok(Math.abs(snap.pitchDeg - (90 - pitchFromVerticalAtHandover)) < 3,
    `pitch drifted ${snap.pitchDeg} vs ${90 - pitchFromVerticalAtHandover}`);
  assert.ok(snap.altitude > 4000, `altitude ${snap.altitude}`);
  assert.equal(snap.guidance, 'manual');
});

test('manual staging changes the resulting orbit', () => {
  const baseline = runMission();
  const early = runMission({
    script: [{ t: 60, cmd: { stage: true } }]
  });
  const mecoBase = byType(baseline.events, 'meco');
  const mecoEarly = byType(early.events, 'meco');
  assert.ok(mecoBase && mecoEarly);
  assert.ok(mecoEarly.t < mecoBase.t - 30,
    `early MECO at ${mecoEarly.t} vs baseline ${mecoBase.t}`);
  // Staging at T+60 s leaves the stack far short of the target orbit.
  assert.ok(early.orbit.periapsisAltitude < baseline.orbit.periapsisAltitude,
    `early periapsis ${early.orbit.periapsisAltitude} vs ${baseline.orbit.periapsisAltitude}`);
  assert.equal(early.success.overall, false);
});

test('burn stop stalls the ascent; burn start resumes it', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  for (let i = 0; i < 300; i++) snap = mission.step(0.1); // T+30 s
  const altAtHold = snap.altitude;
  mission.command({ burn: false });
  let heldSnap = snap;
  for (let i = 0; i < 50; i++) heldSnap = mission.step(0.1);
  assert.equal(heldSnap.throttle, 0);
  assert.ok(heldSnap.warnings.some((w) => w.includes('Engines held')),
    'burn-held warning shown');
  assert.ok(heldSnap.altitude < altAtHold + 1500,
    `climbed ${heldSnap.altitude - altAtHold} m with engines held`);
  assert.ok(heldSnap.vr < snap.vr, 'vertical speed falling with engines held');
  mission.command({ burn: true });
  let resumed = heldSnap;
  for (let i = 0; i < 100; i++) resumed = mission.step(0.1);
  assert.ok(resumed.throttle > 0.5, `throttle ${resumed.throttle} after resume`);
  assert.ok(resumed.vr > heldSnap.vr, 'vertical speed recovering after burn resume');
  assert.ok(resumed.altitude > heldSnap.altitude + 1000,
    'climbing again after burn resume');
});

test('throttle override caps autopilot throttle without touching pitch guidance', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  for (let i = 0; i < 200; i++) snap = mission.step(0.1); // T+20 s
  mission.command({ throttleOverride: 0.6 });
  let maxThrottle = 0;
  for (let i = 0; i < 100; i++) {
    snap = mission.step(0.1);
    if (i >= 10) maxThrottle = Math.max(maxThrottle, snap.throttle); // past the ramp-down transient
  }
  assert.ok(maxThrottle <= 0.65, `throttle reached ${maxThrottle} under 0.6 override`);
  assert.ok(snap.altitude > 1000, 'still climbing under override');
  assert.equal(snap.guidance, 'autopilot');
  assert.equal(snap.throttleOverride, 0.6);
  const cleared = mission.command({ throttleOverride: null });
  assert.equal(cleared.applied.throttleOverride, null);
});

test('live target retarget to 300 km is flown by the autopilot', () => {
  const r = runMission({
    script: [{ t: 100, cmd: { targetAltitudeM: 300000 } }]
  });
  assert.ok(r.orbit.periapsisAltitude > 150000,
    `periapsis ${(r.orbit.periapsisAltitude / 1000).toFixed(1)} km`);
  assert.ok(r.orbit.apoapsisAltitude > 250000 &&
    r.orbit.apoapsisAltitude < 400000,
    `apoapsis ${(r.orbit.apoapsisAltitude / 1000).toFixed(1)} km`);
  assert.equal(r.success.orbit, true);
});

test('retarget beyond the delta-v budget warns and then fails physically', () => {
  const { mission, snap, maxShortfall, warned } = fly(
    {}, [{ t: 30, cmd: { targetAltitudeM: 3000000 } }]);
  assert.ok(maxShortfall > 0,
    `no delta-v shortfall recorded (max ${maxShortfall})`);
  assert.ok(warned, 'no warning surfaced during the flight');
  // The physics decides: the second stage runs dry short of the target
  // and the stack never reaches a 3000 km orbit.
  assert.ok(snap.orbit.periapsisAltitude < 3000000,
    `periapsis ${(snap.orbit.periapsisAltitude / 1000).toFixed(1)} km reached the target`);
  assert.equal(mission.events.some((e) => e.type === 'seco-failed'), true,
    'exhaustion reported as SECO failure, not success');
  const r = runMission({ script: [{ t: 30, cmd: { targetAltitudeM: 3000000 } }] });
  assert.equal(r.success.orbit, false);
});

test('default mission never warns of a delta-v shortfall', () => {
  const { maxShortfall } = fly({});
  assert.equal(maxShortfall, 0, `default flight shortfall ${maxShortfall} m/s`);
});

test('delta-v telemetry: remaining falls, budget is stable, required falls to ~0 in orbit', () => {
  const mission = createMission();
  const first = mission.snapshot();
  assert.ok(first.deltaV.remainingMps > 9000,
    `liftoff remaining ${first.deltaV.remainingMps}`);
  assert.ok(Math.abs(first.deltaV.remainingMps - first.deltaV.budgetMps) < 1,
    'remaining equals budget on the pad');
  assert.ok(first.deltaV.requiredMps > 7000,
    `liftoff required ${first.deltaV.requiredMps}`);
  assert.equal(first.deltaV.affordable, true);
  let snap = first;
  for (let i = 0; i < 20000 && !mission.done; i++) snap = mission.step(0.1);
  assert.ok(snap.deltaV.remainingMps < first.deltaV.remainingMps,
    'remaining delta-v fell during flight');
  assert.ok(Math.abs(snap.deltaV.budgetMps - first.deltaV.budgetMps) < 1,
    'budget stable across the flight');
  assert.ok(snap.deltaV.requiredMps < 100,
    `required ${snap.deltaV.requiredMps} m/s after insertion`);
});

test('payload mass and stage-1 reserve are live-editable', () => {
  const mission = createMission();
  const before = mission.snapshot();
  mission.command({ dragonMassKg: 20000 });
  const heavier = mission.snapshot();
  assert.equal(heavier.dragonMassKg, 20000);
  assert.ok(heavier.massKg > before.massKg, 'heavier payload raises stack mass');
  assert.ok(heavier.deltaV.remainingMps < before.deltaV.remainingMps,
    'heavier payload costs delta-v');
  const receipt = mission.command({ stage1ReserveKg: 80000 });
  assert.equal(receipt.applied.stage1ReserveKg, 80000);
  assert.equal(mission.snapshot().stage1ReserveKg, 80000);
});

test('landing site retarget mid-flight is honoured at touchdown', () => {
  // A 1 km retarget is inside the booster return envelope: it lands
  // on the new site.
  const r = runMission({
    landingSiteDownrangeM: 0,
    script: [{ t: 100, cmd: { landingSiteDownrangeM: 1000 } }]
  });
  const touchdown = byType(r.events, 'touchdown');
  assert.ok(touchdown, 'touchdown event emitted');
  assert.ok(touchdown.success, JSON.stringify(touchdown));
  assert.ok(Math.abs(touchdown.downrangeErrorM) < 5000,
    `landing ${touchdown.downrangeErrorM} m from retargeted site`);
  assert.equal(r.boosterState.landingSiteDownrangeM, 1000);
});

test('landing site retarget beyond the return envelope is accepted and crashes physically', () => {
  // A 500 km retarget is accepted, never refused — the booster
  // steers toward the new site but cannot reach it with a soft
  // touchdown, so it crashes short. (Predictive recovery guidance
  // widened the return envelope again: 100-300 km retargets now
  // land, so the beyond-envelope case is 500 km.)
  const r = runMission({
    landingSiteDownrangeM: 0,
    script: [{ t: 100, cmd: { landingSiteDownrangeM: 500000 } }]
  });
  const touchdown = byType(r.events, 'touchdown');
  assert.ok(touchdown, 'touchdown event emitted');
  assert.equal(r.boosterState.landingSiteDownrangeM, 500000);
  assert.ok(Math.abs(touchdown.downrangeErrorM) < 200000,
    `booster did not steer toward the retargeted site: error ${touchdown.downrangeErrorM} m`);
  assert.equal(touchdown.success, false);
  assert.ok(Math.abs(touchdown.downrangeErrorM) > 1000,
    `miss ${touchdown.downrangeErrorM} m — soft but far off-site`);
  assert.equal(r.boosterState.phase, 'crashed');
});

test('abort mid-ascent cuts thrust and ends in impact, never a refusal', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  for (let i = 0; i < 400; i++) snap = mission.step(0.1); // T+40 s
  assert.equal(snap.phase, 'ascent-s1');
  const receipt = mission.command({ abort: true });
  assert.equal(receipt.applied.abort, true);
  assert.equal(mission.snapshot().aborted, true);
  assert.equal(mission.snapshot().throttle, 0);
  for (let i = 0; i < 20000 && !mission.done; i++) snap = mission.step(0.1);
  assert.equal(mission.done, true);
  assert.ok(mission.events.some((e) => e.type === 'impact'),
    'aborted stack impacted the terrain');
  assert.equal(mission.snapshot().phase, 'crashed');
});

test('cue hooks: staging window opens as MECO approaches, landing-burn window opens on descent', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  assert.equal(snap.cues.staging.windowOpen, false);
  assert.equal(snap.cues.landingBurn.windowOpen, false);
  let stagingOpened = false;
  let landingOpened = false;
  for (let i = 0; i < 20000 && !mission.done; i++) {
    snap = mission.step(0.1);
    if (snap.cues.staging.windowOpen) stagingOpened = true;
    if (snap.cues.landingBurn.windowOpen) landingOpened = true;
  }
  assert.ok(stagingOpened, 'staging cue window never opened before MECO');
  assert.ok(landingOpened, 'landing-burn cue window never opened on descent');
  assert.ok(snap.cues.seco.windowOpen === false || snap.cues.seco.windowOpen === true);
  for (const key of ['staging', 'meco', 'seco', 'landingBurn']) {
    assert.equal(typeof snap.cues[key].windowOpen, 'boolean');
    assert.equal(typeof snap.cues[key].label, 'string');
  }
});

test('manual pitch steers the vehicle: pitched-over flight goes downrange faster', () => {
  const pitched = runMission({
    script: [
      { t: 20, cmd: { guidance: 'manual', pitchDeg: 60, throttle: 1 } }
    ]
  });
  const baseline = runMission();
  assert.ok(pitched.finalState.downrangeM > baseline.finalState.downrangeM,
    `pitched downrange ${pitched.finalState.downrangeM} vs baseline ${baseline.finalState.downrangeM}`);
});

test('inclination command is charged as plane-change delta-v in the warning', () => {
  const mission = createMission();
  const before = mission.snapshot();
  mission.command({ targetInclinationDeg: 0 });
  const after = mission.snapshot();
  assert.ok(after.deltaV.requiredMps > before.deltaV.requiredMps + 1000,
    `required ${after.deltaV.requiredMps} vs ${before.deltaV.requiredMps}`);
  assert.ok(after.warnings.some((w) => w.includes('Inclination')),
    'inclination warning surfaced');
  assert.equal(after.target.inclinationDeg, 0);
});

test('command inputs clamp instead of throwing', () => {
  const mission = createMission();
  assert.doesNotThrow(() => mission.command({
    throttle: 5, pitchDeg: -999, targetAltitudeM: -1,
    dragonMassKg: 1e9, stage1ReserveKg: -50, landingSiteRadiusM: 0
  }));
  const snap = mission.snapshot();
  assert.equal(snap.manual.throttle, 1);
  assert.equal(snap.manual.pitchDeg, -30);
  assert.equal(snap.target.altitudeM, 100000);
  assert.equal(snap.dragonMassKg, 50000);
  assert.equal(snap.stage1ReserveKg, 0);
  assert.equal(snap.booster.landingSiteRadiusM, 1);
});

test('scripted commands are deterministic', () => {
  const opts = {
    script: [
      { t: 30, cmd: { targetAltitudeM: 300000 } },
      { t: 60, cmd: { throttleOverride: 0.8 } },
      { t: 120, cmd: { throttleOverride: null } }
    ]
  };
  const a = runMission(opts);
  const b = runMission(opts);
  assert.deepEqual(a.events, b.events);
  assert.deepEqual(a.finalState.position, b.finalState.position);
  assert.equal(a.orbit.periapsisAltitude, b.orbit.periapsisAltitude);
});

test('batch95 abort in orbit separates Dragon, never dead-ends', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  for (let i = 0; i < 20000 && snap.phase !== 'orbit'; i++) snap = mission.step(0.1);
  assert.equal(snap.phase, 'orbit');
  mission.command({ abort: true });
  assert.equal(mission.snapshot().aborted, true);
  assert.equal(mission.snapshot().phase, 'orbit');
  for (let i = 0; i < 20000 && !mission.events.some((e) => e.type === 'dragonsep'); i++) snap = mission.step(0.1);
  assert.ok(mission.events.some((e) => e.type === 'dragonsep'), 'Dragon separated after abort');
  assert.equal(snap.phase, 'dragon-coast');
});

test('batch96 manual SECO in ascent-s2 reaches Dragon separation', () => {
  const mission = createMission();
  let snap = mission.snapshot();
  for (let i = 0; i < 20000 && snap.phase !== 'ascent-s2'; i++) snap = mission.step(0.1);
  assert.equal(snap.phase, 'ascent-s2');
  // fly S2 until periapsis is safely positive, then cut manually
  for (let i = 0; i < 20000 && !(snap.orbit && snap.orbit.periapsisAltitude > 50000); i++) snap = mission.step(0.1);
  const receipt = mission.command({ stage: true });
  assert.equal(receipt.applied.stage, true);
  assert.equal(mission.snapshot().phase, 'orbit');
  mission.command({ stage: true });
  for (let i = 0; i < 2000 && !mission.events.some((e) => e.type === 'dragonsep'); i++) snap = mission.step(0.1);
  assert.ok(mission.events.some((e) => e.type === 'dragonsep'));
});
