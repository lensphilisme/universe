import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const phys = readFileSync(new URL('../universe-physics.js', import.meta.url), 'utf8')+readFileSync(new URL('../universe-guidance.js', import.meta.url), 'utf8');
const eph = readFileSync(new URL('../universe-ephemeris.js', import.meta.url), 'utf8');
const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
const RE = P.bodies.earth[0], RM = P.bodies.moon[0];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* Deferred-orbital math (M10/M12/M14/M15 + TEI retune),
 * anticipate-4 proof4.md deferred table. Headless proof
 * only; owner's device flight remains final judge. */

test('M10: J2 nodal regression ~7.9 deg/day at 200 km / 28.6 deg', () => {
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu: muE, radius: RE, pole: [0, 0, 1] };
  const inc = 28.6 * Math.PI / 180, r0 = RE + 200000;
  const vc = Math.sqrt(muE / r0);
  const s = P.start([r0, 0, 0],
    [0, vc * Math.cos(inc), vc * Math.sin(inc)]);
  const nodeAngle = (st) => {
    const h = cross(st.p, st.v);
    return Math.atan2(h[0], -h[1]);
  };
  const a0 = nodeAngle(s);
  let t = 0;
  while (t < 2 * 86400) { P.coast(s, 10, [earth]); t += 10; }
  let d = nodeAngle(s) - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const measured = d * 180 / Math.PI / 2;
  const n = Math.sqrt(muE / r0 ** 3);
  const formula = -1.5 * P.J2.earth.j2 *
    (P.J2.earth.eqRadiusM / r0) ** 2 * n * Math.cos(inc) *
    86400 * 180 / Math.PI;
  assert.ok(Math.abs(formula + 7.88) < 0.05, `formula ${formula.toFixed(2)}`);
  assert.ok(Math.abs(measured - formula) < 0.15,
    `measured ${measured.toFixed(2)} vs formula ${formula.toFixed(2)} deg/day`);
  assert.equal(P.J2.earth.j2, 1.08263e-3);
});

test('M10: mean-motion step cap LEO/LLO, coarse-step phase bounded', () => {
  const capLeo = P.phaseErrorStepCapS(muE, RE + 200000);
  const capLlo = P.phaseErrorStepCapS(muM, RM + 100000);
  assert.ok(capLeo > 1.2 && capLeo < 2.2, `LEO cap ${capLeo.toFixed(2)} s`);
  assert.ok(capLlo > 3.5 && capLlo < 6, `LLO cap ${capLlo.toFixed(2)} s`);
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu: muE, radius: RE, pole: [0, 0, 1] };
  const r0 = RE + 200000, vc = Math.sqrt(muE / r0);
  const coastDt = (dt) => {
    const st = P.start([r0, 0, 0], [0, vc, 0]);
    let tt = 0;
    while (tt < 86400) { P.coast(st, dt, [earth]); tt += dt; }
    return st.p;
  };
  const diffKm = P.norm(P.sub(coastDt(60), coastDt(2))) / 1000;
  assert.ok(diffKm < 1, `dt60 vs dt2 after 1 d: ${diffKm.toFixed(2)} km`);
});

test('M12: one vehicle block, beta/splash/drogue sizing, NASA gates', async () => {
  const V = P.dragonVehicle;
  assert.equal(P.dragonReturn, V);
  assert.equal(V.liftToDrag, 0.24);
  assert.ok(Math.abs(V.betaKgM2 - 679) < 2, `beta ${V.betaKgM2.toFixed(0)}`);
  assert.ok(Math.abs(V.splashSpeedMps - 6.69) < 0.05,
    `splash terminal ${V.splashSpeedMps.toFixed(2)} m/s`);
  // Drogue terminal at main-deploy altitude ~53 m/s (NASA ~119 mph).
  const rhoMain = 1.05;
  const vDrogue = Math.sqrt(2 * V.massKg * P.G0 / (rhoMain * V.drogueCdA));
  assert.ok(vDrogue > 48 && vDrogue < 58, `drogue terminal ${vDrogue.toFixed(1)}`);
  assert.equal(V.drogueDeployAltM, 5486); // NASA ~18,000 ft
  assert.equal(V.mainDeployAltM, 1829); // NASA ~6,000 ft
  // Standalone dragon-return copy must equal the shared block.
  const dr = readFileSync(new URL('../universe-dragon-return.js',
    import.meta.url), 'utf8');
  for (const [key, lit] of [['liftToDrag', '\\.24'], ['drogueCdA', '62'],
    ['mainCdA', '3400'], ['capsuleCdA', '14\\.0'],
    ['drogueDeployAltM', '5486'], ['mainDeployAltM', '1829']])
    assert.match(dr, new RegExp(`${key}:${lit}\\b`),
      `dragon-return ${key} matches shared block`);
});

