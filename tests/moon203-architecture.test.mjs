import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
await import('../universe-spine.js');
const V = (await import('../universe-vehicles.js')).default
  || globalThis.UniverseVehicles;
const W = (await import('../universe-walkthrough.js')).default
  || globalThis.UniverseWalkthroughCore;
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('moon203 baseline: owner preset short of capture, no fake', () => {
  const a = V.moonArchitecture();
  assert.equal(a.captureBoundMps, 4100);
  assert.equal(a.baseline.dvMps, 3787);
  assert.equal(a.baseline.shortMps, 313);
  assert.equal(a.baseline.captureAffordable, false);
  assert.equal(a.baseline.flownKg, 37987);
});

test('moon203 (a) SM/Orion real tanks cannot do TLI alone', () => {
  const a = V.moonArchitecture();
  const sm = a.options.find(o => o.id === 'dragon-sm');
  const orion = a.options.find(o => o.id === 'orion-esm');
  assert.equal(sm.fuelKg, 8600); assert.equal(sm.dvMps, 1294);
  assert.equal(orion.dvMps, 1307);
  assert.ok(!sm.captureAffordable && !orion.captureAffordable);
  assert.equal(V.get('dragon-sm').modelled, true);
  assert.equal(V.get('orion-esm').thrustN, 26600);
});

test('moon203 (b) upper-stage TLI closes with light kit', () => {
  const b = V.moonArchitecture().options
    .find(o => o.id === 'upper-stage-tli');
  assert.equal(b.captureAffordable, true);
  assert.ok(b.dragonKitKg < 2000, 'kit ' + b.dragonKitKg);
  assert.ok(b.s2FuelKg > 25000 && b.s2FuelKg < 32000);
  assert.ok(b.stackInParkingKg > 37987,
    'stack lift unproven vs 37,987 kg proven');
});

test('moon203 (c)(d) lighter/wait alone still short', () => {
  const a = V.moonArchitecture();
  const dry = a.options.find(o => o.id === 'dry-floor');
  const wait = a.options.find(o => o.id === 'plane-wait');
  assert.equal(dry.dvMps, 3882); assert.equal(dry.shortMps, 218);
  assert.equal(wait.requiredMps, 3835);
  assert.equal(wait.shortAfterWaitMps, 48);
  assert.ok(wait.nodalRegressionDegPerDay > 7
    && wait.nodalRegressionDegPerDay < 9);
  const both = a.options.find(o => o.id === 'wait-plus-dry-floor');
  assert.equal(both.captureAffordable, true);
});

test('moon203 dropdown default Crew Dragon, summary warns', () => {
  const html = read('simulation.html');
  assert.match(html,
    /<select id="lcSpacecraft"><option value="crew-dragon" selected>/);
  assert.match(html, /value="dragon-sm"/);
  assert.match(html, /value="orion-esm"/);
  const r = W.summaryText({ dest: 'moon', spacecraft: 'crew-dragon',
    shield: { id: 'lunar' }, fuel: 27500, onboard: 2562, kit: 24938,
    dv: 3787, req: 3132, reqKg: 22003, flown: 37987,
    vehicle: 'falcon-heavy', reserveT: 30, targetAltKm: 200,
    targetIncDeg: 28.6084, lunarOrbitKm: 0, guidance: 'autopilot' });
  assert.equal(r.warn, true);
  assert.match(r.line, /capture unaffordable/);
  assert.doesNotMatch(r.line, /round trip proven/);
  const sm = W.summaryText({ dest: 'moon', spacecraft: 'dragon-sm',
    shield: { id: 'lunar' }, fuel: 8600, onboard: 8600, kit: 0,
    dv: 1294, req: 3132, reqKg: 32679, flown: 24815,
    vehicle: 'falcon-heavy', reserveT: 30, targetAltKm: 200,
    targetIncDeg: 28.6084, lunarOrbitKm: 0, guidance: 'autopilot' });
  assert.equal(sm.warn, true);
  assert.match(sm.line, /cannot do TLI alone/);
});
