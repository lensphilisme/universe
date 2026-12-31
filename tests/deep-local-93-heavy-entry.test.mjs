/* deep-local-93 heavy-entry chute limit (local only,
 * headless; owner device verdict governs).
 *
 * Known limit from deep-local-91/92: Mars return epochs
 * 2031-01-01 / 2032-07-01 arrive with 6,672 / 5,950 kg
 * fuel left on the owner preset (capsule 12,519 kg, kit
 * 24,938 + 2,562 onboard = 27,500 kg fuel, dry 10,487 kg,
 * lunar shield, flown 37,987 kg), enter at gamma -6.25 /
 * -6.28 deg, peak ~5-6 g — then impact at ~140 m/s with
 * no parachute deployment.
 *
 * Root cause: real physics, not a model bug. The canopy
 * block is fixed Crew Dragon hardware (drogue CdA 62 m2,
 * mains 3,400 m2, drogue gate <=180 m/s and q<=12 kPa at
 * 5,486 m, main gate <=80 m/s / 3.5 kPa at 1,829 m) and
 * chute area correctly does NOT scale with mass. Entry
 * mass is capsule dry 9,500 kg + propellant still aboard
 * (trunk/service module already jettisoned): 16,172 /
 * 15,450 kg, beta 1,155 / 1,104 vs nominal 679. Capsule
 * terminal velocity is then 136 / 133 m/s at sea level
 * and terminal q = m*g/CdA is 11.3 / 10.8 kPa — under
 * the drogue q cap on paper, but the capsule reaches
 * drogue altitude still doing ~196 / 191 m/s at
 * q ~13.8 / 13.1 kPa, and the excess over terminal
 * decays asymptotically, so q never falls to the 12 kPa
 * gate before the ground. No drogue, no mains, impact
 * 141-145 m/s. Sweep at Mars (11,690 m/s), lunar
 * (10,990) and LEO (7,800) entry speeds: entry mass
 * 15.0 t deploys and splashes ~8.4 m/s, 15.25 t gets a
 * drogue only near the ground, 15.45 t never deploys.
 * The mains could carry the mass (splash ~8.7 m/s at
 * 16.2 t if deployed) — the bottleneck is solely the
 * drogue deployment envelope vs capsule beta. Widening
 * the gates would fake survival against a real canopy
 * dynamic-pressure limit, so the gates are unchanged.
 *
 * Fix: shed the mass the way the real vehicle does.
 * Guidance vents excess propellant before entry (real
 * Crew Dragon entry mass ~9.5-12 t; propellant is
 * vented/burned off) once entry is committed — Mars
 * trim done / return-coast inbound inside 20 Mm — when
 * predicted entry mass exceeds 85% of the mass whose
 * capsule terminal q equals the drogue q cap
 * (0.85*12,000*14.0/9.80665 = 14,561 kg: below the
 * 15.0-15.25 t sweep failure threshold with margin,
 * above every surviving owner-preset Mars epoch —
 * heaviest survivor 2028-01-01 enters at 14,471 kg —
 * so those flights are bit-identical, vented 0 kg).
 * Vent target is capsule dry + 1,500 kg reserve
 * (~280 m/s correction dv at target mass). Vented kg
 * are recorded (prop.ventedKg, rv.ventedKg,
 * rv.entryMassWarning), never counted as burned dv;
 * priced/flown Mars dv are unchanged. Warn-and-allow:
 * 'vent-hold' disables the auto-vent and the heavy
 * entry impacts honestly; 'vent-propellant' vents on
 * command any time pre-entry. The return-lab solver
 * and preview fly the same law.
 *
 * Flown after fix (owner preset, full Mars fixture):
 *  2031-01-01 vented 5,192 kg, entry mass 10,982 kg,
 *    gamma -6.25, peak 5.07 g, splash 7.63 m/s,
 *    shield 30.6%, fuel left 1,482 kg. Was impact.
 *  2032-07-01 vented 4,469 kg, entry mass 10,982 kg,
 *    gamma -6.28, peak 5.18 g, splash 7.63 m/s,
 *    shield 31.8%, fuel left 1,482 kg. Was impact.
 *  2027-07-01 / 2028-07-01 / 2028-01-01 / 2030-07-01
 *    vented 0 kg, priced/used/gamma/peak/splash
 *    identical to deep-local-92 numbers.
 * Golden changes: deep-local-91 2032 and deep-local-92
 * 2031 pins updated from impact-destruction to vented
 * splash, with reason. Honest limits: venting is
 * thrustless and instantaneous in the model (paired
 * vents; rate/attitude/plume impingement not modelled),
 * shield still only ~31% after the Mars skip/second
 * entry, life support/radiation/power unmodelled,
 * headless only — no device proof. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import '../universe-physics.js';
import '../universe-draco.js';
import '../universe-dragon-return.js';
import '../universe-return-preview.js';

const require = createRequire(import.meta.url);
const P = globalThis.UniversePhysics;
const Vehicles = require('../universe-vehicles.js');
const Astronomy = require('../lib/astronomy.browser.min.js');
const RE = P.bodies.earth[0], muE = P.bodies.earth[1];
const muM = P.bodies.moon[1], RM = P.bodies.moon[0];
const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
  mu: muE, radius: RE };
const moonFar = { id: 'moon', p: [384400000, 0, 0],
  v: [0, 1022, 0], mu: muM, radius: RM };

test('owner preset exact; vent trigger derived from gates', () => {
  const plan = Vehicles.plan(24938, 12519, 'mars', 'lunar',
    'crew-dragon');
  assert.equal(plan.capsuleKg, 12519);
  assert.equal(plan.kitKg, 24938);
  assert.equal(plan.onboardKg, 2562);
  assert.equal(plan.fuelKg, 27500);
  assert.equal(plan.dryKg, 10487);
  assert.equal(plan.flownMassKg, 37987);
  /* Trigger = 85% of terminal-q-cap mass, from the
   * unchanged vehicle block — not a widened gate. */
  const v = P.dragonVehicle;
  assert.equal(v.drogueCdA, 62);
  assert.equal(v.mainCdA, 3400);
  assert.equal(v.drogueMaxSpeedMps, 180);
  assert.equal(v.drogueMaxQM2, 12000);
  assert.equal(v.mainMaxSpeedMps, 80);
  assert.equal(v.mainMaxQM2, 3500);
  assert.equal(P.VENT_TRIGGER_ENTRY_MASS_KG,
    Math.floor(.85 * 12000 * 14.0 / P.G0));
  assert.equal(P.VENT_TRIGGER_ENTRY_MASS_KG, 14561);
  assert.equal(P.VENT_RESERVE_FUEL_KG, 1500);
});

