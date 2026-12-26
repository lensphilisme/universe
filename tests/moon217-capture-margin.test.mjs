import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
await import('../universe-spine.js');
await import('../universe-physics.js');
const P = globalThis.UniversePhysics;

/* moon217: capture-margin variance (browser moon216).
 * Identical Heavy/Moon upper-stage-TLI setups captured with
 * 453-455 m/s left (moon215, moon216 run 2) and 190 m/s left
 * vs an estimated 268 m/s return burn (moon216 run 3, return
 * window never opened). Cause: the pass-count-quantised final
 * burn can leave eps a whisker short of epsTarget on the
 * encounter leg; guidance then stayed in 'final' through the
 * Moon approach, transfer corrections never ran, and the
 * uncapped apoapsis perigee-maintenance burn fired prograde
 * through the approach (osculating perigee decays under lunar
 * perturbation near the Moon), spending ~180-210 m/s and
 * raising arrival v-infinity/capture cost. Which branch a run
 * took flipped with cadence/epoch/state jitter (adjust-search
 * acceptance and final pass count are discrete gates).
 *
 * Headless repro (moon211 SPICE fixture, browser PT_FAST ds
 * law, parking radius rotated -30 deg from the Moon direction
 * in its plane): pre-fix final d57.7, no transfer phase,
 * maintenance dv 233 -> 411 during approach, capture d67.4
 * with 703 kg / 191 m/s left, dvUsed 809 — the run-3 numbers.
 * Angle +180 captured at 299 m/s.
 *
 * Fix (universe-guidance.js): encounter-leg final->transfer
 * handoff (apoapsis >= 0.9 Moon distance outbound inside
 * 180 Mm), apoapsis maintenance capped at 25 m/s/pass and
 * never inside 120 Mm of the Moon (mirrored in the predictor),
 * margin-priced final/adjust arming and final re-verify
 * (predicted capture avail >= 300 m/s by vis-viva at the aim
 * perilune, warn-and-allow escape under ~500 m/s avail), and
 * a transfer-correction budget that cannot spend below
 * floor + priced capture + reserve. Post-fix: -30 deg capture
 * 490 m/s, +180 deg 441 m/s, fixture baseline unchanged
 * (393 m/s, d42.0). */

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

function flyToCapture(phaseAngleDeg) {
  const muE = P.bodies.earth[1];
  const Re = P.bodies.earth[0];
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
  const e2 = P.cross(sn, u), R = Re + 252e3;
  const vc = Math.sqrt(muE / R);
  const pa = phaseAngleDeg * Math.PI / 180;
  const uS = P.add(P.mul(u, Math.cos(pa)), P.mul(e2, Math.sin(pa)));
  const eS = P.cross(sn, uS);
  const s = P.start(P.mul(uS, R), P.mul(eS, vc));
  s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683,
    ispS: 300, thrustN: 1600, usedDeltaVMps: 0,
    destinationId: 'moon', spacecraft: 'crew-dragon',
    shieldId: 'lunar', heatShield: 'lunar',
    guidancePhase: 'upper-stage-tli-wait',
    upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
      thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
  let t = 0;
  const phases = [];
  while (t < 120 * 86400) {
    const moon = moonAt(t);
    const md = P.norm(P.sub(s.p, moon.p));
    const ph0 = s.propulsion.guidancePhase;
    /* Browser PT_FAST ds law (app.js): 10 s near Moon and in
     * phasing/final/rephase, 20 s near Earth, 60 s far. */
    let dt = md < 8e7 ? 10 : P.norm(s.p) < 3e7 ? 20 : 60;
    if (['phasing', 'final', 'rephase'].includes(ph0))
      dt = Math.min(dt, 10);
    P.step(s, dt, { p: moon.p, v: moon.v }, [earth, moon],
      P.G0, 30000);
    t += dt;
    const ph = s.propulsion.guidancePhase;
    if (phases[phases.length - 1] !== ph) phases.push(ph);
    if (ph === 'lunar-orbit') {
      const avail = 300 * P.G0 * Math.log(
        (10487 + s.propulsion.fuelKg) / 10487);
      return { day: t / 86400, fuel: s.propulsion.fuelKg,
        usedDv: s.propulsion.usedDeltaVMps, avail, phases,
        price: s.propulsion._captureTeiPrice };
    }
    assert.ok(P.norm(s.p) - Re > -100, 'never sinks');
  }
  return { day: t / 86400, fuel: s.propulsion.fuelKg,
    usedDv: s.propulsion.usedDeltaVMps, avail: 0, phases,
    price: null };
}

test('moon217 low-margin branch captures with >=300 m/s left', () => {
  const r = flyToCapture(-30);
  assert.ok(r.phases.includes('lunar-orbit'),
    `capture phases ${r.phases.join('>')}`);
  assert.ok(r.phases.includes('transfer'),
    `transfer corrections ran: ${r.phases.join('>')}`);
  assert.ok(r.avail >= 300,
    `capture avail ${Math.round(r.avail)} m/s (pre-fix 191)`);
  assert.ok(r.price && r.price.feasible,
    `capture TEI price feasible ${JSON.stringify(r.price)}`);
});

test('moon217 +180 deg branch captures with >=300 m/s left', () => {
  const r = flyToCapture(180);
  assert.ok(r.phases.includes('lunar-orbit'),
    `capture phases ${r.phases.join('>')}`);
  assert.ok(r.avail >= 300,
    `capture avail ${Math.round(r.avail)} m/s (pre-fix 299)`);
});
