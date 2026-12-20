/* deep-local-108 owner abort test 2026-12-20 (deep-local-107):
 * Falcon 9, Dragon 12,519 kg, Reserve 15 t, abort clicked at
 * T+62 s to watch detachment + parachutes. Escape burn ended
 * T+68 apoapsis 21 km, then capsule hung immobile (mission t
 * frozen 68), first stage detached unseen, Return press jumped
 * padDistance to 3,151,355 m and shattered in log 1.
 * Cause: escape end set done=true, boosterPhase 'aborted' was
 * never integrated, stage 2 had no spent-upper state, and the
 * capsule orbit-handoffed instead of auto-entering the return
 * solver (auto drogue/main). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../universe-physics.js';
import '../universe-draco.js';
import Falcon from '../universe-falcon.js';
import Return from '../universe-dragon-return.js';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');

function abortAt62() {
  const m = Falcon.createMission({ vehicle: 'falcon9', dragonMassKg: 12519,
    stage1ReserveKg: 15000, targetAltitudeM: 200000,
    targetInclinationDeg: 28.608, guidance: 'autopilot', dragonFuelKg: 2562 });
  let s; for (let i = 0; i < 620; i++) s = m.step(0.1);
  assert.equal(s.phase, 'ascent-s1');
  m.command({ abort: true, dragonEscape: true });
  return { m, s };
}

test('108 escape separates whole Falcon, clock and capsule keep flying', () => {
  const { m } = abortAt62();
  let s; for (let i = 0; i < 60; i++) s = m.step(0.1); /* burn ends ~T+68 */
  assert.equal(s.phase, 'dragon-coast');
  assert.ok(s.spentUpper, 'stage 2/trunk has own falling state');
  assert.equal(m.done, false, 'not done at burn end (was frozen t=68)');
  const t0 = s.t, alt0 = s.altitude, bAlt0 = s.booster.altitude;
  for (let i = 0; i < 200; i++) s = m.step(0.1);
  assert.ok(s.t > t0 + 19, 'mission clock advances ' + s.t);
  assert.notEqual(Math.round(s.altitude), Math.round(alt0), 'capsule moves');
  assert.notEqual(Math.round(s.booster.altitude), Math.round(bAlt0),
    'booster keeps falling visibly');
  const gap = Math.hypot(...s.position.map((v, i) => v - s.booster.position[i]));
  assert.ok(gap > 500, 'capsule clear of booster, gap ' + Math.round(gap));
});

test('108 ballistic stack resolves: booster crashes, capsule impacts if unrecovered', () => {
  const { m } = abortAt62();
  let s, boosterCrashed = false;
  for (let i = 0; i < 6000 && !m.done; i++) {
    s = m.step(0.1);
    if (s.booster.phase === 'crashed') boosterCrashed = true;
    assert.ok(s.altitude >= -1 && s.booster.altitude >= -1, 'never under Earth');
  }
  assert.ok(boosterCrashed, 'booster falls to own impact');
  assert.equal(s.phase, 'crashed');
  assert.equal(Math.round(s.altitude), 0, 'wreck rests on surface');
});

test('108 return solver from escape state auto-deploys drogue/main, splashes', () => {
  const { m } = abortAt62();
  let s; for (let i = 0; i < 60; i++) s = m.step(0.1);
  const r = Return.create({ ...s, propulsion: { dryKg: 12519 - 2562,
    fuelKg: Math.max(0, 2562 - (s.escape?.spentKg || 0)), onboardKg: 2562,
    ispS: 235, thrustN: 1600, heatShield: 'leo' } }, {});
  let rs = r.snapshot();
  for (let i = 0; i < 20000 && !rs.done; i++) rs = r.step(0.2);
  const types = rs.events.map(e => e.type);
  assert.ok(types.includes('drogue') && types.includes('main'),
    'auto chutes ' + types.join(','));
  assert.equal(rs.failure, null);
  assert.equal(rs.phase, 'sea-level-contact');
});

test('108 app routing: no orbit handoff, auto return, no frame teleport', () => {
  assert.match(app, /!snap\.escape&& \/\* deep-local-108 abort never orbit-handoffs/);
  assert.match(app, /_escapeReturnStarted/);
  assert.match(app, /no Return press needed/);
  assert.match(app, /!st\.snap\?\.escape&&L\.continuous\?\.ready/);
  assert.match(app, /booster\/upper keep falling visibly/);
});
