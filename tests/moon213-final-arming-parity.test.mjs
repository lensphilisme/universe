import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon213: final-entry arming parity (browser moon212).
 * Browser entered final d1.85 vs headless fixture d26.9,
 * transfer missed by min 170,735 km, capture only d68.2.
 * Arming was a single inbound predictor sample, then final
 * burned to transfer energy with no re-check; and the
 * predictor modelled rated thrustN while flown physics caps
 * at min(thrustN, availableThrustN) (Draco capability/feed/
 * damage in the browser, absent in fixtures). Any
 * predictor/flown divergence slips the multi-pass final
 * burn by ~a period and the Moon is ~170 Mm away at arrival.
 *
 * Headless real-ephemeris repro (moon211 fixture, flown
 * thrust capped at 800 N via availableThrustN): pre-fix
 * pred 3,060 km at the first check, final d2.04, transfer
 * missed, no capture by d85. Post-fix the predictor prices
 * the cap, final arms d21.4, capture d42.0, TEI, splash.
 * Thrust dropping to 800 N after final entry (d28) is caught
 * by the closed-loop final re-verify: abort to phasing at
 * the next inbound check (d30.1, pred 360,513 km) instead of
 * completing a doomed transfer into Earth impact (pre-fix).
 * Capture arc also widens when the priced capture burn needs
 * >3,600 s (800 N delivered 161 m/s in the proven arc and
 * escaped with epsM +9.4k), and the flown TEI lead uses
 * effective thrust like the predictor. */

const rows = JSON.parse(readFileSync(new URL(
  '../assets/data/spice/spice-moon.json', import.meta.url),
  'utf8')).rows;
const JD0 = Date.UTC(2026, 11, 26, 4, 36, 0) / 86400000 +
  2440587.5 + 660 / 86400;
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

function fly({ availThrustN = null, dropDay = null, maxDays }) {
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const Re = P.bodies.earth[0], Rm = P.bodies.moon[0];
  const eps = 23.4392811 * Math.PI / 180;
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu: muE, radius: Re,
    pole: [0, -Math.sin(eps), Math.cos(eps)],
    omega: [0, -Math.sin(eps) * 7.2921159e-5,
      Math.cos(eps) * 7.2921159e-5] };
  const m0 = moonAt(0);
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
  if (availThrustN) s.propulsion.availableThrustN = availThrustN;
  let t = 0, capture = null, teiDv = null, entry = null;
  let splash = null, peakG = 0, minMoon = Infinity;
  let finalDay = null, abortDay = null;
  const phases = [];
  while (t < maxDays * 86400 && !splash) {
    const moon = moonAt(t);
    const md = P.norm(P.sub(s.p, moon.p)), eAlt = P.norm(s.p) - Re;
    minMoon = Math.min(minMoon, md);
    let dt = md < 8e7 ? 10 : P.norm(s.p) < 3e7 ? 5 : 60;
    if (eAlt < 300000 &&
        s.propulsion.guidancePhase === 'earth-entry') dt = 0.5;
    if (eAlt < 20000) dt = 0.5;
    if (dropDay && t > dropDay * 86400)
      s.propulsion.availableThrustN = 800;
    const target = capture
      ? { p: [Re + 400000, 0, 0],
          v: [0, Math.sqrt(muE / (Re + 400000)), 0] }
      : { p: moon.p, v: moon.v };
    P.step(s, dt, target, [earth, moon], P.G0, 30000);
    t += dt;
    const ph = s.propulsion.guidancePhase, rv = s.returnVehicle;
    if (phases[phases.length - 1] !== ph) phases.push(ph);
    if (ph === 'final' && finalDay === null) finalDay = t / 86400;
    if (finalDay !== null && ph === 'phasing' && abortDay === null)
      abortDay = t / 86400;
    if (ph === 'lunar-orbit' && !capture) {
      const rel = P.sub(s.p, moon.p), relV = P.sub(s.v, moon.v);
      const rM = P.norm(rel), vM = P.norm(relV);
      const eM = vM * vM / 2 - muM / rM, h = P.cross(rel, relV);
      const e = P.norm(P.sub(P.mul(P.cross(relV, h), 1 / muM),
        P.mul(rel, 1 / rM)));
      const a = -muM / (2 * eM);
      capture = { t, fuel: s.propulsion.fuelKg,
        periKm: (a * (1 - e) - Rm) / 1000,
        apoKm: (a * (1 + e) - Rm) / 1000 };
      s.propulsion.returnToEarth = true;
    }
    if (ph === 'return-tei' && teiDv === null)
      teiDv = s.propulsion._teiDv;
    if (!entry && capture && eAlt < 130000 && ph === 'earth-entry')
      entry = { t, speed: P.norm(s.v),
        gammaDeg: Math.asin(P.dot(P.unit(s.p), P.unit(s.v))) *
          180 / Math.PI };
    if (entry) peakG = Math.max(peakG, s.load || 0);
    if (rv?.surfaceContact)
      splash = { t, speed: rv.contactSpeedMps,
        fuel: s.propulsion.fuelKg, failure: rv.failure,
        shield: rv.shieldRemaining };
    assert.ok(P.norm(s.p) - Re > -100, 'never sinks');
  }
  return { s, phases, finalDay, abortDay, capture, teiDv,
    entry, splash, peakG, minMoon };
}

