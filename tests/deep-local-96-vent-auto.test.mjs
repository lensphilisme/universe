/* deep-local-96 tranche A: vent auto undo (local only,
 * headless; owner device verdict governs).
 *
 * Guidance already accepted commandDragonReturn
 * 'vent-auto' (deep-local-93: clears propulsion.ventHold,
 * re-arms the entry auto-vent), but the app return
 * controls offered only Vent/Hold in the mid-flight
 * rebuild — and no vent buttons at all in the initial
 * builder, whose builtFor='return' latch meant that
 * route never got the mid-flight set either. Holding
 * venting was therefore a one-way door in the UI.
 *
 * Fix (app.js only, no stamp bump, worlds not
 * regenerated): both return-control builders now carry
 * the same vent trio — Vent excess propellant / Hold
 * venting / Auto venting — and vent status surfaces
 * guidance's entryMassWarning verbatim instead of a
 * bare 'accepted', so Auto after the propellant is
 * already gone cannot claim a re-arm that did not
 * happen, and a refused vent no longer reads
 * 'descending flight required'.
 *
 * Known gap, NOT fixed here (file outside tranche A):
 * the dragon-return lab solver (universe-dragon-
 * return.js) accepts controls({ventHold:false}) but
 * never re-checks ventExcess() after creation, so lab
 * undo is a no-op until controls({vent:true}); pinned
 * below as a tripwire. Lab also has no vent buttons in
 * app.js at all. simulation-app.js still lacks the
 * button until the next world regen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';
import '../universe-dragon-return.js';

const require = createRequire(import.meta.url);
const P = globalThis.UniversePhysics;
const Ret = require('../universe-dragon-return.js');
const app = readFileSync(new URL('../app.js', import.meta.url),
  'utf8');

test('app: both return builders carry the vent trio', () => {
  for (const pair of [
    "['vent-propellant','Vent excess propellant']",
    "['vent-hold','Hold venting']",
    "['vent-auto','Auto venting']",
  ]) assert.equal(app.split(pair).length - 1, 2,
    pair + ' in initial + mid-flight builders');
  /* Order Vent/Hold/Auto together in both builders. */
  assert.equal(app.split(
    "['vent-propellant','Vent excess propellant']," +
    "['vent-hold','Hold venting']," +
    "['vent-auto','Auto venting']").length - 1, 2);
});

test('app: vent status is truthful, not bare accepted', () => {
  /* Both onclick handlers append entryMassWarning. */
  assert.equal(app.split(
    "action.startsWith('vent')").length - 1, 4,
    'accepted+refused vent branches in both builders');
  assert.equal(app.split('entryMassWarning').length - 1, 4);
  assert.equal(app.split(
    'not accepted — too late to vent or return vehicle ' +
    'failed').length - 1, 2);
});

function heavyState(fuelKg = 8000) {
  const s = P.start([P.bodies.earth[0] + 400000, 0, 0],
    [0, 7600, 0]);
  s.propulsion = { dryKg: 10487, fuelKg, ispS: 300,
    thrustN: 1600, spacecraft: 'crew-dragon' };
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = 10487 + fuelKg;
  s.air = null;
  return s;
}

test('guidance: Hold then Auto venting undoes the hold', () => {
  const s = heavyState();
  assert.equal(P.commandDragonReturn(s, 'vent-hold'), true);
  assert.equal(s.propulsion.ventHold, true);
  assert.match(s.returnVehicle.entryMassWarning,
    /stays heavy/);
  assert.equal(P.commandDragonReturn(s, 'vent-auto'), true);
  assert.equal(s.propulsion.ventHold, false);
  assert.match(s.returnVehicle.entryMassWarning,
    /Auto-vent re-armed/);
  /* Undo is repeatable and idempotent pre-entry. */
  assert.equal(P.commandDragonReturn(s, 'vent-auto'), true);
  assert.equal(s.propulsion.ventHold, false);
});

test('guidance: Auto after venting claims no re-arm', () => {
  const s = heavyState();
  assert.equal(P.commandDragonReturn(s, 'vent-propellant'),
    true);
  assert.equal(s.propulsion.fuelKg, 1500);
  const ventedWarning = s.returnVehicle.entryMassWarning;
  assert.match(ventedWarning, /vented 6500 kg/);
  assert.equal(P.commandDragonReturn(s, 'vent-auto'), true);
  assert.equal(s.propulsion.ventHold, false);
  /* Warning the UI now shows stays the already-vented
   * truth; it is not overwritten with 're-armed'. */
  assert.equal(s.returnVehicle.entryMassWarning,
    ventedWarning);
  assert.doesNotMatch(s.returnVehicle.entryMassWarning,
    /re-armed/);
});

test('guidance: vent commands refused after failure', () => {
  const s = heavyState();
  s.returnVehicle.failure = 'thermal-breakup';
  for (const a of ['vent-auto', 'vent-hold',
    'vent-propellant'])
    assert.equal(P.commandDragonReturn(s, a), false, a);
});

test('lab: ventHold:false undo vents excess', () => {
  const r = Ret.R + 400000, vc = Math.sqrt(Ret.MU / r);
  const m = Ret.create(
    { position: [r, 0, 0], velocity: [0, vc, 0],
      propulsion: { dryKg: 10487, fuelKg: 8000, ispS: 300,
        thrustN: 1600 } },
    { ventHold: true });
  let snap = m.snapshot();
  assert.equal(snap.ventedKg, 0);
  assert.equal(snap.propulsion.fuelKg, 8000);
  /* Tripwire: when universe-dragon-return.js re-checks
   * ventExcess() on ventHold:false, this flips to
   * ventedKg 6500 / fuelKg 1500 and this test must be
   * updated with that fix. */
  snap = m.controls({ ventHold: false });
  assert.equal(snap.ventedKg, 6500,
    'lab undo vents to reserve');
  assert.equal(snap.propulsion.fuelKg, 1500);
  snap = m.controls({ vent: true });
  assert.equal(snap.ventedKg, 6500);
  assert.equal(snap.propulsion.fuelKg, 1500);
});
