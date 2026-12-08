import test from 'node:test';
import assert from 'node:assert/strict';
import Sim from '../universe-sim.js';
import Retarget from '../universe-retarget.js';

const { createShipBudget, planRetarget, executeRetarget } = Retarget;
const MU_SUN = Sim.BODIES.sun.mu;
const AU = 149597870700;

function circularState(r, inclinationDeg) {
  const v = Sim.circularVelocity(MU_SUN, r);
  const inc = (inclinationDeg || 0) * Math.PI / 180;
  // Circular orbit in a plane inclined by inc about the X axis.
  return {
    position: [r, 0, 0],
    velocity: [0, v * Math.cos(inc), v * Math.sin(inc)]
  };
}

test('ship budget: rocket-equation total, spend, remaining, overdraft never throws', () => {
  const b = createShipBudget();
  // Isp 4500 s, wet 60000 kg, dry 20000 kg -> 4500*9.80665*ln(3).
  const expected = 4500 * 9.80665 * Math.log(3);
  assert.ok(Math.abs(b.totalDeltaVMps - expected) < 1,
    `budget ${b.totalDeltaVMps} vs ${expected}`);
  assert.ok(Math.abs(expected - 48500) < 500, `budget ~48.5 km/s, got ${expected / 1000} km/s`);
  assert.equal(b.remainingMps, b.totalDeltaVMps);
  assert.equal(b.spentMps, 0);
  b.spend(10000);
  assert.equal(b.remainingMps, b.totalDeltaVMps - 10000);
  assert.equal(b.spentMps, 10000);
  assert.equal(b.overdrawnMps, 0);
  // Overdraft: spending more than remains does not throw, it records.
  b.spend(b.remainingMps + 5000);
  assert.ok(b.remainingMps < 0, `remaining ${b.remainingMps}`);
  assert.equal(b.overdrawnMps, 5000);
  assert.ok(b.spentMps > b.totalDeltaVMps);
  b.reset();
  assert.equal(b.remainingMps, b.totalDeltaVMps);
  assert.equal(b.overdrawnMps, 0);
});

test('plane change formula: 10 deg at 30 km/s', () => {
  const dv = Sim.planeChangeDeltaV(30000, 10 * Math.PI / 180);
  // 2 * 30000 * sin(5 deg) = 5229 m/s.
  assert.ok(Math.abs(dv - 5229) < 5, `plane change ${dv}`);
});

test('Hohmann Earth to Mars computes ~5.6 km/s and the propagated arrival radius matches', () => {
  const from = circularState(AU, 0);
  const to = circularState(1.524 * AU, 0);
  const budget = createShipBudget();
  const plan = planRetarget(MU_SUN, from, to, budget);
  // Reference: dv1 ~2941 m/s, dv2 ~2676 m/s, total ~5.6 km/s.
  assert.ok(Math.abs(plan.dv1Mps - 2941) < 30, `dv1 ${plan.dv1Mps}`);
  assert.ok(Math.abs(plan.dv2Mps - 2676) < 30, `dv2 ${plan.dv2Mps}`);
  assert.ok(Math.abs(plan.totalDeltaVMps - 5617) < 60,
    `total ${plan.totalDeltaVMps}`);
  assert.ok(plan.planeChangeMps < 1, `coplanar plane change ${plan.planeChangeMps}`);
  assert.equal(plan.affordable, true);
  assert.equal(plan.warning, null);
  // Transfer time ~259 days.
  assert.ok(Math.abs(plan.transferTimeS - 259 * 86400) < 3 * 86400,
    `transfer ${plan.transferTimeS / 86400} days`);
  // Propagation after the departure burn arrives at Mars' radius.
  assert.ok(plan.verified, `arrival error ${plan.arrivalRadiusError}`);
  assert.ok(plan.arrivalRadiusError < 0.01,
    `arrival radius error ${plan.arrivalRadiusError}`);
});

test('inclined target adds a plane change charged at departure', () => {
  const from = circularState(AU, 0);
  const to = circularState(1.524 * AU, 10);
  const budget = createShipBudget();
  const plan = planRetarget(MU_SUN, from, to, budget);
  assert.ok(Math.abs(plan.planeChangeDeg - 10) < 0.01,
    `plane change ${plan.planeChangeDeg} deg`);
  // 2 * 29.78 km/s * sin(5 deg) ~ 5.19 km/s.
  assert.ok(plan.planeChangeMps > 4000 && plan.planeChangeMps < 6000,
    `plane dv ${plan.planeChangeMps}`);
  assert.ok(plan.totalDeltaVMps > plan.dv1Mps + plan.dv2Mps,
    'plane change included in the total');
  assert.equal(plan.affordable, true);
});

