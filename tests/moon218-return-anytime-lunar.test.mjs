import assert from 'node:assert/strict';
import { test } from 'node:test';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon218: Return-anytime from lunar orbit / arrival /
 * lunar-circularise, incl. first-side (Earth-facing /
 * leading-quadrant perilune) geometry. Pins:
 *  - returnPhaseFor maps every lunar phase to return-wait
 *    (the TEI path), never return-deorbit, never a no-op;
 *    re-press while returning preserves phase exactly.
 *  - Stepping after the press arms return-wait with its
 *    wait timers latched on every side of the Moon, and a
 *    re-press does not reset phase or timers.
 *  - Inbound first-side geometry runs the TEI window
 *    solver, arms return-tei-armed at a priced delta-v,
 *    then flies return-tei to return-coast.
 *  - Honest gaps, asserted as current behaviour (not
 *    weakened to fake success): hyperbolic arrival and a
 *    low circular orbit with only ~418 m/s available run
 *    the solver and wait in return-wait with no entry
 *    candidate (circular TEI needs ~1,136 m/s); they do
 *    not arm TEI and do not fall into Earth deorbit.
 * Synthetic circular Moon + fixed Earth, moon210 /
 * deep-local-89-b patterns. Deterministic, seconds. */

const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
const Re = P.bodies.earth[0], Rm = P.bodies.moon[0];
const D = 384400e3, rate = Math.sqrt(muE / D ** 3);
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: muE, radius: Re, pole: [0, 0, 1] };
const target = { p: [Re + 400e3, 0, 0],
  v: [0, Math.sqrt(muE / (Re + 400e3)), 0] };
function moonState(t) {
  const a = rate * t;
  return { id: 'moon',
    p: [D * Math.cos(a), D * Math.sin(a), 0],
    v: [-D * rate * Math.sin(a), D * rate * Math.cos(a), 0],
    mu: muM, radius: Rm };
}
/* Capture ellipse: perilune 1,000 km alt, apolune
 * 20,000 km alt, prograde with the Moon. thetaDeg is the
 * perilune direction from the Earth->Moon line (+x):
 * 0 far side, 90 leading, 180 near (first/Earth-facing)
 * side, 270 trailing. nuDeg is true anomaly from
 * perilune (negative inbound, positive outbound). */
const rp = Rm + 1000e3, ra = Rm + 20000e3;
const aSma = (rp + ra) / 2, ecc = (ra - rp) / (ra + rp);
const hM = Math.sqrt(muM * aSma * (1 - ecc * ecc));
function captureShip(thetaDeg, nuDeg, phase, fuelKg = 1600) {
  const th = thetaDeg * Math.PI / 180;
  const nu = nuDeg * Math.PI / 180;
  const u = [Math.cos(th), Math.sin(th)], w = [-u[1], u[0]];
  const r = aSma * (1 - ecc * ecc) / (1 + ecc * Math.cos(nu));
  const rel = [r * (Math.cos(nu) * u[0] + Math.sin(nu) * w[0]),
    r * (Math.cos(nu) * u[1] + Math.sin(nu) * w[1]), 0];
  const vr = muM / hM * ecc * Math.sin(nu), vt = hM / r;
  const er = [Math.cos(nu) * u[0] + Math.sin(nu) * w[0],
    Math.cos(nu) * u[1] + Math.sin(nu) * w[1], 0];
  const et = [-Math.sin(nu) * u[0] + Math.cos(nu) * w[0],
    -Math.sin(nu) * u[1] + Math.cos(nu) * w[1], 0];
  const m = moonState(0);
  const s = P.start(
    [m.p[0] + rel[0], m.p[1] + rel[1], 0],
    [m.v[0] + vr * er[0] + vt * et[0],
     m.v[1] + vr * er[1] + vt * et[1], 0]);
  s.propulsion = { dryKg: 10487, fuelKg, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: phase };
  return s;
}
/* Mirror the app Return press: latch returnToEarth and
 * arm through returnPhaseFor(current phase, destination). */
function pressReturn(s) {
  s.propulsion.returnToEarth = true;
  s.propulsion.guidancePhase = P.returnPhaseFor(
    s.propulsion.guidancePhase, s.propulsion.destinationId);
  return s.propulsion.guidancePhase;
}
function stepN(s, n, dt = 10) {
  for (let i = 0; i < n; i++)
    P.step(s, dt, target, [earth, moonState(s.elapsed || 0)],
      P.G0, 30000);
  return s.propulsion;
}
function timerSnapshot(pr) {
  return { phase: pr.guidancePhase,
    waitSince: pr._retWaitSince, firstWait: pr._retFirstWait,
    checkAt: pr._retCheckAt, teiDv: pr._teiDv };
}

test('moon218 returnPhaseFor: lunar phases arm TEI wait, re-press preserves', () => {
  const f = P.returnPhaseFor;
  for (const phase of ['lunar-orbit', 'arrival',
      'lunar-circularise']) {
    assert.equal(f(phase, 'moon'), 'return-wait', phase);
    assert.notEqual(f(phase, 'moon'), 'return-deorbit', phase);
  }
  for (const phase of ['return-wait', 'return-tei-armed',
      'return-tei', 'return-coast', 'return-correction',
      'return-transfer', 'earth-entry'])
    assert.equal(f(phase, 'moon'), phase,
      `re-press must not reset ${phase}`);
});

