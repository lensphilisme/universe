/* deep-local-90 Mars return proof (local only, headless).
 *
 * Deep-local-89 armed return-mars guidance but never flew
 * it end to end. This proof flies it: Mars capture orbit
 * (periapsis 400 km, apoapsis 200,000 km radius — the
 * orbit outbound capture produces) -> return press arming
 * -> departure-window wait in Mars orbit -> periapsis
 * escape -> heliocentric Lambert corrections -> Earth
 * entry interface -> parachutes -> splashdown.
 *
 * Epoch 2028-07-01: priced window departs ~40 days after
 * return press, ~340 day cruise, arrival v-infinity
 * ~3.55 km/s, entry ~11.7 km/s. Capture-orbit periapsis
 * velocity is oriented along the epoch Lambert departure
 * asymptote projected to the ecliptic (a stated initial
 * condition; probe flights with anti-aligned and arbitrary
 * orientations also splashed down at 3.32 / 2.96 km/s used,
 * because guidance escapes at low v-infinity and pays the
 * heliocentric correction).
 *
 * Configurations, honestly labelled:
 * - Sufficient: owner preset Crew Dragon, kit 24,938 kg +
 *   2,562 kg onboard = 27,500 kg fuel, dry 10,487 kg,
 *   lunar shield, Isp 300 s, 1,600 N, FULL tanks in Mars
 *   orbit. That arrival state is hypothetical: outbound
 *   Mars transfer already exceeds Falcon Heavy lift (see
 *   mars-transfer.test.mjs), so no flown trajectory in
 *   this sim arrives at Mars with full tanks. The proof
 *   is of the return mechanism and its delta-v price.
 * - Realistic Dragon fuel: onboard tank only, 2,562 kg,
 *   available delta-v 643 m/s. Flown below: it escapes
 *   Mars, burns its budget on the correction, and misses
 *   Earth by tens of Gm. Physics decides; nothing faked.
 * - Dragon + service module at the real ESM propellant
 *   capacity (8,600 kg, available 1,294 m/s) is priced
 *   numerically and also cannot fund the flown return.
 *
 * Life support, radiation and power for the ~380 day
 * return cruise are NOT modelled, as on the outbound
 * transfer. Entry uses the lunar-return shield; direct
 * entry, no capture burn at Earth. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';

const require = createRequire(import.meta.url);
const P = globalThis.UniversePhysics;
const Vehicles = require('../universe-vehicles.js');
const Astronomy = require('../lib/astronomy.browser.min.js');

const AU = 149597870700, EPS = 23.439281 * Math.PI / 180;
const CEPS = Math.cos(EPS), SEPS = Math.sin(EPS);
function conv(v) {
  const ye = v.y * CEPS + v.z * SEPS, ze = -v.y * SEPS + v.z * CEPS;
  return [v.x * AU, ze * AU, -ye * AU];
}
function bodyPos(id, ms) {
  if (id === 'sun') return [0, 0, 0];
  const name = { mercury: 'Mercury', venus: 'Venus', earth: 'Earth',
    mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn',
    uranus: 'Uranus', neptune: 'Neptune' }[id];
  if (name) return conv(Astronomy.HelioVector(name, new Date(ms)));
  const e = bodyPos('earth', ms);
  const gv = Astronomy.GeoVector('Moon', new Date(ms), false);
  const y = gv.y * CEPS + gv.z * SEPS, z = -gv.y * SEPS + gv.z * CEPS;
  return [e[0] + gv.x * AU, e[1] + z * AU, e[2] - y * AU];
}
const bodyVel = (id, ms) =>
  P.sub(bodyPos(id, ms + 500), bodyPos(id, ms - 500));
const IDS = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars',
  'jupiter', 'saturn', 'uranus', 'neptune'];
class Ephemeris {
  constructor(epochMs, days) {
    this.step = 0.25 * 86400; this.tables = {};
    const n = Math.ceil(days / 0.25) + 2;
    for (const id of IDS) {
      const rows = [];
      for (let i = 0; i < n; i++) {
        const ms = epochMs + i * this.step * 1000;
        rows.push({ p: bodyPos(id, ms), v: bodyVel(id, ms) });
      }
      this.tables[id] = rows;
    }
  }
  state(id, t) {
    if (id === 'sun') return { p: [0, 0, 0], v: [0, 0, 0] };
    const rows = this.tables[id];
    const x = Math.max(0, Math.min(rows.length - 1.001, t / this.step));
    const i = Math.floor(x), f = x - i, h = this.step;
    const a = rows[i], b = rows[i + 1];
    const h00 = 2 * f ** 3 - 3 * f ** 2 + 1, h10 = f ** 3 - 2 * f ** 2 + f;
    const h01 = -2 * f ** 3 + 3 * f ** 2, h11 = f ** 3 - f ** 2;
    const dh00 = 6 * f ** 2 - 6 * f, dh10 = 3 * f ** 2 - 4 * f + 1;
    const dh01 = -6 * f ** 2 + 6 * f, dh11 = 3 * f ** 2 - 2 * f;
    return {
      p: [0, 1, 2].map(k => h00 * a.p[k] + h10 * h * a.v[k] +
        h01 * b.p[k] + h11 * h * b.v[k]),
      v: [0, 1, 2].map(k => (dh00 * a.p[k] + dh01 * b.p[k]) / h +
        dh10 * a.v[k] + dh11 * b.v[k]),
    };
  }
  points(t) {
    return IDS.map(id => {
      const { p, v } = this.state(id, t), b = P.bodies[id];
      return { id, p, v, mu: b[1], radius: b[0] };
    });
  }
}

const EPOCH = Date.parse('2028-07-01T00:00:00Z');
const muS = P.bodies.sun[1], muM = P.bodies.mars[1];

function flyReturn(plan, maxDays) {
  const eph = new Ephemeris(EPOCH, maxDays + 2);
  const mars0 = eph.state('mars', 0), earth0 = eph.state('earth', 0);
  /* Capture orbit orientation: periapsis velocity along the
   * epoch Lambert departure asymptote (ecliptic projection). */
  let best0 = null;
  for (let tofD = 140; tofD <= 400; tofD += 5) {
    const arr = P.keplerPropagate(earth0.p, earth0.v, muS, tofD * 86400);
    const sol = P.lambertTransfer(mars0.p, arr.p, tofD * 86400, muS);
    if (!sol) continue;
    const vd = P.sub(sol.v1, mars0.v), c = P.norm(vd);
    if (!best0 || c < best0.c) best0 = { c, vd };
  }
  const rp = P.bodies.mars[0] + 400000, ra = 2e8, a = (rp + ra) / 2;
  const vp = Math.sqrt(muM * (2 / rp - 1 / a));
  const u = P.unit([best0.vd[0], 0, best0.vd[2]]);
  const rdir = P.unit(P.cross(u, [0, 1, 0]));
  const s = P.start(P.add(mars0.p, P.mul(rdir, rp)),
    P.add(mars0.v, P.mul(u, vp)));
  s.propulsion = { dryKg: plan.dryKg, fuelKg: plan.fuelKg,
    ispS: plan.ispS, thrustN: plan.thrustN, usedDeltaVMps: 0,
    destinationId: 'mars', guidancePhase: 'mars-orbit',
    heatShield: 'lunar', spacecraft: plan.spacecraft };
  /* Return press, exactly as app.js arms it. */
  s.propulsion.returnToEarth = true;
  s.propulsion.guidancePhase =
    P.returnPhaseFor(s.propulsion.guidancePhase, 'mars');
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = plan.dryKg + plan.fuelKg;
  s.returnVehicle.autoArmedEntry = false;

  let t = 0, escapeDay = null, entry = null, splash = null;
  let minEarthAlt = Infinity, minMarsAlt = Infinity;
  let departDay = null, arrivalDay = null, waitBurnDv = null;
  const phases = new Set();
  while (t < maxDays * 86400) {
    const pts = eph.points(t), earth = eph.state('earth', t);
    const near = Math.min(...pts.map(b =>
      Math.max(0, P.norm(P.sub(b.p, s.p)) - b.radius)));
    const gp = s.propulsion.guidancePhase;
    let dt = near < 2e7 ? 5 : near < 1e8 ? 20 : 60;
    if (['earth-entry', 'return-coast', 'return-correction',
      'return-deorbit'].includes(gp)) dt = Math.min(dt, 20);
    P.step(s, dt, { p: earth.p, v: earth.v }, pts, P.G0, 30000);
    t += dt;
    const earth2 = eph.state('earth', t), mars2 = eph.state('mars', t);
    const rE = P.sub(s.p, earth2.p), vE = P.sub(s.v, earth2.v);
    const altE = P.norm(rE) - P.bodies.earth[0];
    minEarthAlt = Math.min(minEarthAlt, altE);
    minMarsAlt = Math.min(minMarsAlt,
      P.norm(P.sub(s.p, mars2.p)) - P.bodies.mars[0]);
    phases.add(s.propulsion.guidancePhase);
    if (departDay === null &&
        s.propulsion._retMarsDepartAt !== undefined) {
      departDay = s.propulsion._retMarsDepartAt / 86400;
      arrivalDay = s.propulsion._retMarsArrivalAt / 86400;
    }
    if (waitBurnDv === null && t >= 30 * 86400)
      waitBurnDv = s.propulsion.usedDeltaVMps;
    if (escapeDay === null) {
      const rM = P.sub(s.p, mars2.p), vM = P.sub(s.v, mars2.v);
      if (P.norm(vM) ** 2 / 2 - muM / P.norm(rM) >= 0)
        escapeDay = t / 86400;
    }
    const vr = P.dot(rE, vE) / P.norm(rE);
    if (!entry && altE < 130000 && vr < 0)
      entry = { day: t / 86400, speed: P.norm(vE),
        gammaDeg: Math.asin(vr / P.norm(vE)) * 180 / Math.PI };
    if (entry && altE <= 10) {
      splash = { day: t / 86400, speed: P.norm(vE) };
      break;
    }
    if (altE < 0) break;
  }
  return { s, tDays: t / 86400, escapeDay, entry, splash,
    minEarthAlt, minMarsAlt, departDay, arrivalDay, waitBurnDv,
    phases, usedDv: s.propulsion.usedDeltaVMps,
    fuelLeft: s.propulsion.fuelKg, rv: s.returnVehicle };
}