test('same-orbit retarget costs ~0 delta-v', () => {
  const from = circularState(AU, 0);
  const to = circularState(AU, 0);
  const plan = planRetarget(MU_SUN, from, to, createShipBudget());
  assert.ok(plan.totalDeltaVMps < 1, `total ${plan.totalDeltaVMps}`);
  assert.equal(plan.affordable, true);
});

test('affordable retarget executes the burn and spends the budget', () => {
  const from = circularState(AU, 0);
  const to = circularState(1.524 * AU, 0);
  const budget = createShipBudget();
  const plan = planRetarget(MU_SUN, from, to, budget);
  const ship = { position: from.position.slice(), velocity: from.velocity.slice() };
  const before = Sim.vNorm(ship.velocity);
  const result = executeRetarget(ship, plan, budget);
  // Velocity changed by the departure burn magnitude.
  const after = Sim.vNorm(ship.velocity);
  assert.ok(Math.abs((after - before) - plan.dv1Mps) < 5,
    `speed change ${after - before} vs dv1 ${plan.dv1Mps}`);
  assert.ok(Math.abs(result.appliedDeltaVMps - Math.abs(plan.dv1Mps)) < 5,
    `applied ${result.appliedDeltaVMps}`);
  // Full maneuver cost spent (departure + arrival + plane change).
  assert.ok(Math.abs(budget.remainingMps - (budget.totalDeltaVMps - plan.totalDeltaVMps)) < 1,
    `remaining ${budget.remainingMps}`);
  assert.equal(budget.overdrawnMps, 0);
  assert.equal(result.warning, null);
});

test('unaffordable retarget warns and still executes the burn (overdraft, never refusal)', () => {
  const from = circularState(AU, 0);
  const to = circularState(1.524 * AU, 10);
  // A nearly-empty budget: only 1 km/s remains.
  const budget = createShipBudget();
  budget.spend(budget.totalDeltaVMps - 1000);
  assert.equal(budget.remainingMps, 1000);
  const plan = planRetarget(MU_SUN, from, to, budget);
  assert.equal(plan.affordable, false);
  assert.ok(plan.warning && plan.warning.includes('overdraw'),
    `warning: ${plan.warning}`);
  assert.ok(plan.shortfallMps > 0, `shortfall ${plan.shortfallMps}`);
  const ship = { position: from.position.slice(), velocity: from.velocity.slice() };
  const before = ship.velocity.slice();
  const result = executeRetarget(ship, plan, budget);
  // The burn still happened: the velocity vector changed by the
  // departure node (prograde Hohmann burn + normal plane change).
  // The speed change alone is not dv1 — the normal component also
  // raises the speed — so compare the vector change magnitude.
  const dvVec = Sim.vSub(ship.velocity, before);
  const nodeMag = Math.hypot(plan.dv1Mps, plan.planeChangeMps);
  assert.ok(Math.abs(Sim.vNorm(dvVec) - nodeMag) < 5,
    `applied |dv| ${Sim.vNorm(dvVec)} vs node ${nodeMag}`);
  assert.ok(Math.abs(result.appliedDeltaVMps - nodeMag) < 5,
    `applied ${result.appliedDeltaVMps} vs node ${nodeMag}`);
  assert.ok(budget.overdrawnMps > 0, `overdrawn ${budget.overdrawnMps}`);
  assert.ok(Math.abs(budget.overdrawnMps - plan.shortfallMps) < 1,
    `overdrawn ${budget.overdrawnMps} vs shortfall ${plan.shortfallMps}`);
  assert.ok(result.warning && result.warning.includes('overdraw'));
});

test('execute works on a physics-style {p, v} state', () => {
  const from = circularState(AU, 0);
  const to = circularState(1.524 * AU, 0);
  const budget = createShipBudget();
  const plan = planRetarget(MU_SUN, from, to, budget);
  const ship = { p: from.position.slice(), v: from.velocity.slice() };
  const result = executeRetarget(ship, plan, budget);
  assert.ok(result.appliedDeltaVMps > 0);
  assert.ok(Math.abs(Sim.vNorm(ship.v) - (Sim.vNorm(from.velocity) + plan.dv1Mps)) < 5);
});