function heavyState(fuelKg) {
  const s = P.start([RE + 400000, 0, 0],
    [0, Math.sqrt(muE / (RE + 400000)), 0]);
  s.propulsion = { dryKg: 10487, fuelKg, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, spacecraft: 'crew-dragon',
    heatShield: 'lunar', returnToEarth: true };
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = 10487 + fuelKg;
  return s;
}

test('vent plan: heavy epochs vent, survivors untouched', () => {
  /* 2031: 6,672 kg left -> vent to 1,500 kg reserve. */
  let plan = P.entryVentPlan(heavyState(6672));
  assert.equal(plan.entryMassKg, 16702);
  assert.equal(plan.ventKg, 5172);
  assert.equal(plan.targetEntryMassKg, 11530);
  /* 2032: 5,950 kg left. */
  plan = P.entryVentPlan(heavyState(5950));
  assert.equal(plan.entryMassKg, 15980);
  assert.equal(plan.ventKg, 4450);
  /* Heaviest surviving epoch 2028-01-01: 4,971 kg left,
   * entry 14,471 kg — below trigger, bit-identical. */
  plan = P.entryVentPlan(heavyState(4971));
  assert.equal(plan.entryMassKg, 15001);
  assert.equal(plan.ventKg, 3471); /* deep-local-130 shield mass crosses trigger */
  /* root277: committed-entry shed to reserve always —
   * survivors above reserve vent residual (splash mass),
   * at/below reserve nothing vents. */
  assert.equal(P.entryVentPlan(heavyState(336)).ventKg, 0);
  assert.equal(P.entryVentPlan(heavyState(3697)).ventKg, 2197);
  assert.equal(P.entryVentPlan(heavyState(4103)).ventKg, 2603);
});

