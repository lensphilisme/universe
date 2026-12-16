import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';

/* Falcon Heavy physics contract: three stage-1 cores, centre throttled
 * early, physics-driven side separation at the recovery reserve,
 * three independent recoveries (LZ-1, droneship, LZ-2), and honest
 * capability — the 27,550 kg Moon ship (18,042 kg declared maneuver
 * fuel + 9,500 kg dry) reaches parking orbit, 60,000 kg does not.
 * Falcon 9 default behaviour must stay as it was. */

const { runMission, createMission, VEHICLE, HEAVY_VEHICLE } = Falcon;
const byType = (events, type) => events.find((e) => e.type === type);
const MOON_SHIP_KG = 27550;

const moon = runMission({ vehicle: 'falcon-heavy', dragonMassKg: MOON_SHIP_KG });
const f9 = runMission();
const sixty = runMission({ vehicle: 'falcon-heavy', dragonMassKg: 60000 });

test('Heavy mass and thrust numbers are the three-core model, stated honestly', () => {
  assert.equal(HEAVY_VEHICLE.cores, 3);
  assert.equal(HEAVY_VEHICLE.engines, 27);
  assert.equal(HEAVY_VEHICLE.quotedGrossMassKg, 1420788);
  // 3 x (25,600 + 395,700) + 96,570 upper + 12,519 Dragon.
  assert.equal(HEAVY_VEHICLE.modelLiftoffMassKg, 1372989);
  assert.ok(HEAVY_VEHICLE.modelLiftoffMassKg < HEAVY_VEHICLE.quotedGrossMassKg,
    'component model sums below the quoted gross, like Falcon 9');
  const seaLevelThrustN = 27 * VEHICLE.stage1.thrustSeaLevelPerEngineN;
  assert.equal(seaLevelThrustN, 22815000); // ~22.8 MN
  const tw = seaLevelThrustN / (HEAVY_VEHICLE.modelLiftoffMassKg * 9.80665);
  assert.ok(tw > 1.6 && tw < 1.8, `liftoff T/W ${tw}`);
  // Drag: three cores side by side present 3x frontal area attached.
  assert.ok(Math.abs(HEAVY_VEHICLE.attachedReferenceAreaM2 -
    3 * VEHICLE.referenceAreaM2) < 1e-9);

  const snap = createMission(
    { vehicle: 'falcon-heavy', dragonMassKg: MOON_SHIP_KG }).snapshot();
  assert.equal(snap.vehicle, 'falcon-heavy');
  assert.equal(snap.massKg, 1388020);
  assert.deepEqual(snap.cores.map((c) => c.id),
    ['side-left', 'centre', 'side-right']);
  assert.deepEqual(snap.cores.map((c) => c.landingSite.name),
    ['LZ-1', 'droneship', 'LZ-2']);
  const padGap = snap.cores[2].landingSite.downrangeM -
    snap.cores[0].landingSite.downrangeM;
  assert.equal(padGap, 300); // LZ-1 / LZ-2, planar representation
  assert.equal(snap.propellant.centreKg, VEHICLE.stage1.propellantKg);
  assert.equal(snap.propellant.sideKg, VEHICLE.stage1.propellantKg);
  assert.equal(snap.propellant.stage1Kg, snap.propellant.centreKg);
  assert.equal(snap.centreRecoveryMode, 'droneship');
  assert.equal(snap.controlBooster, 'centre');
});

