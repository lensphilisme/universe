/* deep-local-91 Mars return entry corridor accuracy
 * (local only, headless; owner device verdict governs).
 *
 * Deep-local-90 flew the return end to end but corridor
 * targeting was not presentation-grade: entry gamma
 * -6.98 deg / peak 7.91 g on the proof epoch, -9.26 deg /
 * 26.0 g on 2032-07-01. Audit found three stacked causes
 * in universe-guidance.js marsReturnCmd:
 *
 * 1. Aim v-infinity inflation. Near Earth, Lambert
 *    sol.v2-arr.v is not arrival v-infinity: the Sun-only
 *    arc from a state inside Earth's well inflated it
 *    3.57 -> 5.25 km/s over the final day, shrinking the
 *    B-plane aim offset d(vinf) ~9%. Aim delivery was
 *    angular momentum 1.9-3.1% low every epoch (untrimmed
 *    gamma -12..-16 deg). Fix: osculating Earth-relative
 *    energy v-infinity inside 500 Mm.
 * 2. Aim offset direction perpendicular to the Lambert
 *    chord, rotated ~8 deg from the true asymptote at the
 *    final correction, putting the aim point ~1.2 Mm
 *    along-track from the B-plane crossing. Masked by (1);
 *    fixing (1) alone delivered h +3.6% high (136 km
 *    graze, no entry). Fix: B-plane direction
 *    B-hat = v_inf_dir x h-hat of the osculating hyperbola.
 * 3. Single-shot perigee trim dv=v*(hTarget-h)/h ignored
 *    energy coupling (prograde trim raises v-infinity and
 *    hTarget ~0.6% during a 136 m/s burn, under-delivering
 *    ~22%) and never re-checked; the return-coast grid
 *    then maxed at +28 m/s recovering. Fix: bisect the
 *    Earth+Moon+J2 finite-burn predictor to gamma
 *    -6.3 deg, re-evaluate after each burn (max 3 x
 *    200 m/s cap). Also: predictor planet grid linearly
 *    interpolated over 6 h nodes sagged ~346 km at
 *    midpoints (now cubic Hermite), and the 2 m/s final
 *    correction threshold left ~170 km cross-track
 *    uncorrected a day out (now 0.2 m/s inside 3 days).
 *
 * Before -> after (owner preset exact: capsule 12,519 kg,
 * kit 24,938 + 2,562 onboard = 27,500 kg fuel, lunar
 * shield, flown 37,987 kg; gamma at 120 km interface):
 *  2028-07-01 gamma -6.98 -> -6.31, peak 7.91 -> 6.6 g,
 *    trim +136 -> -30 m/s, used 3,094 -> 2,961 m/s,
 *    shield 37% -> 28% left (skip-out second entry at the
 *    shallower accurate gamma; see limits below)
 *  2032-07-01 gamma -9.26 -> -6.28, peak 26.0 -> 5.2 g,
 *    trim +167 -> -29 m/s, used 2,607 -> 2,461 m/s
 *  2030-07-01 gamma -6.46 -> -6.27, peak 4.9 -> 6.4 g
 *    (direct entry now, no skip), used 3,060 -> 2,984
 *  2028-01-01 gamma -6.86 -> -6.25, peak 7.0 -> 9.0 g
 *    (direct entry), used 2,742 -> 2,643 m/s
 * Aim delivery at 60 Mm is now h +0.34..+0.46% high
 * (was -1.9..-3.1%); residual predicted aim miss at the
 * last correction is still 37-55 km (fixed-point
 * iteration, not Newton), which the trim absorbs.
 *
 * Honest remaining limits (not corridor targeting):
 * - Skip-out/second entry at gamma -6.3 with entry mass
 *   capsule + several tonnes of leftover fuel: shield
 *   pays for two entries (28% left baseline). Entry bank
 *   guidance/mass model, not gamma accuracy.
 * - 2032-07-01 arrives with 5,950 kg fuel left; entry
 *   mass ~15.4 t, beta ~1,100, descent speed ~140 m/s
 *   never enters the chute envelope at any gamma in
 *   synthetic sweep: impact-destruction despite gamma
 *   -6.28 / peak 5.2 g. Pinned below as a known limit.
 * - Window pricing still underprices the correction
 *   chain 22-55% on some epochs (periapsis alignment is
 *   priced at return press and rotates during the wait):
 *   2027-07-01 and 2031-01-01 presses still exhaust the
 *   tank / miss Earth. Physics decides; not faked.
 * - Life support/radiation/power unmodelled, as before.
 *   Full-tank arrival in Mars orbit remains hypothetical
 *   (outbound exceeds Heavy lift; deep-local-90 header).
 *
 * Also pins the advanceSeparatedKit/advanceDebris dt
 * guard: dt=Infinity infinite-looped in 1 s substeps. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const muS = P.bodies.sun[1], muM = P.bodies.mars[1],
  muE = P.bodies.earth[1];

function flyReturn(epochStr, plan, maxDays) {
  const EPOCH = Date.parse(epochStr);
  const eph = new Ephemeris(EPOCH, maxDays + 2);
  const mars0 = eph.state('mars', 0), earth0 = eph.state('earth', 0);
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
  s.propulsion.returnToEarth = true;
  s.propulsion.guidancePhase =
    P.returnPhaseFor(s.propulsion.guidancePhase, 'mars');
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = plan.dryKg + plan.fuelKg;
  s.returnVehicle.autoArmedEntry = false;

  let t = 0, entry = null, splash = null, prev = null;
  let hErr60 = null, trimDv = null, minEarthAlt = Infinity;
  while (t < maxDays * 86400) {
    const pts = eph.points(t), earth = eph.state('earth', t);
    const near = Math.min(...pts.map(b =>
      Math.max(0, P.norm(P.sub(b.p, s.p)) - b.radius)));
    const gp = s.propulsion.guidancePhase;
    let dt = near < 2e7 ? 5 : near < 1e8 ? 20 : 60;
    if (['earth-entry', 'return-coast', 'return-correction',
      'return-deorbit'].includes(gp)) dt = Math.min(dt, 20);
    const preTrim = s.propulsion._retMarsPeriDv;
    P.step(s, dt, { p: earth.p, v: earth.v }, pts, P.G0, 30000);
    t += dt;
    if (trimDv === null && preTrim === undefined &&
        s.propulsion._retMarsPeriDv !== undefined)
      trimDv = s.propulsion._retMarsPeriDv;
    const earth2 = eph.state('earth', t);
    const rE = P.sub(s.p, earth2.p), vE = P.sub(s.v, earth2.v);
    const rEn = P.norm(rE), altE = rEn - P.bodies.earth[0];
    minEarthAlt = Math.min(minEarthAlt, altE);
    const vr = P.dot(rE, vE) / rEn;
    if (hErr60 === null && prev && prev.rEn > 6e7 && rEn <= 6e7 &&
        vr < 0) {
      const eps = P.norm(vE) ** 2 / 2 - muE / rEn;
      if (eps > 0) {
        const vinf = Math.sqrt(2 * eps);
        const vEntry = Math.sqrt(vinf * vinf +
          2 * muE / (P.bodies.earth[0] + 120000));
        const hT = (P.bodies.earth[0] + 120000) * vEntry *
          Math.cos(6.3 * Math.PI / 180);
        hErr60 = P.norm(P.cross(rE, vE)) / hT - 1;
      }
    }
    if (!entry && altE < 120000 && vr < 0 && prev) {
      const f = (prev.altE - 120000) / Math.max(1, prev.altE - altE);
      const sp = prev.speed + (P.norm(vE) - prev.speed) * f;
      const vrI = prev.vr + (vr - prev.vr) * f;
      entry = { day: t / 86400, speed: sp,
        gammaDeg: Math.asin(vrI / sp) * 180 / Math.PI };
    }
    prev = { rEn, altE, speed: P.norm(vE), vr };
    if (entry && altE <= 10) {
      splash = { day: t / 86400, speed: P.norm(vE) };
      break;
    }
    if (altE < 0) break;
  }
  const rv = s.returnVehicle;
  return { entry, splash, hErr60, trimDv, minEarthAlt,
    usedDv: s.propulsion.usedDeltaVMps,
    fuelLeft: s.propulsion.fuelKg, rv };
}

const ownerPlan = () =>
  Vehicles.plan(24938, 12519, 'mars', 'lunar', 'crew-dragon');

function assertCorridor(r, label) {
  assert.ok(r.entry, label + ' entry interface reached');
  assert.ok(Math.abs(r.entry.gammaDeg + 6.3) <= 0.25,
    `${label} gamma ${r.entry.gammaDeg.toFixed(2)} deg ` +
    '(target -6.3, was -6.5..-9.3 before deep-local-91)');
  assert.ok(r.hErr60 !== null && Math.abs(r.hErr60) < 0.01,
    `${label} aim delivery hErr at 60 Mm ` +
    `${(r.hErr60 * 100).toFixed(2)}% (was -1.9..-3.1%)`);
  assert.ok(r.trimDv !== null && Math.abs(r.trimDv) < 60,
    `${label} trim ${r.trimDv && r.trimDv.toFixed(1)} m/s ` +
    '(was 90..167 m/s single-shot)');
  assert.ok(r.rv.peakG < 10,
    `${label} peak ${r.rv.peakG.toFixed(1)} g`);
  assert.ok(r.splash, label + ' splashdown reached');
}

test('corridor: proof epoch 2028-07-01 gamma/peak/trim', () => {
  const r = flyReturn('2028-07-01T00:00:00Z', ownerPlan(), 450);
  assertCorridor(r, '2028-07-01');
  assert.equal(r.rv.failure, null, 'capsule survives');
  assert.ok(r.splash.speed < 12,
    `splashdown ${r.splash.speed.toFixed(1)} m/s`);
  assert.ok(r.usedDv > 2800 && r.usedDv < 3200,
    `used ${Math.round(r.usedDv)} m/s`);
  assert.ok(r.rv.shieldRemaining > 0.1,
    `shield ${(r.rv.shieldRemaining * 100).toFixed(0)}% left ` +
    '(skip-out second entry included)');
});

test('corridor: bad-window epoch 2032-07-01 peak-g fixed', () => {
  /* Before: gamma -9.26 deg, peak 26.0 g. After: gamma
   * -6.28, peak 5.2 g. Entry mass ~15.4 t (5,950 kg fuel
   * left) never entered the chute envelope and impacted
   * at ~140 m/s until deep-local-93: guidance now vents
   * excess propellant to capsule + 1,500 kg reserve on
   * committed entry, so this epoch splashes. Golden
   * change with reason; vent-hold still impacts (pinned
   * in deep-local-93). */
  const r = flyReturn('2032-07-01T00:00:00Z', ownerPlan(), 520);
  assertCorridor(r, '2032-07-01');
  assert.ok(r.rv.peakG < 7,
    `peak ${r.rv.peakG.toFixed(1)} g (was 26.0)`);
  assert.equal(r.rv.failure, null,
    'survives after deep-local-93 propellant venting');
  assert.ok(r.rv.ventedKg > 4000,
    `vented ${Math.round(r.rv.ventedKg)} kg excess propellant`);
  assert.ok(r.splash && r.splash.speed < 12,
    `splashdown ${r.splash && r.splash.speed.toFixed(1)} m/s`);
});

