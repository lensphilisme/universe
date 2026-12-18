import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Falcon from '../universe-falcon.js';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
/* Owner log 2026-12-15T09:18:42Z (corrective): browser alive at
 * 30.4 fps, spacecraft crashed. Signature reproduced headless:
 * Heavy + Moon declaration (36,500-37,530 kg flown) at the
 * untouched 60 t/core default reserve -> SECO on empty stage,
 * periapsis below ground, no Dragon separation, impact, centre
 * core touchdown outside limits, side cores landed. Warp does not
 * change physics (fixed 0.1 s steps); it only reaches impact
 * sooner in wall time. */
test('reproduction: Moon mass at 60 t/core reserve impacts, no Dragon separation', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy', dragonMassKg: 36500, stage1ReserveKg: 60000 });
  assert.equal(r.finalState.phase, 'crashed');
  assert.ok(r.events.some(e => e.type === 'impact'));
  assert.ok(!r.events.some(e => e.type === 'dragonsep'));
  assert.deepEqual(r.cores.map(c => c.phase), ['landed', 'crashed', 'landed']);
});
test('proven setting: Moon mass at 30 t/core reserve reaches parking orbit', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy', dragonMassKg: 36500, stage1ReserveKg: 30000 });
  assert.equal(r.finalState.phase, 'dragon-coast');
  assert.ok(r.orbit.periapsisAltitude > 150000);
  assert.deepEqual(r.cores.map(c => c.phase), ['landed', 'landed', 'landed']);
});
test('untouched default reserve is corrected; explicit reserve stays warn-and-allow', () => {
  assert.match(app, /function lcReserveDefaultCorrection/);
  assert.match(app, /lcReserveExplicit=true/);
  assert.match(app, /lcReserveExplicitCurrent/);
  assert.match(app, /lcReserveDefaultCorrection\(plan\)/);
  assert.match(app, /lcReserveDefaultCorrection\(null\)/);
});
test('failed insertion is reported honestly, not as a generic mission end', () => {
  assert.match(app, /Spacecraft crashed — orbit insertion missed/);
  assert.match(app, /SECO failed — orbit insertion missed/);
});

/* Owner retest 2026-12-15T19:50Z on mission-crash-1: crashed
 * AGAIN, generic 'Mission ended — crashed', browser alive.
 * Route integration: the first fix missed because (a) it only
 * corrected exactly 60, and (b) lcReserveExplicit never reset —
 * a reserve touched in an earlier flight authorised every later
 * flight in the page session. Simulate that exact route. */
import Heavy from '../universe-heavy.js';
test('route: stale explicit from previous flight does not authorise next', () => {
  const t0 = 1000000;
  // Flight 1 setup: owner touches Reserve (explicit), ignites.
  let explicitAt = t0, lastIgnitionAt = 0;
  assert.equal(Heavy.reserveExplicitCurrent(explicitAt, lastIgnitionAt), true);
  lastIgnitionAt = t0 + 1000; // ignition captures, window resets
  // Flight 2 setup: no touch; leftover reserve 60 (or 45/50).
  assert.equal(Heavy.reserveExplicitCurrent(explicitAt, lastIgnitionAt), false);
  for (const reserveT of [60, 50, 45]) {
    const d = Heavy.reserveCorrectionDecision({ vehicle: 'falcon-heavy', flownMassKg: 36500, reserveT, explicitCurrent: Heavy.reserveExplicitCurrent(explicitAt, lastIgnitionAt) });
    assert.equal(d.correct, true, 'reserve ' + reserveT + ' corrected');
    assert.equal(d.reserveT, 30);
  }
  // Corrected plan flies to parking orbit, Dragon separates.
  const r = Falcon.runMission({ vehicle: 'falcon-heavy', dragonMassKg: 36500, stage1ReserveKg: 30000 });
  assert.equal(r.finalState.phase, 'dragon-coast');
  assert.ok(r.events.some(e => e.type === 'dragonsep'));
});
test('route: reserve truly chosen this setup stays warn-and-allow', () => {
  const lastIgnitionAt = 2000000, explicitAt = lastIgnitionAt + 5000;
  const d = Heavy.reserveCorrectionDecision({ vehicle: 'falcon-heavy', flownMassKg: 36500, reserveT: 60, explicitCurrent: Heavy.reserveExplicitCurrent(explicitAt, lastIgnitionAt) });
  assert.equal(d.correct, false);
  assert.equal(d.reason, 'explicit-current');
});
test('route: light mass / proven reserve / Falcon 9 untouched', () => {
  assert.equal(Heavy.reserveCorrectionDecision({ vehicle: 'falcon-heavy', flownMassKg: 12519, reserveT: 60, explicitCurrent: false }).correct, false);
  assert.equal(Heavy.reserveCorrectionDecision({ vehicle: 'falcon-heavy', flownMassKg: 36500, reserveT: 30, explicitCurrent: false }).correct, false);
  assert.equal(Heavy.reserveCorrectionDecision({ vehicle: 'falcon9', flownMassKg: 36500, reserveT: 60, explicitCurrent: false }).correct, false);
});
test('app wiring: per-setup explicit, broad correction, honest final phase', () => {
  assert.match(app, /reserveExplicitThisSetup/);
  assert.match(app, /lcReserveExplicitAt=Date\.now\(\)/);
  assert.match(app, /reserveCorrectionDecision/);
  assert.match(app, /st\.secoMissed=true/);
  assert.match(app, /snap\.phase==='crashed'\?\(st\.secoMissed\|\|snap\.seco\?\.success===false\?'Spacecraft crashed — orbit insertion missed'/);
  assert.match(app, /launch-plan/);
});