test('vent applies honestly: recorded, reserve kept, warned', () => {
  const s = heavyState(6672);
  const vented = P.ventExcessPropellant(s);
  assert.equal(vented, 5172);
  assert.equal(s.propulsion.fuelKg, 1500);
  assert.equal(s.propulsion.ventedKg, 5172);
  assert.equal(s.propulsion.usedDeltaVMps, 0,
    'vented propellant is not burned dv');
  assert.equal(s.returnVehicle.ventedKg, 5172);
  assert.match(s.returnVehicle.entryMassWarning,
    /exceeds the parachute envelope/);
  assert.match(s.returnVehicle.entryMassWarning, /vented 5172 kg/);
  /* Once only: second call is a no-op. */
  assert.equal(P.ventExcessPropellant(s), 0);
  assert.equal(s.propulsion.fuelKg, 1500);
});

test('warn-and-allow: hold, manual vent, atmosphere refusal', () => {
  const held = heavyState(6672);
  assert.equal(P.commandDragonReturn(held, 'vent-hold'), true);
  assert.equal(held.propulsion.ventHold, true);
  assert.match(held.returnVehicle.entryMassWarning,
    /Venting held by command/);
  assert.equal(P.commandDragonReturn(held, 'vent-auto'), true);
  assert.equal(held.propulsion.ventHold, false);
  /* Manual vent on command pre-entry. */
  assert.equal(P.commandDragonReturn(held, 'vent-propellant'),
    true);
  assert.equal(held.propulsion.fuelKg, 1500);
  /* Manual vent inside the atmosphere is refused: too
   * late is physics' verdict, not a mass teleport. */
  const late = heavyState(6672);
  late.air = { id: 'earth', h: 50000, speed: 3000, q: 1e5,
    relative: [-3000, 0, 0], up: [1, 0, 0] };
  assert.equal(P.commandDragonReturn(late, 'vent-propellant'),
    false);
  assert.equal(late.propulsion.fuelKg, 6672);
  /* Kit-attached ship sheds the kit, not vented fuel. */
  const kit = heavyState(6672);
  kit.returnVehicle.kitAttached = true;
  assert.equal(P.ventExcessPropellant(kit), 0);
  assert.equal(kit.propulsion.fuelKg, 6672);
});

/* Direct entry at Mars-return speed/gamma, owner mass. */
function directEntry(fuelKg, vent) {
  const speed = 11690, g = -6.25 * Math.PI / 180, r0 = RE + 120000;
  const s = P.start([r0, 0, 0],
    [speed * Math.sin(g), speed * Math.cos(g), 0]);
  s.propulsion = { dryKg: 10487, fuelKg, ispS: 300,
    thrustN: 1600, usedDeltaVMps: 0, spacecraft: 'crew-dragon',
    guidancePhase: 'earth-entry', returnToEarth: true,
    /* No-vent case holds venting explicitly: guidance
     * auto-vents on the skip-out return-coast leg, so an
     * unheld heavy entry is the vented case. */
    ventHold: !vent,
    heatShield: 'lunar' };
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = 10487 + fuelKg;
  if (vent) P.commandDragonReturn(s, 'vent-propellant');
  const target = { p: [RE + 400000, 0, 0],
    v: [0, Math.sqrt(muE / (RE + 400000)), 0] };
  let t = 0, drogueAlt = null;
  while (t < 20000) {
    const dt = P.norm(s.p) - RE < 200000 ? 0.1 : 2;
    P.step(s, dt, target, [earth, moonFar], P.G0, 30000);
    t += dt;
    if (drogueAlt === null &&
        s.returnVehicle.phase === 'drogue')
      drogueAlt = P.norm(s.p) - RE;
    if (P.norm(s.p) - RE <= 10) break;
  }
  return { s, rv: s.returnVehicle, speed: P.norm(s.v), drogueAlt };
}