test('corridor: high-vinf epoch 2030-07-01 direct entry', () => {
  const r = flyReturn('2030-07-01T00:00:00Z', ownerPlan(), 500);
  assertCorridor(r, '2030-07-01');
  assert.equal(r.rv.failure, null, 'capsule survives');
  assert.ok(r.entry.speed > 11800,
    `entry speed ${Math.round(r.entry.speed)} m/s`);
});

test('corridor: epoch 2028-01-01', () => {
  const r = flyReturn('2028-01-01T00:00:00Z', ownerPlan(), 640);
  assertCorridor(r, '2028-01-01');
  assert.equal(r.rv.failure, null, 'capsule survives');
});

/* Synthetic final-approach trim: inbound hyperbola at
 * 60 Mm with angular momentum off target, Earth/Moon
 * points only. Predictor-bisected trim must land gamma
 * on -6.3 from both sides; with almost no fuel it must
 * miss honestly (physics decides, no faked corridor). */
function flyTrim(hScale, fuelKg) {
  const RE = P.bodies.earth[0], rI = RE + 120000, vinf = 3570;
  const vEntry = Math.sqrt(vinf * vinf + 2 * muE / rI);
  const h = rI * vEntry * Math.cos(6.3 * Math.PI / 180) * hScale;
  const eps = vinf * vinf / 2, a = -muE / (2 * eps);
  const e = Math.sqrt(1 + 2 * eps * h * h / (muE * muE));
  const p = h * h / muE, r0 = 6e7;
  const cosNu = Math.max(-1, Math.min(1, (p / r0 - 1) / e));
  const nu = -Math.acos(cosNu);
  /* Perifocal P=+x, Q=-z so h points +y (sim pole). */
  const rHat = [Math.cos(nu), 0, -Math.sin(nu)];
  const tHat = [-Math.sin(nu), 0, -Math.cos(nu)];
  const vr = muE / h * e * Math.sin(nu), vt = h / r0;
  const s = P.start(P.mul(rHat, r0),
    P.add(P.mul(rHat, vr), P.mul(tHat, vt)));
  s.propulsion = { dryKg: 10487, fuelKg, ispS: 300, thrustN: 1600,
    usedDeltaVMps: 0, destinationId: 'mars',
    guidancePhase: 'return-mars', heatShield: 'lunar',
    spacecraft: 'crew-dragon', returnToEarth: true };
  P.beginEarthReturn(s, 1, 'lunar');
  s.returnVehicle.massKg = 10487 + fuelKg;
  s.returnVehicle.autoArmedEntry = false;
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu: muE, radius: RE, pole: [0, 1, 0] };
  const moon = { id: 'moon', p: [384400000, 0, 0], v: [0, 0, -1022],
    mu: P.bodies.moon[1], radius: P.bodies.moon[0] };
  const mars = { id: 'mars', p: [0, 0, 1.52 * AU], v: [24000, 0, 0],
    mu: muM, radius: P.bodies.mars[0] };
  let t = 0, gamma = null, prev = null;
  while (t < 30000) {
    P.step(s, 5, { p: earth.p, v: earth.v },
      [earth, moon, mars], P.G0, 30000);
    t += 5;
    const r = P.norm(s.p), alt = r - RE;
    const vrNow = P.dot(s.p, s.v) / r;
    if (gamma === null && alt < 120000 && vrNow < 0 && prev) {
      const f = (prev.alt - 120000) / Math.max(1, prev.alt - alt);
      const sp = prev.speed + (P.norm(s.v) - prev.speed) * f;
      const vrI = prev.vr + (vrNow - prev.vr) * f;
      gamma = Math.asin(vrI / sp) * 180 / Math.PI;
      break;
    }
    prev = { alt, speed: P.norm(s.v), vr: vrNow };
    if (alt < 0) break;
  }
  return { gamma, usedDv: s.propulsion.usedDeltaVMps,
    trimCount: s.propulsion._retMarsPeriCount || 0 };
}

