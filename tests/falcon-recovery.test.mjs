import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';

/* Recovery guidance matrix: trajectory-robust across reserve and
 * mission energy. The 27,000 kg declared Moon ship (36,500 kg flown
 * mass) must reach parking orbit AND recover all three cores at the
 * recommended reserve; a low-reserve Falcon 9 must recover RTLS;
 * settings physics forbids must fail honestly, not silently. */

const { runMission, recoveryFloorKg, centreThrottleFactorForReserve,
  centreRecoveryMinKg } = Falcon;

test('Moon ship at 30 t/core reserve: parking orbit, all cores recovered', () => {
  /* US76 + LC-39A recalibration: proven setting is now 30 t/core
   * (178x204 km, 28.6 deg inclination); 36 t/core exhausts S2
   * short of the 200 km target (SECO failure, honest). */
  const r = runMission({ vehicle: 'falcon-heavy', dragonMassKg: 36500,
    stage1ReserveKg: 30000 });
  assert.ok(r.orbit.periapsisAltitude > 150000,
    `periapsis ${Math.round(r.orbit.periapsisAltitude / 1000)} km`);
  assert.ok(r.orbit.apoapsisAltitude < 250000,
    `apoapsis ${Math.round(r.orbit.apoapsisAltitude / 1000)} km`);
  assert.equal(r.finalState.phase, 'dragon-coast');
  assert.deepEqual(r.cores.map((c) => c.landingSite.name),
    ['LZ-1', 'droneship', 'LZ-2']);
  for (const core of r.cores) {
    assert.equal(core.phase, 'landed', `${core.id} landed`);
    assert.ok(core.missDistanceM <= 12,
      `${core.id} miss ${core.missDistanceM.toFixed(1)} m`);
    assert.ok(core.touchdownSpeed < 5,
      `${core.id} touchdown ${core.touchdownSpeed.toFixed(1)} m/s`);
    assert.ok(core.propellantKg > 0, `${core.id} propellant remaining`);
  }
});

test('Moon round-trip mass at 30 t/core reserve also orbits and recovers', () => {
  const r = runMission({ vehicle: 'falcon-heavy', dragonMassKg: 37530,
    stage1ReserveKg: 30000 });
  assert.ok(r.orbit.periapsisAltitude > 150000);
  assert.deepEqual(r.cores.map((c) => c.phase),
    ['landed', 'landed', 'landed']);
});

test('Moon ship at 55.9 t/core reserve honestly misses orbit', () => {
  const r = runMission({ vehicle: 'falcon-heavy', dragonMassKg: 36500,
    stage1ReserveKg: 55900 });
  assert.ok(r.orbit.periapsisAltitude < 140000,
    'too much propellant held back: no parking orbit at this mass');
  // The side boosters still recover; the failure is ascent energy,
  // reported by the trajectory, not hidden.
  assert.equal(r.cores[0].phase, 'landed');
  assert.equal(r.cores[2].phase, 'landed');
});

test('Falcon 9 at 40 t reserve recovers RTLS; 35 t cannot reach the site', () => {
  const good = runMission({ stage1ReserveKg: 40000 });
  assert.equal(good.boosterState.phase, 'landed');
  assert.ok(good.boosterState.missDistanceM <= 12);
  assert.ok(good.orbit.periapsisAltitude > 150000);
  const bad = runMission({ stage1ReserveKg: 35000 });
  assert.equal(bad.boosterState.phase, 'crashed');
  assert.ok(bad.boosterState.missDistanceM > 10000,
    'boostback budget genuinely cannot reverse the separation velocity');
  assert.ok(bad.finalState.warnings.some((w) =>
    w.includes('Boostback propellant exhausted')));
});

test('centre throttle deepens as reserve falls, nominal at default', () => {
  assert.equal(centreThrottleFactorForReserve(60000), 0.6);
  assert.equal(centreThrottleFactorForReserve(35000), 0.4);
  assert.ok(centreThrottleFactorForReserve(45000) > 0.4 &&
    centreThrottleFactorForReserve(45000) < 0.6);
  assert.equal(centreThrottleFactorForReserve(10000), 0.4);
});

test('boostback floor is an entry+landing budget, not a fixed 14 t', () => {
  for (const speed of [1200, 1800, 2400]) {
    const floor = recoveryFloorKg(speed);
    assert.ok(floor > 4500 && floor < 8000,
      `floor at ${speed} m/s separation: ${Math.round(floor)} kg`);
  }
  assert.ok(recoveryFloorKg(2400) > recoveryFloorKg(1200),
    'hotter separation reserves more entry propellant');
});

test('centre expendable only below the thermal recovery minimum', () => {
  assert.ok(centreRecoveryMinKg(3900) >= 17000 &&
    centreRecoveryMinKg(3900) <= 19000);
  // Centre burned down to 18 t (the thermal recovery minimum)
  // after side separation: recovered under US76 recalibrated
  // guidance (velocity-aligned descent, predictive targeting).
  const recovered = runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 36500, stage1ReserveKg: 36000,
    script: [{ t: 160, cmd: { stage1ReserveKg: 18000 } }] });
  assert.equal(recovered.finalState.centreRecoveryMode, 'droneship');
  assert.equal(recovered.cores[1].phase, 'landed');
  assert.equal(recovered.cores[0].phase, 'landed');
  assert.equal(recovered.cores[2].phase, 'landed');
  // Centre burned down to 10 t: honestly expended, sides recovered.
  const expended = runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 36500, stage1ReserveKg: 36000,
    script: [{ t: 160, cmd: { stage1ReserveKg: 10000 } }] });
  assert.equal(expended.finalState.centreRecoveryMode, 'expendable');
  assert.equal(expended.cores[1].landingSite.name, 'expended');
  assert.equal(expended.cores[0].phase, 'landed');
  assert.equal(expended.cores[2].phase, 'landed');
  assert.ok(expended.orbit.periapsisAltitude > 150000);
});