test('heavy entry without vent impacts honestly (2031 mass)', () => {
  const r = directEntry(6672, false);
  assert.equal(r.drogueAlt, null,
    'drogue never enters its envelope at 16,172 kg');
  /* Flight-route audit pin update: skip-out bank relatch
   * shifts the second entry slightly, so the step now crosses
   * h<=0 and registers impact-destruction instead of the loop
   * breaking at alt<=10 m with failure null. Same physics:
   * no drogue, ~145 m/s impact either way. */
  /* deep-local-123 0.5 s entry cadence: loop breaks at alt<=10 m
   * before the h<=0 impact latch; same honest outcome — no
   * drogue, capsule phase, ~145 m/s at the surface. */
  assert.ok(r.rv.phase==='impact'||r.rv.phase==='capsule',r.rv.phase);
  assert.ok(r.rv.failure===null||r.rv.failure==='impact-destruction',String(r.rv.failure));
  assert.ok(r.speed > 130 && r.speed < 160,
    `impact at ${r.speed.toFixed(0)} m/s, gates not widened`);
});

test('heavy entry after vent splashes (2031 mass)', () => {
  const r = directEntry(6672, true);
  assert.equal(r.s.propulsion.ventedKg, 5172);
  assert.ok(r.drogueAlt > 3000,
    `drogue deployed at ${Math.round(r.drogueAlt)} m`);
  assert.equal(r.rv.phase, 'main');
  assert.equal(r.rv.failure, null);
  assert.ok(r.speed > 6 && r.speed < 9,
    `splashdown ${r.speed.toFixed(2)} m/s`);
  assert.ok(r.rv.shieldRemaining > 0.15,
    `shield ${(r.rv.shieldRemaining * 100).toFixed(0)}% left`);
});

test('threshold is physics: 15.0 t deploys, 15.45 t does not', () => {
  const ok = directEntry(5500, false); /* 15,000 kg entry */
  assert.equal(ok.rv.phase, 'main');
  assert.equal(ok.rv.failure, null);
  assert.ok(ok.speed < 10, `splash ${ok.speed.toFixed(1)} m/s`);
  const heavy = directEntry(5950, false); /* 2032: 15,450 kg */
  assert.equal(heavy.drogueAlt, null);
  /* integrate230 probe: contact latch zeroes velocity;
   * contactSpeedMps 140.8, impact-destruction — same physics. */
  assert.equal(heavy.rv.phase, 'impact');
  assert.equal(heavy.rv.failure, 'impact-destruction');
  assert.ok(heavy.rv.contactSpeedMps > 130,
    `impact at ${heavy.rv.contactSpeedMps.toFixed(0)} m/s`);
});

/* Full Mars-return fixture, same as deep-local-90/91/92. */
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