test('trim: predictor bisection lands gamma from both sides', () => {
  /* h -2.6% is the deep-local-90 aim delivery (untrimmed
   * gamma ~-14.5 deg); h +0.46% is deep-local-91 delivery. */
  const steep = flyTrim(0.974, 3000);
  assert.ok(steep.gamma !== null &&
    Math.abs(steep.gamma + 6.3) <= 0.25,
    `steep-side gamma ${steep.gamma && steep.gamma.toFixed(2)}`);
  assert.ok(steep.usedDv > 100 && steep.usedDv < 260,
    `steep-side trim used ${steep.usedDv.toFixed(0)} m/s`);
  const shallow = flyTrim(1.0046, 3000);
  assert.ok(shallow.gamma !== null &&
    Math.abs(shallow.gamma + 6.3) <= 0.25,
    `shallow-side gamma ${shallow.gamma && shallow.gamma.toFixed(2)}`);
  assert.ok(shallow.usedDv < 60,
    `shallow-side trim used ${shallow.usedDv.toFixed(0)} m/s`);
});

test('trim: insufficient fuel misses corridor honestly', () => {
  const dry = flyTrim(0.974, 10);
  assert.ok(dry.gamma === null || dry.gamma < -10,
    `dry gamma ${dry.gamma && dry.gamma.toFixed(2)} ` +
    'stays steep: physics decides');
  assert.ok(dry.usedDv < 5,
    `dry trim burned only ${dry.usedDv.toFixed(1)} m/s available`);
});

