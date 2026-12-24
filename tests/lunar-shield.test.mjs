import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Falcon from '../universe-falcon.js';
import '../universe-physics.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../tools/shell.html', import.meta.url), 'utf8');
const RE = P.bodies.earth[0], muE = P.bodies.earth[1];
const muM = P.bodies.moon[1], RM = P.bodies.moon[0];
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: RE };
const moonFar = { id: 'moon', p: [384400000, 0, 0], v: [0, 1022, 0],
  mu: muM, radius: RM };

/* Owner decision 2026-12-13: build the lunar-rated shield
 * variant, honestly. PICA-X class ablative over the 3.7 m
 * shield (10.75 m2): capacity = ablative mass x effective heat
 * of ablation (10 MJ/kg net absorbed, stated assumption) /
 * area. LEO shield 320 kg (~300 MJ/m2, ~11 cm) reproduces the
 * prior model exactly; lunar shield 850 kg (~790 MJ/m2,
 * ~29 cm) costs +530 kg dry mass in the fuel plan. Damage is
 * the consumed fraction of the fitted shield. Warn-and-allow:
 * lunar return on the LEO shield still breaks up. */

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
  const phases = new Set();
  let t = 0;
  while (t < 7200) {
    const dt = P.norm(s.p) - RE < 200000 ? 0.1 : 2;
    P.step(s, dt, target, [earth, moonFar], P.G0, 30000);
    t += dt;
    phases.add(s.returnVehicle.phase);
    if (P.norm(s.p) <= RE + 10) break;
  }
  return { speed: P.norm(s.v), phases, rv: s.returnVehicle };
}

