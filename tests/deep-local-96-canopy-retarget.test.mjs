/* deep-local-96 tranche B: canopy retarget physics
 * (local only, headless; owner device verdict governs).
 *
 * Flaw: the app retarget path (startPhysicalTransfer, old
 * state carried over) instantly destroyed BOTH canopies on
 * the click itself whenever the destination was not Earth
 * and a drogue/main was out — regardless of airspeed, q,
 * altitude or whether any burn ever happened, and killing
 * the undeployed canopy too (drogue out => mains also
 * destroyed, no envelope recovery possible). That is a
 * command shortcut, not physics, and contradicts
 * warn-and-allow.
 *
 * Fix: the retarget command only warns (canopyWarning,
 * surfaced in departureWarning) and carries the deployed
 * canopy over untouched. Canopy state then evolves in the
 * guidance solver (returnAerodynamicsInto, called every
 * controlled substep, 0.5 s canopy step cap): canopy drag
 * through beta = mass/CdA (reefed), destruction only at
 * the actual speed/q envelope crossing (drogue 180 m/s /
 * 12 kPa, main 80 m/s / 3.5 kPa — gates unchanged), and
 * only the deployed canopy dies. Two solver gaps closed
 * on the same path: (1) mains out now marks the drogue
 * spent, so a main destroyed by a burn cannot let the
 * already-used drogue magically redeploy (fake survival);
 * (2) a non-Earth atmosphere now drags on / can destroy a
 * deployed canopy instead of returning capsule beta
 * (drag-free, indestructible canopy at Mars), while
 * deployment sequencing stays Earth-gated. Vacuum loads
 * no canopy: phase preserved untouched.
 *
 * Owner preset exact throughout: capsule 12,519 kg, kit
 * 24,938 + 2,562 onboard = 27,500 kg fuel, dry 10,487 kg,
 * lunar shield, flown 37,987 kg. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';

const require = createRequire(import.meta.url);
const P = globalThis.UniversePhysics;
const Vehicles = require('../universe-vehicles.js');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const RE = P.bodies.earth[0], muE = P.bodies.earth[1];
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: muE, radius: RE };

function canopyState(phase, h = 5000, v = [-50, 0, 0]) {
  const s = P.start([RE + h, 0, 0], v);
  s.propulsion = { dryKg: 10487, fuelKg: 5000, ispS: 300,
    thrustN: 1600, spacecraft: 'crew-dragon' };
  P.beginEarthReturn(s, 1, 'lunar');
  const r = s.returnVehicle;
  r.massKg = 10000; r.phase = phase; r.phaseTime = 20;
  r.drogueRequested = true; r.mainRequested = true;
  return s;
}
const air = (over = {}) => ({ id: 'earth', h: 5000, speed: 50,
  q: 1000, relative: [-50, 0, 0], up: [1, 0, 0], ...over });

test('owner preset exact; canopy gates unchanged', () => {
  const plan = Vehicles.plan(24938, 12519, 'moon', 'lunar',
    'crew-dragon');
  assert.equal(plan.capsuleKg, 12519);
  assert.equal(plan.kitKg, 24938);
  assert.equal(plan.onboardKg, 2562);
  assert.equal(plan.fuelKg, 27500);
  assert.equal(plan.dryKg, 10487);
  assert.equal(plan.flownMassKg, 37987);
  const v = P.dragonVehicle;
  assert.equal(v.drogueCdA, 62);
  assert.equal(v.mainCdA, 3400);
  assert.equal(v.drogueMaxSpeedMps, 180);
  assert.equal(v.drogueMaxQM2, 12000);
  assert.equal(v.mainMaxSpeedMps, 80);
  assert.equal(v.mainMaxQM2, 3500);
});

test('app retarget click destroys nothing; it warns', () => {
  /* No instant-destroy shortcut anywhere in the app: the
   * destroyed flags are set only by solver physics. */
  assert.doesNotMatch(app, /canopy destroyed by departure burn/);
  assert.doesNotMatch(app, /drogueDestroyed=true/);
  assert.doesNotMatch(app, /mainDestroyed=true/);
  assert.match(app, /batch142 retarget under canopy/);
  assert.match(app, /canopyWarning='Retarget under deployed '/);
  assert.match(app, /warn-and-allow: the canopy stays out/);
  /* Warning is surfaced to the user, not just stored. */
  assert.match(app, /departureWarning=\(S\.flight\.physicalTransfer\.departureWarning\?[^;]*canopyWarning/);
});

test('deployed canopy drags and survives inside envelope', () => {
  let s = canopyState('drogue');
  let aero = P.returnAerodynamics(s, air({ speed: 100, q: 3000,
    relative: [-100, 0, 0] }), 0.5); /* above main cap: stays drogue */
  assert.equal(s.returnVehicle.phase, 'drogue');
  assert.ok(!s.returnVehicle.drogueDestroyed);
  assert.ok(!s.returnVehicle.mainDestroyed);
  assert.equal(aero.beta, 10000 / 62, 'drogue CdA drag');
  s = canopyState('main', 1500, [-7, 0, 0]);
  aero = P.returnAerodynamics(s,
    air({ h: 1500, speed: 7, q: 30, relative: [-7, 0, 0] }), 0.5);
  assert.equal(s.returnVehicle.phase, 'main');
  assert.equal(aero.beta, 10000 / 3400, 'main CdA drag');
  /* Vacuum loads no canopy: retarget in space is inert. */
  aero = P.returnAerodynamics(s, null, 60);
  assert.equal(s.returnVehicle.phase, 'main');
  assert.ok(!s.returnVehicle.mainDestroyed);
});

