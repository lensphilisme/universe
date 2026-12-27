import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Falcon from '../universe-falcon.js';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../tools/shell.html', import.meta.url), 'utf8');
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
function elements(s, moon) {
  const r = P.sub(s.p, moon.p), v = P.sub(s.v, moon.v);
  const rn = P.norm(r), vn = P.norm(v), h = cross(r, v);
  const e = P.norm(P.sub(P.mul(cross(v, h), 1 / muM), P.mul(r, 1 / rn)));
  const eps = vn * vn / 2 - muM / rn;
  const a = eps < 0 ? -muM / (2 * eps) : Infinity;
  return { r: rn, e, a, peri: a * (1 - e), apo: a * (1 + e), eps };
}

/* Owner order 2026-12-13: greatest next improvement without
 * slowing us — selectable lunar orbit altitude in Simulation
 * plus gentler lunar entry. Guidance/physics only, no render
 * cost.
 *
 * Entry: bank latched from measured entry gamma at the
 * 120 km interface, load-factor cap rolling toward lift-up.
 * Elliptical round trip entry fell 9.4 g -> 6.9 g with
 * shield margin preserved (~10%).
 *
 * Circular 100 km: capture + circularisation + stay proven
 * from parking orbit at 52,000 kg declared (2,789 kg left after deferred-orbital substep body-advance fix,
 * 136x180 km orbit); TEI+correction from 100 km needs ~1,151 m/s and
 * return splashdown is proven from the circular state.
 * The full round trip needs ~61,000 kg declared / ~71,000 kg
 * flown, which Falcon Heavy in this model cannot lift to
 * orbit — elliptical capture remains the only proven
 * recoverable round trip. Panel states this; warn-and-allow. */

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
  const moonFar = { id: 'moon', p: [moonDist, 0, 0], v: [0, 1022, 0],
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

test('gentler entry: gamma matrix peaks near 7 g, shield survives', () => {
  for (const gamma of [-5.7, -6.0, -6.3, -6.5]) {
    const r = entry(10990, gamma, 'lunar', 10030);
    assert.equal(r.rv.failure, null, `gamma ${gamma} survives`);
    assert.ok(r.rv.peakG < 7.6,
      `gamma ${gamma} peak ${r.rv.peakG.toFixed(1)} g`);
    assert.ok(r.rv.shieldRemaining > 0.08,
      `gamma ${gamma} shield ${(r.rv.shieldRemaining * 100).toFixed(0)}%`);
    assert.ok(r.speed < 12, `gamma ${gamma} splashdown`);
  }
  const steep = entry(10990, -6.8, 'lunar', 10030);
  assert.equal(steep.rv.failure, null, 'steep entry survives');
  assert.ok(steep.rv.peakG < 9,
    `steep peak ${steep.rv.peakG.toFixed(1)} g`);
});

test('entry honesty: LEO shield still breaks up, LEO entry passes', () => {
  const leo = entry(10990, -6.3, 'leo', 9500);
  assert.equal(leo.rv.failure, 'thermal-breakup');
  for (const [shield, dry] of [['leo', 9500], ['lunar', 10030]]) {
    const r = entry(7800, -1.5, shield, dry);
    assert.equal(r.rv.failure, null, `${shield} LEO entry survives`);
    assert.ok(r.speed < 12, `${shield} splashdown`);
  }
});

test('panel: lunar orbit selector wired, honesty stated', () => {
  assert.match(index, /id="lcLunarOrbit"/);
  assert.match(index, /Circular 100 km \(Apollo-style\)/);
  assert.match(app, /lunarOrbitAltKm:launchState\.lunarOrbitAltKm/); assert.match(app, /lunarOrbitAltKm:id\.lunarOrbitAltKm\|\|undefined/);
  assert.match(app, /Elliptical capture uses less fuel/); /* honesty copy evolved, circular warned beyond lift below */
  assert.match(app, /~61,000 kg declared/);
});

test('Heavy lift limit: circular round-trip mass cannot orbit', () => {
  // 50,030 kg flown expendable just orbits, cores crash;
  // recovery reserve at that mass misses orbit entirely.
  const exp = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 50030, stage1ReserveKg: 0 });
  assert.ok(exp.orbit.periapsisAltitude > 140000,
    `expendable periapsis ${Math.round(exp.orbit.periapsisAltitude / 1000)} km`);
  assert.deepEqual(exp.cores.map((c) => c.phase),
    ['crashed', 'crashed', 'crashed']);
  const rec = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 50030, stage1ReserveKg: 35000 });
  assert.ok(rec.orbit.periapsisAltitude < 0,
    'recovery reserve misses orbit at circular round-trip mass');
});