test('moon218 return arms on every lunar side, re-press keeps timers', () => {
  /* Outbound past perilune (nu +60): the window solver
   * has not run yet, so arming must still latch
   * return-wait + timers — waiting armed, not a no-op
   * and not an immediate wasteful burn. */
  const sides = [[0, 'lunar-orbit'], [90, 'arrival'],
    [180, 'lunar-circularise'], [270, 'lunar-orbit']];
  for (const [theta, phase] of sides) {
    const s = captureShip(theta, 60, phase);
    assert.equal(pressReturn(s), 'return-wait',
      `theta ${theta} ${phase}`);
    const pr = stepN(s, 3);
    assert.equal(pr.returnToEarth, true);
    assert.equal(pr.guidancePhase, 'return-wait',
      `theta ${theta} stays armed`);
    assert.equal(pr._retWaitSince, 0, `theta ${theta} wait timer`);
    assert.equal(pr._retFirstWait, 0, `theta ${theta} first timer`);
    assert.equal(pr.usedDeltaVMps, 0,
      `theta ${theta} no burn while waiting outbound`);
    const before = timerSnapshot(pr);
    assert.equal(pressReturn(s), 'return-wait', 're-press');
    stepN(s, 3);
    assert.deepEqual(timerSnapshot(pr), before,
      `theta ${theta} re-press preserves phase/timers`);
  }
});

test('moon218 first-side inbound: solver arms TEI, burn to coast', () => {
  /* Perilune 140 deg from the Earth->Moon line (near /
   * leading quadrant, the first side geometry), inbound
   * at nu -60, pressed from arrival. Current behaviour:
   * TEI arms within a few steps at ~285 m/s, gamma
   * ~-4.7 deg, then the finite burn flies to coast. */
  const s = captureShip(140, -60, 'arrival');
  const fuel0 = s.propulsion.fuelKg;
  assert.equal(pressReturn(s), 'return-wait');
  let pr = stepN(s, 3);
  assert.equal(pr.guidancePhase, 'return-tei-armed',
    `armed, diag ${JSON.stringify(pr._retDiag)}`);
  assert.ok(pr._retDiag && pr._retDiag.candidates >= 24,
    `solver candidates ${pr._retDiag?.candidates}`);
  assert.ok(pr._retBest, 'entry candidate priced');
  assert.ok(pr._retBest.dv > 240 && pr._retBest.dv < 340,
    `TEI dv ${Math.round(pr._retBest.dv)}`);
  assert.ok(pr._retBest.gammaDeg > -6 &&
    pr._retBest.gammaDeg < -3.5,
    `entry gamma ${pr._retBest.gammaDeg.toFixed(2)}`);
  assert.ok(Math.abs(pr._teiDv - pr._retBest.dv) < 1,
    'armed dv is the priced candidate');
  assert.ok(pr._retDiag.availDv > pr._teiDv,
    'armed dv is affordable with reserve left');
  const before = timerSnapshot(pr);
  assert.equal(pressReturn(s), 'return-tei-armed', 're-press');
  assert.deepEqual(timerSnapshot(pr), before,
    're-press preserves armed phase/timers/dv');
  const phases = [pr.guidancePhase];
  for (let t = 0; t < 2 * 3600 &&
      pr.guidancePhase !== 'return-coast'; t += 10) {
    pr = stepN(s, 1);
    if (phases[phases.length - 1] !== pr.guidancePhase)
      phases.push(pr.guidancePhase);
  }
  assert.ok(phases.includes('return-tei'),
    `TEI burn flown: ${phases.join('>')}`);
  assert.equal(pr.guidancePhase, 'return-coast',
    `coast after TEI: ${phases.join('>')}`);
  assert.ok(Math.abs(pr.usedDeltaVMps - pr._teiDv) < 2,
    `flown ${pr.usedDeltaVMps.toFixed(1)} of ` +
    `${pr._teiDv.toFixed(1)} m/s`);
  assert.ok(pr.fuelKg < fuel0 && pr.fuelKg > 0,
    `fuel ${Math.round(fuel0)} -> ${Math.round(pr.fuelKg)} kg`);
});

test('moon218 arrival hyperbolic / low circular: solver waits, no fake arm', () => {
  /* Hyperbolic arrival inbound on the near side: return
   * arms the TEI wait and the solver prices candidates,
   * but no entry candidate exists yet — honest wait. */
  const m = moonState(0);
  let s = P.start([m.p[0] - 5e6, 0, 0],
    [m.v[0] + 700, m.v[1] - 900, 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 1600, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'arrival' };
  assert.equal(pressReturn(s), 'return-wait');
  let pr = stepN(s, 3);
  assert.equal(pr.guidancePhase, 'return-wait');
  assert.ok(pr._retDiag && pr._retDiag.candidates >= 24,
    `arrival solver candidates ${pr._retDiag?.candidates}`);
  assert.equal(pr._retBest, null,
    'no entry candidate priced yet (gap, not faked)');
  assert.equal(pr._retWaitSince, 0);
  const before = timerSnapshot(pr);
  pressReturn(s);
  stepN(s, 3);
  assert.deepEqual(timerSnapshot(pr), before,
    'arrival re-press preserves phase/timers');

  /* Low circular lunar orbit, ~418 m/s available: TEI
   * from 100 km needs far more, so return waits armed
   * with solver diagnostics instead of deorbiting or
   * pretending to arm. */
  const r = Rm + 100e3, vc = Math.sqrt(muM / r);
  s = P.start([m.p[0] - r, 0, 0], [m.v[0], m.v[1] - vc, 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 1600, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'lunar-circularise' };
  assert.equal(pressReturn(s), 'return-wait');
  pr = stepN(s, 3);
  assert.equal(pr.guidancePhase, 'return-wait');
  assert.ok(pr._retDiag && pr._retDiag.availDv < 500,
    `avail ${Math.round(pr._retDiag?.availDv)} m/s`);
  assert.equal(pr._retBest, null,
    'circular TEI unaffordable at this fuel (gap, not faked)');
  assert.equal(pr._retWaitSince, 0);
  assert.equal(pr.usedDeltaVMps, 0, 'no deorbit burn at the Moon');
});