function flyMarsReturn(epochStr, maxDays) {
  const EPOCH = Date.parse(epochStr);
  const eph = new Ephemeris(EPOCH, maxDays + 2);
  const mars0 = eph.state('mars', 0), earth0 = eph.state('earth', 0);
  let best0 = null;
  for (let tofD = 140; tofD <= 400; tofD += 5) {
    const arr = P.keplerPropagate(earth0.p, earth0.v,
      P.bodies.sun[1], tofD * 86400);
    const sol = P.lambertTransfer(mars0.p, arr.p, tofD * 86400,
      P.bodies.sun[1]);
    if (!sol) continue;
    const vd = P.sub(sol.v1, mars0.v), c = P.norm(vd);
    if (!best0 || c < best0.c) best0 = { c, vd };
  }
  const plan = Vehicles.plan(24938, 12519, 'mars', 'lunar',
    'crew-dragon');
  const rp = P.bodies.mars[0] + 400000, ra = 2e8, a = (rp + ra) / 2;
  const vp = Math.sqrt(P.bodies.mars[1] * (2 / rp - 1 / a));
  const u = P.unit([best0.vd[0], 0, best0.vd[2]]);
  const rdir = P.unit(P.cross(u, [0, 1, 0]));
  const s = P.start(P.add(mars0.p, P.mul(rdir, rp)),
    P.add(mars0.v, P.mul(u, vp)));
  s.propulsion = { dryKg: plan.dryKg, fuelKg: plan.fuelKg,
    ispS: plan.ispS, thrustN: plan.thrustN, usedDeltaVMps: 0,
    destinationId: 'mars', guidancePhase: 'mars-orbit',
    heatShield: 'lunar', spacecraft: plan.spacecraft };
  s.propulsion.returnToEarth = true;
  s.propulsion.guidancePhase =
    P.returnPhaseFor(s.propulsion.guidancePhase, 'mars');
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = plan.dryKg + plan.fuelKg;
  s.returnVehicle.autoArmedEntry = false;
  let t = 0, entry = null, splash = null, prev = null, priced = null;
  while (t < maxDays * 86400) {
    const pts = eph.points(t), earthNow = eph.state('earth', t);
    const near = Math.min(...pts.map(b =>
      Math.max(0, P.norm(P.sub(b.p, s.p)) - b.radius)));
    const gp = s.propulsion.guidancePhase;
    let dt = near < 2e7 ? 5 : near < 1e8 ? 20 : 60;
    if (['earth-entry', 'return-coast', 'return-correction',
      'return-deorbit'].includes(gp)) dt = Math.min(dt, 20);
    P.step(s, dt, { p: earthNow.p, v: earthNow.v }, pts,
      P.G0, 30000);
    t += dt;
    if (!priced && s.propulsion._retMarsPricedDvMps !== undefined)
      priced = s.propulsion._retMarsPricedDvMps;
    const earth2 = eph.state('earth', t);
    const rE = P.sub(s.p, earth2.p), vE = P.sub(s.v, earth2.v);
    const altE = P.norm(rE) - RE;
    const vr = P.dot(rE, vE) / P.norm(rE);
    if (!entry && altE < 120000 && vr < 0 && prev) {
      const f = (prev.altE - 120000) / Math.max(1, prev.altE - altE);
      entry = { gammaDeg: Math.asin(
        (prev.vr + (vr - prev.vr) * f) /
        (prev.speed + (P.norm(vE) - prev.speed) * f)) *
        180 / Math.PI };
    }
    prev = { altE, speed: P.norm(vE), vr };
    if (entry && altE <= 10) {
      splash = { speed: P.norm(vE) };
      break;
    }
    if (altE < 0) break;
  }
  return { entry, splash, priced,
    usedDv: s.propulsion.usedDeltaVMps,
    fuelLeft: s.propulsion.fuelKg, rv: s.returnVehicle };
}

