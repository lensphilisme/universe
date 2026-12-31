import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';

/* root295: root294 product flight (Heavy, Earth, Crew Dragon
 * 12,519 kg, reserve 40 t/core, kit 0) landed both side cores but
 * the centre booster "crashed" at T+10:56. Headless reproduction on
 * the exact product path — landingSiteDownrangeM 0 (auto-stationed
 * droneship; free-descent unchecked) and landingSiteRadiusM 8 —
 * showed a soft 2.99 m/s touchdown 9.53 m from the ship with
 * 1,213 kg still aboard: outside the 8 m radius, so crashed. Not
 * cadence (product steps the worker at fixed dt 0.1; entry burn
 * T+528, landing burn T+637, touchdown T+654 matched the browser
 * labels), not fuel/energy. The centre landing guidance's 6 s
 * position time-constant floor left a systematic ~10 m terminal
 * miss (side cores fly 2.5 s and miss by centimetres). Floor is
 * now 5 s in the guidance and its predictor mirror; <=4.5 s was
 * measured to hover-trap at some reserves. */

const base = { vehicle: 'falcon-heavy', dragonMassKg: 12519,
  targetAltitudeM: 200000, targetInclinationDeg: 28.6084,
  guidance: 'autopilot', landingSiteDownrangeM: 0,
  landingSiteRadiusM: 8 };
function fly(opts, dt = 0.1) {
  const m = Falcon.createMission(opts); let s = m.snapshot();
  while (!m.done && s.t < 1600) { s = m.step(dt);
    if (s.cores.length === 3 && s.t > 400 &&
        s.cores.every(c => ['landed', 'crashed', 'expendable']
          .includes(c.phase))) break; }
  return s;
}

test('root294 exact product settings: centre lands on the droneship', () => {
  const s = fly({ ...base, stage1ReserveKg: 40000 });
  assert.deepEqual(s.cores.map(c => c.phase),
    ['landed', 'landed', 'landed']);
  const centre = s.cores[1];
  assert.equal(centre.landingSite.name, 'droneship');
  assert.ok(centre.missDistanceM <= 8,
    `centre miss ${centre.missDistanceM.toFixed(2)} m inside 8 m radius`);
  assert.ok(centre.touchdownSpeed < 5,
    `centre touchdown ${centre.touchdownSpeed.toFixed(2)} m/s`);
  assert.ok(centre.propellantKg > 0, 'propellant remaining');
  const entry = s.events.find(e => e.type === 'entryburn' &&
    e.core === 'centre');
  const landing = s.events.find(e => e.type === 'landingburn' &&
    e.core === 'centre');
  assert.ok(Math.abs(entry.t - 528) < 3, `entry burn T+${entry.t}`);
  assert.ok(Math.abs(landing.t - 637) < 3,
    `landing burn T+${landing.t}`);
});

test('centre landing is not a step-cadence artefact', () => {
  for (const dt of [0.05, 0.1, 0.2, 0.5]) {
    const s = fly({ ...base, stage1ReserveKg: 40000 }, dt);
    assert.equal(s.cores[1].phase, 'landed', `dt ${dt}`);
    assert.ok(s.cores[1].missDistanceM <= 8,
      `dt ${dt} miss ${s.cores[1].missDistanceM.toFixed(2)} m`);
    assert.equal(s.cores[0].phase, 'landed', `dt ${dt} side-left`);
    assert.equal(s.cores[2].phase, 'landed', `dt ${dt} side-right`);
  }
});

test('preset-range reserves and Moon ship recover all cores', () => {
  for (const r of [32, 35, 40, 45]) {
    const s = fly({ ...base, stage1ReserveKg: r * 1000 });
    assert.deepEqual(s.cores.map(c => c.phase),
      ['landed', 'landed', 'landed'], `Earth reserve ${r}`);
    assert.ok(s.cores[1].missDistanceM <= 8, `reserve ${r} miss`);
  }
  const moon = fly({ ...base, dragonMassKg: 36500,
    stage1ReserveKg: 30000 });
  assert.deepEqual(moon.cores.map(c => c.phase),
    ['landed', 'landed', 'landed'], 'Moon ship reserve 30');
});
