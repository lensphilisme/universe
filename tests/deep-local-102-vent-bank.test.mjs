/* deep-local-102 tranche A (local only, headless; owner
 * device verdict governs): dragon-return vent after
 * skip-out + bank-range audit.
 *
 * (1) Vent latch: entryAt is a first-entry latch
 * (entryElapsed, single 'entry' event), but it also
 * locked venting forever — after a skip-out back above
 * the atmosphere, manual vent and vent-auto both said
 * 'already in the atmosphere' at 150 km and vented 0 kg
 * (reproduced pre-fix). Venting is now gated on current
 * state at guidance's 130 km atmosphere gate: blocked
 * in atmosphere / after failure / once done with a
 * truthful reason, allowed again above it; vent-auto
 * released inside the atmosphere re-arms and step()
 * fires it on climb-out without another press.
 *
 * (2) Bank range audit — evidence, per route:
 *  - Return lab: lcEntryBank select (tools/shell.html)
 *    offers 'Lift down' 180 into the dragon-return
 *    solver, whose controls clamp is ±180. Promise and
 *    clamp match.
 *  - Live flight: physicalBank slider (app.js) is
 *    -120..120 into guidance commandReturnBank, clamp
 *    ±120, pinned by anticipate-audit-math/observer as
 *    the lift-down recovery range. Promise and clamp
 *    match.
 *  - Guidance auto skip-out recovery caps its own
 *    command at 120 (bankDeg min(120, +50)); that is an
 *    internal guidance limit, not the manual range.
 * Clamping the solver to 120 would silently break the
 * lab's 180 promise; raising live flight to 180 would
 * override its pinned recovery range. Neither surface
 * is reduced; both ranges are pinned below so the
 * distinction stays deliberate, not accidental. A
 * single-range change is an owner/coordinator call. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-dragon-return.js';

const require = createRequire(import.meta.url);
const D = require('../universe-dragon-return.js');
const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const shell = readFileSync(
  new URL('../tools/shell.html', import.meta.url), 'utf8');
const guidance = readFileSync(
  new URL('../universe-guidance.js', import.meta.url), 'utf8');

/* Heavy held entry that dips to ~67 km, skips back out
 * above 150 km, and (once vented, bank 90 for the second
 * entry) lands. Held heavy throughout, it breaks up on
 * the second entry — the control case. */
function skipOut(mode) {
  const r = D.R + 130000, g = -3 * Math.PI / 180, speed = 8500;
  const m = D.create(
    { position: [r, 0, 0],
      velocity: [speed * Math.sin(g), speed * Math.cos(g), 0],
      propulsion: { dryKg: 10487, fuelKg: 8000, ispS: 300,
        thrustN: 1600 } },
    { ventHold: true });
  m.controls({ burnEnabled: false, bank: 0 });
  let s = m.snapshot(), inAtm = null, exit = null;
  for (let i = 0; i < 40000 && !m.done; i++) {
    s = m.step(.5);
    const entered = s.events.some(e => e.type === 'entry');
    if (entered && !inAtm && s.altitude < 100000) {
      inAtm = m.controls(mode === 'auto'
        ? { ventHold: false } : { vent: true });
    }
    if (entered && !exit && s.altitude > 150000 &&
        s.radialSpeed > 0) {
      if (mode === 'manual') s = m.controls({ vent: true });
      if (mode === 'hold-release')
        s = m.controls({ ventHold: false });
      exit = s;
      m.controls({ bank: 90 });
    }
  }
  return { m, s, inAtm, exit };
}

