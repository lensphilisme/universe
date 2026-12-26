import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon218: wrong-return fix + anytime abort.
 * Browser moon217: capture margin high (fuel 1,939 kg,
 * dvUsed 501, avail ~501 m/s), Return, TEI burned 434 m/s
 * (fuel 234, dvUsed 935) and return-coast Earth distance
 * grew past 516,076 km — armed candidate was ~184 m/s over
 * the vis-viva TEI need (~250) at poor asymptote geometry,
 * and the mid-course solver searched along-track dv only,
 * +-28 m/s, burning only if one grid point entered, so the
 * 65 m/s still aboard could never be spent.
 * Fix (universe-guidance.js): TEI arm quality vs priced
 * need (probe future perilunes when >110 m/s over need),
 * closed-loop TEI cutoff/extension confirmed by osculating
 * perigee, vector Newton MCC solver targeting ~65 km
 * perigee (25 m/s tranches, re-priced 3-hourly, priced
 * plan + warning, warn-and-allow partial when
 * unaffordable), free-return detection, and solver-driven
 * abort from transfer/deorbit/flyby states.
 * Cases below: capture-orbit return, mid-transfer abort
 * outbound and inbound, free-return coast, solver pricing
 * on an overshoot ellipse and an unaffordable state. */

const rows = JSON.parse(readFileSync(new URL(
  '../assets/data/spice/spice-moon.json', import.meta.url),
  'utf8')).rows;
const JD0 = Date.UTC(2026, 11, 26, 4, 36, 0) / 86400000 +
  2440587.5 + 660 / 86400;
function moonAt(t) {
  const jd = JD0 + t / 86400;
  let lo = 0, hi = rows.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1;
    if (rows[m][0] <= jd) lo = m; else hi = m; }
  const a = rows[lo], b = rows[lo + 1];
  const dt = (b[0] - a[0]) * 86400, f = (jd - a[0]) / (b[0] - a[0]);
  const f2 = f * f, f3 = f2 * f;
  const h00 = 2 * f3 - 3 * f2 + 1, h10 = (f3 - 2 * f2 + f) * dt,
    h01 = -2 * f3 + 3 * f2, h11 = (f3 - f2) * dt;
  const d00 = (6 * f2 - 6 * f) / dt, d10 = 3 * f2 - 4 * f + 1,
    d01 = (-6 * f2 + 6 * f) / dt, d11 = 3 * f2 - 2 * f;
  const p = [], v = [];
  for (let i = 0; i < 3; i++) {
    p.push((h00 * a[1 + i] + h10 * a[4 + i] +
      h01 * b[1 + i] + h11 * b[4 + i]) * 1000);
    v.push((d00 * a[1 + i] + d10 * a[4 + i] +
      d01 * b[1 + i] + d11 * b[4 + i]) * 1000);
  }
  return { id: 'moon', p, v, mu: P.bodies.moon[1],
    radius: P.bodies.moon[0] };
}
const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
const Re = P.bodies.earth[0], Rm = P.bodies.moon[0];
const eps = 23.4392811 * Math.PI / 180;
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: muE, radius: Re,
  pole: [0, -Math.sin(eps), Math.cos(eps)],
  omega: [0, -Math.sin(eps) * 7.2921159e-5,
    Math.cos(eps) * 7.2921159e-5] };