test('centre core throttles down early and back up after side separation', () => {
  const m = createMission({ vehicle: 'falcon-heavy', dragonMassKg: MOON_SHIP_KG });
  let early = null, bucket = null, afterSep = null, snap;
  for (let i = 0; i < 2500; i++) {
    snap = m.step(0.1);
    const [left, centre] = snap.cores;
    if (!early && snap.t > 25 && snap.t < 35) {
      early = { side: left.throttle, centre: centre.throttle };
    }
    if (!bucket && snap.q > 20000 && left.phase === 'attached') {
      bucket = { side: left.throttle, centre: centre.throttle };
    }
    if (!afterSep && left.phase !== 'attached' &&
        centre.phase === 'attached' && snap.phase === 'ascent-s1') {
      afterSep = { centre: centre.throttle, engines: centre.enginesLit };
    }
    if (afterSep) break;
  }
  assert.ok(early && early.side > 0.95, `side full early: ${JSON.stringify(early)}`);
  assert.ok(early.centre > 0.5 && early.centre < 0.75,
    `centre throttled early: ${JSON.stringify(early)}`);
  assert.ok(bucket && bucket.centre >= 0.55 && bucket.centre < bucket.side,
    `centre floor through Max-Q bucket: ${JSON.stringify(bucket)}`);
  assert.ok(afterSep && afterSep.centre > 0.95 && afterSep.engines === 9,
    `centre full after side sep: ${JSON.stringify(afterSep)}`);
});

test('separation sequence is physics-driven and in order', () => {
  const liftoff = byType(moon.events, 'liftoff');
  const sideSep = byType(moon.events, 'side-booster-separation');
  const centreMeco = byType(moon.events, 'centre-meco');
  const sep = byType(moon.events, 'centre-separation');
  const seco = byType(moon.events, 'seco');
  const dragon = byType(moon.events, 'dragonsep');
  for (const e of [liftoff, sideSep, centreMeco, sep, seco, dragon]) {
    assert.ok(e, 'event present');
  }
  assert.ok(liftoff.t < sideSep.t && sideSep.t < centreMeco.t &&
    centreMeco.t < sep.t && sep.t < seco.t && seco.t < dragon.t);
  // Side separation fires when side propellant reaches the 60 t
  // reserve, near T+150 s with the model's masses — not on a timer.
  assert.ok(sideSep.t > 120 && sideSep.t < 165, `side sep t=${sideSep.t}`);
  assert.ok(Math.abs(sideSep.sidePropellantKg - 60000) < 1000,
    `side prop at sep ${sideSep.sidePropellantKg}`);
  assert.ok(sideSep.centrePropellantKg > sideSep.sidePropellantKg + 50000,
    'centre kept propellant by throttling down');
  assert.ok(centreMeco.t > sideSep.t + 20, 'centre burns on alone');
  assert.equal(sep.centreRecoveryMode, 'droneship');
  assert.ok(sep.landingSiteDownrangeM > 500000,
    `droneship stationed downrange at ${sep.landingSiteDownrangeM} m`);
});

test('all three cores recover independently: LZ-1, droneship, LZ-2', () => {
  const m = createMission({ vehicle: 'falcon-heavy', dragonMassKg: MOON_SHIP_KG, stage1ReserveKg: 30000 });
  const phasesSeen = { 'side-left': new Set(), centre: new Set(), 'side-right': new Set() };
  let snap;
  for (let i = 0; i < 12000 && !m.done; i++) {
    snap = m.step(0.1);
    for (const core of snap.cores) phasesSeen[core.id].add(core.phase);
  }
  for (const id of ['side-left', 'side-right']) {
    for (const phase of ['flip', 'boostback', 'coast', 'entryburn',
      'descent', 'landingburn', 'landed']) {
      assert.ok(phasesSeen[id].has(phase), `${id} passed through ${phase}`);
    }
  }
  // Centre: no boostback, droneship entry and landing.
  for (const phase of ['flip', 'coast', 'entryburn', 'descent',
    'landingburn', 'landed']) {
    assert.ok(phasesSeen.centre.has(phase), `centre passed through ${phase}`);
  }
  assert.ok(!phasesSeen.centre.has('boostback'));
  for (const core of snap.cores) {
    assert.equal(core.phase, 'landed', `${core.id} landed`);
    assert.ok(core.missDistanceM <= 12,
      `${core.id} miss ${core.missDistanceM} m within landing radius`);
    assert.ok(core.touchdownSpeed < 5, `${core.id} touchdown speed`);
  }
  assert.equal(snap.centreRecoveryMode, 'droneship');
  assert.equal(snap.cues.centreRecovery.mode, 'droneship');
});

