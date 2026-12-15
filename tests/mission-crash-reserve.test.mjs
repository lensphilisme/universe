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
test('proven setting: Moon mass at 36 t/core reserve reaches parking orbit', () => {
  const r = Falcon.runMission({ vehicle: 'falcon-heavy', dragonMassKg: 36500, stage1ReserveKg: 36000 });
  assert.equal(r.finalState.phase, 'dragon-coast');
  assert.ok(r.orbit.periapsisAltitude > 150000);
  assert.deepEqual(r.cores.map(c => c.phase), ['landed', 'landed', 'landed']);
});
test('untouched default reserve is corrected; explicit reserve stays warn-and-allow', () => {
  assert.match(app, /function lcReserveDefaultCorrection/);
  assert.match(app, /lcReserveExplicit=true/);
  assert.match(app, /if\(!lcIsHeavy\(\)\|\|lcReserveExplicit\)return false/);
  assert.match(app, /lcReserveDefaultCorrection\(plan\)/);
  assert.match(app, /lcReserveDefaultCorrection\(null\)/);
});
test('failed insertion is reported honestly, not as a generic mission end', () => {
  assert.match(app, /Spacecraft crashed — orbit insertion missed/);
  assert.match(app, /SECO — orbit insertion missed/);
});
