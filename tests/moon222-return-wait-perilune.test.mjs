import assert from 'node:assert/strict';
import { test } from 'node:test';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon222 return-wait perilune decay: browser capture
 * ellipse (peri alt 1,571 km, apo alt 26,055 km, fuel
 * 1,888 kg) with perilune 60 deg from the Earth->Moon
 * line. Earth perturbation decays perilune ~500-1,000 km
 * per orbit at this apoapsis while the TEI window is shut
 * for weeks. Pre-fix periapsis maintenance targeted only
 * 150 km altitude: it burned ~8 m/s, stopped, and the
 * ship impacted the Moon 4.2 d into return-wait with the
 * TEI predictor reporting moonImpact on half its
 * candidates. Post-fix maintenance restores osculating
 * periapsis above 1,200 km (cap 70 m/s): the ship
 * survives the wait (full sweep: TEI armed d19.1,
 * coast, min alt 894 km). This test flies the first
 * 7 days, past the pre-fix impact. Synthetic circular
 * Moon, moon218 harness pattern. */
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
const rp = Rm + 1571e3, ra = Rm + 26055e3;
const aSma = (rp + ra) / 2, ecc = (ra - rp) / (ra + rp);
const hM = Math.sqrt(muM * aSma * (1 - ecc * ecc));
function captureShip(thetaDeg, nuDeg) {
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
  s.propulsion = { dryKg: 10487, fuelKg: 1888, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 513,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'arrival', returnToEarth: true };
  s.propulsion.guidancePhase =
    P.returnPhaseFor('arrival', 'moon');
  return s;
}

test('moon222 return-wait: perilune maintenance survives decay', () => {
  const s = captureShip(60, -60), pr = s.propulsion;
  let minAltKm = Infinity;
  for (let t = 0; t < 7 * 86400; t += 30) {
    P.step(s, 30, target, [earth, moonState(s.elapsed || 0)],
      P.G0, 30000);
    const m = moonState(s.elapsed || 0);
    const md = Math.hypot(s.p[0] - m.p[0], s.p[1] - m.p[1],
      s.p[2] - m.p[2]);
    minAltKm = Math.min(minAltKm, (md - Rm) / 1000);
    assert.ok(md > Rm,
      `moon impact at d${((s.elapsed || 0) / 86400).toFixed(2)}`);
  }
  assert.ok(minAltKm > 250,
    `min perilune alt ${minAltKm.toFixed(0)} km`);
  assert.ok(['return-wait', 'return-tei-armed',
    'return-tei', 'return-coast'].includes(pr.guidancePhase),
    `phase ${pr.guidancePhase}`);
  /* Maintenance actually burned (pre-fix it stopped after
   * ~8 m/s / 32 kg and the ship impacted). */
  assert.ok(pr.fuelKg < 1888 - 60,
    `maintenance fuel spent, left ${pr.fuelKg.toFixed(0)} kg`);
  assert.ok(pr.fuelKg > 1300,
    `TEI reserve preserved, left ${pr.fuelKg.toFixed(0)} kg`);
});
