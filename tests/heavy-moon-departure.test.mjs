import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Falcon from '../universe-falcon.js';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

/* Merge-gate findings (other AI, 2026-12-12) plus recovery
 * rework: at the 27,000 kg capture declaration (36,500 kg flown
 * mass) no reserve both orbited and recovered — 55.9 t/core held
 * back too much propellant to reach parking orbit, 35 t/core
 * orbited but every core crashed. Recovery guidance is now
 * budgeted from the actual state (adaptive centre throttle-down,
 * entry+landing boostback floor, predictive touchdown targeting),
 * and 30 t/core reaches parking orbit with all three cores
 * recovered (US76 + LC-39A recalibration). Panel guidance in
 * app.js must say ~30 t/core. */

test('Heavy Moon mass: 30 t reserve orbits and recovers, 55.9 t does not', () => {
  const good = Falcon.runMission(
    { vehicle: 'falcon-heavy', dragonMassKg: 36500, stage1ReserveKg: 30000 });
  assert.ok(good.orbit.periapsisAltitude > 150000,
    `periapsis ${good.orbit.periapsisAltitude}`);
  assert.ok(good.orbit.apoapsisAltitude > 190000 &&
    good.orbit.apoapsisAltitude < 220000, `apoapsis ${good.orbit.apoapsisAltitude}`);
  assert.deepEqual(good.cores.map((c) => c.phase),
    ['landed', 'landed', 'landed']);
  const bad = Falcon.runMission(
    { vehicle: 'falcon-heavy', dragonMassKg: 36500, stage1ReserveKg: 55900 });
  assert.ok(bad.orbit.periapsisAltitude < 140000,
    '55.9 t/core honestly misses stable orbit at this mass');
});

function departureChain(fuelKg) {
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const moonDist = 384400000, rate = Math.sqrt(muE / moonDist ** 3);
  const moonAt = (t) => {
    const a = 0.7 + rate * t;
    return { id: 'moon',
      p: [moonDist * Math.cos(a), moonDist * Math.sin(a), 0],
      v: [-moonDist * rate * Math.sin(a), moonDist * rate * Math.cos(a), 0],
      mu: muM, radius: P.bodies.moon[0] };
  };
  const r0 = 6571000, vc = Math.sqrt(muE / r0);
  const s = P.start([r0, 0, 0], [0, vc, 0]);
  s.propulsion = { dryKg: 9500, fuelKg, ispS: 300, thrustN: 1600,
    usedDeltaVMps: 0 };
  let t = 0, minEarthAlt = Infinity, minMoonAlt = Infinity;
  const phases = new Set();
  while (t < 100 * 86400) {
    const moon = moonAt(t);
    const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
      mu: muE, radius: P.bodies.earth[0] };
    const dt = P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10
      : P.norm(s.p) < 3e7 ? 5 : 60;
    P.step(s, dt, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    t += dt;
    minEarthAlt = Math.min(minEarthAlt, P.norm(s.p) - P.bodies.earth[0]);
    minMoonAlt = Math.min(minMoonAlt,
      P.norm(P.sub(s.p, moon.p)) - P.bodies.moon[0]);
    if (s.propulsion.guidancePhase) phases.add(s.propulsion.guidancePhase);
    if (s.propulsion.guidancePhase === 'lunar-orbit') break;
  }
  return { s, t, minEarthAlt, minMoonAlt, phases };
}

test('departure guidance: 20,000 kg reaches the Moon, no Earth impact', () => {
  const r = departureChain(20000);
  assert.ok(r.phases.has('departure') && r.phases.has('transfer') &&
    r.phases.has('arrival'), [...r.phases].join(','));
  assert.ok(r.minEarthAlt > 150000,
    `perigee held: min Earth alt ${Math.round(r.minEarthAlt / 1000)} km`);
  assert.ok(r.minMoonAlt > 0 && r.minMoonAlt < 20000000,
    `Moon approach: min alt ${Math.round(r.minMoonAlt / 1000)} km`);
});

test('departure guidance: capture declaration inserts into lunar orbit', () => {
  const r = departureChain(30000);
  assert.equal(r.s.propulsion.guidancePhase, 'lunar-orbit');
  assert.ok(r.s.propulsion.fuelKg > 0,
    `fuel remaining ${Math.round(r.s.propulsion.fuelKg)} kg`);
  assert.ok(r.minMoonAlt > 0, 'no lunar impact');
  assert.ok(r.minEarthAlt > 150000, 'no Earth impact');
});

test('total mission: 27,000 kg captures with reserve, panel says so', () => {
  const r = departureChain(27000);
  assert.equal(r.s.propulsion.guidancePhase, 'lunar-orbit');
  assert.ok(r.s.propulsion.fuelKg > 500,
    `fuel remaining ${Math.round(r.s.propulsion.fuelKg)} kg`);
  assert.ok(r.minEarthAlt > 150000, 'periapsis held, no Earth impact');
  // Total-mission copy lives in the walkthrough teaching cards
  // (deep-local-54), not app.js panel strings.
  const wt = readFileSync(new URL('../universe-walkthrough.js', import.meta.url), 'utf8');
  assert.match(wt, /Moon ORBIT \(not just departure\) needs ~3,600 m\/s/);
  assert.match(wt, /declare ≥24,000 kg to capture, ~27,000 kg for reserve/);
});
