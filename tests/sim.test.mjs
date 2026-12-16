import test from 'node:test';
import assert from 'node:assert/strict';
import Sim from '../universe-sim.js';

const E = Sim.BODIES.earth, SUN = Sim.BODIES.sun, MARS = Sim.BODIES.mars;
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg || ''} ${actual} !~= ${expected} (tol ${tol})`);

test('Earth surface escape velocity is 11.186 km/s', () => {
  near(Sim.escapeVelocity(E.mu, E.radius) / 1000, 11.186, 0.01);
  near(Sim.surfaceGravity('earth'), 9.82, 0.05);
  near(Sim.surfaceGravity('moon'), 1.625, 0.01);
});

test('LEO at 420 km: period ~92.8 min, circular speed ~7.66 km/s', () => {
  const a = E.radius + 420000;
  near(Sim.orbitalPeriod(E.mu, a) / 60, 92.8, 0.2);
  near(Sim.circularVelocity(E.mu, a) / 1000, 7.66, 0.02);
});

test('orbital elements recover a circular inclined orbit', () => {
  const a = E.radius + 420000, i = 51.6 * Sim.DEG, vc = Sim.circularVelocity(E.mu, a);
  const el = Sim.orbitalElements([a, 0, 0], [0, vc * Math.cos(i), vc * Math.sin(i)], E.mu, E.radius);
  near(el.a, a, 1); assert.ok(el.e < 1e-9);
  near(el.inclination / Sim.DEG, 51.6, 1e-6);
  near(el.period / 60, 92.8, 0.2);
  near(el.apoapsisAltitude, 420000, 1); near(el.periapsisAltitude, 420000, 1);
  assert.equal(el.bound, true);
});

test('Hohmann Earth->Mars (heliocentric): ~5.59 km/s, ~259 days', () => {
  const h = Sim.hohmannTransfer(SUN.mu, Sim.AU, 1.523679 * Sim.AU);
  near(h.totalDeltaV / 1000, 5.59, 0.05);
  near(h.dv1 / 1000, 2.94, 0.03); near(h.dv2 / 1000, 2.65, 0.03);
  near(h.transferTime / 86400, 258.9, 1);
});

test('Hohmann LEO->GEO total ~3.86 km/s (no plane change)', () => {
  const h = Sim.hohmannTransfer(E.mu, E.radius + 400000, 42164000);
  near(h.totalDeltaV / 1000, 3.86, 0.03);
});

test('launch window Earth->Mars: phase ~44.3 deg, synodic ~780 days', () => {
  const w = Sim.launchWindow(SUN.mu, Sim.AU, 1.523679 * Sim.AU);
  near(w.phaseAngle / Sim.DEG, 44.3, 0.5);
  near(w.synodicPeriod / 86400, 780, 5);
});

test('plane change: 1 degree at LEO speed costs ~134 m/s', () => {
  near(Sim.planeChangeDeltaV(7660, Sim.DEG), 133.7, 1);
  near(Sim.planeChangeDeltaV(7660, Math.PI), 15320, 1); // full reversal
});

test('maneuver node: prograde burn raises apoapsis, radial/normal frame sane', () => {
  const a = E.radius + 400000, vc = Sim.circularVelocity(E.mu, a);
  const state = { position: [a, 0, 0], velocity: [0, vc, 0] };
  const burned = Sim.applyManeuverNode(state, { prograde: 100 });
  const el = Sim.orbitalElements(burned.position, burned.velocity, E.mu, E.radius);
  assert.ok(el.apoapsisAltitude > 500000, `apo ${el.apoapsisAltitude}`);
  near(el.periapsisAltitude, 400000, 2000);
  assert.deepEqual(state.velocity, [0, vc, 0]); // input not mutated
  const radial = Sim.applyManeuverNode(state, { radial: 50 });
  assert.ok(radial.velocity[0] > 49); // radial-out is +x here
  const normal = Sim.applyManeuverNode(state, { normal: 50 });
  assert.ok(normal.velocity[2] > 49);
});

test('propagation: quarter period rotates a circular orbit 90 degrees', () => {
  const a = E.radius + 420000, vc = Sim.circularVelocity(E.mu, a);
  const T = Sim.orbitalPeriod(E.mu, a);
  const out = Sim.propagate({ position: [a, 0, 0], velocity: [0, vc, 0] }, E.mu, T / 4, 5);
  near(out.position[0], 0, 2000); near(out.position[1], a, 2000);
  near(Sim.vNorm(out.velocity), vc, 1);
  const pts = Sim.predictTrajectory({ position: [a, 0, 0], velocity: [0, vc, 0] }, E.mu, T, 36, { dt: 10 });
  assert.ok(pts.length >= 30);
  near(Sim.vNorm(pts[pts.length - 1].position), a, 5000);
});

test('J2: equatorial perturbation pulls inward; ISS nodal regression ~-5 deg/day', () => {
  const r = E.radius + 400000;
  const aj2 = Sim.j2Accel([r, 0, 0], E.mu, E.radius, E.j2);
  assert.ok(aj2[0] < 0 && Math.abs(aj2[0]) > 0.005 && Math.abs(aj2[0]) < 0.02, `aj2 ${aj2[0]}`);
  const rate = Sim.j2NodalRegression('earth', E.radius + 420000, 0, 51.6 * Sim.DEG);
  near(rate / Sim.DEG * 86400, -5.0, 0.5);
});

test('Moon jump: same takeoff speed goes ~6x higher than on Earth', () => {
  const moon = Sim.ballisticJump('moon', 3), earth = Sim.ballisticJump('earth', 3);
  near(moon.height, 2.77, 0.05);
  near(moon.height / earth.height, 6.04, 0.1);
  near(moon.hangTime, 3.69, 0.05);
});

test('relativity: gamma at 0.99c, Doppler, aberration, time dilation', () => {
  near(Sim.gamma(0.99 * Sim.C), 7.0888, 0.001);
  near(Sim.gammaFromBeta(0.6), 1.25, 1e-12);
  near(Sim.dopplerRatio(0.6 * Sim.C, true), 2, 1e-12);
  near(Sim.dopplerRatio(0.6 * Sim.C, false), 0.5, 1e-12);
  near(Sim.properTime(100, 0.6 * Sim.C), 80, 1e-9);
  near(Sim.contractedLength(100, 0.6 * Sim.C), 80, 1e-9);
  const ab = Sim.aberratedDirection(0.6, [0, 1, 0]);
  near(ab[0], -0.6, 1e-12); near(ab[1], 0.8, 1e-12);
  assert.throws(() => Sim.gamma(Sim.C));
});

test('fixed stepper is frame-rate independent', () => {
  let stepsA = 0, stepsB = 0;
  const a = Sim.createFixedStepper({ dt: 1 / 120, onStep: () => stepsA++ });
  const b = Sim.createFixedStepper({ dt: 1 / 120, onStep: () => stepsB++ });
  for (let i = 0; i < 120; i++) a.advance(1 / 60);   // 2 s at 60 fps
  for (let i = 0; i < 60; i++) b.advance(1 / 30);    // 2 s at 30 fps
  assert.equal(stepsA, 240); assert.equal(stepsB, 240);
  near(a.simTime, 2, 1e-9);
  const capped = Sim.createFixedStepper({ dt: 0.01, maxSteps: 5, onStep: () => {} });
  const res = capped.advance(10);
  assert.equal(res.steps, 5); assert.ok(res.dropped > 9);
});

test('rigid body: thrust accelerates, propellant burns at T/(Isp g0)', () => {
  const body = Sim.createRigidBody({ dryMass: 1000, propellantMass: 500 });
  Sim.stepRigidBody(body, 1, { thrustForceBody: [10000, 0, 0], isp: 300 });
  near(body.propellantMass, 500 - 10000 / (300 * Sim.G0), 0.01);
  assert.ok(body.velocity[0] > 6 && body.velocity[0] < 7, `v ${body.velocity[0]}`);
  near(body.mass, body.dryMass + body.propellantMass, 1e-9);
  // Empty tanks produce no thrust.
  const dry = Sim.createRigidBody({ dryMass: 1000, propellantMass: 0 });
  Sim.stepRigidBody(dry, 1, { thrustForceBody: [10000, 0, 0], isp: 300 });
  assert.equal(dry.velocity[0], 0);
});

test('rigid body: torque spins it up, quaternion stays unit, CG offset torques', () => {
  const body = Sim.createRigidBody({ dryMass: 120, size: [2, 2, 2] });
  for (let i = 0; i < 100; i++) Sim.stepRigidBody(body, 0.01, { torqueBody: [0, 0, 40] });
  assert.ok(body.angularVelocity[2] > 0.4);
  near(Math.hypot(...body.quaternion), 1, 1e-12);
  assert.ok(Math.abs(body.quaternion[2]) > 0.05); // actually rotated
  const cgT = Sim.cgOffsetTorque([1000, 0, 0], [0, 0.5, 0]);
  near(cgT[0], 0, 1e-12); near(cgT[1], 0, 1e-12); near(cgT[2], 500, 1e-12);
  const thT = Sim.thrusterTorque([0, 1, 0], [0, 0, 100], [0, 0, 0]);
  near(thT[0], 100, 1e-12); near(thT[1], 0, 1e-12); near(thT[2], 0, 1e-12);
});

test('RCS torque clamps to authority; TVC gimbal produces steering torque', () => {
  const r = Sim.rcsTorque([100, -5, 3], 50);
  assert.deepEqual(r.torque, [50, -5, 3]); assert.equal(r.saturated, true);
  const tvc = Sim.thrustVectorControl({
    thrust: 10000, gimbalPitch: 5 * Sim.DEG,
    enginePositionBody: [-2, 0, 0], cgOffset: [0, 0, 0]
  });
  assert.ok(tvc.forceBody[2] < 0);          // pitched thrust tilts down
  assert.ok(tvc.torqueBody[1] < 0);         // and torques about Y
  near(Sim.vNorm(tvc.forceBody), 10000, 1e-6);
  const straight = Sim.thrustVectorControl({ thrust: 10000, enginePositionBody: [-2, 0, 0] });
  near(Sim.vNorm(straight.torqueBody), 0, 1e-9); // thrust through CG: no torque
});

test('rocket equation and propellant bookkeeping', () => {
  near(Sim.rocketDeltaV(300, 1500, 1000), 1193, 2);
  near(Sim.propellantForDeltaV(300, 1500, Sim.rocketDeltaV(300, 1500, 1000)), 500, 1e-6);
  near(Sim.propellantFlowRate(10000, 300), 3.399, 0.001);
});

test('aerodynamics: US76 density (same air as capsule), drag opposes motion, lift at alpha', () => {
  near(Sim.airDensity('earth', 0), 1.225, 1e-12);
  near(Sim.airDensity('earth', 8500), 0.48665882152051126, 1e-12); /* US76 log-interpolated */
  near(Sim.airPressureRatio('earth', 10000), .2615, 1e-9); /* US76 pressure, not density ratio */
  assert.equal(Sim.airDensity('moon', 0), 0);
  const aero = Sim.aeroForces({
    body: 'earth', altitude: 0, velocityBody: [100, 0, -10],
    referenceArea: 10, cd0: 0.3, clAlpha: 4
  });
  assert.ok(aero.alpha > 0 && aero.lift > 0 && aero.drag > 0);
  assert.ok(aero.forceBody[0] < 0); // drag decelerates
  near(aero.dynamicPressure, 0.5 * 1.225 * 10100, 1);
  const vacuum = Sim.aeroForces({ body: 'moon', altitude: 0, velocityBody: [100, 0, 0], cd0: 1 });
  assert.deepEqual(vacuum.forceBody, [0, 0, 0]);
});

test('orbital decay: lower orbit decays faster, lifetime finite at 400 km', () => {
  const opts = { body: 'earth', cd: 2.2, area: 10, mass: 1000 };
  const low = Sim.orbitalDecayEstimate({ ...opts, altitude: 300000 });
  const high = Sim.orbitalDecayEstimate({ ...opts, altitude: 400000 });
  assert.ok(low.decayRate < high.decayRate && high.decayRate < 0);
  assert.ok(Number.isFinite(high.lifetimeSeconds) && high.lifetimeSeconds > 0);
  assert.ok(low.lifetimeSeconds < high.lifetimeSeconds);
});

test('aerobraking pass removes energy and lowers apoapsis', () => {
  const pass = Sim.aerobrakingPass({
    body: 'earth', periapsisAltitude: 150000, apoapsisAltitude: 1000000,
    cd: 2.2, area: 10, mass: 1000
  });
  assert.ok(pass.deltaVPerPass > 0);
  assert.ok(pass.apoapsisAltitudeAfter < 1000000);
  const thinner = Sim.aerobrakingPass({
    body: 'earth', periapsisAltitude: 250000, apoapsisAltitude: 1000000,
    cd: 2.2, area: 10, mass: 1000
  });
  assert.ok(thinner.deltaVPerPass < pass.deltaVPerPass);
});

test('Clohessy-Wiltshire: cross-track oscillates, radial offset drifts', () => {
  const n = Sim.meanMotion(E.mu, E.radius + 420000), T = 2 * Math.PI / n;
  const cross = Sim.cwRelativeMotion({ position: [0, 0, 100], velocity: [0, 0, 0] }, n, T);
  near(cross.position[2], 100, 1e-6); // full period returns
  const quarter = Sim.cwRelativeMotion({ position: [0, 0, 100], velocity: [0, 0, 0] }, n, T / 4);
  near(quarter.position[2], 0, 1e-6);
  const drift = Sim.cwRelativeMotion({ position: [100, 0, 0], velocity: [0, 0, 0] }, n, T);
  near(drift.position[1], Sim.cwDriftPerOrbit(100), 1e-6); // -12 pi * 100 m per orbit
  near(drift.position[0], 100, 1e-6);
});

test('Lagrange distances: Sun-Earth Hill radius ~1.5 million km', () => {
  const l = Sim.lagrangeDistances(SUN.mu, E.mu, Sim.AU);
  near(l.hillRadius / 1000, 1.496e6, 0.02e6);
  assert.equal(l.l4FromSecondary, Sim.AU);
});

test('gravity assist: Jupiter flyby turn angle and max delta-v', () => {
  const ga = Sim.gravityAssist(Sim.BODIES.jupiter.mu, 10 * Sim.BODIES.jupiter.radius, 10000);
  near(ga.turnAngle / Sim.DEG, 80, 3);
  near(ga.maxDeltaV / 1000, 12.9, 0.5);
  assert.ok(ga.periapsisVelocity > 10000);
  // Faster flyby bends less.
  const fast = Sim.gravityAssist(Sim.BODIES.jupiter.mu, 10 * Sim.BODIES.jupiter.radius, 30000);
  assert.ok(fast.turnAngle < ga.turnAngle);
});

test('gravity by body and altitude follows inverse square', () => {
  near(Sim.gravityAtAltitude('earth', E.radius) / Sim.surfaceGravity('earth'), 0.25, 1e-12);
  near(Sim.gravityAtAltitude('mars', 0), 3.71, 0.02);
  const a = Sim.gravityAccelWithJ2([E.radius + 400000, 0, 0], 'earth');
  assert.ok(a[0] < -8.6 && a[0] > -8.8, `a ${a[0]}`);
});
