import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Falcon from '../universe-falcon.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');
const wt = read('universe-walkthrough.js');

/* polish27 ascent + walkthrough-truth audit. The owner must never
 * be taught a setting physics then fails: every number below is
 * flown through production runMission/guidance on this HEAD, and
 * the walkthrough/panel copy is pinned to the flown cells.
 * Matrix (declare x reserve x shield) is in polish27.md; these
 * are the load-bearing cells the teaching copy cites. */

function cell(flownKg, reserveT) {
  return Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: flownKg, stage1ReserveKg: reserveT * 1000 });
}
const periKm = (r) => r.orbit.periapsisAltitude / 1000;
const apoKm = (r) => r.orbit.apoapsisAltitude / 1000;
const cores = (r) => r.cores.map((c) => c.phase);

test('round-trip mass 37,530 kg: reserve 30/32 orbits+lands, 34/35/36 misses', () => {
  const r30 = cell(37530, 30);
  assert.ok(periKm(r30) > 150 && apoKm(r30) < 220,
    `30 t/core ${Math.round(periKm(r30))}x${Math.round(apoKm(r30))} km`);
  assert.equal(r30.finalState.seco.success, true);
  assert.deepEqual(cores(r30), ['landed', 'landed', 'landed']);
  const r32 = cell(37530, 32);
  assert.ok(periKm(r32) > 150, `32 t/core periapsis ${Math.round(periKm(r32))} km`);
  assert.deepEqual(cores(r32), ['landed', 'landed', 'landed']);
  // The disclosure cells: no stable parking orbit (handoff >140 km).
  assert.ok(periKm(cell(37530, 34)) < 140, '34 t/core misses stable orbit');
  assert.ok(periKm(cell(37530, 35)) < 20, '35 t/core periapsis near surface');
  assert.ok(periKm(cell(37530, 36)) < 0, '36 t/core periapsis below surface');
});

test('round-trip mass at 28 t/core orbits but side cores crash', () => {
  const r = cell(37530, 28);
  assert.ok(periKm(r) > 150, `periapsis ${Math.round(periKm(r))} km`);
  assert.equal(cores(r)[0], 'crashed', 'side-left crashes at 28 t/core');
  assert.equal(cores(r)[2], 'crashed', 'side-right crashes at 28 t/core');
  assert.equal(cores(r)[1], 'landed', 'centre lands at 28 t/core');
});

test('one-way 36,500 kg: 30 t/core proven; 36 t/core stable but SECO target missed', () => {
  const good = cell(36500, 30);
  assert.ok(periKm(good) > 150 && good.finalState.seco.success);
  assert.deepEqual(cores(good), ['landed', 'landed', 'landed']);
  const r36 = cell(36500, 36);
  assert.ok(periKm(r36) > 140 && periKm(r36) < 175,
    `36 t/core periapsis ${Math.round(periKm(r36))} km`);
  assert.equal(r36.finalState.seco.success, false,
    'S2 exhausts short of the 200 km target at 36 t/core');
});

test('heaviest proven declaration 28,000 kg lunar at 30 t/core orbits+lands', () => {
  const r = cell(38030, 30);
  assert.ok(periKm(r) > 150 && r.finalState.seco.success);
  assert.deepEqual(cores(r), ['landed', 'landed', 'landed']);
});

test('pad delta-v readout sign matches flown matrix (no affordable failures)', () => {
  const pad = (flownKg, reserveT) => Falcon.createMission(
    { vehicle: 'falcon-heavy', dragonMassKg: flownKg,
      stage1ReserveKg: reserveT * 1000 }).snapshot().deltaV;
  for (const res of [30, 32]) {
    assert.equal(pad(37530, res).affordable, true, `${res} t/core affordable`);
  }
  for (const res of [34, 35, 36]) {
    const dv = pad(37530, res);
    assert.equal(dv.affordable, false, `${res} t/core reads shortfall`);
    assert.ok(dv.shortfallMps > 0, `${res} t/core shortfall ${dv.shortfallMps}`);
  }
  const heavy = pad(37530, 30);
  assert.ok(heavy.requiredMps > 9100 && heavy.requiredMps < 9250,
    `Heavy required ${Math.round(heavy.requiredMps)} m/s (flown 9,178)`);
  assert.ok(heavy.budgetMps > 9200 && heavy.budgetMps < 9320,
    `Heavy budget ${Math.round(heavy.budgetMps)} m/s`);
  const f9 = Falcon.createMission({}).snapshot().deltaV;
  assert.equal(f9.affordable, true);
  assert.ok(f9.requiredMps > 9150 && f9.requiredMps < 9350,
    `F9 required ${Math.round(f9.requiredMps)} m/s (flown 9,285)`);
});