test('shield sizing: capacity from ablative mass, mass accounted', () => {
  const leo = P.heatShields.leo, lunar = P.heatShields.lunar;
  assert.equal(leo.ablativeKg, 320);
  assert.equal(lunar.ablativeKg, 850);
  assert.equal(lunar.extraDryKg, 530);
  assert.ok(Math.abs(leo.capacityJm2 / 1e6 - 298) < 5,
    `LEO capacity ${Math.round(leo.capacityJm2 / 1e6)} MJ/m2`);
  assert.ok(Math.abs(lunar.capacityJm2 / 1e6 - 791) < 5,
    `lunar capacity ${Math.round(lunar.capacityJm2 / 1e6)} MJ/m2`);
  assert.ok(lunar.thicknessM > 0.27 && lunar.thicknessM < 0.31);
  assert.ok(leo.thicknessM > 0.10 && leo.thicknessM < 0.12);
  assert.match(index, /id="lcHeatShield"/);
  assert.match(app, /Lunar-return \(850 kg ablative, \+530 kg dry mass/);
});

test('nominal LEO entry passes on both shields', () => {
  for (const [shield, dry] of [['leo', 9500], ['lunar', 10030]]) {
    const r = entry(7800, -1.5, shield, dry);
    assert.equal(r.rv.failure, null, `${shield} survives LEO entry`);
    assert.ok(r.phases.has('drogue') && r.phases.has('main'),
      `${shield} chutes deploy`);
    assert.ok(r.speed < 12, `${shield} splashdown ${r.speed.toFixed(1)} m/s`);
    assert.ok(r.rv.shieldRemaining > 0,
      `${shield} shield remaining ${r.rv.shieldRemaining.toFixed(2)}`);
  }
});

test('lunar entry: LEO shield breaks up, lunar shield splashes down', () => {
  const leo = entry(10990, -6.8, 'leo', 9500);
  assert.equal(leo.rv.failure, 'thermal-breakup',
    'warn-and-allow: physics decides');
  const lunar = entry(10990, -6.8, 'lunar', 10030);
  assert.equal(lunar.rv.failure, null);
  assert.ok(lunar.phases.has('drogue') && lunar.phases.has('main'),
    'drogue and main deploy');
  assert.ok(lunar.speed < 12,
    `splashdown ${lunar.speed.toFixed(1)} m/s survivable`);
  /* M12 energy-balance ablation: damage = integrated heat
   * load / capacity (plus peak-flux excess), replacing the
   * temperature/g proxy that read ~23% left. Lunar entry
   * heat load ~420 MJ/m2 vs 791 MJ/m2 lunar capacity reads
   * ~48% left; LEO shield (298 MJ/m2) still breaks up. */
  assert.ok(lunar.rv.shieldRemaining > 0.1 &&
    lunar.rv.shieldRemaining < 0.6,
    `shield remaining ${(lunar.rv.shieldRemaining * 100).toFixed(0)}%`);
  assert.ok(lunar.rv.peakHeatWm2 > 3.5e6 &&
    lunar.rv.peakHeatWm2 < 5.5e6,
    `peak heat ${(lunar.rv.peakHeatWm2 / 1e6).toFixed(2)} MW/m2`);
});

test('Heavy lifts lunar-shield round-trip mass, all cores recover', () => {
  // 27,500 kg declared + 10,030 kg dry (lunar shield) = 37,530 kg
  // flown; reserve 30 t/core (US76 + LC-39A recalibration:
  // 180x203 km, all cores recovered — panel states 30).
  const m = Falcon.runMission({ vehicle: 'falcon-heavy',
    dragonMassKg: 37530, stage1ReserveKg: 30000 });
  assert.ok(m.orbit.periapsisAltitude > 150000,
    `periapsis ${Math.round(m.orbit.periapsisAltitude / 1000)} km`);
  assert.deepEqual(m.cores.map((c) => c.phase),
    ['landed', 'landed', 'landed']);
});

// Controlled planar fixture. The older end-to-end case uses a lighter capsule.
function flyToMoon(dryKg) {
  const moonDist = 384400000, rate = Math.sqrt(muE / moonDist ** 3);
  const moonAt = (t) => {
    const a = 0.7 + rate * t;
    return { id: 'moon',
      p: [moonDist * Math.cos(a), moonDist * Math.sin(a), 0],
      v: [-moonDist * rate * Math.sin(a),
        moonDist * rate * Math.cos(a), 0],
      mu: muM, radius: RM };
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const r0 = RE + 200000;
  const s = P.start([r0, 0, 0], [0, Math.sqrt(muE / r0), 0]);
  s.propulsion = { dryKg, fuelKg: 27500, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, heatShield: 'lunar' };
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
  return {s, t, moonAt, phases};
}

test('Heavy preset dry mass survives unpriced transfer prediction and prices the return', () => {
  const {s, t, moonAt, phases} = flyToMoon(12519 - 2562 + 850 - 320);
  const moon = moonAt(t);
  const distance = P.norm(P.sub(s.p, moon.p));
  const energy = P.norm(P.sub(s.v, moon.v)) ** 2 / 2 - muM / distance;
  assert.ok(phases.has('transfer') && phases.has('arrival'));
  assert.ok(distance > RM && energy < 0);
  const g = s.propulsion, price = g._captureTeiPrice;
  assert.ok(g.fuelKg > 0 && g.fuelKg < 27500);
  assert.ok(Math.abs(price.availDvMps - 300 * P.G0 * Math.log1p(g.fuelKg / g.dryKg)) < 0.1);
  assert.ok(Number.isFinite(price.teiNeedMps) && price.teiNeedMps > 0);
  assert.equal(price.feasible, price.marginMps >= 0);
  console.log('Preset capture in planar fixture', {day:t/86400, fuelKg:g.fuelKg,
    availableMps:price.availDvMps, returnEstimateMps:price.teiNeedMps});
});

test('Moon round trip with lunar shield: capture, TEI, splashdown', () => {
  let {s, t, moonAt, phases} = flyToMoon(10030);
  const captureDay = t / 86400;
  // One full lunar orbit stay, as in the LEO-shield proof.
  let moon = moonAt(t);
  const rM = P.sub(s.p, moon.p), vM = P.sub(s.v, moon.v);
  const epsM = P.norm(vM) ** 2 / 2 - muM / P.norm(rM);
  const aM = -muM / (2 * epsM);
  const periodS = 2 * Math.PI * Math.sqrt(aM ** 3 / muM);
  const stayEnd = t + periodS;
  while (t < stayEnd) {
    moon = moonAt(t);
    P.step(s, 60, { p: moon.p, v: moon.v }, [earth, moon], P.G0, 30000);
    t += 60;
  }
  s.propulsion.returnToEarth = true;
  const target = { p: [RE + 400000, 0, 0],
    v: [0, Math.sqrt(muE / (RE + 400000)), 0] };
  let entryState = null, splash = null;
  const retStart = t, chutePhases = new Set();
  while (t < retStart + 90 * 86400) {
    moon = moonAt(t);
    const earthAlt = P.norm(s.p) - RE;
    const dt = earthAlt < 200000 ? 0.1 : earthAlt < 2e7 ? 2
      : P.norm(P.sub(s.p, moon.p)) < 8e7 ? 10 : 60;
    P.step(s, dt, target, [earth, moon], P.G0, 30000);
    t += dt;
    if (s.propulsion.guidancePhase) phases.add(s.propulsion.guidancePhase);
    if (s.returnVehicle) chutePhases.add(s.returnVehicle.phase);
    if (!entryState && earthAlt < 120000) {
      entryState = { speed: P.norm(s.v),
        gammaDeg: Math.asin(P.dot(P.unit(s.p), P.unit(s.v))) *
          180 / Math.PI };
    }
    if (P.norm(s.p) <= RE + 10) {
      splash = { speed: P.norm(s.v), rv: s.returnVehicle };
      break;
    }
  }
  for (const ph of ['return-wait', 'return-tei', 'return-coast',
    'earth-entry'])
    assert.ok(phases.has(ph), `phase ${ph} flown`);
  assert.ok(entryState && entryState.speed > 10500 &&
    entryState.speed < 11500,
    `entry speed ${Math.round(entryState?.speed || 0)} m/s`);
  assert.ok(splash, 'reached the surface');
  assert.equal(splash.rv.failure, null, 'capsule survives entry');
  assert.equal(splash.rv.shield, 'lunar');
  assert.ok(chutePhases.has('drogue') && chutePhases.has('main'),
    'drogue and main deployed');
  assert.ok(splash.speed < 12,
    `splashdown ${splash.speed.toFixed(1)} m/s`);
  assert.ok(splash.rv.shieldRemaining > 0.05,
    `shield remaining ${(splash.rv.shieldRemaining * 100).toFixed(0)}%`);
  assert.ok(s.propulsion.fuelKg > 0,
    `fuel remaining ${Math.round(s.propulsion.fuelKg)} kg`);
  console.log(`round trip: capture day ${captureDay.toFixed(1)}, ` +
    `entry day ${(t / 86400).toFixed(1)} at ` +
    `${Math.round(entryState.speed)} m/s gamma ` +
    `${entryState.gammaDeg.toFixed(1)} deg, peak ` +
    `${splash.rv.peakG.toFixed(1)} g, peak heat ` +
    `${(splash.rv.peakHeatWm2 / 1e6).toFixed(2)} MW/m2, shield ` +
    `${(splash.rv.shieldRemaining * 100).toFixed(0)}% left, ` +
    `splashdown ${splash.speed.toFixed(1)} m/s, fuel ` +
    `${Math.round(s.propulsion.fuelKg)} kg left, dv ` +
    `${Math.round(s.propulsion.usedDeltaVMps)} m/s`);
});