test('side boosters are never copy-paste: trajectories and throttles diverge', () => {
  const m = createMission({ vehicle: 'falcon-heavy', dragonMassKg: MOON_SHIP_KG });
  let maxDivergenceM = 0, maxPitchDiffDeg = 0;
  const throttleLeft = [], throttleRight = [];
  let snap;
  for (let i = 0; i < 12000 && !m.done; i++) {
    snap = m.step(0.1);
    const [left, , right] = snap.cores;
    if (snap.t > 140) { // after side separation
      const d = Math.hypot(
        left.position[0] - right.position[0],
        left.position[1] - right.position[1],
        left.position[2] - right.position[2]);
      maxDivergenceM = Math.max(maxDivergenceM, d);
      maxPitchDiffDeg = Math.max(maxPitchDiffDeg,
        Math.abs(left.pitchDeg - right.pitchDeg));
    }
    throttleLeft.push(left.throttle);
    throttleRight.push(right.throttle);
  }
  assert.ok(maxDivergenceM > 1,
    `side booster positions diverge (${maxDivergenceM.toFixed(1)} m max)`);
  assert.ok(maxPitchDiffDeg > 0.5,
    `attitudes differ (${maxPitchDiffDeg.toFixed(2)} deg max)`);
  assert.notDeepEqual(throttleLeft, throttleRight,
    'throttle histories are not identical');
  // Near-synchronized, both within limits on the nominal Moon mission.
  assert.equal(snap.cores[0].phase, 'landed');
  assert.equal(snap.cores[2].phase, 'landed');
  assert.ok(snap.cores[0].missDistanceM <= 12);
  assert.ok(snap.cores[2].missDistanceM <= 12);
});

test('Moon ship reaches parking orbit on Heavy; 60 t fails honestly', () => {
  assert.equal(moon.finalState.phase, 'dragon-coast');
  assert.ok(moon.orbit.periapsis > 140000,
    `Moon ship periapsis ${moon.orbit.periapsis} m`);
  assert.ok(moon.orbit.apoapsis < 400000);
  assert.equal(moon.success.orbit, true);
  assert.equal(moon.success.dragonSeparated, true);

  assert.equal(sixty.success.orbit, false);
  assert.equal(sixty.success.dragonSeparated, false);
  assert.ok(sixty.orbit.periapsis < 140000,
    `60 t periapsis ${sixty.orbit.periapsis} m — no orbit`);
  assert.equal(sixty.finalState.phase, 'crashed');
});

test('Falcon 9 default is unchanged', () => {
  assert.equal(f9.vehicle, 'falcon9');
  assert.equal(f9.cores.length, 1);
  assert.equal(f9.cores[0].id, 'centre');
  assert.equal(f9.finalState.propellant.sideKg, 0);
  const meco = byType(f9.events, 'meco');
  assert.ok(Math.abs(meco.t - 136) < 2, `F9 MECO t=${meco.t}`);
  assert.ok(Math.abs(f9.orbit.periapsis - 185724) < 3000, /* US76 + LC-39A recalibration */
    `F9 periapsis ${f9.orbit.periapsis}`);
  assert.equal(f9.boosterState.phase, 'landed');
  assert.equal(f9.success.overall, true);
  assert.equal(byType(f9.events, 'side-booster-separation'), undefined);
});