test('delta-v budget: realistic Dragon fuel cannot fund Mars return', () => {
  const real = Vehicles.plan(0, 12519, 'mars', 'lunar', 'crew-dragon');
  assert.equal(real.fuelKg, 2562, 'onboard tank only');
  assert.ok(real.dvMps > 600 && real.dvMps < 700,
    `real Dragon available ${Math.round(real.dvMps)} m/s`);
  const sm = Vehicles.plan(8600, 12519, 'mars', 'lunar', 'dragon-sm');
  assert.ok(sm.dvMps > 1200 && sm.dvMps < 1400,
    `ESM-capacity available ${Math.round(sm.dvMps)} m/s`);
  const owner = Vehicles.plan(24938, 12519, 'mars', 'lunar',
    'crew-dragon');
  assert.equal(owner.fuelKg, 27500);
  assert.ok(owner.dvMps > 3700 && owner.dvMps < 3900,
    `owner preset available ${Math.round(owner.dvMps)} m/s`);
  /* Priced departure v-infinity for the proof window, and
   * the ideal periapsis escape burn to reach it from the
   * capture orbit: even that single burn exceeds the real
   * Dragon tank, before any heliocentric correction. */
  const mars = { p: bodyPos('mars', EPOCH), v: bodyVel('mars', EPOCH) };
  const earth = { p: bodyPos('earth', EPOCH), v: bodyVel('earth', EPOCH) };
  const dep = P.keplerPropagate(mars.p, mars.v, muS, 40 * 86400);
  const arr = P.keplerPropagate(earth.p, earth.v, muS, 380 * 86400);
  const sol = P.lambertTransfer(dep.p, arr.p, 340 * 86400, muS);
  const vinfDep = P.norm(P.sub(sol.v1, dep.v));
  const vinfArr = P.norm(P.sub(sol.v2, arr.v));
  assert.ok(vinfDep > 2400 && vinfDep < 2800,
    `departure v-infinity ${Math.round(vinfDep)} m/s`);
  assert.ok(vinfArr > 3300 && vinfArr < 3800,
    `arrival v-infinity ${Math.round(vinfArr)} m/s`);
  const rp = P.bodies.mars[0] + 400000, ra = 2e8, a = (rp + ra) / 2;
  const vp = Math.sqrt(muM * (2 / rp - 1 / a));
  const escapeDv = Math.sqrt(2 * muM / rp + vinfDep ** 2) - vp;
  assert.ok(escapeDv > real.dvMps,
    `ideal escape burn ${Math.round(escapeDv)} m/s alone ` +
    `exceeds real tank ${Math.round(real.dvMps)} m/s`);
});

