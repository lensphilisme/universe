import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon211: real-ephemeris phasing deadlock (browser moon210).
 * Hold-for-window launch 2026-12-25 23:36 Cape, plane 1.0 deg,
 * SECO S2 retained, MVac TLI, then guidance never left phasing
 * for 71 d (plane 1.0->2.1 deg, dv 73 m/s, Moon min 267,822 km).
 * Headless synthetic Moon captured in <30 d, so the fault was
 * epoch geometry, not the phase machine in general.
 *
 * Fixture: DE440s SPICE Moon rows (assets/data/spice, ECLIPJ2000
 * geocentric km/km/s, Hermite-interpolated), Earth at origin with
 * real pole/rotation in ecliptic coords, parking orbit 252 km
 * circular tilted 1.0 deg from the Moon plane toward the Moon
 * (ship-Moon 353,344 km at SECO vs browser 353,543 km), light
 * Dragon + lunar shield, S2 retained 25,504 kg. Return commanded
 * at capture.
 *
 * Root causes fixed in universe-guidance.js (predictor/flown
 * parity, all condition-driven):
 * 1. Predictor final-burn model had no apoapsis perigee
 *    maintenance; lunar perturbation decayed its perigee into
 *    Earth before transfer energy, predicted miss stayed
 *    Infinity/~350,000 km, final gate never opened.
 * 2. Flown final maintenance had an r<6e7 cap unreachable at
 *    phasing apoapsis (~131 Mm); final-burn perigee decayed
 *    into Earth (clone impact d12.4).
 * 3. Period-adjust candidates were impulses at the inbound
 *    check point (v~5.8 km/s); flown burn is at perigee
 *    (v~10.6 km/s), period change ~1.84x priced. Candidates now
 *    fly the finite perigee burn in the predictor, coarse grid
 *    + refine, priced against capture+TEI reserve, accepted
 *    only for capture-feasible miss (<15 Mm), final entry armed
 *    on the verified plan (expires if the window passes).
 * 4. Predictor final-burn energy target froze Moon distance at
 *    prediction start; real distance swings 357-405 Mm, so
 *    search and final-start checks targeted apoapses 22 Mm
 *    apart and disagreed on miss by ~335 Mm. Predictor now
 *    mirrors flown current-Moon-distance epsTarget.
 * 5. Final plane abort fired at apoapsis after plane drift
 *    during the burn; it is a perigee decision only. */

const rows = JSON.parse(readFileSync(new URL(
  '../assets/data/spice/spice-moon.json', import.meta.url),
  'utf8')).rows;
const JD0 = Date.UTC(2026, 11, 26, 4, 36, 0) / 86400000 +
  2440587.5 + 660 / 86400; /* liftoff + SECO */
function moonAt(t) {
  const jd = JD0 + t / 86400;
  let lo = 0, hi = rows.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (rows[m][0] <= jd) lo = m; else hi = m;
  }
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