test('proven flights carry no large false delta-v shortfall warning', () => {
  const maxShortfall = (opts) => {
    const m = Falcon.createMission(opts);
    let max = 0;
    for (let i = 0; i < 20000 && !m.done; i++) {
      max = Math.max(max, m.step(0.1).deltaV.shortfallMps || 0);
    }
    return max;
  };
  assert.equal(maxShortfall({}), 0, 'default Falcon 9 never false-warns');
  // Was 229 m/s before the polish27 calibration.
  const heavy = maxShortfall({ vehicle: 'falcon-heavy',
    dragonMassKg: 37530, stage1ReserveKg: 30000 });
  assert.ok(heavy <= 60, `proven Heavy max shortfall ${Math.round(heavy)} m/s`);
});

test('walkthrough teaches only flown settings for Moon one-way and round trip', () => {
  for (const frag of [
    'For elliptical capture try Falcon Heavy + kit 24,938 kg (27,500 kg total incl. 2,562 onboard) + lunar shield + Reserve 30 t/core',
    'one-way proven: Falcon Heavy + kit 24,438 kg (27,000 kg total incl. onboard) + Reserve 30 t/core',
    'LEO shield cannot survive lunar return',
    '33 t/core reaches only an 88 km periapsis and 34+ t/core misses parking orbit',
    "Falcon 9 cannot lift ' + fmt(p.flown) + ' kg to orbit",
    'misses stable parking orbit at this mass — proven 30',
    'orbits but side cores crash in the model — proven 30',
    '27,000 kg with the lunar shield captures but cannot fund the return burn',
    '32,000 kg declared is too heavy to reach parking orbit at all',
    '20,000 kg reaches the Moon and runs dry in capture',
    'No first-orbit TLI',
    'Capture and return depend on the trajectory.'
  ]) assert.ok(wt.includes(frag), 'walkthrough teaches: ' + frag);
  // No stale failing-setting teaching anywhere owner-visible.
  assert.ok(!wt.includes('declare ≥24,000 kg, ~27,000 kg proven'),
    'old summary line without vehicle/reserve/shield is gone');
  assert.ok(!app.includes('up to ~32,000 kg when'),
    'panel no longer recommends an unliftable declaration');
  assert.ok(app.includes('32,000 kg declared is too heavy to reach parking orbit'));
  // Panel copy lives in the walkthrough cards/summary now
  // (deep-local-54); round-trip total is flown 3,870, not ~4,000.
  assert.ok(wt.includes('needs ~3,870 m/s flown'),
    'walkthrough round-trip total matches flown 3,870 m/s, not ~4,000');
});

test('Moon preset loads proven setting only from untouched default', () => {
  assert.ok(app.includes('function lcMoonPresetIfUntouched()'));
  // Untouched defaults only (0 or the 25,000 shell default,
  // deep-local-52); typed declarations are never overwritten.
  assert.ok(app.includes('![0,25000].includes(lcNumInput(\'lcDragonFuel\',0))'),
    'typed declarations are never overwritten');
  assert.ok(app.includes("lcVal('lcSpacecraft')!=='crew-dragon'"),
    'non-Dragon spacecraft is not preset with Dragon numbers');
  assert.ok(app.includes("set('lcVehicle','falcon-heavy')"));
  assert.ok(app.includes("set('lcHeatShield','lunar')"));
  assert.ok(app.includes("set('lcDragonFuel','24938')"));
  // Preset message states kit+onboard accounting honestly and does
  // not claim the round trip before it is flown (deep-local-52).
  assert.ok(app.includes('Moon setup · 24,938 kg kit + 2,562 kg onboard = 27,500 kg total fuel'));
  // Preset runs through the destination handler, before the
  // reserve correction and fuel-plan sync that judge it.
  const handler = app.slice(app.indexOf("lcBind('lcMissionDestination'"));
  assert.ok(handler.indexOf('lcMoonPresetIfUntouched()') <
    handler.indexOf('lcReserveDefaultCorrection(null)'),
    'preset before reserve correction');
});