test('sufficient configuration flies Mars orbit to splashdown', () => {
  const owner = Vehicles.plan(24938, 12519, 'mars', 'lunar',
    'crew-dragon');
  const r = flyReturn(owner, 450);
  /* Window wait in Mars orbit: priced departure ~40 d,
   * arrival ~380 d, only periapsis maintenance burned
   * while waiting (solar tide decays capture periapsis
   * 400 -> 92 km in two orbits unmaintained). */
  assert.ok(r.departDay > 20 && r.departDay < 80,
    `departure window day ${r.departDay}`);
  assert.ok(r.arrivalDay > 340 && r.arrivalDay < 420,
    `arrival day ${r.arrivalDay}`);
  assert.ok(r.waitBurnDv <= 15,
    `wait maintenance ${r.waitBurnDv.toFixed(1)} m/s`);
  assert.ok(r.minMarsAlt > 200000,
    `Mars periapsis kept ${(r.minMarsAlt / 1000).toFixed(0)} km alt`);
  assert.ok(r.escapeDay > 25 && r.escapeDay < 60,
    `escape day ${r.escapeDay.toFixed(1)}`);
  assert.ok(r.phases.has('return-mars') &&
    r.phases.has('return-coast') && r.phases.has('earth-entry'),
    [...r.phases].join(','));
  /* Flown price: ~3.09 km/s of the 3.79 km/s available. */
  assert.ok(r.usedDv > 2800 && r.usedDv < 3400,
    `used ${Math.round(r.usedDv)} m/s`);
  assert.ok(r.fuelLeft > 1000, `fuel left ${Math.round(r.fuelLeft)} kg`);
  assert.ok(r.entry, 'entry interface reached');
  assert.ok(r.entry.day > 360 && r.entry.day < 400,
    `entry day ${r.entry.day.toFixed(1)}`);
  assert.ok(r.entry.speed > 11400 && r.entry.speed < 12000,
    `entry speed ${Math.round(r.entry.speed)} m/s`);
  assert.ok(r.entry.gammaDeg < -5.5 && r.entry.gammaDeg > -9,
    `entry gamma ${r.entry.gammaDeg.toFixed(2)} deg`);
  assert.equal(r.rv.failure, null, 'capsule survives');
  assert.ok(r.rv.peakG > 4 && r.rv.peakG < 12,
    `peak ${r.rv.peakG.toFixed(1)} g`);
  assert.ok(r.rv.shieldRemaining > 0.15 &&
    r.rv.shieldRemaining < 0.7,
    `shield ${(r.rv.shieldRemaining * 100).toFixed(0)}% left`);
  assert.ok(r.splash, 'splashdown reached');
  assert.ok(r.splash.speed < 12,
    `splashdown ${r.splash.speed.toFixed(1)} m/s`);
});