test('moon211 real-ephemeris epoch: phasing captures, TEI, splash', () => {
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const Re = P.bodies.earth[0], Rm = P.bodies.moon[0];
  const eps = 23.4392811 * Math.PI / 180;
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu: muE, radius: Re,
    pole: [0, -Math.sin(eps), Math.cos(eps)],
    omega: [0, -Math.sin(eps) * 7.2921159e-5,
      Math.cos(eps) * 7.2921159e-5] };
  const m0 = moonAt(0);
  assert.ok(Math.abs(P.norm(m0.p) / 1000 - 359967) < 200,
    `Moon distance at epoch ${Math.round(P.norm(m0.p) / 1000)} km`);
  const mn = P.unit(P.cross(m0.p, m0.v)), u = P.unit(m0.p);
  const tilt = 1.0 * Math.PI / 180, uxmn = P.cross(u, mn);
  const sn = P.add(P.mul(mn, Math.cos(tilt)),
    P.mul(uxmn, Math.sin(tilt)));
  const e2 = P.cross(sn, u), R = Re + 252e3, vc = Math.sqrt(muE / R);
  const s = P.start(P.mul(u, R), P.mul(e2, vc));
  s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'upper-stage-tli-wait',
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  let t = 0, capture = null, teiDv = null, entry = null;
  let splash = null, peakG = 0, minMoon = Infinity;
  const phases = [];
  while (t < 100 * 86400 && !splash) {
    const moon = moonAt(t);
    const md = P.norm(P.sub(s.p, moon.p)), eAlt = P.norm(s.p) - Re;
    minMoon = Math.min(minMoon, md);
    let dt = md < 8e7 ? 10 : P.norm(s.p) < 3e7 ? 5 : 60;
    if (eAlt < 300000 &&
        s.propulsion.guidancePhase === 'earth-entry') dt = 0.5;
    if (eAlt < 20000) dt = 0.5;
    const target = capture
      ? { p: [Re + 400000, 0, 0],
          v: [0, Math.sqrt(muE / (Re + 400000)), 0] }
      : { p: moon.p, v: moon.v };
    P.step(s, dt, target, [earth, moon], P.G0, 30000);
    t += dt;
    const ph = s.propulsion.guidancePhase, rv = s.returnVehicle;
    if (phases[phases.length - 1] !== ph) phases.push(ph);
    if (ph === 'lunar-orbit' && !capture) {
      const rel = P.sub(s.p, moon.p), relV = P.sub(s.v, moon.v);
      const rM = P.norm(rel), vM = P.norm(relV);
      const eM = vM * vM / 2 - muM / rM, h = P.cross(rel, relV);
      const e = P.norm(P.sub(P.mul(P.cross(relV, h), 1 / muM),
        P.mul(rel, 1 / rM)));
      const a = -muM / (2 * eM);
      capture = { t, fuel: s.propulsion.fuelKg,
        usedDv: s.propulsion.usedDeltaVMps,
        periKm: (a * (1 - e) - Rm) / 1000,
        apoKm: (a * (1 + e) - Rm) / 1000 };
      s.propulsion.returnToEarth = true;
    }
    if (ph === 'return-tei' && teiDv === null)
      teiDv = s.propulsion._teiDv;
    if (!entry && capture && eAlt < 130000 &&
        ph === 'earth-entry')
      entry = { t, speed: P.norm(s.v),
        gammaDeg: Math.asin(P.dot(P.unit(s.p), P.unit(s.v))) *
          180 / Math.PI };
    if (entry) peakG = Math.max(peakG, s.load || 0);
    if (rv?.surfaceContact)
      splash = { t, speed: rv.contactSpeedMps,
        fuel: s.propulsion.fuelKg,
        usedDv: s.propulsion.usedDeltaVMps };
    assert.ok(P.norm(s.p) - Re > -100, 'never sinks');
  }
  for (const ph of ['upper-stage-tli', 'phasing', 'final',
      'transfer', 'arrival', 'lunar-orbit', 'return-wait',
      'return-tei', 'return-coast', 'earth-entry'])
    assert.ok(phases.includes(ph), `phase ${ph} in ${phases.join('>')}`);
  assert.ok(capture, `capture phases ${phases.join('>')}`);
  /* Was: phasing forever (71 d browser). Now capture ~d42. */
  assert.ok(capture.t / 86400 > 35 && capture.t / 86400 < 50,
    `capture day ${(capture.t / 86400).toFixed(1)}`);
  assert.ok(capture.periKm > 800 && capture.periKm < 1600,
    `capture peri ${Math.round(capture.periKm)} km`);
  assert.ok(capture.apoKm > 15000 && capture.apoKm < 40000,
    `capture apo ${Math.round(capture.apoKm)} km`);
  assert.ok(capture.fuel > 1200 && capture.fuel < 1800,
    `fuel at capture ${Math.round(capture.fuel)} kg`);
  assert.ok(minMoon < 5e6,
    `closest Moon ${Math.round(minMoon / 1000)} km`);
  assert.ok(teiDv > 270 && teiDv < 350,
    `TEI dv ${Math.round(teiDv)}`);
  assert.ok(entry.speed > 10500 && entry.speed < 11500,
    `entry speed ${Math.round(entry.speed)}`);
  assert.ok(entry.gammaDeg > -9 && entry.gammaDeg < -4,
    `entry gamma ${entry.gammaDeg.toFixed(2)}`);
  assert.ok(peakG > 4 && peakG < 9, `peak ${peakG.toFixed(1)} g`);
  assert.ok(splash, 'surface contact latched');
  assert.ok(splash.speed > 5 && splash.speed <= 15,
    `splash ${splash.speed.toFixed(1)} m/s`);
  assert.ok(splash.fuel > 150 && splash.fuel < 600,
    `fuel at splash ${Math.round(splash.fuel)} kg`);
  assert.equal(s.returnVehicle.failure, null);
  assert.ok(s.returnVehicle.shieldRemaining > 0.3 &&
    s.returnVehicle.shieldRemaining < 0.8,
    `lunar shield left ${(s.returnVehicle.shieldRemaining * 100).toFixed(0)}%`);
  for (let i = 0; i < 240; i++) {
    P.step(s, 0.5, { p: [Re + 400000, 0, 0],
      v: [0, Math.sqrt(muE / (Re + 400000)), 0] },
      [earth, moonAt(t)], P.G0, 30000);
    t += 0.5;
  }
  assert.ok(Math.abs(P.norm(s.p) - Re) < 2, 'floating on surface');
  assert.ok(s.returnVehicle.canopyCollapse > 0.99, 'canopy collapsed');
  assert.equal(s.returnVehicle.floating, true);
});
