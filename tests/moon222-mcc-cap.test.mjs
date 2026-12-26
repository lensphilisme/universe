import assert from 'node:assert/strict';
import { test } from 'node:test';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon222 MCC cumulative-cap stranding: browser TEI
 * (T+100.3, dv 243 m/s, fuel 905 kg) left Earth perigee
 * ~7,400 km alt on an apoapsis ~420,000 km alt ellipse.
 * Three 25 m/s MCC tranches lowered perigee to ~3,400 km
 * (fuel 618 kg, ~168 m/s still available), then the
 * 60 m/s cumulative cap blocked every further tranche
 * whose priced dv exceeded 10 m/s, stranding the ship on
 * an 11.7 d ellipse with no entry. Post-fix, far-miss
 * tranches (base perigee >1,000 km, priced improvement
 * toward <3,000 km) may spend to 150 m/s cumulative;
 * the cap still guards near-corridor steepening.
 * Fixture: that ellipse outbound at r=350,000 km,
 * correction total preset to the browser's 75 m/s. */
const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
const Re = P.bodies.earth[0], Rm = P.bodies.moon[0];
const D = 384400e3, rate = Math.sqrt(muE / D ** 3);
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: muE, radius: Re, pole: [0, 0, 1] };
const target = { p: [Re + 400e3, 0, 0],
  v: [0, Math.sqrt(muE / (Re + 400e3)), 0] };
function moonState(t) {
  const a = Math.PI + rate * t;
  return { id: 'moon',
    p: [D * Math.cos(a), D * Math.sin(a), 0],
    v: [-D * rate * Math.sin(a), D * rate * Math.cos(a), 0],
    mu: muM, radius: Rm };
}
function coastShip() {
  const rp = Re + 3356e3, ra = Re + 420301e3;
  const aSma = (rp + ra) / 2, ecc = (ra - rp) / (ra + rp);
  const pSemi = aSma * (1 - ecc * ecc);
  const r = 350000e3;
  const cosNu = (pSemi / r - 1) / ecc;
  const nu = Math.acos(cosNu); /* outbound, vr > 0 */
  const h = Math.sqrt(muE * pSemi);
  const vr = muE / h * ecc * Math.sin(nu), vt = h / r;
  const er = [Math.cos(nu), Math.sin(nu), 0];
  const et = [-Math.sin(nu), Math.cos(nu), 0];
  const s = P.start(
    [r * er[0], r * er[1], 0],
    [vr * er[0] + vt * et[0], vr * er[1] + vt * et[1], 0]);
  s.propulsion = { dryKg: 10487, fuelKg: 618, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 831,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'return-coast', returnToEarth: true,
    _teiDv: 243, _retCorrTotalMps: 75 };
  return s;
}

test('moon222 MCC: far-miss tranches not stranded by cap', () => {
  const s = coastShip(), pr = s.propulsion;
  let sawCorrection = false;
  for (let t = 0; t < 2 * 86400; t += 30) {
    P.step(s, 30, target, [earth, moonState(s.elapsed || 0)],
      P.G0, 30000);
    if (pr.guidancePhase === 'return-correction')
      sawCorrection = true;
    if (sawCorrection &&
        pr.guidancePhase === 'return-coast') break;
  }
  assert.ok(sawCorrection,
    `correction tranche burned past 75 m/s total, ` +
    `plan ${JSON.stringify(pr._returnPlan)}`);
  assert.ok(pr.fuelKg < 618,
    `fuel spent ${Math.round(pr.fuelKg)} kg`);
  assert.ok(pr._retCorrTotalMps > 75,
    `cumulative MCC ${pr._retCorrTotalMps.toFixed(0)} m/s`);
  assert.ok(pr._returnPlan &&
    pr._returnPlan.basePerigeeKm > 1000,
    `base perigee ${pr._returnPlan?.basePerigeeKm?.toFixed(0)} km`);
});