test('advanceDebris/advanceSeparatedKit dt guard', () => {
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0],
    mu: muE, radius: P.bodies.earth[0] };
  const debris = P.breakupDebris([P.bodies.earth[0] + 100000, 0, 0],
    [0, 0, -7000], 9500, 0);
  const ages = () => debris.fragments.map(f => f.ageS);
  /* Non-finite / non-positive dt: no-op, returns promptly
   * (dt=Infinity infinite-looped before the guard). */
  for (const dt of [Infinity, -Infinity, NaN, 0, -5]) {
    P.advanceDebris(debris, dt, [earth]);
    assert.deepEqual(ages(), debris.fragments.map(() => 0),
      `dt=${dt} is a no-op`);
  }
  /* Huge finite dt: bounded to one day of substeps. */
  P.advanceDebris(debris, 1e12, [earth]);
  assert.ok(Math.max(...ages()) <= 86400,
    `huge dt bounded, age ${Math.max(...ages())} s`);
  /* advanceSeparatedKit is not exported; pin its guard in
   * source (same pattern as other guidance source tests). */
  const src = readFileSync(
    new URL('../universe-guidance.js', import.meta.url), 'utf8');
  assert.match(src,
    /function advanceSeparatedKit\(s,dt,points\)\{[\s\S]{0,900}?!Number\.isFinite\(dt\)\|\|dt<=0\|\|!Array\.isArray\(points\)\)return;/);
  assert.match(src,
    /function advanceDebris\(debris,dt,points\)\{[\s\S]{0,900}!Number\.isFinite\(dt\)\|\|dt<=0\|\|!Array\.isArray\(points\)\)return;/);
});