test('moon213 capped thrust: no early final, capture, TEI, splash', () => {
  const r = fly({ availThrustN: 800, maxDays: 70 });
  /* Was: final d2.04 on a full-thrust prediction, no capture. */
  assert.ok(r.finalDay > 15 && r.finalDay < 25,
    `final day ${r.finalDay?.toFixed(1)}`);
  assert.ok(r.capture, `capture phases ${r.phases.join('>')}`);
  assert.ok(r.capture.t / 86400 > 38 && r.capture.t / 86400 < 46,
    `capture day ${(r.capture.t / 86400).toFixed(1)}`);
  assert.ok(r.capture.periKm > 800 && r.capture.periKm < 1600,
    `capture peri ${Math.round(r.capture.periKm)} km`);
  assert.ok(r.capture.apoKm > 15000 && r.capture.apoKm < 40000,
    `capture apo ${Math.round(r.capture.apoKm)} km`);
  assert.ok(r.teiDv > 300 && r.teiDv < 450,
    `TEI dv ${Math.round(r.teiDv)}`);
  assert.ok(r.entry.gammaDeg > -7 && r.entry.gammaDeg < -5.5,
    `entry gamma ${r.entry.gammaDeg.toFixed(2)}`);
  assert.ok(r.splash, 'surface contact latched');
  assert.ok(r.splash.speed > 5 && r.splash.speed <= 15,
    `splash ${r.splash.speed.toFixed(1)} m/s`);
  assert.equal(r.splash.failure, null);
  assert.ok(r.splash.shield > 0.3,
    `shield left ${(r.splash.shield * 100).toFixed(0)}%`);
});

test('moon213 thrust drop in final: re-verify aborts to phasing', () => {
  const r = fly({ dropDay: 28, maxDays: 35 });
  assert.ok(r.finalDay > 25 && r.finalDay < 28,
    `final day ${r.finalDay?.toFixed(1)}`);
  /* Was: final burned on to plane abort + Earth impact d41. */
  assert.ok(r.abortDay !== null && r.abortDay < 32,
    `abort day ${r.abortDay?.toFixed(1)} phases ${r.phases.join('>')}`);
  assert.ok((r.s.propulsion._finalAborts || 0) >= 1,
    'final abort recorded');
  assert.ok(r.s.propulsion._finalMissKm > 50000,
    `abort pred miss ${Math.round(r.s.propulsion._finalMissKm)} km`);
  assert.ok(r.s.propulsion.fuelKg > 3000,
    `fuel preserved ${Math.round(r.s.propulsion.fuelKg)} kg`);
});