test('destruction only at actual envelope crossing, one canopy', () => {
  /* q-only crossing (speed inside cap) kills the drogue. */
  let s = canopyState('drogue');
  P.returnAerodynamics(s, air({ speed: 150, q: 13000,
    relative: [-150, 0, 0] }), 0.1);
  let r = s.returnVehicle;
  assert.equal(r.drogueDestroyed, true);
  assert.equal(r.phase, 'main'); /* deep-local-131 main-alone deploys, overload next step */
  assert.ok(!r.mainDestroyed, 'mains untouched by drogue loss');
  assert.equal(r.chuteStatus, 'armed', 'mains still available');
  assert.match(r.chuteFailure, /drogue canopy destroyed/);
  /* Mains alone then deploy in envelope — real recovery. */
  P.returnAerodynamics(s, air({ h: 1500, speed: 60, q: 2000,
    relative: [-60, 0, 0] }), 0.1);
  assert.equal(r.phase, 'main');
  /* Speed-only crossing (q inside cap) kills the main, and
   * the spent drogue does not redeploy afterwards. */
  s = canopyState('main', 1500, [-60, 0, 0]); r = s.returnVehicle;
  P.returnAerodynamics(s, air({ h: 1500, speed: 90, q: 1000,
    relative: [-90, 0, 0] }), 0.1);
  assert.equal(r.mainDestroyed, true);
  assert.equal(r.phase, 'capsule');
  assert.equal(r.drogueSpent, true);
  assert.equal(r.chuteStatus, 'failed');
  P.returnAerodynamics(s, air({ h: 1500, speed: 60, q: 2000,
    relative: [-60, 0, 0] }), 0.1);
  assert.equal(r.phase, 'capsule',
    'spent drogue never redeploys (no fake survival)');
});

test('burn under canopy: survives, then dies at crossing', () => {
  /* Integrated controlled steps: drogue out at 20 km doing
   * 100 m/s tangential, 12 m/s^2 burn along track. Drag
   * (beta 10000/62) fights the burn; the canopy must live
   * for seconds inside the envelope and be destroyed by
   * the solver only once speed crosses 180 m/s — not at
   * the retarget instant, and mains survive it. */
  const s = canopyState('drogue', 20000, [0, 100, 0]);
  const r = s.returnVehicle;
  let destroyedAt = null;
  for (let i = 0; i < 80 && destroyedAt === null; i++) {
    P.controlled(s, 0.5, [earth], [0, 12, 0]);
    if (s.elapsed <= 5) {
      assert.equal(r.phase, 'drogue',
        `canopy alive at t=${s.elapsed}s, ${s.air.speed} m/s`);
      assert.ok(s.air.speed < 180);
    }
    if (r.drogueDestroyed) destroyedAt = s.elapsed;
  }
  assert.ok(destroyedAt > 5,
    `destroyed by physics at t=${destroyedAt}s, not on command`);
  assert.equal(r.phase, 'capsule');
  assert.ok(!r.mainDestroyed);
  assert.match(r.chuteFailure, /cap 180 m\/s, 12 kPa/);
});

test('non-Earth atmosphere drags and can destroy canopy', () => {
  const s = canopyState('main', 1500, [-7, 0, 0]);
  const r = s.returnVehicle;
  let aero = P.returnAerodynamics(s,
    air({ id: 'mars', h: 10000, speed: 7, q: 1,
      relative: [-7, 0, 0] }), 0.5);
  assert.equal(r.phase, 'main');
  assert.equal(aero.beta, 10000 / 3400,
    'main drag applies at Mars, not capsule beta');
  aero = P.returnAerodynamics(s,
    air({ id: 'mars', h: 10000, speed: 200, q: 300,
      relative: [-200, 0, 0] }), 0.1);
  assert.equal(r.mainDestroyed, true);
  assert.equal(r.phase, 'capsule');
  /* Deployment sequencing stays Earth-gated. */
  const s2 = canopyState('capsule', 1500, [-60, 0, 0]);
  P.returnAerodynamics(s2,
    air({ id: 'mars', h: 1500, speed: 60, q: 100,
      relative: [-60, 0, 0] }), 0.1);
  assert.equal(s2.returnVehicle.phase, 'capsule');
});

test('nominal drogue-to-main descent unchanged', () => {
  const s = canopyState('capsule', 5000, [-100, 0, 0]);
  const r = s.returnVehicle;
  P.returnAerodynamics(s, air({ speed: 100, q: 3000,
    relative: [-100, 0, 0] }), 0.5);
  assert.equal(r.phase, 'drogue');
  r.phaseTime = 10;
  P.returnAerodynamics(s, air({ h: 1500, speed: 60, q: 2000,
    relative: [-60, 0, 0] }), 0.5);
  assert.equal(r.phase, 'main');
  assert.equal(r.drogueSpent, true);
  assert.ok(!r.drogueDestroyed && !r.mainDestroyed);
});
