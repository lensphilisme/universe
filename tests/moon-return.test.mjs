import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Falcon from '../universe-falcon.js';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
const RE = P.bodies.earth[0], RM = P.bodies.moon[0];
const moonDist = 384400000, rate = Math.sqrt(muE / moonDist ** 3);
const moonAt = (t) => {
  const a = 0.7 + rate * t;
  return { id: 'moon',
    p: [moonDist * Math.cos(a), moonDist * Math.sin(a), 0],
    v: [-moonDist * rate * Math.sin(a), moonDist * rate * Math.cos(a), 0],
    mu: muM, radius: RM };
};
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: RE };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* Owner order 2026-12-13: fly to the Moon, orbit it, and return,
 * headlessly. Return guidance did not exist (Earth target fell
 * back to generic pursuit) and the capture orbit (apoapsis radius
 * up to 50,000 km, beyond the Hill sphere) was stripped from the
 * Moon within days. Capture now tightens to apoapsis radius
 * <= 35,000 km; return guidance waits for a predictive TEI window
 * (entry corridor is ~2 m/s wide in TEI delta-v, bisected),
 * burns prograde at perilune, corrects predictively, and hands
 * over to the Dragon entry model at 250 km.
 * Round-trip declaration is 27,500 kg (37,000 kg flown) at
 * 30 t/core reserve: 27,000 kg captures but its remaining
 * ~300 m/s cannot fund the ~312 m/s TEI plus corrections. */

test('Heavy round-trip mass: 37,000 kg flown orbits, all cores recover', () => {
  const m = Falcon.runMission(
    { vehicle: 'falcon-heavy', dragonMassKg: 37000, stage1ReserveKg: 30000 });
  assert.ok(m.orbit.periapsisAltitude > 150000,
    `periapsis ${m.orbit.periapsisAltitude}`);
  assert.deepEqual(m.cores.map((c) => c.phase),
    ['landed', 'landed', 'landed']);
});

test('Moon round trip: capture, one orbit, TEI window, Earth entry', () => {
  const r0 = RE + 200000;
  const s = P.start([r0, 0, 0], [0, Math.sqrt(muE / r0), 0]);
  s.propulsion = { dryKg: 9500, fuelKg: 27500, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0 };
  let t = 0;
  const phases = new Set();
  while (t < 120 * 86400) {
    const moon = moonAt(t);
    const dt = P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10
      : P.norm(s.p) < 3e7 ? 5 : 60;
    P.step(s, dt, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    t += dt;
    if (s.propulsion.guidancePhase) phases.add(s.propulsion.guidancePhase);
    if (s.propulsion.guidancePhase === 'lunar-orbit') break;
  }
  assert.equal(s.propulsion.guidancePhase, 'lunar-orbit',
    `capture by day ${(t / 86400).toFixed(1)}`);
  assert.ok(s.propulsion.fuelKg > 1000,
    `fuel at capture ${Math.round(s.propulsion.fuelKg)} kg`);
  // Capture orbit elements + one full orbit stay.
  let moon = moonAt(t);
  const rM = P.sub(s.p, moon.p), vM = P.sub(s.v, moon.v);
  const hM = cross(rM, vM);
  const eM = P.norm(P.sub(P.mul(cross(vM, hM), 1 / muM),
    P.mul(rM, 1 / P.norm(rM))));
  const epsM = P.norm(vM) ** 2 / 2 - muM / P.norm(rM);
  const aM = -muM / (2 * epsM);
  const periodS = 2 * Math.PI * Math.sqrt(aM ** 3 / muM);
  assert.ok(aM * (1 + eM) < 3.6e7,
    `apoapsis radius ${Math.round(aM * (1 + eM) / 1000)} km inside Hill sphere`);
  assert.ok(aM * (1 - eM) > RM + 1e6, 'perilune clear of surface');
  const stayEnd = t + periodS;
  let perilunePassages = 0, prevVr = null;
  while (t < stayEnd) {
    moon = moonAt(t);
    P.step(s, 60, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    t += 60;
    const rr = P.sub(s.p, moon.p), vv = P.sub(s.v, moon.v);
    const vr = P.dot(rr, vv) / P.norm(rr);
    if (prevVr !== null && prevVr < 0 && vr >= 0) perilunePassages++;
    prevVr = vr;
  }
  assert.ok(perilunePassages >= 1, 'completed a full lunar orbit');
  // Return: retarget Earth (as Change destination does in app.js).
  s.propulsion.returnToEarth = true;
  const target = { p: [RE + 400000, 0, 0],
    v: [0, Math.sqrt(muE / (RE + 400000)), 0] };
  let entry = null, splash = null;
  const retStart = t;
  while (t < retStart + 60 * 86400) {
    moon = moonAt(t);
    const earthAlt = P.norm(s.p) - RE;
    const dt = earthAlt < 200000 ? 0.1 : earthAlt < 2e7 ? 2
      : P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10 : 60;
    P.step(s, dt, target, [earth, moon], P.G0, 30000);
    t += dt;
    if (s.propulsion.guidancePhase) phases.add(s.propulsion.guidancePhase);
    if (!entry && earthAlt < 120000) {
      entry = { speed: P.norm(s.v),
        gammaDeg: Math.asin(P.dot(P.unit(s.p), P.unit(s.v))) * 180 / Math.PI };
    }
    if (P.norm(s.p) <= RE + 10) {
      splash = { speed: P.norm(s.v), phase: s.returnVehicle?.phase,
        failure: s.returnVehicle?.failure };
      break;
    }
  }
  for (const ph of ['return-wait', 'return-tei', 'return-coast', 'earth-entry'])
    assert.ok(phases.has(ph), `phase ${ph} flown (${[...phases].join(',')})`);
  assert.ok(entry, 'reached entry interface');
  assert.ok(entry.speed > 10500 && entry.speed < 11500,
    `entry speed ${Math.round(entry.speed)} m/s`);
  assert.ok(entry.gammaDeg > -9 && entry.gammaDeg < -4,
    `entry flight-path angle ${entry.gammaDeg.toFixed(1)} deg`);
  assert.ok(splash, 'reached the surface');
  /* Honest model limit, pinned: the modelled heat shield is
   * LEO-calibrated (nominal LEO entry leaves ~1/3 shield);
   * lunar-return entry at ~11 km/s and ~4.3 MW/m2 peak heat
   * exceeds it and the capsule breaks up. A lunar-rated shield
   * variant is an owner decision, not a silent recalibration. */
  assert.equal(splash.failure, 'thermal-breakup');
  assert.ok(s.propulsion.fuelKg > 0,
    `fuel remaining ${Math.round(s.propulsion.fuelKg)} kg`);
  assert.ok(s.propulsion.usedDeltaVMps > 3800 &&
    s.propulsion.usedDeltaVMps < 4200,
    `total delta-v ${Math.round(s.propulsion.usedDeltaVMps)} m/s`);
  /* moon210: old app.js 'Moon ROUND TRIP' copy is gone; the
   * browser path selects upper-stage TLI by kit declaration
   * (universe-vehicles selector, moon205). */
  assert.doesNotMatch(app, /Moon ROUND TRIP/);
});