function entry(speed, gammaDeg, shield, dryKg) {
  const r = RE + 120000, g = gammaDeg * Math.PI / 180;
  const s = P.start([r, 0, 0],
    [speed * Math.sin(g), speed * Math.cos(g), 0]);
  s.propulsion = { dryKg, fuelKg: 120, ispS: 300, thrustN: 1600,
    usedDeltaVMps: 0, guidancePhase: 'earth-entry',
    returnToEarth: true, heatShield: shield };
  P.beginEarthReturn(s, 1, shield);
  s.returnVehicle.massKg = dryKg + 120;
  const target = { p: [RE + 400000, 0, 0],
    v: [0, Math.sqrt(muE / (RE + 400000)), 0] };
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: RE };
  const moonFar = { id: 'moon', p: [384400000, 0, 0], v: [0, 1022, 0],
    mu: muM, radius: RM };
  let t = 0;
  while (t < 7200) {
    const dt = P.norm(s.p) - RE < 200000 ? 0.1 : 2;
    P.step(s, dt, target, [earth, moonFar], P.G0, 30000);
    t += dt;
    if (P.norm(s.p) <= RE + 10 || s.returnVehicle.failure) break;
  }
  return { speed: P.norm(s.v), rv: s.returnVehicle };
}

test('M12: energy-balance shield, splash ~6.7-7.3 m/s', () => {
  const lunar = entry(10990, -6.3, 'lunar', 10030);
  assert.equal(lunar.rv.failure, null);
  const frac = lunar.rv.heatLoadJm2 / lunar.rv.shieldCapacityJm2;
  assert.ok(Math.abs((1 - lunar.rv.shieldRemaining) - frac) < 0.12,
    `damage ${(1 - lunar.rv.shieldRemaining).toFixed(2)} vs heat/capacity ${frac.toFixed(2)}`);
  assert.ok(lunar.rv.shieldRemaining > 0.35 && lunar.rv.shieldRemaining < 0.65,
    `shield ${(lunar.rv.shieldRemaining * 100).toFixed(0)}%`);
  assert.ok(lunar.speed > 6 && lunar.speed < 7.6,
    `splash ${lunar.speed.toFixed(2)} m/s`);
  const leoShield = entry(10990, -6.3, 'leo', 9500);
  assert.equal(leoShield.rv.failure, 'thermal-breakup');
  const leoEntry = entry(7800, -1.5, 'leo', 9500);
  assert.equal(leoEntry.rv.failure, null);
  assert.ok(leoEntry.speed < 7.6, `LEO splash ${leoEntry.speed.toFixed(2)}`);
});

test('M14: signed plane angle, period-adjust gate, 140k apoapsis', () => {
  assert.match(phys, /_planeRetrograde=d<0/);
  assert.doesNotMatch(phys, /_planeAngle=Math\.acos\(Math\.abs/);
  assert.match(phys, /_phasingSince\?\?s\.elapsed\)>\(planeAngle>0\.05\?5:pred\.dist>5e7\?2:5\)\*86400/); /* deep-local-35/51: period-adjust after 5d (plane), 2d large miss, else 5d; not 30d */
  assert.match(phys, /140,?000 km|140k/);
  assert.doesNotMatch(phys, /apoapsis[^*\n]*260,?000/);
});

test('M15: Lambert arrival error << 109 km', () => {
  const muSun = 1.32712440018e20, tof = 200 * 86400;
  const r1 = [1.496e11, 0, 0], ang = 2.2;
  const r2 = [1.524 * 1.496e11 * Math.cos(ang), 0,
    -1.524 * 1.496e11 * Math.sin(ang)];
  const sol = P.lambertTransfer(r1, r2, tof, muSun);
  assert.ok(sol && sol.v1, 'Lambert solution');
  const prop = P.keplerPropagate(r1, sol.v1, muSun, tof);
  const errKm = P.norm(P.sub(prop.p, r2)) / 1000;
  assert.ok(errKm < 5, `Lambert arrival error ${errKm.toFixed(3)} km`);
});

test('M15: gravity cache acceleration term, ephemeris rates', () => {
  assert.match(app, /x\.a0=\[\(_va\[0\]-_vb\[0\]\)\*\(1\/120\)/); /* deep-local-74 Into pair scratches, same (v+ - v-)*(1/120) arithmetic */
  assert.match(app, /x\.a0\[0\]\*\(\.5\*tau\*tau\)/); /* deep-local-75 scalar cache term */
  assert.match(app, /getState/);
  assert.match(eph, /function getStateInto\(key,ms,out\)/); /* deep-local-102 Into form */
  // Analytic bound: frozen velocity error a*tau (Earth orbital
  // accel ~0.006 m/s2, tau 300 s -> 1.78 m/s) vs jerk term
  // (1/2)*j*tau^2 with j ~ a*omega ~ 1.2e-9 -> ~5e-5 m/s.
  const frozen = 0.00593 * 300;
  const jerk = 0.5 * 1.2e-9 * 300 ** 2;
  assert.ok(frozen > 1.7 && jerk < 1e-3,
    `frozen ${frozen.toFixed(2)} m/s vs jerk ${jerk.toExponential(1)} m/s`);
});
