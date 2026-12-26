import assert from 'node:assert/strict';
import { test } from 'node:test';
import Falcon from '../universe-falcon.js';
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* owner201 iPhone: F9 Earth dragonMass12543 reserve15t ended
 * dragon-coast peri60 apo2096 seco=false, parking guidance
 * usedDv0 fuel2586, then earth-entry. Harness route inserts
 * cleanly; the runaway class (apoapsis overshoot while
 * periapsis lags, S2 burns dry, element window never re-opens)
 * and the parking gate that made rescue unreachable are the
 * faults fixed here. */

test('owner201 F9 Earth 12543/15t inserts, Heavy TLI preset retained', () => {
  const m = Falcon.createMission({ vehicle: 'falcon9',
    dragonMassKg: 12543, dragonFuelKg: 2586, dragonOnboardKg: 2562,
    dragonKitKg: 24, stage1ReserveKg: 15000, targetAltitudeM: 200000,
    targetInclinationDeg: 28.6084 });
  let s; for (let i = 0; i < 12000 && !m.done; i++) {
    s = m.step(0.1); if (s.phase === 'dragon-coast') break;
  }
  assert.equal(s.seco.success, true);
  assert.ok(Math.round(s.orbit.periapsisAltitude / 1000) >= 170,
    'peri ' + Math.round(s.orbit.periapsisAltitude / 1000));
  assert.ok(Math.round(s.orbit.apoapsisAltitude / 1000) <= 210);

  const h = Falcon.createMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 14732, dragonFuelKg: 4245, dragonOnboardKg: 2562,
    dragonKitKg: 1683, stage1ReserveKg: 18000,
    targetAltitudeM: 200000, retainUpperStage: true });
  for (let i = 0; i < 12000 && !h.done; i++) {
    s = h.step(0.1);
    if (s.phase === 'orbit' && s.t > (s.seco?.timeS || 0) + 30) break;
  }
  assert.equal(s.seco.success, true);
  assert.equal(s.upperStageRetained, true);
  assert.ok(s.propellant.stage2Kg > 24000,
    'S2 residual ' + Math.round(s.propellant.stage2Kg));
});

test('owner201 apoapsis-overshoot cutoff: no burn-dry runaway', () => {
  // Low target: apoapsis overshoots the window while periapsis
  // lags; old law burned S2 dry into 106 x 4,447 km.
  const m = Falcon.createMission({ vehicle: 'falcon9',
    dragonMassKg: 12543, dragonFuelKg: 2586, dragonOnboardKg: 2562,
    dragonKitKg: 24, stage1ReserveKg: 15000, targetAltitudeM: 100000 });
  let s; for (let i = 0; i < 12000 && !m.done; i++) {
    s = m.step(0.1); if (s.phase === 'dragon-coast') break;
  }
  assert.equal(s.phase, 'dragon-coast');
  assert.equal(s.seco.success, false);
  assert.match(s.seco.failureReason, /overshoot cutoff/);
  assert.ok(s.propellant.stage2Kg > 1000,
    'S2 not burned dry: ' + Math.round(s.propellant.stage2Kg));
  assert.ok(s.orbit.apoapsisAltitude < 1000000,
    'apo bounded ' + Math.round(s.orbit.apoapsisAltitude / 1000));
  assert.ok(s.orbit.periapsisAltitude > 0);
});

test('owner201 parking maintenance rescues 60x2096 eccentric orbit', () => {
  const mu = P.bodies.earth[1], R = P.bodies.earth[0];
  const rp = R + 60000, ra = R + 2096000, a = (rp + ra) / 2;
  const vApo = Math.sqrt(mu * (2 / ra - 1 / a));
  const s = P.start([ra, 0, 0], [0, vApo, 0]);
  s.propulsion = { dryKg: 9957, fuelKg: 2586, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, destinationId: 'earth',
    spacecraft: 'crew-dragon', shieldId: 'leo',
    guidancePhase: 'parking' };
  const points = () => [
    { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], radius: R, mu,
      pole: [0, 0, 1] },
    { id: 'moon', p: [360000000, 0, 0], v: [0, 1050, 0],
      radius: P.bodies.moon[0], mu: P.bodies.moon[1] }];
  // Old alt<1,000 km + near-apoapsis gates were mutually
  // unreachable here: usedDv stayed 0 and entry armed.
  for (let t = 0; t < 6 * 3600; t += 5)
    P.step(s, 5, { p: [ra, 0, 0], v: [0, vApo, 0] }, points(),
      P.G0, 30000);
  assert.ok(s.propulsion.usedDeltaVMps > 10,
    'maintenance burned ' + s.propulsion.usedDeltaVMps);
  assert.ok(!s.returnVehicle, 'entry not armed');
  const r = Math.hypot(...s.p), v = Math.hypot(...s.v);
  const eps = v * v / 2 - mu / r, sma = -mu / (2 * eps);
  const h = [s.p[1] * s.v[2] - s.p[2] * s.v[1],
    s.p[2] * s.v[0] - s.p[0] * s.v[2],
    s.p[0] * s.v[1] - s.p[1] * s.v[0]];
  const ev = [(s.v[1] * h[2] - s.v[2] * h[1]) / mu - s.p[0] / r,
    (s.v[2] * h[0] - s.v[0] * h[2]) / mu - s.p[1] / r,
    (s.v[0] * h[1] - s.v[1] * h[0]) / mu - s.p[2] / r];
  const periKm = (sma * (1 - Math.hypot(...ev)) - R) / 1000;
  assert.ok(periKm > 140, 'periapsis raised to ' + Math.round(periKm));
});