test('102 vent: blocked in atmosphere, allowed after skip-out (manual)', () => {
  const { s, inAtm, exit } = skipOut('manual');
  assert.ok(inAtm.altitude < 100000);
  assert.equal(inAtm.propulsion.fuelKg, 8000,
    'no vent while actually in the atmosphere');
  assert.equal(inAtm.ventedKg, 0);
  assert.match(inAtm.entryMassWarning,
    /Too late to vent — already in the atmosphere/);
  assert.ok(exit.altitude > 150000 && exit.radialSpeed > 0);
  assert.equal(exit.propulsion.fuelKg, 1500,
    'manual vent works again above the atmosphere');
  assert.equal(exit.ventedKg, 6500);
  assert.match(exit.entryMassWarning, /vented 6500 kg/);
  /* Second entry still works end to end. */
  assert.equal(s.phase, 'sea-level-contact');
  assert.equal(s.failure, null);
  assert.deepEqual(s.events.map(e => e.type),
    ['deorbit', 'suborbital', 'entry', 'propellant-vent',
     'drogue', 'main', 'sea-level-contact']);
  const vent = s.events.find(e => e.type === 'propellant-vent');
  assert.ok(vent.altitude > 130000,
    'vent event above the atmosphere gate');
  /* Preserved semantics: one first-entry event, and
   * entryElapsed still counts from that first entry
   * (t=24 s), not from the second entry. */
  assert.equal(
    s.events.filter(e => e.type === 'entry').length, 1);
  assert.ok(Math.abs(s.entryElapsed - (s.t - 24)) < 1,
    `entryElapsed ${s.entryElapsed} from first entry`);
});

test('102 vent: vent-auto released in atmosphere fires on climb-out', () => {
  const { s, inAtm, exit } = skipOut('auto');
  assert.equal(inAtm.propulsion.fuelKg, 8000);
  assert.match(inAtm.entryMassWarning,
    /already in the atmosphere/);
  /* No second press: step() auto-vented during climb-out,
   * before the 150 km exit check. */
  assert.equal(exit.propulsion.fuelKg, 1500);
  assert.equal(exit.ventedKg, 6500);
  const vent = s.events.find(e => e.type === 'propellant-vent');
  assert.ok(vent && vent.altitude > 130000 &&
    vent.altitude < 150000,
    `auto-vent on climb-out at ${vent && vent.altitude} m`);
  assert.equal(s.phase, 'sea-level-contact');
  assert.equal(s.failure, null);
});

test('102 vent: hold released after skip-out vents; held heavy breaks up', () => {
  const released = skipOut('hold-release');
  assert.equal(released.exit.propulsion.fuelKg, 1500);
  assert.equal(released.s.phase, 'sea-level-contact');
  const held = skipOut('none');
  assert.equal(held.exit.propulsion.fuelKg, 8000);
  assert.equal(held.exit.ventedKg, 0);
  assert.equal(held.s.failure, 'thermal-breakup',
    'control: never venting still flies heavy and fails');
});

test('102 vent: truthful reasons for failure and done', () => {
  /* Clean nominal landing, then vent: complete, not
   * 'already in the atmosphere' as a latch artefact. */
  const r = D.R + 200000;
  const m = D.create({ position: [r, 0, 0],
    velocity: [0, Math.sqrt(D.MU / r), 0] });
  let s = m.snapshot();
  for (let i = 0; i < 40000 && !m.done; i++) s = m.step(.5);
  assert.equal(s.phase, 'sea-level-contact');
  s = m.controls({ vent: true });
  assert.match(s.entryMassWarning,
    /return already complete/);
  s = m.controls({ ventHold: false });
  assert.match(s.entryMassWarning,
    /return already complete/);
  /* Failure above the atmosphere gate still blocks, and
   * says failure, not atmosphere. Fragile steep entry
   * breaks up; vent attempts after that must not vent. */
  const bad = D.create({ position: [r, 0, 0],
    velocity: [0, Math.sqrt(D.MU / r), 0],
    propulsion: { dryKg: 10487, fuelKg: 8000, ispS: 300,
      thrustN: 1600 } },
    { profile: 'steep', condition: 'fragile', ventHold: true });
  let b = bad.snapshot();
  for (let i = 0; i < 40000 && !bad.done && !b.failure; i++)
    b = bad.step(.5);
  assert.ok(b.failure, 'fragile steep entry fails');
  const fuelAtFailure = b.propulsion.fuelKg;
  b = bad.controls({ vent: true });
  assert.equal(b.propulsion.fuelKg, fuelAtFailure);
  assert.equal(b.ventedKg, 0);
  assert.match(b.entryMassWarning, /vehicle has failed/);
});