test('delta-v budget is Heavy-aware, larger than Falcon 9, continuous at side sep', () => {
  const heavySnap = createMission(
    { vehicle: 'falcon-heavy', dragonMassKg: MOON_SHIP_KG }).snapshot();
  const f9Snap = createMission({ dragonMassKg: MOON_SHIP_KG }).snapshot();
  assert.ok(heavySnap.deltaV.budgetMps > f9Snap.deltaV.budgetMps + 1000,
    `Heavy budget ${heavySnap.deltaV.budgetMps} vs F9 ${f9Snap.deltaV.budgetMps}`);
  assert.equal(Falcon.deltaVFromSnapshot(heavySnap).budgetMps,
    heavySnap.deltaV.budgetMps);

  const m = createMission({ vehicle: 'falcon-heavy', dragonMassKg: MOON_SHIP_KG });
  let prev = null, jump = null;
  for (let i = 0; i < 2500 && jump === null; i++) {
    const snap = m.step(0.1);
    if (prev && snap.events.some((e) =>
      e.type === 'side-booster-separation' && Math.abs(e.t - snap.t) < 0.11)) {
      jump = Math.abs(snap.deltaV.remainingMps - prev.deltaV.remainingMps);
    }
    prev = snap;
  }
  assert.ok(jump !== null && jump < 10,
    `remaining delta-v continuous at side sep (step change ${jump} m/s)`);
});

test('centre core is expended when the reserve cannot fund recovery', () => {
  const r = runMission({ vehicle: 'falcon-heavy', stage1ReserveKg: 10000 });
  assert.equal(r.finalState.centreRecoveryMode, 'expendable');
  assert.equal(r.cores[1].landingSite.name, 'expended');
  assert.equal(r.cores[1].phase, 'crashed');
  assert.equal(r.finalState.cues.centreRecovery.mode, 'expendable');
  assert.equal(r.finalState.cues.centreRecovery.windowOpen, true);
});

test('manual stage commands: first side separation, second centre MECO', () => {
  const m = createMission({ vehicle: 'falcon-heavy' });
  for (let i = 0; i < 600; i++) m.step(0.1); // T+60 s, sides attached
  assert.equal(m.command({ stage: true }).applied.stage, true);
  let snap;
  for (let i = 0; i < 10; i++) snap = m.step(0.1);
  assert.ok(byType(snap.events, 'side-booster-separation'));
  assert.equal(snap.cores[0].phase, 'flip');
  assert.equal(snap.cores[1].phase, 'attached');
  assert.equal(snap.phase, 'ascent-s1');
  assert.equal(m.command({ stage: true }).applied.stage, true);
  for (let i = 0; i < 10; i++) snap = m.step(0.1);
  assert.ok(byType(snap.events, 'centre-meco'));
  assert.equal(snap.phase, 'sep-coast');
});

test('controlBooster selects which booster manual control flies', () => {
  const m = createMission({ vehicle: 'falcon-heavy' });
  assert.equal(m.command({ controlBooster: 'side-left' }).applied.controlBooster,
    'side-left');
  let snap;
  for (let i = 0; i < 1600; i++) snap = m.step(0.1); // sides in boostback
  m.command({ guidance: 'manual', pitchDeg: 80, throttle: 0.5, yawDeg: 10 });
  for (let i = 0; i < 20; i++) snap = m.step(0.1);
  assert.equal(snap.controlBooster, 'side-left');
  const [left, , right] = snap.cores;
  assert.equal(left.yawDeg, 10);
  assert.equal(right.yawDeg, 0);
  assert.ok(left.throttle < 0.6,
    `selected booster follows manual throttle (${left.throttle})`);
  assert.ok(right.throttle > 0.95,
    `unselected booster stays guided (${right.throttle})`);
});

test('vehicle switch works pre-launch and is refused in flight', () => {
  const m = createMission({});
  assert.equal(m.command({ vehicle: 'falcon-heavy' }).applied.vehicle,
    'falcon-heavy');
  let snap = m.snapshot();
  assert.equal(snap.vehicle, 'falcon-heavy');
  assert.equal(snap.cores.length, 3);
  assert.equal(snap.massKg, HEAVY_VEHICLE.modelLiftoffMassKg);
  for (let i = 0; i < 300; i++) snap = m.step(0.1);
  assert.equal(snap.phase, 'ascent-s1');
  const receipt = m.command({ vehicle: 'falcon9' });
  assert.equal(receipt.applied.vehicle, undefined);
  assert.ok(receipt.warnings.some((w) => w.includes('before launch')));
  assert.equal(m.snapshot().vehicle, 'falcon-heavy');
});