const rot = (v, axis, ang) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return P.add(P.add(P.mul(v, c),
    P.mul(P.cross(axis, v), s)),
    P.mul(axis, P.dot(axis, v) * (1 - c)));
};
function mkShip(p, v, fuel, phase) {
  const s = P.start(p, v);
  s.propulsion = { dryKg: 10487, fuelKg: fuel, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: phase, returnToEarth: true };
  return s;
}
function captureState(t0, thetaDeg, atApo, fuel) {
  const m = moonAt(t0), mn = P.unit(P.cross(m.p, m.v)),
    u = P.unit(m.p);
  const rp = Rm + 1000000, ra = Rm + 25000000, a = (rp + ra) / 2;
  const dir = rot(u, mn, thetaDeg * Math.PI / 180);
  const r = atApo ? ra : rp;
  const pos = P.add(m.p, P.mul(dir, r));
  const vdir = P.unit(P.cross(mn, dir));
  const vel = P.add(m.v,
    P.mul(vdir, Math.sqrt(muM * (2 / r - 1 / a))));
  return mkShip(pos, vel, fuel, 'lunar-orbit');
}
function ellipseState(t0, thetaDeg, r, rp, ra, outbound,
    fuel, phase) {
  const m = moonAt(t0), mn = P.unit(P.cross(m.p, m.v)),
    u = P.unit(m.p);
  const dir = rot(u, mn, thetaDeg * Math.PI / 180);
  const a = (rp + ra) / 2, e = (ra - rp) / (ra + rp);
  const pos = P.mul(dir, r);
  const spd = Math.sqrt(muE * (2 / r - 1 / a));
  const vt = Math.sqrt(muE * a * (1 - e * e)) / r;
  const vr = Math.sqrt(Math.max(0, spd * spd - vt * vt)) *
    (outbound ? 1 : -1);
  const tdir = P.unit(P.cross(mn, dir));
  const vel = P.add(P.mul(dir, vr), P.mul(tdir, vt));
  return mkShip(pos, vel, fuel, phase);
}
function fly(s, t0, maxDays) {
  let t = 0, maxEarthKm = 0, warned = false;
  const phases = new Set();
  while (t < maxDays * 86400) {
    const moon = moonAt(t0 + t);
    const md = P.norm(P.sub(s.p, moon.p)), r = P.norm(s.p);
    maxEarthKm = Math.max(maxEarthKm, r / 1000);
    let dt = md < 8e7 ? 10 : r < 3e7 ? 5 : 60;
    if (r - Re < 300000) dt = 0.5;
    P.step(s, dt,
      { p: [Re + 400000, 0, 0],
        v: [0, Math.sqrt(muE / (Re + 400000)), 0] },
      [earth, moon], P.G0, 30000);
    t += dt;
    phases.add(s.propulsion.guidancePhase);
    if (s.propulsion._returnWarning) warned = true;
    if (s.returnVehicle?.surfaceContact)
      return { splash: true, day: t / 86400, maxEarthKm,
        warned, phases,
        fuel: s.propulsion.fuelKg,
        dv: s.propulsion.usedDeltaVMps };
    if (r - Re <= -100) break;
  }
  return { splash: false, day: t / 86400, maxEarthKm, warned,
    phases, fuel: s.propulsion.fuelKg,
    dv: s.propulsion.usedDeltaVMps };
}

test('moon218 capture-orbit return reaches splashdown', () => {
  const r = fly(captureState(7 * 86400, 240, false, 1900),
    7 * 86400, 45);
  assert.equal(r.splash, true,
    `no splash: day ${r.day} phases ${[...r.phases]}`);
  assert.ok(r.maxEarthKm < 500000,
    `Earth distance grew unbounded: ${r.maxEarthKm} km`);
});

test('moon218 mid-transfer abort outbound and inbound', () => {
  const out = fly(ellipseState(0, -40, 1.5e8, Re + 300000,
    3.0e8, true, 2500, 'transfer'), 0, 60);
  assert.equal(out.splash, true,
    `outbound abort no splash day ${out.day}`);
  const inn = fly(ellipseState(0, 60, 2.0e8, Re + 300000,
    3.2e8, false, 2500, 'transfer'), 0, 60);
  assert.equal(inn.splash, true,
    `inbound abort no splash day ${inn.day}`);
});

test('moon218 free-return coast splashes on trim only', () => {
  const r = fly(ellipseState(0, 20, 2.0e8, Re + 65000,
    3.8e8, false, 1000, 'return-coast'), 0, 20);
  assert.equal(r.splash, true, `no splash day ${r.day}`);
  assert.ok(r.dv < 20, `free return burned ${r.dv} m/s`);
});

test('moon218 solver prices overshoot and unaffordable', () => {
  const moon = moonAt(0);
  const over = ellipseState(0, -20, 3.8e8, 6.0e7, 8.0e8,
    true, 800, 'return-coast');
  const plan = P.returnCorrectionPlan(over, earth, moon,
    P.moonPredictor(earth, moon));
  assert.ok(plan.neededMps > 0, 'overshoot plan unpriced');
  assert.ok(Math.abs(plan.perigeeKm - 65) <
    Math.abs(plan.basePerigeeKm - 65),
    `plan does not improve perigee ${plan.basePerigeeKm}` +
    ` -> ${plan.perigeeKm}`);
  assert.ok(plan.etaS > 0 && plan.availMps > 0);
  const poor = ellipseState(0, -20, 3.8e8, 6.0e7, 8.0e8,
    true, 120, 'return-coast');
  const poorPlan = P.returnCorrectionPlan(poor, earth, moon,
    P.moonPredictor(earth, moon));
  assert.equal(poorPlan.affordable, false,
    'unaffordable plan not flagged');
  assert.ok(poorPlan.dvMps > 0 &&
    poorPlan.dvMps <= poorPlan.availMps,
    'warn-and-allow partial not priced');
});
