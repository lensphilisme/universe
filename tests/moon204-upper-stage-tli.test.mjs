import assert from 'node:assert/strict';
import { test } from 'node:test';
import Falcon from '../universe-falcon.js';
await import('../universe-spine.js');
const V = (await import('../universe-vehicles.js')).default
  || globalThis.UniverseVehicles;

/* moon204: light upper-stage-TLI Dragon (wet 14,732 kg) on
 * Falcon Heavy. Before the S2 terminal taper / pitch floor /
 * SECO element window fix, Reserve 30 burned S2 dry into a
 * 38,693 km apoapsis (seco-failed). Now clean parking
 * insertion retains S2 propellant for the TLI burn. Full
 * capture proof: universe-local-proof/moon204 (headless). */

test('moon204 Heavy lifts light Dragon, S2 residual retained', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 14732, stage1ReserveKg: 18000 });
  assert.ok(r.orbit.periapsisAltitude > 150000,
    `periapsis ${r.orbit.periapsisAltitude}`);
  assert.ok(r.orbit.apoapsisAltitude < 300000,
    `apoapsis ${r.orbit.apoapsisAltitude}`);
  assert.ok(r.events.some(e => e.type === 'seco'), 'clean SECO');
  const s2 = r.finalState.spentUpper.propellantKg;
  assert.ok(s2 > 24000, `S2 residual ${Math.round(s2)} kg`);
  // Residual buys ~2,943 m/s MVac TLI with Dragon aboard.
  const dv = 348 * 9.80665 *
    Math.log((3900 + s2 + 14732) / (3900 + 14732));
  assert.ok(dv > 2850 && dv < 3050, `S2 TLI dv ${Math.round(dv)}`);
});

test('moon204 proven Moon-mass Heavy insertion unchanged', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 36500, stage1ReserveKg: 30000 });
  assert.ok(r.orbit.periapsisAltitude > 150000);
  assert.ok(r.orbit.apoapsisAltitude > 190000 &&
    r.orbit.apoapsisAltitude < 220000);
  assert.deepEqual(r.cores.map(c => c.phase),
    ['landed', 'landed', 'landed']);
});

test('moon204 architecture pricing is measured, not assumed', () => {
  const b = V.moonArchitecture().options
    .find(o => o.id === 'upper-stage-tli');
  assert.equal(b.s2DryKg, 3900);
  assert.equal(b.s2ThrustN, 981000);
  assert.equal(b.s2FuelKg, 25504);
  assert.equal(b.stackInParkingKg, 44136);
  assert.ok(b.tliDvMps > 2900 && b.tliDvMps < 3000);
  assert.equal(b.measured.capturePeriAltKm, 1181);
  assert.equal(b.measured.teiFlownMps, 327);
  assert.ok(b.measured.teiMarginMps > 0);
});
