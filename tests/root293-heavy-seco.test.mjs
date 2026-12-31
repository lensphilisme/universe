import test from 'node:test';
import assert from 'node:assert/strict';
import Falcon from '../universe-falcon.js';
import Walkthrough from '../universe-walkthrough.js';

/* root293: Heavy Earth SECO miss (root292 Flight B: reserve 15,
 * side sep T+02:30, centre MECO T+03:52, seco-failed 60 x 304 km).
 * Root cause was the gravity-turn pitch programme saturating at
 * 80 deg from vertical / 3,200 m/s (Falcon 9 MECO speed) while the
 * Heavy centre core burns to ~4,900 m/s, plus the Earth destination
 * preset silently replacing the Step-1 Heavy with Falcon 9. */

const base = { vehicle: 'falcon-heavy', dragonMassKg: 12519,
  targetAltitudeM: 200000, targetInclinationDeg: 28.6084,
  guidance: 'autopilot', landingSiteDownrangeM: null };
function fly(opts, dt = 0.1) {
  const m = Falcon.createMission(opts); let s = m.snapshot();
  while (!m.done && s.t < 2000) { s = m.step(dt);
    if (s.phase === 'orbit' && s.t > (s.seco.timeS ?? 0) + 2) break; }
  return s;
}
const secoOf = s => s.events.find(e => e.type === 'seco' || e.type === 'seco-failed');

test('pitch programme keeps turning through Heavy centre-burn speeds', () => {
  assert.equal(Falcon.pitchProgrammeDeg(2500), 76);
  assert.equal(Falcon.pitchProgrammeDeg(3000), 80);
  assert.equal(Falcon.pitchProgrammeDeg(3800), 88);
  assert.equal(Falcon.pitchProgrammeDeg(4800), 92);
  assert.equal(Falcon.pitchProgrammeDeg(NaN), 0);
});

test('root292 exact settings now insert: Heavy Earth reserve 15', () => {
  const s = fly({ ...base, stage1ReserveKg: 15000 });
  const side = s.events.find(e => e.type === 'side-booster-separation');
  const meco = s.events.find(e => e.type === 'centre-meco');
  assert.ok(Math.abs(side.t - 150) < 2, `side sep ${side.t}`);
  assert.ok(Math.abs(meco.t - 232) < 2, `centre MECO ${meco.t}`);
  const seco = secoOf(s);
  assert.equal(seco.type, 'seco', seco.reason || '');
  assert.ok(seco.periapsisAltitude > 175000, `peri ${seco.periapsisAltitude}`);
  assert.ok(seco.apoapsisAltitude < 280000, `apo ${seco.apoapsisAltitude}`);
  assert.equal(s.seco.success, true);
});

test('Heavy Earth inserts across the whole reserve range', () => {
  for (const r of [0, 10, 18, 25, 30, 35, 40, 45, 60]) {
    const seco = secoOf(fly({ ...base, stage1ReserveKg: r * 1000 }));
    assert.equal(seco.type, 'seco', `reserve ${r}: ${seco.reason || ''}`);
    assert.ok(seco.periapsisAltitude > 175000 &&
      seco.apoapsisAltitude < 280000,
      `reserve ${r}: ${seco.periapsisAltitude} x ${seco.apoapsisAltitude}`);
  }
});

test('Heavy Earth preset reserve 40: 178x201 parking, cores recover', () => {
  const s = fly({ ...base, stage1ReserveKg: 40000 });
  const seco = secoOf(s);
  assert.equal(seco.type, 'seco');
  assert.ok(Math.abs(seco.periapsisAltitude / 1000 - 178) < 4);
  assert.ok(Math.abs(seco.apoapsisAltitude / 1000 - 201) < 4);
  assert.ok(s.propellant.stage2Kg > 15000, 'stage-2 residual retained');
});

test('insertion is not a step-cadence artefact', () => {
  for (const dt of [0.05, 0.2, 0.5, 1]) {
    const seco = secoOf(fly({ ...base, stage1ReserveKg: 15000 }, dt));
    assert.equal(seco.type, 'seco', `dt ${dt}: ${seco.reason || ''}`);
  }
});

test('neighbours unchanged: F9 Earth and Heavy Moon ship insert', () => {
  const f9 = secoOf(fly({ ...base, vehicle: 'falcon9', stage1ReserveKg: 15000 }));
  assert.equal(f9.type, 'seco');
  assert.ok(Math.abs(f9.periapsisAltitude / 1000 - 187) < 3, 'F9 peri as before');
  assert.ok(Math.abs(f9.apoapsisAltitude / 1000 - 198) < 3, 'F9 apo as before');
  const moon = secoOf(fly({ ...base, dragonMassKg: 14732,
    stage1ReserveKg: 18000, retainUpperStage: true }));
  assert.equal(moon.type, 'seco', moon.reason || '');
  assert.ok(moon.apoapsisAltitude < 240000, `Moon apo ${moon.apoapsisAltitude}`);
});

test('genuinely impossible mass still fails honestly, propellant spent', () => {
  const s = fly({ ...base, dragonMassKg: 60000 });
  const seco = secoOf(s);
  assert.equal(seco.type, 'seco-failed');
  assert.equal(s.seco.success, false);
  assert.match(seco.reason, /short of the 200 km target/);
});

test('destination preset adapts to Step-1 vehicle, never replaces it', () => {
  const d = Walkthrough.designerDefaults;
  assert.equal(d('earth').vehicle, 'falcon9');
  assert.equal(d('earth').reserveT, 15);
  const heavyEarth = d('earth', 'falcon-heavy');
  assert.equal(heavyEarth.vehicle, 'falcon-heavy');
  assert.equal(heavyEarth.reserveT, 40);
  assert.equal(d('earth', 'falcon9').reserveT, 15);
  assert.equal(d('moon', 'falcon-heavy').reserveT, 18);
  assert.equal(d('moon', 'falcon9').vehicle, 'falcon9');
  assert.equal(d('moon', 'falcon9').reserveT, 15);
});