test('realistic Dragon fuel escapes Mars and misses Earth', () => {
  const real = Vehicles.plan(0, 12519, 'mars', 'lunar', 'crew-dragon');
  const r = flyReturn(real, 460);
  assert.ok(r.escapeDay !== null, 'escapes Mars on the real tank');
  assert.equal(r.entry, null, 'no Earth entry: physics decides');
  assert.ok(r.minEarthAlt > 5e10,
    `Earth miss ${(r.minEarthAlt / 1e9).toFixed(0)} Gm`);
  assert.ok(r.usedDv <= real.dvMps,
    `used ${Math.round(r.usedDv)} of ${Math.round(real.dvMps)} m/s`);
  assert.ok(r.fuelLeft > 0,
    `correction reserve kept ${Math.round(r.fuelLeft)} kg`);
});

test('mars-orbit periapsis maintenance before return press', () => {
  /* Capture orbit left waiting: solar tide decays periapsis
   * (proof above), so mars-orbit itself now flies the same
   * apoapsis maintenance return-mars flies. Synthetic
   * fixture: Mars on a circular heliocentric orbit, ship at
   * capture-orbit apoapsis. */
  const muMars = P.bodies.mars[1], RMars = P.bodies.mars[0];
  const marsP = [1.52 * AU, 0, 0];
  const marsV = [0, Math.sqrt(P.bodies.sun[1] / (1.52 * AU)), 0];
  const earthP = [AU, 0, 0];
  const earthV = [0, Math.sqrt(P.bodies.sun[1] / AU), 0];
  const pts = [
    { id: 'sun', p: [0, 0, 0], v: [0, 0, 0],
      mu: P.bodies.sun[1], radius: P.bodies.sun[0] },
    { id: 'earth', p: earthP, v: earthV,
      mu: P.bodies.earth[1], radius: P.bodies.earth[0] },
    { id: 'moon', p: [earthP[0] + 384400000, 0, 0],
      v: [0, earthV[1] + 1022, 0],
      mu: P.bodies.moon[1], radius: P.bodies.moon[0] },
    { id: 'mars', p: marsP, v: marsV, mu: muMars, radius: RMars }];
  const atApoapsis = periAltKm => {
    const apo = 2e8, peri = RMars + periAltKm * 1000;
    const a = (apo + peri) / 2;
    const vApo = Math.sqrt(muMars * (2 / apo - 1 / a));
    const s = P.start([marsP[0] + apo, 0, 0],
      [0, marsV[1] + vApo, 0]);
    s.propulsion = { dryKg: 10487, fuelKg: 27500, ispS: 300,
      thrustN: 1600, usedDeltaVMps: 0, destinationId: 'mars',
      guidancePhase: 'mars-orbit',
      _marsPlan: { escapeAt: 0, leadDays: 0 } };
    return s;
  };
  /* Decayed periapsis (200 km): maintenance burns, capped. */
  const decayed = atApoapsis(200);
  for (let i = 0; i < 30; i++)
    P.step(decayed, 60, { p: marsP, v: marsV }, pts, P.G0, 30000);
  assert.equal(decayed.propulsion.guidancePhase, 'mars-orbit');
  assert.ok(decayed.propulsion.usedDeltaVMps > 0,
    'maintenance burn flies');
  assert.ok(decayed.propulsion.usedDeltaVMps < 20,
    `capped per pass, used ${decayed.propulsion.usedDeltaVMps}`);
  /* Healthy periapsis (400 km): pure coast, no burn. */
  const healthy = atApoapsis(400);
  for (let i = 0; i < 30; i++)
    P.step(healthy, 60, { p: marsP, v: marsV }, pts, P.G0, 30000);
  assert.equal(healthy.propulsion.usedDeltaVMps, 0);
});