test('102 vent: pre-entry and in-envelope behaviour unchanged', () => {
  const r = D.R + 400000, vc = Math.sqrt(D.MU / r);
  const heavy = { position: [r, 0, 0], velocity: [0, vc, 0],
    propulsion: { dryKg: 10487, fuelKg: 8000, ispS: 300,
      thrustN: 1600 } };
  /* Auto-vent at create above the atmosphere, as before. */
  assert.equal(D.create(heavy).snapshot().ventedKg, 6500);
  /* Held, then manual vent above the atmosphere. */
  const m = D.create(heavy, { ventHold: true });
  assert.equal(m.controls({ vent: true }).ventedKg, 6500);
  /* Nothing left: explained, not silent. */
  const again = m.controls({ vent: true });
  assert.equal(again.ventedKg, 6500);
  assert.match(again.entryMassWarning, /nothing to vent/);
  /* Between the 120 km entry interface and the 130 km
   * vent gate, venting is blocked like guidance, even
   * before the entry latch sets. */
  const low = D.create(
    { position: [D.R + 125000, 0, 0],
      velocity: [0, 7800, 0],
      propulsion: heavy.propulsion },
    { ventHold: true });
  const blocked = low.controls({ vent: true });
  assert.equal(blocked.ventedKg, 0);
  assert.match(blocked.entryMassWarning,
    /already in the atmosphere/);
  /* Heavy auto-armed start inside the atmosphere: no
   * vent, and the snapshot says why. */
  const inside = D.create(
    { position: [D.R + 100000, 0, 0],
      velocity: [0, 7800, 0],
      propulsion: heavy.propulsion }).snapshot();
  assert.equal(inside.ventedKg, 0);
  assert.match(inside.entryMassWarning,
    /already in the atmosphere/);
});

test('102 bank: lab promise 180 = solver clamp 180', () => {
  assert.match(shell,
    /id="lcEntryBank"[^>]*>.*<option value="180">Lift down<\/option>/);
  const r = D.R + 200000;
  const m = D.create({ position: [r, 0, 0],
    velocity: [0, Math.sqrt(D.MU / r), 0] });
  assert.equal(m.controls({ bank: 180 }).bankCommand, 180);
  assert.equal(m.controls({ bank: -180 }).bankCommand, -180);
  assert.equal(m.controls({ bank: 270 }).bankCommand, 180);
  assert.equal(m.controls({ bank: -270 }).bankCommand, -180);
});

test('102 bank: live promise 120 = guidance clamp 120, auto cap 120', () => {
  assert.match(app, /input\.min='-120';input\.max='120'/);
  const s = P.start([P.bodies.earth[0] + 400000, 0, 0],
    [0, 7600, 0]);
  P.beginEarthReturn(s, 1, 'leo');
  assert.equal(P.commandReturnBank(s, 180), true);
  assert.ok(Math.abs(s.returnVehicle.bankCommandRad -
    2 * Math.PI / 3) < 1e-12, 'live manual caps at 120');
  assert.equal(P.commandReturnBank(s, -180), true);
  assert.ok(Math.abs(s.returnVehicle.bankCommandRad +
    2 * Math.PI / 3) < 1e-12);
  assert.equal(P.commandReturnBank(s, 90), true);
  assert.ok(Math.abs(s.returnVehicle.bankCommandRad -
    Math.PI / 2) < 1e-12, 'inside range untouched');
  /* Auto skip-out recovery is guidance's own 120 cap. */
  assert.match(guidance,
    /bankDeg=Math\.min\(120,bankDeg\+50\)/);
});
