import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
await import('../universe-physics.js');
await import('../universe-guidance.js');
await import('../universe-draco.js');
const V = (await import('../universe-vehicles.js')).default || globalThis.UniverseVehicles;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('118 stamp', () => {
  assert.ok(read('universe-build.js').includes('2026-12-23-deep-local-188'));
});

test('118 proven Crew Dragon Moon preset unchanged, kit labelled external', () => {
  const p = V.plan(24938, 12519, 'moon', 'lunar', 'crew-dragon');
  assert.equal(p.flownMassKg, 37987);
  assert.equal(p.fuelKg, 27500);
  assert.equal(p.onboardKg, 2562);
  assert.equal(p.capacityKg, 2562);
  assert.equal(p.capacityExceededKg, 24938);
  assert.equal(p.kitKg, 24938);
  assert.equal(p.kitTankDryKg, 0, 'proven architecture: no invented tank mass');
  assert.match(p.architecture, /external declared kit/);
  assert.match(p.capacityWarning, /exceeds the 2562 kg onboard tank/);
});

test('118 SM/Orion capacity: excess is kit with tank dry mass priced', () => {
  for (const id of ['dragon-sm', 'orion-esm']) {
    const atCap = V.plan(8600, 20000, 'moon', 'leo', id);
    assert.equal(atCap.capacityExceededKg, 0, id);
    assert.equal(atCap.onboardKg, 8600, id + ' onboard reported, not 0');
    assert.equal(atCap.kitKg, 0, id);
    assert.equal(atCap.capacityWarning, null, id);
    const over = V.plan(20000, 20000, 'moon', 'leo', id);
    assert.equal(over.capacityExceededKg, 11400, id);
    assert.equal(over.kitKg, 11400, id + ' kit = excess only');
    assert.equal(over.kitTankDryKg, 912, id + ' 8% tank dry');
    assert.equal(over.flownMassKg, over.dryKg + over.fuelKg, id);
    assert.ok(over.dryKg >= over.dryFloorKg + 912, id);
    assert.match(over.capacityWarning, /service-module tank/);
    // Declared fuel honoured exactly, never capped at capacity.
    assert.equal(over.fuelKg, 20000, id);
  }
});

test('118 requiredFuelKg inverts the capacity architecture (buys the Δv)', () => {
  for (const id of ['crew-dragon', 'dragon-sm', 'orion-esm']) {
    const p = V.plan(0, 12519, 'moon', 'lunar', id);
    const bought = V.plan(p.requiredFuelKg, 12519, 'moon', 'lunar', id);
    assert.ok(bought.dvMps >= p.requiredDvMps - 1,
      `${id}: required ${p.requiredFuelKg} kg buys ${bought.dvMps} >= ${p.requiredDvMps}`);
    const less = V.plan(Math.max(0, p.requiredFuelKg - 500), 12519, 'moon', 'lunar', id);
    assert.ok(less.dvMps < p.requiredDvMps, id + ' 500 kg less does not buy it');
  }
});

test('118 walkthrough surfaces capacity warning in summary', () => {
  const wt = read('universe-walkthrough.js');
  assert.match(wt, /capacityWarning:plan\.capacityWarning/);
  assert.match(wt, /if \(p\.capacityWarning && p\.kitTankDryKg > 0\)/); /* SM/Orion kit-tank warns; Crew Dragon proven kit labelled, preset stays clean */
});