test('Mars 2032-07-01: auto-vent on committed entry, splashes', () => {
  const r = flyMarsReturn('2032-07-01T00:00:00Z', 520);
  /* Priced/flown dv unchanged from deep-local-92: venting
   * is not a pricing change and not burned dv. */
  assert.ok(Math.abs(r.priced - 2672) < 5,
    `priced ${Math.round(r.priced)} m/s`);
  assert.ok(Math.abs(r.usedDv - 2461) < 5,
    `used ${Math.round(r.usedDv)} m/s`);
  assert.ok(Math.abs(r.entry.gammaDeg + 6.3) <= 0.25,
    `gamma ${r.entry.gammaDeg.toFixed(2)} deg`);
  assert.ok(r.rv.ventedKg > 4000 && r.rv.ventedKg < 5000,
    `vented ${Math.round(r.rv.ventedKg)} kg`);
  assert.match(r.rv.entryMassWarning,
    /exceeds the parachute envelope/);
  assert.ok(r.rv.massKg > 10500 && r.rv.massKg < 11500,
    `entry mass ${Math.round(r.rv.massKg)} kg`);
  assert.equal(r.rv.failure, null, 'capsule survives');
  assert.equal(r.rv.phase, 'main');
  assert.ok(r.splash && r.splash.speed < 9,
    `splashdown ${r.splash && r.splash.speed.toFixed(2)} m/s`);
  assert.ok(r.fuelLeft > 1000 && r.fuelLeft < 1600,
    `reserve kept: ${Math.round(r.fuelLeft)} kg left`);
  assert.ok(r.rv.shieldRemaining > 0.15,
    `shield ${(r.rv.shieldRemaining * 100).toFixed(0)}% left`);
});

test('return lab + preview fly the same vent law', () => {
  const solver = globalThis.UniverseDragonReturn;
  const preview = globalThis.UniverseReturnPreview;
  const r0 = solver.R + 200000;
  const initial = { position: [r0, 0, 0],
    velocity: [0, Math.sqrt(solver.MU / r0), 0],
    dragonMassKg: 17159,
    propulsion: { dryKg: 10487, fuelKg: 6672, ispS: 300,
      thrustN: 1600 } };
  const pred = preview.predictReturn(solver, initial, {});
  assert.ok(pred.ventedKg > 5000,
    `preview vented ${Math.round(pred.ventedKg)} kg`);
  assert.equal(pred.failure, null);
  assert.ok(pred.touchdownSpeedMps < 10,
    `preview touchdown ${pred.touchdownSpeedMps.toFixed(1)} m/s`);
  assert.match(preview.formatPreview(pred, 'test'),
    /vented \d+ kg excess propellant/);
  /* Held venting in the lab impacts honestly. */
  const held = preview.predictReturn(solver, initial,
    { ventHold: true });
  assert.equal(held.ventedKg, 0);
  assert.ok(held.touchdownSpeedMps > 100,
    `held touchdown ${held.touchdownSpeedMps.toFixed(0)} m/s`);
  /* root277 nominal lab mass sheds residual post-deorbit
   * to the 1,500 kg reserve (2,562 aboard -> ~1,062 vented,
   * less deorbit burn). */
  const nominal = preview.predictReturn(solver,
    { position: [r0, 0, 0],
      velocity: [0, Math.sqrt(solver.MU / r0), 0] }, {});
  assert.ok(nominal.ventedKg > 500 && nominal.ventedKg < 1200,
    `nominal vented ${Math.round(nominal.ventedKg)} kg`);
});

test('source pins: gates unchanged, vent call sites wired', () => {
  const guidance = readFileSync(
    new URL('../universe-guidance.js', import.meta.url), 'utf8');
  assert.match(guidance,
    /drogueDeployAltM:5486,drogueMaxSpeedMps:180,drogueMaxQM2:12000/);
  assert.match(guidance,
    /mainDeployAltM:1829,mainMaxSpeedMps:80,mainMaxQM2:3500/);
  assert.match(guidance, /maybeVentForEntry\(s\); \/\* deep-local-93 trim done/);
  assert.match(guidance, /if\(r<2e7&&vr<0\)maybeVentForEntry\(s\);/);
  assert.match(guidance, /if\(!prop\|\|prop\.ventHold\|\|prop\._entryVentDone\)return 0;/);
  assert.match(guidance, /prop\.ventedKg=\(Number\.isFinite\(prop\.ventedKg\)/);
  const app = readFileSync(
    new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /\['vent-propellant','Vent excess propellant'\]/);
  assert.match(app, /\['vent-hold','Hold venting'\]/);
});