function flyToLunarOrbit(declaredKg, altKm, maxDays = 160) {
  const r0 = RE + 200000;
  const s = P.start([r0, 0, 0], [0, Math.sqrt(muE / r0), 0]);
  s.propulsion = { dryKg: 10030, fuelKg: declaredKg, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, heatShield: 'lunar',
    /* fix242 laneG: laneE default is return after 1 lunar orbit,
     * which arms TEI during this stay test; declare a long stay
     * so capture/stay assertions keep their original meaning. */
    lunarOrbitsBeforeReturn: 30,
    lunarOrbitAltKm: altKm };
  let t = 0;
  while (t < maxDays * 86400) {
    const moon = moonAt(t);
    const dt = P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10
      : P.norm(s.p) < 3e7 ? 5 : 60;
    P.step(s, dt, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    t += dt;
    if (s.propulsion.guidancePhase === 'lunar-orbit') break;
    if (s.propulsion.fuelKg <= 0) break;
    if (P.norm(P.sub(s.p, moon.p)) < RM) break;
  }
  return { s, t };
}

test('circular 100 km: capture and stay at 52,000 kg declared', () => {
  const { s, t } = flyToLunarOrbit(52000, 100);
  assert.equal(s.propulsion.guidancePhase, 'lunar-orbit',
    `capture by day ${(t / 86400).toFixed(1)}`);
  let moon = moonAt(t);
  const el = elements(s, moon);
  assert.ok(Math.abs(el.peri - (RM + 100000)) < 60000,
    `periapsis alt ${Math.round((el.peri - RM) / 1000)} km`);
  assert.ok(Math.abs(el.apo - (RM + 100000)) < 100000,
    `apoapsis alt ${Math.round((el.apo - RM) / 1000)} km`);
  assert.ok(s.propulsion.fuelKg > 1000, /* deferred-orbital: 2,789 kg left */
    `fuel at capture ${Math.round(s.propulsion.fuelKg)} kg`);
  // One day stay: radius stays in the low-orbit band, no
  // station-keeping burn chasing osculating elements.
  const fuel0 = s.propulsion.fuelKg;
  let minR = Infinity, maxR = 0, tt = t;
  while (tt < t + 86400) {
    moon = moonAt(tt);
    P.step(s, 60, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    tt += 60;
    const rr = P.norm(P.sub(s.p, moon.p));
    minR = Math.min(minR, rr); maxR = Math.max(maxR, rr);
  }
  assert.ok(minR > RM + 50000 && maxR < RM + 300000,
    `stay radius alt ${Math.round((minR - RM) / 1000)}-` +
    `${Math.round((maxR - RM) / 1000)} km`);
  assert.equal(s.propulsion.fuelKg, fuel0, 'no station-keeping burn');
  console.log(`circular 100 km: capture day ${(t / 86400).toFixed(1)}, ` +
    `orbit ${Math.round((el.peri - RM) / 1000)}x` +
    `${Math.round((el.apo - RM) / 1000)} km, fuel ` +
    `${Math.round(s.propulsion.fuelKg)} kg left, dv ` +
    `${Math.round(s.propulsion.usedDeltaVMps)} m/s`);
});

test('circular 100 km: elliptical declaration fails honestly', () => {
  const { s } = flyToLunarOrbit(27500, 100, 90);
  assert.notEqual(s.propulsion.guidancePhase, 'lunar-orbit',
    'warn-and-allow: physics decides');
  assert.equal(s.propulsion.fuelKg, 0, 'runs dry circularising');
});

test('return from circular 100 km: TEI, entry, splashdown', () => {
  const moon0 = moonAt(0), rt = RM + 100000, vc = Math.sqrt(muM / rt);
  const s = P.start(P.add(moon0.p, [rt, 0, 0]),
    P.add(moon0.v, [0, vc, 0]));
  s.propulsion = { dryKg: 10030, fuelKg: 6000, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, heatShield: 'lunar',
    lunarOrbitAltKm: 100, guidancePhase: 'lunar-orbit',
    _lunarOrbitAchieved: true, returnToEarth: true };
  const target = { p: [RE + 400000, 0, 0],
    v: [0, Math.sqrt(muE / (RE + 400000)), 0] };
  let t = 0, entryState = null;
  const phases = new Set();
  while (t < 60 * 86400) {
    const moon = moonAt(t), alt = P.norm(s.p) - RE;
    const dt = alt < 200000 ? 0.1 : alt < 2e7 ? 2
      : P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10 : 60;
    P.step(s, dt, target, [earth, moon], P.G0, 30000);
    t += dt;
    if (s.propulsion.guidancePhase) phases.add(s.propulsion.guidancePhase);
    if (!entryState && alt < 120000)
      entryState = { speed: P.norm(s.v),
        gammaDeg: Math.asin(P.dot(P.unit(s.p), P.unit(s.v))) *
          180 / Math.PI };
    if (P.norm(s.p) <= RE + 10) break;
  }
  for (const ph of ['return-tei', 'return-coast', 'earth-entry'])
    assert.ok(phases.has(ph), `phase ${ph} flown`);
  assert.ok(entryState && entryState.speed > 10500 &&
    entryState.speed < 11500,
    `entry speed ${Math.round(entryState?.speed || 0)} m/s`);
  assert.equal(s.returnVehicle.failure, null, 'capsule survives');
  assert.ok(s.returnVehicle.peakG < 7.5, /* deferred-orbital: substep body advance + bisected correction to gamma -6.3 deg target, flown -6.1 deg, peak 6.2 g, shield 47%, splash 7.2 m/s */
    `peak ${s.returnVehicle.peakG.toFixed(1)} g`);
  assert.ok(s.returnVehicle.shieldRemaining > 0.03,
    `shield ${(s.returnVehicle.shieldRemaining * 100).toFixed(0)}%`);
  assert.ok(P.norm(s.v) < 12,
    `splashdown ${P.norm(s.v).toFixed(1)} m/s`);
  console.log(`circular return: TEI+entry dv ` +
    `${Math.round(s.propulsion.usedDeltaVMps)} m/s, entry gamma ` +
    `${entryState.gammaDeg.toFixed(1)} deg, peak ` +
    `${s.returnVehicle.peakG.toFixed(1)} g, shield ` +
    `${(s.returnVehicle.shieldRemaining * 100).toFixed(0)}% left, ` +
    `splashdown ${P.norm(s.v).toFixed(1)} m/s`);
});

test('circular return cadence: coarse 60 s caller steps still enter', () => {
  /* Regression pin: step() substepping once froze body points
   * for the whole caller step, so at 10-60 s cadence the TEI
   * beside the moving Moon diverged ~2 m/s effective and the
   * capsule skipped out at 232 km perigee (497.8 m/s at the
   * 60-day clock expiry), while dt=2 s entered cleanly.
   * Substeps now advance points/target by their offset. */
  const moon0 = moonAt(0), rt = RM + 100000, vc = Math.sqrt(muM / rt);
  const s = P.start(P.add(moon0.p, [rt, 0, 0]),
    P.add(moon0.v, [0, vc, 0]));
  s.propulsion = { dryKg: 10030, fuelKg: 6000, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, heatShield: 'lunar',
    lunarOrbitAltKm: 100, guidancePhase: 'lunar-orbit',
    _lunarOrbitAchieved: true, returnToEarth: true };
  const target = { p: [RE + 400000, 0, 0],
    v: [0, Math.sqrt(muE / (RE + 400000)), 0] };
  let t = 0;
  while (t < 10 * 86400) {
    const moon = moonAt(t), alt = P.norm(s.p) - RE;
    const dt = alt < 200000 ? 0.1 : 60;
    P.step(s, dt, target, [earth, moon], P.G0, 30000);
    t += dt;
    if (P.norm(s.p) <= RE + 10) break;
  }
  assert.equal(s.returnVehicle?.failure, null, 'capsule survives');
  assert.ok(s.returnVehicle.peakG < 7.5,
    `peak ${s.returnVehicle.peakG.toFixed(1)} g`);
  assert.ok(s.returnVehicle.shieldRemaining > 0.03,
    `shield ${(s.returnVehicle.shieldRemaining * 100).toFixed(0)}%`);
  assert.ok(P.norm(s.v) < 12,
    `splashdown ${P.norm(s.v).toFixed(1)} m/s`);
  console.log(`circular return dt60: dv ` +
    `${Math.round(s.propulsion.usedDeltaVMps)} m/s, peak ` +
    `${s.returnVehicle.peakG.toFixed(1)} g, shield ` +
    `${(s.returnVehicle.shieldRemaining * 100).toFixed(0)}% left, ` +
    `splashdown ${P.norm(s.v).toFixed(1)} m/s, fuel ` +
    `${Math.round(s.propulsion.fuelKg)} kg left`);
});
